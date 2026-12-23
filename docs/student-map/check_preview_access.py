"""Use only synthetic credentials and intercepted requests in a local connected build."""
from base64 import urlsafe_b64encode
from hashlib import pbkdf2_hmac
from pathlib import Path
import sys
from urllib.parse import urlsplit

from check_devices import serve, sync_playwright


target = Path(sys.argv[1]).resolve(strict=True)
assert (target / 'preview_access.js').is_file()
password = 'QA-only-intercepted'
parent_code = 'aifp_' + 'q' * 43
children = [{'number': i, 'id': str(i)*36} for i in (1, 2)]
errors = []
state = {'role':'student', 'failure':401, 'mismatch':False, 'child_denied':False}


def intercept(route):
    req = route.request
    url = urlsplit(req.url)
    path = url.path.removeprefix('/backend')
    if url.hostname != '127.0.0.1':
        errors.append('Unexpected origin')
        return route.abort()
    if not url.path.startswith('/backend/'):
        return route.continue_()
    role = state['role']
    if state['failure']:
        status, state['failure'] = state['failure'], 0
        return route.fulfill(status=status, json={'detail':'never-render-server-text'})
    if req.method == 'POST':
        teacher = role == 'teacher'
        assert path == ('/auth/teacher/login' if teacher else '/auth/login')
        name = 'teacher@qa.invalid' if teacher else 'qa.student'
        digest = pbkdf2_hmac('sha256', password.encode(), ('aiflow:v1:'+name).encode(), 600000)
        assert req.post_data_json == {
            'email' if teacher else 'username':name,
            'credential_v1':urlsafe_b64encode(digest).decode().rstrip('='),
        }
        assert 'authorization' not in req.headers and 'cookie' not in req.headers
        return route.fulfill(json={'token':'qa-only-token', 'role':'admin' if state['mismatch'] else role})
    assert req.method == 'GET' and 'cookie' not in req.headers
    assert req.headers['authorization'] == 'Bearer '+(parent_code if role == 'parent' else 'qa-only-token')
    if path == '/parent/children/'+children[1]['id'] and state['child_denied']:
        return route.fulfill(status=403,json={})
    if path.startswith('/parent/children/'):
        number = int(path[-1])
        return route.fulfill(json={'number':number,'assignments':[],
            'courses':[{'title':'기록'+str(number),'completed':3}]})
    fixture = {
        '/assignments':{'items':[{'title':'과제 <img src=x onerror=alert(1)>','total':3}]},
        '/courses':{'items':[{'id':'alpha','title':'코스 목록'}]},
        '/courses/enrolled':{'items':[{'course_id':'alpha','percent':0.5}]},
        '/student/drills':{'plan':'학급','remaining':6,'limit':10},
        '/academy/students/me/schedule':{'data':{'items':[{'date':'2026-09-01','title':'수학 수행평가'}]}},
        '/challenges/daily-quests':{'items':[{'title':'매일 복습','progress':2,'target':3}]},
        '/account/system-notices':{'data':{'items':[{'title':'시험지 공지'}]}},
        '/social/study-groups/mine':{'groups':[{'name':'고등반','members':12}]},
        '/social/study-groups/notices/my/system':{'notices':[{'title':'수업 변경'}]},
        '/rating/user':{'ovr':1240},
        '/rating/tags':{'tags':[{'tag':'미분','rating':1300,'attempts':8}]},
        '/account/summary':{'total_solved_count':30,'correct_count':22},
        '/history/solve':{'items':[{'created_at':'2026-08-31T16:00:00Z','is_correct':False,'data':{'quest_title':'순열과 조합'}}]},
        '/weakness/tags':{'tags':[{'tag':'순열','count':2}]},
        '/catalog':{'items':[{'title':url.query}]},
        '/teacher/documents':{'textbooks':[{'title':url.query}]},
        '/quests/tray':{'items':[{'quest_id':'manual-qa'}]},
        '/courses/hash-tags':{'tags':['공통수학']},
        '/quests/generation-tags':{'groups':[{'label':'중1','tags':['유리수']}]},
        '/parent/children':{'children':children},
    }
    return route.fulfill(json=fixture[path])


with serve(str(target)) as url, sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox'])
    page=browser.new_page(viewport={'width':320,'height':700},service_workers='block')
    page.set_default_timeout(15000)
    page.route('**/*',intercept)
    page.on('pageerror', lambda e:errors.append(str(e)))
    page.goto(url+'#connect',timeout=60000)
    box=page.locator('.qaAccess')

    def click(label):
        box.get_by_role('button',name=label,exact=True).click()
        assert page.evaluate('dialog.scrollWidth<=dialog.clientWidth')

    def contains(text):
        box.get_by_text(text,exact=False).first.wait_for()
        assert 'never-render-server-text' not in box.inner_text()

    def submit(role='student'):
        state['role']=role
        click({'student':'학생','teacher':'교사','parent':'학부모'}[role])
        if role!='parent':
            box.locator('#qaLogin').fill('Teacher@QA.invalid' if role=='teacher' else 'QA.Student')
        box.locator('#qaSecret').fill(parent_code if role=='parent' else password)
        click('조회 시작')

    def reopen():
        page.wait_for_function("!dialog.open&&!document.querySelector('.qaAccess')")
        assert page.evaluate('!location.hash')
        assert page.evaluate("!JSON.stringify([localStorage,sessionStorage]).includes('qa-only-token')")
        page.evaluate("location.hash='connect'")
        box.locator('#qaSecret').wait_for()
        assert not box.locator('#qaSecret').input_value()
        assert not box.locator('.qaResults').count()

    submit()
    contains('인증이 만료')
    assert not box.locator('#qaSecret').input_value()
    state['mismatch']=True
    submit()
    contains('권한이 없어요')
    state['mismatch']=False
    submit()
    contains('미제출')
    assert not box.locator('img').count()
    state['failure']=503
    click('코스')
    contains('준비 중')
    click('다시 시도')
    contains('코스 목록')
    for tab,kind in [('교재','textbook'), ('문제집','problem_book')]:
        click(tab)
        contains('kind='+kind)
    for tab,terms in [('평점',['1240','1300점','22 / 30']),('기록·약점',['오답 2회','순열과 조합']),
                      ('일정·목표',['수학 수행평가','매일 복습']), ('공지',['시험지 공지','수업 변경']),
                      ('내 그룹',['고등반','12명']),('연습 한도',['6 / 10회']),('수강 진도',['50% 이수'])]:
        click(tab)
        for term in terms:
            contains(term)
    click('접속 종료')
    reopen()
    submit('teacher')
    contains('미제출')
    for tab,term in [('교재','type=textbook'),('시험지','type=exam'),('문항함','manual-qa'),
                     ('코스 태그','공통수학'),('학년별 태그','유리수')]:
        click(tab)
        contains(term)
    page.keyboard.press('Escape')
    reopen()
    submit('parent')
    contains('기록1')
    click('자녀 2')
    contains('기록2')
    assert '기록1' not in box.inner_text()
    click('자녀 1')
    contains('기록1')
    state['child_denied']=True
    click('자녀 2')
    contains('권한이 없어요')
    assert '기록1' not in box.inner_text() and not box.locator('.qaResults').count()
    assert not errors,errors
    browser.close()
    print('PASS local QA mock: login derivation, resource lists, retries, role and child isolation, teardown')
