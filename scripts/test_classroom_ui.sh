#!/usr/bin/env bash
# Isolated in-memory D1 only. Never accepts a remote origin or Cloudflare credentials.
set -euo pipefail
cd "$(dirname "$0")/.."
tmp="$(mktemp -d)"
cleanup() {
 if [[ -n "${pid:-}" ]];then kill "$pid" 2>/dev/null || true; fi
 rm -rf -- "$tmp"
}
trap cleanup EXIT
cp tests/fixtures/classroom/*.mjs "$tmp/"
npm install --prefix "$tmp" --no-audit --no-fund --ignore-scripts miniflare@4.20260405.0 jsdom@26.1.0
esbuild deploy/cloudflare/d1/api/worker.mjs --bundle --format=esm --platform=neutral --main-fields=module,main --target=es2022 --external:node:* --outfile="$tmp/backend.mjs"
node "$tmp/ui.mjs" >"$tmp/runtime.log" 2>&1 &
pid=$!
for _ in {1..120}; do
  if grep -q 'isolated gateway ready' "$tmp/runtime.log";then break;fi
  if ! kill -0 "$pid";then cat "$tmp/runtime.log";exit 1;fi
  sleep 0.5
done
grep -q 'isolated gateway ready' "$tmp/runtime.log"
run_screen() {
  flutter test --no-pub -r expanded --dart-define=API_BASE_URL=http://127.0.0.1:8793/backend \
    --dart-define=AIFLOW_D1_CLASSROOM=true --dart-define=AIFLOW_AI_ENABLED=false \
    --dart-define=REVIEW="$1" test/classroom_flow.dart
}
(cd s11_teacher && run_screen false)
run_screen false
(cd s11_teacher && run_screen true)
node "$tmp/guardian.mjs"
