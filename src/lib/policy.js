// THE FORMULAS. Mirrors the Excel workbook + HR Leave Policy. Change a rule here (or in Settings) and everything recalculates.
export const CODES = ['P', 'L', 'HD', 'BL', 'AA'];
const iso = (d) => d.toISOString().slice(0, 10);
export function daysOf(key) {
  const [y, m] = key.split('-').map(Number), n = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return Array.from({ length: n }, (_, i) => `${key}-${String(i + 1).padStart(2, '0')}`);
}
export const sessionMonths = (startYear) => Array.from({ length: 12 }, (_, i) => {
  const m = ((i + 3) % 12) + 1, y = i < 9 ? startYear : startYear + 1; return `${y}-${String(m).padStart(2, '0')}`; });
const addMonths = (dateStr, n) => { const d = new Date(dateStr + 'T00:00:00Z'); d.setUTCMonth(d.getUTCMonth() + n); return iso(d); };

/** months:[{key,school_days}] staff:[{id,doj}] marks:{staffId:{date:code}} manual:{'id|month':row} holidays:Set  S:settings numbers */
export function computeYear({ months, staff, marks, manual, holidays, S }) {
  const carry = {}, out = {};
  for (const m of months) {
    const days = daysOf(m.key), off = (d) => !d || new Date(d + 'T00:00:00Z').getUTCDay() === 0 || holidays.has(d);
    const school = m.school_days ?? days.filter((d) => !off(d)).length;
    const rows = {};
    for (const s of staff) {
      const mk = marks[s.id] || {}, dated = days.filter((d) => mk[d]), man = manual[`${s.id}|${m.key}`];
      let c = null, sandwich = 0, remarks = man?.remarks || '', submitted = man?.submitted_actual ?? null;
      if (dated.length) {
        c = { L: 0, BL: 0, HD: 0, AA: 0 };
        dated.forEach((d) => { if (c[mk[d]] !== undefined) c[mk[d]]++; });
        days.forEach((d, i) => { if (['L', 'HD'].includes(mk[d]) && (off(days[i - 1]) || off(days[i + 1]))) sandwich++; });
      } else if (man) c = { L: man.leaves, BL: man.bl, HD: man.hd, AA: man.aa };
      if (!c) { rows[s.id] = null; continue; }
      const fwd = carry[s.id] || 0, blTotal = c.BL + fwd;
      const blDed = Math.floor(blTotal / S.bl_per_deduction) * S.bl_deduction_days, aaDed = c.AA * S.aa_deduction_days;
      carry[s.id] = blTotal % S.bl_per_deduction;
      const cl = s.doj && addMonths(s.doj, S.cl_service_months) <= days[0] ? S.cl_per_month : 0;
      const net = (base) => Math.max(0, base - c.L - c.HD / 2 - blDed - aaDed);
      rows[s.id] = { ...c, fwd, blTotal, blDed, carry: carry[s.id], aaDed, calActual: net(days.length), actual: net(school),
        clExcess: s.doj ? Math.max(0, c.L - cl) : null, sandwich, remarks, submitted, source: dated.length ? 'daily' : 'manual' };
    }
    out[m.key] = { key: m.key, school_days: school, calendar_days: days.length, rows };
  }
  return out;
}
