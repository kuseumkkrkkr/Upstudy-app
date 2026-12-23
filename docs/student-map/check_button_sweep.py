"""Trace initial enabled buttons on the local prototype. A DOM change alone does not prove success."""
import json
from pathlib import Path
import sys

from check_devices import serve, sync_playwright

BATCH = """async start=>{
    let log=[]
    for(const s of arr.slice(start,start+6)){
     const bs=()=>[...dialog.querySelectorAll('.live button')].filter(e=>!e.disabled&&!e.closest('[hidden],details:not([open])'))
     show(s.k)
     const count=bs().length
     for(let i=0;i<count;i++){
      try{
       show(s.k)
       const x=bs()[i]
       if(!x)continue
       const name=x.textContent.trim().slice(0,45)||x.getAttribute('aria-label')
       const read=()=>dialog.querySelector('.prototype')?.textContent||dialog.textContent
       const before=read(),html=dialog.innerHTML
       x.click();await Promise.resolve()
       const after=read()
       let j=0;while(j<before.length&&before[j]===after[j])j++
       log.push([s.k,name,dialog.dataset.current,dialog.open,after!==before?after.slice(Math.max(j-5,0),j+85):dialog.innerHTML!==html?'DOM':'—'])
      }catch(e){log.push([s.k,i,'ERROR',false,String(e)])}
     }
    }
    return log}"""

if __name__ == "__main__":
    directory = Path(sys.argv[1]).resolve(strict=True)
    if not (directory / 'index.html').is_file():
        raise ValueError('Expected a local prototype build directory')
    with serve(str(directory)) as url, sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox'])
        page = browser.new_page(viewport=dict(width=390, height=844))
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.on('dialog', lambda dialog: dialog.dismiss())
        page.route('**/*', lambda route: route.continue_() if route.request.url.startswith(url) else route.abort())
        page.goto(url + '?device=mobile', timeout=90000)
        page.click('#list')
        for start in range(0, page.evaluate('arr.length'), 6):
            for row in page.evaluate(BATCH, start):
                print(json.dumps(row, ensure_ascii=False))
                if row[2] == 'ERROR':
                    errors.append(row)
        browser.close()
        if errors:
            raise RuntimeError(errors)
