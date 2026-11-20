// Access requests (needs access.approve): Google sign-ins waiting for approval, allowed domains, and the domain rule switch.
import { api } from '../api.js';
import { avatar } from '../avatar.js';
import { icon } from '../icons.js';
import { esc, modal, toast, timeAgo } from '../ui.js';
import { field, opts, empty, skel, busy, confirmBox, errorCard } from '../components/kit.js';
import { can } from '../main.js';

export default async function (el) {
  const canSet = can('settings.edit');
  el.innerHTML = `<div class="h1">Access requests</div><div id="box">${skel(3)}</div>`;
  const box = el.querySelector('#box');
  async function load() {
    box.innerHTML = skel(3);
    try {
      const [reqs, doms, staff, st] = await Promise.all([api('/access-requests'), api('/allowed-domains'), api('/staff').catch(() => []), api('/settings').catch(() => null)]);
      const rule = st ? st.settings.find((s) => s.key === 'domain_rule_enabled')?.value === '1' : null, pend = reqs.filter((r) => r.status === 'pending'), done = reqs.filter((r) => r.status !== 'pending');
      box.innerHTML = `<div class="grid">
       <div class="card s12"><h3>Waiting for approval <span class="count-chip" ${pend.length ? '' : 'hidden'}>${pend.length}</span></h3>
        ${pend.length ? pend.map((r) => `<div class="list-row" data-id="${r.id}">${avatar(r.name || r.email, 42)}<div style="flex:1;min-width:180px"><b>${esc(r.name || r.email)}</b><span class="muted">${esc(r.email)} · asked ${timeAgo(r.requested_at)}</span></div><button class="btn lime" data-d="approve">${icon('check', 16)} Approve</button><button class="btn ghost" data-d="reject">Reject</button></div>`).join('')
         : empty('No requests waiting', 'When someone from an allowed domain signs in with Google, they appear here.')}</div>
       <div class="card s6"><h3>Allowed email domains</h3><p class="muted">Anyone who signs in with Google from one of these domains can ask for access. You still approve each person.</p>
        ${doms.length ? doms.map((d) => `<div class="row"><b>${esc(d.domain)}</b><span class="spacer"></span>${canSet ? `<button class="btn ghost" data-rm="${esc(d.domain)}">Remove</button>` : ''}</div>`).join('') : empty('No domains added')}
        ${canSet ? `<div class="row"><input id="dm" placeholder="school.example.com" aria-label="Domain" style="flex:1"><button class="btn" id="da">Add domain</button></div><p class="err" id="de" role="alert"></p>` : '<p class="muted">Only people with the "settings.edit" right can change domains.</p>'}</div>
       <div class="card s6"><h3>Domain rule</h3>${rule === null ? '<p class="muted">Not available for your account.</p>' : `<div class="row"><b>${rule ? 'Switched ON' : 'Switched OFF'}</b><span class="spacer"></span>${canSet ? `<button class="btn ${rule ? 'ghost' : 'lime'}" id="tg">${rule ? 'Turn off' : 'Turn on'}</button>` : ''}</div>
        <div class="hintbox ${rule ? '' : 'warn'}">${rule ? 'People from allowed domains who sign in with Google create a request here.' : 'While OFF, only emails you added yourself can sign in with Google. Requests from domains are not created.'}</div>
        <p class="muted">Warning: turning this ON lets anyone with an email on an allowed domain send you a request. Nobody gets in until you approve them, so keep the domain list to your own school domain.</p>`}</div>
       <div class="card s12"><h3>Earlier decisions</h3>${done.length ? done.slice(0, 30).map((r) => `<div class="list-row"><div style="flex:1"><b>${esc(r.name || r.email)}</b><span class="muted">${esc(r.email)}</span></div><span class="badge ${r.status === 'approved' ? 'ok' : 'bad'}">${r.status === 'approved' ? 'Approved' : 'Rejected'}</span><span class="muted">by ${esc(r.decided_by || '–')} · ${timeAgo(r.decided_at)}</span></div>`).join('') : empty('Nothing decided yet')}</div></div>`;
      box.onclick = async (e) => {
        const d = e.target.closest('[data-d]'), rm = e.target.closest('[data-rm]');
        if (d) { const r = pend.find((x) => x.id === +d.closest('[data-id]').dataset.id); d.dataset.d === 'approve' ? approve(r, staff) : reject(r); }
        if (rm && await confirmBox('Remove this domain?', `People at ${rm.dataset.rm} will no longer be able to request access.`, 'Remove', true)) { try { await api('/allowed-domains/' + encodeURIComponent(rm.dataset.rm), 'DELETE'); toast('Domain removed'); load(); } catch (x) { toast(x.message); } }
      };
      box.querySelector('#da')?.addEventListener('click', (ev) => busy(ev.currentTarget, async () => { const er = box.querySelector('#de'); er.textContent = ''; try { await api('/allowed-domains', 'POST', { domain: box.querySelector('#dm').value }); toast('Domain added'); load(); } catch (x) { er.textContent = x.message; } }));
      box.querySelector('#tg')?.addEventListener('click', async (ev) => { const on = !rule, btn = ev.currentTarget;
        if (!(await confirmBox(on ? 'Turn the domain rule ON?' : 'Turn the domain rule OFF?', on ? 'Anyone on an allowed domain will be able to send an access request. You approve each one.' : 'New domain sign-ins will no longer create requests.', on ? 'Turn on' : 'Turn off'))) return;
        busy(btn, async () => { try { await api('/settings', 'PUT', { domain_rule_enabled: on ? '1' : '0' }); toast('Domain rule ' + (on ? 'on' : 'off')); load(); } catch (x) { toast(x.message); } }); });
    } catch (x) { box.innerHTML = errorCard(x.message); box.querySelector('[data-retry]').onclick = load; }
  }
  function approve(r, staff) {
    const m = modal(`<h3>Approve ${esc(r.name || r.email)}?</h3><p class="muted">${esc(r.email)} will be able to sign in with Google.</p>
      ${field('Role', `<select id="rl">${opts([['teacher', 'Teacher'], ['principal', 'Principal'], ['hr', 'HR']], 'teacher')}</select>`, 'Admins are created in Users & rights.')}
      ${field('Link to a staff record (optional)', `<select id="sf">${opts([['', 'Not linked'], ...staff.filter((s) => s.status !== 'left').map((s) => [s.id, s.name])])}</select>`)}
      <p class="err" id="er" role="alert"></p><div class="row" style="justify-content:flex-end"><button class="btn ghost" data-x>Cancel</button><button class="btn lime" id="ok">Approve</button></div>`);
    m.querySelector('[data-x]').onclick = () => m.remove();
    m.querySelector('#ok').onclick = (ev) => busy(ev.currentTarget, async () => { try { await api(`/access-requests/${r.id}/decide`, 'PUT', { decision: 'approve', role: m.querySelector('#rl').value, staff_id: m.querySelector('#sf').value ? +m.querySelector('#sf').value : undefined }); m.remove(); toast('Approved'); load(); } catch (x) { m.querySelector('#er').textContent = x.message; } });
  }
  async function reject(r) { if (!(await confirmBox('Reject this request?', `${r.email} will not get access.`, 'Reject', true))) return; try { await api(`/access-requests/${r.id}/decide`, 'PUT', { decision: 'reject' }); toast('Rejected'); load(); } catch (x) { toast(x.message); } }
  load();
}
