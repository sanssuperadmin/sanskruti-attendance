// My profile: overview, security, activity, preferences.
import { api, setToken } from '../api.js';
import { avatar } from '../avatar.js';
import { icon } from '../icons.js';
import { esc, toast, timeAgo, getTheme, setTheme, passwordScore, pwa, isInstalled, modal } from '../ui.js';

const RIGHTS = { 'attendance.view': 'See attendance for all staff', 'attendance.mark': 'Mark and correct attendance', 'leave.apply': 'Apply for leave', 'leave.approve': 'Approve or reject leave', 'staff.view': 'See the staff list and records', 'staff.edit': 'Add and edit staff details',
  'staff.exit': 'Give notice, record exits, print certificates', 'reports.view': 'Open reports', 'reports.export': 'Download or print reports (Excel, CSV, PDF)', 'users.manage': 'Create users and set their rights', 'settings.edit': 'Change school settings and policy numbers', 'calendar.edit': 'Edit holidays and restricted days',
  'health.view': 'See system health and errors', 'audit.view': 'See the audit log (who did what)', 'self.view': 'See your own attendance and record', 'salary.view': 'See salary and money columns', 'penalty.apply': 'Apply penalties', 'access.approve': 'Approve Google sign-in requests',
  'month.close': 'Close and reopen months', 'backup.run': 'Download a full backup' };
const ACTIONS = { login: 'Signed in', 'login.google': 'Signed in with Google', 'login.fail': 'Failed sign-in attempt', logout: 'Signed out of all devices', 'password.change': 'Changed password' };
const ROLE = { super_admin: 'Super Admin', admin: 'Admin', hr: 'HR', principal: 'Principal', teacher: 'Teacher' };
const TABS = [['overview', 'Overview'], ['security', 'Security'], ['activity', 'Activity'], ['prefs', 'Preferences']];

export default async function (el, ctx) {
  const me = ctx.me || (ctx.me = await api('/me')), u = me.user, staff = me.staff;
  let tab = (new URLSearchParams(location.hash.split('?')[1] || '').get('tab')) || 'overview';
  if (!TABS.some(([key]) => key === tab)) tab = 'overview';
  const draw = async () => {
    el.innerHTML = `<div class="hero">${avatar(u.name, 84, u.avatar_url)}<div style="flex:1;min-width:200px"><h2>${esc(u.name)}</h2>
      <p>${esc(u.email || u.username)}</p><div style="margin-top:10px;display:flex;gap:8px;flex-wrap:wrap"><span class="badge lime">${ROLE[u.role] || esc(u.role)}</span>${staff?.designation ? `<span class="badge">${esc(staff.designation)}</span>` : ''}</div></div></div>
      <div class="tabs" role="tablist" aria-label="Profile sections">${TABS.map(([k, t]) => `<button role="tab" id="profile-tab-${k}" data-t="${k}" aria-controls="profile-pane" class="${k === tab ? 'on' : ''}" aria-selected="${k === tab}">${t}</button>`).join('')}</div><div id="profile-pane" role="tabpanel" aria-labelledby="profile-tab-${tab}" tabindex="0"></div>`;
    el.querySelectorAll('[data-t]').forEach((b) => (b.onclick = () => { tab = b.dataset.t; history.replaceState(null, '', '#/profile?tab=' + tab); draw(); }));
    const pane = el.querySelector('#profile-pane'); await ({ overview, security, activity, prefs }[tab] || overview)(pane);
  };

  async function overview(p) {
    const row = (k, v) => `<dt>${k}</dt><dd>${v || '<span class="muted">Not set</span>'}</dd>`;
    let act = {}; try { act = await api('/me/activity'); } catch {}
    const method = act.has_password === undefined ? '' : act.has_password && act.has_google ? 'Password and Google' : act.has_password ? 'Password' : act.has_google ? 'Google' : 'Google (not used yet)';
    const can = (x) => u.perms.includes(x), canDo = Object.keys(RIGHTS).filter(can), cannot = Object.keys(RIGHTS).filter((x) => !can(x));
    const fd = (d) => (d ? new Date(String(d).slice(0, 10) + 'T00:00:00Z').toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }) : '');
    const SB = { probation: 'On probation', active: 'Active', notice: 'Serving notice', left: 'Left' };
    const recLink = can('staff.view') && staff ? `#/staff/${staff.id}` : can('self.view') && staff ? '#/my-profile-data' : '';
    p.innerHTML = `<div class="grid"><div class="card s6"><h3>Account</h3><dl class="kv" style="margin-top:14px">${row('Name', esc(u.name))}${row('Username', esc(u.username))}${row('Email', esc(u.email))}${row('Role', `<span class="badge lime">${ROLE[u.role] || esc(u.role)}</span>`)}${row('Sign-in method', method)}${row('Last sign-in', act.last_login_at ? timeAgo(act.last_login_at) : '')}${row('Member since', fd(act.created_at ? act.created_at.replace(' ', 'T') : ''))}</dl>
        <form id="nm" style="margin-top:16px;display:flex;gap:8px;flex-wrap:wrap"><input name="name" value="${esc(u.name)}" aria-label="Your name" maxlength="80" style="flex:1;min-width:160px"><button class="btn lime">Save name</button></form></div>
      <div class="card s6"><h3>Staff record</h3>${staff ? `<dl class="kv" style="margin-top:14px">${row('Designation', esc(staff.designation))}${row('Wing', esc(staff.wing))}${row('Employee code', esc(staff.employee_code))}${row('Status', esc(SB[staff.status] || staff.status))}${row('Joined', fd(staff.doj))}${staff.confirmation_date ? row('Confirmed', fd(staff.confirmation_date)) : ''}${row('Phone', esc(staff.phone))}${staff.salary_monthly != null ? row('Monthly salary', '₹' + Number(staff.salary_monthly).toLocaleString('en-IN')) : ''}</dl>${recLink ? `<a class="btn ghost" style="margin-top:12px" href="${recLink}">Open full record</a>` : ''}`
        : '<div class="empty"><b>Not linked to a staff record</b>Admin accounts are separate from the teacher list. An admin can link one if you also teach.</div>'}</div>
      <details class="card s12 profile-access"><summary><span><b>Access &amp; permissions</b><small>Set by your role (${ROLE[u.role] || esc(u.role)}) and the school admin</small></span><span class="badge lime">${canDo.length} granted</span><span class="badge">${cannot.length} not granted</span></summary>
        <div class="permission-grid"><section><h3>Granted</h3><p class="muted" style="margin:4px 0 10px">You can use these tools.</p>${canDo.length ? `<ul class="rights-list">${canDo.map((x) => `<li>${icon('check', 14)} ${RIGHTS[x]}</li>`).join('')}</ul>` : '<span class="muted">No rights yet.</span>'}</section>
        <section><h3>Not granted</h3><p class="muted" style="margin:4px 0 10px">Ask the school admin if you need access.</p>${cannot.length ? `<ul class="rights-list off">${cannot.map((x) => `<li>${RIGHTS[x]}</li>`).join('')}</ul>` : '<span class="muted">You have every available right.</span>'}</section></div></details></div>`;
    p.querySelector('#nm').onsubmit = async (e) => { e.preventDefault(); const n = e.target.name.value.trim(); if (!n) return toast('Enter your name');
      try { await api('/me', 'PUT', { name: n }); u.name = n; localStorage.setItem('user', JSON.stringify({ ...JSON.parse(localStorage.getItem('user') || '{}'), name: n })); toast('Name saved'); location.reload(); } catch (x) { toast(x.message); } };
  }

  function security(p) {
    p.innerHTML = `<div class="grid"><div class="card s6"><h3>Change password</h3><form id="pw" style="display:grid;gap:14px;margin-top:14px" novalidate>
        <div class="field"><label for="cp">Current password</label><input id="cp" type="password" autocomplete="current-password" required></div>
        <div class="field"><label for="np">New password</label><input id="np" type="password" autocomplete="new-password" required><div class="meter" aria-hidden="true"><i id="mt"></i></div><span class="hint" id="mh">At least 8 characters with letters and numbers.</span></div>
        <div class="field"><label for="rp">Repeat new password</label><input id="rp" type="password" autocomplete="new-password" required></div>
        <p id="pe" role="alert" style="color:var(--red);font-size:14px"></p><button class="btn lime">Update password</button></form>
        <p class="muted" style="margin-top:12px">Changing your password signs you out on other devices.</p></div>
      <div class="card s6"><h3>Devices</h3><p class="muted" style="margin:6px 0 14px">Sessions last 12 hours. If you used a shared or lost device, sign out everywhere.</p>
        <button class="btn danger" id="all">${icon('out', 16)} Sign out of all devices</button></div></div>`;
    const np = p.querySelector('#np'), mt = p.querySelector('#mt'), mh = p.querySelector('#mh'), cols = ['var(--red)', 'var(--red)', 'var(--orange)', 'var(--yellow)', 'var(--green)'], words = ['Too weak', 'Too weak', 'Fair', 'Good', 'Strong'];
    np.oninput = () => { const s = np.value ? passwordScore(np.value) : -1; mt.style.width = s < 0 ? 0 : (s + 1) * 20 + '%'; mt.style.background = cols[Math.max(s, 0)]; mh.textContent = s < 0 ? 'At least 8 characters with letters and numbers.' : words[s]; };
    p.querySelector('#pw').onsubmit = async (e) => { e.preventDefault(); const pe = p.querySelector('#pe'); pe.textContent = '';
      if (!p.querySelector('#cp').value) return (pe.textContent = 'Enter your current password.');
      if (passwordScore(np.value) < 2 || np.value.length < 8) return (pe.textContent = 'Choose a stronger password: 8+ characters with letters and numbers.');
      if (np.value !== p.querySelector('#rp').value) return (pe.textContent = 'The two new passwords do not match.');
      try { const r = await api('/me/password', 'POST', { current_password: p.querySelector('#cp').value, new_password: np.value }); if (r.token) setToken(r.token); e.target.reset(); np.oninput(); toast('Password updated'); } catch (x) { pe.textContent = x.message; } };
    p.querySelector('#all').onclick = () => modal(`<h3>Sign out of all devices?</h3><p class="muted">You will need to sign in again everywhere, including here.</p><div style="display:flex;gap:10px;justify-content:flex-end"><button class="btn ghost" data-x>Cancel</button><button class="btn danger" data-ok>Sign out everywhere</button></div>`, (m) => {
      m.querySelector('[data-x]').onclick = () => m.remove();
      m.querySelector('[data-ok]').onclick = async () => { try { await api('/auth/logout', 'POST'); } catch {} setToken(null); localStorage.removeItem('user'); location.hash = '#/login'; location.reload(); }; });
  }

  async function activity(p) {
    p.innerHTML = '<div class="skel" style="min-height:200px"></div>';
    try { const { activity: list } = await api('/me/activity');
      p.innerHTML = `<div class="card"><h3>Your recent activity</h3><p class="muted" style="margin:4px 0 8px">The last 30 actions on your account. If something here is not you, change your password.</p>${list.length ? `<div class="timeline">${list.map((a) => `<div class="it"><i></i><div><b>${esc(ACTIONS[a.action] || a.action.replace(/[._]/g, ' '))}</b>${a.detail && !ACTIONS[a.action] && !/^[0-9a-f:.]+$/i.test(a.detail) ? `<div class="muted">${esc(a.detail).slice(0, 140)}</div>` : ''}</div><span class="muted">${timeAgo(a.at)}</span></div>`).join('')}</div>` : '<div class="empty"><b>Nothing yet</b>Your sign-ins and changes will appear here.</div>'}</div>`;
    } catch (x) { p.innerHTML = `<div class="card empty"><b>Could not load activity</b>${esc(x.message)}</div>`; }
  }

  function prefs(p) {
    const t = getTheme();
    p.innerHTML = `<div class="grid"><div class="card s6"><h3>Appearance</h3><div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:14px">${[['light', 'Light'], ['dark', 'Dark'], ['auto', 'Match device']].map(([k, l]) => `<button class="chip ${k === t ? 'on' : ''}" data-th="${k}">${l}</button>`).join('')}</div></div>
      <div class="card s6"><h3>Install on your phone</h3><p class="muted" style="margin:6px 0 14px">${isInstalled() ? 'The app is installed on this device.' : 'Open it from your home screen like any app, with no browser bar.'}</p>
        ${isInstalled() ? '<span class="badge ok">Installed</span>' : `<button class="btn lime install ${pwa.prompt ? 'show' : ''}" id="inst">${icon('phone', 16)} Install app</button><p class="muted" id="how" style="${pwa.prompt ? 'display:none' : ''}">On iPhone: tap Share, then Add to Home Screen. On Android Chrome: menu, then Install app.</p>`}</div></div>`;
    p.querySelectorAll('[data-th]').forEach((b) => (b.onclick = () => { setTheme(b.dataset.th); prefs(p); }));
    p.querySelector('#inst')?.addEventListener('click', async () => { pwa.prompt?.prompt(); pwa.prompt = null; });
  }
  await draw();
}
