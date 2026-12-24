// Scratch work stays in this tab. Every question has its own notebook.
const deskPadPages = new Map()
const deskPadMounts = new WeakMap()

function attachDeskPad(root, key, saveBook = () => {}) {
  deskPadMounts.get(root)?.()
  const blank = () => ({ steps: [], redo: [], note: '' })
  if (!deskPadPages.has(key)) {
    deskPadPages.set(key, {
      pages: [blank()], index: 0, tool: 'pen', color: '#16181c', width: 2, stylus: false, paper: 'dots'
    })
  }
  const book = deskPadPages.get(key)
  let page = book.pages[book.index]
  const tool = (id, label, glyph) =>
    `<button type="button" data-pad="${id}" aria-label="${label}" title="${label}">${glyph}</button>`
  const glyph = d => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`
  root.classList.add('deskpad')
  root.innerHTML = `
    <div class="dp-head"><strong>풀이 공간</strong><span>이 탭에서만 유지</span></div>
    <div class="dp-tools" role="group" aria-label="필기 도구">
      ${tool('pen','펜',glyph('M20 12v9H3V4h10M8 16l1-4 10-10 3 3-10 10z'))}
      ${tool('erase','지우개',glyph('M3 13l11-11 8 8-11 11H9l-6-6zM8 8l8 8M10 21h12'))}
      ${tool('undo','되돌리기',glyph('M9 4l-6 6 6 6M4 10h10q7 0 7 7v3'))}
      ${tool('redo','다시 실행',glyph('M9 4l-6 6 6 6M4 10h10q7 0 7 7v3'))}
      ${tool('highlight','형광펜',glyph('M6 12 16 2l6 6-10 10zM7 13l-4 5h8M2 22h19'))}
      ${tool('memo','메모',glyph('M4 3h16v12l-6 6H4zM14 21v-6h6M8 8h8M8 12h4'))}
      ${tool('more','더보기',glyph('M2 7h5m4 0h11M2 17h11m4 0h5M11 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0M17 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0'))}
    </div>
    <span class="dp-feedback" role="status" aria-live="polite"></span>
    <div class="dp-more" hidden>
      <div class="dp-colors">
        <button type="button" data-pad="#16181c">검정</button>
        <button type="button" data-pad="#1f50ed">파랑</button>
        <button type="button" data-pad="#c82f40">빨강</button>
      </div>
      <label class="dp-width">굵기 <input type="range" min="1" max="8" value="${book.width}"><output></output></label>
      <label>배경<select aria-label="필기 배경"><option value="dots">점선</option><option value="lines">줄 노트</option><option value="blank">무지</option></select></label>
      <label class="dp-stylus"><input type="checkbox">스타일러스 전용</label>
      <div class="dp-pages">
        <button type="button" data-pad="prev">이전</button><span aria-live="polite"></span>
        <button type="button" data-pad="next">다음</button>
        <button type="button" data-pad="add">페이지 추가</button>
      </div>
      <button type="button" data-pad="clear" title="현재 페이지 필기 전체 삭제">전체 삭제</button>

    </div>
    <div class="dp-sheet">
      <canvas tabindex="0" aria-label="풀이를 쓰는 필기장"></canvas>
      <div class="dp-empty">여기에 풀이를 써 보세요</div>
    </div>
    <label class="dp-memo" hidden>풀이 메모<textarea rows="3" maxlength="2000" spellcheck="false" autocomplete="off" placeholder="헷갈린 공식이나 다음에 확인할 점"></textarea></label>`
  const find = selector => root.querySelector(selector)
  const canvas = find('canvas')
  const ctx = canvas.getContext('2d')
  const memo = find('.dp-memo'), more = find('.dp-more')
  const note = find('textarea'), width = find('.dp-width input'), stylus = find('.dp-stylus input')
  const buttons = Object.fromEntries(Array.from(root.querySelectorAll('[data-pad]'), b => [b.dataset.pad, b]))
  note.value = page.note
  note.oninput = () => { page.note = note.value; markMemo(); saveBook(book) }
  const markMemo = () => {
    const hasNote = !!page.note.trim()
    buttons.memo.classList.toggle('hasNote', hasNote)
    buttons.memo.setAttribute('aria-label', hasNote ? '메모 · 작성됨' : '메모')
  }
  const paper = find('.dp-more select')
  paper.value = book.paper
  paper.onchange = () => { canvas.dataset.paper = book.paper = paper.value }
  paper.onchange()
  paper.addEventListener("change", () => saveBook(book))
  stylus.checked = book.stylus
  stylus.onchange = () => { book.stylus = stylus.checked; saveBook(book) }
  width.oninput = () => {
    book.width = +width.value
    find('.dp-width output').value = width.value
  }
  width.oninput()
  width.addEventListener("change", () => saveBook(book))

  let drawing = null, scale = 1, feedbackTimer
  const feedback = find('.dp-feedback')
  function announce(message) {
    clearTimeout(feedbackTimer)
    feedback.textContent = message
    feedbackTimer = setTimeout(() => { feedback.textContent = '' }, 1600)
  }
  function update(message = '') {
    if (!drawing) saveBook(book)
    const clear = !page.steps.length || page.steps.at(-1).tool === 'clear'
    find('.dp-empty').hidden = !clear || !!drawing
    markMemo()
    if (message) announce(message)
    buttons.redo.disabled = !page.redo.length || !!drawing
    buttons.pen.style.setProperty('--ink',book.color)
    buttons.pen.title = '펜 · '+buttons[book.color].textContent+' '+book.width+'px'
    buttons.pen.setAttribute('aria-description',buttons.pen.title)
    find('.dp-pages span').textContent = (book.index+1)+' / '+book.pages.length
    buttons.prev.disabled = book.index === 0
    buttons.next.disabled = book.index === book.pages.length - 1
    buttons.clear.disabled = clear || !!drawing
    buttons.undo.disabled = !page.steps.length || !!drawing
    for (const name of ['pen','erase','highlight','#16181c','#1f50ed','#c82f40']) {
      buttons[name].setAttribute('aria-pressed', String(name === book.tool || name === book.color))
    }
    for (const [name, panel] of [['memo',memo],['more',more]]) {
      buttons[name].setAttribute('aria-expanded', String(!panel.hidden))
      buttons[name].setAttribute('aria-pressed', String(!panel.hidden))
    }
    canvas.style.cursor = book.tool === 'erase' ? 'cell' : 'crosshair'
  }

  function draw(step) {
    const points = step.points
    if (!points.length) return
    ctx.globalCompositeOperation = step.tool === 'erase' ? 'destination-out' : 'source-over'
    ctx.globalAlpha = step.tool === 'highlight' ? 0.25 : 1
    ctx.strokeStyle = ctx.fillStyle = step.color
    ctx.lineWidth = step.width
    ctx.lineJoin = ctx.lineCap = 'round'
    ctx.beginPath()
    if (points.length === 1) {
      ctx.arc(...points[0],step.width/2,0,Math.PI*2)
      ctx.fill()
    } else {
      ctx.moveTo(...points[0])
      for (let i=1;i<points.length;i++) ctx.lineTo(...points[i])
      ctx.stroke()
    }
  }

  function visibleSteps() {
    let start = page.steps.length
    while (start > 0 && page.steps[start-1].tool !== 'clear') start--
    return page.steps.slice(start)
  }
  function repaint() {
    ctx.save()
    ctx.resetTransform()
    ctx.clearRect(0,0,canvas.width,canvas.height)
    ctx.restore()
    visibleSteps().forEach(draw)
  }
  // Physical CSS-pixel coordinates, anchored at the top left. Fit actual ink,
  // not the old viewport. Newly exposed paper stays writable after rotation.
  function resize() {
    const {width:w,height:h} = canvas.getBoundingClientRect()
    if (!w || !h) return
    const ratio = window.devicePixelRatio || 1
    canvas.width = Math.max(1,Math.round(w*ratio))
    canvas.height = Math.max(1,Math.round(h*ratio))
    let right=1, bottom=1
    for (const step of visibleSteps()) {
      if (step.tool === 'erase') continue
      right = Math.max(right,step.right)
      bottom = Math.max(bottom,step.bottom)
    }
    scale = Math.min(1,w/right,h/bottom)
    ctx.setTransform(canvas.width/w*scale,0,0,canvas.height/h*scale,0,0)
    repaint()
  }
  for (const [name, button] of Object.entries(buttons)) {
    button.onclick = () => {
      if (drawing) return
      if (name === 'undo') {
        page.redo.push(page.steps.pop())
        resize()
        update('되돌렸어요')
      } else if (name === 'redo') {
        page.steps.push(page.redo.pop())
        resize()
        update('다시 실행했어요')
      } else if (name === 'clear') {
        page.redo.length = 0
        page.steps.push({tool:'clear'})
        resize()
        update('필기를 지웠어요')
      } else if (['prev','next','add'].includes(name)) {
        if (name === 'add') {
          book.index = book.pages.length
          book.pages.push(blank())
        } else book.index += name === 'prev' ? -1 : 1
        page = book.pages[book.index]
        note.value = page.note
        update((book.index+1)+' / '+book.pages.length+'쪽')
        resize()
      } else if (name === 'memo' || name === 'more') {
        const panel = name === 'memo' ? memo : more
        panel.hidden = !panel.hidden
        if (!panel.hidden) {
          if (panel === memo) { more.hidden = true; note.focus() }
          else memo.hidden = true
        }
        update()
        resize()
      } else {
        if (name.startsWith('#')) {
          book.color = name
          if (book.tool === 'erase') book.tool = 'pen'
        } else book.tool = name
        update()
      }
    }
  }
  // Redraw once per animation frame, so translucent strokes never accumulate
  // opaque dots at intermediate pointer samples.
  let frame=0
  function append(event) {
    const r = canvas.getBoundingClientRect()
    if (!r.width || !r.height) return
    const step = drawing.step
    const events = event.getCoalescedEvents?.()
    for (const e of events?.length ? events : [event]) {
      const x = Math.min(r.width,Math.max(0,e.clientX-r.left))/scale
      const y = Math.min(r.height,Math.max(0,e.clientY-r.top))/scale
      const prev = step.points.at(-1)
      if (prev && prev[0]===x && prev[1]===y) continue
      step.points.push([x,y])
      step.right = Math.max(step.right,Math.min(r.width/scale,x+step.width/2))
      step.bottom = Math.max(step.bottom,Math.min(r.height/scale,y+step.width/2))
    }
    if (!frame) frame=requestAnimationFrame(()=>{frame=0;repaint()})
  }
  canvas.onpointerdown = e => {
    if (book.stylus && e.pointerType !== 'pen') {
      announce('더보기에서 스타일러스 전용을 해제하세요')
      return
    }
    if (drawing || !e.isPrimary || (e.button!==0 && !(e.pointerType==='pen' && e.button===5))) return
    const tool = e.button===5 ? 'erase' : book.tool
    if (tool==='erase' && buttons.clear.disabled) return
    const pressure = e.pointerType==='pen' && e.pressure ? .75+e.pressure*.5 : 1
    const size = tool==='erase' ? 21 : tool==='highlight' ? 10+book.width*2 : book.width*pressure
    canvas.focus({preventScroll:true})
    canvas.setPointerCapture(e.pointerId)
    const step = {tool,color:book.color,width:size/scale,points:[],right:0,bottom:0}
    drawing = {id:e.pointerId,step}
    page.redo.length = 0
    page.steps.push(step)
    append(e)
    update()
  }
  canvas.onpointermove = e => {
    if (drawing?.id===e.pointerId) append(e)
  }
  canvas.onpointerup = canvas.onpointercancel = canvas.onlostpointercapture = e => {
    if (drawing?.id!==e.pointerId) return
    if (e.type==='pointerup') append(e)
    drawing=null
    update()
  }
  canvas.oncontextmenu = e => e.preventDefault()
  const host = root.closest('dialog, .workplane')
  function dismissPanel(e) {
    if (memo.hidden && more.hidden) return
    e.preventDefault()
    const trigger = memo.hidden ? buttons.more : buttons.memo
    trigger.click()
    trigger.focus()
  }
  function shortcut(e) {
    if (e.defaultPrevented || e.isComposing || !root.getClientRects().length) return
    if (e.key==='Escape') return dismissPanel(e)
    if (!(e.ctrlKey || e.metaKey) || e.altKey || e.target.closest('input,textarea,select,[contenteditable]')) return
    const key = e.key.toLowerCase()
    if (key !== 'z' && key !== 'y') return
    e.preventDefault()
    const action = key === 'y' || e.shiftKey ? buttons.redo : buttons.undo
    action.click()
  }
  // A just-disabled Clear button can lose focus before Escape is dispatched.
  host?.addEventListener('cancel', dismissPanel)
  host?.addEventListener('keydown', shortcut)
  buttons.undo.setAttribute('aria-keyshortcuts','Control+Z Meta+Z')
  buttons.redo.setAttribute('aria-keyshortcuts','Control+Shift+Z Meta+Shift+Z Control+Y')
  const observer = new ResizeObserver(resize)
  try { observer.observe(canvas,{box:'device-pixel-content-box'}) }
  catch { observer.observe(canvas) }
  update()
  resize()
  function detach() {
    host?.removeEventListener('cancel', dismissPanel)
    host?.removeEventListener('keydown', shortcut)
    clearTimeout(feedbackTimer)
    cancelAnimationFrame(frame)
    observer.disconnect()
    if (deskPadMounts.get(root)===detach) deskPadMounts.delete(root)
  }
  deskPadMounts.set(root,detach)
  return detach
}
