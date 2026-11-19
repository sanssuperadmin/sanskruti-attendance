// Entry point: tiny router. Add a new feature = add a file in src/routes and import it here.
import { json, fail } from './lib/http.js';
import { readUser } from './lib/auth.js';
import auth from './routes/auth.js';
import staff from './routes/staff.js';
import attendance from './routes/attendance.js';
import settings from './routes/settings.js';
import report from './routes/report.js';

const PUBLIC = ['POST /api/auth/login', 'POST /api/auth/setup', 'GET /api/auth/status'];
const table = Object.entries({ ...auth, ...staff, ...attendance, ...settings, ...report }).map(([k, fn]) => {
  const [method, path] = k.split(' ');
  return { method, key: k, re: new RegExp('^' + path.replace(/:(\w+)/g, '(?<$1>[^/]+)') + '$'), fn };
});

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    for (const r of table) {
      if (r.method !== req.method) continue;
      const m = url.pathname.match(r.re); if (!m) continue;
      try {
        const user = PUBLIC.includes(r.key) ? null : await readUser(req, env.JWT_SECRET);
        if (!PUBLIC.includes(r.key) && !user) return fail('Please sign in', 401);
        if (user?.role === 'viewer' && req.method !== 'GET') return fail('Read-only account', 403);
        return await r.fn(req, env, user, decodeURI_(m.groups || {}));
      } catch (e) { return fail(e.message, 500); }
    }
    return fail('Not found', 404);
  },
};
const decodeURI_ = (g) => Object.fromEntries(Object.entries(g).map(([k, v]) => [k, decodeURIComponent(v)]));
