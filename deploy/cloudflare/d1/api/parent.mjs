const reply = (data, status = 200) => Response.json(data, {status, headers:{
  'Cache-Control':'private, no-store', 'X-Content-Type-Options':'nosniff'
}});
const access  = `d1_parent_session s JOIN d1_parent_link l ON l.parent_id=s.parent_id
  JOIN users u ON u.user_id=l.student_id AND u.role='student'`;
const active = `s.token_sha256=? AND s.revoked_at IS NULL
  AND s.created_at<=unixepoch() AND s.expires_at>unixepoch()
  AND l.revoked_at IS NULL AND l.approved_at<=unixepoch()`;
const visibleChild = `${active} AND l.link_id=?`;

export async function parentApi(request, env, path) {
  if (env.D1_PARENT !== 'enabled') return reply({detail:'학부모 서비스는 아직 준비 중입니다.'},503);
  const isList = path === '/parent/children';
  const child = /^\/parent\/children\/([a-z0-9-]{36})$/.exec(path)?.[1];
  if (!isList && !child) return reply({detail:'지원하지 않는 요청입니다.'},404);
  if (request.method !== 'GET') return reply({detail:'조회만 가능합니다.'},405);
  const token = /^Bearer (aifp_[A-Za-z0-9_-]{43})$/.exec(request.headers.get('authorization') || '')?.[1];
  if (!token) return reply({detail:'학부모 접속 코드를 확인해 주세요.'},401);
  const raw = await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token));
  const digest = Array.from(new Uint8Array(raw),x=>x.toString(16).padStart(2,'0')).join('');
  const db = env.APP_DB;
  if (isList) {
    const [session, links] = await db.batch([
      db.prepare(`SELECT 1 FROM d1_parent_session WHERE token_sha256=? AND revoked_at IS NULL
        AND created_at<=unixepoch() AND expires_at>unixepoch()`).bind(digest),
      db.prepare(`SELECT l.link_id AS id,l.child_number AS number FROM ${access}
        WHERE ${active} ORDER BY l.child_number LIMIT 99`).bind(digest)
    ]);
    if (!session.results.length) return reply({detail:'학부모 접속 코드를 확인해 주세요.'},401);
    return reply({children:links.results});
  }
  const [link, course, tasks] = await db.batch([
    db.prepare(`SELECT l.child_number AS number FROM ${access} WHERE ${visibleChild}`).bind(digest,child),
    db.prepare(`SELECT substr(c.title,1,120) AS title,count(DISTINCT cc.module_id) AS completed
      FROM ${access} JOIN d1_course_completion cc ON cc.user_id=u.user_id
      JOIN course_v2 c ON c.id=cc.course_id AND c.is_demo=0
      WHERE ${visibleChild}
      AND EXISTS(SELECT 1 FROM json_each(CASE WHEN json_valid(c.modules_json) THEN c.modules_json ELSE '[]' END) m
        WHERE json_extract(m.value,'$.id')=cc.module_id)
      GROUP BY c.id
      ORDER BY max(cc.completed_at) DESC,c.id LIMIT 25`).bind(digest,child),
    db.prepare(`SELECT substr(a.title,1,120) AS title,
      CASE WHEN a.due_date GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]' THEN date(a.due_date)
        WHEN a.due_date LIKE '%Z' OR substr(a.due_date,-6,1) IN ('+','-')
          THEN strftime('%Y-%m-%d',a.due_date,'+9 hours')
        ELSE NULL END AS due,
      EXISTS(SELECT 1 FROM group_submission gs WHERE gs.assignment_id=a.assignment_id
        AND gs.user_id=u.user_id AND gs.status IN ('submitted','graded')) AS submitted
      FROM ${access} JOIN group_assignment a ON EXISTS(
        SELECT 1 FROM academy_group_member m WHERE m.user_id=u.user_id AND m.group_id=a.group_id
          AND m.status='active' AND m.removed_at IS NULL AND m.role='student')
      WHERE ${visibleChild}
      AND EXISTS(SELECT 1 FROM group_submission target
        WHERE target.assignment_id=a.assignment_id AND target.user_id=u.user_id)
      ORDER BY a.created_at DESC,a.assignment_id LIMIT 25`).bind(digest,child)
  ]);
  if (!link.results.length) return reply({detail:'연결된 학생을 찾을 수 없습니다.'},404);
  if(env.D1_CLASSROOM==='enabled'){
    const rows=await db.prepare(`SELECT substr(c.title,1,120) AS title,a.submitted_at IS NOT NULL AS submitted,NULL AS due
      FROM ${access} JOIN d1_assignment a ON a.student_id=u.user_id JOIN course_v2 c ON c.id=a.course_id
      WHERE ${visibleChild} ORDER BY a.created_at DESC LIMIT 25`).bind(digest,child).all();
    tasks.results.unshift(...rows.results);
  }
  return reply({number:link.results[0].number,courses:course.results,assignments:tasks.results.map(a=>({...a,submitted:!!a.submitted}))});
}
