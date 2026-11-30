import { z } from 'zod';

import { mapEvidenceListResponse } from '@/mappers/evidence.mapper';
import { mapOrderResponse } from '@/mappers/order.mapper';
import { budgetDetailsGatewayResponse, budgetsPageGatewayResponse } from '@/mocks/gateway/budgets.gateway';
import { evidencesGatewayResponse } from '@/mocks/gateway/evidences.gateway';
import { ordersGatewayResponse } from '@/mocks/gateway/orders.gateway';
import {
  budgetDetailResponseDtoSchema,
  budgetPageResponseDtoSchema,
} from '@/schemas/budget-dto.schema';
import {
  evidenceDownloadResponseDtoSchema,
  evidenceListResponseDtoSchema,
  evidenceResponseDtoSchema,
} from '@/schemas/evidence-dto.schema';
import { orderListResponseDtoSchema, orderResponseDtoSchema } from '@/schemas/order-dto.schema';
import type { OrderResponseDto } from '@/dto/order.dto';

/**
 * Respuestas incompletas y malformadas de la API Gateway en órdenes, presupuestos y evidencias.
 * La mayoría de los casos parte de una respuesta real anonimizada y cambia un solo campo; los
 * demás usan una respuesta construida en la prueba. Cada rechazo debe ser un único error de Zod
 * que indica la ruta del campo y el problema.
 */

type Path = (string | number)[];

const ORDER = ordersGatewayResponse[0];
const BUDGET = budgetDetailsGatewayResponse[0];
const EVIDENCE = evidencesGatewayResponse[0];

function valueAt(payload: unknown, path: Path): unknown {
  return path.reduce<unknown>(
    (current, key) =>
      current !== null && typeof current === 'object'
        ? (current as Record<string | number, unknown>)[key]
        : undefined,
    payload,
  );
}

/** Copia de `payload` con el campo de `path` reemplazado por `value`. */
function withValue(payload: unknown, path: Path, value: unknown): unknown {
  const copy = structuredClone(payload);
  const parent = valueAt(copy, path.slice(0, -1)) as Record<string | number, unknown>;
  parent[path[path.length - 1]] = value;
  return copy;
}

/** Copia de `payload` sin el campo de `path`. */
function without(payload: unknown, path: Path): unknown {
  const copy = structuredClone(payload);
  const parent = valueAt(copy, path.slice(0, -1)) as Record<string | number, unknown>;
  delete parent[path[path.length - 1]];
  return copy;
}

function typeOf(value: unknown): string {
  if (value === null) return 'null';
  if (Array.isArray(value)) return 'array';
  return typeof value;
}

/** Ruta legible de un error de Zod, como `versiones[0].items[0].cantidad`. */
function readablePath(path: PropertyKey[]): string {
  return path
    .map((key, index) => (typeof key === 'number' ? `[${key}]` : `${index > 0 ? '.' : ''}${String(key)}`))
    .join('');
}

/**
 * Resume la validación: `acepta`, o la ruta y el problema del único error de Zod. El tipo
 * recibido sale del valor enviado en esa ruta (`undefined` si el campo falta).
 */
function outcome(schema: z.ZodType, payload: unknown): string {
  const result = schema.safeParse(payload);
  if (result.success) return 'acepta';
  if (result.error.issues.length !== 1) return `rechaza con ${result.error.issues.length} errores`;

  const [issue] = result.error.issues;
  const route = readablePath(issue.path) || '(respuesta)';
  let problem: string;
  if (issue.code === 'invalid_type') {
    problem = `esperaba ${issue.expected}, recibió ${typeOf(valueAt(payload, issue.path as Path))}`;
  } else if (issue.code === 'invalid_format') {
    problem = `formato ${issue.format} inválido`;
  } else if (issue.code === 'invalid_value') {
    problem = 'valor fuera del contrato';
  } else if (issue.code === 'too_small') {
    problem = 'menor que el mínimo';
  } else {
    problem = issue.code;
  }
  return `rechaza: ${route} (${problem})`;
}

describe('Las respuestas reales anonimizadas cumplen sus esquemas', () => {
  it.each<[string, z.ZodType, unknown]>([
    ['orden', orderResponseDtoSchema, ORDER],
    ['presupuesto', budgetDetailResponseDtoSchema, BUDGET],
    ['página de presupuestos', budgetPageResponseDtoSchema, budgetsPageGatewayResponse],
    ['evidencia', evidenceResponseDtoSchema, EVIDENCE],
  ])('%s', (_, schema, payload) => {
    expect(outcome(schema, payload)).toBe('acepta');
  });
});

describe('Órdenes (OrdenRespuesta)', () => {
  it.each<[string, string]>([
    ['orden_id', 'esperaba number, recibió undefined'],
    ['vehiculo_id', 'esperaba number, recibió undefined'],
    ['ingreso_id', 'esperaba number, recibió undefined'],
    ['estado_codigo', 'esperaba number, recibió undefined'],
    ['mecanico_actual_id', 'esperaba number, recibió undefined'],
    ['creado_por_id', 'esperaba number, recibió undefined'],
    ['creado_en', 'esperaba string, recibió undefined'],
    ['actualizado_en', 'esperaba string, recibió undefined'],
  ])('sin %s', (field, problem) => {
    expect(outcome(orderResponseDtoSchema, without(ORDER, [field]))).toBe(`rechaza: ${field} (${problem})`);
  });

  it.each<[string, string, unknown, string]>([
    ['orden_id como texto', 'orden_id', '201', 'esperaba number, recibió string'],
    ['orden_id con decimales', 'orden_id', 201.5, 'esperaba int, recibió number'],
    ['estado_codigo en null', 'estado_codigo', null, 'esperaba number, recibió null'],
    ['mecanico_actual_id como booleano', 'mecanico_actual_id', true, 'esperaba number, recibió boolean'],
    ['creado_en como número', 'creado_en', 1_700_000_000, 'esperaba string, recibió number'],
    ['creado_en sin zona horaria', 'creado_en', '2026-03-01T10:00:00', 'formato datetime inválido'],
    ['actualizado_en sin hora', 'actualizado_en', '2026-03-01', 'formato datetime inválido'],
    ['devuelto_en (opcional) sin hora', 'devuelto_en', '2026-03-01', 'formato datetime inválido'],
    ['devuelto_por_id (opcional) como texto', 'devuelto_por_id', '5', 'esperaba number, recibió string'],
  ])('%s', (_, field, value, problem) => {
    expect(outcome(orderResponseDtoSchema, withValue(ORDER, [field], value))).toBe(
      `rechaza: ${field} (${problem})`,
    );
  });

  it('mecanico_actual_id en null se acepta, porque el contrato lo permite', () => {
    expect(outcome(orderResponseDtoSchema, withValue(ORDER, ['mecanico_actual_id'], null))).toBe('acepta');
  });

  it('en una lista, el error indica la posición de la orden', () => {
    const list = [ORDER, without(ORDER, ['creado_en'])];

    expect(outcome(orderListResponseDtoSchema, list)).toBe(
      'rechaza: [1].creado_en (esperaba string, recibió undefined)',
    );
  });

  it.each<[string, unknown, string]>([
    ['null', null, 'esperaba object, recibió null'],
    ['texto', '<html></html>', 'esperaba object, recibió string'],
    ['una lista', [ORDER], 'esperaba object, recibió array'],
  ])('una respuesta que es %s se rechaza completa', (_, payload, problem) => {
    expect(outcome(orderResponseDtoSchema, payload)).toBe(`rechaza: (respuesta) (${problem})`);
  });

  it('la app informa un mensaje comprensible, sin detalles técnicos', () => {
    const malformed = without(ORDER, ['creado_en']) as OrderResponseDto;

    expect(() => mapOrderResponse(malformed)).toThrow(
      'El servidor devolvió una orden de trabajo incompleta o inválida.',
    );
  });
});

describe('Presupuestos (PresupuestoDetalle y PaginaPresupuestos)', () => {
  it.each<[string, string]>([
    ['presupuesto_id', 'esperaba number, recibió undefined'],
    ['orden_id', 'esperaba number, recibió undefined'],
    ['creado_en', 'esperaba string, recibió undefined'],
    ['cantidad_versiones', 'esperaba number, recibió undefined'],
    ['ultima_version', 'esperaba number, recibió undefined'],
    ['estado_ultima_version', 'valor fuera del contrato'],
    ['total_ultima_version', 'esperaba string, recibió undefined'],
    ['version_vigente', 'esperaba number, recibió undefined'],
    ['versiones', 'esperaba array, recibió undefined'],
  ])('sin %s', (field, problem) => {
    expect(outcome(budgetDetailResponseDtoSchema, without(BUDGET, [field]))).toBe(
      `rechaza: ${field} (${problem})`,
    );
  });

  it.each<[string, Path, string]>([
    ['una versión sin total', ['versiones', 0, 'total'], 'esperaba string, recibió undefined'],
    ['una versión sin items', ['versiones', 0, 'items'], 'esperaba array, recibió undefined'],
    ['un ítem sin cantidad', ['versiones', 0, 'items', 1, 'cantidad'], 'esperaba string, recibió undefined'],
    ['un ítem sin repuesto_id', ['versiones', 0, 'items', 0, 'repuesto_id'], 'esperaba number, recibió undefined'],
    ['una decisión sin cliente_usuario_id', ['versiones', 0, 'decision', 'cliente_usuario_id'], 'esperaba number, recibió undefined'],
  ])('%s: el error indica la ruta completa', (_, path, problem) => {
    expect(outcome(budgetDetailResponseDtoSchema, without(BUDGET, path))).toBe(
      `rechaza: ${readablePath(path)} (${problem})`,
    );
  });

  it.each<[string, Path, unknown, string]>([
    ['total_ultima_version como número', ['total_ultima_version'], 52000, 'esperaba string, recibió number'],
    ['total_ultima_version con separador de miles', ['total_ultima_version'], '52.000,00', 'formato regex inválido'],
    ['estado_ultima_version fuera del contrato', ['estado_ultima_version'], 'pendiente', 'valor fuera del contrato'],
    ['creado_en con otro formato de fecha', ['creado_en'], '10-03-2026', 'formato datetime inválido'],
    ['versiones como objeto', ['versiones'], {}, 'esperaba array, recibió object'],
    ['un ítem con un tipo fuera del contrato', ['versiones', 0, 'items', 0, 'tipo'], 'servicio', 'valor fuera del contrato'],
    ['un ítem con cantidad negativa', ['versiones', 0, 'items', 0, 'cantidad'], '-1', 'formato regex inválido'],
    ['una decisión fuera del contrato', ['versiones', 0, 'decision', 'decision'], 'aceptado', 'valor fuera del contrato'],
    ['es_modificacion como texto', ['versiones', 0, 'es_modificacion'], 'false', 'esperaba boolean, recibió string'],
  ])('%s', (_, path, value, problem) => {
    expect(outcome(budgetDetailResponseDtoSchema, withValue(BUDGET, path, value))).toBe(
      `rechaza: ${readablePath(path)} (${problem})`,
    );
  });

  it('en una página, el error indica la posición del presupuesto', () => {
    expect(outcome(budgetPageResponseDtoSchema, without(budgetsPageGatewayResponse, ['presupuestos', 1, 'orden_id']))).toBe(
      'rechaza: presupuestos[1].orden_id (esperaba number, recibió undefined)',
    );
  });

  it('una página con total como texto se rechaza', () => {
    expect(outcome(budgetPageResponseDtoSchema, withValue(budgetsPageGatewayResponse, ['total'], '4'))).toBe(
      'rechaza: total (esperaba number, recibió string)',
    );
  });
});

describe('Evidencias (EvidenciaRespuesta y UrlDescargaRespuesta)', () => {
  it.each<[string, string]>([
    ['evidencia_id', 'esperaba string, recibió undefined'],
    ['orden_id', 'esperaba number, recibió undefined'],
    ['presupuesto_id', 'esperaba number, recibió undefined'],
    ['contexto', 'esperaba string, recibió undefined'],
    ['tipo_archivo', 'esperaba string, recibió undefined'],
    ['visible_cliente', 'esperaba boolean, recibió undefined'],
    ['estado', 'esperaba string, recibió undefined'],
    ['nombre_original', 'esperaba string, recibió undefined'],
    ['content_type', 'esperaba string, recibió undefined'],
    ['tamano_bytes', 'esperaba number, recibió undefined'],
    ['creada_en', 'esperaba string, recibió undefined'],
  ])('sin %s', (field, problem) => {
    expect(outcome(evidenceResponseDtoSchema, without(EVIDENCE, [field]))).toBe(`rechaza: ${field} (${problem})`);
  });

  it.each<[string, string, unknown, string]>([
    ['evidencia_id que no es UUID', 'evidencia_id', 'evidencia-1', 'formato uuid inválido'],
    ['orden_id como texto', 'orden_id', '207', 'esperaba number, recibió string'],
    ['orden_id en cero', 'orden_id', 0, 'menor que el mínimo'],
    ['presupuesto_id en cero', 'presupuesto_id', 0, 'menor que el mínimo'],
    ['contexto vacío', 'contexto', '', 'menor que el mínimo'],
    ['tipo_archivo vacío', 'tipo_archivo', '', 'menor que el mínimo'],
    ['estado vacío', 'estado', '', 'menor que el mínimo'],
    ['content_type vacío', 'content_type', '', 'menor que el mínimo'],
    ['visible_cliente como texto', 'visible_cliente', 'true', 'esperaba boolean, recibió string'],
    ['visible_cliente en null', 'visible_cliente', null, 'esperaba boolean, recibió null'],
    ['nombre_original en null', 'nombre_original', null, 'esperaba string, recibió null'],
    ['tamano_bytes negativo', 'tamano_bytes', -1, 'menor que el mínimo'],
    ['tamano_bytes con decimales', 'tamano_bytes', 70.5, 'esperaba int, recibió number'],
    ['creada_en sin hora', 'creada_en', '2026-03-01', 'formato datetime inválido'],
  ])('%s', (_, field, value, problem) => {
    expect(outcome(evidenceResponseDtoSchema, withValue(EVIDENCE, [field], value))).toBe(
      `rechaza: ${field} (${problem})`,
    );
  });

  it('presupuesto_id en null se acepta, porque el contrato lo permite', () => {
    expect(outcome(evidenceResponseDtoSchema, withValue(EVIDENCE, ['presupuesto_id'], null))).toBe('acepta');
  });

  it('en una lista, el error indica la posición de la evidencia', () => {
    const list = [EVIDENCE, without(EVIDENCE, ['creada_en'])];

    expect(outcome(evidenceListResponseDtoSchema, list)).toBe(
      'rechaza: [1].creada_en (esperaba string, recibió undefined)',
    );
  });

  it.each<[string, unknown, string]>([
    ['sin url', { expira_en: 300 }, 'rechaza: url (esperaba string, recibió undefined)'],
    ['con una url que no es http ni https', { url: 'ftp://almacenamiento.example/archivo.png', expira_en: 300 }, 'rechaza: url (formato url inválido)'],
    ['sin expira_en', { url: 'https://almacenamiento.example/archivo.png' }, 'rechaza: expira_en (esperaba number, recibió undefined)'],
    ['con expira_en en cero', { url: 'https://almacenamiento.example/archivo.png', expira_en: 0 }, 'rechaza: expira_en (menor que el mínimo)'],
  ])('enlace de descarga %s', (_, payload, expected) => {
    expect(outcome(evidenceDownloadResponseDtoSchema, payload)).toBe(expected);
  });

  it('la app informa un mensaje comprensible, sin detalles técnicos', () => {
    expect(() => mapEvidenceListResponse([without(EVIDENCE, ['creada_en'])])).toThrow(
      'La respuesta del servicio de evidencias no es válida.',
    );
  });
});
