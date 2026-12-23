// Disposable localhost only. This fixture has no external bindings or deployed accounts.
const {Miniflare,convertV4MiniflareOptions=opts=>opts}=require('miniflare')
const {buildSync}=require('esbuild')
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto')
const {spawn}=require('node:child_process')
const assert=require('node:assert/strict')
const dir=path.resolve(process.argv[2]), root=path.resolve(__dirname,'../..'), api=root+'/deploy/cloudflare/d1/api'
const read=file=>fs.readFileSync(file,'utf8')
const secret=()=>crypto.randomBytes(32).toString('base64url')
const settings={compatibilityDate:'2026-08-01',modules:true}
const mf=new Miniflare(convertV4MiniflareOptions({host:'127.0.0.1',port:0,cf:false,workers:[
 {...settings,name:'pages',script:read(dir+'/_worker.js'),bindings:{API_MODE:'d1-preview'},
  serviceBindings:{D1_API:'qa',ASSETS:async req=>{
    let file=new URL(req.url).pathname
    if(file.endsWith('/'))file+='index.html'
    if(!['/index.html','/study.js','/preview_access.js','/lab/index.html','/lab/library.json'].includes(file))
      return new Response('Missing',{status:404})
    const type=file.endsWith('html')?'text/html; charset=utf-8':'text/javascript; charset=utf-8'
    return new Response(read(dir+file),{headers:{'Content-Type':type,
      'Content-Security-Policy':read(dir+'/_headers').split('Content-Security-Policy: ')[1].trim()}})
  }}},
 {...settings,name:'qa',compatibilityFlags:['nodejs_compat'],
  script:buildSync({entryPoints:[api+'/worker.mjs'],bundle:true,format:'esm',platform:'neutral',
   mainFields:['module','main'],external:['node:*'],write:false}).outputFiles[0].text,
  d1Databases:['APP_DB'],ratelimits:{D1_AUTH_LIMITER:{namespace_id:'4001',simple:{limit:20,period:60}}},
  bindings:{D1_SESSION_SECRET:secret(),D1_PASSWORD_PEPPER:secret(),D1_STAGE:'preview',D1_SIGNUP:'preview',
    D1_CLASSROOM:'enabled',D1_DASHBOARD:'enabled',D1_PRACTICE:'preview',D1_COURSES:'preview',D1_PARENT:'enabled',D1_EXAM_PAPERS:'preview'}}
]}))
async function run(){
 const url=(await mf.ready).origin, db=await mf.getD1Database('APP_DB','qa'),worker=await mf.getWorker('qa')
 const schema=[root+'/deploy/d1/migrations/0001_baseline.sql',api+'/../catalog/0001_catalog.sql',...fs.readdirSync(api).filter(f=>f.endsWith('.sql')).sort().map(f=>api+'/'+f)]
 for(const file of schema){
   const statements=read(file).replace(/^--.*$/gm,'').split(';').map(s=>s.trim()).filter(Boolean)
   for(const sql of statements)await db.prepare(sql).run()
 }
 const pass=secret(),code='aifp_'+secret()
 for(const teacher of [false,true]){
   const id=teacher?'teacher@qa.invalid':'qa.student'
   const payload={name:'체험',grade:'고1',[teacher?'email':'username']:id,
    credential_v1:crypto.pbkdf2Sync(pass,'aiflow:v1:'+id,600000,32,'sha256').toString('base64url')}
   const res=await worker.fetch(url+'/backend/auth/'+(teacher?'teacher/':'')+'register',{method:'POST',
     headers:{'Content-Type':'application/json','CF-Connecting-IP':'192.0.2.1'},body:JSON.stringify(payload)})
   assert.equal(res.status,201,await res.clone().text().then(t=>res.ok?'ok':t))
   if(!teacher){
     const student=(await res.json()).user_id
     await db.prepare("INSERT INTO d1_parent_link(link_id,parent_id,student_id,child_number,approved_at) VALUES(?, 'family',?,1,unixepoch())").bind(crypto.randomUUID(),student).run()
     await db.prepare("INSERT INTO d1_parent_session(token_sha256,parent_id,expires_at) VALUES(?,'family',unixepoch()+3600)").bind(crypto.createHash('sha256').update(code).digest('hex')).run()
   }
 }
 console.log('Local D1 ready')
 for(const p of ['/admin','/user/storage/key','/auth/register','/teacher/documents/extra']){
   assert.equal((await fetch(url+'/backend'+p)).status,403)
 }
 assert.equal((await fetch(url+'/backend/assignments')).status,401)
 const courses=(await (await fetch(url+'/backend/study/courses')).json()).items
 assert.equal(courses.length,109)
 let total=0
 for(const c of courses)for(const m of c.modules){
   const endpoint=url+'/backend/study/'+c.id+'/'+m.id
   const loaded=await (await fetch(endpoint)).json()
   assert.equal(loaded.items.length,3)
   assert(!/choice_answer_index|solves|explanation/.test(JSON.stringify(loaded)))
   const answers=loaded.items.map(q=>({id:q.id,index:0}))
   const post=async (answers,revision=loaded.revision)=>fetch(endpoint,{method:'POST',headers:{Origin:url,'Content-Type':'application/json'},body:JSON.stringify({revision,answers,score:999})})
   if(!total){
     assert.equal((await post([])).status,400)
     assert.equal((await post(answers,'stale')).status,409)
     assert.equal((await post(answers.map(a=>({...a,index:6})))).status,400)
   }
   const result=await (await post(answers)).json()
   assert.equal(result.correct,result.results.filter(r=>r.answer===0).length)
   for(const [i,r] of result.results.entries()) {
     assert(r.explanation&&r.answer>=0&&r.answer<5)
     answers[i].index=r.answer
   }
   answers[0].index=(answers[0].index+1)%5
   const grade=await (await post(answers)).json()
   assert.equal(grade.correct,2);assert.equal(grade.passed,m.pass_rate<=67)
   total+=answers.length
 }
 console.log('Server assessment checks passed',courses.length,total)
 const child=spawn('python3',[__dirname+(process.env.STUDY_LAYOUT?'/check_study_layout.py':'/check_connected.py'),url+'/'],{stdio:'inherit',env:{...process.env,TEST_PASS:pass,TEST_FAMILY:code}})
 await new Promise((resolve,reject)=>child.once('exit',n=>n===0?resolve():reject(Error('Browser checks failed'))))
}
run().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>mf.dispose())
