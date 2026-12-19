import worker from './app/api/worker.mjs';
import baseline from './baseline.txt';
import catalog from './catalog.txt';
export default {async test(_controller,env) {
  for(const sql of [baseline,catalog]) {
    const statements=sql.replace(/^--[^\n]*$/gm,'').split(';').map(x=>x.trim()).filter(Boolean);
    for(const s of statements) await env.APP_DB.prepare(s).run();
  }
  const call=(path,data,token)=>worker.fetch(new Request('https://example.test/backend'+path,{
    method:data ? 'POST' : 'GET',
    headers:{'CF-Connecting-IP':'192.0.2.10','content-type':'application/json',...(token?{authorization:'Bearer '+token}:{})},
    ...(data?{body:JSON.stringify(data)}:{})
  }),env);
  const secret='test-password-only-pass';
  for(const [role,account] of [['student',{username:'runtime.fixture',grade:'고1'}],['teacher',{email:'test@example.test'}]]) {
    const base=role==='teacher'?'/auth/teacher':'/auth';
    const data={...account,name:'테스트',password:secret};
    const start=performance.now();
    const created=await call(base+'/register',data);
    console.log(role,'register status',created.status,'elapsed ms',performance.now()-start);
    if(created.status!==201) throw new Error(await created.text());
    const before=performance.now();
    const loggedIn=await call(base+'/login',data);
    console.log(role,'login status',loggedIn.status,'elapsed ms',performance.now()-before);
    if(loggedIn.status!==200) throw new Error(await loggedIn.text());
    const {token}=await loggedIn.json();
    const me=await call('/auth/me',null,token);
    if(me.status!==200 || (await me.json()).role!==role) throw new Error('wrong role');
    if((await call('/admin/summary',null,token)).status!==403) throw new Error('admin not isolated');
  }
}};
