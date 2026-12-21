CREATE TABLE IF NOT EXISTS d1_friend (
 request_id TEXT PRIMARY KEY, sender TEXT NOT NULL REFERENCES users(user_id), recipient TEXT NOT NULL REFERENCES users(user_id),
 message TEXT NOT NULL, created_at TEXT NOT NULL, accepted INTEGER NOT NULL DEFAULT 0, CHECK(sender<>recipient)
) STRICT;
CREATE UNIQUE INDEX IF NOT EXISTS d1_friend_pair ON d1_friend(min(sender,recipient),max(sender,recipient));
CREATE INDEX IF NOT EXISTS d1_friend_in ON d1_friend(recipient,accepted);
CREATE INDEX IF NOT EXISTS d1_friend_out ON d1_friend(sender,accepted);
CREATE TABLE IF NOT EXISTS d1_message (
 id INTEGER PRIMARY KEY, sender TEXT NOT NULL REFERENCES users(user_id), recipient TEXT NOT NULL REFERENCES users(user_id),
 body TEXT NOT NULL, created_at TEXT NOT NULL, hide_sender INTEGER DEFAULT 0,hide_recipient INTEGER DEFAULT 0
) STRICT;
CREATE INDEX IF NOT EXISTS d1_message_out ON d1_message(sender,recipient,id);
CREATE INDEX IF NOT EXISTS d1_message_in ON d1_message(recipient,sender,id);
CREATE TABLE IF NOT EXISTS d1_library (
 user_id TEXT NOT NULL REFERENCES users(user_id), book TEXT NOT NULL REFERENCES d1_catalog_content(content_id),
 position INTEGER NOT NULL DEFAULT 0, completed INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(user_id,book)
) STRICT;
CREATE TABLE IF NOT EXISTS d1_placement (
 user_id TEXT PRIMARY KEY REFERENCES users(user_id), session TEXT UNIQUE NOT NULL, questions TEXT NOT NULL, result TEXT, started INTEGER NOT NULL DEFAULT(unixepoch())
) STRICT;
CREATE TABLE IF NOT EXISTS d1_record (
 user_id TEXT NOT NULL REFERENCES users(user_id), attempt TEXT NOT NULL, quest_id TEXT NOT NULL, correct INTEGER NOT NULL, stamp INTEGER NOT NULL DEFAULT(unixepoch()), PRIMARY KEY(user_id,attempt,quest_id)
) STRICT;
CREATE INDEX IF NOT EXISTS d1_records ON d1_record(user_id,stamp DESC);
CREATE TABLE IF NOT EXISTS d1_duel (
 id TEXT PRIMARY KEY, left_id TEXT NOT NULL REFERENCES users(user_id),right_id TEXT REFERENCES users(user_id),
 started INTEGER NOT NULL DEFAULT(unixepoch()),questions TEXT NOT NULL,finished INTEGER NOT NULL DEFAULT 0, CHECK(left_id<>right_id)
) STRICT;
CREATE INDEX IF NOT EXISTS d1_duel_left ON d1_duel(left_id,started);
CREATE INDEX IF NOT EXISTS d1_duel_right ON d1_duel(right_id,started);
CREATE TABLE IF NOT EXISTS d1_duel_answer (
 duel TEXT NOT NULL REFERENCES d1_duel(id) ON DELETE CASCADE,user_id TEXT NOT NULL REFERENCES users(user_id),question TEXT NOT NULL,answer TEXT NOT NULL,correct INTEGER NOT NULL,PRIMARY KEY(duel,user_id,question)
) STRICT;
CREATE TABLE IF NOT EXISTS d1_daily (
 user_id TEXT NOT NULL REFERENCES users(user_id), day INTEGER NOT NULL, goal TEXT NOT NULL, points INTEGER NOT NULL,
 PRIMARY KEY(user_id,day,goal)
) STRICT;
CREATE TABLE IF NOT EXISTS d1_group_chat (
 message_id TEXT PRIMARY KEY, group_id TEXT NOT NULL REFERENCES d1_study_group(group_id) ON DELETE CASCADE,
 user_id TEXT NOT NULL REFERENCES users(user_id),text TEXT NOT NULL,created_at TEXT NOT NULL
) STRICT;
CREATE INDEX IF NOT EXISTS d1_group_chat_time ON d1_group_chat(group_id,created_at);
CREATE TABLE IF NOT EXISTS d1_topic (
 group_id TEXT PRIMARY KEY REFERENCES d1_study_group(group_id) ON DELETE CASCADE,
 topic TEXT NOT NULL,updated_at TEXT NOT NULL
) STRICT;
