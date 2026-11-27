// Round 5 browser check (real Chromium, real Worker, your 112 teachers). Start the preview first (fresh each run):
//   node --import ./tests/sql-loader.mjs tests/devserver.mjs
// Run: NODE_PATH=<playwright> EXCELJS_FILE=<path to exceljs.min.js> node tests/e2e-round5.cjs /tmp
const { chromium } = require('playwright'); const fs = require('fs'); const B = process.env.E2E_BASE || 'http://localhost:8787', S = process.argv[2] || '/tmp';
const XL = process.env.EXCELJS_FILE || '/tmp/xl/node_modules/exceljs/dist/exceljs.min.js'; fs.mkdirSync(S + '/shots', { recursive: true });
const api = async (p, m = 'GET', b, t) => { const r = await fetch(B + '/api' + p, { method: m, headers: { 'content-type': 'application/json', ...(t ? { authorization: 'Bearer ' + t } : {}) }, body: b ? JSON.stringify(b) : undefined }); return { s: r.status, j: await r.json().catch(() => ({})) }; };
const sql = (q, params = []) => fetch(B + '/__test/sql', { method: 'POST', body: JSON.stringify({ sql: q, params }) });
const out = []; const ok = (c, m) => { out.push((c ? 'PASS ' : 'FAIL ') + m); if (!c) console.log('FAIL ' + m); };
(async () => {
  const adm = (await api('/auth/login', 'POST', { username: 'admin', password: 'Test@12345' })).j.token, mk = (o) => api('/users', 'POST', o, adm), staff = (await api('/staff', 'GET', null, adm)).j;
  await mk({ name: 'HR Five', username: 'hr5', role: 'hr', password: 'Hrpass1234' }); await mk({ name: 'Prin Five', username: 'prin5', role: 'principal', password: 'Prin1234x' });
  await mk({ name: 'Teach Five', username: 'teach5', role: 'teacher', password: 'Teach1234x', staff_id: staff[0].id }); await mk({ name: 'Admin Five', username: 'adm5', role: 'admin', password: 'Admin1234x' });
  // data: marks in November, one long-service leaver, one early leaver, a pending access request
  for (let i = 0; i < 6; i++) await api('/attendance', 'PUT', { staff_id: staff[i].id, date: `2026-11-${String(3 + i).padStart(2, '0')}`, code: ['P', 'L', 'HD', 'BL', 'AA', 'P'][i] }, adm);
  const mkS = async (name, doj) => (await api('/staff', 'POST', { name, designation: 'TGT', gender: 'F', doj }, adm)).j.id, ex = (id, d) => api(`/staff/${id}/exit`, 'POST', { exit_date: d, reason: 'Moved', checklist: { handover: true, assets_returned: true, formalities: true } }, adm);
  const long = await mkS('Longservice Leaver', '2024-01-10'); await ex(long, '2026-03-31'); const early = await mkS('Early Leaver', '2026-04-01'); await ex(early, '2026-05-15');
  await sql("INSERT INTO access_requests (email,name) VALUES ('anita.sharma@school.test','Anita Sharma'),('owner@example.com','Same Email'),('vikram@school.test','Vikram Rao')");
  const browser = await chromium.launch();
  async function open(user, pass, vp = { width: 1280, height: 800 }, extra = {}) {
    const ctx = await browser.newContext({ viewport: vp, acceptDownloads: true, ...extra }), pg = await ctx.newPage(), errs = [];
    pg.on('pageerror', (e) => errs.push('PAGEERR ' + e.message)); pg.on('console', (m) => m.type() === 'error' && !/memojis|favicon|400|404|403|409|422|423|500|ERR_NAME_NOT_RESOLVED|ERR_FAILED|ERR_BLOCKED|sanskrutischools/.test(m.text()) && errs.push('CONSOLE ' + m.text()));
    await ctx.route('https://cdn.jsdelivr.net/npm/exceljs@4.4.0/dist/exceljs.min.js', (r) => (extra.blockCdn ? r.abort() : r.fulfill({ path: XL, contentType: 'application/javascript' })));
    await ctx.route('https://sanskrutischools.org/**', (r) => r.abort());
    await pg.goto(B + '/#/login'); await pg.locator('input').first().fill(user); await pg.locator('input[type=password]').fill(pass); await pg.keyboard.press('Enter'); await pg.waitForSelector('#main', { timeout: 8000 }); return { pg, ctx, errs };
  }
  const go = async (pg, h, ms = 900) => { await pg.goto(B + '/#/' + h); await pg.reload(); await pg.waitForTimeout(ms); };
  const txt = (pg) => pg.locator('#main').innerText(), side = (pg) => pg.locator('nav.nav').innerText(), sideways = (pg) => pg.evaluate(() => document.documentElement.scrollWidth > innerWidth + 2);
  const shot = (pg, n) => pg.screenshot({ path: `${S}/shots/${n}.png` });

  // ================= admin, desktop
  let { pg, ctx, errs } = await open('admin', 'Test@12345'); await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: B });
  const nav = await side(pg); ok(['Certificates', 'New session', 'Health', 'Errors', 'Audit log', 'Backup'].every((x) => nav.includes(x)), 'admin sees all six new Admin menu items');
  for (const h of ['health', 'errors', 'audit', 'backup', 'session', 'certificates', 'report', 'profile']) { await go(pg, h); const t = await txt(pg); ok(t.length > 40 && !/could not load|not available for your account/i.test(t), `admin: ${h} loads`); ok(!(await sideways(pg)), `admin: ${h} no sideways scroll`); }

  // --- Round 4 leftover: access requests, real clicks
  await go(pg, 'admin-access'); let t = await txt(pg); ok(/Anita Sharma/.test(t) && /Vikram Rao/.test(t), 'access: pending requests listed');
  await pg.locator('.list-row', { hasText: 'Anita Sharma' }).getByRole('button', { name: /Approve/ }).click(); await pg.waitForSelector('#rl'); await pg.selectOption('#rl', 'hr'); await pg.selectOption('#sf', { index: 1 }); await shot(pg, 'access-approve-dialog'); await pg.click('#ok'); await pg.waitForTimeout(900);
  t = await txt(pg); ok(/Approved/.test(t) && !/Anita Sharma[\s\S]{0,80}Approve\b/.test(t.split('Earlier decisions')[0]), 'access: Approve works and the person moves to earlier decisions');
  const us = (await api('/users', 'GET', null, adm)).j.find((u) => u.email === 'anita.sharma@school.test'); ok(us && us.role === 'hr' && us.staff_id === staff[0].id, 'access: new HR user exists with the chosen staff link');
  await pg.locator('.list-row', { hasText: 'Same Email' }).getByRole('button', { name: /Approve/ }).click(); await pg.waitForSelector('#rl'); await pg.click('#ok'); await pg.waitForTimeout(700);
  ok(/already has an account/.test(await pg.locator('#er').innerText()), 'access: duplicate email shows a plain message inside the dialog'); await pg.click('[data-x]');
  await pg.locator('.list-row', { hasText: 'Vikram Rao' }).getByRole('button', { name: 'Reject' }).click(); await pg.waitForTimeout(300); await pg.getByRole('button', { name: 'Reject' }).last().click(); await pg.waitForTimeout(900);
  ok(/Rejected/.test(await txt(pg)), 'access: Reject works'); ok((await api('/access-requests', 'GET', null, adm)).j.find((r) => r.email === 'vikram@school.test').status === 'rejected', 'access: rejection saved on the server');

  // --- Profile
  await go(pg, 'profile'); t = await txt(pg); ok(/Super Admin/.test(t) && /Sign-in method\s*\n?\s*Password/.test(t) && /Last sign-in/.test(t) && /What you can do/.test(t) && /What you cannot do/.test(t), 'profile: role, sign-in method, last sign-in, rights in plain words'); await shot(pg, 'profile-admin');
  ok(/Mark and correct attendance/.test(t) && !/attendance\.mark/.test(t), 'profile: rights shown in plain words, not codes');
  await pg.click('[data-t=security]'); await pg.waitForTimeout(300); ok((await pg.locator('#pw').count()) === 1, 'profile: password form still there');

  // --- Health
  await go(pg, 'health', 1500); t = await txt(pg); ok(/Database reachable/.test(t) && /Policy engine matches Excel/.test(t) && /Google sign-in/.test(t), 'health: checks shown'); ok((await pg.locator('.hc').count()) >= 10, 'health: one card per check'); await shot(pg, 'health');
  await pg.click('#cp'); await pg.waitForTimeout(400); const clip = await pg.evaluate(() => navigator.clipboard.readText()); ok(/health report/i.test(clip) && /\[PASS\] Database reachable/.test(clip) && /Open errors/.test(clip), 'health: Copy report puts a plain-text report on the clipboard');

  // --- Errors: a real browser error is reported and shown
  await pg.evaluate(() => setTimeout(() => { throw new Error('E2E boom from the browser'); }, 0)); await pg.waitForTimeout(900); errs.length = 0; // the error above is on purpose
  await go(pg, 'errors'); t = await txt(pg); ok(/E2E boom from the browser/.test(t) && /Browser/.test(t), 'errors: a browser error was reported and is listed'); await pg.locator('tr.clk', { hasText: 'E2E boom' }).click(); await pg.waitForSelector('.drawer'); ok(/Technical details/.test(await pg.locator('.drawer').innerText()), 'errors: details drawer opens'); await shot(pg, 'errors-drawer');
  await pg.click('[data-r]'); await pg.waitForTimeout(700); ok(!/E2E boom/.test(await txt(pg)), 'errors: resolved error leaves the Open list'); await pg.selectOption('#fs', 'done'); ok(/E2E boom/.test(await txt(pg)), 'errors: and appears under Resolved');

  // --- Audit
  await go(pg, 'audit'); const n0 = await pg.locator('tbody tr').count(); ok(n0 > 3, 'audit: entries listed'); await pg.fill('#q', 'access.approve'); await pg.waitForTimeout(300); const n1 = await pg.locator('tbody tr').count(); ok(n1 >= 1 && n1 < n0 && /anita\.sharma/.test(await txt(pg)), 'audit: search narrows the list and finds the approval'); await shot(pg, 'audit');

  // --- Backup
  await go(pg, 'backup'); const [dl] = await Promise.all([pg.waitForEvent('download'), pg.click('#go')]); const bpath = S + '/backup.json'; await dl.saveAs(bpath); const bj = JSON.parse(fs.readFileSync(bpath, 'utf8'));
  ok(/^sanskruti-backup-\d{4}-\d{2}-\d{2}\.json$/.test(dl.suggestedFilename()) && bj.tables.staff.length > 100 && !JSON.stringify(bj).includes('pass_hash'), 'backup: file downloads, has the teachers, no password hashes'); ok(/Downloaded/.test(await txt(pg)), 'backup: confirmation shown');

  // --- Certificates
  await go(pg, `certificates?staff=${long}&type=experience`, 1200); let L = await pg.locator('#letter').innerText().catch(() => ''); ok(/EXPERIENCE CERTIFICATE/i.test(L) && /Longservice Leaver/.test(L) && /2 years, 2 months and 21 days/.test(L) && /Principal/.test(L) && /Director/.test(L), 'certificate: experience letter with correct service length and sign-off lines'); await shot(pg, 'certificate-experience');
  await go(pg, `certificates?staff=${early}&type=experience`, 1200); t = await txt(pg); ok(/probation/i.test(t) && (await pg.locator('#ov').count()) === 1 && (await pg.locator('#letter').count()) === 0, 'certificate: early leaver blocked by Policy 8, admin sees override box');
  await pg.click('#ovb'); await pg.waitForTimeout(500); ok(/short|at least 5|Write the reason/i.test(await pg.locator('#oe').innerText()), 'certificate: empty override reason refused'); await pg.fill('#ov', 'Director approved in writing'); await pg.click('#ovb'); await pg.waitForSelector('#letter', { timeout: 5000 });
  ok(/Admin override/.test(await txt(pg)) && /Early Leaver/.test(await pg.locator('#letter').innerText()), 'certificate: override issues the letter and shows a banner'); await pg.selectOption('#ty', 'relieving'); await pg.click('#go'); await pg.waitForTimeout(800); ok(/RELIEVING LETTER/i.test(await pg.locator('#letter').innerText()), 'certificate: relieving letter');
  await pg.emulateMedia({ media: 'print' }); ok(await pg.evaluate(() => getComputedStyle(document.querySelector('.side')).display === 'none' && getComputedStyle(document.querySelector('.top')).display === 'none'), 'certificate: print view hides menu and top bar'); await pg.emulateMedia({ media: 'screen' });
  ok((await api('/audit', 'GET', null, adm)).j.some((a) => a.action === 'certificate.override'), 'certificate: override is in the audit log');

  // --- Session rollover
  await go(pg, 'session'); t = await txt(pg); ok(/2027-28/.test(t) && /April 2027/.test(t) && /March 2028/.test(t), 'session: preview names the 12 new months'); await shot(pg, 'session');
  await pg.click('#go'); await pg.waitForSelector('.modal [data-y]'); await pg.click('.modal [data-y]'); await pg.waitForTimeout(1200);
  ok((await api('/report/year', 'GET', null, adm)).j.months.length === 24, 'session: 12 months were added (24 in total)'); ok(/2028-29/.test(await txt(pg)), 'session: page now offers the following session');
  await go(pg, 'daily', 1200); ok(!/could not load/i.test(await txt(pg)), 'attendance register still loads with 24 months');

  // --- Reports: Excel
  await go(pg, 'report', 1200); ok((await pg.locator('#xl').count()) === 1 && (await pg.locator('#pr').count()) === 1, 'reports: Excel, CSV and Print buttons for admin');
  await pg.click('#ds, [data-t=ded]').catch(() => {}); await pg.click('[data-t=ded]'); await pg.waitForTimeout(500); t = await txt(pg); ok(/Total deduction days/.test(t) && /Total Rs/.test(t), 'reports: Deductions tab with rupees for admin'); await pg.click('[data-t=month]'); await pg.waitForTimeout(400);
  await pg.click('#xl'); await pg.waitForSelector('#xg'); ok((await pg.locator('#xr').count()) === 1, 'reports: rupee option offered to admin'); await pg.check('#xr'); await shot(pg, 'excel-dialog');
  const [xdl] = await Promise.all([pg.waitForEvent('download', { timeout: 60000 }), pg.click('#xg')]); const xpath = S + '/browser-export.xlsx'; await xdl.saveAs(xpath); const sz = fs.statSync(xpath).size; ok(/^sanskruti-attendance-.*\.xlsx$/.test(xdl.suggestedFilename()) && sz > 20000, `excel: downloaded in the browser (${sz} bytes, CSP allowed the CDN script)`);
  await pg.waitForTimeout(500); ok(/Downloaded/.test(await pg.locator('#toasts').innerText()), 'excel: success message');
  ok(errs.length === 0, 'admin: no page errors ' + errs.join(' | ')); errs.length = 0;

  // --- Excel when the CDN is blocked: clear message + CSV fallback
  const blocked = await open('admin', 'Test@12345', undefined, { blockCdn: true }); await go(blocked.pg, 'report', 1200); await blocked.pg.click('#xl'); await blocked.pg.click('#xg'); await blocked.pg.waitForTimeout(1500);
  ok(/could not be loaded/i.test(await blocked.pg.locator('#xe').innerText()) && (await blocked.pg.locator('#xc').isVisible()), 'excel: blocked CDN gives a plain message and a CSV fallback'); const [cdl] = await Promise.all([blocked.pg.waitForEvent('download'), blocked.pg.click('#xc')]); ok(/\.csv$/.test(cdl.suggestedFilename()), 'excel: CSV fallback downloads'); await blocked.ctx.close();

  // --- Reports print layout
  await pg.emulateMedia({ media: 'print' }); ok(await pg.evaluate(() => getComputedStyle(document.querySelector('.printhead')).display !== 'none' && getComputedStyle(document.querySelector('.toolbar')).display === 'none'), 'reports: print view shows the school header and hides the toolbar'); await pg.emulateMedia({ media: 'screen' });

  // --- dark mode
  await pg.evaluate(() => localStorage.setItem('theme', 'dark')); for (const h of ['health', 'errors', 'audit', 'certificates?staff=' + long + '&type=experience']) { await go(pg, h, 1000); ok((await txt(pg)).length > 30, 'dark: ' + h.split('?')[0] + ' renders'); } await go(pg, 'health', 1200); await shot(pg, 'health-dark'); await pg.evaluate(() => localStorage.setItem('theme', 'light')); await ctx.close();

  // ================= HR
  ({ pg, ctx, errs } = await open('hr5', 'Hrpass1234')); const hn = await side(pg);
  ok(/Certificates/.test(hn) && /Audit log/.test(hn) && !/Health|Backup|New session|Errors|Users & rights/.test(hn), 'hr: sees Certificates and Audit log only');
  await go(pg, 'health'); ok(/not available for your account/i.test(await txt(pg)), 'hr: #/health refused clearly'); await go(pg, 'session'); ok(/not available for your account/i.test(await txt(pg)), 'hr: #/session refused clearly');
  await go(pg, `certificates?staff=${early}&type=experience`, 1200); t = await txt(pg); ok(/probation/i.test(t) && (await pg.locator('#ov').count()) === 0 && /Only an Admin/.test(t), 'hr: sees the policy message, no override box');
  await go(pg, 'report', 1200); await pg.click('#xl'); await pg.waitForSelector('#xg'); ok((await pg.locator('#xr').count()) === 0, 'hr: no rupee option (no salary right)');
  const [hx] = await Promise.all([pg.waitForEvent('download', { timeout: 60000 }), pg.click('#xg')]); await hx.saveAs(S + '/hr-export.xlsx'); ok(fs.statSync(S + '/hr-export.xlsx').size > 20000, 'hr: Excel downloads'); await go(pg, 'staff'); await pg.locator('a[href^="#/staff/"]').first().click().catch(() => {}); await pg.waitForTimeout(900);
  ok(errs.length === 0, 'hr: no page errors ' + errs.join(' | ')); await ctx.close();
  // ================= principal and teacher
  for (const [u, p, nm] of [['prin5', 'Prin1234x', 'principal'], ['teach5', 'Teach1234x', 'teacher']]) { ({ pg, ctx, errs } = await open(u, p)); const n = await side(pg); ok(!/Certificates|Health|Errors|Audit|Backup|New session/.test(n), `${nm}: no new Admin pages in the menu`);
    for (const h of ['health', 'errors', 'audit', 'backup', 'session', 'certificates']) { await go(pg, h, 500); ok(/not available for your account/i.test(await txt(pg)), `${nm}: #/${h} refused`); }
    if (nm === 'principal') { await go(pg, 'report', 1200); ok((await pg.locator('#xl').count()) === 0 && (await pg.locator('#ex').count()) === 0 && (await pg.locator('#pr').count()) === 0, 'principal: reports open but no Excel/CSV/Print'); }
    if (nm === 'teacher') { await go(pg, 'profile'); t = await txt(pg); ok(/Staff record/.test(t) && /Open full record/.test(t) && /What you cannot do/.test(t) && /Teacher/.test(t), 'teacher: profile shows linked staff summary and a link to the full record'); await shot(pg, 'profile-teacher');
      await pg.click('[data-t=security]'); await pg.fill('#cp', 'Teach1234x'); await pg.fill('#np', 'Teach5678y'); await pg.fill('#rp', 'Teach5678y'); await pg.click('#pw button.btn'); await pg.waitForTimeout(900); ok((await api('/auth/login', 'POST', { username: 'teach5', password: 'Teach5678y' })).s === 200, 'teacher: password change from the profile still works'); }
    ok(errs.length === 0, `${nm}: no page errors ${errs.join(' | ')}`); await ctx.close(); }
  // ================= phone widths
  ({ pg, ctx, errs } = await open('admin', 'Test@12345', { width: 390, height: 800 })); for (const h of ['health', 'errors', 'audit', 'backup', 'session', 'certificates?staff=' + long + '&type=experience', 'report', 'profile']) { await go(pg, h, 1000); ok(!(await sideways(pg)), `phone: ${h.split('?')[0]} no sideways scroll`); } await go(pg, 'certificates?staff=' + long + '&type=experience', 1200); await shot(pg, 'certificate-phone'); await go(pg, 'health', 1200); await shot(pg, 'health-phone');
  ok(errs.length === 0, 'phone: no page errors ' + errs.join(' | ')); await ctx.close(); await browser.close();
  console.log(out.join('\n')); const f = out.filter((l) => l.startsWith('FAIL')).length; console.log(`\n${out.length - f} checks passed, ${f} failed`); process.exit(f ? 1 : 0);
})().catch((e) => { console.log(out.join('\n')); console.error('CRASH', e); process.exit(2); });
