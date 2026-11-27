const { chromium } = require('playwright'); const B = process.env.E2E_BASE || 'http://localhost:8787', S = process.argv[2];
const api = async (p, m = 'GET', b, t) => { const r = await fetch(B + '/api' + p, { method: m, headers: { 'content-type': 'application/json', ...(t ? { authorization: 'Bearer ' + t } : {}) }, body: b ? JSON.stringify(b) : undefined }); return { s: r.status, j: await r.json().catch(() => ({})) }; };
(async () => {
  const adm = (await api('/auth/login', 'POST', { username: 'admin', password: 'Test@12345' })).j.token;
  const mk = (o) => api('/users', 'POST', o, adm);
  const staff = (await api('/staff', 'GET', null, adm)).j; console.log('staff', staff.length);
  await mk({ name: 'HR One', username: 'hr1', role: 'hr', password: 'Hrpass1234' }); await mk({ name: 'Prin One', username: 'prin1', role: 'principal', password: 'Prin1234x' });
  await mk({ name: 'Teach One', username: 'teach1', role: 'teacher', password: 'Teach1234x', staff_id: staff[0].id }); await mk({ name: 'Teach Free', username: 'teach2', role: 'teacher', password: 'Teach1234x' });
  const browser = await chromium.launch(); const results = [];
  async function run(user, pass, pages, vp = { width: 1280, height: 800 }, tag = 'd') {
    const ctx = await browser.newContext({ viewport: vp }); const pg = await ctx.newPage(); const errs = [];
    pg.on('pageerror', (e) => errs.push('PAGEERR ' + e.message)); pg.on('console', (m) => m.type() === 'error' && !/memojis|favicon|404/.test(m.text()) && errs.push('CONSOLE ' + m.text()));
    await pg.goto(B + '/#/login'); await pg.fill('input[autocomplete=username],input[name=username],#u', user).catch(async () => { await pg.locator('input').first().fill(user); });
    await pg.locator('input[type=password]').fill(pass); await pg.keyboard.press('Enter'); await pg.waitForSelector('#main', { timeout: 8000 });
    for (const h of pages) { await pg.goto(B + '/#/' + h); await pg.waitForTimeout(900); const txt = (await pg.locator('#main').innerText()).slice(0, 90).replace(/\n/g, ' | ');
      const sw = await pg.evaluate(() => document.documentElement.scrollWidth > innerWidth + 2); await pg.screenshot({ path: `${S}/shots/${tag}-${user}-${h.replace(/\W/g, '_')}.png` }); results.push(`${tag} ${user} #/${h} ${sw ? 'SIDEWAYS!' : ''} :: ${txt}`); }
    if (errs.length) results.push(`  ERRORS ${user}: ${[...new Set(errs)].slice(0, 5).join(' || ')}`); return { pg, ctx };
  }
  await run('admin', 'Test@12345', ['dashboard', 'daily', 'approvals', 'leaves', 'staff', `staff/${staff[0].id}`, 'report', 'settings']);
  await run('hr1', 'Hrpass1234', ['dashboard', 'daily', 'staff']);
  await run('prin1', 'Prin1234x', ['dashboard', 'approvals', 'daily']);
  await run('teach1', 'Teach1234x', ['dashboard', 'my-attendance', 'leaves', 'my-profile-data', 'staff']);
  await run('teach2', 'Teach1234x', ['dashboard', 'leaves', 'my-attendance']);
  await run('admin', 'Test@12345', ['dashboard', 'daily', 'staff', 'leaves'], { width: 390, height: 800 }, 'm');
  await run('teach1', 'Teach1234x', ['dashboard', 'leaves'], { width: 390, height: 800 }, 'm');
  console.log(results.join('\n')); await browser.close();
})();
