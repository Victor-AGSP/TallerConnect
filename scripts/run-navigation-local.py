"""Ejecuta Firefox y fixtures loopback del export aislado; termina solo procesos propios."""
import argparse
import json
import os
import pathlib
import socket
import subprocess
import time
import urllib.request

parser = argparse.ArgumentParser()
parser.add_argument('--out', required=True)
args = parser.parse_args()
root = pathlib.Path(__file__).resolve().parent.parent
out = pathlib.Path(args.out).resolve()
if out.is_relative_to('/tmp') or out.is_relative_to(root):
    raise SystemExit('Use el directorio permanente externo de validación.')
export = out / 'export-web-fixture'
if not (export / 'index.html').is_file():
    raise SystemExit('Falta el export web local con API loopback.')
for port in [8099, 9238]:
    with socket.socket() as probe:
        if probe.connect_ex(('127.0.0.1', port)) == 0:
            raise SystemExit(f'Puerto {port} ocupado; no se modifican procesos ajenos.')
profile = out / 'firefox-profile'
profile.mkdir(parents=True, exist_ok=True)
(out / 'firefox').mkdir(exist_ok=True)
(profile / 'user.js').write_text('user_pref("browser.shell.checkDefaultBrowser", false);\nuser_pref("browser.startup.homepage", "about:blank");\nuser_pref("datareporting.policy.dataSubmissionEnabled", false);\n')
env = dict(os.environ, TMPDIR=str(out / 'tmp'), XDG_CACHE_HOME=str(out / 'cache'), TC_QA_OUT=str(out / 'firefox'))
children = []
logs = []
try:
    for name, command in [
        ('fixture-server', ['python3', 'scripts/qa-phase37-server.py', '--root', str(export)]),
        ('firefox-process', ['firefox', '--headless', '--no-remote', '--profile', str(profile), '--remote-debugging-port', '9238']),
    ]:
        log = (out / (name + '.log')).open('w'); logs.append(log)
        children.append(subprocess.Popen(command, cwd=root, env=env, stdout=log, stderr=subprocess.STDOUT))
    end = time.monotonic() + 40
    while time.monotonic() < end:
        if any(process.poll() is not None for process in children):
            raise RuntimeError('Un proceso local no pudo iniciarse; ver logs.')
        try:
            with urllib.request.urlopen('http://127.0.0.1:8099/__qa/state', timeout=1) as response:
                json.load(response)
            with socket.create_connection(('127.0.0.1', 9238), timeout=1):
                break
        except (OSError, ValueError):
            time.sleep(0.2)
    else:
        raise RuntimeError('Timeout iniciando Firefox/fixtures.')
    with (out / 'firefox-runner.log').open('w') as log:
        result = subprocess.run(['node', 'scripts/qa-navegacion-browser.mjs'], cwd=root, env=env, stdout=log, stderr=subprocess.STDOUT, timeout=300)
    print((out / 'firefox-runner.log').read_text(), flush=True)
    raise SystemExit(result.returncode)
finally:
    for process in children:
        if process.poll() is None:
            process.terminate()
            try:
                process.wait(timeout=10)
            except subprocess.TimeoutExpired:
                process.kill(); process.wait()
    for log in logs:
        log.close()
