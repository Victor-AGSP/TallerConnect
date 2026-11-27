**06-plan-cuentas-qa.md**

Este procedimiento está destinado a ejecución posterior por los responsables del backend en una copia operativa y un entorno QA autorizado. No fue ejecutado durante la auditoría.

**Identidades necesarias**

| Cuenta lógica | Finalidad |
|---|---|
| QA-ADMIN | Catálogo, capacidad, asignación, envío, entrega y confirmación de cancelación |
| QA-MEC-1 | Orden asignada y finalización |
| QA-MEC-2 | Denegación sobre orden ajena y reasignación |
| QA-CLI-1 | Vehículo/orden propios y decisiones |
| QA-CLI-2 | Aislamiento de propiedad |
| QA-MULTIROL | Comprobar unión de alcances y restricciones específicas |

**Registro y perfiles**

MS1 publica `POST /api/auth/register` con:

- `email`: correo válido.
- `password`: mínimo ocho caracteres; la función bcrypt rechaza más de 72 bytes UTF-8.
- `full_name`: entre 2 y 120 caracteres.
- Campos adicionales prohibidos.

El servidor asigna Cliente. El cuerpo no permite solicitar Administrador o Mecánico.

El registro persiste usuario, rol inicial e historial en MS1. **No crea automáticamente el perfil de MS2.**

Después del login, Cliente debe ejecutar `POST /api/clientes/perfil` con `{}` o el teléfono contractual. La identidad proviene del JWT. Existe unicidad por `usuario_id`; la preparación repetida recupera el perfil existente. Un teléfono incompatible produce conflicto.

Evidencia: MS1 `schemas/auth.py:10`, `services/autenticacion.py:77`; MS2 `services/clientes.py:89` y :114.

Los roles adicionales los asigna un Administrador mediante el endpoint de roles de MS1. Después de cambiar roles, debe obtenerse una sesión nueva para las pruebas.

**Entorno existente**

Se encontraron:

- `backend/docker-compose.pruebas.yml`.
- `backend/scripts/ambiente_pruebas.py`.
- `backend/scripts/seed_usuarios_prueba.py`.
- `backend/scripts/seed_datos_ms3.py`.
- `backend/scripts/sembrar_demo_pruebas.py`.
- Fixtures y pruebas PostgreSQL/S3.
- Workflow `verificacion.yml` que prepara infraestructura de prueba y ejecuta la suite.

El wrapper comprueba configuración, bases identificadas como pruebas y etiqueta del bucket. Evidencia: `ambiente_pruebas.py:355`, :402 y :557.

**Secuencia para el equipo responsable**

En su entorno autorizado:

1. Identificar commit candidato y reservar bases, bucket y puertos exclusivos.
2. Revisar el runbook y generar configuración QA con secretos nuevos.
3. Usar `ambiente_pruebas.py configurar` y `verificar`.
4. Preparar infraestructura con `infra`.
5. Exigir `verificar --destino` satisfactorio antes de migrar o sembrar.
6. Aplicar migraciones mediante `migrar`.
7. Iniciar procesos QA mediante `iniciar`.
8. Ejecutar el wrapper `sembrar`.
9. Crear las identidades adicionales mediante registro y asignación administrativa de roles.
10. Preparar perfiles MS2 de los clientes.
11. Configurar cupo diario y capacidad de mecánicos antes de crear/asignar órdenes.
12. Entregar al equipo móvil URL QA, commit, IDs lógicos, responsables y procedimiento de acceso por un canal autorizado.

No debe ejecutarse directamente `seed_datos_ms3.py --integracion` para preparar estos recorridos: el propio wrapper advierte que esa variante puede crear consumos y reservas para órdenes desconocidas por MS2 (`ambiente_pruebas.py:560`).

No se leyeron archivos de configuración efectiva ni se reprodujeron contraseñas, hashes de cuentas o tokens existentes.

**Aceptación de la preparación**

Cada cuenta inicia sesión y obtiene el rol esperado; los clientes tienen perfil único; existen recursos propios y ajenos; las referencias entre servicios coinciden; el dataset es reproducible y los avisos externos quedan capturados o deshabilitados según el entorno QA.
