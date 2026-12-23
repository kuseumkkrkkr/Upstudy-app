// A single splitter handles mouse, touch, pen and keyboard resizing.
const writingKeys=new Set(('pad quick pen clearpad read reader memo solve hardlesson paperone retryone quickcheck shuffle repair diag labquestion levelsolve exam flowbuild graph graphexample match ox').split(' '))
const freeKeys=new Set(['pad','quick','pen','clearpad'])
const splitPrefs=new Map()
let paperOnLeft=false
function markWorkspace(face,s){
 if(!writingKeys.has(s.k))return
 face.classList.add('workplane')
 if(freeKeys.has(s.k))face.classList.add('freepaper')
 const slot=face.querySelector('.companion')
 if(!slot.querySelector('.padSlot'))slot.innerHTML='<div class="padSlot" data-key="'+s.k+'"></div>'
 slot.querySelector('.padSlot').innerHTML='<div class="inkPreview">'+icon('notes')+'　풀이 노트</div>'
}
function configureWriting(trialPage){
 let plane=dialog.querySelector('.workplane')
 if(trialPage&&['practice','lesson','solve'].includes(trialPage)){
   plane=document.createElement('div')
   plane.className='workplane demoPlane'
   const t=dialog.querySelector('.trial')
   t.before(plane)
   plane.append(t,dialog.querySelector('.trialExtra'))
 }
 if(!plane)return
 const dock=plane.querySelector('.companion'),slot=dock.querySelector('.padSlot')
 const solo=plane.classList.contains('freepaper')
 const bar=dialog.querySelector('.top')
 const title=plane.querySelector('h2')?.textContent||'풀이'
 const top=document.createElement('div')
 top.className='workTop'
 top.innerHTML='<div class="workName"><button type="button" aria-label="이전 화면">'+icon('back')+'</button><strong>'+esc(title)+'</strong></div>'+
 (solo?'<small>이 탭에서만 유지</small>':'<div class="workModes"><button data-layout="question">'+(['read','reader','memo'].includes(dialog.dataset.current)?'교재':'문제')+'</button><button data-layout="split">함께</button><button data-layout="paper">필기</button></div>')+
 '<div class="workRight"><button class="workFlip" title="풀이 공간 좌우 전환" aria-label="풀이 공간 좌우 전환">⇄</button><button class="workInfo" aria-label="기기 및 화면 설정" aria-expanded="false">'+icon('settings')+'</button><button data-close aria-label="닫기">'+icon('close')+'</button></div>'
 dialog.prepend(top)
 top.querySelector('.workName button').onclick=()=>{
   const back=bar.querySelector('#goBack,[data-act=back]')
   if(back)back.click()
   else if(trialPage&&originKey)show(originKey)
   else dialog.close()
 }
 top.querySelector('.workInfo').onclick=e=>{
   const open=dialog.classList.toggle('inspectWriting')
   const panel=dialog.querySelector('.inspector')
   if(panel)panel.open=open
   e.currentTarget.setAttribute('aria-expanded',String(open))
   if(!open)dialog.scrollTop=0
 }
 const divider=document.createElement('div')
 divider.className='inkDivider'
 divider.tabIndex=0
 divider.setAttribute('role','separator')
 divider.setAttribute('aria-label','문제와 필기 공간 나누기')
 divider.setAttribute('aria-valuemin','18')
 divider.setAttribute('aria-valuemax','78')
 divider.title='드래그하거나 방향키로 크기 조절 · 두 번 눌러 초기화'
 dock.before(divider)
 const keyName=dialog.dataset.current
 const reading=['read','reader','memo','graph','graphexample','shuffle'].includes(keyName)||trialPage==='lesson'
 const compact=innerWidth<700||document.body.dataset.device==='mobile'
 let layout=solo?'paper':compact&&reading?'question':'split'
 const pref=()=>document.body.dataset.device
 const vertical=()=>(innerWidth<=700&&innerHeight>=innerWidth)||['tablet','mobile'].includes(pref())&&!(pref()==='mobile'&&innerWidth>innerHeight&&innerHeight<540)
 const ratio=()=>splitPrefs.get(pref())??({
   mobile:reading?60:keyName==='solve'||trialPage?56:39,
   tablet:reading?57:38,landscape:39,pc:42
 })[pref()]
 const place=()=>{
   plane.dataset.mode=layout
   const percent=ratio()
   plane.style.setProperty('--problem',percent+'%')
   plane.classList.toggle('stacked',vertical())
   plane.classList.toggle('swapSides',paperOnLeft&&!vertical())
   divider.setAttribute('aria-orientation',vertical()?'horizontal':'vertical')
   divider.setAttribute('aria-valuenow',String(percent))
   for(const el of top.querySelectorAll('[data-layout]'))el.setAttribute('aria-pressed',String(el.dataset.layout===layout))
   top.querySelector('.workFlip').hidden=solo||vertical()||layout!=='split'
   top.querySelector('.workFlip').setAttribute('aria-pressed',String(plane.classList.contains('swapSides')))
 }
 top.querySelector('.workFlip').onclick=()=>{paperOnLeft=!paperOnLeft;place()}
 for(const b of top.querySelectorAll('[data-layout]'))b.onclick=()=>{layout=b.dataset.layout;place()}
 const adjust=n=>{splitPrefs.set(pref(),Math.max(18,Math.min(78,Math.round(n))));place()}
 divider.onpointerdown=e=>{
   if(e.button!==0)return
   divider.setPointerCapture(e.pointerId)
   divider.classList.add('dragging')
 }
 divider.onpointermove=e=>{
   if(!divider.hasPointerCapture(e.pointerId))return
   const box=plane.getBoundingClientRect()
   const p=vertical()?(e.clientY-box.top)/box.height:(e.clientX-box.left)/box.width
   adjust(100*(!vertical()&&plane.classList.contains('swapSides')?1-p:p))
 }
 divider.onlostpointercapture=()=>divider.classList.remove('dragging')
 divider.ondblclick=()=>{splitPrefs.delete(pref());place()}
 divider.onkeydown=e=>{
   const dx={ArrowLeft:-4,ArrowRight:4,ArrowUp:-4,ArrowDown:4}[e.key]
   if(!dx)return
   e.preventDefault()
   adjust(ratio()+dx*(!vertical()&&plane.classList.contains('swapSides')?-1:1))
 }
 const active=plane.querySelector('.live')
 // The same question can be opened again from the wrong-answer list.
 let key='',detach
 const mount=()=>{
   const next=solo?'free':active?.dataset.sheet||slot.dataset.key
   if(next===key)return
   key=next
   if(detach)detach()
   detach=attachDeskPad(slot,key)
 }
 if((trialPage==='practice'&&!slot.dataset.key.startsWith('study:'))||keyName==='solve')slot.dataset.key='practice-'+trial.practice
 if(trialPage==='solve')slot.dataset.key='task-'+trial.sent.round+'-'+trial.sent.ids[trial.index]+'-'+trial.sent.title+'-'+(trial.sent.items||questions)[trial.sent.ids[trial.index]].q
 mount()
 if(['pen','clearpad'].includes(dialog.dataset.current)&&solo)slot.querySelector('[data-pad=more]').click()
 const watch=new MutationObserver(mount)
 if(active)watch.observe(active,{attributes:true,attributeFilter:['data-sheet']})
 slot.dataset.ready='true'
 plane.refreshSize=place
 stopPad=()=>{watch.disconnect();detach?.();dialog.classList.remove('inspectWriting')}
}
// Fit the editable region to the visual viewport above the on-screen keyboard.
function fitKeyboard(){
 const v=window.visualViewport
 const input=dialog.querySelector('.workplane :is(input,textarea):focus')
 const active=!!(input&&v&&v.scale===1&&v.height<innerHeight-90)
 dialog.classList.toggle('typing',active)
 if(active){
   dialog.style.setProperty('--visibleHeight',v.height+'px')
   dialog.style.setProperty('--visibleTop',v.offsetTop+'px')
   requestAnimationFrame(()=>input.scrollIntoView({block:'nearest'}))
 }
}
window.visualViewport?.addEventListener('resize',fitKeyboard)
dialog.addEventListener('focusout',()=>requestAnimationFrame(fitKeyboard))
