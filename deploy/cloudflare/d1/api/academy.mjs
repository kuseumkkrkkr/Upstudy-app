// Teacher-owned classes. Group invitations do not grant access to student work.
export async function academy({
  db,
  user,
  uid,
  one,
  all,
  sql,
  params,
  path,
  b,
  get,
  post,
  method,
  clean,
  respond,
  error,
  deny,
  missing,
}) {
  const [, , area, id, action, sub] = path.split('/'),
    teacher = user.role === 'teacher';
  const ok = (data) => respond({ success: true, data }),
    items = (arr) => ok({ items: arr });
  const uuid = () => crypto.randomUUID(),
    now = new Date().toISOString();
  const owns = (gid) => one('SELECT * FROM academy_group WHERE group_id=? AND teacher_user_id=?', gid, uid);
  const active = "status='active' AND removed_at IS NULL";
  const member = (gid, sid) =>
    one('SELECT * FROM academy_group_member WHERE group_id=? AND user_id=? AND ' + active, gid, sid);
  if (area === 'members' && action === 'accept' && post && user.role === 'student') {
    const r = await one(
      `UPDATE academy_group_member SET joined_at=?,status='active' WHERE member_id=? AND user_id=? AND status='invited' AND removed_at IS NULL RETURNING *`,
      now,
      id,
      uid,
    );
    return r ? ok(r) : missing();
  }
  if (area === 'groups' && get && !id && !teacher) {
    return items(
      await all(
        `SELECT g.group_id,g.name,g.grade,g.subject,g.academy_id,m.status,m.member_id FROM academy_group g JOIN academy_group_member m USING(group_id)
   WHERE m.user_id=? AND m.removed_at IS NULL`,
        uid,
      ),
    );
  }
  if (area === 'submissions' || area === 'reports') {
    const target = area === 'reports' && post ? b.submission_id : id;
    const select = `SELECT s.* FROM group_submission s JOIN group_assignment a USING(assignment_id) JOIN academy_group g USING(group_id)
   WHERE (g.teacher_user_id=? OR (s.user_id=? AND EXISTS(SELECT 1 FROM academy_group_member WHERE group_id=g.group_id AND user_id=s.user_id AND ${active})))`;
    if (get && !id && area === 'submissions') {
      const aid = params.get('assignment_id'),
        sid = params.get('user_id');
      return items(
        await all(
          select + ' AND (? IS NULL OR s.assignment_id=?) AND (? IS NULL OR s.user_id=?) LIMIT 300',
          uid,
          uid,
          aid,
          aid,
          sid,
          sid,
        ),
      );
    }
    const report =
      get && area === 'reports' ? await one('SELECT * FROM submission_report WHERE report_id=?', id) : null;
    const s = await one(select + ' AND s.submission_id=?', uid, uid, report?.submission_id || target || '');
    if (!s) return missing();
    if (get && area === 'reports') return report ? ok(report) : missing();
    if (get && action === 'report')
      return ok(
        await one('SELECT * FROM submission_report WHERE submission_id=? ORDER BY rowid DESC LIMIT 1', id),
      );
    if (post && area === 'submissions' && action === 'submit' && s.user_id === uid) {
      const r = await one(
        "UPDATE group_submission SET status='submitted',submitted_at=?,data_json=? WHERE submission_id=? AND status='pending' RETURNING *",
        now,
        JSON.stringify(b.data_json ?? {}),
        id,
      );
      return r ? ok(r) : error(409);
    }
    if (post && teacher && area === 'reports' && s.status === 'submitted') {
      if (!Number.isFinite(b.correct_rate) || b.correct_rate < 0 || b.correct_rate > 1) return error();
      const rid = uuid();
      await db.batch([
        sql(
          "INSERT INTO submission_report SELECT ?,submission_id,?,?,?,?,? FROM group_submission WHERE submission_id=? AND status='submitted'",
          rid,
          b.correct_rate,
          Math.max(0, parseInt(b.time_spent_seconds) || 0),
          JSON.stringify(b.weak_tags || []),
          clean(b.feedback, 2000),
          now,
          target,
        ),
        sql("UPDATE group_submission SET status='graded' WHERE submission_id=? AND status='submitted'", target),
      ]);
      const result = await one('SELECT * FROM submission_report WHERE report_id=?', rid);
      return result ? ok(result) : error(409);
    }
    return deny();
  }
  if (!teacher) return deny();
  if (!area) {
    if (get) return items(await all('SELECT * FROM academy WHERE admin_user_id=?', uid));
    if (post && clean(b.name))
      return ok(
        await one(
          'INSERT INTO academy VALUES(?,?,?,?,?,?,?) RETURNING *',
          uuid(),
          clean(b.name),
          clean(b.address),
          clean(b.phone),
          uid,
          now,
          now,
        ),
      );
  }
  if (area === 'friends' && id === 'search-nickname' && get) {
    const name = clean(params.get('q')).toLowerCase();
    if (name.length < 2) return items([]);
    return items(
      await all(
        "SELECT username,user_id FROM users WHERE role='student' AND username=? AND username<>'admin'",
        name,
      ),
    );
  }
  if (area === 'groups') {
    if (!id && get) {
      const aid = params.get('academy_id');
      return items(
        await all(
          'SELECT * FROM academy_group WHERE teacher_user_id=? AND (? IS NULL OR academy_id=?) ORDER BY created_at DESC',
          uid,
          aid,
          aid,
        ),
      );
    }
    if (!id && post && clean(b.name)) {
      const aid = clean(b.academy_id) || uid;
      if (aid !== uid && !(await one('SELECT 1 FROM academy WHERE academy_id=? AND admin_user_id=?', aid, uid)))
        return deny();
      return ok(
        await one(
          `INSERT INTO academy_group(group_id,academy_id,name,grade,subject,teacher_user_id,max_members,schedule_json,created_at)
      VALUES(?,?,?,?,?,?,?,?,?) RETURNING *`,
          uuid(),
          aid,
          clean(b.name),
          clean(b.grade),
          clean(b.subject),
          uid,
          Math.min(40, Math.max(1, parseInt(b.max_members) || 20)),
          JSON.stringify(b.schedule_json || {}),
          now,
        ),
      );
    }
    const group = await owns(id || '');
    if (!group) return missing();
    if (get && action === 'members')
      return items(
        await all(
          'SELECT m.*,u.username FROM academy_group_member m JOIN users u USING(user_id) WHERE m.group_id=? AND removed_at IS NULL',
          id,
        ),
      );
    if (get) return ok(group);
    if (method === 'PUT')
      return ok(
        await one(
          'UPDATE academy_group SET name=?,subject=?,grade=? WHERE group_id=? RETURNING *',
          clean(b.name) || group.name,
          clean(b.subject) || group.subject,
          clean(b.grade) || group.grade,
          id,
        ),
      );
  }
  if (area === 'members') {
    if (method === 'DELETE' && id) {
      const r = await one(
        "UPDATE academy_group_member SET removed_at=?,status='removed' WHERE member_id=? AND group_id IN(SELECT group_id FROM academy_group WHERE teacher_user_id=?) RETURNING member_id",
        now,
        id,
        uid,
      );
      return r ? ok(r) : missing();
    }
    const gid = clean(b.group_id),
      sid = clean(b.invited_user_id || b.user_id);
    if (!post || !(await owns(gid))) return deny();
    const r = await one(
      `INSERT INTO academy_group_member(member_id,group_id,user_id,status)
    SELECT ?,?,user_id,'invited' FROM users WHERE role='student' AND username<>'admin' AND user_id=?
    AND NOT EXISTS(SELECT 1 FROM academy_group_member WHERE group_id=? AND user_id=? AND removed_at IS NULL)
    AND (SELECT count(*) FROM academy_group_member WHERE group_id=? AND removed_at IS NULL)<(SELECT max_members FROM academy_group WHERE group_id=?) RETURNING *`,
      uuid(),
      gid,
      sid,
      gid,
      sid,
      gid,
      gid,
    );
    return r ? ok(r) : error(409, '초대할 수 없는 학생이거나 정원을 초과했습니다.');
  }
  if (['tuition', 'consult', 'snapshots'].includes(area) && get) {
    const aid = params.get('academy_id') || uid;
    if (aid !== uid && !(await one('SELECT 1 FROM academy WHERE admin_user_id=? AND academy_id=?', uid, aid)))
      return deny();
    const sid = params.get('student_user_id') || params.get('user_id');
    if (area === 'consult')
      return items(
        await all(
          'SELECT * FROM parent_consult_note WHERE consulted_by_user_id=? AND academy_id=? AND (? IS NULL OR student_user_id=?) ORDER BY consulted_at DESC LIMIT 100',
          uid,
          aid,
          sid,
          sid,
        ),
      );
    if (area === 'tuition')
      return items(
        await all(
          'SELECT * FROM tuition_payment WHERE academy_id=? AND (? IS NULL OR user_id=?) ORDER BY paid_at DESC LIMIT 100',
          aid,
          sid,
          sid,
        ),
      );
    const gid = params.get('group_id');
    const stats = await all(
      `SELECT g.academy_id,g.group_id,m.user_id,m.member_id snapshot_id,
    (SELECT avg(l.status='present') FROM attendance_log l WHERE l.group_id=g.group_id AND l.user_id=m.user_id) attendance_rate,
    (SELECT 100.0*sum(a.correct)/sum(a.total) FROM d1_assignment a WHERE a.teacher_id=g.teacher_user_id AND a.student_id=m.user_id AND submitted_at IS NOT NULL) overall_score
   FROM academy_group g JOIN academy_group_member m USING(group_id)
   WHERE teacher_user_id=? AND academy_id=? AND (? IS NULL OR g.group_id=?) AND m.removed_at IS NULL AND m.status='active' LIMIT 200`,
      uid,
      aid,
      gid,
      gid,
    );
    return items(stats.map((x) => ({ ...x, created_at: now, summary_json: {} })));
  }
  if (area === 'attendance') {
    const log = id && id !== 'stats' ? await one('SELECT * FROM attendance_log WHERE log_id=?', id) : null;
    const gid = log?.group_id || action || params.get('group_id') || clean(b.group_id);
    if (!(await owns(gid))) return deny();
    if (get) {
      const sid = sub || params.get('user_id'),
        date = params.get('date');
      const rows = await all(
        'SELECT * FROM attendance_log WHERE group_id=? AND (? IS NULL OR user_id=?) AND (? IS NULL OR date=?) ORDER BY date DESC LIMIT 500',
        gid,
        sid,
        sid,
        date,
        date,
      );
      if (id === 'stats')
        return ok({ total: rows.length, present: rows.filter((x) => x.status === 'present').length });
      return items(rows);
    }
    if (log && method === 'DELETE')
      return ok(await one('DELETE FROM attendance_log WHERE log_id=? RETURNING log_id', id));
    const sid = log?.user_id || clean(b.user_id),
      date = log?.date || clean(b.date);
    if (!(await member(gid, sid))) return deny();
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
      !['present', 'absent', 'late', 'excused', 'early_leave'].includes(b.status)
    )
      return error();
    if (log && method === 'PUT')
      return ok(
        await one(
          'UPDATE attendance_log SET status=?,note=?,checked_at=? WHERE log_id=? RETURNING *',
          b.status,
          clean(b.note),
          now,
          id,
        ),
      );
    if (post && !id) {
      const r = await one(
        'INSERT INTO attendance_log SELECT ?,?,?,?,?,?,?,? WHERE NOT EXISTS(SELECT 1 FROM attendance_log WHERE group_id=? AND user_id=? AND date=?) RETURNING *',
        uuid(),
        gid,
        sid,
        date,
        b.status,
        uid,
        now,
        clean(b.note),
        gid,
        sid,
        date,
      );
      return r ? ok(r) : error(409);
    }
  }
  if (area === 'assignments') {
    const existing = id
      ? await one('SELECT * FROM group_assignment WHERE assignment_id=? AND sender_user_id=?', id, uid)
      : null;
    if (id && !existing) return missing();
    const gid = existing?.group_id || params.get('group_id') || clean(b.group_id);
    if (!(await owns(gid))) return deny();
    if (get) {
      const rows = await all(
        `SELECT a.*,json_group_array(s.user_id) target_user_ids,count(s.submitted_at) submission_count FROM group_assignment a JOIN group_submission s USING(assignment_id) WHERE a.group_id=? GROUP BY a.assignment_id ORDER BY a.created_at DESC`,
        gid,
      );
      return items(rows.map((x) => ({ ...x, target_user_ids: JSON.parse(x.target_user_ids) })));
    }
    if (id && method === 'PATCH')
      return ok(
        await one(
          'UPDATE group_assignment SET title=?,message=?,due_date=? WHERE assignment_id=? RETURNING *',
          clean(b.title) || existing.title,
          clean(b.message, 2000) || existing.message,
          clean(b.due_date) || existing.due_date,
          id,
        ),
      );
    if (id && method === 'DELETE') {
      const r = await one(
        'DELETE FROM group_assignment WHERE assignment_id=? AND NOT EXISTS(SELECT 1 FROM group_submission WHERE assignment_id=? AND submitted_at IS NOT NULL) RETURNING assignment_id',
        id,
        id,
      );
      if (!r) return error(409, '제출 기록이 있는 과제입니다.');
      await sql('DELETE FROM group_submission WHERE assignment_id=?', id).run();
      return ok(r);
    }
    if (post && !id) {
      const members = (
        await all('SELECT user_id FROM academy_group_member WHERE group_id=? AND ' + active, gid)
      ).map((x) => x.user_id);
      const targets = b.target_user_ids ?? members;
      if (
        !Array.isArray(targets) ||
        !targets.length ||
        targets.length > 40 ||
        targets.some((x) => !members.includes(x))
      )
        return error();
      const ref = clean(b.ref_id);
      if (
        !['course', 'textbook', 'problem_set'].includes(b.kind) ||
        !(await one('SELECT 1 FROM course_v2 WHERE id=? AND is_public=1 AND is_demo=0', ref))
      )
        return error(400, '공개 학습 단원을 선택하세요.');
      const aid = uuid();
      await db.batch([
        sql(
          'INSERT INTO group_assignment VALUES(?,?,?,?,?,?,?,?,?)',
          aid,
          gid,
          uid,
          b.kind,
          ref,
          clean(b.title) || ref,
          clean(b.message, 2000),
          clean(b.due_date) || null,
          now,
        ),
        sql(
          'INSERT INTO group_submission(submission_id,assignment_id,user_id) SELECT lower(hex(randomblob(16))),?,value FROM json_each(?)',
          aid,
          JSON.stringify([...new Set(targets)]),
        ),
      ]);
      return ok(await one('SELECT * FROM group_assignment WHERE assignment_id=?', aid));
    }
  }
  return missing();
}
