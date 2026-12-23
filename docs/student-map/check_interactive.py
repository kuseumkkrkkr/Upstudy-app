"""Cross-screen tests on the static design only. Accept a directory or public URL."""
import functools
import http.server
import sys
import threading
from playwright.sync_api import sync_playwright

url=sys.argv[1]
if not url.startswith('https:'):
    srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(http.server.SimpleHTTPRequestHandler,directory=url))
    threading.Thread(target=srv.serve_forever,daemon=True).start()
    url='http://127.0.0.1:%s/'%srv.server_port
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    p=browser.new_page(viewport={'width':320,'height':780},ignore_https_errors=True)
    p.set_default_timeout(15000)
    issues=[]
    p.on('pageerror',lambda e:issues.append(str(e)))
    p.goto(url+'#t_manual',timeout=30000)
    def button(key):
        p.locator('dialog .live').get_by_role('button',name=key,exact=True).click()
    def act(k):
        p.click('[data-act="'+k+'"]')
    def go(k):
        p.evaluate('key=>show(key)',k)
    def expect(text):
        assert text in p.inner_text('dialog'),text
    p.fill('[name=stem]','<b>검토 예시</b> · x² = 1의 양의 해는?')
    button('저장하고 담기')
    button('과제 배정')
    button('이 학생에게 배정')
    button('배정받은 학생으로 풀기')
    act('resume')
    for i,v in enumerate([1,4,1]):
        if i==2:expect('<b>검토 예시</b>')
        act('save'+str(v))
        act('confirm')
        if i<2:act('resume')
    act('submit')
    act('results')
    act('teacher')
    expect('3 / 3 정답')
    go('unit')
    for title,answers in [('기본 확인',[2,7,4]),('응용 도전',[10,14,16])]:
        button(title+' 시작')
        for j,n in enumerate(answers):
            button(str(n))
            button('선택한 답 제출')
            button('진도 확인' if j==2 else '다음 문항')
    expect('100%')
    go('p_login')
    assert p.locator('dialog .live').get_by_role('button',name='확인',exact=True).is_disabled()
    p.select_option('dialog .live select',index=1)
    button('확인')
    assert p.locator('dialog').get_attribute('data-current')=='p_loading'
    go('search')
    p.fill('dialog .live input','이차함수')
    assert p.locator('dialog .live .matches button').count()
    go('course')
    p.fill('dialog .live input','이차함수')
    p.click('dialog .live .navrow')
    button('코스 등록')
    button('내 코스')
    button('수강 중')
    expect('이차함수의 그래프')
    go('market')
    p.locator('dialog .live .navrow').first.click()
    button('내 자료에 추가')
    expect('최솟값과 최댓값')
    go('home')
    button('이어 풀기')
    p.fill('dialog .live input[type=number]','12')
    button('정답 확인')
    expect('정답이에요')
    go('home')
    expect('3 / 6문제 · 정답 1개')
    print('Flows PASS',flush=True)
    coverage=p.evaluate("""()=>{
      const errors=[],custom=new Set([...Object.keys(live),...Object.keys(demos)])
      for(const s of arr){
        if(!s.group.includes('비활성')&&!live[s.k])errors.push(s.k)
        show(s.k)
        const v=dialog.querySelector('.prototype')
        if(!v||v.scrollWidth>v.clientWidth+2||dialog.scrollWidth>dialog.clientWidth+2)errors.push(s.k)
      }
      return {custom:custom.size, screens:arr.length,errors}
    }""")
    print(coverage,issues[:5])
    assert not issues and not coverage['errors']
    browser.close()
