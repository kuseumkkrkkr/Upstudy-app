"""Run with python3 check.py <board URL> in a Playwright environment."""
import sys,os
from playwright.sync_api import sync_playwright
with sync_playwright() as w:
 b=w.chromium.launch(executable_path=os.getenv('CHROMIUM'))
 p=b.new_page(viewport={'width':390,'height':840})
 errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.set_default_timeout(120000)
 p.goto(sys.argv[1],wait_until='domcontentloaded')
 p.get_by_role('button',name='흐름도',exact=True).click()
 count=p.locator('.sitemap [data-id]').count()
 assert count==p.evaluate('ids.length')
 p.locator('.flow [data-id=mycourse]').first.click()
 p.locator('dialog[open]').wait_for()
 p.locator('#detail .pane [data-id=course]').click()
 p.wait_for_url('**#course')
 p.locator('#close').click()
 p.locator('button[data-mode="전체"]').click()
 p.locator('#q').fill('필기 노트')
 assert p.locator('#board [data-id=pad]').count()==1
 p.locator('#q').fill('')
 for width in [320,390,820,1440]:
  p.set_viewport_size({'width':width,'height':810})
  assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
 # After testing live navigation, render every detail and validate its outgoing IDs.
 result=p.evaluate("""() => {
 let links=0,shots=0
 for(const id of ids) {
  history.replaceState(null,'','#'+id)
  show()
  const d=document.getElementById('detail')
  if(!d.open||!d.querySelector('header strong').textContent.includes(data[id].title))throw Error(id)
  if(d.querySelector('img'))shots++
  for(const a of d.querySelectorAll('button[data-id]')){
   const key=a.dataset.id
   if(!data[key])throw Error(key)
   links++
  }
 }
 return {links,shots}
 }""")
 assert not errors,errors
 print(count,result)
 b.close()
