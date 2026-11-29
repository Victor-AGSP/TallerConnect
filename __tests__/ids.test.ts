import { parsePositiveId } from '@/utils/ids';

describe('parsePositiveId: identificador entero positivo del contrato', () => {
  it.each([
    ['15', 15],
    ['1', 1],
    ['2026', 2026],
  ])('convierte "%s" en %p', (texto, esperado) => {
    expect(parsePositiveId(texto)).toBe(esperado);
  });

  it.each([
    ['0', 'cero'],
    ['01', 'cero a la izquierda'],
    ['-1', 'negativo'],
    ['1.5', 'decimal'],
    ['1e3', 'notación exponencial'],
    ['abc', 'texto'],
    ['', 'vacío'],
    [' 5', 'espacio inicial'],
    ['5 ', 'espacio final'],
  ])('rechaza "%s" (%s)', (texto) => {
    expect(parsePositiveId(texto)).toBeNull();
  });
});