// Map detail routes to the same destination as their parent section.
function sectionFor(s,mobile=false){
 const k=s.k
 const has=keys=>keys.split(' ').includes(k)
 if(s.role==='학부모')return has('p_picker p_loading')?'p_picker':k==='p_reset'?k:'p_dashboard'
 if(s.role==='교사'){
   if(has('t_home t_check t_find t_ready t_auth t_autherror t_signup_error'))return 't_home'
   if(has('t_make t_exam t_paper t_set')||s.group.includes('시험지 제작')||s.group.includes('비활성')){
     if(!mobile&&has('t_results t_assigned'))return 't_results'
     return 't_exam'
   }
   if(s.group.includes('교재 작성')||has('t_docs t_folders t_guide t_doc t_docs_error t_bankbooks t_bankexams'))
     return mobile?'t_bank':'t_docs'
   if(s.group.includes('문서함'))return 't_bank'
   if(s.group==='코스 관리')return mobile?'t_home':'t_courses'
   if(s.group==='그룹과 초대'||s.group==='학원 운영')return 't_groups'
   if(has('t_day t_opsdate t_month t_start t_end t_events t_ops'))return mobile?'t_home':'t_day'
   return 't_home_menu'
 }
 if(has('home today tasks alerts notice post'))return 'home'
 if(has('quick pad pen clearpad notes marks mark archive wrong weak period retrylist retryone noretries reviewlog reviewerror memo history activity day'))return mobile?'notes':has('wrong weak period retrylist retryone noretries reviewlog reviewerror')?'wrong':has('marks mark memo archive')?'text':has('history activity day')?'cal':'all'
 if(has('assign assignment submit review taskinbox tasksolve taskgrid tasksaved taskdone taskerror emptywork'))return mobile?'learn':'assign'
 if(has('cal month date event timetable calerror'))return mobile?'home':'cal'
 if(has('text owned library reader toc edit tag read readersearch'))return mobile?'learn':'text'
 if(has('book paperone allowance usedquota drillerror shuffle mode hardlesson build preview exam endexam report stats solve work hint right answer'))return mobile?'learn':'book'
 if(s.group==='코스와 과제'||s.group.includes('코스 평가')||has('coursepreview enrolled noenrollment coursecomplete runtimeerror deletecourse guestcourse'))return mobile?'learn':'mycourse'
 if(/탐구|시험|학습 도구|교재와 문제집|연습|풀이/.test(s.group)||has('learn pick'))return 'learn'
 return 'all'
}
function sectionAttrs(key,s,mobile=false){
 return key===sectionFor(s,mobile)?' aria-current="page" class="'+(mobile?'active':'here')+'"':''
}
// Each walkthrough is ephemeral. Never accept real credentials in this public gallery.
const live=Object.create(null),studyStatus={},trail=[]
function sampleView(s){
 const [guide,example]=s.context
 const off=s.group.includes('비활성')
 const role=s.role,teacher=role==='교사'
 const tabs=teacher?[['t_home','수업','home'],['t_bank','문항','mark'],['t_exam','제작','notes'],['t_groups','그룹','profile'],['t_home_menu','전체','all']]:[['home','오늘','home'],['learn','학습','learn'],['notes','노트','notes'],['all','전체','all']]
 const nav=role==='학부모'||/login|signup|auth|account|confirm|outside/.test(s.k)?'':'<nav class="tabnav">'+tabs.map(([k,t,g])=>'<button data-to="'+k+'"'+sectionAttrs(k,s,true)+'>'+icon(g)+'<span>'+t+'</span></button>').join('')+'</nav>'
 const primary=['home','learn','all','notes','t_home','login','t_login','p_dashboard'].includes(s.k)
 const hasLive=!!live[s.k]
 return '<section class="prototype"><div class="appTop"><strong>Σ　AIFlow</strong><small>'+role+'</small>'+(role==='학부모'?'':'<button aria-label="검색" data-to="'+(teacher?'t_find':'search')+'">'+icon('search')+'</button><button aria-label="프로필" data-to="'+(teacher?'t_profile':'profile')+'">'+icon('profile')+'</button>')+'</div><div class="inner">'+
   '<h2>'+esc(s.title)+'</h2>'+(primary?'':'<p class="guide">'+esc(guide)+'</p>')+
   (hasLive?'':'<div class="panel">'+esc(example)+'</div>')+
   (off?'<p class="hint">현재 비활성 상태예요. 수동으로 문항을 작성하거나 보유 문항을 사용할 수 있어요.</p><button data-to="t_manual">문항 직접 작성</button> <button data-to="t_bank">보유 문항</button><h3>설계 경로</h3>':'<div class="live"></div>')+
   '<div class="navlinks"></div></div>'+nav+'<small class="disclaim">체험용 · 새로고침하면 초기화됩니다. 실제 개인정보를 입력하지 마세요.</small></section>'
}
function populate(s,host=dialog){
 const view=host.querySelector('.prototype'),root=view.querySelector('.live'),links=view.querySelector('.navlinks')
 view.dataset.screen=s.k
 frameDesk(s,view)
 const items=edges(s)
 const custom=!!live[s.k],demo=!!demos[s.k]
 links.innerHTML=items.map(([text,k])=>'<button class="navrow" data-to="'+k+'">'+esc(text)+'</button>').join('')
 if(root){
   if(custom)live[s.k](root,s)
   else if(!demo)throw new Error('Missing prototype '+s.k)
   if(demo&&(!custom||['text','book'].includes(s.k)))root.insertAdjacentHTML('afterbegin',demoButton(s.k))
 }
 if(root){
   if(host===dialog && typeof studyEntry==='function')studyEntry(s.k,root)
   for(const el of root.querySelectorAll('output'))el.setAttribute('aria-live','polite')
 }
 if((custom||demo)&&items.length){
   const details=document.createElement('details')
   details.innerHTML='<summary>관련 화면 '+items.length+'개</summary>'
   links.before(details);details.append(links)
 }
 if(!items.length)links.innerHTML='<button data-to="'+({학생:'home',교사:'t_home',학부모:'p_login'}[s.role])+'">시작 화면으로</button>'
}
