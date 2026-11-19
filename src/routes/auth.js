import { json, fail, body } from '../lib/http.js';
import { hashPassword, signToken } from '../lib/auth.js';
import { ensureDb } from '../lib/initdb.js';
export default {
  async 'POST /api/auth/setup'(req, env) { // only works while there are no users
    const n = await env.DB.prepare('SELECT COUNT(*) c FROM users').first('c');
    if (n) return fail('Already set up', 403);
    const { username, name, password } = await body(req);
    if (!username || !password || password.length < 6) return fail('Username and a 6+ character password required');
    const { hash, salt } = await hashPassword(password);
    await env.DB.prepare('INSERT INTO users (username,name,role,pass_hash,salt) VALUES (?,?,?,?,?)').bind(username, name || username, 'admin', hash, salt).run();
    return json({ ok: true });
  },
  async 'POST /api/auth/login'(req, env) {
    const { username, password } = await body(req);
    const u = await env.DB.prepare('SELECT * FROM users WHERE username=?').bind(username || '').first();
    if (!u || (await hashPassword(password || '', u.salt)).hash !== u.pass_hash) return fail('Wrong username or password', 401);
    const user = { id: u.id, username: u.username, name: u.name, role: u.role };
    return json({ token: await signToken(user, env.JWT_SECRET), user });
  },
  'GET /api/auth/status': async (req, env) => (await ensureDb(env), json({ needsSetup: !(await env.DB.prepare('SELECT COUNT(*) c FROM users').first('c')) })),
};
