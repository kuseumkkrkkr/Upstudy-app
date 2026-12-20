// Same slot scores and concentration limits as generate_timetable_heuristic_v1.
export function selectSessions(rows) {
  const slots = new Map(),
    counts = new Map(),
    used = new Map();
  for (const { day_of_week: day, time_slot, user_id, priority } of rows) {
    const id = day + time_slot,
      key = day + user_id;
    counts.set(key, (counts.get(key) || 0) + 1);
    const s = slots.get(id) || { day, time_slot, score: 0, member_ids: [] };
    s.member_ids.push(user_id);
    s.score += priority + 2;
    slots.set(id, s);
  }
  for (const s of slots.values()) for (const u of s.member_ids) if (counts.get(s.day + u) >= 3) s.score -= 5;
  const sessions = [];
  for (const { day, time_slot, member_ids } of [...slots.values()].sort((a, b) => b.score - a.score)) {
    if (member_ids.some((u) => used.get(day + u) >= 2)) continue;
    for (const u of member_ids) used.set(day + u, (used.get(day + u) || 0) + 1);
    sessions.push({ day, time_slot, member_ids, available_members: member_ids.length });
    if (sessions.length === 10) break;
  }
  return sessions;
}
export async function timetable(db, user, path, method, params, b) {
  const uid = user.user_id,
    admin = user.role === 'admin';
  const q = (s, ...a) => db.prepare(s).bind(...a);
  const ok = (data) => Response.json({ success: true, data });
  const error = (status = 403) =>
    Response.json({ detail: status === 403 ? '권한이 없습니다.' : '시간표 요청을 확인하세요.' }, { status });
  const pref = path === '/academy/timetable/preferences';
  const remove = method === 'DELETE' && path.match(/^\/academy\/timetable\/preferences\/([^/]+)$/);
  const apply = method === 'POST' && path.match(/^\/academy\/timetable\/plans\/([^/]+)\/apply$/);
  const generate = method === 'POST' && path.match(/^\/academy\/timetable\/generate\/([^/]+)$/);
  const plans = method === 'GET' && path.match(/^\/academy\/timetable\/plans\/([^/]+)$/);
  if (!pref && !remove && !apply && !generate && !plans) return error(405);
  let gid = generate?.[1] || plans?.[1] || (method === 'POST' ? b.group_id : params.get('group_id'));
  let row;
  if (remove || apply) {
    row = await (
      remove
        ? q('SELECT * FROM timetable_preference WHERE preference_id=?', remove[1])
        : q('SELECT * FROM timetable_plan WHERE plan_id=?', apply[1])
    ).first();
    if (!row) return error(404);
    gid = row.group_id;
  }
  if (!gid && pref && method === 'GET') {
    const target = params.get('user_id') || uid;
    if (target !== uid && !admin) return error();
    return ok({
      items: (await q('SELECT * FROM timetable_preference WHERE user_id=? ORDER BY created_at', target).all())
        .results,
    });
  }
  if (typeof gid !== 'string' || !gid || gid.length > 120) return error(400);
  const group = await q(
    `SELECT creator_id AS owner,EXISTS(SELECT 1 FROM d1_group_member WHERE group_id=? AND user_id=?) AS member,0 AS academy FROM d1_study_group WHERE group_id=?
 UNION ALL SELECT teacher_user_id AS owner,EXISTS(SELECT 1 FROM academy_group_member WHERE group_id=? AND user_id=? AND status='active' AND removed_at IS NULL) AS member,1 AS academy FROM academy_group WHERE group_id=?`,
    gid,
    uid,
    gid,
    gid,
    uid,
    gid,
  ).first();
  if (!group) return error(404);
  const manager = admin || (user.role === 'teacher' && group.owner === uid);
  if (!manager && !group.member) return error();
  if (remove) {
    if (!manager && row.user_id !== uid) return error();
    await q('DELETE FROM timetable_preference WHERE preference_id=?', remove[1]).run();
    return ok({ deleted: true });
  }
  if (pref && method === 'GET') {
    const target = params.get('user_id');
    if (target && target !== uid && !manager) return error();
    return ok({
      items: (
        await (
          target
            ? q('SELECT * FROM timetable_preference WHERE group_id=? AND user_id=?', gid, target)
            : q('SELECT * FROM timetable_preference WHERE group_id=?', gid)
        ).all()
      ).results,
    });
  }
  const stamp = new Date().toISOString();
  if (pref && method === 'POST') {
    const { day_of_week: day, time_slot: slot, priority = 1 } = b;
    if (
      typeof day !== 'string' ||
      !/^(mon|tue|wed|thu|fri|sat|sun)$/.test(day) ||
      typeof slot !== 'string' ||
      !/^([01]\d|2[0-3]):[0-5]\d-([01]\d|2[0-3]):[0-5]\d$/.test(slot) ||
      slot.slice(0, 5) >= slot.slice(6) ||
      !Number.isInteger(priority) ||
      priority < 1 ||
      priority > 5
    )
      return error(400);
    const [, r] = await db.batch([
      q(
        'DELETE FROM timetable_preference WHERE group_id=? AND user_id=? AND day_of_week=? AND time_slot=?',
        gid,
        uid,
        day,
        slot,
      ),
      q(
        'INSERT INTO timetable_preference VALUES(?,?,?,?,?,?,?) RETURNING *',
        crypto.randomUUID(),
        gid,
        uid,
        day,
        slot,
        priority,
        stamp,
      ),
    ]);
    return ok(r.results[0]);
  }
  if (plans)
    return ok({
      items: (await q('SELECT * FROM timetable_plan WHERE group_id=? ORDER BY generated_at DESC', gid).all())
        .results,
    });
  if (!manager) return error();
  if (generate) {
    const votes = await q(
      `SELECT p.user_id,p.day_of_week,p.time_slot,max(p.priority) AS priority FROM timetable_preference p
    WHERE p.group_id=? AND (p.user_id=? OR EXISTS (SELECT 1 FROM d1_group_member m WHERE m.group_id=p.group_id AND m.user_id=p.user_id)
    OR EXISTS (SELECT 1 FROM academy_group_member m WHERE m.group_id=p.group_id AND m.user_id=p.user_id AND m.status='active' AND m.removed_at IS NULL))
    GROUP BY p.day_of_week,p.time_slot,p.user_id ORDER BY min(p.created_at)`,
      gid,
      group.owner,
    ).all();
    if (!votes.results.length)
      return ok({
        group_id: gid,
        plan: [],
        sessions: [],
        version: 'v1',
        message: '등록한 시간대가 없습니다.',
      });
    const plan = {
      group_id: gid,
      sessions: selectSessions(votes.results),
      version: 'v1',
      generated_at: stamp,
      plan_id: crypto.randomUUID(),
    };
    await q(
      "INSERT INTO timetable_plan VALUES(?,?,?,'v1',?,0)",
      plan.plan_id,
      gid,
      JSON.stringify(plan),
      stamp,
    ).run();
    return ok(plan);
  }
  if (apply) {
    const writes = [q('UPDATE timetable_plan SET applied=(plan_id=?) WHERE group_id=?', row.plan_id, gid)];
    if (group.academy)
      writes.push(
        q(
          'UPDATE academy_group SET schedule_json=?,timetable_plan_json=?,timetable_version=?,timetable_generated_at=? WHERE group_id=?',
          row.plan_json,
          row.plan_json,
          row.version,
          row.generated_at,
          gid,
        ),
      );
    await db.batch(writes);
    return ok({ ...row, applied: 1 });
  }
  return error(405);
}
