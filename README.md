# Sanskruti Attendance (Cloudflare, free plan)

**Stack:** Cloudflare Workers (API + static hosting) · D1 (database) · no frameworks, no build step.

## Deploy (all free, no domain needed)
```
npm install
npx wrangler login
npx wrangler d1 create sanskruti-attendance      # copy database_id into wrangler.jsonc
npm run db:init                                   # tables + your 112 teachers + Apr–Oct history
npx wrangler secret put JWT_SECRET                # type any long random text
sh scripts/fetch-assets.sh                        # school header image (needs internet)
npm run deploy                                    # → https://sanskruti-attendance.<you>.workers.dev
```
Open the URL → first screen creates the admin account. Local test: `npm run db:init:local && npm run dev`.

## Where to change things (one file each)
| Change | File |
|---|---|
| Policy formulas (BL, AA, CL, sandwich) | `src/lib/policy.js` |
| Policy numbers (3 BL, 2 days AA…) | Settings page (database) |
| Colours / roundness | `public/css/tokens.css` |
| Layout / cards | `public/css/layout.css`, `components.css` |
| Each screen | `public/js/pages/<name>.js` |
| Icons / avatars | `public/js/icons.js`, `public/js/avatar.js` |
| API endpoints | `src/routes/<name>.js` |
| Tables | `db/schema.sql` |
| Re-import from Excel | `python scripts/make_seed.py file.xlsx` |

## Free-plan notes
Workers free = 100k requests/day, D1 free = 5 GB. Password hashing cost is `ITER` in `src/lib/auth.js` – lower it if login hits the 10 ms CPU limit.

## Local preview (no Cloudflare needed)
`node --import ./tests/sql-loader.mjs tests/devserver.mjs` then open http://localhost:8787 (login admin / Test@12345). Data lives in memory only.
