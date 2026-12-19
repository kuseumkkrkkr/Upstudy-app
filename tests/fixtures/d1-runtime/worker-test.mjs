import worker from './app/api/worker.mjs';
import baseline from './baseline.txt';
import catalog from './catalog.txt';
import passkeySchema from './passkeys.txt';
import {fixtureDevice} from './passkey-device.mjs';

export default {async test(_controller,env) {
  for(const sql of [baseline,catalog,passkeySchema]) {
    const statements=sql.replace(/^--[^\n]*$/gm,'').split(';').map(x=>x.trim()).filter(Boolean);
    for(const s of statements) await env.APP_DB.prepare(s).run();
  }
  const origin='https://example.test';
  const call=(path,data,token,index=10,originHeader=origin)=>worker.fetch(new Request(origin+'/backend'+path,{
    method:data ? 'POST' : 'GET',
    headers:{'CF-Connecting-IP':'192.0.2.'+index,'origin':originHeader,
      'content-type':'application/json',...(token?{authorization:'Bearer '+token}:{})},
    ...(data?{body:JSON.stringify(data)}:{})
  }),env);
  const must = async (r,status) => {
    if (r.status!==status) throw new Error('Expected '+status+', got '+r.status+': '+await r.text());
    return r.json();
  };
  const oldTimes=[],nextTimes=[],users=[];
  for(const [role,account,ip] of [['student',{username:'runtime.fixture',grade:'고1'},10],['teacher',{email:'test@example.test'},20]]) {
    const base=role==='teacher'?'/auth/teacher':'/auth';
    const data={...account,name:'테스트',password:'test-password-only-pass'};
    await must(await call(base+'/register',data,undefined,ip),201);
    const before=performance.now();
    const loggedIn=await call(base+'/login',data,undefined,ip);
    oldTimes.push(performance.now()-before);
    const {token,user_id}=await must(loggedIn,200);
    if((await must(await call('/auth/me',null,token),200)).role!==role) throw new Error('wrong role');
    await must(await call('/admin/summary',null,token),403);
    const authn=fixtureDevice();
    const start=await must(await call('/auth/passkey/enroll/options',{},token,ip),200);
    await must(await call('/auth/passkey/enroll/verify',{challenge:start.challenge,credential:authn.enroll(start,origin)},token,ip),200);
    users.push({role,authn,user_id});
  }
  for(const [i,{role,authn,user_id}] of users.entries()){
    for(let j=0;j<12;j++){
      const ip=40+i*30+j;
      const began=performance.now();
      const o=await must(await call('/auth/passkey/login/options',{},undefined,ip),200);
      const optionsMs=performance.now()-began;
      const good={challenge:o.challenge,credential:authn.sign(o,origin,user_id)};
      const start=performance.now();
      const r=await call('/auth/passkey/login/verify',good,undefined,ip);
      nextTimes.push({options:optionsMs,verify:performance.now()-start});
      const reply=await must(r,200);
      if(reply.role!==role || reply.user_id!==user_id) throw new Error('Passkey role mismatch');
      if(j===0){
        await must(await call('/auth/passkey/login/verify',good,undefined,ip),401);
        await must(await call('/auth/passkey/enroll/options',{},reply.token,ip),401);
        await must(await call('/admin/summary',null,reply.token,ip),403);
      }
    }
  }
  await must(await call('/auth/passkey/login/options',{},undefined,100,'https://somewhere.invalid'),403);
  const a=users[0];
  for (const patch of [{clientOrigin:'https://somewhere.invalid'},{verified:false}]) {
    const o=await must(await call('/auth/passkey/login/options',{},undefined,101),200);
    await must(await call('/auth/passkey/login/verify',{
      challenge:o.challenge,credential:a.authn.sign(o,origin,a.user_id,patch)
    },undefined,101),401);
  }
  const p=await must(await call('/auth/passkey/login/options',{},undefined,102),200);
  await env.APP_DB.prepare('UPDATE d1_passkey_challenges SET expires_at=0 WHERE challenge=?').bind(p.challenge).run();
  await must(await call('/auth/passkey/login/verify',{challenge:p.challenge,
    credential:a.authn.sign(p,origin,a.user_id)},undefined,102),401);
  const timing=(values)=>{
    const sorted=[...values].sort((a,b)=>a-b);
    return {n:sorted.length,p50:sorted[Math.ceil(sorted.length*.5)-1],p95:sorted[Math.ceil(sorted.length*.95)-1],max:sorted.at(-1)};
  };
  console.log('timing elapsed ms',JSON.stringify({password:oldTimes,passkeyOptions:timing(nextTimes.map(x=>x.options)),
    passkeyVerify:timing(nextTimes.map(x=>x.verify)),passkeySum:timing(nextTimes.map(x=>x.options+x.verify))}));
}};
