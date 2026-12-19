#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd -- "$(dirname -- "$0")/.." && pwd)"
WORKERD="${WORKERD:-workerd}"
TMP="$(mktemp -d)"
trap 'rm -rf -- "$TMP"' EXIT
cp "$ROOT/tests/fixtures/d1-runtime/"{worker-test.mjs,wrangler.json} "$TMP/"
cp "$ROOT/deploy/d1/migrations/0001_baseline.sql" "$TMP/baseline.txt"
cp "$ROOT/deploy/cloudflare/d1/catalog/0001_catalog.sql" "$TMP/catalog.txt"
cp -r "$ROOT/deploy/cloudflare/d1" "$TMP/app"
(cd "$TMP" && "$WORKERD" test wrangler.json --experimental --data-dir "$TMP/state")
