import type { EvidenceResponseDto } from '@/dto/evidence.dto';

/**
 * Respuesta real de GET /api/evidencias?orden_id={orden_id} obtenida con la cuenta de prueba
 * del rol mecánico. Anonimización: los identificadores de evidencia se reemplazaron por UUID
 * ficticios, la orden y el presupuesto por identificadores ficticios, los nombres de archivo
 * por `evidencia-N` con su extensión original y las fechas por valores ficticios que conservan
 * su formato y su orden. Contexto, tipo de archivo, visibilidad, estado, tipo MIME y tamaño se
 * mantienen tal como los entregó la API.
 */
export const evidencesGatewayResponse: EvidenceResponseDto[] = [
  {
    evidencia_id: 'a0000000-0000-4000-8000-000000000001',
    orden_id: 207,
    presupuesto_id: null,
    contexto: 'diagnostico',
    tipo_archivo: 'foto',
    visible_cliente: false,
    estado: 'confirmada',
    nombre_original: 'evidencia-1.png',
    content_type: 'image/png',
    tamano_bytes: 70,
    creada_en: '2026-03-01T10:00:00.000000Z',
  },
  {
    evidencia_id: 'a0000000-0000-4000-8000-000000000002',
    orden_id: 207,
    presupuesto_id: 405,
    contexto: 'presupuesto',
    tipo_archivo: 'foto',
    visible_cliente: true,
    estado: 'confirmada',
    nombre_original: 'evidencia-2.png',
    content_type: 'image/png',
    tamano_bytes: 70,
    creada_en: '2026-03-02T10:00:00.000000Z',
  },
  {
    evidencia_id: 'a0000000-0000-4000-8000-000000000003',
    orden_id: 207,
    presupuesto_id: null,
    contexto: 'reparacion',
    tipo_archivo: 'foto',
    visible_cliente: true,
    estado: 'confirmada',
    nombre_original: 'evidencia-3.png',
    content_type: 'image/png',
    tamano_bytes: 70,
    creada_en: '2026-03-03T10:00:00.000000Z',
  },
];

/**
 * La misma orden vista por el cliente dueño. MS4 solo le entrega las evidencias visibles para él
 * (`visible_cliente: true`), confirmadas y no eliminadas, con los mismos campos. No es una
 * respuesta capturada: se deriva de la respuesta real del mecánico (`evidencesGatewayResponse`)
 * aplicando ese alcance, que se comprobó con respuestas reales del listado y es la regla que
 * ilustra el ejemplo `vista_cliente` del contrato.
 */
export const evidencesClientGatewayResponse: EvidenceResponseDto[] =
  evidencesGatewayResponse.filter(
    (evidence) => evidence.visible_cliente && evidence.estado === 'confirmada',
  );
  