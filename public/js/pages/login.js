// Split-screen sign-in. Left: school panel with photos (drop files into /assets/photos/1.jpg, 2.jpg, 3.jpg). Right: the form.
import { api, setToken } from '../api.js';
import { esc, applyTheme } from '../ui.js';
import { avatar } from '../avatar.js';

const HEADER = 'https://sanskrutischools.org/wp-content/uploads/2024/04/sanskruti-school-header.png';
function greeting() { const h = new Date().getHours(); return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'; }

export default async function (app) {
  applyTheme();
  const h = new URLSearchParams(location.hash.split('?')[1] || '');
  if (h.get('token')) { // returned from Google sign-in
    setToken(h.get('token'));
    try { const me = await api('/me'); localStorage.setItem('user', JSON.stringify(me.user)); } catch {}
    history.replaceState(null, '', '/#/dashboard'); return location.reload();
  }
  let st;
  try { st = await api('/auth/status'); } catch (e) {
    app.innerHTML = `<div class="err-page"><div class="card"><h3>We could not reach the server</h3><p class="muted">${esc(e.message)}</p><button class="btn" id="again">Try again</button></div></div>`;
    document.getElementById('again').onclick = () => location.reload(); return;
  }
  const { needsSetup, google } = st;
  const note = h.get('error') ? `<div class="notice" role="alert" style="background:var(--c-AA-bg);color:var(--c-AA)">${esc(h.get('error'))}</div>`
    : h.get('pending') ? '<div class="notice" role="status">Access requested. An admin will approve your account, then you can sign in.</div>' : '';
  const eye = (id) => `<div class="pw"><input id="${id}" name="${id}" type="password" placeholder="Password" autocomplete="${needsSetup ? 'new-password' : 'current-password'}" required><button type="button" data-eye="${id}" aria-label="Show password">Show</button></div>`;
  app.innerHTML = `<div class="auth">
    <section class="art" aria-label="Sanskruti – An English Medium School">
      <img class="hd" src="/assets/header.png" alt="Sanskruti – An English Medium School" onerror="if(!this.dataset.r){this.dataset.r=1;this.src='${HEADER}'}else{this.outerHTML='<div style=&quot;font-size:26px;font-weight:700&quot;>Sanskruti<br><small style=&quot;font-weight:400;font-size:15px;color:#c3c6ee&quot;>An English Medium School</small></div>'}">
      <div><h2>Every day on record, every teacher counted.</h2><p>Attendance, leave and monthly records for the whole staff, in one place.</p>
        <div class="photos" id="photos" aria-hidden="true" hidden></div></div>
      <small style="color:#9a9ec4">© ${new Date().getFullYear()} Sanskruti – An English Medium School</small>
    </section>
    <section class="form-side"><form id="f" novalidate>
      <div class="greet"><div class="face">${avatar('Sanskruti welcome', 64)}<span class="hand" aria-hidden="true">👋</span></div>
        <div><h1>${needsSetup ? 'Set up the first admin' : greeting() + '!'}</h1><p class="muted">${needsSetup ? 'This account will manage everything.' : 'Sign in to the staff portal.'}</p></div></div>
      ${note}
      ${google && !needsSetup ? '<a class="btn ghost block" href="/api/auth/google/start">Continue with Google</a><p class="muted" style="text-align:center">or use your username</p>' : ''}
      ${needsSetup ? '<div class="field"><label for="name">Your name</label><input id="name" name="name" autocomplete="name"></div>' : ''}
      <div class="field"><label for="username">Username or email</label><input id="username" name="username" autocomplete="username" autocapitalize="none" spellcheck="false" required></div>
      <div class="field"><label for="password">Password</label>${eye('password')}${needsSetup ? '<span class="hint">At least 8 characters with letters and numbers.</span>' : ''}</div>
      <p id="err" role="alert" style="color:var(--red);font-size:14px;min-height:20px"></p>
      <button class="btn lime block" id="go" style="min-height:48px">${needsSetup ? 'Create account and sign in' : 'Sign in'}</button>
      <p class="muted" style="text-align:center">Forgot your password? Ask the school admin to reset it.</p>
    </form></section></div>`;
  // show school photos only for files that exist (/assets/photos/1.jpg, 2.jpg, 3.jpg)
  Promise.all([1, 2, 3].map((n) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(n); i.onerror = () => ok(0); i.src = `/assets/photos/${n}.jpg`; }))).then((r) => {
    const have = r.filter(Boolean), box = document.getElementById('photos'); if (!box) return;
    if (!have.length) { const names = ['Anita Sharma', 'Rahul Verma', 'Pooja Patel', 'Imran Khan', 'Neha Joshi', 'Amit Rao'];
      box.className = 'feat'; box.innerHTML = `<div class="stack">${names.map((n) => `<span>${avatar(n, 46)}</span>`).join('')}</div>
        <div class="chip-row"><span>Mark a whole day in a few taps</span><span>Leave requests and approvals</span><span>Monthly records, ready to download</span></div>`; box.hidden = false; return; }
    if (!have.length) return;
    box.innerHTML = have.map((n) => `<span style="background-image:url(/assets/photos/${n}.jpg)"></span>`).join(''); box.dataset.n = have.length; box.hidden = false; });
  const f = document.getElementById('f'), err = document.getElementById('err'), go = document.getElementById('go');
  f.querySelector('[data-eye]').onclick = (e) => { const i = f.querySelector('#password'), show = i.type === 'password'; i.type = show ? 'text' : 'password'; e.target.textContent = show ? 'Hide' : 'Show'; e.target.setAttribute('aria-label', show ? 'Hide password' : 'Show password'); };
  f.username.focus();
  f.onsubmit = async (e) => {
    e.preventDefault(); err.textContent = '';
    const d = Object.fromEntries(new FormData(f));
    if (!d.username?.trim() || !d.password) { err.textContent = 'Enter your username and password.'; return; }
    go.disabled = true; go.textContent = 'Signing in…';
    try {
      if (needsSetup) await api('/auth/setup', 'POST', d);
      const r = await api('/auth/login', 'POST', d);
      setToken(r.token); localStorage.setItem('user', JSON.stringify(r.user));
      location.hash = '#/'; location.reload();
    } catch (x) { err.textContent = x.message; go.disabled = false; go.textContent = needsSetup ? 'Create account and sign in' : 'Sign in'; f.password.select(); }
  };
}
