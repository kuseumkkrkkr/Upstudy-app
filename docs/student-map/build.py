"""Compile the private review board. No student data is needed for a clean build."""
import json,re,sys,subprocess
from pathlib import Path
base=Path(__file__).resolve().parent
root=base.parents[1]
out=Path(sys.argv[1]).resolve()
out.mkdir(exist_ok=True,parents=True)
screens={}
for line in (base/'screens.txt').read_text().splitlines():
 if line.startswith('#'):
  group=line[1:]
 elif line.strip():
  key,title,route,actions=line.strip().split('|')
  assert key not in screens
  screens[key]=dict(id=key,title=title,route=route,group=group,actions=actions.split())
for screen in screens.values():
 for action in screen['actions']:
  if '>' in action:assert action.split('>')[1] in screens,action
files=[]
for f in subprocess.check_output(['git','ls-files','lib','lab'],cwd=root,text=True).splitlines():
 if not f.endswith(('.dart','.js')):continue
 src=(root/f).read_text(errors='replace')
 for n,l in enumerate(src.splitlines(),1):
  event=re.search(r'\b(onPressed|onTap|onLongPress|onDoubleTap|onSubmitted|onSelected|onChanged|onFieldSubmitted)\s*:',l)
  if not event and f.endswith('.js'):event=re.search(r"\b(btn|onclick|data-do|data-desk|addEventListener)\b",l)
  if event and not l.strip().startswith('//'):files.append([f,n,event[1]])
def dump(o):return json.dumps(o,ensure_ascii=False,separators=(',',':')).replace('</','<\\/')
html=(base/'board.html').read_text().replace('/*SCREENS*/',dump(screens)).replace('/*FILES*/',dump(files))
print(len(screens),len(files),len(set(f for f,n,k in files)))
shots={}
public='--public' in sys.argv
if len(sys.argv)>2 and not public:
 import base64,io
 from PIL import Image
 sources=json.loads(Path(sys.argv[2]).read_text())
 for k,path in sources.items():
  assert k in screens,k
  im=Image.open(path).convert('RGB')
  f=io.BytesIO()
  im.save(f,format='WEBP',quality=89)
  shots[k]='data:image/webp;base64,'+base64.b64encode(f.getvalue()).decode()
(out/'index.html').write_text(html.replace('/*SHOTS*/',dump(shots)))
print(len(shots),'comparisons')

ui=out/'ui'
ui.mkdir(exist_ok=True)
gallery=(base/'gallery.html').read_text()
for token,value in [('STYLE',(base/'ui.css').read_text()),('VIEWS',(base/'views.js').read_text()),('SCREENS',dump(screens)),('SHOTS',dump(shots))]:
 gallery=gallery.replace('/*'+token+'*/',value)
gallery=gallery.replace('/*PUBLIC*/',dump(public)).replace('/*PAGES*/','{}')
if public:
 gallery=gallery.replace('href="../"','href="wireframes.pdf"')
 assert all(t not in gallery for t in ['base64,','github.com','/workspace/','chatgpt.site','fetch('])
 (ui/'_headers').write_text('/*\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: no-referrer\n  X-Robots-Tag: noindex\n')
(ui/'index.html').write_text(gallery)
