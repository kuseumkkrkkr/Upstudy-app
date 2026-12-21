const byId = id => document.getElementById(id);
const form = byId('access'), credential = byId('credential'), notice = byId('notice');
const dashboard = byId('dashboard'), detail = byId('detail'), children = byId('children');
const logout = byId('logout');
let token = '', revision = 0;
async function get(path, auth) {
  const r = await fetch('/backend/parent/children'+path, {
    headers:{authorization:'Bearer '+auth}, cache:'no-store', credentials:'omit', redirect:'error'
  });
  if (!r.ok) throw new Error(String(r.status));
  return r.json();
}
function renderList(list, items, placeholder) {
  list.replaceChildren();
  for (const value of items.length ? items : [placeholder]) {
    const item = document.createElement('li');
    item.textContent = value;
    list.append(item);
  }
}
function clearDetail(){
  detail.hidden = true;
  for (const id of ['done','sent','pending']) byId(id).textContent = '';
  byId('outstanding').replaceChildren();
  byId('courses').replaceChildren();
  byId('assignments').replaceChildren();
}
function reset() {
  revision++;
  token = '';
  logout.hidden = dashboard.hidden = true;
  form.hidden = false;
  credential.value = '';
  form.querySelector('button').disabled = false;
  children.replaceChildren();
  notice.textContent = '';
  clearDetail();
}
logout.addEventListener('click', () => { reset(); credential.focus(); });
window.addEventListener('pagehide',reset);
async function loadChild() {
  if (!children.value || !token) return;
  const seq = ++revision;
  clearDetail();
  notice.textContent = '불러오는 중입니다.';
  try {
    const data = await get('/'+encodeURIComponent(children.value),token);
    if (revision !== seq) return;
    const sent = data.assignments.filter(x => x.submitted).length;
    byId('done').textContent = data.courses.reduce((n,x) => n + Number(x.completed), 0) + '개';
    byId('sent').textContent = sent + '건';
    byId('pending').textContent = (data.assignments.length - sent) + '건';
    renderList(byId('courses'), data.courses.map(x=>x.title+' · '+x.completed+'개 학습 완료'),'완료한 학습이 없습니다.');
    const assignmentTitle = x => (x.title || '제목 없는 과제') + (x.due ? ' · 마감 ' + x.due : '');
    renderList(byId('outstanding'), data.assignments.filter(x => !x.submitted).map(assignmentTitle), '남은 과제가 없습니다.');
    renderList(byId('assignments'), data.assignments.filter(x => x.submitted).map(assignmentTitle), '제출한 과제가 없습니다.');
    detail.hidden = false;
    notice.textContent = '';
  } catch {
    if (revision === seq) { reset(); notice.textContent = '학습 현황을 불러오지 못했습니다. 접속 코드를 다시 확인해 주세요.'; }
  }
}
children.addEventListener('change',loadChild);
form.addEventListener('submit', async event => {
  event.preventDefault();
  const code = credential.value.trim(), seq = ++revision;
  form.querySelector('button').disabled = true;
  credential.value = '';
  notice.textContent = '접속 확인 중입니다.';
  try {
    const data = await get('',code);
    if (revision !== seq) return;
    if (!data.children.length) {
      notice.textContent = '연결된 자녀가 없습니다.';
      return;
    }
    token = code;
    for (const x of data.children) children.add(new Option('자녀 '+x.number,x.id));
    form.hidden = true;
    logout.hidden = dashboard.hidden = false;
    await loadChild();
  } catch(e) {
    if (revision === seq) notice.textContent = e.message === '503' ? '학부모 서비스는 아직 준비 중입니다.' : '접속 코드가 유효하지 않거나 연결할 수 없습니다.';
  } finally { form.querySelector('button').disabled = false; }
});
