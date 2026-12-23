# AIFlow 공개 시안 · 닐슨 원칙 재검토

[공개 시안 열기](https://19b57e95.math-flow-classroom-641469e.pages.dev/)　[386개 화면별 검토표](검토표.md)　[수정 전 평가](초기평가.md)

**공개 빌드 e690c5a**　학생 217개, 교사 153개, 학부모 16개다. 367개는 조작 가능한 시안이고, 19개는 자동 제작이 꺼진 상태에서의 대안 안내다. 모두 브라우저 메모리에서 동작하며 새로고침하면 체험 내용이 초기화된다. 운영 계정·DB·결제·AI 연결은 변경하지 않았다.

## 무엇이 달라졌나

|닐슨 원칙|수정과 확인 근거|
|---|---|
|1 상태 표시|[과제 완료](https://19b57e95.math-flow-classroom-641469e.pages.dev/#taskdone)에 저장 3/3, 제출 결과와 다음 동작이 함께 나온다. 제출 후 재배정해도 앞 회차를 조회할 수 있다.|
|2 현실 언어|[역할 전환](https://19b57e95.math-flow-classroom-641469e.pages.dev/#outside)에서 학생은 학습, 교사는 수업 준비, 학부모는 조회로 설명한다. 레이팅에는 기간과 문항 수가 붙는다.|
|3 통제와 자유|[교재 편집](https://19b57e95.math-flow-classroom-641469e.pages.dev/#t_bookedit)에서 블록 빼기와 복원을 확인했다. 일정·모듈·친구 제거도 취소할 수 있다.|
|4 일관성|[순서 맞추기](https://19b57e95.math-flow-classroom-641469e.pages.dev/#flowbuild)에서 양변에서 7을 뺀 뒤 5로 나누면 x = 1과 원식 검산을 보여준다. 하위 화면에서도 소속 메뉴가 강조된다.|
|5 오류 예방|[과제](https://19b57e95.math-flow-classroom-641469e.pages.dev/#tasksolve)는 답을 고른 후 확정해야 저장된다. 재배정 전 기존 기록을 알린다. 시험지의 미응답은 채점 전에 검토할 수 있다.|
|6 기억 부담|[코스](https://19b57e95.math-flow-classroom-641469e.pages.dev/#policy)의 통과 기준, 분석, 커리큘럼을 분리했다. 교재 제목은 태그를 고르는 동안 유지한다.|
|7 유연성과 효율|[문항 작성](https://19b57e95.math-flow-classroom-641469e.pages.dev/?device=landscape#t_manual)에서 보기와 정답 선택을 한 줄로 묶었다. [문제 풀이](https://19b57e95.math-flow-classroom-641469e.pages.dev/#solve)는 문제, 함께, 필기 모드와 분할선 크기 변경을 지원한다.|
|8 간결성|풀이와 무관한 화면에서 빈 노트를 없애고 모바일 검토 기록은 접었다. [학생 공지 미리보기](https://19b57e95.math-flow-classroom-641469e.pages.dev/#t_notice)에 교사용 삭제·편집 도구가 나오지 않는다.|
|9 오류 복구|[오답](https://19b57e95.math-flow-classroom-641469e.pages.dev/#solve)에 단서를 먼저 준다. [코드 오류](https://19b57e95.math-flow-classroom-641469e.pages.dev/#p_invalid)는 재발급 경로, [연결 오류](https://19b57e95.math-flow-classroom-641469e.pages.dev/#p_error)는 다시 불러오기를 안내한다.|
|10 도움말|[권한 제한](https://19b57e95.math-flow-classroom-641469e.pages.dev/#attendance)에서는 담당자를 안내한다. [비활성 제작](https://19b57e95.math-flow-classroom-641469e.pages.dev/#t_quick)에서 수동 작성 또는 보유 문항을 선택할 수 있다.|

## 재검증 기준

초기 검사에서 번호가 다른 화면과 본문 텍스트가 일치한 경우가 144개였다. 현재는 30개다. 남은 예에는 동일한 과목을 고르는 화면, 입력 오류와 정상 입력 양식, 같은 문항을 다른 방식으로 배치한 미리보기 등이 있다. 이 수치는 중복 문구를 찾는 단서로만 사용한다.

358개 화면에서 활성 본문 버튼을 1,167회 프로그램으로 호출했다. 40회는 즉시 마크업이 변하지 않았다. 선택된 탭을 다시 누르거나 입력 오류를 브라우저가 직접 안내하는 경우와 비동기 동작이 포함된다. 각 호출이 성공했다는 뜻은 아니다. 체크박스, 펜, 키보드, 조건부 동작은 별도의 흐름 검사 대상으로 구분했다.

- **기기별 화면**　휴대폰 390×844, 세로 태블릿 820×1180, 가로 태블릿 1180×820, PC 1440×960의 Chromium에서 검사했다. 1,544개 조합에서 잘못 열린 화면, 제목 누락, 본문 가로 넘침, 표시 중인 탐색 메뉴의 활성 표시 누락·중복, 이름을 추출할 수 없는 본문 조작, 활성 주요 버튼의 하단 잘림을 확인했다. 열거한 검사에서 남은 위반은 0건이다. 검사 결과는 [코드](../check_usability.py)로 재현할 수 있다. 주요 버튼은 본문 안에서 primary 스타일을 쓰는 활성 요소로 한정한다. 보조 동작은 스크롤이 필요할 수 있다.
- **공간**　휴대폰 051에서 문제 영역 높이는 308→442px로 늘었다. 첫 화면의 필기 높이는 414→280px로 줄어들며 필기 모드로 넓힐 수 있다. 가로 태블릿의 필기 영역은 704×708px이다. 교재는 휴대폰에서 읽기를 우선한다. 모바일 전 화면의 축소 캡처와 일부 기기의 원본 캡처를 검토했다.
- **검증 종류**　948개 연결 검사는 시안의 검토용 경로가 맞는지 확인한다. 기능 검증은 문항 작성 → 배정 → 수정 → 답안 확정 → 제출 → 교사 확인 → 재배정 → 이전 결과와 학부모 집계 확인, 단계별 평가와 오답 복구, 교재 수정·복원, 그룹과 일정 등 개별 테스트로 구분했다.
- **판정의 한계**　[닐슨의 원칙](https://www.nngroup.com/articles/ten-usability-heuristics/)은 합산 점수의 기준을 제공하지 않는다. 자동 통과를 전 화면의 사용자 만족도나 독립적인 우수 등급으로 환산하지 않았다. 실기기 스타일러스, 보조기기, 실제 학생의 과업 시간, 운영 서버의 데이터 보존·권한은 이 시안으로 확인할 수 없다. 시험용 코드와 참여코드 예시도 실제 인증 수단이 아니다.

## 공개본에서 확인한 동작

공개 주소와 별칭에서 내려받은 HTML이 검사한 파일과 일치했다. 공개 주소에서 13개 테스트 스크립트가 통과했다.

- 학생은 학습, 진도, 오답 복구, 기기 회전, 필기 흐름을 확인했다.
- 교사와 학부모는 시험지 작성, 코스 공유, 과제 배정과 제출 결과, 학급 운영을 확인했다.
- 화면 목록과 역할 간 이동, 편집 체험을 확인했다. 즉시 화면 변화가 없던 동작은 입력 후 검색어 지우기, 순서 변경, 오답 재시도, 빈 답 제출, 타이머 전환과 랩 초기화, 복사 권한이 없는 두 화면을 따로 검사했다.

## 화면 비교

|작업|수정 전|재검토본|
|---|---|---|
|휴대폰 문제 풀이|[기존](screens/ne-mobilesolve.png)|[문제와 필기](screens/mobile-solve.png)|
|제출 완료|[기존](screens/ne-mobiletaskdone.png)|[저장·제출 상태](screens/mobile-taskdone.png)|
|가로 태블릿 수동 출제|[기존](screens/ne-landscapet_manual.png)|[정답 선택과 저장](screens/landscape-t_manual.png)|
|세로 태블릿 풀이|[기존](screens/ne-tabletsolve.png)|[분할 배치](screens/tablet-solve.png)|
|PC 풀이|[기존](screens/ne-pcsolve.png)|[분할 배치](screens/pc-solve.png)|

## 재현

학생 화면 지도 폴더에서 Python과 Playwright, Chromium이 설치된 환경을 사용한다. 아래 명령은 로컬 정적 파일만 검사한다.

```sh
python3 app_map.py /tmp/aiflow-map
python3 check_usability.py /tmp/aiflow-map /tmp/aiflow-evidence
python3 check_app_map.py /tmp/aiflow-map
python3 check_button_sweep.py /tmp/aiflow-map > /tmp/aiflow-buttons.jsonl
for flow in feedback recovery learning progress course_sharing assignments teacher_studio operations interactive rotation writing gallery
do
  python3 "check_${flow}.py" /tmp/aiflow-map || exit 1
done
```

수정 전 화면별 기록은 초기평가에서 볼 수 있다. 기존 화면 번호는 유지했다.
