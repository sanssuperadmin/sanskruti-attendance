import { api, setToken } from '../api.js';
import { toast } from '../ui.js';
export default async function (app) {
  const { needsSetup } = await api('/auth/status');
  app.innerHTML = `<div class="login"><form class="box" id="f">
    <img class="hd" src="https://sanskrutischools.org/wp-content/uploads/2024/04/sanskruti-school-header.png" alt="Sanskruti – An English Medium School" onerror="this.outerHTML='<h2 style=text-align:center>Sanskruti<br><small style=font-weight:400>An English Medium School</small></h2>'">
    <h3 style="text-align:center;font-weight:500">${needsSetup ? 'Create the first admin account' : 'Staff Attendance Portal'}</h3>
    ${needsSetup ? '<input name="name" placeholder="Your name">' : ''}<input name="username" placeholder="Username" autocomplete="username" required>
    <input name="password" type="password" placeholder="Password" autocomplete="current-password" required><button class="btn lime" style="justify-content:center">${needsSetup ? 'Create & continue' : 'Sign in'}</button></form></div>`;
  document.getElementById('f').onsubmit = async (e) => {
    e.preventDefault(); const d = Object.fromEntries(new FormData(e.target));
    try { if (needsSetup) await api('/auth/setup', 'POST', d); const r = await api('/auth/login', 'POST', d);
      setToken(r.token); localStorage.setItem('user', JSON.stringify(r.user)); location.hash = '#/dashboard'; location.reload(); } catch (x) { toast(x.message); }
  };
}
