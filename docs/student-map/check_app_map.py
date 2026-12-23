"""Exercise the public map and export the overview PDF when testing locally."""
from pathlib import Path
import sys
from playwright.sync_api import sync_playwright

target=sys.argv[1]
local=not target.startswith('https://')
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    p=browser.new_page(viewport={'width':1440,'height':950})
    errors=[]
    p.on('pageerror',lambda e: errors.append(str(e)))
    if local:
        import http.server, threading, functools
        srv=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(http.server.SimpleHTTPRequestHandler,directory=target))
        threading.Thread(target=srv.serve_forever,daemon=True).start()
        p.goto("http://127.0.0.1:"+str(srv.server_port))
    else: p.goto(target)
    p.set_default_timeout(20000)
    print(errors,p.locator('.card').count(),flush=True)
    assert p.locator('.card').count()==386
    if local:
        p.screenshot(path='/tmp/map-desktop.png')
        for device in ('mobile','pc','tablet','landscape'):
            p.evaluate('d=>selectDevice(d)',device)
            name='map.pdf' if device=='mobile' else 'map-'+device+'.pdf'
            p.pdf(path=str(Path(target)/name),print_background=True,prefer_css_page_size=True)
            print('Created',name,flush=True)
        p.evaluate("selectDevice('auto')")
    for width in (320,390,820,1440):
        p.set_viewport_size({'width':width,'height':850})
        for mode in ('dense','list','flow','cards'):
            p.click('#'+mode)
            assert p.evaluate('document.documentElement.scrollWidth<=innerWidth'),(width,mode)
        p.locator('.card').first.click()
        assert p.evaluate('dialog.scrollWidth<=dialog.clientWidth'),width
        p.click('[data-close]')
    p.click('[data-role="교사"]')
    assert p.locator('.card').count()==153
    p.select_option('#status','우선 검토')
    p.fill('#q','문서함')
    assert p.locator('.card[data-to=t_docs]').count()==1
    p.click('#clear')
    p.click('#report')
    p.click('[data-close]')
    print(p.evaluate("""()=>{
      let links=0
      for(const card of document.querySelectorAll('.card')){
        const key=card.dataset.to
        card.click()
        if(!dialog.open||dialog.dataset.current!==key)throw Error(key)
        const targets=[...dialog.querySelectorAll('.outgoing button')].map(b=>b.dataset.to)
        for(const [i,k] of targets.entries()){
          dialog.querySelectorAll('.outgoing button')[i].click()
          if(dialog.dataset.current!==k||location.hash!=='#'+k)throw Error(key+'->'+k)
          links++
          show(key)
        }
      }
      return {screens:arr.length,links}
    }"""))
    assert not errors,errors[:3]
    browser.close()
