// Only /backend/* runs on Pages Functions. Flutter and its assets stay static.
const json = (data, status = 200) => Response.json(data, {
  status, headers: {'Cache-Control': 'private, no-store'}
});
const error = (status, detail) => json({detail}, status);

async function storage(request, bucket, origin, key) {
  const authorization = request.headers.get('Authorization');
  if (!authorization?.startsWith('Bearer ')) return error(401, '로그인이 필요합니다.');
  // The existing server verifies the token and supplies the account ID.
  const profile = await fetch(origin + '/auth/me', {
    headers: {Authorization: authorization}, redirect: 'manual', cache: 'no-store'
  });
  if (!profile.ok) return error(profile.status === 401 ? 401 : 403, '계정을 확인할 수 없습니다.');
  const {user_id: id} = await profile.json();
  if (typeof id !== 'string' || !id) return error(403, '계정 정보가 없습니다.');
  const name = 'kv/' + encodeURIComponent(id) + '/' + encodeURIComponent(key);
  switch (request.method) {
    case 'GET': {
      const object = await bucket.get(name);
      return json({value: object ? await object.text() : null});
    }
    case 'PUT': {
      const size = Number(request.headers.get('content-length') ?? -1);
      if (size < 0 || !Number.isSafeInteger(size)) return error(411, '본문 크기가 필요합니다.');
      if (size > 8 * 1024 * 1024) return error(413, '저장 용량을 초과했습니다.');
      const payload = await request.json().catch(() => null);
      if (typeof payload?.value !== 'string') return error(400, '문자열 값이 필요합니다.');
      await bucket.put(name, payload.value);
      return json({status: 'ok'});
    }
    case 'DELETE':
      await bucket.delete(name);
      return json({status: 'ok'});
    default:
      return error(405, '지원하지 않는 요청입니다.');
  }
}

// This manifest is built from reviewed public display tags only. It contains no
// account credentials. Never forward a display request to D1 or the old API.
const displayUnits = /*DISPLAY_UNITS*/{};
// This checks the operator's record of the publisher's restrictions. A tag cannot
// tell us which creative the network will serve. No blanket site approval.
function approvedSource(source) {
  if (typeof source !== 'string' || !/^https:\/\/(?:[a-z0-9-]+\.)+[a-z]{2,}$/.test(source)) return false;
  return !source.endsWith('.pages.dev') && source !== 'https://pages.dev';
}
export function displayFrame(request, env, units = displayUnits) {
  const url = new URL(request.url);
  const off = () => new Response(null, {status: 404, headers: {'Cache-Control':'no-store'}});
  if (env.API_MODE !== 'd1-production' || env.ADSTERRA_STATUS !== 'approved' ||
      url.origin !== 'https://math-flow.pages.dev' || request.method !== 'GET' ||
      request.headers.get('sec-fetch-dest') !== 'iframe' ||
      request.headers.get('sec-fetch-site') !== 'same-origin' ||
      request.headers.get('sec-gpc') === '1' || request.headers.get('dnt') === '1' ||
      url.search) return off();
  const key = url.pathname.slice('/backend/display/'.length);
  if (!/^(student|teacher|parent)\/(320x50|728x90)$/.test(key)) return off();
  const unit = units[key];
  if (!unit || unit.iframePermission !== true || unit.nonPersonalized !== true ||
      unit.minorSafe !== true || unit.noBehavioralTracking !== true ||
      unit.educationAllowlist !== true || typeof unit.expires !== 'string' ||
      !(Date.parse(unit.expires) > Date.now()) ||
      !Array.isArray(unit.hosts) || !unit.hosts.length || !unit.hosts.every(approvedSource) ||
      typeof unit.tag !== 'string' || !unit.tag.trim()) return off();
  const sources = unit.hosts.join(' ');
  const policy = [
    "default-src 'none'", "base-uri 'none'", "form-action 'none'", "frame-ancestors 'self'",
    "sandbox allow-scripts", "style-src 'unsafe-inline'",
    "script-src 'unsafe-inline' " + sources, 'img-src ' + sources,
    'frame-src ' + sources, 'connect-src ' + sources,
  ].join('; ');
  // Notify only about layout. No message ever modifies an AI allowance.
  const html = `<!doctype html><html lang="ko"><meta name="referrer" content="no-referrer">
    <style>body{margin:0;overflow:hidden}</style><body>
    <script>document.addEventListener('load',e=>{
      const el=e.target;
      if((el.tagName==='IFRAME'||el.tagName==='IMG') && el.width>=300 && el.height>=50)
        parent.postMessage('aiflow-display-loaded','https://math-flow.pages.dev');
    },true)</script>${unit.tag}</body></html>`;
  return new Response(html, {headers: {
    'Content-Type':'text/html; charset=utf-8', 'Cache-Control':'private, no-store',
    'Content-Security-Policy':policy, 'Referrer-Policy':'no-referrer',
    'X-Content-Type-Options':'nosniff', 'X-Robots-Tag':'noindex',
    'Permissions-Policy':'camera=(),microphone=(),geolocation=(),payment=(),browsing-topics=(),attribution-reporting=(),join-ad-interest-group=(),run-ad-auction=()'
  }});
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (!url.pathname.startsWith('/backend/')) return env.ASSETS.fetch(request);

    if (url.pathname.startsWith('/backend/display/')) return displayFrame(request, env);

    // A missing or misbound D1 service must never fall through to the old API.
    if (env.API_MODE?.startsWith('d1')) {
      const live = url.hostname === 'math-flow.pages.dev';
      if (env.API_MODE !== (live ? 'd1-production' : 'd1-preview'))
        return error(503,'D1 배포 환경을 확인해 주세요.');
      if (typeof env.D1_API?.fetch !== 'function') return error(503, 'D1 연결을 확인해 주세요.');
      try {
        const headers = new Headers(request.headers);
        for (const name of ['cookie', 'host', 'x-forwarded-host', 'x-forwarded-for']) headers.delete(name);
        const resp = await env.D1_API.fetch(new Request(request, {headers, redirect: 'manual'}));
        const result = new Response(resp.body, resp);
        result.headers.delete('set-cookie');
        result.headers.set('Cache-Control', 'private, no-store');
        return result;
      } catch {
        return error(502, 'D1 서버에 연결할 수 없습니다.');
      }
    }
    if (!env.API_ORIGIN) return error(503, '학습 서버 연결을 설정해 주세요.');
    try {
      const upstream = new URL(env.API_ORIGIN);
      if (upstream.protocol !== 'https:' || upstream.origin === url.origin ||
          upstream.username || upstream.password || upstream.pathname !== '/') {
        return error(503, '학습 서버 주소를 확인해 주세요.');
      }
      const path = url.pathname.slice('/backend'.length);
      const match = /^\/user\/storage\/([^/]+)$/.exec(path);
      if (match && env.STORAGE_MODE === 'r2') {
        if (!env.MATH_STORAGE) return error(503, '저장소 연결을 확인해 주세요.');
        return await storage(request, env.MATH_STORAGE, upstream.origin, decodeURIComponent(match[1]));
      }
      upstream.pathname = path;
      upstream.search = url.search;
      const headers = new Headers(request.headers);
      for (const key of ['cookie', 'host', 'x-forwarded-host', 'x-forwarded-for']) headers.delete(key);
      const response = await fetch(upstream, {
        method: request.method, headers, body: request.body, redirect: 'manual', cache: 'no-store'
      });
      if (response.status === 101) return response;
      const result = new Response(response.body, response);
      result.headers.delete('set-cookie');
      result.headers.set('Cache-Control', 'private, no-store');
      return result;
    } catch {
      return error(502, '학습 서버에 연결할 수 없습니다.');
    }
  }
};
