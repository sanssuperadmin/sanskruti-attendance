// App shell + router. To add a page: create js/pages/x.js (export default async function(el, ctx)) and add it to NAV.
import { api, hasToken, setToken } from './api.js';
import { icon } from './icons.js';
import { avatar } from './avatar.js';
import { countUp, esc, toast, applyTheme, getTheme, setTheme, timeAgo, pwa, isInstalled } from './ui.js';

// key, icon, label, rights needed (any of). null = everyone signed in. `data` = page needs the year data loaded.
const NAV = [
  { k: 'dashboard', i: 'grid', t: 'Dashboard', p: ['reports.view', 'attendance.view'], data: true },
  { k: 'daily', i: 'cal', t: 'Attendance', p: ['attendance.view'], data: true },
  { k: 'report', i: 'doc', t: 'Reports', p: ['reports.view'], data: true },
  { k: 'staff', i: 'users', t: 'Staff', p: ['staff.view'], data: true },
  { k: 'settings', i: 'gear', t: 'Settings', p: ['settings.edit'], data: true },
  { k: 'profile', i: 'user', t: 'My profile', p: null },
];
export const ctx = { data: null, month: null, me: null };
export const getUser = () => { try { return JSON.parse(localStorage.getItem('user') || '{}'); } catch { return {}; } };
export const can = (p) => !p || [].concat(p).some((x) => (getUser().perms || []).includes(x));
export async function reload() { ctx.data = await api('/report/year'); return ctx.data; }
const allowed = () => NAV.filter((n) => can(n.p));
const home = () => allowed()[0]?.k || 'profile';
let shell = false, seq = 0;

function signOut() {
  setToken(null); localStorage.removeItem('user'); ctx.data = null; ctx.me = null; shell = false; location.hash = '#/login'; location.reload();
}
const greeting = () => { const h = new Date().getHours(); return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'; };

function renderShell() {
  const u = getUser(), first = esc((u.name || 'there').split(' ')[0]), links = allowed();
  const navHtml = links.map((n) => `<a href="#/${n.k}" data-k="${n.k}">${icon(n.i)}<span>${n.t}</span></a>`).join('');
  document.getElementById('app').innerHTML = `<div class="app">
   <aside class="side"><div class="logo"><img src="/assets/logo.svg" alt=""><div><b>Sanskruti</b><small>Staff attendance</small></div></div>
     <nav class="nav" aria-label="Main">${navHtml}</nav>
     <a class="me" href="#/profile">${avatar(u.name || 'User', 38, u.avatar_url)}<span><b>${esc(u.name || '')}</b><small>${esc((u.role || '').replace('_', ' '))}</small></span></a></aside>
   <div class="main-col">
    <header class="top"><div class="hello">${avatar(u.name || 'User', 38, u.avatar_url)}<b class="wave-name">${greeting()}, ${first} <span class="wave" aria-hidden="true">👋</span></b></div>
      <div class="pill" id="pill"></div>
      <div class="tools"><div class="pop"><button class="icon-btn" id="bell" aria-label="Notifications" aria-haspopup="true">${icon('bell')}<span class="dot" id="dot" hidden></span></button><div class="menu" id="bellMenu" hidden></div></div>
        <div class="pop"><button class="icon-btn" id="acct" aria-label="Account menu" aria-haspopup="true" style="padding:0;overflow:hidden">${avatar(u.name || 'User', 40, u.avatar_url)}</button><div class="menu" id="acctMenu" hidden style="width:min(260px,92vw)"></div></div></div></header>
    <main id="main" tabindex="-1"></main></div></div>
   <nav class="tabbar" aria-label="Main">${(links.length > 5 ? links.filter((n) => n.k !== 'settings') : links).slice(0, 5).map((n) => `<a href="#/${n.k}" data-k="${n.k}">${icon(n.i)}<span>${n.t.replace('My profile', 'Profile').replace('Attendance', 'Mark')}</span></a>`).join('')}</nav>`;
  shell = true; wireMenus();
}

function wireMenus() {
  const bell = document.getElementById('bell'), bm = document.getElementById('bellMenu'), ac = document.getElementById('acct'), am = document.getElementById('acctMenu');
  const closeAll = () => { bm.hidden = true; am.hidden = true; };
  document.addEventListener('click', (e) => { if (!e.target.closest('.pop')) closeAll(); });
  document.addEventListener('keydown', (e) => e.key === 'Escape' && closeAll());
  bell.onclick = async () => { const open = bm.hidden; closeAll(); bm.hidden = !open; if (!open) return;
    bm.innerHTML = '<div class="empty">Loading…</div>';
    try { const list = await api('/notifications');
      bm.innerHTML = list.length ? `<div class="row" style="padding:6px 12px"><b>Notifications</b><span class="spacer"></span><button id="readAll" style="width:auto;padding:6px 10px;font-weight:600">Mark all read</button></div>` +
        list.map((n) => `<a href="${esc(n.link || '#/profile')}" style="align-items:flex-start;${n.read ? 'opacity:.6' : ''}"><span style="flex:1"><b style="font-size:14px">${esc(n.title)}</b><span class="muted" style="display:block">${esc(n.body || '')}</span><span class="muted">${timeAgo(n.created_at)}</span></span>${n.read ? '' : '<span class="badge lime">New</span>'}</a>`).join('')
        : '<div class="empty"><b>You are all caught up</b>Leave decisions and reminders will show up here.</div>';
      document.getElementById('readAll')?.addEventListener('click', async () => { await api('/notifications/read-all', 'PUT'); setDot(0); bm.hidden = true; });
    } catch (x) { bm.innerHTML = `<div class="empty"><b>Could not load notifications</b>${esc(x.message)}</div>`; } };
  ac.onclick = () => { const open = am.hidden; closeAll(); am.hidden = !open; if (!open) return; const t = getTheme();
    am.innerHTML = `<a href="#/profile">${icon('user', 18)} My profile</a>${can('settings.edit') ? `<a href="#/settings">${icon('gear', 18)} Settings</a>` : ''}<button id="thm">${icon(document.documentElement.dataset.theme === 'dark' ? 'sun' : 'moon', 18)} ${document.documentElement.dataset.theme === 'dark' ? 'Light' : 'Dark'} mode</button>
      ${isInstalled() ? '' : `<button class="install ${pwa.prompt ? 'show' : ''}" id="inst">${icon('phone', 18)} Install app</button>`}<button id="so" style="color:var(--red)">${icon('out', 18)} Sign out</button>`;
    am.querySelector('#thm').onclick = () => { setTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'); am.hidden = true; };
    am.querySelector('#inst')?.addEventListener('click', async () => { pwa.prompt.prompt(); pwa.prompt = null; am.hidden = true; });
    am.querySelector('#so').onclick = signOut; };
}
const setDot = (n) => { const d = document.getElementById('dot'); if (d) { d.hidden = !n; d.textContent = n > 9 ? '9+' : n; } };

function fail(el, e, retry) {
  el.innerHTML = `<div class="card" style="max-width:520px;margin:30px auto;text-align:center;display:grid;gap:10px"><h3>${e.status === 403 ? 'This page is not available for your account' : 'This page could not load'}</h3>
   <p class="muted">${esc(e.message)}</p>${e.status === 403 ? '<p class="muted">Ask the school admin to give you access if you need it.</p>' : ''}<div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap">${e.status === 403 ? '' : '<button class="btn" id="retry">Try again</button>'}<a class="btn ghost" href="#/profile">Go to my profile</a></div></div>`;
  el.querySelector('#retry')?.addEventListener('click', retry);
}

async function route() {
  const my = ++seq, app = document.getElementById('app');
  let page = (location.hash.slice(2) || '').split('?')[0];
  if (!hasToken() || page === 'login') { shell = false; const m = await import('./pages/login.js'); return m.default(app); }
  if (!shell) renderShell();
  if (!ctx.me) { try { ctx.me = await api('/me'); localStorage.setItem('user', JSON.stringify(ctx.me.user)); setDot(ctx.me.unread || 0); } catch (e) { if (my !== seq) return; } }
  if (!page || !allowed().some((n) => n.k === page)) { if (page && NAV.some((n) => n.k === page)) { /* known page, not allowed */ } else { location.replace('#/' + home()); return; } }
  const nav = NAV.find((n) => n.k === page), main = document.getElementById('main');
  document.querySelectorAll('[data-k]').forEach((a) => { a.classList.toggle('on', a.dataset.k === page); a.setAttribute('aria-current', a.dataset.k === page ? 'page' : 'false'); });
  document.getElementById('pill').innerHTML = '';
  document.title = `${nav.t} · Sanskruti Attendance`;
  if (!can(nav.p)) return fail(main, Object.assign(new Error('You do not have the right to open this page.'), { status: 403 }));
  main.innerHTML = '<div class="grid"><div class="skel s3"></div><div class="skel s3"></div><div class="skel s3"></div><div class="skel s3"></div><div class="skel s12" style="min-height:240px"></div></div>';
  const go = async () => {
    try {
      if (nav.data && !ctx.data) await reload();
      const mod = await import(`./pages/${page}.js`); if (my !== seq) return;
      main.innerHTML = ''; await mod.default(main, ctx); countUp(main); main.focus({ preventScroll: true }); scrollTo(0, 0);
    } catch (e) { if (my === seq) fail(main, e, go); }
  };
  await go();
}
addEventListener('hashchange', route);
matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', () => getTheme() === 'auto' && applyTheme());
if ('serviceWorker' in navigator) addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));
route();
