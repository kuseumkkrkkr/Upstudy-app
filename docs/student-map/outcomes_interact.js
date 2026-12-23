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
  gradeerror:['평가 답안','labfeedback','같은 답안 다시 제출'],examretry:['진도 기록','labscore','제출 다시 시도']
 }
 for(const [key,[title,target,cta]] of Object.entries(recover))live[key]=(r,s)=>{
   r.innerHTML=mark(title,'undo')+pane(s.context[1])+'<button class="primary">'+cta+'</button><output role="status"></output>'+link('home','오늘의 학습으로')
   r.querySelector('button').onclick=e=>{
     if(!['gradeerror','examretry'].includes(key))return show(target)
     e.target.disabled=true
     r.querySelector('output').innerHTML='체험 기록을 반영했어요.'+link(target,'결과 확인')
   }
 }
 const outcomes={
    coursecomplete:[2,2,'labcomplete','이수 기록 확인'],diagdone:[6,6,'work','문제집 풀기'],usedquota:[0,5,'solve','일반 연습 계속하기'],
    todaydone:[6,6,'pick','다른 단원 찾기'],labscore:[2,3,'labstage','진도 보기'],labretry:[2,3,'diag','약점 진단'],testscore:[8,10,'wrong','오답 복습']
 }
 for(const [key,[count,max,target,cta]] of Object.entries(outcomes))live[key]=(r,s)=>{
    r.innerHTML='<div class="inkcover"><strong style="font-size:30px">'+count+' / '+max+'</strong><progress value="'+count+'" max="'+max+'"></progress><small>'+esc(s.context[1])+'</small></div>'+link(target,cta,'primary')+link('home','학습 홈')
 }
 live.guestcourse=r=>r.innerHTML=pane('기본 확인 2 / 3 이상 → 응용 도전 3 / 3')+link('login','로그인하고 코스 시작','primary')+link('diag','무료 진단 체험')+link('work','문제집 먼저 풀기')
 live.labfeedback=r=>r.innerHTML=mark('정답 · x = 2')+pane('y = (x − 2)² + 1에서 제곱항이 0이 되는 x좌표는 2예요.')+link('labquestion','다음 문제','primary')
 live.flowresult=r=>r.innerHTML=mark('풀이 순서 완성')+pane('① 완전제곱식으로 변형 → ② 축 구하기 → ③ 꼭짓점 확인')+link('flowbuild','한 번 더 풀기','primary')
 live.flowmeta=r=>r.innerHTML=mark('함수 탐구반 · 그룹 안에서만 공개','profile')+pane('꼭짓점의 위치 · 3단계 · 공통수학 · 중')+link('sharedflow','공유 풀이 보기','primary')
 for(const k of ['read','reader','memo'])live[k]=r=>{
   r.innerHTML='<div class="eqnote"><small>공통수학　03　/　이차함수</small><h3>그래프의 가장 낮은 점</h3><p>y = (x − 2)² + 1</p><svg viewBox="0 0 300 128"><path stroke="#abb3c4" d="M15 106H284M70 4V124"/><path fill="none" stroke="#1f50ed" stroke-width="3" d="M51 7 Q150 165 249 7"/><circle cx="150" cy="86" fill="#1f50ed" r="4"/><text x="161" y="96">(2, 1)</text></svg>제곱은 음수가 될 수 없어요. x = 2에서 가장 작은 y값은 1이에요.</div>'+open('꼭짓점 직접 움직이기','lesson')+'<label>내 메모<textarea placeholder="기억할 내용을 적어 보세요">'+esc(trial.note)+'</textarea></label><output></output>'+link('work','예제 풀기')
   r.querySelector('textarea').oninput=e=>{trial.note=e.target.value;r.querySelector('output').textContent='내 노트에 임시 기록했어요.'}
 }
 for(const k of ['solve','work','right','hint','answer'])live[k]=r=>{
   const q=questions[trial.practice]
   if(['right','answer','hint'].includes(k)){
     const ix=trial.practice
     const hints=['제곱항이 0이 되는 x를 찾아보세요.','y축 위에서는 x가 얼마일까요?','양변에서 1을 빼고 제곱근을 구해 보세요.']
     r.innerHTML=mark((k==='right'?'정답이에요':k==='hint'?'첫 단서':'풀이 과정')+'　·　'+(ix+1)+' / 3',k==='right'?'check':'notes')+
       '<div class="reviewQuestion">'+esc(q.q)+'</div>'+
       (k==='hint'?pane(hints[ix]):'<div class="solutionLine"><small>정답　'+(q.answer+1)+'번</small><strong>'+esc(q.opts[q.answer])+'</strong></div>'+pane(q.why))+
       (k==='right'?link('answer','풀이 해설 보기'):'')+
       '<button class="primary">'+(k==='hint'?'다시 풀기':ix===2?'연습 마치기':'다음 문제')+'</button>'+link('read','관련 개념 읽기')
     r.querySelector('.primary').onclick=()=>{
       trial.choice=null
       if(k!=='hint')trial.practice=(ix+1)%questions.length
       show(k!=='hint'&&ix===2?'todaydone':'solve')
     }
     return
   }
   r.innerHTML=mark('단원 연습　'+(trial.practice+1)+' / 3','notes')+'<p>'+esc(q.q)+'</p><div class="flex">'+q.opts.map((x,i)=>'<button aria-pressed="'+(i===trial.choice)+'">'+esc(x)+'</button>').join('')+'</div><output></output>'+open('해설과 다음 문제 보기','practice')+link('read','개념 다시 보기')
   const feedback=()=>{r.querySelector('output').textContent=trial.choice===null?'답을 선택해 보세요.':(trial.choice===q.answer?'정답이에요. ':'다시 생각해 보세요. ')+q.why}
   feedback()
   const buttons=r.querySelectorAll('.flex button')
   buttons.forEach((b,i)=>b.onclick=()=>{trial.choice=i;buttons.forEach(x=>x.setAttribute('aria-pressed',x===b));feedback()})
 }
 for(const k of ['assign','assignment','submit','review','taskinbox','tasksolve','taskgrid','tasksaved','taskdone','taskerror'])live[k]=(r,s)=>{
   const sent=trial.sent,n=sent?.ids.length||3,answered=Object.keys(trial.answers).length
   r.innerHTML='<div class="inkcover"><small>배정 과제　·　'+(sent?.student||'student01')+'</small><h3>'+esc(sent?.title||'이차함수의 그래프')+'</h3><progress max="'+n+'" value="'+answered+'"></progress><small>'+answered+' / '+n+' 답안 저장'+(trial.done?' · 제출 완료':'')+'</small></div>'+
    (['assign','assignment','taskinbox'].includes(k)?'':pane('상태 예시 · '+s.context[1]))+
    '<p>첫 선택이 저장돼요. 답을 선택한 후에는 바꿀 수 없어요.</p>'+open(trial.done?'채점 결과 보기':answered?'이어 풀기':'과제 시작','inbox')+link('t_results','교사 제출 현황 확인')
 }
})()
