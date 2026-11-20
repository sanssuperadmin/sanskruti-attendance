# Project memory (read this first in any new chat or Claude account)
Keep this file short and true. Append new facts at the bottom. Nothing secret goes here.

## Project
Sanskruti attendance / leave / HR app for Sanskruti – An English Medium School (CBSE, Pawargarh, Ashok Nagar, M.P.). Cloudflare Worker + D1, repo `sanssuperadmin/sanskruti-attendance`, live at https://sanskruti-attendance.sanskruti.workers.dev. Plain ES modules, no framework, no build step.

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
Per-month staff roll (backend). Richer My profile (not done in R4). Excel/PDF export, certificates, rollover, Health/Audit (R5). Final QA (R6). School photos 1-3.jpg and coloured header.png (owner optional). Real-device and real-Cloudflare testing.

## Round 4 additions
- Code map: `public/js/pages/{admin-users,admin-access,calendar,month-close,penalties,settings,report}.js`, CSS `public/css/pages-admin.css`. NAV items with `g: 'Admin'` get a sidebar heading (main.js).
- Gotchas: `ev.currentTarget` is null after an `await` (capture the button first). `pkill -f devserver` kills your own shell; use `pkill -f "tests/devserv[e]r.mjs"` in its own call. The preview DB is in memory: restart the server before every `tests/e2e-round4.cjs` run. Re-visiting the same hash does not re-render: `pg.reload()` in tests. `GET /api/settings` is the only way for non-report users to read settings/months/holidays.
- Rank rules (server): you manage only users of LOWER rank; you cannot grant a right you lack; nobody edits their own rights/role; Super Admin is untouchable. The UI mirrors this but the server decides.
- Old Settings page's soft month "Locked" checkbox was removed from the UI (use Month close).
