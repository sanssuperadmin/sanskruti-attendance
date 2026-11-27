# Project context

## Decisions already made by the owner
- Roles: `super_admin`, `admin`, `hr`, `principal`, `teacher`. Super Admin is created from Cloudflare secrets (never in the repo). Admin can grant/revoke individual rights per user. HR accounts are created later by the Super Admin from the (not yet built) admin screen.
- Sign-in: Google (only emails an admin added; domain rule optional and OFF by default; unknown domain-matched emails create a pending access request) AND username/password. Teachers can have their own login (linked to a staff record) or none.
- Salary: show BOTH deduction days and rupees. Rupees visible only with `salary.view`. Day rate = monthly salary ÷ calendar days (setting `salary_divisor`: calendar | 30 | school).
- Uniform penalty (Rs 50 default): optional (setting, OFF by default). HR applies to one teacher or in bulk.
- Sunday/holiday sandwich rule: setting `sandwich_mode` = `flag` (default, identical to the Excel) or `deduct` (full Policy 5a/5b).
- School photos for the login gallery (use with a dark overlay and a gradient fallback):
  1. https://sanskrutischools.org/wp-content/uploads/2025/01/banner-and-newspaper-ad-copy.jpg
  2. https://sanskrutischools.org/wp-content/uploads/2024/08/header-hiring-scaled.jpg
  3. https://sanskrutischools.org/wp-content/uploads/2024/08/sanskruti-school.png
  4. https://sanskrutischools.org/wp-content/uploads/2024/04/432240932_917575497035241_113656281516276750_n.jpg
  5. https://sanskrutischools.org/wp-content/uploads/2023/12/sanskruti-school-banner.jpg
  Header/logo image: https://sanskrutischools.org/wp-content/uploads/2024/04/sanskruti-school-header.png (wide banner with crest). Put the logo in: login, top bar, printed reports, Excel cover sheet, certificates.
- Look: the "Skead" bento UI (light grey canvas, navy top bar, lime accent #e1f55c, dark purple gradient hero card, big rounded cards, soft shadows), Apple/SF-Symbols-style line icons, memoji-style avatars (DiceBear `avataaars`, with initials fallback). Motion: GSAP, Lottie (waving avatar that says hi), optional Spline 3D hero. The owner creates Spline/Lottie scenes; their URLs go in ONE config file (`public/js/config/media.js`) and everything must degrade gracefully when empty.
- Out of scope: Aadhaar/bank details (only PF/UAN), file uploads (R2 needs a card), e-mail sending.

## School policy that the code implements (HR Leave Policy 25-26 + circular)
1. Late arrival = Blue Late (BL). 3 BL in a month = 1 day deducted; remainder carries to next month (only from the previous month, as in the Excel).
3/4. Casual Leave (CL): 1 per month after 1 year of service from joining; no carry forward; only full-day leave with an application counts; half day / BL never count toward CL.
5. Sunday/holidays: half day on the last working day or reporting day = full day leave; leave on both sides of a holiday block converts the holidays into deductible days.
5(b). Resignation notice: PGT/TGT 3 months, PRT 1 month; assignments handed over, assets/books returned, exit formalities done, else final month's salary is forfeited.
6. PF: UAN required at onboarding.
8. First 3 months = probation; freshers who leave in it get no experience certificate.
9. All leave needs a formal application; uninformed absence (AA) = 2 days' salary deduction.
10. No leave on PTM, result, exam, training days, national holidays, special events.
Circular: report 7:30 AM; uniform mandatory (Rs 50/day penalty otherwise); school time 7:45-3:00.

## Attendance codes
`P` present, `L` full-day leave, `HD` half day, `BL` blue late, `AA` absent without information. A blank working day counts as present. History months Apr-Oct 2026 have only monthly totals (`monthly_manual`); Nov onwards use daily marks.

## Architecture
- React 19 + TypeScript + Vite front end (source in `src/*.tsx`, built static assets in `dist/`) served by Cloudflare Workers Assets. The Worker API remains in `src/worker.js`; `db/` owns schema, migrations, seed. `tests/` covers Excel parity, API contracts and a local SQLite stand-in for D1.
- `src/legacy-page.tsx` is a compatibility adapter for the existing feature screens in `public/js/pages/`. The React shell, login, session, navigation, menus and shared theme are React; the legacy screen modules continue to use the same secured API until they are migrated individually.
- Server owns ALL calculations (`src/lib/policy.js`). The browser never re-implements formulas; it shows `rows` returned by `/api/report/year`.
- Database upgrades itself on the first request (`src/lib/initdb.js`, migrations in `db/migrations/NNN_*.sql`, ALTER/CREATE only, never destructive). New migration = new file + register in `MIGRATIONS` + bump the Health check automatically.
- Session: Bearer token in `Authorization` header (stored in `localStorage` as `token`; user JSON as `user`). Token is revoked by `token_version`. Google sign-in redirects to `/#/login?token=...` (handled in `pages/login.js`).
- Router: hash routes `#/page`. Page module contract: `export default async function (el, ctx)`; `ctx.data` holds the last `/api/report/year` payload (`main.js` loads it for HR-type users).
- Existing pages (v1 look, still working): dashboard, daily (attendance register), report, staff, settings. They call `api('/path', method, body)` from `public/js/api.js` (prefix `/api` added automatically; throws `Error(message)` on non-2xx).

## Rights (permission keys) and role defaults
Keys: attendance.view, attendance.mark, leave.apply, leave.approve, staff.view, staff.edit, staff.exit, reports.view, reports.export, users.manage, settings.edit, calendar.edit, health.view, audit.view, self.view, salary.view, penalty.apply, access.approve, month.close, backup.run.
- super_admin / admin: all. hr: attendance.view+mark, leave.apply+approve, staff.view+edit+exit, reports.view+export, calendar.edit, audit.view, penalty.apply, month.close, self.view. principal: attendance.view, leave.approve, staff.view, reports.view, self.view. teacher: self.view, leave.apply.
- The UI must hide what the user cannot do using `me.user.perms` (the server still enforces everything).

## Error format
`{ "error": "human message", "code": "AUTH|FORBIDDEN|LOCKED|POLICY|INTERNAL|..." }`. 401 = sign in again; 403 = no right; 422 = policy refusal (show message as is); 423 = month closed; 429 = login locked; 500 = server bug (message has a `ref #id` the admin finds on the Health page).

## Key response shapes
- `GET /api/me` → `{ user:{id,username,name,email,role,staff_id,avatar_url,perms:[...]}, staff:null|{...profile}, unread:number }`
- `POST /api/auth/login` → `{ token, user }`
- `GET /api/report/year` → `{ settings:{key:value...}, staff:[{id,name,designation,doj,active,status,salary_monthly?}], months:[{key:'2026-04',school_days,calendar_days,locked,closed,on_roll (month-end active staff count)}], rows:{ '2026-04': { '<staffId>': null | { L,BL,HD,AA, fwd,blTotal,blDed,carry, aaDed,sandwichDed,hdExtra, calActual,actual, clExcess,sandwich, dedDays, penalty?,perDay?,salaryDed? (only with salary.view), remarks, submitted, source:'daily'|'manual' } } }, holidays:[{date,occasion}] }`  (`null` = no data for that teacher/month)
- `GET /api/report/staff/:id` → `{ staff, events:[{type,date,detail,by_user}], leaves:[...], months:[{key,school_days,closed,row}] }`
- `GET /api/attendance?month=YYYY-MM` → `{ '<staffId>': { 'YYYY-MM-DD': 'P|L|HD|BL|AA' } }`
- Staff `status`: `probation | active | notice | left`. Event types: hired, confirmed, designation_change, transfer, notice_given, left, rejoined, warning, note.
- Leave: `{id,staff_id,staff_name,type:'CL|LWP|OTHER',from_date,to_date,half_day,reason,status:'pending|approved|rejected|cancelled',applied_by,decided_by,decision_note}`.

## Secrets/variables (Cloudflare dashboard; owner sets them)
JWT_SECRET (32+ chars), SUPER_ADMIN_EMAIL, SUPER_ADMIN_USERNAME, SUPER_ADMIN_PASSWORD, optional SUPER_ADMIN_FORCE_RESET=1 (recovery, remove after use), optional GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET. D1 binding name `DB`.

## Current state (update this section when you finish your round)
- DONE (Round 1): secure backend, policy engine v2 matching the Excel, API tests.
- DONE (Round 2): design system, responsive shell, login, profile (4 tabs), PWA, Tapback memoji avatars (public/assets/memojis).
- DONE (Round 3): role-aware dashboard, attendance register, Leaves, Approvals, Staff directory/profile, teacher self-service. See CHANGELOG-ROUND-3.md.
- DONE (Round 4): Admin section: Users & rights (rights editor), Access requests + domains + domain rule, Settings (plain-words), Calendar, Month close, Penalties, Reports redesign. No backend change; 104 API tests + 72 browser checks (`tests/e2e-round4.cjs`) pass. See CHANGELOG-ROUND-4.md.
- DONE (Round 5): richer My profile; access-approval fix; Excel export (browser, ExcelJS from jsDelivr, CSV fallback); Deductions tab + print header; Certificates (Policy 8 + admin override); New session rollover; Health / Errors / Audit / Backup pages; browser error reporting. 104 + 50 API checks, 18 Excel checks, 96 browser checks. See CHANGELOG-ROUND-5.md.
- DONE (Round 6): final QA, no new features, no server change. Accessibility pass (axe-core clean on every page for all roles; accessible dialogs, skip link, labels, contrast), empty-state illustrations, API/permission contract test (`tests/contract.test.mjs`, part of `npm test`), security read-through. See CHANGELOG-ROUND-6.md and FINAL-RELEASE-NOTES.md.
- DONE (Round 7): month-end staff-on-roll counts derived from joining dates and hire/exit/rejoin history; dashboard and month/year reports show the count, including CSV export. No D1 migration. See HANDOFF/CHANGELOG-ROUND-7.md.
- DONE (Round 8): App-wide visual refresh with evergreen/ivory design tokens, photo-led sign-in, refreshed dashboard and shared operations surfaces, responsive header/nav, dark-mode palette, accessible compact-nav labels, and offline shell cache version 8.
- DONE (Round 9 foundation): React 19 + TypeScript + Vite app shell, login/Google callback/session/logout, permission-filtered desktop/mobile navigation, command search, account/notification menus, lavender theme, Worker `dist/` assets build, and PWA cache v10. Existing operational screens are preserved through a React compatibility adapter; convert their internals to native React components in follow-up migrations. Validation: typecheck, existing API/policy/contract tests, Vite build and browser role/login/logout checks pass.
- NOT DONE: optional Hindi/English toggle; Blue Late carry decision (owner).
- Production: Round 8 deployed from commit `dd6f152`, Worker version `fd032b4d-1d93-43cb-aaef-b2a58afc61a1`; live sign-in page verified at https://sanskruti-attendance.sanskrutischool.workers.dev.
- Tests: `npm test` and JS syntax checks passed; browser smoke checks passed for sign-in, dashboard, attendance, staff, reports, calendar, users, and settings at desktop/mobile sizes. Playwright E2E scripts could not run because `playwright` is not installed in this workspace.
- Backend gaps known: none identified in this round.
- Memory: read HANDOFF/memory/MEMORY.md first. Round 8 is deployed; optional extras are in HANDOFF/PROGRESS.md.
