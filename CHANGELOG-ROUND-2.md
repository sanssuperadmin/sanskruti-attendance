# Round 2 – UI foundation

## What you get
- **New design system** (`public/css/tokens.css`): navy and lime brand, light and dark themes, one place to restyle everything.
- **Responsive shell**: sidebar on desktop, floating bottom tab bar on phones, sticky top bar with greeting, month-progress pill, notification bell and account menu.
- **Rights-aware navigation**: each person only sees pages their role allows. A teacher lands on My profile. Opening a page without the right shows a clear "not available" card, not a blank screen.
- **Split login**: school panel on the left (readable header, headline, optional photos), form on the right with a waving greeting avatar, show/hide password, inline errors and loading state. If the server cannot be reached it shows a retry card instead of a blank page.
- **Profile** (4 tabs): Overview (account, staff record, plain-language list of your rights, edit name), Security (change password with strength meter, sign out of all devices), Activity (your last 30 actions), Preferences (light / dark / match device, install app).
- **Notifications bell**: lists your notifications, marks all read. (Round 3 and later create them.)
- **Installable app (PWA)**: manifest, icons, and a small service worker. It never caches `/api/` calls.
- Old pages (Dashboard, Attendance, Reports, Staff, Settings) keep working and now use the new look, dark mode and phone layout.

## Backend changes
- New `GET /api/me/activity` (own recent actions, last sign-in, member since).
- **Bug fix from Round 1**: creating a user without an email crashed with an internal error. Fixed in `src/routes/users.js`.
- Tests: 96 -> 99 checks (email-less user, activity endpoint, activity needs sign-in). All pass.

## Files
**New:** `public/manifest.webmanifest`, `public/sw.js`, `public/assets/logo.svg`, `public/assets/icons/icon-192.png`, `icon-512.png`, `public/js/pages/profile.js`, `tests/devserver.mjs`, `CHANGELOG-ROUND-2.md`
**Replaced:** `public/index.html`, `public/_headers`, `public/css/*.css`, `public/js/main.js`, `api.js`, `ui.js`, `icons.js`, `avatar.js`, `public/js/pages/login.js`
**Small edits:** `public/js/pages/daily.js` and `dashboard.js` (theme colours), `src/routes/auth.js`, `src/routes/users.js`, `tests/api.test.mjs`
**Delete:** nothing. Do not upload over your live `wrangler.jsonc` (this zip does not contain one).

## How it was checked
- `npm test`: 99 passed, 0 failed.
- Real browser run (headless Chromium) against the real Worker with your 112 teachers: login (wrong and right password), dashboard numbers (112 / 87 / 102 / 43 / 87%), every page on desktop and phone width with no sideways scrolling, teacher role lands on profile and is blocked from Staff, password change keeps you signed in, sign out everywhere works, new password works.
- **Not verified on real Cloudflare**, on a real phone, or with iOS install. The sandbox was offline, so the DiceBear avatars and the school header image fell back to initials and text. Check them after deploy.

## Not done yet (honest list)
- **GSAP / Lottie / Spline**: not added. They need scripts from outside hosts, which the security policy blocks, and you have not sent scene links yet. The greeting avatar uses a CSS wave for now. Send the links and the next round can host the files on your own site.
- **School photos**: add `public/assets/photos/1.jpg`, `2.jpg`, `3.jpg`. The login panel shows them automatically and hides the grid if none exist.
- Dashboard, Attendance, Staff and Settings are restyled but not redesigned. That is Rounds 3 and 4.
- The "112 staff on roll" figure (should be per-month roll) is still open.
- Tab bar on phones shows 5 items; Settings moves into the account menu there.

## After you upload
1. Wait for the Cloudflare build to succeed, then hard-refresh (Ctrl+Shift+R). If the old look stays, close and reopen the tab once (the new service worker takes over).
2. Delete `SUPER_ADMIN_FORCE_RESET` and the old `qwerty...` secret in Cloudflare if you have not yet.
3. Test on your phone: login, bottom bar, profile, dark mode.

## Update 2 (after first deploy)
- Dark-mode lime buttons were invisible: fixed in `components.css`.
- Login: shows a staff avatar panel when no school photos exist; logo tries `/assets/header.png` first.
- Avatars now use the Tapback Memojis set (MIT): 58 faces bundled in `public/assets/memojis/` (460 KB), picked by name so each person always gets the same face and colour. No outside service, works offline.
