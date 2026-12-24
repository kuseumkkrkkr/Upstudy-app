// Only the D1 service holds the inference credentials. Never forward cookies,
// session headers, identifiers, history, screenshots, or the student's work.
const model = 'Muse-Glimmer-1.5-30B-INT4-Q4_K';
const origin = 'https://cw20208021-aiflow--aiflow-glimmer-api.us-east.modal.run';
const answer = (data, status=200) => Response.json(data, {status,headers:{
  'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'
}});
const fail = (status,detail) => answer({detail},status);
const plain = (value,n) => typeof value==='string' && value.trim().length<=n ? value.trim() : '';
export const canInfer = env => !!(env.AIFLOW_MODAL === 'enabled' &&
  env.MODAL_ENDPOINT === origin && env.MODAL_KEY?.length>=12 && env.MODAL_SECRET?.length>=12);

const tasks = {
  '/serverchat/message': {
    role:'student',
    input:b => {
      const prompt=plain(b.user_message,250);
      if (!prompt) return '';
      const question=plain(b.quest_title,300);
      return question ? '문제: '+question+'\n질문: '+prompt : prompt;
    },
    system:'한국 중고등학생의 수학 튜터다. 수학 이외 요청은 짧게 거절하고 개인정보를 묻지 않는다. 정답을 대신 제출하지 말고 첫 단계와 이유를 한국어로 간단히 알려준다. 정보가 부족하면 필요한 조건을 질문한다.',
    parse:text => ({assistant_message:text,model})
  },
  '/exam-editor/problems/draft': {
    role:'teacher',
    input:b => plain(b.topic,160),
    system:'한국 중고교 수학 교사의 요청 주제에 맞는 새로운 객관식 문항 1개를 만든다. 보기 5개 중 답은 하나다. 검산하고 순수 JSON만 출력한다. 형식 {"text":"문제","options":["1","2","3","4","5"],"answer":0,"reason":"검산 과정"}. answer는 0부터 4까지 정답 인덱스다.',
    parse:text=>{
      const v=object(text), q=plain(v.text,1500), reason=plain(v.reason,800);
      const options=Array.isArray(v.options) ? v.options.map(x=>plain(x,200)) : [];
      if (!q || !reason || options.length!==5 || options.includes('') || new Set(options).size!==5 ||
          !Number.isInteger(v.answer) || v.answer<0 || v.answer>4) throw Error();
      return {text:q,options,answer:v.answer,reason};
    }
  },
  '/ox_quiz/generate': {
    role:'student',
    input:b => Array.isArray(b.tags) && b.tags.length>0 && b.tags.length<=6 &&
      b.tags.every(t=>plain(t,40)) && Number.isInteger(b.per_tag) && b.per_tag>=1 && b.per_tag<=3
      ? JSON.stringify({tags:b.tags,per_tag:b.per_tag}) : '',
    system:'각 수학 태그의 개념을 확인할 OX 퀴즈를 per_tag개씩 만든다. 태그는 그대로 복사한다. JSON만 출력한다. {"questions":[{"tag":"태그","question":"수학 명제","answer":true}]}',
    parse:(text,b)=>{
      const list=object(text).questions;
      if(!Array.isArray(list) || list.length!==b.tags.length*b.per_tag ||
         !b.tags.every(tag=>list.filter(q=>q.tag===tag).length===b.per_tag)) throw Error();
      return {questions:list.map(q=>{
        if (!plain(q.question,200) || !b.tags.includes(q.tag) || typeof q.answer!=='boolean') throw Error();
        return {tag:q.tag,question:q.question.trim(),answer:q.answer};
      })};
    }
  }
};
function object(text) {
  return JSON.parse(text.replace(/^\x60{3}(?:json)?\s*/i,'').replace(/\s*\x60{3}$/,''));
}
export const isModalRoute = path => Object.hasOwn(tasks,path);

export async function infer(request,env,user,path,readBody) {
  const task=tasks[path];
  if(request.method!=='POST')return fail(405,'지원하지 않는 요청입니다.');
  if(!user)return fail(401,'로그인이 필요합니다.');
  if(!task || user.role!==task.role)return fail(403,'이 계정에서는 사용할 수 없어요.');
  if(!canInfer(env))return fail(503,'AI 연결이 아직 준비되지 않았어요.');
  const data=await readBody(request,8192);
  const content=data && task.input(data);
  if(!content)return fail(400,'문제나 질문을 짧게 입력해 주세요.');
  const quota=()=>fail(429,'오늘의 AI 사용량을 모두 사용했어요. 일반 학습은 계속할 수 있어요.');
  // The GPU gateway also atomically reserves the workspace-wide daily limit.
  if (!env.D1_AUTH_LIMITER || !(await env.D1_AUTH_LIMITER.limit({key:'ai:'+user.user_id})).success)
    return fail(429,'잠시 후 다시 시도해 주세요.');
  const unavailable=()=>fail(503,'AI 답변을 받지 못했어요. 잠시 후 다시 시도해 주세요.');
  try{
    const result=await fetch(env.MODAL_ENDPOINT+'/v1/chat/completions',{
      method:'POST',redirect:'manual',signal:AbortSignal.timeout(180000),
      headers:{'Content-Type':'application/json','Modal-Key':env.MODAL_KEY,'Modal-Secret':env.MODAL_SECRET},
      body:JSON.stringify({model,max_tokens:384,messages:[
        {role:'system',content:task.system},{role:'user',content}
      ]})
    });
    if(result.status===429)return quota();
    if(!result.ok)return unavailable();
    const payload=await result.json();
    const reply=plain(payload?.choices?.[0]?.message?.content,4096);
    if(!reply || payload.model!==model)return unavailable();
    return answer(task.parse(reply,data));
  }catch{return unavailable();}
}
