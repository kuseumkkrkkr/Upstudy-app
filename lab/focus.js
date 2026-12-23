// The desk presents one exercise from the regular workbook. The existing submit
// handler owns scoring, persistence and retries for both presentations.
function createStudyDesk() {
  let unit, index, supporting = false, hint = false;
  let original;
  const dashboard = query.get('today') === '1';
  let atHome = dashboard;
  const review = query.get('review') === '1';
  let listing = review;
  const fromBook = query.get('focus') !== '1';
  let bookList = false;
  document.body.classList.add('focused');
  $('reading').insertAdjacentHTML('afterbegin', '<div id="deskBar"></div>');
  const button = (action, label, extra = '') =>
    `<button type="button" data-desk="${action}" ${extra}>${label}</button>`;
  const key = () => scope + (drill ? ':shuffle:' : ':paper:') + topic.key + ':' + index;
  function read() {
    try { return JSON.parse(sessionStorage.getItem(key())) || {}; }
    catch { return {}; }
  }
  function update(fields) {
    try { sessionStorage.setItem(key(), JSON.stringify({...read(), ...fields})); }
    catch { $('sync').textContent = '이 탭에 풀이를 저장하지 못했어요.'; }
  }
  function paper() {
    const canvas = $('ink'), text = $('steps'), saved = read();
    text.value = saved.text || '';
    text.oninput = () => update({text: text.value});
    const lines = saved.lines || [], ctx = canvas.getContext('2d');
    function paint() {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.lineWidth = 4;
      ctx.lineJoin = ctx.lineCap = 'round';
      for (const line of lines) {
        ctx.beginPath();
        for (const [x,y] of line) ctx.lineTo(x,y);
        ctx.stroke();
      }
    }
    paint();
    let pen = null;
    function point(e) {
      const r = canvas.getBoundingClientRect();
      lines.at(-1).push([(e.clientX-r.left)*canvas.width/r.width,(e.clientY-r.top)*canvas.height/r.height]);
      paint();
    }
    canvas.onpointerdown = e => {
      if (pen !== null || e.button !== 0) return;
      pen = e.pointerId;
      canvas.setPointerCapture(pen);
      lines.push([]);
      point(e);
    };
    canvas.onpointermove = e => { if (pen === e.pointerId) point(e); };
    canvas.onlostpointercapture = e => {
      if (pen !== e.pointerId) return;
      pen = null;
      update({lines});
    };
    $('undo').onclick = () => { lines.pop(); paint(); update({lines}); };
  }
  function unitDialog() {
    return `<dialog id="unitList" aria-label="단원 변경">
        <div><b>단원 변경</b>${button('close','닫기')}</div>
        <input type="search" id="unitSearch" placeholder="과목 또는 단원 검색" aria-label="단원 검색">
        <div id="deskMatches"></div>
      </dialog>`;
  }
  let drill, loading = false;
  function drillOffer() {
    const slot = $('drillOffer');
    if (!slot || !learner) return;
    api('/student/drills').then(({plan,limit,remaining}) => {
      if (!slot.isConnected) return;
      slot.innerHTML = button('shuffle','3문제 섞어 풀기 <small>'+esc(plan)+' · 오늘 '+remaining+'/'+limit+'회 남음</small>',remaining?'':'disabled')+
        '<details><summary>무료 이용 한도</summary>한국 시간 자정 기준으로 개인은 하루 3회, 학급 소속은 10회 이용할 수 있어요. 섞어 풀기 한 세트를 열면 1회가 차감돼요. 일반 문제집과 교재, 코스는 제한 없이 이용하세요.</details>'+
        (plan==='개인' ? button('promotion','<small>자체 광고</small> 수능 심화 교재 살펴보기　↗') : '');
    }).catch(()=>{ slot.textContent='추가 연습 한도를 불러오지 못했어요. 일반 문제집은 계속 풀 수 있어요.'; });
  }
  async function shuffle() {
    if (!learner || loading) return;
    const source=topic, slot=$('drillOffer');
    loading=true;
    slot.querySelector('button').disabled=true;
    try {
      const result=await api('/student/drills',{unit:source.id});
      if (!slot.isConnected || topic!==source) return;
      drill={indices:result.indices, position:0, answers:{}};
      index=drill.indices[0];
      unit=topic;
      hint=atHome=false;
      render();
      window.scrollTo(0,0);
    } catch (e) { slot.textContent=e.message; }
    finally { loading=false; }
  }
  function pickerDialog() {
    const dialog = $('unitList');
    const search = $('unitSearch');
    function list() {
      const needle = search.value.replaceAll(' ', '').toLowerCase();
      $('deskMatches').innerHTML = topics.map((t,i) => {
        const label = t.subject + ' ' + t.name;
        if (!label.replaceAll(' ', '').toLowerCase().includes(needle)) return '';
        const count = Object.values(state[t.key]?.work || {}).filter(r=>r?.ok).length;
        return button('unit-' + i, '<small>'+esc(t.subject)+'</small>'+esc(t.name)+
          (count ? ' · '+count+'문제 정답' : ''), t===topic?'aria-current="true"':'');
      }).join('') || '<p>다른 단원명으로 찾아보세요.</p>';
    }
    search.oninput = list;
    list();
    dialog.showModal();
  }
  function missed() {
    return topics.flatMap((t, n) => {
      const work=state[t.key]?.work;
      if (!work) return [];
      return Object.keys(work).filter(i=>/^[0-5]$/.test(i) && work[i]?.ok===false)
        .map(i=>({n, t, i:Number(i)}));
    });
  }
  function openReview(item) {
    if (!item) { listing=true; return; }
    listing=false;
    unit=topic=item.t;
    index=item.i;
    hint=false;
    part=0;
  }
  function reviewList() {
    const items=missed();
    $('deskBar').innerHTML='';
    const blocks=[];
    for (const {t,n,i} of items) {
      const q=manuscript(t.key,3)[i];
      if (blocks.at(-1)?.unit!==t) blocks.push({unit:t, rows:[]});
      blocks.at(-1).rows.push(button('review-'+n+'-'+i,
        '<span>0'+(i+1)+'</span><b>'+esc(q.title || skills[q.skill].label)+'</b><span>다시 풀기 ›</span>'));
    }
    $('page').innerHTML='<div id="retries"><h1>다시 풀 문제 <span>'+items.length+'</span></h1>'+
      (items.length ? button('retryNext','첫 오답부터 풀기 →','class="primary"')+
        blocks.map(({unit,rows})=>'<section><h2>'+esc(unit.name)+'</h2><small>'+esc(unit.subject)+'</small>'+rows.join('')+'</section>').join('')
       : '<p>지금은 다시 풀 문제가 없어요.</p>'+button('pick','연습할 단원 찾기','class="primary"'))+
       '</div>'+unitDialog();
  }
  function openPaper(i) {
    bookList=false;
    unit=topic;
    index=i;
    hint=false;
    document.body.classList.add('focused');
  }
  document.addEventListener('click', e => {
    const a = e.target.closest('[data-desk]')?.dataset.desk;
    if (!a || !ready) return;
    if (a === 'review') listing=true;
    if (a === 'retryNext') openReview(missed()[0]);
    if (a.startsWith('review-')) {
      const [,n,i]=a.split('-');
      openReview(missed().find(item=>item.n===Number(n) && item.i===Number(i)));
    }
    if (a === 'bookList') {
      bookList=true;
      tab=2;
      document.body.classList.remove('focused');
    }
    if (a === 'shuffle') return shuffle();
    if (a === 'promotion') {
      original={topic,part};
      supporting=true;
      return choose(topics.find(t=>t.hard));
    }
    if (a === 'advance' && drill) {
      index=drill.indices[++drill.position];
      hint=false;
    }
    if (a === 'today' || a.startsWith('unit-') || a.startsWith('go-')) drill=null;
    if (a === 'today') {
      const items = manuscript(topic.key, 3);
      const work = current().work;
      if (work[index]?.ok) {
        const next = items.map((_,i)=>(index+i+1)%items.length).find(i=>!work[i]?.ok);
        if (next !== undefined) index = next;
      }
      hint = false;
      atHome = true;
    }
    if (a === 'resume' || a === 'retry') {
      atHome = false;
      if (a === 'retry') {
        index = manuscript(topic.key, 3).findIndex((_,i)=>current().work[i] && !current().work[i].ok);
        if (index < 0) index = 0;
        hint = false;
      }
    }
    if (a === 'pick') return pickerDialog();
    if (a === 'close') return $('unitList').close();
    if (a === 'hint') {
      hint = !hint;
      $('clue').hidden = !hint;
      if (hint) $('clue').scrollIntoView({block:'nearest'});
      e.target.setAttribute('aria-expanded', String(hint));
      return;
    }
    if (a.startsWith('unit-')) {
      listing=false;
      atHome = false;
      $('unitList').close();
      return choose(topics[Number(a.slice(5))]);
    }
    if (a.startsWith('go-')) {
      index = Number(a.slice(3));
      hint = false;
    }
    if (a.startsWith('view-')) {
      original = {topic,part};
      supporting = true;
      tab = Number(a.slice(5));
    }
    if (a === 'back') {
      ({topic,part} = original);
      supporting = false;
    }
    render();
    window.scrollTo(0,0);
  });
  function draw() {
    if (bookList) {
      $('deskBar').innerHTML='';
      return false;
    }
    if (listing) { reviewList(); return true; }
    if (supporting) {
      $('deskBar').innerHTML = button('back',atHome?'← 오늘로 돌아가기':'← 풀던 문제로 돌아가기');
      return false;
    }
    const qs = manuscript(topic.key, 3), work = current().work;
    const cursor = scope + ':desk:' + topic.key;
    if (unit !== topic) {
      unit = topic;
      hint = false;
      index = Math.max(0,qs.findIndex((_,i)=>!work[i]?.ok));
      try {
        const selected = parseInt(sessionStorage.getItem(cursor), 10);
        if (qs[selected] && !work[selected]?.ok) index = selected;
      } catch {}
    }
    if (!drill && !review) { try { sessionStorage.setItem(cursor, String(index)); } catch {} }
    if (ready && !atHome && !drill && !review) store.write(scope + ':position', {id:topic.id,skill:quickId(),view:'workbook'});
    const q = qs[index], record = (drill ? drill.answers : work)[index], skill = skills[q.skill];
    const done = qs.filter((_,i)=>work[i]?.ok).length;
    const next = qs.map((_,i)=>(index+i+1)%qs.length).find(i=>!work[i]?.ok);
    const clue = q.hint || skill.hint;
    const correct = record?.ok;
    const label = q.title || skill.label;
    function continueButton() {
      const primary = (action, label) => button(action, label + ' →', 'class="primary"');
      if (review) return missed().length ? primary('retryNext','다음 오답 풀기') : primary('review','오답 복습 완료');
      if (drill) return drill.position<2 ? primary('advance','다음 연습 문제') : primary('today','세 문제 완료 · 오늘로');
      if (next===undefined) return primary('view-3','모두 풀었어요 · 코스 확인');
      return primary('go-'+next,work[next]?'오답 다시 풀기':'다음 문제');
    }
    if (atHome) {
      const mistakes = qs.filter((_,i)=>work[i] && !work[i].ok).length;
      const complete = done === qs.length;
      const started = qs.some((_,i)=>work[i]) || read().answer || read().lines?.length || read().text;
      const action = complete ? '풀이 다시 보기' : started ? (index+1)+'번 이어 풀기' : index === 0 ? '첫 문제 풀기' : (index+1)+'번 이어 풀기';
      $('deskBar').innerHTML = '';
      $('page').innerHTML = `<div id="daily">
        <div class="dateLine"><h1>오늘의 학습</h1><time>${new Date().toLocaleDateString('ko-KR',{timeZone:'Asia/Seoul',month:'long',day:'numeric',weekday:'short'})}</time></div>
        <section>
          <div class="subject"><b>${esc(topic.subject)}　/　문제집</b><span>${done} / ${qs.length} 정답</span></div>
          <h2>${esc(topic.name)}</h2>
          ${topic.key==='quad' && index===0 ? parabola() : '<p>'+esc(label)+'</p>'}
          <progress aria-label="연습 문제 진도" value="${done}" max="${qs.length}"></progress>
          ${button('resume',action+' →','class="primary"')}
        </section>
        ${mistakes ? button('retry','오답 다시 풀기　'+mistakes+'문제 →') : ''}
        ${button('pick','다른 단원 찾기　⌄')}
        <div id="drillOffer" aria-live="polite"></div>
      </div>`;
      $('page').insertAdjacentHTML('beforeend',unitDialog());
      drillOffer();
      return true;
    }
    $('deskBar').innerHTML = `${review ? button('review','← 오답 노트') : fromBook ? button('bookList','← 문제집') : dashboard ? button('today','← 오늘') : embedded?'':'<a href="/">AIFlow</a>'}
      ${button('pick',esc(topic.subject)+'　/　'+esc(topic.name)+'　⌄','aria-haspopup="dialog"')}
      <span>${drill ? '섞어 풀기 '+(drill.position+1)+' / 3' : done+' / '+qs.length+' 정답'}</span>`;
    $('page').innerHTML = `<div id="desk">
      <div id="problem">
        <div id="sequence" ${drill?"hidden":""} role="group" aria-label="문제 선택">${qs.map((_,i)=>{
          const result = work[i] ? work[i].ok?'정답':'오답':'미풀이';
          return button('go-'+i, (work[i]?.ok?'✓ ':work[i]?'× ':'')+(i+1),
            'aria-label="'+(i+1)+'번 '+result+'" aria-current="'+(i===index)+'"');
        }).join('')}</div>
        <div id="prompt">
          <div class="skillLabel">${esc(q.level || (index<3?'기본':'응용'))}　·　${esc(label)}</div>
          <h1>${esc(q.text)}</h1>
          ${topic.key==='quad' && index===0 ? parabola() : ''}
        </div>
        <div id="tools">${!correct && clue ? button('hint','힌트','aria-expanded="'+hint+'"'):''}
          ${button('view-0','개념 보기')}${button('view-1','선수 진단')}</div>
        <div id="clue" ${hint && !correct?'':'hidden'}>${esc(clue||'')}</div>
        ${record ? `<div id="result" class="${correct?'success':'retry'}" role="status">${correct ?
          '<b>정답이에요　'+record.answer+'</b><div>'+esc(q.why)+'</div>' :
          '<b>입력한 답 '+esc(record.answer)+' · 다시 풀어 보세요.</b> '+(record.tries>1?
          '<details><summary>해설 보기</summary>'+esc(q.why)+'</details>':esc(clue || '개념을 확인하고 다시 풀어보세요.'))}</div>`:''}
        ${correct ? continueButton() :
          `<form data-q="${index}"><input id="response" type="number" required step="1" placeholder="정수 입력" aria-label="정답">
          <button class="primary">${record?'다시 확인':'정답 확인'}</button></form>`}
        <div id="links">${button('view-2','문제집 전체')}${button('view-3','코스 · 평가')}</div>
      </div>
      <div id="paper">
        <div><b>풀이 노트</b><button id="undo">↶ 한 획 지우기</button></div>
        <canvas id="ink" width="1120" height="800" aria-label="손이나 펜으로 쓰는 연습장"></canvas>
        <details><summary>글로 메모하기</summary><textarea id="steps" rows="3" maxlength="2000" aria-label="풀이 메모" placeholder="계산 과정이나 헷갈린 부분을 적어 보세요."></textarea></details>
        <small>이 문제의 필기와 메모는 이 탭을 닫을 때까지 남아요.</small>
      </div>
      ${unitDialog()}</div>`;
    paper();
    if (!correct) {
      const input = $('response');
      input.value = read().answer || '';
      input.oninput = () => update({answer:input.value});
      input.form.onsubmit = () => { update({answer:''}); hint=false; };
    }
    if (record) $('result').scrollIntoView({block:'nearest'});
    return true;
  }
  function parabola() {
    return `<svg viewBox="0 0 320 174" role="img" aria-label="포물선에서 x가 음의 3일 때의 높이">
      <path stroke="#aaa" fill="none" d="M15 143H305m-5 -4 5 4 -5 4M160 165V6m-4 6 4 -6 4 6"/>
      <path stroke="#1f50ed" stroke-width="2.5" fill="none" d="M61 15 Q160 223 259 15"/>
      <path stroke="#666" stroke-dasharray="4 4" fill="none" d="M76 143V44H160"/>
      <circle cx="76" cy="44" r="5"/><circle cx="160" cy="119" r="3"/>
      <g font-family="Georgia,serif" font-size="16"><text x="65" y="161">−3</text><text x="169" y="49">?</text>
      <text x="169" y="133">3</text><text x="145" y="161">0</text>
      <text x="167" y="16">y</text><text x="300" y="161">x</text></g></svg>`;
  }
  // Extra attempts never overwrite workbook answers or course grades.
  return {draw, openPaper, browsing:()=>bookList, active:()=>!supporting && !bookList, practice:()=>!supporting && drill?.answers};
}
