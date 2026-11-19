import { json, fail, body, audit } from '../lib/http.js';
export default {
  'GET /api/staff': async (r, env) => json((await env.DB.prepare('SELECT * FROM staff ORDER BY id').all()).results),
  async 'POST /api/staff'(req, env, user) {
    const b = await body(req); if (!b.name) return fail('Name required');
    const r = await env.DB.prepare('INSERT INTO staff (name,designation,wing,doj,phone) VALUES (?,?,?,?,?)').bind(b.name.trim(), b.designation || null, b.wing || 'Scholars', b.doj || null, b.phone || null).run();
    await audit(env, user.username, 'staff.add', b.name); return json({ id: r.meta.last_row_id });
  },
  async 'PUT /api/staff/:id'(req, env, user, p) {
    const b = await body(req);
    await env.DB.prepare('UPDATE staff SET name=?,designation=?,wing=?,doj=?,phone=?,active=? WHERE id=?')
      .bind(b.name, b.designation || null, b.wing || 'Scholars', b.doj || null, b.phone || null, b.active ?? 1, p.id).run();
    await audit(env, user.username, 'staff.edit', b.name); return json({ ok: true });
  },
};
