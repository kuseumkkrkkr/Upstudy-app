const formats={auto:'자동',pc:'PC',landscape:'태블릿 가로',tablet:'태블릿 세로',mobile:'모바일'}
let device=new URLSearchParams(location.search).get('device')
if(!Object.hasOwn(formats,device))device='auto'
const deviceMenu=()=>'<select class="devicePicker" aria-label="기기 보기">'+Object.entries(formats).map(([k,v])=>'<option value="'+k+'">'+v+'</option>').join('')+'</select>'
let stopPad=null
const autoDevice=()=>innerWidth<700?'mobile':innerWidth<980||innerHeight>innerWidth?'tablet':innerWidth<1260||matchMedia('(pointer:coarse)').matches?'landscape':'pc'
function adapt(){
 const d=device==='auto'?autoDevice():device
 const minWidth={mobile:0,tablet:700,landscape:980,pc:1230}[d]
 document.body.dataset.device=d
 document.body.classList.toggle('wide',d!=='mobile')
 document.querySelectorAll('.devicePicker').forEach(e=>e.value=device)
 document.querySelectorAll('[data-switch]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.switch===device))
 $('deviceHint').textContent=(device==='auto'?'현재 '+formats[d]+' · ':'')+({pc:'왼쪽 메뉴와 오른쪽 작업 공간',landscape:'간편 메뉴와 나란히 보기',tablet:'상단 탐색과 분할 보기',mobile:'한 손으로 보는 단일 화면'})[d]
 const previewWidth={pc:1366,landscape:1130,tablet:820,mobile:365}[d]
 const zoom=innerWidth>700&&minWidth&&innerWidth*.96<minWidth?innerWidth*.94/previewWidth:1
 document.body.style.setProperty('--zoom',zoom)
 dialog.classList.toggle('reduced',zoom<1||(innerWidth<=700&&d!=='mobile'))
 $('pdfLink').href=d==='mobile'?'map.pdf':'map-'+d+'.pdf'
 $('pdfLink').textContent=formats[d]+' PDF ↗'
 dialog.querySelector('.workplane')?.refreshSize?.()
 const pad=dialog.querySelector('.padSlot')
 if(pad&&d!=='mobile'&&!pad.dataset.ready){
   pad.dataset.ready='true'
   stopPad=attachDeskPad(pad,pad.dataset.key)
 }
}
function selectDevice(mode){
 device=mode
 const url=new URL(location.href)
 if(mode==='auto')url.searchParams.delete('device')
 else url.searchParams.set('device',mode)
 history.replaceState(null,'',url)
 adapt()
}
function deviceInit(){
 $('deviceBar').innerHTML='<div class="devices">'+Object.entries(formats).map(([k,v])=>'<button data-switch="'+k+'">'+v+'</button>').join('')+'</div><small id="deviceHint"></small>'
 document.addEventListener('change',e=>{if(e.target.matches('.devicePicker'))selectDevice(e.target.value)})
 $('deviceBar').onclick=e=>{const b=e.target.closest('[data-switch]');if(b)selectDevice(b.dataset.switch)}
 window.addEventListener('resize',adapt)
 dialog.addEventListener('close',clearPadView)
 adapt()
}
function clearPadView(){if(typeof stopPad==='function')stopPad();stopPad=null}
function rail(s){
 const sections=s.role==='교사'?[
 ['t_home','수업 노트','home'],['t_courses','코스','course'],['t_docs','문서함','mark'],['t_bank','보유 문항','learn'],['t_exam','시험지 제작','notes'],['t_results','제출 현황','assign'],['t_groups','수업 그룹','profile'],['t_day','일정','cal'],['t_home_menu','전체 메뉴','all']
 ]:s.role==='학부모'?[
 ['p_dashboard','학습 현황','home'],['p_picker','자녀 선택','profile'],['p_reset','조회 종료','back']
 ]:[
 ['home','오늘','home'],['learn','학습','learn'],['mycourse','코스','course'],['text','교재','mark'],['book','문제집','notes'],['assign','과제','assign'],['wrong','오답 노트','undo'],['cal','일정','cal'],['all','전체 메뉴','all']]
 return '<nav class="rail" aria-label="주요 메뉴">'+sections.map(([k,l,g])=>'<button type="button" data-to="'+k+'"'+sectionAttrs(k,s)+'>'+icon(g)+'<span>'+l+'</span></button>').join('')+'</nav>'
}
function needsInk(s){
 return writingKeys.has(s.k)
}
function singleTask(s){
 if(['t_manual','t_manual_error','t_module','t_modules','t_course_new','t_course_edit','t_book','t_bookedit'].includes(s.k))return true
 return s.role==='학생'&&!needsInk(s)&&!['home','today','learn','notes','all','mycourse','library','cal','friends','arena','groups','activity','history','text','book'].includes(s.k)
}
function companion(s){
 if(needsInk(s))return '<div class="padSlot" data-key="'+s.k+'"><div class="ghostPad">'+icon('notes')+' 풀이 노트</div></div>'
 if(s.role!=='학생')return deskWork(s)
 const jump=(k,label,sub,g)=>'<button class="deskJump" data-to="'+k+'">'+icon(g)+'<span>'+esc(label)+'<small>'+esc(sub)+'</small></span></button>'
 const start=studyStatus.unit()
 const {sent,done}=trial
 const more=/친구|소셜|그룹|대결/.test(s.group)
 if(more)return '<h3>함께 공부하기</h3>'+jump('friends','친구','친구 목록과 대화','chat')+jump('groups','스터디 그룹','그룹 일정과 공유 자료','profile')+jump('arena','대결장','실전 문제 연습','rank')
 const agenda=jump('cal','16:00　자율 학습','공통수학 · 30분','cal')+jump('assign',done?'제출 완료':'18:00　과제 마감',sent?.title||'이차함수의 그래프','assign')
 return '<h3>단원 학습 기록</h3><div class="deskScore"><small>이차함수 · 6문제</small><strong>'+start.attempts+' <small>문제 풀이</small></strong><progress value="'+start.attempts+'" max="6"></progress><small>정답 '+start.correct+'개　·　남은 문제 '+(6-start.attempts)+'개</small></div><h3>오늘 일정</h3>'+agenda+jump('notes','내 노트',trial.note?trial.note.slice(0,38):'최근 메모 열기','notes')
}
function frameDesk(s,face){
 const auth=/^(login|signup|account|confirm|outside|loginerror|t_auth|t_login|t_signup|t_autherror|p_login|p_required|p_invalid|p_unavailable|p_unlinked|p_reset|p_check|p_error)$/.test(s.k)
 if(auth)face.classList.add('authView')
 face.classList.add('withDesk')
 const summary=auth?'<div class="welcome"><small>Σ　AIFlow　 /　'+s.role+'</small><h3>'+({학생:'생각을 적고<br>수학을 풀어요.',교사:'수업을 준비하고<br>성장을 확인해요.',학부모:'자녀의 학습을<br>함께 살펴봐요.'}[s.role])+'</h3>'+art.graph+'</div>':rail(s)
 face.insertAdjacentHTML('afterbegin',summary)
 if(!auth&&singleTask(s))face.classList.add('singleTask')
 else if(!auth)face.insertAdjacentHTML('beforeend','<div class="companion">'+companion(s)+'</div>')
 markWorkspace(face,s)
}
function prepareDetail(trialPage){
 clearPadView()
 dialog.querySelector('.top').insertAdjacentHTML('beforeend',deviceMenu())
 configureWriting(trialPage)
 adapt()
}
function trialDesk(page){
 const t=dialog.querySelector('.trial')
 const pad=['lesson','solve','practice'].includes(page)
 const group=({family:'p_dashboard',results:'t_results',assign:'t_assign',edit:'t_exam',inbox:'assign'}[page]||originKey||'home')
 t.insertAdjacentHTML('afterend','<div class="trialExtra companion">'+(pad?'<div class="padSlot" data-key="try-'+page+'"></div>':companion(data[group]))+'</div>')
 prepareDetail(page)
}
