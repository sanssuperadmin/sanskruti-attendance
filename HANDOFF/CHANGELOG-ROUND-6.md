# Round 6: final QA (accessibility, empty states, contract check)

No new features, no database change, no new secrets. Server code is untouched.

## What changed (all in `public/`, plus tests)
| File | Change |
|---|---|
| `public/js/ui.js` | `modal()` is now an accessible dialog: role=dialog, aria-modal, named by its heading, focus moves in, Tab stays inside, Esc closes (topmost only), focus returns to the button that opened it. |
| `public/js/components/kit.js` | `field()` links each `<label for>` to its input/select (adds an id when missing). Fixes unnamed form controls on Leaves, Penalties, Settings, Calendar and others. `empty()` now draws a small line illustration (people / document / calendar / bell / tick / box, picked from the title). Same call signature plus an optional 3rd argument. |
| `public/js/main.js` | "Skip to main content" button (first Tab stop); the two nav landmarks now have different names ("Main menu", "Quick tabs"); bell and account buttons report `aria-expanded`; Esc closes a menu and returns focus to its button; scrollable tables are keyboard-focusable. |
| `public/js/pages/daily.js` | View switch is a `group` (was a `tablist` without tabs). |
| `public/js/pages/report.js` | Editable totals cells use the normal text colour (contrast in light and dark). |
| `public/css/tokens.css` | Muted text and the P / L / HD chip text colours darkened to meet 4.5:1. |
| `public/css/components.css` | Skip-link and empty-state styles. |
| `tests/contract.test.mjs` (new) | Checks all 103 `api()` calls in `public/js` hit a real route and method, every right name is known (routes and NAV). Now part of `npm test`. |
| `tests/e2e-round6.cjs` (new) | Real-browser axe-core scan (WCAG 2 A/AA) of every page for admin (light + dark), HR, principal, teacher, plus skip link, dialog, menu and focus checks. |
| `package.json` | `npm test` also runs the contract test. |

No files to delete on GitHub.

## Security review (read-only, nothing needed fixing)
- Every route declares a permission (`public`, `null` or rights); the gate in `src/worker.js` enforces it.
- Google state cookie: HttpOnly, Secure, SameSite=Lax, Path=/api/auth, 10 minutes. Cleared after use.
- No passwords, tokens or e-mails in the repo (grep). 500 errors show only a `ref #id`.
- CSP hardened (added after the first Round 6 delivery): `script-src` no longer has `'unsafe-inline'`. The theme script moved to `public/js/theme-init.js`; the three inline `onerror` image fallbacks (login header, avatars, certificate letter) now use `data-fb` attributes handled by `public/js/img-fallback.js`. Changed: `public/_headers`, `public/index.html`, `public/js/avatar.js`, `public/js/pages/login.js`, `public/js/pages/certificates.js`, `public/js/main.js`. `public/_headers` changes the live security policy, so after the Cloudflare build do a hard refresh. If the site ever shows a blank page, restore the old `_headers` line and tell me.

## Results
`npm test`: 104 + 50 API checks and the contract check pass. Browser: Round 6 = 82 checks (0 axe serious/critical on any page), Round 5 = 96, Round 4 = all pass.

## Not done / not verified
- Hindi/English toggle (not started; it touches every string).
- Per-month staff roll (backend), Blue Late carry across sessions (needs the owner's decision).
- Not tested on a real phone, real screen reader (NVDA/VoiceOver), real Cloudflare, real Excel, real printing, real Google sign-in. Axe finds roughly a third of accessibility problems; it does not replace a screen-reader pass.
- Round 3 suite B was not re-run; suite A ran with no failures.
- The owner's hand-test results for the Round 5 checklist were not in this chat, so nothing from them was fixed. Send them if there are any.
