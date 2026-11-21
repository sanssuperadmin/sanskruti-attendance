import { json, body, need, audit, clean } from '../lib/http.js';
import { logError } from '../lib/errors.js';
import { computeYear } from '../lib/policy.js';
import { MIGRATIONS } from '../lib/initdb.js';
import selftest from '../lib/selftest.js';
const S0 = { bl_per_deduction: 3, bl_deduction_days: 1, aa_deduction_days: 2, cl_per_month: 1, cl_service_months: 12, sandwich_mode: 'flag', salary_divisor: 'calendar' };
const TABLES = ['users', 'user_permissions', 'settings', 'staff', 'staff_events', 'months', 'holidays', 'attendance', 'monthly_manual', 'leave_applications', 'restricted_days', 'penalties', 'access_requests', 'allowed_domains', 'month_snapshots', 'notifications', 'login_attempts', 'error_log', 'audit_log', 'health_runs', 'schema_version'];
const run1 = (months, man) => computeYear({ months, staff: [{ id: 1 }], marks: {}, manual: Object.fromEntries(man.map((m, i) => [`1|${months[i].key}`, { leaves: m.in.leaves, bl: m.in.bl, hd: m.in.hd, aa: m.in.aa }])), holidays: new Set(), S: S0 });
export async function runHealth(env) {
  const checks = [], add = (name, status, detail = '') => checks.push({ name, status, detail });
  const q = async (sql, ...b) => env.DB.prepare(sql).bind(...b).first();
  try { await q('SELECT 1'); add('Database reachable', 'pass'); } catch (e) { add('Database reachable', 'fail', e.message); return { ok: false, checks, at: new Date().toISOString() }; }
  const ver = (await q('SELECT MAX(version) v FROM schema_version'))?.v, want = Math.max(...MIGRATIONS.map((m) => m[0])); add('Database version', ver === want ? 'pass' : 'fail', `have ${ver}, need ${want}`);
  const have = new Set((await env.DB.prepare("SELECT name FROM sqlite_master WHERE type='table'").all()).results.map((r) => r.name)), miss = TABLES.filter((t) => !have.has(t)); add('All tables present', miss.length ? 'fail' : 'pass', miss.join(', '));
  const staff = (await q('SELECT COUNT(*) c FROM staff')).c, months = (await q('SELECT COUNT(*) c FROM months')).c; add('Staff and months loaded', staff > 0 && months > 0 && months % 12 === 0 ? 'pass' : 'warn', `${staff} staff, ${months} months (${months / 12} session${months === 12 ? '' : 's'})`);
  let bad = 0; for (const c of selftest.single) { const r = run1([{ key: '2026-04', school_days: c.sd }], [c])['2026-04'].rows[1]; for (const k of Object.keys(c.exp)) if (r[k] !== c.exp[k]) bad++; }
  for (const c of selftest.chain) { const ms = c.m.map((x, i) => ({ key: ['2026-04', '2026-05', '2026-06'][i], school_days: x.sd })), res = run1(ms, c.m); c.exp.forEach((e, i) => { const r = res[ms[i].key].rows[1]; if (r.fwd !== e.fwd || r.actual !== e.actual) bad++; }); }
  add('Policy engine matches Excel', bad ? 'fail' : 'pass', `${selftest.single.length + selftest.chain.length} reference cases${bad ? `, ${bad} differences` : ''}`);
  add('Login secret (JWT_SECRET)', env.JWT_SECRET && env.JWT_SECRET.length >= 32 ? 'pass' : 'fail', env.JWT_SECRET ? `${env.JWT_SECRET.length} characters (need 32+)` : 'missing');
  add('Super admin configured', env.SUPER_ADMIN_EMAIL ? ((await q("SELECT 1 x FROM users WHERE role='super_admin' AND status='active'")) ? 'pass' : 'fail') : 'warn', env.SUPER_ADMIN_EMAIL ? '' : 'SUPER_ADMIN_EMAIL secret not set');
  add('Google sign-in', env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET ? 'pass' : 'warn', env.GOOGLE_CLIENT_ID ? '' : 'Not configured (password login still works)');
  const orphan = (await q('SELECT COUNT(*) c FROM attendance WHERE staff_id NOT IN (SELECT id FROM staff)')).c; add('No orphan attendance rows', orphan ? 'warn' : 'pass', orphan ? `${orphan} rows` : '');
  const open = (await q("SELECT COUNT(*) c FROM error_log WHERE resolved=0 AND at > datetime('now','-1 day')")).c; add('Errors in last 24h', open === 0 ? 'pass' : open < 10 ? 'warn' : 'fail', `${open} open`);
  const ok = checks.every((c) => c.status !== 'fail'); await env.DB.prepare('INSERT INTO health_runs (ok,report_json) VALUES (?,?)').bind(ok ? 1 : 0, JSON.stringify(checks)).run();
  await env.DB.prepare("DELETE FROM health_runs WHERE id NOT IN (SELECT id FROM health_runs ORDER BY id DESC LIMIT 30)").run();
  return { ok, checks, at: new Date().toISOString() };
}
export default {
  'GET /api/health': ['public', async (req, env) => json({ ok: true, version: (await env.DB.prepare('SELECT MAX(version) v FROM schema_version').first('v')) })], // uptime ping, no details
  'POST /api/health/run': ['health.view', async (req, env) => json(await runHealth(env))],
  'GET /api/health/last': ['health.view', async (req, env) => json((await env.DB.prepare('SELECT * FROM health_runs ORDER BY id DESC LIMIT 1').first()) || null)],
  'GET /api/errors': ['health.view', async (req, env) => json((await env.DB.prepare('SELECT * FROM error_log ORDER BY resolved, id DESC LIMIT 200').all()).results)],
  'PUT /api/errors/:id/resolve': ['health.view', async (req, env, u, p) => { await env.DB.prepare('UPDATE error_log SET resolved=1 WHERE id=?').bind(p.id).run(); return json({ ok: true }); }],
  'POST /api/errors': [null, async (req, env, u) => { const b = await body(req); // browser reports its own errors
    const n = await env.DB.prepare("SELECT COUNT(*) c FROM error_log WHERE user_id=? AND at > datetime('now','-1 minute')").bind(u.id).first('c'); if (n >= 10) return json({ ok: true, dropped: true });
    return json({ id: await logError(env, { source: 'ui', route: clean(b.route, 200), message: clean(b.message, 800), stack: clean(b.stack, 2000), user_id: u.id }) }); }],
  'GET /api/audit': ['audit.view', async (req, env) => json((await env.DB.prepare('SELECT * FROM audit_log ORDER BY id DESC LIMIT 500').all()).results)],
  'GET /api/notifications': [null, async (req, env, u) => json((await env.DB.prepare('SELECT * FROM notifications WHERE user_id=? ORDER BY read, id DESC LIMIT 50').bind(u.id).all()).results)],
  'PUT /api/notifications/read-all': [null, async (req, env, u) => { await env.DB.prepare('UPDATE notifications SET read=1 WHERE user_id=?').bind(u.id).run(); return json({ ok: true }); }],
  'PUT /api/notifications/:id/read': [null, async (req, env, u, p) => { await env.DB.prepare('UPDATE notifications SET read=1 WHERE id=? AND user_id=?').bind(p.id, u.id).run(); return json({ ok: true }); }],
  'GET /api/backup': ['backup.run', async (req, env, u) => { // full export (password hashes are never included)
    const out = {}; for (const t of TABLES.filter((t) => !['login_attempts', 'health_runs'].includes(t))) out[t] = (await env.DB.prepare(`SELECT * FROM ${t}`).all()).results;
    out.users = out.users.map(({ pass_hash, salt, ...r }) => r); await audit(env, u, 'backup.download', ''); return json({ exported_at: new Date().toISOString(), tables: out }); }],
};
