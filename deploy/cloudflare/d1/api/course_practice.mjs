import {rateAnswer} from './ratings.mjs';
// Preview scope: authenticated students, public or individually assigned fixed-choice courses.
// The client provides selections, never an authoritative score or completion list.
const root='/courses/v2/runtime/';
const fixedId = x => typeof x==='string' && /^[a-z0-9][a-z0-9_.:-]{0,119}$/.test(x);
const uuid = x => typeof x==='string' && /^[a-f0-9-]{36}$/.test(x);
const json = (data,status=200) => Response.json(data,{status,headers:{
  'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
const fail = (status,detail) => json({detail},status);
const wrap = data => json({success:true,data});
const decode = (x,base) => { try {return JSON.parse(x)??base;} catch{return base;} };
const schedule = { enabled:false, schedule:[] };
const sql = (db,q,...values) => db.prepare(q).bind(...values);
const all = async s => { const r=await s.all(); if(!r.success) throw new Error('D1 course query failed'); return r.results; };
const run = async s => {const r=await s.run(); if(!r.success) throw new Error('D1 course write failed');return r;};
const publicCourse = (db,id) => sql(db,'SELECT id, modules_json FROM course_v2 WHERE id=? AND is_public=1 AND is_demo=0',id).first();
const readBlocks = x => x && Array.isArray(x.blocks)
  ? {blocks:x.blocks.filter(b=>b&&['text','latex'].includes(b.type)&&typeof b.content==='string')
      .map(b=>({type:b.type,content:b.content}))}:null;
const validModules = c => {
  const m=decode(c.modules_json,[]);
  return Array.isArray(m)&&m.length<=20 && m.every(x=>x?.type==='problem_solve' && fixedId(x.id) &&
    Array.isArray(x.problem_ids)&&x.problem_ids.length>0&&x.problem_ids.length<=30&&
    x.problem_ids.every(fixedId)&&new Set(x.problem_ids).size===x.problem_ids.length &&
    Number.isInteger(x.pass_rate)&&x.pass_rate>=1&&x.pass_rate<=100)
    && new Set(m.map(x=>x.id)).size===m.length ? m : null;
};
const choices = p => (Array.isArray(p.data?.quest_options)?p.data.quest_options:[]).map(o=>
  typeof o==='string' ? o : readBlocks(o));
// Only display data, no answers, solved steps, hidden metadata or key indices.
const display = (id,p,opts) => ({
  header:{quest_id:id,quest_model:{models:[]}},
  info:{hash_tag:Array.isArray(p.info?.hash_tag)?p.info.hash_tag.filter(x=>typeof x==='string'):[]},
  data:{quest_title:readBlocks(p.data?.quest_title),quest_options:opts,question_type:'multiple_choice'},
  solves:[]
});
export const questionRows = async (db, m, owner) => {
  const ids=m.problem_ids, params=ids.map(()=>'?').join(',');
  const rows=await all(sql(db,`SELECT quest_id,payload FROM problem_payload WHERE quality_status='approved' AND quest_id IN (${params})`,...ids));
  if(owner)rows.push(...await all(sql(db,`SELECT quest_id,payload FROM d1_manual_item WHERE teacher_id=? AND quest_id IN (${params})`,owner,...ids)));
  const keyed=new Map(rows.map(q=>[q.quest_id,q]));
  if (keyed.size!==ids.length) return null;
  const items=[];
  for (const id of ids) {
    const r=keyed.get(id), p=decode(r.payload,null);
    if (!p || p.header?.quest_id!==id) return null;
    const opts=choices(p), key=p.data?.choice_answer_index, shown=display(id,p,opts);
    if (opts.length!==5||opts.some(o=>!o||typeof o!=='string'&&!o.blocks.length)||
        new Set(opts.map(o=>JSON.stringify(o))).size!==5||!shown.data.quest_title?.blocks?.length||
        !Number.isInteger(key)||key<0||key>=5) return null;
    items.push({id,key,shown,stored:r.payload});
  }
  const pins=await Promise.all(items.map(async i=>[i.id,Array.from(new Uint8Array(
    await crypto.subtle.digest('SHA-256',new TextEncoder().encode(i.stored))),b=>b.toString(16).padStart(2,'0')).join('')]));
  return {items,manifest:JSON.stringify(pins)};
};
const loadAttempt = (db,a,user,course,mod) => sql(db,
  'SELECT manifest,pass_rate FROM d1_course_attempt WHERE attempt_id=? AND user_id=? AND course_id=? AND module_id=? AND expires_at>unixepoch()',
  a,user,course,mod).first();
const completedModules = async (db,user,c,modules) => {
  const rows=await all(sql(db,'SELECT module_id,manifest,pass_rate FROM d1_course_completion WHERE user_id=? AND course_id=?',user,c.id));
  const keyed=new Map(rows.map(r=>[r.module_id,r]));
  return (await Promise.all(modules.map(async m=>{
    const x=keyed.get(m.id);
    if (!x || x.pass_rate!==m.pass_rate) return null;
    const current=await questionRows(db,m,c.teacher_id);
    return current?.manifest===x.manifest?m.id:null;
  }))).filter(Boolean);
};
const stateFor = (uid,c,modules,completed) => {
  const next=modules.find(m=>!completed.includes(m.id));
  return { course_id:c.id,user_id:uid,completed_modules:completed,current_module_id:next?.id??null,
    overall_progress:modules.length?completed.length/modules.length:0,module_count:modules.length,
    status:next?'in_progress':'completed',pause_reason:'',curriculum:schedule };
};

export const isPractice = (method,path) => method==='GET' &&
  (path==='/courses/enrolled' || /^\/courses\/v2\/runtime\/state\/[^/]+$/.test(path)) ||
  method==='POST' && ['next','submit','problem-solve/load','problem-solve/grade'].some(p=>path===root+p);

export async function practice(request,db,user,path,body,assigned=false,dashboard=false) {
  if (user.role!=='student') return fail(403,'학생 계정만 풀이할 수 있습니다.');
  if (path==='/courses/enrolled') {
    const rows=await all(sql(db,`SELECT c.id,c.modules_json ${assigned?',(SELECT teacher_id FROM d1_assignment WHERE course_id=c.id AND student_id=e.user_id) AS teacher_id':''} FROM d1_course_enrollment e
      JOIN course_v2 c ON c.id=e.course_id AND c.is_demo=0 AND (c.is_public=1 ${assigned?'OR EXISTS(SELECT 1 FROM d1_assignment a WHERE a.course_id=c.id AND a.student_id=e.user_id)':''})
      WHERE e.user_id=? ORDER BY e.created_at DESC,c.id LIMIT 25`,user.user_id));
    const items=[];
    for (const c of rows) {
      const modules=validModules(c);
      if(!modules?.length) continue;
      const done=await completedModules(db,user.user_id,c,modules);
      const state=stateFor(user.user_id,c,modules,done);
      items.push({course_id:c.id,percent:state.overall_progress,status:state.status,
        progress:state,last_action:state.current_module_id});
    }
    return json({items});
  }
  const enroll = (courseId) => sql(db,'INSERT INTO d1_course_enrollment(user_id,course_id) VALUES(?,?) ON CONFLICT DO NOTHING',user.user_id,courseId);
  const info = request.method==='GET' ? {course_id:path.slice((root+'state/').length)} : await body(request,8192);
  const id=info?.course_id;
  if (!fixedId(id)) return fail(400,'코스를 확인해 주세요.');
  const task=assigned?await sql(db,`SELECT c.id,c.modules_json,a.teacher_id,a.manifest,a.submitted_at FROM d1_assignment a
    JOIN course_v2 c ON c.id=a.course_id WHERE a.course_id=? AND a.student_id=?`,id,user.user_id).first():null;
  const course=task||await publicCourse(db,id);
  if (!course) return fail(404,'코스를 찾을 수 없습니다.');
  const modules=validModules(course);
  if (!modules?.length) return fail(409,'준비 중인 코스입니다.');
  const operation=path.slice(root.length);
  if (operation==='next'||operation.startsWith('state/')) {
    const completed=await completedModules(db,user.user_id,course,modules),
      state=stateFor(user.user_id,course,modules,completed);
    if (operation!=='next') return wrap({...state,student_state:state});
    await run(enroll(id));
    const next=modules.find(m=>m.id===state.current_module_id)||null;
    return wrap({status:state.status,next_module_id:next?.id??null,next_module:next,student_state:state,curriculum:schedule});
  }
  const m=modules.find(x=>x.id===info.module_id);
  if (!m) return fail(404,'학습 모듈을 찾을 수 없습니다.');
  const q=await questionRows(db,m,task?.teacher_id);
  if (!q) return fail(409,'검수를 마친 문제 전체를 불러올 수 없습니다.');
  if(task && task.manifest!==q.manifest)return fail(409,'배정 후 문항이 변경되었습니다.');
  if(task && task.submitted_at && operation!=='submit')return fail(409,'제출을 마친 과제입니다.');
  if (operation==='problem-solve/load') {
    const attempt_id=task?id:crypto.randomUUID();
    const records=await db.batch([
      enroll(id),
      sql(db,'DELETE FROM d1_course_attempt WHERE attempt_id IN (SELECT attempt_id FROM d1_course_attempt WHERE attempt_id<>course_id AND expires_at <= unixepoch() ORDER BY expires_at LIMIT 4)'),
      sql(db,'INSERT INTO d1_course_attempt(attempt_id,user_id,course_id,module_id,manifest,pass_rate,expires_at) VALUES(?,?,?,?,?,?,unixepoch()+3600) ON CONFLICT(attempt_id) DO UPDATE SET expires_at=excluded.expires_at WHERE d1_course_attempt.user_id=excluded.user_id AND d1_course_attempt.course_id=excluded.course_id',
        attempt_id,user.user_id,id,m.id,q.manifest,m.pass_rate)
    ]);
    if (!records.every(x=>x.success)) throw new Error('could not start course attempt');
    const answers=task?await all(sql(db,'SELECT quest_id,selected_index FROM d1_course_answer WHERE attempt_id=?',attempt_id)):[];
    return wrap({answers,course_id:id,module_id:m.id,quests:q.items.map(x=>x.shown),
      pass_rate:m.pass_rate,runtime_attempt:{attempt_id,first_submit_locked:true}});
  }
  const attemptId=info.attempt_id;
  if (!uuid(attemptId)) return fail(400,'풀이 회차를 확인해 주세요.');
  const attempt=await loadAttempt(db,attemptId,user.user_id,id,m.id);
  if (!attempt) return fail(404,'풀이 회차가 만료되었거나 없습니다.');
  if (attempt.manifest!==q.manifest||attempt.pass_rate!==m.pass_rate) return fail(409,'문제가 변경되어 다시 열어야 합니다.');
  if (operation==='problem-solve/grade') {
    const item=q.items.find(x=>x.id===info.quest_id), index=info.selected_index;
    if (!item||!Number.isInteger(index)||index<0||index>4) return fail(400,'문제와 선택값을 확인해 주세요.');
    const result=await sql(db,`INSERT INTO d1_course_answer(attempt_id,quest_id,selected_index,is_correct)
      SELECT ?,?,?,? FROM d1_course_attempt WHERE attempt_id=? AND user_id=? AND expires_at>unixepoch()
      ON CONFLICT(attempt_id,quest_id) DO UPDATE SET selected_index=d1_course_answer.selected_index
      WHERE d1_course_answer.selected_index=excluded.selected_index
      RETURNING is_correct`,attemptId,item.id,index,index===item.key?1:0,attemptId,user.user_id).first();
    if (!result) return fail(409,'이미 제출한 문제입니다.');
    if (dashboard && !task) await run(sql(db,'INSERT OR IGNORE INTO d1_record(user_id,attempt,quest_id,correct) VALUES(?,?,?,?)',user.user_id,attemptId,item.id,result.is_correct));
    if (dashboard) await rateAnswer(db,user.user_id,attemptId,item,result.is_correct);
    const count=await sql(db,'SELECT count(*) AS n FROM d1_course_answer WHERE attempt_id=?',attemptId).first();
    return wrap({raw_correct:!!result.is_correct,pass:!!result.is_correct,module_ready:count.n===q.items.length});
  }
  const counts=await sql(db,
    'SELECT count(*) AS total,COALESCE(sum(is_correct),0) AS correct FROM d1_course_answer WHERE attempt_id=?',attemptId).first();
  if (counts.total!==q.items.length) return fail(409,'모든 문항을 먼저 제출해 주세요.');
  const passed=Math.round(100*counts.correct/counts.total)>=m.pass_rate;
  const writes=[];
  if(task)writes.push(sql(db,`UPDATE d1_assignment SET correct=?,submitted_at=unixepoch() WHERE course_id=? AND student_id=? AND submitted_at IS NULL AND total=? AND manifest=?`,counts.correct,id,user.user_id,counts.total,q.manifest));
  if (passed) writes.push(sql(db,`INSERT INTO d1_course_completion(user_id,course_id,module_id,manifest,pass_rate)
    VALUES(?,?,?,?,?) ON CONFLICT(user_id,course_id,module_id) DO UPDATE SET manifest=excluded.manifest,
    pass_rate=excluded.pass_rate WHERE d1_course_completion.manifest<>excluded.manifest OR d1_course_completion.pass_rate<>excluded.pass_rate`,
    user.user_id,id,m.id,q.manifest,m.pass_rate));
  if(writes.length)await db.batch(writes);
  const state=stateFor(user.user_id,course,modules,await completedModules(db,user.user_id,course,modules));
  return wrap({passed,correct_count:counts.correct,total_count:counts.total,accuracy:counts.correct/counts.total,student_state:state});
}
