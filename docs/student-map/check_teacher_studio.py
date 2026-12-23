"""Exercise teacher draft/editor state and isolation of group announcements."""
import sys
from check_devices import serve, sync_playwright

with serve(sys.argv[1]) as url, sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox'])
    p = browser.new_page(viewport={'width':1180,'height':820},ignore_https_errors=True)
    errors = []
    p.on('pageerror', lambda e: errors.append(str(e)))
    p.set_default_timeout(15000)
    p.goto(url+'#t_exam', timeout=90000)
    root=p.locator('dialog .live')
    def hit(k):
        root.locator('[data-teach="'+k+'"]').click()
    def show(k):
        p.evaluate('k=>show(k)',k)
    p.fill('dialog [name=paper]','시험지 A')
    hit('edit0')
    hit('larger')
    hit('down0')
    hit('t_paper')
    assert root.locator('.panel').nth(1).evaluate('e=>e.style.fontSize')=='18px'
    hit('save')
    show('t_exam')
    p.fill('dialog [name=paper]','시험지 B')
    hit('t_papers')
    hit('t_reopen')
    hit('t_papers')
    hit('t_exam')
    assert p.input_value('dialog [name=paper]')=='시험지 B'
    hit('t_papers')
    hit('t_reopen')
    hit('open')
    assert '시험지 A' in root.inner_text()
    show('t_search')
    p.fill('dialog [name=q]','y절편')
    hit('find')
    assert '1개 결과' in root.inner_text()
    show('t_groups')
    hit('t_groupnew')
    p.fill('dialog [name=group]','새 반')
    hit('t_lock')
    p.check('dialog [name=lock]')
    hit('create')
    assert 'STUDY8' in root.inner_text()
    hit('t_group')
    assert '잠금' in root.inner_text()
    hit('t_lesson')
    hit('t_notice_new')
    hit('post')
    assert '준비물 안내' in root.inner_text()
    show('t_groups')
    hit('choose0')
    hit('t_lesson')
    hit('t_notices')
    assert '금요일' in root.inner_text() and '준비물 안내' not in root.inner_text()
    assert not errors,errors
    print('PASS teacher studio, save/reopen, search, groups and announcements')
    browser.close()
