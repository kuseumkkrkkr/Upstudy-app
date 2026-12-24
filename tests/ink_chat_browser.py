"""Run with a packed lab directory. No external requests or GPU usage."""
import json
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

index = Path(sys.argv[1]) / "index.html"
with sync_playwright() as runtime:
    browser=runtime.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    p=browser.new_page(viewport={'width':390,'height':844},has_touch=True)
    p.set_default_timeout(15000)
    errors=[]
    calls=[]
    p.on("pageerror", lambda e:errors.append(str(e)))
    def route(r):
        req=r.request
        if req.url.startswith('https://study.test/lab/'):
            return r.fulfill(path=index)
        if req.url.endswith('/auth/me'):
            return r.fulfill(json={'role':'student','user_id':'test'})
        if req.url.endswith('/user/storage/math-lab.v1'):
            return r.fulfill(json={'value':None})
        if req.url.endswith('/serverchat/message'):
            calls.append(req.post_data_json)
            return r.fulfill(json={'assistant_message':'변수를 먼저 확인하세요.'})
        return r.abort()
    p.route('**/*',route)
    p.add_init_script("localStorage.setItem('flutter.auth.jwt',JSON.stringify('fixture'))")
    p.goto('https://study.test/lab/?unit=lab-v1-quad&view=workbook')
    p.locator('[data-do=paper]').first.click()
    for w,h in [(320,700),(390,844),(820,1050),(1366,890)]:
        p.set_viewport_size({'width':w,'height':h})
        p.wait_for_timeout(200)
        rect=p.locator('#paper canvas').bounding_box()
        assert rect and rect['height']>120 and rect['width']>235
        assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
        p.mouse.move(rect['x']+80,rect['y']+40)
        p.mouse.down()
        p.mouse.move(rect['x']+140,rect['y']+68,steps=12)
        p.mouse.up()
        p.locator('#askTutor').click()
        p.locator('#deskTutor textarea').fill('첫 단계는?')
        p.locator('#deskTutor .primary').click()
        p.locator('#deskTutor .reply').last.wait_for()
        p.wait_for_function("document.querySelectorAll('#deskTutor .reply').length==="+str(len(calls)))
        assert calls and set(calls[-1])=={'user_message','quest_title'}
        assert calls[-1]['quest_title']==p.locator('#prompt h1').inner_text()
        p.locator('#deskTutor .tutorHead button').click()
        assert p.locator('[data-pad=undo]').is_enabled()
        p.locator('[data-desk=go-1]').click()
        assert p.locator('[data-pad=undo]').is_disabled()
        p.locator('#askTutor').click()
        assert p.locator('#deskTutor .reply').count()==0
        p.keyboard.press('Escape')
        p.locator('[data-desk=go-0]').click()
        assert p.locator('[data-pad=undo]').is_enabled()
    assert len(calls)==4 and not errors,(len(calls),errors)
    print('PASS pen, chat, minimized data and per-question isolation at four widths')
    browser.close()
