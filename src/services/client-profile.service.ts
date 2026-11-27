import { isMockModeEnabled } from '@/config/env';
import { apiClient } from '@/services/api/client';
import { z } from 'zod';

const profileSchema = z.object({
  cliente_id: z.number().int().positive().safe(),
  usuario_id: z.number().int().positive().safe(),
  telefono: z.string().nullable(),
});

const USE_MOCKS = isMockModeEnabled();

/** `PerfilClienteRespuesta` (MS2). */
export interface ClientProfileResponseDto {
  cliente_id: number;
  usuario_id: number;
  telefono: string | null;
}

/**
 * Perfil Cliente de MS2. El contrato del gateway indica que, con rol Cliente,
 * `POST /api/clientes/perfil` debe llamarse tras el login antes de usar
 * vehículos u órdenes («sin él, vehículos responde 404»). Es idempotente
 * (201 si lo crea, 200 si ya existía) y la identidad sale del JWT, por lo que
 * se envía sin cuerpo de identidad.
 */
export const clientProfileService = {
  async ensureProfile(): Promise<ClientProfileResponseDto | null> {
    if (USE_MOCKS) return null;
    const response = await apiClient.post<ClientProfileResponseDto>('/clientes/perfil', {});
    return profileSchema.parse(response.data);
  },
};
