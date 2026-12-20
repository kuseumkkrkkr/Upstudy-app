// Compile the author's numeric rules to finite tables. Never evaluate student input.
import assert from 'node:assert/strict';
export function compile(text, codes) {
  const units = [],
    used = new Set();
  let subject, unit;
  for (const line of text.trim().split(/\r?\n/)) {
    if (line.startsWith('@')) {
      subject = line.slice(1);
      continue;
    }
    if (line.startsWith('#')) {
      unit = { subject, name: line.slice(1), rows: [] };
      units.push(unit);
      continue;
    }
    const [refs, label, prompt, rule, hint] = line.split('|');
    const [id, ...parents] = refs.split(' ');
    assert(!used.has(id) && parents.length && /[nⁿ]/.test(prompt) && hint, line);
    assert(
      parents.every((p) => used.has(p) || /^(mul|sign|sq|abs)$/.test(p)),
      line,
    );
    used.add(id);
    assert(/^[n0-9+*/() -]+$/.test(rule));
    const f = Function('n', 'return ' + rule);
    const values = Array.from({ length: 8 }, (_, i) => f(i + 2));
    assert(
      values.every((v) => Number.isSafeInteger(v) && v >= 0 && v < 1e7),
      line,
    );
    assert.equal(new Set(values).size, 8, line);
    assert(
      values.slice(1).every((x, i) => x > values[i] === values[1] > values[0]),
      line,
    );
    unit.rows.push({
      key: 's' + id,
      code: codes[id - 1] || '',
      label,
      prompt,
      hint,
      values,
      expression: rule.replaceAll('**', '^').replaceAll('*', ' × ').replaceAll('/', ' ÷ '),
      parents: parents.map((p) => (/^\d/.test(p) ? 's' + p : p)),
    });
  }
  assert.equal(codes.length, 190);
  codes.forEach((_, i) => assert(used.has(String(i + 1))));
  for (const u of units) assert([2, 3].includes(u.rows.length), u.name);
  return 'const syllabus=' + JSON.stringify(units) + ';\n';
}
