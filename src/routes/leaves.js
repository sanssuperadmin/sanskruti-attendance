import { json, body, need, clean, isDate, audit, notify, HttpError } from '../lib/http.js';
import { loadSettings, loadHolidays, monthState } from '../lib/data.js';
import { validateLeave, workingDates } from '../lib/leave.js';
const TYPES = ['CL', 'LWP', 'OTHER'], ctxFor = async (env, staffId, excludeId = 0) => {
  const [staff, S, holidays, rs, ex, cl] = await Promise.all([env.DB.prepare('SELECT * FROM staff WHERE id=?').bind(staffId).first(), loadSettings(env), loadHolidays(env),
    env.DB.prepare('SELECT date FROM restricted_days').all(), env.DB.prepare("SELECT * FROM leave_applications WHERE staff_id=? AND status IN ('pending','approved') AND id!=?").bind(staffId, excludeId).all(),
    env.DB.prepare("SELECT * FROM leave_applications WHERE staff_id=? AND status='approved' AND type='CL' AND half_day=0 AND id!=?").bind(staffId, excludeId).all()]);
  const approvedCL = {}; cl.results.forEach((a) => workingDates(a.from_date, a.to_date, holidays).forEach((d) => (approvedCL[d.slice(0, 7)] = (approvedCL[d.slice(0, 7)] || 0) + 1)));
  return { staff, S, holidays, restricted: new Set(rs.results.map((r) => r.date)), existing: ex.results, approvedCL };
};
const monthsLocked = async (env, dates) => { for (const k of new Set(dates.map((d) => d.slice(0, 7)))) if ((await monthState(env, k + '-01')).locked) throw new HttpError(`${k} is closed/locked`, 423, 'LOCKED'); };
const approvers = async (env) => (await env.DB.prepare("SELECT id FROM users WHERE status='active' AND role IN ('super_admin','admin','hr','principal')").all()).results;
export default {
  'GET /api/leaves': [['leave.apply', 'leave.approve'], async (req, env, u) => {
    const q = new URL(req.url).searchParams, all = u.perms.has('leave.approve'), st = q.get('status'), sid = all ? q.get('staff_id') : u.staff_id;
    if (!all && !u.staff_id) return json([]);
    const w = [], b = []; if (sid) { w.push('l.staff_id=?'); b.push(sid); } if (st) { w.push('l.status=?'); b.push(st); }
    return json((await env.DB.prepare(`SELECT l.*, s.name staff_name FROM leave_applications l JOIN staff s ON s.id=l.staff_id ${w.length ? 'WHERE ' + w.join(' AND ') : ''} ORDER BY l.id DESC LIMIT 300`).bind(...b).all()).results);
  }],
  'POST /api/leaves': ['leave.apply', async (req, env, u) => {
    const b = await body(req), sid = +(b.staff_id || u.staff_id), type = b.type || 'CL';
    need(sid, 'No staff record is linked to your account'); need(sid === u.staff_id || u.perms.has('leave.approve'), 'You can only apply for yourself', 403);
    need(TYPES.includes(type) && isDate(b.from_date) && isDate(b.to_date), 'Type and valid dates required'); need(clean(b.reason, 400), 'Reason is required (Policy: formal application)');
    const c = await ctxFor(env, sid); need(c.staff && c.staff.status !== 'left', 'Staff not found', 404);
    const errs = validateLeave({ type, from: b.from_date, to: b.to_date, half: !!b.half_day, staff: c.staff, holidays: c.holidays, restricted: c.restricted, existing: c.existing, approvedCL: c.approvedCL, S: c.S, force: !!b.force && u.perms.has('leave.approve') });
    if (errs.length) throw new HttpError(errs.join('. '), 422, 'POLICY');
    const r = await env.DB.prepare('INSERT INTO leave_applications (staff_id,type,from_date,to_date,half_day,reason,applied_by) VALUES (?,?,?,?,?,?,?)').bind(sid, type, b.from_date, b.to_date, b.half_day ? 1 : 0, clean(b.reason, 400), u.username).run();
    for (const a of await approvers(env)) if (a.id !== u.id) await notify(env, a.id, 'leave', 'New leave application', `${c.staff.name}: ${b.from_date} to ${b.to_date}`, '#/leaves');
    await audit(env, u, 'leave.apply', `${c.staff.name} ${b.from_date}..${b.to_date}`, 'leave', r.meta.last_row_id); return json({ id: r.meta.last_row_id });
  }],
  'PUT /api/leaves/:id/decide': ['leave.approve', async (req, env, u, p) => {
    const a = await env.DB.prepare("SELECT * FROM leave_applications WHERE id=? AND status='pending'").bind(p.id).first(); need(a, 'Application not found or already decided', 404);
    const b = await body(req), approve = b.decision === 'approve'; need(approve || b.decision === 'reject', 'decision must be approve or reject');
    need(a.staff_id !== u.staff_id || ['super_admin', 'admin'].includes(u.role), 'You cannot decide your own application', 403);
    if (approve) {
      const c = await ctxFor(env, a.staff_id, a.id), errs = validateLeave({ type: a.type, from: a.from_date, to: a.to_date, half: !!a.half_day, staff: c.staff, holidays: c.holidays, restricted: c.restricted, existing: c.existing, approvedCL: c.approvedCL, S: c.S, force: true });
      if (errs.length) throw new HttpError(errs.join('. '), 422, 'POLICY');
      const days = workingDates(a.from_date, a.to_date, c.holidays); await monthsLocked(env, days);
      await env.DB.batch(days.map((d) => env.DB.prepare('INSERT INTO attendance (staff_id,date,code,marked_by) VALUES (?,?,?,?) ON CONFLICT(staff_id,date) DO UPDATE SET code=excluded.code, marked_by=excluded.marked_by, updated_at=CURRENT_TIMESTAMP').bind(a.staff_id, d, a.half_day ? 'HD' : 'L', u.username)));
    }
    await env.DB.prepare('UPDATE leave_applications SET status=?, decided_by=?, decided_at=CURRENT_TIMESTAMP, decision_note=? WHERE id=?').bind(approve ? 'approved' : 'rejected', u.username, clean(b.note, 300), a.id).run();
    for (const t of (await env.DB.prepare('SELECT id FROM users WHERE staff_id=?').bind(a.staff_id).all()).results) await notify(env, t.id, 'leave', `Leave ${approve ? 'approved' : 'rejected'}`, `${a.from_date} to ${a.to_date}${b.note ? ' – ' + clean(b.note, 100) : ''}`, '#/leaves');
    await audit(env, u, 'leave.' + (approve ? 'approve' : 'reject'), `#${a.id}`, 'leave', a.id); return json({ ok: true });
  }],
  'PUT /api/leaves/:id/cancel': ['leave.apply', async (req, env, u, p) => {
    const a = await env.DB.prepare("SELECT * FROM leave_applications WHERE id=? AND status IN ('pending','approved')").bind(p.id).first(); need(a, 'Application not found', 404);
    const approver = u.perms.has('leave.approve'); need(approver || (a.staff_id === u.staff_id && a.status === 'pending'), 'Not allowed', 403);
    if (a.status === 'approved') { const days = workingDates(a.from_date, a.to_date, await loadHolidays(env)); await monthsLocked(env, days);
      await env.DB.batch(days.map((d) => env.DB.prepare("DELETE FROM attendance WHERE staff_id=? AND date=? AND code IN ('L','HD')").bind(a.staff_id, d))); }
    await env.DB.prepare("UPDATE leave_applications SET status='cancelled', decided_by=?, decided_at=CURRENT_TIMESTAMP WHERE id=?").bind(u.username, a.id).run();
    await audit(env, u, 'leave.cancel', `#${a.id}`, 'leave', a.id); return json({ ok: true });
  }],
  'GET /api/leaves/balance/:staffId': [['leave.apply', 'leave.approve'], async (req, env, u, p) => {
    need(+p.staffId === u.staff_id || u.perms.has('leave.approve'), 'Not allowed', 403);
    const c = await ctxFor(env, +p.staffId), ym = new Date().toISOString().slice(0, 7), { clEligible } = await import('../lib/policy.js');
    return json({ cl_eligible_now: clEligible(c.staff?.doj, new Date().toISOString().slice(0, 10), c.S), doj: c.staff?.doj || null, cl_per_month: c.S.cl_per_month, cl_used_this_month: c.approvedCL[ym] || 0, approved_cl_by_month: c.approvedCL });
  }],
};
