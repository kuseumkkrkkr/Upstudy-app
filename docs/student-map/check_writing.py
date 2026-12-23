"""Check touch-first drawing, split controls and per-question isolation."""
from check_devices import serve, sync_playwright
import sys

with serve(sys.argv[1]) as url, sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    p=b.new_page(viewport={'width':390,'height':844},has_touch=True,ignore_https_errors=True)
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.set_default_timeout(15000)
    p.goto(url+'#paperone',timeout=60000)
    canvas=p.locator('dialog .dp-sheet canvas')
    def ink():
        return canvas.evaluate("c=>c.getContext('2d').getImageData(0,0,c.width,c.height).data.some(a=>a)")
    def tool(name):
        p.locator('dialog [data-pad="'+name+'"]').tap()
    def stroke():
        pos=canvas.bounding_box()
        p.touchscreen.tap(pos['x']+38,pos['y']+50)
    first=canvas.bounding_box()
    assert first['height']>=400
    stroke()
    tool("erase")
    stroke()
    assert not ink()
    tool("pen")
    stroke()
    assert ink()
    assert ink()
    p.tap('dialog .questionTabs button:nth-child(1)')
    assert not ink()
    p.tap('dialog .questionTabs button:nth-child(3)')
    assert ink()
    tool('more')
    p.select_option('dialog [aria-label="필기 배경"]','lines')
    assert canvas.get_attribute('data-paper')=='lines'
    tool('#c82f40')
    tool('add')
    assert not ink()
    tool('prev')
    assert ink()
    tool('more')
    p.tap('[data-layout=paper]')
    assert canvas.bounding_box()['height']>700
    p.tap('[data-layout=question]')
    assert not canvas.is_visible()
    p.tap('[data-layout=split]')
    assert ink()
    divider=p.locator('dialog .inkDivider')
    pos=divider.bounding_box()
    p.mouse.move(150,pos['y']+8)
    p.mouse.down()
    p.mouse.move(150,pos['y']-88,steps=4)
    p.mouse.up()
    assert canvas.bounding_box()['height']>first['height']+60
    p.set_viewport_size({'width':1440,'height':960})
    p.evaluate("selectDevice('pc')")
    assert canvas.bounding_box()['width']>800
    p.click('.workFlip')
    assert canvas.bounding_box()['x']<10
    divider.press('ArrowRight')
    assert ink()
    p.evaluate("show('pad')")
    assert canvas.bounding_box()['width']>=1430
    assert not ink()
    tool('more')
    p.check('dialog .dp-stylus input')
    tool('more')
    stroke()
    assert not ink()
    assert not errors,errors
    print('PASS: split, touch, question isolation, pages, swap, pen-only, free note')
    b.close()
