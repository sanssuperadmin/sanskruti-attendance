# Project memory (read this first in any new chat or Claude account)
Keep this file short and true. Append new facts at the bottom. Nothing secret goes here.

## Project
Sanskruti attendance / leave / HR app for Sanskruti – An English Medium School (CBSE, Pawargarh, Ashok Nagar, M.P.). React 19 + TypeScript + Vite frontend; Cloudflare Worker + D1 backend, repo `sanssuperadmin/sanskruti-attendance`, live at https://sanskruti-attendance.sanskruti.workers.dev. React builds static assets into `dist/`; legacy feature screens are mounted through a React adapter while being migrated.

## The owner (how to work with them)
- Not a developer. Deploys by GitHub website + Cloudflare dashboard only. GitHub browser upload refuses more than 100 files at once: ship a **patch zip** (changed files only) as well as the full zip, and say which folders to drag in. Memojis (60 files) are already in the repo from Round 2.
- Wants short plain-English steps, honest "not verified" lists, and screenshots-based feedback loop. Their live `wrangler.jsonc` must never be overwritten.
- Wants: continuation prompt + memory folder in every zip; stop at about 90% of the usage limit and hand over.

## Decisions (owner)
Roles super_admin, admin, hr, principal, teacher; per-user rights. Google + password sign-in. Rupees only with `salary.view`. Uniform penalty optional (off). Sandwich rule setting `flag` (Excel-identical). Teachers may have no login.

## Done
R1 backend (policy engine = Excel, 657 teacher-months parity). R2 UI shell, login, profile, PWA, memojis. R3 operations screens. R4 admin screens (Users & rights, Access, Settings, Calendar, Month close, Penalties, Reports redesign). 104 API tests + 72 browser checks green.

## Code map (Round 3)
- `public/js/main.js` NAV array (k, icon, label, perms, `data` loads year report, `tab` = phone bottom bar, `own` = teacher-only page). Route `#/staff/<id>` loads `pages/staff-profile.js` (`ctx.param`).
- `public/js/components/kit.js` (skeleton, empty, badges, confirmBox, busy, dates) and `staff-form.js`.
- Pages: dashboard, daily (register), leaves, approvals, staff, staff-profile, my-attendance, my-profile-data. CSS: `public/css/pages-operations.css` (+ tokens/components/layout).
- Every user string goes through `esc()`; every server call through `api()`; show server 422/423 messages verbatim.

## Gotchas learned
- `modal()` click handler must never `return false` (cancels checkbox clicks). Fixed in R3.
- A `//` comment at the end of a one-line minified-style JS line swallows the code after it.
- `/api/report/year` `staff` has no dob/phone; use `/api/staff` (needs `staff.view`) for those.
- Principal has `leave.approve` but not `leave.apply` (R3 fixed the leaves GET routes).
- Seed teachers have no DOJ, so CL is refused ("joining date not set") until HR fills it. LWP works.
- Month `row.source` is 'daily' or 'manual'; history months (before this month, no day marks) use the totals form.
- Local preview: `node --import ./tests/sql-loader.mjs tests/devserver.mjs` (port 8787), then `tests/e2e-round3-*.cjs` with Playwright (`admin` / `Test@12345`).
- spell-ui / GSAP / Lottie / Spline: not usable (React or outside scripts blocked by CSP). Only CSS ideas borrowed.

## Open items
Blue Late carry across sessions (owner decision), optional Hindi/English toggle, real-device and screen-reader verification.

## Round 7 additions
- `/api/report/year` returns `months[].on_roll`, the end-of-month active staff count derived from joining dates plus hired/left/rejoined events. The value flows into the dashboard and report summaries; no schema migration is required.
- `src/lib/staff-roll.js` owns this calculation; `tests/staff-roll.test.mjs` covers month boundaries, future hires, exits, rejoining, and legacy records.

## Round 4 additions
- Code map: `public/js/pages/{admin-users,admin-access,calendar,month-close,penalties,settings,report}.js`, CSS `public/css/pages-admin.css`. NAV items with `g: 'Admin'` get a sidebar heading (main.js).
- Gotchas: `ev.currentTarget` is null after an `await` (capture the button first). `pkill -f devserver` kills your own shell; use `pkill -f "tests/devserv[e]r.mjs"` in its own call. The preview DB is in memory: restart the server before every `tests/e2e-round4.cjs` run. Re-visiting the same hash does not re-render: `pg.reload()` in tests. `GET /api/settings` is the only way for non-report users to read settings/months/holidays.
- Rank rules (server): you manage only users of LOWER rank; you cannot grant a right you lack; nobody edits their own rights/role; Super Admin is untouchable. The UI mirrors this but the server decides.
- Old Settings page's soft month "Locked" checkbox was removed from the UI (use Month close).

## Round 5 additions
- Done: R5 (Excel, certificates, rollover, Health/Errors/Audit/Backup, profile). 104+50 API checks, 18 Excel, 96 browser. Never opened in real Excel (checked via ExcelJS, openpyxl, LibreOffice).
- Code map: `public/js/export/excel.js` (pure builder, ExcelJS passed in, tested in Node) and `run.js` (loads ExcelJS from jsDelivr, pinned 4.4.0). Routes `src/routes/{certificates,session,export}.js`. CSS `public/css/pages-reports.css`.
- Gotchas: `.btn` display overrides the `hidden` attribute (global `[hidden]{display:none!important}` added). Start the preview server and run the e2e in the SAME tool call (background servers die between calls). `tests/devserver.mjs` now applies the real CSP and has a test-only `/__test/sql` hook. Merged title cells clip text: do not merge titles. Bash brace expansion in `for f in a/{x,y}` fails here.
- Open: Blue Late carry across sessions (owner decision), Hindi toggle, per-month staff roll, Round 6 final QA. Seed teachers have no joining date: certificates need it.

## Round 6 additions
- Done: final QA (a11y, empty states, contract test, security read). 104+50 API + contract, 82 axe/behaviour browser checks, R5 96, R4 all pass. Release notes: HANDOFF/FINAL-RELEASE-NOTES.md.
- Code map: `modal()` in `ui.js` handles dialog a11y for all 11 callers; `field()` in `kit.js` auto-links label/for; `empty()` takes optional `kind`. Skip link + table focus fix live in `main.js`.
- Gotchas: `pkill -f` with its own pattern in the same command line as the test run kills your shell: ALWAYS stop the server in its own tool call. axe-core: `npm i --no-save axe-core@4.10.2`; playwright is at /opt/npm-tools/node_modules. Colour tokens: P/L/HD chip text and `--muted` were darkened for 4.5:1; do not lighten them. Do not use `--focus`/`--blue` as text colour on the lime cell background (fails in light).
- CSP: no inline scripts or `on*=` attributes allowed any more. Use `data-fb` + `js/img-fallback.js` for image fallbacks, external files for scripts. Style `unsafe-inline` remains (inline styles).
- Open: Hindi toggle (optional), per-month staff roll, Blue Late carry across sessions (owner), screen-reader and real-device testing.
