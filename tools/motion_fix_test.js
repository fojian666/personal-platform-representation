const { chromium } = require('playwright-core');
const EXEC = process.env.CHROME || require("os").homedir() + "/Library/Caches/ms-playwright/chromium-1248/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing";
const URL = "http://127.0.0.1:8412/index.html";
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await chromium.launch({ executablePath: EXEC, headless: true });
  const out = []; const log = (n, ok, x = '') => out.push((ok ? 'PASS ' : 'FAIL ') + n + (x ? ' :: ' + x : ''));

  // 1. Click toggle with real mouse, OFF then ON, cursor ring must follow again
  {
    const p = await b.newPage({ viewport: { width: 1440, height: 900 } }); const errs = [];
    p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
    await p.goto(URL, { waitUntil: 'networkidle' }); await sleep(3400);
    const box = await p.locator('#motionToggle').boundingBox();
    const cx = box.x + box.width / 2, cy = box.y + box.height / 2;
    await p.mouse.move(cx, cy); await sleep(500);
    await p.mouse.click(cx, cy); await sleep(600); // OFF
    const off = await p.evaluate(() => ({ reduced: document.documentElement.classList.contains('reduced'), label: document.querySelector('#motionToggle').textContent, cursorDisp: getComputedStyle(document.querySelector('#cursor')).display }));
    await p.mouse.move(cx, cy); await p.mouse.click(cx, cy); await sleep(600); // ON again, cursor clicks button
    // now move mouse far away and check ring converges there
    await p.mouse.move(420, 300); await sleep(700);
    const ring = await p.evaluate(() => {
      const c = document.querySelector('#cursor'); const cs = getComputedStyle(c);
      return { rx: parseFloat(c.style.getPropertyValue('--rx')), ry: parseFloat(c.style.getPropertyValue('--ry')), x: parseFloat(c.style.getPropertyValue('--x')), y: parseFloat(c.style.getPropertyValue('--y')), reduced: document.documentElement.classList.contains('reduced'), label: document.querySelector('#motionToggle').textContent, btnRect: document.querySelector('#motionToggle').getBoundingClientRect().toJSON(), cursorDisp: cs.display, opacity: cs.opacity };
    });
    log('toggle OFF works (label/cursor hidden)', off.reduced && off.label === 'MOTION OFF' && off.cursorDisp === 'none', JSON.stringify(off));
    log('toggle back ON: cursor ring follows mouse again (not stuck on button)', !ring.reduced && ring.label === 'MOTION ON' && Math.abs(ring.rx - 420) < 40 && Math.abs(ring.ry - 300) < 40 && ring.cursorDisp !== 'none', JSON.stringify(ring));
    // canvas resumes
    const c1 = await p.evaluate(() => document.querySelector('#field').toDataURL().length + document.querySelector('#field').toDataURL().slice(-60));
    await sleep(400);
    const c2 = await p.evaluate(() => document.querySelector('#field').toDataURL().length + document.querySelector('#field').toDataURL().slice(-60));
    log('canvas resumes after OFF -> ON', c1 !== c2);
    // scroll still works
    await p.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; });
    const pinTop = await p.evaluate(() => document.querySelector('#researchPin').getBoundingClientRect().top + scrollY);
    await p.evaluate(y => scrollTo(0, y + 400), pinTop); await sleep(700);
    const tx = await p.evaluate(() => ({ tx: document.querySelector('#researchTrack').style.getPropertyValue('--tx'), ctr: document.querySelector('#paperCounter').textContent, pinStyle: document.querySelector('#researchPin').style.getPropertyValue('--pin-dist') }));
    log('scroll-driven horizontal pan works after OFF -> ON', tx.tx && tx.tx !== '0px' && tx.pinStyle !== '', JSON.stringify(tx));
    log('errors = 0', errs.length === 0, errs.join(' | '));
    await p.close();
  }

  // 2. Page booted with motion OFF (saved) -> turning ON must attach scroll listeners and restart cursor
  {
    const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
    const p = await ctx.newPage(); const errs = [];
    p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
    await p.addInitScript(() => { try { localStorage.setItem('archive-motion', 'off'); } catch (e) {} });
    await p.goto(URL, { waitUntil: 'networkidle' }); await sleep(600);
    const boot = await p.evaluate(() => ({ reduced: document.documentElement.classList.contains('reduced'), label: document.querySelector('#motionToggle').textContent, loader: getComputedStyle(document.querySelector('#loader')).display }));
    const box = await p.locator('#motionToggle').boundingBox();
    await p.mouse.move(box.x + box.width / 2, box.y + box.height / 2); await p.mouse.click(box.x + box.width / 2, box.y + box.height / 2); await sleep(500);
    await p.mouse.move(360, 260); await sleep(600); // cursor
    await p.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; });
    const pinTop = await p.evaluate(() => document.querySelector('#researchPin').getBoundingClientRect().top + scrollY);
    await p.evaluate(y => scrollTo(0, y + 600), pinTop); await sleep(800);
    const r = await p.evaluate(() => {
      const c = document.querySelector('#cursor');
      return { reduced: document.documentElement.classList.contains('reduced'), tx: document.querySelector('#researchTrack').style.getPropertyValue('--tx'), ctr: document.querySelector('#paperCounter').textContent, rx: parseFloat(c.style.getPropertyValue('--rx')), ry: parseFloat(c.style.getPropertyValue('--ry')), pinDist: document.querySelector('#researchPin').style.getPropertyValue('--pin-dist'), heroOp: getComputedStyle(document.querySelector('.hero-title .line-in')).opacity };
    });
    log('booted OFF -> ON: scroll-driven pan and cursor both come alive', boot.reduced && !r.reduced && r.pinDist !== '' && r.tx && r.tx !== '0px' && Math.abs(r.rx - 360) < 40 && Math.abs(r.ry - 260) < 40, JSON.stringify({ boot, r }));
    log('booted-OFF context errors = 0', errs.length === 0, errs.join(' | '));
    await ctx.close();
  }
  console.log(out.join('\n'));
  console.log('\nSUMMARY pass=' + out.filter(x => x.startsWith('PASS')).length + ' fail=' + out.filter(x => x.startsWith('FAIL')).length);
  await b.close();
})();
