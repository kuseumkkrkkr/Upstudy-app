-- AIFlow tutor history and quotas. Only the backend DB role accesses these tables.
CREATE TABLE IF NOT EXISTS serverchat_history (
    id BIGSERIAL PRIMARY KEY,
    user_id TEXT NOT NULL,
    role TEXT NOT NULL,
    message TEXT NOT NULL,
    created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_serverchat_history_user
ON serverchat_history(user_id, created_at, id);

CREATE TABLE IF NOT EXISTS serverchat_usage_daily (
    user_id TEXT NOT NULL,
    day_key TEXT NOT NULL,
    calls INTEGER NOT NULL DEFAULT 0,
    updated_at INTEGER NOT NULL,
    PRIMARY KEY (user_id, day_key)
);

CREATE TABLE IF NOT EXISTS serverchat_call_log (
    id BIGSERIAL PRIMARY KEY,
    user_id TEXT NOT NULL,
    created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_serverchat_call_log_user_time
ON serverchat_call_log(user_id, created_at);

CREATE TABLE IF NOT EXISTS serverchat_response_cache (
    question_key TEXT PRIMARY KEY,
    normalized_question TEXT NOT NULL,
    mode TEXT NOT NULL,
    answer TEXT NOT NULL,
    hit_count INTEGER NOT NULL DEFAULT 0,
    updated_at INTEGER NOT NULL
);

ALTER TABLE serverchat_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE serverchat_usage_daily ENABLE ROW LEVEL SECURITY;
ALTER TABLE serverchat_call_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE serverchat_response_cache ENABLE ROW LEVEL SECURITY;
