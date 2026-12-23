"""Recheck actions whose immediate text may not change in a programmatic click sweep."""
import sys
from check_devices import serve, sync_playwright

with serve(sys.argv[1]) as url, sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    p = browser.new_page(viewport={'width':390,'height':844},ignore_https_errors=True)
    p.set_default_timeout(15000)
    p.goto(url+'?device=mobile',timeout=60000)
    live=p.locator('dialog .live')
    def go(k):
        p.evaluate('k=>show(k)',k)
    def click(label):
        live.get_by_role('button',name=label,exact=True).first.click()
    go('timer')
    click('스톱워치')
    click('시작')
    click('랩 추가')
    assert '랩 1' in live.inner_text()
    click('초기화')
    assert '랩 1' not in live.inner_text() and '00:00:00' in live.inner_text()
    click('타이머')
    assert '00:10:00' in live.inner_text()
    go('diag')
    click('답 확인')
    assert live.locator('input').evaluate('el=>el.validationMessage.includes("숫자")')
    go('retryone')
    live.locator('input').fill('999')
    click('정답 확인')
    assert '한 번 더' in live.inner_text()
    go('t_searchtext')
    live.locator('input').fill('xyz')
    click('검색어 지우기')
    assert live.locator('input').input_value()==''
    go('t_course_edit')
    first=live.locator('.panel').first.inner_text()
    click('위로')
    assert first!=live.locator('.panel').first.inner_text()
    # Deny clipboard here, so the test never overwrites the user's clipboard.
    p.evaluate("""()=>Object.defineProperty(navigator,'clipboard',{value:{writeText:()=>Promise.reject(new Error('test'))}})""")
    for key in ['t_share','t_qr']:
        go(key)
        click('코드 복사')
        assert '직접 입력' in live.inner_text()
    print('PASS timer, invalid response, retry, search, ordering and clipboard recovery')
    browser.close()
