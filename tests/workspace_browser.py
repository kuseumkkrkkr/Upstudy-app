"""Exercise the packed workbook in Chromium with no server or account."""
from pathlib import Path
from tempfile import TemporaryDirectory
import subprocess
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
with TemporaryDirectory() as tmp, sync_playwright() as playwright:
    subprocess.run(['node', 'lab/pack.mjs', tmp], cwd=root, check=True)
    browser = playwright.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox'])
    p = browser.new_page(viewport={'width':390,'height':844}, has_touch=True)
    p.set_default_timeout(5000)
    errors = []
    p.on('pageerror', lambda error: errors.append(str(error)))
    p.route('https://study.test/lab/**', lambda route: route.fulfill(path=Path(tmp)/'index.html'))
    p.goto('https://study.test/lab/'+'?unit=lab-v1-quad&view=workbook')
    p.locator('[data-do=paper]').first.click()
    canvas = p.locator('#paper canvas')
    def pad(tool):
        p.locator(f'[data-pad="{tool}"]').click()
    def layout(w,h):
        p.set_viewport_size({'width':w,'height':h})
        p.wait_for_timeout(170)
        rect = canvas.bounding_box()
        print(w, h, rect, errors, flush=True)
        assert rect and rect['width'] >= 235 and rect['height'] >= 120
        assert rect['y'] + rect['height'] <= h + 1
        assert p.evaluate('document.documentElement.scrollWidth <= innerWidth')
        assert p.locator('#problem').evaluate('el=>el.scrollWidth<=el.clientWidth+1')
    layout(390,844)
    r = canvas.bounding_box()
    p.touchscreen.tap(r['x'] + 70, r['y'] + 45)
    assert p.locator('[data-pad=undo]').is_enabled()
    pad('undo')
    pad('redo')
    pad('more')
    p.locator('.dp-width input').press('ArrowRight')
    p.locator('.dp-more select').select_option('lines')
    pad('more')
    pad('memo')
    p.locator('.dp-memo textarea').fill('x = 3')
    pad('memo')
    for w,h in [(320,640),(820,1180),(1180,820),(1366,768),(740,390)]:
        layout(w,h)
        assert canvas.evaluate("c=>c.getContext('2d').getImageData(0,0,c.width,c.height).data.some(v=>v)")
    p.locator('#divider').press('ArrowRight')
    assert p.locator('#divider').get_attribute('aria-valuenow') == '50'
    p.locator('#swapSides').click()
    p.locator('[data-pane=ink]').click()
    assert not p.locator('#problem').is_visible()
    p.locator('[data-pane=task]').click()
    assert not canvas.is_visible()
    p.locator('[data-pane=both]').click()
    p.locator('[data-desk=go-1]').click()
    assert p.locator('[data-pad=undo]').is_disabled()
    p.locator('[data-desk=go-0]').click()
    assert p.locator('.dp-memo textarea').input_value() == 'x = 3'
    assert p.locator('[data-pad=undo]').is_enabled()
    p.locator('#response').fill('0')
    p.locator('#response').press('Enter')
    p.locator('#result').wait_for()
    assert p.locator('[data-pad=undo]').is_enabled()
    assert not errors, errors
    browser.close()
