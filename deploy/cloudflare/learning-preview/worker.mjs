const headers = {'cache-control':'no-store','x-content-type-options':'nosniff'};
const reply = (obj,status=200)=>Response.json(obj,{status,headers});
const error=(status,detail)=>reply({detail},status);
const prefix='/learning-preview/api/';
async function integerInput(request) {
  if (!/^application\/json(?:\s*;|$)/i.test(request.headers.get('content-type') ?? '')) return null;
  const reader=request.body?.getReader();
  if (!reader) return null;
  const decoder=new TextDecoder();
  let input='',total=0;
  while(true){
    const {value,done}=await reader.read();
    if(done)break;
    total+=value.length;
    if(total>128){await reader.cancel();return null;}
    input+=decoder.decode(value,{stream:true});
  }
  try {
    const answer=JSON.parse(input+decoder.decode())?.answer;
    return Number.isSafeInteger(answer) && Math.abs(answer)<=1_000_000 ? answer : null;
  } catch{return null;}
}
export async function learningApi(request,env) {
  const url=new URL(request.url);
  if (env.AIFLOW_LEARNING_PREVIEW!=='1' || !env.LEARNING_FIXTURE)
    return error(503,'미리보기 서버가 연결되지 않았습니다.');
  const db=env.LEARNING_FIXTURE;
  const path=url.pathname.slice(prefix.length);
  try {
    if(path==='courses' && request.method==='GET') {
      const r=await db.prepare('SELECT id,title,summary FROM preview_courses ORDER BY id LIMIT 12').all();
      if(!r.success)throw new Error('D1');
      return reply({courses:r.results});
    }
    const course=/^courses\/([a-z0-9-]{1,40})$/.exec(path);
    if(course && request.method==='GET') {
      const item=await db.prepare('SELECT id,title,summary FROM preview_courses WHERE id=?').bind(course[1]).first();
      if(!item)return error(404,'코스를 찾을 수 없습니다.');
      const r=await db.prepare(
        'SELECT id,unit,position,prompt,formula FROM preview_problems WHERE course_id=? ORDER BY position LIMIT 40'
      ).bind(item.id).all();
      if(!r.success)throw new Error('D1');
      return reply({...item,problems:r.results});
    }
    const check=/^problems\/([a-z0-9-]{1,40})\/grade$/.exec(path);
    if(check && request.method==='POST') {
      if (request.headers.has('origin') && request.headers.get('origin')!==url.origin)
        return error(403,'이 페이지에서 다시 제출해 주세요.');
      const answer=await integerInput(request);
      if(answer===null)return error(400,'정수로 답을 입력해 주세요.');
      const row=await db.prepare('SELECT answer,explanation FROM preview_problems WHERE id=?').bind(check[1]).first();
      if(!row)return error(404,'문제를 찾을 수 없습니다.');
      return reply(answer===row.answer?{correct:true,explanation:row.explanation}:{correct:false});
    }
    return error(404,'요청을 찾을 수 없습니다.');
  } catch {
    return error(503,'학습 자료를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.');
  }
}
