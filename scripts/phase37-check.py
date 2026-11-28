"""Record command output and actual exit codes, or verify the read-only backend."""
import argparse
import datetime
import hashlib
import json
import os
import pathlib
import subprocess
import time

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / 'docs/cierre-fase-3-7/evidencias'
OUT.mkdir(parents=True, exist_ok=True)
parser = argparse.ArgumentParser()
parser.add_argument('--cwd', default=str(ROOT))
parser.add_argument('name')
parser.add_argument('command', nargs=argparse.REMAINDER)
args = parser.parse_args()
if args.name.startswith('backend-'):
    backend = ROOT.parent / 'TallerConnect-backend-readonly'
    manifest = backend / 'AUDIT_SHA256SUMS.txt'
    expected = {}
    mismatches = []
    for line in manifest.read_text().splitlines():
        digest, name = line.split('  ', 1)
        name = name.removeprefix('./')
        expected[name] = digest
        path = backend / name
        if not path.is_file() or hashlib.sha256(path.read_bytes()).hexdigest() != digest:
            mismatches.append(name)
    actual = {str(p.relative_to(backend)) for p in backend.rglob('*') if p.is_file()} - {'AUDIT_SHA256SUMS.txt'}
    writable = [str(p.relative_to(backend)) for p in [backend, *backend.rglob('*')] if p.stat().st_mode & 0o222]
    result = dict(records=len(expected), mismatches=mismatches, added=sorted(actual-set(expected)),
                  removed=sorted(set(expected)-actual), writable=writable,
                  manifest_sha256=hashlib.sha256(manifest.read_bytes()).hexdigest(),
                  source=(backend/'AUDIT_SOURCE.txt').read_text(), utc=datetime.datetime.now(datetime.timezone.utc).isoformat())
    result['exit_code'] = int(bool(mismatches or result['added'] or result['removed'] or writable or len(expected) != 1027))
else:
    start = time.monotonic()
    with (OUT / (args.name + '.log')).open('w') as log:
        process = subprocess.run(args.command, cwd=args.cwd, env=dict(os.environ, CI='1', EXPO_NO_DOTENV='1'), stdout=log, stderr=subprocess.STDOUT)
    result = dict(cwd=args.cwd, command=args.command, exit_code=process.returncode, seconds=round(time.monotonic()-start, 2),
                  utc=datetime.datetime.now(datetime.timezone.utc).isoformat())
(OUT / (args.name + '.json')).write_text(json.dumps(result, indent=2)+'\n')
print(json.dumps(result))
raise SystemExit(result['exit_code'])
