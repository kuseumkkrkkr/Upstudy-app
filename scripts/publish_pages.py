"""Upload a tested Pages directory. Called from pages.sh or the gated CI job."""
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import time
from urllib.error import URLError
from urllib.request import Request, urlopen

SITE = Path(__file__).resolve().parents[1] / 'build/pages'


def read(url, headers=None):
    with urlopen(Request(url, headers=headers or {}), timeout=30) as response:
        if response.url != url:
            raise ValueError('Unexpected redirect')
        return response.read()


def check_api(origin):
    if json.loads(read(origin + '/health/ready')).get('ready') is not True:
        raise SystemExit('API readiness failed')
    paths = json.loads(read(origin + '/openapi.json'))['paths']
    for path in ('/auth/login', '/auth/teacher/login'):
        if 'post' not in paths.get(path, {}):
            raise SystemExit('Missing API route ' + path)


def main(branch):
    project = os.environ.get('PAGES_PROJECT') or 'math-flow'
    account = os.environ['CLOUDFLARE_ACCOUNT_ID']
    origin = os.environ['API_ORIGIN'].rstrip('/')
    if branch not in ('main', 'develop') or not re.fullmatch('[a-z0-9][a-z0-9-]{0,56}', project):
        raise SystemExit('Invalid branch or project')
    if not re.fullmatch('[a-fA-F0-9]{32}', account) or not re.fullmatch(r'https://[a-zA-Z0-9.-]+(:[0-9]+)?', origin):
        raise SystemExit('Check Cloudflare account ID and API HTTPS origin')
    check_api(origin)
    base = f'https://api.cloudflare.com/client/v4/accounts/{account}/pages/projects/{project}'
    headers = {'Authorization': 'Bearer ' + os.environ['CLOUDFLARE_API_TOKEN']}
    config = json.loads(read(base, headers))['result']
    if config['production_branch'] != 'main' or config.get('source'):
        raise SystemExit('Expected a Direct Upload project with production branch main')
    # Bind only a public HTTPS address, keeping secrets out of the upload.
    worker = SITE / '_worker.js'
    original = worker.read_text()
    marker = 'async fetch(request, env) {'
    if original.count(marker) != 1:
        raise SystemExit('Unexpected Worker entry point')
    worker.write_text(original.replace(marker, marker + '\n    env = {...env, API_ORIGIN: ' + json.dumps(origin) + '};'))
    try:
        output = subprocess.check_output(
            ['npx', '--yes', 'wrangler@4.176.0', 'pages', 'deploy', '.', '--project-name', project,
             '--branch', branch, '--commit-dirty=true'], cwd=SITE, text=True,
            env={**os.environ, 'NO_COLOR': '1', 'CLOUDFLARE_LOAD_DEV_VARS_FROM_DOT_ENV': 'false'})
    finally:
        worker.write_text(original)
    print(output)
    urls = re.findall(r'https://[a-z0-9-]+\.[a-z0-9-]+\.pages\.dev', output)
    if not urls:
        raise SystemExit('Upload returned without a verifiable deployment URL')
    for attempt in range(10):
        try:
            for path in ('/', '/teacher/'):
                if 'base href="' + path + '"' not in read(urls[0] + path).decode():
                    raise ValueError('Unexpected app base path')
            check_api(urls[0] + '/backend')
            print('Verified', urls[0])
            return
        except (URLError, ValueError):
            if attempt == 9:
                raise
            time.sleep(3)


if __name__ == '__main__':
    main(sys.argv[1])
