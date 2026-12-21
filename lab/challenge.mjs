import assert from 'node:assert/strict';

// [A;B] is an authored pair of alternatives, not a random number generator.
// Only the practice branch is bundled into the standalone reader.
export function challengeBank(source, index) {
  const sets = [];
  for (const line of source.trim().split(/\r?\n/)) {
    if (line.startsWith('@')) {
      const [slug, name, lead] = line.slice(1).split('|');
      const key = 'final-' + slug;
      sets.push({ key, id: 'lab-v1-' + key, name, lead, subject: '수능 심화', hard: [] });
      continue;
    }
    const expanded = line.replace(/\[([^;\[\]]+);([^;\[\]]+)\]/g, (_, a, b) => (index ? b : a));
    assert(!/[\[\]<>]/.test(expanded), expanded);
    const [id, title, text, answer, hint, why, ...extra] = expanded.split('|');
    assert(!extra.length && title && hint && why && text && /^\d{1,3}$/.test(answer), line);
    const { key, hard } = sets.at(-1);
    const level =
      key === 'final-beyond'
        ? '30번 너머'
        : ['4점', '4점', '고난도 4점', '고난도 4점', '최상위 도전', '30번 도전'][hard.length];
    hard.push({ skill: 's' + id, title, text, value: Number(answer), hint, why, level });
  }
  assert.equal(sets.length, 7);
  for (const t of sets) assert.equal(t.hard.length, 6);
  return sets;
}
