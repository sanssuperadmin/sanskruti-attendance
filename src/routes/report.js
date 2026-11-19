import { json } from '../lib/http.js';
import { computeYear } from '../lib/policy.js';
export default {
  async 'GET /api/report/year'(req, env) {
    const all = (s) => env.DB.prepare(s).all().then((x) => x.results);
    const [settings, months, staff, hol, att, man] = await Promise.all([all('SELECT * FROM settings'), all('SELECT * FROM months ORDER BY key'),
      all('SELECT id,name,designation,doj,active FROM staff ORDER BY id'), all('SELECT date FROM holidays'), all('SELECT staff_id,date,code FROM attendance'), all('SELECT * FROM monthly_manual')]);
    const S = Object.fromEntries(settings.map((s) => [s.key, isNaN(+s.value) ? s.value : +s.value]));
    const marks = {}; att.forEach((a) => ((marks[a.staff_id] ||= {})[a.date] = a.code));
    const manual = {}; man.forEach((m) => (manual[`${m.staff_id}|${m.month}`] = m));
    const calc = computeYear({ months, staff, marks, manual, holidays: new Set(hol.map((h) => h.date)), S });
    return json({ settings: S, staff, months: months.map((m) => ({ ...m, ...calc[m.key], rows: undefined })), rows: Object.fromEntries(Object.entries(calc).map(([k, v]) => [k, v.rows])), holidays: hol });
  },
};
