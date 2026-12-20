CREATE TABLE IF NOT EXISTS d1_personal_schedule (
 user_id TEXT PRIMARY KEY REFERENCES users(user_id) ON DELETE CASCADE,
 items TEXT NOT NULL CHECK(json_valid(items))
) STRICT;
CREATE TABLE IF NOT EXISTS d1_study_group (
 group_id TEXT PRIMARY KEY, creator_id TEXT NOT NULL REFERENCES users(user_id),
 name TEXT NOT NULL, description TEXT NOT NULL, max_members INTEGER NOT NULL,
 is_public INTEGER NOT NULL, logo_index INTEGER, invite_code TEXT UNIQUE NOT NULL,
 lock_hash TEXT, created_at TEXT NOT NULL
) STRICT;
CREATE TABLE IF NOT EXISTS d1_group_member (
 group_id TEXT NOT NULL REFERENCES d1_study_group(group_id) ON DELETE CASCADE,
 user_id TEXT NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
 PRIMARY KEY(group_id,user_id)
) STRICT;
CREATE INDEX IF NOT EXISTS d1_groups_by_member ON d1_group_member(user_id,group_id);
CREATE TABLE IF NOT EXISTS d1_group_schedule (
 schedule_id TEXT PRIMARY KEY, group_id TEXT NOT NULL REFERENCES d1_study_group(group_id) ON DELETE CASCADE,
 title TEXT NOT NULL, scheduled_date TEXT NOT NULL, scheduled_time TEXT, created_at TEXT NOT NULL
) STRICT;
CREATE INDEX IF NOT EXISTS d1_group_dates ON d1_group_schedule(group_id,scheduled_date,scheduled_time);
CREATE TABLE IF NOT EXISTS d1_notice (
 notice_id TEXT PRIMARY KEY, group_id TEXT NOT NULL, title TEXT NOT NULL,
 content_html TEXT NOT NULL, created_by_user_id TEXT NOT NULL REFERENCES users(user_id),
 created_at TEXT NOT NULL, updated_at TEXT NOT NULL, UNIQUE(group_id,title)
) STRICT;
CREATE INDEX IF NOT EXISTS d1_notice_feed ON d1_notice(group_id,updated_at DESC);
CREATE TABLE IF NOT EXISTS d1_rating_link (
 user_id TEXT NOT NULL REFERENCES users(user_id), friend_id TEXT NOT NULL REFERENCES users(user_id),
 PRIMARY KEY(user_id,friend_id)
) STRICT;
CREATE TABLE IF NOT EXISTS d1_rating_version (
 user_id TEXT PRIMARY KEY REFERENCES users(user_id), revision INTEGER NOT NULL
) STRICT;
CREATE INDEX IF NOT EXISTS d1_rating_receipts ON rating_submission(user_id,quest_id);
CREATE INDEX IF NOT EXISTS d1_preference_slots ON timetable_preference(group_id,user_id,day_of_week,time_slot);
CREATE INDEX IF NOT EXISTS d1_timetable_group ON timetable_plan(group_id,generated_at DESC);
