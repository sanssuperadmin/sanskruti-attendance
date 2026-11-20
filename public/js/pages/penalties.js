// Penalties (needs penalty.apply): apply to one or many teachers, see the month's penalties, cancel one.
import { api } from '../api.js';
import { avatar } from '../avatar.js';
import { esc, toast, monthLabel } from '../ui.js';
import { field, opts, empty, skel, busy, confirmBox, errorCard, todayISO, thisMonth, fdate } from '../components/kit.js';
import { can } from '../main.js';

export default async function (el) {
  let staff = [], S = null, month = thisMonth(), sel = new Set(), q = '';
  el.innerHTML = `<div class="h1">Penalties</div><div id="box">${skel(3)}</div>`; const box = el.querySelector('#box');
  async function init() {
    try { [staff, S] = await Promise.all([api('/staff'), api('/settings').catch(() => null)]); staff = staff.filter((s) => s.status !== 'left'); } catch (x) { box.innerHTML = errorCard(x.message); box.querySelector('[data-retry]').onclick = init; return; }
    const val = (k) => S?.settings.find((s) => s.key === k)?.value, on = S ? val('uniform_penalty_enabled') === '1' : true, amt = val('uniform_penalty_amount') || '50';
    const months = [...new Set([thisMonth(), ...(S?.months.map((m) => m.key) || [])])].sort().reverse();
    box.innerHTML = `<div class="grid"><div class="card s6"><h3>Apply a penalty</h3>
      ${on ? '' : `<div class="hintbox warn">The uniform penalty is switched off in Settings. ${can('settings.edit') ? '<a href="#/settings">Open Settings</a> to turn it on.' : 'Ask an admin to turn it on.'} You can still apply an "Other" penalty.</div>`}
      <div class="formgrid">${field('Date', `<input id="dt" type="date" value="${todayISO()}">`)}${field('Kind', `<select id="kd">${opts([['UNIFORM', 'Uniform'], ['OTHER', 'Other']], on ? 'UNIFORM' : 'OTHER')}</select>`)}
       ${field('Amount (Rs)', `<input id="am" inputmode="decimal" value="${esc(amt)}">`, 'Default comes from Settings')}${field('Note (optional)', '<input id="nt" maxlength="200">')}</div>
      <div class="toolbar" style="margin:8px 0 0"><input type="search" id="q" placeholder="Search teachers" aria-label="Search teachers"><button class="btn ghost" id="sa">Select all shown</button><button class="btn ghost" id="sn">Clear</button></div>
      <div class="pickbox" id="pk"></div><p class="muted" id="sc"></p><p class="err" id="er" role="alert"></p><button class="btn lime" id="ap">Apply penalty</button></div>
      <div class="card s6"><div class="row" style="padding-top:0"><h3 style="flex:1">Penalties</h3><select id="mo" aria-label="Month">${opts(months.map((m) => [m, monthLabel(m)]), month)}</select></div><div id="ls">${skel(2)}</div></div></div>`;
    const draw = () => { const t = q.toLowerCase(), list = staff.filter((s) => !t || s.name.toLowerCase().includes(t));
      box.querySelector('#pk').innerHTML = list.length ? list.map((s) => `<label class="pickrow">${avatar(s.name, 30)}<span style="flex:1">${esc(s.name)} <span class="muted">${esc(s.designation || '')}</span></span><input type="checkbox" data-id="${s.id}" ${sel.has(s.id) ? 'checked' : ''}></label>`).join('') : empty('No teachers match');
      box.querySelector('#sc').textContent = `${sel.size} selected`; return list; };
    let shown = draw();
    box.querySelector('#q').oninput = (e) => { q = e.target.value; shown = draw(); };
    box.querySelector('#pk').onchange = (e) => { const c = e.target.closest('[data-id]'); if (!c) return; c.checked ? sel.add(+c.dataset.id) : sel.delete(+c.dataset.id); box.querySelector('#sc').textContent = `${sel.size} selected`; };
    box.querySelector('#sa').onclick = () => { shown.forEach((s) => sel.add(s.id)); draw(); }; box.querySelector('#sn').onclick = () => { sel.clear(); draw(); };
    box.querySelector('#mo').onchange = (e) => { month = e.target.value; list(); };
    box.querySelector('#ap').onclick = async (ev) => { const btn = ev.currentTarget, er = box.querySelector('#er'); er.textContent = ''; const g = (s) => box.querySelector(s).value;
      if (!sel.size) return (er.textContent = 'Select at least one teacher.');
      if (!(await confirmBox('Apply this penalty?', `Rs ${g('#am')} will be recorded for ${sel.size} teacher(s) on ${fdate(g('#dt'))}. You can cancel it later while the month is open.`, 'Apply'))) return;
      busy(btn, async () => { try { const r = await api('/penalties', 'POST', { staff_ids: [...sel], date: g('#dt'), kind: g('#kd'), amount: g('#am'), note: g('#nt') }); toast(`Applied to ${r.applied} teacher(s)`); sel.clear(); shown = draw(); month = g('#dt').slice(0, 7); box.querySelector('#mo').value = month; list(); } catch (x) { er.textContent = x.message; } }); };
    async function list() { const ls = box.querySelector('#ls'); ls.innerHTML = skel(2);
      try { const rows = await api('/penalties?month=' + month);
        ls.innerHTML = rows.length ? rows.map((p) => `<div class="list-row" data-id="${p.id}" style="${p.cancelled ? 'opacity:.55' : ''}"><div style="flex:1"><b style="${p.cancelled ? 'text-decoration:line-through' : ''}">${esc(p.staff_name)}</b><span class="muted">${fdate(p.date)} · ${p.kind === 'UNIFORM' ? 'Uniform' : 'Other'}${p.note ? ' · ' + esc(p.note) : ''} · by ${esc(p.applied_by || '–')}</span></div><b>Rs ${p.amount}</b>${p.cancelled ? '<span class="badge">Cancelled</span>' : '<button class="btn ghost" data-c>Cancel</button>'}</div>`).join('') : empty('No penalties this month');
        ls.onclick = async (e) => { const b = e.target.closest('[data-c]'); if (!b) return; const id = b.closest('[data-id]').dataset.id; if (!(await confirmBox('Cancel this penalty?', 'It will be struck off and no longer counts.', 'Cancel penalty', true))) return;
          try { await api('/penalties/' + id, 'DELETE'); toast('Penalty cancelled'); list(); } catch (x) { toast(x.message); } };
      } catch (x) { ls.innerHTML = errorCard(x.message); ls.querySelector('[data-retry]').onclick = list; } }
    list();
  }
  init();
}
