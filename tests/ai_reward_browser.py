"""Exercise the AppLixir sandbox and privacy boundary without real impressions."""
from pathlib import Path
from playwright.sync_api import sync_playwright

with sync_playwright() as runtime:
    browser=runtime.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    page=browser.new_page(viewport={'width':360,'height':740})
    loads=[]
    def handle(route):
        req=route.request
        if req.url=='https://example.test/':
            return route.fulfill(body='<!DOCTYPE html><body></body>',content_type='text/html')
        return route.abort()
    page.context.route('**/*',handle)
    page.goto('https://example.test/')
    page.on('console', lambda msg: loads.append(msg.text) if msg.text=='mockSDK' else None)
    sdk='src="https://cdn.applixir.com/applixir.app.v6.1.0.js">'
    source=Path('web/ai-reward.js').read_text()
    assert source.count(sdk)==1
    fake=""">console.log('mockSDK');
              window.initializeAndOpenPlayer=o=>{
                let isolated=false;
                try{parent.localStorage.getItem('private')}catch(e){isolated=true}
                if(!isolated || o.userId.length!==32 || o.apiKey!=='fixture-key')
                  return o.adErrorCallbackFn();
                o.adStatusCallbackFn({type:'complete'});
              };
            """
    page.add_script_tag(content=source.replace(sdk,fake))
    for decision in ['취소','광고 보기']:
        page.evaluate("""()=>{window.done=undefined; window.aiFlowReward('fixture-key','a'.repeat(32)).then(x=>window.done=x)}""")
        assert not loads
        page.get_by_role('button',name=decision).click()
        page.wait_for_function("window.done!==undefined",timeout=15000)
        assert page.evaluate('window.done')==(decision=='광고 보기')
    assert len(loads)==1
    assert page.locator('dialog').count()==0
    print('PASS consent, isolated SDK and no ad request on cancel')
    browser.close()
