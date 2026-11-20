// Staff directory: search, filters, cards/table, add teacher.
import { api } from '../api.js';
import { avatar } from '../avatar.js';
import { icon } from '../icons.js';
import { esc } from '../ui.js';
import { can } from '../main.js';
import { staffForm } from '../components/staff-form.js';
import { statusBadge, opts, empty, fdate, skel } from '../components/kit.js';

export default async function (el, ctx) {
  const st = ctx.dir ||= { q: '', status: '', des: '', view: 'cards' };
  el.innerHTML = `<div class="h1">Staff<span class="spacer"></span>${can('staff.edit') ? `<button class="btn lime" id="add">${icon('plus', 16)} Add teacher</button>` : ''}</div>
   <div class="toolbar"><input type="search" id="q" placeholder="Search name, phone or code" aria-label="Search staff" value="${esc(st.q)}"><select id="fs" aria-label="Status">${opts([['', 'All statuses'], ['active', 'Active'], ['probation', 'Probation'], ['notice', 'On notice'], ['left', 'Left']], st.status)}</select>
   <select id="fd" aria-label="Designation">${opts([['', 'All designations'], 'PGT', 'TGT', 'PRT', 'Nursery', 'Other'], st.des)}</select><div class="seg"><button data-v="cards" class="${st.view === 'cards' ? 'on' : ''}">Cards</button><button data-v="table" class="${st.view === 'table' ? 'on' : ''}">Table</button></div><span class="muted" id="cnt"></span></div><div id="out">${skel(2)}</div>`;
  let all; try { all = await api('/staff'); } catch (x) { el.querySelector('#out').innerHTML = `<div class="card empty"><b>Could not load staff</b>${esc(x.message)}<br><button class="btn" id="rt" style="margin-top:8px">Try again</button></div>`; el.querySelector('#rt').onclick = () => import('./staff.js').then((m) => m.default(el, ctx)); return; }
  const out = el.querySelector('#out');
  const draw = () => {
    const q = st.q.toLowerCase(), list = all.filter((s) => (!st.status || s.status === st.status) && (st.status || s.status !== 'left' || false || true) && (!st.des || s.designation === st.des) && (!q || [s.name, s.phone, s.employee_code, s.email].some((v) => (v || '').toLowerCase().includes(q))));
    el.querySelector('#cnt').textContent = `${list.length} of ${all.length}`;
    if (!list.length) { out.innerHTML = `<div class="card">${empty('No staff match', 'Try clearing the search or filters')}</div>`; return; }
    out.innerHTML = st.view === 'cards' ? `<div class="grid">${list.map((s) => `<a class="card s3 hov pcard" href="#/staff/${s.id}" style="opacity:${s.status === 'left' ? .6 : 1}"><div class="row">${avatar(s.name, 46, s.photo_url)}<div style="min-width:0"><b>${esc(s.name)}</b><div class="muted">${esc(s.designation || 'Designation?')}${s.wing ? ' · ' + esc(s.wing) : ''}</div></div></div><div class="row muted" style="padding:0">Joined ${fdate(s.doj)}<span class="spacer"></span>${statusBadge(s.status)}</div></a>`).join('')}</div>`
      : `<div class="tablewrap"><table class="stable"><thead><tr><th>Name</th><th>Designation</th><th>Wing</th><th>Joined</th><th>Phone</th><th>Status</th></tr></thead><tbody>${list.map((s) => `<tr><td class="name" style="text-align:left"><a href="#/staff/${s.id}" style="display:flex;gap:10px;align-items:center;color:inherit;text-decoration:none">${avatar(s.name, 28, s.photo_url)}${esc(s.name)}</a></td><td>${esc(s.designation || '–')}</td><td>${esc(s.wing || '–')}</td><td>${fdate(s.doj)}</td><td>${esc(s.phone || '–')}</td><td>${statusBadge(s.status)}</td></tr>`).join('')}</tbody></table></div>`;
  };
  let t; el.querySelector('#q').oninput = (e) => { st.q = e.target.value; clearTimeout(t); t = setTimeout(draw, 120); };
  el.querySelector('#fs').onchange = (e) => { st.status = e.target.value; draw(); }; el.querySelector('#fd').onchange = (e) => { st.des = e.target.value; draw(); };
  el.querySelectorAll('[data-v]').forEach((b) => (b.onclick = () => { st.view = b.dataset.v; el.querySelectorAll('[data-v]').forEach((x) => x.classList.toggle('on', x === b)); draw(); }));
  el.querySelector('#add')?.addEventListener('click', () => staffForm({}, async (r) => { location.hash = '#/staff/' + r.id; }));
  draw();
}
