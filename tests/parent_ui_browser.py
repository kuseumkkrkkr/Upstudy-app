"""Check the production parent shell against synthetic D1 response projections."""
import functools
import http.server
import secrets
import threading
import unittest
import uuid
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1] / 'deploy/cloudflare'


class ParentUI(unittest.TestCase):
    def test_role_views(self):
        server = http.server.ThreadingHTTPServer(
            ('127.0.0.1', 0), functools.partial(http.server.SimpleHTTPRequestHandler, directory=ROOT))
        self.addCleanup(server.server_close)
        self.addCleanup(server.shutdown)
        threading.Thread(target=server.serve_forever, daemon=True).start()
        ids = [str(uuid.uuid4()) for _ in range(2)]
        code = 'aifp_' + secrets.token_urlsafe(32)
        mode = 'ok'
        errors = []
        calls = []

        def api(route):
            req = route.request
            self.assertEqual(req.method, 'GET')
            self.assertEqual(req.headers['authorization'], 'Bearer ' + code)
            self.assertNotIn(code, req.url)
            calls.append(req.url)
            if req.url.endswith('/children'):
                if mode == 'expired':
                    return route.fulfill(status=401, json={})
                rows = [{'id': ident, 'number': i + 1} for i, ident in enumerate(ids)]
                return route.fulfill(json={'children': [] if mode == 'empty' else rows})
            if mode in ('revoked', 'network'):
                return route.fulfill(status=404 if mode == 'revoked' else 503, json={})
            first = req.url.endswith(ids[0])
            tasks = [
                {'title': '과제 2', 'due': '2027-05-03', 'submitted': False},
                {'title': '과제 1', 'due': '2027-05-01', 'submitted': False},
                {'title': '<img src=x> 긴 과제명 ' + 'x' * 90, 'due': None, 'submitted': True},
            ] if first else []
            return route.fulfill(json={
                'number': 2 if mode == 'mismatch' or not first else 1,
                'name': 'NEVER_RENDER_NAME', 'assignments': tasks,
                'courses': [{'title': '이차함수', 'completed': 2}] if first else [],
            })

        with sync_playwright() as pw:
            b = pw.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox'])
            p = b.new_page(viewport={'width':320,'height':680})
            p.set_default_timeout(5000)
            p.on('pageerror', lambda e: errors.append(str(e)))
            p.route('**/backend/**', api)
            p.clock.install()
            p.goto(f'http://127.0.0.1:{server.server_port}/parent/')

            def submit(value=code):
                p.fill('#credential',value)
                p.click('#access button')
                self.assertEqual(p.input_value('#credential'),'')
                self.assertNotIn(code, p.url)
                self.assertTrue(p.evaluate('!localStorage.length && !sessionStorage.length'))

            def width_check():
                self.assertTrue(p.evaluate('document.documentElement.scrollWidth<=innerWidth'))
                self.assertTrue(p.evaluate("""[...document.querySelectorAll('input,select,button')]
                    .every(el=>!el.offsetWidth||el.offsetHeight>=44)"""))
            width_check()
            submit('short')
            self.assertFalse(calls)
            mode = 'expired'
            submit()
            p.get_by_text('유효하지',exact=False).wait_for()
            mode = 'empty'
            submit()
            p.get_by_text('연결된 자녀가 없습니다.',exact=False).wait_for()
            mode = 'ok'
            submit()
            p.wait_for_selector('#detail')
            self.assertNotIn('NEVER_RENDER_NAME',p.inner_text('body'))
            self.assertFalse(p.locator('#assignments img').count())
            self.assertEqual(p.inner_text('#pending'),'2건')
            self.assertEqual(p.inner_text('#sent'),'1건')
            self.assertEqual(p.inner_text('#done'),'2개')
            self.assertIn('과제 1',p.locator('#outstanding li').first.inner_text())
            for width,height in [(320,680),(390,844),(820,1180),(1180,820),(1440,960)]:
                p.set_viewport_size({'width':width,'height':height})
                width_check()
            p.select_option('#children',value=ids[1])
            p.wait_for_selector('#detail')
            self.assertNotIn('이차함수',p.inner_text('body'))
            self.assertEqual(p.inner_text('#pending'),'0건')
            mode = 'network'
            p.select_option('#children',value=ids[0])
            p.get_by_text('새로고침을 눌러',exact=False).wait_for()
            self.assertTrue(p.is_hidden('#detail'))
            mode='ok'
            p.click('#refresh')
            p.wait_for_selector('#detail')
            mode='revoked'
            p.clock.fast_forward(61000)
            p.wait_for_selector('#access')
            self.assertNotIn('이차함수', p.content())
            self.assertFalse(p.locator('option').count())
            mode='mismatch'
            submit()
            p.get_by_text('유효하지',exact=False).wait_for()
            self.assertTrue(p.is_hidden('#detail'))
            mode='ok'
            submit()
            p.wait_for_selector('#detail')
            p.click('#logout')
            self.assertTrue(p.is_visible('#access'))
            self.assertFalse(p.locator('option').count())
            self.assertNotIn('이차함수', p.content())
            self.assertFalse(errors, errors)
            b.close()


if __name__ == '__main__':
    unittest.main()
