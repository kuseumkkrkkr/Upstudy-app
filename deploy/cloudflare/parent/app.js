const byId = id => document.getElementById(id);
const form = byId('access'), credential = byId('credential'), notice = byId('notice');
const dashboard = byId('dashboard'), detail = byId('detail'), children = byId('children');
const logout = byId('logout'), refresh = byId('refresh'), submit = form.querySelector('button');
let token = '', revision = 0, activeRequest, recheck;

function message(text = '', error = false) {
  notice.textContent = text;
  notice.dataset.error = String(error);
}
function stop() {
  clearTimeout(recheck);
  activeRequest?.abort();
  return ++revision;
}
async function get(path, auth) {
  const request = activeRequest = new AbortController();
  const timeout = setTimeout(() => request.abort(), 15000);
  try {
    const response = await fetch('/backend/parent/children' + path, {
      headers: {authorization: 'Bearer ' + auth}, cache: 'no-store', credentials: 'omit',
      redirect: 'error', signal: request.signal
    });
    if (!response.ok) throw new Error(String(response.status));
    return await response.json();
  } finally {
    clearTimeout(timeout);
    if (activeRequest === request) activeRequest = undefined;
  }
}
function renderList(id, items, placeholder, subtitle) {
  const list = byId(id);
  list.replaceChildren();
  if (!items.length) {
    const empty = document.createElement('li');
    empty.className = 'empty';
    empty.textContent = placeholder;
    list.append(empty);
  }
  for (const value of items) {
    const item = document.createElement('li');
    const title = document.createElement('strong');
    title.textContent = value.title || (id === 'courses' ? '제목 없는 코스' : '제목 없는 과제');
    item.append(title);
    const text = subtitle(value);
    if (text) {
      const info = document.createElement('small');
      info.textContent = text;
      item.append(info);
    }
    list.append(item);
  }
}
function clearDetail() {
  detail.querySelector('aiflow-display')?.remove();
  detail.hidden = true;
  for (const id of ['updated','done','sent','pending','outstanding','courses','assignments']) byId(id).replaceChildren();
}
function ready() {
  credential.disabled = submit.disabled = false;
  submit.textContent = '학습 현황 확인';
}
function reset() {
  stop();
  token = '';
  logout.hidden = dashboard.hidden = true;
  byId('entry').hidden = false;
  credential.value = '';
  ready();
  children.replaceChildren();
  message();
  clearDetail();
}
function errorMessage(error) {
  if (error.message === '503') return '학부모 서비스를 이용할 수 없어요. 잠시 후 다시 시도하세요.';
  if (['401','403','404'].includes(error.message)) return '접속 코드가 유효하지 않아요. 만료되었거나 연결이 해제됐다면 관리자에게 확인해 주세요.';
  return '연결을 확인하고 다시 시도해 주세요.';
}
logout.addEventListener('click', () => { reset(); message('접속을 종료했어요.'); credential.focus(); });
window.addEventListener('pagehide', reset);
function render(data) {
  const sent = data.assignments.filter(x => x.submitted);
  const pending = data.assignments.filter(x => !x.submitted)
    .sort((a,b) => (a.due || '9999').localeCompare(b.due || '9999'));
  byId('done').textContent = data.courses.reduce((n,x) => n + Number(x.completed), 0) + '개';
  byId('sent').textContent = sent.length + '건';
  byId('pending').textContent = pending.length + '건';
  const due = x => x.due ? '마감 ' + x.due : '';
  renderList('outstanding', pending, '남은 과제가 없습니다.', due);
  renderList('assignments', sent, '제출한 과제가 없습니다.', due);
  renderList('courses', data.courses, '완료한 학습이 없습니다.', x => x.completed + '개 학습 완료');
  byId('updated').textContent = '자녀 ' + data.number + ' · ' + new Date().toLocaleTimeString('ko-KR', {
    timeZone: 'Asia/Seoul', hour:'2-digit', minute:'2-digit'
  }) + ' 기준 (한국 시간)';
  detail.hidden = false;
  if (customElements.get('aiflow-display') && !detail.querySelector('aiflow-display')) {
    const placement = document.createElement('aiflow-display');
    placement.setAttribute('audience', 'parent');
    detail.append(placement);
  }
}
async function loadChild(background = false) {
  if (!children.value || !token) return;
  const seq = stop();
  if (!background) {
    clearDetail();
    message('학습 현황을 불러오고 있어요.');
  }
  refresh.disabled = true;
  const current = children.selectedOptions[0];
  try {
    const data = await get('/' + encodeURIComponent(current.value), token);
    if (revision !== seq) return;
    if (children.selectedOptions[0] !== current || Number(current.dataset.number) !== data.number) throw new Error('403');
    render(data);
    message();
    // Permission checks are repeated only while the report is on screen.
    if (document.visibilityState === 'visible') recheck = setTimeout(() => loadChild(true), 60000);
  } catch (error) {
    if (revision !== seq) return;
    clearDetail();
    if (['401','403','404'].includes(error.message)) {
      reset();
      credential.focus();
      message(errorMessage(error), true);
    } else {
      message('학습 현황을 불러오지 못했어요. 연결을 확인하고 새로고침을 눌러 주세요.', true);
    }
  } finally {
    if (revision === seq) refresh.disabled = false;
  }
}
children.addEventListener('change', () => loadChild());
refresh.addEventListener('click', () => loadChild());
document.addEventListener('visibilitychange', () => {
  if (!token) return;
  if (document.visibilityState === 'hidden') {
    stop();
    clearDetail();
    message();
  } else loadChild();
});
form.addEventListener('submit', async event => {
  event.preventDefault();
  if (submit.disabled || token) return;
  const code = credential.value.trim();
  credential.value = '';
  if (!/^aifp_[A-Za-z0-9_-]{43}$/.test(code)) {
    message('접속 코드 전체를 확인하고 다시 붙여넣어 주세요.', true);
    credential.focus();
    return;
  }
  const seq = stop();
  credential.disabled = submit.disabled = true;
  submit.textContent = '접속 확인 중…';
  message('연결된 자녀를 확인하고 있어요.');
  try {
    const data = await get('',code);
    if (revision !== seq) return;
    if (!data.children.length) {
      message('연결된 자녀가 없습니다. 관리자에게 연결 상태를 확인해 주세요.');
      return;
    }
    for (const x of data.children) {
      if (!/^[a-z0-9-]{36}$/.test(x.id) || !Number.isInteger(x.number)) throw new Error('403');
      const option = new Option('자녀 ' + x.number, x.id);
      option.dataset.number = x.number;
      children.add(option);
    }
    token = code;
    byId('entry').hidden = true;
    logout.hidden = dashboard.hidden = false;
    byId('report').focus();
    await loadChild();
  } catch (error) {
    if (revision === seq) {
      reset();
      credential.focus();
      message(errorMessage(error), true);
    }
  } finally {
    if (revision === seq) ready();
  }
});
