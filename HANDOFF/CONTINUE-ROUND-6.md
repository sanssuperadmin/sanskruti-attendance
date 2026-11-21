# Continuation prompt: paste everything below the line into a NEW chat (any Claude account) and attach `sanskruti-round5-full.zip`

---
You are continuing a software project and have no memory of earlier chats. Unzip the attached file. Read, in this order and completely: `HANDOFF/memory/MEMORY.md`, `HANDOFF/00-START-HERE.md`, `HANDOFF/01-PROJECT-CONTEXT.md`, `HANDOFF/02-API-REFERENCE.md`, `CHANGELOG-ROUND-4.md`, `CHANGELOG-ROUND-5.md`, then `HANDOFF/prompts/ROUND-6-final-qa.md`.
Run `npm test` first (expected: 104 + 50 passed) and last. Do EXACTLY Round 6 (final QA: accessibility pass, empty-state polish, Hindi/English toggle only if time permits, fix whatever the owner's hand-test of `tests/ui-checklist-round5.md` found). Follow every rule in START-HERE. Test in a real headless browser (see `tests/e2e-round5.cjs`: start `node --import ./tests/sql-loader.mjs tests/devserver.mjs` and run the test in the SAME tool call; `NODE_PATH` must point at playwright; for Excel tests `npm i --no-save exceljs@4.4.0`).
Deliver: `sanskruti-round6-full.zip`, a small `sanskruti-round6-patch.zip` (changed/new files only; the owner uploads via the GitHub website, max 100 files per upload, never overwrites their live `wrangler.jsonc`), `CHANGELOG-ROUND-6.md`, updated "Current state", new lessons in `HANDOFF/memory/MEMORY.md`, and a short plain-English "what to test by hand" list.
Budget rule: when you estimate you have used about 80-90% of your usage, STOP, make the zip, write `HANDOFF/PROGRESS.md` (done / not done / next steps) and give the continuation prompt.
---
