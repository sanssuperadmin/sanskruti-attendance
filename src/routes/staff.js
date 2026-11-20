import { json, body, need, clean, isDate, audit, addMonthsISO, HttpError } from '../lib/http.js';
import { loadSettings } from '../lib/data.js';
const EVENTS = ['hired', 'confirmed', 'designation_change', 'transfer', 'notice_given', 'left', 'rejoined', 'warning', 'note'];
const DESIGNATIONS = ['PGT', 'TGT', 'PRT', 'Nursery', 'Other'];
const shape = (s, user) => { if (!user.perms.has('salary.view')) delete s.salary_monthly; return s; };
const event = (env, id, type, date, detail, by) => env.DB.prepare('INSERT INTO staff_events (staff_id,type,date,detail,by_user) VALUES (?,?,?,?,?)').bind(id, type, date, detail, by);
const today = () => new Date().toISOString().slice(0, 10);
const fields = (b) => ({ name: clean(b.name, 80), designation: DESIGNATIONS.includes(b.designation) ? b.designation : null, wing: clean(b.wing, 40) || 'Scholars', doj: isDate(b.doj) ? b.doj : null,
  phone: clean(b.phone, 20), email: clean(b.email, 120)?.toLowerCase() || null, gender: ['M', 'F', 'O'].includes(b.gender) ? b.gender : null, dob: isDate(b.dob) ? b.dob : null, address: clean(b.address, 300),
  emergency_name: clean(b.emergency_name, 80), emergency_phone: clean(b.emergency_phone, 20), pf_uan: clean(b.pf_uan, 20), employee_code: clean(b.employee_code, 20), photo_url: /^https:\/\//.test(b.photo_url || '') ? clean(b.photo_url, 300) : null });
export default {
  'GET /api/staff': ['staff.view', async (req, env, u) => json((await env.DB.prepare('SELECT * FROM staff ORDER BY id').all()).results.map((s) => shape(s, u)))],
  'GET /api/staff/:id': [null, async (req, env, u, p) => {
    need(u.staff_id == p.id || u.perms.has('staff.view'), 'Not allowed', 403);
    const s = await env.DB.prepare('SELECT * FROM staff WHERE id=?').bind(p.id).first(); need(s, 'Staff not found', 404); return json(shape(s, u));
  }],
  'POST /api/staff': ['staff.edit', async (req, env, u) => {
    const b = await body(req), f = fields(b), S = await loadSettings(env); need(f.name, 'Name required');
    const status = f.doj && f.doj > addMonthsISO(today(), -S.probation_months) ? 'probation' : 'active', sal = u.perms.has('salary.view') && +b.salary_monthly > 0 ? +b.salary_monthly : null;
    try {
      const r = await env.DB.prepare('INSERT INTO staff (name,designation,wing,doj,phone,email,gender,dob,address,emergency_name,emergency_phone,pf_uan,employee_code,photo_url,status,salary_monthly) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)')
        .bind(f.name, f.designation, f.wing, f.doj, f.phone, f.email, f.gender, f.dob, f.address, f.emergency_name, f.emergency_phone, f.pf_uan, f.employee_code, f.photo_url, status, sal).run();
      await event(env, r.meta.last_row_id, 'hired', f.doj || today(), `${f.designation || ''} ${f.wing}`.trim(), u.username).run();
      await audit(env, u, 'staff.add', f.name, 'staff', r.meta.last_row_id); return json({ id: r.meta.last_row_id });
    } catch (e) { if (/UNIQUE/i.test(e.message)) throw new HttpError('A teacher with this name already exists', 409); throw e; }
  }],
  'PUT /api/staff/:id': ['staff.edit', async (req, env, u, p) => {
    const old = await env.DB.prepare('SELECT * FROM staff WHERE id=?').bind(p.id).first(); need(old, 'Staff not found', 404);
    const b = await body(req), f = fields({ ...old, ...b }), ops = [];
    need(f.name, 'Name required');
    const sal = u.perms.has('salary.view') && b.salary_monthly !== undefined ? (+b.salary_monthly > 0 ? +b.salary_monthly : null) : old.salary_monthly;
    const active = b.active === undefined ? old.active : b.active ? 1 : 0;
    ops.push(env.DB.prepare('UPDATE staff SET name=?,designation=?,wing=?,doj=?,phone=?,email=?,gender=?,dob=?,address=?,emergency_name=?,emergency_phone=?,pf_uan=?,employee_code=?,photo_url=?,salary_monthly=?,active=? WHERE id=?')
      .bind(f.name, f.designation, f.wing, f.doj, f.phone, f.email, f.gender, f.dob, f.address, f.emergency_name, f.emergency_phone, f.pf_uan, f.employee_code, f.photo_url, sal, active, old.id));
    if (f.designation !== old.designation && old.designation) ops.push(event(env, old.id, 'designation_change', today(), `${old.designation} → ${f.designation || '—'}`, u.username));
    if (f.wing !== old.wing) ops.push(event(env, old.id, 'transfer', today(), `${old.wing} → ${f.wing}`, u.username));
    await env.DB.batch(ops); await audit(env, u, 'staff.edit', f.name, 'staff', old.id); return json({ ok: true });
  }],
  'GET /api/staff/:id/events': [null, async (req, env, u, p) => { need(u.staff_id == p.id || u.perms.has('staff.view'), 'Not allowed', 403);
    return json((await env.DB.prepare('SELECT * FROM staff_events WHERE staff_id=? ORDER BY date DESC, id DESC').bind(p.id).all()).results); }],
  'POST /api/staff/:id/events': ['staff.edit', async (req, env, u, p) => {
    const b = await body(req); need(EVENTS.includes(b.type) && !['left', 'notice_given'].includes(b.type), 'Use the notice/exit actions for that event'); need(isDate(b.date), 'Valid date required');
    if (b.type === 'confirmed') await env.DB.prepare("UPDATE staff SET status='active', confirmation_date=? WHERE id=? AND status='probation'").bind(b.date, p.id).run();
    await event(env, p.id, b.type, b.date, clean(b.detail, 500), u.username).run(); await audit(env, u, 'staff.event', b.type, 'staff', p.id); return json({ ok: true });
  }],
  'POST /api/staff/:id/notice': ['staff.exit', async (req, env, u, p) => { // Policy: PGT/TGT 3 months, PRT 1 month
    const s = await env.DB.prepare('SELECT * FROM staff WHERE id=?').bind(p.id).first(); need(s && s.status !== 'left', 'Staff not found or already left', 404);
    const b = await body(req), S = await loadSettings(env); need(isDate(b.notice_date), 'Notice date required');
    const months = ['PGT', 'TGT'].includes(s.designation) ? S.notice_months_senior : S.notice_months_prt, lwd = addMonthsISO(b.notice_date, months);
    await env.DB.batch([env.DB.prepare("UPDATE staff SET status='notice', notice_date=?, last_working_day=? WHERE id=?").bind(b.notice_date, lwd, s.id),
      event(env, s.id, 'notice_given', b.notice_date, `${months} month notice; last working day ${lwd}`, u.username)]);
    await audit(env, u, 'staff.notice', `${s.name} lwd ${lwd}`, 'staff', s.id); return json({ ok: true, last_working_day: lwd, notice_months: months });
  }],
  'POST /api/staff/:id/exit': ['staff.exit', async (req, env, u, p) => { // Exit formalities; incomplete checklist = final month's salary forfeited (policy)
    const s = await env.DB.prepare('SELECT * FROM staff WHERE id=?').bind(p.id).first(); need(s && s.status !== 'left', 'Staff not found or already left', 404);
    const b = await body(req), c = b.checklist || {}; need(isDate(b.exit_date), 'Exit date required');
    const done = !!(c.handover && c.assets_returned && c.formalities), early = s.last_working_day && b.exit_date < s.last_working_day;
    const detail = `${clean(b.reason, 300) || ''} | handover:${!!c.handover} assets:${!!c.assets_returned} formalities:${!!c.formalities}` + (early ? ' | LEFT BEFORE NOTICE END' : '') + (!done ? ' | FINAL MONTH SALARY FORFEITED (policy)' : '');
    await env.DB.batch([env.DB.prepare("UPDATE staff SET status='left', active=0, exit_date=?, exit_reason=? WHERE id=?").bind(b.exit_date, clean(b.reason, 300), s.id), event(env, s.id, 'left', b.exit_date, detail, u.username)]);
    await audit(env, u, 'staff.exit', `${s.name} ${b.exit_date}`, 'staff', s.id); return json({ ok: true, forfeit_final_salary: !done, left_before_notice_end: !!early });
  }],
  'POST /api/staff/:id/rejoin': ['staff.exit', async (req, env, u, p) => { const b = await body(req); need(isDate(b.date), 'Date required');
    await env.DB.batch([env.DB.prepare("UPDATE staff SET status='active', active=1, exit_date=NULL, exit_reason=NULL, notice_date=NULL, last_working_day=NULL WHERE id=?").bind(p.id), event(env, p.id, 'rejoined', b.date, clean(b.detail, 300), u.username)]);
    await audit(env, u, 'staff.rejoin', '', 'staff', p.id); return json({ ok: true }); }],
};
