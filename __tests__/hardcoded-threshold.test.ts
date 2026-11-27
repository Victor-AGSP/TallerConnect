import { buildAdminDashboardFromDomain } from '@/services/admin-dashboard.service';
import type { Part } from '@/models/part.model';

/**
 * AUD-10: el panel contaba como «stock bajo» cualquier repuesto con
 * stock <= 5, un umbral inventado en el frontend. El contrato MS3 publica
 * `bajo_umbral`, calculado con el umbral efectivo (particular o general).
 */
const part = (id: string, stock: number, belowThreshold: boolean): Part => ({
  id, name: `R${id}`, providerId: '1', providerName: 'P', stock,
  customThreshold: null, effectiveThreshold: belowThreshold ? stock + 1 : 2, belowThreshold,
});

it('cuenta solo los repuestos que MS3 marca bajo su umbral efectivo', () => {
  const data = buildAdminDashboardFromDomain({
    vehicles: [], orders: [], budgets: [], providers: [], notifications: [],
    parts: [part('1', 3, false), part('2', 40, true), part('3', 0, true)],
  } as never);
  expect(data.systemSummary.lowStockParts).toBe('2');
});
