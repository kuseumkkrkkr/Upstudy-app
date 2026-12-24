# AIFlow 일일 AI 이용권

학생은 기본 2회, 교사는 3회다. 일반 문제 풀이, 유형별 생성, 서버 채점 및 로컬 인수분해 힌트는 차감하지 않는다. 한국 시간 자정에 새 이용일이 시작된다. 잘못된 답변 형식과 모델 장애는 개인 한도에서 돌려준다. 서버가 처리 중인 요청은 중복 사용을 막기 위해 우선 차감한다.

AIFlow 전용 Modal 게이트웨이는 프리뷰와 운영을 합산해 하루 8회까지만 연산을 시도한다. 실패도 연산에 포함된다. 지출은 워크스페이스의 다른 앱과 크레딧을 공유한다. 횟수 제한은 비용 보증이 아니다. 지출 한도와 요금제를 변경하지 않는다.

## 배포 순서

1. 해당 스테이지의 D1에 `deploy/cloudflare/d1/api/0010_ai_slots.sql`을 적용한다. 기존 학습 테이블과 분리된 기록이며 다음 요청 처리 시 7일보다 오래된 기록을 삭제한다.
2. D1 Worker와 전용 Modal 앱을 배포한 뒤 학생과 교사 정적 파일을 배포한다. 빌드 플래그는 `AIFLOW_AI_ENABLED=false`, `AIFLOW_MODAL_TEXT=true`, `AIFLOW_D1_CLASSROOM=true`를 사용한다.
3. 로그인 후 `GET /backend/ai/quota`로 한도를 조회한다. 설정 전에는 광고가 숨겨지고 광고 발급과 콜백은 차단된다.

## AppLixir 준비

- [계정 등록](https://client.applixir.com/register) 후 이메일을 인증한다. 사이트는 `https://math-flow.pages.dev`다. 서비스는 한국 중고등학생과 교사를 위한 수학 교육 웹 앱이다. 현재 광고 네트워크는 없다. 월간 트래픽은 실제 통계로 입력한다.
- 광고 위치는 학생이 개인 AI 횟수를 다 쓴 뒤 직접 선택하는 보상형 동영상이다. 완료 시 그날 사용할 AI 질문 1회를 추가하며 하루 2회까지다. 공용 체험 계정과 교사에게는 표시하지 않는다.
- [사이트 승인 절차](https://support.applixir.com/setting-up-applixir-account/onboarding-and-approval)를 확인한다. 게시자 소유권, 승인된 도메인, 미성년 대상 서비스 허용 여부, 연령별 동의 및 비개인화 설정, 개인정보 고지, 게시자별 ads.txt를 확인하기 전에는 송출을 켜지 않는다. 은행이나 결제 정보를 코드에 넣지 않는다.
- [웹 콜백 설정](https://support.applixir.com/applixir-integration/integration-for-html5-sites-apps/step-4-setting-up-local-callback-360053188774)에서 **MD5 and TID**를 선택한다. 운영 HTTPS 수신 주소는 `https://math-flow.pages.dev/backend/ai/rewards/applixir`다. 광고사에서 쿼리에 기존 secretKey를 포함할 수 있어 쿼리 로깅 및 공유를 금지한다. 공개 사이트 키와 게임 ID는 `APPLIXIR_KEY`, `APPLIXIR_GAME`에, 양쪽 서버에서만 쓰는 32자 이상 무작위 키는 `APPLIXIR_SECRET`에 환경별 Worker 비밀값으로 저장한다. 프리뷰 키와 운영 키를 분리한다.
- 프리뷰에서만 별도 테스트용 사이트와 광고사 테스트 키로 `APPLIXIR_STATUS=approved`를 설정한다. SDK가 격리된 iframe에서 동작하는지 확인한다. 광고 동의 전 네트워크 요청이 없는지, 동의 거부와 광고 취소 시 미지급인지, 서명된 콜백이 도착해야 지급되는지 확인한다. 실제 광고를 자체 클릭하거나 리워드 테스트에 사용하지 않는다. 승인과 테스트가 끝났을 때만 운영에 상태 값을 설정한다. 값을 제거하면 즉시 신규 광고 지급이 중단된다.
- `POST /backend/ai/rewards/offer`는 로그인 사용자를 기준으로 5분간 일회용 번호를 발급한다. 광고사 userId에는 해당 번호만 전달한다. 시청 확인에는 서명에 포함된 사이트, 게임, 일회용 번호, 거래 ID만 쓴다. 브라우저의 완료 이벤트는 잔여 횟수를 다시 읽는 용도다. 자정 직전 5분은 새 제안을 만들지 않는다.
