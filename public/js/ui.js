// Small shared helpers: toast, modal, count-up animation, ring, formatting.
export const $ = (s, r = document) => r.querySelector(s);
export const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const fmt = (n) => (n == null || n === '' ? '–' : Number.isInteger(n) ? n : (+n).toFixed(1));
export function toast(msg) { const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg; $('#toasts').append(t); setTimeout(() => t.remove(), 2600); }
export function modal(html, onMount) {
  const m = document.createElement('div'); m.className = 'modal'; m.innerHTML = `<div class="box">${html}</div>`;
  const box = m.firstChild, prev = document.activeElement, FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]):not([type=hidden]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';
  // Accessibility: announce as a dialog named by its first heading, Esc closes, Tab stays inside, focus returns afterwards.
  const h = box.querySelector('h1,h2,h3,h4'); box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true');
  if (h) { h.id = h.id || 'dlg' + Math.random().toString(36).slice(2, 7); box.setAttribute('aria-labelledby', h.id); } else box.setAttribute('aria-label', 'Dialog');
  const keys = (e) => {
    if (e.key === 'Escape' && document.body.contains(m) && [...document.querySelectorAll('.modal')].pop() === m) { e.stopPropagation(); m.remove(); return; }
    if (e.key !== 'Tab' || [...document.querySelectorAll('.modal')].pop() !== m) return;
    const f = [...box.querySelectorAll(FOCUSABLE)].filter((x) => x.offsetParent !== null); if (!f.length) { e.preventDefault(); return; }
    const a = f[0], z = f[f.length - 1];
    if (e.shiftKey && (document.activeElement === a || !box.contains(document.activeElement))) { e.preventDefault(); z.focus(); }
    else if (!e.shiftKey && (document.activeElement === z || !box.contains(document.activeElement))) { e.preventDefault(); a.focus(); }
  };
  const rm = m.remove.bind(m); m.remove = () => { document.removeEventListener('keydown', keys, true); rm(); try { prev && prev.isConnected && prev.focus({ preventScroll: true }); } catch (e) {} };
  document.addEventListener('keydown', keys, true);
  m.onclick = (e) => { if (e.target === m) m.remove(); }; document.body.append(m); onMount?.(m);
  if (!box.contains(document.activeElement)) (box.querySelector('[autofocus],input:not([type=hidden]),select,textarea') || box.querySelector('button') || box).focus?.({ preventScroll: true });
  if (box.getAttribute('tabindex') == null) box.setAttribute('tabindex', '-1');
  return m;
}
export function countUp(root = document) { root.querySelectorAll('[data-count]').forEach((el) => { const to = +el.dataset.count, t0 = performance.now(), dec = el.dataset.dec ? 1 : 0;
  const tick = (t) => { const k = Math.min(1, (t - t0) / 1000), e = 1 - (1 - k) ** 3; el.textContent = (to * e).toFixed(dec); k < 1 && requestAnimationFrame(tick); }; requestAnimationFrame(tick); }); }
export function ring(pct, size = 170) { const r = 70, c = 2 * Math.PI * r, col = pct >= 90 ? '#37e07a' : pct >= 75 ? '#ffd84d' : '#ff5a5f';
  setTimeout(() => document.querySelectorAll('.ring .v').forEach((e) => (e.style.strokeDashoffset = c * (1 - Math.min(pct, 100) / 100))), 80);
  return `<svg class="ring" width="${size}" height="${size}" viewBox="0 0 170 170"><circle cx="85" cy="85" r="${r}" stroke="var(--line)" stroke-width="16"/><circle class="v" cx="85" cy="85" r="${r}" stroke="${col}" stroke-width="16" stroke-dasharray="${c}" stroke-dashoffset="${c}"/></svg>`; }
export const csv = (rows, name) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([rows.map((r) => r.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\n')], { type: 'text/csv' })); a.download = name; a.click(); };
export const monthLabel = (k) => new Date(k + '-01T00:00:00Z').toLocaleString('en', { month: 'long', year: 'numeric', timeZone: 'UTC' });

// Theme: 'light' | 'dark' | 'auto' (follows the device)
export const getTheme = () => localStorage.getItem('theme') || 'auto';
export function applyTheme(t = getTheme()) {
  const dark = t === 'dark' || (t === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', dark ? '#0b0f1d' : '#f2f4fa');
}
export function setTheme(t) { localStorage.setItem('theme', t); applyTheme(t); }
export const timeAgo = (iso) => { if (!iso) return 'never'; const d = new Date(iso.includes('T') ? iso : iso.replace(' ', 'T') + 'Z'), s = (Date.now() - d) / 1000;
  if (isNaN(s)) return iso; if (s < 60) return 'just now'; if (s < 3600) return Math.floor(s / 60) + ' min ago'; if (s < 86400) return Math.floor(s / 3600) + ' h ago';
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }); };
// Install-to-home-screen prompt (Chrome/Edge/Android); iOS uses Share > Add to Home Screen
export const pwa = { prompt: null };
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); pwa.prompt = e; document.querySelectorAll('.install').forEach((b) => b.classList.add('show')); });
export const isInstalled = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone;
export function passwordScore(p = '') { let s = 0; if (p.length >= 8) s++; if (p.length >= 12) s++; if (/[a-z]/.test(p) && /[A-Z]/.test(p)) s++; if (/\d/.test(p)) s++; if (/[^A-Za-z0-9]/.test(p)) s++; if (!/[A-Za-z]/.test(p) || !/\d/.test(p)) s = Math.min(s, 1); return Math.min(s, 4); }
