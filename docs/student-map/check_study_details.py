"""Exercise compact answers, local ink history, panel focus and assignment review."""
import sys
from check_devices import serve, sync_playwright


with serve(sys.argv[1]) as url, sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox'])
    page = browser.new_page(viewport={'width': 320, 'height': 680}, ignore_https_errors=True)
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.set_default_timeout(15000)
    page.goto(url + '?device=mobile#solve', timeout=90000)
    dialog = page.locator('dialog[open]')
    choices = dialog.locator('.choiceSet button')
    canvas = dialog.locator('canvas')

    def pad(name):
        return dialog.locator(f'[data-pad="{name}"]')

    def ink():
        return canvas.evaluate("c=>c.getContext('2d').getImageData(0,0,c.width,c.height).data.some(x=>x)")

    def visible_above_paper(button):
        assert button.evaluate("""e=>e.getBoundingClientRect().bottom <=
            e.closest('.workplane').querySelector('.inkDivider').getBoundingClientRect().top""")

    assert choices.count() == 5
    assert choices.evaluate_all("""bs=>new Set(bs.map(b=>b.offsetTop)).size===1 &&
        bs.every(b=>b.clientWidth>=44 && b.scrollWidth<=b.clientWidth)""")
    choices.first.click()
    assert '부호' in dialog.locator('.live output').inner_text()
    choices.nth(2).click()
    assert '방향' in dialog.locator('.live output').inner_text()
    choices.nth(1).click()
    assert '정답' in dialog.locator('.live output').inner_text()
    visible_above_paper(dialog.locator('.live .primary'))
    canvas.click()
    page.keyboard.press('Control+z')
    assert not ink()
    page.keyboard.press('Control+Shift+z')
    assert ink()
    pad('undo').click()
    pad('redo').click()
    assert ink()
    pad('more').click()
    pad('clear').click()
    assert not ink()
    page.keyboard.press('Escape')
    assert dialog.is_visible() and not dialog.locator('.dp-more').is_visible()
    pad('undo').click()
    assert ink()
    canvas.click(position={'x': 30, 'y': 40})
    assert pad('redo').is_disabled()
    pad('memo').click()
    dialog.locator('.dp-memo textarea').fill('부호 확인')
    page.keyboard.press('Escape')
    assert pad('memo').evaluate("b=>b.classList.contains('hasNote')")
    page.set_viewport_size({'width': 1180, 'height': 820})
    page.evaluate("selectDevice('landscape')")
    dialog.locator('.workFlip').click()
    dialog.locator('.live .primary').click()
    assert canvas.bounding_box()['x'] < 10 and not ink()
    assert pad('undo').is_disabled() and pad('redo').is_disabled()
    assert not pad('memo').evaluate("b=>b.classList.contains('hasNote')")
    page.set_viewport_size({'width': 320, 'height': 680})
    page.evaluate("selectDevice('mobile');show('review')")
    dialog.locator('[data-demo=inbox]').click()
    dialog.locator('[data-act=resume]').click()
    assert dialog.locator('.answerReview button').count() == 3
    visible_above_paper(dialog.locator('[data-act=submit]'))
    dialog.locator('[data-act=go2]').click()
    assert '두 점' in dialog.locator('.reviewPrompt').inner_text()
    assert dialog.locator('[data-act=go2]').get_attribute('aria-current') == 'step'
    visible_above_paper(dialog.locator('[data-act=submit]'))
    dialog.locator('[data-act=submit]').click()
    assert '2개 정답' in dialog.locator('.trial').inner_text()
    assert not errors, errors
    print('PASS compact choices, feedback, redo, memo, side preference, answer review')
    browser.close()
