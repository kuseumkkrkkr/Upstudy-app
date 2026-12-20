import { questionRows } from './course_practice.mjs';
import { Buffer } from 'node:buffer';
const reply = (data, status = 200) =>
  Response.json(data, { status, headers: { 'Cache-Control': 'private, no-store' } });
const fail = (status, detail) => reply({ detail }, status);
const denied = () => fail(403, '접근 권한이 없습니다.');
const missing = () => fail(404, '대상을 찾을 수 없습니다.');
const uuid = () => crypto.randomUUID();
const validId = (x) => typeof x === 'string' && /^[a-f0-9-]{36}$/.test(x);
const available = `p.quality_status='approved' AND EXISTS(
 SELECT 1 FROM course_v2 c,json_each(c.modules_json) m,json_each(m.value,'$.problem_ids') r
 WHERE c.is_demo=0 AND (c.is_public=1 OR c.owner_user_id=?) AND r.value=p.quest_id)`;

export async function classroom(req, env, user, path, read) {
  const db = env.APP_DB,
    uid = user.user_id;
  const sql = (q, ...args) => db.prepare(q).bind(...args);
  const get = req.method === 'GET';
  if (!get && req.method !== 'POST') return fail(405, '지원하지 않는 요청입니다.');
  if (path.startsWith('/admin/guardians/')) {
    if (user.role !== 'admin' || env.D1_PARENT !== 'enabled' || get) return denied();
    return guardian(db, uid, path, await read(req));
  }
  if (path === '/assignments' && get) {
    if (!['student', 'teacher'].includes(user.role)) return denied();
    const teacher = user.role === 'teacher';
    const { results } = await sql(
      `SELECT a.course_id,c.title,a.submitted_at,a.correct,a.total,
    ${teacher ? 'u.username,' : ''} e.created_at AS started_at
    FROM d1_assignment a JOIN course_v2 c ON c.id=a.course_id
    JOIN users u ON u.user_id=a.student_id
    LEFT JOIN d1_course_enrollment e ON e.course_id=a.course_id AND e.user_id=a.student_id
    WHERE a.${teacher ? 'teacher_id' : 'student_id'}=? ORDER BY a.created_at DESC,a.course_id LIMIT 100`,
      uid,
    ).all();
    return reply({ items: results });
  }
  if (user.role !== 'teacher') return denied();
  if (path === '/exam-editor/problems/manual' && !get) {
    const b = await read(req, 16384);
    const plain = (v, max) => typeof v === 'string' && v.trim().length > 0 && v.length <= max;
    if (
      !plain(b?.text, 1500) ||
      !Array.isArray(b.options) ||
      b.options.length !== 5 ||
      !b.options.every((v) => plain(v, 200)) ||
      new Set(b.options.map((v) => v.trim())).size !== 5 ||
      !Number.isInteger(b.answer) ||
      b.answer < 0 ||
      b.answer > 4
    )
      return fail(400, '문제와 보기, 정답을 확인하세요.');
    const quest_id = 'manual-' + uuid();
    const data = {
      quest_title: {
        blocks: [{ type: b.latex === true ? 'latex' : 'text', content: b.text.trim() }],
      },
      quest_options: b.options.map((v) => v.trim()),
      question_type: 'multiple_choice',
    };
    const payload = { header: { quest_id }, data: { ...data, choice_answer_index: b.answer } };
    await sql(
      'INSERT INTO d1_manual_item(quest_id,teacher_id,payload) VALUES(?,?,?)',
      quest_id,
      uid,
      JSON.stringify(payload),
    ).run();
    return reply({ quest_id, ...data });
  }
  if (path === '/exam-editor/papers' && get) {
    const { results } = await sql(
      'SELECT paper_id,title,updated_at FROM d1_exam_paper WHERE owner_user_id=? ORDER BY updated_at DESC LIMIT 100',
      uid,
    ).all();
    return reply({ items: results });
  }
  if (path === '/exam-editor/problems/search' && get) {
    const p = new URL(req.url).searchParams;
    const { results } = await sql(
      `SELECT p.quest_id FROM (
     SELECT quest_id,payload FROM problem_payload p WHERE ${available}
     UNION ALL SELECT quest_id,payload FROM d1_manual_item WHERE teacher_id=?
    ) p WHERE 1=1
    AND (?='' OR p.quest_id=?) AND instr(lower(json_extract(payload,'$.data.quest_title')),lower(?))>0
    AND (?='' OR instr(lower(json_extract(payload,'$.info.hash_tag')),lower(?))>0)
    ORDER BY p.quest_id LIMIT 30`,
      uid,
      uid,
      p.get('quest_id') || '',
      p.get('quest_id') || '',
      p.get('text') || '',
      p.get('hash_tag') || '',
      p.get('hash_tag') || '',
    ).all();
    const items = [];
    for (const row of results) {
      const q = await questionRows(db, { problem_ids: [row.quest_id] }, uid);
      if (q)
        items.push({
          quest_id: row.quest_id,
          ...q.items[0].shown.data,
          hash_tags: q.items[0].shown.info.hash_tag,
        });
    }
    return reply({ items });
  }
  const paperId = /^\/exam-editor\/papers\/([a-f0-9-]{36})\/deploy$/.exec(path)?.[1];
  if (!paperId || get) return missing();
  const b = await read(req);
  if (typeof b?.username !== 'string' || !b.expected_updated_at)
    return fail(400, '학생과 저장한 시험지를 확인하세요.');
  const paper = await sql(
    'SELECT * FROM d1_exam_paper WHERE owner_user_id=? AND paper_id=?',
    uid,
    paperId,
  ).first();
  if (!paper) return missing();
  if (paper.updated_at !== b.expected_updated_at) return fail(409, '시험지를 다시 열어 주세요.');
  const student = await sql(
    "SELECT user_id FROM users WHERE role='student' AND username=?",
    b.username.trim().toLowerCase(),
  ).first();
  if (!student) return missing();
  const ids = JSON.parse(paper.items_json).map((i) => i.quest_id);
  if (!ids.length || ids.length > 30 || new Set(ids).size !== ids.length)
    return fail(422, '중복 없이 1~30문항을 선택하세요.');
  const ok = await sql(
    `SELECT count(*) AS n FROM (
 SELECT p.quest_id FROM problem_payload p WHERE ${available}
 UNION SELECT quest_id FROM d1_manual_item WHERE teacher_id=?
 ) WHERE quest_id IN (SELECT value FROM json_each(?))`,
    uid,
    uid,
    JSON.stringify(ids),
  ).first();
  if (ok.n !== ids.length) return fail(422, '사용할 수 없는 문항입니다.');
  const q = await questionRows(db, { problem_ids: ids }, uid);
  if (!q) return fail(422, '검수된 객관식 문항만 배정할 수 있습니다.');
  const course = uuid(),
    version = paper.updated_at;
  const modules = [
    { id: 'exam', title: paper.title, type: 'problem_solve', problem_ids: ids, pass_rate: 60 },
  ];
  const existing = () =>
    sql(
      'SELECT course_id FROM d1_assignment WHERE student_id=? AND paper_id=? AND version=?',
      student.user_id,
      paperId,
      version,
    ).first();
  const prior = await existing();
  if (prior) return reply(prior);
  try {
    const [created] = await db.batch([
      sql(
        `INSERT INTO course_v2(id,owner_user_id,title,is_public,is_demo,modules_json)
       SELECT ?,owner_user_id,title,0,0,? FROM d1_exam_paper WHERE paper_id=? AND owner_user_id=? AND updated_at=?`,
        course,
        JSON.stringify(modules),
        paperId,
        uid,
        version,
      ),
      sql(
        `INSERT INTO d1_assignment(course_id,teacher_id,student_id,paper_id,version,manifest,total)
       SELECT ?,?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM course_v2 WHERE id=?)`,
        course,
        uid,
        student.user_id,
        paperId,
        version,
        q.manifest,
        ids.length,
        course,
      ),
    ]);
    return created.meta.changes
      ? reply({ course_id: course })
      : fail(409, '시험지가 변경되었습니다.');
  } catch (e) {
    const same = await existing();
    if (same) return reply(same);
    throw e;
  }
}

async function guardian(db, actor, path, b) {
  const sql = (q, ...a) => db.prepare(q).bind(...a);
  const action = path.split('/').at(-1);
  const audit = (link) =>
    sql(
      'INSERT INTO d1_guardian_event(event_id,actor,link_id,action) VALUES(?,?,?,?)',
      uuid(),
      actor,
      link,
      action,
    );
  if (action === 'approve') {
    if (
      b?.relationship_verified !== true ||
      typeof b.username !== 'string' ||
      !Number.isInteger(b.number) ||
      b.number < 1 ||
      b.number > 99
    )
      return fail(400, '보호자 신원과 관계 확인이 필요합니다.');
    const s = await sql(
      "SELECT user_id FROM users WHERE username=? AND role='student'",
      b.username.trim().toLowerCase(),
    ).first();
    if (!s) return missing();
    const link = uuid(),
      parent = b.parent_id ?? uuid();
    if (
      b.parent_id != null &&
      (!validId(parent) ||
        !(await sql(
          'SELECT 1 FROM d1_parent_link WHERE parent_id=? AND revoked_at IS NULL',
          parent,
        ).first()))
    )
      return missing();
    await db.batch([
      sql(
        'INSERT INTO d1_parent_link(link_id,parent_id,student_id,child_number,approved_at) VALUES(?,?,?,?,unixepoch())',
        link,
        parent,
        s.user_id,
        b.number,
      ),
      sql(
        'UPDATE d1_parent_session SET revoked_at=unixepoch() WHERE parent_id=? AND revoked_at IS NULL',
        parent,
      ),
      audit(link),
    ]);
    return reply({ link_id: link, parent_id: parent });
  }
  if (!validId(b?.link_id)) return missing();
  const l = await sql(
    'SELECT parent_id FROM d1_parent_link WHERE link_id=? AND revoked_at IS NULL',
    b.link_id,
  ).first();
  if (!l) return missing();
  const revoke = sql(
    'UPDATE d1_parent_session SET revoked_at=unixepoch() WHERE parent_id=? AND revoked_at IS NULL',
    l.parent_id,
  );
  if (action === 'revoke') {
    await db.batch([
      sql('UPDATE d1_parent_link SET revoked_at=unixepoch() WHERE link_id=?', b.link_id),
      revoke,
      audit(b.link_id),
    ]);
    return reply({ revoked: true });
  }
  if (action !== 'issue' || b.identity_verified !== true) return denied();
  const code =
    'aifp_' + Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString('base64url');
  const hash = Buffer.from(
    await crypto.subtle.digest('SHA-256', new TextEncoder().encode(code)),
  ).toString('hex');
  const [, issued] = await db.batch([
    revoke,
    sql(
      `INSERT INTO d1_parent_session(token_sha256,parent_id,expires_at)
 SELECT ?,parent_id,unixepoch()+3600 FROM d1_parent_link WHERE link_id=? AND revoked_at IS NULL`,
      hash,
      b.link_id,
    ),
    audit(b.link_id),
  ]);
  return issued.meta.changes ? reply({ code, expires_in: 3600 }) : missing();
}
