// Runs once per Worker start: fresh install -> schema+seed; existing DB -> numbered migrations; then super-admin bootstrap.
import schema from '../../db/schema.sql';
import seed from '../../db/seed.sql';
import m002 from '../../db/migrations/002_v2.sql';
import { hashPassword } from './auth.js';
export const MIGRATIONS = [[2, m002]];
export const split = (sql) => sql.split(/;\s*\n/).map((s) => s.trim()).filter((s) => s && !/^(--[^\n]*\s*)+$/.test(s));
const benign = /duplicate column name|already exists/i;
// D1 handles may be shared across requests, but unresolved promises are request-scoped.
const ready = new WeakSet();
const initializing = new WeakSet();
export async function ensureDb(env) {
  const db = env.DB;
  while (!ready.has(db)) {
    if (!initializing.has(db)) {
      initializing.add(db);
      try { await run(env); ready.add(db); return; }
      finally { initializing.delete(db); }
    }
    await new Promise((resolve) => setTimeout(resolve, 15));
  }
}

async function run(env) {
  const has = (n) => env.DB.prepare("SELECT 1 x FROM sqlite_master WHERE type='table' AND name=?").bind(n).first();
  if (!(await has('users'))) { const s = split(schema + '\n' + seed); for (let i = 0; i < s.length; i += 40) await env.DB.batch(s.slice(i, i + 40).map((x) => env.DB.prepare(x))); }
  await env.DB.prepare('CREATE TABLE IF NOT EXISTS schema_version (version INTEGER PRIMARY KEY, applied_at TEXT DEFAULT CURRENT_TIMESTAMP)').run();
  const cur = (await env.DB.prepare('SELECT MAX(version) v FROM schema_version').first('v')) || 1;
  for (const [ver, sql] of MIGRATIONS) {
    if (ver <= cur) continue;
    for (const st of split(sql)) { try { await env.DB.prepare(st).run(); } catch (e) { if (!benign.test(e.message)) throw new Error(`Migration ${ver} failed: ${e.message} :: ${st.slice(0, 80)}`); } }
    await env.DB.prepare('INSERT OR IGNORE INTO schema_version (version) VALUES (?)').bind(ver).run();
  }
  await bootstrapSuperAdmin(env);
}
// Super admin comes from Cloudflare secrets, never from the repo.
async function bootstrapSuperAdmin(env) {
  const email = (env.SUPER_ADMIN_EMAIL || '').trim().toLowerCase(); if (!email) return;
  const uname = (env.SUPER_ADMIN_USERNAME || 'admin').trim().toLowerCase();
  const u = await env.DB.prepare(`SELECT * FROM users WHERE lower(username)=? OR lower(email)=? ORDER BY (role='super_admin') DESC`).bind(uname, email).first();
  if (!u) {
    const p = env.SUPER_ADMIN_PASSWORD ? await hashPassword(env.SUPER_ADMIN_PASSWORD) : { hash: '!', salt: '!' };
    await env.DB.prepare("INSERT INTO users (username,name,email,role,pass_hash,salt,status) VALUES (?,?,?,'super_admin',?,?,'active')").bind(uname, 'Super Admin', email, p.hash, p.salt).run();
  } else {
    if (u.role !== 'super_admin' || u.email !== email) await env.DB.prepare("UPDATE users SET role='super_admin', email=?, status='active' WHERE id=?").bind(email, u.id).run();
    // Recovery: set SUPER_ADMIN_FORCE_RESET=1 together with SUPER_ADMIN_PASSWORD, deploy once, then DELETE the reset variable.
    if (env.SUPER_ADMIN_FORCE_RESET === '1' && env.SUPER_ADMIN_PASSWORD) { const p = await hashPassword(env.SUPER_ADMIN_PASSWORD);
      await env.DB.prepare('UPDATE users SET pass_hash=?, salt=?, token_version=token_version+1 WHERE id=?').bind(p.hash, p.salt, u.id).run(); }
  }
}
