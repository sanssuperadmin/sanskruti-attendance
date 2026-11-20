// Approvals inbox (needs leave.approve): decide pending applications with a note and see the impact.
import { api } from '../api.js';
import { avatar } from '../avatar.js';
import { icon } from '../icons.js';
import { esc, modal, toast } from '../ui.js';
import { empty, fdate, leaveBadge, busy, setBell, skel } from '../components/kit.js';

export default async function (el, ctx) {
  const me = ctx.me || (ctx.me = await api('/me')); let tab = 'pending'; const hol = new Set((await api('/holidays').catch(() => [])).map((h) => h.date)), bal = {};
  const workdays = (a, b) => { let n = 0; for (let d = new Date(a + 'T00:00:00Z'), e = new Date(b + 'T00:00:00Z'); d <= e; d.setUTCDate(d.getUTCDate() + 1)) { if (d.getUTCDay() !== 0 && !hol.has(d.toISOString().slice(0, 10))) n++; } return n; };
  el.innerHTML = `<div class="h1">Approvals <span class="count-chip" id="cnt" hidden></span></div><div class="seg" id="tabs" style="margin-bottom:14px">${[['pending', 'Pending'], ['approved', 'Approved'], ['rejected', 'Rejected']].map(([k, t]) => `<button data-t="${k}" class="${k === tab ? 'on' : ''}">${t}</button>`).join('')}</div><div id="inbox">${skel(3)}</div>`;
  const box = el.querySelector('#inbox');
  async function load() {
    box.innerHTML = skel(3);
    try { const rows = await api('/leaves?status=' + tab), cnt = el.querySelector('#cnt'); if (tab === 'pending') { cnt.hidden = !rows.length; cnt.textContent = rows.length; }
      if (!rows.length) { box.innerHTML = `<div class="card">${empty(tab === 'pending' ? 'No pending applications' : 'Nothing here yet', tab === 'pending' ? 'New leave requests will appear here' : '')}</div>`; return; }
      box.innerHTML = `<div class="grid">${rows.map((l) => { const mine = l.staff_id === me.user.staff_id && !['super_admin', 'admin'].includes(me.user.role);
        return `<div class="card s6 leave-card" data-id="${l.id}"><div class="top2">${avatar(l.staff_name, 44)}<div style="flex:1;min-width:0"><b>${esc(l.staff_name)}</b><div class="muted">${esc(l.type)}${l.half_day ? ' · half day' : ''} · ${workdays(l.from_date, l.to_date) * (l.half_day ? .5 : 1)} working day(s)</div></div>${leaveBadge(l.status)}</div>
         <div><b>${fdate(l.from_date)}${l.to_date !== l.from_date ? ' – ' + fdate(l.to_date) : ''}</b><p class="muted" style="margin-top:4px">${esc(l.reason)}</p>${l.decision_note ? `<p class="muted">Decision note: ${esc(l.decision_note)}</p>` : ''}</div>
         <div class="chips"><span class="badge" data-bal="${l.staff_id}">CL balance…</span></div>
         ${l.status === 'pending' ? (mine ? '<p class="muted">You cannot decide your own application. Another approver must do it.</p>' : `<div class="row" style="padding:0"><button class="btn lime" data-d="approve">${icon('check', 16)} Approve</button><button class="btn ghost" data-d="reject">Reject</button></div>`) : `<span class="muted">Decided by ${esc(l.decided_by || '–')}</span>`}</div>`; }).join('')}</div>`;
      const ids = [...new Set(rows.map((r) => r.staff_id))]; ids.forEach(async (id) => { bal[id] ||= await api('/leaves/balance/' + id).catch(() => null); const b = bal[id];
        box.querySelectorAll(`[data-bal="${id}"]`).forEach((c) => (c.textContent = b ? (b.cl_eligible_now ? `CL: ${Math.max(0, b.cl_per_month - b.cl_used_this_month)} of ${b.cl_per_month} left this month` : 'Not CL-eligible yet') : 'Balance unavailable')); });
    } catch (x) { box.innerHTML = `<div class="card empty"><b>Could not load</b>${esc(x.message)}<br><button class="btn" id="rt" style="margin-top:8px">Try again</button></div>`; box.querySelector('#rt').onclick = load; }
  }
  box.onclick = (e) => { const b = e.target.closest('[data-d]'); if (!b) return; const card = b.closest('[data-id]'), id = card.dataset.id, approve = b.dataset.d === 'approve';
    const m = modal(`<h3>${approve ? 'Approve' : 'Reject'} this application?</h3><p class="muted">${approve ? 'Approved days are written into the attendance register.' : 'The teacher is told it was rejected.'}</p><div class="field"><label>Note (optional)</label><input id="nt" maxlength="300" placeholder="Shown to the teacher"></div><p class="err" id="er" role="alert"></p><div class="row" style="justify-content:flex-end"><button class="btn ghost" data-x>Cancel</button><button class="btn ${approve ? 'lime' : 'danger'}" data-ok>${approve ? 'Approve' : 'Reject'}</button></div>`);
    m.querySelector('[data-x]').onclick = () => m.remove();
    m.querySelector('[data-ok]').onclick = (ev) => busy(ev.currentTarget, async () => { try { await api(`/leaves/${id}/decide`, 'PUT', { decision: approve ? 'approve' : 'reject', note: m.querySelector('#nt').value }); m.remove(); toast(approve ? 'Approved' : 'Rejected');
      try { setBell((await api('/me')).unread); } catch { /* bell refreshes later */ } load(); } catch (x) { m.querySelector('#er').textContent = x.message; } }); };
  el.querySelector('#tabs').onclick = (e) => { const b = e.target.closest('[data-t]'); if (!b) return; tab = b.dataset.t; el.querySelectorAll('#tabs button').forEach((x) => x.classList.toggle('on', x === b)); load(); };
  load();
}
