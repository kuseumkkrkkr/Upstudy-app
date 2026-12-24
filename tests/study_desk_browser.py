"""Run with python3 tests/study_desk_browser.py <lab URL>. No accounts or backend writes."""
import os
import sys
from playwright.sync_api import sync_playwright


def exercise(page, url):
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.set_default_timeout(60000)
    page.goto(url.rstrip("/") + "/?focus=1&today=1&resume=1")

    def tap(name):
        page.locator(f'[data-desk="{name}"]').click()

    def fits(selector):
        return page.locator(selector).evaluate(
            "e => {const r=e.getBoundingClientRect();return r.top>=0 && r.bottom<=innerHeight+1}"
        )

    tap("resume")
    assert fits("form button"), "answer button hidden below viewport"
    tap("hint")
    assert page.locator("#clue").evaluate(
        "e=>e.getBoundingClientRect().bottom <= document.querySelector('form').getBoundingClientRect().top"
    )
    page.locator("[data-pad=memo]").click()
    page.fill("#paper textarea", "대입")
    page.locator("[data-pad=memo]").click()
    page.fill("#response", "4")
    ink = page.locator("#paper canvas")
    ink.scroll_into_view_if_needed()
    box = ink.bounding_box()
    page.mouse.move(box["x"] + 5, box["y"] + 5)
    page.mouse.down()
    page.mouse.move(box["x"] + 42, box["y"] + 42, steps=6)
    page.mouse.up()
    tap("view-0")
    tap("back")
    assert page.input_value("#paper textarea") == "대입"
    assert page.input_value("#response") == "4"
    has_ink = 'e => e.getContext("2d").getImageData(0,0,e.width,e.height).data.some(v=>v)'
    assert ink.evaluate(has_ink)
    page.click("[data-pad=undo]")
    assert not ink.evaluate(has_ink)
    page.click("form button")
    assert "다시 풀어" in page.inner_text("#result")
    tap("today")
    tap("retry")
    page.fill("#response", "12")
    page.click("form button")
    assert "정답이에요" in page.inner_text("#result")
    tap("today")
    assert "2번 이어 풀기" in page.inner_text("#daily")
    tap("resume")
    assert not page.input_value("#paper textarea")
    tap("view-1")
    tap("back")
    tap("pick")
    assert page.locator("#deskMatches button").count() == 109
    page.fill("#unitSearch", "수능 심화")
    page.locator("#deskMatches button").first.click()
    for width in [320, 390, 820, 1024, 1366]:
        page.set_viewport_size({"width": width, "height": 780})
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), width
    assert not errors, errors


if __name__ == "__main__":
    with sync_playwright() as runtime:
        browser = runtime.chromium.launch(executable_path=os.getenv("CHROMIUM"))
        exercise(browser.new_page(viewport={"width": 360, "height": 620}), sys.argv[1])
        browser.close()
        print("Study desk passed")
