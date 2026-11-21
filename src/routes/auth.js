import { json, fail, body, need, HttpError, audit, clean } from '../lib/http.js';
import { hashPassword, checkPassword, signToken, publicUser, strongEnough, randomId, lockState, recordFail, clearFails, readUser } from '../lib/auth.js';
import { loadSettings } from '../lib/data.js';
const ip = (req) => req.headers.get('cf-connecting-ip') || 'local';
const redirect = (to, headers = {}) => new Response(null, { status: 302, headers: { location: to, 'cache-control': 'no-store', ...headers } });
const googleReady = (env) => !!(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET);
async function session(env, u) { await env.DB.prepare('UPDATE users SET last_login_at=CURRENT_TIMESTAMP WHERE id=?').bind(u.id).run(); return signToken(u, env.JWT_SECRET); }

export default {
  'GET /api/auth/status': ['public', async (req, env) => json({ needsSetup: !(await env.DB.prepare('SELECT COUNT(*) c FROM users').first('c')), google: googleReady(env) })],
  'POST /api/auth/setup': ['public', async (req, env) => { // only while there are no users at all (fallback if no super-admin secrets were set)
    need(!(await env.DB.prepare('SELECT COUNT(*) c FROM users').first('c')), 'Already set up', 403);
    const b = await body(req); need(clean(b.username, 40) && strongEnough(b.password), 'Username and a password of 8+ characters with letters and numbers required');
    const p = await hashPassword(b.password);
    await env.DB.prepare("INSERT INTO users (username,name,role,pass_hash,salt,status) VALUES (?,?,'super_admin',?,?,'active')").bind(clean(b.username, 40).toLowerCase(), clean(b.name, 80) || b.username, p.hash, p.salt).run();
    return json({ ok: true });
  }],
  'POST /api/auth/login': ['public', async (req, env) => {
    const b = await body(req), un = String(b.username || '').trim().toLowerCase().slice(0, 120), keys = [`u:${un}`, `ip:${ip(req)}`];
    const mins = await lockState(env, keys); if (mins) throw new HttpError(`Too many attempts. Try again in ${mins} minute(s).`, 429, 'LOCKED');
    const u = await env.DB.prepare('SELECT * FROM users WHERE lower(username)=? OR lower(email)=?').bind(un, un).first();
    const ok = u ? await checkPassword(b.password, u) : (await hashPassword(String(b.password || ''), 'x'), false);
    if (!ok || u.status !== 'active') { await recordFail(env, keys); await audit(env, un || '?', 'login.fail', ip(req)); throw new HttpError('Wrong username or password', 401); }
    await clearFails(env, keys); await audit(env, u.username, 'login', ip(req));
    const user = await readUserFromRow(env, u);
    return json({ token: await session(env, u), user: publicUser(user) });
  }],
  'POST /api/auth/logout': [null, async (req, env, user) => { await env.DB.prepare('UPDATE users SET token_version=token_version+1 WHERE id=?').bind(user.id).run(); await audit(env, user, 'logout', ''); return json({ ok: true }); }],
  'GET /api/auth/google/start': ['public', async (req, env) => {
    if (!googleReady(env)) return redirect('/#/login?error=' + encodeURIComponent('Google sign-in is not configured'));
    const state = randomId(16), o = new URL(req.url).origin;
    const q = new URLSearchParams({ client_id: env.GOOGLE_CLIENT_ID, redirect_uri: o + '/api/auth/google/callback', response_type: 'code', scope: 'openid email profile', state, prompt: 'select_account' });
    return redirect('https://accounts.google.com/o/oauth2/v2/auth?' + q, { 'set-cookie': `g_state=${state}; HttpOnly; Secure; SameSite=Lax; Path=/api/auth; Max-Age=600` });
  }],
  'GET /api/auth/google/callback': ['public', async (req, env) => {
    const url = new URL(req.url), back = (m) => redirect('/#/login?error=' + encodeURIComponent(m), { 'set-cookie': 'g_state=; Max-Age=0; Path=/api/auth' });
    const cookie = (req.headers.get('cookie') || '').match(/g_state=([^;]+)/)?.[1];
    if (!googleReady(env) || !cookie || cookie !== url.searchParams.get('state') || !url.searchParams.get('code')) return back('Google sign-in failed. Please try again.');
    const tr = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ code: url.searchParams.get('code'), client_id: env.GOOGLE_CLIENT_ID, client_secret: env.GOOGLE_CLIENT_SECRET, redirect_uri: url.origin + '/api/auth/google/callback', grant_type: 'authorization_code' }) });
    const t = await tr.json(); if (!tr.ok || !t.id_token) return back('Google sign-in failed. Please try again.');
    let p; try { p = JSON.parse(atob(t.id_token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))); } catch { return back('Invalid Google response'); }
    if (p.aud !== env.GOOGLE_CLIENT_ID || !['accounts.google.com', 'https://accounts.google.com'].includes(p.iss) || p.exp * 1000 < Date.now() || !p.email_verified) return back('Google account could not be verified');
    const email = String(p.email).toLowerCase(); let u = await env.DB.prepare('SELECT * FROM users WHERE google_sub=? OR lower(email)=?').bind(p.sub, email).first();
    if (!u) {
      const S = await loadSettings(env), dom = email.split('@')[1];
      const okDom = S.domain_rule_enabled == 1 && (await env.DB.prepare('SELECT 1 x FROM allowed_domains WHERE domain=? AND enabled=1').bind(dom).first());
      if (okDom) { if (!(await env.DB.prepare("SELECT 1 x FROM access_requests WHERE email=? AND status='pending'").bind(email).first())) await env.DB.prepare('INSERT INTO access_requests (email,name) VALUES (?,?)').bind(email, clean(p.name, 80)).run();
        return redirect('/#/login?pending=1'); }
      await audit(env, email, 'login.denied', 'google: not on allowlist'); return back('This Google account has not been given access. Ask the admin.');
    }
    if (u.status !== 'active') return back('This account is disabled');
    await env.DB.prepare('UPDATE users SET google_sub=COALESCE(google_sub,?), avatar_url=COALESCE(?,avatar_url) WHERE id=?').bind(p.sub, p.picture || null, u.id).run();
    await audit(env, u.username, 'login.google', email);
    return redirect('/#/login?token=' + encodeURIComponent(await session(env, u)), { 'set-cookie': 'g_state=; Max-Age=0; Path=/api/auth' });
  }],
  'GET /api/me': [null, async (req, env, user) => {
    const staff = user.staff_id ? await env.DB.prepare('SELECT * FROM staff WHERE id=?').bind(user.staff_id).first() : null;
    if (staff && !user.perms.has('salary.view')) delete staff.salary_monthly;
    const unread = await env.DB.prepare('SELECT COUNT(*) c FROM notifications WHERE user_id=? AND read=0').bind(user.id).first('c');
    return json({ user: publicUser(user), staff, unread });
  }],
  'GET /api/me/activity': [null, async (req, env, user) => { // the user's own recent actions, for the profile page
    const rows = (await env.DB.prepare('SELECT at,action,detail FROM audit_log WHERE user=? ORDER BY id DESC LIMIT 30').bind(user.username).all()).results;
    const row = await env.DB.prepare('SELECT last_login_at, created_at, google_sub, salt FROM users WHERE id=?').bind(user.id).first();
    return json({ activity: rows, last_login_at: row?.last_login_at || null, created_at: row?.created_at || null, has_password: !!(row?.salt && row.salt !== '!'), has_google: !!row?.google_sub });
  }],
  'PUT /api/me': [null, async (req, env, user) => { const b = await body(req), n = clean(b.name, 80); need(n, 'Name required');
    await env.DB.prepare('UPDATE users SET name=? WHERE id=?').bind(n, user.id).run(); return json({ ok: true }); }],
  'POST /api/me/password': [null, async (req, env, user) => {
    const b = await body(req), u = await env.DB.prepare('SELECT * FROM users WHERE id=?').bind(user.id).first();
    need(strongEnough(b.new_password), 'New password needs 8+ characters with letters and numbers');
    need(!u.salt || u.salt === '!' || (await checkPassword(b.current_password, u)), 'Current password is wrong', 403);
    const p = await hashPassword(b.new_password);
    await env.DB.prepare('UPDATE users SET pass_hash=?, salt=?, token_version=token_version+1 WHERE id=?').bind(p.hash, p.salt, user.id).run(); // signs out other devices
    await audit(env, user, 'password.change', ''); const fresh = await env.DB.prepare('SELECT * FROM users WHERE id=?').bind(user.id).first();
    return json({ ok: true, token: await signToken(fresh, env.JWT_SECRET) });
  }],
};
async function readUserFromRow(env, u) { const { effectivePerms } = await import('../lib/rbac.js'); return { ...u, perms: await effectivePerms(env, u) }; }
