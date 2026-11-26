// Reports (needs reports.view): month report and year summary with summary cards, search, designation filter, CSV and print.
// CSV/print need reports.export; editing history totals needs attendance.mark. All text goes through esc().
import { api } from '../api.js';
import { avatar } from '../avatar.js';
import { icon } from '../icons.js';
import { csv, esc, fmt, monthLabel, toast, modal } from '../ui.js';
import { reload, can, getUser } from '../main.js';
import { empty, busy } from '../components/kit.js';

const COLS = [['L', 'Leaves'], ['BL', 'Blue Late'], ['HD', 'Half days'], ['AA', 'AA'], ['fwd', 'BL b/f'], ['blTotal', 'BL total'], ['blDed', 'BL ded.'], ['carry', 'BL c/f'], ['aaDed', 'AA ded.'], ['calActual', 'Working (cal.)'], ['actual', 'ACTUAL DAYS'], ['clExcess', 'Leaves > CL'], ['sandwich', 'Sandwich flags']];
const hasData = (data, k) => Object.values(data.rows[k] || {}).some(Boolean);
export default async function (el, ctx) {
  const { data } = ctx, money = can('salary.view'), exp = can('reports.export'), mark = can('attendance.mark'), school = data.settings?.school_name || 'Sanskruti';
  ctx.tab ||= 'month'; ctx.month ||= data.months.find((m) => hasData(data, m.key))?.key || data.months[0].key;
  let q = '', des = ''; const designations = [...new Set(data.staff.map((s) => s.designation).filter(Boolean))].sort();
  const again = async () => { await reload(); ctx.data = (await import('../main.js')).ctx.data; el.innerHTML = ''; (await import('./report.js')).default(el, ctx); };
  const keep = (s) => (!q || s.name.toLowerCase().includes(q.toLowerCase())) && (!des || s.designation === des);
  el.innerHTML = `<div class="h1">Reports <span class="spacer"></span><div class="seg" id="tabs">${[['month', 'Month report'], ['year', 'Year summary'], ['ded', 'Deductions']].map(([k, t]) => `<button data-t="${k}" class="${k === ctx.tab ? 'on' : ''}">${t}</button>`).join('')}</div></div>
   <div class="toolbar noprint">${ctx.tab === 'month' ? `<select id="ms" aria-label="Month">${data.months.map((m) => `<option value="${m.key}" ${m.key === ctx.month ? 'selected' : ''}>${monthLabel(m.key)}${m.closed ? ' (closed)' : ''}</option>`).join('')}</select>` : ''}
    <input type="search" id="q" placeholder="Search teacher" aria-label="Search teacher"><select id="df" aria-label="Designation"><option value="">All designations</option>${designations.map((d) => `<option value="${esc(d)}">${esc(d)}</option>`).join('')}</select>
    ${exp ? `<button class="btn lime" id="xl">${icon('down', 16)} Excel</button><button class="btn ghost" id="ex">${icon('down', 16)} CSV</button><button class="btn" id="pr">${icon('print', 16)} Print</button>` : ''}</div>
   <div class="printhead" hidden><div class="ph"><img src="/assets/logo.svg" alt=""><div><b>${esc(school)}</b><small>${ctx.tab === 'month' ? 'Attendance report, ' + esc(monthLabel(ctx.month)) : ctx.tab === 'year' ? 'Year summary' : 'Deductions'} · printed ${new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}</small></div></div></div><div id="body"></div>`;
  const body = el.querySelector('#body'); let table = [], file = '';
  function draw() {
    if (ctx.tab === 'month') {
      const m = data.months.find((x) => x.key === ctx.month), rows = data.rows[ctx.month] || {}, staff = data.staff.filter((s) => rows[s.id] && keep(s));
      const all = data.staff.filter((s) => rows[s.id]), sum = (k) => staff.reduce((a, s) => a + (+rows[s.id][k] || 0), 0), editable = mark && !m.closed && all.length && rows[all[0].id].source === 'manual';
      table = [['SR', 'Teacher', ...COLS.map((c) => c[1]), 'Remarks'], ...staff.map((s, i) => [i + 1, s.name, ...COLS.map(([k]) => rows[s.id][k]), rows[s.id].remarks])]; file = `attendance-${ctx.month}.csv`;
      if (!all.length) { body.innerHTML = `<div class="card">${empty('No attendance recorded for ' + monthLabel(ctx.month), 'Pick another month, or mark attendance first.')}</div>`; return; }
      body.innerHTML = `<div class="grid" style="margin-bottom:14px">${[['Staff on roll', m.on_roll ?? '–', `Teachers recorded: ${staff.length}`], ['Blue Late', sum('BL')], ['AA', sum('AA')], ['Deduction days', sum('dedDays')]].map(([t, v, detail]) => `<div class="card s3 ministat"><span class="muted">${t}</span><b ${typeof v === 'number' ? `data-count="${v}"` : ''}>${typeof v === 'number' ? fmt(v) : v}</b>${detail ? `<span class="muted">${detail}</span>` : ''}</div>`).join('')}</div>
       <p class="muted">${esc(monthLabel(ctx.month))} · school days ${m.school_days} · calendar days ${m.calendar_days}${m.closed ? ' · <span class="badge lime">Closed, frozen</span>' : ''}${editable ? ' · <b>blue boxes are editable</b>' : ''}</p>
       ${staff.length ? `<div class="tablewrap"><table><thead><tr><th class="name">Teacher</th>${COLS.map((c) => `<th>${c[1]}</th>`).join('')}${money ? '<th>Salary ded. (Rs)</th>' : ''}<th>Remarks</th></tr></thead><tbody>${staff.map((s) => { const r = rows[s.id];
        return `<tr><td class="name">${avatar(s.name, 28)}${esc(s.name)}</td>${COLS.map(([k]) => { const ed = editable && ['L', 'BL', 'HD', 'AA'].includes(k); return `<td>${ed ? `<input data-id="${s.id}" data-k="${k}" value="${esc(r[k])}" inputmode="decimal" aria-label="${esc(s.name)} ${k}" style="width:54px;padding:4px;text-align:center;color:var(--ink);font-weight:600;background:var(--lime-soft);min-height:34px">` : k === 'actual' ? `<b>${fmt(r[k])}</b>` : fmt(r[k])}</td>`; }).join('')}${money ? `<td>${r.salaryDed == null ? '–' : fmt(Math.round(r.salaryDed))}</td>` : ''}<td class="rem">${esc(r.remarks || '')}</td></tr>`; }).join('')}</tbody></table></div>` : `<div class="card">${empty('No teachers match your search')}</div>`}`;
      body.querySelectorAll('input[data-k]').forEach((inp) => (inp.onchange = async () => { const tr = inp.closest('tr'), g = (k) => tr.querySelector(`[data-k=${k}]`).value;
        try { await api('/manual', 'PUT', { staff_id: +inp.dataset.id, month: ctx.month, leaves: g('L'), bl: g('BL'), hd: g('HD'), aa: g('AA'), remarks: tr.querySelector('.rem').textContent }); toast('Saved and recalculated'); again(); } catch (x) { toast(x.message); inp.focus(); } }));
    } else if (ctx.tab === 'year') {
      const done = data.months.filter((m) => hasData(data, m.key)), sd = done.reduce((a, m) => a + m.school_days, 0);
      const list = data.staff.filter(keep).map((s) => { const per = done.map((m) => data.rows[m.key][s.id]?.actual ?? null), tot = per.reduce((a, v) => a + (v ?? 0), 0), days = done.reduce((a, m, i) => a + (per[i] == null ? 0 : m.school_days), 0), sumk = (k) => done.reduce((a, m) => a + (data.rows[m.key][s.id]?.[k] || 0), 0);
        return { s, per, tot, pct: days ? (tot / days) * 100 : null, L: sumk('L'), BL: sumk('BL'), ded: sumk('blDed') + sumk('aaDed') }; });
      table = [['Teacher', ...done.map((m) => m.key), 'Total', 'Leaves', 'BL', 'Deductions', 'Attendance %'], ['Staff on roll', ...done.map((m) => m.on_roll ?? ''), '', '', '', '', ''], ...list.map((x) => [x.s.name, ...x.per, x.tot, x.L, x.BL, x.ded, x.pct?.toFixed(1)])]; file = 'year-summary.csv';
      const low = list.filter((x) => x.pct != null && x.pct < 80).length;
      if (!done.length) { body.innerHTML = `<div class="card">${empty('No months recorded yet')}</div>`; return; }
      body.innerHTML = `<div class="grid" style="margin-bottom:14px">${[['Months recorded', done.length], ['School days', sd], ['Peak staff on roll', Math.max(0, ...done.map((m) => m.on_roll || 0))], ['Below 80% attendance', low]].map(([t, v]) => `<div class="card s3 ministat"><span class="muted">${t}</span><b data-count="${v}">${v}</b></div>`).join('')}</div>
       ${list.length ? `<div class="tablewrap"><table><thead><tr><th class="name">Teacher</th>${done.map((m) => `<th>${esc(monthLabel(m.key).slice(0, 3))}</th>`).join('')}<th>Total</th><th>Leaves</th><th>BL</th><th>Deduct.</th><th>Att. %</th></tr></thead><tbody>${list.map((x) => `<tr><td class="name">${avatar(x.s.name, 28)}${esc(x.s.name)}</td>${x.per.map((v) => `<td>${fmt(v)}</td>`).join('')}<td><b>${fmt(x.tot)}</b></td><td>${x.L}</td><td>${x.BL}</td><td>${fmt(x.ded)}</td><td><b style="color:${x.pct == null ? '' : x.pct < 80 ? 'var(--red)' : 'var(--green)'}">${x.pct == null ? '–' : x.pct.toFixed(1) + '%'}</b></td></tr>`).join('')}</tbody><tfoot><tr><th class="name">Staff on roll</th>${done.map((m) => `<td><b>${m.on_roll ?? '–'}</b></td>`).join('')}<td colspan="5">End-of-month headcount</td></tr></tfoot></table></div>` : `<div class="card">${empty('No teachers match your search')}</div>`}`;
    } else {
      const done = data.months.filter((m) => hasData(data, m.key)), list = data.staff.filter(keep).map((s) => { const per = done.map((m) => data.rows[m.key][s.id]?.dedDays ?? null), rs = done.map((m) => data.rows[m.key][s.id]?.salaryDed ?? null), sum = (a) => a.reduce((x, v) => x + (v || 0), 0); return { s, per, rs, days: sum(per), rupees: sum(rs) }; });
      table = [['Teacher', ...done.map((m) => m.key), 'Total days', ...(money ? ['Total Rs'] : [])], ...list.map((x) => [x.s.name, ...x.per, x.days, ...(money ? [Math.round(x.rupees)] : [])])]; file = 'deductions.csv';
      if (!done.length) { body.innerHTML = `<div class="card">${empty('No months recorded yet')}</div>`; return; }
      const withDed = list.filter((x) => x.days > 0).length, totD = list.reduce((a, x) => a + x.days, 0), totR = list.reduce((a, x) => a + x.rupees, 0);
      body.innerHTML = `<div class="grid" style="margin-bottom:14px">${[['Teachers with deductions', withDed], ['Total deduction days', totD], ...(money ? [['Total Rs', Math.round(totR)]] : [])].map(([t, v]) => `<div class="card s3 ministat"><span class="muted">${t}</span><b data-count="${v}" ${v % 1 ? 'data-dec="1"' : ''}>${fmt(v)}</b></div>`).join('')}</div>
       <p class="muted">Deduction days = leaves + half days + Blue Late + AA + sandwich${money ? '. Rupees include penalties.' : '.'}</p>
       ${list.length ? `<div class="tablewrap"><table><thead><tr><th class="name">Teacher</th>${done.map((m) => `<th>${esc(monthLabel(m.key).slice(0, 3))}</th>`).join('')}<th>Total days</th>${money ? '<th>Total Rs</th>' : ''}</tr></thead><tbody>${list.map((x) => `<tr><td class="name">${avatar(x.s.name, 28)}${esc(x.s.name)}</td>${x.per.map((v) => `<td>${fmt(v)}</td>`).join('')}<td><b>${fmt(x.days)}</b></td>${money ? `<td>${Math.round(x.rupees).toLocaleString('en-IN')}</td>` : ''}</tr>`).join('')}</tbody></table></div>` : `<div class="card">${empty('No teachers match your search')}</div>`}`;
    }
  }
  el.querySelector('#tabs').onclick = (e) => { const b = e.target.closest('[data-t]'); if (b) { ctx.tab = b.dataset.t; again(); } };
  el.querySelector('#ms')?.addEventListener('change', (e) => { ctx.month = e.target.value; again(); });
  el.querySelector('#q').oninput = (e) => { q = e.target.value; draw(); (body.querySelectorAll('[data-count]').forEach((n) => (n.textContent = n.dataset.count))); };
  el.querySelector('#df').onchange = (e) => { des = e.target.value; draw(); };
  el.querySelector('#ex')?.addEventListener('click', () => csv(table, file));
  el.querySelector('#xl')?.addEventListener('click', () => {
    const open = data.months.filter((m) => hasData(data, m.key)), m = modal(`<h3>Download Excel workbook</h3><p class="muted">Cover, staff master, one sheet per month (day marks and policy columns), year summary, leave register, deductions and track record.</p>
      <div class="field"><label>Months</label><div class="chips" id="mm">${open.map((x) => `<label class="badge" style="cursor:pointer"><input type="checkbox" value="${x.key}" checked> ${esc(monthLabel(x.key))}</label>`).join('')}</div></div>
      <div class="field"><label for="xd">Teachers</label><select id="xd"><option value="">All teachers</option>${designations.map((d) => `<option value="${esc(d)}">${esc(d)} only</option>`).join('')}</select></div>
      ${money ? '<label class="row muted" style="gap:8px"><input type="checkbox" id="xr"> Include rupee figures and penalties</label>' : ''}
      <p class="err" id="xe" role="alert"></p><div class="row" style="justify-content:flex-end"><button class="btn ghost" data-x>Cancel</button><button class="btn ghost" id="xc" hidden>Download CSV instead</button><button class="btn lime" id="xg">Download .xlsx</button></div>`);
    m.querySelector('[data-x]').onclick = () => m.remove(); m.querySelector('#xc').onclick = () => { csv(table, file); m.remove(); };
    m.querySelector('#xg').onclick = (ev) => busy(ev.currentTarget, async () => {
      const months = [...m.querySelectorAll('#mm input:checked')].map((i) => i.value), d = m.querySelector('#xd').value, er = m.querySelector('#xe'); er.textContent = '';
      if (!months.length) { er.textContent = 'Choose at least one month.'; return; }
      try { const { exportExcel } = await import('../export/run.js'); const r = await exportExcel(ctx, { months, staffIds: d ? new Set(data.staff.filter((s) => s.designation === d).map((s) => s.id)) : null, rupees: !!m.querySelector('#xr')?.checked }, getUser(), (t) => (ev.target.textContent = t));
        m.remove(); toast(r.partial ? 'Downloaded (some sheets were left out: your rights do not cover them)' : `Downloaded ${r.name}`); }
      catch (x) { er.textContent = x.message; m.querySelector('#xc').hidden = false; }
    });
  }); el.querySelector('#pr')?.addEventListener('click', () => print());
  draw();
}
