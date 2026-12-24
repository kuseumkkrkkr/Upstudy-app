"""Compile a public, self-contained map without accounts, screenshots or server data."""
import collections
import json
from pathlib import Path
import re
import subprocess
import sys

here = Path(__file__).resolve().parent
root = here.parents[1]
out = Path(sys.argv[1]).resolve()
out.mkdir(exist_ok=True, parents=True)
data = {}
for name, role in [('screens','학생'), ('extra','학생'), ('teacher','교사'), ('parent','학부모')]:
    for line in (here / (name+'.txt')).read_text().splitlines():
        if line.startswith('#'):
            group = line[1:].removeprefix(role+' · ').strip()
        elif line.strip():
            k, title, path, actions = line.split('|')
            assert k not in data and re.fullmatch('[a-zA-Z0-9_-]+', k), k
            data[k] = dict(k=k,role=role,group=group,title=title,path=path,actions=actions.split())
for line in (here/'current.txt').read_text().splitlines():
    if not line.strip() or line.startswith('#'): continue
    key,title,route,items=line.split('|')
    data[key].update(title=title,path=route,actions=items.split())
contexts={}
for path in sorted(here.glob('*_detail.json')):
    rows=json.loads(path.read_text())
    assert not contexts.keys() & rows.keys(), path
    contexts.update(rows)
assert data.keys()==contexts.keys(), data.keys() ^ contexts.keys()
for key,row in contexts.items():
    assert len(row)==2 and all(isinstance(x,str) and x.strip() for x in row),key
    data[key]['context']=row
for s in data.values():
    for action in s['actions']:
        if '>' in action:
            assert action.split('>')[-1] in data, (s['k'], action)
notes=json.loads((here/'observations.json').read_text())
for key in notes: assert key in data, key
# Count only declarations. Multiple callbacks may implement a single control.
counts=collections.Counter()
for scope,role in [('lib','학생'),('lab','학생'),('s11_teacher/lib','교사'),('deploy/cloudflare/parent','학부모')]:
    files=subprocess.check_output(['git','ls-files',scope],cwd=root,text=True).splitlines()
    for f in files:
        if not f.endswith(('.dart','.js','.html')): continue
        pattern=r'\b(onTap|onPressed|onLongPress|onDoubleTap|onSelected|onChanged|onSubmitted|onFieldSubmitted)\s*:' if f.endswith('.dart') else r'\b(?:onclick|addEventListener|onchange|onsubmit|data-do|data-desk|btn\()'
        for line in (root/f).read_text(errors="replace").splitlines():
            if not line.lstrip().startswith('//'): counts[role]+=len(re.findall(pattern,line))
def dump(obj):
    return json.dumps(obj,ensure_ascii=False,separators=(',',':')).replace('</','<\\/')
html=(here/'app_map.html').read_text().replace('/*DEMO*/',(here/'demo.js').read_text())
icons=(here/'views.js').read_text().split('const div=')[0]
html=html.replace('/*ICONS*/',icons)
# Dashboard and outcome screens reuse handlers and state from earlier modules.
modules = ['assessment','catalog','entry','teacher','tools','community','review',
           'classroom','dashboard','outcomes']
sources = [here/'interactive.js', *(here/(name+'_interact.js') for name in modules)]
assert set(sources[1:]) == set(here.glob('*_interact.js'))
sources.append(here/'parent_flow.js')
html=html.replace('/*LIVE*/','\n;\n'.join(path.read_text() for path in sources))
for token,suffix in [('STYLE','css'),('DEVICE','js')]:
    names=(['interactive'] if suffix=='css' else [])+['deskpad','deskwork','devices','writing']
    html=html.replace('/*'+token+'*/','\n'.join(((root/'lab' if name=='deskpad' else here)/(name+'.'+suffix)).read_text() for name in names))
for key,value in [('SCREENS',data),('NOTES',notes),('COUNTS',counts)]:
    html=html.replace('/*'+key+'*/',dump(value))
assert not any(term in html for term in ['data:image','/workspace/','@example','runtime.fixture','fetch('])
(out/'_headers').write_text('/*\n  X-Robots-Tag: noindex\n  Referrer-Policy: no-referrer\n  X-Content-Type-Options: nosniff\n')
if '--connected' in sys.argv:
    from connected_build import build, protect
    build(here,root,out)
    html=html.replace('</style>',(here/'study.css').read_text()+'</style>',1)
    html=html.replace('<script>', '<script src="/preview_access.js"></script><script src="/study.js"></script><script>',1)
    html=html.replace('<div class="shortcuts">','<div class="shortcuts"><a class="studyStart" href="#study">전 단원 학습</a><a class="qaStart" href="#connect">검토 계정 조회</a>',1)
    protect(out, html)
(out/'index.html').write_text(html)
print(collections.Counter(s['role'] for s in data.values()),counts)
