# Round 4 hand-test checklist (about 15 minutes)
Sign in as the Super Admin first.

1. **Sidebar:** an "Admin" heading with Users & rights, Access requests, Calendar, Month close, Penalties, Settings.
2. **Users:** Add user, role Teacher, temporary password. They appear in the list. Sign in as them in a private window: they should see only their own pages.
3. **Rights:** open Rights for that teacher. Set "Staff: staff.view" to Granted, Save. In their window refresh: a Staff page appears. Set it back to Default, Save, refresh: gone. Try Denied on leave.apply too.
4. **Admin cannot edit the Super Admin:** sign in as an Admin account. Open the Super Admin row: Edit shows "cannot be changed" with no Save, and every Rights switch is greyed out. Your own Rights switches are greyed too.
5. **HR cannot see Users:** sign in as HR. No "Users & rights" in the menu. Typing `#/admin-users` shows "not available for your account". HR still sees Calendar, Month close, Penalties.
6. **Disable and sign out:** disable the test teacher. Their open window is signed out on the next click. Use "Sign out everywhere" on another user.
7. **Settings:** change "Blue Lates that make one deduction" to 4, Save, confirm. Reload: 4 is kept. Type 0: the error shows under the field. Put 3 back.
8. **Calendar:** tap a day, add a holiday "Test", Save. Tap it again, Remove. Add a restricted day (PTM). Set School days override, Save; clear it to go back to auto.
9. **Month close:** Close a finished month (read the confirm). The register for that month becomes read-only. Reopen it. Close two months, then try to reopen the EARLIER one: you get "reopen later months first".
10. **Penalties:** if the uniform penalty is off you see the notice. Turn it on in Settings. Search, tick two teachers (or "Select all shown"), Apply. They appear in the month list. Cancel one.
11. **Access requests:** try to add `gmail.com` as a domain: refused with a message. Add your school domain, remove it. Turn the domain rule ON (read the warning), then OFF again. If a real Google request is waiting, Approve it choosing a role.
12. **Reports:** pick a month, search a teacher, switch to Year summary, press CSV and Print. Sign in as the Principal: reports open, but no CSV/Print buttons.
13. **Phone:** open each Admin page from the account menu on a phone. Nothing should scroll sideways. Dark mode: switch it on and look at every page once.
