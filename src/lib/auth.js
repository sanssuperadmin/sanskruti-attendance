// Passwords: PBKDF2-SHA256. Sessions: HMAC-signed token that carries a token_version, so "sign out everywhere" and disabling a user work instantly.
import { effectivePerms } from './rbac.js';
const ITER = 25000, enc = new TextEncoder(), TTL = 12 * 3600e3;
const b64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64 = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const tsEq = (a, b) => { if (a.length !== b.length) return false; let r = 0; for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i); return r === 0; };
export const randomId = (n = 16) => b64(crypto.getRandomValues(new Uint8Array(n)));
export async function hashPassword(pw, salt = randomId(16)) {
  const key = await crypto.subtle.importKey('raw', enc.encode(pw), 'PBKDF2', false, ['deriveBits']);
  return { hash: b64(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(salt), iterations: ITER }, key, 256)), salt };
}
export async function checkPassword(pw, u) { if (!u?.salt || u.salt === '!' || !pw) return false; return tsEq((await hashPassword(pw, u.salt)).hash, u.pass_hash); }
export const strongEnough = (p) => typeof p === 'string' && p.length >= 8 && /[A-Za-z]/.test(p) && /\d/.test(p);
const hmacKey = (secret) => crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
export async function signToken(u, secret) {
  const p = b64(enc.encode(JSON.stringify({ id: u.id, tv: u.token_version || 0, exp: Date.now() + TTL })));
  return p + '.' + b64(await crypto.subtle.sign('HMAC', await hmacKey(secret), enc.encode(p)));
}
// Returns the full, fresh user (role, perms) or null. Checks signature, expiry, status and token_version on every request.
export async function readUser(req, env) {
  const [p, s] = (req.headers.get('authorization') || '').replace(/^Bearer /, '').split('.');
  if (!p || !s || !env.JWT_SECRET || env.JWT_SECRET.length < 16) return null;
  try {
    if (!(await crypto.subtle.verify('HMAC', await hmacKey(env.JWT_SECRET), unb64(s), enc.encode(p)))) return null;
    const t = JSON.parse(new TextDecoder().decode(unb64(p))); if (!(t.exp > Date.now())) return null;
    const u = await env.DB.prepare('SELECT id,username,name,email,role,staff_id,avatar_url,status,token_version FROM users WHERE id=?').bind(t.id).first();
    if (!u || u.status !== 'active' || (u.token_version || 0) !== t.tv) return null;
    u.perms = await effectivePerms(env, u); return u;
  } catch { return null; }
}
export const publicUser = (u) => ({ id: u.id, username: u.username, name: u.name, email: u.email, role: u.role, staff_id: u.staff_id, avatar_url: u.avatar_url, perms: [...u.perms] });
// Brute-force protection: 5 failures -> 15 minute lock, per username and per IP.
export async function lockState(env, keys) {
  for (const k of keys) { const r = await env.DB.prepare('SELECT locked_until FROM login_attempts WHERE key=?').bind(k).first(); if (r && r.locked_until > Date.now()) return Math.ceil((r.locked_until - Date.now()) / 60000); }
  return 0;
}
export async function recordFail(env, keys) {
  for (const k of keys) await env.DB.prepare('INSERT INTO login_attempts (key,count,locked_until) VALUES (?,1,0) ON CONFLICT(key) DO UPDATE SET count=count+1, locked_until=CASE WHEN count+1>=5 THEN ? ELSE locked_until END')
    .bind(k, Date.now() + 15 * 60e3).run();
}
export const clearFails = (env, keys) => Promise.all(keys.map((k) => env.DB.prepare('DELETE FROM login_attempts WHERE key=?').bind(k).run()));
