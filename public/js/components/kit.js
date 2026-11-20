// Shared building blocks for the Round 3 screens. Every piece of user text goes through esc().
import { esc, modal } from '../ui.js';
export const skel = (n = 3) => `<div class="grid">${Array.from({ length: n }, () => '<div class="skel s12" style="min-height:90px"></div>').join('')}</div>`;
export const empty = (title, sub = '') => `<div class="empty"><b>${esc(title)}</b>${esc(sub)}</div>`;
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
export const field = (label, inner, hint = '') => `<div class="field"><label>${esc(label)}</label>${inner}${hint ? `<span class="hint">${esc(hint)}</span>` : ''}</div>`;
export const opts = (list, sel = '') => list.map((o) => { const [v, t] = Array.isArray(o) ? o : [o, o]; return `<option value="${esc(v)}" ${String(v) === String(sel ?? '') ? 'selected' : ''}>${esc(t || '–')}</option>`; }).join('');
export function confirmBox(title, text, ok = 'Yes, continue', danger = false) {
  return new Promise((res) => { const m = modal(`<h3>${esc(title)}</h3><p class="muted">${esc(text)}</p><div class="row" style="justify-content:flex-end"><button class="btn ghost" data-n>Cancel</button><button class="btn ${danger ? 'danger' : 'lime'}" data-y>${esc(ok)}</button></div>`);
    m.querySelector('[data-n]').onclick = () => { m.remove(); res(false); }; m.querySelector('[data-y]').onclick = () => { m.remove(); res(true); }; m.addEventListener('click', (e) => e.target === m && res(false)); });
}
// Run an async action on a button: disables it, shows "Please wait", re-enables on error. Returns the result or undefined.
export async function busy(btn, fn, toast) { const t = btn.innerHTML; btn.disabled = true; btn.textContent = 'Please wait…'; try { return await fn(); } catch (e) { toast?.(e.message); } finally { btn.disabled = false; btn.innerHTML = t; } }
export const count = (id) => document.getElementById(id);
export function setBell(n) { const d = document.getElementById('dot'); if (d) { d.hidden = !n; d.textContent = n > 9 ? '9+' : n; } }
