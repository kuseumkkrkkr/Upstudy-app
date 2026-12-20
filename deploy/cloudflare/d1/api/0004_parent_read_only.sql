-- Apply explicitly. No fixture, initial access key, child claim or shared account.
CREATE TABLE IF NOT EXISTS d1_parent_session (
  token_sha256 TEXT PRIMARY KEY NOT NULL CHECK (length(token_sha256)=64),
  parent_id TEXT NOT NULL,
  created_at INTEGER NOT NULL DEFAULT (unixepoch()),
  expires_at INTEGER NOT NULL CHECK (expires_at > created_at AND expires_at <= created_at + 3600),
  revoked_at INTEGER
) STRICT;
CREATE TABLE IF NOT EXISTS d1_parent_link (
  link_id TEXT PRIMARY KEY NOT NULL,
  parent_id TEXT NOT NULL,
  student_id TEXT NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
  child_number INTEGER NOT NULL CHECK (child_number BETWEEN 1 AND 99),
  approved_at INTEGER NOT NULL,
  revoked_at INTEGER
) STRICT;
CREATE UNIQUE INDEX IF NOT EXISTS d1_parent_link_student_active_idx ON d1_parent_link(parent_id,student_id) WHERE revoked_at IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS d1_parent_link_number_active_idx ON d1_parent_link(parent_id,child_number) WHERE revoked_at IS NULL;
CREATE INDEX IF NOT EXISTS d1_parent_member_idx ON academy_group_member(user_id,group_id) WHERE status='active' AND removed_at IS NULL AND role='student';
CREATE INDEX IF NOT EXISTS d1_parent_assignment_idx ON group_assignment(group_id,created_at);
CREATE INDEX IF NOT EXISTS d1_parent_submission_idx ON group_submission(assignment_id,user_id,status);
