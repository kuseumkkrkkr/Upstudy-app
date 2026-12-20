import { pbkdf2, timingSafeEqual } from 'node:crypto';
import { Buffer } from 'node:buffer';
import { passkeyApi } from './passkeys.mjs';
import { parentApi } from './parent.mjs';
import { courseRead, isCourseRead } from './courses.mjs';
import { practice, isPractice } from './course_practice.mjs';
import { examPaper, isExamPaper } from './exam_papers.mjs';
import { getPublished, listPublished } from '../catalog/repository.mjs';

const json = (data, status = 200) => Response.json(data, {status, headers: {
  'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff'
}});
const fail = (status, detail) => json({detail}, status);
const encode = x => Buffer.from(JSON.stringify(x)).toString('base64url');
const bytes = x => new TextEncoder().encode(x);
const now = () => Math.floor(Date.now() / 1000);
const iso = () => new Date().toISOString();
const text = (x, n = 128) => typeof x === 'string' && x.trim().length <= n ? x.trim() : '';
const id = x => text(x).toLowerCase();
const email = x => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(x);
const username = x => /^[a-z0-9][a-z0-9_.-]{2,31}$/.test(x) || email(x);
const validPassword = x => typeof x === 'string' && x.length >= 12 && bytes(x).length <= 256;
const key = (secret, uses) => crypto.subtle.importKey('raw', bytes(secret),
  {name:'HMAC',hash:'SHA-256'}, false, uses);
const hash = (password, salt) => new Promise((resolve,reject) =>
  pbkdf2(password, salt, 600_000, 32, 'sha256', (err, result) => err ? reject(err) : resolve(result)));
const saltFor = () => Buffer.from(crypto.getRandomValues(new Uint8Array(16))).toString('hex');
const profile = ({user_id, username, name, grade, role, track, subject, school, email}) =>
  ({user_id, username, name, grade, role, track, subject, school, email});
const people = 'user_id, username, name, grade, role, track, subject, school, email';

async function token(secret, user, amr) {
  const content = encode({alg:'HS256',typ:'JWT'})+'.'+encode({
    iss:'aiflow-d1', aud:'aiflow-app', sub:user.user_id, role:user.role, iat:now(), exp:now()+3600, ...(amr ? {amr} : {})
  });
  return content+'.'+Buffer.from(await crypto.subtle.sign('HMAC', await key(secret,['sign']), bytes(content))).toString('base64url');
}

async function claims(request, env) {
  const auth = request.headers.get('authorization') || '';
  if (auth.length > 1500) return null;
  const match = /^Bearer ([\w-]+)\.([\w-]+)\.([\w-]{43})$/i.exec(auth);
  if (!match) return null;
  const [,h,p,s] = match;
  try {
    if (JSON.parse(Buffer.from(h,'base64url')).alg !== 'HS256') return null;
    if (!await crypto.subtle.verify('HMAC', await key(env.D1_SESSION_SECRET,['verify']),
      Buffer.from(s,'base64url'), bytes(h+'.'+p))) return null;
    const out = JSON.parse(Buffer.from(p,'base64url'));
    if (out.iss !== 'aiflow-d1' || out.aud !== 'aiflow-app' || !Number.isInteger(out.exp) ||
        out.exp <= now() || typeof out.sub !== 'string' || !['student','teacher','admin'].includes(out.role)) return null;
    return out;
  } catch { return null; }
}

async function currentUser(request, env) {
  const c = await claims(request,env);
  if (!c) return null;
  const row = await env.APP_DB.prepare('SELECT '+people+' FROM users WHERE user_id = ?').bind(c.sub).first();
  return row?.role === c.role ? row : null;
}

async function body(request, max=4096) {
  if (!/^(application\/json)(?:\s*;|$)/i.test(request.headers.get('content-type') || '')) return null;
  const reader = request.body?.getReader();
  if (!reader) return null;
  let size = 0;
  const chunks = [];
  try {
    for (;;) {
      const {value,done} = await reader.read();
      if (done) break;
      size += value.length;
      if (size > max) { await reader.cancel(); return null; }
      chunks.push(value);
    }
    const obj = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    return obj && typeof obj === 'object' && !Array.isArray(obj) ? obj : null;
  } catch { return null; }
}

async function account(request, env, path) {
  const db = env.APP_DB;
  const isTeacher = path.includes('/teacher/');
  const isAdmin = path === '/admin/login';
  const register = path.endsWith('/register');
  // Preview is closed unless the operator explicitly enables writes for QA.
  if (register && env.D1_SIGNUP !== 'preview') return fail(403, '현재 가입을 받지 않습니다.');
  const b = await body(request);
  if (!b) return fail(400, '요청을 확인해 주세요.');
  const login = id(isTeacher ? b.email : b.username);
  if (!(isTeacher ? email(login) : username(login)) || !validPassword(b.password))
    return fail(register ? 400 : 401, register ? '아이디와 12자 이상 비밀번호를 확인해 주세요.' : '로그인 정보를 확인해 주세요.');
  const role = isAdmin ? 'admin' : isTeacher ? 'teacher' : 'student';
  const limiter = env.D1_AUTH_LIMITER;
  if (!limiter || typeof limiter.limit !== 'function') return fail(503, '인증 요청 제한이 설정되지 않았습니다.');
  const ip = request.headers.get('CF-Connecting-IP');
  if (!ip) return fail(503, '인증 요청을 확인할 수 없습니다.');
  // Use the Cloudflare-provided address, never X-Forwarded-For supplied by a client.
  const allowed = await limiter.limit({ key:'ip:'+ip });
  if (!allowed.success) return fail(429, '잠시 후 다시 시도해 주세요.');
  const loginDigest = await crypto.subtle.sign('HMAC', await key(env.D1_SESSION_SECRET,['sign']), bytes('limit:'+role+':'+login));
  const perLogin = await limiter.limit({key:'account:'+Buffer.from(loginDigest).toString('base64url')});
  if (!perLogin.success) return fail(429, '잠시 후 다시 시도해 주세요.');
  let u;
  if (register) {
    const name = text(b.name,80);
    const grade = isTeacher ? 'teacher' : text(b.grade,32);
    const e = isTeacher ? login : id(b.email);
    if (!name || !grade || (e && !email(e))) return fail(400, '이름, 학년, 이메일을 확인해 주세요.');
    const salt = saltFor();
    const passwordHash = (await hash(b.password, salt)).toString('hex');
    u = {user_id:crypto.randomUUID(),username:login,name,grade,role};
    const r = await db.prepare(
      'INSERT INTO users(user_id,username,name,grade,role,email,track,subject,school,salt,password_hash,created_at) '+
      'VALUES(?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(username) DO NOTHING'
    ).bind(u.user_id,login,name,grade,role,e||null,text(b.track)||null,text(b.subject)||null,
      text(b.school)||null,salt,passwordHash,iso()).run();
    if (!r.success) throw new Error('D1 write failed');
    if (r.meta.changes !== 1) return fail(409, '이미 사용 중인 아이디입니다.');
  } else {
    u = await db.prepare('SELECT '+people+', salt, password_hash FROM users WHERE username=? AND role=?').bind(login,role).first();
    const actual = await hash(b.password, u?.salt ?? '00000000000000000000000000000000');
    const expected = /^[a-f0-9]{64}$/.test(u?.password_hash ?? '') ? Buffer.from(u.password_hash,'hex') : Buffer.alloc(32);
    if (!timingSafeEqual(actual,expected) || !u) return fail(401, '로그인 정보를 확인해 주세요.');
  }
  return json({token:await token(env.D1_SESSION_SECRET,u,'pwd'),user_id:u.user_id,username:u.username,name:u.name,role:u.role},register?201:200);
}

async function personalStorage(request, env, user, path) {
  let raw;
  try { raw = decodeURIComponent(path.slice('/user/storage/'.length)); } catch { return fail(400,'잘못된 저장 키입니다.'); }
  const k = text(raw,200);
  if (!k || k !== raw || /[\x00-\x1f\x7f]/.test(k)) return fail(400,'잘못된 저장 키입니다.');
  const db = env.APP_DB;
  if (request.method === 'GET') {
    const row = await db.prepare('SELECT value FROM user_kv WHERE user_id=? AND key=?').bind(user.user_id,k).first();
    return json({value:row?.value ?? null});
  }
  if (request.method === 'PUT') {
    const p = await body(request, 300_000);
    if (typeof p?.value !== 'string' || bytes(p.value).length > 256_000) return fail(400,'저장할 값을 확인해 주세요.');
    const r = await db.prepare('INSERT INTO user_kv(user_id,key,value,updated_at) VALUES(?,?,?,?) '+
      'ON CONFLICT(user_id,key) DO UPDATE SET value=excluded.value,updated_at=excluded.updated_at')
      .bind(user.user_id,k,p.value,iso()).run();
    if (!r.success) throw new Error('D1 write failed');
    return json({status:'ok'});
  }
  if (request.method === 'DELETE') {
    const r = await db.prepare('DELETE FROM user_kv WHERE user_id=? AND key=?').bind(user.user_id,k).run();
    if (!r.success) throw new Error('D1 write failed');
    return json({status:'ok'});
  }
  return fail(405,'지원하지 않는 요청입니다.');
}

const adminHtml = `<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>AIFlow 관리</title><h1>AIFlow 관리</h1><form><label>아이디 <input name="username" autocomplete="username" required></label><br><label>비밀번호 <input name="password" type="password" autocomplete="current-password" required></label><br><button>로그인</button></form><output aria-live="polite"></output><script src="/backend/admin/ui.js" defer></script></html>`;
const adminJs = `const f=document.querySelector('form'),o=document.querySelector('output'); f.addEventListener('submit',async(e)=>{e.preventDefault();const body=JSON.stringify(Object.fromEntries(new FormData(f)));f.password.value='';o.textContent='확인 중…';try{const a=await fetch('/backend/admin/login',{method:'POST',headers:{'content-type':'application/json'},body});if(!a.ok)throw 0;const {token}=await a.json();const r=await fetch('/backend/admin/summary',{headers:{authorization:'Bearer '+token}});if(!r.ok)throw 0;const {published,drafts}=await r.json();o.textContent='공개 교재 '+published+'건 / 검토 중 '+drafts+'건';}catch{o.textContent='관리자 로그인을 확인해 주세요.';}});`;
const assetHeaders = {'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff',
  'Content-Security-Policy':"default-src 'none'; script-src 'self'; connect-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'"};

export async function d1Api(request, env) {
  const url = new URL(request.url), path = url.pathname.slice('/backend'.length);
  const method = request.method;
  if (!env.APP_DB) return fail(503,'D1 연결을 확인해 주세요.');
  try {
    if (path.startsWith('/parent/')) return await parentApi(request,env,path);
    if (path === '/health/ready' && method === 'GET') {
      await env.APP_DB.prepare('SELECT user_id FROM users LIMIT 0').first();
      return json({status:'preview_only', database:'d1', production_ready:false,
        supported:['auth','user-storage','catalog','admin-read-only']},503);
    }
    if (path === '/health/live' && method === 'GET') return json({status:'ok'});
    if (typeof env.D1_SESSION_SECRET !== 'string' || bytes(env.D1_SESSION_SECRET).length < 32)
      return fail(503,'세션 설정을 확인해 주세요.');
    if (['/auth/passkey/login/options','/auth/passkey/login/verify',
      '/auth/passkey/enroll/options','/auth/passkey/enroll/verify'].includes(path))
      return await passkeyApi(request,env,path,{currentUser,body,token,
        freshPassword:async(r,e)=>{
          const c=await claims(r,e);
          return c?.amr==='pwd' && Number.isInteger(c.iat) && now()>=c.iat && now()-c.iat<=300;
        }});
    if (['/auth/register','/auth/teacher/register','/auth/login','/auth/teacher/login','/admin/login'].includes(path))
      return method === 'POST' ? await account(request,env,path) : fail(405,'지원하지 않는 요청입니다.');
    if (path === '/admin' && method === 'GET') return new Response(adminHtml,{headers:{...assetHeaders,'Content-Type':'text/html; charset=utf-8'}});
    if (path === '/admin/ui.js' && method === 'GET') return new Response(adminJs,{headers:{...assetHeaders,'Content-Type':'text/javascript; charset=utf-8'}});
    if (path === '/auth/validate' && method === 'POST') {
      const b = await body(request);
      const fields = {name: x => !!text(x,80), username: x => username(id(x)), email: x => email(id(x)),
        password: validPassword, school:x => typeof x === 'string' && x.length <= 128};
      if (!b || !Object.hasOwn(fields,b.field)) return fail(400,'확인할 항목이 없습니다.');
      const valid = fields[b.field](b.value);
      return json({valid, reason:valid?null:'입력 형식을 확인해 주세요.'});
    }
    if (path === '/auth/username/check' && method === 'POST') {
      const b = await body(request);
      const login = id(b?.username);
      if (!username(login)) return json({available:false,reason:'아이디 형식을 확인해 주세요.'});
      if (env.D1_SIGNUP !== 'preview') return fail(403,'현재 가입을 받지 않습니다.');
      const ip = request.headers.get('CF-Connecting-IP');
      if (!ip || !env.D1_AUTH_LIMITER) return fail(503,'인증 요청 제한이 설정되지 않았습니다.');
      if (!(await env.D1_AUTH_LIMITER.limit({key:'check:'+ip})).success) return fail(429,'잠시 후 다시 시도해 주세요.');
      return json({available:!await env.APP_DB.prepare('SELECT 1 FROM users WHERE username=?').bind(login).first()});
    }
    if (env.D1_EXAM_PAPERS === 'preview' && isExamPaper(method,path)) {
      const user = await currentUser(request,env);
      return user ? await examPaper(request,env.APP_DB,user,path,body) : fail(401,'로그인이 필요합니다.');
    }
    if (env.D1_PRACTICE === 'preview' && isPractice(method,path)) {
      const user = await currentUser(request,env);
      return user ? await practice(request,env.APP_DB,user,path,body) : fail(401,'로그인이 필요합니다.');
    }
    if (env.D1_COURSES === 'preview' && isCourseRead(method,path)) {
      const user = await currentUser(request,env);
      return user ? await courseRead(request,env.APP_DB,user,path) : fail(401,'로그인이 필요합니다.');
    }
    if (!(path === '/auth/me' || path === '/admin/summary' || path.startsWith('/user/storage/') ||
          path === '/catalog' || path.startsWith('/catalog/'))) return fail(501,'이 기능은 D1으로 아직 이전되지 않았습니다.');
    const user = await currentUser(request,env);
    if (!user) return fail(401,'로그인이 필요합니다.');
    if (path === '/admin/summary') {
      if (user.role !== 'admin') return fail(403,'관리자만 접근할 수 있습니다.');
      if (method !== 'GET') return fail(405,'지원하지 않는 요청입니다.');
      const r = await env.APP_DB.prepare("SELECT count(*) FILTER (WHERE state='published') published, count(*) FILTER (WHERE state='draft') drafts FROM d1_catalog_content").first();
      return json(r);
    }
    if (path === '/auth/me') return method === 'GET' ? json(profile(user)) : fail(501,'프로필 변경 기능은 아직 이전되지 않았습니다.');
    if (path.startsWith('/user/storage/')) return await personalStorage(request,env,user,path);
    if (method !== 'GET') return fail(405,'지원하지 않는 요청입니다.');
    if (path === '/catalog') {
      const kind=url.searchParams.get('kind') || 'textbook', after=url.searchParams.get('after') || '';
      if (!['textbook','problem_book'].includes(kind) || (after && !/^[a-z0-9][a-z0-9_.:-]{0,119}$/.test(after))) return fail(400,'조회 조건을 확인해 주세요.');
      return json({items:await listPublished(env.APP_DB,{kind,after})});
    }
    const entry = await getPublished(env.APP_DB,path.slice('/catalog/'.length));
    return entry ? json(entry) : fail(404,'공개된 자료가 없습니다.');
  } catch {
    return fail(503,'D1 요청을 처리할 수 없습니다.');
  }
}
