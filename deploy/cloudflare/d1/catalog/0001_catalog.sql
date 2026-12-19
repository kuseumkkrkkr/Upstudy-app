-- Only curated course material belongs here. Never import accounts, logs, or sessions.
CREATE TABLE IF NOT EXISTS d1_catalog_content (
    content_id TEXT PRIMARY KEY NOT NULL CHECK (length(content_id) BETWEEN 1 AND 120),
    kind TEXT NOT NULL CHECK (kind IN ('textbook', 'problem_book')),
    title TEXT NOT NULL CHECK (length(title) BETWEEN 1 AND 240),
    state TEXT NOT NULL DEFAULT 'draft' CHECK (state IN ('draft', 'published')),
    source_hash TEXT NOT NULL CHECK (length(source_hash) = 64 AND source_hash NOT GLOB '*[^0-9a-f]*'),
    payload TEXT NOT NULL CHECK (length(CAST(payload AS BLOB)) <= 1900000 AND json_valid(payload) AND json_type(payload) = 'object'),
    recorded_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_d1_catalog_visible ON d1_catalog_content (state, kind, content_id);
