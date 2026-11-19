import { api } from '../api.js';
import { avatar } from '../avatar.js';
import { icon } from '../icons.js';
import { modal, toast } from '../ui.js';
import { reload } from '../main.js';
export default async function (el, ctx) {
  const list = ctx.data.staff, q = ctx.q || '';
  const elig = (s) => (!s.doj ? '<span class="muted">Add joining date</span>' : new Date(new Date(s.doj).setMonth(new Date(s.doj).getMonth() + ctx.data.settings.cl_service_months)) <= new Date() ? '<b style="color:#0c9b46">CL eligible</b>' : '<span class="muted">CL not yet</span>');
  el.innerHTML = `<div class="h1">Staff <input id="q" placeholder="Search" value="${q}"><span class="spacer"></span><button class="btn lime" id="add">${icon('plus', 16)} Add teacher</button></div><div class="grid">
   ${list.filter((s) => s.name.toLowerCase().includes(q.toLowerCase())).map((s) => `<div class="card s3" style="padding:16px;opacity:${s.active ? 1 : .5}"><div class="row">${avatar(s.name, 46)}<div><b>${s.name}</b><div class="muted">${s.designation || 'Designation?'}</div></div></div><div class="row muted">Joined ${s.doj || '—'}<span class="spacer"></span>${elig(s)}</div><button class="btn ghost" data-e="${s.id}" style="width:100%;justify-content:center">Edit</button></div>`).join('')}</div>`;
  el.querySelector('#q').oninput = (e) => { ctx.q = e.target.value; import('./staff.js').then((m) => m.default(el, ctx)).then(() => el.querySelector('#q').focus()); };
  const form = (s = {}) => modal(`<h3>${s.id ? 'Edit' : 'Add'} teacher</h3><input id="n" placeholder="Full name" value="${s.name || ''}"><select id="d">${['', 'PGT', 'TGT', 'PRT', 'Nursery', 'Other'].map((o) => `<option ${o === s.designation ? 'selected' : ''}>${o}</option>`).join('')}</select>
    <label class="muted">Date of joining</label><input id="j" type="date" value="${s.doj || ''}"><label class="muted"><input type="checkbox" id="a" ${s.active ?? 1 ? 'checked' : ''}> Active</label><button class="btn lime" id="s" style="justify-content:center">Save</button>`, (m) => (m.querySelector('#s').onclick = async () => {
    const b = { name: m.querySelector('#n').value, designation: m.querySelector('#d').value, doj: m.querySelector('#j').value, active: m.querySelector('#a').checked ? 1 : 0 };
    try { await api(s.id ? '/staff/' + s.id : '/staff', s.id ? 'PUT' : 'POST', b); m.remove(); toast('Saved'); await reload(); ctx.data = (await import('../main.js')).ctx.data; el.innerHTML = ''; (await import('./staff.js')).default(el, ctx); } catch (x) { toast(x.message); } }));
  el.querySelector('#add').onclick = () => form(); el.querySelectorAll('[data-e]').forEach((b) => (b.onclick = () => form(list.find((s) => s.id == b.dataset.e))));
}
