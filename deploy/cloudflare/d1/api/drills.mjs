// This allowance only applies to optional, shuffled three-question sets.
export async function drills(request, db, user, body, json, fail) {
  if (!user) return fail(401, '로그인이 필요합니다.');
  if (user.role !== 'student') return fail(403, '학생 계정으로 이용해 주세요.');
  const uid = user.user_id;
  const day = new Date(Date.now()+9*3600000).toISOString().slice(0,10);
  const linked = await db.prepare(
    "SELECT 1 FROM academy_group_member WHERE user_id=? AND status='active' AND removed_at IS NULL AND role='student' LIMIT 1"
  ).bind(uid).first();
  const limit = linked ? 10 : 3;
  const info = used => ({day, plan: linked ? '학급' : '개인', limit, remaining: Math.max(0,limit-used)});
  if (request.method === 'GET') {
    const usage = await db.prepare('SELECT used FROM d1_drill_usage WHERE user_id=? AND day=?').bind(uid,day).first();
    return json(info(usage?.used || 0));
  }
  if (request.method !== 'POST') return fail(405,'지원하지 않는 요청입니다.');
  const unit = (await body(request))?.unit;
  if (typeof unit !== 'string' || !/^lab-v1-[a-z0-9-]{1,80}$/.test(unit))
    return fail(400, '단원을 선택해 주세요.');
  const row = await db.prepare(
    "SELECT payload FROM d1_catalog_content WHERE content_id=? AND state='published' AND kind='problem_book'"
  ).bind('problem_book:'+unit).first();
  if (!row) return fail(404,'공개 문제집을 찾을 수 없어요.');
  const {items} = JSON.parse(row.payload);
  if (!Array.isArray(items) || items.length < 3) return fail(409,'연습 문항이 부족해요.');
  const order = items.map((_,i)=>i);
  for (let i=0;i<3;i++) {
    const j = i+Math.floor(Math.random()*(order.length-i));
    [order[i],order[j]]=[order[j],order[i]];
  }
  const counter = await db.prepare(`
    INSERT INTO d1_drill_usage(user_id, day, used) VALUES (?, ?, 1)
    ON CONFLICT(user_id) DO UPDATE SET day=excluded.day,
      used=CASE WHEN day<excluded.day THEN 1 ELSE used+1 END
    WHERE day<excluded.day OR (day=excluded.day AND used<?) RETURNING used
  `).bind(uid,day,limit).first();
  if (!counter) return fail(429,'오늘의 섞어 풀기를 모두 사용했어요. 문제집은 계속 풀 수 있어요.');
  return json({...info(counter.used),unit,indices:order.slice(0,3)});
}
