// Experience / relieving / joining letters. Returns the DATA for the letter; the browser prints it on the letterhead.
// Policy 8: a teacher who leaves inside the probation period without a "confirmed" event gets no experience certificate (an Admin may override with a written reason, which is audited).
import { json, need, isDate, audit, clean, addMonthsISO, HttpError } from '../lib/http.js';
import { loadSettings } from '../lib/data.js';
const TYPES = ['experience', 'relieving', 'joining'];
const today = () => new Date().toISOString().slice(0, 10);
export function service(from, to) { // whole years / months / days between two ISO dates
  let y = +to.slice(0, 4) - +from.slice(0, 4), m = +to.slice(5, 7) - +from.slice(5, 7), d = +to.slice(8, 10) - +from.slice(8, 10);
  if (d < 0) { m--; d += new Date(Date.UTC(+to.slice(0, 4), +to.slice(5, 7) - 1, 0)).getUTCDate(); }
  if (m < 0) { y--; m += 12; }
  return { years: y, months: m, days: d };
}
export default {
  'GET /api/staff/:id/certificate': ['staff.exit', async (req, env, u, p) => {
    const q = new URL(req.url).searchParams, type = q.get('type');
    need(TYPES.includes(type), 'type must be experience, relieving or joining');
    const s = await env.DB.prepare('SELECT * FROM staff WHERE id=?').bind(p.id).first(); need(s, 'Staff not found', 404);
    const S = await loadSettings(env);
    need(isDate(s.doj), 'Joining date is not set for this teacher. Add it on the staff profile first.', 422);
    let override = null, confirmed = false;
    if (type !== 'joining') {
      need(s.status === 'left' && isDate(s.exit_date), `A${type === 'experience' ? 'n experience' : ' relieving'} certificate can only be issued after the teacher has left. Record the exit first.`, 422);
      confirmed = !!(await env.DB.prepare("SELECT 1 x FROM staff_events WHERE staff_id=? AND type='confirmed'").bind(s.id).first()) || !!s.confirmation_date;
    }
    const inProbation = type === 'experience' && !confirmed && s.exit_date < addMonthsISO(s.doj, S.probation_months);
    if (inProbation) {
      const msg = `${s.name} left within the ${S.probation_months}-month probation period without being confirmed. Policy 8: no experience certificate.`;
      const reason = clean(q.get('override_reason'), 300);
      if (!reason) throw new HttpError(msg + ' An Admin can override this with a written reason.', 422, 'POLICY');
      need(['admin', 'super_admin'].includes(u.role), 'Only an Admin can override this rule', 403);
      need(reason.length >= 5, 'Give a reason of at least 5 characters', 422);
      override = reason; await audit(env, u, 'certificate.override', `${s.name}: ${reason}`, 'staff', s.id);
    }
    const end = type === 'joining' ? null : s.exit_date;
    await audit(env, u, 'certificate.issue', `${type} for ${s.name}`, 'staff', s.id);
    return json({ type, school_name: S.school_name, issued_on: today(), probation_months: S.probation_months,
      staff: { id: s.id, name: s.name, designation: s.designation, wing: s.wing, employee_code: s.employee_code, gender: s.gender, status: s.status },
      joined_on: s.doj, last_day: end, service: end ? service(s.doj, end) : null, confirmed, probation_override: override });
  }],
};
