// Small shared helpers: toast, modal, count-up animation, ring, formatting.
export const $ = (s, r = document) => r.querySelector(s);
export const fmt = (n) => (n == null || n === '' ? '–' : Number.isInteger(n) ? n : (+n).toFixed(1));
export function toast(msg) { const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg; $('#toasts').append(t); setTimeout(() => t.remove(), 2600); }
export function modal(html, onMount) { const m = document.createElement('div'); m.className = 'modal'; m.innerHTML = `<div class="box">${html}</div>`;
  m.onclick = (e) => e.target === m && m.remove(); document.body.append(m); onMount?.(m); return m; }
export function countUp(root = document) { root.querySelectorAll('[data-count]').forEach((el) => { const to = +el.dataset.count, t0 = performance.now(), dec = el.dataset.dec ? 1 : 0;
  const tick = (t) => { const k = Math.min(1, (t - t0) / 1000), e = 1 - (1 - k) ** 3; el.textContent = (to * e).toFixed(dec); k < 1 && requestAnimationFrame(tick); }; requestAnimationFrame(tick); }); }
export function ring(pct, size = 170) { const r = 70, c = 2 * Math.PI * r, col = pct >= 90 ? '#37e07a' : pct >= 75 ? '#ffd84d' : '#ff5a5f';
  setTimeout(() => document.querySelectorAll('.ring .v').forEach((e) => (e.style.strokeDashoffset = c * (1 - Math.min(pct, 100) / 100))), 80);
  return `<svg class="ring" width="${size}" height="${size}" viewBox="0 0 170 170"><circle cx="85" cy="85" r="${r}" stroke="#e3e3e6" stroke-width="16"/><circle class="v" cx="85" cy="85" r="${r}" stroke="${col}" stroke-width="16" stroke-dasharray="${c}" stroke-dashoffset="${c}"/></svg>`; }
export const csv = (rows, name) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([rows.map((r) => r.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\n')], { type: 'text/csv' })); a.download = name; a.click(); };
export const monthLabel = (k) => new Date(k + '-01T00:00:00Z').toLocaleString('en', { month: 'long', year: 'numeric', timeZone: 'UTC' });
