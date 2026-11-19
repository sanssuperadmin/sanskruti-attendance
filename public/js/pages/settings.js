import { api } from '../api.js';
import { monthLabel, toast } from '../ui.js';
import { reload } from '../main.js';
export default async function (el, ctx) {
  const d = await api('/settings'), again = async () => { await reload(); ctx.data = (await import('../main.js')).ctx.data; el.innerHTML = ''; (await import('./settings.js')).default(el, ctx); };
  el.innerHTML = `<div class="h1">Settings</div><div class="grid">
  <div class="card s6"><h3>Policy rules</h3>${d.settings.map((s) => `<div class="row"><div><b>${s.key.replace(/_/g, ' ')}</b><div class="muted">${s.note || ''}</div></div><span class="spacer"></span><input data-k="${s.key}" value="${s.value}" style="width:${s.key === 'school_name' ? 220 : 80}px"></div>`).join('')}<button class="btn lime" id="sv">Save rules</button></div>
  <div class="card s6"><h3>Holidays (Sundays are automatic)</h3><div class="row"><input type="date" id="hd"><input id="ho" placeholder="Occasion"><button class="btn" id="ha">Add</button></div>
    ${d.holidays.map((h) => `<div class="row">${h.date}<span class="muted">${h.occasion}</span><span class="spacer"></span><button class="btn ghost" data-x="${h.date}">Remove</button></div>`).join('') || '<p class="muted">None yet</p>'}</div>
  <div class="card s12"><h3>School days per month (blank = auto: days − Sundays − holidays) · lock a month to stop edits</h3>${d.months.map((m) => `<div class="row" data-m="${m.key}"><b style="width:150px">${monthLabel(m.key)}</b><input class="sd" value="${m.school_days ?? ''}" placeholder="auto" style="width:90px"><label><input type="checkbox" class="lk" ${m.locked ? 'checked' : ''}> Locked</label></div>`).join('')}</div></div>`;
  el.querySelector('#sv').onclick = async () => { await api('/settings', 'PUT', Object.fromEntries([...el.querySelectorAll('[data-k]')].map((i) => [i.dataset.k, i.value]))); toast('Rules saved'); again(); };
  el.querySelector('#ha').onclick = async () => { await api('/holidays', 'POST', { date: el.querySelector('#hd').value, occasion: el.querySelector('#ho').value }); again(); };
  el.querySelectorAll('[data-x]').forEach((b) => (b.onclick = async () => { await api('/holidays/' + b.dataset.x, 'DELETE'); again(); }));
  el.querySelectorAll('[data-m]').forEach((r) => r.querySelectorAll('input').forEach((i) => (i.onchange = async () => { await api('/months/' + r.dataset.m, 'PUT', { school_days: r.querySelector('.sd').value, locked: r.querySelector('.lk').checked }); toast('Saved'); })));
}
