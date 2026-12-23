"""Render the full student proposal and export its printable catalog."""
import os
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

with sync_playwright() as runtime:
    browser = runtime.chromium.launch(executable_path=os.getenv('CHROMIUM'))
    page = browser.new_page(viewport={'width': 1380, 'height': 920})
    page.set_default_timeout(120000)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(sys.argv[1])
    page.locator('[data-open=home] .frame').first.click()
    page.locator('dialog .view [data-go=solve]').click()
    page.wait_for_url('**#solve')
    page.locator('dialog .view [data-go=hint]').click()
    page.wait_for_url('**#hint')
    page.locator('#close').click()
    page.locator('[data-mode="1"]').click()
    count = page.locator('article').count()
    assert count == page.evaluate("ids.length") == 133
    assert page.evaluate("ids.every(id=>Object.hasOwn(V,id)) && ids.length===Object.keys(V).length")
    page.set_viewport_size({'width':390,'height':844})
    page.locator('#start').click()
    page.locator('dialog.play .view [data-go=solve]').click()
    view = page.locator('dialog.play .view')
    paper = view.locator('canvas')
    paper.wait_for()
    box = paper.bounding_box()
    for attempt in range(2):
        page.mouse.move(box['x']+15,box['y']+15)
        page.mouse.down()
        page.mouse.move(box['x']+90,box['y']+60,steps=10)
        page.mouse.up()
        assert page.evaluate('strokes.length===1 && strokes[0].length>1')
        if not attempt:
            view.locator('[data-tool=undo]').click()
            assert page.evaluate('!strokes.length')
    view.locator('.check-answer input').fill('-6')
    view.locator('[data-go=right]').click()
    page.wait_for_url('**#hint')
    view.locator('canvas').wait_for()
    view.locator('[data-go=solve]').first.click()
    view.locator('.check-answer input').fill('12')
    view.locator('[data-go=right]').click()
    page.wait_for_url('**#right')
    page.locator('#close').click()
    page.locator('dialog').wait_for(state='hidden')
    page.locator('[data-open=mycourse] .frame').click()
    page.locator('dialog .seg [data-go=course]').click()
    page.wait_for_url('**#course')
    page.locator('#close').click()
    page.locator('[data-open=cal] .frame').click()
    page.locator('dialog .seg [data-go=month]').click()
    page.wait_for_url('**#month')
    page.locator('#close').click()
    for width in [320,390,820,1366]:
        page.set_viewport_size({'width':width,'height':850})
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
        wide=page.evaluate("""() => Array.from(document.querySelectorAll('article'))
            .filter(a=>a.querySelector('.body').scrollWidth>a.querySelector('.body').clientWidth+2)
            .map(a=>a.dataset.open)""")
        assert not wide,(width,wide)
    details=page.evaluate("""() => {
        let links=0
        for(const id of ids){
          history.replaceState(null,'','#'+id)
          show()
          const d=document.getElementById('pop')
          if(!d.open||!d.querySelector('.view .body'))throw Error(id)
          for(const a of d.querySelectorAll('[data-go]')){
            if(!V[a.dataset.go])throw Error(id+' to '+a.dataset.go)
            links++
          }
        }
        history.replaceState(null,'',location.pathname)
        show()
        return {designs:ids.length, links, comparisons:Object.keys(shots).length}
    }""")
    print(details,flush=True)
    assert not errors,errors
    if len(sys.argv)>2:
        page.pdf(path=str(Path(sys.argv[2])),prefer_css_page_size=True,print_background=True)
    browser.close()
