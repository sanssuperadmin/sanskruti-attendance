// Compares the engine with every teacher-month in your Excel (Apr-Oct). Run: node --import ./tests/sql-loader.mjs tests/policy.test.mjs
import { readFileSync } from 'node:fs';
import { computeYear } from '../src/lib/policy.js';
const fx = JSON.parse(readFileSync(new URL('./fixtures/excel-expected.json', import.meta.url)));
const S = { bl_per_deduction: 3, bl_deduction_days: 1, aa_deduction_days: 2, cl_per_month: 1, cl_service_months: 12, sandwich_mode: 'flag', salary_divisor: 'calendar' };
const keys = Object.keys(fx.months), months = keys.map((k) => ({ key: k, school_days: fx.school_days[k] }));
const ids = [...new Set(keys.flatMap((k) => fx.months[k].map((r) => r.id)))], manual = {};
keys.forEach((k) => fx.months[k].forEach((r) => (manual[`${r.id}|${k}`] = { leaves: r.in.leaves, bl: r.in.bl, hd: r.in.hd, aa: r.in.aa })));
const res = computeYear({ months, staff: ids.map((id) => ({ id, doj: null })), marks: {}, manual, holidays: new Set(), S });
let n = 0, bad = 0;
for (const k of keys) for (const r of fx.months[k]) { const g = res[k].rows[r.id]; n++;
  for (const f of ['fwd', 'blTotal', 'blDed', 'carry', 'aaDed', 'calActual', 'actual']) if (Math.abs((g[f] ?? 0) - (r.exp[f] ?? 0)) > 1e-9) { bad++; if (bad < 8) console.log('MISMATCH', k, r.name, f, 'excel', r.exp[f], 'app', g[f]); } }
console.log(`${n} teacher-months checked against Excel -> ${bad === 0 ? 'ALL MATCH ✅' : bad + ' mismatches ❌'}`);
// Policy 5 unit tests
const hol = new Set(['2026-11-12']), mk = { 1: { '2026-11-11': 'L', '2026-11-13': 'L', '2026-11-21': 'HD' } };
const base = { months: [{ key: '2026-11', school_days: 20 }], staff: [{ id: 1, doj: null }], marks: mk, manual: {}, holidays: hol };
const flag = computeYear({ ...base, S })['2026-11'].rows[1], ded = computeYear({ ...base, S: { ...S, sandwich_mode: 'deduct' } })['2026-11'].rows[1];
console.log('flag mode  : actual', flag.actual, '(same as Excel logic: 20-2-0.5 =', 20 - 2 - 0.5 + ')');
console.log('deduct mode: actual', ded.actual, 'sandwichDed', ded.sandwichDed, 'hdExtra', ded.hdExtra);
const ok = flag.actual === 17.5 && ded.sandwichDed === 1 && ded.hdExtra === 0.5 && ded.actual === 16;
console.log(ok ? 'Policy 5 rules ✅' : 'Policy 5 rules ❌'); process.exit(bad === 0 && ok ? 0 : 1);
