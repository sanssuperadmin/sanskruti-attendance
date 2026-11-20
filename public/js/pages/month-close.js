// Month close (needs month.close): freeze a finished month so later rule or salary changes cannot alter it, or reopen it.
import { api } from '../api.js';
import { icon } from '../icons.js';
import { esc, toast, monthLabel, timeAgo } from '../ui.js';
import { skel, busy, confirmBox, errorCard, thisMonth } from '../components/kit.js';
import { can } from '../main.js';

export default async function (el) {
  el.innerHTML = `<div class="h1">Month close</div><div class="notice" style="margin-bottom:14px">${icon('shield', 20)}<div>Closing a month <b>freezes</b> its attendance, leaves, penalties and results. Rules, salary changes and edits will no longer change it. You can reopen it later if something was wrong.</div></div><div id="box">${skel(3)}</div>`;
  const box = el.querySelector('#box');
  async function load() {
    box.innerHTML = skel(3);
    try {
      const S = await api('/settings'), yr = await api('/report/year').catch(() => null), au = can('audit.view') ? await api('/audit').catch(() => []) : null;
      const has = (k) => (yr ? Object.values(yr.rows[k] || {}).some(Boolean) : null), last = {}; (au || []).filter((a) => /^month\.(close|reopen)$/.test(a.action)).forEach((a) => { last[a.detail] ||= a; });
      const closedKeys = S.months.filter((m) => m.closed).map((m) => m.key), cur = thisMonth();
      box.innerHTML = `<div class="card">${S.months.map((m) => { const d = has(m.key), closed = !!m.closed, future = m.key > cur, a = last[m.key];
        const badge = closed ? '<span class="badge lime">Closed</span>' : d ? '<span class="badge warn">Open, has data</span>' : '<span class="badge">Open, no data</span>';
        const canClose = !closed && d !== false && !future, canReopen = closed;
        return `<div class="mrow" data-m="${m.key}"><b>${monthLabel(m.key)}</b><div>${badge} <span class="muted">${closed ? 'Results are frozen.' : d === null ? 'Data check not available for your account.' : d ? 'Ready to close once the month is over.' : future ? 'Future month.' : 'No attendance recorded.'}</span>${a ? `<div class="muted">Last ${a.action === 'month.close' ? 'closed' : 'reopened'} by ${esc(a.user)} · ${timeAgo(a.at)}</div>` : ''}</div>
          <div>${canReopen ? `<button class="btn ghost" data-a="reopen" ${closedKeys.some((k) => k > m.key) ? 'title="Reopen the later closed months first"' : ''}>Reopen</button>` : `<button class="btn lime" data-a="close" ${canClose ? '' : 'disabled'}>${icon('check', 16)} Close month</button>`}</div></div>`; }).join('') || '<p class="muted">No months yet.</p>'}</div><p class="err" id="er" role="alert" style="margin-top:10px"></p>`;
    } catch (x) { box.innerHTML = errorCard(x.message); box.querySelector('[data-retry]').onclick = load; }
  }
  box.onclick = async (e) => { const b = e.target.closest('[data-a]'); if (!b || b.disabled) return; const k = b.closest('[data-m]').dataset.m, close = b.dataset.a === 'close', er = box.querySelector('#er'); er.textContent = '';
    const ok = close ? await confirmBox(`Close ${monthLabel(k)}?`, 'This freezes the month: attendance, leaves, penalties, rules and salary changes will no longer change its results. You can reopen it later.', 'Close month') : await confirmBox(`Reopen ${monthLabel(k)}?`, 'The month becomes editable again and its results are recalculated from the current rules.', 'Reopen month', true);
    if (!ok) return; busy(b, async () => { try { await api(`/months/${k}/${close ? 'close' : 'reopen'}`, 'POST'); toast(close ? 'Month closed' : 'Month reopened'); load(); } catch (x) { er.textContent = x.message; toast(x.message); } }); };
  load();
}
