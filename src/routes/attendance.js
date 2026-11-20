import { json, body, need, isDate, isMonth, audit, HttpError } from '../lib/http.js';
import { CODES, isSunday } from '../lib/policy.js';
import { monthState, loadHolidays } from '../lib/data.js';
const assertOpen = async (env, date) => { const m = await monthState(env, date); if (m.locked) throw new HttpError('This month is closed/locked', 423, 'LOCKED'); };
export default {
  'GET /api/attendance': ['attendance.view', async (req, env) => {
    const m = new URL(req.url).searchParams.get('month'); need(isMonth(m), 'month=YYYY-MM required');
    const out = {}; (await env.DB.prepare('SELECT staff_id,date,code FROM attendance WHERE date LIKE ?').bind(m + '-%').all()).results.forEach((r) => ((out[r.staff_id] ||= {})[r.date] = r.code)); return json(out);
  }],
  'PUT /api/attendance': ['attendance.mark', async (req, env, u) => { // code '' clears the mark
    const { staff_id, date, code } = await body(req); need(isDate(date), 'Valid date required'); need(!code || CODES.includes(code), 'Bad code');
    need(await env.DB.prepare('SELECT 1 x FROM staff WHERE id=?').bind(staff_id).first(), 'Staff not found', 404); await assertOpen(env, date);
    if (!code) await env.DB.prepare('DELETE FROM attendance WHERE staff_id=? AND date=?').bind(staff_id, date).run();
    else await env.DB.prepare('INSERT INTO attendance (staff_id,date,code,marked_by) VALUES (?,?,?,?) ON CONFLICT(staff_id,date) DO UPDATE SET code=excluded.code, marked_by=excluded.marked_by, updated_at=CURRENT_TIMESTAMP').bind(staff_id, date, code, u.username).run();
    return json({ ok: true });
  }],
  'POST /api/attendance/bulk': ['attendance.mark', async (req, env, u) => { // everyone active gets the code on a date, only where blank
    const { date, code = 'P' } = await body(req); need(isDate(date) && CODES.includes(code), 'Valid date and code required'); await assertOpen(env, date);
    need(!isSunday(date) && !(await loadHolidays(env)).has(date), 'That date is a Sunday or holiday');
    const r = await env.DB.prepare("INSERT OR IGNORE INTO attendance (staff_id,date,code,marked_by) SELECT id,?,?,? FROM staff WHERE active=1 AND status!='left'").bind(date, code, u.username).run();
    await audit(env, u, 'attendance.bulk', `${date} ${code}`); return json({ ok: true, marked: r.meta?.changes ?? null });
  }],
  'PUT /api/manual': ['attendance.mark', async (req, env, u) => { // totals for history months (Apr-Oct)
    const b = await body(req); need(isMonth(b.month), 'Valid month required'); await assertOpen(env, b.month + '-01');
    need(await env.DB.prepare('SELECT 1 x FROM staff WHERE id=?').bind(b.staff_id).first(), 'Staff not found', 404);
    const n = (v, max) => { const x = +v || 0; need(x >= 0 && x <= max, 'Numbers out of range'); return x; };
    await env.DB.prepare('INSERT INTO monthly_manual (staff_id,month,leaves,bl,hd,aa,remarks) VALUES (?,?,?,?,?,?,?) ON CONFLICT(staff_id,month) DO UPDATE SET leaves=excluded.leaves,bl=excluded.bl,hd=excluded.hd,aa=excluded.aa,remarks=excluded.remarks')
      .bind(b.staff_id, b.month, n(b.leaves, 31), n(b.bl, 62), n(b.hd, 62), n(b.aa, 31), String(b.remarks || '').replace(/[<>"`]/g, '').slice(0, 300) || null).run();
    await audit(env, u, 'manual.edit', `${b.staff_id} ${b.month}`, 'staff', b.staff_id); return json({ ok: true });
  }],
};
