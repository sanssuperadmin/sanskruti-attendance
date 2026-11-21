# Round 7 – Full modern SaaS upgrade
CSS skin (public/css/modern.css, loaded last) + real UX features. No API, database or permission changes.

New
- Command palette: Ctrl/Cmd+K, "/" or the Search button. Jump to any page you may open, find staff, switch theme, sign out. Keyboard + screen-reader friendly.
- Collapsible sidebar (remembered per device).
- Dashboard: hero banner with today's summary and quick actions; stat cards with icon chips and month-on-month change; new attendance chart with gridlines and hover values. Teacher dashboard gets the same hero.
- Self-hosted fonts: JetBrains Mono (numbers) and Instrument Sans (fallback after Geist). Licences in assets/fonts.
Look
- Light + glass dark theme, frosted top bar, floating tab bar on phones, polished buttons/forms/tables/modals/login.
Fixes found in screenshots: dark-card heading contrast, chart label overlap, see-through sticky table columns in dark mode.
Changed: index.html, sw.js (cache v7), js/main.js, js/icons.js, js/pages/dashboard.js. New: css/modern.css, js/components/palette.js, assets/fonts/*.
Undo the skin: remove the modern.css <link> in index.html.
