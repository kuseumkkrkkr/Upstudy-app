-- A single rolling KST counter per learner. No ad identifiers or activity log.
CREATE TABLE IF NOT EXISTS d1_drill_usage (
  user_id TEXT PRIMARY KEY REFERENCES users(user_id) ON DELETE CASCADE,
  day TEXT NOT NULL,
  used INTEGER NOT NULL CHECK(used BETWEEN 1 AND 10)
) STRICT;
