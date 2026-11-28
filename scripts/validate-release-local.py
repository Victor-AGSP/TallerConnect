"""Validación local reproducible de la release. Sin QA institucional, push ni publicación."""
import argparse
import datetime
import json
import os
import pathlib
import subprocess
import time

parser = argparse.ArgumentParser()
parser.add_argument('--out', required=True)
parser.add_argument('--doctor-cli', required=True, help='CLI Expo Doctor ya instalada; no instala dependencias.')
parser.add_argument('--only', nargs='*', help='Repetir solo comprobaciones afectadas, conservando la ronda completa.')
args = parser.parse_args()
root = pathlib.Path(__file__).resolve().parent.parent
out = pathlib.Path(args.out).resolve()
if out.is_relative_to('/tmp') or out.is_relative_to(root):
    raise SystemExit('Use un directorio permanente fuera del worktree para informes, cachés y exports.')
out.mkdir(parents=True, exist_ok=True)
for child in ['tmp', 'cache', 'cache/npm', 'cache/jest', 'cache/node']:
    (out / child).mkdir(parents=True, exist_ok=True)
env = {k: v for k, v in os.environ.items() if not k.startswith('EXPO_PUBLIC_')}
env.update(CI='1', EXPO_NO_DOTENV='1', EXPO_NO_TELEMETRY='1', TMPDIR=str(out / 'tmp'), TMP=str(out / 'tmp'), TEMP=str(out / 'tmp'), npm_config_cache=str(out / 'cache/npm'), XDG_CACHE_HOME=str(out / 'cache'), NODE_COMPILE_CACHE=str(out / 'cache/node'))
sha = subprocess.check_output(['git', 'rev-parse', 'HEAD'], cwd=root, text=True).strip()
results = []


def step(name, command, extra=None, cwd=None):
    if args.only and name not in args.only:
        return
    started = time.monotonic()
    source_sha = subprocess.check_output(['git', 'rev-parse', 'HEAD'], cwd=root, text=True).strip()
    with (out / (name + '.log')).open('w') as log:
        process = subprocess.run(command, cwd=cwd or root, env={**env, **(extra or {})}, stdout=log, stderr=subprocess.STDOUT)
    result = dict(name=name, command=command, exit=process.returncode, seconds=round(time.monotonic() - started, 2), source_sha=source_sha)
    results.append(result)
    result_file = 'validaciones-parcial.json' if args.only else 'validaciones.json'
    (out / result_file).write_text(json.dumps(results, ensure_ascii=False, indent=2) + '\n')
    print(name, process.returncode, result['seconds'], flush=True)


jest = ['node', 'node_modules/jest/bin/jest.js', '--runInBand', '--cacheDirectory=' + str(out / 'cache/jest')]
step('jest-completo', [*jest, '--json', '--outputFile=' + str(out / 'jest-completo.json')])
step('regresion', [*jest, '--config', 'jest.regression.config.cjs', '--json', '--outputFile=' + str(out / 'regresion.json')])
step('navegacion', [*jest, '--runTestsByPath', '__tests__/back-navigation-unified.test.tsx', '__tests__/inventory-safe-area.test.tsx', '__tests__/navigation-deep-links.test.tsx', '__tests__/cliente-navigation-flow.test.tsx', '__tests__/auth-session.test.tsx', '__tests__/auth-phase35.test.ts', '--json', '--outputFile=' + str(out / 'navegacion.json')])
step('typecheck', ['node', 'node_modules/typescript/bin/tsc', '--noEmit'])
step('eslint-oficial', ['npm', 'run', 'lint', '--', '--no-cache'])
step('eslint-cambios', ['node', 'node_modules/eslint/bin/eslint.js', 'scripts/qa-autenticado.mjs', 'scripts/qa-validation.mjs', 'scripts/main-publication.mjs', 'scripts/check-workflows.mjs', 'scripts/qa-navegacion-browser.mjs', 'scripts/tests/qa-runners.mjs', 'scripts/tests/main-publication.mjs', '__tests__/inventory-safe-area.test.tsx'])
step('qa-runner-local', ['node', 'scripts/tests/qa-runners.mjs'])
step('publicacion-local', ['node', 'scripts/tests/main-publication.mjs'])
step('workflows', ['node', 'scripts/check-workflows.mjs'])
step('expo-doctor', ['node', str(pathlib.Path(args.doctor_cli).resolve())])
integration = dict(EXPO_PUBLIC_APP_ENV='integration', EXPO_PUBLIC_API_URL='https://frontend-movil.inf.uct.cl/api', EXPO_PUBLIC_USE_MOCK_AUTH='false', EXPO_PUBLIC_USE_MOCK_SERVICES='false', EXPO_PUBLIC_DEMO_WORKFLOW='false')
expo = ['node', 'node_modules/expo/bin/cli', 'export']
step('export-android', [*expo, '--platform', 'android', '--output-dir', str(out / 'export-android')], integration)
step('export-web', [*expo, '--platform', 'web', '--output-dir', str(out / 'export-web')], integration)
step('export-web-fixture', [*expo, '--platform', 'web', '--output-dir', str(out / 'export-web-fixture')], {**integration, 'EXPO_PUBLIC_APP_ENV': 'development', 'EXPO_PUBLIC_API_URL': 'http://127.0.0.1:8099/api'})
step('diff-check', ['git', 'diff', '--check', '5599e9d..HEAD'])
step('evidencias-fase53', ['sha256sum', '--check', 'SHA256SUMS.txt', '--quiet'], cwd=root / 'docs/cierre-sprint3-fase-5-3/evidencias')
step('backend-integridad', ['sha256sum', '--check', 'AUDIT_SHA256SUMS.txt', '--quiet'], cwd=root.parent / 'TallerConnect-backend-readonly')
env_file = 'entorno-parcial.json' if args.only else 'entorno.json'
(out / env_file).write_text(json.dumps(dict(sha=sha, date_utc=datetime.datetime.now(datetime.timezone.utc).isoformat(), out=str(out), app_env=integration, node=subprocess.check_output(['node', '--version'], text=True).strip()), ensure_ascii=False, indent=2) + '\n')
raise SystemExit(1 if any(result['exit'] != 0 for result in results) else 0)
