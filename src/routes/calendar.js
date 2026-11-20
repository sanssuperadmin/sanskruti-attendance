import { json, body, need, clean, isDate, audit } from '../lib/http.js';
const KINDS = ['PTM', 'RESULT', 'EXAM', 'TRAINING', 'NATIONAL', 'EVENT'];
export default {
  'GET /api/holidays': [null, async (req, env) => json((await env.DB.prepare('SELECT * FROM holidays ORDER BY date').all()).results)],
  'POST /api/holidays': ['calendar.edit', async (req, env, u) => { const b = await body(req); need(isDate(b.date), 'Valid date required');
    await env.DB.prepare('INSERT OR REPLACE INTO holidays VALUES (?,?)').bind(b.date, clean(b.occasion, 100) || '').run(); await audit(env, u, 'holiday.add', b.date); return json({ ok: true }); }],
  'DELETE /api/holidays/:date': ['calendar.edit', async (req, env, u, p) => { need(isDate(p.date), 'Bad date'); await env.DB.prepare('DELETE FROM holidays WHERE date=?').bind(p.date).run(); await audit(env, u, 'holiday.remove', p.date); return json({ ok: true }); }],
  'GET /api/restricted-days': [null, async (req, env) => json((await env.DB.prepare('SELECT * FROM restricted_days ORDER BY date').all()).results)],
  'POST /api/restricted-days': ['calendar.edit', async (req, env, u) => { const b = await body(req); need(isDate(b.date) && KINDS.includes(b.kind), 'Valid date and kind required');
    await env.DB.prepare('INSERT OR REPLACE INTO restricted_days VALUES (?,?,?)').bind(b.date, b.kind, clean(b.reason, 100)).run(); await audit(env, u, 'restricted.add', `${b.date} ${b.kind}`); return json({ ok: true }); }],
  'DELETE /api/restricted-days/:date': ['calendar.edit', async (req, env, u, p) => { need(isDate(p.date), 'Bad date'); await env.DB.prepare('DELETE FROM restricted_days WHERE date=?').bind(p.date).run(); return json({ ok: true }); }],
};
