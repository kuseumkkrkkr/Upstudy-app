import {test} from 'node:test';
import assert from 'node:assert/strict';
import {pbkdf2Sync,createHmac} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import worker from '../deploy/cloudflare/d1/api/worker.mjs';
import {writeDraft,publishReviewed} from '../deploy/cloudflare/d1/catalog/repository.mjs';

const schema=readFileSync(new URL('../deploy/d1/migrations/0001_baseline.sql',import.meta.url),'utf8');
const catalogSchema=readFileSync(new URL('../deploy/cloudflare/d1/catalog/0001_catalog.sql',import.meta.url),'utf8');
const password='D1-fixture-only-2026';
function make(t) {
  const db=new DatabaseSync(':memory:');
  db.exec(schema); db.exec(catalogSchema);
  db.exec(readFileSync(new URL('../deploy/cloudflare/d1/api/0010_ai_slots.sql',import.meta.url),'utf8'));
  t.after(()=>db.close());
  const env={ D1_STAGE:'preview',D1_SIGNUP:'preview',D1_SESSION_SECRET:'synthetic-only-test-secret-123456789abc',
    D1_AUTH_LIMITER:{limit:async()=>({success:true})},
    APP_DB:{prepare:(sql)=>{
      const bind=(...params)=>{
        const stmt=db.prepare(sql);
        return {first:async()=>stmt.get(...params) ?? null,
          run:async()=>({success:true,meta:{changes:stmt.run(...params).changes}}),
          all:async()=>({success:true,results:stmt.all(...params)})};
      };
      return {...bind(),bind};
    }}};
  async function call(path,{method='GET',data,token}={}) {
    const headers={'CF-Connecting-IP':'192.0.2.10'};
    if(data !== undefined) headers['Content-Type']='application/json';
    if(token) headers.Authorization='Bearer '+token;
    return worker.fetch(new Request('https://example.test/backend'+path,{method,headers,
      ...(data === undefined ? {} : {body:JSON.stringify(data)})}),env);
  }
  return {db,env,call};
}
async function post(call,path,data,status) {
  const r=await call(path,{method:'POST',data});
  assert.equal(r.status,status);
  return r.json();
}
const student=(username='student.one')=>({username,password,name:'학생 예시',grade:'고1',role:'admin'});

test('D1 readiness never advertises production; preview flag is required',async t=>{
  const {call,env}=make(t);
  const r=await call('/health/ready');
  assert.equal(r.status,503);
  assert.deepEqual((await r.json()).database,'d1');
  env.D1_STAGE='';
  assert.equal((await call('/auth/register',{method:'POST',data:student()})).status,503);
});

test('student and teacher registrations and logins retain the independent app contracts',async t=>{
  const {call}=make(t);
  const s=await post(call,'/auth/register',student(),201);
  const teacher={email:'Teacher@example.test',password,name:'교사 예시',role:'admin'};
  await post(call,'/auth/teacher/register',teacher,201);
  assert.equal((await post(call,'/auth/teacher/login',teacher,200)).role,'teacher');
  assert.equal((await post(call,'/auth/login',student(),200)).role,'student');
  assert.ok(s.user_id);
  assert.equal((await (await call('/auth/me',{token:s.token})).json()).role,'student');
  await post(call,'/auth/teacher/login',{email:'student.one@example.test',password},401);
  await post(call,'/auth/login',{username:'teacher@example.test',password},401);
  await post(call,'/auth/register',student(),409);
  await post(call,'/auth/login',{...student(),password:'D1-wrong-password-2026'},401);
});

test('auth fails closed without a secret or a usable throttle; registration is opt-in',async t=>{
  const {call,env}=make(t);
  env.D1_SIGNUP='';
  await post(call,'/auth/register',student(),403);
  env.D1_SIGNUP='preview';
  env.D1_AUTH_LIMITER={limit:async()=>({success:false})};
  await post(call,'/auth/register',student(),429);
  env.D1_AUTH_LIMITER=undefined;
  await post(call,'/auth/login',student(),503);
  env.D1_SESSION_SECRET='';
  await post(call,'/auth/login',student(),503);
});

test('per-user storage never returns or deletes a different user’s data',async t=>{
  const {call}=make(t);
  const a=await post(call,'/auth/register',student(),201);
  const b=await post(call,'/auth/register',student('student.two'),201);
  const path='/user/storage/'+encodeURIComponent('교재/학습 이력');
  assert.equal((await call(path,{method:'PUT',token:a.token,data:{value:'내 기록'}})).status,200);
  assert.deepEqual(await (await call(path,{token:b.token})).json(),{value:null});
  assert.equal((await call(path,{method:'DELETE',token:b.token})).status,200);
  assert.deepEqual(await (await call(path,{token:a.token})).json(),{value:'내 기록'});
  assert.equal((await call(path)).status,401);
});

test('admin page loads but data rejects regular accounts and rechecks current role',async t=>{
  const {call,db}=make(t);
  const a=await post(call,'/auth/register',student(),201);
  assert.equal((await call('/admin')).status,200);
  assert.equal((await call('/admin/summary')).status,401);
  assert.equal((await call('/admin/summary',{token:a.token})).status,403);
  const salt='a'.repeat(32);
  db.prepare('INSERT INTO users(user_id,username,name,grade,role,password_hash,salt,created_at) VALUES(?,?,?,?,?,?,?,?)')
    .run('admin-fixture','admin.fixture','관리자','admin','admin',pbkdf2Sync(password,salt,600000,32,'sha256').toString('hex'),salt,new Date().toISOString());
  const admin=await post(call,'/admin/login',{username:'admin.fixture',password},200);
  assert.deepEqual(await (await call('/admin/summary',{token:admin.token})).json(),{published:0,drafts:0});
  db.prepare("UPDATE users SET role='teacher' WHERE user_id=?").run('admin-fixture');
  assert.equal((await call('/admin/summary',{token:admin.token})).status,401);
});

test('catalog hides drafts, exposes exact published chapters and rejects invalid tokens',async t=>{
  const {call,env}=make(t);
  const a=await post(call,'/auth/register',student(),201);
  const draft=await writeDraft(env.APP_DB,{id:'book.fixture',kind:'textbook',
    payload:{title:'수학 교재',chapters:[{pages:[{activity:{type:'quiz'}}]}]}});
  const path='/catalog/book.fixture';
  assert.equal((await call(path,{token:a.token})).status,404);
  assert.equal(await publishReviewed(env.APP_DB,draft.id,draft.sourceHash),true);
  assert.equal((await call(path)).status,401);
  assert.equal((await call(path,{token:a.token+'.extra'})).status,401);
  const [h,p]=a.token.split('.');
  const expired=Buffer.from(JSON.stringify({...JSON.parse(Buffer.from(p,'base64url')),exp:1})).toString('base64url');
  const forged=h+'.'+expired;
  const signed=forged+'.'+createHmac('sha256',env.D1_SESSION_SECRET).update(forged).digest('base64url');
  assert.equal((await call(path,{token:signed})).status,401);
  assert.equal((await (await call(path,{token:a.token})).json()).payload.chapters[0].pages[0].activity.type,'quiz');
  assert.equal((await call('/future-parent/anything',{token:a.token})).status,501);
});

test('web KDF credential requires the independent Worker secret and a matching login',async t=>{
  const {call,env,db}=make(t);
  env.D1_PASSWORD_PEPPER='preview-only'.repeat(4);
  const {username,name,grade}=student();
  const credential_v1=pbkdf2Sync(password,'aiflow:v1:'+username,600000,32,'sha256').toString('base64url');
  await post(call,'/auth/register',student(),400);
  await post(call,'/auth/register',{username,name,grade,credential_v1},201);
  await post(call,'/auth/login',{username,credential_v1},200);
  const {password_hash,salt}=db.prepare('SELECT password_hash,salt FROM users').get();
  assert.equal(password_hash,createHmac('sha256',env.D1_PASSWORD_PEPPER)
    .update(JSON.stringify(['v1',username,salt,credential_v1])).digest('hex'));
  await post(call,'/auth/login',{username,credential_v1:'a'.repeat(43)},401);
  env.D1_PASSWORD_PEPPER='other-preview-only'.repeat(3);
  await post(call,'/auth/login',{username,credential_v1},401);
});

test('pre-provisioned admin must activate once before sign-in',async t=>{
  const {call,env,db}=make(t);
  env.D1_PASSWORD_PEPPER='preview-only'.repeat(4);
  const username='bootstrap.test';
  const code='Z'.repeat(43);
  const digest=Buffer.from(await crypto.subtle.digest('SHA-256',Buffer.from(code))).toString('hex');
  const credential_v1=pbkdf2Sync(password,'aiflow:v1:'+username,600000,32,'sha256').toString('base64url');
  db.prepare("INSERT INTO users(user_id,username,name,grade,role,password_hash,salt,status,created_at) VALUES('a',?,'관리자','admin','admin','!','test',?,datetime('now'))")
    .run(username,'setup:1000000000:'+digest);
  await post(call,'/admin/setup',{username,code,credential_v1},403);
  db.prepare("UPDATE users SET status=? WHERE user_id='a'").run('setup:'+(Math.floor(Date.now()/1000)+60)+':'+digest);
  await post(call,'/admin/login',{username,credential_v1},401);
  await post(call,'/admin/setup',{username,code:'A'.repeat(43),credential_v1},403);
  await post(call,'/admin/setup',{username,code,credential_v1},200);
  await post(call,'/admin/setup',{username,code,credential_v1},403);
  assert.equal((await post(call,'/admin/login',{username,credential_v1},200)).role,'admin');
  assert.equal(db.prepare("SELECT status FROM users WHERE user_id='a'").get().status,'');
});

test('optional drills have atomic student allowances independent of course access',async t=>{
  const {db,call,env}=make(t);
  env.D1_CLASSROOM='enabled';
  db.exec(readFileSync(new URL('../deploy/cloudflare/d1/api/0009_drills.sql',import.meta.url),'utf8'));
  const unit='lab-v1-quad', path='/student/drills';
  db.prepare("INSERT INTO d1_catalog_content(content_id,kind,title,state,source_hash,payload) VALUES (?,'problem_book','수학','published',?,?)")
    .run('problem_book:'+unit,'a'.repeat(64),JSON.stringify({items:[1,2,3,4,5,6]}));
  assert.equal((await call(path)).status,401);
  const {token,user_id}=await post(call,'/auth/register',student(),201);
  const use=()=>call(path,{token,method:'POST',data:{unit,limit:999}});
  const status=async()=> (await call(path,{token})).json();
  assert.equal((await status()).remaining,3);
  assert.equal((await call(path,{token,method:'POST',data:{unit:'lab-v1-absent'}})).status,404);
  const results=await Promise.all(Array.from({length:5},use));
  assert.deepEqual(results.map(r=>r.status).sort(),[200,200,200,429,429]);
  const set=await results.find(r=>r.ok).json();
  assert.equal(new Set(set.indices).size,3);
  assert.equal((await status()).remaining,0);
  db.prepare("INSERT INTO academy_group_member(member_id,group_id,user_id) VALUES ('m','g',?)").run(user_id);
  assert.equal((await status()).remaining,7);
  assert.equal((await use()).status,200);
  db.exec("UPDATE academy_group_member SET status='inactive'");
  assert.equal((await use()).status,429);
  db.exec("UPDATE d1_drill_usage SET day='2020-01-01'");
  assert.equal((await (await use()).json()).remaining,2);
});

test('Modal is opt-in, scoped to the signed-in role and never sends credentials or student records',async t=>{
  const {call,env}=make(t);
  const s=await post(call,'/auth/register',student(),201);
  const teacher=await post(call,'/auth/teacher/register',{email:'draft.teacher@example.org',password,name:'선생님'},201);
  const data={user_message:'미분이란?',flow:'PRIVATE',include_user_data:true,model:'untrusted',user_id:'someone'};
  const chat='/serverchat/message', paper='/exam-editor/problems/draft', quiz='/ox_quiz/generate';
  const send=(path,token,request=data)=>call(path,{method:'POST',token,data:request});
  assert.equal((await send(chat)).status,401);
  assert.equal((await send(chat,s.token)).status,503);
  Object.assign(env,{AIFLOW_MODAL:'enabled',MODAL_KEY:'test-key-123456',MODAL_SECRET:'test-secret-123456',MODAL_ENDPOINT:'https://malicious.invalid'});
  assert.equal((await send(chat,s.token)).status,503);
  env.MODAL_ENDPOINT='https://cw20208021-aiflow--aiflow-glimmer-api.us-east.modal.run';
  const calls=[];
  let content='순간 변화율입니다.',status=200;
  t.mock.method(globalThis,'fetch',async(url,init)=>{
    calls.push({url,init});
    return Response.json({model:'Muse-Glimmer-1.5-30B-INT4-Q4_K',choices:[{message:{content}}]},{status});
  });
  assert.equal((await send(paper,s.token)).status,403);
  assert.equal((await send(chat,teacher.token)).status,403);
  assert.equal((await send(chat,s.token,{user_message:'x'.repeat(251)})).status,400);
  const hint=await (await send(chat,s.token,{user_message:'이차방정식 x²-5x+6=0을 풀 때 첫 단계만 힌트로 설명해 줘.'})).json();
  assert.match(hint.assistant_message,/합이 -5이고 곱이 6/);
  assert.equal((await send(quiz,s.token,{tags:['가','나','다'],per_tag:2})).status,400);
  assert.equal(calls.length,0);
  assert.equal((await (await send(chat,s.token)).json()).assistant_message,content);
  const {url,init}=calls[0];
  assert.equal(url,env.MODAL_ENDPOINT+'/v1/chat/completions');
  assert.equal(init.redirect,'manual');
  assert.doesNotThrow(()=>new Request(url,init));
  assert.equal(init.headers['Modal-Key'],env.MODAL_KEY);
  assert.ok(!JSON.stringify(init).includes(s.token));
  assert.doesNotMatch(init.body,/PRIVATE|untrusted|someone|student\.one/);
  assert.equal((await send(paper,teacher.token,{topic:'지수'})).status,503);
  content=JSON.stringify({text:'2²은?',answer:2,options:['2','3','4','5','6'],reason:'2×2=4'});
  assert.equal((await (await send(paper,teacher.token,{topic:'지수'})).json()).answer,2);
  content=JSON.stringify({questions:[{tag:'지수',question:'2²=4',answer:true}]});
  assert.equal((await send(quiz,s.token,{tags:['지수'],per_tag:1})).status,200);
  status=429;
  assert.equal((await send(chat,s.token)).status,429);
  assert.equal(calls.length,4);
});

test('factoring hints keep signs and reject unrelated or non-integral questions',async()=>{
  const {factorHint} = await import('../deploy/cloudflare/d1/api/modal.mjs');
  assert.match(factorHint('x^2+x-6=0 인수분해').assistant_message,/합이 1이고 곱이 -6/);
  for(const q of ['2x²-5x+6=0 힌트','x²-x-1=0 힌트','x²+2x+1=0 근의 공식 힌트','x²+2x+1=0 이 맞아?','x²+2x+1=0 또는 x²+2x+3=0 힌트']) assert.equal(factorHint(q),null);
});
