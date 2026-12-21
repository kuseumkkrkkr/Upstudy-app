import { JSDOM } from 'jsdom';
import { readFileSync } from 'node:fs';
const read = (p) => readFileSync('deploy/cloudflare/' + p, 'utf8');
const root = 'http://127.0.0.1:8793';
function open(html, script) {
  const dom = new JSDOM(html, { url: root, runScripts: 'outside-only' });
  const w = dom.window;
  w.TextEncoder = TextEncoder;
  Object.defineProperty(w, 'crypto', { value: globalThis.crypto });
  w.fetch = (url, opts) => fetch(root + url, opts);
  w.confirm = () => true;
  w.eval(script);
  return w;
}
async function wait(check) {
  for (let n = 0; n < 200; n++) {
    if (check()) return;
    await new Promise((resolve) => setTimeout(resolve, 60));
  }
  throw Error('UI assertion: ' + check.toString());
}
const admin = async (path) => {
  const r = await fetch(root + '/backend/admin' + path);
  if (!r.ok) throw Error('admin asset unavailable');
  return r.text();
};
const a = open(await admin(''), await admin('/ui.js'));
const q = (s) => a.document.querySelector(s);
q('#login input').value = 'runtime.admin';
q('[name=password]').value = 'test-password-only-pass';
q('#login button').click();
await wait(() => !q('#panel').hidden);
q('#approval input').value = 'runtime.fixture';
q('[type=checkbox]').checked = true;
q('#approval button').click();
await wait(() => q('#link').value.length === 36);
q('#issue').click();
await wait(() => q('#result').textContent.startsWith('aifp_'));
const code = q('#result').textContent;
const w = open(read('parent/index.html'), read('parent/app.js'));
const p = (s) => w.document.querySelector(s);
const login = () => {
  p('#credential').value = code;
  p('#access button').click();
};
login();
await wait(() => !p('#detail').hidden);
await wait(
  () =>
    p('#assignments').textContent.includes('수학 검증 시험지') &&
    !p('#outstanding').textContent.includes('수학 검증 시험지') &&
    p('#sent').textContent === '1건' && p('#pending').textContent === '0건',
);
if (!p('#courses').textContent.includes('1개 학습 완료')) throw Error('Missing progress');
q('#revoke').click();
await wait(() => q('#result').textContent.includes('해제했습니다'));
p('#logout').click();
login();
await wait(() => p('#notice').textContent.includes('유효하지'));
console.log(
  'Admin approval -> issue -> parent reads task and completion -> revoke -> access denied passed',
);
a.close();
w.close();
