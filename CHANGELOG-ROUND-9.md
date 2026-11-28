# Round 9 · Full UI reskin — "Clean SaaS" (light-first)

Pure presentation layer. **No page structure, class names, JavaScript logic, routes, or data changed.**
Every pixel was re-skinned through the token system + the skin file, so behaviour, permissions,
policy math and tests are untouched.

## What changed visually

- **Light-first design**: soft cool-gray canvas, white 18px cards with hairline borders and soft
  layered shadows, school-blue (`#2f6bff`) as the primary action colour. Lime is now a small accent only.
- **Dark mode**: deep slate (`#0b0f1d` base) instead of the old midnight-indigo glass.
- **Sidebar**: white (slate in dark), pill nav items, active item = soft blue tint + blue text +
  left indicator bar. Collapse/expand mechanics unchanged.
- **Top bar**: frosted white glass, blue progress pill, pill search button, softer icon buttons.
- **Buttons**: default = white with border (secondary); primary (`.btn.lime` class, visuals now blue
  gradient); danger stays solid red. Chips/tabs/segments = soft-track pills with white active state.
- **Tables**: light header row (uppercase micro labels), hairline rows, hover tint, opaque sticky
  name/day columns in both themes; "today" column header = blue.
- **Dashboard**: light hero with blue mesh + dot texture (dark hero stays a deep gradient),
  stat cards with tinted icon chips and delta pills, attendance chart bars now blue (low = orange).
- **Login**: same split layout, refined brand panel (deep navy→indigo, glass photo grid) +
  clean white form card.
- **Modals, menus, toasts, command palette, drawer, mobile tab bar**: white/slate glass,
  16–24px radii, soft shadows, blue focus rings everywhere.
- **Attendance colours (P/L/HD/BL/AA)**: re-tuned for contrast on white (and on slate).
- **PWA**: default theme is now Light (device-matching still available in My profile → Appearance);
  splash/browser-chrome colours updated to the light palette.

## Files

- `public/css/tokens.css` — new palette/radius/shadow values (same variable names, nothing renamed)
- `public/css/modern.css` — Round 9 skin, complete rewrite of the Round 7 skin (loaded last)
- `public/js/theme-init.js` — first-visit default `auto` → `light`
- `public/js/ui.js` — theme-color meta values for light/dark
- `public/index.html` — meta theme-color + status-bar style
- `public/manifest.webmanifest` — background/theme colours
- `public/sw.js` — shell cache bump `sk-shell-v8` → `sk-shell-v9`

## Undo

Remove the `modern.css` link in `index.html` and restore the previous `tokens.css` to return to the
Round 6 look. To return to the Round 7 dark-glass look, restore the Round 7/8 `modern.css`.

## Verification

- `npm test` green (policy 104, API 50, contract OK) — no behaviour touched.
- All CSS/JS syntax-checked; every `var(--…)` used in the skin resolves to a defined token.
- Deploy: upload the changed files, then hard-refresh once (Ctrl+Shift+R) to pick up SW v9.
