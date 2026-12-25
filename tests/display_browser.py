"""Only synthetic banner assets. No publisher requests or real impressions."""
import json
from pathlib import Path
from tempfile import TemporaryDirectory
from subprocess import check_output
from playwright.sync_api import sync_playwright
import sys

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from scripts.build_web import package_display

origin = 'https://math-flow.pages.dev'
assets = 'https://assets.example.org'
roles = dict(student='lab', teacher='teacher', parent='parent')


def verify():
    with TemporaryDirectory() as temp, sync_playwright() as pw:
        config, site = Path(temp), Path(temp) / 'site'
        for name in ['worker.mjs', 'display.js']:
            (config / name).write_bytes((ROOT / 'deploy/cloudflare' / name).read_bytes())
        units = {}
        for role, folder in roles.items():
            (site / folder).mkdir(parents=True)
            (site / folder / 'index.html').write_text(
                '<!doctype html><title>fixture</title><body style="margin:0">'
                f'<aiflow-display audience="{role}"></aiflow-display>')
            for size in ('320x50', '728x90'):
                width, height = size.split('x')
                units[role + '/' + size] = dict(
                    iframePermission=True, nonPersonalized=True, educationAllowlist=True,
                    minorSafe=True, noBehavioralTracking=True,
                    expires='2099-01-01', hosts=[assets],
                    tag=f'<img width="{width}" height="{height}" src="{assets}/test.svg">')
        (config / 'display.json').write_text(json.dumps(units))
        package_display(config, site)
        (site / '_worker.js').rename(site / 'worker.mjs')
        response = check_output(['node', '--input-type=module', '-e', """
          import w from './worker.mjs';
          const results={};
          for (const key of JSON.parse(process.argv[1])) {
            const u = '/backend/display/' + key;
            const req=new Request('https://math-flow.pages.dev'+u,{headers:{'sec-fetch-dest':'iframe','sec-fetch-site':'same-origin'}});
            const resp=await w.fetch(req,{API_MODE:'d1-production',ADSTERRA_STATUS:'approved'});
            results[u]={headers:Object.fromEntries(resp.headers),body:await resp.text(),status:resp.status};
          }
          console.log(JSON.stringify(results));
        """, json.dumps(list(units))], cwd=site)
        responses = json.loads(response)
        browser = pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
        page = browser.new_page()
        page.context.add_cookies([dict(name="marker",value="isolated",url=assets)])
        unexpected = []
        loaded = []

        def route(r):
            url = r.request.url
            if url == assets + '/test.svg':
                assert 'referer' not in r.request.headers
                assert 'cookie' not in r.request.all_headers()
                return r.fulfill(content_type='image/svg+xml',body='<svg xmlns="http://www.w3.org/2000/svg"/>')
            path = url.removeprefix(origin)
            if path in responses:
                assert 'referer' not in r.request.headers
                loaded.append(path)
                return r.fulfill(**responses[path])
            if path in ['/display.js'] + ['/' + f + '/index.html' for f in roles.values()]:
                return r.fulfill(path=site / path[1:])
            unexpected.append(url)
            return r.abort()
        page.route('**/*',route)
        for role, folder in roles.items():
            page.set_viewport_size(dict(width=360,height=740))
            page.goto(origin + '/' + folder + '/index.html')
            slot = page.locator('aiflow-display')
            for width, size in [(360,'320x50'),(1100,'728x90')]:
                page.set_viewport_size(dict(width=width,height=740))
                page.wait_for_selector(f'[data-size="{size}"] iframe',timeout=5000)
                assert loaded[-1]=='/backend/display/'+role+'/'+size
                assert page.locator('iframe').count()==1
                assert page.locator('iframe').get_attribute('credentialless') == ''
                assert page.evaluate("document.querySelector('iframe').contentDocument===null")
            page.set_viewport_size(dict(width=310,height=600))
            page.wait_for_selector('iframe',state='detached',timeout=3000)
            slot.evaluate('el=>el.remove()')
        page.set_viewport_size(dict(width=900,height=740))
        page.add_init_script("Object.defineProperty(navigator, 'globalPrivacyControl', {value: true});")
        for folder in roles.values():
            page.goto(origin + '/' + folder + '/index.html')
            assert not page.evaluate("!!customElements.get('aiflow-display')")
            assert page.locator('iframe').count()==0
        assert not unexpected and len(loaded)==6, (unexpected,loaded)
        browser.close()
        print('PASS isolated display, no referrer, one responsive unit per role, narrow screens hidden')


if __name__ == '__main__':
    verify()
