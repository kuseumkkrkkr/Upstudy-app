import aiSchema from './ai.txt';
import drillSchema from './drills.txt';
import restoreSchema from './restore.txt';
import dashboardSchema from './dashboard.txt';
import parentSchema from "./parent.txt";
import classroomSchema from "./classroom.txt";
import worker from './app/api/worker.mjs';
import baseline from './baseline.txt';
import catalog from './catalog.txt';
import passkeySchema from './passkeys.txt';
import practiceSchema from './practice.txt';
import papersSchema from "./papers.txt";
import {fixtureDevice} from './passkey-device.mjs';

export default {async test(_controller,env) {
  for(const sql of [baseline,catalog,passkeySchema,practiceSchema,papersSchema,parentSchema,classroomSchema,dashboardSchema,restoreSchema,drillSchema,aiSchema]) {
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
    users.push({role,authn,user_id,token});
  }
  await must(await call('/courses/v2',null,users[0].token),501);
  env = {...env,D1_COURSES:'preview'};
  const [student,teacher]=users;
  for (const q of [
    ['fresh-public','public','수능 수학',1,100],
    ['fresh-private',teacher.user_id,'비공개 수학',0,200],
    ['fresh-other','unrelated','다른 교사 수학',0,300]
  ]) await env.APP_DB.prepare('INSERT INTO course_v2(id,owner_user_id,title,is_public,target_ovr,tags) VALUES(?,?,?,?,?,?)')
    .bind(...q,'["수학"]').run();
  await must(await call('/courses/v2'),401);
  await must(await call('/courses/v2/fresh-private',null,student.token),404);
  await must(await call('/courses/v2/fresh-other',null,teacher.token),404);
  await must(await call('/courses/v2/fresh-private',null,teacher.token),200);
  await must(await call('/courses/v2?sort=invalid',null,teacher.token),400);
  const listing=(await must(await call('/courses/v2?include_total=true&query=%EC%88%98%ED%95%99&tag=%EC%88%98%ED%95%99&recommend_for_ovr=100',null,student.token),200)).data;
  if(listing.total!==1||listing.items[0]?.id!=='fresh-public') throw new Error('Course visibility and filtering');
  const mine=(await must(await call('/courses/v2?mine_only=true&visibility=private',null,teacher.token),200)).data;
  if(mine.length!==1||mine[0].id!=='fresh-private') throw new Error('Course owner filter');
  await must(await call('/courses/v2/runtime/submit',{},student.token),501);
  console.log('D1 actual course catalogue route: auth, visibility, filters, draft isolation passed');
  env={...env,D1_PRACTICE:'preview',D1_DASHBOARD:'enabled'};
  const alternate=(await must(await call('/auth/register',{name:'다른학생',username:'alternate.fixture',grade:'고2',password:'test-password-only-pass'},undefined,23),201)).token;
  {
    const s=student.token, t=alternate, api=async(p,data=null,who=s,status=200)=>must(await call(p,data,who),status);
    const teacherToken=teacher.token;
    const group=(await api('/academy/groups',{name:'반 A'},teacherToken)).data.group_id;
    const inv=(await api('/academy/members/invite',{group_id:group,invited_user_id:student.user_id},teacherToken)).data;
    await api('/academy/members/'+inv.member_id+'/accept',{},t,404);
    await api('/academy/members/'+inv.member_id+'/accept',{});
    const attendance={group_id:group,user_id:student.user_id,status:'present',date:'2026-04-01'};
    await api('/academy/attendance',attendance,teacherToken);
    await api('/academy/attendance?group_id='+group,null,t,403);
    const work=(await api('/academy/assignments',{group_id:group,kind:'course',ref_id:'fresh-public'},teacherToken)).data;
    const sub=(await api('/academy/submissions?assignment_id='+work.assignment_id)).data.items[0];
    await api('/academy/submissions/'+sub.submission_id+'/submit',{},t,404);
    await api('/academy/submissions/'+sub.submission_id+'/submit',{});
    await api('/academy/reports',{submission_id:sub.submission_id,correct_rate:1},teacherToken);
    await api('/academy/submissions/'+sub.submission_id+'/report');
    await api('/challenges/daily-quests/complete',{quest_id:'correct',revision:1},s,409);
    console.log('group, attendance, report ownership OK');
    const f=await api('/social/friend-requests',{username:'alternate.fixture'},s,201);
    const accept='/social/friend-requests/'+f.request_id+'/accept';
    await api(accept,{},s,404);
    const msg={peer:'alternate.fixture',text:'hello'};
    await api('/social/messages',msg,s,403);
    await api(accept,{},t);
    await api('/social/messages',msg,s,201);
    if((await api('/social/conversations',null,t)).messages[0]?.text!=='hello')throw Error('dm');
    await api('/social/messages/alternate.fixture/delete',{},s);
    if((await api('/social/conversations')).messages.length)throw Error('delete');
    if((await api('/social/friends/rankings')).ranks.length!==2)throw Error('rank');
    const level='/level-tests/placement/';
    const test=(await api(level+'start',{},t)).data;
    if(test.questions.length!==25||JSON.stringify(test).includes('choice_answer_index'))throw Error('level');
    const answers=test.questions.map(({item_index,quest_id})=>({item_index,quest_id,selected_index:2}));
    const submit=level+test.session_id+'/submit';
    await api(submit,{answers},s,404);
    await api(submit,{answers},t);
    if(!(await api(level+'status',null,t)).data.completed)throw Error('status');
    const join='/arena/queue/join',duel={queue_type:'duel_exam'};
    const practice=await api(join,duel);
    const match=await api(join,duel,t);
    if(!match.match_id||practice.practice_match_id!==match.match_id)throw Error('match');
    const url='/arena/matches/'+match.match_id;
    const state=await api(url);
    if(state.practice||state.questions[0].answer)throw Error('competition');
    await api(url+'/result',null,t,409);
    for(const question of state.questions)for(const who of [s,t])await api(url+'/answers',{question_id:question.id,answer:'0'},who);
    if(!(await api(url+'/result')).finished)throw Error('result');
    await api('/arena/summary');
    await api('/arena/rankings');
    console.log('friend isolation, placement, matched duel OK');
  }
  const questions=['practice-a','practice-b'];
  const mod={id:'unit-one',type:'problem_solve',problem_ids:questions,pass_rate:50};
  await env.APP_DB.prepare('UPDATE course_v2 SET modules_json=? WHERE id=?').bind(JSON.stringify([mod]),'fresh-public').run();
  const base='/courses/v2/runtime/';
  const scope={course_id:'fresh-public',module_id:mod.id};
  const add=async id=>{
    const p={header:{quest_id:id},data:{quest_title:{blocks:[{type:'text',content:'x+1=2의 해는?'}]},
      quest_answer:{blocks:[{type:'text',content:'hidden solution'}]},quest_options:['0','1','2','3','4'],
      choice_answer_index:1,meta:{private:'must not leak'}},info:{hash_tag:['#대수'],difficulty_score:50},solves:[{flow:'private',hash_tag:['대수'],enter_huddle:3}]};
    await env.APP_DB.prepare('INSERT INTO problem_payload(quest_id,difficulty_tier,difficulty_score,quality_status,payload) VALUES(?,2,100,?,?)')
      .bind(id,'approved',JSON.stringify(p)).run();
  };
  await add(questions[0]);
  await must(await call(base+'problem-solve/load',scope,student.token),409);
  await add(questions[1]);
  const papers='/exam-editor/papers';
  const draft={title:'수학 수동 시험지',items:questions.map((q,i)=>({quest_id:q,order_no:i}))};
  await must(await call(papers,draft,teacher.token),501);
  env={...env,D1_EXAM_PAPERS:'preview'};
  const stranger=(await must(await call('/auth/teacher/register',
    {name:'다른 교사',email:'other@example.test',password:'test-password-only-pass'},undefined,35),201)).token;
  await must(await call(papers,draft),401);
  await must(await call(papers,draft,student.token),403);
  await must(await call(papers,{...draft,items:[{quest_id:'unapproved'}]},teacher.token),422);
  await add('private-foreign');
  await env.APP_DB.prepare('UPDATE course_v2 SET modules_json=? WHERE id=?')
    .bind(JSON.stringify([{...mod,problem_ids:['private-foreign']}]),'fresh-other').run();
  await must(await call(papers,{...draft,items:[{quest_id:'private-foreign'}]},teacher.token),422);
  const paper=await must(await call(papers,draft,teacher.token),200);
  const paperPath=papers+'/'+paper.paper_id;
  await must(await call(paperPath,null,stranger),404);
  await must(await call(papers,{...draft,paper_id:paper.paper_id,expected_updated_at:paper.updated_at},stranger),404);
  const reopened=await must(await call(paperPath,null,teacher.token),200);
  if (reopened.items.length!==2 || reopened.title!==draft.title) throw Error('Paper reload');
  const update={...draft,title:'수정 시험지',paper_id:paper.paper_id,expected_updated_at:paper.updated_at};
  const races=await Promise.all([call(papers,update,teacher.token),call(papers,update,teacher.token)]);
  if (races.map(r=>r.status).sort().join()!=='200,409') throw Error('Concurrent exam update lost');
  const savedPaper=await must(await call(paperPath,null,teacher.token),200);
  if (savedPaper.title!==update.title || savedPaper.updated_at===paper.updated_at) throw Error('Paper version did not advance');
  console.log('D1 actual manual exam draft: save, reload, role/owner isolation, inventory and concurrent edits passed');

  await must(await call(base+'problem-solve/load',scope,teacher.token),403);
  const opened=(await must(await call(base+'problem-solve/load',scope,student.token),200)).data;
  if(opened.quests.map(p=>p.header.quest_id).join()!==questions.join() ||
      /hidden solution|must not leak|choice_answer_index/.test(JSON.stringify(opened))) throw Error('Wrong fixture questions or answers leaked');
  const attempt={...scope,attempt_id:opened.runtime_attempt.attempt_id};
  await must(await call(base+'submit',{...attempt,correct_count:2,total_count:2},student.token),409);
  const pick={...attempt,quest_id:questions[0],selected_index:1};
  await must(await call(base+'problem-solve/grade',pick,alternate),404);
  const first=(await must(await call(base+'problem-solve/grade',pick,student.token),200)).data;
  if(!first.raw_correct||first.module_ready) throw Error('First question status incorrect');
  await must(await call(base+'problem-solve/grade',{...pick,selected_index:2},student.token),409);
  await must(await call(base+'problem-solve/grade',pick,student.token),200);
  const final=(await must(await call(base+'problem-solve/grade',{...pick,quest_id:questions[1],selected_index:4},student.token),200)).data;
  if(final.raw_correct||!final.module_ready) throw Error('Second question status incorrect');
  const history=(await must(await call('/history/solve',null,student.token),200)).items;
  if(history.length!==2||history[0].is_correct||!history[1].is_correct)throw Error('duplicate or incorrect history');
  if((await must(await call('/history/solve',null,alternate),200)).items.length)throw Error('history leak');
  if((await must(await call('/weakness/tags',null,student.token),200)).tags[0].count!==1)throw Error('weakness');
  await must(await call('/history/solve',{quest_id:questions[0],is_correct:true},student.token),405);
  const rating=await must(await call('/rating/user',null,student.token),200);
  if(rating.recent_accuracy!==0.5||rating.lose_streak!==1)throw Error('rating duplicate or wrong outcome');
  const tags=await must(await call('/rating/tags',null,student.token),200);
  if(tags.tags[0].attempts!==2||tags.tags[0].tag!=='대수'||!tags.tags[0].delta)throw Error('tag stats');
  const batch=await must(await call('/rating/submit-batch',{items:questions.map(quest_id=>({...attempt,quest_id,is_correct:true}))},student.token),200);
  if(batch[0].recent_accuracy!==1||batch[1].recent_accuracy!==0.5)throw Error('forged grade');
  await must(await call('/rating/submit',pick,alternate),409);
  await must(await call('/rating/user/'+student.user_id,null,alternate),403);
  for(let i=0;i<2;i++){
    const saved=(await must(await call(base+'submit',{...attempt,correct_count:0,total_count:9},student.token),200)).data;
    if(!saved.passed||saved.correct_count!==1||saved.total_count!==2) throw Error('Wrong server score or replay');
  }
  const mineCourse=(await must(await call(base+'state/fresh-public',null,student.token),200)).data;
  const otherCourse=(await must(await call(base+'state/fresh-public',null,alternate),200)).data;
  if(mineCourse.status!=='completed'||otherCourse.completed_modules.length) throw Error('Wrong progress scope');
  // Prevent outdated scores from applying to a changed version of a question.
  await env.APP_DB.prepare("UPDATE problem_payload SET payload=json_set(payload,'$.data.quest_title.blocks[0].content','새 문제') WHERE quest_id=?").bind(questions[0]).run();
  await must(await call(base+'submit',attempt,student.token),409);
  const enrolled=await must(await call('/courses/enrolled',null,student.token),200);
  const altEnrolled=await must(await call('/courses/enrolled',null,alternate),200);
  if(enrolled.items[0]?.course_id!=='fresh-public'||altEnrolled.items.length) throw Error('Enrollment scope leaks');
  const newer=(await must(await call(base+'state/fresh-public',null,student.token),200)).data;
  if(newer.completed_modules.length) throw Error('stale completion counted');
  console.log('D1 practice fixture passed: missing data, answer privacy, first-submit lock, real grading and scoped progress');
  env={...env,D1_PARENT:'enabled',D1_CLASSROOM:'enabled'};
  {
    const route='/student/drills';
    await must(await call(route,null,teacher.token),403);
    await must(await call(route),401);
    const allowance=await must(await call(route,null,alternate),200);
    if(allowance.remaining!==3) throw new Error('Personal drill allowance');
    await env.APP_DB.prepare("INSERT INTO d1_catalog_content(content_id,kind,title,state,source_hash,payload) VALUES (?,'problem_book','연습','published',?,?)")
      .bind('problem_book:lab-v1-runtime','0'.repeat(64),JSON.stringify({items:[1,2,3,4,5,6]})).run();
    for(let i=0;i<4;i++) {
      const result=await must(await call(route,{unit:'lab-v1-runtime'},alternate),i===3?429:200);
      if(i<3 && result.remaining!==2-i) throw new Error('Incorrect daily usage');
    }
    console.log('D1 optional drill allowance and role isolation passed');
  }
  const found=await must(await call('/exam-editor/problems/search?text=x',null,teacher.token),200);
  if(found.items.length!==2)throw Error('question search');
  const manualPath='/exam-editor/problems/manual';
  const authored={text:'2x+1=3',options:['0','1','2','3','4'],answer:1};
  await must(await call(manualPath,authored,student.token),403);
  const manual=await must(await call(manualPath,authored,teacher.token),200);
  const privateDraft={title:'교사 직접 작성',items:[{quest_id:manual.quest_id}]};
  await must(await call(papers,privateDraft,stranger),422);
  await must(await call(papers,privateDraft,teacher.token),200);
  const otherSearch=await must(await call('/exam-editor/problems/search?quest_id='+manual.quest_id,null,stranger),200);
  if(otherSearch.items.length)throw Error('private teacher question leaked');
  {
    const api=(path,data=null,token=teacher.token,status=200)=>call(path,data,token).then(r=>must(r,status));
    for(const key of ['/teacher/documents','/courses/hash-tags','/quests/generation-tags','/quests/tray'])
      await api(key,null,null,401);
    await api('/teacher/documents',null,student.token,403);
    await api('/quests/tray',null,student.token,403);
    await env.APP_DB.prepare("UPDATE course_v2 SET focus_tags=? WHERE id='fresh-private'").bind('["교사 태그"]').run();
    const tags=await api('/courses/hash-tags');
    if(!tags.tags.includes('교사 태그') || !tags.tags.includes('수학'))throw Error('course tags');
    for(const who of [student.token,stranger]){
      if((await api('/courses/hash-tags',null,who)).tags.includes('교사 태그'))throw Error('tag leak');
    }
    const groups=await api('/quests/generation-tags');
    if(groups.groups.length!==6 || !groups.groups.every(g=>g.tags.length&&g.label))throw Error('curriculum groups');
    const doc='/teacher/documents?type=exam';
    if(!(await api(doc)).textbooks.some(x=>x.exam_id===paper.paper_id))throw Error('exam missing');
    if((await api(doc,null,stranger)).textbooks.length)throw Error('exam leak');
    for(const state of ['draft','published']){
      await env.APP_DB.prepare("INSERT INTO d1_catalog_content(content_id,kind,title,state,source_hash,payload) VALUES (?,'textbook','함수',?,?,?)")
        .bind('textbook:'+state,state,'0'.repeat(64),JSON.stringify({subject:'공통수학',chapters:[{title:'그래프'}]})).run();
    }
    const books=await api('/teacher/documents?type=textbook&tag='+encodeURIComponent('공통수학'));
    if(books.textbooks.length!==1 || books.textbooks[0].textbook_id!=='textbook:published')throw Error('book visibility');
    if((await api('/teacher/documents?category=unknown')).textbooks.length)throw Error('category');
    const tray='/quests/tray',bookmark={quest_id:manual.quest_id,payload:{mode:'simple'}};
    await api(tray,bookmark,stranger,404);
    await api(tray,{quest_id:'private-foreign'},teacher.token,404);
    await api(tray,{quest_id:questions[0]});
    const first=await api(tray,bookmark);
    const again=await api(tray,bookmark);
    const marks=(await api(tray)).items;
    if(!first.id || first.id!==again.id || marks.length!==2 ||
      !marks.some(x=>x.id===first.id && x.payload.mode==='simple') || JSON.stringify(marks).includes('hidden solution'))
      throw Error('tray item contract');
    if((await api(tray,null,stranger)).items.length)throw Error('tray leak');
    await api(tray+'?limit=0',null,teacher.token,400);
    if((await api(tray+'?limit=1')).items.length!==1)throw Error('tray cap');
    await api('/user/storage/%01tray:'+manual.quest_id,null,teacher.token,400);
    console.log('D1 teacher resources: books, papers, tags and isolated tray passed');
  }
  const deploy={username:'runtime.fixture',expected_updated_at:savedPaper.updated_at};
  await must(await call(paperPath+'/deploy',deploy,stranger),404);
  await must(await call(paperPath+'/deploy',deploy,student.token),403);
  const task=await must(await call(paperPath+'/deploy',deploy,teacher.token),200);
  const action={course_id:task.course_id,module_id:'exam'};
  const readTasks=async token=>(await must(await call('/assignments',null,token),200)).items;
  if((await readTasks(stranger)).length||(await readTasks(alternate)).length)throw Error('scope');
  await must(await call('/courses/v2/'+task.course_id,null,alternate),404);
  await must(await call('/courses/v2/'+task.course_id,null,student.token),200);
  for(const op of ['next','problem-solve/load','problem-solve/grade','submit'])
    await must(await call(base+op,{...action,attempt_id:task.course_id},alternate),404);
  await must(await call(base+'next',action,student.token),200);
  const load=async()=> (await must(await call(base+'problem-solve/load',action,student.token),200)).data;
  const openedTask=await load();
  const submission={...action,attempt_id:openedTask.runtime_attempt.attempt_id,correct_count:0,score:0};
  await must(await call(base+'submit',submission,student.token),409);
  for(const quest_id of questions)
    await must(await call(base+'problem-solve/grade',{...submission,quest_id,selected_index:1},student.token),200);
  if((await load()).answers.length!==2)throw Error('lost answers');
  await must(await call(base+'submit',submission,student.token),200);
  const reviewed=(await readTasks(teacher.token))[0];
  if(!reviewed.submitted_at||reviewed.correct!==2||reviewed.total!==2||!reviewed.started_at)throw Error('result');
  if((await must(await call(base+'state/'+task.course_id,null,student.token),200)).data.overall_progress!==1)throw Error('progress');
  console.log('D1 assignment: teacher deploy -> restricted enrollment -> locked answers -> server score -> teacher review passed');
  await must(await call('/auth/register',{name:'admin',grade:'admin',username:'runtime.admin',password:'test-password-only-pass'},undefined,97),201);
  await env.APP_DB.prepare("UPDATE users SET role='admin' WHERE username='runtime.admin'").run();
  const admin=(await must(await call('/admin/login',{username:'runtime.admin',password:'test-password-only-pass'},undefined,97),200)).token;
  const write=async(path,method,token,data,status=200)=>{
    const result=await worker.fetch(new Request(origin+'/backend'+path,{
      method,headers:{authorization:'Bearer '+token,'content-type':'application/json','CF-Connecting-IP':'192.0.2.61'},
      body:data?JSON.stringify(data):undefined
    }),env);
    if(result.status!==status)throw Error(path+' '+result.status);
    return status===204?null:result.json();
  };
  const personal='/academy/students/me/schedule',groups='/social/study-groups';
  const tasks_by_date={'2030-01-12':[{title:'복습',start_time:'10:00',end_time:'11:00'},'오답']};
  await write(personal,'PUT',student.token,{tasks_by_date});
  await write(personal,'PUT',student.token,{tasks_by_date:{'2030-02-30':['bad']}},400);
  const schedule=(await must(await call(personal,null,student.token),200)).data.items;
  if(schedule.length!==2||schedule[0].end_time!=='11:00'||(await must(await call(personal,null,alternate),200)).data.items.length)throw Error('schedule isolation');
  const group=await write(groups,'POST',teacher.token,{name:'수학',max_members:3,lock_enabled:true,password:'private'},201);
  const g=groups+'/'+group.group_id;
  await write(groups+'/join-by-code','POST',student.token,{invite_code:group.invite_code,password:'wrong'},403);
  await write(groups+'/join-by-code','POST',student.token,{invite_code:group.invite_code,password:'private'});
  await write(g+'/messages','POST',student.token,{text:'hello'},201);
  await must(await call(g+'/messages',null,alternate),403);
  await write(g+'/topic','PUT',teacher.token,{topic:'복습'});
  const timetable='/academy/timetable/',prefs=timetable+'preferences';
  let pref;
  for(let i=0;i<3;i++){
    pref=(await write(prefs,'POST',student.token,{group_id:group.group_id,day_of_week:'mon',time_slot:(10+i)+':00-'+(11+i)+':00',priority:i+1})).data;
  }
  await must(await call(prefs+'?group_id='+group.group_id,null,alternate),403);
  await must(await call(timetable+'generate/'+group.group_id,{},student.token),403);
  const proposal=(await must(await call(timetable+'generate/'+group.group_id,{},teacher.token),200)).data;
  if(proposal.sessions.length!==2||proposal.sessions[0].time_slot!=='12:00-13:00')throw Error('timetable scoring');
  await must(await call(timetable+'plans/'+proposal.plan_id+'/apply',{},teacher.token),200);
  if(!(await must(await call(timetable+'plans/'+group.group_id,null,student.token),200)).data.items[0].applied)throw Error('plan missing');
  await write(prefs+'/'+pref.preference_id,'DELETE',student.token);
  const event={title:'시험',scheduled_date:'2099-01-01',scheduled_time:'19:00'};
  await write(g+'/schedules','POST',student.token,event,403);
  await write(g+'/schedules','POST',teacher.token,event,201);
  await must(await call(g+'/schedules',null,alternate),403);
  if((await must(await call(g+'/schedules',null,student.token),200)).schedules[0].title!=='시험')throw Error('schedule missing');
  const notice={title:'notice',content_html:'<p>공지</p>'};
  for(const [path,owner] of [[g+'/notices',teacher.token],['/account/system-notices',admin]]){
    await write(path,'PUT',student.token,notice,403);
    await write(path,'PUT',owner,{...notice,content_html:'<script>bad()</script>'},400);
    await write(path,'PUT',owner,notice);
    await write(path,'PUT',owner,{...notice,content_html:'<b>변경</b>'});
    const read=await must(await call(path,null,student.token),200);
    const items=read.notices||read.data.items;
    if(items.length!==1||items[0].content_html!=='<b>변경</b>')throw Error('notice upsert');
    await write(path+'?title=notice','DELETE',owner,null,path===g+'/notices'?204:200);
  }
  console.log('D1 personal and group schedules, notice permissions, editing and deletion passed');
  const manage=(op,data,token=admin,status=200)=>call('/admin/guardians/'+op,data,token).then(r=>must(r,status));
  const approval={username:'runtime.fixture',number:1,relationship_verified:true};
  await manage('approve',approval,teacher.token,403);
  await manage('approve',{...approval,relationship_verified:false},admin,400);
  const link=await manage('approve',approval);
  const other=await manage('approve',{...approval,username:'alternate.fixture'});
  const issue=async l=>(await manage('issue',{...l,identity_verified:true})).code;
  const old=await issue(link),code=await issue(link),otherCode=await issue(other);
  const children='/parent/children',child=children+'/'+link.link_id;
  await must(await call(children,null,old),401);
  await must(await call(child,null,otherCode),404);
  const report=await must(await call(child,null,code),200);
  if(!report.assignments[0].submitted||!report.courses.length||JSON.stringify(report).includes('runtime.fixture'))throw Error('parent report');
  await manage('revoke',link);
  await must(await call(children,null,code),401);
  await must(await call(child,null,code),404);
  console.log('D1 family approval, issue, rotation, child isolation and revocation passed');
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
