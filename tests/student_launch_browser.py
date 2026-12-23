"""Run only on an isolated Pages preview with a disposable, signed-in student."""
import json
import os
import re
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright


def exercise(page, origin, token, pack):
    if not re.fullmatch(r'https://[a-f0-9]{8}\.math-flow-classroom-641469e\.pages\.dev', origin):
        raise ValueError('This test writes progress and requires an isolated preview URL')
    errors = []
    page.set_default_timeout(90000)
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(origin + '/lab/?focus=1&today=1&resume=1')
    assert page.url.startswith(origin+'/lab/')
    page.evaluate('(s)=>localStorage.setItem("flutter.auth.jwt",JSON.stringify(s))',token)
    page.reload()
    button = page.locator('[data-desk=shuffle]')
    button.wait_for()
    initial = page.evaluate('api("/student/drills")')
    saved = page.evaluate('JSON.stringify(current().work)')
    assert initial['remaining'] > 0
    assert page.locator('[data-desk=promotion]').count() == (initial['plan']=='개인')
    button.click()
    indices = []
    for i in range(3):
        page.locator('#deskBar').get_by_text(f'섞어 풀기 {i+1} / 3').wait_for()
        field = page.locator('#response')
        field.wait_for()
        n = int(page.locator('form').get_attribute('data-q'))
        assert n not in indices
        indices.append(n)
        value = page.evaluate('i=>manuscript(topic.key,3)[i].value', n)
        field.fill(str(value))
        page.locator('form button').click()
        page.locator('#result.success').wait_for()
        if i<2:
            page.locator('[data-desk=advance]').click()
    page.get_by_text('세 문제 완료').click()
    button.wait_for()
    assert page.evaluate('api("/student/drills")')['remaining']==initial['remaining']-1
    assert page.evaluate('JSON.stringify(current().work)') == saved
    print('Drill quota and workbook isolation passed', flush=True)

    # Select a fresh preview course. Existing grades must not be reset for QA.
    unit = None
    for course in pack['courses'][25:32]:
        candidate = course['id']
        status = page.evaluate('id=>api("/courses/v2/runtime/state/"+id)',candidate)
        if not status['completed_modules']:
            unit = candidate
            break
    assert unit, 'Need a fresh preview learner'
    for kind in ['textbook','problem_book']:
        book = page.evaluate('key=>api("/catalog/"+key)',kind+':'+unit)
        assert book['payload']['course_id']==unit
        assert len(book['payload']['chapters' if kind=='textbook' else 'items']) == (2 if kind=='textbook' else 6)
    print('Textbook and workbook catalog passed', flush=True)
    answers = {q['quest_id']:q['payload']['data']['choice_answer_index'] for q in pack['problems']}
    page.goto(origin+'/lab/?course='+unit)
    for stage in range(2):
        page.locator('[data-do=start]').click()
        for i in range(3):
            page.locator('[data-do=choose]').first.wait_for()
            key = page.evaluate('exam.items[exam.i].header.quest_id')
            assert page.evaluate('!("choice_answer_index" in exam.items[exam.i].data)')
            page.locator('[data-do=choose]').nth(answers[key]).click()
            page.locator('[data-do=grade]').click()
            if i<2:
                page.locator('[data-do=next]').click()
        page.get_by_text('진도 확인',exact=True).click()
    page.get_by_text('코스 완료',exact=True).wait_for()
    page.reload()
    page.get_by_text('코스 완료',exact=True).wait_for()
    assert not errors, errors
    print('Both server-graded stages and progress reload passed',flush=True)


if __name__=='__main__':
    with sync_playwright() as runtime:
        browser=runtime.chromium.launch(executable_path=os.getenv('CHROMIUM'), timeout=120000)
        exercise(browser.new_page(viewport={'width':390,'height':820}), sys.argv[1],
                 os.environ['AIFLOW_PREVIEW_TOKEN'], json.loads(Path(sys.argv[2]).read_text()))
        browser.close()
