export const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json' } });
export const fail = (msg, status = 400) => json({ error: msg }, status);
export const body = async (req) => { try { return await req.json(); } catch { return {}; } };
export const audit = (env, user, action, detail) =>
  env.DB.prepare('INSERT INTO audit_log (user,action,detail) VALUES (?,?,?)').bind(user, action, detail).run();
