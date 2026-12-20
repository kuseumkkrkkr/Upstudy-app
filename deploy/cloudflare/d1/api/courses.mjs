// Course catalogue reads for fresh D1 only. This does not implement grading or enrollment.
const idPattern = /^[a-z0-9][a-z0-9_.:-]{0,119}$/;
const decode = (s, fallback) => { try { return JSON.parse(s) ?? fallback; } catch { return fallback; } };
const columns = 'id,owner_user_id,title,description,difficulty,duration,tags,focus_tags,target_ovr,modules_json,is_public,created_at,updated_at';
const view = row => ({
  id:row.id, owner_user_id:row.owner_user_id, title:row.title, description:row.description,
  difficulty:row.difficulty, duration:row.duration, tags:decode(row.tags,[]),
  focus_tags:decode(row.focus_tags,[]), target_ovr:row.target_ovr,
  modules:decode(row.modules_json,[]), is_public:!!row.is_public,
  created_at:row.created_at, updated_at:row.updated_at
});
const response = (data, status=200) => Response.json(data,{status,headers:{
  'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'
}});
const fail = (status,detail) => response({detail},status);
const wrap = data => response({success:true,data});
const ordering = new Set(['updated_at','created_at','title','target_ovr','difficulty']);
const one = (value,fallback,min,max) => {
  if (value === null) return fallback;
  if (!/^\d{1,5}$/.test(value)) return null;
  const n=Number(value); return n>=min&&n<=max?n:null;
};

export const isCourseRead = (method,path) => method==='GET' &&
    (path==='/courses/v2' || /^\/courses\/v2\/[^/]+$/.test(path));

export async function courseRead(request,db,user,path,assigned=false) {
  const params=new URL(request.url).searchParams;
  // Private paper courses require a matching assignment for student reads.
  const elevated=user.role==='teacher'||user.role==='admin';
  const filters=[user.role==='admin'?'1=1':elevated?'(is_public=1 OR owner_user_id=?)':'is_public=1'];
  const values=elevated&&user.role!=='admin'?[user.user_id]:[];
  if(assigned && user.role==='student'){
    filters[0]='(is_public=1 OR EXISTS(SELECT 1 FROM d1_assignment a WHERE a.course_id=course_v2.id AND a.student_id=?))';
    values.push(user.user_id);
  }
  if(assigned)filters[0]='('+filters[0]+') AND is_demo=0';
  if (path!=='/courses/v2') {
    const id=path.slice('/courses/v2/'.length);
    if (!idPattern.test(id)) return fail(404,'코스를 찾을 수 없습니다.');
    const row=await db.prepare('SELECT '+columns+' FROM course_v2 WHERE id=? AND '+filters[0]).bind(id,...values).first();
    return row?wrap(view(row)):fail(404,'코스를 찾을 수 없습니다.');
  }
  const limit=one(params.get('limit'),50,1,200), offset=one(params.get('offset'),0,0,2000);
  const sort=params.get('sort')??'updated_at', order=params.get('order')??'desc';
  const visibility=params.get('visibility')??'all', query=(params.get('query')??'').trim(), tag=(params.get('tag')??'').trim();
  const recommended=params.get('recommend_for_ovr');
  if (limit===null||offset===null||!ordering.has(sort)||!['asc','desc'].includes(order)||
      !['all','public','private'].includes(visibility)||query.length>120||tag.length>120||
      (recommended!==null&&!/^-?\d{1,6}$/.test(recommended))) return fail(400,'조회 조건을 확인해 주세요.');
  if (visibility==='public') filters.push('is_public=1');
  if (visibility==='private') filters.push('is_public=0');
  if (params.get('mine_only')==='true') { filters.push('owner_user_id=?');values.push(user.user_id); }
  if (query) {
    filters.push('(instr(lower(title),lower(?))>0 OR instr(lower(description),lower(?))>0)');
    values.push(query,query);
  }
  if (tag) {
    filters.push("EXISTS (SELECT 1 FROM json_each(CASE WHEN json_valid(tags) THEN tags ELSE '[]' END) WHERE value=?)");
    values.push(tag);
  }
  const where=filters.join(' AND '), sorting=recommended===null
    ? sort+' '+order : 'abs(COALESCE(target_ovr,0)-?) ASC,'+sort+' '+order;
  const sortArgs=recommended===null?[]:[Number(recommended)];
  const rows=await db.prepare('SELECT '+columns+' FROM course_v2 WHERE '+where+' ORDER BY '+sorting+', id ASC LIMIT ? OFFSET ?')
    .bind(...values,...sortArgs,limit,offset).all();
  if (!rows.success) throw new Error('D1 course read failed');
  const items=rows.results.map(view);
  if (params.get('include_total')!=='true') return wrap(items);
  const count=await db.prepare('SELECT count(*) AS total FROM course_v2 WHERE '+where).bind(...values).first();
  return wrap({items,total:Number(count.total),limit,offset});
}
