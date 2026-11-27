const { chromium } = require('playwright'); const B = process.env.E2E_BASE || 'http://localhost:8787', S = process.argv[2]; const log = (...a) => console.log(...a);
(async () => {
  const browser = await chromium.launch();
  const login = async (user, pass, vp) => { const c = await browser.newContext({ viewport: vp || { width: 1280, height: 800 } }), pg = await c.newPage(); pg.errs = []; pg.on('pageerror', (e) => pg.errs.push(e.message));
    await pg.goto(B + '/#/login'); await pg.locator('input').first().fill(user); await pg.locator('input[type=password]').fill(pass); await pg.keyboard.press('Enter'); await pg.waitForSelector('#main'); return pg; };
  // 1. admin: mark attendance by click, keyboard, bulk
  let pg = await login('admin', 'Test@12345'); await pg.goto(B + '/#/daily'); await pg.waitForSelector('button.cell');
  const first = pg.locator('button.cell:not([disabled])').nth(0); const d0 = await first.getAttribute('data-d');
  await first.click(); await pg.waitForTimeout(200); log('click1', await first.textContent()); await first.click(); log('click2', await first.textContent());
  await first.focus(); await pg.keyboard.press('b'); await pg.waitForTimeout(300); log('key b ->', await first.textContent());
  await pg.waitForTimeout(900); log('row total after refresh:', await pg.locator('tbody tr').first().locator('td').nth(1).innerText());
  await pg.keyboard.press('ArrowRight'); log('focus moved', await pg.evaluate(() => document.activeElement.dataset.d));
  // persisted?
  await pg.reload(); await pg.waitForSelector('button.cell'); log('persist', await pg.locator(`tbody tr >> nth=0 >> button[data-d="${d0}"]`).textContent());
  // bulk
  await pg.locator('#bulk').click(); await pg.locator('.modal [data-y]').click(); await pg.waitForTimeout(1200); log('bulk filled cells:', await pg.locator('button.cell.P').count());
  // search + day cards
  await pg.fill('#q', 'Pratibha'); await pg.waitForTimeout(300); log('search rows', await pg.locator('tbody tr').count());
  await pg.fill('#q', ''); await pg.locator('[data-v=day]').click(); await pg.waitForSelector('.dcard'); await pg.locator('.dcard').nth(1).locator('button[data-c=L]').click(); await pg.waitForTimeout(300); log('day card L on:', await pg.locator('.dcard').nth(1).locator('button.on').textContent());
  await pg.screenshot({ path: S + '/shots/x-daycards-desktop.png' });
  // history month
  await pg.locator('#pv').click(); for (let i = 0; i < 1; i++) { await pg.waitForTimeout(500); } 
  // go to a history month via ctx: click prev until manual form
  for (let i = 0; i < 8 && !(await pg.locator('.manual').count()); i++) { await pg.locator('#pv').click(); await pg.waitForTimeout(500); }
  log('history manual form:', await pg.locator('.manual').count(), (await pg.locator('h1,.h1').first().innerText()).slice(0, 20));
  if (await pg.locator('.manual').count()) { const r = pg.locator('.manual tbody tr').first(); await r.locator('[data-f=leaves]').fill('1'); await r.locator('[data-save]').click(); await pg.waitForTimeout(800); log('manual saved toast:', await pg.locator('.toast').last().innerText().catch(() => 'none')); await pg.screenshot({ path: S + '/shots/x-manual.png' }); }
  // 2. teacher applies leave
  const t = await login('teach1', 'Teach1234x'); await t.goto(B + '/#/leaves'); await t.waitForSelector('#lf');
  const fut = (n) => { const d = new Date(); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  await t.selectOption('#ty','LWP'); await t.fill('#fr', fut(20)); await t.fill('#to', fut(20)); await t.fill('#rs', 'Family function'); await t.locator('#sb').click(); await t.waitForTimeout(1000); log('apply result err:', await t.locator('#er').innerText(), '| list:', (await t.locator('#list').innerText()).slice(0, 90).replace(/\n/g, ' '));
  await t.screenshot({ path: S + '/shots/x-leaves-teacher.png' });
  // empty reason
  await t.fill('#rs', ''); await t.locator('#sb').click(); log('empty reason msg:', await t.locator('#er').innerText());
  // 3. principal approves
  const pr = await login('prin1', 'Prin1234x'); await pr.goto(B + '/#/approvals'); await pr.waitForSelector('.leave-card', { timeout: 5000 }).catch(() => log('no leave card')); log('pending cards', await pr.locator('.leave-card').count());
  await pr.screenshot({ path: S + '/shots/x-approvals.png' }); await pr.locator('[data-d=approve]').first().click(); await pr.locator('#nt').fill('ok'); await pr.locator('[data-ok]').click(); await pr.waitForTimeout(1000); log('after approve:', (await pr.locator('#inbox').innerText()).slice(0, 60).replace(/\n/g, ' '));
  // 4. admin staff profile: add event, give notice, exit w/ warning, rejoin
  await pg.goto(B + '/#/staff/2'); await pg.waitForSelector('.hero'); await pg.locator('[data-t=tl]').click(); await pg.locator('#ae').click(); await pg.fill('.modal #n', 'Test note'); await pg.locator('.modal [data-ok]').click(); await pg.waitForTimeout(900);
  await pg.locator('[data-t=tl]').click(); log('timeline has note:', (await pg.locator('#pane').innerText()).includes('Test note'));
  await pg.locator('#nt').click(); await pg.locator('.modal [data-ok]').click(); await pg.waitForTimeout(900); log('status after notice:', (await pg.locator('.hero').innerText()).includes('On notice'), (await pg.locator('.notice').innerText().catch(() => '')).slice(0, 80));
  await pg.locator('#ex').click(); log('forfeit warning visible:', await pg.locator('#fw').isVisible()); await pg.locator('[data-ck=handover]').check(); await pg.locator('[data-ck=assets_returned]').check(); await pg.locator('[data-ck=formalities]').check(); log('warning hidden when complete:', !(await pg.locator('#fw').isVisible()));
  await pg.locator('.modal [data-ok]').click(); await pg.waitForTimeout(900); log('left:', (await pg.locator('.hero').innerText()).includes('Left')); await pg.locator('#rj').click(); await pg.locator('.modal [data-ok]').click(); await pg.waitForTimeout(900); log('rejoined active:', (await pg.locator('.hero').innerText()).includes('Active'));
  await pg.screenshot({ path: S + '/shots/x-profile.png' });
  // 5. add teacher
  await pg.goto(B + '/#/staff'); await pg.locator('#add').click(); await pg.fill('.modal [data-k=name]', 'New Teacher Test'); await pg.locator('.modal [data-s]').click(); await pg.waitForTimeout(1200); log('after add ->', pg.url().split('#')[1], (await pg.locator('.hero h2').innerText().catch(() => '')));
  // dashboard after data
  await pg.goto(B + '/#/dashboard'); await pg.waitForTimeout(1200); await pg.screenshot({ path: S + '/shots/x-dash.png', fullPage: true });
  // phone
  const ph = await login('admin', 'Test@12345', { width: 390, height: 800 }); await ph.goto(B + '/#/daily'); await ph.waitForSelector('.dcard'); await ph.screenshot({ path: S + '/shots/x-phone-day.png' });
  log('tabbar items:', (await ph.locator('.tabbar a').allInnerTexts()).join(','));
  log('errors:', pg.errs.concat(t.errs, pr.errs, ph.errs).join(' || ') || 'none'); await browser.close();
})();
