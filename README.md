# Sanskruti Attendance (Cloudflare, free plan)

**Stack:** React 19 + TypeScript + Vite (static SPA) · Cloudflare Workers API + static assets · D1 (database). The production UI builds into `dist/`; `npm run deploy` builds it before publishing.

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
| React shell, routes, session | `src/app.tsx`, `src/app-shell.tsx` |
| Shared React components | `src/portal-ui.tsx`, `src/navigation.ts` |
| Login experience | `src/auth-page.tsx` |
| Colours / roundness | `public/css/tokens.css`, `public/css/react-migration.css` |
| Existing operations screens | `public/js/pages/<name>.js` (mounted by the React compatibility adapter) |
| Icons / avatars | `public/js/icons.js`, `public/js/avatar.js` |
| API endpoints | `src/routes/<name>.js` |
| Tables | `db/schema.sql` |
| Re-import from Excel | `python scripts/make_seed.py file.xlsx` |

## Free-plan notes
Workers free = 100k requests/day, D1 free = 5 GB. Password hashing cost is `ITER` in `src/lib/auth.js` – lower it if login hits the 10 ms CPU limit.

## Local preview (no Cloudflare needed)
Run `npm run dev:api` for the in-memory API on port 8787 and `npm run dev` for the React app on port 3000 (it proxies `/api` to the local API). The seeded preview login is admin / Test@12345; preview data lives in memory only.
