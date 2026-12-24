-- No student work, prompts, IP addresses or ad identifiers. A random offer ID
-- is the only reference disclosed to the ad network. Keep transaction digests.
CREATE TABLE IF NOT EXISTS d1_ai_slots (
  id TEXT PRIMARY KEY,
  day TEXT NOT NULL,
  owner TEXT NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
  state TEXT NOT NULL CHECK(state IN ('pending','earned','busy','done','failed','full')),
  until_s INTEGER NOT NULL DEFAULT 0,
  receipt TEXT UNIQUE
) STRICT;
CREATE INDEX IF NOT EXISTS ai_slots_day ON d1_ai_slots(day, owner, state);
