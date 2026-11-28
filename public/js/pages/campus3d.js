// 3D Campus: an interactive Three.js view of the same year data the Reports page uses.
// No new API calls — everything comes from ctx.data (/api/report/year). If WebGL is
// unavailable or the 3D module fails to load, a plain card with links is shown instead.
import { esc, monthLabel } from '../ui.js';
import { icon } from '../icons.js';
import { readTheme, watchTheme } from '../three3d/theme.js';

export default async function (el, ctx) {
  const data = ctx.data;
  if (!data) { el.innerHTML = '<div class="card">No data loaded yet. <a href="#/report">Open Reports</a></div>'; return; }

  // --- prepare the exact numbers the scene shows --------------------------------
  const months = data.months.map((m) => {
    const rows = Object.values(data.rows[m.key] || {}).filter(Boolean);
    const pct = rows.length && m.school_days ? (rows.reduce((a, r) => a + (r.actual ?? 0), 0) / rows.length / m.school_days) * 100 : null;
    const sum = (k) => rows.reduce((a, r) => a + (r[k] || 0), 0);
    return { key: m.key, label: monthLabel(m.key), short: monthLabel(m.key).slice(0, 3), pct, school_days: m.school_days, closed: m.closed, n: rows.length, L: sum('L'), BL: sum('BL'), HD: sum('HD'), AA: sum('AA') };
  });
  const done = months.filter((m) => m.n > 0);
  const staff = data.staff.map((s) => {
    let act = 0, days = 0;
    for (const m of done) { const r = data.rows[m.key]?.[s.id]; if (r) { act += r.actual ?? 0; days += m.school_days; } }
    return { id: s.id, name: s.name, designation: s.designation, pct: days ? (act / days) * 100 : null, act, days };
  });
  const withPct = staff.filter((s) => s.pct != null);
  const overall = withPct.length ? (withPct.reduce((a, s) => a + s.act, 0) / withPct.reduce((a, s) => a + s.days, 0)) * 100 : null;
  const below75 = withPct.filter((s) => s.pct < 75).length;

  const gotoMonth = (key) => { ctx.month = key; ctx.tab = 'month'; if (location.hash === '#/report') dispatchEvent(new HashChangeEvent('hashchange')); else location.hash = '#/report'; };
  const gotoStaff = (id) => { location.hash = '#/staff/' + id; };

  // --- overlay markup -------------------------------------------------------------
  const monthRows = months.map((m) => `<tr><td>${esc(m.label)}</td><td>${m.school_days ?? '–'}</td><td>${m.n || '–'}</td>
    <td><b style="color:${m.pct == null ? 'var(--muted)' : m.pct >= 90 ? 'var(--green)' : m.pct >= 75 ? 'var(--orange)' : 'var(--red)'}">${m.pct == null ? '–' : m.pct.toFixed(1) + '%'}</b></td>
    <td>${m.L}</td><td>${m.BL}</td><td>${m.HD}</td><td>${m.AA}</td><td>${m.closed ? 'Closed' : 'Open'}</td></tr>`).join('');
  const staffRows = staff.map((s) => `<tr><td>${esc(s.name)}</td><td>${esc(s.designation || '')}</td>
    <td><b style="color:${s.pct == null ? 'var(--muted)' : s.pct >= 90 ? 'var(--green)' : s.pct >= 75 ? 'var(--orange)' : 'var(--red)'}">${s.pct == null ? '–' : s.pct.toFixed(1) + '%'}</b></td>
    <td>${s.pct == null ? '–' : `${Math.round(s.act)} / ${s.days}`}</td></tr>`).join('');

  el.innerHTML = `<section class="c3d" aria-label="3D campus overview">
    <canvas id="c3d-canvas" tabindex="0" role="img"
      aria-label="Interactive 3D chart. Twelve columns, one per month, height shows attendance percent. A rotating ring of dots shows every teacher, colour and height show their yearly attendance. Hover for details, click a column or dot to open it, drag to orbit."></canvas>
    <div class="c3d-glass c3d-head">
      <div><h1 style="margin:0;font-size:19px">3D Campus</h1>
        <p class="muted" style="margin:2px 0 0;font-size:12.5px">${done.length}/12 months recorded · ${staff.length} teachers · year attendance <b>${overall == null ? '–' : overall.toFixed(1) + '%'}</b>${below75 ? ` · <b style="color:var(--red)">${below75} below 75%</b>` : ''}</p></div>
      <div class="c3d-views">
        <div class="seg" id="c3d-views" role="group" aria-label="Camera view">
          <button data-v="overview" class="on">Overview</button><button data-v="top">Top</button><button data-v="front">Front</button>
        </div>
        <button class="btn ghost" id="c3d-spin" aria-pressed="true">${icon('sparkle', 15)} Spin</button>
        <button class="btn ghost" id="c3d-reset">${icon('left', 15)} Reset</button>
      </div>
    </div>
    <div class="c3d-glass c3d-legend" aria-hidden="true">
      <span><i class="dot" style="background:var(--green)"></i>≥ 90%</span>
      <span><i class="dot" style="background:var(--orange)"></i>75–90%</span>
      <span><i class="dot" style="background:var(--red)"></i>&lt; 75%</span>
      <span><i class="dot" style="background:var(--muted)"></i>no data</span>
      <span class="sep"></span><span class="muted">column = month · ring = teachers · height = %</span>
    </div>
    <details class="c3d-glass c3d-data"><summary>Data table</summary>
      <div class="tablewrap"><table><thead><tr><th>Month</th><th>Days</th><th>Teachers</th><th>Att. %</th><th>L</th><th>BL</th><th>HD</th><th>AA</th><th>Status</th></tr></thead><tbody>${monthRows}</tbody></table></div>
      <div class="tablewrap"><table><thead><tr><th>Teacher</th><th>Designation</th><th>Year %</th><th>Present / days</th></tr></thead><tbody>${staffRows}</tbody></table></div>
    </details>
    <div class="c3d-hint" aria-hidden="true">Drag to orbit · scroll to zoom · hover for details · click to open · arrow keys when focused</div>
    <div class="c3d-fallback" id="c3d-fallback" hidden>
      <div class="card" style="max-width:420px;text-align:center;display:grid;gap:10px">
        <h3>3D view is not available here</h3>
        <p class="muted">This screen needs WebGL, which your browser or device has turned off. All the same numbers are on the Reports page.</p>
        <a class="btn lime" href="#/report" style="justify-self:center">Open Reports</a>
      </div>
    </div>
  </section>`;

  const canvas = el.querySelector('#c3d-canvas');
  const fallback = el.querySelector('#c3d-fallback');
  const showFallback = () => { fallback.hidden = false; canvas.style.display = 'none'; };

  // --- boot the 3D world (dynamic import keeps the main bundle light) --------------
  let world = null, unwatch = null;
  const webgl = (() => { try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; } })();
  if (!webgl) return showFallback();
  try {
    const { createWorld } = await import('../three3d/world.js');
    world = createWorld(canvas, { months, staff }, {
      theme: readTheme(),
      onMonth: gotoMonth,
      onStaff: gotoStaff,
    });
    world.onDispose(() => unwatch?.());
    unwatch = watchTheme((t) => world.setTheme(t));
  } catch (e) { console.error('3D world failed:', e); showFallback(); return; }

  // --- overlay wiring ---------------------------------------------------------------
  el.querySelectorAll('#c3d-views button').forEach((b) => (b.onclick = () => {
    el.querySelectorAll('#c3d-views button').forEach((x) => x.classList.toggle('on', x === b));
    world.flyTo(b.dataset.v);
  }));
  const spinBtn = el.querySelector('#c3d-spin');
  spinBtn.onclick = () => { const on = world.setSpin(spinBtn.getAttribute('aria-pressed') !== 'true'); spinBtn.setAttribute('aria-pressed', String(on)); };
  el.querySelector('#c3d-reset').onclick = () => world.flyTo('overview');

  // --- summary pill -------------------------------------------------------------------
  document.getElementById('pill').innerHTML = overall == null ? '' :
    `<span>Year attendance</span><div class="bar"><i style="width:${Math.max(0, Math.min(100, overall))}%"></i></div><span>${overall.toFixed(1)}%</span>`;
}
