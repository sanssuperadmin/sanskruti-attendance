// Builds the real workbook from real app data and checks it. Needs exceljs (not a project dependency):
//   npm i --no-save exceljs@4.4.0   then   node --import ./tests/sql-loader.mjs tests/excel.test.mjs [outfile.xlsx]
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
import { makeD1 } from './d1-shim.mjs';
import worker from '../src/worker.js';
import { buildWorkbook } from '../public/js/export/excel.js';
let ExcelJS; try { ExcelJS = createRequire(import.meta.url)(process.env.EXCELJS_PATH || 'exceljs'); } catch { console.log('exceljs not installed: skipped (npm i --no-save exceljs@4.4.0)'); process.exit(0); }
let pass = 0; const fails = []; const ok = (c, n, x = '') => { if (c) pass++; else { fails.push(n); console.log('  ✗', n, x); } };
const env = { DB: makeD1(), JWT_SECRET: 'x'.repeat(40), SUPER_ADMIN_EMAIL: 'owner@example.com', SUPER_ADMIN_USERNAME: 'admin', SUPER_ADMIN_PASSWORD: 'Test@12345' };
const call = async (m, p, { token, body } = {}) => { const r = await worker.fetch(new Request('https://t.test' + p, { method: m, headers: { 'content-type': 'application/json', 'cf-connecting-ip': '3.3.3.3', ...(token ? { authorization: 'Bearer ' + token } : {}) }, body: body ? JSON.stringify(body) : undefined }), env); return r.json(); };
await call('GET', '/api/auth/status'); const T = (await call('POST', '/api/auth/login', { body: { username: 'admin', password: 'Test@12345' } })).token;
const staff = await call('GET', '/api/staff', { token: T });
const codes = ['P', 'L', 'HD', 'BL', 'AA', 'P']; for (let i = 0; i < 6; i++) await call('PUT', '/api/attendance', { token: T, body: { staff_id: staff[i].id, date: `2026-11-${String(3 + i).padStart(2, '0')}`, code: codes[i] } });
await call('PUT', '/api/attendance', { token: T, body: { staff_id: staff[0].id, date: '2026-11-04', code: 'L' } });
await call('POST', `/api/staff/${staff[0].id}/events`, { token: T, body: { type: 'note', date: '2026-11-05', detail: 'Test note' } });
const data = await call('GET', '/api/report/year', { token: T }), master = await call('GET', '/api/export/data', { token: T }), marks = {};
for (const m of data.months) marks[m.key] = await call('GET', `/api/attendance?month=${m.key}`, { token: T });
const input = { data, master, marks, school: 'Sanskruti – An English Medium School', session: '2026-27', generatedBy: 'Test Admin', generatedAt: new Date('2026-11-20T10:00:00Z') };
const wb = buildWorkbook(ExcelJS, input, { rupees: true }), buf = await wb.xlsx.writeBuffer(); if (process.argv[2]) writeFileSync(process.argv[2], Buffer.from(buf));
const back = new ExcelJS.Workbook(); await back.xlsx.load(buf); const names = back.worksheets.map((w) => w.name);
console.log('Sheets:', names.join(' | '));
ok(['Cover', 'Staff Master', 'Year Summary', 'Leave Register', 'Deductions', 'Track Record'].every((n) => names.includes(n)), 'all fixed sheets present'); ok(names.includes('Nov 26') && names.includes('Apr 26'), 'one sheet per month with data');
ok(names.every((n) => n.length <= 31 && !/[\\/?*[\]:]/.test(n)) && new Set(names.map((n) => n.toLowerCase())).size === names.length, 'sheet names legal and unique');
const nov = back.getWorksheet('Nov 26'); ok(nov.views[0].state === 'frozen' && nov.views[0].ySplit === 4, 'month sheet has frozen header'); ok(!!nov.autoFilter, 'month sheet has autofilter');
const hdr = nov.getRow(4).values.slice(1).map(String); ok(hdr[0] === 'SR' && hdr[1] === 'Teacher' && hdr.includes('ACTUAL DAYS') && hdr.includes('BL b/f') && hdr.includes('Salary deduction (Rs)'), 'month sheet headers in the policy order');
const dayCell = (r, d) => nov.getRow(r).getCell(2 + d); ok(dayCell(5, 3).value === 'P' && dayCell(5, 4).value === 'L', 'day marks appear in the grid');
let totalRow = null; nov.eachRow((r) => { if (r.getCell(2).value === 'TOTAL') totalRow = r; }); ok(!!totalRow && JSON.stringify(totalRow.values).includes('SUM('), 'totals row uses SUM formulas');
const colOf = (ws, row, label) => ws.getRow(row).values.findIndex((v) => v === label);
const ci = colOf(nov, 4, 'ACTUAL DAYS'); ok(nov.getRow(5).getCell(ci).value === data.rows['2026-11'][staff[0].id].actual, 'ACTUAL DAYS equals the server value (no re-calculation)');
const ys = back.getWorksheet('Year Summary'), pc = colOf(ys, 4, 'Attendance %'); const f = ys.getRow(5).getCell(pc).value; ok(f && typeof f === 'object' && /IF\(/.test(f.formula), 'attendance % is a formula'); ok(ys.getRow(5).getCell(pc).numFmt === '0.0%', 'attendance % formatted as percent');
const ds = back.getWorksheet('Deductions'); ok(ds.getRow(3).values.some((v) => /^Rs /.test(String(v))), 'rupees included when asked');
const tr = back.getWorksheet('Track Record'); let blocks = 0, notes = 0; tr.eachRow((r) => { if (/·\s+joined/.test(String(r.getCell(1).value))) blocks++; if (r.getCell(2).value === 'Note' && r.getCell(3).value === 'Test note') notes++; }); ok(blocks === staff.length && notes === 1, 'track record: one block per teacher and the events inside', `${blocks}/${staff.length} ${notes}`);
const sm = back.getWorksheet('Staff Master'); ok(sm.rowCount >= staff.length + 3, 'staff master has every teacher');
const noMoney = await (async () => { const w = buildWorkbook(ExcelJS, { ...input, master: { ...master, penalties: null, staff: master.staff.map(({ salary_monthly, ...r }) => r) } }, { rupees: false }); const b = new ExcelJS.Workbook(); await b.xlsx.load(await w.xlsx.writeBuffer()); return b; })();
ok(!noMoney.getWorksheet('Deductions').getRow(3).values.some((v) => /Rs|salary/i.test(String(v))), 'no rupee columns when rupees are off'); ok(!noMoney.getWorksheet('Nov 26').getRow(4).values.some((v) => /Salary/.test(String(v))), 'no salary column on month sheets when off');
const sub = buildWorkbook(ExcelJS, input, { months: ['2026-11'], staffIds: new Set([staff[0].id, staff[1].id]) }); ok(sub.worksheets.some((w) => w.name === 'Nov 26') && !sub.worksheets.some((w) => w.name === 'Apr 26') && sub.getWorksheet('Nov 26').rowCount < 12, 'month and teacher filters work');
const evil = buildWorkbook(ExcelJS, { ...input, school: 'A/B: [x]*? \u0001Name', data: { ...data, staff: data.staff.map((s, i) => (i ? s : { ...s, name: 'Evil\u0000Name =cmd|x' })) } }, {}); const eb = new ExcelJS.Workbook(); await eb.xlsx.load(await evil.xlsx.writeBuffer()); ok(eb.worksheets.length > 3, 'odd characters in names do not break the file');
console.log(`\n${pass} checks passed, ${fails.length} failed ${fails.length ? '❌' : '✅'}`); if (fails.length) process.exit(1);
