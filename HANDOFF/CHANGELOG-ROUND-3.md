# Round 3 – Operations screens

## What you get
- **Dashboard (by role).** HR/Admin: staff on roll, pending approvals, leaves, Blue Late, attendance ring and monthly bars, highest deductions (rupees only with `salary.view`), birthdays, work anniversaries, probation ending in 45 days, staff on notice with a day countdown, "Mark today's attendance". Principal: same minus the mark button, with approvals. Teacher: own month (days counted, deductions, leaves/BL), CL available, my pending leaves, next restricted days, my notifications.
- **Attendance register.** Month grid with sticky name and "Days" columns, tap to cycle P→L→HD→BL→AA→blank, instant update with rollback and a message if the server refuses, Sundays/holidays shaded, restricted days marked, today highlighted, closed months read-only with a badge, search + designation filter, keyboard (arrows, P/L/H/B/A, Delete), totals refresh after each change. "Mark all present" for a chosen date (asks first). **Day cards** view for phones (big P/L/HD/BL/AA buttons). **History months** (no day marks) show an editable totals form saved with `PUT /api/manual`.
- **Leaves.** Apply form with live hints (CL left this month, restricted days in range), server refusals shown word for word, my applications with cancel. HR/Admin can apply for a teacher and see everyone.
- **Approvals.** Pending / Approved / Rejected tabs, working-day count, CL balance, approve or reject with a note, own applications cannot be decided (clear message). The bell number refreshes.
- **Staff directory.** Search (name, phone, code), status and designation filters, cards or table, add teacher (all profile fields; salary only with `salary.view`).
- **Staff profile** (`#/staff/<id>`). Tabs: Overview, Attendance by month, Leaves, Penalties (apply if allowed), Timeline (with Add event). Edit, Give notice, Record exit (three-item checklist, red warning when final salary is forfeited), Rejoin.
- **Teacher self-service.** My attendance, My record (read-only) and the dashboard. A teacher with no linked staff record sees "ask HR to link your account".
- Phone bottom bar now has role-aware tabs (admin/HR: Dashboard, Mark, Approvals, Staff, Profile; teacher: Dashboard, Mine, Leaves, Profile). Other pages are in the account menu.

## Backend change (small, read-only, tested)
`GET /api/leaves` and `GET /api/leaves/balance/:id` now accept `leave.approve` as well as `leave.apply`. Without this a Principal (who can approve but not apply) got "no permission" on the Approvals page. Tests: 99 -> 104, all pass.

## Bug fixed from Round 2
Popup windows swallowed clicks on checkboxes (`modal()` returned `false` from its click handler). Fixed in `public/js/ui.js`.

## Files
**New:** `public/css/pages-operations.css`, `public/js/components/kit.js`, `public/js/components/staff-form.js`, `public/js/pages/{leaves,approvals,staff-profile,my-attendance,my-profile-data}.js`, `tests/ui-checklist-round3.md`, `tests/e2e-round3-a.cjs`, `tests/e2e-round3-b.cjs`, `HANDOFF/` (with `memory/` and `CONTINUE-ROUND-4.md`), this file.
**Replaced:** `public/js/pages/{dashboard,daily,staff}.js`, `public/js/main.js`, `public/js/ui.js`, `public/index.html`, `public/sw.js`.
**Small edits:** `src/routes/leaves.js`, `tests/api.test.mjs`.
**Delete:** nothing. Do not upload over your live `wrangler.jsonc` (not in this zip).

## How it was checked
- `npm test`: 104 passed, 0 failed.
- Real browser run (headless Chromium, real Worker, your 112 teachers, including a closed month showing read-only) as admin, HR, principal, teacher (linked) and teacher (not linked): every page loads, no page errors, no sideways scroll on desktop or 390px phone. Clicked through: marking by tap and keyboard, mark-all-present, day cards, history totals save, leave apply + approve, notice → exit with checklist → rejoin, add event, add teacher.
- **Not verified:** real Cloudflare, a real phone or iPhone, dark mode of the new screens beyond the shared colour tokens, printing.

## Known limits (honest list)
- "Staff on roll" counts everyone not marked Left (113 after my test teacher). The true per-month roll is still a backend task.
- Teachers' staff records in the seed have no joining date, so CL applications are refused with the server message "joining date not set" until HR adds dates. LWP/Other work.
- Salary figures never show for roles without `salary.view`.
- Penalty tab lists all penalties then filters in the browser (the API has no per-teacher filter).
- GSAP / Lottie / Spline and spell-ui: not used. spell-ui is React and needs a build step; project rules forbid both. Hover lift, count-up and shimmer are plain CSS instead.
- Teacher login for a teacher without `attendance.view` cannot see the register by design.

## After you upload
Wait for the Cloudflare build, hard refresh (Ctrl+Shift+R), close and reopen the tab once. Then follow `tests/ui-checklist-round3.md`.
