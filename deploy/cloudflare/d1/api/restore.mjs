import { academy } from './academy.mjs';
import { duel } from './duel.mjs';
const respond = (data, status = 200) =>
  Response.json(data, { status, headers: { 'Cache-Control': 'private, no-store' } });
const error = (status = 400, detail = '입력 내용을 확인해 주세요.') => respond({ detail }, status);
const deny = () => error(403, '권한이 없습니다.');
const missing = () => error(404, '대상을 찾지 못했습니다.');
const stamp = () => new Date().toISOString();
const clean = (x, n = 128) => (typeof x === 'string' && x.trim().length <= n ? x.trim() : '');
const cap = (x, max = 50) => Math.min(max, Math.max(1, parseInt(x, 10) || max));
export const restored = (p) =>
  (/^\/academy(\/|$)/.test(p) &&
    !p.startsWith('/academy/timetable/') &&
    !['/academy/assignments/my', '/academy/students/me/schedule'].includes(p)) ||
  /^\/(social\/(friends|friend-requests|messages|conversations)|marketplace|arena|level-tests\/placement|history\/solve|weakness\/tags|account\/(summary|activity-score)|challenges\/daily-quests|textbooks|quests|habit\/problem)(\/|$)/.test(
    p,
  );
export async function restore(request, db, user, path, body) {
  if (!user) return error(401, '로그인해 주세요.');

  const get = request.method === 'GET',
    post = request.method === 'POST';

  const b = get || request.method === 'DELETE' ? {} : await body(request, 32000);
  if (!b) return error();
  const uid = user.user_id,
    params = new URL(request.url).searchParams;
  const sql = (s, ...args) => db.prepare(s).bind(...args),
    one = (...a) => sql(...a).first(),
    all = async (...a) => (await sql(...a).all()).results;
  const ctx = { db, uid, user, path, get, post, params, b, sql, one, all, respond, error, missing, deny, clean };
  if (path.startsWith('/academy')) return academy({ ...ctx, method: request.method });
  if (!get && !post) return error(405);
  if (path.startsWith('/social/') && user.role !== 'admin') return social(ctx);
  if (user.role !== 'student') return deny();
  if (path.startsWith('/account/') || path.startsWith('/challenges/')) return daily(ctx);

  if (path.startsWith('/arena/')) return duel(ctx);
  if (get && path === '/quests') return search(ctx);
  if (path.startsWith('/marketplace/') || path.startsWith('/textbooks')) return library(ctx);
  if (path.startsWith('/level-tests/')) return placement(ctx);
  if (!get) return error(405, '채점 기록은 서버에서 저장합니다.');
  const rows = await all(
    `SELECT r.quest_id,r.stamp,r.correct,json_extract(p.payload,'$.info.hash_tag') tags,json_extract(p.payload,'$.data.quest_title.blocks[0].content') title FROM d1_record r JOIN problem_payload p ON r.quest_id=p.quest_id
 WHERE r.user_id=? AND r.stamp>=unixepoch()-? AND p.quality_status='approved' ORDER BY r.stamp DESC,r.rowid DESC LIMIT ?`,
    uid,
    86400 * cap(params.get('days'), 3650),
    cap(params.get('limit'), 500),
  );
  const tags = new Map();
  const items = rows.map((r) => {
    const labels = JSON.parse(r.tags || '[]'),
      created_at = new Date(r.stamp * 1000).toISOString();
    if (!r.correct)
      for (const tag of labels) {
        const prev = tags.get(tag) || { tag, count: 0, updated_at: created_at };
        prev.count++;
        tags.set(tag, prev);
      }
    return {
      quest_id: r.quest_id,
      created_at,
      kind: 'solve',
      is_correct: !!r.correct,
      data: { tags: labels, is_correct: !!r.correct, quest_title: r.title },
    };
  });
  if (path === '/weakness/tags') return respond({ tags: [...tags.values()].sort((a, b) => b.count - a.count) });
  if (path === '/habit/problem')
    return respond({ items: items.map((x) => ({ quest_id: x.quest_id, quest_title: x.data.quest_title })) });
  if (path === '/history/solve') return respond({ items });
  return missing();
}
async function social({ db, user, uid, path, get, post, b, params, all, one, sql }) {
  const route = path.slice(7),
    trial = user.username === 'admin';
  if (trial && !get) return deny();
  const peer = async (name) =>
    one(
      "SELECT user_id,username FROM users WHERE username=? AND role IN ('student','teacher') AND username<>'admin' AND user_id<>?",
      clean(name).toLowerCase(),
      uid,
    );
  const pair = '((sender=? AND recipient=?) OR (sender=? AND recipient=?))';
  const linked = (id) => one('SELECT 1 FROM d1_friend WHERE accepted=1 AND ' + pair, uid, id, id, uid);
  const ids =
    'SELECT CASE WHEN sender=? THEN recipient ELSE sender END FROM d1_friend WHERE accepted=1 AND (sender=? OR recipient=?)';
  if (get && (route === '/friends' || route === '/friends/rankings')) {
    const ranks = route.endsWith('rankings');
    const friends = await all(
      `SELECT u.user_id,u.username,coalesce(r.ovr,1200) ovr FROM users u LEFT JOIN user_rating r USING(user_id)
    WHERE u.user_id IN (${ids}) OR u.user_id=? ORDER BY ovr DESC,u.username`,
      uid,
      uid,
      uid,
      ranks ? uid : '',
    );
    return respond(
      ranks
        ? { ranks: friends.map((x, i) => ({ ...x, rank: i + 1, visible_ovr: x.ovr, is_me: x.user_id === uid })) }
        : { friends },
    );
  }
  if (post && route === '/friends/search') {
    const target = await peer(b.query);
    return respond({ users: target ? [target] : [] });
  }
  const requests = `SELECT f.request_id,f.sender from_user_id,f.recipient to_user_id,f.created_at,f.message,u.username,
 CASE WHEN sender=? THEN 'outgoing' ELSE 'incoming' END direction FROM d1_friend f JOIN users u ON u.user_id=CASE WHEN sender=? THEN recipient ELSE sender END
 WHERE (sender=? OR recipient=?) AND accepted=0`;
  if (route === '/friend-requests' || (route === '/friends/add' && post)) {
    if (get) return respond({ requests: await all(requests + ' ORDER BY f.created_at DESC', uid, uid, uid, uid) });
    const target = await peer(b.username);
    if (!target) return missing();
    const id = crypto.randomUUID();
    const r = await one(
      `INSERT INTO d1_friend(request_id,sender,recipient,message,created_at) SELECT ?,?,?,?,? WHERE
   (SELECT count(*) FROM d1_friend WHERE sender=? AND accepted=0)<30 ON CONFLICT DO NOTHING RETURNING request_id`,
      id,
      uid,
      target.user_id,
      clean(b.message, 300),
      stamp(),
      uid,
    );
    if (!r) return error(409, '이미 요청했거나 친구입니다.');
    if (route === '/friends/add') return respond({ ...target, status: 'pending' });
    const item = await one(requests + ' AND request_id=?', uid, uid, uid, uid, id);
    return respond({ ...item, success: true, data: item }, 201);
  }
  const m = route.match(/^\/friend-requests\/([\w-]+)\/(accept|decline|cancel)$/);
  if (post && m) {
    const accept = m[2] === 'accept',
      side = m[2] === 'cancel' ? 'sender' : 'recipient';
    const result = await one(
      (accept ? 'UPDATE d1_friend SET accepted=1' : 'DELETE FROM d1_friend') +
        ' WHERE ' +
        side +
        '=? AND request_id=? AND accepted=0 RETURNING sender,recipient',
      uid,
      m[1],
    );
    if (!result) return missing();
    return respond(
      accept ? await one('SELECT username,user_id FROM users WHERE user_id=?', result.sender) : { status: m[2] },
    );
  }
  if (post && route === '/friends/remove') {
    const target = await peer(b.username);
    if (!target) return missing();
    await sql(
      'DELETE FROM d1_friend WHERE accepted=1 AND ' + pair,
      uid,
      target.user_id,
      target.user_id,
      uid,
    ).run();
    return respond({ ok: true });
  }
  const del = route.match(/^\/messages\/([^/]+)\/delete$/);
  if (!del && !['/messages', '/conversations'].includes(route)) return missing();
  const thread = get && route === '/conversations';
  const target = thread ? null : await peer(del ? decodeURIComponent(del[1]) : get ? params.get('peer') : b.peer);
  const id = target?.user_id;
  if (!thread && !id) return missing();
  if (del && post) {
    await db.batch([
      sql('UPDATE d1_message SET hide_sender=1 WHERE sender=? AND recipient=?', uid, id),
      sql('UPDATE d1_message SET hide_recipient=1 WHERE recipient=? AND sender=?', uid, id),
    ]);
    return respond({ ok: true });
  }
  if (!thread && !(await linked(id))) return deny();
  const view = `SELECT CAST(m.id AS TEXT) id,m.created_at,s.username AS "from",r.username AS "to",m.body text,m.sender FROM d1_message m
 JOIN users s ON m.sender=s.user_id JOIN users r ON m.recipient=r.user_id`;
  const out = ({ sender, ...x }) => ({ ...x, is_mine: sender === uid });
  if (get) {
    const filter = thread ? '' : ' AND (m.sender=? OR m.recipient=?)';
    const rows = await all(
      view +
        ' WHERE ((m.sender=? AND hide_sender=0) OR (m.recipient=? AND hide_recipient=0))' +
        filter +
        ' AND m.created_at<? ORDER BY m.id DESC LIMIT ?',
      uid,
      uid,
      ...(thread ? [] : [id, id]),
      params.get('before') || '9999',
      cap(params.get('limit'), 100),
    );
    const messages = rows.map(out);
    return respond({
      messages: thread
        ? messages.filter(
            (x, i) => messages.findIndex((y) => (y.is_mine ? y.to : y.from) === (x.is_mine ? x.to : x.from)) === i,
          )
        : messages.reverse(),
    });
  }
  if (route !== '/messages' || !clean(b.text, 2000)) return error();
  const r = await one(
    'INSERT INTO d1_message(sender,recipient,body,created_at) SELECT ?,?,?,? WHERE EXISTS(SELECT 1 FROM d1_friend WHERE accepted=1 AND ' +
      pair +
      ') RETURNING id',
    uid,
    id,
    b.text.trim(),
    stamp(),
    uid,
    id,
    id,
    uid,
  );
  return r ? respond(out(await one(view + ' WHERE m.id=?', r.id)), 201) : deny();
}

// Only the public practice manuscript is used for take-home problem sets.
function makeQuest(id, title, item, i) {
  // Keep options stable across workbook reloads and vary the rank of the key.
  const n = Number(item.value);
  let seed = i + 1;
  for (const ch of id) seed = (Math.imul(seed, 31) + ch.charCodeAt(0)) >>> 0;
  const offset = seed % 5;
  const start = n - (Math.floor(seed / 5) % 5);
  const opts = Array.from({ length: 5 }, (_, j) => start + j);
  for (let j = 4; j > 0; j--) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const k = seed % (j + 1);
    [opts[j], opts[k]] = [opts[k], opts[j]];
  }
  const key = opts.indexOf(n);
  [opts[offset], opts[key]] = [opts[key], opts[offset]];
  return {
    header: { quest_id: id },
    info: { hash_tag: [title], difficulty_score: 35 },
    data: {
      quest_title: { blocks: [{ type: 'text', content: item.text }] },
      question_type: 'multiple_choice',
      quest_options: opts.map(String),
      choice_answer_index: offset,
    },
    solves: [{ hash_tag: [title], explanation: item.why }],
  };
}
const bookQuery = `SELECT c.content_id,c.title,c.payload,l.position,l.completed FROM d1_catalog_content c
 LEFT JOIN d1_library l ON l.book=c.content_id AND l.user_id=? WHERE c.kind='problem_book' AND c.state='published' AND json_type(c.payload,'$.items')='array'`;
// Search only published workbook material. Never export assessment answer keys.
async function search({ uid, all, one, params }) {
  const id = clean(params.get('quest_id')),
    tag = clean(params.get('hash_tag')),
    text = clean(params.get('text'));
  const limit = cap(params.get('page_size'), 50),
    offset = (cap(params.get('page') || 1, 10000) - 1) * limit;
  let book = '',
    slot = -1;
  if (id) {
    const match = /^(book-)?(lab-v1-[\w-]+)-(\d+)$/.exec(id);
    if (!match || (!match[1] && !(await one('SELECT 1 FROM d1_record WHERE user_id=? AND quest_id=?', uid, id))))
      return respond({ quests: [] });
    book = 'problem_book:' + match[2];
    slot = Number(match[3]) - (match[1] ? 0 : 1);
    if (!Number.isSafeInteger(slot) || slot < 0) return respond({ quests: [] });
  }
  const rows = await all(
    `SELECT c.title,substr(c.content_id,14) course,j.key slot,j.value item
 FROM d1_catalog_content c,json_each(c.payload,'$.items') j
 WHERE c.kind='problem_book' AND c.state='published' AND c.content_id LIKE 'problem_book:lab-v1-%'
 AND (?='' OR (c.content_id=? AND j.key=?)) AND instr(c.title||c.payload,?)>0
 AND instr(c.title||json_extract(j.value,'$.text'),?)>0 ORDER BY c.content_id,j.key LIMIT ? OFFSET ?`,
    book,
    book,
    slot,
    tag,
    text,
    limit,
    offset,
  );
  return respond({
    quests: rows.map((r) => makeQuest('book-' + r.course + '-' + r.slot, r.title, JSON.parse(r.item), r.slot)),
  });
}
function listing(r) {
  const p = JSON.parse(r.payload),
    id = p.course_id;
  return {
    id,
    asset_id: id,
    listing_id: id,
    kind: 'problem_set',
    title: r.title,
    description: p.subject,
    grade_band: p.subject.startsWith('중학교') ? '중1-3' : /^(기본|공통)수학/.test(p.subject) ? '고1' : '고2-3',
    difficulty: p.subject === '수능 심화' ? '심화' : '기본',
    price_points: 0,
    item_count: p.items.length,
    owned: r.position != null,
    progress_index: r.position || 0,
    status: r.completed ? 'completed' : r.position ? 'in_progress' : 'owned',
  };
}
async function library({ path, uid, get, post, params, b, sql, one, all }) {
  if (get && path === '/textbooks') {
    const items = await all(
      "SELECT content_id AS id,title,json_extract(payload,'$.chapters') chapters FROM d1_catalog_content WHERE kind='textbook' AND state='published' ORDER BY content_id LIMIT 200",
    );
    return respond({ textbooks: items.map((x) => ({ ...x, chapters: JSON.parse(x.chapters) })) });
  }
  if (get && path.startsWith('/textbooks/')) {
    const id = decodeURIComponent(path.slice(11));
    const row = await one(
      "SELECT payload FROM d1_catalog_content WHERE content_id=? AND kind='textbook' AND state='published'",
      id,
    );
    return row ? respond({ id, ...JSON.parse(row.payload) }) : missing();
  }
  const mine = path === '/marketplace/my-items';
  if (get && (mine || path === '/marketplace/listings')) {
    const rows = await all(
      bookQuery +
        " AND c.content_id LIKE 'problem_book:lab-v1-%'" +
        (mine ? ' AND l.book IS NOT NULL' : '') +
        ' ORDER BY c.title LIMIT 300',
      uid,
    );
    let items = rows.map(listing);
    if (mine) return respond({ items });
    for (const key of ['grade_band', 'kind']) {
      const v = params.get(key)?.replaceAll(' ', '');
      if (!v || v === 'all') continue;
      const band = /^([중고])([123])(?:-([123]))?$/.exec(v);
      items = items.filter((x) => {
        if (!band || key !== 'grade_band') return x[key] === v;
        const [school, start, , end = start] = x.grade_band;
        return school === band[1] && start <= (band[3] || band[2]) && end >= band[2];
      });
    }
    if (params.get('price') === 'paid') items = [];
    const q = clean(params.get('query')),
      limit = cap(params.get('limit'), 100),
      offset = Math.max(0, Number(params.get('offset')) || 0);
    items = items.filter((x) => (x.title + x.description).includes(q));
    return respond({
      items: items.slice(offset, offset + limit),
      total: items.length,
      next_offset: offset + limit < items.length ? offset + limit : null,
    });
  }
  const m = path.match(/^\/marketplace\/(listings|my-items)\/(lab-v1-[\w-]+)\/(purchase|progress|questions)$/);
  if (!m) return missing();
  const id = 'problem_book:' + m[2],
    row = await one(bookQuery + ' AND c.content_id=?', uid, id);
  if (!row) return missing();
  if (post && m[1] === 'listings' && m[3] === 'purchase') {
    await sql('INSERT INTO d1_library(user_id,book) VALUES(?,?) ON CONFLICT DO NOTHING', uid, id).run();
    return respond({ ...listing(row), owned: true });
  }
  if (row.position == null) return deny();
  const p = JSON.parse(row.payload);
  if (get && m[3] === 'questions')
    return respond({ items: p.items.map((item, i) => makeQuest('book-' + m[2] + '-' + i, p.title, item, i)) });
  if (
    post &&
    m[3] === 'progress' &&
    Number.isInteger(b.progress_index) &&
    b.progress_index >= 0 &&
    b.progress_index <= p.items.length
  ) {
    await sql(
      'UPDATE d1_library SET position=max(position,?),completed=max(completed,?) WHERE user_id=? AND book=?',
      b.progress_index,
      Number(b.completed === true),
      uid,
      id,
    ).run();
    return respond({ ok: true });
  }
  return error();
}
async function daily({ uid, path, b, one, all, post, sql }) {
  const day = Math.floor((Date.now() / 1000 + 32400) / 86400),
    start = day * 86400 - 32400;
  const r = await one(
    'SELECT count(*) n,coalesce(sum(correct),0) correct,coalesce(sum(stamp>=?),0) today,coalesce(sum(stamp>=? AND correct=1),0) solved FROM d1_record WHERE user_id=?',
    start,
    start,
    uid,
  );
  const goals = [
    ['practice', '코스 3문제 풀기', 3, r.today, 10],
    ['correct', '코스 5문제 맞히기', 5, r.solved, 20],
  ];
  if (post && path.endsWith('/complete')) {
    const goal = goals.find((g) => g[0] === b.quest_id);
    if (b.revision !== day || !goal || goal[3] < goal[2]) return error(409, '달성 조건을 확인해 주세요.');
    await sql('INSERT OR IGNORE INTO d1_daily VALUES(?,?,?,?)', uid, day, goal[0], goal[4]).run();
  }
  const claims = await all('SELECT goal,points FROM d1_daily WHERE user_id=? AND day=?', uid, day);
  const { points } = await one('SELECT coalesce(sum(points),0) points FROM d1_daily WHERE user_id=?', uid);
  const score = r.n + points,
    account = {
      total_solved_count: r.n,
      total_solved: r.n,
      correct_count: r.correct,
      total_points: points,
      activity_score: score,
      level: 1 + Math.floor(score / 100),
      level_progress: (score % 100) / 100,
      current_level_score: score % 100,
      next_level_score: 100,
      daily_points: claims.reduce((s, c) => s + c.points, 0),
    };
  if (path.startsWith('/account/')) return respond(account);
  return respond({
    revision: day,
    account,
    items: goals.map(([id, title, target, n, reward_points]) => {
      const claimed = claims.some((c) => c.goal === id);
      return {
        id,
        title,
        quest_type: id,
        target,
        progress: Math.min(n, target),
        status: n >= target ? 'completed' : 'pending',
        reward_points,
        reward_claimed: claimed,
        claimed_points: claimed ? reward_points : 0,
        claimable: !claimed && n >= target,
      };
    }),
  });
}
const rand = (n) => crypto.getRandomValues(new Uint32Array(1))[0] % n;
export function generate(i) {
  const a = 2 + rand(9),
    b = 2 + rand(8),
    c = 1 + rand(6),
    d = a + b;
  const sets = [
    ['정수 계산', a + ' × ' + b + ' − ' + c + '의 값은?', a * b - c],
    ['일차방정식', a + 'x + ' + c + ' = ' + (a * b + c) + '일 때 x의 값은?', b],
    ['함숫값', 'f(x) = x² + ' + a + 'x일 때 f(' + b + ')의 값은?', b * d],
    ['이차방정식', 'x² − ' + d + 'x + ' + a * b + ' = 0의 두 근의 합은? (중근은 두 번 센다.)', d],
    ['이차함수', '0 ≤ x ≤ ' + a + '에서 (x − ' + d + ')² + ' + c + '의 최솟값은?', b * b + c],
    [
      '등차수열',
      '첫째항 ' + a + ', 공차 ' + b + '인 등차수열의 첫 ' + 2 * c + '개 항의 합은?',
      c * (2 * a + (2 * c - 1) * b),
    ],
    ['미분', 'f(x) = x³ − ' + a + 'x일 때 f′(' + d + ')의 값은?', 3 * d * d - a],
    ['정적분', '0부터 ' + a + '까지 3x² + ' + b + '의 정적분은?', a * a * a + a * b],
    ['경우의 수', d + '명 중 반장과 부반장을 각각 한 명씩 뽑는 경우의 수는? (겸임 불가)', d * (d - 1)],
  ];
  const [tag, text, value] = sets[i < 5 ? i % 2 : i < 15 ? 2 + (i % 2) : i < 22 ? 4 + (i % 2) : 6 + (i % 3)];
  const quest = makeQuest(crypto.randomUUID(), tag, { text, value }, rand(5));
  delete quest.solves;
  const key = quest.data.choice_answer_index;
  delete quest.data.choice_answer_index;
  return { key, quest };
}
async function placement({ path, get, post, b, uid, sql, one, db }) {
  const wrap = (data) => respond({ success: true, data });
  const old = await one('SELECT * FROM d1_placement WHERE user_id=?', uid);
  if (get && path.endsWith('/status'))
    return wrap({ completed: !!old?.result, result: old?.result ? JSON.parse(old.result) : null });
  if (get && path.endsWith('/stats'))
    return wrap({
      question_count: 25,
      difficulty_bands: [5, 10, 7, 3].map((question_count, i) => ({
        tier: i + 2,
        label: ['기초', '기본', '응용', '심화'][i],
        question_count,
      })),
      estimated_bands: [827, 923, 1060, 1170, 1279, 1378, 1478, 1606, 2200].map((ovr_max, i, a) => ({
        grade: 9 - i + '등급',
        ovr_min: i ? a[i - 1] + 1 : 800,
        ovr_max,
        expected_correct: [2, 3.7, 5.8, 8.2, 10.7, 13.2, 15.6, 18.1, 22.6][i],
      })),
    });
  if (post && path.endsWith('/start')) {
    if (old?.result) return error(409, '이미 완료한 검사입니다.');
    const row =
      (await one(
        `INSERT INTO d1_placement(user_id,session,questions) VALUES(?,?,?)
    ON CONFLICT(user_id) DO UPDATE SET session=excluded.session,questions=excluded.questions,started=unixepoch()
    WHERE result IS NULL AND started<=unixepoch()-1800 RETURNING *`,
        uid,
        crypto.randomUUID(),
        JSON.stringify(Array.from({ length: 25 }, (_, i) => generate(i))),
      )) || old;
    if (!row || row.result) return error(409);
    const questions = JSON.parse(row.questions).map(({ quest }, i) => ({
      item_index: i + 1,
      quest_id: quest.header.quest_id,
      hash_tags: quest.info.hash_tag,
      phase: 1,
      subject_key: 'math',
      difficulty_tier: i < 5 ? 2 : i < 15 ? 3 : i < 22 ? 4 : 5,
      quest,
    }));
    return wrap({
      session_id: row.session,
      template_id: 'math-v1',
      questions,
      question_count: 25,
      time_limit_seconds: Math.max(0, 1800 + row.started - Math.floor(Date.now() / 1000)),
    });
  }
  if (!post || !old || path !== '/level-tests/placement/' + old.session + '/submit') return missing();
  if (old.result) return wrap(JSON.parse(old.result));
  if (!Array.isArray(b.answers) || b.answers.length !== 25) return error();
  let correct = 0;
  const groups = new Map(),
    samples = [];
  for (const [i, { key, quest }] of JSON.parse(old.questions).entries()) {
    const x = b.answers[i];
    if (x?.item_index !== i + 1 || x.quest_id !== quest.header.quest_id) return error();
    const ok =
      x.selected_index == null ? clean(x.user_answer) === quest.data.quest_options[key] : x.selected_index === key;
    const tag = quest.info.hash_tag[0],
      g = groups.get(tag) || { tag, attempts: 0, correct: 0 };
    samples.push(ok);
    g.correct += Number(ok);
    g.attempts++;
    correct += Number(ok);
    groups.set(tag, g);
  }
  // Discrete maximum-likelihood fit, as in api/index.py.
  let ovr = 800,
    best = -Infinity;
  for (let level = 800; level <= 2200; level += 5) {
    let score = 0;
    for (let i = 0; i < 25; i++) {
      const p = 1 / (1 + 10 ** (((i < 5 ? 950 : i < 15 ? 1200 : i < 22 ? 1450 : 1700) - level) / 400));
      score += Math.log(samples[i] ? p : 1 - p);
    }
    if (score > best) {
      best = score;
      ovr = level;
    }
  }
  const strong_tags = [],
    weak_tags = [];
  for (const g of groups.values())
    (g.correct / g.attempts >= 0.6 ? strong_tags : weak_tags).push({
      ...g,
      rating: Math.round(ovr + 100 * (g.correct / g.attempts - 0.5)),
      accuracy: g.correct / g.attempts,
    });
  const result = {
    session_id: old.session,
    correct_count: correct,
    total_count: 25,
    ovr,
    rating: ovr,
    ovr_delta: 0,
    recent_accuracy: correct / 25,
    confidence: samples.length / 25,
    strong_tags,
    weak_tags,
  };
  const [updated] = await db.batch([
    sql(
      'UPDATE d1_placement SET result=? WHERE user_id=? AND session=? AND result IS NULL AND started>=unixepoch()-1815',
      JSON.stringify(result),
      uid,
      old.session,
    ),
    sql(
      'INSERT OR IGNORE INTO user_rating(user_id,ovr,rating,ovr_prev) SELECT user_id,?,?,? FROM d1_placement WHERE user_id=? AND session=? AND result=?',
      ovr,
      ovr,
      ovr,
      uid,
      old.session,
      JSON.stringify(result),
    ),
  ]);
  if (!updated.meta.changes) return error(409, '검사 시간이 만료되었거나 제출된 검사입니다.');
  return wrap(result);
}
