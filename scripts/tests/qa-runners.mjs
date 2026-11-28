import test from 'node:test';
import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import * as validators from '../qa-validation.mjs';
import { validApprovedBudget, validEvidenceList, validIdentities, validTtl, validDownloadUrl, validImagePrefix, qaExitCode, REQUIRED_QA_CASES, redactQaText, QA_ACCOUNTS } from '../qa-validation.mjs';
import { evidencesGatewayResponse } from '../../src/mocks/gateway/evidences.gateway.ts';

// Node 26 elimina tipos de esta fixture, sin transpilar el código de la app.
const budget = () => ({ orden_id: 1, ultima_version: 1, version_vigente: 1, estado_ultima_version: 'aprobada', versiones: [{ numero: 1, estado: 'aprobada', total: '52000.00', decision: { decision: 'aprobado', fecha_hora: '2026-11-15T04:55:32Z' }, items: [{ cantidad: '1.00', precio_unitario: '25000.00', subtotal: '25000.00' }, { cantidad: '1.50', precio_unitario: '18000.00', subtotal: '27000.00' }] }] });
test('presupuesto aprobado y decimal coherente pasan; rechazado con igual total falla', () => {
  assert.equal(validApprovedBudget(budget()), true);
  const rejected = budget(); rejected.versiones[0].estado = 'rechazada'; rejected.estado_ultima_version = 'rechazada';
  assert.equal(validApprovedBudget(rejected), false);
});
for (const [name, mutate] of [
  ['subtotal incoherente', (b) => { b.versiones[0].items[0].cantidad = '2'; }],
  ['otra orden', (b) => { b.orden_id = 8; }],
  ['sin decisión', (b) => { b.versiones[0].decision = null; }],
  ['versión no vigente', (b) => { b.version_vigente = null; }],
]) test(`presupuesto: rechaza ${name}`, () => { const b = budget(); mutate(b); assert.equal(validApprovedBudget(b), false); });
const evidence = () => evidencesGatewayResponse.map((row) => ({ ...row, orden_id: 1 }));
test('lista MS4 contractual de Leonardo pasa para personal y dos visibles para Cliente', () => {
  const all = evidence(); assert.equal(validEvidenceList('mecanico', all, '3'), true);
  assert.equal(validEvidenceList('cliente', all.filter((row) => row.visible_cliente), '2'), true);
});
for (const [name, rows, total] of [['vacía', [], '0'], ['contador incoherente', evidence(), '999'], ['campo ausente', evidence().map(({ content_type, ...row }) => row), '3'], ['UUID duplicado', [evidence()[0], evidence()[0], evidence()[1]], '3']]) {
  test(`MS4 rechaza ${name}`, () => assert.equal(validEvidenceList('mecanico', rows, total), false));
}
const identities = () => Object.fromEntries(Object.entries(QA_ACCOUNTS).map(([role, email], n) => [role, { status: 200, json: { id: n + 1, roles: [role], email, is_active: true } }]));
test('SES-05 exige tres roles, identidades correctas y respuestas 200', () => {
  assert.equal(validIdentities(identities()), true);
  const bad = identities(); bad.cliente.status = 500; assert.equal(validIdentities(bad), false);
  delete bad.cliente; assert.equal(validIdentities(bad), false);
  const duplicate = identities(); duplicate.cliente.json.id = duplicate.mecanico.json.id; assert.equal(validIdentities(duplicate), false);
});
test('TTL valida una hora con tolerancia de reloj, no cualquier valor positivo', () => { assert.equal(validTtl(3601), true); assert.equal(validTtl(30), false); });
test('URL MS4 exige firma real, host autorizado y no-store', () => {
  const url = new URL('https://ms4-tallerconnect.inf.uct.cl/fixture?X-Amz-Signature=synthetic');
  assert.equal(validDownloadUrl(url, 300, 'no-store'), true);
  assert.equal(validDownloadUrl(url, 300, null), false);
  assert.equal(validDownloadUrl(new URL('https://example.invalid/?X-Amz-Signature=synthetic'), 300, 'no-store'), false);
});
test('206 valida MIME, firma PNG completa y Content-Range del prefijo', () => {
  const bytes = Buffer.from('89504e470d0a1a0a', 'hex');
  const h = new Headers({ 'content-type': 'image/png', 'content-range': 'bytes 0-7/70' });
  assert.equal(validImagePrefix(206, h, bytes), true);
  h.set('content-range', 'bytes 0-70/70'); assert.equal(validImagePrefix(206, h, bytes), false);
  h.set('content-range', 'bytes 0-7/70'); h.set('content-type', 'text/html'); assert.equal(validImagePrefix(206, h, bytes), false);
});
for (const state of ['FAIL', 'BLOCKED', 'NOT_RUN']) test(`exit no es cero con ${state}`, () => assert.equal(qaExitCode([{ id: 'one', resultado: state }], ['one']), 1));
test('no se ocultan casos condicionales ausentes ni IDs repetidos', () => {
  assert.equal(REQUIRED_QA_CASES.length, 58);
  const all = REQUIRED_QA_CASES.map((id) => ({ id, resultado: 'PASS' }));
  assert.equal(qaExitCode(all), 0); assert.equal(qaExitCode(all.slice(1)), 1); assert.equal(qaExitCode([...all, all[0]]), 1);
});
test('redacta marcadores sintéticos de JWT, Bearer, firma y contraseña', () => {
  const text = redactQaText('Bearer synthetic-token https://fixture.invalid/a?X-Amz-Signature=synthetic password=synthetic');
  assert.doesNotMatch(text, /synthetic/);
});

test('las funciones reales del runner rechazan los tres contraejemplos de la auditoría sin red', async () => {
  const source = readFileSync(new URL('../qa-autenticado.mjs', import.meta.url), 'utf8').replace(/^import .*;\n/gm, '').split('main().catch')[0];
  const sandbox = { ...validators, Buffer, URL, path, AbortSignal, setTimeout, console: { log() {} }, process: { argv: ['node', 'qa', '--dry-run'], env: {} }, execFileSync: () => 'local-test', fetch: () => { throw Error('Red prohibida en tests'); } };
  vm.createContext(sandbox); vm.runInContext(source, sandbox);
  async function probe(body) { return JSON.parse(await vm.runInContext(`(async () => { results.length=0; ${body}; return JSON.stringify(results); })()`, sandbox)); }
  const rejected = budget(); rejected.estado_ultima_version = 'rechazada'; rejected.versiones[0].estado = 'rechazada';
  sandbox.rejected = rejected;
  const budgetRows = await probe(`http=async(method,route)=>({status:200,display:route,json:route==='/presupuestos'?{presupuestos:[{presupuesto_id:1,orden_id:1}]}:rejected}); await budgetChecks('cliente','SYNTHETIC','SCRUM-221')`);
  assert.equal(budgetRows.find((row) => row.id === 'PRE-CLI-02').resultado, 'FAIL');
  const empty = await probe(`http=async()=>({status:200,display:'/evidencias',json:[],total:'999'}); await evidenceList('cliente','SYNTHETIC','SCRUM-206')`);
  assert.equal(empty[0].resultado, 'FAIL');
  const identities = await probe(`http=async(method,route)=>({status:route==='/auth/me'?500:401,display:route,json:{email:'wrong'}}); await sessionChecks({cliente:null,mecanico:'SYNTHETIC',administrador:'SYNTHETIC'})`);
  assert.equal(identities.find((row) => row.id === 'SES-05').resultado, 'FAIL');
});
