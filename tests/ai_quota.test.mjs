import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {createHash} from 'node:crypto';
import {quotaRoute,reserveAI,finishAI} from '../deploy/cloudflare/d1/api/ai_quota.mjs';

const s={user_id:'s',role:'student',username:'learner'};
const t={user_id:'t',role:'teacher',username:'teacher'};
const a={user_id:'a',role:'student',username:'admin'};
function setup(ctx) {
  const db=new DatabaseSync(':memory:');
  ctx.after(()=>db.close());
  db.exec("CREATE TABLE users(user_id TEXT PRIMARY KEY); INSERT INTO users VALUES ('s'),('t'),('a');");
  db.exec(readFileSync(new URL('../deploy/cloudflare/d1/api/0010_ai_slots.sql',import.meta.url),'utf8'));
  const env={APPLIXIR_STATUS:'approved',APPLIXIR_KEY:'example-key',APPLIXIR_GAME:'145',
    APPLIXIR_SECRET:'synthetic'.repeat(5),D1_AUTH_LIMITER:{limit:async()=>({success:true})},
    APP_DB:{prepare:sql=>{
      const bind=(...v)=>({first:async()=>db.prepare(sql).get(...v)??null,run:async()=>db.prepare(sql).run(...v)});
      return {bind,...bind()};
    },batch:async list=>{for(const q of list)await q.run();}}};
  const route=(u,path,method='GET',params='')=>quotaRoute(
    new Request('https://example.test/backend'+path+params,{method}),env,u,path,true);
  const balance=async(u=s)=>(await route(u,'/ai/quota')).json();
  const offer=(u=s)=>route(u,'/ai/rewards/offer','POST');
  function callback(ticket,tid,extra={}) {
    const gameApiKey=env.APPLIXIR_KEY, gameId=env.APPLIXIR_GAME;
    const signature=createHash('md5').update(gameApiKey+gameId+ticket+tid+env.APPLIXIR_SECRET).digest('hex');
    return route(null,'/ai/rewards/applixir','GET','?'+new URLSearchParams({gameApiKey,gameId,userId:ticket,tid,signature,...extra}));
  }
  const use=async (u=s,state='done')=>{
    const slot=await reserveAI(env,u);
    if(slot)await finishAI(env,slot,state);
    return !!slot;
  };
  return {env,db,route,balance,offer,callback,use};
}
test('only server-authorized roles receive daily allowance and midnight resets it',async ctx=>{
  const {route,offer,use,balance,db}=setup(ctx);
  assert.equal((await route(null,'/ai/quota')).status,401);
  assert.equal((await route({...s,role:'parent'},'/ai/quota')).status,403);
  assert.equal((await offer()).status,409);
  assert.equal((await offer(t)).status,403);
  assert.equal((await offer(a)).status,403);
  assert.equal((await balance(t)).daily,3);
  assert.equal(await use(s,'failed'),true);
  assert.equal((await balance()).remaining,2);
  assert.deepEqual(await Promise.all([use(),use(),use()]),[true,true,false]);
  assert.deepEqual(await Promise.all([use(t),use(t),use(t),use(t)]),[true,true,true,false]);
  db.exec("UPDATE d1_ai_slots SET day='2001-01-01'");
  assert.equal((await balance()).remaining,2);
});
test('verified receipts only, bounded grants, failed bonus call restored, signed idempotent retries',async ctx=>{
  const {env,offer,callback,use,balance}=setup(ctx);
  await use();await use();
  assert.equal((await balance()).can_watch,true);
  env.APPLIXIR_STATUS='disabled';
  assert.equal((await offer()).status,403);
  assert.equal((await balance()).can_watch,false);
  env.APPLIXIR_STATUS='approved';
  const [first,other]=await Promise.all([offer(),offer()]);
  assert.equal(other.status,409);
  const {ticket}=await first.json();
  assert.equal((await callback(ticket,'one',{signature:'0'.repeat(32)})).status,403);
  assert.equal((await callback(ticket,'one',{userId:'a'.repeat(32)})).status,403);
  assert.equal(await use(),false);
  assert.equal((await callback(ticket,'one',{customData:'a'})).status,200);
  assert.equal((await callback(ticket,'one')).status,200);
  assert.equal((await callback(ticket,'two')).status,403);
  assert.equal((await balance()).remaining,1);
  assert.equal((await balance(a)).rewarded,0);
  assert.equal(await use(s,'failed'),true);
  assert.equal((await balance()).remaining,1);
  assert.deepEqual(await Promise.all([use(),use()]),[true,false]);
  const second=(await (await offer()).json()).ticket;
  assert.equal((await callback(second,'one')).status,403);
  assert.equal((await callback(second,'two')).status,200);
  assert.equal(await use(),true);
  assert.equal((await balance()).rewarded,2);
  assert.equal((await offer()).status,409);
  assert.equal(await use(),false);
});
test('expired offers and exhausted shared capacity cannot issue a bonus',async ctx=>{
  const {db,offer,callback,use,balance}=setup(ctx);
  await use();await use();
  const {ticket}=await (await offer()).json();
  db.exec("UPDATE d1_ai_slots SET until_s=0 WHERE state='pending'");
  assert.equal((await callback(ticket,'expired')).status,403);
  for(let i=0;i<6;i++)assert.equal(await use(t,'failed'),true);
  assert.equal((await balance()).shared_full,true);
  assert.equal((await balance()).can_watch,false);
  assert.equal((await offer()).status,409);
  assert.equal(await use(t),false);
});
