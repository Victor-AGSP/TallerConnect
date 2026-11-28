/** Criterios del dataset QA de la orden 1. Sin red, credenciales ni efectos. */
export const QA_ACCOUNTS = Object.freeze({ cliente: 'cliente@pruebas.cl', mecanico: 'mecanico@pruebas.cl', administrador: 'administrador@pruebas.cl' });
export const QA_ROLES = Object.keys(QA_ACCOUNTS);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const EVIDENCE_FIELDS = ['evidencia_id', 'orden_id', 'presupuesto_id', 'contexto', 'tipo_archivo', 'visible_cliente', 'estado', 'nombre_original', 'content_type', 'tamano_bytes', 'creada_en'];
const money = (value) => value !== null && value !== '' && Number.isFinite(Number(value));
const equalMoney = (a, b) => money(a) && money(b) && Math.abs(Number(a) - Number(b)) < 0.005;

export function validMe(role, data) {
  return data?.email === QA_ACCOUNTS[role] && data?.roles?.[0] === role && data?.is_active === true && Number.isSafeInteger(data?.id) && data.id > 0;
}

export function validIdentities(responses) {
  return QA_ROLES.every((role) => responses[role]?.status === 200 && validMe(role, responses[role].json)) &&
    new Set(QA_ROLES.map((role) => responses[role]?.json?.id)).size === 3;
}

export function validTtl(ttl) {
  // MS1 no emite iat: se permite el pequeño desfase del reloj de observación.
  return Number.isFinite(ttl) && Math.abs(ttl - 3600) <= 5;
}

export function validApprovedBudget(data, orderId = 1) {
  const versions = data?.versiones;
  if (!Array.isArray(versions) || !versions.length) return false;
  const last = versions.at(-1);
  const items = last?.items ?? last?.itemes;
  if (!Array.isArray(items) || !items.length) return false;
  const validItems = items.every((item) => money(item.cantidad) && Number(item.cantidad) > 0 && money(item.precio_unitario) && Number(item.precio_unitario) >= 0 && equalMoney(item.subtotal, Number(item.cantidad) * Number(item.precio_unitario)));
  const sum = items.reduce((total, item) => total + Number(item.subtotal), 0);
  return Number(data.orden_id) === orderId && data.estado_ultima_version === 'aprobada' && last.estado === 'aprobada' &&
    data.version_vigente === last.numero && data.ultima_version === last.numero && Number.isInteger(last.numero) && last.numero > 0 &&
    last.decision?.decision === 'aprobado' && /^2026-11-15T/.test(last.decision.fecha_hora ?? '') &&
    validItems && equalMoney(last.total, sum) && equalMoney(last.total, 52000) && items.some((item) => Number(item.cantidad) === 1.5);
}

export function validEvidenceList(role, rows, total, orderId = 1) {
  const expected = role === 'cliente' ? 2 : 3;
  return Array.isArray(rows) && rows.length === expected && total !== null && String(total).trim() !== '' && Number(total) === rows.length &&
    new Set(rows.map((row) => row.evidencia_id)).size === rows.length && rows.every((row) =>
      EVIDENCE_FIELDS.every((field) => Object.hasOwn(row, field)) && UUID.test(row.evidencia_id) && row.orden_id === orderId &&
      (row.presupuesto_id === null || Number.isSafeInteger(row.presupuesto_id) && row.presupuesto_id > 0) &&
      typeof row.visible_cliente === 'boolean' && row.estado === 'confirmada' &&
      ['contexto', 'tipo_archivo', 'nombre_original', 'content_type'].every((field) => typeof row[field] === 'string' && row[field].length > 0) &&
      Number.isSafeInteger(row.tamano_bytes) && row.tamano_bytes > 0 && Number.isFinite(Date.parse(row.creada_en)) &&
      (role !== 'cliente' || row.visible_cliente === true));
}

export function validDownloadUrl(target, expiresIn, cacheControl) {
  return target?.protocol === 'https:' && target.hostname === 'ms4-tallerconnect.inf.uct.cl' && !target.username && !target.password &&
    [...target.searchParams].some(([key, value]) => /^(X-Amz-Signature|Signature)$/i.test(key) && value.length > 0) &&
    Number.isInteger(expiresIn) && expiresIn > 0 && /(?:^|,)\s*no-store\s*(?:,|$)/i.test(cacheControl ?? '');
}

export function validImagePrefix(status, headers, bytes) {
  if (![200, 206].includes(status) || !bytes.length || bytes.length > 65536) return false;
  const mime = (headers.get('content-type') ?? '').split(';')[0].trim().toLowerCase();
  const signature = mime === 'image/png' ? bytes.subarray(0, 8).toString('hex') === '89504e470d0a1a0a'
    : mime === 'image/jpeg' ? bytes.subarray(0, 3).toString('hex') === 'ffd8ff'
      : mime === 'image/webp' && bytes.subarray(0, 4).toString() === 'RIFF' && bytes.subarray(8, 12).toString() === 'WEBP';
  if (!signature) return false;
  if (status === 206) {
    const range = /^bytes 0-(\d+)\/(\d+)$/.exec(headers.get('content-range') ?? '');
    return !!range && Number(range[1]) + 1 === bytes.length && Number(range[2]) >= bytes.length;
  }
  const length = headers.get('content-length');
  return length !== null && Number(length) === bytes.length;
}

export const REQUIRED_QA_CASES = Object.freeze([
  ...['MEC', 'ADM', 'CLI'].flatMap((tag) => [`AUTH-${tag}-01`, `AUTH-${tag}-02`, `PRE-${tag}-01`, `PRE-${tag}-02`, `EVI-${tag}-01`, `SES-06-${tag}`]),
  ...Array.from({ length: 8 }, (_, n) => `MEC-0${n + 1}`),
  ...Array.from({ length: 8 }, (_, n) => `ADM-0${n + 1}`),
  ...Array.from({ length: 7 }, (_, n) => `CLI-0${n + 1}`),
  ...Array.from({ length: 9 }, (_, n) => `MS4-0${n + 1}`),
  'MS4-06-F', 'MS4-07-F', 'MS4-08-F', 'SES-01', 'SES-02', 'SES-03', 'SES-04', 'SES-05',
]);

export function qaExitCode(rows, required = REQUIRED_QA_CASES) {
  const ids = rows.map((row) => row.id);
  return rows.length > 0 && new Set(ids).size === ids.length && rows.every((row) => row.resultado === 'PASS') && required.every((id) => ids.includes(id)) ? 0 : 1;
}

/** Redacción defensiva para textos libres; los tokens y enlaces no se guardan. */
export function redactQaText(value) {
  return String(value ?? '')
    .replace(/eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g, '[JWT omitido]')
    .replace(/Bearer\s+[^\s"',;]+/gi, 'Bearer [omitido]')
    .replace(/https?:\/\/[^\s"'<>]+/g, (url) => /[?&](?:X-Amz-|Signature=)/i.test(url) ? '[URL firmada omitida]' : url)
    .replace(/((?:password|contraseña|QA_PASS_\w+)\s*[:=]\s*)[^\s,;]+/gi, '$1[omitida]');
}
