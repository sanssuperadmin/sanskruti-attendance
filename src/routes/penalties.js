import { json, body, need, clean, isDate, audit } from '../lib/http.js';
import { loadSettings, monthState } from '../lib/data.js';
export default {
  'GET /api/penalties': [['penalty.apply', 'reports.view'], async (req, env) => { const m = new URL(req.url).searchParams.get('month');
    return json((await env.DB.prepare(`SELECT p.*, s.name staff_name FROM penalties p JOIN staff s ON s.id=p.staff_id ${m ? 'WHERE p.date LIKE ?' : ''} ORDER BY p.date DESC, p.id DESC LIMIT 500`).bind(...(m ? [m + '-%'] : [])).all()).results); }],
  'POST /api/penalties': ['penalty.apply', async (req, env, u) => { // { staff_ids:[...], date, amount?, kind, note }  -> individual or bulk
    const b = await body(req), S = await loadSettings(env), kind = b.kind === 'OTHER' ? 'OTHER' : 'UNIFORM', ids = [...new Set((Array.isArray(b.staff_ids) ? b.staff_ids : [b.staff_id]).map(Number).filter(Boolean))];
    need(kind === 'OTHER' || S.uniform_penalty_enabled == 1, 'Uniform penalty is switched off in Settings'); need(ids.length && ids.length <= 200, 'Select 1 to 200 teachers'); need(isDate(b.date), 'Valid date required');
    const amt = b.amount === undefined || b.amount === '' ? S.uniform_penalty_amount : +b.amount; need(amt > 0 && amt <= 100000, 'Invalid amount'); need(!(await monthState(env, b.date)).locked, 'That month is closed', 423);
    const found = (await env.DB.prepare(`SELECT id FROM staff WHERE id IN (${ids.map(() => '?').join(',')})`).bind(...ids).all()).results.map((r) => r.id); need(found.length === ids.length, 'Some teachers were not found', 404);
    await env.DB.batch(found.map((id) => env.DB.prepare('INSERT INTO penalties (staff_id,date,kind,amount,note,applied_by) VALUES (?,?,?,?,?,?)').bind(id, b.date, kind, amt, clean(b.note, 200), u.username)));
    await audit(env, u, 'penalty.apply', `${kind} Rs${amt} x${found.length} on ${b.date}`); return json({ ok: true, applied: found.length });
  }],
  'DELETE /api/penalties/:id': ['penalty.apply', async (req, env, u, p) => { const r = await env.DB.prepare('SELECT * FROM penalties WHERE id=?').bind(p.id).first(); need(r, 'Not found', 404);
    need(!(await monthState(env, r.date)).locked, 'That month is closed', 423); await env.DB.prepare('UPDATE penalties SET cancelled=1 WHERE id=?').bind(p.id).run(); await audit(env, u, 'penalty.cancel', `#${p.id}`); return json({ ok: true }); }],
};
