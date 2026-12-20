-- Non-AI fixed-question practice only. Do not grant direct client SQL access.
CREATE TABLE IF NOT EXISTS d1_course_attempt (
  attempt_id TEXT PRIMARY KEY NOT NULL,
  user_id TEXT NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
  course_id TEXT NOT NULL REFERENCES course_v2(id) ON DELETE CASCADE,
  module_id TEXT NOT NULL,
  manifest TEXT NOT NULL CHECK (json_valid(manifest)),
  pass_rate INTEGER NOT NULL CHECK (pass_rate BETWEEN 1 AND 100),
  created_at INTEGER NOT NULL DEFAULT (unixepoch()),
  expires_at INTEGER NOT NULL
) STRICT;
CREATE INDEX IF NOT EXISTS d1_course_attempt_expiry_idx ON d1_course_attempt(expires_at);
CREATE TABLE IF NOT EXISTS d1_course_answer (
  attempt_id TEXT NOT NULL REFERENCES d1_course_attempt(attempt_id) ON DELETE CASCADE,
  quest_id TEXT NOT NULL,
  selected_index INTEGER NOT NULL CHECK (selected_index BETWEEN 0 AND 4),
  is_correct INTEGER NOT NULL CHECK (is_correct IN (0,1)),
  PRIMARY KEY(attempt_id,quest_id)
) STRICT;
CREATE TABLE IF NOT EXISTS d1_course_completion (
  user_id TEXT NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
  course_id TEXT NOT NULL REFERENCES course_v2(id) ON DELETE CASCADE,
  module_id TEXT NOT NULL,
  manifest TEXT NOT NULL CHECK (json_valid(manifest)),
  pass_rate INTEGER NOT NULL CHECK (pass_rate BETWEEN 1 AND 100),
  completed_at INTEGER NOT NULL DEFAULT (unixepoch()),
  PRIMARY KEY(user_id,course_id,module_id)
) STRICT;
CREATE TABLE IF NOT EXISTS d1_course_enrollment (
  user_id TEXT NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
  course_id TEXT NOT NULL REFERENCES course_v2(id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL DEFAULT (unixepoch()),
  PRIMARY KEY(user_id,course_id)
) STRICT;
