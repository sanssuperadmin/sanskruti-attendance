// App shell + router. To add a page: create js/pages/x.js (export default async function(el, ctx)) and add it to NAV.
import { api, hasToken, setToken } from './api.js';
import './img-fallback.js';
import { icon } from './icons.js';
import { avatar } from './avatar.js';
import { openPalette } from './components/palette.js';
import { countUp, esc, toast, applyTheme, getTheme, setTheme, timeAgo, pwa, isInstalled } from './ui.js';

// key, icon, label, rights needed (any of). null = everyone signed in. `data` = page needs the year data loaded.
// tab:true = shown in the phone bottom bar (max 5); the rest live in the account menu on phones.
const NAV = [
  { k: 'dashboard', i: 'grid', t: 'Dashboard', p: null, tab: true },
  { k: 'daily', i: 'cal', t: 'Attendance', p: ['attendance.view'], data: true, tab: true },
  { k: 'approvals', i: 'check', t: 'Approvals', p: ['leave.approve'], tab: true },
  { k: 'my-attendance', i: 'clock', t: 'My attendance', p: ['self.view'], own: true, tab: true },
  { k: 'leaves', i: 'doc', t: 'Leaves', p: ['leave.apply'], tab: 'own' },
  { k: 'staff', i: 'users', t: 'Staff', p: ['staff.view'], data: true, tab: true },
  { k: 'report', i: 'doc', t: 'Reports', p: ['reports.view'], data: true },
  { k: 'my-profile-data', i: 'shield', t: 'My record', p: ['self.view'], own: true },
  { k: 'admin-users', i: 'users', t: 'Users & rights', p: ['users.manage'], g: 'Admin' },
  { k: 'admin-access', i: 'shield', t: 'Access requests', p: ['access.approve'], g: 'Admin' },
  { k: 'calendar', i: 'cal', t: 'Calendar', p: ['calendar.edit'], g: 'Admin' },
  { k: 'month-close', i: 'check', t: 'Month close', p: ['month.close'], g: 'Admin' },
  { k: 'penalties', i: 'doc', t: 'Penalties', p: ['penalty.apply'], g: 'Admin' },
  { k: 'settings', i: 'gear', t: 'Settings', p: ['settings.edit'], g: 'Admin' },
  { k: 'certificates', i: 'doc', t: 'Certificates', p: ['staff.exit'], g: 'Admin' },
  { k: 'session', i: 'cal', t: 'New session', p: ['settings.edit'], g: 'Admin' },
  { k: 'health', i: 'shield', t: 'Health', p: ['health.view'], g: 'Admin' },
  { k: 'errors', i: 'bell', t: 'Errors', p: ['health.view'], g: 'Admin' },
  { k: 'audit', i: 'clock', t: 'Audit log', p: ['audit.view'], g: 'Admin' },
  { k: 'backup', i: 'down', t: 'Backup', p: ['backup.run'], g: 'Admin' },
  { k: 'profile', i: 'user', t: 'My profile', p: null, tab: true },
];
export const ctx = { data: null, month: null, me: null };
export const getUser = () => { try { return JSON.parse(localStorage.getItem('user') || '{}'); } catch { return {}; } };
export const can = (p) => !p || [].concat(p).some((x) => (getUser().perms || []).includes(x));
export async function reload() { ctx.data = await api('/report/year'); return ctx.data; }
const allowed = () => NAV.filter((n) => can(n.p) && !(n.own && can('attendance.view')));
const tabs = () => { const a = allowed(), isT = !can('attendance.view'); return a.filter((n) => n.tab === true || (n.tab === 'own' && isT)).slice(0, 5); };
const home = () => allowed()[0]?.k || 'profile';
let shell = false, seq = 0;

function signOut() {
  setToken(null); localStorage.removeItem('user'); ctx.data = null; ctx.me = null; shell = false; location.hash = '#/login'; location.reload();
}
const greeting = () => { const h = new Date().getHours(); return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'; };

function renderShell() {
  const u = getUser(), first = esc((u.name || 'there').split(' ')[0]), links = allowed();
  let lastG = ''; const navHtml = links.map((n) => { const h = n.g && n.g !== lastG ? `<div class="grp">${n.g}</div>` : ''; lastG = n.g || lastG; return `${h}<a href="#/${n.k}" data-k="${n.k}" aria-label="${esc(n.t)}">${icon(n.i)}<span>${n.t}</span></a>`; }).join('');
  document.getElementById('app').innerHTML = `<button type="button" class="skip" id="skip">Skip to main content</button><div class="app${localStorage.getItem('sideCompact') === '1' ? ' compact' : ''}">
   <aside class="side"><div class="logo"><img src="/assets/logo.svg" alt=""><div><b>Sanskruti</b><small>Staff attendance</small></div><button type="button" class="side-toggle" id="sideTog" aria-label="Collapse sidebar" aria-pressed="false">${icon('left', 16)}</button></div>
     <nav class="nav" aria-label="Main menu">${navHtml}</nav>
     <a class="me" href="#/profile">${avatar(u.name || 'User', 38, u.avatar_url)}<span><b>${esc(u.name || '')}</b><small>${esc((u.role || '').replace('_', ' '))}</small></span></a></aside>
   <div class="main-col">
    <header class="top"><div class="hello">${avatar(u.name || 'User', 38, u.avatar_url)}<b class="wave-name">${greeting()}, ${first} <span class="wave" aria-hidden="true">${icon('sun', 16)}</span></b></div>
      <div class="pill" id="pill"></div>
      <div class="tools"><button type="button" class="search-btn" id="searchBtn" aria-label="Search pages and staff (Ctrl K)" aria-keyshortcuts="Control+K Meta+K">${icon('search', 17)}<span>Search…</span><kbd aria-hidden="true">Ctrl K</kbd></button><div class="pop"><button class="icon-btn" id="bell" aria-label="Notifications" aria-haspopup="true" aria-expanded="false">${icon('bell')}<span class="dot" id="dot" hidden></span></button><div class="menu" id="bellMenu" hidden></div></div>
        <div class="pop"><button class="icon-btn" id="acct" aria-label="Account menu" aria-haspopup="true" aria-expanded="false" style="padding:0;overflow:hidden">${avatar(u.name || 'User', 40, u.avatar_url)}</button><div class="menu" id="acctMenu" hidden style="width:min(260px,92vw)"></div></div></div></header>
    <main id="main" tabindex="-1"></main></div></div>
   <nav class="tabbar" aria-label="Quick tabs">${tabs().map((n) => `<a href="#/${n.k}" data-k="${n.k}">${icon(n.i)}<span>${n.t.replace('My profile', 'Profile').replace('My attendance', 'Mine').replace('Attendance', 'Mark')}</span></a>`).join('')}</nav>`;
  shell = true; wireMenus();
}

function wireMenus() {
  const bell = document.getElementById('bell'), bm = document.getElementById('bellMenu'), ac = document.getElementById('acct'), am = document.getElementById('acctMenu');
  const closeAll = () => { bm.hidden = true; am.hidden = true; bell.setAttribute('aria-expanded', 'false'); ac.setAttribute('aria-expanded', 'false'); };
  document.addEventListener('click', (e) => { if (!e.target.closest('.pop')) closeAll(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !document.querySelector('.modal')) { const was = !bm.hidden ? bell : !am.hidden ? ac : null; closeAll(); was?.focus(); } });
  // Scrollable tables must be reachable by keyboard (arrow keys scroll them once focused)
  const fixWraps = () => document.querySelectorAll('.tablewrap:not([tabindex])').forEach((w) => { w.tabIndex = 0; w.setAttribute('role', 'region'); w.setAttribute('aria-label', 'Table, scrolls sideways'); });
  new MutationObserver(fixWraps).observe(document.getElementById('main'), { childList: true, subtree: true }); fixWraps();
  const app = document.querySelector('.app'), tog = document.getElementById('sideTog');
  const setC = (c) => { app.classList.toggle('compact', c); tog.setAttribute('aria-pressed', String(c)); tog.setAttribute('aria-label', c ? 'Expand sidebar' : 'Collapse sidebar'); try { localStorage.setItem('sideCompact', c ? '1' : '0'); } catch {} };
  setC(app.classList.contains('compact')); tog.onclick = () => setC(!app.classList.contains('compact'));
  document.querySelectorAll('.nav a').forEach((a) => { a.title = a.textContent.trim(); });
  document.getElementById('searchBtn').onclick = showPalette;
  document.getElementById('skip').onclick = () => { const m = document.getElementById('main'); m.focus(); m.scrollIntoView({ block: 'start' }); };
  bell.onclick = async () => { const open = bm.hidden; closeAll(); bm.hidden = !open; bell.setAttribute('aria-expanded', String(open)); if (!open) return;
    bm.innerHTML = '<div class="empty">Loading…</div>';
    try { const list = await api('/notifications');
      bm.innerHTML = list.length ? `<div class="row" style="padding:6px 12px"><b>Notifications</b><span class="spacer"></span><button id="readAll" style="width:auto;padding:6px 10px;font-weight:600">Mark all read</button></div>` +
        list.map((n) => `<a href="${esc(n.link || '#/profile')}" style="align-items:flex-start;${n.read ? 'opacity:.6' : ''}"><span style="flex:1"><b style="font-size:14px">${esc(n.title)}</b><span class="muted" style="display:block">${esc(n.body || '')}</span><span class="muted">${timeAgo(n.created_at)}</span></span>${n.read ? '' : '<span class="badge lime">New</span>'}</a>`).join('')
        : '<div class="empty"><b>You are all caught up</b>Leave decisions and reminders will show up here.</div>';
      document.getElementById('readAll')?.addEventListener('click', async () => { await api('/notifications/read-all', 'PUT'); setDot(0); bm.hidden = true; });
    } catch (x) { bm.innerHTML = `<div class="empty"><b>Could not load notifications</b>${esc(x.message)}</div>`; } };
  ac.onclick = () => { const open = am.hidden; closeAll(); am.hidden = !open; ac.setAttribute('aria-expanded', String(open)); if (!open) return; const t = getTheme();
    const inBar = new Set(tabs().map((n) => n.k));
    am.innerHTML = `<a href="#/profile">${icon('user', 18)} My profile</a>${allowed().filter((n) => n.k !== 'profile' && !inBar.has(n.k)).map((n) => `<a href="#/${n.k}">${icon(n.i, 18)} ${n.t}</a>`).join('')}<button id="thm">${icon(document.documentElement.dataset.theme === 'dark' ? 'sun' : 'moon', 18)} ${document.documentElement.dataset.theme === 'dark' ? 'Light' : 'Dark'} mode</button>
      ${isInstalled() ? '' : `<button class="install ${pwa.prompt ? 'show' : ''}" id="inst">${icon('phone', 18)} Install app</button>`}<button id="so" style="color:var(--red)">${icon('out', 18)} Sign out</button>`;
    am.querySelector('#thm').onclick = () => { setTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'); am.hidden = true; };
    am.querySelector('#inst')?.addEventListener('click', async () => { pwa.prompt.prompt(); pwa.prompt = null; am.hidden = true; });
    am.querySelector('#so').onclick = signOut; };
}
function showPalette() {
  const dark = () => document.documentElement.dataset.theme === 'dark';
  openPalette({ pages: allowed().map((n) => ({ k: n.k, i: n.i, t: n.t, g: n.g })), staff: can('staff.view') && ctx.data ? ctx.data.staff.map((x) => ({ id: x.id, name: x.name, designation: x.designation })) : [],
    actions: [{ t: dark() ? 'Switch to light mode' : 'Switch to dark mode', i: dark() ? 'sun' : 'moon', run: () => setTheme(dark() ? 'light' : 'dark') }, { t: 'Sign out', i: 'out', run: signOut }] });
}
if (!window.__SANSKRUTI_REACT__ && !window.__palKey) { window.__palKey = true; addEventListener('keydown', (e) => { if (!hasToken() || !shell) return; const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || e.target.isContentEditable; if (((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') || (e.key === '/' && !typing && !e.ctrlKey && !e.metaKey)) { if (document.querySelector('.modal')) return; e.preventDefault(); showPalette(); } }); }
const setDot = (n) => { const d = document.getElementById('dot'); if (d) { d.hidden = !n; d.textContent = n > 9 ? '9+' : n; } };

function fail(el, e, retry) {
  el.innerHTML = `<div class="card" style="max-width:520px;margin:30px auto;text-align:center;display:grid;gap:10px"><h3>${e.status === 403 ? 'This page is not available for your account' : 'This page could not load'}</h3>
   <p class="muted">${esc(e.message)}</p>${e.status === 403 ? '<p class="muted">Ask the school admin to give you access if you need it.</p>' : ''}<div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap">${e.status === 403 ? '' : '<button class="btn" id="retry">Try again</button>'}<a class="btn ghost" href="#/profile">Go to my profile</a></div></div>`;
  el.querySelector('#retry')?.addEventListener('click', retry);
}

async function route() {
  const my = ++seq, app = document.getElementById('app');
  const [page0, param] = (location.hash.slice(2) || '').split('?')[0].split('/'); let page = page0; ctx.param = param || null;
  if (!hasToken() || page === 'login') { shell = false; const m = await import('./pages/login.js'); return m.default(app); }
  if (!shell) renderShell();
  if (!ctx.me) { try { ctx.me = await api('/me'); localStorage.setItem('user', JSON.stringify(ctx.me.user)); setDot(ctx.me.unread || 0); } catch (e) { if (my !== seq) return; } }
  if (!page || !NAV.some((n) => n.k === page)) { location.replace('#/' + home()); return; }
  const nav = NAV.find((n) => n.k === page), main = document.getElementById('main');
  document.querySelectorAll('[data-k]').forEach((a) => { a.classList.toggle('on', a.dataset.k === page); a.setAttribute('aria-current', a.dataset.k === page ? 'page' : 'false'); });
  document.getElementById('pill').innerHTML = '';
  document.title = `${nav.t} · Sanskruti Attendance`;
  if (!can(nav.p)) return fail(main, Object.assign(new Error('You do not have the right to open this page.'), { status: 403 }));
  main.innerHTML = '<div class="grid"><div class="skel s3"></div><div class="skel s3"></div><div class="skel s3"></div><div class="skel s3"></div><div class="skel s12" style="min-height:240px"></div></div>';
  const go = async () => {
    try {
      if (nav.data && !ctx.data) await reload();
      const mod = await import(`./pages/${page === 'staff' && ctx.param ? 'staff-profile' : page}.js`); if (my !== seq) return;
      main.innerHTML = ''; await mod.default(main, ctx); countUp(main); main.focus({ preventScroll: true }); scrollTo(0, 0);
    } catch (e) { if (my === seq) fail(main, e, go); }
  };
  await go();
}
// Browser errors are reported to the Errors page (rate limited by the server; never blocks the app).
let sent = 0;
const reportErr = (message, stack) => { if (!hasToken() || sent >= 5 || !message || /Cannot reach the server|ResizeObserver|Script error/i.test(message)) return; sent++; api('/errors', 'POST', { route: location.hash, message: String(message), stack: String(stack || '') }).catch(() => {}); };
addEventListener('error', (e) => reportErr(e.message, e.error?.stack));
addEventListener('unhandledrejection', (e) => reportErr(e.reason?.message || e.reason, e.reason?.stack));
if (!window.__SANSKRUTI_REACT__) {
  addEventListener('hashchange', route);
  matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', () => getTheme() === 'auto' && applyTheme());
  route();
}
if ('serviceWorker' in navigator) addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));
