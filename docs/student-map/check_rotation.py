"""Check a real pointer stroke survives rotation, device selection and reopening."""
import sys
from check_devices import serve, sync_playwright

with serve(sys.argv[1]) as url, sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    p=b.new_page(viewport={'width':820,'height':1180},has_touch=True,ignore_https_errors=True)
    errors=[]
    p.on('pageerror',lambda exc: errors.append(str(exc)))
    p.goto(url+'#read',timeout=60000)
    p.set_default_timeout(15000)
    canvas=p.locator('dialog .deskpad canvas')
    note=p.locator('dialog .deskpad textarea')
    assert p.locator('dialog .rail').bounding_box()['height']<110
    p.screenshot(path='/tmp/portrait-review.png')
    box=canvas.bounding_box()
    p.mouse.move(box['x']+40,box['y']+60)
    p.mouse.down()
    p.mouse.move(box['x']+105,box['y']+105,steps=4)
    p.mouse.up()
    note.fill('x = 2')
    def check(mode):
        p.wait_for_function('(m)=>document.body.dataset.device===m',arg=mode)
        assert note.input_value()=='x = 2'
        assert p.evaluate("dialog.scrollWidth<=dialog.clientWidth+2")
        assert canvas.evaluate("c=>c.getContext('2d').getImageData(0,0,c.width,c.height).data.some(a=>a)")
    check('tablet')
    p.set_viewport_size(dict(width=1024,height=1366))
    check('tablet')
    p.set_viewport_size(dict(width=1180,height=820))
    check('landscape')
    p.select_option('dialog .devicePicker','pc')
    check('pc')
    p.select_option('dialog .devicePicker','mobile')
    assert not canvas.is_visible()
    p.select_option('dialog .devicePicker','tablet')
    check('tablet')
    p.evaluate("show('home');show('read')")
    check('tablet')
    p.click('dialog [data-pad=clear]')
    p.click('dialog [data-pad=undo]')
    check('tablet')
    p.set_viewport_size(dict(width=390,height=840))
    p.select_option('dialog .devicePicker','pc')
    check('pc')
    p.evaluate("show('p_dashboard')")
    p.click('dialog .seg button:nth-child(2)')
    assert '자녀 2' in p.inner_text('dialog .dw-example')
    assert not errors,errors
    print('Rotation, pen, undo, notes, switching, narrow preview, family summary PASS')
    b.close()
