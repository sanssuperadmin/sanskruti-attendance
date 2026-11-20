# START HERE: Sanskruti Attendance SaaS (hand-off between Claude accounts)

You are continuing a project that earlier Claude chats started. You have NO memory of them. Everything you need is in this zip.

## What the project is
A staff attendance, leave, deduction and HR-records web app for Sanskruti – An English Medium School (CBSE, Pawargarh, Ashok Nagar, M.P.). It replaces an Excel workbook and an HR Leave Policy. Runs 100% free on Cloudflare (Workers + D1). GitHub repo: `sanssuperadmin/sanskruti-attendance`. The owner is not a developer: deploys through the GitHub website and Cloudflare dashboard only (no terminal on their side).

## How the chain works
1. Read `01-PROJECT-CONTEXT.md` fully, then `02-API-REFERENCE.md`. Skim the code you will touch.
2. Do ONLY the round you were given (`prompts/ROUND-N-*.md`). Do not redesign other parts.
3. Run `npm test` before AND after your work (needs Node 22+; if you cannot run code, say so plainly and follow the manual checklist instead). Tests must stay green. Add tests for anything you add on the server side.
4. Deliver, at the end:
   - `sanskruti-roundN-full.zip`: the COMPLETE project with your changes (same layout as this zip, `wrangler.example.jsonc` stays an example; never create a real `wrangler.jsonc`).
   - `CHANGELOG-ROUND-N.md` inside `HANDOFF/`: files added/changed, **files to DELETE on GitHub** (if any; avoid deleting or renaming existing files), new settings/secrets needed, how to test by hand, known limits.
   - Update `HANDOFF/01-PROJECT-CONTEXT.md` ("Current state" section) and `HANDOFF/02-API-REFERENCE.md` if you changed the API.
5. If you run out of messages: finish the zip with what is done and write `HANDOFF/PROGRESS.md` (done / not done / next steps). The next chat is told to continue from it.

## Non-negotiable rules
- **Security first.** Never put passwords, emails of staff, API keys or secrets in code. Parameterised SQL only. Every route declares its permission. No user text goes into `innerHTML` unescaped (use the `esc()` helper from `public/js/ui.js` once it exists, or `textContent`).
- **No frameworks, no build step.** Plain ES modules in `public/`, plain JS in `src/`. Browser libraries only from pinned CDN URLs and every one must be optional: the app must still work if a CDN is blocked.
- **Cloudflare free limits:** ~10 ms CPU per request, 100k requests/day. Heavy work (Excel/PDF building) happens in the browser.
- **Do not break existing behaviour.** Excel parity is sacred: `tests/policy.test.mjs` compares the engine with 657 real teacher-months.
- **Honesty.** If something could not be verified, write it in the changelog. Never claim "100% bug free".
- One file, one job. Keep files small so the owner can change one without touching the rest.
