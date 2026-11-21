// One call that gives the browser everything the Excel workbook needs besides the year report and the day marks.
// Personal details limited to what a staff master sheet needs (no address, no emergency contact). Money only with salary.view.
import { json } from '../lib/http.js';
const all = (env, sql) => env.DB.prepare(sql).all().then((x) => x.results);
export default {
  'GET /api/export/data': ['reports.export', async (req, env, u) => {
    const sal = u.perms.has('salary.view');
    const staff = await all(env, `SELECT id,name,employee_code,designation,wing,gender,dob,phone,email,doj,confirmation_date,status,notice_date,last_working_day,exit_date,exit_reason,pf_uan${sal ? ',salary_monthly' : ''} FROM staff ORDER BY id`);
    const events = await all(env, 'SELECT staff_id,type,date,detail,by_user FROM staff_events ORDER BY staff_id,date,id');
    const leaves = u.perms.has('leave.apply') || u.perms.has('leave.approve') ? await all(env, 'SELECT l.id,l.staff_id,s.name staff_name,l.type,l.from_date,l.to_date,l.half_day,l.reason,l.status,l.applied_by,l.decided_by,l.decision_note FROM leave_applications l JOIN staff s ON s.id=l.staff_id ORDER BY l.from_date,l.id') : null;
    const penalties = sal ? await all(env, 'SELECT p.staff_id,s.name staff_name,p.date,p.kind,p.amount,p.note,p.cancelled FROM penalties p JOIN staff s ON s.id=p.staff_id ORDER BY p.date,p.id') : null;
    return json({ staff, events, leaves, penalties, generated_by: u.name, generated_at: new Date().toISOString() });
  }],
};
