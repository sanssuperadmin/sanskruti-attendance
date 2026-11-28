// End-to-end test of the real Worker. Run: node --import ./tests/sql-loader.mjs tests/api.test.mjs
import { readFileSync } from 'node:fs';
import { makeD1 } from './d1-shim.mjs';
import worker from '../src/worker.js';
import { ensureDb, split } from '../src/lib/initdb.js';
let pass = 0, fails = [];
const ok = (cond, name, extra = '') => { if (cond) pass++; else { fails.push(name + ' ' + extra); console.log('  ✗', name, extra); } };
const env = { DB: makeD1(), JWT_SECRET: 'x'.repeat(40), SUPER_ADMIN_EMAIL: 'owner@example.com', SUPER_ADMIN_USERNAME: 'admin', SUPER_ADMIN_PASSWORD: 'Test@12345' };
const call = async (method, path, { token, body, ip = '1.1.1.1', env: e = env } = {}) => {
  const r = await worker.fetch(new Request('https://t.test' + path, { method, headers: { 'content-type': 'application/json', 'cf-connecting-ip': ip, ...(token ? { authorization: 'Bearer ' + token } : {}) }, body: body ? JSON.stringify(body) : undefined }), e);
  let j = null; try { j = await r.clone().json(); } catch {} return { s: r.status, j, r };
};
const login = async (u, p, ip) => (await call('POST', '/api/auth/login', { body: { username: u, password: p }, ip })).j?.token;

console.log('1. Fresh install, super admin from secrets');
let st = await call('GET', '/api/auth/status'); ok(st.s === 200 && st.j.needsSetup === false, 'bootstrap created super admin');
const SA = await login('admin', 'Test@12345'); ok(!!SA, 'super admin login (username)'); ok(!!(await login('owner@example.com', 'Test@12345')), 'login by email works');
const me = (await call('GET', '/api/me', { token: SA })).j; ok(me.user.role === 'super_admin' && me.user.perms.length === 20, 'super admin has all 20 rights');
ok((await call('GET', '/api/staff')).s === 401, 'no token -> 401'); ok((await call('GET', '/api/staff', { token: 'a.b' })).s === 401, 'bad token -> 401');
ok((await call('POST', '/api/auth/setup', { body: { username: 'x', password: 'Abcdefg1' } })).s === 403, 'setup blocked once users exist');
const concurrent = { ...env, DB: makeD1() };
await Promise.all([ensureDb(concurrent), ensureDb(concurrent)]);
ok(concurrent.DB.raw.prepare('SELECT MAX(version) v FROM schema_version').get().v === 2, 'concurrent initialization completes without sharing a request promise');

console.log('2. Brute-force lock');
for (let i = 0; i < 5; i++) await call('POST', '/api/auth/login', { body: { username: 'ghost', password: 'nope' }, ip: '9.9.9.9' });
const lk = await call('POST', '/api/auth/login', { body: { username: 'ghost', password: 'nope' }, ip: '9.9.9.9' }); ok(lk.s === 429, 'locked after 5 failures', lk.s);
ok((await call('POST', '/api/auth/login', { body: { username: 'admin', password: 'wrong' }, ip: '8.8.8.8' })).s === 401, 'wrong password -> 401');

console.log('3. Users, roles, rights');
const mk = (b) => call('POST', '/api/users', { token: SA, body: b });
const hr = await mk({ name: 'HR One', email: 'hr@example.com', username: 'hr1', role: 'hr', password: 'Hrpass123' }); ok(hr.s === 200, 'create HR', JSON.stringify(hr.j));
const noMail = await mk({ name: 'No Email', username: 'nomail', role: 'teacher', password: 'Teach1234' }); ok(noMail.s === 200, 'create user without an email', JSON.stringify(noMail.j));
const act = await call('GET', '/api/me/activity', { token: await login('nomail', 'Teach1234') }); ok(act.s === 200 && Array.isArray(act.j.activity) && act.j.activity.some((a) => a.action === 'login'), 'my activity lists own sign-in', JSON.stringify(act.j));
ok((await call('GET', '/api/me/activity')).s === 401, 'my activity needs sign-in');
ok((await mk({ name: 'Bad', username: 'bad', role: 'super_admin', password: 'Abcdefg1' })).s === 400, 'cannot create 2nd super admin');
ok((await mk({ name: 'Weak', username: 'weak', role: 'hr', password: 'short' })).s === 400, 'weak password refused');
const HR = await login('hr1', 'Hrpass123'); ok(!!HR, 'HR login');
ok((await call('GET', '/api/users', { token: HR })).s === 403, 'HR cannot open user admin');
ok((await call('PUT', '/api/users/' + hr.j.id + '/permissions', { token: HR, body: { perms: { 'users.manage': true } } })).s === 403, 'HR cannot grant rights');
ok((await call('PUT', '/api/users/' + hr.j.id + '/permissions', { token: SA, body: { perms: { 'users.manage': true } } })).s === 200, 'admin grants single right');
ok((await call('GET', '/api/users', { token: HR })).s === 200, 'granted right takes effect immediately');
ok((await call('PUT', '/api/users/' + hr.j.id + '/permissions', { token: SA, body: { perms: { 'users.manage': null } } })).s === 200 && (await call('GET', '/api/users', { token: HR })).s === 403, 'override removed -> role default');
ok((await call('PUT', '/api/users/1/permissions', { token: SA, body: { perms: { 'staff.edit': false } } })).s === 403, 'super admin rights cannot be reduced');
ok((await call('PUT', '/api/users/1', { token: SA, body: { status: 'disabled' } })).s === 403, 'cannot disable yourself');
const t1 = await mk({ name: 'Teacher T', email: 't@example.com', username: 'teach1', role: 'teacher', password: 'Teach1234', staff_id: 5 }); ok(t1.s === 200, 'create teacher login linked to staff 5');
const TC = await login('teach1', 'Teach1234'); ok((await call('GET', '/api/staff', { token: TC })).s === 403, 'teacher cannot list staff'); ok((await call('GET', '/api/report/year', { token: TC })).s === 403, 'teacher cannot open year report');
ok((await call('GET', '/api/me', { token: TC })).j.staff?.id === 5, 'teacher sees own profile');
ok((await call('PUT', '/api/users/' + t1.j.id, { token: HR, body: { role: 'admin' } })).s === 403, 'HR cannot promote');
await call('PUT', '/api/users/' + t1.j.id, { token: SA, body: { force_logout: true } }); ok((await call('GET', '/api/me', { token: TC })).s === 401, 'force logout kills old token');
const TC2 = await login('teach1', 'Teach1234'); await call('PUT', '/api/users/' + t1.j.id, { token: SA, body: { status: 'disabled' } }); ok((await call('GET', '/api/me', { token: TC2 })).s === 401 && !(await login('teach1', 'Teach1234')), 'disabled user locked out');
await call('PUT', '/api/users/' + t1.j.id, { token: SA, body: { status: 'active' } });
const pw = await call('POST', '/api/me/password', { token: HR, body: { current_password: 'Hrpass123', new_password: 'Newpass456' } }); ok(pw.s === 200 && !!pw.j.token, 'change password');
ok(!(await login('hr1', 'Hrpass123')) && !!(await login('hr1', 'Newpass456')), 'old password dead, new works');

console.log('4. Staff lifecycle, salary privacy');
const HR2 = await login('hr1', 'Newpass456');
const ns = await call('POST', '/api/staff', { token: HR2, body: { name: 'New <b>Teacher</b>', designation: 'PGT', doj: new Date().toISOString().slice(0, 10), pf_uan: '1234' } }); ok(ns.s === 200, 'HR adds staff');
const sid = ns.j.id, sp = (await call('GET', '/api/staff/' + sid, { token: HR2 })).j; ok(sp.name === 'New bTeacher/b' && sp.status === 'probation', 'HTML stripped, new joiner on probation', sp.name + sp.status);
ok((await call('GET', '/api/staff/' + sid + '/events', { token: HR2 })).j[0].type === 'hired', 'hired event logged');
ok((await call('POST', '/api/staff', { token: HR2, body: { name: 'New bTeacher/b' } })).s === 409, 'duplicate name refused');
await call('PUT', '/api/staff/5', { token: SA, body: { doj: '2020-06-01', designation: 'TGT', salary_monthly: 30000 } });
ok((await call('GET', '/api/staff', { token: HR2 })).j.every((s) => s.salary_monthly === undefined), 'HR cannot see salaries'); ok((await call('GET', '/api/staff', { token: SA })).j.find((s) => s.id === 5).salary_monthly === 30000, 'super admin sees salary');
await call('PUT', '/api/staff/' + sid, { token: HR2, body: { designation: 'TGT' } }); ok((await call('GET', '/api/staff/' + sid + '/events', { token: HR2 })).j.some((e) => e.type === 'designation_change'), 'designation change tracked');
const nt = await call('POST', '/api/staff/' + sid + '/notice', { token: HR2, body: { notice_date: '2026-11-01' } }); ok(nt.j.last_working_day === '2027-02-01' && nt.j.notice_months === 3, 'TGT notice = 3 months', JSON.stringify(nt.j));
const ex = await call('POST', '/api/staff/' + sid + '/exit', { token: HR2, body: { exit_date: '2027-02-01', reason: 'Resigned', checklist: { handover: true, assets_returned: false, formalities: true } } }); ok(ex.j.forfeit_final_salary === true, 'incomplete exit checklist -> forfeiture flagged');
ok((await call('GET', '/api/staff/' + sid, { token: HR2 })).j.status === 'left', 'status = left'); ok((await call('POST', '/api/staff/' + sid + '/rejoin', { token: HR2, body: { date: '2027-03-01' } })).s === 200, 'rejoin works');

console.log('5. Attendance + formulas');
ok((await call('POST', '/api/holidays', { token: HR2, body: { date: '2026-11-09', occasion: 'Test holiday' } })).s === 200, 'HR adds holiday');
ok((await call('POST', '/api/attendance/bulk', { token: HR2, body: { date: '2026-11-08' } })).s === 400, 'bulk on Sunday refused');
ok((await call('POST', '/api/attendance/bulk', { token: HR2, body: { date: '2026-11-10' } })).s === 200, 'bulk mark present');
for (const [d, c] of [['2026-11-11', 'L'], ['2026-11-12', 'BL'], ['2026-11-13', 'BL'], ['2026-11-14', 'BL'], ['2026-11-16', 'AA']]) await call('PUT', '/api/attendance', { token: HR2, body: { staff_id: 5, date: d, code: c } });
ok((await call('PUT', '/api/attendance', { token: HR2, body: { staff_id: 5, date: '2026-11-17', code: 'ZZ' } })).s === 400, 'bad code refused'); ok((await call('PUT', '/api/attendance', { token: HR2, body: { staff_id: 5, date: 'nope', code: 'P' } })).s === 400, 'bad date refused');
let y = (await call('GET', '/api/report/year', { token: SA })).j, r5 = y.rows['2026-11']['5'];
ok(r5.L === 1 && r5.BL === 3 && r5.blDed === 1 && r5.AA === 1 && r5.aaDed === 2, 'Nov: 1 leave, 3 BL -> 1 day, 1 AA -> 2 days', JSON.stringify(r5));
ok(r5.actual === 19 - 1 - 1 - 2 || r5.actual === (y.months.find((m) => m.key === '2026-11').school_days - 4), 'actual days formula'); ok(r5.fwd === y.rows['2026-10']['5'].carry, 'BL carry from October');
ok(r5.perDay === Math.round(30000 / 30 * 100) / 100 && r5.salaryDed === Math.round((1 + 1 + 2) * (30000 / 30) * 100) / 100, 'rupee deduction = days x per-day', JSON.stringify([r5.perDay, r5.salaryDed]));
ok((await call('GET', '/api/report/year', { token: HR2 })).j.rows['2026-11']['5'].salaryDed === undefined, 'HR report hides rupees');

console.log('6. Leaves');
await call('PUT', '/api/staff/5', { token: SA, body: { doj: '2020-06-01' } }); await call('PUT', '/api/users/' + t1.j.id, { token: SA, body: { staff_id: 5 } }); const T = await login('teach1', 'Teach1234');
await call('POST', '/api/restricted-days', { token: HR2, body: { date: '2026-11-25', kind: 'PTM', reason: 'PTM' } });
const ap = (b, t = T) => call('POST', '/api/leaves', { token: t, body: { type: 'CL', reason: 'Family function', ...b } });
ok((await ap({ from_date: '2026-11-25', to_date: '2026-11-25' })).s === 422, 'CL on restricted day (PTM) refused'); ok((await ap({ from_date: '2026-11-25', to_date: '2026-11-25', reason: '' })).s === 400, 'reason mandatory');
ok((await ap({ from_date: '2026-11-18', to_date: '2026-11-19' })).s === 422, '2 CL in one month refused (1/month)'); ok((await ap({ from_date: '2026-11-18', to_date: '2026-11-18', half_day: 1 })).s === 422, 'half-day CL refused');
const l1 = await ap({ from_date: '2026-11-18', to_date: '2026-11-18' }); ok(l1.s === 200, 'valid CL accepted', JSON.stringify(l1.j));
ok((await ap({ from_date: '2026-11-18', to_date: '2026-11-18' })).s === 422, 'overlap refused'); ok((await ap({ staff_id: 6, from_date: '2026-11-30', to_date: '2026-11-30' })).s === 403, 'teacher cannot apply for someone else');
ok((await call('PUT', '/api/leaves/' + l1.j.id + '/decide', { token: T, body: { decision: 'approve' } })).s === 403, 'teacher cannot approve');
ok((await call('GET', '/api/me', { token: HR2 })).j.unread >= 0, 'notifications counter'); const nf = (await call('GET', '/api/notifications', { token: HR2 })).j; ok(nf.some((n) => n.title === 'New leave application'), 'HR notified of application');
ok((await call('PUT', '/api/leaves/' + l1.j.id + '/decide', { token: HR2, body: { decision: 'approve', note: 'ok' } })).s === 200, 'HR approves');
ok((await call('GET', '/api/attendance?month=2026-11', { token: HR2 })).j['5']['2026-11-18'] === 'L', 'approval fills the register with L');
ok((await call('GET', '/api/notifications', { token: T })).j.some((n) => n.title === 'Leave approved'), 'teacher notified');
ok((await call('PUT', '/api/leaves/' + l1.j.id + '/cancel', { token: HR2 })).s === 200 && !(await call('GET', '/api/attendance?month=2026-11', { token: HR2 })).j['5']['2026-11-18'], 'cancel removes the L mark');
const fresh = await call('POST', '/api/leaves', { token: HR2, body: { staff_id: sid, type: 'CL', from_date: '2026-12-02', to_date: '2026-12-02', reason: 'x' } }); ok(fresh.s === 422, 'CL refused for <12 months service');

console.log('7. Penalties');
ok((await call('POST', '/api/penalties', { token: HR2, body: { staff_ids: [5, 6], date: '2026-11-10' } })).s === 400, 'uniform penalty off by default');
await call('PUT', '/api/settings', { token: SA, body: { uniform_penalty_enabled: 1 } }); ok((await call('PUT', '/api/settings', { token: SA, body: { sandwich_mode: 'evil' } })).s === 400, 'invalid setting refused'); ok((await call('PUT', '/api/settings', { token: HR2, body: { uniform_penalty_enabled: 0 } })).s === 403, 'HR cannot edit policy settings');
const pb = await call('POST', '/api/penalties', { token: HR2, body: { staff_ids: [5, 6, 7], date: '2026-11-10', note: 'No uniform' } }); ok(pb.j.applied === 3, 'bulk penalty applied to 3');
y = (await call('GET', '/api/report/year', { token: SA })).j; ok(y.rows['2026-11']['5'].penalty === 50 && y.rows['2026-11']['5'].salaryDed === Math.round((4 * 1000 + 50) * 100) / 100, 'penalty added to rupee deduction', JSON.stringify(y.rows['2026-11']['5']));
const pl = (await call('GET', '/api/penalties?month=2026-11', { token: HR2 })).j; await call('DELETE', '/api/penalties/' + pl[0].id, { token: HR2 }); ok((await call('GET', '/api/penalties?month=2026-11', { token: HR2 })).j.find((p) => p.id === pl[0].id).cancelled === 1, 'penalty cancelled');

console.log('8. Month close / reopen');
const before = JSON.stringify((await call('GET', '/api/report/year', { token: SA })).j.rows['2026-10']);
ok((await call('POST', '/api/months/2026-10/close', { token: HR2 })).s === 200, 'HR closes October');
ok((await call('PUT', '/api/manual', { token: HR2, body: { staff_id: 5, month: '2026-10', leaves: 9, bl: 0, hd: 0, aa: 0 } })).s === 423, 'edits to closed month refused');
await call('PUT', '/api/settings', { token: SA, body: { aa_deduction_days: 5 } }); ok(JSON.stringify((await call('GET', '/api/report/year', { token: SA })).j.rows['2026-10']) === before, 'closed month frozen against rule changes'); await call('PUT', '/api/settings', { token: SA, body: { aa_deduction_days: 2 } });
ok((await call('POST', '/api/months/2026-09/close', { token: HR2 })).s === 200, 'close September too'); ok((await call('POST', '/api/months/2026-09/reopen', { token: HR2 })).s === 409, 'cannot reopen while a later month is closed');
ok((await call('POST', '/api/months/2026-10/reopen', { token: HR2 })).s === 200 && (await call('POST', '/api/months/2026-09/reopen', { token: HR2 })).s === 200, 'reopen in order'); ok((await call('POST', '/api/months/2027-03/close', { token: HR2 })).s === 400, 'cannot close empty month');

console.log('9. Google/domain access');
ok((await call('POST', '/api/allowed-domains', { token: SA, body: { domain: 'gmail.com' } })).s === 400, 'public domains refused'); ok((await call('POST', '/api/allowed-domains', { token: SA, body: { domain: 'school.edu.in' } })).s === 200, 'school domain added');
ok((await call('GET', '/api/auth/google/start')).r.headers.get('location').includes('not%20configured'), 'google not configured -> friendly message');
await env.DB.prepare("INSERT INTO access_requests (email,name) VALUES ('new@school.edu.in','New Person')").run(); const arq = (await call('GET', '/api/access-requests', { token: SA })).j[0];
ok((await call('PUT', '/api/access-requests/' + arq.id + '/decide', { token: SA, body: { decision: 'approve', role: 'teacher' } })).s === 200 && !!(await env.DB.prepare("SELECT 1 x FROM users WHERE email='new@school.edu.in'").first()), 'approve access request creates user');

console.log('10. Health, errors, audit, backup');
const h = (await call('POST', '/api/health/run', { token: SA })).j; ok(h.ok, 'health ok', JSON.stringify(h.checks.filter((c) => c.status === 'fail'))); ok(h.checks.find((c) => c.name.startsWith('Policy')).status === 'pass', 'policy self-test passes');
ok((await call('POST', '/api/health/run', { token: HR2 })).s === 403, 'HR cannot run health'); ok((await call('GET', '/api/health')).j.ok === true, 'public ping works');
ok((await call('POST', '/api/errors', { token: HR2, body: { route: '#/daily', message: 'Test UI crash', stack: 'x' } })).s === 200 && (await call('GET', '/api/errors', { token: SA })).j.some((e) => e.message === 'Test UI crash'), 'browser error reported & visible');
const bad = { ...env, DB: { ...env.DB, prepare: (s) => (/FROM staff ORDER BY id/.test(s) ? { first: async () => { throw new Error('boom'); }, all: async () => { throw new Error('boom'); }, bind() { return this; } } : env.DB.prepare(s)) } };
const crash = await call('GET', '/api/staff', { token: SA, env: bad }); ok(crash.s === 500 && !/boom/.test(JSON.stringify(crash.j)) && /ref #/.test(crash.j.error), 'server error hides internals, gives ref');
ok((await call('GET', '/api/errors', { token: SA })).j.some((e) => e.message === 'boom'), 'server error logged for admin');
ok((await call('GET', '/api/audit', { token: SA })).j.length > 20, 'audit trail recorded'); const bk = (await call('GET', '/api/backup', { token: SA })).j; ok(bk.tables.staff.length >= 112 && !JSON.stringify(bk).includes('pass_hash'), 'backup complete, no password hashes');

console.log('11. Upgrade of an existing v1 database');
const old = makeD1(); const { default: schema } = await import('../db/schema.sql'); const { default: seed } = await import('../db/seed.sql');
for (const s of split(schema + '\n' + seed)) old.raw.exec(s); old.raw.exec("INSERT INTO users (username,name,role,pass_hash,salt) VALUES ('admin','Old Admin','admin','h','s')");
old.raw.exec("INSERT INTO attendance (staff_id,date,code) VALUES (3,'2026-11-02','L')");
await ensureDb({ ...env, DB: old }); const cnt = (t) => old.raw.prepare(`SELECT COUNT(*) c FROM ${t}`).get().c;
ok(cnt('staff') === 112 && cnt('monthly_manual') === 657 && cnt('attendance') === 1, 'existing data untouched by upgrade'); ok(old.raw.prepare("SELECT role,email FROM users WHERE username='admin'").get().role === 'super_admin', 'old admin promoted to super admin (kept password)');
ok(old.raw.prepare('SELECT MAX(version) v FROM schema_version').get().v === 2, 'schema version recorded'); await ensureDb({ ...env, DB: old }); ok(true, 'second run is harmless');
const e3 = { ...env, DB: { ...old }, SUPER_ADMIN_FORCE_RESET: '1', SUPER_ADMIN_PASSWORD: 'Reset@9876' }; const ens = (await import('../src/lib/initdb.js')); await ens.ensureDb(e3);
ok(!!(await call('POST', '/api/auth/login', { body: { username: 'admin', password: 'Reset@9876' }, env: e3, ip: '5.5.5.5' })).j.token, 'forced password recovery works');
// Round 3: a principal (leave.approve, no leave.apply) must be able to open the approvals inbox
{ const pr = await mk({ name: 'Prin R3', username: 'princ3', role: 'principal', password: 'Princ12345' }); ok(pr.s === 200, 'create principal', JSON.stringify(pr.j)); const pt = await login('princ3', 'Princ12345');
  ok((await call('GET', '/api/leaves?status=pending', { token: pt })).s === 200, 'principal can list leave applications'); ok((await call('GET', '/api/leaves/balance/1', { token: pt })).s === 200, 'principal can read a leave balance');
  const tt = await login('nomail', 'Teach1234'); ok((await call('GET', '/api/leaves', { token: tt })).s === 200, 'teacher can still list own leaves'); ok((await call('GET', '/api/leaves/balance/1', { token: tt })).s === 403, 'teacher cannot read another balance'); }
console.log(`\n${pass} checks passed, ${fails.length} failed ${fails.length ? '❌' : '✅'}`); process.exit(fails.length ? 1 : 0);
