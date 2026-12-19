# AIFlow D1 전환 1단계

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

## 통합 API 프리뷰 (운영 전환 금지)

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

1. Cloudflare Workers Free의 요청당 CPU 10ms에서 실제 로그인 성공을 증명해야 한다.
   PBKDF2-SHA256 60만 회 기준 로컬 workerd 가입/로그인 요청 경과시간은 76–91ms였다.
   이는 원격 CPU 사용량이 아니며, 무료 운영 가능하다는 증거가 아니다. 온라인 운영을
   위해 반복 횟수를 낮추지 않는다. 계정 암호 처리와 별개로 D1에는 역할과 앱 데이터를 두고,
   무료 범위가 확인된 검증형 로그인(예: OIDC)을 실제 Flutter 양쪽에서 검증할 수 있다.
2. 학생/교사 화면의 필수 학습·과제·교재 계약, 프로필 수정·탈퇴, 채팅·LLM 연결과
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
