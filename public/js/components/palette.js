// Command palette (Ctrl/Cmd+K or "/"): jump to any page you are allowed to open, find a staff member, switch theme, sign out.
// Pure keyboard-friendly dialog; all text goes through esc().
import { icon } from '../icons.js';
import { esc } from '../ui.js';

let open = false;
export function openPalette({ pages, staff = [], actions = [] }) {
  if (open) return; open = true;
  const prev = document.activeElement;
  const el = document.createElement('div'); el.className = 'pal';
  el.innerHTML = `<div class="box" role="dialog" aria-modal="true" aria-label="Quick search"><div class="q">${icon('search', 19)}<input id="palq" type="text" role="combobox" aria-expanded="true" aria-controls="pall" aria-autocomplete="list" aria-label="Search pages and staff" placeholder="Search pages, staff or actions…" autocomplete="off" spellcheck="false"></div><ul id="pall" role="listbox" aria-label="Results"></ul><div class="foot"><span><kbd>↑</kbd> <kbd>↓</kbd> move</span><span><kbd>Enter</kbd> open</span><span><kbd>Esc</kbd> close</span></div></div>`;
  document.body.appendChild(el);
  const q = el.querySelector('#palq'), ul = el.querySelector('#pall'); let list = [], sel = 0;
  const build = (t) => {
    const s = t.trim().toLowerCase(), hit = (x) => !s || x.toLowerCase().includes(s);
    const out = [];
    pages.filter((p) => hit(p.t)).forEach((p) => out.push({ g: 'Pages', i: p.i, t: p.t, sub: p.g || '', run: () => { location.hash = '#/' + p.k; } }));
    if (s) staff.filter((x) => hit(x.name)).slice(0, 6).forEach((x) => out.push({ g: 'Staff', i: 'user', t: x.name, sub: x.designation || '', run: () => { location.hash = '#/staff/' + x.id; } }));
    actions.filter((a) => hit(a.t)).forEach((a) => out.push({ g: 'Actions', i: a.i, t: a.t, sub: '', run: a.run }));
    return out;
  };
  const paint = () => {
    list = build(q.value); sel = Math.min(sel, Math.max(0, list.length - 1)); let g = '';
    ul.innerHTML = list.length ? list.map((r, n) => { const h = r.g !== g ? `<li role="presentation" class="grp-t">${r.g}</li>` : ''; g = r.g; return `${h}<li role="option" id="po${n}" data-n="${n}" aria-selected="${n === sel}">${icon(r.i, 18)}<span>${esc(r.t)}</span><small>${esc(r.sub)}</small></li>`; }).join('') : '<li class="none" role="presentation">Nothing found. Try another word.</li>';
    q.setAttribute('aria-activedescendant', list.length ? 'po' + sel : ''); ul.querySelector('[aria-selected=true]')?.scrollIntoView({ block: 'nearest' });
  };
  const close = () => { el.remove(); open = false; document.removeEventListener('keydown', key, true); prev?.focus?.(); };
  const go = (n) => { const r = list[n]; if (!r) return; close(); r.run(); };
  const key = (e) => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); sel = Math.min(list.length - 1, sel + 1); paint(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); sel = Math.max(0, sel - 1); paint(); }
    else if (e.key === 'Enter') { e.preventDefault(); go(sel); }
    else if (e.key === 'Tab') { e.preventDefault(); q.focus(); }
  };
  document.addEventListener('keydown', key, true);
  q.addEventListener('input', () => { sel = 0; paint(); });
  ul.addEventListener('click', (e) => { const li = e.target.closest('[data-n]'); if (li) go(+li.dataset.n); });
  ul.addEventListener('mousemove', (e) => { const li = e.target.closest('[data-n]'); if (li && +li.dataset.n !== sel) { sel = +li.dataset.n; paint(); } });
  el.addEventListener('mousedown', (e) => { if (e.target === el) close(); });
  paint(); q.focus();
}
