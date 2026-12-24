import {createHash, timingSafeEqual} from 'node:crypto';
import {Buffer} from 'node:buffer';

const cap = 8, bonusMax = 2;
const base = user => user.role === 'teacher' ? 3 : 2;
const today = "date('now','+9 hours')";
const enabled = env => env.APPLIXIR_STATUS === 'approved' &&
  /^[\w.-]{8,120}$/.test(env.APPLIXIR_KEY || '') &&
  /^[\w.-]{1,80}$/.test(env.APPLIXIR_GAME || '') &&
  env.APPLIXIR_SECRET?.length >= 32;
const ads = (env,user) => enabled(env) && user.role === 'student' &&
  user.username.toLowerCase() !== 'admin';
const response = (status, data) => Response.json(data,{status,headers:{'Cache-Control':'private, no-store'}});
const error = (status,detail) => response(status,{detail});
const id = () => crypto.randomUUID().replaceAll('-','');

// All capacity checks in a write execute in the same SQLite statement as
// the reservation. A pending ad holds one seat for five minutes.
const counts = `WITH me AS (SELECT ? AS uid), slots AS (
 SELECT state, receipt, until_s, owner=uid AS mine FROM d1_ai_slots,me WHERE day=${today}
), summary AS (SELECT
 count(*) FILTER(WHERE mine AND state IN ('busy','done')) AS used,
 count(*) FILTER(WHERE mine AND state='busy') AS busy,
 count(*) FILTER(WHERE mine AND state='earned') AS available,
 count(*) FILTER(WHERE mine AND receipt IS NOT NULL) AS rewards,
 count(*) FILTER(WHERE mine AND state='pending' AND until_s>unixepoch()) AS waiting,
 count(*) FILTER(WHERE mine AND state='pending') AS offers,
 count(*) FILTER(WHERE state!='pending' OR until_s>unixepoch()) AS allocated,
 count(*) FILTER(WHERE state='full') AS exhausted
 FROM slots)`;
const eligible = `used>=2 AND NOT busy AND NOT available AND NOT waiting
 AND offers<6 AND rewards<${bonusMax} AND allocated<${cap} AND NOT exhausted
 AND time('now','+9 hours')<'23:55:00'`;

async function balance(env,user) {
  const row=await env.APP_DB.prepare(counts+` SELECT *, (${eligible}) AS eligible FROM summary`)
    .bind(user.user_id).first();
  const remaining=Math.max(0,base(user)+row.rewards-row.used);
  const full=!!row.exhausted || (row.allocated>=cap && !row.available && !row.waiting);
  return {daily:base(user),remaining:full?0:remaining,rewarded:row.rewards,
    shared_full:full,can_watch:!!row.eligible && ads(env,user),pending:!!row.waiting};
}

// AppLixir "MD5 and TID" protocol. Never use customData, a browser event,
// or the deprecated secretKey request parameter as authorization.
async function callback(req,env) {
  if (!enabled(env)) return error(404,'사용할 수 없어요.');
  const q=new URL(req.url).searchParams;
  const one=k=>q.getAll(k).length===1?q.get(k):'';
  const key=one('gameApiKey'), game=one('gameId'), ticket=one('userId'),
    tid=one('tid'), sig=one('signature');
  const denied=()=>error(403,'확인할 수 없는 시청 기록입니다.');
  if (key!==env.APPLIXIR_KEY || game!==env.APPLIXIR_GAME || !/^[a-f0-9]{32}$/.test(ticket) ||
      !/^[\w.:-]{1,160}$/.test(tid) || !/^[a-f0-9]{32}$/.test(sig)) return denied();
  const expected=createHash('md5').update(key+game+ticket+tid+env.APPLIXIR_SECRET).digest();
  if (!timingSafeEqual(expected,Buffer.from(sig,'hex'))) return denied();
  const receipt=createHash('sha256').update(tid).digest('hex');
  const db=env.APP_DB;
  const row=await db.prepare(`UPDATE OR IGNORE d1_ai_slots SET state='earned',receipt=?
    WHERE id=? AND day=${today} AND state='pending' AND until_s>unixepoch()
    RETURNING id`).bind(receipt,ticket).first();
  if (!row && !await db.prepare('SELECT 1 FROM d1_ai_slots WHERE id=? AND receipt=?')
    .bind(ticket,receipt).first()) return denied();
  return response(200,{ok:true});
}

export async function quotaRoute(req,env,user,path,ready) {
  if (path==='/ai/rewards/applixir' && req.method==='GET') return callback(req,env);
  if (!user) return error(401,'로그인이 필요합니다.');
  if (!['student','teacher'].includes(user.role)) return error(403,'사용 권한이 없어요.');
  if (!ready) return error(503,'AI 연결을 준비 중이에요.');
  if (path==='/ai/quota' && req.method==='GET') return response(200,await balance(env,user));
  if (path!=='/ai/rewards/offer' || req.method!=='POST') return error(404,'지원하지 않는 경로입니다.');
  if (!ads(env,user)) return error(403,'시청 가능한 광고가 없어요.');
  if (!(await env.D1_AUTH_LIMITER.limit({key:'offer:'+user.user_id})).success)
    return error(429,'잠시 후 다시 시도해 주세요.');
  const offer=await env.APP_DB.prepare(counts+` INSERT INTO d1_ai_slots(id,day,owner,state,until_s)
    SELECT ?,${today},?,'pending',unixepoch()+300 FROM summary WHERE ${eligible} RETURNING id`)
    .bind(user.user_id,id(),user.user_id).first();
  return offer ? response(200,{ticket:offer.id,api_key:env.APPLIXIR_KEY}) :
    error(409,'현재 추가 횟수를 받을 수 없어요.');
}

export async function reserveAI(env,user) {
  const db=env.APP_DB, uid=user.user_id;
  const slot=await db.prepare(counts+` INSERT INTO d1_ai_slots(id,day,owner,state)
    SELECT ?,${today},?,'busy' FROM summary
    WHERE NOT exhausted AND used<? AND allocated<${cap} RETURNING id`)
    .bind(uid,id(),uid,base(user)).first();
  if (slot) return slot;
  if (user.role!=='student') return null;
  return db.prepare(counts+` UPDATE d1_ai_slots SET state='busy'
    WHERE id=(SELECT id FROM d1_ai_slots WHERE owner=? AND day=${today} AND state='earned' LIMIT 1)
    AND (SELECT NOT exhausted AND used>=? FROM summary) RETURNING id,receipt`).bind(uid,uid,base(user)).first();
}

export async function finishAI(env,slot,state) {
  const db=env.APP_DB;
  if (slot.receipt && state!=='done') {
    // Restore the learner's credit. Failed inference still costs shared compute.
    await db.batch([
      db.prepare(`INSERT INTO d1_ai_slots(id,day,owner,state)
        SELECT ?,day,owner,? FROM d1_ai_slots WHERE id=? AND state='busy'`).bind(id(),state,slot.id),
      db.prepare("UPDATE d1_ai_slots SET state='earned' WHERE id=? AND state='busy'").bind(slot.id)
    ]);
  } else {
    await db.prepare("UPDATE d1_ai_slots SET state=? WHERE id=? AND state='busy'").bind(state,slot.id).run();
  }
  await db.prepare("DELETE FROM d1_ai_slots WHERE day < date('now','+9 hours','-7 days')").run();
}

export async function quotaDenied(env,user) {
  const {shared_full}=await balance(env,user);
  return error(429,shared_full?'오늘 공용 AI 한도가 소진됐어요. 한국 시간 자정에 갱신돼요.':
    '오늘의 개인 AI 횟수를 모두 썼어요. 한국 시간 자정에 갱신돼요.');
}
