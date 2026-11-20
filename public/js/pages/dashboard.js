// Role-aware dashboard: managers (HR/Admin/Principal) see the school; teachers see their own month.
import { api } from '../api.js';
import { icon } from '../icons.js';
import { avatar } from '../avatar.js';
import { ring, fmt, monthLabel, esc } from '../ui.js';
import { reload, can } from '../main.js';
import { empty, fdate, daysUntil, addMonths, todayISO, thisMonth, errorCard, leaveBadge } from '../components/kit.js';

const settled = (p) => p.then((v) => v, () => null);
export default async function (el, ctx) {
  const manager = can(['reports.view', 'attendance.view']);
  if (!manager) return teacher(el, ctx);
  if (!ctx.data) await reload(); const data = ctx.data;
  const [staffFull, pending] = await Promise.all([can('staff.view') ? settled(api('/staff')) : null, can('leave.approve') ? settled(api('/leaves?status=pending')) : null]);
  const withData = data.months.filter((m) => Object.values(data.rows[m.key]).some(Boolean));
  const cur = data.months.find((m) => m.key === thisMonth()) || withData.at(-1) || data.months[0];
  const rows = Object.entries(data.rows[cur.key] || {}).filter(([, r]) => r), sum = (k) => rows.reduce((a, [, r]) => a + (r[k] || 0), 0);
  const byId = Object.fromEntries(data.staff.map((s) => [s.id, s])), nameOf = (id) => byId[id]?.name || 'Unknown';
  const pctOf = (m) => { const r = Object.values(data.rows[m.key]).filter(Boolean); return r.length ? (r.reduce((a, x) => a + x.actual, 0) / r.length / m.school_days) * 100 : null; };
  const curPct = pctOf(cur), onRoll = data.staff.filter((s) => s.active && s.status !== 'left').length;
  const money = can('salary.view');
  const worst = rows.map(([id, r]) => ({ id, ded: r.blDed + r.aaDed + r.L + r.HD / 2, r })).filter((w) => w.ded > 0).sort((a, b) => b.ded - a.ded).slice(0, 5);
  const S = data.settings, today = todayISO(), mm = today.slice(5, 7);
  const list = staffFull || [], live = list.filter((s) => s.status !== 'left');
  const bdays = live.filter((s) => s.dob && s.dob.slice(5, 7) === mm).map((s) => ({ s, day: +s.dob.slice(8) })).sort((a, b) => a.day - b.day);
  const annis = live.filter((s) => s.doj && s.doj.slice(5, 7) === mm && s.doj.slice(0, 4) < today.slice(0, 4)).map((s) => ({ s, day: +s.doj.slice(8), yrs: +today.slice(0, 4) - +s.doj.slice(0, 4) })).sort((a, b) => a.day - b.day);
  const notice = live.filter((s) => s.status === 'notice' && s.last_working_day).map((s) => ({ s, left: daysUntil(s.last_working_day) })).sort((a, b) => a.left - b.left);
  const probation = live.filter((s) => s.status === 'probation' && s.doj).map((s) => ({ s, end: addMonths(s.doj, +S.probation_months || 6) })).map((x) => ({ ...x, left: daysUntil(x.end) })).filter((x) => x.left <= 45).sort((a, b) => a.left - b.left);
  document.getElementById('pill').innerHTML = `<span>${withData.length}/12 months recorded</span><div class="bar"><i style="width:${(withData.length / 12) * 100}%"></i></div><span>${Math.round((withData.length / 12) * 100)}%</span>`;
  const stat = (t, n, sub, to) => `<a class="card s3 hov" href="#/${to}"><span class="go">${icon('up', 18)}</span><h3>${t}</h3><div class="big" data-count="${n}">0</div><span class="muted">${sub}</span></a>`;
  const rowP = (s, right) => `<div class="list-row">${avatar(s.name, 36)}<div style="flex:1"><b>${esc(s.name)}</b><span class="muted">${esc(s.designation || '')}</span></div>${right}</div>`;
  const dayTxt = (d) => `${d} ${new Date(today).toLocaleString('en', { month: 'short' })}`;
  el.innerHTML = `<div class="h1">Overview <span class="sub">${monthLabel(cur.key)}</span></div><div class="grid">
   ${stat('Staff on roll', onRoll, `${data.staff.filter((s) => s.status === 'notice').length} on notice`, 'staff')}
   ${pending ? stat('Pending approvals', pending.length, pending.length ? 'Waiting for a decision' : 'All clear', 'approvals') : stat('Leaves this month', sum('L'), 'full-day leaves', 'report')}
   ${stat('Leaves this month', sum('L'), `${sum('HD')} half-days`, 'report')}
   ${stat('Blue Late · AA', sum('BL'), `${sum('AA')} AA · ${fmt(sum('blDed'))} BL days deducted`, 'report')}
   <div class="card s4"><h3>Attendance · ${monthLabel(cur.key).split(' ')[0]}</h3><div style="display:grid;place-items:center;position:relative;margin:10px 0">${curPct == null ? empty('No data yet', 'Mark attendance to see the ring') : `${ring(curPct)}<div style="position:absolute;text-align:center"><div style="font-size:34px;font-weight:300"><span data-count="${curPct.toFixed(0)}">0</span>%</div><div class="muted">of ${cur.school_days} school days</div></div>`}</div></div>
   <div class="card s8"><h3>Monthly attendance %</h3><div class="bars" style="margin:22px 8px 30px">${data.months.map((m) => { const p = pctOf(m); return `<div style="height:${(p ?? 0) * 1.15}px;${p == null ? 'background:var(--line)' : p < 80 ? 'background:var(--orange)' : ''}" title="${p == null ? 'no data' : p.toFixed(1) + '%'}"><b>${monthLabel(m.key).slice(0, 3)}</b></div>`; }).join('')}</div></div>
   <div class="card s7"><h3>Highest deductions · ${monthLabel(cur.key)}</h3>${worst.map((w) => `<div class="list-row"><a href="#/staff/${w.id}" style="display:flex;gap:12px;align-items:center;flex:1;text-decoration:none;color:inherit;min-width:0">${avatar(nameOf(w.id), 40)}<div><b>${esc(nameOf(w.id))}</b><span class="muted">${w.r.L} leave · ${w.r.BL} BL · ${w.r.AA} AA</span></div></a><div style="text-align:right"><b>${fmt(w.r.dedDays)} d</b>${money && w.r.salaryDed != null ? `<span class="muted">Rs ${Math.round(w.r.salaryDed).toLocaleString('en-IN')}</span>` : ''}</div></div>`).join('') || empty('No deductions', 'Nothing recorded for this month')}</div>
   ${can('attendance.mark') ? `<div class="card s5 dark"><h3>Today's attendance</h3><div style="display:grid;place-items:center;margin:14px">${avatar('Principal', 90)}</div><p style="text-align:center;opacity:.8">Mark ${onRoll} teachers in a few taps</p><br><a href="#/daily" class="btn lime" style="width:100%;justify-content:center">Mark today's attendance</a></div>` : `<div class="card s5"><h3>Principal view</h3>${empty('Approvals and attendance overview', 'Open Approvals to decide leave requests')}</div>`}
   ${staffFull ? `<div class="card s4"><h3>Birthdays this month</h3>${bdays.map(({ s, day }) => rowP(s, `<span class="badge lime">${dayTxt(day)}</span>`)).join('') || empty('No birthdays', 'or dates of birth not added yet')}</div>
   <div class="card s4"><h3>Work anniversaries</h3>${annis.map(({ s, day, yrs }) => rowP(s, `<span class="badge">${yrs} yr · ${dayTxt(day)}</span>`)).join('') || empty('None this month')}</div>
   <div class="card s4"><h3>Probation ending soon</h3>${probation.map(({ s, end, left }) => rowP(s, `<span class="badge warn">${left < 0 ? 'overdue' : left + ' d'} · ${fdate(end)}</span>`)).join('') || empty('Nobody within 45 days')}</div>
   <div class="card s12"><h3>Staff on notice</h3>${notice.map(({ s, left }) => `<a class="list-row" href="#/staff/${s.id}" style="text-decoration:none;color:inherit">${avatar(s.name, 36)}<div style="flex:1"><b>${esc(s.name)}</b><span class="muted">Last working day ${fdate(s.last_working_day)}</span></div><span class="countdown">${left < 0 ? 'passed' : left + ' days left'}</span></a>`).join('') || empty('Nobody is serving notice')}</div>` : ''}</div>`;
}

async function teacher(el, ctx) {
  const me = ctx.me || (ctx.me = await api('/me')), sid = me.user.staff_id;
  if (!sid) { el.innerHTML = `<div class="card" style="max-width:560px;margin:20px auto;text-align:center;display:grid;gap:10px"><h3>Your account is not linked to a staff record yet</h3><p class="muted">Please ask HR to link your login to your staff record. After that your attendance and leave summary will show here.</p><a class="btn ghost" href="#/profile" style="justify-self:center">Go to my profile</a></div>`; return; }
  const [rep, bal, hol, rsd, pend, notes] = await Promise.all([api('/report/staff/' + sid).catch((e) => ({ err: e })), settled(api('/leaves/balance/' + sid)), settled(api('/holidays')), settled(api('/restricted-days')), settled(api('/leaves?status=pending')), settled(api('/notifications'))]);
  if (rep.err) { el.innerHTML = errorCard(rep.err.message); return; }
  const cur = rep.months.find((m) => m.key === thisMonth()) || rep.months.filter((m) => m.row).at(-1) || rep.months[0], r = cur?.row;
  const upcoming = (rsd || []).filter((d) => d.date >= todayISO()).slice(0, 3), clLeft = bal ? Math.max(0, bal.cl_per_month - bal.cl_used_this_month) : null;
  const stat = (t, v, sub) => `<div class="card s3"><h3>${t}</h3><div class="big">${v}</div><span class="muted">${sub}</span></div>`;
  el.innerHTML = `<div class="h1">My month <span class="sub">${cur ? monthLabel(cur.key) : ''}</span></div><div class="grid">
   ${stat('Days counted', r ? fmt(r.actual) : '–', cur ? `of ${cur.school_days} school days` : '')}${stat('Deduction days', r ? fmt(r.dedDays) : '–', 'this month')}
   ${stat('Leaves · BL', r ? `${r.L} · ${r.BL}` : '–', r ? `${r.HD} half-days · ${r.AA} AA` : 'No attendance yet')}${stat('CL available', clLeft == null ? '–' : bal.cl_eligible_now ? clLeft : 0, bal ? (bal.cl_eligible_now ? `of ${bal.cl_per_month} this month` : 'Not eligible yet (service period)') : '')}
   <div class="card s6"><h3>My pending leaves</h3>${(pend || []).map((l) => `<div class="list-row"><div style="flex:1"><b>${fdate(l.from_date)} – ${fdate(l.to_date)}</b><span class="muted">${esc(l.type)}${l.half_day ? ' · half day' : ''}</span></div>${leaveBadge(l.status)}</div>`).join('') || empty('No pending leaves')}<a class="btn lime" href="#/leaves" style="margin-top:12px">${icon('plus', 16)} Apply for leave</a></div>
   <div class="card s6"><h3>Next restricted days</h3>${upcoming.map((d) => `<div class="list-row"><div style="flex:1"><b>${fdate(d.date)}</b><span class="muted">${esc(d.kind || '')} ${esc(d.reason || '')}</span></div><span class="badge warn">No leave</span></div>`).join('') || empty('None coming up')}</div>
   <div class="card s12"><h3>My notifications</h3>${(notes || []).slice(0, 5).map((n) => `<div class="list-row" style="opacity:${n.read ? .6 : 1}"><div style="flex:1"><b>${esc(n.title)}</b><span class="muted">${esc(n.body || '')}</span></div>${n.read ? '' : '<span class="badge lime">New</span>'}</div>`).join('') || empty('You are all caught up')}</div></div>`;
}
