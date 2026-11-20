const SEC = { 'content-type': 'application/json', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', 'referrer-policy': 'same-origin' };
export const json = (data, status = 200, extra = {}) => new Response(JSON.stringify(data), { status, headers: { ...SEC, ...extra } });
export class HttpError extends Error { constructor(msg, status = 400, code) { super(msg); this.status = status; this.code = code; } }
export const fail = (msg, status = 400, code) => json({ error: msg, code }, status);
export const body = async (req) => { try { const b = await req.json(); return b && typeof b === 'object' ? b : {}; } catch { return {}; } };
// Free text: strip characters that could break HTML (frontend renders names with innerHTML), trim, cap length.
export const clean = (v, max = 200) => (v == null ? null : String(v).replace(/[<>"`\u0000-\u001f]/g, '').trim().slice(0, max) || null);
export const isDate = (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !isNaN(Date.parse(v + 'T00:00:00Z')) && new Date(v + 'T00:00:00Z').toISOString().slice(0, 10) === v;
export const isMonth = (v) => typeof v === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(v);
export const need = (cond, msg, status = 400) => { if (!cond) throw new HttpError(msg, status); };
export const addDays = (d, n) => { const x = new Date(d + 'T00:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
export const addMonthsISO = (d, n) => { const x = new Date(d + 'T00:00:00Z'); const day = x.getUTCDate(); x.setUTCDate(1); x.setUTCMonth(x.getUTCMonth() + n); const last = new Date(Date.UTC(x.getUTCFullYear(), x.getUTCMonth() + 1, 0)).getUTCDate(); x.setUTCDate(Math.min(day, last)); return x.toISOString().slice(0, 10); };
export async function audit(env, actor, action, detail, entity = null, entityId = null) {
  try { await env.DB.prepare('INSERT INTO audit_log (user,action,detail,entity,entity_id) VALUES (?,?,?,?,?)').bind(typeof actor === 'string' ? actor : actor?.username || 'system', action, typeof detail === 'string' ? detail.slice(0, 1000) : JSON.stringify(detail).slice(0, 1000), entity, entityId == null ? null : String(entityId)).run(); } catch {}
}
export async function notify(env, userId, kind, title, bodyText, link) {
  try { await env.DB.prepare('INSERT INTO notifications (user_id,kind,title,body,link) VALUES (?,?,?,?,?)').bind(userId, kind, title, bodyText, link || null).run(); } catch {}
}
