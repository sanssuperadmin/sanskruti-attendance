# ROUND 6: Final integration and QA (no new features)

Read everything in `HANDOFF/`. Run `npm test`.
1. Read the whole codebase once. List contradictions between rounds (duplicate CSS class meanings, two pages registering the same route, permission names that do not exist, API calls to routes that do not exist, `innerHTML` with unescaped user text, inline handlers that break the CSP, console errors).
2. Fix only defects. Keep changes minimal and list every change.
3. Verify against the real contract: every `api('/...')` call in `public/js/**` must exist in `02-API-REFERENCE.md` (write a small script that greps and checks this); every NAV entry's permission must exist; every page works for admin, hr, principal, teacher.
4. Security review: authorization on every route, no secrets in the repo (grep for passwords, emails, tokens), CSP loads, cookie flags on Google state cookie, rate limits, error responses leak nothing.
5. Re-run `npm test`; add regression tests for each bug you fix.
6. Produce `HANDOFF/FINAL-RELEASE-NOTES.md`: what works, how to deploy (GitHub upload steps + secrets list), known limitations, a 20-step manual acceptance checklist the owner can click through on the live site, and the Health-page expectations (all green except optional Google).
7. Ship `sanskruti-final-full.zip`.
