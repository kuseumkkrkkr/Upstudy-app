# AIFlow · Cloudflare Pages

학생은 `/`, 교사는 `/teacher/`로 접속한다. 각 앱은 Flutter 기본 해시 라우팅을 유지한다. 두 앱의 CanvasKit 파일은 한 벌만 배포한다.
## 브랜치와 릴리스

- `main`은 운영용, `develop`은 통합·미리보기용이다. `develop`에서 `work/<주제>`를 만들어 PR로 합친다. 운영 긴급 수정은 `main`에서 `fix/<주제>`를 만든 뒤 수정 내용을 `develop`에도 반영한다.
- 미리보기 검증 후 `main`에서 `git merge --ff-only origin/develop`을 실행하고 push한다. 분기됐다면 먼저 `main`을 `develop`에 병합하고 다시 검증한다. push 자체는 Cloudflare 운영 배포를 실행하지 않는다.
- 기존 feature와 main의 이력을 통합했다. hotfix와 LearningMate 작업 및 ocrversion1의 독자 변경은 운영에 포함하지 않는다.
- Flutter 3.50.3, Node 24, Python 3.11 이상과 깨끗한 Git 작업 트리에서 `bash scripts/pages.sh package`를 실행하면 선별 테스트와 두 웹 빌드를 수행한다.
- Cloudflare에서 **Direct Upload** 프로젝트를 한 번 생성한다. 아래 프로젝트 설정 1단계를 참고한다. Pages 편집 권한의 `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`, 공개 HTTPS 원점 `API_ORIGIN`을 환경 변수로 제공한다. 프로젝트 이름이 다르면 `PAGES_PROJECT`도 지정한다.
- `develop`에서 `bash scripts/pages.sh preview`, `main`에서 `bash scripts/pages.sh production`을 실행한다. 각 환경의 API 주소를 분리한다. 자동 배포 스크립트는 지정한 주소를 Worker 코드에 고정하므로 대시보드의 API_ORIGIN보다 우선한다. 배포 전후에 /health/ready와 /openapi.json의 학생·교사 로그인 경로를 검사한다. 업로드 후 점검이 실패하면 Pages에서 직전 정상 배포로 롤백한다.
- DB 이관은 웹 배포에 포함하지 않는다. 채팅도 PostgreSQL로 통합하려면 기존 서버 마이그레이션에 이어 `omj/migrations/postgres/010_serverchat.sql`을 적용하고 기존 SQLite 데이터의 백업·이관·대조 후 서버에만 `DATABASE_URL`, `OMJ_CHAT_BACKEND=postgres`를 지정한다. 기본은 SQLite다. LLM과 JWT 키는 서버에서만 관리한다.


## 빌드 선택

저장소 루트에서 Python 3과 Flutter를 사용한다. Flutter 3.50.3, Wrangler 4.176.0으로 확인했다.

| 명령 | 동작 |
| --- | --- |
| `python3 scripts/build_web.py` | 두 앱의 정적 파일과 API용 Pages Function을 `build/pages`에 만든다. |
| `python3 scripts/build_web.py --api "$API_ORIGIN"` | 별도 HTTPS API를 직접 호출하는 정적 파일만 만든다. Worker와 R2 연결은 포함하지 않는다. |

두 방식 모두 서버가 있어야 로그인과 동기화가 가능하다. 기존 `omj/server.py`에는 학생 로그인, 교사 로그인, 사용자별 저장소가 있다. `api/index.py` 단독으로는 교사 로그인을 지원하지 않는다. 기존 비동기 OCR은 `--ocr "$OCR_QUEUE_BASE_URL"`, 카카오는 `--define "KAKAO_JAVASCRIPT_APP_KEY=$KAKAO_JAVASCRIPT_APP_KEY"`를 추가한다. 빌드 인자에 서버 비밀 키를 넣지 않는다.

## Pages 프로젝트

1. 인증된 Wrangler에서 `npx wrangler@4 pages project create math-flow --production-branch main`을 실행한다. 이미 소유한 프로젝트가 있으면 생략한다. `math-flow.pages.dev` 사용 가능 여부는 생성 결과의 실제 도메인으로 확인한다.
2. 기본 빌드는 Pages 설정에서 `API_ORIGIN`을 실제 인증 서버의 HTTPS 원점으로 지정한다. 경로, 쿼리, 계정 정보는 넣지 않는다. 설정이 없으면 `/backend/*`는 503을 반환한다. 정적 파일만 배포할 때는 서버 CORS에 실제 Pages 출처를 허용한다.
3. 기존 계정별 저장소를 계속 사용하려면 저장소 설정을 비워 둔다. 신규 R2 저장소를 쓸 때만 아래 설정을 적용한다.
4. `npx wrangler@4 pages deploy build/pages --project-name math-flow --branch preview`로 검증한다. 미리보기와 운영 환경의 서버·R2 바인딩을 별도로 설정한다. 로그인과 저장, 로그아웃 후 다른 계정의 분리, 교사 과제와 OCR을 확인한 뒤 운영 브랜치에 배포한다.

## R2 선택 사항

비공개 R2 버킷을 Pages의 `MATH_STORAGE`로 바인딩하고 `STORAGE_MODE=r2`를 설정한 후 다시 배포한다. Worker가 매번 서버의 `/auth/me`로 인증한 사용자 ID와 키를 조합한다. `/user/storage/{key}` 문자열 데이터만 대상이며 PUT 본문은 최대 8 MiB다. 인증, 코스, 과제, OCR, 학습 이력 DB는 서버에 남는다.

기존 DB 내용은 자동 복사되지 않는다. 기존 운영 데이터가 있다면 이관과 백업을 검증하기 전에는 기본 모드를 유지한다. 서버 계정 탈퇴와 R2 삭제는 별개이므로 운영 전 삭제 절차를 마련한다. 브라우저의 로컬 데이터와 세션은 기존 도메인에서 자동 이전되지 않는다. 브라우저 저장은 서버 동기화 성공을 보장하지 않는다.

## 로컬 검증

```sh
python3 -m unittest discover -s tests -p test_build_web.py
node tests/pages_worker.test.mjs
npx wrangler@4 pages dev build/pages
```

테스트 서버와 연결할 때는 Wrangler에 `--binding API_ORIGIN="$API_ORIGIN"`을 추가한다. 프로젝트 루트의 기존 Vercel API 설정과 `public/`은 Pages 업로드 대상에서 제외한다.
