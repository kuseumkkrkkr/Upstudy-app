'use strict';
const form = document.querySelector('#signin');
const status = document.querySelector('#status');
const panel = document.querySelector('#dashboard');
const items = document.querySelector('#items');

form.addEventListener('submit', async event => {
  event.preventDefault();
  const data = new FormData(form);
  const submit = form.querySelector('[type=submit]');
  submit.disabled = true;
  status.textContent = '관리자 권한 확인 중…';
  items.replaceChildren();
  try {
    const login = await fetch(new URL('./auth/login', location.href), {
      method: 'POST', headers: {'Content-Type':'application/json'},
      body: JSON.stringify({username:data.get('username'),password:data.get('password')}),
      cache:'no-store', redirect:'error'
    });
    if (!login.ok) throw new Error('아이디 또는 비밀번호를 확인해 주세요.');
    const {token} = await login.json();
    const listing = await fetch(new URL('./admin/codebases.json', location.href), {
      headers: {Authorization:'Bearer '+token},cache:'no-store',redirect:'error'
    });
    if (!listing.ok) throw new Error(listing.status===403?'관리자 권한이 없습니다.':'목록을 불러오지 못했습니다.');
    const {codebases} = await listing.json();
    for (const row of codebases) {
      const tr = document.createElement('tr');
      for (const key of ['id','name','status','difficulty']) {
        const td = document.createElement('td');
        td.textContent = row[key] ?? '';
        tr.append(td);
      }
      items.append(tr);
    }
    form.hidden=true; panel.hidden=false;
    status.textContent=codebases.length ? codebases.length+'개' : '등록된 원본이 없습니다.';
  } catch (error) {
    status.textContent=error instanceof TypeError?'서버에 연결하지 못했습니다.':error.message;
  } finally {
    form.reset(); submit.disabled=false;
  }
});
document.querySelector('#logout').addEventListener('click', () => {
  items.replaceChildren(); panel.hidden=true; form.hidden=false;
  status.textContent='로그아웃했습니다.';
});
