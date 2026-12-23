;(()=>{
 const link=(k,l,c='navrow')=>'<button class="'+c+'" data-to="'+k+'">'+esc(l)+'</button>'
 const pane=t=>'<div class="panel">'+esc(t)+'</div>'
 const mark=(t,i='check')=>'<div class="stamp">'+icon(i)+'<b>'+esc(t)+'</b></div>'
 const open=(t,page)=>'<button class="primary" data-demo="'+page+'">'+esc(t)+'</button>'
 live.outside=r=>r.innerHTML=link('login','학생　·　학습 이어가기')+link('t_login','교사　·　수업 준비')+link('p_login','학부모　·　자녀 기록')
 live.about=r=>r.innerHTML=mark('수학을 탐구하고, 풀고, 기록해요.','learn')+open('그래프를 움직여 보기','lesson')+link('diag','선수 개념 찾기')+link('unit','단계별 코스 평가')+link('login','학생 로그인')
 live.search=r=>{
   r.innerHTML='<label>메뉴 또는 학습 자료<input type="search" placeholder="예: 이차함수"></label><output></output><div class="matches"></div>'
   const q=r.querySelector('input')
   function update(){
     const term=q.value.trim().toLowerCase()
     const found=term?arr.filter(x=>x.role==='학생'&&x.k!=='search'&&[x.title,...x.context].join(' ').toLowerCase().includes(term)):['mycourse','text','wrong','timer'].map(k=>data[k])
     r.querySelector('output').textContent=term?found.length+'개 검색 결과':'자주 찾는 메뉴'
     r.querySelector('.matches').innerHTML=found.map(x=>link(x.k,x.title+' · '+x.group)).join('')||'<p>다른 단어나 과목을 입력해 보세요.</p>'
   }
   q.oninput=update;update()
 }
 live.p_check=r=>r.innerHTML=mark('체험 코드 확인','profile')+link('p_loading','연결된 자녀 확인','primary')+link('p_unlinked','연결되지 않은 경우')+link('p_invalid','잘못된 코드')+link('p_unavailable','점검 중')
 const recover={
  noenrollment:['내 코스','course','수강할 코스 찾기'],runtimeerror:['수강 정보','enrolled','다시 불러오기'],
  drillerror:['추가 연습','work','일반 문제집 열기'],reviewerror:['복습 기록','reviewlog','다시 불러오기'],
  laberror:['학습 진도','labstage','진도 다시 불러오기'],calerror:['개인 일정','cal','일정 다시 불러오기'],
  examretry:['진도 기록','labstage','현재 진도 확인']
 }
 for(const [key,[title,target,cta]] of Object.entries(recover))live[key]=(r,s)=>{
   r.innerHTML=mark(title,'undo')+pane(s.context[1])+'<button class="primary">'+cta+'</button><output role="status"></output>'+link('home','오늘의 학습으로')
   r.querySelector('button').onclick=()=>show(target)
 }
 live.gradeerror=r=>{
   const {selected,lastAnswer}=studyStatus.assessment()
   const resume=selected!==undefined||!lastAnswer
   r.innerHTML=mark('평가 답안 확인','undo')+pane('제출 결과를 확인하지 못했어요.')+
     (selected!==undefined?pane('임시 선택 · '+selected):'')+
     link(resume?'labquestion':'labfeedback',resume?'문항과 답안 확인':'최근 채점 기록 확인','primary')+link('labstage','코스로 돌아가기')
 }
 const outcomes={
    coursecomplete:[2,2,'labcomplete','이수 기록 확인'],diagdone:[6,6,'work','문제집 풀기'],
    testscore:[8,10,'wrong','오답 복습']
 }
 for(const [key,[count,max,target,cta]] of Object.entries(outcomes))live[key]=(r,s)=>{
    r.innerHTML='<div class="inkcover"><strong style="font-size:30px">'+count+' / '+max+'</strong><progress value="'+count+'" max="'+max+'"></progress><small>'+esc(s.context[1])+'</small></div>'+link(target,cta,'primary')+link('home','학습 홈')
 }
 live.guestcourse=r=>r.innerHTML=pane('기본 확인 2 / 3 이상 → 응용 도전 3 / 3')+link('login','로그인하고 코스 시작','primary')+link('diag','무료 진단 체험')+link('work','문제집 먼저 풀기')
 live.labfeedback=r=>{
   const {lastAnswer:q}=studyStatus.assessment()
   if(!q){
     r.innerHTML=pane('아직 제출한 답안이 없어요.')+link('labquestion','평가 문항 열기','primary')
     return
   }
   r.innerHTML=mark(q.name+' · '+q.index+'번','notes')+pane(q.question)+
     pane((q.ok?'정답이에요':'내 답 '+q.selected+' · 정답 '+q.key)+' · '+q.why)+
     link(q.index===3?'labstage':'labquestion',q.index===3?'진도 확인':'다음 문항','primary')
 }
 live.labscore=live.labretry=(r,s)=>{
   const pass=s.k==='labscore',{lastPass,lastFail}=studyStatus.assessment()
   const record=pass?lastPass:lastFail
   const result=record?record.name+' · '+record.points+'/3 정답 · '+(pass?'통과':'다시 도전'):
     pass?'통과 예시 · 기본 확인에서 3문제 중 2개 이상 정답':'보충 예시 · 응용 도전에서 3문제를 모두 맞혀야 통과해요.'
   r.innerHTML=mark('내 코스 진도 '+studyStatus.stage()*50+'%','notes')+pane(result)+
     link('labstage','진도 보기','primary')+(!pass?link('diag','약점 진단'):'')+link('home','학습 홈')
 }
 live.flowresult=r=>r.innerHTML=mark('풀이 순서 완성 · x = 1')+pane('5x + 7 = 12')+
   '<ol><li>양변에서 7 빼기 → 5x = 5</li><li>양변을 5로 나누기 → x = 1</li></ol>'+pane('검산　5 × 1 + 7 = 12')+link('flowbuild','한 번 더 풀기','primary')+link('mode','다른 풀이 방식')
 live.usedquota=r=>r.innerHTML=mark('개인 · 오늘 0/3회 남음','notes')+pane('추가 연습은 한국 시간 자정에 3회로 갱신돼요.')+link('owned','일반 연습 계속하기','primary')+link('read','교재 읽기')
 live.todaydone=r=>r.innerHTML=mark('단원 연습 마무리')+pane('세 문제의 개념을 비교해 보세요. 꼭짓점 · y절편 · 대칭축')+link('pick','다른 단원 찾기','primary')+link('work','연습 다시 보기')
 live.flowmeta=r=>r.innerHTML=mark('함수 탐구반 · 그룹 안에서만 공개','profile')+pane('꼭짓점의 위치 · 3단계 · 공통수학 · 중')+link('sharedflow','공유 풀이 보기','primary')
 for(const k of ['read','reader','memo'])live[k]=r=>{
   const graph='<div class="eqnote"><small>공통수학　03　/　이차함수</small><h3>그래프의 가장 낮은 점</h3><p>y = (x − 2)² + 1</p><svg viewBox="0 0 300 128"><path stroke="#abb3c4" d="M15 106H284M70 4V124"/><path fill="none" stroke="#1f50ed" stroke-width="3" d="M51 7 Q150 165 249 7"/><circle cx="150" cy="86" fill="#1f50ed" r="4"/><text x="161" y="96">(2, 1)</text></svg>제곱은 음수가 될 수 없어요. x = 2에서 가장 작은 y값은 1이에요.</div>'
   const note='<label>내 메모<textarea placeholder="기억할 내용을 적어 보세요">'+esc(trial.note)+'</textarea></label><output role="status"></output>'
   if(k==='memo')r.innerHTML=mark('그래프 관찰 기록','notes')+pane('y = (x − 2)² + 1　·　꼭짓점 (2, 1)')+note+link('read','그래프로 돌아가기','primary')
   else if(k==='reader'&&studyStatus.reader){
     studyStatus.reader(r)
     r.insertAdjacentHTML('beforeend',link('read','그래프 탐구')+link('toc','목차'))
     return
   }else r.innerHTML=open('꼭짓점 직접 움직이기','lesson')+graph+note+link('work','예제 풀기')
   r.querySelector('textarea').oninput=e=>{trial.note=e.target.value;r.querySelector('output').textContent='내 노트에 임시 기록했어요.'}
 }
 const hints=['x − 2가 0이 되는 x를 찾아보세요. 괄호 안의 부호에 주의해요.','y축 위에서는 x가 얼마일까요?','양변에서 1을 빼고 제곱근을 구해 보세요.']
 const reasoning=[
   ['(x − 2)² ≥ 0이므로 y ≥ 1이에요.','x − 2 = 0을 풀면 x = 2예요.','최솟값 1을 갖는 점은 (2, 1)이에요.'],
   ['y축 위의 점은 x = 0이에요.','y = (0 − 2)² + 1 = 4 + 1 = 5','따라서 교점은 (0, 5)이고 y절편은 5예요.'],
   ['y = 10을 대입하면 (x − 2)² = 9예요.','x − 2 = ±3이므로 x = −1 또는 5예요.','두 x좌표의 합은 −1 + 5 = 4예요.']
 ]
 for(const k of ['solve','work','right','hint','answer'])live[k]=r=>{
   const ix=trial.practice,q=questions[ix]
   r.dataset.sheet='practice-'+ix
   const advance=()=>{
     trial.choice=null
     trial.practice=(ix+1)%questions.length
     show(ix===questions.length-1?'todaydone':'solve')
   }
   if(['right','answer','hint'].includes(k)){
     r.innerHTML=mark((k==='right'?'정답이에요':k==='hint'?'첫 단서':'풀이 과정')+'　·　'+(ix+1)+' / 3',k==='right'?'check':'notes')+
       '<div class="reviewQuestion">'+esc(q.q)+'</div>'+
       (k==='hint'?pane(hints[ix]):'<div class="solutionLine"><small>정답　'+(q.answer+1)+'번</small><strong>'+esc(q.opts[q.answer])+'</strong></div>'+
         (k==='answer'?'<ol>'+reasoning[ix].map(step=>'<li>'+step+'</li>').join('')+'</ol>':pane(q.why)))+
       (k==='right'?link('answer','풀이 해설 보기'):'')+
       '<button class="primary">'+(k==='hint'?'다시 풀기':ix===2?'연습 마치기':'다음 문제')+'</button>'+link('read','관련 개념 읽기')
     r.querySelector('.primary').onclick=k==='hint'?()=>{trial.choice=null;show('solve')}:advance
     return
   }
   if(k==='work'){
     r.innerHTML=mark('단원 연습 · 이차함수','notes')+questions.map((entry,i)=>'<button class="navrow">'+(i+1)+'번　'+esc(entry.q)+'</button>').join('')+link('owned','다른 문제집')
     r.querySelectorAll('button:not([data-to])').forEach((b,i)=>b.onclick=()=>{if(ix!==i)trial.choice=null;trial.practice=i;show('solve')})
     return
   }
   r.classList.add('practiceCard')
   r.innerHTML='<div class="practiceMeta"><b>이차함수 · 단원 연습</b><span>'+(ix+1)+' / '+questions.length+'</span></div>'+
     '<div class="practiceSteps" aria-hidden="true">'+questions.map((_,i)=>'<i class="'+(i===ix?'current':'')+'"></i>').join('')+'</div>'+
     answerBlock(q,trial.choice)+'<output role="status"></output><button class="primary"></button>'+
     '<div class="practiceLinks">'+link('answer','단계별 풀이 보기')+link('read','개념 다시 보기')+'</div>'
   const feedback=()=>{
     const ok=trial.choice===q.answer
     const message=r.querySelector('output')
     message.dataset.state=trial.choice===null?'empty':ok?'correct':'retry'
     message.textContent=trial.choice===null?'보기를 누르면 바로 채점돼요.':ok?'정답이에요. '+q.why:practiceHints[ix][trial.choice]
     const btn=r.querySelector('.primary')
     btn.textContent=ok?(ix===2?'연습 마치기':'다음 문제'):trial.choice===null?'첫 단서':'다시 풀기'
     btn.onclick=ok?advance:trial.choice===null?()=>show('hint'):()=>{trial.choice=null;show('solve')}
   }
   feedback()
   const buttons=r.querySelectorAll('.choiceSet button')
   buttons.forEach((b,i)=>b.onclick=()=>{trial.choice=i;if(dialog.contains(r))studyStatus.logChoice(ix,i);buttons.forEach(x=>x.setAttribute('aria-pressed',x===b));feedback()})
 }
 for(const k of ['assign','assignment','submit','review','taskinbox','tasksolve','taskgrid','tasksaved','taskdone','taskerror'])live[k]=(r,s)=>{
   const row=trial.sent?trial:exampleAssignment(k)
   const {sent,answers,done}=row,n=sent.ids.length,answered=Object.keys(answers).length
   const heading=r.closest('.prototype')?.querySelector('h2')
   if(heading&&trial.sent&&['review','tasksaved','taskdone','tasksolve'].includes(k))heading.textContent=done?'과제 제출 완료':answered===n?'모든 답안 저장 완료':answered?'과제 이어 풀기':'과제 시작'
   const guide=r.closest('.prototype')?.querySelector('.guide')
   if(guide&&k!=='taskerror'&&trial.sent)guide.textContent=done?'채점이 끝났어요. 결과를 확인해 보세요.':answered===n?'모든 답안을 저장했어요. 제출 전 답을 확인하세요.':'확정한 문항의 답은 바꿀 수 없어요.'
   const cover='<div class="inkcover"><small>'+sent.round+'회차 · '+esc(sent.student)+'</small><h3>'+esc(sent.title)+'</h3><progress max="'+n+'" value="'+answered+'"></progress><small>'+answered+' / '+n+' 답안 저장'+(done?' · '+assignmentStatus(row):'')+'</small></div>'
   if(k==='taskerror'){
     r.innerHTML=pane('저장 상태를 확인할 수 없어요. 이 탭에 남아 있는 선택과 저장된 답안을 다시 확인하세요.')+open('저장 상태 다시 확인','inbox')+link('taskinbox','목록으로')
     return
   }
   const cta=done?'채점 결과 보기':answered===n?'제출 전 답안 검토':answered?'이어 풀기':'과제 시작'
   const direct=['tasksolve','submit'].includes(k)&&!done&&answered<n
   const brief=k==='assignment'?pane('전체 '+n+'문항 · 확정한 답안은 제출 전에도 바꿀 수 없어요.'):
     k==='taskinbox'?pane('미응답 '+(n-answered)+'개 · '+assignmentStatus(row)):
     k==='tasksaved'&&answered&&!done?pane('답안 '+answered+'개를 저장했어요. 남은 문항을 선택하세요.'):''
   r.innerHTML=cover+brief+(direct?'<button class="primary" data-resume>미응답 문항 열기</button>':open(cta,'inbox'))+
    (k==='taskgrid'||k==='review'||k==='tasksaved'?sent.ids.map((id,i)=>'<button class="navrow" data-problem="'+i+'">'+(i+1)+'번 · '+(id in answers?'보기 '+(answers[id]+1)+' 저장 완료':'미응답')+'</button>').join(''):'')+
    (done||trial.sent?'':'<p>보기 선택 후 확정할 때 저장돼요. 확정한 답은 수정할 수 없어요.</p>')+link('t_results','교사 제출 현황 확인')
   if(direct)r.querySelector('[data-resume]').onclick=()=>{
     if(!trial.sent)Object.assign(trial,row)
     trial.index=sent.ids.findIndex(id=>!(id in answers))
     originKey=k
     draw('solve')
   }
   r.querySelectorAll('[data-problem]').forEach(b=>b.onclick=()=>{
     if(!trial.sent)Object.assign(trial,row)
     trial.index=Number(b.dataset.problem)
     originKey=k
     draw(done?'done':'solve')
   })
 }
})()
