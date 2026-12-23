"""Check narrow tablet previews and the photographed student screens."""
from check_devices import serve, sync_playwright
import sys
with serve(sys.argv[1]) as url, sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    p=browser.new_page(viewport={'width':390,'height':855},ignore_https_errors=True)
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.set_default_timeout(15000)
    p.goto(url+'?device=landscape',timeout=60000)
    for width in [390,320,550,820,1180]:
        p.set_viewport_size(dict(width=width,height=855))
        if width<=980:
            p.click('#filterPanel')
        assert p.evaluate("""()=>[...document.querySelectorAll('.tools select,.viewTabs button')].every(x=>x.clientWidth>=57&&x.scrollWidth<=x.clientWidth+1&&x.clientHeight<49)&&document.documentElement.scrollWidth<=innerWidth"""),width
        if width<=980:
            p.click('#filterPanel')
        if width in [390,820]:
            p.evaluate("document.querySelector('[data-to=edit].card').scrollIntoView();scrollBy(0,-125)")
            p.screenshot(path='/tmp/gallery'+str(width)+'.png')
            p.evaluate("document.querySelector('[data-to=answer].card').scrollIntoView();scrollBy(0,-125)")
            p.screenshot(path='/tmp/solution'+str(width)+'.png')
        for k in ['edit','tag','right','answer','mode']:
            p.evaluate('k=>show(k)',k)
            assert not p.locator('dialog .padSlot').count(),k
            assert p.evaluate('dialog.scrollWidth<=dialog.clientWidth+1'),(width,k)
            if width==390 and k=='edit':p.screenshot(path='/tmp/edit390.png')
        p.keyboard.press('Escape')
    p.set_viewport_size(dict(width=390,height=855))
    p.evaluate("show('edit')")
    p.fill('dialog .live input','이차함수 실전')
    p.click('dialog .live .navrow')
    p.fill('dialog .live input','꼭짓점')
    p.click('dialog .tagOption')
    p.click('dialog .live .primary')
    assert p.input_value('dialog .live input')=='이차함수 실전'
    p.click('dialog .live .primary')
    assert '이차함수 실전' in p.inner_text('dialog .live')
    assert not errors,errors
    print('PASS',flush=True)
    browser.close()
