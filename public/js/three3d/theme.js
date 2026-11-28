// Bridge between the app's CSS design tokens (public/css/tokens.css) and the 3D scene.
// The scene is transparent, so only fog, podium, grid and label colours need syncing.
const css = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
const pick = (n, fb) => css(n) || fb;

export function readTheme() {
  return {
    dark: document.documentElement.dataset.theme === 'dark',
    bg: pick('--bg', '#0c0d24'),
    surface: pick('--surface', '#16183a'),
    ink: pick('--ink', '#eceefb'),
    muted: pick('--muted', '#9a9ec4'),
    line: pick('--line', '#2b2e5c'),
    green: pick('--green', '#23c16b'),
    orange: pick('--orange', '#ff9f43'),
    red: pick('--red', '#ef4b50'),
    blue: pick('--blue', '#3b6ff5'),
    lime: pick('--lime', '#d9f245'),
    navy: pick('--navy', '#14153a'),
  };
}

// Call whenever data-theme changes; returns an unwatch function.
export function watchTheme(fn) {
  const obs = new MutationObserver(() => fn(readTheme()));
  obs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  return () => obs.disconnect();
}
