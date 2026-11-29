/**
 * Cuerpos de error de las rutas de evidencias (`/api/evidencias`), tomados de los ejemplos
 * del contrato OpenAPI de la API Gateway (`/openapi.json`).
 */

/**
 * Respuestas 503 (servicio no disponible) que el contrato declara en las cuatro rutas de
 * evidencias: listado, detalle, descarga y subida. Las dos primeras las genera MS4 con el
 * formato `{ detail }`; la tercera la genera la Gateway con el formato `ErrorRespuesta`. En
 * el ejemplo de la Gateway, `ruta` se ajustó a la ruta de evidencias y `request_id` es ficticio.
 */
export const evidenceServiceUnavailablePayloads = {
  almacenamiento: {
    detail: 'El almacenamiento de evidencias no está disponible',
  },
  servicioOrdenes: {
    detail: 'El servicio de órdenes no está disponible',
  },
  gatewaySaturada: {
    detail: 'La Gateway está ocupada. Intente más tarde.',
    error: {
      codigo: 'GATEWAY_SATURADA',
      estado: 503,
      ruta: '/api/evidencias',
      request_id: '00000000-0000-4000-8000-000000000503',
    },
  },
};

/**
 * Respuestas 503 de la subida (`POST /api/evidencias`): las anteriores y una más de MS4, que
 * el contrato declara solo para esta ruta, cuando la base de datos falla al guardar.
 */
export const evidenceUploadUnavailablePayloads = {
  ...evidenceServiceUnavailablePayloads,
  guardado: {
    detail: 'No se pudo guardar la evidencia, intenta nuevamente',
  },
};

/**
 * Respuestas 404 de MS4 en las consultas de evidencias. El contrato no declara 403 para las
 * consultas: una orden o una evidencia fuera del alcance del usuario responde lo mismo que una
 * inexistente, sin revelar si existe.
 */
export const evidenceNotFoundPayloads = {
  orden: {
    detail: 'Orden no encontrada',
  },
  evidencia: {
    detail: 'Evidencia no encontrada',
  },
};