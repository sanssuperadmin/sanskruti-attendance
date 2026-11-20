// Leaves: apply (with live hints) and my applications. HR/Admin can apply on behalf of a teacher.
import { api } from '../api.js';
import { icon } from '../icons.js';
import { esc, toast } from '../ui.js';
import { can } from '../main.js';
import { field, opts, empty, fdate, todayISO, leaveBadge, busy, confirmBox, skel } from '../components/kit.js';

export default async function (el, ctx) {
  const me = ctx.me || (ctx.me = await api('/me')), own = me.user.staff_id, approver = can('leave.approve');
  let staffList = []; if (approver) { try { staffList = can('staff.view') ? (await api('/staff')).filter((s) => s.status !== 'left') : ctx.data?.staff || []; } catch { /* own only */ } }
  if (!own && !staffList.length) { el.innerHTML = `<div class="card" style="max-width:560px;margin:20px auto;text-align:center;display:grid;gap:10px"><h3>Your account is not linked to a staff record</h3><p class="muted">Please ask HR to link your login to your staff record, then you can apply for leave here.</p></div>`; return; }
  const [rsd, hol] = await Promise.all([api('/restricted-days').catch(() => []), api('/holidays').catch(() => [])]), rset = new Map(rsd.map((r) => [r.date, r.reason || r.kind])), hset = new Set(hol.map((h) => h.date));
  let filter = '', scope = own ? 'mine' : 'all';
  el.innerHTML = `<div class="h1">Leaves</div><div class="grid"><div class="card s5" id="form"></div><div class="card s7"><div class="toolbar" style="margin:0 0 8px"><h3 style="flex:1">${approver ? 'Applications' : 'My applications'}</h3>
    ${approver && own ? '<div class="seg"><button data-sc="mine" class="on">Mine</button><button data-sc="all">Everyone</button></div>' : ''}<select id="fs" aria-label="Status">${opts([['', 'All'], ['pending', 'Pending'], ['approved', 'Approved'], ['rejected', 'Rejected'], ['cancelled', 'Cancelled']], filter)}</select></div><div id="list">${skel(2)}</div></div></div>`;
  const sel = approver && staffList.length ? `${field('Teacher', `<select id="who">${opts(staffList.map((s) => [s.id, s.name]), own || staffList[0].id)}</select>`, 'You can apply on behalf of a teacher')}` : '';
  const f = el.querySelector('#form');
  f.innerHTML = `<h3>Apply for leave</h3><form id="lf" style="display:grid;gap:12px;margin-top:12px" novalidate>${sel}
    ${field('Type', `<select id="ty">${opts([['CL', 'Casual leave (CL)'], ['LWP', 'Leave without pay'], ['OTHER', 'Other']])}</select>`)}
    <div class="formgrid">${field('From', `<input type="date" id="fr" min="${todayISO()}" required>`)}${field('To', `<input type="date" id="to" min="${todayISO()}" required>`)}</div>
    <label class="muted" style="display:flex;gap:8px;align-items:center"><input type="checkbox" id="hf"> Half day</label>
    ${field('Reason', '<textarea id="rs" rows="3" maxlength="400" placeholder="Reason for leave (formal application)" required></textarea>')}
    <div id="hint" class="hintbox" aria-live="polite">Pick dates to see your balance.</div><p class="err" id="er" role="alert"></p><button class="btn lime" id="sb">${icon('check', 16)} Send application</button></form>`;
  const $ = (s) => f.querySelector(s), sid = () => +($('#who')?.value || own);
  async function hint() {
    const fr = $('#fr').value, to = $('#to').value || fr, box = $('#hint'); box.className = 'hintbox'; let html = '';
    try { const b = await api('/leaves/balance/' + sid()); const left = Math.max(0, b.cl_per_month - b.cl_used_this_month);
      html += b.cl_eligible_now ? `<span>CL this month: <b>${left}</b> of ${b.cl_per_month} left</span>` : `<span>Casual leave is not available yet (service period not complete). Choose LWP or Other.</span>`; } catch (x) { html += `<span>${esc(x.message)}</span>`; }
    if (fr) { const hits = []; for (let d = new Date(fr + 'T00:00:00Z'), end = new Date(to + 'T00:00:00Z'); d <= end && hits.length < 40; d.setUTCDate(d.getUTCDate() + 1)) { const iso = d.toISOString().slice(0, 10); if (rset.has(iso)) hits.push(`${fdate(iso)} (${rset.get(iso)})`); }
      if (hits.length) { box.classList.add('warn'); html += `<span>Restricted day in range: ${hits.map(esc).join(', ')}. The server may refuse this.</span>`; }
      if (to < fr) { box.classList.add('warn'); html += '<span>The end date is before the start date.</span>'; } }
    box.innerHTML = html;
  }
  f.querySelectorAll('#fr,#to,#who,#ty').forEach((i) => i.addEventListener('change', () => { if (i.id === 'fr' && (!$('#to').value || $('#to').value < i.value)) $('#to').value = i.value; hint(); })); hint();
  $('#lf').onsubmit = (e) => { e.preventDefault(); const er = $('#er'); er.textContent = '';
    if (!$('#fr').value || !$('#to').value) return (er.textContent = 'Choose the from and to dates.'); if (!$('#rs').value.trim()) return (er.textContent = 'A reason is required.');
    busy($('#sb'), async () => { try { await api('/leaves', 'POST', { staff_id: sid(), type: $('#ty').value, from_date: $('#fr').value, to_date: $('#to').value, half_day: $('#hf').checked, reason: $('#rs').value });
      toast('Application sent'); $('#rs').value = ''; load(); } catch (x) { er.textContent = x.message; } }); };
  async function load() {
    const list = el.querySelector('#list'); list.innerHTML = skel(2);
    try { const q = new URLSearchParams(); if (filter) q.set('status', filter); if (approver && scope === 'mine' && own) q.set('staff_id', own);
      const rows = await api('/leaves' + (q.toString() ? '?' + q : ''));
      list.innerHTML = rows.length ? rows.map((l) => `<div class="list-row" style="align-items:flex-start"><div style="flex:1"><b>${fdate(l.from_date)}${l.to_date !== l.from_date ? ' – ' + fdate(l.to_date) : ''}${l.half_day ? ' · half day' : ''}</b><span class="muted">${approver && scope === 'all' ? esc(l.staff_name) + ' · ' : ''}${esc(l.type)} · ${esc(l.reason)}</span>${l.decision_note ? `<span class="muted">Note: ${esc(l.decision_note)}</span>` : ''}</div>${leaveBadge(l.status)}${l.status === 'pending' || (l.status === 'approved' && approver) ? `<button class="btn ghost" data-c="${l.id}" data-s="${l.status}" style="min-height:34px;padding:4px 10px">Cancel</button>` : ''}</div>`).join('') : empty('No applications', 'Applications you send will appear here');
    } catch (x) { list.innerHTML = `<div class="empty"><b>Could not load</b>${esc(x.message)}<br><button class="btn" id="rt" style="margin-top:8px">Try again</button></div>`; list.querySelector('#rt').onclick = load; }
  }
  el.querySelector('#fs').onchange = (e) => { filter = e.target.value; load(); };
  el.querySelectorAll('[data-sc]').forEach((b) => (b.onclick = () => { scope = b.dataset.sc; el.querySelectorAll('[data-sc]').forEach((x) => x.classList.toggle('on', x === b)); load(); }));
  el.querySelector('#list').onclick = async (e) => { const b = e.target.closest('[data-c]'); if (!b) return;
    if (!(await confirmBox('Cancel this application?', b.dataset.s === 'approved' ? 'The leave marks in the register will be removed.' : 'It will no longer be considered.', 'Cancel application', true))) return;
    busy(b, async () => { await api(`/leaves/${b.dataset.c}/cancel`, 'PUT'); toast('Cancelled'); load(); }, toast); };
  load();
}
