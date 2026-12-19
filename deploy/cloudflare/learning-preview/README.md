# AIFlow 학습 미리보기

기존 학생·교사 Flutter 정적 빌드를 유지하고 `/learning-preview/`에서
새 D1로 강좌·문제 읽기 및 서버 채점을 검증한다. 기존 Pages 프로젝트
`math-flow`의 `qa-learning` 프리뷰 브랜치에만 올린다.
[검증된 프리뷰](https://qa-learning.math-flow.pages.dev/learning-preview/)를 운영 주소와 구분한다.
학생·교사 로그인, 정식 코스 동기화, 학습 DB 이관을 배포한 것은 아니다.

- `content.sql`: 별도 D1 `aiflow-learning-preview` 전용. 직접 작성한 예제 6문항만 포함.
- `entry.mjs`: 기존 게이트웨이와 예제 API를 합치는 예제 프리뷰 전용 진입점.
- `site/`: 코스 탐색, 단원·문제 선택, 정오답 판별, 정답의 설명, 기기 내 진행률.
- 사용자 응답은 서버에 저장하지 않는다. 정답은 D1에만 있고 조회 응답에 포함하지 않는다.
- `node --test tests/learning_preview.test.mjs`로 공개 응답과 여섯 문제의 채점을 확인한다.

## 패키징

1. 기존 안내로 학생·교사 Flutter 빌드를 생성한다. 결과 폴더를 전용 배포 폴더
   `site/`로 복사한 뒤, 이 폴더의 `site/*`를 그 아래 `learning-preview/`로 복사한다.
2. 이 경로의 `entry.mjs`를 esbuild ESM 번들로 묶어 배포 폴더의 `site/_worker.js`에 저장한다.
   `_routes.json`의 include에는 `/backend/*`, `/learning-preview/api/*`만 넣는다.
   학습 화면에 `X-Robots-Tag: noindex`와 same-origin script/style/connect CSP를 적용한다.
3. Pages의 Preview에 `AIFLOW_LEARNING_PREVIEW=1`과
   `LEARNING_FIXTURE` D1 바인딩을 지정한다. 이름과 DB ID가 별도 QA DB에 해당하는지
   확인한다. 운영 DB·배포는 변경하지 않는다.
4. 본 프로젝트의 `qa-learning` 브랜치로만 올린다. 실제 프리뷰에서 코스 목록,
   수식, 오답→정답→다음 문제, 새로고침 후 진행률 및 학생·교사 앱 경로를 확인한다.

검증: Cloudflare에서 코스 API 1개, 단원 2개, 수학 문제 6개와 서버 채점을 확인했다.
Chrome에서 오답 후 재제출, 다음 문제, 새로고침 후 1/6 유지 및 6/6 완주를 확인했다.
