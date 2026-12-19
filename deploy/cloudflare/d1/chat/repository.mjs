// Internal D1 persistence only. Bind the user ID from a verified server-side
// identity; never forward a caller-supplied identity. Do not expose SQL.
const roles = new Set(['user', 'assistant', 'system']);
const counterMax = 100_000;
const utf8 = new TextEncoder();

function subject(id) {
  if (typeof id !== 'string' || id.length < 1 || id.length > 256 || id.trim() !== id) {
    throw new TypeError('A verified user ID is required');
  }
  return id;
}

function boundedInteger(value, label, low, high) {
  if (!Number.isSafeInteger(value) || value < low || value > high) {
    throw new RangeError(`Invalid ${label}`);
  }
  return value;
}

function epoch(value) {
  return boundedInteger(value, 'timestamp', 0, 253_402_268_399);
}

function kstDay(now) {
  return new Date((now + 9 * 3600) * 1000).toISOString().slice(0, 10);
}

function changed(result) {
  if (result?.success !== true || !Number.isSafeInteger(result.meta?.changes)) {
    throw new Error('D1 write result unavailable');
  }
  return result.meta.changes;
}

export async function appendHistory(db, userId, {role, message, now = Math.floor(Date.now() / 1000)}) {
  subject(userId); epoch(now);
  if (!roles.has(role) || typeof message !== 'string' || !message.trim() ||
      utf8.encode(message).length > 100_000) throw new TypeError('Invalid chat message');
  const result = await db.prepare(
    'INSERT INTO serverchat_history (user_id, role, message, created_at) VALUES (?, ?, ?, ?)'
  ).bind(userId, role, message, now).run();
  if (changed(result) !== 1) throw new Error('History insert failed');
}

export async function readHistory(db, userId, {limit = 30} = {}) {
  subject(userId); boundedInteger(limit, 'history limit', 1, 100);
  const result = await db.prepare(
    'SELECT role, message, created_at FROM serverchat_history WHERE user_id = ? ORDER BY created_at DESC, id DESC LIMIT ?'
  ).bind(userId, limit).all();
  if (result.success !== true || !Array.isArray(result.results)) throw new Error('History read failed');
  return result.results.reverse();
}

export async function clearHistory(db, userId) {
  subject(userId);
  return changed(await db.prepare(
    'DELETE FROM serverchat_history WHERE user_id = ?'
  ).bind(userId).run());
}

// Single atomic statement: no separate read/modify/write round trip.
export async function takeDailySlot(db, userId, {limit, now = Math.floor(Date.now() / 1000)}) {
  subject(userId); epoch(now); boundedInteger(limit, 'daily limit', 1, counterMax);
  const result = await db.prepare(
    `INSERT INTO serverchat_usage_daily (user_id, day_key, calls, updated_at) VALUES (?, ?, 1, ?)
     ON CONFLICT(user_id, day_key) DO UPDATE SET
       calls = serverchat_usage_daily.calls + 1, updated_at = excluded.updated_at
     WHERE serverchat_usage_daily.calls < ?`
  ).bind(userId, kstDay(now), now, limit).run();
  return changed(result) === 1;
}

// A single conditional write serializes admission per SQLite/D1 writer. A rejected
// request does not extend the window. The old persistent punitive block is not ported.
// Daily and burst checks are independent; there is no joint reservation/refund.
export async function takeBurstSlot(db, userId, {
  limit, windowSeconds, now = Math.floor(Date.now() / 1000),
}) {
  subject(userId); epoch(now);
  boundedInteger(limit, 'burst limit', 1, counterMax);
  boundedInteger(windowSeconds, 'burst window', 1, 86_400);
  const cutoff = Math.max(0, now - windowSeconds + 1);
  const result = await db.prepare(
    `INSERT INTO serverchat_call_log(user_id, created_at)
     SELECT ?, ? WHERE (
       SELECT COUNT(*) FROM (
         SELECT 1 FROM serverchat_call_log WHERE user_id = ? AND created_at >= ? LIMIT ?
       )
     ) < ?`
  ).bind(userId, now, userId, cutoff, limit, limit).run();
  return changed(result) === 1;
}

// Explicit maintenance separate from admission so expensive deletes do not run
// on every request. Keep at least the maximum possible burst window.
export async function pruneBurstHistory(db, userId, {now = Math.floor(Date.now() / 1000), limit = 500} = {}) {
  subject(userId); epoch(now); boundedInteger(limit, 'pruning limit', 1, 500);
  return changed(await db.prepare(
    `DELETE FROM serverchat_call_log WHERE user_id = ? AND id IN (
       SELECT id FROM serverchat_call_log WHERE user_id = ? AND created_at < ?
       ORDER BY created_at, id LIMIT ?
     )`
  ).bind(userId, userId, Math.max(0, now - 86_400), limit).run());
}
