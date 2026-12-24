// Shared by workbook practice and the server-graded course. Never send ink
// or scratch notes to the grading API.
let leaveWorkspace = () => {};
let splitRatio = null, reversed = false, layoutMode = 'both';
function mountWorkspace(key, question, hint) {
  if (!splitRatio && !document.body.dataset.openedPaper && query.get('quick')==='1') layoutMode='task';
  document.body.dataset.openedPaper='1';
  leaveWorkspace();
  const root = $('desk'), pad = $('paper');
  root.classList.add('workplane');
  root.insertAdjacentHTML('beforebegin', `<div id="workspaceTools" role="group" aria-label="풀이 화면">
    <button type="button" data-pane="both" aria-label="문제와 필기 함께 보기">함께</button>
    <button type="button" data-pane="task">문제만</button>
    <button type="button" data-pane="ink">필기만</button>
    <button type="button" id="swapSides" title="문제와 필기 위치 바꾸기">⇄ 위치 바꾸기</button>
  </div>`);
  root.insertAdjacentHTML('beforeend', `<div id="divider" tabindex="0" role="separator"
    aria-label="문제 영역 크기" title="끌어서 크기 조절 · 두 번 누르면 초기화" aria-valuemin="28" aria-valuemax="72" aria-controls="problem paper"></div>`);
  const closeTutor = typeof attachTutor==='function' && question ? attachTutor(key,question,hint) : ()=>{};
  const grip = $('divider'), buttons = $('workspaceTools').querySelectorAll('[data-pane]');
  const wide = matchMedia('(min-width: 850px), (min-width: 660px) and (max-height: 480px)');
  function arrange() {
    root.classList.toggle('reverse', reversed);
    root.classList.toggle('wideDesk', wide.matches);
    root.dataset.mode = layoutMode;
    const share = splitRatio ?? (wide.matches ? 46 : 55);
    root.style.setProperty('--split', share + '%');
    grip.setAttribute('aria-orientation', wide.matches ? 'vertical' : 'horizontal');
    grip.setAttribute('aria-valuenow', String(share));
    grip.setAttribute('aria-valuetext', '문제 ' + share + '%');
    for (const b of buttons) b.setAttribute('aria-pressed', String(b.dataset.pane === layoutMode));
    $('swapSides').hidden = layoutMode !== 'both';
    $('swapSides').textContent = (wide.matches ? '⇄' : '⇅') + ' 위치';
    $('swapSides').setAttribute('aria-pressed',String(reversed));
  }
  for (const b of buttons) b.onclick = () => { layoutMode = b.dataset.pane; arrange(); };
  $('swapSides').onclick = () => { reversed = !reversed; arrange(); };
  function size(n) {
    splitRatio = Math.max(28, Math.min(72, Math.round(n)));
    arrange();
  }
  grip.onpointerdown = e => {
    if (e.button !== 0) return;
    grip.setPointerCapture(e.pointerId);
    grip.focus({preventScroll:true});
  };
  grip.onpointermove = e => {
    if (!grip.hasPointerCapture(e.pointerId)) return;
    const rect = root.getBoundingClientRect();
    const n = wide.matches ? (e.clientX - rect.left) / rect.width : (e.clientY - rect.top) / rect.height;
    size(100 * (reversed ? 1 - n : n));
  };
  grip.ondblclick = () => { splitRatio = null; arrange(); };
  grip.onkeydown = e => {
    const step = {ArrowLeft:-4, ArrowRight:4, ArrowUp:-4, ArrowDown:4}[e.key];
    if (!step && !['Enter','Home','End'].includes(e.key)) return;
    if (e.key === 'Home' || e.key === 'End') {
      e.preventDefault();
      return size(e.key === 'Home' ? 28 : 72);
    }
    e.preventDefault();
    if (!step) grip.ondblclick();
    else size(Number(grip.getAttribute('aria-valuenow')) + (reversed ? -step : step));
  };
  wide.addEventListener('change', arrange);
  arrange();
  if (!deskPadPages.has(key)) {
    try {
      const old = JSON.parse(sessionStorage.getItem(key)) || {};
      if (old.pad?.pages?.[old.pad.index]) deskPadPages.set(key, old.pad);
      else if (old.lines || old.text) {
        const steps = (old.lines || []).map(line => ({
          points:line.map(([x,y]) => [x/2,y/2]), right:560, bottom:400,
          color:'#16181c', tool:'pen', width:2
        }));
        deskPadPages.set(key, {pages:[{steps, redo:[], note:old.text || ''}],
          index:0, color:'#16181c', tool:'pen', width:2, paper:'dots', stylus:false});
      }
    } catch {}
  }
  const detach = attachDeskPad(pad, key, book => {
    try {
      const {answer} = JSON.parse(sessionStorage.getItem(key)) || {};
      sessionStorage.setItem(key, JSON.stringify({answer, pad:book}));
    } catch {
      $('sync').textContent = '필기를 저장하지 못했어요. 창을 새로 열면 사라져요.';
    }
  });
  leaveWorkspace = () => {
    closeTutor();
    detach();
    wide.removeEventListener('change', arrange);
    leaveWorkspace = () => {};
  };
}
