# ROUND 4: Admin screens (users, rights, access, settings, calendar, month close, penalties)

Read `HANDOFF/00-START-HERE.md`, `01-PROJECT-CONTEXT.md`, `02-API-REFERENCE.md` and all earlier changelogs. Run `npm test`.

## You own
`public/js/pages/{admin-users,admin-access,settings,calendar,month-close,penalties}.js`, `public/css/pages-admin.css`, and NAV entries for them (group under an "Admin" section visible only to those with the rights).

## Build
1. **Users & rights** (`users.manage`): table of users (avatar, name, email, role, status, last login, has password/Google), create user (role, optional temp password, link to a staff record, "login by Google only" option), edit, disable/enable, reset password, **Sign out everywhere**. **Rights editor**: for a selected user, grid of all 20 permissions grouped (Attendance, Leave, Staff, Reports, Admin, Money, System), showing role default vs override with a 3-state switch (default / granted / denied) saved via `PUT /api/users/:id/permissions`; disable toggles the actor cannot use (rights they lack, Super Admin rows, themselves). Explain in plain words what each right does.
2. **Access requests** (`access.approve`): pending list from Google domain-matched sign-ins, approve (choose role, optionally link staff) / reject; allowed-domains manager (public domains are refused by the server; show the message); the toggle `domain_rule_enabled` with a warning text.
3. **Settings** (`settings.edit`): human-friendly policy form (not raw keys): BL rule, AA deduction, CL rules, probation, notice periods, salary divisor, sandwich mode (explain flag vs deduct with an example), uniform penalty on/off + default amount, report time, school name. Validation messages from the server shown inline. A "what changes if I change this" help line per setting.
4. **Calendar** (`calendar.edit`): holidays and restricted days (PTM, RESULT, EXAM, TRAINING, NATIONAL, EVENT) on a month grid with add/remove, school-days per month override (blank = auto), shows auto-calculated value.
5. **Month close** (`month.close`): list of months with state (open / has data / closed), Close (confirm dialog explaining freezing), Reopen (with the "reopen later months first" error shown), audit note.
6. **Penalties** (`penalty.apply`): pick date, select teachers (search, select-all, individual), amount (default from settings), note, apply in bulk; month list with cancel; clear "switched off in settings" state with a link.
7. Every destructive action has a confirm dialog and a toast; every list has search/empty/loading/error states.

## Done when
`npm test` green; hand-test list `tests/ui-checklist-round4.md` (include: HR cannot see Users page; admin cannot edit Super Admin; granting then removing one right takes effect immediately); `CHANGELOG-ROUND-4.md`; ship `sanskruti-round4-full.zip`.
