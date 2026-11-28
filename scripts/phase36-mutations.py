"""Read-only Git snapshots and mutations solely under /tmp, never on Victor."""
import io
import json
import os
import pathlib
import re
import subprocess
import sys
import tarfile
import tempfile

root = pathlib.Path(__file__).resolve().parent.parent
out = root/'docs/estabilizacion-fase-3-6/evidencias'
resume = '--resume' in sys.argv
previous = json.loads((out/'mutaciones-y-fixtures.json').read_text()) if resume else None
temp = pathlib.Path(previous['temp']) if resume else pathlib.Path(tempfile.mkdtemp(prefix='phase36-mutants-'))
env = dict(os.environ, CI='1', EXPO_NO_DOTENV='1')
results = previous['results'] if resume else []

def snapshot(ref):
    target = temp/ref
    target.mkdir()
    archive = subprocess.check_output(['git', 'archive', ref], cwd=root)
    with tarfile.open(fileobj=io.BytesIO(archive)) as tar:
        tar.extractall(target, filter='data')
    (target/'node_modules').symlink_to(root/'node_modules', target_is_directory=True)
    return target

def run(target, name, suites):
    result_path = temp/(name+'.json')
    with (out/(name+'.log')).open('w') as log:
        p = subprocess.run(['node', str(root/'node_modules/jest/bin/jest.js'), '--runInBand', '--no-cache',
                            '--json', '--outputFile='+str(result_path), '--runTestsByPath', *suites],
                           cwd=target, env=env, stdout=log, stderr=subprocess.STDOUT, timeout=180)
    data = json.loads(result_path.read_text())
    result = dict(name=name, exit_code=p.returncode, suites=data['numTotalTestSuites'],
                  passed=data['numPassedTests'], failed=data['numFailedTests'],
                  failures=[a['fullName'] for s in data['testResults'] for a in s['assertionResults'] if a['status']=='failed'])
    results.append(result)
    (out/'mutaciones-y-fixtures.json').write_text(json.dumps(dict(temp=str(temp), results=results), indent=2)+'\n')
    print(json.dumps(result), flush=True)
    return result

if not resume:
    for ref in ['6d2e0cc', 'fd18e2a', '708030c']:
        run(snapshot(ref), 'fixtures-'+ref, ['__tests__/order-functional.test.tsx', '__tests__/order-role-access.test.tsx'])

target = temp/'c675873' if resume else snapshot('c675873')
suite = ['__tests__/route-composition-phase35.test.tsx']
if not resume:
    run(target, 'rutas-control', suite)
mutations = [
    ('admin-lifecycle', 'src/app/(admin)/ordenes/[id].tsx', 'OrderLifecyclePanel'),
    ('mecanico-lifecycle', 'src/app/(mecanico)/ordenes-asignadas/[id].tsx', 'OrderLifecyclePanel'),
    ('cliente-lifecycle', 'src/app/(cliente)/mis-ordenes/[id].tsx', 'OrderLifecyclePanel'),
    ('admin-evidencias', 'src/app/(admin)/ordenes/[id].tsx', 'OrderEvidenceList'),
    ('cliente-evidencias', 'src/app/(cliente)/mis-ordenes/[id].tsx', 'OrderEvidenceList'),
    ('mecanico-captura', 'src/app/(mecanico)/ordenes-asignadas/[id].tsx', 'EvidenceCapturePanel'),
    ('admin-cancelaciones', 'src/app/(admin)/ordenes/index.tsx', 'PendingCancellationsSection'),
]
for name, path, component in mutations:
    if resume and any(r['name'] == 'mutacion-'+name and r['failed'] == 1 for r in results):
        continue
    path = target/path
    original = path.read_text()
    mutated, count = re.subn(r'<'+component+r'\b[\s\S]*?/>', '<></>', original, count=1)
    if count != 1:
        raise RuntimeError('Mutation did not match: '+name)
    try:
        path.write_text(mutated)
        result = run(target, 'mutacion-'+name, suite)
        if result['failed'] != 1 or result['exit_code'] != 1:
            raise RuntimeError('Mutation was not killed by exactly one assertion: '+name)
    finally:
        path.write_text(original)

# Render evidence in the denied detail reached through the shared Admin URL.
path = target/'src/components/orders/OrderDetailScreen.tsx'
original = path.read_text()
try:
    mutated = original.replace('testID="order-detail-error"\n        />',
                               'testID="order-detail-error"\n        /><OrderEvidenceList orderId={orderId!} role={role} />')
    if mutated == original:
        raise RuntimeError('Denied detail mutation did not match')
    path.write_text(mutated)
    result = run(target, 'mutacion-recurso-ajeno-focal', ['__tests__/evidence-role-visibility.test.tsx', '--testNamePattern=cliente en'])
    if result['exit_code'] != 1 or result['failed'] != 1:
        raise RuntimeError('Denied detail mutation was not killed by the target assertion')
finally:
    path.write_text(original)
