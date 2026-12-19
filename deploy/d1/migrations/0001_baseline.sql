-- AIFlow experimental Cloudflare D1 baseline; fresh database only.

-- Generated from omj/migrations/postgres; see deploy/d1/README.md.

-- No DML, historical data or seed accounts. No PostgreSQL RLS or GIN.

-- 001_problem_runtime.sql

CREATE TABLE IF NOT EXISTS problem_payload (
    quest_id TEXT PRIMARY KEY,
    codebase_id INTEGER,
    seed INTEGER,
    difficulty_tier INTEGER NOT NULL CHECK (difficulty_tier BETWEEN 1 AND 5),
    difficulty_score INTEGER NOT NULL CHECK (difficulty_score >= 1),
    quality_status TEXT NOT NULL DEFAULT 'pending'
        CHECK (quality_status IN ('pending', 'approved', 'quarantined', 'rejected')),
    quality_reasons TEXT NOT NULL DEFAULT '[]' CHECK (quality_reasons IS NULL OR json_valid(quality_reasons)),
    tags TEXT NOT NULL DEFAULT '[]' CHECK (tags IS NULL OR json_valid(tags)),
    payload TEXT NOT NULL CHECK (payload IS NULL OR json_valid(payload)),
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
    updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
) STRICT;

CREATE INDEX IF NOT EXISTS idx_problem_payload_difficulty
    ON problem_payload (difficulty_tier, quality_status, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_problem_payload_codebase_seed
    ON problem_payload (codebase_id, seed)
    WHERE codebase_id IS NOT NULL AND seed IS NOT NULL;

CREATE TABLE IF NOT EXISTS user_problem_history (
    user_id TEXT NOT NULL,
    codebase_id INTEGER NOT NULL,
    seed INTEGER NOT NULL,
    tags TEXT NOT NULL DEFAULT '[]' CHECK (tags IS NULL OR json_valid(tags)),
    solved_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
    solve_count INTEGER NOT NULL DEFAULT 1,
    PRIMARY KEY (user_id, codebase_id, seed)
) STRICT;

CREATE INDEX IF NOT EXISTS idx_user_problem_history_recent
    ON user_problem_history (user_id, solved_at DESC);

CREATE TABLE IF NOT EXISTS problem_cache_migration_audit (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    verified_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
    source_count INTEGER NOT NULL,
    target_count INTEGER NOT NULL,
    source_digest TEXT NOT NULL,
    target_digest TEXT NOT NULL,
    tier_counts TEXT NOT NULL CHECK (tier_counts IS NULL OR json_valid(tier_counts)),
    report TEXT NOT NULL CHECK (report IS NULL OR json_valid(report)),
    CHECK (source_count = target_count),
    CHECK (source_digest = target_digest)
) STRICT;

-- 002: incorporated in 001; fresh D1 needs no backfill.

-- 003_rating_runtime.sql

CREATE TABLE IF NOT EXISTS user_rating (
    user_id TEXT PRIMARY KEY,
    rating REAL NOT NULL DEFAULT 1200,
    ovr REAL NOT NULL DEFAULT 1200,
    ovr_prev REAL NOT NULL DEFAULT 1200,
    lose_streak INTEGER NOT NULL DEFAULT 0 CHECK (lose_streak >= 0),
    last_attempt_at TEXT,
    recent_results TEXT NOT NULL DEFAULT '[]' CHECK (recent_results IS NULL OR json_valid(recent_results)),
    recent_index INTEGER NOT NULL DEFAULT 0 CHECK (recent_index BETWEEN 0 AND 49),
    recent_count INTEGER NOT NULL DEFAULT 0 CHECK (recent_count BETWEEN 0 AND 50),
    recent_sum INTEGER NOT NULL DEFAULT 0 CHECK (recent_sum BETWEEN 0 AND 50),
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
    updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
) STRICT;

CREATE TABLE IF NOT EXISTS user_tag_rating (
    user_id TEXT NOT NULL REFERENCES user_rating(user_id) ON DELETE CASCADE,
    tag TEXT NOT NULL,
    attempts INTEGER NOT NULL DEFAULT 0 CHECK (attempts >= 0),
    rating REAL NOT NULL DEFAULT 1200,
    rating_prev REAL NOT NULL DEFAULT 1200,
    updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
    PRIMARY KEY (user_id, tag)
) STRICT;

CREATE INDEX IF NOT EXISTS idx_user_tag_rating_rank
    ON user_tag_rating (user_id, rating DESC);

CREATE TABLE IF NOT EXISTS rating_submission (
    user_id TEXT NOT NULL,
    submission_id TEXT NOT NULL,
    quest_id TEXT NOT NULL,
    response TEXT CHECK (response IS NULL OR json_valid(response)),
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
    PRIMARY KEY (user_id, submission_id)
) STRICT;

CREATE INDEX IF NOT EXISTS idx_rating_submission_created
    ON rating_submission (created_at);

-- 004_user_kv.sql

CREATE TABLE IF NOT EXISTS user_kv (
    user_id TEXT NOT NULL,
    key TEXT NOT NULL,
    value TEXT NOT NULL,
    updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
    PRIMARY KEY (user_id, key)
) STRICT;

CREATE INDEX IF NOT EXISTS idx_user_kv_updated_at
    ON user_kv (updated_at DESC);

-- 005_core_api.sql

CREATE TABLE IF NOT EXISTS users (
    user_id TEXT PRIMARY KEY,
    username TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    grade TEXT NOT NULL,
    track TEXT,
    subject TEXT,
    school TEXT,
    profile_image TEXT,
    email TEXT,
    ovr INTEGER DEFAULT 0,
    status TEXT DEFAULT '',
    role TEXT DEFAULT 'student',
    password_hash TEXT NOT NULL,
    salt TEXT NOT NULL,
    created_at TEXT NOT NULL
) STRICT;

CREATE TABLE IF NOT EXISTS academy (
    academy_id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    address TEXT,
    phone TEXT,
    admin_user_id TEXT,
    created_at TEXT,
    updated_at TEXT
) STRICT;

CREATE TABLE IF NOT EXISTS academy_group (
    group_id TEXT PRIMARY KEY,
    academy_id TEXT NOT NULL,
    name TEXT NOT NULL,
    grade TEXT,
    subject TEXT,
    teacher_user_id TEXT,
    group_type TEXT NOT NULL DEFAULT 'academy_tutoring_group',
    searchable INTEGER NOT NULL DEFAULT 0,
    friend_verification_required INTEGER NOT NULL DEFAULT 1,
    max_members INTEGER NOT NULL DEFAULT 20,
    style_border_color TEXT,
    style_badge_text TEXT,
    schedule_json TEXT,
    timetable_plan_json TEXT,
    timetable_version TEXT,
    timetable_generated_at TEXT,
    created_at TEXT
) STRICT;

CREATE TABLE IF NOT EXISTS academy_group_member (
    member_id TEXT PRIMARY KEY,
    group_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'student',
    joined_at TEXT,
    removed_at TEXT,
    status TEXT NOT NULL DEFAULT 'active'
) STRICT;

CREATE TABLE IF NOT EXISTS member_event_log (
    event_id TEXT PRIMARY KEY,
    group_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    event_type TEXT NOT NULL,
    triggered_by_user_id TEXT,
    reason TEXT,
    created_at TEXT
) STRICT;

CREATE TABLE IF NOT EXISTS attendance_log (
    log_id TEXT PRIMARY KEY,
    group_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    date TEXT NOT NULL,
    status TEXT NOT NULL,
    checked_by_user_id TEXT,
    checked_at TEXT,
    note TEXT
) STRICT;

CREATE TABLE IF NOT EXISTS tuition_payment (
    payment_id TEXT PRIMARY KEY,
    academy_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    amount INTEGER NOT NULL,
    month_label TEXT NOT NULL,
    method TEXT,
    paid_at TEXT,
    receipt_url TEXT,
    memo TEXT
) STRICT;

CREATE TABLE IF NOT EXISTS finance_ledger (
    ledger_id TEXT PRIMARY KEY,
    academy_id TEXT NOT NULL,
    category TEXT NOT NULL,
    amount INTEGER NOT NULL,
    description TEXT,
    transaction_date TEXT NOT NULL,
    recorded_by_user_id TEXT,
    created_at TEXT
) STRICT;

CREATE TABLE IF NOT EXISTS parent_consult_note (
    note_id TEXT PRIMARY KEY,
    academy_id TEXT NOT NULL,
    student_user_id TEXT NOT NULL,
    parent_name TEXT,
    parent_contact TEXT,
    topic TEXT,
    content TEXT,
    consulted_by_user_id TEXT,
    consulted_at TEXT,
    follow_up_date TEXT
) STRICT;

CREATE TABLE IF NOT EXISTS group_assignment (
    assignment_id TEXT PRIMARY KEY,
    group_id TEXT NOT NULL,
    sender_user_id TEXT NOT NULL,
    kind TEXT NOT NULL,
    ref_id TEXT NOT NULL,
    title TEXT,
    message TEXT,
    due_date TEXT,
    created_at TEXT
) STRICT;

CREATE TABLE IF NOT EXISTS group_submission (
    submission_id TEXT PRIMARY KEY,
    assignment_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending',
    submitted_at TEXT,
    data_json TEXT
) STRICT;

CREATE TABLE IF NOT EXISTS submission_report (
    report_id TEXT PRIMARY KEY,
    submission_id TEXT NOT NULL,
    correct_rate REAL,
    time_spent_seconds INTEGER,
    weak_tags_json TEXT,
    feedback TEXT,
    created_at TEXT
) STRICT;

CREATE TABLE IF NOT EXISTS timetable_preference (
    preference_id TEXT PRIMARY KEY,
    group_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    day_of_week TEXT NOT NULL,
    time_slot TEXT NOT NULL,
    priority INTEGER NOT NULL DEFAULT 1,
    created_at TEXT
) STRICT;

CREATE TABLE IF NOT EXISTS timetable_plan (
    plan_id TEXT PRIMARY KEY,
    group_id TEXT NOT NULL,
    plan_json TEXT NOT NULL,
    version TEXT NOT NULL DEFAULT 'v1',
    generated_at TEXT,
    applied INTEGER NOT NULL DEFAULT 0
) STRICT;

CREATE TABLE IF NOT EXISTS student_overview_snapshot (
    snapshot_id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    academy_id TEXT NOT NULL,
    group_id TEXT,
    overall_score REAL,
    attendance_rate REAL,
    tuition_status TEXT,
    last_consult_note_id TEXT,
    summary_json TEXT,
    created_at TEXT
) STRICT;

CREATE TABLE IF NOT EXISTS student_schedule_task (
    task_id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    date TEXT NOT NULL,
    title TEXT NOT NULL,
    source TEXT NOT NULL DEFAULT 'student',
    created_at TEXT,
    updated_at TEXT
) STRICT;

CREATE TABLE IF NOT EXISTS course_v2 (
    id TEXT PRIMARY KEY,
    owner_user_id TEXT NOT NULL DEFAULT '',
    access_academy_id TEXT,
    access_group_id TEXT,
    title TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    difficulty TEXT NOT NULL DEFAULT '',
    duration TEXT NOT NULL DEFAULT '',
    tags TEXT NOT NULL DEFAULT '[]',
    focus_tags TEXT NOT NULL DEFAULT '[]',
    target_ovr INTEGER DEFAULT 0,
    textbook_id TEXT,
    textbook_pages INTEGER DEFAULT 0,
    is_demo INTEGER NOT NULL DEFAULT 0,
    is_public INTEGER NOT NULL DEFAULT 0,
    modules_json TEXT NOT NULL DEFAULT '[]',
    pass_policy_json TEXT,
    flow_policy_json TEXT,
    challenge_policy_json TEXT,
    schedule_policy_json TEXT,
    runtime_flags_json TEXT,
    curriculum_settings_json TEXT,
    challenge_settings_json TEXT,
    created_at INTEGER NOT NULL DEFAULT (unixepoch()),
    updated_at INTEGER NOT NULL DEFAULT (unixepoch())
) STRICT;

CREATE TABLE IF NOT EXISTS course_v2_runtime (
    user_id TEXT NOT NULL,
    course_id TEXT NOT NULL,
    state_json TEXT NOT NULL DEFAULT '{}',
    created_at INTEGER NOT NULL DEFAULT (unixepoch()),
    updated_at INTEGER NOT NULL DEFAULT (unixepoch()),
    PRIMARY KEY (user_id, course_id)
) STRICT;

CREATE INDEX IF NOT EXISTS idx_academy_group_academy
    ON academy_group (academy_id);
CREATE INDEX IF NOT EXISTS idx_academy_group_member_group_status
    ON academy_group_member (group_id, status);
CREATE INDEX IF NOT EXISTS idx_attendance_group_date
    ON attendance_log (group_id, date DESC);
CREATE INDEX IF NOT EXISTS idx_tuition_academy_month
    ON tuition_payment (academy_id, month_label);
CREATE INDEX IF NOT EXISTS idx_assignment_group_created
    ON group_assignment (group_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_schedule_user_date
    ON student_schedule_task (user_id, date);
CREATE INDEX IF NOT EXISTS idx_course_v2_visibility_updated
    ON course_v2 (is_public, updated_at DESC);

-- 006_marketplace.sql

CREATE TABLE IF NOT EXISTS marketplace_listing (
    id TEXT PRIMARY KEY,
    kind TEXT NOT NULL CHECK (kind IN ('exam', 'problem_set', 'course')),
    title TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    subject TEXT NOT NULL DEFAULT '수학',
    grade_band TEXT NOT NULL DEFAULT '',
    difficulty TEXT NOT NULL DEFAULT '',
    item_count INTEGER NOT NULL DEFAULT 0 CHECK (item_count >= 0),
    estimated_minutes INTEGER NOT NULL DEFAULT 0 CHECK (estimated_minutes >= 0),
    price_points INTEGER NOT NULL DEFAULT 0 CHECK (price_points >= 0),
    asset_id TEXT NOT NULL DEFAULT '',
    tags_json TEXT NOT NULL DEFAULT '[]',
    problem_ids_json TEXT NOT NULL DEFAULT '[]',
    payload_json TEXT NOT NULL DEFAULT '{}',
    status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')),
    featured_rank INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL DEFAULT (unixepoch()),
    updated_at INTEGER NOT NULL DEFAULT (unixepoch())
) STRICT;

CREATE INDEX IF NOT EXISTS idx_marketplace_listing_public
    ON marketplace_listing (status, kind, featured_rank DESC, updated_at DESC);

-- 007_student_account.sql

CREATE TABLE IF NOT EXISTS student_account_stats (
    user_id TEXT PRIMARY KEY,
    total_points INTEGER NOT NULL DEFAULT 0 CHECK (total_points >= 0),
    activity_score INTEGER NOT NULL DEFAULT 0 CHECK (activity_score >= 0),
    updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
) STRICT;

CREATE TABLE IF NOT EXISTS student_daily_point_usage (
    user_id TEXT NOT NULL,
    date_key TEXT NOT NULL,
    earned_points INTEGER NOT NULL DEFAULT 0 CHECK (earned_points >= 0),
    updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
    PRIMARY KEY (user_id, date_key)
) STRICT;

CREATE TABLE IF NOT EXISTS student_point_ledger (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id TEXT NOT NULL,
    delta_points INTEGER NOT NULL CHECK (delta_points > 0),
    reason_code INTEGER NOT NULL CHECK (reason_code IN (1, 2, 3)),
    ref_id TEXT NOT NULL,
    source_date TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
    UNIQUE (user_id, reason_code, ref_id)
) STRICT;

CREATE TABLE IF NOT EXISTS student_activity_score_ledger (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id TEXT NOT NULL,
    delta_score INTEGER NOT NULL CHECK (delta_score > 0),
    reason TEXT NOT NULL,
    ref_id TEXT NOT NULL,
    source_date TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
    UNIQUE (user_id, reason, ref_id)
) STRICT;

CREATE INDEX IF NOT EXISTS idx_student_point_ledger_user_created
    ON student_point_ledger (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_student_activity_score_ledger_user_created
    ON student_activity_score_ledger (user_id, created_at DESC);

-- 008_codebase_runtime.sql

CREATE TABLE IF NOT EXISTS codebases (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    prompt TEXT NOT NULL,
    code TEXT NOT NULL,
    mode TEXT,
    tags TEXT NOT NULL DEFAULT '[]' CHECK (tags IS NULL OR json_valid(tags)),
    difficulty INTEGER,
    tier INTEGER,
    solves_count INTEGER,
    strategy_level INTEGER,
    branch_conditions INTEGER,
    validated_seeds TEXT NOT NULL DEFAULT '[]' CHECK (validated_seeds IS NULL OR json_valid(validated_seeds)),
    tier_source TEXT,
    quality_status TEXT NOT NULL DEFAULT 'pending_validation',
    quality_reasons TEXT NOT NULL DEFAULT '[]' CHECK (quality_reasons IS NULL OR json_valid(quality_reasons)),
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
) STRICT;

CREATE TABLE IF NOT EXISTS codebase_seed_cache (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    codebase_id INTEGER NOT NULL,
    code_hash TEXT NOT NULL,
    seed INTEGER NOT NULL,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
    UNIQUE (codebase_id, code_hash, seed)
) STRICT;

CREATE TABLE IF NOT EXISTS codebase_seed_stats (
    codebase_id INTEGER NOT NULL,
    code_hash TEXT NOT NULL,
    attempts INTEGER NOT NULL DEFAULT 0,
    successes INTEGER NOT NULL DEFAULT 0,
    updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
    PRIMARY KEY (codebase_id, code_hash)
) STRICT;

CREATE TABLE IF NOT EXISTS codebase_seed_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    codebase_id INTEGER NOT NULL,
    code_hash TEXT NOT NULL,
    seed INTEGER,
    status TEXT NOT NULL,
    error_type TEXT,
    error_message TEXT,
    stage TEXT,
    elapsed_ms INTEGER,
    source TEXT,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
) STRICT;

CREATE TABLE IF NOT EXISTS codebase_agent_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    codebase_id INTEGER,
    action TEXT NOT NULL,
    status TEXT NOT NULL,
    attempt INTEGER,
    error_message TEXT,
    detail TEXT NOT NULL DEFAULT '{}' CHECK (detail IS NULL OR json_valid(detail)),
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
) STRICT;

CREATE TABLE IF NOT EXISTS codebase_quality_validation (
    codebase_id INTEGER NOT NULL,
    code_hash TEXT NOT NULL,
    seed INTEGER NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('approved', 'rejected')),
    reasons_json TEXT NOT NULL DEFAULT '[]' CHECK (reasons_json IS NULL OR json_valid(reasons_json)),
    checked_at INTEGER NOT NULL,
    PRIMARY KEY (codebase_id, code_hash, seed)
) STRICT;

CREATE TABLE IF NOT EXISTS formula_seed_cache (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    signature TEXT NOT NULL,
    seed INTEGER NOT NULL,
    params_json TEXT CHECK (params_json IS NULL OR json_valid(params_json)),
    answers_json TEXT CHECK (answers_json IS NULL OR json_valid(answers_json)),
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
    UNIQUE (signature, seed)
) STRICT;

CREATE INDEX IF NOT EXISTS idx_codebases_student_ready
    ON codebases (tier, id) WHERE quality_status = 'approved';
CREATE INDEX IF NOT EXISTS idx_codebase_seed_cache_lookup
    ON codebase_seed_cache (codebase_id, code_hash);
CREATE INDEX IF NOT EXISTS idx_codebase_seed_logs_lookup
    ON codebase_seed_logs (codebase_id, id DESC);
CREATE INDEX IF NOT EXISTS idx_codebase_agent_logs_lookup
    ON codebase_agent_logs (codebase_id, id DESC);

-- 008_level_test.sql

CREATE TABLE IF NOT EXISTS level_test_template (
    template_id TEXT PRIMARY KEY,
    version TEXT NOT NULL,
    form_index INTEGER NOT NULL UNIQUE,
    active INTEGER NOT NULL DEFAULT TRUE CHECK (active IN (0, 1)),
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
) STRICT;

CREATE TABLE IF NOT EXISTS level_test_template_item (
    template_id TEXT NOT NULL REFERENCES level_test_template(template_id),
    item_index INTEGER NOT NULL CHECK (item_index BETWEEN 1 AND 50),
    phase INTEGER NOT NULL,
    subject_key TEXT NOT NULL,
    hash_tags TEXT NOT NULL DEFAULT '[]' CHECK (hash_tags IS NULL OR json_valid(hash_tags)),
    difficulty_tier INTEGER NOT NULL CHECK (difficulty_tier BETWEEN 1 AND 5),
    quest_id TEXT NOT NULL REFERENCES problem_payload(quest_id),
    problem_rating REAL NOT NULL,
    PRIMARY KEY (template_id, item_index),
    UNIQUE (template_id, quest_id)
) STRICT;

CREATE INDEX IF NOT EXISTS idx_level_test_template_item_quest
    ON level_test_template_item (quest_id);

CREATE TABLE IF NOT EXISTS level_test_session (
    session_id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    template_id TEXT NOT NULL REFERENCES level_test_template(template_id),
    status TEXT NOT NULL CHECK (status IN ('started', 'graded')),
    estimated_rating REAL,
    estimated_ovr REAL,
    confidence REAL,
    strong_tags TEXT NOT NULL DEFAULT '[]' CHECK (strong_tags IS NULL OR json_valid(strong_tags)),
    weak_tags TEXT NOT NULL DEFAULT '[]' CHECK (weak_tags IS NULL OR json_valid(weak_tags)),
    started_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
    submitted_at TEXT
) STRICT;

CREATE INDEX IF NOT EXISTS idx_level_test_session_user_started
    ON level_test_session (user_id, started_at DESC);

CREATE TABLE IF NOT EXISTS level_test_answer (
    session_id TEXT NOT NULL REFERENCES level_test_session(session_id) ON DELETE CASCADE,
    item_index INTEGER NOT NULL CHECK (item_index BETWEEN 1 AND 50),
    quest_id TEXT NOT NULL,
    is_correct INTEGER NOT NULL CHECK (is_correct IN (0, 1)),
    answer_time REAL,
    step_correctness TEXT NOT NULL DEFAULT '[]' CHECK (step_correctness IS NULL OR json_valid(step_correctness)),
    tags TEXT NOT NULL DEFAULT '[]' CHECK (tags IS NULL OR json_valid(tags)),
    submitted_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
    PRIMARY KEY (session_id, item_index)
) STRICT;

CREATE TABLE IF NOT EXISTS level_test_result (
    user_id TEXT PRIMARY KEY,
    overall_speed REAL NOT NULL DEFAULT 0,
    overall_power REAL NOT NULL DEFAULT 0,
    topic_breakdown TEXT NOT NULL DEFAULT '{}' CHECK (topic_breakdown IS NULL OR json_valid(topic_breakdown)),
    updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
) STRICT;

-- 009_marketplace_purchases.sql

CREATE TABLE IF NOT EXISTS marketplace_purchase (
    user_id TEXT NOT NULL,
    listing_id TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'in_progress'
        CHECK (status IN ('in_progress', 'completed')),
    progress_index INTEGER NOT NULL DEFAULT 0 CHECK (progress_index >= 0),
    purchased_price_points INTEGER NOT NULL DEFAULT 0 CHECK (purchased_price_points >= 0),
    purchased_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
    completed_at TEXT,
    updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
    PRIMARY KEY (user_id, listing_id)
) STRICT;

CREATE INDEX IF NOT EXISTS idx_marketplace_purchase_user_updated
    ON marketplace_purchase (user_id, status, updated_at DESC);

-- 010_serverchat.sql

CREATE TABLE IF NOT EXISTS serverchat_history (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id TEXT NOT NULL,
    role TEXT NOT NULL,
    message TEXT NOT NULL,
    created_at INTEGER NOT NULL
) STRICT;

CREATE INDEX IF NOT EXISTS idx_serverchat_history_user
ON serverchat_history(user_id, created_at, id);

CREATE TABLE IF NOT EXISTS serverchat_usage_daily (
    user_id TEXT NOT NULL,
    day_key TEXT NOT NULL,
    calls INTEGER NOT NULL DEFAULT 0,
    updated_at INTEGER NOT NULL,
    PRIMARY KEY (user_id, day_key)
) STRICT;

CREATE TABLE IF NOT EXISTS serverchat_call_log (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id TEXT NOT NULL,
    created_at INTEGER NOT NULL
) STRICT;

CREATE INDEX IF NOT EXISTS idx_serverchat_call_log_user_time
ON serverchat_call_log(user_id, created_at);

CREATE TABLE IF NOT EXISTS serverchat_response_cache (
    question_key TEXT PRIMARY KEY,
    normalized_question TEXT NOT NULL,
    mode TEXT NOT NULL,
    answer TEXT NOT NULL,
    hit_count INTEGER NOT NULL DEFAULT 0,
    updated_at INTEGER NOT NULL
) STRICT;
