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
