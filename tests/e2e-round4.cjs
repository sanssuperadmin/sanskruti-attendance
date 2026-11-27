// Round 4 browser check. Needs the local preview running: node --import ./tests/sql-loader.mjs tests/devserver.mjs
// Run: node tests/e2e-round4.cjs /tmp   (screenshots go to <dir>/shots)
const { chromium } = require('playwright'); const B = process.env.E2E_BASE || 'http://localhost:8787', S = process.argv[2] || '/tmp';
const api = async (p, m = 'GET', b, t) => { const r = await fetch(B + '/api' + p, { method: m, headers: { 'content-type': 'application/json', ...(t ? { authorization: 'Bearer ' + t } : {}) }, body: b ? JSON.stringify(b) : undefined }); return { s: r.status, j: await r.json().catch(() => ({})) }; };
const out = []; const ok = (c, m) => out.push((c ? 'PASS ' : 'FAIL ') + m);
(async () => {
  const adm = (await api('/auth/login', 'POST', { username: 'admin', password: 'Test@12345' })).j.token;
  const mk = (o) => api('/users', 'POST', o, adm);
  const staff = (await api('/staff', 'GET', null, adm)).j;
  await mk({ name: 'HR Four', username: 'hr4', role: 'hr', password: 'Hrpass1234' });
  await mk({ name: 'Prin Four', username: 'prin4', role: 'principal', password: 'Prin1234x' });
  await mk({ name: 'Teach Four', username: 'teach4', role: 'teacher', password: 'Teach1234x', staff_id: staff[0].id });
  await mk({ name: 'Admin Two', username: 'adm2', role: 'admin', password: 'Admin1234x' });
  const browser = await chromium.launch();
  async function open(user, pass, vp = { width: 1280, height: 800 }) {
    const ctx = await browser.newContext({ viewport: vp }), pg = await ctx.newPage(), errs = [];
    pg.on('pageerror', (e) => errs.push('PAGEERR ' + e.message)); pg.on('console', (m) => m.type() === 'error' && !/memojis|favicon|400|404|403|422|423|409|ERR_NAME_NOT_RESOLVED/.test(m.text()) && errs.push('CONSOLE ' + m.text()));
    await pg.goto(B + '/#/login'); await pg.locator('input').first().fill(user); await pg.locator('input[type=password]').fill(pass); await pg.keyboard.press('Enter'); await pg.waitForSelector('#main', { timeout: 8000 }); return { pg, ctx, errs };
  }
  const go = async (pg, h, ms = 800) => { await pg.goto(B + '/#/' + h); await pg.reload(); await pg.waitForTimeout(ms); };
  const txt = (pg) => pg.locator('#main').innerText();
  const sideways = (pg) => pg.evaluate(() => document.documentElement.scrollWidth > innerWidth + 2);

  // ---- admin, desktop: every page loads
  let { pg, errs } = await open('admin', 'Test@12345');
  for (const h of ['admin-users', 'admin-access', 'calendar', 'month-close', 'penalties', 'settings']) { await go(pg, h); const t = await txt(pg); ok(!/could not load|not available for your account/i.test(t) && t.length > 40, `admin opens #/${h}`); ok(!(await sideways(pg)), `no sideways scroll #/${h}`); await pg.screenshot({ path: `${S}/shots/r4-admin-${h}.png` }); }
  ok(await pg.locator('.side .grp', { hasText: 'Admin' }).count() === 1, 'sidebar has an Admin section');

  // ---- Users: create via UI, then rights grant/remove takes effect immediately
  await go(pg, 'admin-users');
  await pg.click('#add'); await pg.fill('#nm', 'Rights Tester'); await pg.fill('#em', 'rights.tester@example.com'); await pg.fill('#un', 'rt1'); await pg.selectOption('#rl', 'teacher'); await pg.fill('#pw', 'Rtest12345'); await pg.click('#ok'); await pg.waitForTimeout(900);
  ok((await txt(pg)).includes('Rights Tester'), 'created user appears in list');
  const rt = (await api('/auth/login', 'POST', { username: 'rt1', password: 'Rtest12345' })).j.token; ok((await api('/staff', 'GET', null, rt)).s === 403, 'new teacher cannot list staff (default)');
  await pg.locator('.list-row', { hasText: 'Rights Tester' }).locator('[data-act=rights]').click(); await pg.waitForTimeout(300);
  await pg.locator('.prow[data-p="staff.view"] button.g').click(); await pg.click('#sv'); await pg.waitForTimeout(900);
  ok((await api('/staff', 'GET', null, rt)).s === 200, 'granting staff.view takes effect immediately');
  await pg.locator('.list-row', { hasText: 'Rights Tester' }).locator('[data-act=rights]').click(); await pg.waitForTimeout(300);
  await pg.locator('.prow[data-p="staff.view"] button.d').click(); await pg.click('#sv'); await pg.waitForTimeout(900);
  ok((await api('/staff', 'GET', null, rt)).s === 403, 'removing the override takes effect immediately');
  // denied
  await pg.locator('.list-row', { hasText: 'Rights Tester' }).locator('[data-act=rights]').click(); await pg.waitForTimeout(300);
  await pg.locator('.prow[data-p="leave.apply"] button.x').click(); await pg.click('#sv'); await pg.waitForTimeout(900); ok((await api('/leaves', 'GET', null, rt)).s === 403, 'denying leave.apply removes it');
  // disable + sign out everywhere
  await pg.locator('.list-row', { hasText: 'Rights Tester' }).locator('[data-act=edit]').click(); await pg.waitForTimeout(300); await pg.selectOption('#st', 'disabled'); await pg.click('#ok'); await pg.waitForTimeout(400); await pg.click('[data-y]'); await pg.waitForTimeout(900);
  ok((await api('/staff', 'GET', null, rt)).s === 401 || (await api('/me', 'GET', null, rt)).s === 401, 'disabled user is signed out');
  ok(!errs.length, 'no browser errors (admin users)' + (errs.length ? ' ' + errs.join('|') : ''));

  // ---- Settings: change, invalid, revert
  await go(pg, 'settings'); await pg.fill('[data-k=bl_per_deduction]', '4'); await pg.click('#sv'); await pg.waitForTimeout(300); await pg.click('[data-y]'); await pg.waitForTimeout(900);
  ok((await api('/settings', 'GET', null, adm)).j.settings.find((s) => s.key === 'bl_per_deduction').value === '4', 'settings value saved');
  await pg.fill('[data-k=bl_per_deduction]', '0'); await pg.click('#sv'); await pg.waitForTimeout(300); await pg.click('[data-y]'); await pg.waitForTimeout(700);
  ok(/Invalid value for bl_per_deduction/.test(await pg.locator('[data-e=bl_per_deduction]').innerText()), 'server validation message shown inline'); await pg.screenshot({ path: `${S}/shots/r4-settings-error.png` });
  await api('/settings', 'PUT', { bl_per_deduction: '3' }, adm);

  // ---- Calendar: add and remove a holiday
  await go(pg, 'calendar'); await pg.locator('[data-d]').nth(14).click(); await pg.fill('#oc', 'Test Holiday'); await pg.click('#ok'); await pg.waitForTimeout(900);
  const hols = async () => (await api('/holidays', 'GET', null, adm)).j; ok((await hols()).some((h) => h.occasion === 'Test Holiday'), 'holiday added from calendar');
  await pg.locator('.dcell.hol', { hasText: 'Test Holiday' }).click(); await pg.click('#rh'); await pg.waitForTimeout(300); await pg.click('[data-y]'); await pg.waitForTimeout(900); ok(!(await hols()).some((h) => h.occasion === 'Test Holiday'), 'holiday removed');
  await api('/restricted-days', 'POST', { date: new Date().toISOString().slice(0, 7) + '-20', kind: 'PTM', reason: 'PTM test' }, adm); await go(pg, 'calendar'); ok(await pg.locator('.dcell.res').count() >= 1, 'restricted day shown'); await pg.screenshot({ path: `${S}/shots/r4-calendar.png` });
  await api('/restricted-days/' + new Date().toISOString().slice(0, 7) + '-20', 'DELETE', null, adm);

  // ---- Month close: close and reopen a month that has data
  const yr = (await api('/report/year', 'GET', null, adm)).j, withData = yr.months.filter((m) => Object.values(yr.rows[m.key]).some(Boolean)).map((m) => m.key); const mk1 = withData[withData.length - 1];
  await go(pg, 'month-close'); const row = pg.locator(`[data-m="${mk1}"]`);
  await row.locator('[data-a=close]').click(); await pg.waitForTimeout(300); await pg.screenshot({ path: `${S}/shots/r4-close-confirm.png` }); await pg.click('[data-y]'); await pg.waitForTimeout(1000);
  ok((await row.innerText()).includes('Closed'), 'month shows Closed after closing'); await pg.screenshot({ path: `${S}/shots/r4-month-closed.png` });
  await row.locator('[data-a=reopen]').click(); await pg.waitForTimeout(300); await pg.click('[data-y]'); await pg.waitForTimeout(1000); ok(!(await row.innerText()).includes('Closed'), 'month reopened');
  // reopen-later-first message
  if (withData.length >= 2) { await api(`/months/${withData[withData.length - 2]}/close`, 'POST', null, adm); await api(`/months/${mk1}/close`, 'POST', null, adm); await go(pg, 'month-close'); await pg.locator(`[data-m="${withData[withData.length - 2]}"] [data-a=reopen]`).click(); await pg.waitForTimeout(300); await pg.click('[data-y]'); await pg.waitForTimeout(900);
    ok(/later closed months first/i.test(await pg.locator('#er').innerText()), 'reopen-later-first message shown'); await api(`/months/${mk1}/reopen`, 'POST', null, adm); await api(`/months/${withData[withData.length - 2]}/reopen`, 'POST', null, adm); }

  // ---- Penalties: switched off state, then on, bulk apply, cancel
  await go(pg, 'penalties'); ok(/switched off in Settings/.test(await txt(pg)), 'penalties shows switched-off state'); await pg.screenshot({ path: `${S}/shots/r4-penalties-off.png` });
  await api('/settings', 'PUT', { uniform_penalty_enabled: '1' }, adm); await go(pg, 'penalties'); ok(!/switched off/.test(await txt(pg)), 'switched-off notice gone when enabled');
  await pg.click('#sa'); ok(/\d+ selected/.test(await pg.locator('#sc').innerText()) && !/^0 /.test(await pg.locator('#sc').innerText()), 'select all works'); await pg.click('#sn');
  await pg.locator('.pickrow input').nth(0).check(); await pg.locator('.pickrow input').nth(1).check(); await pg.click('#ap'); await pg.waitForTimeout(300); await pg.click('[data-y]'); await pg.waitForTimeout(1000);
  const n0 = await pg.locator('#ls [data-id]').count(); ok(n0 === 2, 'two penalties listed after bulk apply (' + n0 + ')'); await pg.screenshot({ path: `${S}/shots/r4-penalties.png` });
  await pg.locator('#ls [data-c]').first().click(); await pg.waitForTimeout(300); await pg.click('[data-y]'); await pg.waitForTimeout(900); ok(await pg.locator('#ls .badge', { hasText: 'Cancelled' }).count() === 1, 'penalty cancelled');
  await api('/settings', 'PUT', { uniform_penalty_enabled: '0' }, adm);

  // ---- Access requests page: inject a pending request through SQL-free route? use domain add / invalid
  await go(pg, 'admin-access'); await pg.fill('#dm', 'gmail.com'); await pg.click('#da'); await pg.waitForTimeout(700); ok(/Public email domains/.test(await pg.locator('#de').innerText()), 'public domain refused with server message');
  await pg.fill('#dm', 'sanskruti.example.org'); await pg.click('#da'); await pg.waitForTimeout(800); ok((await txt(pg)).includes('sanskruti.example.org'), 'domain added');
  await pg.locator('[data-rm="sanskruti.example.org"]').click(); await pg.waitForTimeout(300); await pg.click('[data-y]'); await pg.waitForTimeout(800); ok(!(await txt(pg)).includes('sanskruti.example.org'), 'domain removed');
  await pg.click('#tg'); await pg.waitForTimeout(300); await pg.screenshot({ path: `${S}/shots/r4-domain-rule.png` }); await pg.click('[data-y]'); await pg.waitForTimeout(800); ok(/Switched ON/.test(await txt(pg)), 'domain rule turned on'); await pg.click('#tg'); await pg.waitForTimeout(300); await pg.click('[data-y]'); await pg.waitForTimeout(800); ok(/Switched OFF/.test(await txt(pg)), 'domain rule turned off');
  ok(!errs.length, 'no browser errors (admin all)' + (errs.length ? ' ' + errs.slice(0, 3).join('|') : ''));

  // ---- admin 2 (rank admin): cannot grant what it lacks / cannot touch Super Admin via API
  const a2 = (await api('/auth/login', 'POST', { username: 'adm2', password: 'Admin1234x' })).j.token; const users = (await api('/users', 'GET', null, adm)).j, saU = users.find((u) => u.role === 'super_admin');
  ok((await api(`/users/${saU.id}`, 'PUT', { status: 'disabled' }, a2)).s === 403, 'admin cannot edit Super Admin (server)');

  // ---- Admin Two (rank admin) in the browser: cannot edit the Super Admin
  { const o = await open('adm2', 'Admin1234x'); await go(o.pg, 'admin-users');
    const saRow = o.pg.locator('.list-row', { has: o.pg.locator('.badge', { hasText: 'Super Admin' }) }).first();
    await saRow.locator('[data-act=edit]').click(); await o.pg.waitForTimeout(300);
    ok((await o.pg.locator('#ok').count()) === 0 && (await o.pg.locator('.modal').innerText()).includes('cannot be changed'), 'Super Admin edit form is read-only for an Admin'); await o.pg.screenshot({ path: `${S}/shots/r4-superadmin-readonly.png` }); await o.pg.click('[data-x]');
    await saRow.locator('[data-act=rights]').click(); await o.pg.waitForTimeout(300); ok((await o.pg.locator('.tri button:not([disabled])').count()) === 0, 'Super Admin rights switches are all disabled'); await o.pg.click('[data-x]');
    const peer = o.pg.locator('.list-row', { hasText: 'HR Four' }).first(); await peer.locator('[data-act=rights]').click(); await o.pg.waitForTimeout(300); ok((await o.pg.locator('.tri button:not([disabled])').count()) > 0, 'Admin can change rights of a lower-rank user'); await o.pg.screenshot({ path: `${S}/shots/r4-rights.png` }); await o.pg.click('[data-x]');
    await o.pg.locator('.list-row', { hasText: 'Admin Two' }).locator('[data-act=rights]').click(); await o.pg.waitForTimeout(300); ok((await o.pg.locator('.tri button:not([disabled])').count()) === 0, 'nobody can change their own rights'); await o.ctx.close(); }

  // ---- HR: cannot see Users page; sees calendar, month close, penalties
  ({ pg, errs } = await open('hr4', 'Hrpass1234'));
  const nav = await pg.locator('.side nav a').allInnerTexts(); ok(!nav.some((t) => /Users/.test(t)), 'HR sidebar has no Users & rights'); ok(['Calendar', 'Month close', 'Penalties'].every((x) => nav.some((t) => t.includes(x))), 'HR sidebar has Calendar, Month close, Penalties'); ok(!nav.some((t) => /Settings|Access/.test(t)), 'HR has no Settings / Access requests');
  await go(pg, 'admin-users'); ok(/not available for your account|do not have the right/i.test(await txt(pg)), 'HR opening #/admin-users sees a clear refusal'); await pg.screenshot({ path: `${S}/shots/r4-hr-users-refused.png` });
  for (const h of ['calendar', 'month-close', 'penalties']) { await go(pg, h); ok(!/could not load|not available/i.test(await txt(pg)), `HR opens #/${h}`); }
  ok(!errs.length, 'no browser errors (HR)' + (errs.length ? ' ' + errs.slice(0, 3).join('|') : ''));
  // ---- principal & teacher: none of the admin pages
  for (const [u, p] of [['prin4', 'Prin1234x'], ['teach4', 'Teach1234x']]) { ({ pg } = await open(u, p)); const nv = await pg.locator('.side nav a').allInnerTexts(); ok(!nv.some((t) => /Users|Calendar|Month close|Penalties|Settings|Access/.test(t)), `${u} sees no Admin pages`); await go(pg, 'settings'); ok(/not available|do not have the right/i.test(await txt(pg)), `${u} refused on #/settings`); }

  // ---- Reports redesign
  { const o = await open('admin', 'Test@12345'); await go(o.pg, 'report'); let t = await txt(o.pg); ok(/Teachers/.test(t) && /Blue Late/.test(t), 'reports month view shows summary cards'); await o.pg.screenshot({ path: `${S}/shots/r4-report-month.png` });
    const n0 = await o.pg.locator('tbody tr').count(); await o.pg.fill('#q', 'zzzzqq'); await o.pg.waitForTimeout(200); ok(/No teachers match/.test(await txt(o.pg)), 'reports search with no match shows empty state'); await o.pg.fill('#q', ''); await o.pg.waitForTimeout(200); ok((await o.pg.locator('tbody tr').count()) === n0, 'clearing search restores rows');
    await o.pg.click('[data-t=year]'); await o.pg.waitForTimeout(900); ok(/Months recorded/.test(await txt(o.pg)), 'year summary loads'); await o.pg.screenshot({ path: `${S}/shots/r4-report-year.png` });
    const dl = o.pg.waitForEvent('download', { timeout: 5000 }); await o.pg.click('#ex'); ok(!!(await dl).suggestedFilename().endsWith('.csv'), 'CSV download works'); ok(!o.errs.length, 'no browser errors (reports)' + o.errs.join('|')); await o.ctx.close(); }
  { const o = await open('prin4', 'Prin1234x'); await go(o.pg, 'report'); ok((await o.pg.locator('#ex').count()) === 0, 'principal (no reports.export) has no CSV/Print buttons'); ok(!/could not load/i.test(await txt(o.pg)), 'principal can read reports'); await o.ctx.close(); }

  // ---- phone width
  ({ pg, errs } = await open('admin', 'Test@12345', { width: 390, height: 800 }));
  for (const h of ['admin-users', 'admin-access', 'calendar', 'month-close', 'penalties', 'settings']) { await go(pg, h); ok(!(await sideways(pg)), `phone: no sideways scroll #/${h}`); await pg.screenshot({ path: `${S}/shots/r4-phone-${h}.png` }); }
  await go(pg, 'admin-users'); await pg.locator('[data-act=rights]').first().click(); await pg.waitForTimeout(300); ok(!(await sideways(pg)), 'phone: rights editor no sideways scroll'); await pg.screenshot({ path: `${S}/shots/r4-phone-rights.png` });
  ok(!errs.length, 'no browser errors (phone)' + (errs.length ? ' ' + errs.slice(0, 3).join('|') : ''));
  console.log(out.join('\n')); console.log(out.filter((l) => l.startsWith('FAIL')).length + ' failed'); await browser.close();
})().catch((e) => { console.log(out.join('\n')); console.error('SCRIPT ERROR', e.message.split('\n').slice(0, 6).join('\n')); process.exit(1); });
