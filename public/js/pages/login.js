import { api, setToken } from '../api.js';
import { toast } from '../ui.js';
export default async function (app) {
  const h = new URLSearchParams(location.hash.split('?')[1] || '');
  if (h.get('token')) { // returned from Google sign-in
    setToken(h.get('token')); try { const me = await api('/me'); localStorage.setItem('user', JSON.stringify(me.user)); } catch {}
    history.replaceState(null, '', '/#/dashboard'); return location.reload();
  }
  const { needsSetup, google } = await api('/auth/status');
  const note = h.get('error') ? `<p style="color:var(--red);text-align:center">${h.get('error').replace(/[<>]/g, '')}</p>` : h.get('pending') ? '<p style="text-align:center">Access requested. An admin will approve your account.</p>' : '';
  app.innerHTML = `<div class="login"><form class="box" id="f">
    <img class="hd" src="https://sanskrutischools.org/wp-content/uploads/2024/04/sanskruti-school-header.png" alt="Sanskruti – An English Medium School" onerror="this.outerHTML='<h2 style=text-align:center>Sanskruti<br><small style=font-weight:400>An English Medium School</small></h2>'">
    <h3 style="text-align:center;font-weight:500">${needsSetup ? 'Create the first admin account' : 'Staff Attendance Portal'}</h3>${note}
    ${google && !needsSetup ? '<a class="btn ghost" href="/api/auth/google/start" style="justify-content:center">Continue with Google</a><p class="muted" style="text-align:center">or sign in with username</p>' : ''}
    ${needsSetup ? '<input name="name" placeholder="Your name">' : ''}<input name="username" placeholder="Username or email" autocomplete="username" required>
    <input name="password" type="password" placeholder="Password" autocomplete="current-password" required><button class="btn lime" style="justify-content:center">${needsSetup ? 'Create & continue' : 'Sign in'}</button></form></div>`;
  document.getElementById('f').onsubmit = async (e) => {
    e.preventDefault(); const d = Object.fromEntries(new FormData(e.target));
    try { if (needsSetup) await api('/auth/setup', 'POST', d); const r = await api('/auth/login', 'POST', d);
      setToken(r.token); localStorage.setItem('user', JSON.stringify(r.user)); location.hash = '#/dashboard'; location.reload(); } catch (x) { toast(x.message); }
  };
}
