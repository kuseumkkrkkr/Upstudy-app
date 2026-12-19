import { d1Api } from './index.mjs';
export default {
  fetch(request, env) {
    if (!new URL(request.url).pathname.startsWith('/backend/')) return new Response(null,{status:404});
    // Do not expose the incomplete API or enable signup in production.
    if (env.D1_STAGE !== 'preview') return Response.json(
      {detail:'D1 프리뷰가 활성화되지 않았습니다.'},{status:503,headers:{'Cache-Control':'no-store'}});
    return d1Api(request,env);
  }
};
