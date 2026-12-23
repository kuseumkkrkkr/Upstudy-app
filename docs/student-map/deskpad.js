// A single tab owns its scratch work. No session or browser storage.
const deskPadPages = new Map()
const deskPadMounts = new WeakMap()

function attachDeskPad(root, key) {
  deskPadMounts.get(root)?.()
  if (!deskPadPages.has(key)) {
    deskPadPages.set(key, { steps: [], note: '', tool: 'pen', color: '#16181c' })
  }
  const page = deskPadPages.get(key)
  root.classList.add('deskpad')
  root.innerHTML = `
    <div class="dp-head"><strong>풀이 공간</strong><span>이 탭에서만 유지</span></div>
    <div class="dp-tools" role="group" aria-label="필기 도구">
      <button type="button" data-pad="pen">${icon('notes')}펜</button>
      <button type="button" data-pad="erase">${icon('erase')}지우개</button>
      <button type="button" data-pad="undo">${icon('undo')}되돌리기</button>
      <button type="button" data-pad="clear">${icon('close')}전체 삭제</button>
    </div>
    <div class="dp-sheet">
      <canvas aria-label="풀이를 쓰는 필기장"></canvas>
      <div class="dp-empty">여기에 풀이를 써 보세요</div>
    </div>
    <div class="dp-colors">
      <button type="button" data-pad="#16181c">검정</button>
      <button type="button" data-pad="#1f50ed">파랑</button>
      <span role="status"></span>
    </div>
    <label>풀이 메모<textarea rows="3" maxlength="2000" spellcheck="false" autocomplete="off" placeholder="헷갈린 공식이나 다음에 확인할 점"></textarea></label>`
  const canvas = root.querySelector('canvas')
  const ctx = canvas.getContext('2d')
  const note = root.querySelector('textarea')
  const empty = root.querySelector('.dp-empty')
  const status = root.querySelector('[role=status]')
  const buttons = Object.fromEntries(Array.from(root.querySelectorAll('button[data-pad]'), b => [b.dataset.pad, b]))
  note.value = page.note
  note.oninput = () => { page.note = note.value }

  // Keep the same logical sheet and grid at any viewport width or pixel ratio.
  const width = 320, height = 352
  let drawing = null
  function segment(step, a, b) {
    ctx.globalCompositeOperation = step.tool === 'erase' ? 'destination-out' : 'source-over'
    ctx.strokeStyle = step.color
    ctx.lineWidth = step.tool === 'erase' ? 21 : 1.25 + 1.7 * b[2]
    ctx.lineCap = 'round'
    ctx.beginPath()
    if (a === b) {
      ctx.fillStyle = step.color
      ctx.arc(a[0], a[1], ctx.lineWidth / 2, 0, Math.PI * 2)
      ctx.fill()
      return
    }
    ctx.moveTo(a[0], a[1])
    ctx.lineTo(b[0], b[1])
    ctx.stroke()
  }
  function update(message = '') {
    const clear = !page.steps.length || page.steps.at(-1).tool === 'clear'
    empty.hidden = !clear || !!drawing
    status.textContent = message
    buttons.clear.disabled = clear || !!drawing
    buttons.undo.disabled = !page.steps.length || !!drawing
    for (const [name, b] of Object.entries(buttons)) {
      if (!['undo', 'clear'].includes(name)) {
        b.setAttribute('aria-pressed', String(name === page.tool || (page.tool === 'pen' && name === page.color)))
      }
    }
    canvas.style.cursor = page.tool === 'erase' ? 'cell' : 'crosshair'
  }
  function repaint() {
    ctx.clearRect(0, 0, width, height)
    let start = page.steps.length
    while (start > 0 && page.steps[start - 1].tool !== 'clear') start--
    for (let i = start; i < page.steps.length; i++) {
      const step = page.steps[i]
      step.points.forEach((p, n) => segment(step, step.points[n-1] || p, p))
    }
  }
  function resize() {
    const { width: w, height: h } = canvas.getBoundingClientRect()
    if (!w || !h) return
    const ratio = window.devicePixelRatio || 1
    canvas.width = Math.round(w * ratio)
    canvas.height = Math.round(h * ratio)
    ctx.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0)
    repaint()
  }
  for (const [name, button] of Object.entries(buttons)) {
    button.onclick = () => {
      if (drawing) return
      if (name === 'undo') {
        page.steps.pop()
        repaint()
        update('되돌렸어요')
      } else if (name === 'clear') {
        // A clearing operation is itself undoable. It never removes typed notes.
        page.steps.push({ tool: 'clear' })
        repaint()
        update('필기를 지웠어요')
      } else {
        if (name.startsWith('#')) page.color = name
        page.tool = name === 'erase' ? 'erase' : 'pen'
        update()
      }
    }
  }
  function append(event) {
    const r = canvas.getBoundingClientRect()
    if (!r.width || !r.height) return
    const step = drawing.step
    const events = event.getCoalescedEvents?.()
    for (const e of events?.length ? events : [event]) {
      const p = [(e.clientX - r.left) * width / r.width, (e.clientY - r.top) * height / r.height,
                 e.pointerType === 'pen' && e.pressure ? e.pressure : .5]
      const prev = step.points.at(-1)
      if (prev && prev[0] === p[0] && prev[1] === p[1]) continue
      segment(step, prev || p, p)
      step.points.push(p)
    }
  }
  canvas.onpointerdown = e => {
    if (drawing || !e.isPrimary || (e.button !== 0 && !(e.pointerType === 'pen' && e.button === 5))) return
    const tool = e.button === 5 ? 'erase' : page.tool
    if (tool === 'erase' && buttons.clear.disabled) return
    canvas.setPointerCapture(e.pointerId)
    const step = { tool, color: page.color, points: [] }
    drawing = { id: e.pointerId, step }
    page.steps.push(step)
    append(e)
    update()
  }
  canvas.onpointermove = e => {
    if (drawing?.id === e.pointerId) append(e)
  }
  canvas.onpointerup = canvas.onpointercancel = canvas.onlostpointercapture = e => {
    if (drawing?.id !== e.pointerId) return
    if (e.type === 'pointerup') append(e)
    drawing = null
    update()
  }
  canvas.oncontextmenu = e => e.preventDefault()
  const observer = new ResizeObserver(resize)
  try { observer.observe(canvas, { box: 'device-pixel-content-box' }) }
  catch { observer.observe(canvas) }
  update()
  resize()
  function detach() {
    observer.disconnect()
    if (deskPadMounts.get(root) === detach) deskPadMounts.delete(root)
  }
  deskPadMounts.set(root, detach)
  return detach
}
