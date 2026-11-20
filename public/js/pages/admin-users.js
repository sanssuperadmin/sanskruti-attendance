// Users & rights (needs users.manage): list, create, edit, disable, reset password, sign out everywhere, and the rights editor.
import { api } from '../api.js';
import { avatar } from '../avatar.js';
import { icon } from '../icons.js';
import { esc, modal, toast, timeAgo } from '../ui.js';
import { field, opts, empty, skel, busy, confirmBox, errorCard } from '../components/kit.js';

const RANK = { super_admin: 4, admin: 3, hr: 2, principal: 2, teacher: 1 };
const ROLE_NAME = { super_admin: 'Super Admin', admin: 'Admin', hr: 'HR', principal: 'Principal', teacher: 'Teacher' };
// group -> [permission, plain-words explanation]
const GROUPS = [
  ['Attendance', [['attendance.view', 'See the attendance register and day marks.'], ['attendance.mark', 'Mark or change attendance, mark all present, edit history totals.']]],
  ['Leave', [['leave.apply', 'Apply for leave (own, or for a teacher if also allowed to see staff).'], ['leave.approve', 'Approve or reject leave applications and see everyone\'s applications.']]],
  ['Staff', [['staff.view', 'See the staff directory and profiles.'], ['staff.edit', 'Add teachers and change their details.'], ['staff.exit', 'Give notice, record exit and rejoin.'], ['self.view', 'See their own attendance and record.']]],
  ['Reports', [['reports.view', 'Open reports and the year summary.'], ['reports.export', 'Download or print reports.']]],
  ['Money', [['salary.view', 'See salary and rupee deductions. Without this, rupees are never shown.'], ['penalty.apply', 'Apply and cancel penalties (such as the uniform penalty).']]],
  ['Admin', [['users.manage', 'Create users and change roles and rights (this page).'], ['access.approve', 'Approve Google sign-in access requests.'], ['settings.edit', 'Change policy rules and allowed domains.'], ['calendar.edit', 'Edit holidays, restricted days and school days.'], ['month.close', 'Close and reopen months (freezes the results).']]],
  ['System', [['health.view', 'See system health and error reports.'], ['audit.view', 'See the audit trail.'], ['backup.run', 'Download a full backup.']]],
];

export default async function (el, ctx) {
  const me = (ctx.me ||= await api('/me')).user, myPerms = new Set(me.perms || []);
  let users = [], meta = null, staff = [], q = '', role = '';
  el.innerHTML = `<div class="h1">Users &amp; rights <span class="spacer"></span><button class="btn lime" id="add">${icon('plus', 16)} Add user</button></div>
   <div class="toolbar"><input type="search" id="q" placeholder="Search name, email or username" aria-label="Search users"><select id="rf" aria-label="Filter by role"><option value="">All roles</option>${opts(Object.entries(ROLE_NAME))}</select></div><div id="box">${skel(3)}</div>`;
  const box = el.querySelector('#box');
  const canManage = (t) => t.id === me.id ? false : RANK[me.role] > RANK[t.role];
  async function load() {
    box.innerHTML = skel(3);
    try { [users, meta] = await Promise.all([api('/users'), api('/permissions')]); staff = await api('/staff').catch(() => []); draw(); }
    catch (x) { box.innerHTML = errorCard(x.message); box.querySelector('[data-retry]').onclick = load; }
  }
  function draw() {
    const t = q.toLowerCase(), list = users.filter((u) => (!role || u.role === role) && (!t || [u.name, u.email, u.username].some((v) => (v || '').toLowerCase().includes(t))));
    if (!list.length) { box.innerHTML = `<div class="card">${empty('No users found', q || role ? 'Try a different search.' : 'Add the first user.')}</div>`; return; }
    box.innerHTML = `<div class="card ulist">${list.map((u) => `<div class="list-row" data-id="${u.id}">${avatar(u.name, 42)}
      <div style="flex:1;min-width:180px"><b>${esc(u.name)}${u.id === me.id ? ' (you)' : ''}</b><span class="muted">${esc(u.email || u.username)}</span></div>
      <span class="badge ${u.role === 'teacher' ? '' : 'lime'}">${ROLE_NAME[u.role] || esc(u.role)}</span>
      <span class="badge ${u.status === 'active' ? 'ok' : 'bad'}">${u.status === 'active' ? 'Active' : 'Disabled'}</span>
      <span class="badge" title="How they can sign in">${u.has_password ? 'Password' : 'Google only'}</span>
      <span class="muted" style="min-width:90px">${u.last_login_at ? timeAgo(u.last_login_at) : 'Never signed in'}</span>
      <button class="btn ghost" data-act="rights">Rights</button><button class="btn ghost" data-act="edit">${canManage(u) || u.id === me.id ? 'Edit' : 'View'}</button></div>`).join('')}</div>`;
  }
  box.onclick = (e) => { const b = e.target.closest('[data-act]'); if (!b) return; const u = users.find((x) => x.id === +b.closest('[data-id]').dataset.id); b.dataset.act === 'rights' ? rights(u) : edit(u); };
  el.querySelector('#q').oninput = (e) => { q = e.target.value; draw(); };
  el.querySelector('#rf').onchange = (e) => { role = e.target.value; draw(); };
  el.querySelector('#add').onclick = () => edit(null);
  const staffOpts = (sel) => opts([['', 'Not linked'], ...staff.filter((s) => s.status !== 'left').map((s) => [s.id, s.name])], sel);

  function edit(u) {
    const isNew = !u, ro = !isNew && !canManage(u) && u.id !== me.id, self = !isNew && u.id === me.id, mine = Object.keys(ROLE_NAME).filter((r) => r !== 'super_admin' && RANK[me.role] > RANK[r]);
    const roleList = isNew ? mine : (mine.includes(u.role) ? mine : [u.role, ...mine]);
    const m = modal(`<h3>${isNew ? 'Add a user' : ro ? 'User details' : 'Edit user'}</h3>
     ${ro ? `<div class="hintbox warn">${esc(u.role === 'super_admin' ? 'The Super Admin cannot be changed here.' : 'You cannot manage a user of equal or higher rank.')}</div>` : ''}
     ${self ? '<div class="hintbox">This is your own account. Your role and status cannot be changed here.</div>' : ''}
     <div class="formgrid">${field('Name', `<input id="nm" maxlength="80" value="${esc(u?.name || '')}" ${ro ? 'disabled' : ''}>`)}
     ${field('Role', `<select id="rl" ${ro || self ? 'disabled' : ''}>${opts(roleList.map((r) => [r, ROLE_NAME[r]]), u?.role || 'teacher')}</select>`)}
     ${isNew ? field('Email', '<input id="em" type="email" maxlength="120" placeholder="name@gmail.com">', 'Needed for Google sign-in') + field('Username (optional)', '<input id="un" maxlength="40" placeholder="defaults to the email">') : field('Email / username', `<input value="${esc(u.email || u.username)}" disabled>`)}
     ${field('Linked staff record', `<select id="sf" ${ro ? 'disabled' : ''}>${staffOpts(u?.staff_id)}</select>`, 'Lets a teacher see their own attendance')}
     ${!isNew ? field('Status', `<select id="st" ${ro || self ? 'disabled' : ''}>${opts([['active', 'Active'], ['disabled', 'Disabled (cannot sign in)']], u.status)}</select>`) : ''}</div>
     ${isNew ? `<label class="lock"><input type="checkbox" id="go"> Sign in with Google only (no password)</label><div id="pwf">${field('Temporary password', '<input id="pw" type="text" autocomplete="off" placeholder="8+ characters, letters and numbers">', 'Tell them privately and ask them to change it in My profile')}</div>`
       : ro ? '' : `${field('Set a new password (optional)', '<input id="pw" type="text" autocomplete="off" placeholder="Leave empty to keep the current one">', 'This signs them out everywhere.')}`}
     <p class="err" id="er" role="alert"></p>
     <div class="row" style="justify-content:flex-end">${!isNew && !ro ? '<button class="btn ghost" id="lo">Sign out everywhere</button>' : ''}<button class="btn ghost" data-x>${ro ? 'Close' : 'Cancel'}</button>${ro ? '' : `<button class="btn lime" id="ok">${isNew ? 'Create user' : 'Save'}</button>`}</div>`);
    m.querySelector('[data-x]').onclick = () => m.remove();
    const go = m.querySelector('#go'); if (go) go.onchange = () => (m.querySelector('#pwf').hidden = go.checked);
    const err = (t) => (m.querySelector('#er').textContent = t);
    m.querySelector('#lo')?.addEventListener('click', async () => { if (!(await confirmBox('Sign out everywhere?', `${u.name} will be signed out on every device and must sign in again.`, 'Sign out everywhere', true))) return;
      try { await api('/users/' + u.id, 'PUT', { force_logout: true }); toast('Signed out everywhere'); } catch (x) { err(x.message); } });
    m.querySelector('#ok')?.addEventListener('click', (ev) => busy(ev.currentTarget, async () => { err('');
      const g = (s) => m.querySelector(s)?.value ?? '', pw = g('#pw').trim();
      try {
        if (isNew) { const gOnly = m.querySelector('#go').checked; if (gOnly && !g('#em').trim()) return err('Google sign-in needs an email address.'); if (!gOnly && !pw) return err('Type a temporary password, or tick "Google only".');
          await api('/users', 'POST', { name: g('#nm'), email: g('#em') || undefined, username: g('#un') || undefined, role: g('#rl'), password: gOnly ? undefined : pw, staff_id: g('#sf') ? +g('#sf') : undefined }); toast('User created'); }
        else { if (pw && !(await confirmBox('Change password?', 'The old password stops working and the user is signed out everywhere.', 'Change password'))) return;
          const body = { name: g('#nm'), role: self ? u.role : g('#rl'), status: self ? u.status : g('#st'), staff_id: g('#sf') ? +g('#sf') : null }; if (pw) body.new_password = pw;
          if (!self && body.status === 'disabled' && u.status === 'active' && !(await confirmBox('Disable this user?', `${u.name} will be signed out and cannot sign in until you enable the account again.`, 'Disable', true))) return;
          await api('/users/' + u.id, 'PUT', body); toast('Saved'); }
        m.remove(); load();
      } catch (x) { err(x.message); } }, toast));
  }

  function rights(u) {
    const defs = new Set(meta.defaults[u.role] || []), ov = { ...u.overrides }, pending = {}; const sa = u.role === 'super_admin', self = u.id === me.id, locked = sa || self || !canManage(u);
    const state = (p) => (p in pending ? pending[p] : p in ov ? ov[p] : null), eff = (p) => (sa ? true : state(p) === null ? defs.has(p) : state(p));
    const why = sa ? 'The Super Admin always has every right.' : self ? 'You cannot change your own rights.' : !canManage(u) ? 'You cannot manage a user of equal or higher rank.' : '';
    const m = modal(`<h3>Rights for ${esc(u.name)}</h3><p class="muted">Role: <b>${ROLE_NAME[u.role]}</b>. "Default" follows the role. "Granted" adds a right, "Denied" removes it. Changes work the next time they open a page.</p>
      ${why ? `<div class="hintbox warn">${esc(why)}</div>` : ''}<div id="pl"></div><p class="err" id="er" role="alert"></p>
      <div class="row" style="justify-content:flex-end"><button class="btn ghost" data-x>Close</button>${locked ? '' : '<button class="btn lime" id="sv" disabled>Save changes</button>'}</div>`);
    m.querySelector('.box').classList.add('wide');
    const draw = () => { m.querySelector('#pl').innerHTML = GROUPS.map(([g, list]) => `<div class="pgroup">${g}</div>${list.map(([p, d]) => { const s = state(p), cannotGrant = !myPerms.has(p);
      return `<div class="prow" data-p="${p}"><div><b>${p}</b> <span class="eff ${eff(p) ? 'yes' : 'no'}">${eff(p) ? 'Allowed' : 'Not allowed'}</span><div class="sethelp">${esc(d)} Role default: ${defs.has(p) ? 'yes' : 'no'}.</div></div>
        <div class="tri" role="group" aria-label="${p}"><button class="d ${s === null ? 'on' : ''}" data-v="null" ${locked ? 'disabled' : ''}>Default</button><button class="g ${s === true ? 'on' : ''}" data-v="true" ${locked || cannotGrant ? 'disabled' : ''} ${cannotGrant ? 'title="You cannot grant a right you do not have"' : ''}>Granted</button><button class="x ${s === false ? 'on' : ''}" data-v="false" ${locked ? 'disabled' : ''}>Denied</button></div></div>`; }).join('')}`).join(''); m.querySelector('#sv') && (m.querySelector('#sv').disabled = !Object.keys(pending).length); };
    draw();
    m.querySelector('[data-x]').onclick = () => m.remove();
    m.querySelector('#pl').onclick = (e) => { const b = e.target.closest('[data-v]'); if (!b || b.disabled) return; const p = b.closest('[data-p]').dataset.p, v = JSON.parse(b.dataset.v), cur = p in ov ? ov[p] : null;
      if (v === cur) delete pending[p]; else pending[p] = v; draw(); };
    m.querySelector('#sv')?.addEventListener('click', (ev) => busy(ev.currentTarget, async () => { try { await api(`/users/${u.id}/permissions`, 'PUT', { perms: pending }); toast('Rights saved'); m.remove(); load(); } catch (x) { m.querySelector('#er').textContent = x.message; } }, toast));
  }
  load();
}
