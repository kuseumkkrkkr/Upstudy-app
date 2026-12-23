// Each walkthrough is ephemeral. Never accept real credentials in this public gallery.
const live=Object.create(null),localForms=new Map(),trail=[]
function sampleView(s){
 const [guide,example]=s.context
 const off=s.group.includes('비활성')
 return '<section class="prototype"><div class="notehead"><small>'+s.role+' · '+esc(s.group)+'</small><small>체험 시안</small></div><h2>'+esc(s.title)+'</h2><p>'+esc(guide)+'</p><div class="panel"><small>화면 예시</small><br>'+esc(example)+'</div>'+
 (off?'<p class="hint">현재 서비스에서는 비활성 상태입니다. 설계 경로만 볼 수 있어요.</p>':'<div class="live"></div>')+
 '<div class="navlinks"></div><small>예시 데이터 · 입력 내용은 서버에 전송되지 않아요. 실제 개인정보를 입력하지 마세요.</small></section>'
}
function populate(s){
 const view=dialog.querySelector('.prototype'),root=view.querySelector('.live'),links=view.querySelector('.navlinks')
 const items=edges(s)
 const custom=!!live[s.k],demo=!!demos[s.k]
 links.innerHTML=items.map(([text,k])=>'<button class="navrow" data-to="'+k+'">'+esc(text)+'</button>').join('')
 if(root){
   if(custom)live[s.k](root,s)
   else if(!demo)controls(root,s,links)
   if(demo&&(!custom||['text','book'].includes(s.k)))root.insertAdjacentHTML('beforeend',demoButton(s.k))
 }
 if((custom||demo)&&items.length){
   const details=document.createElement('details')
   details.innerHTML='<summary>관련 화면 '+items.length+'개</summary>'
   links.before(details);details.append(links)
 }
 if(!items.length)links.innerHTML='<button data-to="'+({학생:'home',교사:'t_home',학부모:'p_login'}[s.role])+'">시작 화면으로</button>'
}
function controls(root,s,links){
 const key=s.k
 if(!localForms.has(key))localForms.set(key,{values:{},flags:{},chats:[]})
 const state=localForms.get(key)
 const rows=s.actions.filter(a=>!a.startsWith('@')&&!a.includes('>'))
 const fields=[]
 const messages=document.createElement('output')
 messages.setAttribute('role','status')
 const add=(tag,host=root,text='')=>{const el=document.createElement(tag);host.append(el);el.textContent=text;return el}
 const action=(host,l,fn)=>{const b=add('button',host,l);b.onclick=fn;return b}
 const find=()=>{
   const q=fields.filter(el=>el.type==='search').map(el=>el.value.trim().toLowerCase()).join('')
   links.querySelectorAll('[data-to]').forEach(b=>{
     const d=data[b.dataset.to]
     b.hidden=![b.textContent,d.title,...d.context].join(' ').toLowerCase().includes(q)
   })
   messages.textContent=''
   if(!q)return
   const matches=arr.filter(x=>x.role===s.role&&[x.title,...x.context].join(' ').toLowerCase().includes(q)&&x.k!==key&&!edges(s).some(e=>e[1]===x.k))
   if(!matches.length&&!links.querySelector('button:not([hidden])'))messages.textContent='일치하는 결과가 없어요. 다른 검색어를 입력해 보세요.'
   for(const m of matches.slice(0,4))action(messages,m.title,()=>show(m.k))
 }
 const log=()=>{messages.textContent='';for(const t of state.chats)add('p',messages,'나 · '+t)}
 const commit=(a,b)=>{
   if(/삭제|제외|양도|지우기|나가기|수강 해제/.test(a)){
     messages.textContent=a+' 동작을 체험할까요? '
     action(messages,'취소',()=>messages.textContent='취소했어요.')
     action(messages,'확인',()=>{localForms.delete(key);messages.textContent='이 시안의 입력을 지웠어요. 실제 데이터는 유지돼요.';fields.forEach(x=>x.value='')})
     return
   }
   if(/복사|PDF|인쇄|내보내기|캘린더|문의하기|결제|구매|충전/.test(a)){
     messages.textContent=a+' · 실제 외부 작업은 실행하지 않아요. 대상은 '+s.context[1]
     return
   }
   if(/검색/.test(a))return find()
   if(/초기화/.test(a)){localForms.delete(key);show(key);return}
   if(/새로고침|다시 시도/.test(a)){messages.textContent='예시 기록을 다시 확인했어요. '+s.context[1];return}
   const empty=fields.find(x=>!x.value.trim()&&!x.readOnly&&x.type!=='search'&&!/메모|선택/.test(x.name))
   if(empty&&/저장|보내기|입장|가입|전송|제출|추가|생성|만들기/.test(a)){
     messages.textContent=empty.name+' 항목을 입력해 주세요.';empty.focus();return
   }
   if(/전송|보내기/.test(a)&&fields.some(x=>/메시지|토의/.test(x.name))){
     const input=fields.find(x=>/메시지|토의/.test(x.name))
     state.chats.push(input.value);input.value=state.values[input.name]='';log();return
   }
   state.flags[a]=!state.flags[a]
   b.setAttribute('aria-pressed',state.flags[a])
   messages.textContent=a+' · '+(state.flags[a]?'적용한 예시':'해제')+'  '+(fields.map(x=>x.readOnly?'':x.value).filter(Boolean).join(' · ')||s.context[1])
 }
 for(const token of rows){
   const l=label(token)
   if(token.endsWith('~')){if(!s.context.join('').includes(l))add('small',root,l+' ');continue}
   if(token.startsWith('?')||!/[+!/]$/.test(token)&&!token.includes('/')){
     const box=add('label',root,l),el=add(/메모|내용|설명/.test(l)?'textarea':'input',box)
     if(token.startsWith('?'))el.type='search'
     else if(/비밀번호|접속 코드|이메일/.test(l)){el.readOnly=true;el.value='체험 전용'}
     else if(/시작일|종료일|날짜|상담일/.test(l))el.type='date'
     else if(/금액|시간|정답률|번호|인원|페이지|OVR/.test(l)){el.type='number';el.min=0}
     fields.push(el);el.name=l;el.autocomplete='off';el.maxLength=500
     if(!el.readOnly)el.value=state.values[l]||''
     el.oninput=()=>{state.values[l]=el.value;if(el.type==='search')find();else messages.textContent='이 화면에 임시 기록됨'}
   }else if(token.includes('/')||token.endsWith('+')&&l.includes('·')){
     const strip=add('div');strip.className='flex'
     const options=l.split(/[/·]/)
     for(const choice of options){
       const b=action(strip,choice,()=>{
         state.values[l]=choice
         for(const x of strip.children)x.setAttribute('aria-pressed',x===b)
         const filtered=[...links.children].filter(x=>x.textContent.includes(choice))
         for(const x of links.children)x.hidden=!!filtered.length&&!filtered.includes(x)
         messages.textContent=choice+' 선택 · '+s.context[1]
       })
       b.setAttribute('aria-pressed',(state.values[l]||options[0])===choice)
     }
   }else{
     const b=action(root,l,()=>commit(l,b))
     if(state.flags[l])b.setAttribute('aria-pressed','true')
   }
 }
 root.append(messages)
 if(state.chats.length)log()
 if(fields.some(x=>x.type==='search'&&x.value))find()
}
