// Teacher self-service: my attendance by month.
import { api } from '../api.js';
import { esc, fmt, monthLabel } from '../ui.js';
import { empty, errorCard, thisMonth, skel } from '../components/kit.js';
export default async function (el, ctx) {
  const me = ctx.me || (ctx.me = await api('/me')), sid = me.user.staff_id;
  if (!sid) { el.innerHTML = `<div class="card" style="max-width:560px;margin:20px auto;text-align:center;display:grid;gap:10px"><h3>Your account is not linked to a staff record</h3><p class="muted">Please ask HR to link your login to your staff record. Your attendance will show here after that.</p></div>`; return; }
  el.innerHTML = skel(3);
  try { const rep = await api('/report/staff/' + sid), cur = rep.months.find((m) => m.key === thisMonth() && m.row) || rep.months.filter((m) => m.row).at(-1);
    el.innerHTML = `<div class="h1">My attendance <span class="sub">${esc(rep.staff.name)}</span></div>${cur ? `<div class="grid"><div class="card s3"><h3>Counted days</h3><div class="big">${fmt(cur.row.actual)}</div><span class="muted">${monthLabel(cur.key)} · of ${cur.school_days}</span></div><div class="card s3"><h3>Leave</h3><div class="big">${cur.row.L}</div></div><div class="card s3"><h3>Blue Late</h3><div class="big">${cur.row.BL}</div></div><div class="card s3"><h3>Deduction days</h3><div class="big">${fmt(cur.row.dedDays)}</div></div></div><br>` : ''}
     <div class="tablewrap"><table class="stable"><thead><tr><th>Month</th><th>School days</th><th>Leave</th><th>BL</th><th>HD</th><th>AA</th><th>Counted</th><th>Deduction</th></tr></thead><tbody>${rep.months.map((m) => `<tr><td><b>${monthLabel(m.key)}</b>${m.closed ? ' 🔒' : ''}</td><td>${m.school_days}</td>${m.row ? `<td>${m.row.L}</td><td>${m.row.BL}</td><td>${m.row.HD}</td><td>${m.row.AA}</td><td><b>${fmt(m.row.actual)}</b></td><td>${fmt(m.row.dedDays)} d</td>` : '<td colspan="6" class="muted">No data yet</td>'}</tr>`).join('')}</tbody></table></div>`;
  } catch (x) { el.innerHTML = errorCard(x.message); el.querySelector('[data-retry]')?.addEventListener('click', () => import('./my-attendance.js').then((m) => m.default(el, ctx))); }
}
