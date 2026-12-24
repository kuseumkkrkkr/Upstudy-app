# 학생 앱 화면 지도

현재 공개본은 [연결형 학습 시안과 검토용 D1](CONNECTED.md)에서 확인한다. [Flutter 경로 대조표](ROUTES.md)와 [사용성 검사](usability/README.md)도 제공한다. 아래는 학생 웹 커밋 `8b1ae25`부터 이어진 독립형 시안의 사용법이다.

## 열기

저장소 루트에서 `python3 docs/student-map/build.py /workspace/atlas-clean`을 실행하면 독립 실행형 index.html이 생성됩니다. Git 추적 대상인 lib 및 lab에서 이벤트 선언 위치를 다시 수집합니다. 비교용 캡처는 커밋하지 않습니다. 필요한 경우 화면 ID를 키로, 로컬 이미지 경로를 값으로 둔 JSON 파일을 두 번째 인자로 전달합니다. 이 옵션에는 Pillow가 필요합니다. 생성된 HTML에 이미지가 포함되므로 개인 자료가 있는 파일은 공개하지 않습니다.

## 읽는 방법

- 전체와 축소 보기에서 영역을 훑고, 흐름도에서 진입점을 교차 확인합니다. 카드 선택 시 주소 끝에 화면 ID가 붙습니다.
- 왼쪽 현행은 학생용 프리뷰 또는 동일 빌드의 브라우저 캡처입니다. 오른쪽은 제안입니다. 모달, 진입점, 제출 전후 상태도 별도 카드로 취급합니다. 같은 결과에 도달하는 경우도 있습니다. 모바일에서는 제안을 먼저 보여줍니다.
- screens.txt는 영역 아래에 화면 ID, 제목, 경로 또는 진입 문맥, 제안 컨트롤 순서로 기록합니다. >는 화면 연결, +는 화면 내 조작, !는 실행, ~는 정보, @는 시각 블록입니다. #은 영역을 구분합니다. 테스트 계정에서 도달할 수 없는 상태와 새로운 확인 단계도 포함합니다.
- 코드 목록은 화면 버튼의 실행 기록이 아닙니다. 이벤트를 등록하는 소스 줄이며 한 줄의 중복, 사용자 권한, 서버 데이터에 따라 실제 버튼과 차이가 있습니다.
- 개인 프리뷰에서는 필터, 검색, 화면 이동만 작동합니다. 배정, 결제, 제출, 삭제, 초대 및 계정 변경을 수행하지 않습니다.

## 먼저 검토할 문제

1. 학습에서 코스를 열면 단원 선택 창이 표시됩니다. 전체 메뉴에서 같은 이름을 누르면 하단 탭까지 바뀝니다. 두 경로를 같은 코스 구조로 합칠지 결정합니다.
2. 자료실, 설정, 프로필과 대결의 검은 대형 카드를 줄이고 가장 자주 쓰는 행동을 위로 올립니다.
3. 빠른 노트가 안내하는 자동 저장과 실제 웹 필기 화면의 저장 제한을 일치시킵니다.
4. 그룹 초대 조회 501과 출제 태그 조회 404는 프리뷰에서 관찰된 응답입니다. 레이아웃 수정과 별개로 확인합니다.

## 검증

Playwright가 설치된 환경에서 `CHROMIUM=/usr/bin/chromium python3 docs/student-map/check.py http://localhost:3000/`으로 보드의 탐색, 링크 목적지와 폭을 확인합니다. 이 검사는 실서비스 전체 버튼에 대한 인증·동작 보증이 아닙니다.

## 새 UI 시안

같은 빌드에서 생성되는 `ui/index.html`은 기존 ID별로 설계한 학생용 모바일 UI 시안이다. `ui/?m=1`에서 전체 시안, `ui/?m=2`에서 캡처가 있는 시안을 볼 수 있다. 해시 링크로 개별 화면을 바로 연다. 콘텐츠, 인물, 활동 내역 및 금액은 예시다. 입력과 저장 등 실제 작업은 실행하지 않는다.

화면 구성은 `views.js`, 스타일은 `ui.css`, 비교와 화면 탐색은 `gallery.html`에서 관리한다. 빌드가 끝난 후 다음 명령으로 보드를 확인하고 PDF를 같은 디렉터리에 저장한다. URL과 출력 디렉터리는 로컬 서버에 맞게 바꾼다.

```sh
CHROMIUM=/usr/bin/chromium python3 docs/student-map/check_ui.py http://127.0.0.1:3000/ui/ /workspace/atlas/ui/AIFlow-UI.pdf
```

## 로그인 없는 공개 시안

공개본은 매번 빈 디렉터리에서 생성한다. Chromium, Python Playwright, pdftotext가 필요하다. 아래 명령은 저장소 루트에서 실행한다.

```sh
out=$(mktemp -d)
python3 docs/student-map/build.py "$out" --public
python3 -m http.server 8219 --bind 127.0.0.1 -d "$out" &
server=$!
export CHROMIUM=/usr/bin/chromium
python3 docs/student-map/export_public.py "$out" http://127.0.0.1:8219/
python3 docs/student-map/check_ui.py http://127.0.0.1:8219/ui/
kill "$server"
```

공개 대상은 `$out/ui/`의 index.html, _headers, wireframes.pdf, AIFlow-UI.pdf 네 파일이다. 상위 디렉터리와 현행 앱 캡처는 공개하지 않는다. `?play=1#solve`에서 한 문항을 풀 수 있다. 필기와 입력값은 현재 탭의 메모리에서만 유지된다.

## 전체 앱 화면 지도

학생·교사·학부모 앱의 5337ebd 기준 검토 자료. 기존 학생 시안은 그대로 둔다.
학생 원본 screens.txt 위에 extra.txt를 추가하고 current.txt로 변경된 행을 교체한다.
teacher.txt와 parent.txt에는 역할별 화면과 조건부 상태를 분리해 기록한다.
observations.json의 검사는 해당 버튼에 한정한다. 미기재 화면은 미확인으로 표시한다.
구조도는 수작업 목록이므로 실제 앱을 변경할 때 이동 관계와 검사 기록도 다시 확인한다.

저장소 루트에서 빈 출력 디렉터리를 지정한다. Chromium 및 Python Playwright가 필요하다.

```sh
python3 docs/student-map/app_map.py /tmp/appmap-public
python3 docs/student-map/check_app_map.py /tmp/appmap-public
```

출력한 index.html, _headers, map.pdf만 별도 Pages 브랜치에 올린다.
PDF는 축약된 개요이며 상세 조작은 웹에서 확인한다. 클릭 검사는 지도 내부의 연결만 검증한다.

## 조작형 시안

demo.js는 교재, 연습, 과제 배정, 학생 제출, 보호자 조회를 한 탭의 예시 상태로 연결한다. 서버 요청과 영구 저장은 없다. 최초 선택 잠금과 배정 시점의 문항 고정은 assigned_work.dart 및 exam_paper_editor_page.dart 기준이다. 예시 문항과 채점은 시안 전용이다.

HTTP로 제공 중인 지도에서 `python3 docs/student-map/check_demo.py https://app-wireframes.math-flow-classroom-641469e.pages.dev/`로 재검사한다.

## 화면별 체험

각 *_detail.json에 화면 ID별 안내와 예시를 둔다. 빌드할 때 누락과 중복을 검사한다.
interactive.js는 역할별 화면 틀과 이동 경로를 표시한다. *_interact.js의 live에 등록한 화면은 전용 동작을 쓴다. 예시는 고정이며 체험 중 변경한 값은 탭 메모리에만 있다.
교사 문항은 trial.sent.items에 배정 당시 복사하고 demo.js의 학생 풀이 및 채점에 연결한다. 새 배정은 직전 예시를 대체한다.
실제 인증, 권한 검증, 외부 전달, 결제, 영구 저장은 제공하지 않는다. 비활성 기능은 구조만 확인한다.

```sh
python3 docs/student-map/check_interactive.py /tmp/appmap-public
```

위 검사는 320px 너비에서 전체 세부 화면을 열고, 수동 시험지 배정부터 학생 제출과 교사 결과, 두 단계 평가, 보호자 코드 오류 복구, 검색과 자료 추가를 확인한다.

## 활성 화면과 미리보기

활성 화면 367개는 live에 등록한다. 비활성 교사 화면 19개는 설계 경로만 표시한다.
지도 카드는 각 화면을 처음 열었을 때의 내용을 축소한 정적 미리보기다. 열어서 조작한 내역은 해당 체험 화면에 반영한다.
검사에서는 카드 안의 비활성 요소와 구분하기 위해 열린 dialog 안으로 선택자를 제한한다.
review_interact.js에는 lab/challenge.txt의 공개 연습 분기 심화 42문항과 단원 연습 6문항을 담았다.
check_interactive.py는 각 활성 화면 등록 여부와 홈에서 이어 풀고 복귀했을 때의 답안 수·정답 수도 검사한다.

## 기기별 화면과 필기

기본값은 자동이며 주소의 `?device=pc`, `?device=landscape`, `?device=tablet`, `?device=mobile`로 전환할 수 있다. 화면 지정은 뒤에 `#read`처럼 붙인다.
지도 상단에서 기기를 선택하면 카드와 PDF 링크가 함께 변경된다. 개별 시안의 선택 상자에서는 기존 입력과 필기를 유지한 채 기기를 바꾼다.
공용 lab/deskpad.js는 화면별 필기와 메모를 탭 메모리에만 보관한다. deskwork.js는 교사와 학부모의 보조 정보를 구성한다.

```sh
python3 docs/student-map/app_map.py /tmp/appmap-public
python3 docs/student-map/check_app_map.py /tmp/appmap-public
python3 docs/student-map/check_devices.py /tmp/appmap-public
python3 docs/student-map/check_rotation.py /tmp/appmap-public
```

check_app_map.py는 모바일 map.pdf와 map-pc.pdf, map-landscape.pdf, map-tablet.pdf를 출력한다. 네 파일 모두 index.html 및 _headers와 함께 배포한다.

## 문제 풀이와 필기

`#paperone`은 문제와 필기를 함께 열고 `#pad`는 자유 노트를 연다. writing.js와 writing.css가 풀이 전용 배치, 화면 전환, 좌우 교체와 드래그 경계를 관리한다. 화면 전환 시 답안 입력 DOM을 유지한다. 책상 모드의 보조 메뉴와 검사 기록은 설정에서 다시 볼 수 있다.

문항별로 풀이 공간을 분리하려면 .live 요소의 dataset.sheet에 안정적인 문항 식별자를 지정한다. 없으면 화면 단위로 보관한다. 과제 시안은 해당 시험지와 문제를 기준으로 구분한다. 자유 노트와 빠른 노트는 같은 기록을 공유한다. 모든 필기와 메모는 새로고침하면 사라진다.

```sh
python3 docs/student-map/check_writing.py /tmp/appmap-public
python3 docs/student-map/check_rotation.py /tmp/appmap-public
```

브라우저의 터치 입력 검사는 실제 펜 기종의 손바닥 인식과 필압 검사를 대신하지 않는다.
