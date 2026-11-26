import { json, need } from '../lib/http.js';
import { loadYear } from '../lib/data.js';
import { monthlyStaffRoll } from '../lib/staff-roll.js';
const hideMoney = (rows) => Object.fromEntries(Object.entries(rows).map(([id, r]) => [id, r && { ...r, perDay: undefined, salaryDed: undefined, penalty: undefined }]));
export default {
  'GET /api/report/year': [['reports.view', 'attendance.view'], async (req, env, u) => {
    const y = await loadYear(env), sal = u.perms.has('salary.view');
    const lifecycle = (await env.DB.prepare("SELECT staff_id,type,date,id FROM staff_events WHERE type IN ('hired','left','rejoined') ORDER BY date,id").all()).results;
    const onRoll = monthlyStaffRoll(y.staff, lifecycle, y.months);
    return json({ settings: y.S, staff: y.staff.map((s) => ({ id: s.id, name: s.name, designation: s.designation, doj: s.doj, active: s.active, status: s.status, ...(sal ? { salary_monthly: s.salary_monthly } : {}) })),
      months: y.months.map((m, index) => ({ ...m, school_days: y.calc[m.key].school_days, calendar_days: y.calc[m.key].calendar_days, closed: !!y.calc[m.key].closed, on_roll: onRoll[index] })),
      rows: Object.fromEntries(Object.entries(y.calc).map(([k, v]) => [k, sal ? v.rows : hideMoney(v.rows)])), holidays: y.holidays });
  }],
  'GET /api/report/staff/:id': [null, async (req, env, u, p) => { // one person's complete track record
    const id = +p.id; need(u.staff_id === id || u.perms.has('staff.view'), 'Not allowed', 403);
    const s = await env.DB.prepare('SELECT * FROM staff WHERE id=?').bind(id).first(); need(s, 'Staff not found', 404);
    const y = await loadYear(env), sal = u.perms.has('salary.view') || (u.staff_id === id && false); if (!sal) delete s.salary_monthly;
    const events = (await env.DB.prepare('SELECT * FROM staff_events WHERE staff_id=? ORDER BY date,id').bind(id).all()).results;
    const leaves = (await env.DB.prepare('SELECT * FROM leave_applications WHERE staff_id=? ORDER BY id DESC').bind(id).all()).results;
    return json({ staff: s, events, leaves, months: y.months.map((m) => { const r = y.calc[m.key].rows[id]; return { key: m.key, school_days: y.calc[m.key].school_days, closed: !!y.calc[m.key].closed, row: r && !sal ? { ...r, perDay: undefined, salaryDed: undefined, penalty: undefined } : r }; }) });
  }],
};
