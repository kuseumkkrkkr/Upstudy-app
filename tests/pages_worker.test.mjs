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
