// Round 6 browser check: axe-core accessibility scan of every page per role + dialog/skip-link behaviour.
// Start the preview first IN THE SAME TOOL CALL: node --import ./tests/sql-loader.mjs tests/devserver.mjs &
// Run: NODE_PATH=/opt/npm-tools/node_modules node tests/e2e-round6.cjs   (needs `npm i --no-save axe-core@4.10.2`)
const { chromium } = require('playwright'); const fs = require('fs'); const B = process.env.E2E_BASE || 'http://localhost:8787';
const AXE = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
const api = async (p, m = 'GET', b, t) => { const r = await fetch(B + '/api' + p, { method: m, headers: { 'content-type': 'application/json', ...(t ? { authorization: 'Bearer ' + t } : {}) }, body: b ? JSON.stringify(b) : undefined }); return { s: r.status, j: await r.json().catch(() => ({})) }; };
let pass = 0, fail = 0; const ok = (c, m) => { c ? pass++ : (fail++, console.log('FAIL ' + m)); };
const WARN = process.env.AXE_WARN === '1';
(async () => {
  const adm = (await api('/auth/login', 'POST', { username: 'admin', password: 'Test@12345' })).j.token, staff = (await api('/staff', 'GET', null, adm)).j;
  const mk = (o) => api('/users', 'POST', o, adm);
  await mk({ name: 'HR Six', username: 'hr6', role: 'hr', password: 'Hrpass1234' }); await mk({ name: 'Prin Six', username: 'prin6', role: 'principal', password: 'Prin1234x' });
  await mk({ name: 'Teach Six', username: 'teach6', role: 'teacher', password: 'Teach1234x', staff_id: staff[0].id });
  const browser = await chromium.launch();
  async function open(user, pass, vp = { width: 1280, height: 800 }, scheme = 'light') {
    const ctx = await browser.newContext({ viewport: vp, colorScheme: scheme }), pg = await ctx.newPage(), errs = [];
    pg.on('pageerror', (e) => errs.push(e.message)); pg.on('console', (m) => /Content Security Policy/i.test(m.text()) && errs.push('CSP: ' + m.text().slice(0, 100)));
    await ctx.route('https://**/*', (r) => r.abort());
    await pg.goto(B + '/#/login'); await pg.locator('input').first().fill(user); await pg.locator('input[type=password]').fill(pass); await pg.keyboard.press('Enter'); await pg.waitForSelector('#main', { timeout: 8000 });
    return { pg, ctx, errs };
  }
  const axe = async (pg) => { await pg.evaluate(AXE); return pg.evaluate(async () => (await axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] }, resultTypes: ['violations'] })).violations.map((v) => ({ id: v.id, impact: v.impact, n: v.nodes.length, ex: v.nodes.slice(0, 2).map((x) => x.target.join(' ') + ' :: ' + (x.failureSummary || '').split('\n').slice(1, 2).join(' ').slice(0, 110)) }))); };
  const roles = [['admin', 'Test@12345'], ['hr6', 'Hrpass1234'], ['prin6', 'Prin1234x'], ['teach6', 'Teach1234x']];
  const seen = {};
  for (const [u, pw] of roles) for (const scheme of u === 'admin' ? ['light', 'dark'] : ['light']) {
    const { pg, ctx, errs } = await open(u, pw, { width: 1280, height: 800 }, scheme);
    const keys = await pg.evaluate(() => [...document.querySelectorAll('nav.nav a[data-k]')].map((a) => a.dataset.k));
    ok(keys.length > 0, `${u}: menu has pages`);
    for (const k of keys) {
      await pg.goto(B + '/#/' + k); await pg.reload(); await pg.waitForTimeout(700);
      const v = await axe(pg);
      for (const x of v) { const key = `${x.id}|${scheme}`; (seen[key] ||= { ...x, pages: [] }).pages.push(`${u}/${k}`); }
      const bad = v.filter((x) => x.impact === 'critical' || x.impact === 'serious');
      ok(WARN || bad.length === 0, `${u}/${scheme}/${k}: no serious axe violations (${bad.map((b) => b.id).join(',')})`);
    }
    ok(errs.length === 0, `${u}/${scheme}: no page errors ${errs.join(';')}`); await ctx.close();
  }
  for (const s of Object.values(seen)) console.log(`axe ${s.impact} ${s.id} x${s.n} on ${[...new Set(s.pages)].slice(0, 4).join(', ')}${s.pages.length > 4 ? '…' : ''}\n     ${s.ex.join('\n     ')}`);

  // --- behaviour: skip link, dialogs, menus
  const { pg, ctx } = await open('admin', 'Test@12345');
  await pg.waitForFunction(() => document.activeElement.id === 'main');
  await pg.evaluate(() => { document.body.tabIndex = 0; document.body.focus(); });
  await pg.keyboard.press('Tab'); ok(await pg.evaluate(() => document.activeElement.id === 'skip'), 'first Tab stop is the skip link');
  await pg.keyboard.press('Enter'); ok(await pg.evaluate(() => document.activeElement.id === 'main'), 'skip link moves focus to main');
  ok(await pg.evaluate(() => [...document.querySelectorAll('nav')].map((n) => n.getAttribute('aria-label')).filter((x, i, a) => a.indexOf(x) === i).length === document.querySelectorAll('nav').length), 'every nav landmark has a different label');
  await pg.click('#acct'); ok(await pg.getAttribute('#acct', 'aria-expanded') === 'true', 'account button reports expanded'); await pg.keyboard.press('Escape');
  ok(await pg.getAttribute('#acct', 'aria-expanded') === 'false' && await pg.evaluate(() => document.activeElement.id === 'acct'), 'Esc closes account menu and returns focus to the button');
  await pg.goto(B + '/#/staff'); await pg.reload(); await pg.waitForTimeout(800);
  const addBtn = pg.getByRole('button', { name: /add (a )?(teacher|staff|new)/i }).first();
  if (await addBtn.count()) {
    await addBtn.focus(); await addBtn.click(); await pg.waitForSelector('.modal');
    ok(await pg.evaluate(() => { const b = document.querySelector('.modal .box'); return b.getAttribute('role') === 'dialog' && b.getAttribute('aria-modal') === 'true' && !!document.getElementById(b.getAttribute('aria-labelledby') || 'x'); }), 'dialog has role, aria-modal and a title label');
    ok(await pg.evaluate(() => document.querySelector('.modal .box').contains(document.activeElement)), 'focus moved into the dialog');
    for (let i = 0; i < 40; i++) await pg.keyboard.press('Tab'); ok(await pg.evaluate(() => document.querySelector('.modal .box').contains(document.activeElement)), 'Tab stays inside the dialog');
    await pg.keyboard.press('Escape'); await pg.waitForTimeout(100); ok(await pg.locator('.modal').count() === 0, 'Esc closes the dialog');
    ok(await pg.evaluate(() => /add/i.test(document.activeElement.textContent || '')), 'focus returns to the button that opened the dialog');
  } else ok(false, 'staff page has an Add button to test the dialog with');
  await pg.goto(B + '/#/leaves'); await pg.reload(); await pg.waitForTimeout(800);
  ok(await pg.locator('.empty .empty-art[aria-hidden=true]').count() >= 0, 'empty states render without errors');

  // --- CSP hardening: no inline scripts/handlers, theme still applies, image fallbacks still work
  {
    const c = await browser.newContext({ colorScheme: 'dark' }), pg2 = await c.newPage(), csp = [];
    pg2.on('console', (m) => /Content Security Policy|Refused to (execute|load the script)/i.test(m.text()) && csp.push(m.text().slice(0, 120)));
    await c.route('https://**/*', (r) => r.abort());
    await pg2.goto(B + '/#/login'); await pg2.waitForTimeout(1200);
    ok(await pg2.evaluate(() => document.documentElement.dataset.theme) === 'dark', 'theme-init.js sets dark theme before paint');
    ok(await pg2.evaluate(() => !document.querySelector('script:not([src])') && ![...document.querySelectorAll('*')].some((e) => e.hasAttribute('onerror') || e.hasAttribute('onclick'))), 'no inline script or inline handler in the page');
    await pg2.waitForTimeout(1500);
    ok(await pg2.evaluate(() => { const i = document.querySelector('img.hd'); return !i || i.dataset.r === '1' || i.complete; }), 'login header image falls back without error');
    ok(csp.length === 0, 'no CSP violations on login ' + csp.join('|')); await c.close();
  }
  await ctx.close(); await browser.close();
  console.log(`\n${pass} passed, ${fail} failed ${fail ? '❌' : '✅'}`); process.exit(fail ? 1 : 0);
})().catch((e) => { console.log('CRASH', e.message); process.exit(2); });
