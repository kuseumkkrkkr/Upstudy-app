import assert from 'node:assert/strict';
import fs from 'node:fs';
import { challengeBank } from '../lab/challenge.mjs';
import { compile } from '../lab/compile.mjs';

const read = (name) => fs.readFileSync(new URL('../lab/' + name, import.meta.url), 'utf8');
const script =
  'const challengeSets=' +
  JSON.stringify(challengeBank(read('challenge.txt'), 0)) +
  ';' +
  compile(read('units.txt'), JSON.parse(read('codes.json'))) +
  ['model', 'atlas', 'workbook', 'visual', 'focus', 'ui'].map((f) => read(f + '.js')).join('\n');
const storage = new Map();
async function openLab(search, user) {
  const elements = {};
  const get = (id) => (elements[id] ??= { style: {}, dataset: {}, setAttribute() {} });
  const document = {
    body: { classList: { add() {} } },
    getElementById: get,
    querySelector: get,
    querySelectorAll: () => [],
    addEventListener() {},
    createElement: get,
    head: { append() {} },
  };
  get('reading').insertAdjacentHTML = () => {};
  get('ink').getContext = () => ({clearRect() {}});
  get('response').form = {};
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
    { self: {}, top: {} },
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
