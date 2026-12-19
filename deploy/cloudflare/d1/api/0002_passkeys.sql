CREATE TABLE IF NOT EXISTS d1_passkey_credentials (
  credential_id TEXT PRIMARY KEY NOT NULL,
  user_id TEXT NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
  public_key TEXT NOT NULL,
  sign_count INTEGER NOT NULL CHECK (sign_count >= 0),
  created_at INTEGER NOT NULL
) STRICT;

CREATE INDEX IF NOT EXISTS d1_passkey_credentials_user ON d1_passkey_credentials(user_id);

CREATE TABLE IF NOT EXISTS d1_passkey_challenges (
  challenge TEXT PRIMARY KEY NOT NULL,
  purpose TEXT NOT NULL CHECK (purpose IN ('enroll', 'login')),
  user_id TEXT,
  expires_at INTEGER NOT NULL
) STRICT;

CREATE INDEX IF NOT EXISTS d1_passkey_challenges_expiry ON d1_passkey_challenges(expires_at);
