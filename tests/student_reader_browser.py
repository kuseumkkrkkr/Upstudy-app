"""Browser check on a clean guest profile. Uses no account or API writes."""
import os
import sys
from playwright.sync_api import sync_playwright


def exercise(page, url):
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.set_default_timeout(90000)
    base = url.rstrip('/')+'/'
    page.goto(base+'?unit=lab-v1-quad&view=workbook')
    # A same-origin host mirrors the Flutter catalog's embedded reader.
    page.set_content('<iframe style="border:0;position:fixed;inset:0;width:100%;height:100%"></iframe>')
    frame = page.frame_locator('iframe')

    def open_view(params):
        page.locator('iframe').evaluate('(f,url)=>{f.src=url}',base+'?'+params)

    def action(name):
        frame.locator(f'[data-desk="{name}"]').first.click()

    def answer(value, correct=False):
        frame.locator('#response').fill(str(value))
        frame.locator('#response').press('Enter')
        frame.locator('#result.success' if correct else '#result.retry').wait_for()

    open_view('unit=lab-v1-quad&reader=1&view=explore')
    frame.locator('#plot').wait_for()
    assert frame.locator('.heading').first.evaluate(
        'e=>getComputedStyle(e).borderLeftWidth==="0px"'
    )
    for width in (320,390,820,1366):
        page.set_viewport_size({'width':width,'height':780})
        assert frame.locator('nav button:visible').count()==4
        assert frame.locator('html').evaluate('e=>e.scrollWidth <= e.clientWidth+1'),width
    page.set_viewport_size({'width':360,'height':740})
    frame.locator('nav [data-v="1"]').click()
    frame.locator('[data-do=restart]').wait_for()
    frame.locator('nav [data-v="2"]').click()
    assert not frame.locator('[data-do=print]').is_visible()
    frame.locator('.bookActions summary').click()
    frame.locator('[data-do=printAll]').wait_for()
    frame.locator('.bookActions summary').click()
    frame.locator('#item0 .openInk').click()
    answer(4)
    action('bookList')
    frame.locator('#item0 .bad').wait_for()
    frame.locator('#item1 .openInk').click()
    answer(999999)
    open_view('focus=1&review=1')
    frame.locator('#retries').wait_for()
    assert frame.locator('#retries section button').count()==2
    action('retryNext')
    answer(12,True)
    action('retryNext')
    assert frame.locator('form').get_attribute('data-q')=='1'
    action('review')
    assert frame.locator('#retries section button').count()==1
    action('retryNext')
    answer(frame.locator('body').evaluate('()=>manuscript(topic.key,3)[1].value'),True)
    frame.get_by_text('오답 복습 완료').click()
    frame.get_by_text('지금은 다시 풀 문제가 없어요.').wait_for()
    open_view('unit=lab-v1-quad&reader=1&view=workbook&single=1')
    frame.locator('#paper canvas').wait_for()
    assert frame.locator('form').get_attribute('data-q')=='2'
    action('bookList')
    frame.locator('#item0').wait_for()
    assert not errors, errors


if __name__=='__main__':
    with sync_playwright() as runtime:
        browser=runtime.chromium.launch(executable_path=os.getenv('CHROMIUM'),timeout=120000)
        exercise(browser.new_page(viewport={'width':390,'height':820}),sys.argv[1])
        browser.close()
        print('Reader tabs, handwriting entry and review queue passed')
