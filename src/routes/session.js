// Academic session rollover (Apr-Mar). Only ADDS the 12 month rows of the next session; nothing old is touched or deleted.
import { json, body, need, audit } from '../lib/http.js';
import { sessionMonths } from '../lib/policy.js';
import { loadSettings } from '../lib/data.js';
const sessionOf = (key) => (+key.slice(5, 7) >= 4 ? +key.slice(0, 4) : +key.slice(0, 4) - 1);
const adminOnly = (u) => need(['admin', 'super_admin'].includes(u.role), 'Only an Admin can start a new session', 403);
async function plan(env) {
  const S = await loadSettings(env), have = (await env.DB.prepare('SELECT key FROM months ORDER BY key').all()).results.map((r) => r.key), set = new Set(have);
  const latest = have.length ? Math.max(...have.map(sessionOf)) : +S.session_start_year, next = latest + 1, keys = sessionMonths(next);
  return { current_session_year: +S.session_start_year, latest_session_year: latest, next_session_year: next, months_existing: have.length,
    will_create: keys.filter((k) => !set.has(k)), will_skip: keys.filter((k) => set.has(k)), label: `${next}-${String(next + 1).slice(2)}` };
}
export default {
  'GET /api/session/rollover': ['settings.edit', async (req, env, u) => { adminOnly(u); return json(await plan(env)); }],
  'POST /api/session/rollover': ['settings.edit', async (req, env, u) => {
    adminOnly(u); const b = await body(req); need(b.confirm === true, 'Please confirm the new session first');
    const p = await plan(env); need(p.will_create.length, 'The next session already exists', 409);
    const ops = p.will_create.map((k) => env.DB.prepare('INSERT OR IGNORE INTO months (key,school_days,locked) VALUES (?,NULL,0)').bind(k));
    if (b.bump_session_year === true) ops.push(env.DB.prepare("UPDATE settings SET value=? WHERE key='session_start_year'").bind(String(p.next_session_year)));
    await env.DB.batch(ops); await audit(env, u, 'session.rollover', `${p.label}: ${p.will_create.length} months added${b.bump_session_year ? '; session_start_year set' : ''}`);
    return json({ ok: true, created: p.will_create, session_start_year_changed: b.bump_session_year === true });
  }],
};
