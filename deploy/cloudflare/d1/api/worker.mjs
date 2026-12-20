import { d1Api } from './index.mjs';
export default {
  fetch(request, env) {
    if (!new URL(request.url).pathname.startsWith('/backend/')) return new Response(null,{status:404});
    const live = new URL(request.url).origin === 'https://math-flow.pages.dev';
    const production = env.D1_STAGE === 'production' && env.D1_RELEASE === 'verified' &&
      env.D1_DATABASE_NAME === 'aiflow-primary-d1' && env.D1_CLASSROOM === 'enabled' &&
      env.D1_PARENT === 'enabled' && env.D1_AUTH_LIMITER && env.D1_PASSWORD_PEPPER?.length >= 32 && env.D1_SESSION_SECRET?.length >= 32;
    if (live ? !production : env.D1_STAGE !== 'preview') return Response.json(
      {detail:'D1 배포 설정을 확인해 주세요.'},{status:503,headers:{'Cache-Control':'no-store'}});
    return d1Api(request,env);
  }
};
