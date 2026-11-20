import { json, body, need, clean, audit, HttpError } from '../lib/http.js';
import { hashPassword, strongEnough } from '../lib/auth.js';
import { PERMS, ROLES, ROLE_DEFAULTS } from '../lib/rbac.js';
const RANK = { super_admin: 4, admin: 3, hr: 2, principal: 2, teacher: 1 };
const own = (a, t) => { need(RANK[a.role] > RANK[t.role] || a.id === t.id, 'You cannot manage a user of equal or higher rank', 403); };
const row = (u) => ({ id: u.id, username: u.username, name: u.name, email: u.email, role: u.role, status: u.status, staff_id: u.staff_id, last_login_at: u.last_login_at, has_password: u.salt !== '!' });
export default {
  'GET /api/permissions': ['users.manage', async () => json({ perms: PERMS, roles: ROLES, defaults: ROLE_DEFAULTS })],
  'GET /api/users': ['users.manage', async (req, env) => {
    const us = (await env.DB.prepare('SELECT * FROM users ORDER BY id').all()).results, ov = (await env.DB.prepare('SELECT * FROM user_permissions').all()).results;
    return json(us.map((u) => ({ ...row(u), overrides: Object.fromEntries(ov.filter((o) => o.user_id === u.id).map((o) => [o.perm, !!o.granted])) })));
  }],
  'POST /api/users': ['users.manage', async (req, env, actor) => {
    const b = await body(req), role = b.role || 'teacher', name = clean(b.name, 80), email = clean(b.email, 120)?.toLowerCase() ?? null, un = (clean(b.username, 40) || email || '').toLowerCase();
    need(name && un, 'Name and username or email required'); need(ROLES.includes(role) && role !== 'super_admin', 'Invalid role'); need(RANK[actor.role] > RANK[role], 'You cannot create a user of that rank', 403);
    need(!email || /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email), 'Invalid email');
    if (b.staff_id) need(await env.DB.prepare('SELECT 1 x FROM staff WHERE id=?').bind(b.staff_id).first(), 'Staff record not found');
    if (b.password) need(strongEnough(b.password), 'Password needs 8+ characters with letters and numbers');
    const p = b.password ? await hashPassword(b.password) : { hash: '!', salt: '!' };
    try { const r = await env.DB.prepare("INSERT INTO users (username,name,email,role,pass_hash,salt,staff_id,status) VALUES (?,?,?,?,?,?,?,'active')").bind(un, name, email, role, p.hash, p.salt, b.staff_id || null).run();
      if (b.staff_id) await env.DB.prepare('UPDATE staff SET login_enabled=1 WHERE id=?').bind(b.staff_id).run();
      await audit(env, actor, 'user.create', `${un} (${role})`, 'user', r.meta.last_row_id); return json({ id: r.meta.last_row_id }); }
    catch (e) { if (/UNIQUE/i.test(e.message)) throw new HttpError('That username or email already exists', 409); throw e; }
  }],
  'PUT /api/users/:id': ['users.manage', async (req, env, actor, p) => {
    const t = await env.DB.prepare('SELECT * FROM users WHERE id=?').bind(p.id).first(); need(t, 'User not found', 404); own(actor, t);
    const b = await body(req); const role = b.role ?? t.role, status = b.status ?? t.status;
    need(ROLES.includes(role) && (role !== 'super_admin' || t.role === 'super_admin'), 'Invalid role'); need(['active', 'disabled'].includes(status), 'Invalid status');
    if (actor.id === t.id) need(role === t.role && status === t.status, 'You cannot change your own role or status', 403);
    else need(RANK[actor.role] > RANK[role], 'You cannot assign that role', 403);
    let hash = t.pass_hash, salt = t.salt;
    if (b.new_password) { need(strongEnough(b.new_password), 'Password needs 8+ characters with letters and numbers'); ({ hash, salt } = await hashPassword(b.new_password)); }
    const bump = b.force_logout || b.new_password || status === 'disabled' || role !== t.role ? 1 : 0;
    await env.DB.prepare('UPDATE users SET name=?, role=?, status=?, staff_id=?, pass_hash=?, salt=?, token_version=token_version+? WHERE id=?').bind(clean(b.name, 80) || t.name, role, status, b.staff_id ?? t.staff_id, hash, salt, bump, t.id).run();
    await audit(env, actor, 'user.update', JSON.stringify({ role, status, pw: !!b.new_password, logout: !!b.force_logout }), 'user', t.id); return json({ ok: true });
  }],
  'PUT /api/users/:id/permissions': ['users.manage', async (req, env, actor, p) => { // { perms: { 'staff.edit': true | false | null(=back to role default) } }
    const t = await env.DB.prepare('SELECT * FROM users WHERE id=?').bind(p.id).first(); need(t, 'User not found', 404);
    need(t.role !== 'super_admin', 'The Super Admin always has every right', 403); need(actor.id !== t.id, 'You cannot change your own rights', 403); own(actor, t);
    const b = await body(req), ops = [];
    for (const [perm, v] of Object.entries(b.perms || {})) {
      need(PERMS.includes(perm), 'Unknown permission ' + perm);
      if (v === true) { need(actor.perms.has(perm), `You cannot grant "${perm}" because you do not have it`, 403); ops.push(env.DB.prepare('INSERT INTO user_permissions VALUES (?,?,1) ON CONFLICT(user_id,perm) DO UPDATE SET granted=1').bind(t.id, perm)); }
      else if (v === false) ops.push(env.DB.prepare('INSERT INTO user_permissions VALUES (?,?,0) ON CONFLICT(user_id,perm) DO UPDATE SET granted=0').bind(t.id, perm));
      else ops.push(env.DB.prepare('DELETE FROM user_permissions WHERE user_id=? AND perm=?').bind(t.id, perm));
    }
    if (ops.length) await env.DB.batch(ops); await audit(env, actor, 'user.permissions', JSON.stringify(b.perms), 'user', t.id); return json({ ok: true });
  }],
};
