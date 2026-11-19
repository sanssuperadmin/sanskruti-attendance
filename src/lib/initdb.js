// First visit: creates tables + loads your teachers/history automatically (no console, no commands).
import schema from '../../db/schema.sql';
import seed from '../../db/seed.sql';
export async function ensureDb(env) {
  const t = await env.DB.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='users'").first();
  if (t) return;
  const stmts = (schema + '\n' + seed).split(/;\s*\n/).map((s) => s.trim()).filter((s) => s && !/^--[^\n]*$/.test(s));
  for (let i = 0; i < stmts.length; i += 40) await env.DB.batch(stmts.slice(i, i + 40).map((s) => env.DB.prepare(s)));
}
