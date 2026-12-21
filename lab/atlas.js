const groups = new Map();
for (const u of syllabus) {
  const key = 'unit' + u.rows[0].key.slice(1);
  const parts = u.rows.map((r) => r.key);
  for (const row of u.rows) {
    const { key: id, label, parents, hint, prompt, values } = row;
    const ask = (n) =>
      Q(
        'n = ' + n + '일 때 다음을 구하세요. · ' + prompt,
        values[n - 2],
        hint + ' n = ' + n + '일 때 답은 ' + values[n - 2] + '입니다.',
      );
    skill(id, label, parents, hint, ask(4).text + ' → ' + values[2], ask);
    groups.set(id, key);
  }
  // A unit is a collection of targets, never an additional diagnostic question.
  skills[key] = {
    label: u.name,
    parents: parts,
    unit: true,
    ask: skills[parts[0]].ask,
  };
  topics.push({
    ...u,
    key,
    id: 'lab-v1-' + key,
    title: u.name,
    lead: u.rows.map((r) => r.label).join(' · ') + '까지, 값을 바꿔 결과를 비교해 보세요.',
  });
}
function unitTasks(id, variant) {
  const parts = skills[id].parents;
  const direct = variant === 3 ? [3, 7, 5] : variant.slice(0, 3);
  const reverse = variant === 3 ? [6, 4, 8] : variant.slice(3);
  return [...direct, ...reverse].map((n, i) => {
    const skill = parts[(i % 3) % parts.length],
      a = skills[skill];
    if (i < 3) return { skill, ...a.ask(n) };
    const row = topics.find((t) => t.key === id).rows.find((r) => r.key === skill);
    const answer = row.values[n - 2];
    const before = n > 2 ? 'n = ' + (n - 1) + '이면 ' + row.values[n - 3] + '이고, ' : '';
    return {
      skill,
      ...Q(
        '2부터 9까지의 정수 n 중 다음 결과가 ' + answer + '이 되는 n을 구하세요. · ' + row.prompt,
        n,
        a.hint +
          ' ' +
          before +
          'n = ' +
          n +
          '이면 ' +
          answer +
          '입니다. 범위 안에서 이 값을 만드는 입력은 하나예요.',
      ),
    };
  });
}
// Link the six original investigations to the same prerequisite network.
for (const [key, parent] of Object.entries({
  quad: 32,
  series: 113,
  log: 103,
  integral: 135,
  dice: 57,
  distance: 47,
}))
  skills[key].parents.push('s' + parent);

for (const t of challengeSets) {
  skills[t.key] = {
    label: t.name,
    unit: true,
    parents: [...new Set(t.hard.map((q) => q.skill))],
    hard: t.hard,
  };
  topics.push(t);
}
