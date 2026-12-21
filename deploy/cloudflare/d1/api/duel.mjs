import { generate } from './restore.mjs';
const duration = 1200;
function bank() {
  return [0, 2, 5, 6, 9, 11, 15, 16, 22, 24].map((i) => {
    const { quest, key } = generate(i);
    return {
      id: quest.header.quest_id,
      prompt: quest.data.quest_title.blocks[0].content,
      tags: quest.info.hash_tag[0],
      answer: String(key),
      choices: quest.data.quest_options.map((label, j) => ({ id: String(j), label })),
    };
  });
}
export async function duel({ uid, path, b, one, all, get, post, respond, error, missing }) {
  const match = path.match(/^\/arena\/matches\/([\w-]+)(?:\/(answers|result))?$/);
  const active = 'finished=0 AND started>unixepoch()-1200';
  const now = () => Math.floor(Date.now() / 1000);
  const ranking = `WITH players AS (SELECT id,left_id player,right_id other FROM d1_duel WHERE right_id IS NOT NULL AND (finished<>0 OR started<=unixepoch()-1200)
 UNION ALL SELECT id,right_id,left_id FROM d1_duel WHERE right_id IS NOT NULL AND (finished<>0 OR started<=unixepoch()-1200)),
 scores AS (SELECT p.id,p.player,sum(CASE WHEN a.user_id=p.player THEN a.correct ELSE -a.correct END) diff
 FROM players p JOIN d1_duel_answer a ON a.duel=p.id GROUP BY p.id,p.player)
 SELECT u.username,u.user_id,sum(diff>0) wins,sum(diff<0) losses,sum(diff=0) draws,1500+20*(sum(diff>0)-sum(diff<0)) rating FROM scores JOIN users u ON player=u.user_id`;
  if (get && path === '/arena/rankings') {
    const rows = await all(ranking + ' GROUP BY player ORDER BY rating DESC,u.username LIMIT 50');
    return respond({
      queue_type: 'duel_exam',
      items: rows.map((x, i) => ({ ...x, rank: i + 1, is_me: x.user_id === uid })),
    });
  }
  if (!match) {
    if (post && path === '/arena/queue/cancel') {
      await one('DELETE FROM d1_duel WHERE left_id=? AND right_id IS NULL AND finished=0 RETURNING id', uid);
      const current = await one(
        'SELECT id FROM d1_duel WHERE ' + active + ' AND (left_id=? OR right_id=?)',
        uid,
        uid,
      );
      return respond({ cancelled: !current, active_match_id: current?.id || null });
    }
    const join = post && path === '/arena/queue/join';
    if (!join && !(get && path === '/arena/summary')) return missing();
    if (join && b.queue_type !== 'duel_exam') return error(400, '1대1 대결만 지원합니다.');
    if (join) {
      // A practice session may become a human duel only before either player answers.
      const paired = await one(
        `UPDATE d1_duel SET right_id=?,started=unixepoch() WHERE id=(
    SELECT id FROM d1_duel d WHERE right_id IS NULL AND left_id<>? AND finished=0 AND started>unixepoch()-20
    AND NOT EXISTS(SELECT 1 FROM d1_duel_answer a WHERE a.duel=d.id) ORDER BY started LIMIT 1)
    AND NOT EXISTS(SELECT 1 FROM d1_duel WHERE ${active} AND (left_id=? OR right_id=?)) RETURNING id`,
        uid,
        uid,
        uid,
        uid,
      );
      if (!paired)
        await one(
          `INSERT INTO d1_duel(id,left_id,questions) SELECT ?,?,? WHERE NOT EXISTS(SELECT 1 FROM d1_duel WHERE ${active} AND (left_id=? OR right_id=?)) RETURNING id`,
          crypto.randomUUID(),
          uid,
          JSON.stringify(bank()),
          uid,
          uid,
        );
    }
    const row = await one(
      'SELECT id,right_id FROM d1_duel WHERE ' + active + ' AND (left_id=? OR right_id=?)',
      uid,
      uid,
    );
    if (join)
      return row ? respond(row.right_id ? { match_id: row.id } : { practice_match_id: row.id }) : error(409);
    const stats = await one(ranking + ' WHERE player=? GROUP BY player', uid);
    return respond({
      queues: [
        {
          queue_type: 'duel_exam',
          tier: 'C',
          wins: 0,
          losses: 0,
          draws: 0,
          rating: 1500,
          ...stats,
          recent_results: [],
          coming_soon: false,
          estimated_wait_seconds: 0,
        },
      ],
      active_match_id: row?.right_id ? row.id : null,
      active_practice_match_id: row && !row.right_id ? row.id : null,
    });
  }
  const id = match[1],
    row = await one('SELECT * FROM d1_duel WHERE id=? AND (left_id=? OR right_id=?)', id, uid, uid);
  if (!row) return missing();
  const qs = JSON.parse(row.questions),
    practice = !row.right_id,
    team = uid === row.left_id ? 0 : 1;
  let correct;
  if (post && match[2] === 'answers') {
    const q = qs.find((x) => x.id === b.question_id);
    if (!q || !q.choices.some((c) => c.id === b.answer)) return error();
    const write = await one(
      `INSERT INTO d1_duel_answer SELECT id,?,?,?,? FROM d1_duel WHERE id=? AND ${active}
    ON CONFLICT DO NOTHING RETURNING correct`,
      uid,
      q.id,
      b.answer,
      Number(q.answer === b.answer),
      id,
    );
    if (!write) return error(409, '이미 제출했거나 종료된 경기입니다.');
    correct = !!write.correct;
  } else if (!get || match[2] === 'answers') return error(405);
  const answers = await all('SELECT * FROM d1_duel_answer WHERE duel=?', id);
  const remaining_seconds = Math.max(0, row.started + duration - (row.finished > 1 ? row.finished : now()));
  const finished = !!row.finished || remaining_seconds === 0 || answers.length >= qs.length * (practice ? 1 : 2);
  if (finished && !row.finished) await one('UPDATE d1_duel SET finished=unixepoch() WHERE id=? RETURNING id', id);
  if (post) return respond({ correct, finished });
  const players = [row.left_id, row.right_id || 'bot'];
  const scores = players.map((p) => ({ correct: answers.filter((x) => x.user_id === p && x.correct).length }));
  if (practice) scores[1].correct = Math.min(3, Math.floor((duration - remaining_seconds) / 30));
  const participants = players.map((user_id, i) => {
    const delta = Math.sign(scores[i].correct - scores[1 - i].correct);
    return {
      user_id,
      team: i,
      is_bot: user_id === 'bot',
      record: delta === 0 ? 'draw' : delta > 0 ? 'win' : 'loss',
      rating_delta: practice ? 0 : delta * 20,
    };
  });
  const state = {
    id,
    queue_type: 'duel_exam',
    practice,
    team,
    viewer_team: team,
    viewer_user_id: uid,
    remaining_seconds,
    finished,
    scores: { 0: scores[0], 1: scores[1] },
    participants,
  };
  if (match[2] === 'result') {
    if (!finished) return error(409, '아직 종료되지 않았습니다.');
    return respond({
      ...state,
      finish_reason: remaining_seconds ? 'all_answered' : 'timeout',
      analysis: qs.map((q) => ({
        question_id: q.id,
        prompt: q.prompt,
        correct_answer: q.answer,
        correct_answer_label: q.choices[+q.answer].label,
        team_answers: Object.fromEntries(
          answers
            .filter((a) => a.question === q.id)
            .map((a) => [players.indexOf(a.user_id), { answer: a.answer, correct: !!a.correct }]),
        ),
      })),
    });
  }
  return respond({
    ...state,
    questions: qs.map(({ answer, ...q }) => q),
    submitted_question_ids: answers.filter((a) => a.user_id === uid).map((a) => a.question),
  });
}
