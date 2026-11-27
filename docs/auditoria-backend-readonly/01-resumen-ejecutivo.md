**Resultado: QA dirigido, GO CON CONDICIONES; aceptación de integración y producción, NO GO.** La inspección confirma brechas de inventario y contratos, pero también corrige varias suposiciones de la auditoría anterior.

No modifiqué archivos, permisos, servicios ni datos. Los doce documentos se entregan a continuación como contenido para guardar posteriormente en el destino autorizado.

Las referencias usan estas bases:

- **B:** `/home/victor/Documents/Proyectos/TallerConnect-backend-readonly`
- **M:** `/home/victor/Documents/Proyectos/TallerConnect`


**01-resumen-ejecutivo.md**

Fecha: 27-11-2026. Auditoría estática, exclusivamente de lectura.

Frontend examinado: `Victor@d986634de2502d5d2ccbe64839a6c840ae74d519`.

Backend examinado: archivo extraído del commit `9e4df5428d171be4b5c1ed507f2620ae7438e461`, sin directorio `.git`.

**Conclusiones principales**

1. El workflow inspeccionado construye **una imagen backend compartida por gateway y MS1–MS4**. MS3 corresponde a `backend/services/ms3_presupuestos`, no a `presupuestos-service`.
2. **MS3 administra presupuestos, repuestos, proveedores e inventario. MS4 administra evidencias multimedia.** Atribuir inventario o precios a MS4 sería incorrecto para esta implementación.
3. La aprobación de un presupuesto **sí reserva repuestos**, con decisión y movimientos dentro de una transacción local de MS3.
4. Finalizar, entregar y devolver un vehículo en MS2 **no invoca consumo ni conciliación de inventario**.
5. Existe liberación de reservas de órdenes cerradas, pero depende de intentar posteriormente ciertas escrituras sobre su presupuesto. No constituye un cierre automático del inventario.
6. Se identificaron defectos en modificación de reservas, reservas diferidas, referencias de órdenes y alcance de claves idempotentes.
7. AUD-04 continúa abierto: marcar leído devuelve **204 sin cuerpo**, mientras el cliente intenta mapear una notificación desde la respuesta.
8. Deben corregirse dos afirmaciones anteriores: **sí existen totales de paginación** y **sí existe el esquema `NotificacionRespuesta`** en el OpenAPI conservado.
9. CODEX-11 requiere matiz: MS3 impide crear otra versión mientras exista un borrador. Dos reintentos inmediatos no implican necesariamente dos versiones persistidas.
10. No se acreditó ninguna operación autenticada real durante esta fase.

**Verificación de recursos**

| Comprobación | Inicial | Final |
|---|---|---|
| SHA-256 del backend | 1.027 registros correctos | 1.027 registros correctos |
| Archivos backend | 1.028, incluido el manifiesto | Sin diferencias |
| Archivos/directorios con bits de escritura | Ninguno | Ninguno |
| Archivos backend agregados o eliminados | Línea base registrada | Ninguno |
| HEAD frontend | `d986634…` | Igual |
| Diferencia con referencia local `origin/Victor` | 0 detrás, 19 delante | Igual |
| Cambios registrados del frontend | Ninguno | Ninguno |
| Documentación integral | 8 archivos | Hashes y permisos conservados |
| Documentación independiente | 91 archivos | Hashes y permisos conservados |

El único archivo fuera de las entradas del manifiesto es el propio `AUDIT_SHA256SUMS.txt`, presente desde el inicio.

El árbol de trabajo continúa mostrando exclusivamente:

```text
?? docs/auditoria-independiente-codex/
```

No se ejecutaron pruebas, migraciones, seeds, servicios ni solicitudes contra APIs desplegadas. Los resultados de pruebas anteriores siguen siendo evidencia histórica de aquella ejecución.
