// Integración final 2026-11-28: comprobaciones adicionales en Firefox real para las
// contribuciones de Develop, sobre el mismo servidor de fixtures en loopback
// (scripts/qa-phase37-server.py). Infraestructura BiDi copiada de qa-phase37-browser.mjs.
// No contacta servicios remotos: cualquier destino externo se bloquea y se informa.
import { mkdir, writeFile } from 'node:fs/promises';
const origin = 'http://127.0.0.1:8099';
const output = new URL('../docs/integracion-final-20261128/evidencias/' + (process.env.TC_QA_LABEL ?? 'firefox-develop') + '/', import.meta.url);
await mkdir(output, { recursive: true });
const ws = new WebSocket('ws://127.0.0.1:9238/session');
const pending = new Map();
const report = { started: new Date().toISOString(), kind: 'REAL_FIREFOX_WITH_LOCAL_HTTP_FIXTURES', suite: 'integracion-final-develop',
  app: origin, remote_integration: false, cases: [], requests: [], responses: [], blocked_external: [], errors: [] };
let sequence = 0;
let context;
function call(method, params = {}) {
  return new Promise((resolve, reject) => {
    const id = ++sequence;
    const timer = setTimeout(() => { pending.delete(id); reject(new Error(`Timeout ${method}`)); }, 45000);
    pending.set(id, { resolve, reject, timer });
    ws.send(JSON.stringify({ id, method, params }));
  });
}
ws.addEventListener('message', ({ data }) => {
  const message = JSON.parse(data);
  if (message.method === 'network.responseCompleted') {
    const url = new URL(message.params.response.url);
    if (url.pathname.startsWith('/api/')) report.responses.push({ method: message.params.request.method, path: url.pathname, status: message.params.response.status });
  }
  if (message.method === 'network.beforeRequestSent') {
    const { request, isBlocked } = message.params;
    const url = new URL(request.url);
    const local = ['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname) || ['data:', 'blob:'].includes(url.protocol);
    if (url.pathname.startsWith('/api/')) report.requests.push({ method: request.method, path: url.pathname });
    if (!local) report.blocked_external.push(url.origin + url.pathname);
    if (isBlocked) void call(local ? 'network.continueRequest' : 'network.failRequest', { request: request.request }).catch((e) => {
      // Carrera del protocolo: la petición ya terminó (p. ej. navegación cancelada). No es un error de la app.
      if (/no such request/.test(e.message)) (report.bidi_races ??= []).push(e.message); else report.errors.push(e.message);
    });
  }
  if (message.method === 'log.entryAdded' && message.params.level === 'error') report.errors.push(message.params.text);
  const task = pending.get(message.id);
  if (!task) return;
  pending.delete(message.id); clearTimeout(task.timer);
  if (message.type === 'error') task.reject(new Error(`${message.error}: ${message.message}`));
  else task.resolve(message.result);
});
await new Promise((resolve, reject) => {
  ws.addEventListener('open', resolve, { once: true });
  ws.addEventListener('error', () => reject(new Error('Firefox BiDi no disponible')), { once: true });
});
async function evaluate(expression) {
  const value = await call('script.evaluate', { expression, target: { context }, awaitPromise: true });
  if (value.type !== 'success') throw new Error(JSON.stringify(value.exceptionDetails));
  return value.result.value;
}
async function until(condition) {
  const passed = await evaluate(`new Promise(resolve => {
    const end = Date.now() + 22000;
    const poll = () => { if (${condition}) resolve(true); else if (Date.now()>end) resolve(false); else setTimeout(poll,100); };
    poll();
  })`);
  if (!passed) throw new Error(`Estado no alcanzado: ${condition}; texto: ${await evaluate('document.body.innerText.slice(-1800)')}`);
}
const exists = (id) => `document.querySelector('[data-testid="${id}"]')`;
async function click(id) { await evaluate(`${exists(id)}.click()`); }
async function navigate(path) { await call('browsingContext.navigate', { context, url: origin+path, wait: 'complete' }); }
async function shot(name) {
  const value = await call('browsingContext.captureScreenshot', { context, origin: 'document' });
  await writeFile(new URL(name+'.png', output), Buffer.from(value.data, 'base64'));
}
async function check(name, fn) {
  try { await fn(); report.cases.push({ name, state: 'PASS' }); }
  catch (error) { report.cases.push({ name, state: 'FAIL', reason: error.message }); throw error; }
}
async function visit(path, condition, name, back = true) {
  await check(name, async () => {
    await navigate(path); await until(condition); await shot(name);
    if (back) {
      const before = await evaluate('location.pathname');
      const hasBack = await evaluate(`Boolean(${exists('screen-back')})`);
      if (!hasBack) throw new Error('No hay retorno visible');
      await click('screen-back'); await until(`location.pathname !== ${JSON.stringify(before)}`);
    }
  });
}
const text = (fragment) => `document.body.innerText.includes(${JSON.stringify(fragment)})`;
const noDemo = `!document.body.innerText.includes('OT-00124') && !document.body.innerText.includes('$125.000') && !/demostraci[oó]n/i.test(document.body.innerText)`;
const headings = `document.querySelectorAll('[role="heading"]').length > 0`;
async function assertSingleBack(name) {
  const count = await evaluate(`document.querySelectorAll('[data-testid="screen-back"]').length`);
  const legacy = await evaluate(text('‹ Volver'));
  if (count !== 1 || legacy) throw new Error(`${name}: se esperaba un único retorno (screen-back=${count}, RoleStack=${legacy})`);
}
async function login(role) {
  await navigate('/login');
  await until(`${exists('login-email')}?.tagName === 'INPUT'`);
  await evaluate(`(() => {
    for (const [id,value] of [['login-email','${role}@example.invalid'],['login-password','QA-only-123']]) {
      const element=document.querySelector('[data-testid="'+id+'"]');
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(element,value);
      element.dispatchEvent(new Event('input',{bubbles:true}));
    }
  })()`);
  await click('login-submit'); await until(`!location.pathname.includes('/login')`);
}
try {
  await fetch(origin+'/__qa/control', { method:'POST', body: JSON.stringify({ error_path:null, notifications_read:false, profiles:0 }) });
  const session = await call('session.new', { capabilities: {} });
  report.browser = session.capabilities.browserName; report.version = session.capabilities.browserVersion;
  await call('session.subscribe', { events: ['network.beforeRequestSent', 'network.responseCompleted', 'log.entryAdded'] });
  await call('network.addIntercept', { phases: ['beforeRequestSent'] });
  for (const role of ['administrador', 'mecanico', 'cliente']) {
    const { userContext } = await call('browser.createUserContext');
    ({ context } = await call('browsingContext.create', { type: 'tab', userContext }));
    await call('browsingContext.setViewport', { context, viewport: { width: 412, height: 900 } });
    await check(role+'-login-movil', () => login(role));
    if (role === 'administrador') {
      await check('admin-panel-real-accesible', async () => {
        await navigate('/administrador'); await until(`${headings} && ${text('Ver vehículos registrados')}`);
        await until(noDemo); await shot('develop-admin-panel');
      });
      await check('admin-retorno-unico', async () => {
        await navigate('/(admin)/repuestos'); await until(exists('screen-back')); await assertSingleBack('admin');
      });
    } else if (role === 'mecanico') {
      await check('mecanico-panel-real-develop', async () => {
        await navigate('/mecanico');
        await until(`${text('Mis órdenes recientes')} && document.querySelector('[aria-label^="Órdenes asignadas: "]')`);
        await until(`${text('Ver mis órdenes asignadas')} && ${text('Ver repuestos y proveedores')} && ${text('Ver vehículos asignados')}`);
        await until(noDemo); await shot('develop-mecanico-panel');
      });
      await check('mecanico-retorno-unico', async () => {
        await navigate('/(mecanico)/ordenes'); await until(exists('screen-back')); await assertSingleBack('mecanico');
      });
    } else {
      await check('cliente-panel-real-develop', async () => {
        await navigate('/cliente');
        await until(`${exists('cliente-summary-metrics')} || ${exists('cliente-summary-error')}`);
        if (await evaluate(`Boolean(${exists('cliente-summary-error')})`)) throw new Error('El resumen real del cliente falló con fixtures');
        await until(`document.querySelector('[aria-label^="Órdenes registradas: "]') && ${exists('client-notifications-open')}`);
        await until(`${headings} && ${noDemo}`); await shot('develop-cliente-panel');
      });
      await check('cliente-presupuesto-sin-id', async () => {
        await navigate('/(cliente)/presupuesto');
        await until(`${exists('budget-detail-5')} || ${exists('budget-detail-empty')} || ${exists('budget-detail-error')}`);
        if (await evaluate(`Boolean(${exists('budget-detail-error')})`)) throw new Error('Presupuesto más reciente con error');
        await until(noDemo); await shot('develop-cliente-presupuesto-sin-id');
      });
      await check('cliente-presupuesto-con-id-decisiones', async () => {
        await navigate('/(cliente)/mis-ordenes/31/presupuesto'); await until(exists('order-budget-version-1'));
      });
      await check('cliente-retorno-unico', async () => {
        await navigate('/(cliente)/mis-ordenes/31'); await until(exists('order-detail-31')); await assertSingleBack('cliente');
      });
    }
    await call('browsingContext.close', { context });
  }
} catch (error) { report.fatal = error.message; process.exitCode = 1; }
finally {
  report.ended = new Date().toISOString();
  report.summary = { passed: report.cases.filter(c=>c.state==='PASS').length, failed: report.cases.filter(c=>c.state!=='PASS').length };
  await writeFile(new URL('result.json', output), JSON.stringify(report,null,2)+'\n');
  await call('session.end').catch(()=>{}); ws.close();
  for (const task of pending.values()) clearTimeout(task.timer);
  pending.clear();
}
console.log(JSON.stringify({ cases:report.cases, blocked_external:report.blocked_external, fatal:report.fatal, errors:report.errors }));
if (report.summary.failed || report.summary.passed !== 11 || report.errors.length || report.blocked_external.length) process.exitCode = 1;
