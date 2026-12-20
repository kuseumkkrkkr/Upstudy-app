import assert from 'node:assert/strict';
import test from 'node:test';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import worker from '../deploy/cloudflare/d1/api/worker.mjs';
const ddl = name=>readFileSync(new URL('../deploy/'+name,import.meta.url),'utf8');
const code = ()=> 'aifp_'+randomBytes(32).toString('base64url');
function fixture() {
  const sql = new DatabaseSync(':memory:');
  for (const file of ['d1/migrations/0001_baseline.sql','cloudflare/d1/api/0003_course_attempts.sql','cloudflare/d1/api/0004_parent_read_only.sql']) sql.exec(ddl(file));
  const run = (query,...args)=>sql.prepare(query).run(...args);
  const a=code(), b=code(), expired=code(), revoked=code(), empty=code(), future=code();
  const x=randomUUID(), y=randomUUID(), z=randomUUID();
  for (const student of ['s1','s2','s3']) run("INSERT INTO users(user_id,username,name,email,grade,password_hash,salt,created_at) VALUES(?,?,?,'PRIVATE_EMAIL','PRIVATE_GRADE','test','test','test')",student,student,'PRIVATE_NAME');
  for(const [token,parent,start,end,rev] of [[a,'pa',-10,120,null],[b,'pb',-10,120,null],[expired,'pa',-3600,-1,null],[revoked,'pa',-10,120,1],[empty,'p0',-10,120,null],[future,'pa',90,120,null]])
    run('INSERT INTO d1_parent_session VALUES(?,?,unixepoch()+?,unixepoch()+?,?)',createHash('sha256').update(token).digest('hex'),parent,start,end,rev);
  run("INSERT INTO d1_parent_link VALUES (?,'pa','s1',1,unixepoch()-1,NULL)",x);
  run("INSERT INTO d1_parent_link VALUES (?,'pb','s2',1,unixepoch()-1,NULL)",y);
  run("INSERT INTO d1_parent_link VALUES (?,'pa','s3',2,unixepoch()-1,unixepoch())",z);
  sql.exec(`
    INSERT INTO course_v2(id,title,is_demo,modules_json) VALUES ('c1','수학',0,'[{"id":"m1"},{"id":"m2"}]'),('c2','데모 비공개',1,'[{"id":"m1"}]');
    INSERT INTO d1_course_completion(user_id,course_id,module_id,manifest,pass_rate)
      VALUES ('s1','c1','m1','[]',80),('s1','c1','m2','[]',80),('s2','c1','removed-module','[]',80),('s2','c1','m1','[]',80),('s1','c2','m1','[]',80);
    INSERT INTO academy_group_member(member_id,group_id,user_id,status,removed_at)
      VALUES ('g1s1','g1','s1','active',NULL),('g1s2','g1','s2','active',NULL),('g2s1','g2','s1','inactive','yesterday');
    INSERT INTO group_assignment(assignment_id,group_id,sender_user_id,kind,ref_id,title,message)
      VALUES ('a1','g1','t1','course','c1','수학 과제','PRIVATE_MESSAGE'),('a2','g2','t1','course','c1','PRIVATE_REMOVED_GROUP','PRIVATE_MESSAGE'),
        ('a3','g1','t1','course','c1','다른 학생에게만 배정','PRIVATE_MESSAGE');
    INSERT INTO group_submission(submission_id,assignment_id,user_id,status,data_json)
      VALUES ('s1a1','a1','s1','pending','PRIVATE_ANSWERS'),('s2a1','a1','s2','submitted','PRIVATE_ANSWERS'),('s2a3','a3','s2','pending','PRIVATE_ANSWERS');
  `);
  const env={D1_STAGE:'preview',D1_PARENT:'enabled',APP_DB:{
    prepare(query){return {bind(...params){return ()=>({results:sql.prepare(query).all(...params)})}}},
    async batch(stmts){return stmts.map(fn=>fn())}
  }};
  return {env,sql,run,a,b,expired,revoked,empty,future,x,y,z};
}
const prefix = '/backend/parent/children';
const call = (env,t,path=prefix,method='GET')=>worker.fetch(new Request('https://preview.invalid'+path,{method,headers:t?{authorization:'Bearer '+t}:{}}),env);
test('fails closed with feature disabled or outside existing preview stage',async()=>{
  const {env,a}=fixture();
  assert.equal((await call({...env,D1_PARENT:undefined},a)).status,503);
  assert.equal((await call({...env,D1_STAGE:'prod'},a)).status,503);
});
test('denies absent, malformed, unknown, expired, revoked and future credentials',async()=>{
  const {env,expired,revoked,future}=fixture();
  for(const t of [undefined,'bad','eyJhbGciOiJIUzI1NiJ9.e30.signature',code(),expired,revoked,future]) assert.equal((await call(env,t)).status,401);
});
test('lists approved opaque links, never names; no linked children is a coherent empty state',async()=>{
  const {env,a,b,empty,x,y}=fixture();
  for(const [t,children] of [[a,[{id:x,number:1}]],[b,[{id:y,number:1}]],[empty,[]]]) {
    const response=await call(env,t);
    assert.equal(response.headers.get('cache-control'),'private, no-store');
    assert.deepEqual(await response.json(),{children});
  }
});
test('blocks another guardian’s link, revoked link, public link claim and writes',async()=>{
  const {env,a,x,y,z}=fixture();
  for(const id of [y,z,randomUUID()]) assert.equal((await call(env,a,prefix+'/'+id)).status,404);
  assert.equal((await call(env,a,prefix+'/'+x,'POST')).status,405);
  assert.equal((await call(env,a,'/backend/parent/claim','POST')).status,404);
});
test('projects trusted completion and own submission only, without demo or sensitive fields',async()=>{
  const {env,a,b,x,y}=fixture();
  assert.deepEqual(await (await call(env,a,prefix+'/'+x)).json(),{number:1,courses:[{title:'수학',completed:2}],assignments:[{title:'수학 과제',due:null,submitted:false}]});
  assert.deepEqual(await (await call(env,b,prefix+'/'+y)).json(),{number:1,courses:[{title:'수학',completed:1}],assignments:[{title:'수학 과제',due:null,submitted:true},{title:'다른 학생에게만 배정',due:null,submitted:false}]});
});
test('revocation is honored immediately on already issued token',async()=>{
  const {env,a,x,run}=fixture();
  assert.equal((await call(env,a,prefix+'/'+x)).status,200);
  run('UPDATE d1_parent_link SET revoked_at=unixepoch() WHERE link_id=?',x);
  assert.equal((await call(env,a,prefix+'/'+x)).status,404);
});
