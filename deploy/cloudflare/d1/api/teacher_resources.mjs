// Non-AI resources for the Flutter course builder, document centre and question editor.
import { groups } from './curriculum_tags.mjs';

const routes = new Set(['/teacher/documents', '/courses/hash-tags', '/quests/generation-tags', '/quests/tray']);
export const isResource = path => routes.has(path);
const tags = groups.flatMap(group => group.tags).sort();
const strings = values => Array.isArray(values) ? values.filter(x => typeof x === 'string' && x.trim()) : [];

export async function resource(request, db, user, path, {body, json, fail}) {
  const get = request.method === 'GET';
  if (!get && !(request.method === 'POST' && path === '/quests/tray'))
    return fail(405, '지원하지 않는 요청입니다.');
  const teacher = user.role === 'teacher';
  if (path === '/quests/generation-tags') return json({groups, tags});
  if (path === '/courses/hash-tags') {
    const {results} = await db.prepare(`
      WITH visible AS (
        SELECT tags,focus_tags FROM course_v2
        WHERE is_demo=0 AND (is_public=1 OR owner_user_id=?)
        ORDER BY updated_at DESC,id LIMIT 1000
      ), lists(value) AS (SELECT tags FROM visible UNION ALL SELECT focus_tags FROM visible)
      SELECT DISTINCT trim(t.value) AS tag FROM lists l,
        json_each(CASE WHEN json_valid(l.value) THEN l.value ELSE '[]' END) t
      WHERE t.type='text' AND length(trim(t.value)) BETWEEN 1 AND 120 ORDER BY tag
    `).bind(teacher ? user.user_id : null).all();
    return json({tags: results.map(row => row.tag)});
  }
  if (!teacher) return fail(403, '교사 전용 자료입니다.');
  const params = new URL(request.url).searchParams;
  if (path === '/teacher/documents') {
    const type = (params.get('type') || 'textbook').trim().toLowerCase();
    if (!['textbook', 'textbooks', 'common', 'exam'].includes(type))
      return fail(400, '자료 종류를 확인하세요.');
    const category = (params.get('category') || '').trim();
    const search = (params.get('tag') || '').trim().toLowerCase();
    const docs = type === 'exam' ? await papers(db, user.user_id) : await books(db, type);
    return json({textbooks: docs.filter(doc => (!category || doc.category === category) &&
      [doc.title, doc.subtitle, ...doc.tags].join(' ').toLowerCase().includes(search))});
  }
  return tray(request, db, user.user_id, params, {body, json, fail});
}

async function books(db, type) {
  const {results} = await db.prepare(`
    SELECT content_id,title,json_extract(payload,'$.category') category,
      json_extract(payload,'$.subject') subject,json_extract(payload,'$.subtitle') subtitle,
      json_extract(payload,'$.tags') tags,json_extract(payload,'$.chapters') chapters
    FROM d1_catalog_content WHERE kind='textbook' AND state='published'
      AND (?!='common' OR json_extract(payload,'$.category')='common')
    ORDER BY content_id LIMIT 200
  `).bind(type).all();
  return results.map(row => {
    const chapters = JSON.parse(row.chapters || '[]');
    return {
      textbook_id: row.content_id, document_id: row.content_id, title: row.title,
      subtitle: row.subtitle || row.subject || '', category: row.category || row.subject || '교재',
      tags: [...new Set([...strings([row.subject]), ...strings(JSON.parse(row.tags || '[]'))])],
      chapters, type:'textbook', is_course_selectable:true, student_visible:true
    };
  });
}

async function papers(db, uid) {
  const {results} = await db.prepare(`
    SELECT paper_id,title,created_at,updated_at,json_array_length(items_json) AS item_count
    FROM d1_exam_paper WHERE owner_user_id=? ORDER BY updated_at DESC, paper_id LIMIT 200
  `).bind(uid).all();
  return results.map(({paper_id, title, item_count, created_at, updated_at}) => ({
    textbook_id:paper_id, document_id:paper_id, exam_id:paper_id, title, item_count,
    subtitle:item_count+'문항', category:'시험지', type:'exam', tags:[], chapters:[],
    created_at:Date.parse(created_at), updated_at:Date.parse(updated_at),
    is_course_selectable:item_count > 0, student_visible:false
  }));
}

// Personal storage rejects control characters. Keep tray bookmarks in their own
// reserved key range and never store source problems or solution keys here.
const prefix = '\u0001tray:';
const accessible = `WITH allowed(quest_id) AS (
  SELECT quest_id FROM d1_manual_item WHERE teacher_id=?
  UNION
  SELECT p.quest_id FROM course_v2 c,json_each(c.modules_json) m,
    json_each(m.value,'$.problem_ids') ref
    JOIN problem_payload p ON p.quest_id=ref.value
  WHERE c.is_demo=0 AND (c.is_public=1 OR c.owner_user_id=?) AND p.quality_status='approved'
)`;

async function tray(request, db, uid, params, {body, json, fail}) {
  if (request.method === 'GET') {
    const limit = Number(params.get('limit') ?? 100);
    if (!Number.isInteger(limit) || limit < 1 || limit > 100) return fail(400,'조회 개수는 1~100개입니다.');
    const {results} = await db.prepare(accessible + `
      SELECT k.rowid AS id,k.value FROM user_kv k JOIN allowed a ON k.key=?||a.quest_id
      WHERE k.user_id=? ORDER BY k.updated_at DESC,k.key LIMIT ?
    `).bind(uid,uid,prefix,uid,limit).all();
    return json({items:results.map(r => ({...JSON.parse(r.value),id:r.id}))});
  }
  const b = await body(request, 8192);
  if (!b || typeof b.quest_id !== 'string' || !/^[a-z0-9][a-z0-9_.:-]{0,119}$/.test(b.quest_id) ||
      (b.payload != null && (typeof b.payload !== 'object' || Array.isArray(b.payload))) ||
      (b.source_variant_mode != null && (typeof b.source_variant_mode !== 'string' || b.source_variant_mode.length > 64)))
    return fail(400,'담을 문항과 저장 형식을 확인하세요.');
  const updated_at = new Date().toISOString();
  const item = {
    quest_id:b.quest_id, source_variant_mode:b.source_variant_mode || 'manual',
    visibility_scope:'private', is_mcq_branch:b.is_mcq_branch === true,
    payload:b.payload ?? {}, updated_at
  };
  const result = await db.prepare(accessible + `
    INSERT INTO user_kv(user_id,key,value,updated_at)
    SELECT ?,?,?,? WHERE EXISTS(SELECT 1 FROM allowed WHERE quest_id=?)
    ON CONFLICT(user_id,key) DO UPDATE SET value=excluded.value,updated_at=excluded.updated_at
    RETURNING rowid AS id
  `).bind(uid,uid,uid,prefix+b.quest_id,JSON.stringify(item),updated_at,b.quest_id).first();
  return result ? json({...item,id:result.id}) : fail(404,'문항을 찾을 수 없습니다.');
}
