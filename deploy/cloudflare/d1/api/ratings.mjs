// Port of the fixed-choice path in omj/rating_service.py. The graded answer
// supplies the outcome. There are no self-reported partial steps or time bonuses.
const clamp = (x, lo, hi) => Math.max(lo, Math.min(x, hi));
const norm = (s) => String(s).trim().replace(/^#+/, '').trim().toLowerCase();
const tags = (v) => (Array.isArray(v) ? v.map(norm).filter((t) => t && t !== '사칙연산') : []);
const summary = (u) => ({
  rating: u?.rating ?? 1200,
  ovr: u?.ovr ?? 1200,
  ovr_delta: u ? u.ovr - u.ovr_prev : 0,
  recent_accuracy: u?.recent_count ? u.recent_sum / u.recent_count : 0,
  lose_streak: u?.lose_streak ?? 0,
});
function update(u, stats, quest, correct, stamp) {
  const info = quest.info || {},
    flows = new Map([...new Set(tags(info.hash_tag))].map((t) => [t, []]));
  const stack = Array.isArray(quest.solves) ? [...quest.solves] : [];
  while (stack.length) {
    const step = stack.pop();
    for (const t of tags(step?.hash_tag)) flows.get(t)?.push(Number(step.enter_huddle) || 0);
    if (Array.isArray(step?.branches)) stack.push(...step.branches);
  }
  const total = [...flows.values()].reduce((s, x) => s + x.length, 0);
  const signal = (Math.log1p(Math.max(0, Number(info.difficulty_score || info.difficulty) || 0)) - 3.7) / 1.2;
  const recent = u.recent_count ? u.recent_sum / u.recent_count : 0.5;
  const recency = u.last_attempt_at
    ? Math.exp(-Math.max(0, Date.parse(stamp) - Date.parse(u.last_attempt_at)) / 86400000 / 21)
    : 1;
  let diff = 0;
  const changed = [];
  for (const [tag, flow] of flows) {
    const prev = stats.get(tag),
      attempts = (prev?.attempts ?? 0) + 1,
      rating = prev?.rating ?? u.rating;
    let next = rating;
    if (flow.length) {
      flow.sort((a, b) => a - b);
      const barrier = clamp(
        (0.6 * flow.reduce((s, x) => s + x, 0)) / flow.length +
          0.2 * flow[Math.round((flow.length - 1) * 0.8)] +
          0.66 * (Number(info.main_huddle) || 0),
        0,
        10,
      );
      const weight = clamp(0.82 + 0.12 * signal + 0.03 * barrier, 0.75, 1.25);
      const problem = clamp(1080 + 180 * signal + 24 * barrier, 900, 1700);
      const confidence = 0.45 + 0.3 * Math.min(attempts / 24, 1) + 0.15 * recent + 0.1 * recency;
      const delta = (r) =>
        clamp(24 * (correct - 1 / (1 + 10 ** ((problem - r) / 400))) * confidence * weight, -36, 36);
      next += delta(rating);
      diff += (delta(u.rating) * flow.length) / total;
    }
    const row = { tag, attempts, rating: next, rating_prev: rating };
    stats.set(tag, row);
    changed.push(row);
  }
  u.rating += diff;
  let sum = 0,
    weight = 0;
  for (const t of stats.values()) {
    const w = Math.min(24, t.attempts);
    sum += t.rating * w;
    weight += w;
  }
  u.ovr_prev = u.ovr;
  u.ovr = weight ? sum / weight : u.rating;
  u.lose_streak = correct ? 0 : u.lose_streak + 1;
  const history = JSON.parse(u.recent_results);
  history[u.recent_index] = correct;
  u.recent_index = (u.recent_index + 1) % 50;
  u.recent_results = JSON.stringify(history);
  u.recent_count = history.length;
  u.recent_sum = history.reduce((s, x) => s + x, 0);
  return changed;
}

// Version mismatch violates the NOT NULL constraint and rolls back the entire
// batch. A retry sees either the previous receipt or the new rating baseline.
export async function rateAnswer(db, uid, attempt, item, correct) {
  const q = (s, ...args) => db.prepare(s).bind(...args);
  const ref = attempt + ':' + item.id;
  for (let tries = 0; tries < 3; tries++) {
    const [v, receipt, profile, tagRows] = await db.batch([
      q('SELECT revision FROM d1_rating_version WHERE user_id=?', uid),
      q('SELECT response FROM rating_submission WHERE user_id=? AND submission_id=?', uid, ref),
      q('SELECT * FROM user_rating WHERE user_id=?', uid),
      q('SELECT tag,attempts,rating FROM user_tag_rating WHERE user_id=?', uid),
    ]);
    if (receipt.results.length) return JSON.parse(receipt.results[0].response);
    const rev = v.results[0]?.revision ?? 0;
    const u = profile.results[0] ?? {
      rating: 1200,
      ovr: 1200,
      lose_streak: 0,
      recent_results: '[]',
      recent_index: 0,
    };
    const stamp = new Date().toISOString();
    const changes = update(
      u,
      new Map(tagRows.results.map((t) => [t.tag, t])),
      JSON.parse(item.stored),
      Number(correct),
      stamp,
    );
    const result = summary(u);
    try {
      await db.batch([
        q(
          'INSERT INTO d1_rating_version VALUES(?,1) ON CONFLICT(user_id) DO UPDATE SET revision=CASE WHEN revision=? THEN revision+1 ELSE NULL END',
          uid,
          rev,
        ),
        q(
          'INSERT INTO rating_submission(user_id,submission_id,quest_id,response) VALUES(?,?,?,?)',
          uid,
          ref,
          item.id,
          JSON.stringify(result),
        ),
        q(
          `INSERT INTO user_rating(user_id,rating,ovr,ovr_prev,lose_streak,last_attempt_at,recent_results,recent_index,recent_count,recent_sum)
      VALUES(?,?,?,?,?,?,?,?,?,?) ON CONFLICT(user_id) DO UPDATE SET rating=excluded.rating,ovr=excluded.ovr,ovr_prev=excluded.ovr_prev,
      lose_streak=excluded.lose_streak,last_attempt_at=excluded.last_attempt_at,recent_results=excluded.recent_results,recent_index=excluded.recent_index,
      recent_count=excluded.recent_count,recent_sum=excluded.recent_sum,updated_at=excluded.last_attempt_at`,
          uid,
          u.rating,
          u.ovr,
          u.ovr_prev,
          u.lose_streak,
          stamp,
          u.recent_results,
          u.recent_index,
          u.recent_count,
          u.recent_sum,
        ),
        q(
          `INSERT INTO user_tag_rating(user_id,tag,attempts,rating,rating_prev,updated_at)
       SELECT ?,value->>'tag',value->>'attempts',value->>'rating',value->>'rating_prev',? FROM json_each(?) WHERE 1
       ON CONFLICT(user_id,tag) DO UPDATE SET attempts=excluded.attempts,rating=excluded.rating,rating_prev=excluded.rating_prev,updated_at=excluded.updated_at`,
          uid,
          stamp,
          JSON.stringify(changes),
        ),
      ]);
      return result;
    } catch (e) {
      if (tries === 2 || !String(e).includes('d1_rating_version')) throw e;
    }
  }
}
export async function ratingApi(db, user, method, path, b) {
  const uid = user.user_id,
    q = (s, ...a) => db.prepare(s).bind(...a);
  const reply = (data, status = 200) =>
    Response.json(data, { status, headers: { 'Cache-Control': 'private, no-store' } });
  if (method === 'GET' && path === '/rating/tags')
    return reply({
      tags: (
        await q(
          'SELECT tag,attempts,rating,rating-rating_prev AS delta FROM user_tag_rating WHERE user_id=? ORDER BY rating DESC,tag',
          uid,
        ).all()
      ).results,
    });
  if (method === 'GET' && /^\/rating\/user(\/[^/]+)?$/.test(path)) {
    const id = path.split('/')[3] || uid;
    if (
      id !== uid &&
      !(await q(
        'SELECT 1 FROM d1_rating_link a JOIN d1_rating_link b ON a.user_id=b.friend_id AND a.friend_id=b.user_id WHERE a.user_id=? AND a.friend_id=?',
        uid,
        id,
      ).first())
    )
      return reply({ detail: '공유 권한이 없습니다.' }, 403);
    return reply(summary(await q('SELECT * FROM user_rating WHERE user_id=?', id).first()));
  }
  // Older clients POST after grading. Only replay a server-issued result.
  if (method === 'POST' && (path === '/rating/submit' || path === '/rating/submit-batch')) {
    const single = path.endsWith('/submit'),
      items = single ? [b] : b.items;
    if (
      !Array.isArray(items) ||
      !items.length ||
      items.length > 50 ||
      items.some((i) => typeof i?.quest_id !== 'string' || !i.quest_id || i.quest_id.length > 120)
    )
      return reply({ detail: '문항을 확인하세요.' }, 400);
    const refs = items.map((i) => ({
      id: i.quest_id,
      ref: i.attempt_id ? i.attempt_id + ':' + i.quest_id : i.submission_id || null,
    }));
    const data = await q(
      `SELECT (SELECT response FROM rating_submission r WHERE user_id=? AND r.quest_id=j.value->>'id'
    AND (j.value->>'ref' IS NULL OR submission_id=j.value->>'ref') ORDER BY rowid DESC LIMIT 1) AS result
    FROM json_each(?) j ORDER BY j.key`,
      uid,
      JSON.stringify(refs),
    ).all();
    if (data.results.some((x) => !x.result))
      return reply({ detail: '서버에서 채점한 제출 기록이 필요합니다.' }, 409);
    const values = data.results.map((x) => JSON.parse(x.result));
    return reply(single ? values[0] : values);
  }
  return reply({ detail: '지원하지 않는 요청입니다.' }, 405);
}
