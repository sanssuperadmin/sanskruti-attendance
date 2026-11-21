// Entry point: router + security gate. Route files declare [permission, handler]:  'public' = no login, null = any signed-in user, 'x.y' or ['x.y','z'] = needs that right.
import { json, fail, HttpError } from './lib/http.js';
import { readUser } from './lib/auth.js';
import { can } from './lib/rbac.js';
import { ensureDb } from './lib/initdb.js';
import { logError } from './lib/errors.js';
import auth from './routes/auth.js';
import users from './routes/users.js';
import access from './routes/access.js';
import staff from './routes/staff.js';
import attendance from './routes/attendance.js';
import leaves from './routes/leaves.js';
import penalties from './routes/penalties.js';
import calendar from './routes/calendar.js';
import settings from './routes/settings.js';
import report from './routes/report.js';
import system from './routes/system.js';
import certificates from './routes/certificates.js';
import session from './routes/session.js';
import exportData from './routes/export.js';

const table = Object.entries({ ...auth, ...users, ...access, ...staff, ...attendance, ...leaves, ...penalties, ...calendar, ...settings, ...report, ...system, ...certificates, ...session, ...exportData }).map(([k, [perm, fn]]) => {
  const [method, path] = k.split(' ');
  return { method, perm, fn, key: k, re: new RegExp('^' + path.replace(/:(\w+)/g, '(?<$1>[^/]+)') + '/?$') };
});
export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (!url.pathname.startsWith('/api/')) return env.ASSETS ? env.ASSETS.fetch(req) : fail('Not found', 404);
    let user = null, route = null;
    try {
      await ensureDb(env);
      for (const r of table) { if (r.method !== req.method) continue; const m = url.pathname.match(r.re); if (m) { route = { r, params: Object.fromEntries(Object.entries(m.groups || {}).map(([k, v]) => [k, decodeURIComponent(v)])) }; break; } }
      if (!route) return fail('Not found', 404);
      if (route.r.perm !== 'public') {
        user = await readUser(req, env); if (!user) return fail('Please sign in', 401, 'AUTH');
        if (!can(user, route.r.perm)) return fail('You do not have permission for this action', 403, 'FORBIDDEN');
      }
      return await route.r.fn(req, env, user, route.params);
    } catch (e) {
      if (e instanceof HttpError) return fail(e.message, e.status, e.code);
      const id = await logError(env, { route: `${req.method} ${url.pathname}`, message: e.message, stack: e.stack, user_id: user?.id });
      return fail(`Something went wrong (ref #${id ?? '?'}). The admin can see the details on the Health page.`, 500, 'INTERNAL'); // no internals leaked
    }
  },
};
