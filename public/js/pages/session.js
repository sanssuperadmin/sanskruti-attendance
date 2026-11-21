// New session (Admin only on the server): adds the 12 months of the next Apr-Mar session. Nothing old is changed or deleted.
import { api } from '../api.js';
import { esc, toast, monthLabel } from '../ui.js';
import { skel, errorCard, busy, confirmBox } from '../components/kit.js';
import { reload } from '../main.js';
const lab = (y) => `${y}-${String(y + 1).slice(2)}`;
export default async function (el) {
  el.innerHTML = `<div class="h1">New academic session</div><div id="box">${skel(2)}</div>`; const box = el.querySelector('#box');
  async function load() {
    box.innerHTML = skel(2);
    try {
      const p = await api('/session/rollover');
      if (!p.will_create.length) { box.innerHTML = `<div class="card" style="max-width:640px"><h3>Session ${lab(p.next_session_year)} already exists</h3><p class="muted">All 12 months are already there. Nothing to add. Use Calendar to set holidays for them.</p><a class="btn" href="#/calendar">Open Calendar</a></div>`; return; }
      box.innerHTML = `<div class="grid"><div class="card s7" style="display:grid;gap:12px"><h3>Add session ${lab(p.next_session_year)}</h3>
        <p class="muted">Today the app has ${p.months_existing} months, up to session ${lab(p.latest_session_year)}. Starting the new session will <b>add</b> these ${p.will_create.length} months (April to March). School-day counts start as automatic (Sundays and holidays excluded).</p>
        <div class="chips">${p.will_create.map((k) => `<span class="badge">${esc(monthLabel(k))}</span>`).join('')}</div>
        <label class="row muted" style="gap:8px;align-items:flex-start"><input type="checkbox" id="bump" style="margin-top:4px"><span>Also make <b>${lab(p.next_session_year)}</b> the school's current session in Settings (leave this off until the new session actually begins).</span></label>
        <p class="err" id="er" role="alert"></p><div><button class="btn lime" id="go">Start session ${lab(p.next_session_year)}</button></div></div>
        <div class="card s5"><h3>What does not change</h3><p class="muted">Every old month, mark, leave, penalty and closed month stays exactly as it is. Nothing is deleted. Blue Late leftovers at the end of March carry into April, as they do between any two months. Next: add the new holidays in <a href="#/calendar">Calendar</a>.</p></div></div>`;
      box.querySelector('#go').onclick = async (ev) => { const btn = ev.currentTarget, bump = box.querySelector('#bump').checked;
        if (!(await confirmBox(`Start session ${lab(p.next_session_year)}?`, `This adds ${p.will_create.length} months${bump ? ' and switches the current session' : ''}. Old data is not changed.`, 'Start session'))) return;
        busy(btn, async () => { try { const r = await api('/session/rollover', 'POST', { confirm: true, bump_session_year: bump }); await reload(); toast(`${r.created.length} months added`); load(); } catch (x) { box.querySelector('#er').textContent = x.message; } }); };
    } catch (x) { box.innerHTML = errorCard(x.message, x.status !== 403); box.querySelector('[data-retry]')?.addEventListener('click', load); }
  }
  load();
}
