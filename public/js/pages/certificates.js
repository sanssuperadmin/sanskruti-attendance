// Certificates (needs staff.exit): experience, relieving and joining letters on the school letterhead. The server decides if a letter may be issued (Policy 8).
import { api } from '../api.js';
import { icon } from '../icons.js';
import { esc, toast } from '../ui.js';
import { field, opts, skel, errorCard, busy, fdate, empty } from '../components/kit.js';
import { getUser } from '../main.js';
import { HEADER_URL } from '../config/media.js';
const TYPES = [['experience', 'Experience certificate'], ['relieving', 'Relieving letter'], ['joining', 'Joining confirmation letter']];
const TITLE = { experience: 'Experience Certificate', relieving: 'Relieving Letter', joining: 'Joining Confirmation Letter' };
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
export const serviceText = (s) => { const p = [s.years && plural(s.years, 'year'), s.months && plural(s.months, 'month'), s.days && plural(s.days, 'day')].filter(Boolean); return p.length > 1 ? p.slice(0, -1).join(', ') + ' and ' + p.at(-1) : p[0] || 'less than a day'; };
const who = (g) => (g === 'M' ? { t: 'Mr.', o: 'him', p: 'his' } : g === 'F' ? { t: 'Ms.', o: 'her', p: 'her' } : { t: '', o: 'them', p: 'their' });
export function letterHtml(d, remarks = '') {
  const w = who(d.staff.gender), name = `${w.t} ${esc(d.staff.name)}`.trim(), sch = esc(d.school_name || 'the school'), des = d.staff.designation ? esc(d.staff.designation) : 'a member of staff', wing = d.staff.wing ? ` (${esc(d.staff.wing)} wing)` : '';
  const body = d.type === 'experience' ? `<p>This is to certify that <b>${name}</b> was employed with <b>${sch}</b> as <b>${des}</b>${wing} from <b>${fdate(d.joined_on)}</b> to <b>${fdate(d.last_day)}</b>, a period of ${esc(serviceText(d.service))}.</p>${remarks ? `<p>${esc(remarks)}</p>` : ''}<p>We wish ${w.o} every success in ${w.p === 'their' ? 'their' : w.p} future.</p>`
    : d.type === 'relieving' ? `<p>This is to certify that <b>${name}</b>, <b>${des}</b>${wing}, who joined <b>${sch}</b> on <b>${fdate(d.joined_on)}</b>, has been relieved from the services of the school with effect from <b>${fdate(d.last_day)}</b>, the last working day.</p>${remarks ? `<p>${esc(remarks)}</p>` : ''}<p>We thank ${w.o} for the service rendered and wish ${w.o} every success.</p>`
    : `<p>This is to certify that <b>${name}</b> joined <b>${sch}</b> as <b>${des}</b>${wing} on <b>${fdate(d.joined_on)}</b>${['active', 'probation', 'notice'].includes(d.staff.status) ? ' and is currently working with us' : ''}.</p>${remarks ? `<p>${esc(remarks)}</p>` : ''}<p>This letter is issued on request.</p>`;
  return `<div class="letter" id="letter"><div class="lh">${HEADER_URL ? `<img src="${esc(HEADER_URL)}" alt="${sch}" data-fb="letter">` : ''}<div class="fb" ${HEADER_URL ? '' : 'style="display:flex"'}><img src="/assets/logo.svg" alt=""><b>${sch}</b></div></div>
   <div class="meta"><span>${d.staff.employee_code ? 'Employee code: ' + esc(d.staff.employee_code) : ''}</span><span>Date: ${fdate(d.issued_on)}</span></div><h2>${TITLE[d.type]}</h2>${body}
   <div class="sign"><div>Principal</div><div>Director</div></div></div>`;
}
export default async function (el) {
  const qs = new URLSearchParams(location.hash.split('?')[1] || ''), me = getUser(), isAdmin = ['admin', 'super_admin'].includes(me.role);
  el.innerHTML = `<div class="h1 noprint">Certificates</div><div id="box">${skel(2)}</div>`; const box = el.querySelector('#box');
  let staff = [];
  try { staff = await api('/staff'); } catch (x) { box.innerHTML = errorCard('The teacher list needs the "staff.view" right. ' + x.message, false); return; }
  staff.sort((a, b) => (a.status === 'left' ? -1 : 0) - (b.status === 'left' ? -1 : 0) || a.name.localeCompare(b.name));
  box.innerHTML = `<div class="grid noprint"><div class="card s12" style="display:grid;gap:12px"><div class="toolbar" style="margin:0">
     <div class="field" style="min-width:220px;flex:1"><label for="st">Teacher</label><select id="st">${opts([['', 'Choose a teacher'], ...staff.map((s) => [s.id, `${s.name}${s.status === 'left' ? ' (left)' : ''}`])], qs.get('staff') || '')}</select></div>
     <div class="field"><label for="ty">Letter</label><select id="ty">${opts(TYPES, qs.get('type') || 'experience')}</select></div></div>
     ${field('Extra line for the letter (optional)', '<input id="rm" maxlength="240" placeholder="Printed in the letter, not saved">')}
     <div class="row"><button class="btn lime" id="go">Prepare letter</button><button class="btn" id="pr" hidden>${icon('print', 16)} Print / Save as PDF</button></div>
     <p class="muted">Experience and relieving letters can only be prepared after the teacher has left. A teacher who left inside the probation period without being confirmed gets no experience letter (Policy 8).</p></div></div><div id="out" style="margin-top:14px"></div>`;
  const out = box.querySelector('#out'), pr = box.querySelector('#pr');
  async function make(override) {
    const id = box.querySelector('#st').value, type = box.querySelector('#ty').value; pr.hidden = true;
    if (!id) { out.innerHTML = `<div class="card">${empty('Choose a teacher first')}</div>`; return; }
    out.innerHTML = skel(1);
    try {
      const d = await api(`/staff/${id}/certificate?type=${type}${override ? '&override_reason=' + encodeURIComponent(override) : ''}`);
      out.innerHTML = `${d.probation_override ? `<div class="hintbox warn noprint" style="margin-bottom:12px"><b>Issued with an Admin override</b><span>Reason on record: ${esc(d.probation_override)}</span></div>` : ''}${letterHtml(d, box.querySelector('#rm').value.trim())}`; pr.hidden = false;
    } catch (x) {
      const probation = x.code === 'POLICY';
      out.innerHTML = `<div class="card" style="max-width:640px;display:grid;gap:10px"><h3>${probation ? 'Not allowed by policy' : 'Cannot prepare this letter'}</h3><p>${esc(x.message)}</p>
        ${probation && isAdmin ? `<div class="field"><label for="ov">Override reason (kept in the audit log)</label><input id="ov" maxlength="300" placeholder="Who approved it and why"></div><div><button class="btn danger" id="ovb">Issue anyway, with this reason</button></div><p class="err" id="oe" role="alert"></p>` : probation ? '<p class="muted">Only an Admin can override this.</p>' : ''}</div>`;
      out.querySelector('#ovb')?.addEventListener('click', () => { const r = out.querySelector('#ov').value.trim(); if (r.length < 5) return (out.querySelector('#oe').textContent = 'Write the reason (at least 5 characters).'); make(r); });
    }
  }
  box.querySelector('#go').onclick = (ev) => busy(ev.currentTarget, () => make(), toast);
  pr.onclick = () => { document.body.classList.add('print-letter'); print(); setTimeout(() => document.body.classList.remove('print-letter'), 500); };
  if (qs.get('staff')) make();
}
