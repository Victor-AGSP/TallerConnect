import { z } from 'zod';
import { storage } from '@/utils/storage';
import { createOperationKey, type ManualMovementType } from './inventory.service';

const attemptSchema = z.object({
  userId: z.string(), partId: z.string(), type: z.enum(['ingreso', 'ajuste']),
  quantity: z.number().int().safe().refine((n) => n !== 0 && Math.abs(n) <= 1_000_000),
  operationKey: z.string().min(8).max(80), canonical: z.string(),
  state: z.enum(['pending', 'uncertain', 'confirmed']),
});
export type MovementAttempt = z.infer<typeof attemptSchema>;
type Payload = { partId: string; type: ManualMovementType; quantity: number };

// One small record per user/resource. No token, password, free text or price.
// SecureStore on Android, localStorage on web, through the existing abstraction.
export function createMovementJournal() {
  const flights = new Map<string, Promise<unknown>>();
  const keyFor = (userId: string, partId: string) => {
    if (!/^[A-Za-z0-9_-]+$/.test(userId) || !/^[1-9]\d*$/.test(partId)) throw new Error('Inicia sesión con una identidad válida.');
    return `tc.movement.v1.${userId}.${partId}`;
  };
  const canonical = (p: Payload) => JSON.stringify([p.partId, p.type, p.quantity]);
  const load = async (userId: string, partId: string): Promise<MovementAttempt | null> => {
    const raw = await storage.get(keyFor(userId, partId));
    if (!raw) return null;
    const item = attemptSchema.parse(JSON.parse(raw));
    if (item.userId !== userId || item.partId !== partId || item.canonical !== canonical(item)) {
      throw new Error('El intento guardado es incompatible. Requiere revisión antes de mover stock.');
    }
    return item;
  };
  return {
    load,
    async execute(userId: string, payload: Payload, send: (attempt: MovementAttempt) => Promise<{ repeated: boolean }>) {
      const key = keyFor(userId, payload.partId);
      if (flights.has(key)) throw new Error('Ya se está verificando este movimiento.');
      const operation = (async () => {
        const previous = await load(userId, payload.partId);
        const signature = canonical(payload);
        if (previous && previous.state !== 'confirmed' && previous.canonical !== signature) {
          throw new Error('Hay un movimiento incierto. Recupera y reintenta sus datos originales antes de registrar otro.');
        }
        const attempt: MovementAttempt = previous && previous.state !== 'confirmed'
          ? previous
          : { ...payload, userId, canonical: signature, operationKey: createOperationKey(), state: 'pending' };
        attemptSchema.parse(attempt);
        await storage.set(key, JSON.stringify({ ...attempt, state: 'pending' }));
        try {
          const result = await send(attempt);
          await storage.set(key, JSON.stringify({ ...attempt, state: 'confirmed' }));
          return result;
        } catch (error) {
          // Even 409 is not success. Keep identity for inspection / exact replay.
          await storage.set(key, JSON.stringify({ ...attempt, state: 'uncertain' }));
          throw error;
        }
      })();
      flights.set(key, operation);
      try { return await operation; } finally { flights.delete(key); }
    },
  };
}
export const movementJournal = createMovementJournal();
