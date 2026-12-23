"""Exercise anonymous grading, real local D1 role reads and network recovery."""
import os
import sys
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright

url=sys.argv[1]
local=urlparse(url).hostname=='127.0.0.1'
assert local or url.startswith('https://')
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    p=browser.new_page(viewport={'width':390,'height':844},ignore_https_errors=True)
    p.set_default_timeout(18000)
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.on('response',lambda r: print(r.status,urlparse(r.url).path,flush=True) if '/backend/' in r.url else None)
    p.goto(url+'#study',timeout=90000)
    dialog=p.locator('dialog[open]')
    def click(label):
        dialog.get_by_role('button',name=label,exact=True).first.click()
    def expect(text):
        dialog.get_by_text(text,exact=False).first.wait_for()
    def check_width():
        assert p.evaluate("dialog.scrollWidth<=dialog.clientWidth+1 && ![...dialog.querySelectorAll('.studyPanel')].some(e=>e.scrollWidth>e.clientWidth+1)")
    def capture(name):
        if os.getenv('CAPTURE_DIR'):
            p.screenshot(path=os.path.join(os.environ['CAPTURE_DIR'],name+'.png'))
    expect('109개 단원')
    capture('catalog')
    assert dialog.locator('[data-unit]').count()==109
    dialog.locator('input').fill('수능 심화')
    assert dialog.locator('[data-unit]').count()==7
    dialog.locator('input').fill('없음xyz')
    click('전체 단원 보기')
    for w,h in [(320,680),(820,1180),(1440,960),(390,844)]:
        p.set_viewport_size(dict(width=w,height=h))
        check_width()
    dialog.locator('[data-unit=lab-v1-quad]').click()
    capture('unit')
    for key in ['explore','diagnosis','workbook']:
        dialog.locator('[data-reader='+key+']').click()
        lab=p.frame_locator('.studyReader')
        lab.locator('#page').locator('h1').first.wait_for()
        lab.locator('nav [data-v="3"]').click()
        expect('단계별 평가')
    dialog.locator('[data-study=step1]').click()
    def answer(indices):
        for i,j in enumerate(indices):
            dialog.locator('.studyPanel .choiceSet button').nth(j).click()
            if i<2:click('다음 문제')
        check_width()
    answer([0,0,0])
    capture('solve')
    click('2번 · 보기 1')
    dialog.locator('.studyPanel .choiceSet button').nth(2).click()
    if local:
        p.route('**/backend/study/*/step1',lambda route:route.abort(),times=1)
        click('3문항 제출하고 채점하기')
        expect('채점하지 못했어요')
        assert dialog.locator('.choiceSet button[aria-pressed=true] .optionIndex').inner_text()=='3'
        click('다시 제출하기')
    else:
        click('3문항 제출하고 채점하기')
    expect('서버 채점 완료')
    assert dialog.locator('details.studySolution').count()==3
    check_width()
    capture('report')
    click('새 회차 풀기')
    answer([2,0,3])
    click('3문항 제출하고 채점하기')
    expect('3 / 3 정답')
    click('다음 단계')
    answer([0,0,0])
    click('3문항 제출하고 채점하기')
    expect('서버 채점 완료')
    click('단원으로')
    expect('✓ 통과')
    p.evaluate("show('history')")
    expect('기본 확인 1번')
    if local:
        for role in ['student','teacher','parent']:
            p.goto(url+'#connect',timeout=90000)
            p.locator('#qaSecret').wait_for()
            if role!='student':click('교사' if role=='teacher' else '학부모')
            if role!='parent':p.fill('#qaLogin','teacher@qa.invalid' if role=='teacher' else 'qa.student')
            p.fill('#qaSecret',os.environ['TEST_FAMILY' if role=='parent' else 'TEST_PASS'])
            click('조회 시작')
            dialog.locator('.qaResults h3').first.wait_for()
            for b in dialog.locator('.qaNav button').all():
                b.click()
                dialog.locator('.qaResults h3').first.wait_for()
                assert not dialog.locator('.qaResults [role=alert]').count()
            click('접속 종료')
            p.wait_for_function('!dialog.open')
    assert not errors, errors
    print('PASS catalog, lab, diagnostic, workbook, assessment, history, local roles' if local else 'PASS public learning journey')
    browser.close()
