"""Smoke-test the interactive design, with no account or backend."""
import sys
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    p=b.new_page(viewport={'width':320,'height':740},ignore_https_errors=True)
    errors=[]
    p.on('pageerror',lambda e: errors.append(str(e)))
    p.set_default_timeout(5000)
    p.goto(sys.argv[1]+'#try-edit',timeout=60000)
    def click(name):
        p.click('[data-act="'+name+'"]')
        assert p.evaluate('dialog.scrollWidth<=dialog.clientWidth'),name
    def expect(text):
        assert text in p.inner_text('.trial'),text
    click('remove2')
    click('up1')
    click('assign')
    p.fill('#student','unknown')
    click('send')
    expect('찾지 못했어요')
    p.fill('#student','student01')
    click('send')
    expect('미시작')
    click('edit')
    click('remove1')
    click('results')
    click('inbox')
    expect('2문항')
    click('resume')
    click('save4')
    assert p.is_disabled('[data-act=save0]')
    click('fail')
    click('inbox')
    click('resume')
    expect('문제 2')
    click('save1')
    click('submit')
    expect('2문제 중 2개 정답')
    click('results')
    expect('2 / 2 정답')
    click('family')
    expect('제출 1건')
    p.select_option('#child','2')
    expect('아직 배정된 과제가 없어요')
    p.click('dialog [data-close]:visible')
    p.click('[data-demo=lesson]')
    p.locator('#h').press('ArrowRight')
    expect('대칭축 x = 3')
    p.fill('#note','꼭짓점')
    click('practice')
    click('pick0')
    expect('다시 생각')
    click('lesson')
    assert p.input_value('#note')=='꼭짓점'
    click('practice')
    for i in [1,4,2]:
        click('pick'+str(i))
        click('advance')
    expect('3문제 완료')
    assert not errors,errors
    print('PASS')
    b.close()
