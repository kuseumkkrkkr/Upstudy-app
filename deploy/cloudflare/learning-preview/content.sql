-- Public original demo exercises only; never use this schema against an existing production database.
CREATE TABLE IF NOT EXISTS preview_courses (id TEXT PRIMARY KEY, title TEXT NOT NULL, summary TEXT NOT NULL) STRICT;
CREATE TABLE IF NOT EXISTS preview_problems (
  id TEXT PRIMARY KEY, course_id TEXT NOT NULL REFERENCES preview_courses(id),
  unit TEXT NOT NULL, position INTEGER NOT NULL, prompt TEXT NOT NULL, formula TEXT NOT NULL,
  answer INTEGER NOT NULL, explanation TEXT NOT NULL,
  UNIQUE(course_id, position)
) STRICT;
INSERT OR IGNORE INTO preview_courses VALUES
  ('algebra-basics','대수 기초: 식과 함수','일차방정식부터 이차함수까지, 단원별 예제와 연습 문제로 확인합니다.');
INSERT OR IGNORE INTO preview_problems VALUES
 ('eq-1','algebra-basics','일차방정식',1,'다음 방정식을 만족하는 x를 구하세요.','3x − 7 = 8',5,'양변에 7을 더하면 3x = 15입니다. 양변을 3으로 나누면 x = 5입니다.'),
 ('eq-2','algebra-basics','일차방정식',2,'다음 방정식을 만족하는 x를 구하세요.','2(x + 3) = 18',6,'양변을 2로 나누면 x + 3 = 9입니다. 양변에서 3을 빼면 x = 6입니다.'),
 ('eq-3','algebra-basics','일차방정식',3,'다음 방정식을 만족하는 x를 구하세요.','4x + 1 = 2x − 7',-4,'양변에서 2x와 1을 빼면 2x = −8입니다. 따라서 x = −4입니다.'),
 ('fn-1','algebra-basics','이차함수',4,'다음 함수에서 f(3)의 값을 구하세요.','f(x) = x² − 2x + 1',4,'x에 3을 대입하면 9 − 6 + 1 = 4입니다.'),
 ('fn-2','algebra-basics','이차함수',5,'다음 함수의 최솟값을 구하세요.','f(x) = (x − 2)² + 3',3,'제곱은 항상 0 이상입니다. x = 2일 때 제곱이 0이므로 최솟값은 3입니다.'),
 ('fn-3','algebra-basics','이차함수',6,'다음 방정식의 두 실근 중 큰 근을 구하세요.','x² − 7x + 10 = 0',5,'(x − 2)(x − 5) = 0이므로 두 근은 2와 5이고, 큰 근은 5입니다.');
