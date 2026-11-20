// Every unexpected error is stored so the Health page can show it. Never throws.
export async function logError(env, { source = 'api', severity = 'error', route, message, stack, user_id }) {
  try { const r = await env.DB.prepare('INSERT INTO error_log (source,severity,route,message,stack,user_id) VALUES (?,?,?,?,?,?)')
    .bind(source, severity, String(route || '').slice(0, 200), String(message || '').slice(0, 1000), String(stack || '').slice(0, 3000), user_id || null).run(); return r.meta?.last_row_id; } catch { return null; }
}
