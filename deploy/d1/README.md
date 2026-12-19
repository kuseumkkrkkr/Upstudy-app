# AIFlow Cloudflare D1 스키마 초안

**새 DB만을 위한 구조 실험이다. 운영 저장소 전환·서버 배포가 아니다.** PostgreSQL 이력 및 API 실사용 경로는 변경하지 않는다.

- 기존 PostgreSQL 11개 스키마에서 빈 D1에 필요한 테이블 47개와 D1 호환 인덱스를 만든다. 문제 난이도 보정(002)은 최초 테이블 제약에 포함하고, 마켓(009)의 포인트 사유 코드 3은 최초 원장 제약에 포함한다. 009의 기존 상품 가격을 수정하는 DML은 실행하지 않는다.
- JSONB 대신 검증된 JSON 문자열을 저장한다. UUID/날짜/시각은 TEXT이며 UUID 형식·날짜 유효성은 서버 쿼리에서 검증해야 한다. 시간 기본값은 UTC 문자열 또는 Unix 초(원래 테이블 계약에 따름)다. 순차 정수 ID에는 SQLite의 INTEGER PRIMARY KEY AUTOINCREMENT를 쓴다.
- Cloudflare D1에서 PostgreSQL의 RLS와 GIN은 대체되지 않는다. D1 데이터에 접근하는 Worker는 요청마다 역할 및 리소스 소유권을 검증하고, 브라우저에 DB 자격증명을 주지 않는다. 이 SQL을 올리는 것만으로 인증이 안전해지지 않는다.
- PostgreSQL 전용 저장소의 쿼리/락/트랜잭션, 텍스트북 등 시작 시 생성하는 테이블, Redis·이관 감사 readiness 및 테스트 환경의 콘텐츠 접근은 이 단계에서 구현하지 않는다. 마이그레이션 감사 테이블이 생성돼도 성공 감사 행은 작성하지 않는다.
- DB 구성과 데이터만 비교하기 위한 독립 실험이며, 사용자/교재/문제 등 어떤 데이터도 삽입하지 않는다. 이미 다른 애플리케이션을 연결하거나 스키마를 적용한 D1에 이 파일을 실행하지 않는다.
- 맞는 DB인지 확인하고 신규 DB에만 마이그레이션 번호를 적용한다. 되돌리기가 필요하면 스키마 변경 전 D1 스냅샷을 사용하고 기존 DB를 삭제하거나 강제 전환하지 않는다.

## 로컬 검증

저장소 루트에서 Python 3 및 SQLite 3.37 이상을 사용한다.

    python3 scripts/build_d1_baseline.py --check
    python3 -m unittest discover -s tests -p test_d1_baseline_schema.py -v

로컬 SQLite는 제약, 빈 테이블, 재실행, 참조, 보존과 원장 동작만 검증한다. 원격 Cloudflare 및 가입·로그인·채팅 운영 연동 차단 기준은 별도로 검증해야 한다.
