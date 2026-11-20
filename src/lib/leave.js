// Leave rules (HR Policy 3, 4, 9, 10). Pure helpers used by routes/leaves.js.
import { addDays } from './http.js';
import { isSunday, clEligible } from './policy.js';
export const datesBetween = (from, to) => { const r = []; for (let d = from; d <= to; d = addDays(d, 1)) { r.push(d); if (r.length > 120) break; } return r; };
export const workingDates = (from, to, holidays) => datesBetween(from, to).filter((d) => !isSunday(d) && !holidays.has(d));
/** Returns a list of problems (empty = ok). */
export function validateLeave({ type, from, to, half, staff, holidays, restricted, existing, approvedCL, S, force = false }) {
  const errs = [], work = workingDates(from, to, holidays);
  if (to < from) errs.push('End date is before start date');
  if (to > addDays(from, 90)) errs.push('Leave longer than 90 days needs a separate approval');
  if (!work.length) errs.push('Selected dates are all Sundays/holidays');
  if (half && from !== to) errs.push('Half day must be a single date');
  const bad = work.filter((d) => restricted.has(d)); // Policy 10
  if (bad.length && !force) errs.push(`Leave not allowed on restricted days: ${bad.join(', ')}`);
  if (existing.some((e) => e.from_date <= to && e.to_date >= from)) errs.push('Overlaps another pending/approved leave');
  if (type === 'CL') { // Policy 3: 1 CL per month after 1 year of service, no carry forward
    if (!clEligible(staff.doj, from, S)) errs.push(`Casual Leave needs ${S.cl_service_months} months of service from joining date${staff.doj ? '' : ' (joining date not set)'}`);
    if (half) errs.push('Casual Leave is a full-day leave (half days do not count)'); // Policy 4
    const perMonth = {}; work.forEach((d) => { const k = d.slice(0, 7); perMonth[k] = (perMonth[k] || 0) + 1; });
    for (const [k, n] of Object.entries(perMonth)) if ((approvedCL[k] || 0) + n > S.cl_per_month) errs.push(`Only ${S.cl_per_month} CL per month: ${k} already has ${approvedCL[k] || 0}, requested ${n}`);
  }
  return errs;
}
