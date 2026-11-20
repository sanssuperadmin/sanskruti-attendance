// THE FORMULAS (HR Leave Policy + Excel). Pure functions: no database, easy to test.
import { addDays, addMonthsISO } from './http.js';
export const CODES = ['P', 'L', 'HD', 'BL', 'AA'];
export function daysOf(key) {
  const [y, m] = key.split('-').map(Number), n = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return Array.from({ length: n }, (_, i) => `${key}-${String(i + 1).padStart(2, '0')}`);
}
export const sessionMonths = (startYear) => Array.from({ length: 12 }, (_, i) => { const m = ((i + 3) % 12) + 1, y = i < 9 ? startYear : startYear + 1; return `${y}-${String(m).padStart(2, '0')}`; });
export const isSunday = (d) => new Date(d + 'T00:00:00Z').getUTCDay() === 0;
export const round2 = (n) => Math.round(n * 100) / 100;
export const clEligible = (doj, onDate, S) => !!doj && addMonthsISO(doj, S.cl_service_months) <= onDate;

/**
 * months [{key,school_days}] · staff [{id,doj,salary_monthly}] · marks {staffId:{date:code}} (ALL dates) · manual {'id|month':row}
 * holidays Set · S settings · frozen {month:{staffId:row}} (closed months) · penalties {'id|month':amount}
 */
export function computeYear({ months, staff, marks, manual, holidays, S, frozen = {}, penalties = {} }) {
  const carry = {}, out = {}, off = (d) => !d || isSunday(d) || holidays.has(d), deduct = S.sandwich_mode === 'deduct', LEAVE = ['L', 'HD', 'AA'];
  for (const m of months) {
    if (frozen[m.key]) { // closed month: results are frozen, later rule changes cannot alter them
      for (const s of staff) carry[s.id] = frozen[m.key][s.id]?.carry ?? 0;
      out[m.key] = { key: m.key, school_days: m.school_days ?? 0, calendar_days: daysOf(m.key).length, rows: frozen[m.key], closed: true }; continue;
    }
    const days = daysOf(m.key), school = m.school_days ?? days.filter((d) => !off(d)).length, rows = {};
    for (const s of staff) {
      const mk = marks[s.id] || {}, dated = days.filter((d) => mk[d]), man = manual[`${s.id}|${m.key}`];
      let c = null, sandwich = 0, sandwichDed = 0, hdExtra = 0, remarks = man?.remarks || '';
      if (dated.length) {
        c = { L: 0, BL: 0, HD: 0, AA: 0 };
        dated.forEach((d) => { if (c[mk[d]] !== undefined) c[mk[d]]++; });
        days.forEach((d, i) => { if (['L', 'HD'].includes(mk[d]) && (off(days[i - 1]) || off(days[i + 1]))) sandwich++; }); // Excel flag
        if (deduct) { // Policy 5: half day on last-working/reporting day = full day; leave on BOTH sides of a holiday block converts the holidays into deductible days
          days.forEach((d) => { if (mk[d] === 'HD' && (off(addDays(d, -1)) || off(addDays(d, 1)))) hdExtra += 0.5; });
          for (const d of days) {
            if (!off(d)) continue; let a = d; while (off(addDays(a, -1))) a = addDays(a, -1); let b = d; while (off(addDays(b, 1))) b = addDays(b, 1);
            if (LEAVE.includes(mk[addDays(a, -1)]) && LEAVE.includes(mk[addDays(b, 1)])) sandwichDed++;
          }
        }
      } else if (man) c = { L: man.leaves, BL: man.bl, HD: man.hd, AA: man.aa };
      if (!c) { rows[s.id] = null; continue; }
      const fwd = carry[s.id] || 0, blTotal = c.BL + fwd, blDed = Math.floor(blTotal / S.bl_per_deduction) * S.bl_deduction_days, aaDed = c.AA * S.aa_deduction_days;
      carry[s.id] = blTotal % S.bl_per_deduction;
      const net = (base) => Math.max(0, base - c.L - c.HD / 2 - blDed - aaDed - sandwichDed - hdExtra);
      const clAllowed = clEligible(s.doj, days[0], S) ? S.cl_per_month : 0;
      const dedDays = c.L + c.HD / 2 + blDed + aaDed + sandwichDed + hdExtra;
      const divisor = S.salary_divisor === '30' || S.salary_divisor === 30 ? 30 : S.salary_divisor === 'school' ? school : days.length;
      const perDay = s.salary_monthly ? s.salary_monthly / divisor : null, pen = penalties[`${s.id}|${m.key}`] || 0;
      rows[s.id] = { ...c, fwd, blTotal, blDed, carry: carry[s.id], aaDed, sandwichDed, hdExtra, calActual: net(days.length), actual: net(school),
        clExcess: s.doj ? Math.max(0, c.L - clAllowed) : null, sandwich, dedDays, penalty: pen,
        perDay: perDay == null ? null : round2(perDay), salaryDed: perDay == null ? null : round2(dedDays * perDay + pen), remarks, submitted: man?.submitted_actual ?? null, source: dated.length ? 'daily' : 'manual' };
    }
    // Excel rule: BL carry comes only from the previous month's sheet. A teacher missing from a recorded month restarts at 0; a month nobody has data for yet is skipped.
    if (Object.values(rows).some(Boolean)) for (const s of staff) if (!rows[s.id]) carry[s.id] = 0;
    out[m.key] = { key: m.key, school_days: school, calendar_days: days.length, rows };
  }
  return out;
}
export const settingsObject = (rows) => Object.fromEntries(rows.map((s) => [s.key, s.value !== '' && !isNaN(+s.value) ? +s.value : s.value]));
