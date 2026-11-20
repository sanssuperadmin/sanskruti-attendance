# ROUND 3: Operations screens (HR + Teacher self-service)

Read `HANDOFF/00-START-HERE.md`, `01-PROJECT-CONTEXT.md`, `02-API-REFERENCE.md`, `CHANGELOG-ROUND-2.md`. Run `npm test`.
Use the Round 2 shell, components, `esc()`, `motion.js`, `greeting()`. Register every page in the `NAV` array with the right permission.

## You own
`public/js/pages/{dashboard,daily,leaves,approvals,staff,staff-profile,my-profile-data,my-attendance}.js` (create/replace), `public/js/components/` additions for these screens, matching CSS in a new `public/css/pages-operations.css`. Do NOT edit the backend, except tiny read-only additions in `src/routes/report.js` if a screen truly cannot work otherwise (document it and add a test).

## Build
1. **Dashboard** (role-aware). HR/Admin: greeting, cards (staff on roll, pending approvals, leaves this month, BL, AA/HD), attendance ring, monthly attendance bars, highest deductions, birthdays & joining anniversaries this month, staff on notice with last-working-day countdown, "Mark today's attendance" call to action, probation-ending-soon list. Principal: approvals + attendance overview. Teacher: own month summary (days present/deductions, CL available, next restricted days), my pending leaves, my notifications. Salary figures only if `can('salary.view')`.
2. **Attendance register** (replace `daily.js`): month navigation, tap-to-cycle P→L→HD→BL→AA, optimistic update with rollback + toast on error, Sundays/holidays/restricted days visibly marked, closed months read-only with a lock badge, sticky name + totals columns, search/filter by name or designation, "mark all present" for a chosen date, keyboard support, row summary (L, BL, HD, AA, actual days) refreshed after each change (debounced reload of `/api/report/year`), mobile-friendly (horizontal scroll with sticky column, big tap targets, optional day-by-day card mode for phones). History months (Apr-Oct, `source:'manual'`) show the editable totals form instead of a day grid (`PUT /api/manual`).
3. **Leaves**: apply form (type, dates, half day, reason; live hints from `GET /api/leaves/balance/:id`, restricted days from `GET /api/restricted-days`; show server `422` messages verbatim), my leaves list with cancel, status chips. HR can apply on behalf of a teacher.
4. **Approvals inbox** (needs `leave.approve`): pending list, approve/reject with note, see impact (dates, CL balance), refresh notifications. A person cannot decide their own application (server refuses; show a clear message).
5. **Staff directory**: searchable cards/table with avatar, designation, status badge (probation/active/notice/left), filters, add teacher form (all profile fields; salary field only with `salary.view`).
6. **Staff profile** (`#/staff/<id>`): header card, all personal/employment data, edit (needs `staff.edit`), **lifecycle timeline** from `GET /api/staff/:id/events` (hired → confirmed → changes → notice → left/rejoined) with an "add event" form (note, warning, confirmed, transfer), **Give notice** (shows computed last working day), **Record exit** with the three-item checklist and a clear warning when forfeiture applies, **Rejoin**. Tabs: Overview, Attendance by month (`/api/report/staff/:id`), Leaves, Penalties (list; apply single penalty if `penalty.apply` and enabled), Timeline.
7. **Teacher self-service**: `my-attendance` and profile data for a teacher with a linked staff record; a teacher with NO linked record gets a friendly "ask HR to link your account" screen.
8. Every page has loading skeleton, empty state, error state; no unescaped user text.

## Done when
`npm test` green; every screen works for admin, hr, principal, teacher test accounts (create them via the API in a script or document how); `tests/ui-checklist-round3.md` written; `CHANGELOG-ROUND-3.md`; ship `sanskruti-round3-full.zip`.
