"""One course record must power editing, sharing, assignment and deletion."""
from check_devices import serve,sync_playwright
import sys

with serve(sys.argv[1]) as url,sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    p=browser.new_page(viewport=dict(width=390,height=844),ignore_https_errors=True)
    p.set_default_timeout(15000)
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.goto(url+'?device=mobile',timeout=90000)
    body=p.locator('dialog .live')
    def go(k):
        p.evaluate('k=>show(k)',k)
    def click(name):
        body.get_by_role('button',name=name,exact=True).first.click()
    title='수학적 귀납법'
    go('t_courses')
    click('새 코스')
    body.locator('[name=course]').fill(title)
    click('모듈 추가')
    click('저장')
    assert title in body.inner_text()
    for key in ['t_chatcourse','t_send_course']:
        go(key)
        assert title not in body.inner_text()
    go('t_courses')
    body.get_by_role('button',name='수정',exact=True).last.click()
    body.locator('[name=pub]').check()
    click('저장')
    go('t_chatcourse')
    click(title)
    assert '코스 공유 · '+title in body.inner_text()
    go('t_send_course')
    click(title)
    click('코스 배정')
    assert title in body.inner_text()
    go('t_courses')
    click('코스 목록 관리')
    click('여러 코스 선택')
    click(title)
    click('선택 코스 검토 후 삭제')
    click('체험 목록에서 삭제')
    for key in ['t_courses','t_batch','t_view','t_chatcourse','t_send_course']:
        go(key)
        assert title not in body.inner_text(),key
    go('t_due')
    click('코스 배정')
    assert '다시 선택' in body.inner_text()
    assert not errors,errors
    print('PASS course create, privacy, publish, share, assign, delete and stale assignment')
    browser.close()
