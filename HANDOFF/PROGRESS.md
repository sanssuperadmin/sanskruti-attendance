# Progress after Round 6
Done: all of Round 6 (see CHANGELOG-ROUND-6.md). The project is release-ready.
Not done (optional): Hindi/English toggle; per-month staff roll (backend). (CSP 'unsafe-inline' for scripts was removed.)
Owner decisions open: should Blue Late leftovers carry from March into April of a new session?
Not verified: real Excel, real Cloudflare, real phone, screen reader, real printing, real Google sign-in.
Next: owner deploys the patch (see FINAL-RELEASE-NOTES.md), runs the acceptance list, sends screenshots of anything wrong.

# Progress after Rounds 8–9 (new agent session, 2026-11)
Round 8: new "3D Campus" page (#/campus3d) — Three.js 0.187 vendored locally (CSP-safe, no CDN), month columns + teacher ring + crystal, hover/click navigation, camera presets, WebGL fallback card, screen-reader data tables. Reuses /api/report/year; no API/DB change. See CHANGELOG-ROUND-8.md.
Round 9: full UI reskin "Clean SaaS" — light-first (deep-slate dark mode), school-blue primary, new tokens + complete modern.css skin rewrite, redesigned login/dashboard/sidebar/topbar/tables/palette. Presentation only; no class names, routes or logic changed. See CHANGELOG-ROUND-9.md.
npm test green after both rounds (policy 104 · API 50 · contract OK). Service worker bumped sk-shell-v8 → v9. Deploy = GitHub upload of the patch files, then one hard refresh (Ctrl+Shift+R).
