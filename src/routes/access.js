import { json, body, need, audit, clean, notify } from '../lib/http.js';
import { ROLES } from '../lib/rbac.js';
export default {
  'GET /api/access-requests': ['access.approve', async (req, env) => json((await env.DB.prepare("SELECT * FROM access_requests ORDER BY (status='pending') DESC, id DESC LIMIT 200").all()).results)],
  'PUT /api/access-requests/:id/decide': ['access.approve', async (req, env, actor, p) => {
    const r = await env.DB.prepare("SELECT * FROM access_requests WHERE id=? AND status='pending'").bind(p.id).first(); need(r, 'Request not found or already decided', 404);
    const b = await body(req), approve = b.decision === 'approve', role = b.role || 'teacher';
    if (approve) { need(ROLES.includes(role) && !['super_admin', 'admin'].includes(role), 'Invalid role');
      need(!(await env.DB.prepare('SELECT 1 x FROM users WHERE lower(email)=? OR lower(username)=?').bind(r.email.toLowerCase(), r.email.toLowerCase()).first()), 'Someone with this email already has an account. Reject this request, or change that person in Users & rights.', 409);
      if (b.staff_id) need(await env.DB.prepare('SELECT 1 x FROM staff WHERE id=?').bind(+b.staff_id).first(), 'That staff record does not exist', 404);
      await env.DB.prepare("INSERT INTO users (username,name,email,role,pass_hash,salt,status,staff_id) VALUES (?,?,?,?,'!','!','active',?)").bind(r.email, clean(r.name, 80) || r.email, r.email, role, b.staff_id ? +b.staff_id : null).run(); }
    await env.DB.prepare('UPDATE access_requests SET status=?, decided_by=?, decided_at=CURRENT_TIMESTAMP WHERE id=?').bind(approve ? 'approved' : 'rejected', actor.username, r.id).run();
    await audit(env, actor, 'access.' + (approve ? 'approve' : 'reject'), r.email, 'access', r.id); return json({ ok: true });
  }],
  'GET /api/allowed-domains': ['access.approve', async (req, env) => json((await env.DB.prepare('SELECT * FROM allowed_domains').all()).results)],
  'POST /api/allowed-domains': ['settings.edit', async (req, env, actor) => { const d = clean((await body(req)).domain, 100)?.toLowerCase(); need(d && /^[a-z0-9.-]+\.[a-z]{2,}$/.test(d), 'Invalid domain');
    need(!['gmail.com', 'yahoo.com', 'outlook.com', 'hotmail.com'].includes(d), 'Public email domains are not allowed: anyone could request access');
    await env.DB.prepare('INSERT OR REPLACE INTO allowed_domains VALUES (?,1)').bind(d).run(); await audit(env, actor, 'domain.add', d); return json({ ok: true }); }],
  'DELETE /api/allowed-domains/:domain': ['settings.edit', async (req, env, actor, p) => { await env.DB.prepare('DELETE FROM allowed_domains WHERE domain=?').bind(p.domain).run(); return json({ ok: true }); }],
};
