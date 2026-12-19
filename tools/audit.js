const { chromium } = require('playwright-core');
const EXEC = process.env.CHROME || require("os").homedir() + "/Library/Caches/ms-playwright/chromium-1248/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing";
const URL = "http://127.0.0.1:8412/index.html";
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const browser = await chromium.launch({ executablePath: EXEC, headless: true });
  const results = [];
  const log = (name, ok, extra='') => { results.push((ok ? 'PASS ' : 'FAIL ') + name + (extra ? ' :: ' + extra : '')); };

  // ---------- Desktop main ----------
  {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const p = await ctx.newPage(); const errs = [];
    p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
    p.on('pageerror', e => errs.push(e.message));
    p.on('requestfailed', r => errs.push('REQFAIL ' + r.url()));
    await p.goto(URL, { waitUntil: 'networkidle' });
    await sleep(3200);
    const sw = await p.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, sh: document.body.scrollHeight }));
    log('desktop no horizontal overflow', sw.sw === sw.cw, JSON.stringify(sw));
    // canvas animation frame diff
    const canvasFrame = () => p.evaluate(() => document.querySelector('#field').toDataURL().length + ':' + document.querySelector('#field').toDataURL().slice(-80));
    await p.mouse.move(900, 420); await sleep(300);
    const c1 = await canvasFrame(); await sleep(400); const c2 = await canvasFrame();
    log('hero canvas animates', c1 !== c2);
    await p.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; });

    // go to methods, toggle motion off -> nav on-dark cleared
    const mY = await p.evaluate(() => document.querySelector('#methods').getBoundingClientRect().top + scrollY);
    await p.evaluate(y => scrollTo(0, y + innerHeight * 0.35), mY); await sleep(800);
    const darkBefore = await p.evaluate(() => ({ nav: nav.classList.contains('on-dark'), body: document.body.classList.contains('on-dark') })).catch(() => p.evaluate(() => ({ nav: document.querySelector('#nav').classList.contains('on-dark'), body: document.body.classList.contains('on-dark') })));
    await p.click('#motionToggle'); await sleep(400);
    const darkAfter = await p.evaluate(() => ({ nav: document.querySelector('#nav').classList.contains('on-dark'), body: document.body.classList.contains('on-dark'), cursor: document.querySelector('#cursor').classList.contains('on-dark') }));
    log('on-dark cleared after motion OFF', darkBefore.nav && !darkAfter.nav && !darkAfter.body && !darkAfter.cursor, JSON.stringify({ darkBefore, darkAfter }));
    // canvas should be animated again after motion ON
    await p.click('#motionToggle'); await sleep(500);
    await p.evaluate(() => scrollTo(0, 0)); await sleep(400); await p.mouse.move(900, 420); await sleep(250);
    const c3 = await canvasFrame(); await sleep(420); const c4 = await canvasFrame();
    log('hero canvas resumes after OFF -> ON', c3 !== c4);
    // toggle off again for reduced
    await p.click('#motionToggle'); await sleep(300);
    const red = await p.evaluate(() => document.documentElement.classList.contains('reduced'));
    log('motion toggle sets reduced', red);
    await p.click('#motionToggle'); await sleep(500);

    // modal open -> body overflow hidden, no width shift, close restores
    const layoutBefore = await p.evaluate(() => ({ bodyW: document.body.getBoundingClientRect().width, cw: document.documentElement.clientWidth }));
    await p.evaluate(() => document.querySelector('.paper[data-paper="p4"]').click()); await sleep(700);
    const modalInfo = await p.evaluate(() => ({ open: document.querySelector('#modal').classList.contains('open'), active: document.activeElement.className, bodyOverflow: getComputedStyle(document.body).overflow, bodyW: document.body.getBoundingClientRect().width, title: document.querySelector('#modalTitle').textContent }));
    log('modal opens with focus + overflow hidden', modalInfo.open && modalInfo.bodyOverflow === 'hidden' && modalInfo.active.includes('modal-close'), JSON.stringify(modalInfo));
    log('no layout shift on modal open', Math.abs(modalInfo.bodyW - layoutBefore.bodyW) < 1, `${layoutBefore.bodyW} -> ${modalInfo.bodyW}`);
    // Tab trap: shift+tab from close should go to last
    await p.keyboard.press('Shift+Tab');
    const trapped = await p.evaluate(() => document.querySelector('#modal').contains(document.activeElement));
    log('modal focus trap keeps focus inside', trapped);
    await p.keyboard.press('Escape'); await sleep(600);
    const closed = await p.evaluate(() => ({ open: document.querySelector('#modal').classList.contains('open'), overflow: getComputedStyle(document.body).overflow }));
    log('modal ESC closes & restores scroll', !closed.open && closed.overflow !== 'hidden', JSON.stringify(closed));

    // prev/next buttons reach last and stay
    const pinTop = await p.evaluate(() => document.querySelector('#researchPin').getBoundingClientRect().top + scrollY);
    await p.evaluate(y => scrollTo(0, y + 10), pinTop); await sleep(500);
    const ctr0 = await p.textContent('#paperCounter');
    await p.click('#paperNext'); await sleep(900);
    const ctr1 = await p.textContent('#paperCounter');
    log('next button advances paper counter', ctr0.trim() === '01 / 06' && ctr1.trim() === '02 / 06', ctr0 + ' -> ' + ctr1);
    // keyboard arrow
    await p.focus('#researchTrack'); await p.keyboard.press('ArrowRight'); await sleep(800);
    const ctr2 = await p.textContent('#paperCounter');
    log('keyboard arrow advances paper counter', ctr2.trim() === '03 / 06', ctr2);

    // nav link click -> contact anchor offset (Email in hero goes #contact)
    await p.evaluate(() => document.querySelector('.btn-ghost').click()); await sleep(1000);
    const contactTop = await p.evaluate(() => Math.round(document.querySelector('#contact').getBoundingClientRect().top));
    log('contact anchor not hidden under nav', contactTop >= 60 && contactTop < 200, 'top=' + contactTop);

    log('desktop console errors = 0', errs.length === 0, errs.join(' | '));
    await ctx.close();
  }

  // ---------- Small-height pinned layout ----------
  {
    const ctx = await browser.newContext({ viewport: { width: 1366, height: 650 } });
    const p = await ctx.newPage();
    await p.goto(URL, { waitUntil: 'networkidle' }); await sleep(3000);
    await p.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; const pin = document.querySelector('#researchPin'); scrollTo(0, pin.getBoundingClientRect().top + scrollY + 10); });
    await sleep(700);
    const fit = await p.evaluate(() => {
      const vh = innerHeight; const r = document.querySelector('.paper.is-current') ? null : document.querySelector('.paper').getBoundingClientRect();
      const first = document.querySelector('.paper').getBoundingClientRect();
      const prog = document.querySelector('.research-progress').getBoundingClientRect();
      const top = document.querySelector('.research-top').getBoundingClientRect();
      return { vh, cardTop: Math.round(first.top), cardBottom: Math.round(first.bottom), progBottom: Math.round(prog.bottom), topTop: Math.round(top.top) };
    });
    log('1366x650 pinned card fits viewport', fit.cardTop >= 60 && fit.progBottom <= fit.vh, JSON.stringify(fit));
    await p.screenshot({ path: 'shots/audit-1366x650.png' });
    await ctx.close();
  }

  // ---------- Mobile ----------
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    const p = await ctx.newPage(); const errs = [];
    p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
    p.on('pageerror', e => errs.push(e.message));
    await p.goto(URL, { waitUntil: 'networkidle' }); await sleep(3200);
    const info = await p.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: innerWidth }));
    log('mobile no horizontal overflow', info.sw === info.iw, JSON.stringify(info));
    await p.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; });
    const rY = await p.evaluate(() => document.querySelector('#researchTrack').getBoundingClientRect().top + scrollY);
    await p.evaluate(y => scrollTo(0, y - 160), rY); await sleep(500);
    // programmatic horizontal scroll on track (simulates swipe)
    const before = await p.textContent('#paperCounter');
    await p.evaluate(() => { const t = document.querySelector('#researchTrack'); t.scrollTo({ left: t.scrollWidth * 0.35, behavior: 'auto' }); });
    await sleep(500);
    const after = await p.textContent('#paperCounter');
    log('mobile swipe updates paper counter', before.trim() === '01 / 06' && after.trim() !== '01 / 06', before + ' -> ' + after);
    await p.evaluate(() => { const t = document.querySelector('#researchTrack'); t.scrollTo({left: 0, behavior:'auto'}); }); await sleep(300);
    await p.evaluate(() => document.querySelector('.paper').click()); await sleep(900);
    const m = await p.evaluate(() => ({ open: document.querySelector('#modal').classList.contains('open'), panelW: document.querySelector('.modal-panel').getBoundingClientRect().width, iw: innerWidth }));
    log('mobile modal fits viewport', m.open && m.panelW <= m.iw, JSON.stringify(m));
    await p.screenshot({ path: 'shots/audit-mobile-modal.png' });
    await p.keyboard.press('Escape'); await sleep(500);
    log('mobile console errors = 0', errs.length === 0, errs.join(' | '));
    await ctx.close();
  }

  // ---------- OS reduced-motion but user forced ON via saved pref ----------
  {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' });
    const p = await ctx.newPage();
    await p.addInitScript(() => { try { localStorage.setItem('cgx-motion', 'on'); } catch(e){} });
    await p.goto(URL, { waitUntil: 'networkidle' }); await sleep(3000);
    const st = await p.evaluate(() => ({
      reduced: document.documentElement.classList.contains('reduced'),
      ready: document.body.classList.contains('ready'),
      marqueeAnim: getComputedStyle(document.querySelector('.marquee-track')).animationName,
      loaderDisp: getComputedStyle(document.querySelector('#loader')).display,
      heroReveal: getComputedStyle(document.querySelector('.hero-title .line-in')).transform
    }));
    log('explicit motion ON overrides OS reduce', !st.reduced && st.ready && st.marqueeAnim !== 'none', JSON.stringify(st));
    // toggle OFF via button works
    await p.click('#motionToggle'); await sleep(400);
    const off = await p.evaluate(() => document.documentElement.classList.contains('reduced'));
    log('button turns motion OFF under OS reduce', off === true);
    await ctx.close();
  }

  // ---------- OS reduced-motion default ----------
  {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' });
    const p = await ctx.newPage(); const errs = [];
    p.on('pageerror', e => errs.push(e.message));
    await p.goto(URL, { waitUntil: 'networkidle' }); await sleep(1000);
    const st = await p.evaluate(() => ({ reduced: document.documentElement.classList.contains('reduced'), loader: getComputedStyle(document.querySelector('#loader')).display, pinH: document.querySelector('#researchPin').offsetHeight, marquee: getComputedStyle(document.querySelector('.marquee-track')).animationName }));
    log('OS reduce defaults to calm mode', st.reduced && st.loader === 'none' && st.marquee === 'none', JSON.stringify(st));
    await p.click('#motionToggle'); await sleep(600);
    const on = await p.evaluate(() => ({ reduced: document.documentElement.classList.contains('reduced'), pinDist: document.querySelector('#researchPin').style.getPropertyValue('--pin-dist'), marquee: getComputedStyle(document.querySelector('.marquee-track')).animationName }));
    log('OS reduce -> button turns motion ON', !on.reduced && on.pinDist !== '' && on.marquee !== 'none', JSON.stringify(on));
    log('reduced context errors = 0', errs.length === 0, errs.join(' | '));
    await ctx.close();
  }

  console.log(results.join('\n'));
  const fails = results.filter(r => r.startsWith('FAIL'));
  console.log('\nSUMMARY pass=' + results.filter(r=>r.startsWith('PASS')).length + ' fail=' + fails.length);
  await browser.close();
})();
