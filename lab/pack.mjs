import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
const dir = fileURLToPath(new URL('.', import.meta.url));
const read = (f) => fs.readFileSync(dir + f, 'utf8');
import { compile } from './compile.mjs';
const catalog = compile(read('units.txt'), JSON.parse(read('codes.json')));
import { challengeBank } from './challenge.mjs';
const practiceSets = challengeBank(read('challenge.txt'), 0);
const exams = new Map(challengeBank(read('challenge.txt'), 1).map((t) => [t.key, t.hard]));
const code =
  catalog +
  'const challengeSets=' +
  JSON.stringify(practiceSets) +
  ';\n' +
  read('model.js') +
  '\n' +
  read('atlas.js') +
  '\n' +
  read('workbook.js');
const { skills, topics, pathOf, nextProbe, manuscript } = vm.runInNewContext(
  code + ';({skills,topics,pathOf,nextProbe,manuscript})',
);
const reach = new Set();
let scenarios = 0;
const courses = [],
  problems = [],
  books = [];
const answers = {
  quad: [
    [12, 4, 4, 10, 14, 16],
    [28, 6, 4, 26, 34, 36],
  ],
  series: [
    [3, 24, 18, 28, 24, 120],
    [5, 40, 50, 42, 40, 200],
  ],
  log: [
    [4, 3, 27, 11, 5, 5],
    [6, 5, 243, 13, 7, 5],
  ],
  integral: [
    [3, 9, 18, 9, 20, 18],
    [5, 15, 50, 25, 52, 50],
  ],
  dice: [
    [9, 3, 3, 1, 3, 6],
    [15, 5, 5, 1, 5, 15],
  ],
  distance: [
    [5, 18, 7, 15, 41, 12],
    [7, 34, 9, 25, 65, 20],
  ],
};
function distractors(answer, inverse, seed) {
  const step = inverse ? 1 : Math.max(1, Math.floor(answer / 5));
  const left = Math.min(
    (seed * 13 + Math.floor(seed / 7)) % 5,
    Math.floor((answer - (inverse ? 2 : 0)) / step),
  );
  const start = Math.min(inverse ? 5 : Infinity, answer - left * step);
  return Array.from({ length: 5 }, (_, i) => start + i * step).filter((x) => x !== answer);
}
// Rotate unseen inputs by skill. Keep the assessment selection out of the browser.
function assessmentInputs(t) {
  const pool = [2, 3, 4, 5, 6, 7, 8, 9];
  const parts = t.rows.map((r) => r.key);
  return [0, 1, 2, 3, 4, 5].map((i) => {
    const indices = [0, 1, 2].filter((j) => j % parts.length === (i % 3) % parts.length);
    const choices = pool.filter(
      (n) => !indices.some((j) => [3, 7, 5, 6, 4, 8][j + (i < 3 ? 0 : 3)] === n),
    );
    return choices[(Number(parts[(i % 3) % parts.length].slice(1)) * 7 + i) % choices.length];
  });
}
for (const t of topics) {
  const path = pathOf(t.key);
  for (const id of path) {
    reach.add(id);
    for (let n = 2; n <= 6; n++) assert(Number.isInteger(skills[id].ask(n).value));
  }
  const cases =
    path.length > 10
      ? [-1, 0, ...path.map((_, i) => 2 ** i)]
      : Array.from({ length: 2 ** path.length }, (_, i) => i);
  for (const mask of cases) {
    const state = {};
    let steps = 0;
    while (nextProbe(t.key, state)) {
      const id = nextProbe(t.key, state);
      if (state[id] === 'gap') {
        assert(skills[id].parents.every((p) => state[p] === 'ok'));
        state[id] = 'ok';
      } else state[id] = mask === -1 || Math.floor(mask / 2 ** path.indexOf(id)) % 2 ? 'gap' : 'ok';
      assert(++steps <= path.length * 2);
    }
    assert(path.every((id) => state[id] === 'ok'));
    scenarios++;
  }
  const practice = manuscript(t.key, 3),
    exam = exams.get(t.key) ?? manuscript(t.key, t.rows ? assessmentInputs(t) : 5);
  for (const [i, list] of [practice, exam].entries()) {
    assert.equal(list.length, 6);
    list.forEach((q, j) => {
      assert(path.includes(q.skill) && q.why);
      if (!t.rows && !t.hard) assert.equal(q.value, answers[t.key][i][j]);
      else assert(Number.isInteger(q.value) && q.value > 0);
    });
  }
  assert.equal(new Set([...practice, ...exam].map((q) => q.text)).size, 12, t.name);
  books.push({
    topic: t.name,
    subject: t.subject,
    id: t.id,
    rows: t.rows,
    items: practice,
  });
  const modules = (t.hard ? ['실전 1단계', '실전 2단계'] : ['기본 확인', '응용 도전']).map(
    (title, j) => ({
      id: 'step' + (j + 1),
      type: 'problem_solve',
      title,
      pass_rate: j ? 100 : 66,
      estimated_minutes: t.hard ? (j ? 45 : 30) : 8,
      problem_ids: exam.slice(j * 3, j * 3 + 3).map((q, i) => {
        const quest_id = t.id + '-' + (j * 3 + i + 1),
          key = (problems.length * 3 + 2) % 5;
        const opts = t.hard
          ? distractors(q.value, false, problems.length)
          : t.rows
            ? distractors(q.value, j, problems.length)
            : [
                ...new Set([
                  Math.max(0, q.value - 2),
                  q.value + 1,
                  q.value * 2,
                  Math.max(0, q.value - 1),
                  q.value + 3,
                  q.value + 5,
                ]),
              ].slice(0, 4);
        opts.splice(key, 0, q.value);
        assert.equal(new Set(opts).size, 5);
        if (t.rows || t.hard) opts.sort((a, b) => a - b);
        const tag = skills[q.skill].label;
        const payload = {
          header: { quest_id },
          info: {
            hash_tag: [tag],
            difficulty_score: t.hard
              ? t.key === 'final-beyond'
                ? 100
                : [75, 78, 83, 88, 94, 98][j * 3 + i]
              : j
                ? 60
                : 25,
          },
          data: {
            quest_title: {
              blocks: [
                {
                  type: 'text',
                  content:
                    (t.key === 'dice' && j === 1
                      ? '모든 주사위는 공정한 6면체이며 서로 독립이다. '
                      : '') + q.text,
                },
              ],
            },
            quest_options: opts.map(String),
            choice_answer_index: opts.indexOf(q.value),
            question_type: 'multiple_choice',
          },
          solves: [{ hash_tag: [tag], enter_huddle: j ? 4 : 2, explanation: q.why }],
        };
        problems.push({
          quest_id,
          tag,
          tier: t.hard ? (j || t.key === 'final-beyond' ? 5 : 4) : j ? 3 : 2,
          payload,
        });
        return quest_id;
      }),
    }),
  );
  courses.push({
    id: t.id,
    title: (t.hard ? '수능 심화 · ' : '수학 실험실 · ') + skills[t.key].label,
    subject: t.subject,
    description:
      t.lead +
      (t.hard
        ? ' 실전 1단계 2/3 이상, 2단계 3/3 정답이면 완료됩니다.'
        : ' 기본 3문항 중 2개 이상, 응용 3문항 모두 정답이면 완료됩니다.'),
    modules,
  });
}
assert.equal(reach.size, Object.values(skills).filter((s) => !s.unit).length);
assert.equal(new Set(courses.map((c) => c.id)).size, courses.length);
assert.throws(() => pathOf('a', { a: { parents: ['a'] } }));
assert.throws(() => pathOf('a', { a: { parents: ['b'] } }));
console.log({
  courses: courses.length,
  skills: reach.size,
  edges: Object.values(skills)
    .filter((x) => !x.unit)
    .flatMap((x) => x.parents).length,
  scenarios,
  problems: problems.length,
});
if (process.argv[2] === 'seed') {
  fs.writeFileSync(process.argv[3], JSON.stringify({ courses, problems, books }, null, 2));
  process.exit();
}
const html = read('shell.html')
  .replace('/*STYLE*/', () => read('style.css') + '\n' + read('focus.css') + '\n' + read('deskpad.css') + '\n' + read('workspace.css'))
  .replace('/*SCRIPT*/', () => code + '\n' + read('visual.js') + '\n' + read('deskpad.js') + '\n' + read('../web/ai-reward.js') + '\n' + read('tutor.js') + '\n' + read('workspace.js') + '\n' + read('focus.js') + '\n' + read('ui.js'));
fs.mkdirSync(process.argv[2], { recursive: true });
fs.writeFileSync(process.argv[2] + '/index.html', html);
// Only public metadata belongs in the Flutter catalog.
fs.writeFileSync(process.argv[2] + '/library.json', JSON.stringify(
  books.map(({ id, topic, subject, items }) => ({ id, topic, subject, count: items.length })),
));
