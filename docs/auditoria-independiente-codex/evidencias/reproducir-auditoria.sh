#!/usr/bin/env bash
set -euo pipefail

# Only temporary snapshots are changed. No gateway writes or credentials.
tc_audit_dir=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
tc_repo=$(git -C "$tc_audit_dir" rev-parse --show-toplevel)
tc_snapshot=$(mktemp -d /tmp/tallerconnect-codex-repro-XXXXXX)
mkdir -p "$tc_snapshot/source" "$tc_snapshot/results"
git -C "$tc_repo" archive d986634de2502d5d2ccbe64839a6c840ae74d519 | tar -x -C "$tc_snapshot/source"
cd "$tc_snapshot/source"
export CI=1 EXPO_NO_DOTENV=1

tc_run() {
  local tc_label=$1
  shift
  local tc_exit
  if "$@" > "$tc_snapshot/results/$tc_label.log" 2>&1; then
    tc_exit=0
  else
    tc_exit=$?
  fi
  printf '%s\t%s\t' "$tc_label" "$tc_exit" >> "$tc_snapshot/results/commands.tsv"
  printf '%q ' "$@" >> "$tc_snapshot/results/commands.tsv"
  printf '\n' >> "$tc_snapshot/results/commands.tsv"
  printf '%s: exit %s\n' "$tc_label" "$tc_exit"
}

tc_run install npm ci
if [ ! -f node_modules/jest/bin/jest.js ]; then
  printf 'Installation failed; see %s/results/install.log\n' "$tc_snapshot"
  exit 1
fi
tc_run original-jest npm test -- --json --outputFile="$tc_snapshot/results/original-jest.json"
tc_run original-regression npm run test:regression -- --json --outputFile="$tc_snapshot/results/original-regression.json"
tc_run typecheck npm run typecheck
tc_run lint npm run lint
tc_run doctor npx --yes expo-doctor
tc_run audit npm audit --json
tc_run export-web npx expo export --platform web --output-dir "$tc_snapshot/web"
tc_run export-android npm run export:android -- --output-dir "$tc_snapshot/android"

cp "$tc_audit_dir/evidencias/codex-adversarial.test.tsx.txt" __tests__/codex-adversarial.test.tsx
cp "$tc_audit_dir/evidencias/codex-routes.test.tsx.txt" __tests__/codex-routes.test.tsx
tc_run counterexamples npm test -- --runTestsByPath __tests__/codex-adversarial.test.tsx --json --outputFile="$tc_snapshot/results/counterexamples.json"
tc_run routes npm test -- --runTestsByPath __tests__/codex-routes.test.tsx --json --outputFile="$tc_snapshot/results/routes.json"

# A mutation of the temporary source must be caught by the new route test.
python3 - <<'PY'
from pathlib import Path
p=Path('src/app/(admin)/ordenes/[id].tsx')
old='<OrderLifecyclePanel order={order} role="administrador" onChanged={() => void refresh()} />'
s=p.read_text()
assert s.count(old)==1
p.write_text(s.replace(old,'{null /* audit mutation: disconnected lifecycle */}'))
PY
tc_run mutation-originals npm test -- --runTestsByPath __tests__/order-lifecycle-panel.test.tsx __tests__/navigation-deep-links.test.tsx __tests__/order-role-access.test.tsx __tests__/budget-views-integration.test.tsx __tests__/order-functional.test.tsx --json --outputFile="$tc_snapshot/results/mutation-originals.json"
tc_run mutation-route npm test -- --runTestsByPath __tests__/codex-routes.test.tsx -t 'real admin route mounts lifecycle' --json --outputFile="$tc_snapshot/results/mutation-route.json"
printf 'Evidence retained at %s/results; mutation-route is expected to exit 1.\n' "$tc_snapshot"
