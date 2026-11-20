# ROUND 5: Excel/PDF export, certificates, Health/Errors/Audit pages, rollover, polish

Read `HANDOFF/00-START-HERE.md`, `01-PROJECT-CONTEXT.md`, `02-API-REFERENCE.md` and all earlier changelogs. Run `npm test`.

## You own
`public/js/export/**`, `public/js/pages/{reports,health,errors,audit,backup,certificates,session}.js`, `public/css/pages-reports.css`, and the small server additions listed below (`src/routes/certificates.js`, `src/routes/session.js`, registered with ONE import line each in `src/worker.js`, plus tests in `tests/api.certs.test.mjs` and `package.json` test script).

## Build
1. **One-click fully formatted Excel workbook** (browser, ExcelJS pinned from jsDelivr/cdnjs; allow the host in the CSP; if blocked, offer CSV fallback). Sheets: Cover (logo/header image, school name, session, generated-by/date), Staff Master (profile, joining, probation/confirmation, status, exit data), one sheet per month (grid of all days with P/L/HD/BL/AA colour-coded like the register + policy columns exactly as in the original workbook: leaves, BL, HD, AA, BL b/f, BL total, BL ded, BL c/f, AA ded, working days (calendar), ACTUAL DAYS, leaves above CL, sandwich flag, remarks), Year Summary (monthly actual days, totals, attendance %), Leave Register, Deductions (days, and rupees + penalties ONLY if `salary.view`), Track Record (one block per teacher: lifecycle events from hired to left). Frozen headers, column widths, number formats, print setup, conditional colours, autofilter, no repair prompt in Excel. Use real formulas for totals/percentages where sensible. Filter options: session/months, staff subset, include rupees.
2. **Reports page**: preview tables (month report, year summary, deductions), filters, Export Excel, CSV, Print/PDF (print CSS with the school header).
3. **Certificates**: backend `GET /api/staff/:id/certificate?type=experience|relieving|joining[&override_reason=...]` (needs `staff.exit`): returns the data for the letter and REFUSES an experience certificate when the teacher left within `probation_months` of joining without a `confirmed` event (Policy 8), unless the caller is admin/super_admin and supplies `override_reason` (audited). Frontend renders a print-ready letter on the school letterhead (logo + header), with sign-off lines for Principal and Director.
4. **Academic session rollover**: backend `POST /api/session/rollover` (admin+): creates the 12 months of the next session (`months` rows, keeping the old ones), bumps `session_start_year` only when asked, carries nothing destructive; frontend page with a clear preview and confirm.
5. **Health page** (`health.view`): run `POST /api/health/run`, green/amber/red cards, history from `GET /api/health/last`, a **Copy report** button (plain text including failing checks, versions, recent errors) the owner can paste into Claude, auto-run on open.
6. **Errors page**: list from `GET /api/errors` with filters, source (api/ui), resolve button, details drawer with stack; **Audit page** (`audit.view`) with search by user/action/entity; **Backup**: button to download `/api/backup` JSON (needs `backup.run`).
7. **Polish**: Hindi/English toggle for labels of the main screens if time permits (dictionary in `public/js/config/i18n.js`), dark mode via the token variables, empty-state illustrations, final accessibility pass.

## Done when
`npm test` green with your new tests; Excel opens cleanly (describe how you verified); `tests/ui-checklist-round5.md`; `CHANGELOG-ROUND-5.md`; ship `sanskruti-round5-full.zip`.
