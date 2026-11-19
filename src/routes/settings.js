import { json, body, audit } from '../lib/http.js';
export default {
  async 'GET /api/settings'(r, env) {
    const q = (s) => env.DB.prepare(s).all().then((x) => x.results);
    return json({ settings: await q('SELECT * FROM settings'), months: await q('SELECT * FROM months ORDER BY key'), holidays: await q('SELECT * FROM holidays ORDER BY date') });
  },
  async 'PUT /api/settings'(req, env, user) {
    const b = await body(req);
    for (const [k, v] of Object.entries(b)) await env.DB.prepare('UPDATE settings SET value=? WHERE key=?').bind(String(v), k).run();
    await audit(env, user.username, 'settings.edit', JSON.stringify(b)); return json({ ok: true });
  },
  async 'PUT /api/months/:key'(req, env, user, p) { // school days override (blank = auto) + lock
    const b = await body(req);
    await env.DB.prepare('UPDATE months SET school_days=?,locked=? WHERE key=?').bind(b.school_days === '' || b.school_days == null ? null : +b.school_days, b.locked ? 1 : 0, p.key).run();
    return json({ ok: true });
  },
  async 'POST /api/holidays'(req, env) { const b = await body(req); await env.DB.prepare('INSERT OR REPLACE INTO holidays VALUES (?,?)').bind(b.date, b.occasion || '').run(); return json({ ok: true }); },
  async 'DELETE /api/holidays/:date'(r, env, u, p) { await env.DB.prepare('DELETE FROM holidays WHERE date=?').bind(p.date).run(); return json({ ok: true }); },
};
