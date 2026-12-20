import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
const dir = fileURLToPath(new URL('.', import.meta.url));
const read = (f) => fs.readFileSync(dir + f, 'utf8');
const code = read('model.js') + '\n' + read('workbook.js');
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
for (const t of topics) {
  const path = pathOf(t.key);
  for (const id of path) {
    reach.add(id);
    for (let n = 2; n <= 6; n++) assert(Number.isInteger(skills[id].ask(n).value));
  }
  for (let mask = 0; mask < 2 ** path.length; mask++) {
    const state = {};
    let steps = 0;
    while (nextProbe(t.key, state)) {
      const id = nextProbe(t.key, state);
      if (state[id] === 'gap') {
        assert(skills[id].parents.every((p) => state[p] === 'ok'));
        state[id] = 'ok';
      } else state[id] = mask & (1 << path.indexOf(id)) ? 'gap' : 'ok';
      assert(++steps <= path.length * 2);
    }
    assert(path.every((id) => state[id] === 'ok'));
    scenarios++;
  }
  const practice = manuscript(t.key, 3),
    exam = manuscript(t.key, 5);
  for (const [i, list] of [practice, exam].entries()) {
    assert.equal(list.length, 6);
    list.forEach((q, j) => {
      assert(path.includes(q.skill) && q.why);
      assert.equal(q.value, answers[t.key][i][j]);
    });
  }
  books.push({ topic: t.name, items: practice });
  const modules = ['기본 확인', '응용 도전'].map((title, j) => ({
    id: 'step' + (j + 1),
    type: 'problem_solve',
    title,
    pass_rate: j ? 100 : 66,
    estimated_minutes: 8,
    problem_ids: exam.slice(j * 3, j * 3 + 3).map((q, i) => {
      const quest_id = t.id + '-' + (j * 3 + i + 1),
        key = (problems.length * 3 + 2) % 5;
      const opts = [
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
      const tag = skills[q.skill].label;
      const payload = {
        header: { quest_id },
        info: { hash_tag: [tag], difficulty_score: j ? 60 : 25 },
        data: {
          quest_title: {
            blocks: [
              {
                type: 'text',
                content:
                  (t.key === 'dice' && j === 1 ? '모든 주사위는 공정한 6면체이며 서로 독립이다. ' : '') +
                  q.text,
              },
            ],
          },
          quest_options: opts.map(String),
          choice_answer_index: key,
          question_type: 'multiple_choice',
        },
        solves: [{ hash_tag: [tag], enter_huddle: j ? 4 : 2, explanation: q.why }],
      };
      problems.push({ quest_id, tag, tier: j ? 3 : 2, payload });
      return quest_id;
    }),
  }));
  courses.push({
    id: t.id,
    title: '수학 실험실 · ' + skills[t.key].label,
    subject: t.subject,
    description: t.lead + ' 기본 3문항 중 2개 이상, 응용 3문항 모두 정답이면 완료됩니다.',
    modules,
  });
}
assert.equal(reach.size, Object.keys(skills).length);
assert.throws(() => pathOf('a', { a: { parents: ['a'] } }));
assert.throws(() => pathOf('a', { a: { parents: ['b'] } }));
console.log({
  courses: courses.length,
  skills: reach.size,
  edges: Object.values(skills).flatMap((x) => x.parents).length,
  scenarios,
  problems: problems.length,
});
if (process.argv[2] === 'seed') {
  fs.writeFileSync(process.argv[3], JSON.stringify({ courses, problems, books }, null, 2));
  process.exit();
}
const html = read('shell.html')
  .replace('/*STYLE*/', () => read('style.css'))
  .replace('/*SCRIPT*/', () => code + '\n' + read('visual.js') + '\n' + read('ui.js'));
fs.mkdirSync(process.argv[2], { recursive: true });
fs.writeFileSync(process.argv[2] + '/index.html', html);
