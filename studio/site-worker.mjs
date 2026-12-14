import studio from './worker.mjs';
import { editorialFetch } from '../cms/worker.mjs';

export default {
  fetch(request, env) {
    const downstream = () => studio.fetch(request, env);
    return editorialFetch(request, env, downstream);
  },
};
