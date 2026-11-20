// App shell + router. To add a page: create js/pages/x.js (export default async function(el, ctx)) and add it to PAGES.
import { api, hasToken, setToken } from './api.js';
import { icon } from './icons.js';
import { avatar } from './avatar.js';
import { countUp } from './ui.js';
const PAGES = { dashboard: ['grid', 'Dashboard'], daily: ['cal', 'Mark attendance'], report: ['doc', 'Reports'], staff: ['users', 'Staff'], settings: ['gear', 'Settings'] };
const user = () => JSON.parse(localStorage.getItem('user') || '{}');
export const ctx = { data: null, month: null };
export async function reload() { ctx.data = await api('/report/year'); return ctx.data; }

async function route() {
  const page = (location.hash.slice(2) || 'dashboard').split('?')[0], app = document.getElementById('app');
  if (!hasToken() || page === 'login') { const m = await import('./pages/login.js'); return m.default(app); }
  if (!ctx.data) { try { await reload(); } catch (e) { app.innerHTML = `<div class="login"><div class="box"><h3>${e.message}</h3><p class="muted">Your account does not have access to this page yet. The personal portal for teachers arrives in the next update.</p><button class="btn" id="so">Sign out</button></div></div>`; document.getElementById('so').onclick = () => { setToken(null); location.hash = '#/login'; location.reload(); }; return; } }
  const logo = '<img src="/assets/logo.png" alt="" onerror="this.onerror=null;this.style.width=\'auto\';this.src=\'https://sanskrutischools.org/wp-content/uploads/2024/04/sanskruti-school-header.png\'">';
  app.innerHTML = `<div class="shell"><div class="topbar"><div class="brand">${logo}<span>Hey ${user().name?.split(' ')[0] || 'there'} 👋</span></div>
    <div class="pill" id="pill"></div><a class="btn ghost" id="out" title="Sign out" style="padding:10px">${icon('out', 18)}</a>${avatar(user().name || 'Admin', 40)}</div>
    <div class="body"><nav class="rail">${Object.entries(PAGES).map(([k, [i, t]]) => `<a href="#/${k}" title="${t}" class="${k === page ? 'on' : ''}">${icon(i)}</a>`).join('')}</nav><main id="main"></main></div></div>`;
  document.getElementById('out').onclick = () => { setToken(null); localStorage.removeItem('user'); ctx.data = null; location.hash = '#/login'; };
  const mod = await import(`./pages/${PAGES[page] ? page : 'dashboard'}.js`);
  await mod.default(document.getElementById('main'), ctx); countUp(document);
}
addEventListener('hashchange', route); route();
