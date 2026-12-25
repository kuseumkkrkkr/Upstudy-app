import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../deploy/cloudflare/worker.mjs';

const env = {API_ORIGIN: 'https://api.example.org'};
const url = 'https://app.example.org/backend/user/storage/note';
test('missing configuration never accepts writes', async () => {
  assert.equal((await worker.fetch(new Request(url), {})).status, 503);
  assert.equal((await worker.fetch(new Request(url), {...env, STORAGE_MODE:'r2'})).status, 503);
});
test('original storage remains the default and receives no browser cookies', async t => {
  t.mock.method(globalThis, 'fetch', async (target, init) => {
    assert.equal(String(target), env.API_ORIGIN + '/user/storage/note');
    assert.equal(init.headers.has('cookie'), false);
    return Response.json({value:'saved'});
  });
  const response = await worker.fetch(new Request(url, {headers:{cookie:'test=1'}}), env);
  assert.deepEqual(await response.json(), {value:'saved'});
  assert.match(response.headers.get('cache-control'), /no-store/);
});
test('R2 isolates verified accounts and supports get, put and delete', async t => {
  const data = new Map();
  const config = {...env, STORAGE_MODE:'r2', MATH_STORAGE:{
    put: (k,v) => data.set(k,v), delete: k => data.delete(k),
    get: k => data.has(k) ? {text: () => data.get(k)} : null
  }};
  t.mock.method(globalThis, 'fetch', async (target, init) => {
    assert.equal(target, env.API_ORIGIN + '/auth/me');
    const id = init.headers.Authorization.split(' ')[1];
    return id === 'invalid' ? new Response(null,{status:401}) : Response.json({user_id:id});
  });
  const call = (id, method='GET') => {
    const body = method === 'PUT' ? JSON.stringify({value:'노트'}) : undefined;
    const headers = {Authorization: 'Bearer ' + id};
    if (body) headers['Content-Length'] = String(Buffer.byteLength(body));
    return worker.fetch(new Request(url, {method, headers, body}), config);
  };
  assert.equal((await call('invalid','PUT')).status, 401);
  assert.equal((await call('student','PUT')).status, 200);
  assert.deepEqual(await (await call('teacher')).json(),{value:null});
  assert.deepEqual(await (await call('student')).json(),{value:'노트'});
  assert.equal((await call('student','DELETE')).status, 200);
  assert.equal(data.size,0);
});

test('D1 preview preserves the Pages prefix and differentiates liveness from readiness', async () => {
  const {default: api} = await import('../deploy/cloudflare/d1/api/worker.mjs');
  const checked = [];
  const config = {API_MODE:'d1-preview', D1_API:{fetch:request => {
    checked.push(new URL(request.url).pathname);
    return api.fetch(request,{D1_STAGE:'preview', APP_DB:{prepare:()=>({first:async()=>null})}});
  }}};
  const origin='https://app.example.org';
  assert.equal((await worker.fetch(new Request(origin + '/backend/health/live'),config)).status,200);
  const ready=await worker.fetch(new Request(origin + '/backend/health/ready'),config);
  assert.equal(ready.status,503);
  assert.equal((await ready.json()).production_ready,false);
  assert.deepEqual(checked,['/backend/health/live','/backend/health/ready']);
});

test('bound D1 receives original query, method and body, without cookies', async () => {
  const target=url+'?after=note';
  const config={API_MODE:'d1-preview',D1_API:{fetch:async request=>{
    assert.equal(request.url,target);
    assert.equal(request.method,'PUT');
    assert.deepEqual(await request.json(),{value:'기록'});
    assert.equal(request.headers.get('Authorization'),'Bearer synthetic');
    assert.equal(request.headers.has('cookie'),false);
    return Response.json({status:'ok'},{headers:{'Set-Cookie':'blocked=1','Cache-Control':'public'}});
  }}};
  const response=await worker.fetch(new Request(target,{method:'PUT',body:'{"value":"기록"}',
    headers:{'Content-Type':'application/json','Authorization':'Bearer synthetic','Cookie':'private=1'}}),config);
  assert.equal(response.status,200);
  assert.equal(response.headers.has('set-cookie'),false);
  assert.equal(response.headers.get('Cache-Control'),'private, no-store');
});

test('enabled D1 preview never falls through to FastAPI and present binding alone does not select it', async t => {
  const proxy=t.mock.method(globalThis,'fetch',async () => Response.json({via:'legacy'}));
  assert.equal((await worker.fetch(new Request(url),{...env,API_MODE:'d1-preview'})).status,503);
  assert.equal((await worker.fetch(new Request(url),{
    ...env,API_MODE:'d1-preview',D1_API:{fetch:async()=>{throw new Error('unavailable');}}
  })).status,502);
  assert.equal(proxy.mock.callCount(),0);
  const legacy=await worker.fetch(new Request(url),{...env,D1_API:{fetch:async()=>{throw new Error('must not call');}}});
  assert.deepEqual(await legacy.json(),{via:'legacy'});
  assert.equal(proxy.mock.callCount(),1);
});

test('D1 stages cannot cross and an unverified production binding stays closed', async()=>{
  const {default:api}=await import('../deploy/cloudflare/d1/api/worker.mjs');
  const production=new Request('https://math-flow.pages.dev/backend/health/live');
  const preview=new Request('https://qa.math-flow.pages.dev/backend/health/live');
  const config={D1_API:{fetch:request=>api.fetch(request,{APP_DB:{},D1_STAGE:'preview'})}};
  for(const [req,API_MODE] of [[production,'d1-preview'],[preview,'d1-production'],[production,'d1-production']]){
    assert.equal((await worker.fetch(req,{...config,API_MODE})).status,503);
  }
  assert.equal((await api.fetch(production,{D1_STAGE:'production',APP_DB:{}})).status,503);
});

test('Adsterra fails closed for all audiences and never falls through to D1', async () => {
  const {displayFrame} = await import('../deploy/cloudflare/worker.mjs');
  const config = {API_MODE:'d1-production',ADSTERRA_STATUS:'approved'};
  const unit = {iframePermission:true,nonPersonalized:true,educationAllowlist:true,
    minorSafe:true,noBehavioralTracking:true,
    hosts:['https://cdn.example.org'],expires:'2099-01-01',tag:'<img src="https://cdn.example.org/demo.png" width="320" height="50">'};
  for (const role of ['teacher','student','parent']) {
    for (const size of ['320x50','728x90']) {
      const key = role + '/' + size;
      const path = 'https://math-flow.pages.dev/backend/display/' + key;
      const req = new Request(path,{headers:{'sec-fetch-dest':'iframe','sec-fetch-site':'same-origin'}});
      assert.equal((await worker.fetch(req,config)).status,404);
      const serve = (change={},request=req,env=config) => displayFrame(request,env,{[key]:{...unit,...change}});
      for (const option of [{iframePermission:false},{nonPersonalized:false},{educationAllowlist:false},
        {minorSafe:false},{minorSafe:undefined},{noBehavioralTracking:'true'},{noBehavioralTracking:false},
        {hosts:[['https://example.org']]},{hosts:['https://*.example.org']},
        {expires:'2000-01-01'},{hosts:['https://math-flow.pages.dev']},{hosts:['*']},{tag:''}])
        assert.equal(serve(option).status,404);
      for (const headers of [{'sec-fetch-site':'cross-site'},{'sec-gpc':'1'},{dnt:'1'}]) {
        const restricted = new Request(path, {headers:{...Object.fromEntries(req.headers),...headers}});
        assert.equal(serve({},restricted).status,404);
      }
      assert.equal(serve({},new Request(path)).status,404);
      assert.equal(serve({},new Request(path.replace('math-flow','preview.math-flow'),req)).status,404);
      assert.equal(serve({},req,{API_MODE:'d1-production'}).status,404);
      assert.equal(serve({},req,{...config,API_MODE:'d1-preview'}).status,404);
      const ok = serve();
      assert.equal(ok.status,200);
      const policy = ok.headers.get('Content-Security-Policy');
      assert.match(policy,/sandbox allow-scripts;/);
      assert.doesNotMatch(policy,/allow-same-origin|allow-popups|allow-top-navigation/);
      assert.equal(ok.headers.get('Referrer-Policy'),'no-referrer');
      assert.ok((await ok.text()).includes(unit.tag));
    }
  }
});
