// Passwords: PBKDF2. Sessions: HMAC-signed token. Lower ITER if you hit the free-plan CPU limit.
const ITER = 25000, enc = new TextEncoder();
const b64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64 = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
export async function hashPassword(pw, salt = b64(crypto.getRandomValues(new Uint8Array(16)))) {
  const key = await crypto.subtle.importKey('raw', enc.encode(pw), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(salt), iterations: ITER }, key, 256);
  return { hash: b64(bits), salt };
}
const hmac = (secret) => crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
export async function signToken(user, secret) {
  const p = b64(enc.encode(JSON.stringify({ ...user, exp: Date.now() + 12 * 3600e3 })));
  return p + '.' + b64(await crypto.subtle.sign('HMAC', await hmac(secret), enc.encode(p)));
}
export async function readUser(req, secret) {
  const t = (req.headers.get('authorization') || '').replace('Bearer ', ''); const [p, s] = t.split('.');
  if (!p || !s || !secret) return null;
  if (!(await crypto.subtle.verify('HMAC', await hmac(secret), unb64(s), enc.encode(p)))) return null;
  const u = JSON.parse(new TextDecoder().decode(unb64(p))); return u.exp > Date.now() ? u : null;
}
