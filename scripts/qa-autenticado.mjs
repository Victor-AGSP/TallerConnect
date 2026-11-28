#!/usr/bin/env node
/**
 * TallerConnect — QA autenticado de solo lectura (fase 5.3).
 *
 * Única escritura permitida: POST /auth/login (una vez por rol, sin reintentos
 * para no acercarse al bloqueo de MS1 de 5 fallos). Todo lo demás es GET,
 * secuencial y con pausa entre solicitudes. Ninguna salida contiene tokens,
 * cabeceras Authorization, contraseñas ni URL firmadas completas.
 *
 * Credenciales: QA_CRED_FILE apunta a un archivo 0600 fuera del repositorio con
 * QA_PASS_CLIENTE / QA_PASS_MECANICO / QA_PASS_ADMINISTRADOR en base64
 * (lo crea un `read -s` en la terminal del usuario). Nunca se pasan por argv.
 *
 * Uso: QA_CRED_FILE=/ruta/qa.env node scripts/qa-autenticado.mjs --out <dir>
 *      node scripts/qa-autenticado.mjs --dry-run
 */
import { Buffer } from 'node:buffer';
import { execFileSync } from 'node:child_process';
import { readFileSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { validApprovedBudget, validEvidenceList, validIdentities, validMe, validTtl, validDownloadUrl, validImagePrefix, qaExitCode, REQUIRED_QA_CASES, redactQaText } from './qa-validation.mjs';

const GATEWAY = 'https://api-tallerconnect.inf.uct.cl/api';
const PAUSE_MS = 400;
const TIMEOUT_MS = 20000;
const ORDER_ID = 1;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const ACCOUNTS = {
  cliente: 'cliente@pruebas.cl',
  mecanico: 'mecanico@pruebas.cl',
  administrador: 'administrador@pruebas.cl',
};
const MOBILE_ROLES = ['administrador', 'mecanico', 'cliente'];
/** `ORDER_STATUS_BY_CODE` de src/constants/orderStatus.ts (contrato MS2 `estado_codigo`). */
const ORDER_STATUS = { 1: 'recibido', 2: 'esperando_diagnostico', 3: 'esperando_aprobacion_presupuesto', 4: 'esperando_repuestos', 5: 'en_reparacion', 6: 'listo_para_entrega', 7: 'entregado', 8: 'cancelado' };
const CLOSED = [7, 8];
const statusOf = (o) => ORDER_STATUS[o.estado_codigo] ?? `codigo_${o.estado_codigo}`;
const orderStatusCount = (rows) => rows.reduce((acc, o) => ({ ...acc, [statusOf(o)]: (acc[statusOf(o)] ?? 0) + 1 }), {});

const args = process.argv.slice(2);
const outDir = args.includes('--out') ? args[args.indexOf('--out') + 1] : null;
const dryRun = args.includes('--dry-run');
const results = [];
const facts = {};
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

let commit = 'desconocido';
try {
  commit = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
} catch {
  /* fuera de git */
}

function readCredentials() {
  const file = process.env.QA_CRED_FILE;
  if (!file) throw new Error('Falta QA_CRED_FILE.');
  if ((statSync(file).mode & 0o077) !== 0) throw new Error('QA_CRED_FILE debe tener permisos 0600.');
  const values = {};
  for (const line of readFileSync(file, 'utf8').split('\n')) {
    const match = /^QA_PASS_(CLIENTE|MECANICO|ADMINISTRADOR)=(.+)$/.exec(line.trim());
    if (match) values[match[1].toLowerCase()] = Buffer.from(match[2], 'base64').toString('utf8');
  }
  return values;
}

/** Ruta sin identificadores opacos (UUID) ni parámetros sensibles. */
function sanitizePath(route) {
  return route.replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, '{uuid}');
}

function shortId(uuid) {
  return typeof uuid === 'string' ? `${uuid.slice(0, 8)}…` : String(uuid);
}

async function http(method, route, { token, body, params } = {}) {
  if (method !== 'GET' && !(method === 'POST' && route === '/auth/login')) throw new Error('Método/ruta fuera del alcance QA de solo lectura.');
  const url = new URL(`${GATEWAY}${route}`);
  for (const [key, value] of Object.entries(params ?? {})) url.searchParams.set(key, String(value));
  const headers = { Accept: 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body) headers['Content-Type'] = 'application/json';
  const started = Date.now();
  try {
    const response = await fetch(url, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
      redirect: 'manual',
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const text = await response.text();
    let json = null;
    try {
      json = text ? JSON.parse(text) : null;
    } catch {
      json = null;
    }
    return {
      status: response.status,
      ms: Date.now() - started,
      json,
      total: response.headers.get('x-total-count'),
      cacheControl: response.headers.get('cache-control'),
      display: `${sanitizePath(url.pathname.replace(/^\/api/, ''))}${url.search}`,
    };
  } catch (error) {
    return { status: 0, ms: Date.now() - started, json: null, error: error?.name ?? 'Error', display: sanitizePath(route) };
  } finally {
    await sleep(PAUSE_MS);
  }
}

function record(entry) {
  const row = {
    id: entry.id,
    ticket: entry.ticket,
    rol: entry.rol,
    metodo: entry.metodo ?? 'GET',
    ruta: entry.ruta,
    http: entry.http ?? '',
    ms: entry.ms ?? '',
    esperado: entry.esperado,
    obtenido: entry.obtenido,
    resultado: entry.resultado,
    evidencia: entry.evidencia ?? '',
    fecha: new Date().toISOString(),
    commit,
  };
  for (const key of ['ruta', 'esperado', 'obtenido', 'evidencia']) row[key] = redactQaText(row[key]);
  results.push(row);
  console.log(`${row.resultado.padEnd(7)} ${row.id.padEnd(9)} ${row.rol.padEnd(13)} ${row.metodo} ${row.ruta} → ${row.http} (${row.ms} ms) ${row.obtenido}`);
  return row;
}

/** GET con un código esperado; la verificación funcional se añade con `check`. */
async function expectGet(id, ticket, rol, token, route, expectedStatus, esperado, check, params) {
  const res = await http('GET', route, { token, params });
  let resultado = res.status === expectedStatus ? 'PASS' : 'FAIL';
  let obtenido = res.error ? `error de red (${res.error})` : `HTTP ${res.status}`;
  let evidencia = '';
  if (res.status === expectedStatus && check) {
    try {
      const outcome = check(res);
      resultado = outcome.ok ? 'PASS' : 'FAIL';
      obtenido = outcome.obtenido;
      evidencia = outcome.evidencia ?? '';
    } catch (error) {
      resultado = 'FAIL';
      obtenido = `contrato inesperado (${error?.name ?? 'Error'})`;
    }
  }
  if (res.status === 0 || res.status >= 500) resultado = 'BLOCKED';
  record({ id, ticket, rol, ruta: res.display, http: res.status, ms: res.ms, esperado, obtenido, resultado, evidencia });
  return res;
}

function decodeJwtClaims(token) {
  const [, payload] = token.split('.');
  const claims = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
  // Solo se conservan claims no sensibles para la evidencia.
  return { iat: claims.iat ?? null, exp: claims.exp, issuedSeenAt: Math.floor(Date.now() / 1000), claimNames: Object.keys(claims).sort().join(',') };
}

function asList(json, key) {
  if (Array.isArray(json)) return json;
  if (json && Array.isArray(json[key])) return json[key];
  throw new Error(`se esperaba un array o «${key}»`);
}

async function login(rol, password) {
  const res = await http('POST', '/auth/login', { body: { email: ACCOUNTS[rol], password } });
  let ok = res.status === 200 && typeof res.json?.access_token === 'string' && res.json.access_token.length > 0 && res.json.token_type === 'bearer' && validMe(rol, res.json.user);
  let evidencia = '';
  let claims = null;
  if (ok) {
    try {
      claims = decodeJwtClaims(res.json.access_token);
      const raw = JSON.parse(Buffer.from(res.json.access_token.split('.')[1], 'base64url').toString('utf8'));
      ok = typeof raw.sub === 'string' && raw.sub.length > 0 && raw.roles?.[0] === rol && validTtl(claims.exp - (claims.iat ?? claims.issuedSeenAt));
      if (ok) evidencia = `token_type=${res.json.token_type}; claims=${claims.claimNames}; ttl≈${claims.exp - (claims.iat ?? claims.issuedSeenAt)}s; exp=${new Date(claims.exp * 1000).toISOString()}; user.roles=${JSON.stringify(res.json.user?.roles)}`;
    } catch { ok = false; claims = null; }
  }
  record({
    id: `AUTH-${rol.slice(0, 3).toUpperCase()}-01`, ticket: 'SCRUM-158', rol, metodo: 'POST', ruta: '/auth/login',
    http: res.status, ms: res.ms, esperado: '200 con access_token y user', resultado: ok ? 'PASS' : res.status >= 500 || res.status === 0 ? 'BLOCKED' : 'FAIL',
    obtenido: ok ? 'token emitido (no registrado)' : `HTTP ${res.status}`, evidencia,
  });
  facts[rol] = { claims, loginUserRoles: res.json?.user?.roles };
  return ok ? res.json.access_token : null;
}

async function checkMe(rol, token) {
  await expectGet(`AUTH-${rol.slice(0, 3).toUpperCase()}-02`, 'SCRUM-158', rol, token, '/auth/me', 200,
    `email ${ACCOUNTS[rol]}, roles[0]=${rol}, activo`, (res) => {
      const roles = res.json.roles;
      const mobileRole = roles?.[0];
      const ok = validMe(rol, res.json) && MOBILE_ROLES.includes(mobileRole);
      return { ok, obtenido: `roles=${JSON.stringify(roles)}; is_active=${res.json.is_active}; email coincide=${res.json.email === ACCOUNTS[rol]}`, evidencia: `campos=${Object.keys(res.json).sort().join(',')}` };
    });
}

async function sessionChecks(tokens) {
  const ticket = 'SCRUM-144';
  // 1) Token sintácticamente inválido.
  await expectGet('SES-01', ticket, 'anónimo', 'tallerconnect-qa-token-invalido', '/auth/me', 401, '401 token inválido');
  // 2) Token real con firma alterada (simula manipulación; no es caducidad).
  const base = tokens.cliente;
  if (base) {
    const [h, p, s] = base.split('.');
    const tampered = `${h}.${p}.${s.slice(0, -4)}${s.slice(-4) === 'AAAA' ? 'BBBB' : 'AAAA'}`;
    await expectGet('SES-02', ticket, 'cliente', tampered, '/ordenes', 401, '401 firma alterada', null, { limite: 1, desde: 0 });
    // 3) Token con exp en el pasado y firma original: debe rechazarse (exp no coincide con la firma).
    const claims = JSON.parse(Buffer.from(p, 'base64url').toString('utf8'));
    claims.exp = Math.floor(Date.now() / 1000) - 3600;
    const expired = `${h}.${Buffer.from(JSON.stringify(claims)).toString('base64url')}.${s}`;
    await expectGet('SES-03', ticket, 'cliente', expired, '/auth/me', 401, '401 exp pasado simulado (firma inválida)');
  }
  // 4) Sin cabecera Authorization.
  await expectGet('SES-04', ticket, 'anónimo', null, '/ordenes', 401, '401 sin credenciales', null, { limite: 1, desde: 0 });
  // 5) Aislamiento: cada token identifica a su propio usuario.
  const identities = {};
  for (const rol of Object.keys(ACCOUNTS)) {
    if (!tokens[rol]) continue;
    const res = await http('GET', '/auth/me', { token: tokens[rol] });
    identities[rol] = res;
  }
  const distinct = validIdentities(identities);
  record({ id: 'SES-05', ticket, rol: 'todos', ruta: '/auth/me', http: Object.keys(ACCOUNTS).map((role) => identities[role]?.status ?? 'NOT_RUN').join('/'), ms: '', esperado: 'tres identidades correctas y distintas, HTTP 200', obtenido: distinct ? 'identidades correctas y distintas por token' : 'identidad, rol, respuesta o token faltante/inválido', resultado: distinct ? 'PASS' : 'FAIL' });
  // 6) TTL emitido.
  for (const rol of Object.keys(facts)) {
    const c = facts[rol]?.claims;
    if (!c) continue;
    const ttl = c.exp - (c.iat ?? c.issuedSeenAt);
    record({ id: `SES-06-${rol.slice(0, 3).toUpperCase()}`, ticket, rol, metodo: '—', ruta: '(claims JWT)', http: '', ms: '', esperado: 'exp declarado; TTL MS1 por defecto 3600 s',
      obtenido: `ttl${c.iat ? '' : '≈ (sin iat; exp − hora local del login)'}=${ttl}s; exp=${new Date(c.exp * 1000).toISOString()}`, resultado: validTtl(ttl) ? 'PASS' : 'FAIL',
      evidencia: 'Caducidad natural NO observada en esta ejecución (requiere esperar al exp).' });
  }
}

async function evidenceDownload(id, rol, token, evidenceId) {
  const res = await http('GET', `/evidencias/${evidenceId}/descarga`, { token });
  if (res.status !== 200) {
    record({ id, ticket: 'SCRUM-164', rol, ruta: res.display, http: res.status, ms: res.ms, esperado: '200 url firmada + expira_en', obtenido: `HTTP ${res.status}`, resultado: res.status >= 500 || res.status === 0 ? 'BLOCKED' : 'FAIL' });
    return;
  }
  const { url, expira_en: expiresIn } = res.json ?? {};
  let target;
  try {
    target = new URL(url);
  } catch {
    record({ id, ticket: 'SCRUM-164', rol, ruta: res.display, http: 200, ms: res.ms, esperado: 'url válida', obtenido: 'url ausente o inválida', resultado: 'FAIL' });
    return;
  }
  const signed = [...target.searchParams.keys()].some((key) => /^(X-Amz-Signature|Signature)$/i.test(key));
  const urlOk = validDownloadUrl(target, expiresIn, res.cacheControl);
  record({ id, ticket: 'SCRUM-164', rol, ruta: res.display, http: 200, ms: res.ms, esperado: 'URL https firmada, host público, expira_en>0, Cache-Control no-store',
    obtenido: `host=${target.hostname}; https=${target.protocol === 'https:'}; firmada=${signed}; expira_en=${expiresIn}s; cache-control=${res.cacheControl}`, resultado: urlOk ? 'PASS' : 'FAIL',
    evidencia: 'URL completa no registrada' });
  if (!urlOk) return;
  // Recuperación limitada: primeros 64 KiB, sin seguir redirecciones, sin guardar el archivo.
  const started = Date.now();
  try {
    const file = await fetch(target, { headers: { Range: 'bytes=0-65535' }, redirect: 'manual', signal: AbortSignal.timeout(TIMEOUT_MS) });
    // Limita la lectura aun si el servidor ignora Range. Solo se valida el prefijo.
    const reader = file.body?.getReader();
    const chunks = [];
    let size = 0;
    if (reader) {
      try {
        while (size <= 65536) {
          const { done, value } = await reader.read();
          if (done) break;
          size += value.length;
          if (size > 65536) break;
          chunks.push(Buffer.from(value));
        }
      } finally { await reader.cancel(); }
    }
    const bytes = size > 65536 ? Buffer.alloc(0) : Buffer.concat(chunks);
    const total = file.headers.get('content-range')?.split('/')[1] ?? file.headers.get('content-length');
    const image = validImagePrefix(file.status, file.headers, bytes);
    record({ id: `${id}-F`, ticket: 'SCRUM-164', rol, ruta: `GET https://${target.hostname}/{objeto-firmado}`, http: file.status, ms: Date.now() - started,
      esperado: '200/206 imagen', obtenido: `content-type=${file.headers.get('content-type')}; tamaño=${total} B; leídos=${bytes.length} B; firma binaria imagen=${image}`,
      resultado: image ? 'PASS' : 'FAIL', evidencia: 'prefijo y cabeceras coherentes; no decodifica ni certifica la imagen completa; contenido descartado en memoria' });
  } catch (error) {
    record({ id: `${id}-F`, ticket: 'SCRUM-164', rol, ruta: `GET https://${target.hostname}/{objeto-firmado}`, http: 0, ms: Date.now() - started, esperado: '200/206 imagen', obtenido: `error ${error?.name}`, resultado: 'BLOCKED' });
  }
  await sleep(PAUSE_MS);
}

function summarizeEvidence(list) {
  return list.map((e) => `${shortId(e.evidencia_id ?? e.id)}:${e.contexto ?? e.categoria}/${e.estado}/visible_cliente=${e.visible_cliente}/orden=${e.orden_id}`).join('; ');
}

async function budgetChecks(rol, token, ticket) {
  const tag = rol.slice(0, 3).toUpperCase();
  const list = await expectGet(`PRE-${tag}-01`, ticket, rol, token, '/presupuestos', 200, `presupuesto de la orden ${ORDER_ID}`, (res) => {
    const rows = asList(res.json, 'presupuestos');
    const own = rows.filter((b) => Number(b.orden_id) === ORDER_ID);
    return { ok: own.length === 1, obtenido: `${rows.length} presupuesto(s) para orden_id=${ORDER_ID}`, evidencia: own[0] ? `campos=${Object.keys(own[0]).sort().join(',')}` : '' };
  }, { orden_id: ORDER_ID });
  const rows = list.status === 200 ? asList(list.json, 'presupuestos').filter((b) => Number(b.orden_id) === ORDER_ID) : [];
  if (!rows[0]) return;
  const budgetId = rows[0].presupuesto_id ?? rows[0].id;
  await expectGet(`PRE-${tag}-02`, ticket, rol, token, `/presupuestos/${budgetId}`, 200, 'versión aprobada con ítems y total coherentes', (res) => {
    const versions = res.json.versiones ?? [];
    const last = versions[versions.length - 1];
    if (!last) return { ok: false, obtenido: 'sin versiones' };
    const items = last.items ?? last.itemes ?? [];
    const sum = items.reduce((acc, it) => acc + Number(it.subtotal ?? Number(it.cantidad) * Number(it.precio_unitario)), 0);
    const decision = last.decision ?? null;
    const detail = items.map((it) => `${it.descripcion}: ${it.cantidad} x ${it.precio_unitario} = ${it.subtotal ?? '?'}`).join(' | ');
    facts[`budget_${rol}`] = { budgetId, estado: res.json.estado_ultima_version, vigente: res.json.version_vigente, version: last.numero, total: last.total, items: detail, decision: decision ? { decision: decision.decision, fecha: decision.fecha_hora, motivo: decision.motivo } : null, versionKeys: Object.keys(last).sort() };
    const ok = validApprovedBudget(res.json, ORDER_ID);
    return { ok, obtenido: `presupuesto ${budgetId}; estado_ultima_version=${res.json.estado_ultima_version}; vigente=${res.json.version_vigente}; versión=${last.numero} (${last.estado}); ${items.length} ítem(s); total=${last.total}; suma ítems=${sum}`, evidencia: `${detail}; decisión=${JSON.stringify(facts[`budget_${rol}`].decision)}` };
  });
}

async function evidenceList(rol, token, ticket) {
  const tag = rol.slice(0, 3).toUpperCase();
  const res = await expectGet(`EVI-${tag}-01`, ticket, rol, token, '/evidencias', 200, rol === 'cliente' ? 'solo visibles, confirmadas, orden 1' : 'no eliminadas de la orden 1', (r) => {
    const list = asList(r.json, 'evidencias');
    const sameOrder = list.every((e) => Number(e.orden_id) === ORDER_ID);
    const uuids = list.every((e) => UUID.test(e.evidencia_id ?? e.id));
    const clientScope = rol !== 'cliente' || list.every((e) => e.visible_cliente === true && e.estado === 'confirmada');
    facts[`evidence_${rol}`] = list.map((e) => ({ id: e.evidencia_id ?? e.id, contexto: e.contexto, estado: e.estado, visible: e.visible_cliente }));
    return { ok: validEvidenceList(rol, list, r.total, ORDER_ID), obtenido: `${list.length} evidencia(s); X-Total-Count=${r.total}; orden correcta=${sameOrder}; UUID=${uuids}; alcance cliente=${clientScope}`, evidencia: `${summarizeEvidence(list)}; campos=${list[0] ? Object.keys(list[0]).sort().join(',') : '—'}` };
  }, { orden_id: ORDER_ID });
  return res;
}

/**
 * Caducidad natural: un login del Cliente, GET /auth/me inmediato (200) y otro
 * pasado `exp` + 60 s con el mismo token en memoria (401 esperado).
 */
async function expiryCheck() {
  const credentials = readCredentials();
  const token = await login('cliente', credentials.cliente);
  for (const key of Object.keys(credentials)) delete credentials[key];
  if (!token) { process.exitCode = 1; return; }
  await expectGet('SES-07a', 'SCRUM-144', 'cliente', token, '/auth/me', 200, '200 antes de exp');
  const waitMs = facts.cliente.claims.exp * 1000 + 60000 - Date.now();
  console.log(`Esperando ${Math.round(waitMs / 1000)} s hasta exp + 60 s…`);
  await sleep(Math.max(0, waitMs));
  await expectGet('SES-07b', 'SCRUM-144', 'cliente', token, '/auth/me', 401, '401 tras caducidad natural (exp + 60 s)');
  await expectGet('SES-07c', 'SCRUM-144', 'cliente', token, '/ordenes', 401, '401 tras caducidad natural en MS2', null, { limite: 1, desde: 0 });
  if (outDir) {
    const csvCols = ['id', 'ticket', 'rol', 'metodo', 'ruta', 'http', 'ms', 'esperado', 'obtenido', 'resultado', 'evidencia', 'fecha', 'commit'];
    const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    writeFileSync(path.join(outDir, 'qa-caducidad-natural.csv'), `${[csvCols.join(','), ...results.map((r) => csvCols.map((k) => esc(r[k])).join(','))].join('\n')}\n`);
  }
  process.exitCode = results.some((r) => r.resultado !== 'PASS') ? 1 : 0;
}

async function main() {
  if (dryRun) {
    console.log('DRY RUN — sin solicitudes. Gateway:', GATEWAY);
    return;
  }
  if (args.includes('--expiry')) return expiryCheck();
  const credentials = readCredentials();
  const tokens = {};
  for (const rol of ['mecanico', 'administrador', 'cliente']) {
    tokens[rol] = credentials[rol] ? await login(rol, credentials[rol]) : null;
    if (!credentials[rol]) record({ id: `AUTH-${rol.slice(0, 3).toUpperCase()}-01`, ticket: 'SCRUM-158', rol, metodo: 'POST', ruta: '/auth/login', esperado: 'login', obtenido: 'sin credencial', resultado: 'NOT_RUN' });
  }
  for (const key of Object.keys(credentials)) delete credentials[key];

  for (const rol of ['cliente', 'mecanico', 'administrador']) if (tokens[rol]) await checkMe(rol, tokens[rol]);

  // ---------- Mecánico ----------
  const m = tokens.mecanico;
  if (m) {
    await expectGet('MEC-01', 'SCRUM-158', 'mecanico', m, '/vehiculos/asignados', 200, 'vehículos asignados (array)', (r) => ({ ok: Array.isArray(r.json), obtenido: `${r.json.length} vehículo(s); X-Total-Count=${r.total}` }), { limite: 100, desde: 0 });
    await expectGet('MEC-02', 'SCRUM-158', 'mecanico', m, '/vehiculos', 403, '403: listado general reservado a Cliente/Administrador', null, { limite: 1, desde: 0 });
    await expectGet('MEC-03', 'SCRUM-158', 'mecanico', m, '/ordenes', 200, 'órdenes asignadas, incluye la 1', (r) => {
      const ids = r.json.map((o) => o.orden_id);
      facts.mecanicoOrders = ids;
      return { ok: ids.includes(ORDER_ID), obtenido: `${ids.length} orden(es); estados=${JSON.stringify(orderStatusCount(r.json))}` };
    }, { limite: 100, desde: 0 });
    await expectGet('MEC-04', 'SCRUM-158', 'mecanico', m, `/ordenes/${ORDER_ID}`, 200, 'detalle orden 1', (r) => ({ ok: r.json.orden_id === ORDER_ID, obtenido: `estado=${statusOf(r.json)}; vehiculo_id=${r.json.vehiculo_id}; mecanico_asignado=${r.json.mecanico_actual_id != null}` }));
    await budgetChecks('mecanico', m, 'SCRUM-158');
    await evidenceList('mecanico', m, 'SCRUM-148');
    await expectGet('MEC-05', 'SCRUM-158', 'mecanico', m, '/repuestos', 200, 'repuestos (lectura personal)', (r) => {
      const rows = asList(r.json, 'repuestos');
      const filtro = rows.find((p) => /filtro de aceite/i.test(p.nombre ?? ''));
      facts.oilFilter = filtro ? { id: filtro.id ?? filtro.repuesto_id, nombre: filtro.nombre } : null;
      return { ok: !!filtro && validCatalog(rows, r.json.total ?? r.total, 'repuesto_id'), obtenido: `${rows.length} repuesto(s); total=${r.json.total ?? r.total}; filtro aceite=${filtro ? filtro.nombre : 'no hallado'}` };
    }, { limite: 100, desde: 0 });
    if (facts.oilFilter) {
      await expectGet('MEC-06', 'SCRUM-158', 'mecanico', m, `/inventario/stock/${facts.oilFilter.id}`, 200, 'stock del filtro de aceite', (r) => ({ ok: Number.isInteger(r.json.stock) && r.json.stock >= 0 && typeof r.json.bajo_umbral === 'boolean', obtenido: `stock=${JSON.stringify(pick(r.json, ['stock', 'stock_actual', 'cantidad', 'umbral', 'umbral_minimo', 'bajo_umbral']))}` }));
    }
    await expectGet('MEC-07', 'SCRUM-158', 'mecanico', m, '/inventario/alertas', 200, 'alertas de stock', (r) => ({ ok: validAlerts(r.json), obtenido: `umbral_general=${r.json.umbral_general}; alertas=${r.json.total}` }));
    await expectGet('MEC-08', 'SCRUM-158', 'mecanico', m, '/proveedores', 200, 'proveedores (lectura personal)', (r) => ({ ok: validCatalog(asList(r.json, 'proveedores'), r.json.total ?? r.total, 'proveedor_id'), obtenido: `${asList(r.json, 'proveedores').length} proveedor(es)` }), { limite: 10, desde: 0 });
  }

  // ---------- Administrador ----------
  const a = tokens.administrador;
  if (a) {
    await expectGet('ADM-01', 'SCRUM-158', 'administrador', a, '/vehiculos', 200, 'catálogo de vehículos', (r) => ({ ok: Array.isArray(r.json), obtenido: `${r.json.length} vehículo(s); X-Total-Count=${r.total}` }), { limite: 100, desde: 0 });
    await expectGet('ADM-02', 'SCRUM-158', 'administrador', a, '/ordenes', 200, 'todas las órdenes', (r) => {
      facts.adminOrders = r.json.map((o) => o.orden_id);
      const active = r.json.filter((o) => !CLOSED.includes(o.estado_codigo));
      const unassigned = active.filter((o) => o.mecanico_actual_id == null);
      return { ok: r.json.length > 0 && r.json.every((order) => Number.isSafeInteger(order.orden_id) && order.orden_id > 0 && ORDER_STATUS[order.estado_codigo]), obtenido: `${r.json.length} orden(es); estados=${JSON.stringify(orderStatusCount(r.json))}; sin mecánico (no cerradas)=${unassigned.length}; no cerradas=${active.length}` };
    }, { limite: 100, desde: 0 });
    await expectGet('ADM-03', 'SCRUM-158', 'administrador', a, `/ordenes/${ORDER_ID}`, 200, 'detalle orden 1', (r) => ({ ok: r.json.orden_id === ORDER_ID, obtenido: `estado=${statusOf(r.json)}` }));
    await budgetChecks('administrador', a, 'SCRUM-158');
    await expectGet('ADM-04', 'SCRUM-158', 'administrador', a, '/repuestos', 200, 'repuestos', (r) => ({ ok: validCatalog(asList(r.json, 'repuestos'), r.json.total, 'repuesto_id'), obtenido: `${asList(r.json, 'repuestos').length} repuesto(s); total=${r.json.total}` }), { limite: 100, desde: 0 });
    await expectGet('ADM-05', 'SCRUM-158', 'administrador', a, '/proveedores', 200, 'proveedores', (r) => ({ ok: validCatalog(asList(r.json, 'proveedores'), r.json.total, 'proveedor_id'), obtenido: `${asList(r.json, 'proveedores').length} proveedor(es); total=${r.json.total}` }), { limite: 100, desde: 0 });
    await expectGet('ADM-06', 'SCRUM-158', 'administrador', a, '/inventario/alertas', 200, 'alertas de stock', (r) => ({ ok: validAlerts(r.json), obtenido: `umbral_general=${r.json.umbral_general}; alertas=${r.json.total}` }));
    await expectGet('ADM-07', 'SCRUM-158', 'administrador', a, '/inventario/movimientos', 200, 'movimientos (lectura)', (r) => ({ ok: Array.isArray(r.json.movimientos), obtenido: `total=${r.json.total}` }), { limite: 5, desde: 0 });
    await expectGet('ADM-08', 'SCRUM-158', 'administrador', a, '/auth/usuarios', 200, 'usuarios (panel)', (r) => ({ ok: Array.isArray(r.json), obtenido: `${r.json.length} usuario(s); mecánicos=${r.json.filter((u) => u.roles?.includes('mecanico')).length}` }));
    await evidenceList('administrador', a, 'SCRUM-148');
  }

  // ---------- Cliente ----------
  const c = tokens.cliente;
  if (c) {
    await expectGet('CLI-01', 'SCRUM-158', 'cliente', c, '/vehiculos', 200, 'vehículos propios, incluye ABCD12', (r) => {
      const abcd = r.json.find((v) => v.patente === 'ABCD12');
      const nullFields = {};
      for (const v of r.json) for (const [k, val] of Object.entries(v)) if (val === null) nullFields[k] = (nullFields[k] ?? 0) + 1;
      facts.clientVehicles = { count: r.json.length, abcd: abcd ? pick(abcd, ['patente', 'marca', 'modelo', 'anio', 'kilometraje']) : null, nullFields };
      return { ok: Boolean(abcd), obtenido: `${r.json.length} vehículo(s); ABCD12=${JSON.stringify(facts.clientVehicles.abcd)}`, evidencia: `campos nulos=${JSON.stringify(nullFields)}` };
    }, { limite: 100, desde: 0 });
    await expectGet('CLI-02', 'SCRUM-158', 'cliente', c, '/vehiculos/asignados', 403, '403: ruta exclusiva de Mecánico', null, { limite: 1, desde: 0 });
    await expectGet('CLI-03', 'SCRUM-158', 'cliente', c, '/ordenes', 200, 'órdenes propias, incluye la 1', (r) => {
      const ids = r.json.map((o) => o.orden_id);
      facts.clientOrders = ids;
      return { ok: ids.includes(ORDER_ID), obtenido: `${ids.length} orden(es); estados=${JSON.stringify(orderStatusCount(r.json))}` };
    }, { limite: 100, desde: 0 });
    await expectGet('CLI-04', 'SCRUM-158', 'cliente', c, `/ordenes/${ORDER_ID}`, 200, 'detalle orden 1', (r) => ({ ok: r.json.orden_id === ORDER_ID, obtenido: `estado=${statusOf(r.json)}` }));
    // Acceso denegado sobre una orden conocida que no es del cliente (una sola solicitud).
    const foreign = (facts.adminOrders ?? []).find((id) => !(facts.clientOrders ?? []).includes(id));
    if (foreign !== undefined) {
      await expectGet('CLI-05', 'SCRUM-158', 'cliente', c, `/ordenes/${foreign}`, 404, '404/403 orden ajena', null);
      const last = results[results.length - 1];
      if (last.http === 403) { last.resultado = 'PASS'; last.obtenido = 'HTTP 403 (denegado)'; }
    } else {
      record({ id: 'CLI-05', ticket: 'SCRUM-158', rol: 'cliente', ruta: '/ordenes/{ajena}', esperado: '404/403', obtenido: 'no hay orden ajena conocida', resultado: 'NOT_RUN' });
    }
    await expectGet('CLI-06', 'SCRUM-158', 'cliente', c, '/repuestos', 403, '403: inventario reservado al personal', null, { limite: 1, desde: 0 });
    await expectGet('CLI-07', 'SCRUM-158', 'cliente', c, '/auth/usuarios', 403, '403: usuarios solo Administrador', null);
    await budgetChecks('cliente', c, 'SCRUM-221');
    await evidenceList('cliente', c, 'SCRUM-206');
  }

  // ---------- MS4: alcance de detalle y descarga ----------
  const mechEvidence = facts.evidence_mecanico ?? facts.evidence_administrador ?? [];
  const hidden = mechEvidence.find((e) => e.visible === false);
  const visible = mechEvidence.find((e) => e.visible === true && e.estado === 'confirmada');
  if (c && hidden) {
    await expectGet('MS4-01', 'SCRUM-148', 'cliente', c, `/evidencias/${hidden.id}`, 404, '404: evidencia no visible para Cliente');
    await expectGet('MS4-02', 'SCRUM-148', 'cliente', c, `/evidencias/${hidden.id}/descarga`, 404, '404: descarga de evidencia privada denegada');
  }
  if (m && hidden) await expectGet('MS4-03', 'SCRUM-148', 'mecanico', m, `/evidencias/${hidden.id}`, 200, '200: personal ve evidencia interna', (r) => ({ ok: r.json.visible_cliente === false && Number(r.json.orden_id) === ORDER_ID, obtenido: `visible_cliente=${r.json.visible_cliente}; estado=${r.json.estado}` }));
  if (a && hidden) await expectGet('MS4-04', 'SCRUM-148', 'administrador', a, `/evidencias/${hidden.id}`, 200, '200: administrador ve evidencia interna', (r) => ({ ok: r.json.visible_cliente === false, obtenido: `visible_cliente=${r.json.visible_cliente}; estado=${r.json.estado}` }));
  if (c && visible) await expectGet('MS4-05', 'SCRUM-148', 'cliente', c, `/evidencias/${visible.id}`, 200, '200: evidencia visible', (r) => ({ ok: r.json.visible_cliente === true, obtenido: `contexto=${r.json.contexto}; content_type=${r.json.content_type}; tamaño=${r.json.tamano_bytes ?? r.json.tamanio_bytes ?? '?'}` }));
  if (c && visible) await evidenceDownload('MS4-06', 'cliente', c, visible.id);
  if (m && hidden) await evidenceDownload('MS4-07', 'mecanico', m, hidden.id);
  if (a && visible) await evidenceDownload('MS4-08', 'administrador', a, visible.id);
  await expectGet('MS4-09', 'SCRUM-164', 'anónimo', null, '/evidencias', 401, '401 sin token', null, { orden_id: ORDER_ID });

  await sessionChecks(tokens);
  for (const key of Object.keys(tokens)) tokens[key] = null;

  const missing = REQUIRED_QA_CASES.filter((id) => !results.some((row) => row.id === id));
  if (missing.length) record({ id: 'QA-COVERAGE', ticket: 'SCRUM-156', rol: 'todos', metodo: '—', ruta: '(cobertura)', esperado: 'todos los casos declarados ejecutados', obtenido: `faltan=${missing.join(',')}`, resultado: 'NOT_RUN' });
  const counts = countBy(results, 'resultado');
  console.log('\nResumen:', JSON.stringify(counts));
  if (outDir) {
    const csvCols = ['id', 'ticket', 'rol', 'metodo', 'ruta', 'http', 'ms', 'esperado', 'obtenido', 'resultado', 'evidencia', 'fecha', 'commit'];
    const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const csv = `${[csvCols.join(','), ...results.map((r) => csvCols.map((k) => esc(r[k])).join(','))].join('\n')}\n`;
    writeFileSync(path.join(outDir, 'qa-autenticado-resultados.csv'), csv);
    const sanitizedFacts = JSON.parse(JSON.stringify(facts, (k, v) => {
      if (k === 'id' && typeof v === 'string' && UUID.test(v)) return shortId(v);
      return typeof v === 'string' ? redactQaText(v) : v;
    }));
    writeFileSync(path.join(outDir, 'qa-autenticado-resultados.json'), `${JSON.stringify({ gateway: GATEWAY, commit, fecha: new Date().toISOString(), resumen: counts, resultados: results, hechos: sanitizedFacts }, null, 2)}\n`);
  }
  process.exitCode = qaExitCode(results);
}

function countBy(rows, key) {
  return rows.reduce((acc, row) => ({ ...acc, [row[key]]: (acc[row[key]] ?? 0) + 1 }), {});
}

function pick(obj, keys) {
  return Object.fromEntries(keys.filter((k) => obj?.[k] !== undefined).map((k) => [k, obj[k]]));
}

function validCatalog(rows, total, idKey) {
  return rows.length > 0 && total !== null && Number.isInteger(Number(total)) && Number(total) >= rows.length && rows.every((row) => Number.isSafeInteger(row[idKey] ?? row.id) && (row[idKey] ?? row.id) > 0 && typeof row.nombre === 'string' && row.nombre.trim().length > 0);
}

function validAlerts(data) {
  return Number.isInteger(data.umbral_general) && data.umbral_general >= 0 && Array.isArray(data.alertas) && data.total === data.alertas.length && data.alertas.every((row) => Number.isSafeInteger(row.repuesto_id) && row.repuesto_id > 0 && Number.isInteger(row.stock) && row.stock >= 0);
}

main().catch((error) => {
  console.error('Error del runner:', redactQaText(error.message));
  process.exitCode = 2;
});
