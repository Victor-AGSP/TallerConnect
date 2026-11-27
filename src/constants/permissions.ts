/**
 * Capacidades por rol que el contrato técnico permite pero cuya exposición
 * en la app es una decisión funcional PENDIENTE DE CONFIRMACIÓN del equipo
 * (ver docs/auditoria-integral/decisiones-pendientes.md).
 *
 * El backend sigue autorizando cada operación; estos valores solo deciden
 * qué ofrece la interfaz. Para revertir basta con cambiar el valor.
 */
export const ROLE_CAPABILITIES = {
  /**
   * Gateway 3.1.0: «Mecánico o Administrador» crean el presupuesto, crean
   * versiones y reemplazan ítems (MS3 exige orden asignada al mecánico).
   * Antes de AUD-03 la app solo lo ofrecía al Administrador por decisión de
   * interfaz, no por contrato (docs/integracion-ms3.md).
   */
  MECHANIC_EDITS_BUDGET: true,
} as const;
