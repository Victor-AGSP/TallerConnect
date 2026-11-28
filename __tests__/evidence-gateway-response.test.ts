import { evidencesGatewayResponse } from '@/mocks/gateway/evidences.gateway';
import { evidenceListResponseDtoSchema } from '@/schemas/evidence-dto.schema';

/** Campos de `EvidenciaRespuesta` declarados como `required` en el OpenAPI de la Gateway (`/openapi.json`). */
const CAMPOS_CONTRATO = [
  'content_type',
  'contexto',
  'creada_en',
  'estado',
  'evidencia_id',
  'nombre_original',
  'orden_id',
  'presupuesto_id',
  'tamano_bytes',
  'tipo_archivo',
  'visible_cliente',
];

describe('Respuesta real de GET /api/evidencias', () => {
  it('cada evidencia trae exactamente los campos del contrato, sin faltantes ni adicionales', () => {
    evidencesGatewayResponse.forEach((evidencia) => {
      expect(Object.keys(evidencia).sort()).toEqual(CAMPOS_CONTRATO);
    });
  });

  it('cumple el esquema EvidenciaRespuesta de la app', () => {
    expect(evidenceListResponseDtoSchema.safeParse(evidencesGatewayResponse).success).toBe(true);
  });

  it('cada evidencia tiene un identificador distinto', () => {
    const ids = evidencesGatewayResponse.map((evidencia) => evidencia.evidencia_id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});