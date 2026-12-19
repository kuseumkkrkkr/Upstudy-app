#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
mode=${1:-package}
case "$mode" in
  package) ;;
  preview) branch=develop ;;
  production) branch=main ;;
  *) echo "usage: bash scripts/pages.sh [package|preview|production]" >&2; exit 2 ;;
esac
if [[ "$mode" != package ]]; then
  [[ $(git branch --show-current) == "$branch" ]] || { echo "Switch to $branch first"; exit 1; }
  : "${API_ORIGIN:?HTTPS origin required}" "${CLOUDFLARE_ACCOUNT_ID:?}" "${CLOUDFLARE_API_TOKEN:?}"
fi
check_tree() {
  [[ -z $(git status --porcelain) ]] || { echo 'Commit or set aside local changes first'; git status --short; exit 1; }
}
check_tree
python3 -B -m unittest discover -s tests -p test_build_web.py
node tests/pages_worker.test.mjs
flags=(--dart-define=API_BASE_URL=/backend --dart-define=AIFLOW_DUAL_WEB=true -r expanded)
flutter pub get --enforce-lockfile
flutter test --no-pub "${flags[@]}" test/{pages_storage,api_cache,student_home_course_catalog_responsive,textbook_activity_compatibility,book_disclosure}_test.dart
(
  cd s11_teacher
  flutter pub get --enforce-lockfile
  flutter test --no-pub "${flags[@]}" test/{auth_storage,teacher_ux_flow,teacher_pages_responsive_smoke}_test.dart
)
python3 -B scripts/build_web.py
check_tree
if [[ "$mode" != package ]]; then
  [[ $(git rev-parse HEAD) == "$(git ls-remote --exit-code origin "refs/heads/$branch" | cut -f1)" ]] || { echo "Remote $branch differs"; exit 1; }
  python3 -B scripts/publish_pages.py "$branch"
fi
