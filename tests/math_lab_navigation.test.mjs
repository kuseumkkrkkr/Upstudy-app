import assert from 'node:assert/strict';
import fs from 'node:fs';
import { challengeBank } from '../lab/challenge.mjs';
import { compile } from '../lab/compile.mjs';

const read = (name) => fs.readFileSync(new URL('../lab/' + name, import.meta.url), 'utf8');
const bank =
  'const challengeSets=' +
  JSON.stringify(challengeBank(read('challenge.txt'), 0)) +
  ';' +
  compile(read('units.txt'), JSON.parse(read('codes.json'))) +
  ['model', 'atlas', 'workbook', 'visual'].map((f) => read(f + '.js')).join('\n');
const script = [bank, read('focus.js'), read('ui.js')].join('\n');
const storage = new Map();
async function openLab(search, user, controls) {
  const elements = {};
  const get = (id) => (elements[id] ??= { style: {}, dataset: {}, setAttribute() {}, insertAdjacentHTML(_,html){ this.innerHTML += html; } });
  const document = {
    body: { classList: { add() {} } },
    getElementById: get,
    querySelector: get,
    querySelectorAll: () => [],
    addEventListener(name, fn) { if (controls) (controls[name] ??= []).push(fn); },
    createElement: get,
    head: { append() {} },
  };
  get('reading').insertAdjacentHTML = () => {};
  get('ink').getContext = () => ({clearRect() {}});
  get('response').form = {};
  get('result').scrollIntoView = () => {};
  if (controls) controls.page = get('page');
  const localStorage = {
    getItem: (k) =>
      k === 'flutter.auth.jwt' && user ? JSON.stringify('session') : (storage.get(k) ?? null),
    setItem: (k, v) => storage.set(k, v),
  };
  const fetch = async (path) => ({
    ok: true,
    json: async () =>
      path.endsWith('/auth/me') ? { role: 'student', user_id: user } : { value: null },
  });
  const source = script.replace(
    /init\(\);\s*$/,
    'return init().then(()=>desk ? $("page").innerHTML : [topic.id,quickId(),tab]);',
  );
  return Function(
    'document',
    'localStorage',
    'location',
    'history',
    'window',
    'URLSearchParams',
    'fetch',
    'matchMedia',
    source,
  )(
    document,
    localStorage,
    { search, pathname: '/lab/', protocol: 'https:' },
    { replaceState() {} },
    { self: {}, top: {}, scrollTo() {} },
    URLSearchParams,
    fetch,
    () => ({matches: false, addEventListener() {}}),
  );
}
for (const [index, view] of ['explore', 'diagnosis', 'workbook', 'course'].entries()) {
  assert.deepEqual(await openLab('?unit=lab-v1-unit47&skill=s48&view=' + view, 'one'), [
    'lab-v1-unit47',
    's48',
    index,
  ]);
  assert.deepEqual(await openLab('?resume=1', 'one'), ['lab-v1-unit47', 's48', index]);
}
assert.deepEqual(await openLab('?resume=1&view=workbook', 'one'), ['lab-v1-unit47', 's48', 2]);
assert.deepEqual(await openLab('?resume=1', 'two'), ['lab-v1-quad', 'quad', 0]);
assert.deepEqual(await openLab('?resume=1'), ['lab-v1-quad', 'quad', 0]);
assert.deepEqual(await openLab('?course=lab-v1-unit1', 'one'), ['lab-v1-unit1', 's1', 3]);

const practice = await openLab('?focus=1&resume=1', 'two');
assert.match(practice, /함숫값 대입/);
assert.match(practice, /form data-q="0"/);
assert.doesNotMatch(practice, /정답이에요/);
assert.match(await openLab('?focus=1&unit=lab-v1-final-beyond'), /주기를 잃는 합성/);
assert.deepEqual(await openLab('?resume=1','two'), ['lab-v1-quad','quad',2]);

const home = await openLab('?focus=1&resume=1&today=1','two');
assert.match(home, /오늘의 학습/);
assert.match(home, /첫 문제 풀기/);
assert.doesNotMatch(home, /form data-q/);
assert.match(home, /id="unitList"/);

const controls = {};
await openLab('?focus=1&today=1', undefined, controls);
const tap = desk => controls.click.forEach(fn => fn({
  target: {closest: selector => selector === '[data-desk]' ? {dataset:{desk}} : null},
}));
const answer = value => controls.submit[0]({
  preventDefault() {},
  target: {dataset: {q:'0'}, querySelector: () => ({value})},
});
tap('resume');
answer(4);
assert.match(controls.page.innerHTML, /다시 확인/);
tap('today');
assert.match(controls.page.innerHTML, /오답 다시 풀기/);
tap('retry');
answer(12);
assert.match(controls.page.innerHTML, /정답이에요/);
tap('today');
assert.match(controls.page.innerHTML, /2번 이어 풀기/);

// Exercise the shipped practice set through the same submit and click handlers.
const catalog = Function(bank + '\nreturn topics.map(t => [t.id, manuscript(t.key, 3)])')();
assert.equal(catalog.length, 109);
let count = 0;
for (const [id, items] of catalog) {
  const session = {};
  storage.delete('lab-v1:guest');
  await openLab('?focus=1&today=1&unit=' + id, undefined, session);
  const go = desk => session.click.forEach(fn => fn({
    target: { closest: s => s === '[data-desk]' ? { dataset: { desk } } : null },
  }));
  go('resume');
  for (const [i, q] of items.entries()) {
    count++;
    if (i) go('go-' + i);
    assert(session.page.innerHTML.includes('data-q="' + i + '"'), id);
    for (const value of [q.value + 1, q.value]) {
      session.submit[0]({
        preventDefault() {},
        target: { dataset: { q: String(i) }, querySelector: () => ({ value }) },
      });
      const expected = value === q.value ? '정답이에요' : '다시 확인';
      assert(session.page.innerHTML.includes(expected), id);
    }
  }
  go('today');
  assert.match(session.page.innerHTML, /풀이 다시 보기/);
}
assert.equal(count, 654);
