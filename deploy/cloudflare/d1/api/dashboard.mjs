import { timetable } from './timetable.mjs';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { Buffer } from 'node:buffer';
import { ratingApi } from './ratings.mjs';
const reply = (data, status = 200) =>
  Response.json(data, { status, headers: { 'Cache-Control': 'private, no-store' } });
const wrap = (data) => reply({ success: true, status: 'done', data });
const fail = (status = 400, detail = '입력값을 확인하세요.') => reply({ detail }, status);
const denied = () => fail(403, '권한이 없습니다.');
const missing = () => fail(404, '항목을 찾을 수 없습니다.');
const str = (v, n) => (typeof v === 'string' && v.trim().length <= n ? v.trim() : '');
const date = (v) =>
  typeof v === 'string' &&
  /^\d{4}-\d\d-\d\d$/.test(v) &&
  Number.isFinite(Date.parse(v)) &&
  new Date(v).toISOString().slice(0, 10) === v;
const time = (v) => v == null || v === '' || (typeof v === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v));
const base = '/social/study-groups';
const personal = '/academy/students/me/schedule';
const globalPath = '/account/system-notices';
const uuid = () => crypto.randomUUID();
const now = () => new Date().toISOString();
const teacher = (u) => ['teacher', 'admin'].includes(u.role);
const rows = async (q) => (await q.all()).results;
export const dashboardPath = (p) =>
  p === '/academy/assignments/my' ||
  p.startsWith('/academy/timetable/') ||
  p === personal ||
  p === globalPath ||
  p.startsWith('/rating/') ||
  p === base ||
  p.startsWith(base + '/');
export async function dashboard(request, env, user, path, body) {
  const db = env.APP_DB,
    uid = user?.user_id;
  const sql = (s, ...args) => db.prepare(s).bind(...args);
  const method = request.method,
    params = new URL(request.url).searchParams;
  const get = method === 'GET',
    post = method === 'POST',
    put = method === 'PUT',
    del = method === 'DELETE';
  const badMethod = () => fail(405, '지원하지 않는 요청입니다.');
  const p = path.slice(base.length);
  const invite = path.startsWith(base + '/invite/') && get;
  if (!user && !invite) return fail(401, '로그인이 필요합니다.');
  const b = post || put ? await body(request, 131072) : null;
  if ((put || post) && !b) return fail();
  if (path.startsWith('/academy/timetable/')) return timetable(db, user, path, method, params, b);
  if (path.startsWith('/rating/')) return ratingApi(db, user, method, path, b);
  if (path === '/academy/assignments/my') {
    if (!get) return badMethod();
    if (user.role !== 'student') return denied();
    const kind=params.get('kind');
    const items = await rows(
      sql(
        `SELECT a.course_id AS assignment_id,a.course_id AS ref_id,'course' AS kind,
   c.title,a.teacher_id AS sender_user_id,datetime(a.created_at,'unixepoch') AS created_at,
   a.student_id AS submission_user_id,datetime(a.submitted_at,'unixepoch') AS submitted_at,
   CASE WHEN a.submitted_at IS NULL THEN 'pending' ELSE 'submitted' END AS submission_status
   FROM d1_assignment a JOIN course_v2 c ON c.id=a.course_id WHERE a.student_id=? ORDER BY a.created_at DESC`,
        uid,
      ),
    );
    const groups=await rows(sql(`SELECT a.*,s.submission_id,s.user_id submission_user_id,s.status submission_status,s.submitted_at
     FROM group_assignment a JOIN group_submission s USING(assignment_id)
     WHERE s.user_id=? AND EXISTS(SELECT 1 FROM academy_group_member WHERE group_id=a.group_id AND user_id=s.user_id AND removed_at IS NULL AND status='active')`,uid));
    return wrap({items:[...items,...groups].filter(x=>!kind||kind===x.kind)});
  }
  if (path === personal) {
    if (user.role !== 'student') return denied();
    if (get) {
      const row = await sql('SELECT items FROM d1_personal_schedule WHERE user_id=?', uid).first();
      return wrap({ items: row ? JSON.parse(row.items) : [] });
    }
    if (!put) return badMethod();
    const days = b.tasks_by_date,
      items = [];
    if (!days || typeof days !== 'object' || Array.isArray(days)) return fail();
    for (const d of Object.keys(days).sort()) {
      if (!date(d) || !Array.isArray(days[d])) return fail();
      for (const t of days[d]) {
        const title = str(typeof t === 'string' ? t : t?.title, 200);
        const start = t?.start_time,
          end = t?.end_time;
        if (!title || !time(start) || !time(end) || (start && end && start >= end) || items.length >= 500)
          return fail();
        items.push({
          date: d,
          task_id: uuid(),
          title,
          start_time: start || null,
          end_time: end || null,
          source: 'student',
        });
      }
    }
    await sql(
      'INSERT INTO d1_personal_schedule(user_id,items) VALUES(?,?) ON CONFLICT(user_id) DO UPDATE SET items=excluded.items',
      uid,
      JSON.stringify(items),
    ).run();
    return wrap({ items });
  }
  const limit = Number(params.get('limit') ?? 20);
  if (!Number.isInteger(limit) || limit < 1 || limit > 100) return fail();
  const fields =
    'SELECT g.*,u.role AS owner_role,(SELECT json_group_array(user_id) FROM d1_group_member m WHERE m.group_id=g.group_id) AS ids FROM d1_study_group g JOIN users u ON g.creator_id=u.user_id ';
  const view = (r, member = true) => {
    const { ids, lock_hash, invite_code, ...data } = r;
    const members = JSON.parse(ids);
    return {
      ...data,
      members: members.length,
      member_ids: member ? members : [],
      lock_enabled: !!lock_hash,
      is_public: !!r.is_public,
      is_teacher_group: r.owner_role !== 'student',
      invite_code: r.creator_id === uid ? invite_code : null,
    };
  };
  const lock = (id, pw) =>
    createHmac('sha256', env.D1_PASSWORD_PEPPER || env.D1_SESSION_SECRET)
      .update(JSON.stringify(['group', id, pw]))
      .digest('hex');
  if (path === base && post) {
    const id = uuid(),
      name = str(b.name, 100),
      size = b.max_members ?? 20;
    const code = b.invite_code
      ? str(b.invite_code, 32).toUpperCase()
      : uuid().replaceAll('-', '').slice(0, 16).toUpperCase();
    if (
      !name ||
      !Number.isInteger(size) ||
      size < 1 ||
      size > 200 ||
      !/^[A-Z0-9]{6,32}$/.test(code) ||
      (b.lock_enabled && !str(b.password, 128))
    )
      return fail();
    const result = await db.batch([
      sql(
        'INSERT INTO d1_study_group VALUES(?,?,?,?,?,?,?,?,?,?) ON CONFLICT(invite_code) DO NOTHING',
        id,
        uid,
        name,
        str(b.description, 2000),
        size,
        teacher(user) || b.is_public === false ? 0 : 1,
        Number.isInteger(b.logo_index) ? b.logo_index : null,
        code,
        b.lock_enabled ? lock(id, b.password.trim()) : null,
        now(),
      ),
      sql('INSERT INTO d1_group_member SELECT group_id,creator_id FROM d1_study_group WHERE group_id=?', id),
    ]);
    if (!result[0].meta.changes) return fail(409, '이미 사용 중인 초대 코드입니다.');
    return reply(view(await sql(fields + 'WHERE g.group_id=?', id).first()), 201);
  }
  if (p === '/mine' && get)
    return reply({
      groups: (
        await rows(
          sql(
            fields +
              'JOIN d1_group_member mine ON g.group_id=mine.group_id WHERE mine.user_id=? ORDER BY g.created_at DESC',
            uid,
          ),
        )
      ).map((r) => view(r)),
    });
  if (p === '/search' && get)
    return reply({
      groups: (
        await rows(
          sql(
            fields + 'WHERE is_public=1 AND instr(lower(g.name),lower(?))>0 LIMIT ?',
            params.get('q') || params.get('keyword') || '',
            limit,
          ),
        )
      ).map((r) => view(r, false)),
    });
  if (p === '/notices/my/system' && get) {
    const notices = await rows(
      sql(
        'SELECT n.*,g.name AS group_name FROM d1_notice n JOIN d1_group_member m ON m.group_id=n.group_id JOIN d1_study_group g ON g.group_id=m.group_id WHERE m.user_id=? ORDER BY n.updated_at DESC LIMIT ?',
        uid,
        limit,
      ),
    );
    return reply({ notices });
  }
  const global = path === globalPath;
  const byCode = p === '/join-by-code' && post;
  const match = p.match(/^\/([a-f0-9-]{36})\/(schedules|notices|members|join|messages|topic)$/);
  let group,
    groupId = '',
    action = 'notices';
  if (!global) {
    if (!match && !byCode && !invite) return fail(501, '이 그룹 기능은 준비 중입니다.');
    if (invite || byCode || match?.[2] === 'join') {
      const ip = request.headers.get('CF-Connecting-IP');
      if (!ip || !(await env.D1_AUTH_LIMITER?.limit({ key: 'join:' + ip }))?.success)
        return fail(429, '잠시 후 다시 시도하세요.');
    }
    group = match
      ? await sql(fields + 'WHERE g.group_id=?', match[1]).first()
      : await sql(
          fields + 'WHERE g.invite_code=?',
          str(invite ? p.slice(8) : b.invite_code, 32).toUpperCase(),
        ).first();
    if (!group) return missing();
    groupId = group.group_id;
    if (invite) {
      if (group.owner_role === 'student') return missing();
      const { name, description, max_members, members, lock_enabled, owner_role, is_teacher_group } = view(
        group,
        false,
      );
      return reply({
        group_id: groupId,
        name,
        description,
        max_members,
        members,
        lock_enabled,
        owner_role,
        is_teacher_group,
        invite_code: group.invite_code,
      });
    }
    action = byCode ? 'join' : match[2];
    const member = JSON.parse(group.ids).includes(uid);
    if (action === 'join' && post) {
      if (member) return reply(view(group));
      if (!byCode && !group.is_public) return denied();
      if (
        group.lock_hash &&
        !timingSafeEqual(Buffer.from(group.lock_hash), Buffer.from(lock(groupId, str(b.password, 128))))
      )
        return denied();
      const r = await sql(
        'INSERT OR IGNORE INTO d1_group_member SELECT group_id,? FROM d1_study_group WHERE group_id=? AND (SELECT count(*) FROM d1_group_member WHERE group_id=?)<max_members',
        uid,
        groupId,
        groupId,
      ).run();
      if (!r.meta.changes) return fail(409, '정원을 확인하세요.');
      return reply(view(await sql(fields + 'WHERE g.group_id=?', groupId).first()));
    }
    if (!member) return denied();
    if (action === 'messages') {
      if (get) {
        const limit = Math.max(1, Math.min(80, parseInt(params.get('limit')) || 30));
        const messages = await rows(sql(
          `SELECT m.*,u.username sender_name FROM d1_group_chat m JOIN users u USING(user_id)
          WHERE m.group_id=? AND m.created_at<? ORDER BY m.created_at DESC,m.rowid DESC LIMIT ?`,
          groupId,params.get('before')||'9999',limit));
        return reply({messages:messages.reverse().map(m=>({...m,is_mine:m.user_id===uid,message_type:'text'}))});
      }
      if (!post) return badMethod();
      if (user.username==='admin') return denied();
      const text=str(b.text,2000);
      if(!text)return fail();
      const message=await sql('INSERT INTO d1_group_chat VALUES(?,?,?,?,?) RETURNING *',
        crypto.randomUUID(),groupId,uid,text,now()).first();
      return reply({...message,sender_name:user.username,is_mine:true,message_type:'text'},201);
    }
    if (action === 'topic') {
      if(get)return reply(await sql('SELECT * FROM d1_topic WHERE group_id=?',groupId).first()||{group_id:groupId,topic:'',updated_at:''});
      if(uid!==group.creator_id)return denied();
      if(!put||!str(b.topic,300))return fail();
      return reply(await sql('INSERT INTO d1_topic VALUES(?,?,?) ON CONFLICT(group_id) DO UPDATE SET topic=excluded.topic,updated_at=excluded.updated_at RETURNING *',
        groupId,b.topic.trim(),now()).first());
    }
    if (action === 'members' && get)
      return reply(
        await rows(
          sql(
            'SELECT u.user_id,u.name AS nickname,u.name,u.role FROM users u JOIN d1_group_member m ON u.user_id=m.user_id WHERE m.group_id=?',
            groupId,
          ),
        ),
      );
    if (action === 'schedules') {
      const today = new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10);
      if (get)
        return reply({
          schedules: await rows(
            sql(
              'SELECT * FROM d1_group_schedule WHERE group_id=? AND scheduled_date>=? ORDER BY scheduled_date,scheduled_time,created_at',
              groupId,
              today,
            ),
          ),
        });
      if (!post) return badMethod();
      if (uid !== group.creator_id) return denied();
      const title = str(b.title, 120);
      if (!title || !date(b.scheduled_date) || b.scheduled_date < today || !time(b.scheduled_time))
        return fail();
      return reply(
        await sql(
          'INSERT INTO d1_group_schedule VALUES(?,?,?,?,?,?) RETURNING *',
          uuid(),
          groupId,
          title,
          b.scheduled_date,
          b.scheduled_time || null,
          now(),
        ).first(),
        201,
      );
    }
  }
  if (action !== 'notices') return badMethod();
  if (get) {
    const notices = await rows(
      sql('SELECT * FROM d1_notice WHERE group_id=? ORDER BY updated_at DESC LIMIT ?', groupId, limit),
    );
    return global ? wrap({ items: notices.map((n) => ({ ...n, scope: 'global' })) }) : reply({ notices });
  }
  if (!teacher(user)) return denied();
  // Teacher self-registration is open. Global publishing needs an explicit grant.
  if (
    global &&
    user.role !== 'admin' &&
    !(await sql("SELECT 1 FROM users WHERE user_id=? AND status='verified_teacher'", uid).first())
  )
    return denied();
  if (!global && group.creator_id !== uid) return denied();
  const title = str(del ? params.get('title') : b?.title, 160);
  if (!title) return fail();
  if (del) {
    const r = await sql(
      'DELETE FROM d1_notice WHERE group_id=? AND title=? AND (created_by_user_id=? OR ?=1)',
      groupId,
      title,
      uid,
      user.role === 'admin' ? 1 : 0,
    ).run();
    if (!r.meta.changes) return missing();
    return global ? wrap({ deleted: true, title }) : new Response(null, { status: 204 });
  }
  if (!put) return badMethod();
  const html = str(b.content_html, 20000);
  if (
    !html ||
    html
      .replace(/<\/?(?:h[1-6]|p|div|span|br|strong|em|b|i|u|ul|ol|li|blockquote|s)\s*\/?>/gi, '')
      .includes('<')
  )
    return fail(400, '기본 서식과 텍스트만 사용할 수 있습니다.');
  const stamp = now();
  const n = await sql(
    'INSERT INTO d1_notice VALUES(?,?,?,?,?,?,?) ON CONFLICT(group_id,title) DO UPDATE SET content_html=excluded.content_html,updated_at=excluded.updated_at WHERE created_by_user_id=excluded.created_by_user_id OR ?=1 RETURNING *',
    uuid(),
    groupId,
    title,
    html,
    uid,
    stamp,
    stamp,
    user.role === 'admin' ? 1 : 0,
  ).first();
  if (!n) return denied();
  return global ? wrap({ ...n, scope: 'global' }) : reply(n);
}
