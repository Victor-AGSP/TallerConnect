"""Loopback-only HTTP fixtures and static export for phase 3.6. No upstream."""
import argparse
import http.server
import json
import pathlib
import urllib.parse

parser = argparse.ArgumentParser()
parser.add_argument('--root', required=True, help='Directorio de export web local (no repositorios ni datos institucionales).')
parser.add_argument('--port', type=int, default=8099)
args = parser.parse_args()
root = pathlib.Path(args.root).resolve()
if not root.is_dir() or not (root / 'index.html').is_file():
    raise SystemExit('The isolated export must exist and contain index.html.')
if any((parent / '.git').exists() for parent in [root, *root.parents]):
    raise SystemExit('Do not serve a Git checkout as a static fixture export.')
stamp = '2026-11-20T00:00:00Z'
users = {role: dict(id=uid, full_name='QA ' + role, email=role+'@example.invalid', roles=[role], is_active=True)
         for role, uid in [('administrador', 99), ('mecanico', 50), ('cliente', 4)]}
vehicle = dict(vehiculo_id=12, cliente_id=1, patente='QA1234', marca='Toyota', modelo='Prueba', anio=2020, kilometraje=1200)
part = dict(repuesto_id=12, nombre='Repuesto QA', proveedor_id=2, proveedor_nombre='Proveedor QA', stock=10,
            umbral_particular=None, umbral_efectivo=2, bajo_umbral=False)
provider = dict(proveedor_id=2, nombre='Proveedor QA', contacto='qa@example.invalid', cantidad_repuestos=1)
summary = dict(presupuesto_id=5, orden_id=31, creado_en=stamp, cantidad_versiones=1, ultima_version=1,
               estado_ultima_version='enviada', total_ultima_version='1000.00', version_vigente=None)
budget = dict(**summary, versiones=[dict(numero=1, estado='enviada', es_modificacion=False, creado_por_id=99,
              creado_en=stamp, enviado_en=stamp, bloqueada_en=stamp, total='1000.00', decision=None,
              items=[dict(item_id=11, tipo='mano_de_obra', descripcion='Trabajo QA', cantidad='1',
                          precio_unitario='1000', subtotal='1000', repuesto_id=None)])])
state = dict(error_path=None, notifications_read=False, profiles=0)

class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **kw):
        super().__init__(*a, directory=str(root), **kw)

    def send_head(self):
        # La resolución de SPA también debe quedar dentro del export permitido.
        target = pathlib.Path(self.translate_path(self.path)).resolve()
        if not target.is_relative_to(root):
            self.send_error(403)
            return None
        return super().send_head()

    def reply(self, data, status=200, headers=None):
        self.send_response(status)
        self.send_header('Content-Type', 'application/json')
        self.send_header('Cache-Control', 'no-store')
        for key, value in (headers or {}).items():
            self.send_header(key, str(value))
        self.end_headers()
        if status != 204:
            self.wfile.write(json.dumps(data).encode())

    def api(self):
        parsed = urllib.parse.urlsplit(self.path)
        path, query = parsed.path, urllib.parse.parse_qs(parsed.query)
        role = self.headers.get('Authorization', '').removeprefix('Bearer phase36-')
        if path == '/__qa/control' and self.command == 'POST':
            state.update(json.loads(self.rfile.read(int(self.headers.get('Content-Length', 0)))))
            return self.reply(state)
        if path == '/__qa/state':
            return self.reply(state)
        if path == state['error_path']:
            return self.reply({'detail': 'Error QA local simulado'}, 503)
        if path == '/api/auth/login' and self.command == 'POST':
            body = json.loads(self.rfile.read(int(self.headers.get('Content-Length', 0))))
            selected = body.get('email', '').split('@')[0]
            if selected not in users or body.get('email') != selected+'@example.invalid' or body.get('password') != 'QA-only-123':
                return self.reply({'detail': 'Solo identidades sintéticas QA'}, 401)
            return self.reply(dict(access_token='phase36-'+selected, token_type='bearer', user=users[selected]))
        if path in ['/api', '/api/', '/api/health']:
            return self.reply({'status': 'ok', 'fixture': True})
        if role not in users:
            return self.reply({'detail': 'Sin sesión QA'}, 401)
        if path == '/api/auth/me':
            return self.reply(users[role])
        if path == '/api/auth/usuarios':
            return self.reply(list(users.values()), headers={'X-Total-Count': 3})
        if path == '/api/clientes/perfil' and self.command == 'POST':
            state['profiles'] += 1
            return self.reply(dict(cliente_id=1, usuario_id=4, telefono=None))
        order = dict(orden_id=31, vehiculo_id=12, ingreso_id=18, estado_codigo=5 if role == 'mecanico' else 2,
                     mecanico_actual_id=50, creado_por_id=99, creado_en=stamp, actualizado_en=stamp)
        if path in ['/api/vehiculos', '/api/vehiculos/asignados']:
            return self.reply([vehicle] if int(query.get('desde', ['0'])[0]) == 0 else [], headers={'X-Total-Count': 1})
        if path == '/api/vehiculos/12':
            return self.reply(vehicle)
        if path == '/api/ordenes':
            return self.reply([order] if int(query.get('desde', ['0'])[0]) == 0 else [], headers={'X-Total-Count': 1})
        if path == '/api/ordenes/31':
            return self.reply(order)
        if path.endswith('/historial') or path == '/api/ordenes/cancelaciones/pendientes':
            return self.reply([], headers={'X-Total-Count': 0})
        if path == '/api/presupuestos':
            return self.reply(dict(total=1, desde=0, limite=20, presupuestos=[summary]))
        if path == '/api/presupuestos/5':
            return self.reply(budget)
        if path == '/api/presupuestos/5/envio-inicial':
            return self.reply(dict(presupuesto_id=5, orden_id=31, envio_inicial_confirmado=True))
        if path == '/api/repuestos':
            return self.reply(dict(total=1, desde=0, limite=50, umbral_general=2, repuestos=[part]))
        if path == '/api/repuestos/12':
            return self.reply(part)
        if path == '/api/proveedores':
            return self.reply(dict(total=1, desde=0, limite=50, proveedores=[provider]))
        if path == '/api/proveedores/2':
            return self.reply(dict(**provider, repuestos=[part]))
        if path == '/api/notificaciones':
            notification = dict(notificacion_id=7, tipo='nueva_atencion.solicitada', orden_id=31, vehiculo_id=12,
                                solicitud_id=9, titulo='Aviso QA', mensaje='Mensaje local QA', ocurrido_en=stamp,
                                creado_en=stamp, leida=state['notifications_read'], leida_en=stamp if state['notifications_read'] else None)
            unread = 0 if state['notifications_read'] else 1
            data = [] if query.get('solo_no_leidas') == ['true'] and unread == 0 else [notification]
            return self.reply(data, headers={'X-Notificaciones-Total': len(data), 'X-Notificaciones-No-Leidas': unread})
        if path in ['/api/notificaciones/7/leer', '/api/notificaciones/leer-todas'] and self.command == 'PATCH':
            state['notifications_read'] = True
            return self.reply(None, 204)
        return self.reply({'detail': 'Ruta no simulada: '+path}, 404)

    def do_GET(self):
        path = urllib.parse.urlsplit(self.path).path
        if path.startswith('/api') or path.startswith('/__qa/'):
            return self.api()
        if not (root/path.lstrip('/')).is_file():
            candidates = [root/(path.lstrip('/')+'.html'), root/path.lstrip('/')/'index.html']
            for template in root.rglob('*.html'):
                wanted = path.strip('/').split('/')
                parts = str(template.relative_to(root)).removesuffix('.html').split('/')
                if len(parts) == len(wanted) and all(p == w or (p.startswith('[') and p.endswith(']')) for p, w in zip(parts, wanted)):
                    candidates.append(template)
            matched = next((p for p in candidates if p.is_file()), root/'index.html')
            self.path = '/' + str(matched.relative_to(root))
        return super().do_GET()

    do_POST = api
    do_PATCH = api

print(json.dumps(dict(fixture_server=True, host='127.0.0.1', port=args.port, root=str(root))), flush=True)
http.server.ThreadingHTTPServer(('127.0.0.1', args.port), Handler).serve_forever()
