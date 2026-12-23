# AIFlow D1 전환 1단계
## 수동 시험지와 지정 학생 과제

`python3 scripts/build_web.py --define AIFLOW_AI_ENABLED=false --define AIFLOW_D1_CLASSROOM=true`로 학생·교사 앱과 학부모 화면을 빌드한다. `scripts/publish_pages.py`는 이전 외부 API용이므로 D1 배포에는 사용하지 않는다.

- D1 초기 스키마 순서는 `deploy/d1/migrations/0001_baseline.sql` → `catalog/0001_catalog.sql` → `api/0002`부터 `api/0009`까지다. 이미 적용된 마이그레이션과 DB 식별자를 먼저 확인한다. 기존 DB 이관과 예제 적재는 수행하지 않는다.
- API Worker의 `APP_DB`와 요청 제한 바인딩, 환경별 별도 `D1_SESSION_SECRET`이 필요하다. Pages는 `D1_API` 서비스 바인딩을 사용한다. 프리뷰의 DB와 Worker는 운영과 분리한다. 프리뷰 Pages에는 `API_MODE=d1-preview`, Worker에는 `D1_STAGE`, `D1_SIGNUP`, `D1_COURSES`, `D1_PRACTICE`, `D1_EXAM_PAPERS`를 각각 `preview`로 지정한다. 양쪽 Worker 환경에 `D1_CLASSROOM=enabled`, `D1_PARENT=enabled`가 필요하다.
- 운영은 원격 무료 플랜 프리뷰에서 인증 및 전 역할 흐름을 확인한 후에만 전환한다. 호스트 `math-flow.pages.dev`, Pages `API_MODE=d1-production`, 별도 Worker `D1_STAGE=production`, `D1_RELEASE=verified`, `D1_DATABASE_NAME=aiflow-primary-d1`가 필요하다. 이름 변수는 바인딩 ID를 검증하지 않으므로 실제 D1 ID를 배포 전에 대조한다. 운영 회원가입은 기본값으로 닫히며 `D1_SIGNUP=enabled`일 때만 허용한다. 프리뷰 테스트 계정과 비밀값은 복사하지 않는다.
- 교사 시험지 편집기에서 객관식 5지선다 문항을 직접 작성하거나 검수된 접근 가능 문항을 담는다. 교사 작성 문항은 자체 비공개 테이블에 저장한다. 한 과제당 서로 다른 문항 1~30개를 학생 아이디로 배정한다. 서버는 첫 선택을 저장하고 모든 문제를 제출하면 정답 수를 계산한다. 60% 이상 정답이면 코스 완료로 기록한다. 교사 제출 현황에는 기준 미달도 제출로 표시한다.
- 보호자 절차는 [학부모 연결과 접속](../README.parent.md)에 있다. 관리자는 별도로 신원과 관계를 확인한다.
- 로컬 검증은 API 디렉터리에서 `npm ci --ignore-scripts`, 두 Flutter 앱의 의존성 설치 후 저장소 루트에서 `scripts/test_d1_worker_runtime.sh`와 `scripts/test_classroom_ui.sh`를 실행한다. 전자는 workerd, 후자는 임시 Miniflare와 Flutter 실시간 위젯 테스트 및 jsdom을 사용한다. 두 테스트는 로컬 전용이며 원격 검증을 대신하지 않는다.


Cloudflare Workers Free의 별도 D1에 47개 기본 테이블과 교재 보존용 카탈로그 테이블을 적용한다. 기존 PostgreSQL, 운영 Pages, 관리자 계정, 사용자 데이터를 건드리지 않는다. 같은 저장소에서 검증할 경우 D1 CLI의 local 모드부터 시작하며, 원격 적용 전 대상 ID와 테이블 개수를 다시 확인한다.

## 검증

    python3 scripts/build_d1_baseline.py --check
    python3 -m unittest discover -s tests -p test_d1_baseline_schema.py -v
    node --test tests/d1_catalog_repository.test.mjs tests/d1_chat_repository.test.mjs

카탈로그는 BookData의 페이지·수식·이미지 참조·활동을 그대로 읽어낸다. 검토된 해시가 일치하는 초안만 게시하고, 게시된 자료를 묵시적으로 덮어쓰지 않는다. PG 사용자 계정이나 수강 기록을 카탈로그에 넣지 않는다. 테스트 데이터 외 실제 자료를 자동 수집하거나 게시하지 않는다.

채팅 어댑터는 호출자의 검증된 사용자 ID를 전달받는 내부 모듈이다. 일일·순간 쿼터 조건부 쓰기, 사용자별 읽기·삭제를 검사한다. 기존 일시 차단 기록, 요금 계산, LLM 호출 및 응답 캐시 동작을 모두 대체하지 않는다.

## 운영 전환 조건

- 현재 FastAPI에는 PostgreSQL의 연결 풀, 동기 트랜잭션, 권한 확인 및 시작 시 스키마 변경이 있다. D1을 DATABASE_URL에 넣는 방식은 동작하지 않는다. 새 Worker 바인딩의 도메인별 저장소로 포팅하고, 권한 검사를 Worker 서버에서 실행한다. D1을 공개 SQL 프록시로 열지 않는다.
- 인증, 학생·교사 권한, 관리자 페이지, 사용자별 저장소, 쿼터, 자료 열기 및 저장을 같은 HTTPS 진입점에서 종단 검증한다. 학부모 API는 기존 범위대로 후속 작업이다.
- Page Preview에서 테스트 계정으로 검증하고 운영 도메인은 승인된 기능을 모두 통과한 뒤 연결한다. 개발에서 성공한 스키마 적용만으로 운영 전환을 완료했다고 판단하지 않는다.
- 2026-12-19: 별도 무료 D1의 스키마 74문 적용, 앱 테이블 48개, 사용자 0명/카탈로그 0건 및 합성 교재 삽입·조회·제거를 확인했다. 운영 Pages 라우팅, PostgreSQL, 운영 계정 및 결제 설정은 변경하지 않았다.

## 초기 프리뷰 기록 (아래는 0006 적용 이전 기준)

`api/worker.mjs`는 학생·교사별 가입/로그인, 토큰 기반 프로필,
개인 저장소, 검토 완료 교재 읽기, 읽기 전용 관리 화면을 한 Worker로 제공한다.
기존 Pages 프록시나 운영 데이터에는 연결되지 않는다. 프리뷰를 명시하지 않으면
API는 열리지 않고, 프리뷰에서도 기본값으로 가입은 닫혀 있다.
`D1_SIGNUP=preview`는 운영 D1이 아닌 격리 DB에서 합성 계정 QA에만 사용한다.
교사/관리자는 각각 다른 DB 역할을 확인하고, 일반 가입으로 관리자 권한을
요청할 수 없다. 실제 관리자 계정·기본 비밀번호는 생성하지 않는다.
`D1_SESSION_SECRET`은 별도 비밀값으로 관리하고, 파일 및 깃에 넣지 않는다.
Cloudflare 주소·계정별 요청 제한 바인딩이 없으면 로그인과 가입은 실패한다.
이 제한은 공격 비용을 늘리기 위한 지역별 제한이며 글로벌 보장으로 보지 않는다.

- 동작 검증: `node --test tests/d1_api.test.mjs`
- 실제 로컬 workerd/D1 검증: `WORKERD=/path/to/workerd ./scripts/test_d1_worker_runtime.sh`
- Worker 설정 예시는 합성 프리뷰 전용이다. 계정·배포에 결제 권한은 필요하지 않으며,
  프로젝트 유료 전환, R2, Containers 활성화를 금지한다.
- `GET /backend/health/ready`는 프리뷰에 항상 HTTP 503을 반환한다.
  지원되지 않는 작업은 501을 반환하며 성공이나 빈 데이터로 숨기지 않는다.

### 공개 전 필수 조건

1. Cloudflare Workers에서 단일 PBKDF2 호출은 10만 회까지 지원한다. 새 D1 웹 앱은 Flutter cryptography와 관리자 Web Crypto에서 PBKDF2-SHA256 60만 회를 수행한다. salt는 UTF-8로 인코딩한 `aiflow:v1:`과 정규화된 로그인 아이디의 결합이다. 파생값은 재사용 가능한 인증 정보이므로 HTTPS로만 전송하고 로그에 남기지 않는다. 비밀번호 길이는 클라이언트가 검사한다. Worker는 독립적인 `D1_PASSWORD_PEPPER`와 사용자별 무작위 salt로 HMAC-SHA256 검증값만 저장한다. 세션 키와 별도로 환경마다 32바이트 이상의 난수를 Worker Secret으로 등록한다. 이 키를 바꾸면 기존 계정은 재설정이 필요하다. 이전 형식의 비밀번호 DB와 호환되지 않으므로 사용자가 없는 새 DB에만 적용한다.
2. 학생/교사 화면의 필수 학습·과제·교재 계약, 프로필 수정·탈퇴, AI 기능 차단과
   역할 격리를 브라우저에서 통과시킨다. 신규 학부모 권한이 추가되기 전 관련 요청은
   처리하지 않는다. `/catalog` 계약은 기존 교재 API 전체와 동등하지 않다.
3. 검토 승인 교재만 원문과 사용권을 확인해 적재하고, 실제 관리자 계정은 안전한
   초기 설정을 통해 생성한다. 기존 PostgreSQL과 웹 배포는 유지한다.

### Pages와 연결하는 격리 프리뷰

Pages의 **Preview 환경에만** `API_MODE=d1-preview` 변수와
`D1_API` 서비스 바인딩을 설정한다. 바인딩 대상은 별도 합성 D1에 연결된
`aiflow-d1-api-preview` Worker다. 이 경우 Worker는 `/backend/*` 전체 경로를
받는다. `API_ORIGIN`만 교체하는 방식은 기존 FastAPI 규칙이 접두사를
제거하므로 사용할 수 없다. 바인딩이 없거나 오류가 나면 FastAPI로
자동 대체하지 않는다. `API_MODE`가 설정되지 않으면 기존 경로를 그대로 사용한다.
정적 앱과 운영 환경의 기존 설정은 유지한다.

프리뷰 검증에서 `/backend/health/live`는 200,
`/backend/health/ready`는 `database: d1`, `production_ready: false`와 함께
503이어야 한다. 기존 FastAPI OpenAPI 기준 검사는 이 프리뷰에 적용하지 않는다.
현재 API는 Bearer 토큰을 사용한다. Pages 프록시는 쿠키를 전달하지 않으므로,
쿠키 기반 인증을 나중에 추가할 경우 콜백과 세션 전달을 별도로 설계·검증한다.

### 비밀번호 검증 CPU를 사용하지 않는 패스키 로그인

D1 프리뷰에 WebAuthn 패스키 등록·로그인을 별도로 제공합니다.
기존 비밀번호 경로의 PBKDF2 횟수는 60만 회 그대로이며, 기존 앱 로그인도 변경하지 않았습니다.
패스키 로그인에서는 단말이 서명하고 Worker는 SimpleWebAuthn으로 해당 서명을 검증합니다.
로그인과 등록은 3분 만료·1회 사용 도전을 D1에서 관리하고,
설정된 정확한 오리진, RP ID, 기기 사용자 검증, D1의 사용자·역할을 확인합니다.
공개키·서명 카운터만 저장하고 기기의 개인키나 생체 정보는 저장하지 않습니다.

- 격리 DB에 `api/0002_passkeys.sql`을 적용합니다. 운영 DB에는 아직 적용하지 않습니다.
- API Worker에 `D1_PASSKEYS=preview`와 정확한 HTTPS Pages 오리진을
  `D1_PASSKEY_ORIGIN`에 설정해야 경로가 열립니다. 예시 설정에서는 기본으로 비활성입니다.
- 시험 경로: `POST /backend/auth/passkey/{enroll,login}/{options,verify}`.
  `verify`에는 `{challenge,credential}` 객체를 보냅니다.
  등록은 5분 내 비밀번호 인증 세션이 필요하며 현재 관리자 등록은 불가합니다.
  따라서 이 프리뷰만으로 신규 계정 생성이나 비밀번호 없는 첫 등록이 해결된 것은 아닙니다.
- 검증: `npm ci --prefix deploy/cloudflare/d1/api --ignore-scripts` 후
  `WORKERD=/path/to/workerd ESBUILD=/path/to/esbuild ./scripts/test_d1_worker_runtime.sh`.
  소프트웨어 인증기의 실제 ES256 서명으로 학생·교사 로그인, 도전 재사용·만료,
  오리진 불일치, 사용자 검증 누락 차단을 확인합니다.
- 로컬 비교 예시: 비밀번호 로그인 104/103ms, 패스키 24회 기준 옵션 p50 1ms,
  서명 검증 p50 3ms, 서버 요청 합계 p95 6ms. 기기 조작·인터넷 왕복은 불포함입니다.
  이는 로컬 경과시간이며 Cloudflare 운영 CPU 지표와 동일하지 않습니다.
  Flutter 로그인 UI, 첫 등록·복구 흐름, 원격 무료 Worker CPU 검증 후에만 운영을 검토합니다.

### 새 코스와 수학 문제 초기 적재 (이전 DB 없이)

`python3 scripts/build_fresh_course_seed.py bundle.json --out new-content.sql`은
검증한 문제 JSON과 고정 문제 목록 코스를 **초안 SQL**로 내보낸다.
원격 연결 또는 적용은 하지 않는다. 없는 문제 참조, 중복 ID·선지, 잘못된
정답 인덱스는 SQL을 출력하기 전에 거부한다. 문제는 `quarantined`, 코스는
비공개이며 기존 ID에 덮어쓰지 않는다. 사용자와 운영 DB는 사용하지 않는다.
문항의 수학 검산 및 게시 승인 기록은 이 입력 계약 검사와 별도다.

`D1_COURSES=preview`일 때만 기존의 `GET /backend/courses/v2`와
`GET /backend/courses/v2/{id}`를 열어 로그인·공개 범위·교사 소유권을 확인한다.
`0003_course_attempts.sql` 적용 후 격리 환경에서만 `D1_PRACTICE=preview`로
공개 객관식 고정 코스의 수강 목록, 문항 로드, 서버 채점, 진도 저장을 켠다.
미리보기의 학생 앱은 정답·풀이를 받기 전에 실제 선택지만 보내고, 서버는
해당 계정의 유효한 회차에 기록된 답만 합산한다. 코스 정의가 수정되거나
검수된 고정 문제 하나라도 없으면 이어서 완료할 수 없다.
교사 분반·과제 쓰기와 전체 교재를 비롯한 기존 기능을 대체하지 않으며
readiness는 계속 503이다. 정식 운영판으로 승격하지 않는다.

별도 `0004_parent_read_only.sql`과 `D1_PARENT=enabled`는 학부모 읽기
프리뷰용이다. 보호자 승인과 접속 코드 발급·회수 절차가 준비될 때까지
이 변수를 설정하지 않는다.

Flutter 양쪽은 `scripts/build_web.py --define AIFLOW_AI_ENABLED=false`로
AI 화면만 끈다. 전체 FastAPI를 별도로 실행하는 검증에서는 프로세스 환경
`AIFLOW_AI_ENABLED=false`를 같이 적용해 AI 채팅·생성 경로를 차단한다.

## 일정, 공지, 평점과 관리 화면

기존 0006까지 적용한 앱 DB에 `api/0007_dashboard.sql`과 `api/0008_restore.sql`을 순서대로 적용하고 해당 Worker의 `D1_DASHBOARD=enabled`를 설정한다. 기존 Pages의 D1_API 서비스 바인딩을 유지한다. 로컬 회귀 테스트는 `scripts/test_d1_worker_runtime.sh`에서 실행한다.

- `/backend/admin`의 최초 설정은 이미 발급된 관리자만 사용할 수 있다. 자동 승격과 공개 관리자 가입은 없다. 운영자는 별도의 안전한 경로로 코드 원문을 전달한다. 발급 시 users에는 role이 admin, password_hash가 !, status가 setup과 10자리 만료 시각(Unix 초), 코드 SHA-256의 소문자 hex를 콜론으로 이은 값인 대기 계정만 둔다. 코드는 32바이트 난수를 패딩 없는 base64url로 표현한다. 한 번 성공하면 조건부 UPDATE가 대기 상태와 코드 해시를 지운다. 비밀값과 코드를 저장소, 주소, 로그에 쓰지 않는다.
- 개인 일정은 GET과 PUT으로 날짜별 전체 목록을 동기화한다. 비어 있는 tasks_by_date는 목록을 비운다. 그룹 일정은 한국 날짜 기준으로 당일 이후만 보인다. 시간표는 선호 시간대와 우선순위에 따라 생성하며 학생별 하루 2회, 그룹별 주 10회가 최대다. 시간표 적용은 DB 변경만 수행한다.
- 그룹 공지 작성은 교사·관리자 소유자만 가능하다. 전체 공지는 관리자 또는 별도 확인한 status=verified_teacher 교사만 관리한다. 관리 화면에서 제목을 기준으로 저장·수정·삭제한다.
- D1 서버 채점 성공 시 평점과 최근 50문항 정답률을 기록한다. 태그와 풀이 단계가 없는 수동 문항은 정답률과 연패에 반영하며 임의의 태그 점수를 만들지 않는다. /rating/submit 및 /rating/submit-batch는 같은 사용자에게 이미 발급한 평점 결과를 반환한다. quest_id와 attempt_id 또는 서버 submission_id(회차 ID와 문제 ID를 콜론으로 연결)를 사용한다. 식별자를 생략하면 해당 문제의 최신 결과를 조회한다. 자체 채점 값으로 점수를 올릴 수 없다. 타인 조회는 d1_rating_link 양방향 연결이 필요하다. 기존 친구 관계와 학습 기록은 자동 이관하지 않는다.

## 비AI 기능 복구

0008은 기존 앱 D1에 테이블과 인덱스를 추가한다. 프리뷰와 운영에 각각 적용한 뒤 해당 환경의 API Worker를 배포한다. 기존 Pages 서비스 바인딩을 사용한다. 추가 유료 서비스나 예약 작업은 필요 없다.

- 공개 문제집의 연습 문항을 무료 자료실과 복습 검색에 사용한다. 학년은 과목을 기준으로 중1~3, 고1, 고2~3으로 분류한다. 복습 검색에는 시험지 정답을 포함하지 않는다.
- 일반 코스의 서버 채점 기록을 회차와 문항별로 한 번 저장한다. 오답 태그와 일일 목표는 적용 이후의 기록을 집계한다. 이전 서버의 기록은 복사하지 않는다.
- 레벨 테스트는 25문항 30분이다. 1대1 대결은 10문항 20분이며 첫 20초 내 답안을 내기 전까지 상대를 찾는다. 상대가 없으면 연습으로 진행하며 순위에서 제외한다. Flutter의 주기적 조회를 사용한다.
- 친구 수락 후 개인 메시지를 보낼 수 있다. 상세 평점의 상호 공유 권한은 별도로 유지한다. 그룹 채팅은 가입자에게만 공개한다.
- 학원 반 초대와 수락, 출결, 공개 코스 배정, 제출 확인, 교사 보고서를 지원한다. 교사 작성 보고서와 서버가 계산하는 코스 성적은 별도로 관리한다. 수납과 상담 내역은 읽기만 지원한다.

## 학생 선택 연습

학생 웹의 오늘 화면에는 단원별로 세 문항을 무작위로 골라 주는 기능이 있다. API 배포 전 각 대상 DB에 `api/0009_drills.sql`을 적용한다. 기존 코스와 문항을 다시 넣지 않는다.

- 로그인한 학생은 `GET /backend/student/drills`로 한국 날짜, 개인 또는 학급 구분, 일일 허용량과 잔여량을 받는다. 활성 학급의 학생은 10회, 그 외 학생은 3회다. 결제나 구독은 발생하지 않는다.
- `POST /backend/student/drills`에 공개 단원 ID를 `unit`으로 보내면 서로 다른 세 문항의 인덱스를 돌려준다. 서버가 세트를 발급한 시점에 일일 횟수를 한 번 차감한다. 기기·학급이 바뀌어도 학생별 사용 횟수는 유지한다. 한국 날짜가 바뀐 뒤 첫 발급 때 카운터를 갱신한다.
- 학급 배정, 코스 평가, 일반 교재와 문제집은 이 한도를 사용하지 않는다. 추가 연습의 답은 해당 연습 세트에서만 표시한다. 개인 화면의 자체 광고는 수능 심화 교재를 연다. 외부 광고 SDK, 광고 식별자, 맞춤 추적과 과금 경로가 없다.
- `bash scripts/test_d1_worker_runtime.sh`로 로컬 D1을 검증한다. 프리뷰 테스트에는 전용 학생 계정의 토큰을 환경 변수 `AIFLOW_PREVIEW_TOKEN`으로 전달한다. `python3 tests/student_launch_browser.py https://<배포ID>.math-flow-classroom-641469e.pages.dev build/lab-content.json`은 연습 한 세트를 차감하고 미이수 코스 한 개를 완료한다. 운영에서는 실행하지 않는다.
