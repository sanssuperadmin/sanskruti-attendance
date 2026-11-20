import { json, body, need, isMonth, audit } from '../lib/http.js';
import { loadYear } from '../lib/data.js';
const RULES = { bl_per_deduction: 'int1', bl_deduction_days: 'num', aa_deduction_days: 'num', cl_per_month: 'int', cl_service_months: 'int', session_start_year: 'year', probation_months: 'int',
  notice_months_senior: 'int', notice_months_prt: 'int', uniform_penalty_enabled: '01', domain_rule_enabled: '01', uniform_penalty_amount: 'num', salary_divisor: ['calendar', '30', 'school'], sandwich_mode: ['flag', 'deduct'], school_name: 'text', report_time: 'time' };
function ok(rule, v) { v = String(v); if (Array.isArray(rule)) return rule.includes(v); const n = +v;
  return rule === 'text' ? v.length > 0 && v.length < 100 && !/[<>"`]/.test(v) : rule === 'time' ? /^\d{2}:\d{2}$/.test(v) : rule === '01' ? v === '0' || v === '1' : rule === 'int1' ? Number.isInteger(n) && n >= 1 && n <= 31
    : rule === 'int' ? Number.isInteger(n) && n >= 0 && n <= 60 : rule === 'year' ? Number.isInteger(n) && n >= 2020 && n <= 2100 : rule === 'num' ? !isNaN(n) && n >= 0 && n <= 100000 && v.trim() !== '' : false; }
export default {
  'GET /api/settings': [['attendance.view', 'settings.edit', 'calendar.edit'], async (req, env) => { const q = (s) => env.DB.prepare(s).all().then((x) => x.results);
    return json({ settings: await q('SELECT * FROM settings'), months: await q('SELECT m.*, (SELECT 1 FROM month_snapshots s WHERE s.month=m.key) closed FROM months m ORDER BY key'), holidays: await q('SELECT * FROM holidays ORDER BY date'), restricted: await q('SELECT * FROM restricted_days ORDER BY date') }); }],
  'PUT /api/settings': ['settings.edit', async (req, env, u) => { const b = await body(req), ops = [];
    for (const [k, v] of Object.entries(b)) { need(RULES[k], `Unknown setting "${k}"`); need(ok(RULES[k], v), `Invalid value for ${k}`); ops.push(env.DB.prepare('UPDATE settings SET value=? WHERE key=?').bind(String(v), k)); }
    if (ops.length) await env.DB.batch(ops); await audit(env, u, 'settings.edit', b); return json({ ok: true }); }],
  'PUT /api/months/:key': ['calendar.edit', async (req, env, u, p) => { need(isMonth(p.key), 'Bad month'); const b = await body(req), sd = b.school_days === '' || b.school_days == null ? null : +b.school_days;
    need(sd === null || (Number.isInteger(sd) && sd >= 0 && sd <= 31), 'School days must be 0-31 or blank'); const m = await env.DB.prepare('SELECT * FROM months WHERE key=?').bind(p.key).first(); need(m, 'Month not found', 404);
    need(!(await env.DB.prepare('SELECT 1 x FROM month_snapshots WHERE month=?').bind(p.key).first()), 'Month is closed: reopen it first', 423);
    await env.DB.prepare('UPDATE months SET school_days=?, locked=? WHERE key=?').bind(sd, b.locked ? 1 : 0, p.key).run(); await audit(env, u, 'month.edit', `${p.key} sd=${sd} locked=${!!b.locked}`); return json({ ok: true }); }],
  'POST /api/months/:key/close': ['month.close', async (req, env, u, p) => { // freeze results so later rule/salary changes cannot alter this month
    need(isMonth(p.key), 'Bad month'); need(!(await env.DB.prepare('SELECT 1 x FROM month_snapshots WHERE month=?').bind(p.key).first()), 'Already closed', 409);
    const y = await loadYear(env, { ignoreFrozen: [p.key] }), rows = y.calc[p.key]?.rows; need(rows && Object.values(rows).some(Boolean), 'No attendance data in this month yet');
    await env.DB.batch([env.DB.prepare('INSERT INTO month_snapshots (month,snapshot_json,closed_by) VALUES (?,?,?)').bind(p.key, JSON.stringify(rows), u.username), env.DB.prepare('UPDATE months SET locked=1 WHERE key=?').bind(p.key)]);
    await audit(env, u, 'month.close', p.key, 'month', p.key); return json({ ok: true });
  }],
  'POST /api/months/:key/reopen': ['month.close', async (req, env, u, p) => { need(isMonth(p.key), 'Bad month');
    need(!(await env.DB.prepare('SELECT 1 x FROM month_snapshots WHERE month>?').bind(p.key).first()), 'Reopen the later closed months first (carry-forward depends on them)', 409);
    await env.DB.batch([env.DB.prepare('DELETE FROM month_snapshots WHERE month=?').bind(p.key), env.DB.prepare('UPDATE months SET locked=0 WHERE key=?').bind(p.key)]);
    await audit(env, u, 'month.reopen', p.key, 'month', p.key); return json({ ok: true }); }],
};
