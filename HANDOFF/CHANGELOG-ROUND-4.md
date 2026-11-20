# Round 4 – Admin screens

## What you get
New **Admin** section in the sidebar (and in the account menu on phones). Each page only shows for people with the matching right; the server still enforces everything.
- **Users & rights** (`users.manage`): list with avatar, role, status, sign-in method (Password / Google only), last login; search + role filter. Add user (temporary password, or "Google only", optional staff link). Edit (name, role, status, staff link, new password) and **Sign out everywhere**. **Rights editor**: all 20 rights grouped (Attendance, Leave, Staff, Reports, Money, Admin, System), each with a plain-words explanation, the role default, and a 3-state switch (Default / Granted / Denied). Switches are disabled for the Super Admin, for yourself, for people of equal or higher rank, and "Granted" is disabled for rights you do not have yourself.
- **Access requests** (`access.approve`): waiting list with Approve (choose role, optionally link staff) / Reject, earlier decisions, allowed domains (add/remove; server message shown if a public domain such as gmail.com is refused), and the domain rule on/off switch with a warning.
- **Settings** (`settings.edit`): the policy in plain words in six groups (School, Blue Late, Absence and leave, Joining and leaving, Money, Sundays and holidays), a "what changes" line under each, a flag-vs-deduct example, only changed values are saved (after a confirm), server errors appear next to the field.
- **Calendar** (`calendar.edit`): month grid. Tap a day to add/remove a holiday or a restricted day (PTM, RESULT, EXAM, TRAINING, NATIONAL, EVENT). School-days override per month (blank = auto) with the auto value shown. Closed months are read-only here.
- **Month close** (`month.close`): every month with Closed / Open, has data / Open, no data, Close (confirm explaining freezing), Reopen (the "reopen later months first" message is shown), last close/reopen by whom and when (needs `audit.view`).
- **Penalties** (`penalty.apply`): pick date, kind, amount (default from Settings), note, search teachers, select all shown / clear, apply in bulk (confirm). Month list with Cancel. Clear "switched off in Settings" notice with a link.
- **Reports** (`reports.view`) redesigned: summary cards, search, designation filter, month and year views, closed badge, rupee column only with `salary.view`. CSV and Print only with `reports.export`. Editable history totals only with `attendance.mark` and only in open months. Teacher names are now escaped (the old page did not escape them).
- Every destructive action has a confirm dialog and a toast; every list has loading, empty and error states.

## Backend
**No backend change.** `npm test`: 104 passed, 0 failed (same as Round 3).

## Files
**New:** `public/css/pages-admin.css`, `public/js/pages/{admin-users,admin-access,calendar,month-close,penalties}.js`, `tests/e2e-round4.cjs`, `tests/ui-checklist-round4.md`, `CHANGELOG-ROUND-4.md`, `CONTINUE-ROUND-5-PASTE-THIS.md`, `HANDOFF/CONTINUE-ROUND-5.md`.
**Replaced:** `public/js/pages/{settings,report}.js`, `public/js/main.js` (NAV + Admin heading), `public/index.html` (links the new CSS), `public/sw.js` (cache v4).
**Updated docs:** `HANDOFF/01-PROJECT-CONTEXT.md`, `HANDOFF/memory/MEMORY.md`, `HANDOFF/PROGRESS.md`.
**Delete on GitHub:** nothing. Do not upload over your live `wrangler.jsonc` (not in the zips).

## How it was checked
- `npm test`: 104 passed.
- Real headless-Chromium run against the real Worker with your 112 teachers (`tests/e2e-round4.cjs`): **72 checks, 0 failed.** As admin: all six pages load, no sideways scroll; created a user; granted `staff.view` and it worked at once; removed it and it stopped at once; denied `leave.apply`; disabled a user (signed out); changed a setting and saw the server's refusal for a bad value; added and removed a holiday; restricted day shown; closed and reopened a month; "reopen later months first" message; bulk penalty then cancel; switched-off notice; gmail.com refused; domain added/removed; domain rule on/off. As Admin Two: Super Admin edit form is read-only, rights switches disabled, cannot change own rights, can change a lower role's. As HR: no Users page, direct link refused clearly, Calendar/Month close/Penalties open. Principal and teacher see no Admin pages. Phone width (390px): no sideways scroll on every new page and the rights editor. Reports: cards, search, year view, CSV download; principal has no CSV/Print.

## Not verified / known limits (honest list)
- Real Cloudflare, a real phone/iPhone, dark mode beyond the shared colour tokens, printing.
- **Approving a real Google access request** was not clicked through (no way to create one locally). The list, domains and the on/off switch were tested; the Approve and Reject buttons call the tested API routes.
- The old Settings page had a soft "Locked" checkbox per month. It is gone from the screens: use **Month close** (which also freezes the numbers). The API route is unchanged.
- Pages that need extra rights degrade: Month close "has data" and Penalties' teacher list need `reports.view`/`attendance.view` and `staff.view`; if missing you see the server's message with Try again.
- "Richer profile" (continuation prompt) is **not done**: My profile is unchanged from Round 2.
- Per-month staff roll (backend) still open. The Access page's staff link and Users page staff link need `staff.view`.

## After you upload
Wait for the Cloudflare build, hard refresh (Ctrl+Shift+R), close and reopen the tab once (the service worker cache is now v4). Then follow `tests/ui-checklist-round4.md`.
