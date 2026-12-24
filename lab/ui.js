const $ = (id) => document.getElementById(id);
const tabs = ['탐구 교재', '선수 진단', '문제집', '코스'];
const guest = location.protocol === 'file:';
const gallery = document.documentElement?.hasAttribute('data-study-preview');
const store = {
  read(k) {
    try {
      return JSON.parse((gallery ? sessionStorage : localStorage).getItem(k));
    } catch {
      return null;
    }
  },
  write(k, v) {
    try {
      (gallery ? sessionStorage : localStorage).setItem(k, JSON.stringify(v));
      return true;
    } catch {
      return false;
    }
  },
};
const secret = () =>
  guest ? null : store.read('flutter.auth.jwt') || store.read('flutter.jwt_token');
const session = gallery ? null : secret();
const query = new URLSearchParams(location.search);
const views = ['explore', 'diagnosis', 'workbook', 'course'];
const embedded = window.self !== window.top;
const directory = document.getElementById('directory');
const narrow = matchMedia('(max-width: 960px)');
directory.open = !narrow.matches;
narrow.addEventListener('change', e => { directory.open = !e.matches; });
if (embedded) {
  if (query.get('reader') === '1') document.body.classList.add('reader');
  // Home/login links must never load a second Flutter app inside this one.
  const base = document.createElement('base');
  base.target = '_top';
  document.head.append(base);
  $('brand').style.display = 'none';
}
let topic = topics.find((t) => t.id === (query.get('course') || query.get('unit'))) || topics[0],
  tab = query.has('course') ? 3 : 0;
let learner = null,
  state = {},
  saving = Promise.resolve(),
  revision = 0,
  scope = 'lab-v1:guest',
  ready = false,
  serial = 0,
  exam = null;
const esc = (x) =>
  String(x)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
const current = () =>
  (state[topic.key] ??= {
    status: {},
    probes: {},
    work: {},
    controls: settings[topic.key].map((v) => v[3]),
  });
const btn = (action, label, style = '', value = '') =>
  `<button type="button" class="${style}" data-do="${action}" data-v="${value}">${label}</button>`;
const badge = (s) => `<span class="tag">${s}</span>`;
const meter = (n, m) =>
  `<div class="meter" role="progressbar" aria-label="진도" aria-valuenow="${n}" aria-valuemin="0" aria-valuemax="${m}"><span style="width:${(100 * n) / m}%"></span></div>`;
const storageKey = '/user/storage/math-lab.v1';
async function api(path, body, method = body ? 'POST' : 'GET') {
  if (!session || session !== secret()) throw Error('학생 앱에 다시 로그인해 주세요.');
  const r = await fetch('/backend' + path, {
    method,
    cache: 'no-store',
    redirect: 'error',
    headers: {
      Authorization: 'Bearer ' + session,
      'Content-Type': 'application/json',
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const d = await r.json();
  if (!r.ok)
    throw Error(
      r.status === 401
        ? '학생 로그인 시간이 끝났어요. 다시 로그인해 주세요.'
        : d.detail || '저장하지 못했어요. 다시 시도하세요.',
    );
  return d.data ?? d;
}
function save() {
  const data = JSON.stringify(state);
  const cached = learner ? false : store.write(scope, state);
  $('sync').textContent = cached ? '이 기기에 저장됨' : '이 창에서만 유지됩니다.';
  if (learner) {
    $('sync').textContent = '학습 기록 저장 중…';
    // Keep a per-tab draft until the newest write, not an earlier one, is acknowledged.
    const version = ++revision;
    try {
      sessionStorage.setItem(scope, data);
    } catch {}
    saving = saving
      .then(() => version === revision && api(storageKey, { value: data }, 'PUT'))
      .then(() => {
        if (version !== revision) return;
        try {
          sessionStorage.removeItem(scope);
        } catch {}
        $('sync').textContent = '내 학습 기록에 저장됨';
      })
      .catch(() => {
        if (version !== revision) return;
        $('sync').textContent = '동기화 실패 · 로그인과 연결을 확인하세요.';
      });
  }
}
function valid(x) {
  if (!x || Array.isArray(x) || typeof x !== 'object') return false;
  return Object.entries(x).every(
    ([k, v]) =>
      Object.hasOwn(settings, k) &&
      v &&
      v.status &&
      v.probes &&
      v.work &&
      Array.isArray(v.controls) &&
      v.controls.length === settings[k].length &&
      v.controls.every(
        (x, i) => Number.isInteger(x) && x >= settings[k][i][1] && x <= settings[k][i][2],
      ) &&
      Object.entries(v.status).every(
        ([id, s]) => pathOf(k).includes(id) && ['gap', 'ok'].includes(s),
      ),
  );
}
async function init() {
  let note = '';
  if (guest) $('brand').href = '#';
  if (gallery) $('brand').href = '/#study';
  if (session) {
    try {
      const user = await api('/auth/me');
      if (user.role === 'student') {
        scope = 'lab-v1:' + user.user_id;
        const saved = await api(storageKey);
        const data = JSON.parse(saved.value || 'null');
        if (valid(data)) state = data;
        learner = user;
      } else note = '학생으로 로그인하면 코스를 시작할 수 있어요.';
    } catch {
      scope = 'lab-v1:guest';
      note = '로그인 상태를 확인하지 못했어요. 지금은 체험 모드입니다.';
    }
  }
  if (!learner && valid(store.read(scope))) state = store.read(scope);
  $('account').innerHTML = gallery ? '탭에서만 유지' : learner
    ? '<span class="dot"></span>학생 계정 · <a href="/">홈으로</a>'
    : '체험 모드' + (guest ? '' : '<a href="/">학생 로그인 →</a>');
  $('sync').textContent =
    note || (learner ? '학습 기록 동기화됨' : '체험 기록은 이 기기에만 저장돼요.');
  if (learner) {
    try {
      const draft = JSON.parse(sessionStorage.getItem(scope));
      if (valid(draft)) {
        state = draft;
        save();
      }
    } catch {}
  }
  restorePosition();
  // The reader opens on the first unfinished exercise with its own paper.
  if (!desk && embedded && query.get('reader')==='1' && query.get('single')==='1' && tab===2) {
    const unanswered = manuscript(topic.key,3).findIndex((_,i)=>!current().work[i]?.ok);
    desk=createStudyDesk();
    desk.openPaper(Math.max(0,unanswered));
  }
  ready = true;
  render();
}
function head(title, sub) {
  return `<section class="heading"><div class="kicker"><span class="folio">${topic.subject}</span> ${topic.name}</div><h1>${title}</h1><p>${sub}</p></section>`;
}
let part = Math.max(0, topic.rows?.findIndex((r) => r.key === query.get('skill')) ?? 0);
function restorePosition() {
  if (query.has('course')) return;
  const previous =
    query.get('resume') === '1' && !query.has('unit') ? store.read(scope + ':position') : null;
  const saved = topics.find((t) => t.id === previous?.id);
  if (saved) {
    topic = saved;
    part = Math.max(0, saved.rows?.findIndex((r) => r.key === previous.skill) ?? 0);
  }
  const view = query.get('view') ?? (saved ? previous.view : null);
  tab = Math.max(0, views.indexOf(view));
}
const category = (t) => (t.rows || t.hard ? t.subject : '추천 실험');
const quickId = () => topic.rows?.[part].key || topic.key;
function choose(t, k) {
  if(narrow.matches) directory.open = false;
  topic = t;
  destination = 7;
  part = Math.max(0, t.rows?.findIndex((r) => r.key === k) ?? 0);
  tab = 0;
  render();
  window.scrollTo(0, 0);
}
function picker() {
  const sections = [...new Set(['수능 심화', ...topics.map(category)])];
  const options = (list, value) =>
    list
      .map(([v, name]) => `<option value="${v}" ${v === value ? 'selected' : ''}>${name}</option>`)
      .join('');
  $('topics').innerHTML = `<div class="pickers">
  <label>학습 과정<select id="subject">${options(
    sections.map((s) => [s, s]),
    category(topic),
  )}</select></label>
  <label>단원<select id="unit">${options(
    topics.filter((t) => category(t) === category(topic)).map((t) => [t.key, t.name]),
    topic.key,
  )}</select></label>
  <label>전체 ${topics.length}단원 찾기<input type="search" id="find" placeholder="개념, 과목, 기준 코드"></label>
  </div>
  <div class="hardlinks">${topic.hard ? challengeSets.map((t) => btn('jump', t.name, t.id === topic.id ? 'on' : '', topics.findIndex((other) => other.id === t.id) + ':')).join('') : btn('jump', '수능 심화　4점 → 30번 너머　↗', 'on', topics.findIndex((t) => t.hard) + ':')}</div>
  <div id="matches"  aria-live="polite"></div>`;
  $('subject').onchange = (e) => choose(topics.find((t) => category(t) === e.target.value));
  $('unit').onchange = (e) => choose(topics.find((t) => t.key === e.target.value));
  $('find').oninput = (e) => {
    const clean = (x) => x.toLowerCase().replace(/\s+/g, '');
    const q = clean(e.target.value);
    const hits = topics.flatMap((t, i) => {
      const row = t.rows?.find((r) => clean(r.label + r.code).includes(q));
      return row ||
        clean(t.subject + t.name + (t.hard?.map((x) => x.title).join('') || '')).includes(q)
        ? [
            btn(
              'jump',
              t.subject + ' · ' + t.name + (row ? ' / ' + row.label : ''),
              '',
              i + ':' + (row?.key || ''),
            ),
          ]
        : [];
    });
    $('matches').innerHTML = q ? hits.join('') || '일치하는 단원이 없어요.' : '';
  };
}
function sections() {
  if (!topic.rows) return '';
  const r = topic.rows[part];
  return `<div class="parts">${topic.rows.map((v, i) => btn('part', v.label, i === part ? 'on' : '', i)).join('')}</div>
  <p class="dim">${r.code ? '2022 개정 · ' + r.code + ' 관련 활동' : '선택과목 · 자체 구성'}　/　먼저 결과를 예상한 뒤 n을 움직여 비교하세요.</p>`;
}
function unitLink(k) {
  const i = topics.findIndex((t) => t.key === groups.get(k));
  return i < 0 ? '' : btn('jump', topics[i].name + ' 교재 열기 →', 'link', i + ':' + k);
}

// Keep drafts separate from graded data and from other learners on shared devices.
function showMemo() {
  const key = scope + ':memo:' + topic.id;
  const field = $('memoText');
  const status = $('memoStatus');
  if (field.dataset.key === key) return;
  field.dataset.key = key;
  $('memoTitle').textContent = topic.name;
  field.value = '';
  status.textContent = '이 탭에서만 보관됩니다. 탭을 닫으면 지워집니다.';
  try { field.value = sessionStorage.getItem(key) || ''; }
  catch { status.textContent = '이 브라우저에서는 메모를 보관할 수 없어요.'; }
  field.oninput = () => {
    try {
      sessionStorage.setItem(key, field.value);
      status.textContent = '이 탭에 저장됨 · 탭을 닫으면 지워집니다.';
    } catch { status.textContent = '저장하지 못했습니다. 메모를 복사해 두세요.'; }
  };
}
let desk = query.get('focus') === '1' ? createStudyDesk() : null;
function render() {
  if (typeof leaveWorkspace === 'function') leaveWorkspace();
  if (gallery && tab === 3) {
    if (embedded) window.parent.postMessage({ studyCourse: topic.id }, location.origin);
    else location.assign('/#study/' + encodeURIComponent(topic.id));
    return;
  }
  if (desk?.draw()) { serial++; return; }
  showMemo();
  serial++;
  document.querySelector('nav').innerHTML = tabs
    .map((t, i) => btn('tab', t, i === tab ? 'on' : '', i))
    .join('');
  document.querySelector('nav button.on').setAttribute('aria-current', 'page');
  picker();
  if (ready && !guest) {
    store.write(scope + ':position', { id: topic.id, skill: quickId(), view: views[tab] });
  }
  if (!guest && !desk && !embedded)
    history.replaceState(
      null,
      '',
      location.pathname +
        (tab === 3 ? '?course=' : '?unit=') +
        topic.id +
        (topic.rows ? '&skill=' + quickId() : '') +
        (tab === 1 || tab === 2 ? '&view=' + views[tab] : ''),
    );
  document.querySelectorAll('.on').forEach((b) => b.setAttribute('aria-current', 'page'));
  $('page').innerHTML = [explore, diagnosis, book, course][tab]();
  if (tab === 0 && !topic.hard) updateGraph();
  if (tab === 3 && learner) loadCourse(serial);
}
function recommended(c) {
  const target = c.focus;
  if (target && pathOf(topic.key).includes(target)) {
    const focused = nextProbe(target, c.status);
    if (focused) return focused;
  }
  return nextProbe(topic.key, c.status);
}
function track() {
  const ids = pathOf(topic.key),
    status = current().status;
  const hits = ids.filter((k) => status[k] === 'ok').length;
  return `<div class="between"><h3>개념 연결 지도</h3>${badge(hits + ' / ' + ids.length + ' 확인')}</div>${meter(hits, ids.length)}<div class="path">${ids.map((k) => btn('skill', (status[k] === 'ok' ? '✓ ' : status[k] === 'gap' ? '보충 · ' : '') + skills[k].label, (status[k] || '') + (k === recommended(current()) ? ' current' : ''), k)).join('')}</div><div id="skillInfo" aria-live="polite"></div><details><summary>개념이 어떻게 이어지나요?</summary>${ids
    .filter((k) => skills[k].parents.length)
    .map(
      (k) =>
        `<p>${skills[k].parents.map((p) => skills[p].label).join(' + ')} → <b>${skills[k].label}</b></p>`,
    )
    .join('')}</details>`;
}
function explain(k) {
  const a = skills[k];
  $('skillInfo').innerHTML =
    `<div class="hint"><b>${a.label}</b>${a.hint}<br>${a.example}<p class="space">필요한 개념 · ${a.parents.map((p) => skills[p].label).join(', ') || '이 경로의 시작점'}</p>${unitLink(k)}</div>`;
}
function mission() {
  if (!topic.rows) return '';
  const r = topic.rows[part];
  return `<section class="hint"><b>거꾸로 찾기</b>
  <span id="goal"></span><p id="signal" role="status"></p>
  <button data-do="challenge" class="link">다른 목표</button>
  <details><summary>계산식 확인</summary><p>${r.expression}</p></details></section>`;
}
let destination = 7;
function guide(n) {
  if (!topic.rows) return;
  const { values } = topic.rows[part],
    target = values[destination - 2];
  $('goal').textContent = '결과가 ' + target + '이 되도록 n을 움직여 보세요.';
  const tooSmall = values[n - 2] < target;
  const largerInput = tooSmall === values[0] < values[7];
  $('signal').textContent =
    n === destination
      ? '찾았어요! 식에 ' + n + '을 대입해 검산하세요.'
      : '목표보다 ' +
        Math.abs(target - values[n - 2]) +
        (tooSmall ? ' 작아요. ' : ' 커요. ') +
        (largerInput ? 'n을 키워' : 'n을 줄여') +
        ' 보세요.';
}
function previousEvidence() {
  const status = current().status;
  return pathOf(topic.key).filter(
    (k) =>
      !status[k] &&
      Object.values(state).some((c) => c.status[k] === 'ok' && c.probes[k]?.streak >= 2),
  );
}
function transfer() {
  const n = previousEvidence().length;
  return n ? btn('transfer', '다른 단원에서 확인한 ' + n + '개 반영하기', 'link') : '';
}

function challengeLesson() {
  const c = current();
  const i = Number.isInteger(c.problem) && topic.hard[c.problem] ? c.problem : 0;
  const q = topic.hard[i];
  return (
    head(topic.name, topic.lead) +
    `
   <div class="parts">${topic.hard.map((task, j) => btn('drill', (c.work[j]?.ok ? '✓ ' : '') + '0' + (j + 1), j === i ? 'on' : '', j)).join('')}</div>
   <div class="grid"><section id="item${i}" class="card">
     <div class="between">${badge(q.level)}<span class="dim">단답형 · ${i + 1} / 6</span></div>
     <h2 class="space">${q.title}</h2>
     ${question(i, q, c.work[i], q.skill)}
     <details><summary>첫 단서</summary><p>${q.hint}</p></details>
     <details><summary>풀이와 정답</summary><p>${q.why}</p><b>정답　${q.value}</b></details>
     <div class="actions">${i < 5 ? btn('drill', '다음 문제 →', 'primary', i + 1) : btn('tab', '실전 평가 →', 'primary', 3)}</div>
   </section><aside class="stack">
    <section class="card insight"><div class="kicker">수능 심화 · 창작 문항</div>
    <h2>먼저 조건을 식으로 옮겨 보세요</h2>
    <p>막히면 첫 단서만 확인하고 다시 풀어보세요. 코스 평가는 조건이 달라지는 별도 문항입니다.</p></section>
    <section class="card"><h3>연결 개념 · ${skills[q.skill].label}</h3>
    <div class="actions">${btn('review', '이 개념부터 진단', '', q.skill)}${unitLink(q.skill)}</div>
    <p class="dim">난도는 출제 목표이며 실제 수능 정답률로 보정된 등급은 아닙니다.</p></section>
   </aside></div>
   <section class="card stage">${track()}</section>`
  );
}

function explore() {
  if (topic.hard) return challengeLesson();
  const c = current(),
    settingsHere = settings[topic.key];
  return (
    head(topic.title, topic.lead) +
    sections() +
    `<div class="grid"><section class="card art"><div class="between"><div class="formula" id="formula"></div>${btn('reset', '↺ 초기화', 'link')}</div>
 <div class="plot"><svg viewBox="0 0 600 308" id="plot" role="img"></svg></div><div class="legend" id="legend"></div>
 <div class="controls">${settingsHere.map(([title, min, max], i) => `<label><span class="between">${title}<output id="out${i}">${c.controls[i]}</output></span><input type="range" min="${min}" max="${max}" step="1" value="${c.controls[i]}" aria-label="${title}" data-index="${i}"></label>`).join('')}</div>${mission()}</section>
 <aside class="stack"><section class="card insight" aria-live="polite"><div class="kicker">●　실시간 해설</div><h2 id="headline"></h2><p id="why"></p><div class="formula" id="calc"></div></section>
 <section class="card"><div class="between">${badge('한 문제 체크')}${btn('hint', '힌트 보기', 'link', quickId())}</div>${question('quick', skills[quickId()].ask(2), topic.rows ? c.checks?.[quickId()] : c.quick, quickId())}</section></aside></div>
 <section class="card stage">${track()}<div class="between space"><p>개념을 눌러 연결 관계와 예시를 살펴보세요.</p>${btn('tab', '선수 진단 시작 →', 'primary', 1)}</div></section>`
  );
}
function updateGraph() {
  const v = topic.rows
    ? experiment(topic, current().controls[0])
    : visual(topic.key, current().controls);
  for (const k of ['formula', 'headline', 'calc', 'why']) $(k).textContent = v[k];
  guide(current().controls[0]);
  $('plot').innerHTML = v.svg;
  $('plot').setAttribute('aria-label', v.formula + '. ' + v.headline + '. ' + v.why);
  $('legend').innerHTML = v.keys
    .map(([color, text]) => `<span><i style="background:${color}"></i>${text}</span>`)
    .join('');
}
function form(id) {
  return `<form data-q="${id}"><input type="text" inputmode="numeric" autocomplete="off" aria-label="정답 숫자" placeholder="숫자 입력" maxlength="8" pattern="[0-9]+" required><button class="primary">확인</button></form>`;
}
function question(id, q, record, k) {
  let html = `<div class="question">${q.text}</div><div id="hint${id}"></div>`;
  if (!record?.ok) html += form(id);
  if (record) {
    const hint = id === 'quick' ? feedback(k, 2, record.answer) : q.hint || skills[k].hint;
    html += `<div role="status" class="${record.ok ? 'good' : 'bad'}"><b>${record.ok ? '정답 · ' + q.value : '다시 살펴봐요 · 내 답 ' + esc(record.answer)}</b>${record.ok || record.tries >= 2 ? q.why : hint}</div>`;
    if (!record.ok)
      html += `<div class="actions">${btn('review', skills[k].label + ' 진단 →', '', k)}</div>`;
  }
  return html;
}
function diagnosis() {
  const c = current(),
    s = c.status,
    ids = pathOf(topic.key),
    missing = ids.filter((k) => !s[k]);
  const k = recommended(c),
    repair = k && s[k] === 'gap',
    a = skills[k],
    record = c.probes[k];
  const broken = gaps(topic.key, s);
  const phase = !k ? '진단 완료' : repair ? '개념 보충' : '개념 확인';
  const q = k && a.ask(2 + ((record?.turn || 0) % 5));
  const weak = ids.filter((i) => s[i] === 'gap');
  const message = missing.length
    ? `아직 확인하지 않은 개념이 ${missing.length}개 있어요. 지금은 원인을 단정하지 않고 연결된 개념을 확인할게요.`
    : broken.length
      ? `먼저 보충할 곳은 ${broken.map((i) => skills[i].label).join(', ')}입니다. 그 위의 개념은 기초를 다시 확인한 뒤 풀어보세요.`
      : '현재 경로에서 추가 보충이 필요한 개념은 발견되지 않았어요.';
  return (
    head(
      '어디부터 다시 보면 좋을까요?',
      '한 개념당 서로 다른 두 문제를 확인해요. 답을 모르면 건너뛰고 보충할 수 있어요.',
    ) +
    `<div class="grid"><div class="stack"><section class="card"><div class="between">${badge(phase)}<small>${ids.length - missing.length} / ${ids.length}개 개념 검사</small></div>
 ${
   !k
     ? `<h2 class="space">기초 확인을 마쳤어요.</h2><p>이제 문제집이나 코스 평가에서 활용해 보세요.</p><div class="actions">${btn('tab', '문제집 열기', '', 2)}${btn('tab', '코스로 이동', 'primary', 3)}</div>`
     : `
 <h2 class="space">${a.label}</h2>
 ${repair ? `<div class="hint"><b>다시 배워 볼까요?</b>${a.hint}<br>${a.example}</div>` : ''}
 <p class="space dim">연속 정답 ${record?.streak || 0} / 2</p><p class="question">${q.text}</p>${form('probe')}
 <div class="actions">${btn('unknown', repair ? '풀이 보고 다음 문제' : '잘 모르겠어요', 'link')}</div>`
 }
 ${c.last ? `<div class="${c.last.ok ? 'good' : 'bad'}" role="status"><b>이전 문항 · ${esc(c.last.label)} · ${c.last.ok ? '정답' : '다시 확인'}</b>${esc(c.last.why)}</div>` : ''}</section>
 <section class="card"><h3>진단 결과</h3><p class="space">${message}</p>${broken
   .map(
     (id) =>
       `<div class="bad"><b>보충 경로</b>${routeFrom(id, topic.key)
         .map((i) => skills[i].label)
         .join(' → ')}${unitLink(id)}</div>`,
   )
   .join(
     '',
   )}${weak.map((i) => `<details><summary>${skills[i].label} · ${broken.includes(i) ? '우선 보충' : '선수 개념 확인 필요'}</summary><p>${skills[i].example}</p></details>`).join('')}
 ${ids
   .filter((i) => c.probes[i]?.miss)
   .map(
     (i) =>
       `<p class="dim">${skills[i].label} · ${esc(c.probes[i].miss)}회 보충 ${s[i] === 'ok' ? '· 재확인 성공' : ''}</p>`,
   )
   .join('')}</section></div>
 <aside class="card">${transfer()}${track()}<p class="space dim">표시가 없는 개념은 아직 확인 전이에요. 진단은 학습을 돕는 추천이며 코스 점수에 포함되지 않아요.</p><div class="actions">${btn('restart', '진단 다시 시작')}${btn('tab', '교재 보기', '', 0)}</div></aside></div>`
  );
}
function probe(answer) {
  const c = current(),
    k = recommended(c);
  if (!k) return;
  const a = skills[k],
    r = (c.probes[k] ??= { turn: 0, streak: 0, miss: 0 }),
    q = a.ask(2 + (r.turn % 5));
  const ok = answer === q.value;
  c.last = {
    label: a.label,
    ok,
    why: q.text + ' ' + (!ok ? feedback(k, 2 + (r.turn % 5), answer) + ' ' : '') + q.why,
  };
  r.turn++;
  if (ok) {
    if (++r.streak === 2) c.status[k] = 'ok';
  } else {
    r.streak = 0;
    r.miss++;
    c.focus = k;
    c.status[k] = 'gap';
  }
  save();
  render();
}
function book() {
  const questions = manuscript(topic.key, 3),
    w = current().work,
    allowPaper = !desk || desk.browsing(),
    correct = questions.filter((_,i)=>w[i]?.ok).length,
    next = questions.findIndex((_,i)=>!w[i]?.ok),
    action = next < 0 ? '필기와 풀이 다시 보기' : correct || w[next] ? (next+1)+'번부터 이어 풀기' : '한 문제씩 필기하며 풀기';
  return (
    head(
      '스스로 푸는 ' + topic.name,
      topic.key === 'dice'
        ? '주사위는 공정한 6면체이며 서로 독립입니다. 답은 숫자로 입력하세요.'
        : '한 번 틀리면 힌트, 두 번 틀리면 풀이가 보여요.',
    ) +
    (!allowPaper ? '' : '<div class="openPaper">'+btn('paper', action, 'primary', Math.max(0, next))+'</div>') +
    `<div class="bookActions">
      <h3>정답 ${correct} / ${questions.length}</h3>
      <details><summary>인쇄 · PDF</summary>
        ${btn('print','이 단원 인쇄 · PDF')}
        ${topic.hard ? btn('printHard','심화 전권 PDF') : btn('printAll','전 단원 인쇄 · PDF')}
      </details>
      ${btn('tab','코스 평가 →','link',3)}
    </div>${meter(correct, questions.length)}
 <div class="sheet">${questions.map((q, i) => `<article class="card" id="item${i}"><div class="between"><b><span class="num">0${i + 1}</span>${q.title || skills[q.skill].label}</b>${badge(q.level || (i < 3 ? '기본' : '응용'))}</div>${question(i, q, w[i], q.skill)}${!allowPaper ? '' : btn('paper','풀이 노트 열기','openInk',i)}<details><summary>해설 펼치기</summary><p>${q.why}</p><b>정답　${q.value}</b></details></article>`).join('')}</div>`
  );
}
function printBook(all) {
  document.querySelector('.print')?.remove();
  const out = document.createElement('div');
  out.className = 'print';
  for (const answers of [false, true])
    for (const t of all === 'hard' ? challengeSets : all ? topics : [topic]) {
      out.insertAdjacentHTML(
        'beforeend',
        `<section class="paper ${t.hard ? 'advanced' : ''}"><div class="kicker">AIFlow　·　${t.subject}　/　${answers ? '정답과 해설' : '연습 문제'}</div><h2>${t.name}</h2>${t.key === 'dice' ? '<p>주사위는 공정한 6면체이며 서로 독립입니다.</p>' : ''}${manuscript(
          t.key,
          3,
        )
          .map(
            (q, i) =>
              `<article><b class="num">0${i + 1}</b> ${q.title ? '<b>' + q.level + ' · ' + q.title + '</b><br>' : ''}${q.text}${answers ? `<p>정답　${q.value}　·　${q.why}</p>` : ''}</article>`,
          )
          .join('')}</section>`,
      );
    }
  document.body.append(out);
  window.print();
}
const runtime = '/courses/v2/runtime/';
function course() {
  return (
    head(
      skills[topic.key].label,
      '교재와 진단은 자유롭게 활용하세요. 코스 완료는 두 평가의 서버 채점 결과로만 결정돼요.',
    ) +
    `<div class="grid"><section class="card" id="coursePanel" aria-live="polite">${learner ? '진도를 불러오고 있어요…' : `<h2>학생 계정으로 코스에 참여하세요</h2><p class="space">두 단계를 통과하면 학습 기록에 남아요. 로그인 전에도 교재와 진단, 문제집은 사용할 수 있어요.</p><div class="actions"><a href="${guest ? 'https://math-flow.pages.dev/' : '/'}">학생 로그인 →</a>${btn('tab', '문제집으로', '', 2)}</div>`}</section>
 <aside class="stack"><section class="card insight"><div class="kicker">코스 완료 조건</div><h2>두 단계 모두 통과</h2><p>01　${topic.hard ? '실전 1단계' : '기본 확인'}　·　3문제 중 2개 이상<br>02　${topic.hard ? '실전 2단계' : '응용 도전'}　·　3문제 모두 정답</p><p class="space">제출한 답은 바꿀 수 없어요. 미통과 단계는 새 회차로 다시 도전할 수 있어요.</p></section><section class="card">${track()}<div class="actions">${btn('tab', '진단으로 돌아가기', '', 1)}</div></section></aside></div>`
  );
}
const panel = (html) => {
  if (typeof leaveWorkspace === 'function') leaveWorkspace();
  $('coursePanel').innerHTML = html;
};
function failure(e) {
  panel(
    `<p class="bad">${esc(e.message)}</p><div class="actions">${btn('tab', '다시 불러오기', '', 3)}<a href="/">학생 홈</a></div>`,
  );
}
async function loadCourse(seq) {
  try {
    const [course, state] = await Promise.all([
      api('/courses/v2/' + topic.id),
      api(runtime + 'state/' + topic.id),
    ]);
    if (seq !== serial) return;
    const done = state.completed_modules;
    const next = course.modules.find((m) => !done.includes(m.id));
    panel(
      `<div class="between"><h2>${next ? '나의 코스' : '코스 완료'}</h2>${badge(done.length + ' / ' + course.modules.length + ' 통과')}</div>${meter(done.length, course.modules.length)}` +
        course.modules
          .map(
            (m, i) =>
              `<div class="step ${done.includes(m.id) ? 'good' : 'hint'}"><b>0${i + 1}　${esc(m.title)}　·　${done.includes(m.id) ? '통과' : next === m ? '현재 단계' : '다음 단계'}</b>${m.problem_ids.length}문항 중 ${Math.ceil((m.pass_rate * m.problem_ids.length) / 100)}문항 이상 정답</div>`,
          )
          .join('') +
        `<div class="actions">${next ? btn('start', esc(next.title) + ' 시작 →', 'primary', next.id) : btn('topic', '다른 주제 탐구 →', 'primary', (topics.indexOf(topic) + 1) % topics.length)}</div>`,
    );
  } catch (e) {
    if (seq === serial) failure(e);
  }
}
async function start(module) {
  const seq = ++serial,
    c = { course_id: topic.id, module_id: module };
  panel('<p>평가를 준비하고 있어요…</p>');
  try {
    await api(runtime + 'next', { course_id: c.course_id });
    const res = await api(runtime + 'problem-solve/load', c);
    if (seq !== serial) return;
    exam = {
      ...c,
      attempt_id: res.runtime_attempt.attempt_id,
      items: res.quests,
      i: 0,
      seq,
    };
    showExam();
  } catch (e) {
    if (seq === serial) failure(e);
  }
}
function showExam() {
  const q = exam.items[exam.i];
  panel(`<div id="desk"><div id="problem">
    <div class="between">${btn('tab', '← 코스로', '', 3)}<h2>${topic.hard ? (exam.module_id === 'step1' ? '실전 1단계' : '실전 2단계') : exam.module_id === 'step1' ? '기본 확인' : '응용 도전'}</h2>${badge(exam.i + 1 + ' / ' + exam.items.length)}</div>${meter(exam.i, exam.items.length)}
 <p class="question">${esc(q.data.quest_title.blocks[0].content)}</p><div class="choice">${q.data.quest_options.map((x, i) => btn('choose', '<span class="optionNumber">'+(i+1)+'</span> '+esc(x), '', i)).join('')}</div><div id="submitBox"><p class="dim space">제출 전까지 답을 바꿀 수 있어요.</p></div>
    </div><div id="paper"></div></div>`);
  if (typeof mountWorkspace === 'function')
    mountWorkspace([scope, 'exam', exam.course_id, exam.attempt_id, q.header.quest_id].join(':'),q.data.quest_title.blocks[0].content);
}
async function grade() {
  const e = exam,
    q = e.items[e.i];
  if (e.seq !== serial || e.busy) return;
  e.busy = true;
  const ids = {
    course_id: e.course_id,
    module_id: e.module_id,
    attempt_id: e.attempt_id,
  };
  const choice = e.selected;
  for (const b of $('problem').querySelectorAll('button')) b.disabled = true;
  $('submitBox').textContent = '서버에서 채점하고 있어요…';
  try {
    const r = await api(runtime + 'problem-solve/grade', {
      ...ids,
      quest_id: q.header.quest_id,
      selected_index: choice,
    });
    if (e.seq !== serial) return;
    e.results ??= [];
    e.results[e.i] = r.raw_correct;
    if (!r.raw_correct) e.weak ??= q.info.hash_tag[0];
    if (e.i + 1 < e.items.length) {
      $('problem').querySelector('[data-do=tab]').disabled = false;
      $('submitBox').innerHTML =
        `<div class="${r.raw_correct ? 'good' : 'bad'}">${r.raw_correct ? '정답이에요.' : '다시 볼 개념 · ' + esc(q.info.hash_tag[0])}</div><div class="actions">${btn('next', '다음 문항 →', 'primary')}</div>`;
    } else {
      const s = await api(runtime + 'submit', ids);
      if (e.seq !== serial) return;
      const target = pathOf(topic.key).find((k) => skills[k].label === e.weak);
      panel(`<div class="kicker">서버 채점 결과</div><h2>${s.correct_count} / ${s.total_count} 정답 · ${s.passed ? '통과' : '보충 후 재도전'}</h2><p class="space">코스 진도 ${Math.round(s.student_state.overall_progress * 100)}%</p>
   <ol class="examResults">${e.results.map((ok,i) => '<li>'+(ok ? '정답' : '오답')+' · '+esc(e.items[i].info.hash_tag[0])+'</li>').join('')}</ol>
   ${e.weak ? `<div class="hint">다시 볼 개념 · ${esc(e.weak)}<br>${esc(skills[target]?.hint || '')}</div>` : ''}
   <div class="actions">${target ? btn('review', '약점 진단', '', target) : ''}${btn('tab', s.passed ? '진도 확인' : '다시 도전', 'primary', 3)}</div>`);
    }
  } catch (err) {
    if (e.seq === serial)
      $('submitBox').innerHTML =
        `<p class="bad">${esc(err.message)}</p><div class="actions">${btn('grade', '같은 답으로 재시도')}${btn('tab', '코스로 돌아가기', '', 3)}</div>`;
  } finally {
    e.busy = false;
    if (e.seq === serial && $('submitBox')) {
      $('submitBox').scrollIntoView({block: 'nearest'});
      $('submitBox').querySelector('button')?.focus({preventScroll: true});
    }
  }
}
document.addEventListener('input', (e) => {
  if (!e.target.matches('input[type=range][data-index]')) return;
  const i = Number(e.target.dataset.index);
  current().controls[i] = Number(e.target.value);
  $('out' + i).textContent = e.target.value;
  updateGraph();
});
document.addEventListener('change', (e) => {
  if (e.target.type === 'range' && e.target.dataset.index !== undefined) save();
});
document.addEventListener('submit', (e) => {
  e.preventDefault();
  const id = e.target.dataset.q,
    n = Number(e.target.querySelector('input').value);
  if (!Number.isInteger(n)) return;
  if (id === 'probe') {
    probe(n);
    return;
  }
  const c = current(),
    quick = id === 'quick',
    q = quick ? skills[quickId()].ask(2) : manuscript(topic.key, 3)[id];
  const practice = !quick && desk?.practice();
  if (practice) {
    practice[id] = {answer:n, ok:n===q.value, tries:(practice[id]?.tries || 0)+1};
    render();
    return;
  }
  const last = quick ? (topic.rows ? c.checks?.[quickId()] : c.quick) : c.work[id];
  const record = {
    answer: n,
    ok: n === q.value,
    tries: (last?.tries || 0) + 1,
  };
  if (quick && topic.rows) (c.checks ??= {})[quickId()] = record;
  else if (quick) c.quick = record;
  else c.work[id] = record;
  save();
  render();
  if (!quick && !desk?.active()) $("item" + id).scrollIntoView({ block: 'nearest' });
});
document.addEventListener('click', (e) => {
  const b = e.target.closest('button[data-do]');
  if (!b || !ready) return;
  const { do: action, v } = b.dataset;
  switch (action) {
    case 'paper':
      desk ??= createStudyDesk();
      desk.openPaper(+v);
      break;
    case 'tab':
      tab = +v;
      break;
    case 'transfer':
      for (const k of previousEvidence()) current().status[k] = 'ok';
      save();
      break;
    case 'challenge':
      do {
        destination = 2 + ((destination + 1) % 8);
      } while (destination === current().controls[0]);
      guide(current().controls[0]);
      return;
    case 'printHard':
      printBook('hard');
      return;
    case 'drill':
      current().problem = +v;
      save();
      break;
    case 'part':
      part = +v;
      break;
    case 'jump': {
      const [i, k] = v.split(':');
      choose(topics[+i], k);
      return;
    }
    case 'topic':
      part = 0;
      topic = topics[+v];
      if (tab === 3 && b.closest('#coursePanel')) tab = 0;
      break;
    case 'reset':
      current().controls = settings[topic.key].map((s) => s[3]);
      save();
      break;
    case 'hint':
      $('hintquick').innerHTML = '<p class="hint">' + skills[v].hint + '</p>';
      return;
    case 'skill':
      explain(v);
      return;
    case 'unknown':
      probe(null);
      return;
    case 'review': {
      const c = current();
      c.focus = v;
      for (const k of pathOf(v)) {
        delete c.status[k];
        const old = c.probes[k];
        if (old) old.streak = 0;
      }
      c.last = null;
      tab = 1;
      save();
      break;
    }
    case 'restart': {
      if (!confirm('이 단원의 진단 기록만 초기화할까요?')) return;
      Object.assign(current(), {
        probes: {},
        status: {},
        last: null,
        focus: null,
      });
      save();
      break;
    }
    case 'printAll':
    case 'print':
      printBook(action === 'printAll');
      return;
    case 'start':
      start(v);
      return;
    case 'choose':
      exam.selected = +v;
      document
        .querySelectorAll('.choice button')
        .forEach((x) => {
          x.classList.toggle('chosen', x === b);
          x.setAttribute('aria-pressed', String(x === b));
        });
      $('submitBox').innerHTML =
        '<div class="actions">' + btn('grade', (exam.selected+1)+'번 답 제출', 'primary') + '</div>';
      $('submitBox').scrollIntoView({block:'nearest'});
      return;
    case 'grade':
      grade();
      return;
    case 'next':
      exam.i++;
      delete exam.selected;
      showExam();
      return;
  }

  render();
  window.scrollTo(0, 0);
});
init();
