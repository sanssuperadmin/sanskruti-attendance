# Round 7: operational headcount and full release verification

## What changed
- Added authoritative month-end staff-on-roll counts to `/api/report/year`, calculated from hire, exit and rejoin history without changing the D1 schema.
- Surfaced month-end headcount in the manager dashboard, monthly report cards, annual report table and CSV export.
- Added focused unit and API-contract coverage for the monthly counts.
- Existing Round 7 SaaS styling, responsive shell, keyboard command palette, and role-aware features remain intact.

## Files changed
- Added `src/lib/staff-roll.js` and `tests/staff-roll.test.mjs`.
- Updated `src/routes/report.js`, `public/js/pages/report.js`, `public/js/pages/dashboard.js`, `public/css/pages-operations.css`, `tests/api.test.mjs`, `tests/e2e-round6.cjs`, `package.json`, `package-lock.json`, and the API/project handoff notes.
- No files to delete. No secrets or D1 migrations required. `wrangler.jsonc` is unchanged.

## Verification
- `npm test`: passing — 10 staff-roll checks, 657 Excel-parity teacher-months, 105 API checks, 50 certificate/API checks, and route-contract check.
- Excel workbook suite: 18 checks passed. Chromium: Round 3A and 3B passed together on a shared local database; Round 4 passed; Round 5 passed 96/96; Round 6 passed 86/86 with no serious/critical axe violations.
- Production deploy succeeded from commit `f7a8b9f`. Wrangler version ID: `469cc6a6-48f0-4c0c-acf2-02ebb78d4d2e`.
- Live browser verification passed at https://sanskruti-attendance.sanskrutischool.workers.dev/#/login; the sign-in page rendered with the expected title and labeled controls.

## Manual check after release
1. Open Reports → Month report and confirm “Staff on roll” beside “Teachers recorded.”
2. Open Reports → Year summary and confirm the “Staff on roll” footer row follows month-end lifecycle changes.
3. Download the year-summary CSV and confirm the monthly headcount row is present.
4. Verify dashboard staffing metrics and test an employee’s hire, exit, and rejoin across different months.
