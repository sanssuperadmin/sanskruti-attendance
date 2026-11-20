// Teacher self-service: my staff record (read-only) and my timeline.
import { api } from '../api.js';
import { avatar } from '../avatar.js';
import { esc } from '../ui.js';
import { fdate, statusBadge, empty, errorCard, skel } from '../components/kit.js';
import { EVENT_LABEL } from './staff-profile.js';
export default async function (el, ctx) {
  const me = ctx.me || (ctx.me = await api('/me')), sid = me.user.staff_id;
  if (!sid) { el.innerHTML = `<div class="card" style="max-width:560px;margin:20px auto;text-align:center;display:grid;gap:10px"><h3>Your account is not linked to a staff record</h3><p class="muted">Please ask HR to link your login to your staff record.</p></div>`; return; }
  el.innerHTML = skel(2);
  try { const [s, ev] = await Promise.all([api('/staff/' + sid), api(`/staff/${sid}/events`)]), row = (k, v) => `<dt>${k}</dt><dd>${v || '<span class="muted">Not set</span>'}</dd>`;
    el.innerHTML = `<div class="hero">${avatar(s.name, 84, s.photo_url)}<div style="flex:1"><h2>${esc(s.name)}</h2><p>${esc(s.designation || '')}${s.wing ? ' · ' + esc(s.wing) : ''}</p><div style="margin-top:10px">${statusBadge(s.status)}</div></div></div>
     <div class="grid"><div class="card s6"><h3>My details</h3><dl class="kv" style="margin-top:14px">${row('Joined', fdate(s.doj))}${row('Employee code', esc(s.employee_code))}${row('Phone', esc(s.phone))}${row('Email', esc(s.email))}${row('Date of birth', fdate(s.dob))}${row('PF / UAN', esc(s.pf_uan))}</dl><p class="muted" style="margin-top:12px">To change anything here, please ask HR.</p></div>
     <div class="card s6"><h3>My timeline</h3><div class="timeline">${ev.map((e) => `<div class="it"><i></i><div><span class="tl-type">${esc(EVENT_LABEL[e.type] || e.type)}</span><div>${esc(e.detail || '')}</div></div><span class="muted">${fdate(e.date)}</span></div>`).join('') || empty('No events yet')}</div></div></div>`;
  } catch (x) { el.innerHTML = errorCard(x.message); el.querySelector('[data-retry]')?.addEventListener('click', () => import('./my-profile-data.js').then((m) => m.default(el, ctx))); }
}
