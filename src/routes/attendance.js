import { json, fail, body, audit } from '../lib/http.js';
import { CODES } from '../lib/policy.js';
export default {
  async 'GET /api/attendance'(req, env) {
    const m = new URL(req.url).searchParams.get('month');
    const rows = (await env.DB.prepare('SELECT staff_id,date,code FROM attendance WHERE date LIKE ?').bind(m + '-%').all()).results;
    const out = {}; rows.forEach((r) => ((out[r.staff_id] ||= {})[r.date] = r.code)); return json(out);
  },
  async 'PUT /api/attendance'(req, env, user) { // code '' clears the mark
    const { staff_id, date, code } = await body(req);
    if (code && !CODES.includes(code)) return fail('Bad code');
    const m = await env.DB.prepare('SELECT locked FROM months WHERE key=?').bind(date.slice(0, 7)).first();
    if (m?.locked) return fail('Month is locked', 423);
    if (!code) await env.DB.prepare('DELETE FROM attendance WHERE staff_id=? AND date=?').bind(staff_id, date).run();
    else await env.DB.prepare('INSERT INTO attendance (staff_id,date,code,marked_by) VALUES (?,?,?,?) ON CONFLICT(staff_id,date) DO UPDATE SET code=excluded.code,marked_by=excluded.marked_by,updated_at=CURRENT_TIMESTAMP').bind(staff_id, date, code, user.username).run();
    return json({ ok: true });
  },
  async 'POST /api/attendance/bulk'(req, env, user) { // mark everyone P on a date (only blanks)
    const { date, code = 'P' } = await body(req);
    await env.DB.prepare('INSERT OR IGNORE INTO attendance (staff_id,date,code,marked_by) SELECT id,?,?,? FROM staff WHERE active=1').bind(date, code, user.username).run();
    await audit(env, user.username, 'attendance.bulk', `${date} ${code}`); return json({ ok: true });
  },
  async 'PUT /api/manual'(req, env, user) { // edit history-month totals
    const b = await body(req);
    await env.DB.prepare('INSERT INTO monthly_manual (staff_id,month,leaves,bl,hd,aa,remarks) VALUES (?,?,?,?,?,?,?) ON CONFLICT(staff_id,month) DO UPDATE SET leaves=excluded.leaves,bl=excluded.bl,hd=excluded.hd,aa=excluded.aa,remarks=excluded.remarks')
      .bind(b.staff_id, b.month, +b.leaves || 0, +b.bl || 0, +b.hd || 0, +b.aa || 0, b.remarks || null).run();
    await audit(env, user.username, 'manual.edit', `${b.staff_id} ${b.month}`); return json({ ok: true });
  },
};
