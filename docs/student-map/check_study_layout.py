"""Open all questions via the local Worker in four browser sizes. No network fanout to Cloudflare."""
import sys
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright

assert urlsplit(sys.argv[1]).hostname=='127.0.0.1'
inspect="""async course=>{
  const failures=[]
  let scroll=0,count=0
  for(const step of course.modules){
    await openStudy('study/'+course.id+'/'+step.id)
    const root=()=>dialog.querySelector('.studyPanel')
    for(let i=0;i<step.problem_ids.length;i++){
      root().querySelector('[data-study=q'+i+']').click()
      const panel=root(), choices=[...panel.querySelectorAll('.choiceSet button')]
      const canvas=dialog.querySelector('canvas')
      count++
      if(choices.length!==5 || !panel.querySelector('.questionPrompt').textContent.trim() ||
         panel.scrollWidth>panel.clientWidth+1 || !canvas || canvas.clientHeight<120 ||
         choices.some(b=>b.clientWidth<44||b.clientHeight<44||b.scrollWidth>b.clientWidth+1))
        failures.push([course.id,step.id,i,panel.scrollWidth,panel.clientWidth])
      const next=panel.querySelector('[data-study=next]')
      if(next.getBoundingClientRect().bottom>panel.getBoundingClientRect().bottom+1)scroll++
    }
  }
  return {failures,count,scroll}
}"""
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    p=b.new_page(viewport={'width':390,'height':844})
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.goto(sys.argv[1]+'#study',timeout=90000)
    p.locator('[data-unit]').first.wait_for()
    courses=p.evaluate("async()=> (await (await fetch('/backend/study/courses')).json()).items")
    for mode,w,h in [('mobile',390,844),('tablet',820,1180),('landscape',1180,820),('pc',1440,960)]:
        p.set_viewport_size(dict(width=w,height=h))
        p.evaluate('m=>selectDevice(m)',mode)
        count=scroll=0
        issues=[]
        for c in courses:
            row=p.evaluate(inspect,c)
            issues+=row['failures']
            count+=row['count']
            scroll+=row['scroll']
        print(mode,count,'scroll to action',scroll,'issues',len(issues),issues[:3],flush=True)
        errors+=issues
        assert count==654
    b.close()
    assert not errors, errors[:5]
