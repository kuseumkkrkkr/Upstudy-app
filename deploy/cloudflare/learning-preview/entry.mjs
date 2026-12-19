// This entry point is packaged only for the dedicated QA Pages project.
import gateway from '../worker.mjs';
import {learningApi} from './worker.mjs';
export default {
  fetch(request,env){
    if (new URL(request.url).pathname.startsWith('/learning-preview/api/'))
      return learningApi(request,env);
    return gateway.fetch(request,env);
  }
};
