// Guided, local-only exercise of the guardian contract. No credentials, network,
// or persistent storage. Standalone gallery examples remain independently viewable.
;(() => {
  const homes = [
    { label:'가정 A', username:'student01' },
    { label:'가정 B', username:'student02' }
  ]
  let serial = 0
  const valid = (home, ticket) => home.linked && !!ticket && home.current === ticket && Date.now() < home.until
  function invalidate(home) {
    if (home.current) home.previous = home.current
    home.current = null
    home.until = 0
  }

  function openFlow(root) {
    const inner = root.closest('.inner')
    const heading = inner.querySelector('h2')
    const intro = inner.querySelector('.guide')
    const links = inner.querySelector('details')
    if (intro) intro.hidden = true
    if (links) links.hidden = true
    let home = homes[0]
    let timer
    const dialog = root.closest('dialog')
    const clear = () => clearTimeout(timer)
    function exit() {
      end()
      if (root.isConnected) show('p_login')
    }
    function paint(title, role, status) {
      clear()
      root.replaceChildren()
      heading.textContent = title
      dialog.setAttribute('aria-label', role+' · '+title)
      heading.focus({preventScroll:true})
      dialog.scrollTop = inner.scrollTop = 0
      node('small', role+' 체험 · 예시 가정만 사용해요.')
      if (status) node('div',status,'panel').setAttribute('role','status')
    }
    function node(tag, text, cls='', parent=root) {
      const child = document.createElement(tag)
      child.textContent = text
      child.className = cls
      parent.append(child)
      return child
    }
    function action(label, fn, cls='navrow') {
      const button = node('button',label,cls)
      button.type = 'button'
      button.setAttribute('aria-label',label)
      button.onclick = () => { if (button.isConnected) fn() }
      return button
    }
    function confirmed(label, title, fn) {
      const line = node('label','')
      const check = node('input','', '', line)
      check.type = 'checkbox'
      line.append(' '+label)
      const commit = action(title, () => { if (check.checked) fn() }, 'primary')
      commit.disabled = true
      check.onchange = () => { commit.disabled = !check.checked }
    }
    function chooseHome() {
      const label = node('label','가정과 학생')
      const select = node('select','','',label)
      homes.forEach(f => node('option',f.label+' · '+f.username,'',select))
      select.selectedIndex = homes.indexOf(home)
      select.onchange = () => { home = homes[select.selectedIndex]; admin() }
    }
    function admin(message) {
      paint('보호자 연결 관리','관리자',message)
      chooseHome()
      if (!home.linked) {
        node('p','연결 전 · 운영에서는 관리자가 다시 로그인한 뒤 승인해요. 교사는 승인할 수 없어요.')
        confirmed('보호자 신원과 학생과의 관계를 확인했어요','자녀 연결 승인',() => {
          invalidate(home)
          home.linked = true
          admin('자녀 1 연결 완료 · 코드를 발급해야 조회할 수 있어요.')
        })
      } else {
        node('p','자녀 1 연결됨 · '+(valid(home,home.current)?'재발급하면 이전 코드는 바로 만료돼요.':'발급 후 1시간 동안 조회할 수 있어요.'))
        confirmed('접속 코드를 받는 보호자 본인을 확인했어요',home.current?'접속 코드 재발급':'접속 코드 발급',() => {
          invalidate(home)
          home.current = '체험 '+(++serial)+'호'
          home.until = Date.now()+3600000
          paint('발급 완료','관리자',home.label+' · '+home.current)
          node('p','1시간 동안 유효해요. 이 코드는 실제 서비스에서 쓸 수 없어요.')
          action('학부모로 조회하기',()=>login(),'primary')
          action('연결 관리로 돌아가기',()=>admin())
        })
        action('연결 해제',() => {
          paint('연결을 해제할까요?','관리자',home.label+' · '+home.username)
          node('p','이 가정의 모든 코드가 만료돼요. 다시 연결하려면 관계를 확인하고 새로 승인해야 해요.')
          action('취소하고 돌아가기',()=>admin(),'primary')
          action('연결 해제 확정',() => {
            invalidate(home)
            home.linked = false
            admin('연결과 코드가 해제됐어요. 이전 코드로는 조회할 수 없어요.')
          })
        })
      }
      action('학부모 접속 체험',()=>login())
      action('기본 예시로 돌아가기',exit)
    }
    function login(message) {
      paint('체험 코드 확인','학부모',message)
      const choices = []
      for (const family of homes) {
        if (family.current) choices.push([family,family.current])
        if (family.previous) choices.push([family,family.previous])
      }
      if (choices.length) {
        const label = node('label','발급받은 체험 코드')
        const select = node('select','','',label)
        node('option','코드를 선택하세요','',select)
        choices.forEach(([family,ticket])=>node('option',family.label+' · '+ticket,'',select))
        const check = action('자녀 현황 조회',() => {
          const [family,ticket] = choices[select.selectedIndex-1]
          report(family,ticket,family)
        },'primary')
        check.disabled = true
        select.onchange = () => { check.disabled = select.selectedIndex===0 }
      } else node('p','아직 코드가 없어요. 관리자 체험에서 자녀를 연결하고 코드를 발급하세요.')
      action('관리자 체험으로 이동',()=>admin())
      action('기본 예시로 돌아가기',exit)
    }
    function report(family,ticket,target) {
      if (!valid(family,ticket)) return login('사용할 수 없는 코드예요. 관리자에게 최신 코드를 요청하세요.')
      if (target !== family) return login('이 코드로 조회할 수 없는 자녀예요. 연결된 가정의 코드를 확인하세요.')
      paint(family.label+' · 자녀 1','학부모','연결 확인 완료 · 읽기 전용')
      const tasks = assignmentRows().filter(r=>r.sent.student===target.username)
      node('h3','과제 제출 현황')
      if (!tasks.length) node('p','이 탭에서 배정한 과제가 아직 없어요.')
      for (const row of tasks) node('div',row.sent.title+' · '+row.sent.round+'회차 · '+(row.done?'제출 완료':'미제출'),'panel')
      action('조회 종료',()=>login('화면에서 자녀 기록을 지웠어요.'),'primary')
      action('다른 가정 접근 거부 체험',()=>report(family,ticket,homes.find(x=>x!==family)))
      action('관리자 체험으로 이동',()=>admin())
      timer = setTimeout(() => {
        if (root.isConnected && dialog.open) login('코드가 만료됐어요. 관리자에게 재발급을 요청하세요.')
      },Math.max(0, family.until-Date.now()))
    }
    // Drop the displayed report on close or back-forward cache restoration.
    const end = event => {
      clear()
      window.removeEventListener('pagehide', end)
      dialog.removeEventListener('close', end)
      if (event?.type === 'pagehide' && root.isConnected && dialog.open) {
        // The restored page must offer a safe way back into the flow.
        login('페이지를 떠나 자녀 기록을 지웠어요. 다시 조회하려면 코드를 선택하세요.')
        window.addEventListener('pagehide',end)
        dialog.addEventListener('close',end)
      } else root.replaceChildren()
    }
    window.addEventListener('pagehide',end)
    dialog.addEventListener('close',end)
    admin()
  }

  for (const key of ['p_login','p_reset','p_invalid','p_unlinked']) {
    const base = live[key]
    live[key] = r => {
      base(r)
      if (key==='p_invalid'||key==='p_unlinked') {
        const line = r.querySelector('[role=status]')
        line.textContent = line.textContent.replace('담당 교사','관리자')
      }
      const start = document.createElement('button')
      start.className = 'navrow'
      start.textContent = '관리자 · 보호자 연결 체험'
      start.setAttribute('aria-label',start.textContent)
      start.onclick = () => openFlow(r)
      r.append(start)
    }
  }
})()
