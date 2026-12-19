import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import worker from '../deploy/cloudflare/learning-preview/entry.mjs';
const schema=readFileSync(new URL('../deploy/cloudflare/learning-preview/content.sql',import.meta.url),'utf8');
function fixture(t) {
  const sql=new DatabaseSync(':memory:');
  t.after(()=>sql.close());
  sql.exec(schema);sql.exec(schema);
  const env={AIFLOW_LEARNING_PREVIEW:'1',LEARNING_FIXTURE:{prepare(q){
    const s=sql.prepare(q);
    const bound=(...v)=>({all:async()=>({success:true,results:s.all(...v)}),first:async()=>s.get(...v)??null});
    return {...bound(),bind:bound};
  }},ASSETS:{fetch:async()=>new Response('static')}};
  const f=(path,opts)=>worker.fetch(new Request('https://example.test'+path,opts),env);
  return {env,f};
}
const base='/learning-preview/api/';
const post=(answer,headers={})=>({method:'POST',body:JSON.stringify({answer}),headers:{'content-type':'application/json',...headers}});
test('course navigation exposes all six exercises without the answers or explanations',async t=>{
  const {f}=fixture(t);
  const list=await (await f(base+'courses')).json();
  assert.equal(list.courses.length,1);
  const c=await (await f(base+'courses/'+list.courses[0].id)).json();
  assert.deepEqual(c.problems.map(p=>p.position),[1,2,3,4,5,6]);
  assert.equal(new Set(c.problems.map(p=>p.unit)).size,2);
  assert.ok(c.problems.every(p=>p.formula && !Object.hasOwn(p,'answer') && !Object.hasOwn(p,'explanation')));
  assert.equal((await f(base+'courses/void')).status,404);
});
test('answers are graded server-side, explanations arrive only on correct answers',async t=>{
  const {f}=fixture(t);
  for(const [id,answer] of [['eq-1',5],['eq-2',6],['eq-3',-4],['fn-1',4],['fn-2',3],['fn-3',5]]){
    const path=base+'problems/'+id+'/grade';
    assert.deepEqual(await (await f(path,post(0))).json(),{correct:false});
    const pass=await (await f(path,post(answer))).json();
    assert.equal(pass.correct,true);assert.ok(pass.explanation);
  }
  assert.equal((await f(base+'problems/fn-3/grade',post('5'))).status,400);
  assert.equal((await f(base+'problems/fn-3/grade',post(5,{origin:'https://outside.test'}))).status,403);
});
test('isolated resources fail closed and the Flutter routes retain legacy behavior',async t=>{
  const {f,env}=fixture(t);
  env.AIFLOW_LEARNING_PREVIEW='';
  assert.equal((await f(base+'courses')).status,503);
  assert.equal(await (await f('/teacher/')).text(),'static');
  assert.equal((await f('/backend/health/ready')).status,503);
});
