// In-memory walkthrough. It intentionally never reads or writes an account.
const demos={}
for(const [page,keys] of Object.entries({
  lesson:'read text reader memo',practice:'work solve hint right answer book',
  edit:'t_set t_assign t_assignerror t_paper',results:'t_results t_assigned',
  inbox:'assign assignment submit review taskinbox tasksolve taskgrid tasksaved taskdone taskerror',
  family:'p_dashboard p_picker p_submitted p_outstanding'
}))for(const key of keys.split(' '))demos[key]=page
const demoButton=k=>'<button class="primary" data-demo="'+demos[k]+'">'+({text:'이차함수 그래프 탐구',book:'단원 연습 3문제 시작'}[k]||'직접 체험하기')+'</button> '
const questions=[
 {q:'y = (x − 2)² + 1의 꼭짓점은?',opts:['(−2, 1)','(2, 1)','(2, −1)','(1, 2)','(0, 1)'],answer:1,why:'x = 2일 때 제곱항이 0이므로 최솟값은 1이에요.'},
 {q:'y = (x − 2)² + 1의 그래프가 y축과 만나는 점의 y좌표는?',opts:['1','2','3','4','5'],answer:4,why:'y축 위에서는 x = 0이므로 y = 4 + 1 = 5예요.'},
 {q:'y = (x − 2)² + 1에서 y = 10인 두 점의 x좌표의 합은?',opts:['0','2','4','6','8'],answer:2,why:'x − 2 = ±3이므로 x는 −1과 5예요. 두 수의 합은 4예요.'}
]
// Keep short coordinates together. Long teacher-authored choices use full rows.
function answerBlock(q, choice, action='', locked=false) {
 const compact=q.opts.length===5&&q.opts.every(v=>String(v).length<=7)
 const prompt=esc(q.q).replace(/^y = \(x − 2\)² \+ 1/,m=>'<span class="mathExpr">'+m+'</span>')
 return '<div class="questionPrompt">'+prompt+'</div><div class="choiceSet '+(compact?'shortSet':'')+'" role="group" aria-label="답 선택">'+
  q.opts.map((o,i)=>'<button type="button" '+(action?'data-act="'+action+i+'" ':'')+'aria-pressed="'+(choice===i)+'" '+disabled(locked)+'><span class="optionIndex">'+(i+1)+'</span><span>'+esc(o)+'</span></button>').join('')+'</div>'
}
const practiceHints=[
 ['괄호 안의 부호를 확인해요. x − 2가 0이 되는 값은 무엇일까요?', '', '제곱한 값에 1을 더하면 그래프가 어느 방향으로 움직일까요?', '괄호 안의 수는 가로 이동, 밖의 수는 세로 이동을 나타내요.', 'x가 0일 때와 제곱항이 0일 때를 구분해 보세요.'],
 ['꼭짓점의 높이와 y축에서의 높이를 구분해 보세요.', 'y축 위에서는 x = 0이에요. 식에 대입해 보세요.', '음수를 제곱하면 양수가 돼요. (−2)²을 다시 계산해 보세요.', '제곱항 뒤에 더하는 수까지 반영했나요?', ''],
 ['두 점은 y축이 아니라 그래프의 대칭축에서 같은 거리만큼 떨어져요.', '두 수의 평균을 구했나요? 문제는 합을 묻고 있어요.', '', '두 x좌표의 차와 합을 구분해 보세요.', 'x − 2의 두 값에 각각 2를 더한 뒤 합해 보세요.']
]
function fresh(){
 return {paper:[0,1,2],title:'이차함수의 그래프',sent:null,answers:{},drafts:{},submittedAt:'',previous:[],index:0,done:false,h:2,v:1,note:'',practice:0,choice:null,child:1,student:'student01'}
}
let trial=fresh(),originKey=''
const btn=(act,l,c='',attrs='')=>'<button type="button" data-act="'+act+'" class="'+c+'" '+attrs+'>'+esc(l)+'</button>'
const mainBtn=(a,l,attrs)=>btn(a,l,'primary',attrs)
const panel=t=>'<div class="panel">'+t+'</div>'
const disabled=test=>test?'disabled':''
const score=(row=trial)=>row.sent.ids.filter(i=>row.answers[i]===(row.sent.items||questions)[i].answer).length
function currentAssignment(){
 const {sent,answers,drafts,index,done,submittedAt}=trial
 return {sent,answers,drafts,index,done,submittedAt}
}
function assignmentRows(){
 return trial.sent?[currentAssignment(),...trial.previous].sort((a,b)=>b.sent.round-a.sent.round):[]
}
function assignmentStatus(row){
 const count=Object.keys(row.answers).length
 return row.done?'제출 완료 · '+score(row)+' / '+row.sent.ids.length+' 정답 · '+row.submittedAt:
   count?'풀이 중 · '+count+' / '+row.sent.ids.length+' 저장':Object.keys(row.drafts).length?'선택 중 · 미확정':'미시작'
}
function assignRound(sent){
 if(trial.sent)trial.previous.push(currentAssignment())
 Object.assign(trial,{sent:{...sent,round:trial.previous.length+1},answers:{},drafts:{},index:0,done:false,submittedAt:''})
}
function switchAssignment(round){
 const ix=trial.previous.findIndex(r=>r.sent.round===round)
 if(ix<0)return
 const target=trial.previous[ix]
 trial.previous[ix]=currentAssignment()
 Object.assign(trial,target)
}
function exampleAssignment(k){
 const done=k==='taskdone'
 const answers=done||k==='review'?{0:1,1:4,2:0}:['tasksaved','taskgrid','assignment','submit'].includes(k)?{0:1}:{}
 return {sent:{title:'이차함수의 그래프',student:'student01',ids:[0,1,2],round:1},answers,drafts:{},index:0,done,submittedAt:done?'예시 14:30':''}
}
function snapshot(){
 assignRound({title:trial.title.trim(),student:trial.student.trim(),ids:[...trial.paper]})
}
function route(){
 const hash=location.hash.slice(1)
 if(hash==='connect'&&typeof openPreviewAccess==='function')return openPreviewAccess()
 if((hash==='study'||hash.startsWith('study/'))&&typeof openStudy==='function')return openStudy(hash)
 if(['lesson','practice','edit','inbox','results','family'].some(x=>hash==='try-'+x))startDemo(hash.slice(4))
 else show(hash)
}
function startDemo(page){
 originKey=dialog.open&&dialog.querySelector('aside')?dialog.dataset.current:''
 if(['inbox','results','family'].includes(page)&&!trial.sent)Object.assign(trial,exampleAssignment(originKey))
 history.replaceState(null,'','#try-'+page)
 draw(page)
}
function graph(){
 const {h,v}=trial
 const term=(x)=>x===0?'':(x>0?' + ':' − ')+Math.abs(x)
 $('formula').textContent='y = (x'+term(-h)+')²'+term(v)
 $('insight').textContent='꼭짓점 ('+h+', '+v+') · 대칭축 x = '+h+' · 최솟값 '+v
 const x=160+26*h,y=145-21*v
 $('parabola').setAttribute('transform','translate('+x+' '+y+')')
}
function draw(page,msg=''){
 const t=trial,a=t.sent,n=a?.ids.length,saved=Object.keys(t.answers).length
 let title='',body=''
 const nav=btn('lesson','교재')+btn('practice','문제집')
 if(page==='lesson'){
  title='꼭짓점을 움직여 보세요'
  body='<p>제곱항이 0이 되는 곳이 가장 낮은 점이에요. 두 값을 바꿔 위치를 비교해 보세요.</p><div class="eq" id="formula"></div><svg viewBox="0 0 320 220" aria-label="이차함수 그래프"><path d="M0 145H320 M160 0V220" stroke="#aab2c2"/><text x="303" y="139">x</text><text x="165" y="15">y</text><g id="parabola"><path d="M0 -220V220" stroke="#7498fa" stroke-dasharray="4 4"/><path d="M-104 -336 Q0 336 104 -336" stroke="#1f50ed" fill="none" stroke-width="3"/><circle r="5" fill="#1f50ed"/></g></svg><output id="insight"></output>'+['h','v'].map((k,i)=>'<label>'+(i?'위아래 이동':'좌우 이동')+'<input type="range" min="-3" max="3" id="'+k+'" value="'+t[k]+'"></label>').join('')+'<label>단원 메모<textarea id="note" placeholder="대칭축을 찾는 방법을 적어 보세요">'+esc(t.note)+'</textarea></label><small id="noteState">체험 중에만 메모가 유지돼요.</small>'+mainBtn('practice','기본 예제 3문제 풀기')
 }else if(page==='practice'){
  const q=questions[t.practice],ok=t.choice===q.answer
  title='연습 '+(t.practice+1)+' / 3'
  body=answerBlock(q,t.choice,'pick')+
   (t.choice===null?'':panel(ok?'정답이에요. '+q.why:'다시 생각해 보세요. '+practiceHints[t.practice][t.choice]))+
   (ok?mainBtn('advance',t.practice===2?'연습 마치기':'다음 문제'):'')+btn('lesson','교재와 메모 보기')
 }else if(page==='finish'){
  title='연습 3문제 완료'
  body=panel('문제집 연습은 코스 평가와 별개예요. 코스를 이수하려면 기본 확인에서 3문제 중 2개 이상, 응용 도전에서 3문제 모두 맞혀야 해요.')+nav
 }else if(page==='edit'){
  title='시험지 편집'
  body='<label>시험지 제목<input id="title" maxlength="60" value="'+esc(t.title)+'"></label>'+t.paper.map((id,i)=>panel('<b>'+(i+1)+'. '+questions[id].q+'</b><div class="flex">'+btn('up'+i,'위로','',disabled(!i))+btn('remove'+i,'빼기')+'</div>')).join('')+
   questions.map((q,i)=>t.paper.includes(i)?'':btn('add'+i,'＋ '+q.q,'wide')).join('')+mainBtn('assign','배정 대상 선택 · '+t.paper.length+'문항',disabled(!t.paper.length))+(a?btn('results','보낸 과제 확인'):'')
 }else if(page==='assign'){
  title='저장하고 과제 배정'
  body=panel(esc(t.title)+' · '+t.paper.length+'문항')+'<label>학생 아이디<input id="student" maxlength="30" value="'+esc(t.student)+'"></label><small>체험용 아이디 student01만 입력하세요. 지정한 학생만 풀 수 있고, 이후 편집해도 보낸 시험지는 유지돼요.</small>'+(a?'<p>기존 회차의 답안과 제출 기록은 유지돼요.</p>':'')+mainBtn('send','이 학생에게 배정')+btn('edit','편집으로 돌아가기')
 }else if(page==='again'){
  title='새 회차를 배정할까요?'
  body=panel(esc(t.title)+' · '+t.paper.length+'문항 · '+esc(t.student))+
   panel('기존 '+assignmentRows().length+'회차 · 제출 '+assignmentRows().filter(r=>r.done).length+'건을 보존해요.')+
   mainBtn('resend','새 회차 배정')+btn('assign','취소')
 }else if(page==='results'){
  title='과제 제출 현황'
  body=panel('<b>'+a.round+'회차 · '+esc(a.title)+'</b><p>'+esc(a.student)+' · '+assignmentStatus(t)+'</p>')+mainBtn('inbox','학생 화면으로 전환')+btn('teacher','교사 제출 현황')+(a.items?'':btn('edit','원본 편집'))+btn('family','학부모 화면')
 }else if(page==='family'){
  title='자녀 학습 현황'
  const rows=assignmentRows().filter(row=>row.sent.student==='student0'+t.child)
  const completed=rows.filter(row=>row.done).length
  body='<label>연결된 자녀<select id="child"><option value="1">자녀 1</option><option value="2" '+(t.child===2?'selected':'')+'>자녀 2</option></select></label><small>읽기 전용 · 예시 가정</small>'+
   (!rows.length?panel('아직 배정된 과제가 없어요.'):panel('<strong>제출 '+completed+'건 · 미제출 '+(rows.length-completed)+'건</strong>'+
   rows.map(row=>'<p>'+row.sent.round+'회차 · '+esc(row.sent.title)+' · '+(row.done?'제출 완료':'남은 과제')+'</p>').join('')))+btn('results','교사 화면으로 전환')
 }else if(page==='inbox'){
  title=a.student+' · 배정된 과제'
  body=panel('<b>'+a.round+'회차 · '+esc(a.title)+'</b><p>'+n+'문항 · '+assignmentStatus(t)+'</p>')+
   mainBtn(t.done?'done':'resume',t.done?'결과 보기':saved===n?'답안 검토 후 제출':saved?'이어서 풀기':'과제 시작')+
   trial.previous.filter(r=>r.sent.student===a.student).map(r=>btn('round'+r.sent.round,r.sent.round+'회차 · '+r.sent.title+' · '+assignmentStatus(r),'wide')).join('')+
   btn('results','교사 화면으로 전환')
 }else if(page==='solve'){
  const id=a.ids[t.index],q=(a.items||questions)[id],locked=id in t.answers,choice=t.answers[id]??t.drafts[id]
  title='문제 '+(t.index+1)+' / '+n
  const review=saved===n
  if(review)title='제출 전 확인'
  const summary=review?'<div class="answerReview">'+a.ids.map((v,i)=>{
    const item=(a.items||questions)[v],picked=t.answers[v]
    return '<button data-act="go'+i+'" '+(i===t.index?'aria-current="step"':'')+'><span>'+ (i+1)+'번</span><small>보기 '+(picked+1)+'</small><b>'+esc(item.opts[picked])+'</b></button>'
  }).join('')+'</div>':''
  body=(review?'':'<div class="flex taskSteps">'+a.ids.map((v,i)=>btn('go'+i,(i+1)+(v in t.answers?' ✓':v in t.drafts?' · 선택':''),i===t.index?'on':'',i===t.index?'aria-current="step"':'')).join('')+'</div>')+
   '<progress aria-label="저장한 답안" value="'+saved+'" max="'+n+'"></progress><small role="status">'+saved+' / '+n+' 저장 · '+(review?'문항을 누르면 문제가 보여요.':locked?'답안 저장 완료':'확정 전에는 답을 바꿀 수 있어요.')+'</small>'+
   (review?summary+'<div class="reviewPrompt"><b>'+(t.index+1)+'번</b> '+esc(q.q)+'</div>':answerBlock(q,choice,'save',locked))+
   (saved===n?mainBtn('submit','과제 제출'):locked?mainBtn('resume','남은 문제 풀기'):
    mainBtn('confirm',choice===undefined?'답 선택 후 확정':(choice+1)+'번 확정 · 이후 변경 불가',disabled(choice===undefined)))+
   btn('inbox','목록으로')+btn('fail','연결 오류 체험')
 }else if(page==='fail'){
  title='저장 상태를 확인할 수 없어요'
  body=panel('선택한 답은 이 탭에 남아 있어요. 같은 문항을 다시 확인하세요.')+mainBtn('solve','저장 상태 다시 확인')+btn('inbox','목록으로 돌아가기')
 }else if(page==='done'){
  title='제출 완료'
  body=panel(esc(a.title)+'<h2>'+n+'문제 중 '+score()+'개 정답</h2>')+mainBtn('results','교사 제출 현황 확인')+btn('family','학부모 화면')+btn('inbox','과제 목록')
 }
 dialog.innerHTML='<div class="top"><b>AIFlow · 체험용 시안</b><div class="flex">'+(originKey?btn('back','설계도'):'')+'<button data-close>닫기</button></div></div><section class="trial"><small>예시 데이터 · 서버 전송 없음 · 새로고침하면 초기화</small><h2 tabindex="-1">'+esc(title)+'</h2>'+(msg?'<p role="alert">'+esc(msg)+'</p>':'')+body+'</section>'
 trialDesk(page)
 if(!dialog.open)dialog.showModal()
 if(page==='lesson')graph()
 dialog.querySelector('h2').focus({preventScroll:true})
 dialog.scrollTop=0
}
document.addEventListener('input',e=>{
 if(!e.target.closest('.trial'))return
 const {id,value}=e.target
 if(['h','v'].includes(id)){trial[id]=Number(value);graph()}
 if(['title','note','student'].includes(id))trial[id]=value
 if(id==='note')$('noteState').textContent='이 탭에 임시 저장됨 · 새로고침하면 초기화'
 if(id==='child'){trial.child=Number(value);draw('family')}
})
document.addEventListener('click',e=>{
 const el=e.target.closest('[data-demo],[data-act]')
 if(!el)return
 if(el.dataset.demo)return startDemo(el.dataset.demo)
 const t=trial,action=el.dataset.act
 const [,op,num]=action.match(/^([a-z]+)(\d*)$/),i=Number(num)
 switch(op){
  case 'teacher':return show('t_results')
  case 'back':return show(originKey)
  case 'remove':t.paper.splice(i,1);return draw('edit')
  case 'add':t.paper.push(i);return draw('edit')
  case 'up':[t.paper[i-1],t.paper[i]]=[t.paper[i],t.paper[i-1]];return draw('edit')
  case 'assign':return t.title.trim()?draw('assign'):draw('edit','시험지 제목을 입력하세요.')
  case 'send':
   if(t.student.trim()!=='student01')return draw('assign','학생을 찾지 못했어요. student01로 다시 시도하세요.')
   if(t.sent)return draw('again')
   snapshot();return draw('results','과제를 배정했어요.')
  case 'resend':snapshot();return draw('results','새 회차를 배정했어요.')
  case 'round':switchAssignment(i);return draw('inbox')
  case 'resume':t.index=Math.max(0,t.sent.ids.findIndex(id=>!(id in t.answers)));return draw('solve')
  case 'go':t.index=i;return draw('solve')
  case 'save':{
   const id=t.sent.ids[t.index]
   if(id in t.answers)return
   t.drafts[id]=i
   const root=el.closest('.trial')
   root.querySelectorAll('[data-act^=save]').forEach(b=>{
     b.setAttribute('aria-pressed',String(b===el))
   })
   const confirm=root.querySelector('[data-act=confirm]')
   confirm.textContent=(i+1)+'번 확정 · 이후 변경 불가'
   confirm.disabled=false
   root.querySelector('[data-act=go'+t.index+']').textContent=(t.index+1)+' · 선택'
   return
  }
  case 'confirm':{
   const id=t.sent.ids[t.index]
   if(id in t.drafts&&!(id in t.answers)){
    t.answers[id]=t.drafts[id];delete t.drafts[id]
   }
   return draw('solve')
  }
  case 'submit':
   if(t.sent.ids.every(id=>id in t.answers)){t.done=true;t.submittedAt=new Date().toLocaleString('ko-KR');draw('done')}
   return
  case 'pick':t.choice=i;studyStatus.logChoice(t.practice,i);return draw('practice')
  case 'advance':t.choice=null;t.practice=(t.practice+1)%3;return draw(t.practice?'practice':'finish')
  default:draw(op)
 }
})
