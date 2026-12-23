;(()=>{
 const go=(key,title,sub='',symbol=key)=>'<button class="route" data-to="'+key+'"><span class="glyph">'+icon(symbol)+'</span><span><b>'+esc(title)+'</b>'+(sub?'<small>'+esc(sub)+'</small>':'')+'</span>'+icon('next')+'</button>'
 const head=(title,tag='')=>'<div class="split"><h3>'+title+'</h3><small>'+tag+'</small></div>'
 const stat=(num,text)=>'<div><b>'+num+'</b><small>'+text+'</small></div>'
 const metrics=(...rows)=>'<div class="metrics">'+rows.map(row=>stat(...row)).join('')+'</div>'
 const chart='<svg class="quad" viewBox="0 0 142 110" aria-hidden="true"><g fill="none" stroke="currentColor" opacity=".24"><path d="M0 20H142 M0 40H142 M0 60H142 M0 80H142 M0 100H142 M20 0V110 M40 0V110 M60 0V110 M80 0V110 M100 0V110 M120 0V110"/></g><path d="M4 80H140 M40 2V106" stroke="currentColor" opacity=".65"/><path d="M7 4 Q65 180 123 4" fill="none" stroke="currentColor" stroke-width="3"/><circle cx="65" cy="92" r="4" fill="currentColor"/></svg>'
 const spark=days=>'<div class="weekplot">'+days.map(({total,label},i)=>'<div><span>'+total+'</span><i style="height:'+Math.min(60,total*8)+'px;background:'+(i===6?'var(--b)':'#cfdbff')+'"></i><small>'+(i===6?'오늘':label)+'</small></div>').join('')+'</div>'
 const tiles=(entries)=>'<div class="dock">'+entries.map(([k,l,g])=>'<button data-to="'+k+'">'+icon(g||k)+esc(l)+'</button>').join('')+'</div>'
 const current=()=>trial.sent?.title||'이차함수의 그래프'
 live.home=root=>{
   const {attempts:progress,errors,correct}=studyStatus.unit()
   root.innerHTML='<div class="lessoncover">'+chart+'<span>공통수학　/　03</span><h3>이차함수의<br>그래프</h3><small>단원 연습　'+progress+' / 6문제 · 정답 '+correct+'개</small><progress max="6" value="'+progress+'"></progress><button class="resumeUnit">'+icon('play')+' 이어 풀기</button></div>'+
     head('오늘 할 일',trial.done?'과제 제출 완료':'미제출 1건')+
     go('assign',current(),trial.done?'제출 완료 · 결과 보기':'오늘 18:00까지 · '+(trial.sent?.ids.length||3)+'문항','assign')+
     go('wrong','오답 다시 풀기',errors?'다시 풀 문제 · '+errors+'개':'복습 완료','undo')+
     head('바로 가기')+tiles([['mycourse','내 코스','course'],['text','교재','learn'],['book','문제집','notes'],['timer','집중']])+
     head('최근 7일 풀이','예시 포함 · 시도 횟수')+spark(studyStatus.week())+go('activity','날짜별 기록 보기','','cal')
   root.querySelector('.resumeUnit').onclick=studyStatus.resume
 }
 live.learn=root=>{
   root.innerHTML=head('학습 이어가기','최근 열어 본 단원')+go('unit','이차함수의 그래프','기본 확인 → 응용 도전','graph')+
    head('학습 자료')+go('text','교재','그래프를 움직이며 개념 익히기')+go('book','문제집','단원별 반복 연습과 고난도 문제','notes')+go('mycourse','코스','수강 중인 단원과 이수 기준','course')+
    head('평가와 복습')+tiles([['assign','과제'],['level','진단','rank'],['wrong','오답','undo'],['build','시험지','assign']])
 }
 live.today=root=>{root.innerHTML=head('오늘 일정','2건')+go('cal','16:00　자율 학습','30분 · 단원 복습','cal')+go('assign','18:00　과제 마감',current(),'assign')+head('내 학습')+go('mycourse','이어 듣기','공통수학','course')+go('daily','일일 테스트','오늘 학습 마무리','check')}
 live.alerts=root=>{root.innerHTML=head('오늘','오전')+go('notice','수학반 공지','09:00 · 다음 시간 준비물을 확인해 주세요.','alerts')+go('requests','친구 요청','08:35 · 함께 공부할 친구가 기다리고 있어요.','profile')+head('이전 알림')+go('chat','새 메시지','어제 · 수열 문제 같이 풀어 볼래?','chat')+go('settings','알림 설정')}
 live.all=root=>{
   root.innerHTML='<label class="findrow">'+icon('search')+'<input type="search" placeholder="메뉴 찾기"></label><div class="dock menus">'+edges(data.all).map(([l,k])=>'<button data-to="'+k+'">'+icon(({mycourse:'course',tools:'timer',library:'mark',friends:'chat',arena:'rank',wrong:'undo',book:'notes'})[k]||k)+l+'</button>').join('')+'</div><output></output>'
   root.querySelector('input').oninput=e=>{
     const q=e.target.value.trim()
     const nodes=[...root.querySelectorAll('button')]
     nodes.forEach(b=>b.hidden=!b.textContent.includes(q))
     root.querySelector('output').textContent=nodes.every(b=>b.hidden)?'일치하는 메뉴가 없어요.':''
   }
 }
 live.t_home=root=>{
   const paper=trial.sent
   root.innerHTML='<div class="inkcover"><small>수업 노트　/　공통수학</small><h3>함수 탐구반</h3><p>이번 수업 · 이차함수의 그래프</p><button data-to="t_exam">＋ 시험지 만들기</button></div>'+
   head('과제 현황',paper?'배정한 시험지':'아직 배정 전')+
   (paper?go('t_results',paper.title,trial.done?'제출 완료 · '+score()+' / '+paper.ids.length+' 정답':Object.keys(trial.answers).length+' / '+paper.ids.length+' 답안 저장','assign'):go('t_manual','첫 문항부터 작성하기','보기 5개와 정답을 직접 입력','notes'))+
   head('수업 준비')+tiles([['t_courses','코스','course'],['t_bank','문항','mark'],['t_docs','문서함','notes'],['t_groups','그룹','profile']])+
   head('수업 운영')+go('t_attend','출석부','요일별 학생 출석 확인','check')+go('t_notice_new','새 공지 작성','함수 탐구반','alerts')+go('t_ops','운영 관리','일정 · 재무','cal')
 }
 live.p_loading=root=>{root.innerHTML='<div class="stamp">'+icon('check')+' 체험 코드 확인 완료</div>'+go('p_dashboard','자녀 1','학습 현황 열기','profile')+go('p_empty','자녀 2','학습 현황 열기','profile')+go('p_error','불러오기 오류 체험','코드를 다시 확인하는 경로','undo')}
 const reports={
   p_dashboard:[3,['다항식'],['이차함수'],'공통수학'],p_empty:[0,[],[],''],
   p_submitted:[2,['수열'],[],'대수'],p_outstanding:[1,[],['제목 없는 과제'],'기하'],
   p_no_assignments:[2,[],[],'공통수학'],p_no_courses:[0,['명제'],['집합'],'']
 }
 for(const key in reports)live[key]=root=>{
   let child=key==='p_empty'?2:1
   function paint(){
     const example=child===2?'p_empty':key==='p_empty'?'p_dashboard':key
     const [count,done,due,course]=structuredClone(reports[example])
     const rows=assignmentRows().filter(row=>row.sent.student==='student0'+child)
     const overview=key==='p_dashboard'||key==='p_empty'
     const assigned=overview&&assignmentRows().length>0
     if(assigned){
       due.length=done.length=0
       for(const row of rows)(row.done?done:due).push(row.sent.title+' · '+(row.sent.round||1)+'회차')
     }
     const inner=root.closest('.inner')
     if(inner){
       const header=inner.querySelector('h2'),guide=inner.querySelector('.guide')
       if(header)header.textContent=assigned?'자녀 학습 현황':data[example].title
       if(guide)guide.textContent=assigned?'회차별 제출 상태를 확인하세요.':data[example].context[0]
     }
     root.innerHTML='<div class="familyNav"><div class="seg">'+[1,2].map(i=>'<button aria-pressed="'+(child===i)+'">자녀 '+i+'</button>').join('')+'</div><button class="exitfamily" data-to="p_reset">조회 종료</button></div>'+
       metrics([count,'학습 완료'],[done.length,'제출'],[due.length,'미제출'])+
       head('남은 과제',due.length+'건')+(due.map(d=>'<div class="dued">'+icon('cal')+'<b>'+esc(d)+'</b><small>미제출</small></div>').join('')||'<p class="hint">남은 과제가 없어요.</p>')+
       head('제출한 과제')+(done.map(d=>'<div class="dued">'+icon('check')+esc(d)+'</div>').join('')||'<p class="hint">아직 제출 기록이 없어요.</p>')+
       head('코스별 기록')+(course?'<div class="panel">'+course+'　·　학습 '+count+'개 완료</div>':'아직 이수한 학습이 없어요.')
     const summary=root.closest('.prototype')?.querySelector('.companion .dw-example')
     if(summary){
       summary.replaceChildren()
       const title=document.createElement('div')
       title.textContent='자녀 '+child+' · 학습 '+count+'개 완료'
       summary.append(title,'제출 '+done.length+'건 · 미제출 '+due.length+'건')
     }
     root.querySelectorAll('.seg button').forEach((b,i)=>b.onclick=()=>{child=i+1;paint();root.querySelectorAll('.seg button')[i].focus({preventScroll:true})})
   }
   paint()
 }
 for(const k of ['login','t_login']){
   live[k]=root=>{
     const teacher=k==='t_login'
     root.innerHTML='<div class="signin">'+chart+'<strong>AIFlow</strong><small>'+(teacher?'수업 준비부터 제출 확인까지':'지난 학습부터 이어가세요')+'</small></div><label>체험 아이디<input readonly value="'+(teacher?'teacher01':'student01')+'"></label><label>체험 비밀번호<input type="password" readonly value="sample01"></label><label><input type="checkbox"> 비밀번호 보기</label><button class="primary" data-to="'+(teacher?'t_home':'home')+'">로그인</button>'+go(teacher?'t_signup':'signup','회원가입','체험 정보로 가입 과정 확인','profile')+(teacher?'':go('read','수학 실험실 둘러보기','로그인 없이 교재 탐색','graph'))+go(teacher?'login':'outside','다른 역할로 시작','학생 · 교사 · 학부모','arrow')+go(teacher?'t_autherror':'loginerror','로그인 오류 체험','','undo')
     const field=root.querySelector('[type=password]')
     root.querySelector('[type=checkbox]').onchange=e=>field.type=e.target.checked?'text':'password'
   }
 }
 const savedNotes=live.notes
 live.notes=root=>{
   savedNotes(root)
   root.insertAdjacentHTML('afterbegin',head('내 학습 기록')+tiles([['pad','필기','notes'],['marks','북마크','mark'],['wrong','오답','undo'],['history','기록','cal']])+head('이차함수의 그래프','교재에 연결'))
   root.insertAdjacentHTML('beforeend',go('read','교재에서 확인','꼭짓점과 대칭축','graph')+go('rating','내 레이팅','성취 추이 보기','rank'))
 }
})()
