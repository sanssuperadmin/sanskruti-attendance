import { api } from '../api.js';
import { avatar } from '../avatar.js';
import { icon } from '../icons.js';
import { csv, fmt, monthLabel, toast } from '../ui.js';
import { reload } from '../main.js';
const COLS = [['L', 'Leaves'], ['BL', 'Blue Late'], ['HD', 'Half days'], ['AA', 'AA'], ['fwd', 'BL b/f'], ['blTotal', 'BL total'], ['blDed', 'BL ded.'], ['carry', 'BL c/f'], ['aaDed', 'AA ded.'], ['calActual', 'Working (cal.)'], ['actual', 'ACTUAL DAYS'], ['clExcess', 'Leaves > CL'], ['sandwich', 'Sandwich flags']];
export default async function (el, ctx) {
  const { data } = ctx; ctx.tab ||= 'month'; ctx.month ||= data.months.find((m) => Object.values(data.rows[m.key]).some(Boolean))?.key || data.months[0].key;
  const rerender = async () => { await reload(); ctx.data = (await import('../main.js')).ctx.data; el.innerHTML = ''; (await import('./report.js')).default(el, ctx); };
  const tabs = `<button class="chip ${ctx.tab === 'month' ? 'on' : ''}" data-t="month">Month report</button><button class="chip ${ctx.tab === 'year' ? 'on' : ''}" data-t="year">Year summary</button>`;
  let body = '', file = '', table = [];
  if (ctx.tab === 'month') {
    const m = data.months.find((x) => x.key === ctx.month), rows = data.rows[ctx.month], staff = data.staff.filter((s) => rows[s.id]);
    const editable = staff.length && rows[staff[0].id].source === 'manual';
    table = [['SR', 'Teacher', ...COLS.map((c) => c[1]), 'Remarks'], ...staff.map((s, i) => [i + 1, s.name, ...COLS.map(([k]) => rows[s.id][k]), rows[s.id].remarks])]; file = `attendance-${ctx.month}.csv`;
    body = `<p class="muted">School days ${m.school_days} · calendar days ${m.calendar_days} · ${staff.length} staff${editable ? ' · <b>blue boxes are editable</b>' : ''}</p>
    <div class="tablewrap"><table><thead><tr><th class="name">Teacher</th>${COLS.map((c) => `<th>${c[1]}</th>`).join('')}<th>Remarks</th></tr></thead><tbody>
    ${staff.map((s) => { const r = rows[s.id]; return `<tr><td class="name">${avatar(s.name, 28)}${s.name}</td>${COLS.map(([k]) => {
      const ed = editable && ['L', 'BL', 'HD', 'AA'].includes(k); return `<td>${ed ? `<input data-id="${s.id}" data-k="${k}" value="${r[k]}" style="width:54px;padding:4px;text-align:center;color:var(--blue);background:var(--lime-soft)">` : k === 'actual' ? `<b>${fmt(r[k])}</b>` : fmt(r[k])}</td>`; }).join('')}<td>${r.remarks || ''}</td></tr>`; }).join('')}</tbody></table></div>`;
  } else {
    const done = data.months.filter((m) => Object.values(data.rows[m.key]).some(Boolean)), sd = done.reduce((a, m) => a + m.school_days, 0);
    const list = data.staff.map((s) => { const per = done.map((m) => data.rows[m.key][s.id]?.actual ?? null), tot = per.reduce((a, v) => a + (v ?? 0), 0), days = done.reduce((a, m, i) => a + (per[i] == null ? 0 : m.school_days), 0);
      const sumk = (k) => done.reduce((a, m) => a + (data.rows[m.key][s.id]?.[k] || 0), 0); return { s, per, tot, pct: days ? (tot / days) * 100 : null, L: sumk('L'), BL: sumk('BL'), ded: sumk('blDed') + sumk('aaDed') }; });
    table = [['Teacher', ...done.map((m) => m.key), 'Total', 'Leaves', 'BL', 'Deductions', 'Attendance %'], ...list.map((x) => [x.s.name, ...x.per, x.tot, x.L, x.BL, x.ded, x.pct?.toFixed(1)])]; file = 'year-summary.csv';
    body = `<p class="muted">${done.length} months recorded · ${sd} school days</p><div class="tablewrap"><table><thead><tr><th class="name">Teacher</th>${done.map((m) => `<th>${monthLabel(m.key).slice(0, 3)}</th>`).join('')}<th>Total</th><th>Leaves</th><th>BL</th><th>Deduct.</th><th>Att. %</th></tr></thead><tbody>
    ${list.map((x) => `<tr><td class="name">${avatar(x.s.name, 28)}${x.s.name}</td>${x.per.map((v) => `<td>${fmt(v)}</td>`).join('')}<td><b>${fmt(x.tot)}</b></td><td>${x.L}</td><td>${x.BL}</td><td>${x.ded}</td><td><b style="color:${x.pct == null ? '' : x.pct < 80 ? 'var(--red)' : 'var(--green)'}">${x.pct == null ? '–' : x.pct.toFixed(1) + '%'}</b></td></tr>`).join('')}</tbody></table></div>`;
  }
  el.innerHTML = `<div class="h1">Reports ${tabs}<span class="spacer"></span>${ctx.tab === 'month' ? `<select id="ms">${data.months.map((m) => `<option value="${m.key}" ${m.key === ctx.month ? 'selected' : ''}>${monthLabel(m.key)}</option>`).join('')}</select>` : ''}
    <button class="btn ghost noprint" id="ex">${icon('down', 16)} CSV</button><button class="btn noprint" id="pr">${icon('print', 16)} Print</button></div>${body}`;
  el.querySelectorAll('[data-t]').forEach((b) => (b.onclick = () => { ctx.tab = b.dataset.t; rerender(); }));
  el.querySelector('#ms')?.addEventListener('change', (e) => { ctx.month = e.target.value; rerender(); });
  el.querySelector('#ex').onclick = () => csv(table, file); el.querySelector('#pr').onclick = () => print();
  el.querySelectorAll('input[data-k]').forEach((inp) => (inp.onchange = async () => { const tr = inp.closest('tr'), g = (k) => tr.querySelector(`[data-k=${k}]`).value;
    await api('/manual', 'PUT', { staff_id: +inp.dataset.id, month: ctx.month, leaves: g('L'), bl: g('BL'), hd: g('HD'), aa: g('AA'), remarks: tr.lastElementChild.textContent }); toast('Saved & recalculated'); rerender(); }));
}
