# API reference (generated from the code, so it is exact)

All paths are under the same origin. Send `Authorization: Bearer <token>` except for public routes. JSON in, JSON out.

| Method + path | Needs |
|---|---|
| `GET /api/auth/status` | nothing (public) |
| `POST /api/auth/setup` | nothing (public) |
| `POST /api/auth/login` | nothing (public) |
| `POST /api/auth/logout` | any signed-in user |
| `GET /api/auth/google/start` | nothing (public) |
| `GET /api/auth/google/callback` | nothing (public) |
| `GET /api/me` | any signed-in user |
| `PUT /api/me` | any signed-in user |
| `POST /api/me/password` | any signed-in user |
| `GET /api/permissions` | users.manage |
| `GET /api/users` | users.manage |
| `POST /api/users` | users.manage |
| `PUT /api/users/:id` | users.manage |
| `PUT /api/users/:id/permissions` | users.manage |
| `GET /api/access-requests` | access.approve |
| `PUT /api/access-requests/:id/decide` | access.approve |
| `GET /api/allowed-domains` | access.approve |
| `POST /api/allowed-domains` | settings.edit |
| `DELETE /api/allowed-domains/:domain` | settings.edit |
| `GET /api/staff` | staff.view |
| `GET /api/staff/:id` | any signed-in user |
| `POST /api/staff` | staff.edit |
| `PUT /api/staff/:id` | staff.edit |
| `GET /api/staff/:id/events` | any signed-in user |
| `POST /api/staff/:id/events` | staff.edit |
| `POST /api/staff/:id/notice` | staff.exit |
| `POST /api/staff/:id/exit` | staff.exit |
| `POST /api/staff/:id/rejoin` | staff.exit |
| `GET /api/attendance` | attendance.view |
| `PUT /api/attendance` | attendance.mark |
| `POST /api/attendance/bulk` | attendance.mark |
| `PUT /api/manual` | attendance.mark |
| `GET /api/leaves` | any of: leave.apply, leave.approve |
| `POST /api/leaves` | leave.apply |
| `PUT /api/leaves/:id/decide` | leave.approve |
| `PUT /api/leaves/:id/cancel` | leave.apply |
| `GET /api/leaves/balance/:staffId` | any of: leave.apply, leave.approve |
| `GET /api/penalties` | any of: penalty.apply, reports.view |
| `POST /api/penalties` | penalty.apply |
| `DELETE /api/penalties/:id` | penalty.apply |
| `GET /api/holidays` | any signed-in user |
| `POST /api/holidays` | calendar.edit |
| `DELETE /api/holidays/:date` | calendar.edit |
| `GET /api/restricted-days` | any signed-in user |
| `POST /api/restricted-days` | calendar.edit |
| `DELETE /api/restricted-days/:date` | calendar.edit |
| `GET /api/settings` | any of: attendance.view, settings.edit, calendar.edit |
| `PUT /api/settings` | settings.edit |
| `PUT /api/months/:key` | calendar.edit |
| `POST /api/months/:key/close` | month.close |
| `POST /api/months/:key/reopen` | month.close |
| `GET /api/report/year` | any of: reports.view, attendance.view |
| `GET /api/report/staff/:id` | any signed-in user |
| `GET /api/health` | nothing (public) |
| `POST /api/health/run` | health.view |
| `GET /api/health/last` | health.view |
| `GET /api/errors` | health.view |
| `PUT /api/errors/:id/resolve` | health.view |
| `POST /api/errors` | any signed-in user |
| `GET /api/audit` | audit.view |
| `GET /api/notifications` | any signed-in user |
| `PUT /api/notifications/read-all` | any signed-in user |
| `PUT /api/notifications/:id/read` | any signed-in user |
| `GET /api/backup` | backup.run |
| `GET /api/staff/:id/certificate?type=experience|relieving|joining[&override_reason=]` | staff.exit (override: admin role) |
| `GET /api/session/rollover` (preview), `POST /api/session/rollover` `{confirm:true,bump_session_year?}` | settings.edit + admin role |
| `GET /api/export/data` | reports.export |
| `GET /api/me/activity` | any signed-in user (now has has_password, has_google) |

## Year report response
`GET /api/report/year` returns `months[]` with `on_roll`, the active staff headcount at the end of each month. It is calculated from joining dates and hired/left/rejoined lifecycle events; the existing attendance policy calculations and salary-permission filtering are unchanged.

## Request bodies (the non-obvious ones)
- `PUT /api/attendance` `{staff_id,date,code}`; code `''` clears. `POST /api/attendance/bulk` `{date,code?='P'}` marks all active staff where blank (refuses Sundays/holidays).
- `PUT /api/manual` `{staff_id,month,leaves,bl,hd,aa,remarks}` (history months only).
- `POST /api/leaves` `{staff_id?,type,from_date,to_date,half_day?,reason,force?}`; `PUT /api/leaves/:id/decide` `{decision:'approve'|'reject',note?}`.
- `POST /api/staff` / `PUT /api/staff/:id` fields: name, designation (PGT|TGT|PRT|Nursery|Other), wing, doj, phone, email, gender (M|F|O), dob, address, emergency_name, emergency_phone, pf_uan, employee_code, photo_url (https only), active, salary_monthly (needs salary.view).
- `POST /api/staff/:id/notice` `{notice_date}` → `{last_working_day, notice_months}`; `POST /api/staff/:id/exit` `{exit_date,reason,checklist:{handover,assets_returned,formalities}}` → `{forfeit_final_salary, left_before_notice_end}`; `POST /api/staff/:id/rejoin` `{date,detail}`.
- `POST /api/penalties` `{staff_ids:[..]|staff_id, date, amount?, kind:'UNIFORM'|'OTHER', note?}`.
- `PUT /api/users/:id/permissions` `{perms:{'staff.edit':true|false|null}}` (null = back to role default). `POST /api/users` `{name,email,username?,role,password?,staff_id?}`. `PUT /api/users/:id` `{name,role,status:'active|disabled',staff_id,new_password?,force_logout?}`.
- `PUT /api/settings` object of key→value (validated per key). `PUT /api/months/:key` `{school_days|'',locked}`. `POST /api/months/:key/close|reopen`.
- `POST /api/errors` `{route,message,stack}` (browser reports its own errors; rate limited).
- Settings keys: school_name, session_start_year, bl_per_deduction, bl_deduction_days, aa_deduction_days, cl_per_month, cl_service_months, probation_months, notice_months_senior, notice_months_prt, uniform_penalty_enabled, uniform_penalty_amount, salary_divisor, sandwich_mode, domain_rule_enabled, report_time.
