import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import assert from 'node:assert/strict';
import {
  appendHistory, clearHistory, readHistory, takeBurstSlot, takeDailySlot, pruneBurstHistory,
} from '../deploy/cloudflare/d1/chat/repository.mjs';

// D1-compatible result envelope over native SQLite. Override the path if this
// fixture runs outside a combined checkout with the 47-table D1 baseline.
const schema = readFileSync(process.env.D1_BASELINE_SCHEMA ??
  new URL('../deploy/d1/migrations/0001_baseline.sql', import.meta.url), 'utf8');

function fixture(t) {
  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec(schema);
  t.after(() => sqlite.close());
  return {sqlite, prepare: (sql) => ({bind: (...args) => ({
    run: async() => ({success: true, meta:{changes: Number(sqlite.prepare(sql).run(...args).changes)}}),
    all: async() => ({success: true, results: sqlite.prepare(sql).all(...args)}),
  })})};
}

test('history preserves deterministic order and isolates identical timestamps and destructive clears', async t => {
  const db = fixture(t);
  const a = "alice' OR 1=1 --";
  const put = (id, role, message) => appendHistory(db,id,{role,message,now:100});
  await put(a,'user','질문');
  await put('bob','user','private');
  await put(a,'assistant','답변');
  assert.deepEqual((await readHistory(db,a)).map(x=>x.message), ['질문','답변']);
  assert.deepEqual((await readHistory(db,a,{limit:1})).map(x=>x.message), ['답변']);
  assert.equal(await clearHistory(db,a),2);
  assert.deepEqual(await readHistory(db,a),[]);
  assert.equal((await readHistory(db,'bob'))[0].message,'private');
});

test('daily cap is per account and rolls over at Korean midnight', async t => {
  const db = fixture(t);
  const now = Date.parse('2026-12-19T14:59:59Z') / 1000;
  const admitted = await Promise.all(Array.from({length:12}, () => takeDailySlot(db,'alice',{limit:3,now})));
  assert.equal(admitted.filter(Boolean).length,3);
  assert.equal(await takeDailySlot(db,'bob',{limit:3,now}),true);
  assert.equal(await takeDailySlot(db,'alice',{limit:3,now:now+1}),true);
  assert.deepEqual(db.sqlite.prepare('SELECT day_key, calls FROM serverchat_usage_daily WHERE user_id=? ORDER BY day_key').all('alice').map(r=>[r.day_key,r.calls]),
    [['2026-12-19',3],['2026-12-20',1]]);
});

test('burst slots are atomic per user with an exact boundary; pruning is scoped', async t => {
  const db = fixture(t);
  const bucket = {limit:3,windowSeconds:10,now:100};
  const answers = await Promise.all(Array.from({length:15}, () => takeBurstSlot(db,'alice',bucket)));
  assert.equal(answers.filter(Boolean).length,3);
  assert.equal(await takeBurstSlot(db,'bob',bucket),true);
  assert.equal(await takeBurstSlot(db,'alice',{...bucket,now:109}),false);
  assert.equal(await takeBurstSlot(db,'alice',{...bucket,now:110}),true);
  assert.equal(await pruneBurstHistory(db,'alice',{now:90_000,limit:2}),2);
  assert.equal(db.sqlite.prepare('SELECT COUNT(*) as n FROM serverchat_call_log WHERE user_id=?').get('bob').n,1);
  assert.equal(db.sqlite.prepare('SELECT COUNT(*) as n FROM serverchat_call_log WHERE user_id=?').get('alice').n,2);
});

test('invalid identities and bounds fail before reads or writes', async t => {
  const db = fixture(t);
  await assert.rejects(readHistory(db,' '),TypeError);
  await assert.rejects(takeDailySlot(db,'alice',{now:10,limit:0}),RangeError);
  await assert.rejects(takeBurstSlot(db,'alice',{now:10,windowSeconds:0,limit:2}),RangeError);
  await assert.rejects(appendHistory(db,'alice',{role:'admin',message:'no',now:10}),TypeError);
  await assert.rejects(readHistory(db,'alice',{limit:101}),RangeError);
  assert.equal(db.sqlite.prepare('SELECT COUNT(*) as n FROM serverchat_history').get().n,0);
});

test('unexpected data access results fail closed', async () => {
  const db = {prepare: () => ({bind: () => ({run: async () => ({success:false,meta:{changes:1}})})})};
  await assert.rejects(takeDailySlot(db,'alice',{now:10,limit:1}),/unavailable/);
});
