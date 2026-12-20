-- Private teacher drafts. A paper stores a single bounded, atomically updated document.
CREATE TABLE IF NOT EXISTS d1_exam_paper (
    paper_id TEXT PRIMARY KEY,
    owner_user_id TEXT NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    two_per_page INTEGER NOT NULL CHECK (two_per_page IN (0,1)),
    items_json TEXT NOT NULL CHECK (json_valid(items_json) AND json_type(items_json) = 'array'),
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
) STRICT;
