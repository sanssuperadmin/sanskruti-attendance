// All server calls live here.
let token = localStorage.getItem('token');
export const setToken = (t) => (t ? localStorage.setItem('token', t) : localStorage.removeItem('token'), (token = t));
export const hasToken = () => !!token;
export async function api(path, method = 'GET', data) {
  const r = await fetch('/api' + path, { method, headers: { 'content-type': 'application/json', ...(token ? { authorization: 'Bearer ' + token } : {}) }, body: data ? JSON.stringify(data) : undefined });
  const j = await r.json().catch(() => ({}));
  if (r.status === 401 && token) { setToken(null); location.hash = '#/login'; }
  if (!r.ok) throw new Error(j.error || 'Request failed');
  return j;
}
