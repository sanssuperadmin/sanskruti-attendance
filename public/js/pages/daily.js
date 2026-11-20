// Attendance register: month grid (desktop), day cards (phone), history-month totals form.
import { api } from '../api.js';
import { avatar } from '../avatar.js';
import { icon } from '../icons.js';
import { esc, fmt, monthLabel, toast } from '../ui.js';
import { reload, can } from '../main.js';
import { confirmBox, busy, fdate, todayISO, thisMonth, opts } from '../components/kit.js';
const CYCLE = { '': 'P', P: 'L', L: 'HD', HD: 'BL', BL: 'AA', AA: '' }, CODES = ['P', 'L', 'HD', 'BL', 'AA'], NAMES = { P: 'Present', L: 'Leave', HD: 'Half day', BL: 'Blue late', AA: 'Absent, uninformed' };

export default async function (el, ctx) {
  const keys = ctx.data.months.map((m) => m.key);
  ctx.month ||= keys.includes(thisMonth()) ? thisMonth() : keys.find((k) => k > thisMonth()) ? keys.filter((k) => k < thisMonth()).at(-1) || keys[0] : keys.at(-1);
  const key = ctx.month, i = keys.indexOf(key), mInfo = ctx.data.months[i], canMark = can('attendance.mark');
  const [marks, restricted] = await Promise.all([api('/attendance?month=' + key), api('/restricted-days').catch(() => [])]);
  const hol = new Map(ctx.data.holidays.map((h) => [h.date, h.occasion])), rs = new Set(restricted.map((r) => r.date));
  const n = new Date(+key.slice(0, 4), +key.slice(5), 0).getDate(), days = Array.from({ length: n }, (_, k) => `${key}-${String(k + 1).padStart(2, '0')}`);
  const isOff = (d) => new Date(d + 'T00:00:00Z').getUTCDay() === 0 || hol.has(d), offWhy = (d) => hol.get(d) || 'Sunday';
  const locked = !!(mInfo.locked || mInfo.closed), readOnly = locked || !canMark;
  const staffAll = ctx.data.staff.filter((s) => s.active && s.status !== 'left');
  const history = !Object.keys(marks).length && key < thisMonth();
  const st = ctx.reg ||= { q: '', des: '', view: matchMedia('(max-width:820px)').matches ? 'day' : 'grid', day: null };
  st.day = days.includes(st.day) ? st.day : days.includes(todayISO()) && !isOff(todayISO()) ? todayISO() : days.find((d) => !isOff(d)) || days[0];
  const redraw = () => { el.innerHTML = ''; return import('./daily.js').then((m) => m.default(el, ctx)); };
  const go = (d) => () => { ctx.month = keys[i + d] || key; redraw(); };

  el.innerHTML = `<div id="reg"><div class="h1">Attendance<span class="spacer"></span>${history ? '' : `<div class="seg" role="tablist" aria-label="View"><button data-v="grid" class="${st.view === 'grid' ? 'on' : ''}">Month grid</button><button data-v="day" class="${st.view === 'day' ? 'on' : ''}">Day cards</button></div>`}</div>
   <div class="toolbar"><button class="btn ghost" id="pv" aria-label="Previous month" ${i < 1 ? 'disabled' : ''}>${icon('left', 16)}</button><b style="min-width:150px;text-align:center">${monthLabel(key)}</b><button class="btn ghost" id="nx" aria-label="Next month" ${i >= keys.length - 1 ? 'disabled' : ''}>${icon('right', 16)}</button>
     ${locked ? `<span class="badge bad lock">${icon('shield', 14)} Month closed (read-only)</span>` : !canMark ? '<span class="badge">View only</span>' : ''}${history ? '<span class="badge warn">History month: totals only</span>' : ''}
     <span class="spacer"></span>${history ? '' : `<input type="search" id="q" placeholder="Search name" aria-label="Search by name" value="${esc(st.q)}"><select id="des" aria-label="Designation">${opts([['', 'All designations'], 'PGT', 'TGT', 'PRT', 'Nursery', 'Other'], st.des)}</select>`}</div>
   ${history ? '' : `<div class="legend">${CODES.map((c) => `<span style="background:var(--c-${c}-bg);color:var(--c-${c})">${c} · ${NAMES[c]}</span>`).join('')}<span class="muted">Blank = counted present. Yellow dot = restricted day.</span></div>`}
   ${!readOnly && !history ? `<div class="toolbar"><input type="date" id="bd" min="${days[0]}" max="${days[n - 1]}" value="${st.day}" aria-label="Date"><button class="btn lime" id="bulk">${icon('check', 16)} Mark all present</button><span class="muted">Only fills blank cells.</span></div>` : ''}
   <div id="body"></div></div>`;
  el.querySelector('#pv').onclick = go(-1); el.querySelector('#nx').onclick = go(1);
  const body = el.querySelector('#body');
  if (history) return manualForm(body);
  el.querySelectorAll('[data-v]').forEach((b) => (b.onclick = () => { st.view = b.dataset.v; redraw(); }));
  const shown = () => staffAll.filter((s) => s.name.toLowerCase().includes(st.q.toLowerCase()) && (!st.des || s.designation === st.des));
  let tq; el.querySelector('#q').oninput = (e) => { st.q = e.target.value; clearTimeout(tq); tq = setTimeout(paint, 120); }; el.querySelector('#des').onchange = (e) => { st.des = e.target.value; paint(); };
  const bd = el.querySelector('#bd'); if (bd) bd.onchange = () => { st.day = bd.value; if (st.view === 'day') paint(); };
  if (el.querySelector('#bulk')) el.querySelector('#bulk').onclick = (e) => bulk(e.currentTarget);

  // optimistic change with rollback
  async function setMark(id, d, code, node) {
    const before = marks[id]?.[d] || ''; if (before === code) return; (marks[id] ||= {})[d] = code; if (!code) delete marks[id][d]; paintCell(node, code, true);
    try { await api('/attendance', 'PUT', { staff_id: +id, date: d, code }); paintCell(node, code, false); refresh(); }
    catch (x) { if (before) marks[id][d] = before; else delete marks[id]?.[d]; paintCell(node, before, false); toast(x.message); if (st.view === 'day') paint(); }
  }
  function paintCell(c, code, saving) { if (!c) return; if (c.classList.contains('cell')) { c.className = `cell ${code || ''}${saving ? ' saving' : ''} pop`; c.textContent = code || ''; c.setAttribute('aria-label', `${c.dataset.nm} ${c.dataset.d}: ${code ? NAMES[code] : 'not marked'}`); } else c.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.c === code)); }
  let tr; const refresh = () => { clearTimeout(tr); tr = setTimeout(async () => { try { await reload(); fill(); } catch { /* totals refresh later */ } }, 400); };
  const fill = () => { const rows = ctx.data.rows[key] || {}; el.querySelectorAll('[data-sid]').forEach((tr2) => { const r = rows[tr2.dataset.sid]; tr2.querySelectorAll('[data-c]').forEach((td) => (td.textContent = r ? fmt(r[td.dataset.c]) : '–')); }); };
  async function bulk(btn) {
    const d = el.querySelector('#bd').value; if (isOff(d)) return toast(`${fdate(d)} is a ${offWhy(d)}`);
    if (!(await confirmBox('Mark everyone present?', `${staffAll.length} active teachers get P on ${fdate(d)} where nothing is marked yet.`, 'Mark present'))) return;
    busy(btn, async () => { await api('/attendance/bulk', 'POST', { date: d }); toast('Marked present'); Object.assign(st, { day: d }); await redraw(); }, toast);
  }

  function paint() {
    const list = shown(); if (!list.length) { body.innerHTML = '<div class="empty"><b>No teachers match</b>Clear the search or filter.</div>'; return; }
    if (st.view === 'day') return paintDay(list); paintGrid(list);
  }
  function paintGrid(list) {
    const td = todayISO();
    body.innerHTML = `<div class="tablewrap"><table><thead><tr><th class="name">Teacher</th><th class="sticky2">Days</th>${['L', 'BL', 'HD', 'AA'].map((h) => `<th>${h}</th>`).join('')}${days.map((d) => `<th class="${isOff(d) ? 'off rd' : ''} ${rs.has(d) ? 'rs' : ''} ${d === td ? 'today' : ''}" title="${esc(isOff(d) ? offWhy(d) : rs.has(d) ? 'Restricted day' : '')}">${+d.slice(8)}</th>`).join('')}</tr></thead>
     <tbody>${list.map((s) => `<tr data-sid="${s.id}"><td class="name"><div class="nmw">${avatar(s.name, 30)}<span class="nm">${esc(s.name)}</span></div></td><td class="sticky2" data-c="actual"><b>–</b></td>${['L', 'BL', 'HD', 'AA'].map((c) => `<td data-c="${c}">–</td>`).join('')}
      ${days.map((d, k) => { const c = marks[s.id]?.[d] || ''; return isOff(d) ? `<td class="offcol"><span class="cell off" title="${esc(offWhy(d))}">·</span></td>` : `<td><button class="cell ${c}" data-d="${d}" data-nm="${esc(s.name)}" data-r="${k}" ${readOnly ? 'disabled' : ''} aria-label="${esc(s.name)} ${d}: ${c ? NAMES[c] : 'not marked'}">${c}</button></td>`; }).join('')}</tr>`).join('')}</tbody></table></div>
     <p class="muted" style="margin-top:8px">Tap a cell to cycle P → L → HD → BL → AA → blank. Keyboard: arrows move, P / L / H / B / A set a code, Delete clears.</p>`;
    fill();
    const tb = body.querySelector('tbody');
    tb.onclick = (e) => { const c = e.target.closest('button.cell'); if (!c || readOnly) return; setMark(c.closest('tr').dataset.sid, c.dataset.d, CYCLE[marks[c.closest('tr').dataset.sid]?.[c.dataset.d] || ''], c); };
    tb.onkeydown = (e) => { const c = e.target.closest('button.cell'); if (!c) return; const tr2 = c.closest('tr'), K = { p: 'P', l: 'L', h: 'HD', b: 'BL', a: 'AA', Delete: '', Backspace: '' };
      if (e.key in K && !readOnly && !e.ctrlKey && !e.metaKey) { e.preventDefault(); return setMark(tr2.dataset.sid, c.dataset.d, K[e.key], c); }
      const move = { ArrowRight: [0, 1], ArrowLeft: [0, -1], ArrowDown: [1, 0], ArrowUp: [-1, 0] }[e.key]; if (!move) return; e.preventDefault();
      let row = tr2, col = [...row.querySelectorAll('button.cell')].indexOf(c); const cells = (r) => r.querySelectorAll('button.cell');
      if (move[0]) row = move[0] > 0 ? tr2.nextElementSibling : tr2.previousElementSibling; else col += move[1]; if (row) cells(row)[Math.max(0, Math.min(col, cells(row).length - 1))]?.focus(); };
    body.querySelector('.tablewrap').scrollLeft = 0; const t = body.querySelector('th.today'); if (t) body.querySelector('.tablewrap').scrollLeft = Math.max(0, t.offsetLeft - 330);
  }
  function paintDay(list) {
    const d = st.day, ix = days.indexOf(d), off = isOff(d);
    body.innerHTML = `<div class="daynav"><button class="btn ghost" id="dp" aria-label="Previous day" ${ix < 1 ? 'disabled' : ''}>${icon('left', 16)}</button><b>${fdate(d)} · ${new Date(d + 'T00:00:00Z').toLocaleDateString('en', { weekday: 'long', timeZone: 'UTC' })}${rs.has(d) ? ' <span class="badge warn">Restricted day</span>' : ''}</b><button class="btn ghost" id="dn" aria-label="Next day" ${ix >= n - 1 ? 'disabled' : ''}>${icon('right', 16)}</button></div>
     ${off ? `<div class="empty"><b>${esc(offWhy(d))}</b>No attendance is taken on this day.</div>` : `<div class="daycards">${list.map((s) => `<div class="dcard" data-sid="${s.id}"><div class="who">${avatar(s.name, 36)}<b>${esc(s.name)}</b><span class="muted">${esc(s.designation || '')}</span></div>
       <div class="pick" role="group" aria-label="${esc(s.name)}">${CODES.map((c) => `<button data-c="${c}" class="${c} ${marks[s.id]?.[d] === c ? 'on' : ''}" ${readOnly ? 'disabled' : ''} aria-pressed="${marks[s.id]?.[d] === c}" title="${NAMES[c]}">${c}</button>`).join('')}</div></div>`).join('')}</div>`}`;
    const step = (k) => () => { st.day = days[ix + k] || d; if (bd) bd.value = st.day; paint(); };
    body.querySelector('#dp').onclick = step(-1); body.querySelector('#dn').onclick = step(1);
    body.querySelectorAll('.dcard').forEach((card) => card.querySelector('.pick').onclick = (e) => { const b = e.target.closest('button'); if (!b || readOnly) return; const cur = marks[card.dataset.sid]?.[d] || ''; setMark(card.dataset.sid, d, cur === b.dataset.c ? '' : b.dataset.c, card.querySelector('.pick')); });
  }
  function manualForm(host) {
    const rows = ctx.data.rows[key] || {}, list = staffAll;
    host.innerHTML = `<div class="notice">${icon('clock', 20)}<div>This month was recorded as totals (no day-by-day marks). ${readOnly ? 'It is read-only.' : 'Edit a row and press Save on that row.'}</div></div><div class="tablewrap manual" style="margin-top:12px"><table><thead><tr><th class="name">Teacher</th><th>Leave</th><th>BL</th><th>HD</th><th>AA</th><th>Remarks</th><th>Actual days</th><th></th></tr></thead>
     <tbody>${list.map((s) => { const r = rows[s.id] || {}; const inp = (k, v) => `<td><input type="number" min="0" step="0.5" data-f="${k}" value="${v ?? 0}" ${readOnly ? 'disabled' : ''} aria-label="${k} for ${esc(s.name)}"></td>`;
       return `<tr data-sid="${s.id}"><td class="name"><div class="nmw">${avatar(s.name, 28)}<span class="nm">${esc(s.name)}</span></div></td>${inp('leaves', r.L)}${inp('bl', r.BL)}${inp('hd', r.HD)}${inp('aa', r.AA)}<td><input class="rem" data-f="remarks" maxlength="300" value="${esc(r.remarks || '')}" ${readOnly ? 'disabled' : ''} aria-label="Remarks for ${esc(s.name)}"></td><td data-c="actual"><b>${r.actual == null ? '–' : fmt(r.actual)}</b></td><td>${readOnly ? '' : '<button class="btn lime" data-save style="min-height:36px;padding:6px 12px">Save</button>'}</td></tr>`; }).join('')}</tbody></table></div>`;
    host.querySelector('tbody').onclick = (e) => { const b = e.target.closest('[data-save]'); if (!b) return; const tr2 = b.closest('tr'), v = {}; tr2.querySelectorAll('[data-f]').forEach((x) => (v[x.dataset.f] = x.value));
      busy(b, async () => { await api('/manual', 'PUT', { staff_id: +tr2.dataset.sid, month: key, ...v }); await reload(); const r = ctx.data.rows[key]?.[tr2.dataset.sid]; if (r) tr2.querySelector('[data-c=actual]').innerHTML = `<b>${fmt(r.actual)}</b>`; toast('Saved'); }, toast); };
  }
  paint();
}
