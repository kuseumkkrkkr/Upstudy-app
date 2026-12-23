"""Export the two catalogs and resolve links to numbered wireframe pages."""
import json
import os
from pathlib import Path
import re
import subprocess
import sys
from playwright.sync_api import sync_playwright

base = Path(sys.argv[1]).resolve()
out = base / 'ui'
url = sys.argv[2].rstrip('/') + '/'
assert url.startswith('http://127.0.0.1:')
index = out / 'index.html'
html = index.read_text()
assert 'const wirePages={}' in html and 'base64,' not in html
assert set(p.name for p in out.iterdir()) == {'index.html', '_headers'}
errors = []


def catalog(page, filename, ids):
    path = out / filename
    page.pdf(path=str(path), print_background=True, prefer_css_page_size=True)
    text = subprocess.check_output(['pdftotext', '-layout', path, '-'], text=True)
    sheets = text.split('\f')
    result = {}
    for number, key in enumerate(ids, 1):
        matches = [i for i, sheet in enumerate(sheets, 1)
                   if re.search(r'\b%03d\b' % number, sheet)]
        assert matches, (filename, key)
        result[key] = matches[0]
    return result


with sync_playwright() as runtime:
    browser = runtime.chromium.launch(executable_path=os.getenv('CHROMIUM'))
    page = browser.new_page(viewport={'width':1440, 'height':960})
    page.set_default_timeout(120000)
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.goto(url)
    ids = page.evaluate('ids')
    assert page.evaluate('Object.keys(shots).length===0')
    pages = catalog(page, 'wireframes.pdf', ids)
    index.write_text(html.replace('const wirePages={}', 'const wirePages='+json.dumps(pages)))
    page.goto(url+'ui/?m=1')
    assert ids == page.evaluate('ids')
    assert page.evaluate('publicEdition && Object.keys(shots).length===0')
    assert page.locator('article').count() == len(ids)
    catalog(page, 'AIFlow-UI.pdf', ids)
    assert not errors, errors
    browser.close()
