#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd -- "$(dirname -- "$0")/.." && pwd)"
WORKERD="${WORKERD:-workerd}"
ESBUILD="${ESBUILD:-esbuild}"
TMP="$(mktemp -d)"
trap 'rm -rf -- "$TMP"' EXIT
API="$ROOT/deploy/cloudflare/d1/api"
cp "$ROOT/tests/fixtures/d1-runtime/"{worker-test.mjs,passkey-device.mjs,wrangler.json} "$TMP/"
cp "$ROOT/deploy/d1/migrations/0001_baseline.sql" "$TMP/baseline.txt"
cp "$ROOT/deploy/cloudflare/d1/catalog/0001_catalog.sql" "$TMP/catalog.txt"
cp "$API/0002_passkeys.sql" "$TMP/passkeys.txt"
cp "$API/0003_course_attempts.sql" "$TMP/practice.txt"
cp "$API/0004_parent_read_only.sql" "$TMP/parent.txt"
cp "$API/0008_restore.sql" "$TMP/restore.txt"
cp "$API/0010_ai_slots.sql" "$TMP/ai.txt"
cp "$API/0009_drills.sql" "$TMP/drills.txt"
cp "$API/0007_dashboard.sql" "$TMP/dashboard.txt"
cp "$API/0006_classroom.sql" "$TMP/classroom.txt"
cp "$API/0005_exam_papers.sql" "$TMP/papers.txt"
mkdir -p "$TMP/app/"{api,catalog}
python3 "$ROOT/scripts/build_d1_curriculum_tags.py" | cmp - "$API/curriculum_tags.mjs"
cp "$API/"{worker,index,modal,ai_quota,teacher_resources,curriculum_tags,passkeys,courses,course_practice,parent,classroom,exam_papers,dashboard,ratings,timetable,restore,duel,academy,drills}.mjs "$TMP/app/api/"
cp "$ROOT/deploy/cloudflare/d1/catalog/repository.mjs" "$TMP/app/catalog/"
ln -s "$API/node_modules" "$TMP/node_modules"
(cd "$TMP" && "$ESBUILD" worker-test.mjs --bundle --format=esm --platform=neutral --main-fields=module,main --target=es2022 --external:node:* --loader:.txt=text --outfile=bundle.mjs && "$WORKERD" test wrangler.json --experimental --data-dir "$TMP/state")
