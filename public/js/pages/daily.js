import { api } from '../api.js';
import { avatar } from '../avatar.js';
import { icon } from '../icons.js';
import { fmt, monthLabel, toast } from '../ui.js';
import { reload } from '../main.js';
const NEXT = { '': 'P', P: 'L', L: 'HD', HD: 'BL', BL: 'AA', AA: '' };
export default async function (el, ctx) {
  const keys = ctx.data.months.map((m) => m.key), today = new Date().toISOString().slice(0, 7);
  ctx.month ||= keys.includes(today) ? today : keys[0];
  const i = keys.indexOf(ctx.month), key = ctx.month, marks = await api('/attendance?month=' + key);
  const hol = new Set(ctx.data.holidays.map((h) => h.date)), n = new Date(+key.slice(0, 4), +key.slice(5), 0).getDate();
  const days = Array.from({ length: n }, (_, k) => `${key}-${String(k + 1).padStart(2, '0')}`), isOff = (d) => new Date(d + 'T00:00:00Z').getUTCDay() === 0 || hol.has(d);
  const staff = ctx.data.staff.filter((s) => s.active);
  el.innerHTML = `<div class="h1">Attendance register<button class="btn ghost" id="pv">${icon('left', 16)}</button><span>${monthLabel(key)}</span><button class="btn ghost" id="nx">${icon('right', 16)}</button>
    <span class="spacer"></span><input type="date" id="bd" min="${days[0]}" max="${days[n - 1]}" value="${days.includes(new Date().toISOString().slice(0, 10)) ? new Date().toISOString().slice(0, 10) : days[0]}"><button class="btn lime" id="bulk">${icon('check', 16)} Mark all present</button></div>
    <div class="legend">${[['P', '#d9fbe6', 'Present'], ['L', '#ffe6c7', 'Leave'], ['HD', '#fff3b8', 'Half day'], ['BL', '#d8e4ff', 'Blue late'], ['AA', '#ffd9da', 'Absent, uninformed']].map(([c, b, t]) => `<span style="background:${b}">${c} · ${t}</span>`).join('')}<span class="muted">Tap a cell to cycle. Blank = counted present.</span></div>
    <div class="tablewrap"><table><thead><tr><th class="name">Teacher</th>${['L', 'BL', 'HD', 'AA', 'Days'].map((h) => `<th>${h}</th>`).join('')}${days.map((d) => `<th>${+d.slice(8)}</th>`).join('')}</tr></thead>
    <tbody>${staff.map((s) => `<tr data-id="${s.id}"><td class="name">${avatar(s.name, 30)}${s.name}</td>${['L', 'BL', 'HD', 'AA', 'actual'].map((c) => `<td data-c="${c}"><b>–</b></td>`).join('')}
      ${days.map((d) => `<td><span class="cell ${isOff(d) ? 'off' : marks[s.id]?.[d] || ''}" data-d="${d}">${isOff(d) ? '·' : marks[s.id]?.[d] || ''}</span></td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  const fill = () => { const rows = ctx.data.rows[key]; el.querySelectorAll('tbody tr').forEach((tr) => { const r = rows[tr.dataset.id];
    tr.querySelectorAll('[data-c]').forEach((td) => (td.innerHTML = `<b>${r ? fmt(r[td.dataset.c]) : '–'}</b>`)); }); }; fill();
  const move = (d) => () => { ctx.month = keys[i + d] || key; el.innerHTML = ''; import('./daily.js').then((m) => m.default(el, ctx)); };
  el.querySelector('#pv').onclick = move(-1); el.querySelector('#nx').onclick = move(1);
  let t; const refresh = () => { clearTimeout(t); t = setTimeout(async () => { await reload(); ctx.data = (await import('../main.js')).ctx.data; fill(); }, 350); };
  el.querySelector('tbody').onclick = async (e) => {
    const c = e.target.closest('.cell'); if (!c || c.classList.contains('off')) return;
    const id = c.closest('tr').dataset.id, cur = marks[id]?.[c.dataset.d] || '', nx = NEXT[cur];
    (marks[id] ||= {})[c.dataset.d] = nx; c.className = `cell ${nx} pop`; c.textContent = nx;
    try { await api('/attendance', 'PUT', { staff_id: +id, date: c.dataset.d, code: nx }); refresh(); } catch (x) { toast(x.message); }
  };
  el.querySelector('#bulk').onclick = async () => { await api('/attendance/bulk', 'POST', { date: el.querySelector('#bd').value }); toast('Marked present'); move(0)(); };
}
