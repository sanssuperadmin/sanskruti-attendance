// Shared building blocks for the Round 3 screens. Every piece of user text goes through esc().
import { esc, modal } from '../ui.js';
export const skel = (n = 3) => `<div class="grid">${Array.from({ length: n }, () => '<div class="skel s12" style="min-height:90px"></div>').join('')}</div>`;
// Empty state: line illustration (decorative, aria-hidden) + title + hint. Picks a picture from the title; pass `kind` to force one.
const ART = {
  people: '<circle cx="40" cy="32" r="11"/><path d="M18 78c0-14 10-22 22-22s22 8 22 22"/><circle cx="74" cy="38" r="8" opacity=".6"/><path d="M68 62c10-2 20 4 22 16" opacity=".6"/>',
  doc: '<path d="M30 14h36l14 14v52a6 6 0 0 1-6 6H30a6 6 0 0 1-6-6V20a6 6 0 0 1 6-6z"/><path d="M66 14v16h14M36 46h32M36 58h32M36 70h20"/>',
  calendar: '<rect x="18" y="22" width="68" height="60" rx="8"/><path d="M18 38h68M34 14v14M70 14v14M34 52h8M50 52h8M66 52h8M34 66h8M50 66h8"/>',
  check: '<circle cx="52" cy="48" r="32"/><path d="M36 49l11 11 21-23"/>',
  bell: '<path d="M26 66V44a26 26 0 0 1 52 0v22l6 8H20z"/><path d="M44 84a8 8 0 0 0 16 0"/>',
  box: '<path d="M18 38l34-18 34 18v36L52 92 18 74z"/><path d="M18 38l34 18 34-18M52 56v36"/>',
};
const pick = (t) => /leave|request|application|approval/i.test(t) ? 'doc' : /staff|teacher|user|people|member/i.test(t) ? 'people' : /holiday|calendar|month|session|day/i.test(t) ? 'calendar' : /notification|alert/i.test(t) ? 'bell' : /nothing|no error|all clear|pending|clean|caught up/i.test(t) ? 'check' : 'box';
export const empty = (title, sub = '', kind) => `<div class="empty"><svg class="empty-art" viewBox="0 0 104 104" width="84" height="84" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${ART[kind] || ART[pick(title)]}</svg><b>${esc(title)}</b>${esc(sub)}</div>`;
export const errorCard = (msg, retry = true) => `<div class="card" style="text-align:center;display:grid;gap:10px;max-width:520px;margin:20px auto"><h3>Something went wrong</h3><p class="muted">${esc(msg)}</p>${retry ? '<button class="btn" data-retry>Try again</button>' : ''}</div>`;
export const todayISO = () => new Date().toISOString().slice(0, 10);
export const thisMonth = () => todayISO().slice(0, 7);
export const fdate = (d) => (d ? new Date(d.slice(0, 10) + 'T00:00:00Z').toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }) : '–');
export const daysUntil = (d) => Math.round((new Date(d + 'T00:00:00Z') - new Date(todayISO() + 'T00:00:00Z')) / 864e5);
export const addMonths = (d, n) => { const x = new Date(d + 'T00:00:00Z'); const day = x.getUTCDate(); x.setUTCDate(1); x.setUTCMonth(x.getUTCMonth() + n); x.setUTCDate(Math.min(day, new Date(Date.UTC(x.getUTCFullYear(), x.getUTCMonth() + 1, 0)).getUTCDate())); return x.toISOString().slice(0, 10); };
export const STATUS = { probation: ['warn', 'Probation'], active: ['ok', 'Active'], notice: ['bad', 'On notice'], left: ['', 'Left'] };
export const statusBadge = (s) => { const [c, t] = STATUS[s] || ['', s || '–']; return `<span class="badge ${c}">${esc(t)}</span>`; };
export const LEAVE = { pending: ['warn', 'Pending'], approved: ['ok', 'Approved'], rejected: ['bad', 'Rejected'], cancelled: ['', 'Cancelled'] };
export const leaveBadge = (s) => { const [c, t] = LEAVE[s] || ['', s]; return `<span class="badge ${c}">${esc(t)}</span>`; };
let fieldN = 0; // links <label for> to the control inside (adds an id when the control has none) so screen readers name every input
export const field = (label, inner, hint = '') => {
  let id = (inner.match(/<(?:input|select|textarea)\b[^>]*?\sid="([^"]+)"/) || [])[1];
  if (!id) { id = 'f' + (++fieldN); inner = inner.replace(/<(input|select|textarea)\b/, `<$1 id="${id}"`); }
  return `<div class="field"><label for="${id}">${esc(label)}</label>${inner}${hint ? `<span class="hint">${esc(hint)}</span>` : ''}</div>`;
};
export const opts = (list, sel = '') => list.map((o) => { const [v, t] = Array.isArray(o) ? o : [o, o]; return `<option value="${esc(v)}" ${String(v) === String(sel ?? '') ? 'selected' : ''}>${esc(t || '–')}</option>`; }).join('');
export function confirmBox(title, text, ok = 'Yes, continue', danger = false) {
  return new Promise((res) => { const m = modal(`<h3>${esc(title)}</h3><p class="muted">${esc(text)}</p><div class="row" style="justify-content:flex-end"><button class="btn ghost" data-n>Cancel</button><button class="btn ${danger ? 'danger' : 'lime'}" data-y>${esc(ok)}</button></div>`);
    m.querySelector('[data-n]').onclick = () => { m.remove(); res(false); }; m.querySelector('[data-y]').onclick = () => { m.remove(); res(true); }; m.addEventListener('click', (e) => e.target === m && res(false)); });
}
// Run an async action on a button: disables it, shows "Please wait", re-enables on error. Returns the result or undefined.
export async function busy(btn, fn, toast) { const t = btn.innerHTML; btn.disabled = true; btn.textContent = 'Please wait…'; try { return await fn(); } catch (e) { toast?.(e.message); } finally { btn.disabled = false; btn.innerHTML = t; } }
export const count = (id) => document.getElementById(id);
export function setBell(n) { const d = document.getElementById('dot'); if (d) { d.hidden = !n; d.textContent = n > 9 ? '9+' : n; } }
