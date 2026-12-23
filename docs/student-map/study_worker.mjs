// Pages preview only. No stored credentials, DB writes, arbitrary proxy or public answer key.
import pack from 'study-pack';
import gateway from '../../deploy/cloudflare/worker.mjs';
const catalog = new Map(pack.courses.map(c=>[c.id,c]));
const problems = new Map(pack.problems.map(q=>[q.quest_id,q.payload]));
const reply=(body,status=200)=>Response.json(body,{status,headers:{
 'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'
}});
const fail=(detail,status=400)=>reply({detail},status);
const views = new Set(['health/live','assignments','courses','courses/enrolled',
 'account/system-notices','social/study-groups/mine','social/study-groups/notices/my/system',
 'academy/students/me/schedule','challenges/daily-quests','account/summary','rating/user','rating/tags',
 'catalog','parent/children','teacher/documents','quests/tray','courses/hash-tags','quests/generation-tags',
 'student/drills','history/solve','weakness/tags']);
async function input(request) {
 if(!/^application\/json(?:;|$)/i.test(request.headers.get('Content-Type')||''))return null;
 const size=Number(request.headers.get('Content-Length')??-1);
 if(!Number.isInteger(size)||size<1||size>4096)return null;
 return request.json().catch(()=>null);
}
export default {
 async fetch(request,env){
  const url=new URL(request.url);
  if(!url.pathname.startsWith('/backend/'))return env.ASSETS.fetch(request);
  const path=url.pathname.slice('/backend/'.length), get=request.method==='GET';
  if(url.hostname==='math-flow.pages.dev')return fail('시안 전용 경로입니다.',404);
  if(!get && (request.method!=='POST'||request.headers.get('Origin')!==url.origin))
    return fail('이 화면에서 다시 요청하세요.',403);
  if(path==='study/courses'&&get)
    return reply({revision:pack.revision,items:pack.courses});
  const modulePath=/^study\/([a-z0-9-]+)\/(step[12])$/.exec(path);
  if(modulePath){
    const course=catalog.get(modulePath[1]);
    const step=course?.modules.find(m=>m.id===modulePath[2]);
    if(!step)return fail('단원을 다시 선택하세요.',404);
    const rows=step.problem_ids.map(id=>problems.get(id));
    if(get)return reply({revision:pack.revision,items:rows.map(({header,data})=>({
      id:header.quest_id,q:data.quest_title.blocks[0].content,opts:data.quest_options
    }))});
    const body=await input(request);
    if(!body||!Array.isArray(body.answers)||body.answers.length!==rows.length)
      return fail('세 문항의 답을 모두 골라 주세요.');
    if(body.revision!==pack.revision)return fail('문항이 변경됐어요. 단원을 다시 여세요.',409);
    const results=[];
    for(const [i,row] of rows.entries()){
      const a=body.answers[i];
      if(a?.id!==row.header.quest_id||!Number.isInteger(a.index)||a.index<0||a.index>=5)
        return fail('문항 순서와 선택한 보기를 확인하세요.');
      results.push({correct:a.index===row.data.choice_answer_index,
        answer:row.data.choice_answer_index,explanation:row.solves[0].explanation});
    }
    const correct=results.filter(r=>r.correct).length;
    return reply({correct,total:results.length,passed:Math.round(100*correct/results.length)>=step.pass_rate,results});
  }
  if(env.API_MODE!=='d1-preview'||!env.D1_API)return fail('검토용 D1 연결이 필요합니다.',503);
  if(get && (views.has(path)||/^parent\/children\/[a-z0-9-]{36}$/.test(path)))return gateway.fetch(request,env);
  if(!get && ['auth/login','auth/teacher/login'].includes(path)){
    const b=await input(request),field=path==='auth/login'?'username':'email';
    if(typeof b?.[field]!=='string'||typeof b?.credential_v1!=='string'||!/^[\w-]{43}$/.test(b.credential_v1)
      ||Object.keys(b).length!==2)return fail('검토 계정 정보를 확인하세요.');
    return gateway.fetch(new Request(request,{body:JSON.stringify(b)}),env);
  }
  return fail('공개 시안에서 사용할 수 없는 요청입니다.',403);
 }
};
