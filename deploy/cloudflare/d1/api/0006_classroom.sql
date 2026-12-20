CREATE TABLE IF NOT EXISTS d1_assignment (
 course_id TEXT PRIMARY KEY REFERENCES course_v2(id),
 teacher_id TEXT NOT NULL REFERENCES users(user_id),
 student_id TEXT NOT NULL REFERENCES users(user_id),
 paper_id TEXT NOT NULL REFERENCES d1_exam_paper(paper_id),
 version TEXT NOT NULL,
 manifest TEXT NOT NULL,
 created_at INTEGER NOT NULL DEFAULT(unixepoch()),
 submitted_at INTEGER,
 correct INTEGER,
 total INTEGER NOT NULL CHECK(total BETWEEN 1 AND 30),
 UNIQUE(student_id,paper_id,version)
) STRICT;
CREATE INDEX IF NOT EXISTS d1_assignment_student ON d1_assignment(student_id,created_at);
CREATE INDEX IF NOT EXISTS d1_assignment_teacher ON d1_assignment(teacher_id,created_at);
CREATE TABLE IF NOT EXISTS d1_guardian_event (
 event_id TEXT PRIMARY KEY, actor TEXT NOT NULL REFERENCES users(user_id),
 link_id TEXT NOT NULL REFERENCES d1_parent_link(link_id),
 action TEXT NOT NULL CHECK(action IN ('approve','issue','revoke')),
 occurred_at INTEGER NOT NULL DEFAULT(unixepoch())
) STRICT;
CREATE TABLE IF NOT EXISTS d1_manual_item (
 quest_id TEXT PRIMARY KEY,
 teacher_id TEXT NOT NULL REFERENCES users(user_id),
 payload TEXT NOT NULL CHECK(json_valid(payload)),
 created_at INTEGER NOT NULL DEFAULT(unixepoch())
) STRICT;
CREATE INDEX IF NOT EXISTS d1_manual_owner ON d1_manual_item(teacher_id,created_at);
