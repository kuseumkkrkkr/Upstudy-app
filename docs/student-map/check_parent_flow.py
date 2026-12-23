"""Exercise family scoping in the simulated administrator flow only."""
import sys
from check_devices import serve, sync_playwright

with serve(sys.argv[1]) as url, sync_playwright() as pw:
    b = pw.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox'])
    p = b.new_page(viewport=dict(width=320,height=720), ignore_https_errors=True)
    errors = []
    p.on('pageerror', lambda e: errors.append(str(e)))
    p.goto(url+'#p_login',timeout=90000)
    p.set_default_timeout(10000)
    root = p.locator('dialog .live')

    def button(name):
        return root.get_by_role('button',name=name,exact=True)

    def click(name):
        button(name).click()
        assert p.evaluate('dialog.scrollWidth<=dialog.clientWidth')

    def verify(name):
        assert button(name).is_disabled()
        root.get_by_role('checkbox').check()
        click(name)

    def access(n):
        assert button('자녀 현황 조회').is_disabled()
        root.locator('select').select_option(index=n)
        click('자녀 현황 조회')

    p.evaluate("""()=>{
        assignRound({title:'가정 A 과제',student:'student01',ids:[0]})
        assignRound({title:'가정 B 과제',student:'student02',ids:[1]})
    }""")
    click('관리자 · 보호자 연결 체험')
    verify('자녀 연결 승인')
    verify('접속 코드 발급')
    click('학부모로 조회하기')
    access(1)
    assert '가정 A 과제' in root.inner_text() and '가정 B 과제' not in root.inner_text()
    click('다른 가정 접근 거부 체험')
    assert '조회할 수 없는' in root.inner_text() and '과제' not in root.inner_text()
    click('관리자 체험으로 이동')
    verify('접속 코드 재발급')
    click('학부모로 조회하기')
    access(2)
    assert '사용할 수 없는 코드' in root.inner_text()
    access(1)
    click('조회 종료')
    assert '과제' not in root.inner_text()
    click('관리자 체험으로 이동')
    click('연결 해제')
    click('취소하고 돌아가기')
    click('연결 해제')
    click('연결 해제 확정')
    click('학부모 접속 체험')
    access(1)
    assert '사용할 수 없는 코드' in root.inner_text()
    click('관리자 체험으로 이동')
    root.locator('select').select_option(index=1)
    verify('자녀 연결 승인')
    verify('접속 코드 발급')
    click('학부모로 조회하기')
    access(2)
    assert '가정 B 과제' in root.inner_text() and '가정 A 과제' not in root.inner_text()
    p.evaluate("window.dispatchEvent(new Event('pagehide'))")
    assert '가정 B 과제' not in root.inner_text()
    p.evaluate("Date.now=()=>new Date().getTime()+3601000")
    access(2)
    assert '사용할 수 없는 코드' in root.inner_text()
    click('기본 예시로 돌아가기')
    assert '과제' not in root.inner_text()
    assert not errors, errors
    print('PASS local guardian approval, issuance, reissue, revocation, scoped records, reset')
    b.close()
