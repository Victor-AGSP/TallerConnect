// Fase 5.3 — patrón «‹ Atrás» en Firefox real (WebDriver BiDi) con viewport
// móvil, contra el servidor de fixtures solo-loopback `qa-phase37-server.py`.
// No es una ejecución Android: no acredita teclado nativo, SafeArea física ni
// botón físico. Sin dependencias npm. Toda solicitud no local se bloquea.
//
// Uso: firefox --headless --remote-debugging-port 9238 --profile <dir> &
//      python3 scripts/qa-phase37-server.py --root <export web local permanente> &
//      TC_QA_OUT=<dir> node scripts/qa-navegacion-browser.mjs
import { Buffer } from 'node:buffer';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';

const origin = 'http://127.0.0.1:8099';
const outDir = process.env.TC_QA_OUT ?? 'qa-navegacion';
await mkdir(outDir, { recursive: true });
const VIEWPORT = { width: 390, height: 844 };
const report = {
  started: new Date().toISOString(), kind: 'REAL_FIREFOX_MOBILE_VIEWPORT_WITH_LOCAL_HTTP_FIXTURES',
  viewport: VIEWPORT, remote_integration: false, cases: [], blocked_external: [], errors: [], request_aborts: [],
};
const ws = new WebSocket('ws://127.0.0.1:9238/session');
const pending = new Map();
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
  if (message.method === 'network.beforeRequestSent') {
    const { request, isBlocked } = message.params;
    const url = new URL(request.url);
    const local = ['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname) || ['data:', 'blob:'].includes(url.protocol);
    if (!local) report.blocked_external.push(url.origin + url.pathname);
    if (isBlocked) void call(local ? 'network.continueRequest' : 'network.failRequest', { request: request.request }).catch((e) => {
      // Firefox puede cancelar una solicitud interceptada al cambiar de página.
      // Se conserva el diagnóstico; los otros errores BiDi siguen siendo fatales.
      if (e.message.startsWith('no such request:')) report.request_aborts.push({ request: request.request, reason: e.message });
      else report.errors.push(e.message);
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
  if (!passed) throw new Error(`Estado no alcanzado: ${condition}; texto: ${await evaluate('document.body.innerText.slice(0, 600)')}`);
}
const exists = (id) => `document.querySelector('[data-testid="${id}"]')`;
const navigate = (route) => call('browsingContext.navigate', { context, url: origin + route, wait: 'complete' });
async function shot(name) {
  await until(`document.body.innerText.trim().length > 30 && document.body.getBoundingClientRect().height > 0`);
  await evaluate('document.fonts.ready.then(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve(true)))))');
  const value = await call('browsingContext.captureScreenshot', { context, origin: 'viewport' });
  await writeFile(path.join(outDir, `${name}.png`), Buffer.from(value.data, 'base64'));
}
async function check(name, fn) {
  try {
    const details = await fn();
    report.cases.push({ name, state: 'PASS', ...(details ?? {}) });
  } catch (error) {
    report.cases.push({ name, state: 'FAIL', reason: error.message });
  }
}

/** Un único «‹ Atrás» arriba a la izquierda, visible al entrar y tras desplazar hasta el final. */
const BACK_STATE = `(() => {
  const backs = [...document.querySelectorAll('[data-testid="screen-back"]')];
  const redundant = [...document.querySelectorAll('[role="button"],button')]
    .filter((el) => /^(‹ )?Volver( a vehículos| al inicio)?$/.test(el.innerText.trim())).length;
  const rect = backs[0]?.getBoundingClientRect();
  return JSON.stringify({ count: backs.length, text: backs[0]?.innerText.trim(), label: backs[0]?.getAttribute('aria-label'),
    top: rect ? Math.round(rect.top) : null, left: rect ? Math.round(rect.left) : null, redundant });
})()`;
const SCROLL_TO_END = `(() => {
  const scrollers = [...document.querySelectorAll('*')].filter((el) => el.scrollHeight > el.clientHeight + 4 && /(auto|scroll)/.test(getComputedStyle(el).overflowY));
  let moved = 0;
  for (const el of scrollers) { const before = el.scrollTop; el.scrollTop = el.scrollHeight; moved = Math.max(moved, el.scrollTop - before); }
  window.scrollTo(0, document.body.scrollHeight);
  return moved;
})()`;

async function secondary(route, ready, name) {
  await check(name, async () => {
    await navigate(route); await until(ready); await until(exists('screen-back'));
    const atEntry = JSON.parse(await evaluate(BACK_STATE));
    await shot(`${name}-entrada`);
    const scrolled = await evaluate(SCROLL_TO_END);
    await new Promise((r) => setTimeout(r, 300));
    const afterScroll = JSON.parse(await evaluate(BACK_STATE));
    await shot(`${name}-final`);
    const ok = atEntry.count === 1 && atEntry.text === '‹ Atrás' && atEntry.label === 'Atrás' && atEntry.redundant === 0
      && atEntry.top >= 0 && atEntry.top < 40 && atEntry.left < 60 && afterScroll.count === 1 && afterScroll.top === atEntry.top;
    if (!ok) throw new Error(`entrada=${JSON.stringify(atEntry)} tras_scroll=${JSON.stringify(afterScroll)} desplazado=${scrolled}px`);
    return { atEntry, afterScroll, scrolledPx: scrolled };
  });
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
  await evaluate(`${exists('login-submit')}.click()`);
  const homes = { cliente: ['/cliente', 'Mi taller'], mecanico: ['/mecanico', 'Mis órdenes'], administrador: ['/administrador', 'Panel del taller'] };
  const [home, title] = homes[role];
  await until(`location.pathname === ${JSON.stringify(home)} && [...document.querySelectorAll('[role="heading"]')].some(el => el.innerText.trim() === ${JSON.stringify(title)}) && !document.body.innerText.includes('Cargando')`);
}

try {
  await fetch(`${origin}/__qa/control`, { method: 'POST', body: JSON.stringify({ error_path: null, notifications_read: false, profiles: 0 }) });
  const session = await call('session.new', { capabilities: {} });
  report.browser = session.capabilities.browserName; report.version = session.capabilities.browserVersion;
  await call('session.subscribe', { events: ['network.beforeRequestSent', 'log.entryAdded'] });
  await call('network.addIntercept', { phases: ['beforeRequestSent'] });
  const plan = {
    cliente: [
      ['/(cliente)/mis-vehiculos', exists('vehicle-card-12'), 'cliente-mis-vehiculos'],
      ['/(cliente)/vehiculos/12', exists('vehicle-detail'), 'cliente-detalle-vehiculo'],
      ['/(cliente)/ordenes/31', exists('order-evidence-list'), 'cliente-detalle-orden'],
      ['/(cliente)/mis-ordenes/31', exists('order-evidence-list'), 'cliente-mis-ordenes-detalle'],
      ['/(cliente)/mis-ordenes/31/presupuesto', exists('order-budget-version-1'), 'cliente-presupuesto'],
      ['/(cliente)/presupuesto', `!document.body.innerText.includes('Cargando')`, 'cliente-presupuesto-reciente'],
    ],
    mecanico: [
      ['/(mecanico)/vehiculos-asignados', exists('vehicle-card-12'), 'mecanico-vehiculos-asignados'],
      ['/(mecanico)/vehiculos/12', exists('vehicle-detail'), 'mecanico-detalle-vehiculo'],
      ['/(mecanico)/ordenes', `document.body.innerText.includes('31')`, 'mecanico-ordenes'],
      ['/(mecanico)/ordenes/31', exists('order-evidence-list'), 'mecanico-detalle-orden'],
      ['/(mecanico)/ordenes-asignadas/31', exists('order-evidence-list'), 'mecanico-orden-asignada'],
      ['/(mecanico)/inventario', `!document.body.innerText.includes('Cargando')`, 'mecanico-inventario'],
    ],
    administrador: [
      ['/(admin)/vehiculos/12', exists('vehicle-detail'), 'admin-detalle-vehiculo'],
      ['/(admin)/ordenes/31', exists('order-evidence-list'), 'admin-detalle-orden'],
      ['/(admin)/repuestos', exists('spare-part-open-12'), 'admin-repuestos'],
      ['/(admin)/proveedores/2', `document.body.innerText.includes('Proveedor QA')`, 'admin-proveedor'],
    ],
  };
  for (const role of ['cliente', 'mecanico', 'administrador']) {
    const { userContext } = await call('browser.createUserContext');
    ({ context } = await call('browsingContext.create', { type: 'tab', userContext }));
    await call('browsingContext.setViewport', { context, viewport: VIEWPORT });
    await check(`${role}-login-e-inicio-sin-atras`, async () => {
      await login(role);
      const count = await evaluate(`document.querySelectorAll('[data-testid="screen-back"]').length`);
      await shot(`${role}-inicio`);
      if (count !== 0) throw new Error(`inicio con ${count} botón(es) Atrás`);
      return { home: await evaluate('location.pathname') };
    });
    for (const [route, ready, name] of plan[role]) await secondary(route, ready, name);
    if (role === 'cliente') {
      await check('cliente-historial-vehiculo-orden-presupuesto', async () => {
        await navigate('/(cliente)/mis-vehiculos'); await until(exists('vehicle-card-12'));
        await evaluate(`[...document.querySelectorAll('[role="button"]')].find((b) => /Ver detalle del vehículo/.test(b.getAttribute('aria-label') ?? b.innerText)).click()`);
        await until(exists('vehicle-order-31'));
        await evaluate(`${exists('vehicle-order-31')}.click()`);
        await until(`location.pathname === '/ordenes/31'`);
        await until(`[...document.querySelectorAll('[role="button"],button')].some(b => b.innerText.trim() === 'Ver presupuesto')`);
        await evaluate(`[...document.querySelectorAll('[role="button"],button')].find(b => b.innerText.trim() === 'Ver presupuesto').click()`);
        await until(exists('order-budget-version-1'));
        await until(`location.pathname === '/mis-ordenes/31/presupuesto'`);
        const visited = ['/mis-vehiculos', '/vehiculos/12', '/ordenes/31', await evaluate('location.pathname')];
        for (const expected of ['/ordenes/31', '/vehiculos/12', '/mis-vehiculos']) {
          await until(exists('screen-back'));
          await evaluate(`${exists('screen-back')}.click()`);
          await until(`location.pathname === ${JSON.stringify(expected)}`);
          visited.push(expected);
        }
        return { visited };
      });
    }
    await call('browsingContext.close', { context });
  }
} catch (error) {
  report.fatal = error.message; process.exitCode = 1;
} finally {
  report.ended = new Date().toISOString();
  report.summary = { passed: report.cases.filter((c) => c.state === 'PASS').length, failed: report.cases.filter((c) => c.state !== 'PASS').length };
  await writeFile(path.join(outDir, 'result.json'), `${JSON.stringify(report, null, 2)}\n`);
  await call('session.end').catch(() => {}); ws.close();
  for (const task of pending.values()) clearTimeout(task.timer);
  pending.clear();
}
console.log(JSON.stringify({ summary: report.summary, failed: report.cases.filter((c) => c.state !== 'PASS'), blocked_external: report.blocked_external.length, errors: report.errors.length, fatal: report.fatal }));
if (report.summary.failed || report.blocked_external.length || report.errors.length || report.cases.length !== 20) process.exitCode = 1;
