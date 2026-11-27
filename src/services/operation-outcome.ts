export type OperationOutcome = 'pending' | 'rejected' | 'uncertain' | 'incompatible';
export class OperationOutcomeError extends Error {
  constructor(readonly outcome: OperationOutcome, message: string, readonly originalError?: unknown) {
    super(message); this.name = 'OperationOutcomeError';
  }
}
export function operationResponse(error: unknown): { status?: number; data?: Record<string, unknown> } {
  let source = error as { originalError?: unknown; response?: { status?: number; data?: Record<string, unknown> } } | null;
  for (let i = 0; i < 5 && source?.originalError; i++) source = source.originalError as typeof source;
  return source?.response ?? {};
}
