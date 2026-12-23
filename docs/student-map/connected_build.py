"""Add server-graded coursework and the restricted D1 preview gateway to the gallery."""
import base64
import hashlib
import json
import shutil
import subprocess
import tempfile
from pathlib import Path


def build(here, root, out):
    lab = root / 'lab/pack.mjs'
    # Place the seed outside every asset directory. Only the server bundle has keys.
    with tempfile.TemporaryDirectory() as directory:
        seed = Path(directory) / 'pack.json'
        subprocess.run(['node',lab,'seed',seed], check=True)
        data = json.loads(seed.read_text())
        data.pop('books')
        data['revision'] = hashlib.sha256(seed.read_bytes()).hexdigest()[:16]
        seed.write_text(json.dumps(data,ensure_ascii=False))
        subprocess.run(['esbuild',here/'study_worker.mjs','--bundle','--format=esm',
                        '--target=es2022','--minify','--alias:study-pack='+str(seed),
                        '--outfile='+str(out/'_worker.js')],check=True)
    subprocess.run(['node',lab,out/'lab'],check=True)
    reader = out/'lab/index.html'
    reader.write_text(reader.read_text().replace('<html lang="ko">','<html lang="ko" data-study-preview>',1))
    for f in ['study.js','preview_access.js']:
        shutil.copyfile(here/f, out/f)
    (out/'_routes.json').write_text(json.dumps({'version':1,'include':['/backend/*'],'exclude':[]}))

def protect(out, html):
    sources = []
    for page in (html, (out/'lab/index.html').read_text()):
        script = page.split('<script>', 1)[1].rsplit('</script>', 1)[0]
        digest = base64.b64encode(hashlib.sha256(script.encode()).digest()).decode()
        sources.append("'sha256-" + digest + "'")
    with (out/'_headers').open('a') as headers:
        headers.write("  Content-Security-Policy: default-src 'self'; script-src 'self' " +
                      " ".join(sources) + "; style-src 'self' 'unsafe-inline'; img-src 'self' data:; "
                      "connect-src 'self'; frame-ancestors 'self'; base-uri 'self'; form-action 'self'\n")
