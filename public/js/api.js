// All server calls live here.
let token = localStorage.getItem('token');
export const setToken = (t) => (t ? localStorage.setItem('token', t) : localStorage.removeItem('token'), (token = t));
export const hasToken = () => !!token;
export async function api(path, method = 'GET', data) {
  let r;
  try {
    r = await fetch('/api' + path, { method, headers: { 'content-type': 'application/json', ...(token ? { authorization: 'Bearer ' + token } : {}) }, body: data ? JSON.stringify(data) : undefined });
  } catch {
    throw new Error('Cannot reach the server. Check your internet connection and try again.');
  }
  const j = await r.json().catch(() => ({}));
  if (r.status === 401 && token) { setToken(null); localStorage.removeItem('user'); location.hash = '#/login'; location.reload(); }
  if (!r.ok) throw Object.assign(new Error(j.error || 'Request failed'), { status: r.status, code: j.code });
  return j;
}
