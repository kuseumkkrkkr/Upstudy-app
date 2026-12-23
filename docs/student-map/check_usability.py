"""Record initial layout evidence, not heuristic scores. Run on a built map or public URL."""
import json
from pathlib import Path
import sys
from check_devices import MODES, serve, sync_playwright, device_url

INSPECT = """start=>arr.slice(start,start+20).map(s=>{
  show(s.k)
  const pro=dialog.querySelector('.prototype'),body=pro.querySelector('.live')||pro.querySelector('.inner')
  const visible=e=>e.getBoundingClientRect().width>0
  const nav=[...pro.querySelectorAll('.rail,.tabnav')].find(visible)
  const size=e=>{if(!e)return null;let {width,height}=e.getBoundingClientRect();return [Math.round(width),Math.round(height)]}
  const issues=[],cut=[],small=[],controls=[]
  if(dialog.dataset.current!==s.k||!dialog.open)issues.push('route')
  if([dialog,pro,body].some(e=>e.scrollWidth>e.clientWidth+2))issues.push('overflow')
  if(nav&&nav.querySelectorAll('[aria-current=page]').length!==1)issues.push('nav')
  if(!pro.querySelector('h2')?.textContent.trim())issues.push('heading')
  const selected=nav?.querySelector('[aria-current]')?.innerText.trim()
  for(const e of body.querySelectorAll('button,input,select,textarea,a')){
    if(!visible(e))continue
    const name=(e.getAttribute('aria-label')||e.labels?.[0]?.innerText||e.innerText||e.title||e.placeholder||'').trim().slice(0,40)
    if(!name)issues.push('label '+e.outerHTML.slice(0,60))
    const r=e.getBoundingClientRect()
    let bottom=innerHeight
    for(let t=e.parentElement;t;t=t.parentElement)
      if(/hidden|auto|scroll|clip/.test(getComputedStyle(t).overflowY)) bottom=Math.min(bottom,t.getBoundingClientRect().bottom)
    if(r.bottom>bottom+1){
      cut.push(name)
      if(e.classList.contains('primary')&&!e.disabled)issues.push('primary '+name)
    }
    if(e.tagName==='BUTTON'&&Math.min(r.width,r.height)<36)small.push(name)
    controls.push(name)
  }
  return {k:s.k,n:num(s.k),title:s.title,role:s.role,group:s.group,issues,cut,small,selected,controls,
    text:body.innerText,pad:size(pro.querySelector('.dp-sheet canvas')),pane:size(pro.querySelector('.inner'))}
})"""

if __name__=='__main__':
    out=Path(sys.argv[2])
    out.mkdir(parents=True,exist_ok=True)
    failures=[]
    with serve(sys.argv[1]) as url,sync_playwright() as pw:
        b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
        for mode,(w,h) in {'mobile':(390,844),**MODES}.items():
            p=b.new_page(viewport=dict(width=w,height=h),ignore_https_errors=True)
            p.on('pageerror',lambda e:failures.append(str(e)))
            p.goto(device_url(url,mode),timeout=90000)
            p.evaluate('document.fonts.ready')
            rows=[]
            for start in range(0,386,20):
                rows+=p.evaluate(INSPECT,start)
            assert len(rows)==len(set(r['k'] for r in rows))==386
            (out/(mode+'.json')).write_text(json.dumps(rows,ensure_ascii=False))
            bad=[(r['k'],r['issues']) for r in rows if r['issues']]
            print(mode,len(rows),len(bad),bad,flush=True)
            failures.extend(bad)
            for key in ['t_manual','solve','t_bookedit','taskdone','p_dashboard','t_assign','reader','read','t_course_edit','t_results','home','t_home']:
                p.evaluate('k=>show(k)',key)
                p.screenshot(path=out/(mode+'-'+key+'.png'))
            p.close()
        b.close()
    assert not failures,failures[:4]
