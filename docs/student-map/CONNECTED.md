# AIFlow 공개 학습 시안과 검토용 D1

[전체 단원](https://app-wireframes.math-flow-classroom-641469e.pages.dev/#study) · [수능 심화](https://app-wireframes.math-flow-classroom-641469e.pages.dev/#study/final) · [검토 계정](https://app-wireframes.math-flow-classroom-641469e.pages.dev/#connect) · [Flutter 경로 대조표](ROUTES.md)

## 사용 범위

|진입점|실행되는 기능|기록 범위|
|---|---|---|
|전체 단원|과목·단원 검색, 학습 중·오답·완료 필터, 교재 탐구, 선수 진단, 단원별 문제집, 2단계 평가|교재와 진단은 탭 세션, 평가와 필기는 현재 문서의 메모리|
|단계별 평가|답 변경과 필기, 세 답 제출, 정오답·해설·통과 판정, 재도전|새로고침하면 평가 진도가 초기화된다. 성적표에 반영하지 않는다.|
|풀이 기록·약점|각 시도의 날짜와 답, 정오답 필터, 해결한 오답 구분, 같은 문항 재열기|기본 예시와 전 단원 평가 이력을 함께 표시한다.|
|검토 계정의 학생|과제, 코스, 교재, 문제집, 일정·목표, 기록·약점, 평점, 진도, 추가 연습 한도, 내 그룹, 공지|검토용 D1 본인 자료|
|검토 계정의 교사|배정 현황, 공개 교재, 본인 시험지, 문항함, 코스·학년별 태그, 내 그룹, 공지|타 교사의 비공개 자료 제외|
|검토 계정의 학부모|승인된 자녀 선택, 과제와 코스 진도|검토용 코드로 읽기만 지원|
|학부모 접속 → 관리자 체험|관계 확인, 승인, 발급, 재발급, 타 가정 거부, 해제|가상 가정으로만 실행하며 실제 권한을 주지 않는다.|
|기존 지도 카드|학생·교사·학부모 시안과 모달, 오류·빈 상태, 수동 시험지 편집·배정·제출|탭에서만 동작한다. 운영 계정이나 실제 학생 정보를 입력하지 않는다.|

## 서버와 데이터

- 기존 lab/pack.mjs가 만드는 코스 109개, 218단계, 객관식 평가 654문항을 사용한다. 수능 심화 7코스를 포함하며 난도는 출제 목표다. 평가와 문제집 연습은 별도 변형이다.
- 공개 학습은 GET /backend/study/courses와 GET /backend/study/{course}/{step}으로 시작한다. 같은 단계에 POST하면 서버가 원고 버전, 답 개수, 문항 순서, 선택 범위를 검증한다. 제출 후 채점과 해설을 제공한다. 익명 연습 결과는 인증된 학생의 성적이나 진도를 변경하지 않는다.
- 검토용 계정은 aiflow-d1-api-preview와 aiflow-classroom-preview를 사용한다. 로그인 두 경로와 명시된 읽기 경로만 허용한다. 역할별 접속 정보는 화면을 닫으면 폐기한다. 계정이나 발급 코드를 번들에 넣지 않는다.
- 교사 자료 API는 /teacher/documents, /courses/hash-tags, /quests/generation-tags, /quests/tray다. 교사 문항함 저장은 검토용 Worker에서 권한을 확인하며 시안의 조회 게이트웨이에서는 차단한다. 태그 조회는 자동 출제를 실행하지 않는다.
- 경로 대조표는 Flutter 코드의 문자열과 대응 화면을 보여 준다. 관련 카드가 경로별 기능 전체를 제공한다는 의미는 아니다. 과제·그룹 편집, 계정 변경, 승인 관리, 실시간 메시지, 필기 동기화 등은 공개 시안에서 원격 쓰기를 제공하지 않는다. AI 및 유료 기능은 꺼져 있다.

## 재현

docs/student-map에서 Python Playwright, Chromium, Node, esbuild, Miniflare와 D1 API 패키지를 준비한다. NODE_PATH는 설치 위치에 따라 지정한다. 연결형 빌드의 _worker.js는 서버 전용이므로 일반 정적 서버에 배포하지 않는다.

```sh
out=$(mktemp -d)
python3 app_map.py "$out" --connected
node check_connected.cjs "$out"
STUDY_LAYOUT=1 node check_connected.cjs "$out"
python3 check_preview_access.py "$out"
python3 check_parent_flow.py "$out"
python3 check_attempt_history.py "$out"
python3 check_usability.py "$out" "$out-evidence"
python3 check_app_map.py "$out"
python3 audit_routes.py
bash ../../scripts/test_d1_worker_runtime.sh
```

check_connected.cjs는 로컬에서만 일회성 D1을 준비하고 임의 접속 정보를 만든다. 실제 Worker와 브라우저를 통해 로그인, 역할별 읽기, 채점과 요청 실패 후 복구를 확인한다. 공개 URL을 check_connected.py에 전달하면 익명 학습 경로만 검사한다. 실제 클라우드 계정의 로그인 성공 여부는 별도 확인이 필요하다.
