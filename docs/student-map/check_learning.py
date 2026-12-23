"""Learning heuristics regression suite for the isolated public design."""
import sys
from check_devices import serve,sync_playwright

with serve(sys.argv[1]) as url,sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    p=b.new_page(viewport={'width':390,'height':844},ignore_https_errors=True)
    p.set_default_timeout(15000)
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.goto(url+'?device=mobile',timeout=60000)
    live=p.locator('dialog .live')
    def go(k):
        p.evaluate("k=>show(k)",k)
    def hit(name):
        live.get_by_text(name,exact=True).click()
    def expect(part):
        assert part in live.inner_text(),(part,live.inner_text())
    go('flowbuild')
    hit('양변에서 7 빼기')
    hit('양변을 5로 나누기')
    expect('5 × 1 + 7 = 12')
    go('solve')
    hit('(−2, 1)')
    expect('부호')
    assert 'x = 2' not in live.inner_text()
    hit('다시 풀기')
    hit('(2, 1)')
    hit('단계별 풀이 보기')
    expect('x − 2 = 0')
    hit('다음 문제')
    expect('y축')
    go('edit')
    live.locator('input').fill('검토 교재')
    hit('변경사항 저장')
    expect('검토 교재')
    hit('교재 목차 열기')
    expect('검토 교재')
    live.locator('.navrow').first.click()
    expect('10쪽')
    hit('다음 쪽')
    expect('11쪽')
    go('levelconfirm')
    hit('첫 미응답으로')
    expect('1번 / 25')
    for key,part in [('policy','50%'),('analysis','보충 추천'),('curr','선수 개념'),('stats','미응답'),('usedquota','0/3'),('ratingreport','12문항')]:
        go(key)
        expect(part)
    go('allowance')
    hit('3문제 섞어 풀기')
    expect('1/3')
    go('allowance')
    expect('2/3회')
    assert not errors,errors
    print('Learning PASS')
    b.close()
