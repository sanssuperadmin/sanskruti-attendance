import { icon } from '../icons.js';
import { avatar } from '../avatar.js';
import { ring, fmt, monthLabel } from '../ui.js';
export default async function (el, { data }) {
  const withData = data.months.filter((m) => Object.values(data.rows[m.key]).some(Boolean));
  const cur = withData.at(-1) || data.months[0], rows = Object.entries(data.rows[cur.key]).filter(([, r]) => r);
  const sum = (k) => rows.reduce((a, [, r]) => a + r[k], 0), name = (id) => data.staff.find((s) => s.id == id).name;
  const pctOf = (m) => { const r = Object.values(data.rows[m.key]).filter(Boolean); return r.length ? (r.reduce((a, x) => a + x.actual, 0) / r.length / m.school_days) * 100 : null; };
  const totalPct = withData.length ? withData.reduce((a, m) => a + pctOf(m), 0) / withData.length : 0;
  const active = data.staff.filter((s) => s.active);
  const worst = rows.map(([id, r]) => ({ id, ded: r.blDed + r.aaDed + r.L + r.HD / 2, r })).sort((a, b) => b.ded - a.ded).slice(0, 4);
  document.getElementById('pill').innerHTML = `<span>${withData.length}/12 months recorded</span><div class="bar"><i style="width:0" id="pb"></i></div><span>${Math.round((withData.length / 12) * 100)}%</span>`;
  setTimeout(() => (document.getElementById('pb').style.width = (withData.length / 12) * 100 + '%'), 100);
  const stat = (t, n, sub, to) => `<div class="card s3"><a class="go" href="#/${to}">${icon('up', 18)}</a><h3>${t}</h3><div class="big" data-count="${n}">0</div><span class="muted">${sub}</span></div>`;
  el.innerHTML = `<div class="h1">Overview · ${monthLabel(cur.key)}</div><div class="grid">
   <div class="card s3"><a class="go" href="#/staff">${icon('up', 18)}</a><h3>Staff on roll</h3><div class="big" data-count="${active.length}">0</div><div style="display:flex;margin-top:8px">${active.slice(0, 6).map((s) => `<span style="margin-right:-8px">${avatar(s.name, 30)}</span>`).join('')}</div></div>
   ${stat('Leaves', sum('L'), 'full-day leaves', 'report')}${stat('Blue Late', sum('BL'), `${sum('blDed')} days deducted`, 'report')}${stat('AA / Half-days', sum('AA') + sum('HD'), `${sum('aaDed')} AA-deduction days`, 'report')}
   <div class="card s4"><h3>Overall attendance</h3><div style="display:grid;place-items:center;position:relative;margin:10px 0">${ring(totalPct)}<div style="position:absolute;text-align:center"><div style="font-size:34px;font-weight:300"><span data-count="${totalPct.toFixed(0)}">0</span>%</div><div class="muted">average</div></div></div></div>
   <div class="card s8"><h3>Monthly attendance %</h3><div class="bars" style="margin:22px 8px 30px">${data.months.map((m) => { const p = pctOf(m); setTimeout(() => (document.getElementById('b' + m.key).style.height = (p ?? 0) * 1.15 + 'px'), 200);
      return `<div id="b${m.key}" style="${p == null ? 'background:var(--line)' : p < 80 ? 'background:var(--orange)' : ''}" title="${p?.toFixed(1) ?? 'no data'}%"><b>${monthLabel(m.key).slice(0, 3)}</b></div>`; }).join('')}</div></div>
   <div class="card s7"><h3>Highest deductions – ${monthLabel(cur.key)}</h3>${worst.map((w) => `<div class="row">${avatar(name(w.id), 40)}<div><b>${name(w.id)}</b><div class="muted">${w.r.L} leave · ${w.r.BL} BL · ${w.r.AA} AA</div></div><span class="spacer"></span><b>${fmt(w.r.actual)}</b><span class="muted">/ ${cur.school_days} days</span></div>`).join('') || '<p class="muted">No data yet</p>'}</div>
   <div class="card s5 dark"><h3>Today's attendance</h3><div style="display:grid;place-items:center;margin:14px">${avatar('Principal', 90)}</div><p style="text-align:center;opacity:.8">Mark ${active.length} teachers in a few taps</p><br><a href="#/daily" class="btn lime" style="width:100%;justify-content:center">Open attendance register</a></div></div>`;
}
