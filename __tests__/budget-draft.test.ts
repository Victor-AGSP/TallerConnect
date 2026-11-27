import {
  BUDGET_MAX_ITEMS,
  type DraftItem,
  draftSignature,
  draftSubtotal,
  draftTotal,
  toDraftItems,
  validateDraft,
} from '@/components/budgets/budget-draft';

const part = (patch: Partial<DraftItem> = {}): DraftItem => ({
  key: 'k1',
  type: 'repuesto',
  description: 'Pastillas de freno',
  partId: '12',
  providerName: 'Frenos Chile',
  quantity: '2',
  unitPrice: '15000',
  ...patch,
});

describe('borrador de ítems del presupuesto (ItemEntrada de MS3)', () => {
  it('genera el cuerpo del contrato con decimales como texto y repuesto_id numérico', () => {
    const result = validateDraft([
      part(),
      part({ key: 'k2', type: 'mano_de_obra', description: 'Cambio', partId: null, quantity: '1,5', unitPrice: '' }),
    ]);

    expect(result).toEqual({
      ok: true,
      payload: [
        { tipo: 'repuesto', descripcion: 'Pastillas de freno', cantidad: '2', precio_unitario: '15000', repuesto_id: 12 },
        // Sin precio: el mecánico puede proponer ítems y el contrato usa 0 por defecto.
        { tipo: 'mano_de_obra', descripcion: 'Cambio', cantidad: '1.5', precio_unitario: '0' },
      ],
    });
  });

  it.each([
    ['descripción vacía', part({ description: '  ' })],
    ['descripción de más de 200 caracteres', part({ description: 'x'.repeat(201) })],
    ['cantidad 0', part({ quantity: '0' })],
    ['cantidad negativa', part({ quantity: '-1' })],
    ['cantidad con 3 decimales', part({ partId: null, quantity: '1.234' })],
    ['repuesto del inventario con cantidad fraccionaria', part({ quantity: '1.5' })],
    ['precio negativo', part({ unitPrice: '-5' })],
    ['precio no numérico', part({ unitPrice: 'abc' })],
  ])('rechaza %s sin generar cuerpo', (_case, item) => {
    const result = validateDraft([item]);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors.k1).toBeTruthy();
  });

  it('acepta repuestos sin vínculo al inventario (repuesto_id es opcional)', () => {
    const result = validateDraft([part({ partId: null, quantity: '0.5' })]);
    expect(result.ok).toBe(true);
  });

  it(`limita la versión a ${BUDGET_MAX_ITEMS} ítems`, () => {
    const items = Array.from({ length: BUDGET_MAX_ITEMS + 1 }, (_, i) => part({ key: `k${i}`, partId: String(i + 1) }));
    expect(validateDraft(items).ok).toBe(false);
  });

  it('calcula subtotales y total redondeados a 2 decimales', () => {
    expect(draftSubtotal(part({ quantity: '3', unitPrice: '1000.10' }))).toBe(3000.3);
    expect(draftSubtotal(part({ unitPrice: '' }))).toBe(0);
    expect(draftSubtotal(part({ quantity: 'x' }))).toBeNull();
    expect(draftTotal([part(), part({ key: 'k2', quantity: '1', unitPrice: '500' })])).toBe(30500);
  });

  it('convierte los ítems del MS3 y detecta cambios sin guardar', () => {
    const draft = toDraftItems([
      {
        id: '7',
        type: 'repuesto',
        description: 'Filtro',
        quantity: '2.00',
        unitPrice: '8000.00',
        subtotal: '16000.00',
        partId: '3',
        partName: 'Filtro',
        supplierName: 'Repuestos del Sur',
      },
    ]);

    expect(draft[0]).toMatchObject({ quantity: '2', unitPrice: '8000', partId: '3', providerName: 'Repuestos del Sur' });
    expect(draftSignature(draft)).toBe(draftSignature([{ ...draft[0], key: 'otra' }]));
    expect(draftSignature(draft)).not.toBe(draftSignature([{ ...draft[0], quantity: '3' }]));
  });
});
