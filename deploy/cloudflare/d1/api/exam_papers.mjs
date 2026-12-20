const root = '/exam-editor/papers';
const paperId = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
const idPart = /^[/][a-f0-9-]{36}$/;
const json = (data, status = 200) => Response.json(data, {status, headers: {
  'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff'
}});
const fail = (status, detail) => json({detail}, status);
const optionalText = (x, max) => x == null || (typeof x === 'string' && x.length <= max);
const optionalInteger = x => x == null || Number.isSafeInteger(x);
const missingReference = manual => `EXISTS (
  SELECT 1 FROM json_each(?) item
  WHERE ${manual?"NOT EXISTS (SELECT 1 FROM d1_manual_item WHERE teacher_id=? AND quest_id=json_extract(item.value,'$.quest_id')) AND":''}
    NOT EXISTS (SELECT 1 FROM problem_payload p
    WHERE p.quest_id=json_extract(item.value,'$.quest_id') AND p.quality_status='approved'
      AND EXISTS (SELECT 1 FROM course_v2 c, json_each(c.modules_json) module,
          json_each(module.value,'$.problem_ids') ref
        WHERE (c.is_public=1 OR c.owner_user_id=?) AND ref.type='text' AND ref.value=p.quest_id))
)`;

export function isExamPaper(method, path) {
  return (method === 'POST' && path === root) ||
    (method === 'GET' && path.startsWith(root) && idPart.test(path.slice(root.length)));
}

function view(row) {
  return {paper_id:row.paper_id, title:row.title, two_per_page:!!row.two_per_page,
    grading_area_direction:'bottom', source_connected:false, created_at:row.created_at,
    updated_at:row.updated_at, items:JSON.parse(row.items_json)};
}

export async function examPaper(request, db, user, path, readBody, manual=false) {
  if (user.role !== 'teacher') return fail(403, '교사만 시험지를 편집할 수 있습니다.');
  const uid = user.user_id;
  const owned = id => db.prepare('SELECT * FROM d1_exam_paper WHERE owner_user_id=? AND paper_id=?').bind(uid,id).first();
  if (request.method === 'GET') {
    const row = await owned(path.slice(root.length + 1));
    return row ? json(view(row)) : fail(404,'시험지를 찾을 수 없습니다.');
  }
  const b = await readBody(request, 65536);
  if (!b || !Array.isArray(b.items) || b.items.length > 100 ||
      !optionalText(b.title, 200) || (b.two_per_page != null && typeof b.two_per_page !== 'boolean') ||
      ![undefined,'bottom'].includes(b.grading_area_direction) ||
      (b.paper_id != null && (typeof b.paper_id !== 'string' || !paperId.test(b.paper_id))))
    return fail(400,'시험지 입력을 확인해 주세요.');
  const two = !!b.two_per_page, geometry = new Map(), items = [];
  for (const [i,item] of b.items.entries()) {
    const quest = item?.quest_id;
    if (!item || typeof quest !== 'string' || !quest.trim() || quest.length > 200 ||
        !optionalText(item.layout_slot, 60) || !optionalText(item.question_type, 64) ||
        !optionalInteger(item.codebase_id) || !optionalInteger(item.seed) ||
        (item.is_geometry != null && typeof item.is_geometry !== 'boolean') ||
        (item.page_no != null && (!Number.isInteger(item.page_no) || item.page_no < 1 || item.page_no > 100)))
      return fail(400,'시험지 문항 입력을 확인해 주세요.');
    const page = item.page_no ?? Math.floor(i / (two ? 2 : 4)) + 1;
    if (item.is_geometry) {
      const count = (geometry.get(page) ?? 0) + 1;
      if (count > 2) return fail(400,'그래프 문항은 한 페이지에 2개까지 배치할 수 있습니다.');
      geometry.set(page,count);
    }
    items.push({order_no:i,page_no:page,layout_slot:item.layout_slot || 'auto',
      codebase_id:item.codebase_id ?? null,seed:item.seed ?? null,quest_id:quest.trim(),
      question_type:item.question_type ?? null,is_geometry:!!item.is_geometry});
  }
  const title=b.title?.trim() || '새 시험지', itemsJson=JSON.stringify(items);
  if (b.paper_id) {
    const current=await owned(b.paper_id);
    if (!current) return fail(404,'시험지를 찾을 수 없습니다.');
    if (current.updated_at !== b.expected_updated_at) return fail(409,'version_conflict');
    const stamp=new Date(Math.max(Date.now(), Date.parse(current.updated_at)+1)).toISOString();
    const row=await db.prepare(`UPDATE d1_exam_paper SET title=?,two_per_page=?,items_json=?,updated_at=?
      WHERE owner_user_id=? AND paper_id=? AND updated_at=? AND NOT ${missingReference(manual)} RETURNING *`)
      .bind(title,+two,itemsJson,stamp,uid,b.paper_id,current.updated_at,itemsJson,...(manual?[uid,uid]:[uid])).first();
    if (row) return json(view(row));
    const latest=await owned(b.paper_id);
    if (!latest) return fail(404,'시험지를 찾을 수 없습니다.');
    if (latest.updated_at !== current.updated_at) return fail(409,'version_conflict');
    return fail(422,'사용할 수 없는 문항이 포함되어 있습니다.');
  }
  const stamp=new Date().toISOString();
  const row=await db.prepare(`INSERT INTO d1_exam_paper(paper_id,owner_user_id,title,two_per_page,items_json,created_at,updated_at)
    SELECT ?,?,?,?,?,?,? WHERE NOT ${missingReference(manual)} RETURNING *`)
    .bind(crypto.randomUUID(),uid,title,+two,itemsJson,stamp,stamp,itemsJson,...(manual?[uid,uid]:[uid])).first();
  return row ? json(view(row)) : fail(422,'사용할 수 없는 문항이 포함되어 있습니다.');
}
