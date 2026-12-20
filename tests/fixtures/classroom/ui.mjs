import { Miniflare } from 'miniflare';
import fs from 'node:fs';
import { randomBytes, pbkdf2Sync } from 'node:crypto';
const base = 'deploy/cloudflare/d1/',
  read = (p) => fs.readFileSync(p, 'utf8');
const mf = new Miniflare({
  port: 8793,
  host: '127.0.0.1',
  workers: [
    {
      name: 'pages',
      modules: true,
      script: read('deploy/cloudflare/worker.mjs'),
      bindings: { API_MODE: 'd1-preview' },
      serviceBindings: { D1_API: 'api' },
    },
    {
      name: 'api',
      modules: true,
      script: read(new URL('./backend.mjs', import.meta.url)),
      compatibilityDate: '2026-04-01',
      compatibilityFlags: ['nodejs_compat'],
      bindings: {
        D1_SESSION_SECRET: randomBytes(32).toString('hex'),
        D1_PASSWORD_PEPPER: randomBytes(32).toString('hex'),
        D1_STAGE: 'preview',
        D1_SIGNUP: 'preview',
        D1_COURSES: 'preview',
        D1_PRACTICE: 'preview',
        D1_EXAM_PAPERS: 'preview',
        D1_PARENT: 'enabled',
        D1_CLASSROOM: 'enabled',
        D1_DASHBOARD: 'enabled',
      },
      d1Databases: ['APP_DB'],
      ratelimits: { D1_AUTH_LIMITER: { namespace_id: '4001', simple: { limit: 8, period: 60 } } },
    },
  ],
});
const db = await mf.getD1Database('APP_DB', 'api');
for (const f of [
  'deploy/d1/migrations/0001_baseline.sql',
  base + 'catalog/0001_catalog.sql',
  ...fs
    .readdirSync(base + 'api')
    .filter((x) => x.endsWith('.sql'))
    .map((x) => base + 'api/' + x),
]) {
  for (const s of read(f)
    .replace(/^--[^\n]*$/gm, '')
    .split(';')
    .map((x) => x.trim())
    .filter(Boolean))
    await db.prepare(s).run();
}
const q = 'practice-a';
await db
  .prepare(
    "INSERT INTO course_v2(id,owner_user_id,title,is_public,modules_json) VALUES('fixture','test','검증 전용',1,?)",
  )
  .bind(JSON.stringify([{ id: 'unit', type: 'problem_solve', problem_ids: [q], pass_rate: 60 }]))
  .run();
const payload = {
  header: { quest_id: q },
  data: {
    quest_title: { blocks: [{ type: 'text', content: 'x+1=2의 해는?' }] },
    quest_options: ['0', '1', '2', '3', '4'],
    choice_answer_index: 1,
  },
};
await db
  .prepare(
    "INSERT INTO problem_payload(quest_id,difficulty_tier,difficulty_score,quality_status,payload) VALUES(?,2,100,'approved',?)",
  )
  .bind(q, JSON.stringify(payload))
  .run();
for (const [role, account] of [
  ['teacher/', { email: 'test@example.test' }],
  ['', { username: 'runtime.fixture', grade: '고1' }],
  ['', { username: 'runtime.admin', grade: '고1' }],
]) {
  const r = await fetch('http://127.0.0.1:8793/backend/auth/' + role + 'register', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ ...account, credential_v1: pbkdf2Sync('test-password-only-pass', 'aiflow:v1:' + (account.email || account.username), 600000, 32, 'sha256').toString('base64url'), name: '테스트' }),
  });
  if (!r.ok) throw Error(await r.text());
}
await db.prepare("UPDATE users SET role='admin' WHERE username='runtime.admin'").run();
console.log('isolated gateway ready');
