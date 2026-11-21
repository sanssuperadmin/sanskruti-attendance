# Round 5 – Export, certificates, session, Health / Errors / Audit / Backup

## Round 4 leftovers (done)
- **My profile** (Overview tab): role badge, sign-in method (Password / Google / both), last sign-in, member since, linked staff record summary with "Open full record", and rights in plain words as two lists ("What you can do" / "What you cannot do"). Password change, activity and preferences unchanged. (No avatar picker existed in the code, so none was touched.)
- **Approve / Reject on a real access request**: clicked through in a real browser. Found and fixed a bug: approving an email that already has an account crashed with a 500; it now says "Someone with this email already has an account" (409) and the request stays pending. An unknown staff link is also refused clearly.

## Round 5
- **Excel workbook** (Reports > Excel): Cover (logo, school, session, prepared by/on), Staff Master, one sheet per month (day-by-day P/L/HD/BL/AA colour-coded, Sundays/holidays grey, all policy columns, totals row with SUM formulas), Year Summary (attendance % is a formula), Leave Register, Deductions (rupees + penalties only with `salary.view` AND the box ticked), Track Record (one block per teacher). Frozen headers, widths, autofilter, landscape A4 print setup, conditional colours. Filters: months, designation, rupees. If the Excel library cannot load, a plain message and a **CSV fallback** button appear.
- **Reports**: new Deductions tab; Print/PDF now shows a school header (logo, school, report, date) and hides menus.
- **Certificates** (`#/certificates`, also a button on the staff profile): experience, relieving, joining letters on a letterhead with Principal/Director sign-off lines and Print / Save as PDF. Policy 8 enforced by the server; only an Admin can override, with a written reason (audited). Needs a joining date (seed teachers have none yet: HR must fill it).
- **New session** (`#/session`, Admin only): preview, then adds the 12 months of the next Apr–Mar session. Nothing old changes. Switching the "current session" setting is a separate tick box.
- **Health**: auto-runs, green/amber/red cards, previous-run line, **Copy report** (paste into Claude). **Errors**: filters, details drawer, resolve. Browser errors are now reported automatically (max 5 per page load). **Audit log**: search + filter (latest 500). **Backup**: JSON download (no password hashes).

## Backend (small, tested)
New: `GET /api/staff/:id/certificate`, `GET|POST /api/session/rollover`, `GET /api/export/data` (needs `reports.export`; no address/emergency contact; money only with `salary.view`). Changed: `/api/me/activity` adds `has_password`, `has_google`; access approval checks; Health "months" check now accepts 12 × n months.
Tests: `npm test` = **104 + 50 = all pass** (new `tests/api.certs.test.mjs`). Optional: `tests/excel.test.mjs` (18 checks, needs `npm i --no-save exceljs@4.4.0`). Browser: `tests/e2e-round5.cjs` **96 checks, 0 failed** (admin, HR, principal, teacher, 390px phone, dark mode, blocked CDN).

## Files
**New:** `src/routes/{certificates,session,export}.js`, `public/js/export/{excel,run}.js`, `public/js/config/media.js`, `public/js/pages/{health,errors,audit,backup,session,certificates}.js`, `public/css/pages-reports.css`, `tests/{api.certs.test.mjs,excel.test.mjs,e2e-round5.cjs,ui-checklist-round5.md}`, this file, `HANDOFF/CONTINUE-ROUND-6.md`.
**Changed:** `src/worker.js`, `src/routes/{access,auth,system}.js`, `public/js/main.js`, `public/js/pages/{profile,report,staff-profile}.js`, `public/index.html`, `public/sw.js` (cache v5), **`public/_headers`** (CSP now also allows scripts from cdn.jsdelivr.net), `package.json`, `tests/devserver.mjs`, docs.
**Delete on GitHub:** nothing. Never overwrite your live `wrangler.jsonc`.

## Honest limits (not verified)
- **Real Excel**: never opened in Microsoft Excel itself. Checked with ExcelJS reload, openpyxl load, and LibreOffice conversion (clean), plus files produced by a real browser. If Excel ever shows a "repair" prompt, send a screenshot.
- The live jsDelivr CDN was not reachable from my sandbox: the browser test served the same pinned file (exceljs 4.4.0) locally under the real CSP. No integrity (SRI) hash is set.
- Real Cloudflare, real phone, real printing/PDF output of letters and reports not tested (print layout checked with print media emulation only).
- Google sign-in itself still not tested; approval was tested with requests inserted by a test hook.
- The school header image URL is blocked in my sandbox, so only the built-in logo fallback was seen.
- **Not done**: Hindi/English toggle, empty-state illustrations, per-month staff roll (backend), final accessibility pass (Round 6).
- **Decision for you**: Blue Late leftovers at the end of March carry into April of the new session (the engine carries between any two months). Tell me if a new session should restart at 0.
- Health history shows only the last previous run (the API stores 30 but exposes one).

## After you upload
Upload the patch zip contents (folders `src`, `public`, `tests`, files at root), wait for the Cloudflare build, hard refresh (Ctrl+Shift+R), close and reopen the tab once (cache v5). Then follow `tests/ui-checklist-round5.md`.
