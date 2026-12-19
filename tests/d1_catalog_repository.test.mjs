import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { writeDraft, publishReviewed, getPublished, listPublished } from '../deploy/cloudflare/d1/catalog/repository.mjs';

const schema = readFileSync(new URL('../deploy/cloudflare/d1/catalog/0001_catalog.sql', import.meta.url), 'utf8');

function fixture(t) {
  const engine = new DatabaseSync(':memory:');
  t.after(() => engine.close());
  engine.exec(schema);
  engine.exec(schema);
  return {
    engine, prepare: (sql) => ({bind: (...params) => {
      const stmt = engine.prepare(sql);
      return {
        first: async () => stmt.get(...params) ?? null,
        all: async () => ({success:true, results: stmt.all(...params)}),
        run: async () => ({success:true, meta:{changes: stmt.run(...params).changes}}),
      };
    }}),
  };
}

const material = {
  title: '수학 활동 교재',
  curriculum_version: '2022',
  chapters: [{
    title: '함수',
    source_html_reference: 'graph.html',
    pages: [{id:'p1', blocks:[{image:'/media/curve.png'}, {latex:String.raw`x^2`}, {activity:{type:'quiz', answers:[2]}}]}],
  }],
};

test('draft is not visible; exact BookData including activity payload survives publish', async (t) => {
  const db = fixture(t);
  const draft = await writeDraft(db, {id:'algebra.v1',kind:'textbook',payload:material});
  assert.equal(await getPublished(db, draft.id), null);
  assert.deepEqual(await listPublished(db,{kind:'textbook'}), []);
  assert.equal(await publishReviewed(db,draft.id,draft.sourceHash),true);
  assert.deepEqual((await getPublished(db,draft.id)).payload,material);
  assert.equal((await listPublished(db,{kind:'textbook'}))[0].id,draft.id);
  assert.equal(await publishReviewed(db,draft.id,draft.sourceHash),false);
});

test('same draft is idempotent and a stale review cannot publish a changed revision', async (t) => {
  const db = fixture(t);
  const first = {id:'algebra.v1',kind:'textbook',payload:material};
  const before = await writeDraft(db,first);
  assert.equal((await writeDraft(db,first)).changed,false);
  const latest = await writeDraft(db,{...first,payload:{...material,title:'개정 교재'}});
  assert.equal(await publishReviewed(db,first.id,before.sourceHash),false);
  assert.equal(await publishReviewed(db,first.id,latest.sourceHash),true);
  assert.equal((await writeDraft(db,first)).changed,false);
  assert.equal((await getPublished(db,first.id)).payload.title,'개정 교재');
});

test('kind and cursor constrain listings; oversized objects and unapproved types fail', async (t) => {
  const db = fixture(t);
  for (const [id,kind] of [['a','textbook'],['b','textbook'],['c','problem_book']]) {
    const draft=await writeDraft(db,{id,kind,payload:material});
    assert.equal(await publishReviewed(db,id,draft.sourceHash),true);
  }
  assert.deepEqual((await listPublished(db,{kind:'textbook',after:'a',limit:1})).map(x=>x.id),['b']);
  assert.deepEqual((await listPublished(db,{kind:'problem_book'})).map(x=>x.id),['c']);
  await assert.rejects(writeDraft(db,{id:'z',kind:'user',payload:material}),TypeError);
  await assert.rejects(writeDraft(db,{id:'z',kind:'textbook',payload:{...material,notes:'x'.repeat(1900000)}}),RangeError);
  await assert.rejects(listPublished(db,{kind:'textbook',limit:100}),RangeError);
});

test('storage errors are not reported as successful publication', async () => {
  const db={prepare:()=>({bind:()=>({run:async()=>({success:false,meta:{changes:1}})})})};
  await assert.rejects(publishReviewed(db,'algebra.v1','1'.repeat(64)),/unavailable/);
});
