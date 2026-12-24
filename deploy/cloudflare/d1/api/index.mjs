import {quotaRoute} from './ai_quota.mjs';
import { isModalRoute, infer, canInfer } from './modal.mjs';
import { isResource, resource } from './teacher_resources.mjs';
import {drills} from './drills.mjs';
import {restored,restore} from './restore.mjs';
import {dashboard,dashboardPath} from './dashboard.mjs';
import {classroom} from './classroom.mjs';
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

const signupOpen = env => env.D1_SIGNUP === (env.D1_STAGE==='production'?'enabled':'preview');
async function account(request, env, path) {
  const db = env.APP_DB;
  const isTeacher = path.includes('/teacher/');
  const isAdmin = path === '/admin/login' || path === '/admin/setup';
  const register = path.endsWith('/register');
  // Preview is closed unless the operator explicitly enables writes for QA.
  if (register && !signupOpen(env)) return fail(403, '현재 가입을 받지 않습니다.');
  const b = await body(request);
  if (!b) return fail(400, '요청을 확인해 주세요.');
  const login = id(isTeacher ? b.email : b.username);
  // The isolated local test harness also exercises the historical password format.
  const derived = !!env.D1_PASSWORD_PEPPER;
  if ((derived && env.D1_PASSWORD_PEPPER.length < 32) || (!derived && env.D1_STAGE === 'production'))
    return fail(503,'인증 설정을 확인해 주세요.');
  const valid = derived ? typeof b.credential_v1 === 'string' && /^[a-zA-Z0-9_-]{43}$/.test(b.credential_v1)
    : validPassword(b.password);
  if (!(isTeacher ? email(login) : username(login)) || !valid)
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
  // The client runs PBKDF2-SHA256 (600k). Never store the reusable credential.
  const verifier = async salt => derived
    ? Buffer.from(await crypto.subtle.sign('HMAC',await key(env.D1_PASSWORD_PEPPER,['sign']),
        bytes(JSON.stringify(['v1',login,salt,b.credential_v1]))))
    : hash(b.password,salt);
  if (path === '/admin/setup') {
    if (!derived || typeof b.code !== 'string' || !/^[a-zA-Z0-9_-]{43}$/.test(b.code))
      return fail(403,'설정 코드를 확인하세요.');
    const digest = Buffer.from(await crypto.subtle.digest('SHA-256',bytes(b.code))).toString('hex');
    const salt = saltFor();
    const result = await db.prepare(`UPDATE users SET password_hash=?,salt=?,status=''
      WHERE username=? AND role='admin' AND password_hash='!' AND status LIKE 'setup:%'
      AND substr(status,17,1)=':' AND substr(status,18)=?
      AND CAST(substr(status,7,10) AS INTEGER)>unixepoch() RETURNING user_id`)
      .bind((await verifier(salt)).toString('hex'),salt,login,digest).first();
    return result ? json({activated:true}) : fail(403,'설정 코드 또는 유효 시간을 확인하세요.');
  }
  let u;
  if (register) {
    const name = text(b.name,80);
    const grade = isTeacher ? 'teacher' : text(b.grade,32);
    const e = isTeacher ? login : id(b.email);
    if (!name || !grade || (e && !email(e))) return fail(400, '이름, 학년, 이메일을 확인해 주세요.');
    const salt = saltFor();
    const passwordHash = (await verifier(salt)).toString('hex');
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
    const actual = await verifier(u?.salt ?? '00000000000000000000000000000000');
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

const adminHtml = `<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>AIFlow 관리</title><link rel="stylesheet" href="/parent/styles.css">
<header><a href="/">AIFlow</a><span>관리자 노트</span></header>
<main><div class="cover"><div class="folio">ADMIN  /  01</div><h1>AIFlow 관리</h1><p>가정 연결과 전체 공지를 관리합니다.</p></div><div class="entry">
<form id="login"><label>아이디 <input name="username" autocomplete="username" required></label><br>
<label>비밀번호 <input name="password" type="password" autocomplete="current-password" required></label><br><button>로그인</button></form>
<details id="first"><summary>최초 관리자 비밀번호 설정</summary>
<form id="setup">
<p><label>관리자 아이디 <input name="username" autocomplete="username" required></label></p>
<p><label>일회용 코드 <input name="code" type="password" autocomplete="off" required></label></p>
<p><label>새 비밀번호 (12자 이상) <input name="password" type="password" autocomplete="new-password" minlength="12" required></label></p>
<p><label>비밀번호 확인 <input name="confirm" type="password" autocomplete="new-password" required></label></p>
<button>비밀번호 설정</button></form></details>
<output id="status" aria-live="polite"></output>
</div><section id="panel" hidden>
<nav aria-label="관리 작업"><button id="familiesTab" aria-pressed="true">가정 관리</button><button id="noticesTab" aria-pressed="false">전체 공지</button><button id="logout">로그아웃</button></nav>
<div id="familiesPane" class="columns"><section><h2>보호자 연결 관리</h2>
<form id="approval">
<p><label>학생 아이디 <input name="username" required></label></p>
<p><label>기존 가정 ID (새 가정은 비워 두세요) <input name="parent" maxlength="36"></label></p>
<p><label>자녀 번호 <input name="number" type="number" min="1" max="99" value="1" required></label></p>
<p><label><input type="checkbox" required> 보호자 신원과 해당 학생의 법적 보호 관계를 직접 확인했습니다.</label></p>
<button>연결 승인</button></form>
<p id="family"></p></section><section><h2>접속 코드와 연결 해제</h2><p><label>연결 ID <input id="link" size="36" maxlength="36"></label></p>
<button id="issue">신원 확인 후 1시간 코드 발급</button> <button id="revoke">연결 해제</button>
</section></div><p><output id="result" aria-live="polite"></output></p><section id="noticesPane" hidden><h2>전체 공지</h2><form id="notice">
<p><label>제목 <input name="title" maxlength="160" required></label></p>
<p><label>본문 <textarea name="content" rows="5" maxlength="4000" required></textarea></label></p>
<button>같은 제목으로 저장</button></form><ul id="feed"></ul></section></section>
</main><script src="/backend/admin/ui.js" defer></script></html>`;
const adminJs = `
const el=id=>document.getElementById(id);
let token='',busy=false;
for(const pane of ['families','notices']) el(pane+'Tab').onclick=()=>{
 if(busy)return;
 for(const id of ['families','notices']){
  el(id+'Pane').hidden=id!==pane;
  el(id+'Tab').setAttribute('aria-pressed',String(id===pane));
 }
 el('result').textContent='';
};
async function api(path,data){
 const r=await fetch('/backend/admin/'+path,{method:data?'POST':'GET',cache:'no-store',redirect:'error',
 headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:data?JSON.stringify(data):undefined});
 if(!r.ok)throw Error('요청을 처리할 수 없습니다. 권한과 입력값을 확인하세요.');
 return r.json();
}
function handle(id,event,run){
 el(id).addEventListener(event,async e=>{
 e.preventDefault();if(busy)return;busy=true;
 const out=el(token?'result':'status');out.textContent='';
 try{await run();}catch{out.textContent='요청이 실패했습니다. 계정과 입력값을 확인하세요.';}finally{busy=false;}
 });
}
async function derive(input){
 if (USE_CLIENT_KDF) {
  const enc=new TextEncoder();
  const k=await crypto.subtle.importKey('raw',enc.encode(input.password),'PBKDF2',false,['deriveBits']);
  delete input.password;
  const salt=enc.encode('aiflow:v1:'+input.username.trim().toLowerCase());
  const bits=await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt,iterations:600000},k,256);
  input.credential_v1=btoa(String.fromCharCode(...new Uint8Array(bits))).replaceAll('+','-').replaceAll('/','_').replaceAll('=','');
 }
}
handle('setup','submit',async()=>{
 const input=Object.fromEntries(new FormData(el('setup')));
 if(input.password!==input.confirm||input.password.length<12||new TextEncoder().encode(input.password).length>256)
   return el('status').textContent='비밀번호 길이와 확인 입력을 확인하세요.';
 delete input.confirm;
 input.code=input.code.trim();
 el('setup').reset();
 await derive(input);
 await api('setup',input);
 el('first').open=false;
 el('status').textContent='설정이 완료됐습니다. 새 비밀번호로 로그인하세요.';
});
handle('login','submit',async()=>{
 const input=Object.fromEntries(new FormData(el('login')));el('login').reset();
 await derive(input);
 const account=await api('login',input);
 el('first').hidden=true;
 token=account.token;
 const counts=await api('summary');
 el('status').textContent='공개 교재 '+counts.published+'건 / 검토 중 '+counts.drafts+'건';
 el('login').hidden=true;el('panel').hidden=false;
 notices().catch(()=>{el('feed').textContent='공지를 불러오지 못했습니다.';});
});
async function notices(method='GET',title='',content=''){
 const target='/backend/account/system-notices'+(method==='DELETE'?'?title='+encodeURIComponent(title):'');
 const plain=document.createElement('div');
 plain.textContent=content;
 const response=await fetch(target,{method,headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
 body:method==='PUT'?JSON.stringify({title,content_html:'<p>'+plain.innerHTML.replaceAll(String.fromCharCode(10),'<br>')+'</p>'}):undefined});
 if(!response.ok)throw Error();
 if(method!=='GET')return notices();
 el('feed').replaceChildren();
 for(const n of (await response.json()).data.items){
  const li=document.createElement('li'),button=document.createElement('button');
  li.textContent=n.title+' ';
  button.textContent='삭제';
  button.onclick=async()=>{if(confirm(n.title+' 공지를 삭제할까요?'))try{await notices('DELETE',n.title);}catch{el('result').textContent='삭제하지 못했습니다.';}};
  li.append(button);el('feed').append(li);
 }
}
handle('notice','submit',async()=>{
 const f=el('notice');
 await notices('PUT',f.elements.title.value.trim(),f.elements.content.value.trim());
 f.reset();
 el('result').textContent='공지를 저장했습니다.';
});
handle('approval','submit',async()=>{
 const data=Object.fromEntries(new FormData(el('approval')));
 const link=await api('guardians/approve',{username:data.username,parent_id:data.parent.trim()||undefined,number:Number(data.number),relationship_verified:true});
 el('family').textContent='가정 ID '+link.parent_id;
 el('link').value=link.link_id;el('approval').reset();
 el('result').textContent='승인했습니다. 재발급과 해제에 필요한 연결 ID를 안전하게 보관하세요.';
});
handle('issue','click',async()=>{
 if(!confirm('이 연결의 보호자 신원을 확인했나요? 기존 가정 코드는 즉시 만료됩니다.'))return;
 const r=await api('guardians/issue',{link_id:el('link').value.trim(),identity_verified:true});
 el('result').textContent=r.code;
 setTimeout(()=>{if(el('result').textContent===r.code)el('result').textContent='';},60000);
});
handle('revoke','click',async()=>{
 if(!confirm('연결을 해제하고 해당 가정의 코드를 무효화할까요?'))return;
 await api('guardians/revoke',{link_id:el('link').value.trim()});
 el('result').textContent='연결을 해제했습니다.';el('link').value='';
});
el('logout').onclick=()=>location.reload();
window.addEventListener('pagehide',()=>{token='';el('result').textContent='';el('panel').hidden=true;});
`;
const assetHeaders = {'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff',
  'Content-Security-Policy':"default-src 'none'; style-src 'self'; script-src 'self'; connect-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'"};

export async function d1Api(request, env) {
  const url = new URL(request.url), path = url.pathname.slice('/backend'.length);
  const method = request.method;
  if (!env.APP_DB) return fail(503,'D1 연결을 확인해 주세요.');
  try {
    const live=env.D1_STAGE==='production';
    if (path.startsWith('/parent/')) return await parentApi(request,env,path);
    if (path === '/health/ready' && method === 'GET') {
      await env.APP_DB.prepare('SELECT user_id FROM users LIMIT 0').first();
      if(live){
        const result=await env.APP_DB.prepare(`SELECT count(*) AS n FROM sqlite_schema WHERE type='table' AND name IN
          ('users','course_v2','problem_payload','d1_exam_paper','d1_assignment','d1_guardian_event','d1_manual_item','d1_parent_link','d1_parent_session',
           'd1_course_attempt','d1_course_answer','d1_course_completion','d1_course_enrollment')`).first();
        if(result.n!==13)return fail(503,'스키마를 확인해 주세요.');
        return json({ready:true,database:'d1',ai:canInfer(env)});
      }
      return json({status:'preview_only', database:'d1', production_ready:false,
        supported:['auth','user-storage','catalog','admin-read-only']},503);
    }
    if (path === '/health/live' && method === 'GET') return json({status:'ok'});
    if (typeof env.D1_SESSION_SECRET !== 'string' || bytes(env.D1_SESSION_SECRET).length < 32)
      return fail(503,'세션 설정을 확인해 주세요.');
    if (path.startsWith('/ai/')) return await quotaRoute(request,env,
      path==='/ai/rewards/applixir'?null:await currentUser(request,env),path,canInfer(env));
    if (isModalRoute(path)) return await infer(request,env,await currentUser(request,env),path,body);
    if (['/auth/passkey/login/options','/auth/passkey/login/verify',
      '/auth/passkey/enroll/options','/auth/passkey/enroll/verify'].includes(path))
      return await passkeyApi(request,env,path,{currentUser,body,token,
        freshPassword:async(r,e)=>{
          const c=await claims(r,e);
          return c?.amr==='pwd' && Number.isInteger(c.iat) && now()>=c.iat && now()-c.iat<=300;
        }});
    if (['/auth/register','/auth/teacher/register','/auth/login','/auth/teacher/login','/admin/login','/admin/setup'].includes(path))
      return method === 'POST' ? await account(request,env,path) : fail(405,'지원하지 않는 요청입니다.');
    if (path === '/admin' && method === 'GET') return new Response(adminHtml,{headers:{...assetHeaders,'Content-Type':'text/html; charset=utf-8'}});
    if (path === '/admin/ui.js' && method === 'GET') return new Response(adminJs.replace("USE_CLIENT_KDF",String(!!env.D1_PASSWORD_PEPPER)),{headers:{...assetHeaders,'Content-Type':'text/javascript; charset=utf-8'}});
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
      if (!signupOpen(env)) return fail(403,'현재 가입을 받지 않습니다.');
      const ip = request.headers.get('CF-Connecting-IP');
      if (!ip || !env.D1_AUTH_LIMITER) return fail(503,'인증 요청 제한이 설정되지 않았습니다.');
      if (!(await env.D1_AUTH_LIMITER.limit({key:'check:'+ip})).success) return fail(429,'잠시 후 다시 시도해 주세요.');
      return json({available:!await env.APP_DB.prepare('SELECT 1 FROM users WHERE username=?').bind(login).first()});
    }
    const assigned=env.D1_CLASSROOM==='enabled';
    if (assigned && isResource(path)) {
      const user = await currentUser(request, env);
      return user ? await resource(request, env.APP_DB, user, path, {body, json, fail}) : fail(401,'로그인이 필요합니다.');
    }
    if (assigned && path==='/student/drills') return await drills(request,env.APP_DB,await currentUser(request,env),body,json,fail);
    if (env.D1_DASHBOARD==='enabled' && method==='GET' && path==='/courses') {
      const user=await currentUser(request,env);
      if(!user)return fail(401,'로그인이 필요합니다.');
      const response=await courseRead(request,env.APP_DB,user,'/courses/v2',assigned);
      if(!response.ok)return response;
      const {data}=await response.json();
      return json({items:Array.isArray(data)?data:data.items});
    }
    if (env.D1_DASHBOARD==='enabled' && restored(path)) return await restore(request,env.APP_DB,await currentUser(request,env),path,body);
    if (env.D1_DASHBOARD==='enabled' && dashboardPath(path)) return await dashboard(request,env,await currentUser(request,env),path,body);
    if (assigned && (path==='/assignments'||path.startsWith('/admin/guardians/')||
        path==='/exam-editor/problems/manual'||path==='/exam-editor/problems/search'||path.endsWith('/deploy')||
        (method==='GET' && path==='/exam-editor/papers'))) {
      const user=await currentUser(request,env);
      if(path.startsWith('/admin/guardians/')&&user?.role==='admin'){
        const c=await claims(request,env);
        if(c?.amr!=='pwd'||!Number.isInteger(c.iat)||now()-c.iat>300||c.iat>now())
          return fail(401,'관리자로 다시 로그인해 주세요.');
      }
      return user ? await classroom(request,env,user,path,body) : fail(401,'로그인이 필요합니다.');
    }
    if ((live || env.D1_EXAM_PAPERS === 'preview') && isExamPaper(method,path)) {
      const user = await currentUser(request,env);
      return user ? await examPaper(request,env.APP_DB,user,path,body,assigned) : fail(401,'로그인이 필요합니다.');
    }
    if ((live || env.D1_PRACTICE === 'preview') && isPractice(method,path)) {
      const user = await currentUser(request,env);
      return user ? await practice(request,env.APP_DB,user,path,body,assigned,env.D1_DASHBOARD==='enabled') : fail(401,'로그인이 필요합니다.');
    }
    if ((live || env.D1_COURSES === 'preview') && isCourseRead(method,path)) {
      const user = await currentUser(request,env);
      return user ? await courseRead(request,env.APP_DB,user,path,assigned) : fail(401,'로그인이 필요합니다.');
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
    if (path === '/auth/me' && method==='PUT'){
      if(user.role==='admin'||user.username==='admin')return fail(403,'보호된 계정입니다.');
      const data=await body(request);
      if(!data || data.password || (data.username && data.username!==user.username) || (data.email && data.email!==user.email))
        return fail(400,'아이디와 로그인 정보는 별도 인증이 필요합니다.');
      const fields=['name','grade','school','subject','track'];
      const values=fields.map(f=>data[f]===undefined?user[f]:text(data[f],80));
      if(!values[0]||!values[1])return fail(400,'이름과 학년을 확인하세요.');
      const row=await env.APP_DB.prepare('UPDATE users SET name=?,grade=?,school=?,subject=?,track=? WHERE user_id=? RETURNING '+people).bind(...values,user.user_id).first();
      return json(profile(row));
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
