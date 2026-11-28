# Round 8 – 3D Campus (Three.js)

A fully interactive 3D overview of the same year data the Reports page uses. No API, database or permission changes. Client-side only (Cloudflare free plan unaffected; Three.js is vendored locally, no CDN).

## New
- `public/js/pages/campus3d.js` – page: prepares month/teacher data from `ctx.data` (`/api/report/year`), glass overlay UI, camera/spin/reset controls, screen-reader data tables, WebGL fallback card.
- `public/js/three3d/world.js` – Three.js scene: 12 rounded month columns (height = attendance %, colour = band), instanced teacher orbit ring (one sphere per teacher, height + colour = yearly attendance %), rotating school crystal, polar-grid podium, drifting particles, fog. Hover tooltips, click to open (month → Reports, teacher → profile), keyboard orbit on focused canvas, camera presets, intro animation, theme sync, full dispose on SPA navigation. Imports three via relative paths (no import map, so the strict CSP blocks nothing).
- `public/js/three3d/theme.js` – reads CSS design tokens, re-themes the scene on dark/light switch.
- `public/assets/vendor/` – three.js 0.187.0 (three.module.min.js) + OrbitControls + RoundedBoxGeometry, self-hosted so the app works with CDNs blocked.
- `public/css/pages-campus3d.css` – full-bleed panel, glass overlays, tooltip, legend.
- `CHANGELOG-ROUND-8.md` (this file).

## Changed
- `public/js/main.js` – NAV entry “3D Campus” (needs `reports.view` or `attendance.view`, loads year data).
- `public/index.html` – import map for `three` / `three/addons/` → vendored files; new CSS link.
- `public/sw.js` – shell cache bumped to v8 so the new index.html is picked up.

## How to test
1. Sign in with an account that can see Reports, open `#/campus3d`.
2. Bars grow in; drag to orbit, scroll/pinch to zoom; Spin/Top/Front/Overview buttons work.
3. Hover a month column → tooltip with % and L/BL/HD/AA; click → Reports for that month.
4. Hover a teacher dot → name, designation, year %; click → their profile.
5. Toggle dark/light mode – scene colours follow. Arrow keys orbit when the canvas is focused.
6. DevTools network: no external requests for the 3D part.

## Known limits
- Needs WebGL; without it a card links to Reports (real phones/old browsers not yet tested).
- Teacher view: page is offered to reports.view/attendance.view roles only (same audience as Reports); a simplified self-view 3D for teachers is a possible next round.
- Attendance % for months uses teachers with recorded rows only; closed months show a “closed” tag in the tooltip.
