// Loaded only in the connected QA build. No sample fallback or persistent session.
function openPreviewAccess() {
  clearPadView()
  dialog.dataset.current = 'connect'
  dialog.setAttribute('aria-label','QA 데이터 조회')
  dialog.innerHTML = `<section class="qaAccess">
   <style>
    #detail:has(.qaAccess){width:min(96vw,640px);border-radius:16px}
    .qaAccess{padding:clamp(14px,4vw,28px);line-height:1.6;color:#192239}
    .qaAccess .qaHead{display:flex;align-items:center;justify-content:space-between;gap:8px}
    .qaAccess .qaHead b{color:#1749cf;font-size:14px}
    .qaAccess h2{margin:14px 0 6px;font-size:23px}
    .qaAccess h3{margin-top:18px}
    .qaAccess .qaInfo{padding:12px 14px;border-radius:10px;color:#274171;background:#edf3ff}
    .qaAccess label{font-weight:600;display:block;margin-top:14px}
    .qaAccess input,.qaAccess button{min-height:44px;min-width:0;font-size:15px}
    .qaAccess input,.qaAccess .primary{display:block;width:100%;font-size:16px;margin:6px 0}
    .qaAccess .primary{margin-top:18px}
    .qaAccess .qaNav{display:flex;flex-wrap:wrap;gap:6px;margin:15px 0}
    .qaAccess .qaNav button{flex:1 0 auto;padding:6px 12px}
    .qaAccess [aria-pressed=true]{font-weight:700;color:#1744bc;background:#edf3ff;border-color:#3864eb}
    .qaAccess .qaItem{display:grid;gap:3px;padding:12px 2px;border-bottom:1px solid #dde3ed}
    .qaAccess small{font-size:13px;color:#56647a}
    .qaAccess [role=alert]{color:#a72e22;margin:12px 0}
    .qaAccess button:disabled{opacity:.55}
   </style>
   <div class="qaHead"><b>AIFlow · QA 전용</b><button data-close>닫기</button></div>
   <div class="qaBody"></div></section>`
  const root = dialog.querySelector('.qaAccess')
  const body = root.querySelector('.qaBody')
  const close = root.querySelector('[data-close]')
  const roles = {student:'학생', teacher:'교사', parent:'학부모'}
  let role = 'student', token = '', pending = null
  const lifetime = new AbortController()
  const active = () => root.isConnected && dialog.open && !lifetime.signal.aborted
  function reset() {
    token = ''
    pending?.abort()
    pending = null
    body.replaceChildren()
  }
  function dispose() {
    watcher.disconnect()
    lifetime.abort()
    reset()
    root.remove()
  }
  const watcher = new MutationObserver(() => {
    if (!root.isConnected || !dialog.open) dispose()
  })
  watcher.observe(dialog,{childList:true,attributes:true,attributeFilter:['open']})
  dialog.addEventListener('close', dispose, {signal:lifetime.signal})
  close.addEventListener('click',reset)
  window.addEventListener('pagehide',()=>{dispose();dialog.close()}, {signal:lifetime.signal})
  window.addEventListener('hashchange',()=>{
    if(location.hash!=='#connect' && active()){dispose();dialog.close()}
  },{signal:lifetime.signal})

  function errorMessage(status) {
    return ({
      401:'인증이 만료되었거나 정보가 맞지 않아요. QA 접속 정보를 다시 확인하세요.',
      403:'이 계정에는 조회 권한이 없어요. 역할과 QA 계정을 다시 확인하세요.',
      404:'자료를 찾을 수 없어요. 연결 상태를 확인한 뒤 다시 시도하세요.',
      429:'요청이 많아요. 잠시 후 다시 시도하세요.',
      503:'QA 서버가 준비 중이에요. 잠시 후 다시 확인하세요.'
    })[status] || '데이터를 불러오지 못했어요. 연결을 확인하고 다시 시도하세요.'
  }
  async function request(path, signal, fields) {
    const headers = {Accept:'application/json'}
    if (fields) headers['Content-Type'] = 'application/json'
    else headers.Authorization = 'Bearer '+token
    const response = await fetch('/backend'+path,{
      method:fields?'POST':'GET', headers, signal, credentials:'omit', cache:'no-store',
      redirect:'error', mode:'same-origin', body:fields?JSON.stringify(fields):undefined
    })
    if (!response.ok) throw response.status
    return response.json()
  }
  // Match packages/aiflow_auth/lib/aiflow_auth.dart. The result is password-equivalent.
  async function derive(login, input) {
    const enc = new TextEncoder(), data = enc.encode(input.value)
    input.value = ''
    if(data.length>256 || !data.length) throw 401
    const key = await crypto.subtle.importKey('raw',data,'PBKDF2',false,['deriveBits'])
    data.fill(0)
    const bits = await crypto.subtle.deriveBits({
      name:'PBKDF2',hash:'SHA-256',salt:enc.encode('aiflow:v1:'+login),iterations:600000
    },key,256)
    return btoa(String.fromCharCode(...new Uint8Array(bits))).replaceAll('+','-').replaceAll('/','_').replaceAll('=','')
  }
  async function run(operation, failure) {
    pending?.abort()
    const current = pending = new AbortController()
    const timer = setTimeout(()=>current.abort(),15000)
    try {
      await operation(current.signal)
    } catch(status) {
      if (active() && pending===current) {
        if(status===401 || status===403) login(errorMessage(status))
        else failure(errorMessage(status))
      }
    } finally {
      clearTimeout(timer)
      if (pending===current) pending=null
    }
  }
  function login(error='') {
    reset()
    close.textContent='닫기'
    const parent=role==='parent', teacher=role==='teacher'
    body.innerHTML=`<h2>검증 계정으로 조회하기</h2>
      <p class="qaInfo">QA 서버의 실제 데이터를 읽어요. 운영 계정이나 실제 학생 정보는 입력하지 마세요. 닫으면 이 화면의 접속 정보가 지워져요.</p>
      <div class="qaNav" aria-label="역할 선택">${Object.entries(roles).map(([key,name])=>
        '<button data-qa-role="'+key+'" aria-pressed="'+(key===role)+'">'+name+'</button>').join('')}</div>
      <form autocomplete="off">
        ${parent?'':'<label>'+(teacher?'교사 QA 이메일':'학생 QA 아이디')+'<input id="qaLogin" type="'+(teacher?'email':'text')+'" autocomplete="off" autocapitalize="none" spellcheck="false" maxlength="128" required></label>'}
        <label>${parent?'학부모 QA 접속 코드':'QA 비밀번호'}<input id="qaSecret" type="password" autocomplete="off" minlength="${parent?48:12}" maxlength="${parent?48:256}" required></label>
        <button class="primary" type="submit">조회 시작</button>
        <div role="status"></div>
        <div role="alert">${esc(error)}</div>
      </form>`
    for(const button of body.querySelectorAll('[data-qa-role]')) button.onclick=()=>{
      if(button.dataset.qaRole!==role){role=button.dataset.qaRole; login()}
    }
    const form = body.querySelector('form')
    form.onsubmit=e=>{
      e.preventDefault()
      if(pending) return
      const secret=form.querySelector('#qaSecret')
      form.querySelector('button').disabled=true
      form.querySelector('[role=status]').textContent='접속 정보를 확인하고 있어요…'
      form.querySelector('[role=alert]').textContent=''
      run(async signal=>{
        if(parent) {
          token=secret.value.trim()
          secret.value=''
          if(!/^aifp_[A-Za-z0-9_-]{43}$/.test(token)) throw 401
          const result=await request('/parent/children',signal)
          if(active()&&!signal.aborted) family(result.children)
        } else {
          const id=form.querySelector('#qaLogin').value.trim().toLowerCase()
          const credential_v1=await derive(id,secret)
          if(signal.aborted || !active()) return
          const auth=await request(teacher?'/auth/teacher/login':'/auth/login',signal,
            {[teacher?'email':'username']:id,credential_v1})
          if(signal.aborted || !active()) return
          if(auth.role!==role || typeof auth.token!=='string' || !auth.token) throw 403
          token=auth.token
          dashboard()
        }
      },login)
    }
  }
  const list = value => {
    if(!Array.isArray(value)) throw 502
    return value
  }
  const item = (label,meta='') => '<div class="qaItem"><b>'+esc(String(label||'제목 없음'))+'</b>'+
    (meta?'<small>'+esc(String(meta))+'</small>':'')+'</div>'
  function rows(values,render,empty='표시할 자료가 없어요.') {
    return list(values).map(render).join('') || '<p>'+empty+'</p>'
  }
  function navigate(heading, tabs) {
    close.textContent='접속 종료'
    body.innerHTML='<h2>'+esc(heading)+'</h2><small>D1 · 읽기 전용</small><div class="qaNav"></div><div class="qaResults"></div>'
    const out=body.querySelector('.qaResults'), nav=body.querySelector('.qaNav')
    if(!tabs.length){out.innerHTML='<p>승인된 자녀가 없어요. 담당자에게 연결을 요청하세요.</p>';return}
    function select(index) {
      const [label,path,render]=tabs[index]
      for(const [i,button] of [...nav.children].entries()) button.setAttribute('aria-pressed',String(i===index))
      out.innerHTML='<p role="status">'+esc(label)+' 불러오는 중…</p>'
      run(async signal=>{
        const data=Array.isArray(path)
          ? await Promise.all(path.map(part=>request(part,signal)))
          : await request(path,signal)
        if(signal.aborted || !active()) return
        const content=render(data)
        out.innerHTML='<h3>'+esc(label)+'</h3>'+content
      },message=>{
        out.innerHTML='<p role="alert">'+esc(message)+'</p><button>다시 시도</button>'
        out.querySelector('button').onclick=()=>select(index)
      })
    }
    tabs.forEach(([label],i)=>{
      const button=document.createElement('button')
      button.textContent=label
      button.onclick=()=>select(i)
      nav.append(button)
    })
    select(0)
  }
  function dashboard() {
    const task=['과제','/assignments',d=>rows(d.items,x=>item(x.title,
      (x.submitted_at?'제출 완료 · '+x.correct+' / '+x.total:x.started_at?'풀이 중':'미제출')))]
    const catalog=d=>rows(d.items,x=>item(x.title))
    const docs=d=>rows(d.textbooks,x=>item(x.title,x.subtitle||x.category))
    const shared=[
      ['내 그룹','/social/study-groups/mine',d=>rows(d.groups,x=>item(x.name,x.members+'명'))],
      ['공지',['/account/system-notices','/social/study-groups/notices/my/system'],([global,group])=>{
        const notice=x=>item(x.title,[x.group_name,x.updated_at?.slice(0,10)].filter(Boolean).join(' · '))
        return '<h4>전체 공지</h4>'+rows(global.data.items,notice)+'<h4>그룹 공지</h4>'+rows(group.notices,notice)
      }]
    ]
    navigate(roles[role]+' 학습 자료', role==='teacher' ? [
      task,['교재','/teacher/documents?type=textbook',docs],['시험지','/teacher/documents?type=exam',docs],
      ['문항함','/quests/tray?limit=50',d=>rows(d.items,x=>item(x.quest_id,x.updated_at?.slice(0,10)))],
      ['코스 태그','/courses/hash-tags',d=>rows(d.tags,x=>item(x))],
      ['학년별 태그','/quests/generation-tags',d=>rows(d.groups,x=>item(x.label,list(x.tags).join(' · ')))],...shared
    ] : [
      task,['코스','/courses',d=>rows(d.items,x=>item(x.title,x.description))],
      ['교재','/catalog?kind=textbook',catalog],['문제집','/catalog?kind=problem_book',catalog],
      ['일정·목표',['/academy/students/me/schedule','/challenges/daily-quests'],([schedule,today])=>
        '<h4>오늘의 목표</h4>'+rows(today.items,x=>item(x.title,x.progress+' / '+x.target))+
        '<h4>개인 일정</h4>'+rows(schedule.data.items,x=>item(x.title,[x.date,x.start_time,x.end_time].filter(Boolean).join(' · ')))],
      ['기록·약점',['/history/solve?days=30','/weakness/tags?days=30'],([history,weak])=>
        '<h4>최근 30일 · 최대 50문항</h4>'+rows(weak.tags,x=>item(x.tag,'오답 '+x.count+'회'))+
        '<h4>풀이 내역</h4>'+rows(history.items,x=>item(x.data.quest_title,(x.is_correct?'정답':'오답')+' · '+
          new Date(x.created_at).toLocaleDateString('ko-KR',{timeZone:'Asia/Seoul'})))],
      ['평점',['/account/summary','/rating/user','/rating/tags'],([account,rating,labels])=>
        item('종합 평점 '+Math.round(rating.ovr),'누적 정답 '+account.correct_count+' / '+account.total_solved_count)+
        '<h4>개념별 평점</h4>'+rows(labels.tags,x=>item(x.tag,Math.round(x.rating)+'점 · '+x.attempts+'회'))],
      ['수강 진도',['/courses/enrolled','/courses?limit=200'],([enrolled,courses])=>{
        const titles=new Map(list(courses.items).map(c=>[c.id,c.title]))
        return rows(enrolled.items,x=>item(titles.get(x.course_id)||'수강 코스',Math.round(100*x.percent)+'% 이수'))
      }],
      ['연습 한도','/student/drills',d=>item(d.plan+' · 오늘 '+d.remaining+' / '+d.limit+'회 남음','추가 연습만 적용 · 한국 시간 자정 갱신')],
      ...shared
    ])
  }
  function family(children) {
    navigate('자녀 학습 현황',list(children).map(child=>{
      if(!/^[a-z0-9-]{36}$/.test(child.id) || !Number.isInteger(child.number)) throw 502
      return ['자녀 '+child.number,'/parent/children/'+child.id,d=>{
        if(d.number!==child.number) throw 403
        return '<h3>과제</h3>'+rows(d.assignments,x=>item(x.title,x.submitted?'제출 완료':'미제출'+(x.due?' · '+x.due:'')))+
          '<h3>코스</h3>'+rows(d.courses,x=>item(x.title,x.completed+'개 학습 완료'))
      }]
    }))
  }
  if(!dialog.open) dialog.showModal()
  dialog.scrollTop=0
  if(!window.isSecureContext || ['math-flow.pages.dev','math-flow-classroom-641469e.pages.dev'].includes(location.hostname)) {
    body.innerHTML='<p role="alert">QA 전용 보안 주소에서만 조회할 수 있어요.</p>'
    return
  }
  login()
}
