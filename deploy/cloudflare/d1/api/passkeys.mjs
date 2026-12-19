import {generateAuthenticationOptions,generateRegistrationOptions,verifyAuthenticationResponse,
  verifyRegistrationResponse} from '@simplewebauthn/server';
import {Buffer} from 'node:buffer';

const now = () => Math.floor(Date.now()/1000);
const urlSafe = /^[a-zA-Z0-9_-]+$/;
const validString = (s,min,max) => typeof s==='string' && s.length>=min && s.length<=max && urlSafe.test(s);
const reject = (status,detail) => Response.json({detail},{status,headers:{'Cache-Control':'private, no-store'}});
const json = payload => Response.json(payload,{headers:{'Cache-Control':'private, no-store'}});
const protectedResult = () => reject(401,'패스키 인증을 확인하지 못했습니다.');
const ttl = 180;

function config(env) {
  if (env.D1_PASSKEYS !== 'preview' || !env.D1_PASSKEY_ORIGIN) return null;
  try {
    const u=new URL(env.D1_PASSKEY_ORIGIN);
    if(u.protocol!=='https:' || u.origin!==env.D1_PASSKEY_ORIGIN || u.port || u.hostname==='localhost') return null;
    return {origin:u.origin,rpID:u.hostname};
  } catch {return null;}
}

async function issue(db,challenge,purpose,userId) {
  // D1 writes both the cleanup and the new challenge in a single transaction.
  const results=await db.batch([
    db.prepare('DELETE FROM d1_passkey_challenges WHERE challenge IN (SELECT challenge FROM d1_passkey_challenges WHERE expires_at <= ? ORDER BY expires_at LIMIT 32)').bind(now()),
    db.prepare('INSERT INTO d1_passkey_challenges(challenge,purpose,user_id,expires_at) VALUES(?,?,?,?)')
      .bind(challenge,purpose,userId,now()+ttl)
  ]);
  if(!results.every(x=>x.success) || results[1].meta.changes!==1) throw new Error('D1 challenge write failed');
}
function consume(db,challenge,purpose,userId) {
  // Atomic single use. A replay cannot pass, even if it arrives concurrently.
  return db.prepare(
    'DELETE FROM d1_passkey_challenges WHERE challenge = ? AND purpose = ? AND user_id IS ? AND expires_at > ? RETURNING challenge'
  ).bind(challenge,purpose,userId,now()).first();
}

export async function passkeyApi(request,env,path,tools) {
  const c=config(env);
  if (!c) return reject(404,'패스키 미리보기가 비활성 상태입니다.');
  if (request.method!=='POST') return reject(405,'지원하지 않는 요청입니다.');
  if (request.headers.get('origin')!==c.origin || new URL(request.url).origin!==c.origin)
    return reject(403,'지원하지 않는 요청 출처입니다.');
  const ip=request.headers.get('CF-Connecting-IP');
  if (!ip || !env.D1_AUTH_LIMITER?.limit) return reject(503,'인증 요청 제한이 설정되지 않았습니다.');
  if (!(await env.D1_AUTH_LIMITER.limit({key:'passkey:'+ip})).success) return reject(429,'잠시 후 다시 시도해 주세요.');

  const db=env.APP_DB;
  const enrollment=path.startsWith('/auth/passkey/enroll/');
  const user=enrollment?await tools.currentUser(request,env):null;
  // Enrollment can change account credentials. Require a recent password login;
  // do not let an old bearer token turn into permanent access.
  if (enrollment && (!user || !await tools.freshPassword(request,env))) return reject(401,'비밀번호로 다시 로그인해 주세요.');
  if (enrollment && user.role==='admin') return reject(403,'관리자 패스키 등록은 이 미리보기에서 지원하지 않습니다.');
  if (path.endsWith('/options')) {
    if (!enrollment) {
      const options=await generateAuthenticationOptions({rpID:c.rpID,userVerification:'required',timeout: ttl*1000});
      await issue(db,options.challenge,'login',null);
      return json(options);
    }
    const enrolled=await db.prepare('SELECT credential_id FROM d1_passkey_credentials WHERE user_id=? LIMIT 6').bind(user.user_id).all();
    if (!enrolled.success) throw new Error('D1 credential lookup failed');
    if (enrolled.results.length>=5) return reject(409,'등록 가능한 패스키 수를 초과했습니다.');
    const options=await generateRegistrationOptions({
      rpName:'AIFlow',rpID:c.rpID,userName:user.username,userDisplayName:user.name,
      userID:new TextEncoder().encode(user.user_id),timeout:ttl*1000,attestationType:'none',
      authenticatorSelection:{residentKey:'required',userVerification:'required'},
      // ES256 P-256 is supported by the target runtime and platform authenticators.
      supportedAlgorithmIDs:[-7],
      excludeCredentials:enrolled.results.map(row=>({id:row.credential_id}))
    });
    await issue(db,options.challenge,'enroll',user.user_id);
    return json(options);
  }
  const p=await tools.body(request,32_000);
  const credential=p?.credential;
  if (!validString(p?.challenge,32,128) || !validString(credential?.id,1,1024) ||
      credential.rawId!==credential.id || credential.type!=='public-key') return reject(400,'패스키 응답을 확인해 주세요.');

  if (!await consume(db,p.challenge,enrollment?'enroll':'login',user?.user_id??null)) return protectedResult();
  if (enrollment) {
    let out;
    try {
      out=await verifyRegistrationResponse({response:credential,expectedChallenge:p.challenge,
        expectedOrigin:c.origin,expectedRPID:c.rpID,requireUserVerification:true,supportedAlgorithmIDs:[-7]});
    } catch {return protectedResult();}
    if (!out.verified || !out.registrationInfo) return protectedResult();
    const registered=out.registrationInfo.credential;
    const saved=await db.prepare(
      'INSERT INTO d1_passkey_credentials(credential_id,user_id,public_key,sign_count,created_at) '+
      'SELECT ?,?,?,?,? WHERE (SELECT COUNT(*) FROM d1_passkey_credentials WHERE user_id=?) < 5 '+
      'ON CONFLICT(credential_id) DO NOTHING'
    ).bind(registered.id,user.user_id,Buffer.from(registered.publicKey).toString('base64url'),registered.counter,
      now(),user.user_id).run();
    if (!saved.success) throw new Error('D1 credential registration failed');
    return saved.meta.changes===1?json({registered:true}):reject(409,'패스키를 등록할 수 없습니다.');
  }

  // Role and user ID come from D1, not from an incoming credential or role field.
  const row=await db.prepare(
    'SELECT c.credential_id,c.public_key,c.sign_count,u.user_id,u.username,u.name,u.role '+
    'FROM d1_passkey_credentials c JOIN users u ON u.user_id=c.user_id WHERE c.credential_id=?'
  ).bind(credential.id).first();
  if (!row || !['student','teacher'].includes(row.role)) return protectedResult();
  // A discoverable credential must return the user handle assigned at enrollment.
  const handle=credential.response?.userHandle;
  if (typeof handle!=='string' || handle!==Buffer.from(row.user_id).toString('base64url')) return protectedResult();
  let out;
  try {
    out=await verifyAuthenticationResponse({response:credential,expectedChallenge:p.challenge,
      expectedOrigin:c.origin,expectedRPID:c.rpID,requireUserVerification:true,
      credential:{id:row.credential_id,publicKey:Buffer.from(row.public_key,'base64url'),counter:row.sign_count}});
  } catch {return protectedResult();}
  if (!out.verified) return protectedResult();
  const counter=out.authenticationInfo.newCounter;
  if (counter!==row.sign_count) {
    const r=await db.prepare('UPDATE d1_passkey_credentials SET sign_count=? WHERE credential_id=? AND sign_count=?')
      .bind(counter,row.credential_id,row.sign_count).run();
    if (!r.success || r.meta.changes!==1) return protectedResult();
  }
  return json({token:await tools.token(env.D1_SESSION_SECRET,row),user_id:row.user_id,
    username:row.username,name:row.name,role:row.role});
}
