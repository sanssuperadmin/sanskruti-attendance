// Calendar (needs calendar.edit): holidays, restricted days (PTM, exams...) and the school-days override for each month.
import { api } from '../api.js';
import { esc, modal, toast, monthLabel } from '../ui.js';
import { field, opts, skel, busy, confirmBox, thisMonth, fdate, errorCard } from '../components/kit.js';

const KINDS = ['PTM', 'RESULT', 'EXAM', 'TRAINING', 'NATIONAL', 'EVENT'];
const shift = (k, n) => { const d = new Date(k + '-01T00:00:00Z'); d.setUTCMonth(d.getUTCMonth() + n); return d.toISOString().slice(0, 7); };

export default async function (el, ctx) {
  let key = ctx.calMonth || thisMonth(); let S;
  el.innerHTML = `<div class="h1">Calendar</div><div id="box">${skel(3)}</div>`; const box = el.querySelector('#box');
  async function load() {
    try { S = await api('/settings'); draw(); } catch (x) { box.innerHTML = errorCard(x.message); box.querySelector('[data-retry]').onclick = load; }
  }
  function draw() {
    ctx.calMonth = key; const hol = new Map(S.holidays.map((h) => [h.date, h.occasion])), res = new Map(S.restricted.map((r) => [r.date, r])), mrow = S.months.find((m) => m.key === key);
    const first = new Date(key + '-01T00:00:00Z'), n = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate(), pad = first.getUTCDay();
    let auto = 0; const cells = [...Array(pad).fill('<div class="dcell blank"></div>')];
    for (let d = 1; d <= n; d++) { const iso = `${key}-${String(d).padStart(2, '0')}`, sun = new Date(iso + 'T00:00:00Z').getUTCDay() === 0, h = hol.get(iso), r = res.get(iso); if (!sun && h === undefined) auto++;
      cells.push(`<button class="dcell ${sun ? 'sun' : ''} ${h !== undefined ? 'hol' : r ? 'res' : ''}" data-d="${iso}" aria-label="${iso}"><b>${d}</b>${h !== undefined ? `<small>${esc(h || 'Holiday')}</small>` : r ? `<small>${esc(r.kind)}${r.reason ? ': ' + esc(r.reason) : ''}</small>` : sun ? '<small>Sunday</small>' : ''}</button>`); }
    const closed = mrow?.closed;
    box.innerHTML = `<div class="grid"><div class="card s8"><div class="row" style="padding-top:0"><button class="btn ghost" id="pv" aria-label="Previous month">‹</button><b style="font-size:17px;min-width:160px;text-align:center">${monthLabel(key)}</b><button class="btn ghost" id="nx" aria-label="Next month">›</button><span class="spacer"></span><span class="badge warn">Restricted</span><span class="badge bad">Holiday</span></div>
      <div class="mgrid">${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => `<div class="dh">${d}</div>`).join('')}${cells.join('')}</div><p class="muted" style="margin-top:10px">Tap a day to add or remove a holiday or restricted day. Sundays are automatic.</p></div>
     <div class="card s4"><h3>School days in ${monthLabel(key)}</h3>${mrow ? `<div class="big">${mrow.school_days ?? auto}<small>${mrow.school_days == null ? 'auto' : 'set by you'}</small></div><p class="muted">Auto-calculated: ${auto} (days − Sundays − holidays)</p>
      ${closed ? '<div class="hintbox warn">This month is closed. Reopen it on the Month close page to change it.</div>' : `${field('Override (blank = auto)', `<input id="sd" inputmode="numeric" value="${mrow.school_days ?? ''}" placeholder="auto (${auto})">`)}<p class="err" id="se" role="alert"></p><button class="btn lime" id="ss">Save school days</button>`}` : '<p class="muted">This month is outside the school session, so it has no school-days setting.</p>'}</div></div>`;
    box.querySelector('#pv').onclick = () => { key = shift(key, -1); draw(); }; box.querySelector('#nx').onclick = () => { key = shift(key, 1); draw(); };
    box.querySelector('.mgrid').onclick = (e) => { const b = e.target.closest('[data-d]'); b && editDay(b.dataset.d, hol.get(b.dataset.d), res.get(b.dataset.d)); };
    box.querySelector('#ss')?.addEventListener('click', (ev) => busy(ev.currentTarget, async () => { const se = box.querySelector('#se'); se.textContent = ''; try { await api('/months/' + key, 'PUT', { school_days: box.querySelector('#sd').value.trim(), locked: !!mrow.locked }); toast('School days saved'); load(); } catch (x) { se.textContent = x.message; } }));
  }
  function editDay(iso, h, r) {
    const sun = new Date(iso + 'T00:00:00Z').getUTCDay() === 0, has = h !== undefined || r;
    const m = modal(`<h3>${fdate(iso)}${sun ? ' (Sunday)' : ''}</h3>${has ? `<div class="hintbox">${h !== undefined ? `Holiday: <b>${esc(h || 'no name')}</b>` : `Restricted day: <b>${esc(r.kind)}</b>${r.reason ? ' – ' + esc(r.reason) : ''}`}</div>` : ''}
      <div class="seg" id="ty"><button class="on" data-t="h">Holiday</button><button data-t="r">Restricted day</button></div>
      <div id="fh">${field('Occasion', `<input id="oc" maxlength="100" value="${esc(h || '')}" placeholder="e.g. Diwali">`)}</div>
      <div id="fr" hidden>${field('Kind', `<select id="kd">${opts(KINDS, r?.kind)}</select>`, 'No leave can be taken on these days.')}${field('Reason (optional)', `<input id="rs" maxlength="100" value="${esc(r?.reason || '')}">`)}</div>
      <p class="err" id="er" role="alert"></p><div class="row" style="justify-content:flex-end">${h !== undefined ? '<button class="btn danger" id="rh">Remove holiday</button>' : ''}${r ? '<button class="btn danger" id="rr">Remove restricted day</button>' : ''}<button class="btn ghost" data-x>Cancel</button><button class="btn lime" id="ok">Save</button></div>`);
    let t = 'h'; m.querySelector('[data-x]').onclick = () => m.remove(); const er = (x) => (m.querySelector('#er').textContent = x);
    m.querySelector('#ty').onclick = (e) => { const b = e.target.closest('[data-t]'); if (!b) return; t = b.dataset.t; m.querySelectorAll('#ty button').forEach((x) => x.classList.toggle('on', x === b)); m.querySelector('#fh').hidden = t !== 'h'; m.querySelector('#fr').hidden = t !== 'r'; };
    const run = (fn, msg) => async (ev) => busy(ev.currentTarget, async () => { try { await fn(); m.remove(); toast(msg); load(); } catch (x) { er(x.message); } });
    m.querySelector('#ok').onclick = run(() => t === 'h' ? api('/holidays', 'POST', { date: iso, occasion: m.querySelector('#oc').value }) : api('/restricted-days', 'POST', { date: iso, kind: m.querySelector('#kd').value, reason: m.querySelector('#rs').value }), 'Saved');
    const rm = (sel, path, what) => m.querySelector(sel)?.addEventListener('click', async (ev) => { const btn = ev.currentTarget; if (await confirmBox('Remove ' + what + '?', fdate(iso) + ' goes back to a normal working day (if it is not a Sunday).', 'Remove', true)) run(() => api(path + iso, 'DELETE'), 'Removed')({ currentTarget: btn }); });
    rm('#rh', '/holidays/', 'this holiday'); rm('#rr', '/restricted-days/', 'this restricted day');
  }
  load();
}
