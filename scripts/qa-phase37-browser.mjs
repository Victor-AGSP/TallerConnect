// Real Firefox UI against the loopback-only fixture server. No npm dependencies.
import { mkdir, writeFile } from 'node:fs/promises';
const origin = 'http://127.0.0.1:8099';
const output = new URL('../docs/cierre-fase-3-7/evidencias/' + (process.env.TC_QA_LABEL ?? 'victor-web') + '/', import.meta.url);
await mkdir(output, { recursive: true });
const ws = new WebSocket('ws://127.0.0.1:9238/session');
const pending = new Map();
const report = { started: new Date().toISOString(), kind: 'REAL_FIREFOX_WITH_LOCAL_HTTP_FIXTURES',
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
    if (isBlocked) void call(local ? 'network.continueRequest' : 'network.failRequest', { request: request.request }).catch((e) => report.errors.push(e.message));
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
try {
  await fetch(origin+'/__qa/control', { method:'POST', body: JSON.stringify({ error_path:null, notifications_read:false, profiles:0 }) });
  const session = await call('session.new', { capabilities: {} });
  report.browser = session.capabilities.browserName; report.version = session.capabilities.browserVersion;
  await call('session.subscribe', { events: ['network.beforeRequestSent', 'network.responseCompleted', 'log.entryAdded'] });
  await call('network.addIntercept', { phases: ['beforeRequestSent'] });
  for (const role of ['administrador', 'mecanico', 'cliente']) {
    const { userContext } = await call('browser.createUserContext');
    ({ context } = await call('browsingContext.create', { type: 'tab', userContext }));
    await call('browsingContext.setViewport', { context, viewport: { width: 1366, height: 900 } });
    await navigate('/login');
    await check(role+'-login', async () => {
      await until(`location.pathname === '/login' && ${exists('login-email')}?.tagName === 'INPUT' && ${exists('login-password')}?.tagName === 'INPUT'`);
      await evaluate(`(() => {
        for (const [id,value] of [['login-email','${role}@example.invalid'],['login-password','QA-only-123']]) {
          const element=document.querySelector('[data-testid="'+id+'"]');
          Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(element,value);
          element.dispatchEvent(new Event('input',{bubbles:true}));
        }
      })()`);
      await click('login-submit'); await until(`!location.pathname.includes('/login')`);
    });
    if (role === 'administrador') {
      await visit('/(admin)/ordenes', exists('admin-order-31'), 'admin-ordenes');
      await visit('/(admin)/ordenes/31', exists('order-lifecycle-assign'), 'admin-detalle');
      await check('admin-asignacion-conectada', async () => {
        await navigate('/(admin)/ordenes/31'); await until(exists('order-lifecycle-assign'));
        await click('order-lifecycle-assign'); await until(exists('order-lifecycle-mechanic-50'));
      });
      await visit('/(admin)/ordenes/31/presupuesto', exists('budget-management'), 'admin-presupuesto');
      await visit('/(admin)/repuestos', exists('spare-part-open-12'), 'admin-repuestos');
      await visit('/(admin)/inventario', exists('spare-part-list-count'), 'admin-inventario');
      await visit('/(admin)/proveedores', exists('supplier-card-2'), 'admin-proveedores');
    } else if (role === 'mecanico') {
      await visit('/(mecanico)/ordenes', `document.body.innerText.includes('31')`, 'mecanico-ordenes');
      await visit('/(mecanico)/ordenes-asignadas/31', `${exists('order-lifecycle-mark-ready')} && !${exists('order-lifecycle-assign')}`, 'mecanico-acciones');
      await visit('/(mecanico)/ordenes/31/presupuesto', `${exists('order-budget-version-1')} && !${exists('budget-management')} && !${exists('budget-send')}`, 'mecanico-presupuesto-lectura');
    } else {
      await check('cliente-preparacion-perfil', async () => {
        const value = await fetch(origin+'/__qa/state').then(r=>r.json());
        if (value.profiles < 1) throw new Error('No se preparó perfil MS2');
      });
      await visit('/(cliente)/mis-vehiculos', exists('vehicle-card-12'), 'cliente-vehiculos');
      await visit('/(cliente)/mis-ordenes/31', exists('order-detail-31'), 'cliente-orden');
      await visit('/(cliente)/mis-ordenes/31/presupuesto', exists('order-budget-version-1'), 'cliente-presupuesto');

    }
    const detail = role === 'cliente' ? '/(cliente)/mis-ordenes/31/presupuesto' : `/${role === 'administrador' ? '(admin)' : '(mecanico)'}/ordenes/31/presupuesto`;
    await check(role+'-recarga-enlace-directo', async () => {
      await navigate(detail); await until(exists('order-budget-version-1'));
      await call('browsingContext.reload', { context, wait: 'complete' }); await until(exists('order-budget-version-1'));
      if (await evaluate('location.pathname.includes("login")')) throw new Error('Perdió sesión al recargar');
    });
    await check(role+'-error-simulado', async () => {
      await fetch(origin+'/__qa/control', { method:'POST', body: JSON.stringify({error_path:'/api/presupuestos'}) });
      await navigate(detail); await until(exists('order-budget-error'));
      await shot(role+'-error');
      if (await evaluate(`Boolean(${exists('order-budget-version-1')})`)) throw new Error('Error presentado como presupuesto válido');
      await fetch(origin+'/__qa/control', { method:'POST', body: JSON.stringify({error_path:null}) });
      await navigate(detail); await until(exists('order-budget-version-1'));
    });
    if (role === 'cliente') {
      await check('cliente-notificaciones-ui', async () => {
        await navigate('/cliente');
        await until(exists('client-notifications-open'));
        await click('client-notifications-open');
        await until(exists('notification-card-7'));
        await shot('cliente-notificaciones');
        await click('notification-read-7');
        await until(`${exists('notifications-unread')}?.textContent.includes('0')`);
        await click('notifications-read-all');
        await until(`${exists('notifications-unread')}?.textContent.includes('0') && !${exists('notifications-read-all')}?.getAttribute('aria-busy')`);
        await click('notification-open-7');
        await until(exists('order-detail-31'));
        await click('screen-back');
        await until(exists('notifications-unread'));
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
console.log(JSON.stringify({ cases:report.cases, blocked_external:report.blocked_external, fatal:report.fatal }));
if (report.summary.passed !== 24 || report.summary.failed || report.errors.length || report.blocked_external.length) process.exitCode = 1;
