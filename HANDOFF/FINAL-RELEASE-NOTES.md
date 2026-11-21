# Final release notes: Sanskruti Attendance (after Round 6)

## What works
Sign-in (password + Google by allowlist), roles and per-user rights, attendance register (grid + day cards), leaves and approvals, staff directory and track record, policy engine identical to the Excel (657 teacher-months parity), month close/reopen, penalties, calendar, settings, reports (month, year, deductions), Excel export (browser), print/PDF with school header, certificates (experience, relieving, joining; Policy 8 guard), new-session rollover, Health, Errors, Audit log, Backup, PWA, dark mode, keyboard and screen-reader basics.

## How to deploy (no terminal)
1. GitHub > repo `sanssuperadmin/sanskruti-attendance` > Add file > Upload files. Drag the contents of `sanskruti-round6-patch.zip` (unzipped), keeping folders. Do NOT upload or change `wrangler.jsonc`. Commit.
2. Cloudflare builds by itself. Then hard refresh and close/reopen the tab once.
3. Secrets (Cloudflare > Worker > Settings > Variables), already set earlier: JWT_SECRET (32+ chars), SUPER_ADMIN_EMAIL, SUPER_ADMIN_USERNAME, SUPER_ADMIN_PASSWORD; optional GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET. D1 binding name `DB`. Remove SUPER_ADMIN_FORCE_RESET after use.

## Health page
Everything green except Google sign-in, which may be amber until Google keys are set.

## Known limits
Hindi toggle not built. "On roll" counts every staff row. Blue Late carry across sessions awaits the owner. Not tested on a real phone, real Excel, real screen reader, real printer.

## 20-step acceptance checklist (live site)
1. Open the site: login page loads, header image shows (or plain gradient).
2. Sign in as Super Admin. Greeting and dashboard appear.
3. Health: runs by itself; all green except maybe Google.
4. Users & rights: create an HR user; sign in as HR in a private window.
5. HR: no Settings, no rupee amounts, no Backup.
6. Staff > Add teacher with joining date and UAN. It appears in the list.
7. Attendance: mark P, L, HD, BL, AA for one teacher; totals update.
8. Leaves: apply CL as a teacher with a login; it shows pending.
9. Approvals: approve it as principal/HR; teacher sees Approved.
10. Month close: close a month; marking in it is refused; reopen it.
11. Penalties: apply a uniform penalty (if switched on); deduction days change.
12. Reports > Year summary matches the Excel for one known teacher.
13. Reports > Excel: download, open in Excel, no repair message.
14. Reports > Print: school header, no menus.
15. Certificates: issue an experience letter; probation leaver is blocked.
16. Calendar: add a holiday; it shows in the register.
17. New session: preview only; do not start unless it is time.
18. Audit log: your actions appear. Errors: empty.
19. Backup: download; open in a text editor; no passwords.
20. Phone: dashboard, attendance, leaves, profile: no sideways scroll; dark mode readable. Tab key shows Skip link.
