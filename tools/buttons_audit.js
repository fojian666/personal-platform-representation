const { chromium } = require('playwright-core');
const EXEC = process.env.CHROME || require("os").homedir() + "/Library/Caches/ms-playwright/chromium-1248/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing";
const BASE = process.env.BASE || "http://127.0.0.1:8412";
const LIVE = !!process.env.LIVE;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const gateKey = () => { const k = process.env.GATE_KEY; if (!k) throw new Error('GATE_KEY env var is required to log in'); return k; };
const settleLang = async p => { await p.waitForFunction(() => !document.documentElement.classList.contains('lang-anim'), null, { timeout: 3000 }).catch(() => {}); await new Promise(r => setTimeout(r, 60)); };


(async () => {
  const browser = await chromium.launch({ executablePath: EXEC, headless: true });
  const results = [];
  const log = (name, ok, detail = '') => { results.push({ name, ok, detail }); console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' :: ' + detail : '')); };
  const warn = (name, detail = '') => console.log('WARN ' + name + ' :: ' + detail);

  async function openMain(ctx, opts = {}) {
    const p = await ctx.newPage();
    const errs = [];
    p.on('pageerror', e => errs.push(e.message));
    p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
    let loads = 0; p.on('load', () => loads++);
    await p.goto(BASE + '/' + (opts.query || ''), { waitUntil: 'domcontentloaded' });
    if (/\/login/.test(p.url())) {
      await p.fill('#key', gateKey());
      await p.click('#submit');
      await p.waitForTimeout(1600);
    }
    await sleep(3400);
    await p.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; });
    // make sure language is Chinese and motion ON for the default run
    if (await p.evaluate(() => document.documentElement.lang.startsWith('en'))) {
      await p.click('#langBtn'); await settleLang(p);
    }
    if (await p.evaluate(() => document.documentElement.classList.contains('reduced'))) {
      await p.click('#motionToggle'); await sleep(350);
    }
    await p.evaluate(() => scrollTo(0, 0)); await sleep(250);
    return { p, errs, loads: () => loads };
  }

  // ===================== 1. Main page: buttons / anchors / cards =====================
  {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const { p, errs, loads } = await openMain(ctx);
    const initialLoads = loads();

    // ----- all buttons present in DOM -----
    const domeBtns = await p.evaluate(() => [...document.querySelectorAll('button')].map(b => { const r = b.getBoundingClientRect(); const cs = getComputedStyle(b); return { id: b.id, cls: b.className, text: b.textContent.trim(), vis: cs.display !== 'none' && cs.visibility !== 'hidden' && r.width > 0 && r.height > 0 }; }));
    log('DOM contains 5 buttons (lang, motion, prev, next, modal close), 4 visible', domeBtns.length === 5 && domeBtns.filter(b => b.vis).length === 4, JSON.stringify(domeBtns.map(b => [b.id || b.cls, b.vis])));

    // ----- langBtn -----
    await p.click('#langBtn');
    const midAnim = await p.evaluate(() => document.documentElement.classList.contains('lang-anim'));
    await settleLang(p);
    const lang1 = await p.evaluate(() => ({ lang: document.documentElement.lang, title: document.title, btn: document.querySelector('#langBtn').textContent.trim(), loads: 0 }));
    await p.click('#langBtn'); await settleLang(p);
    const lang2 = await p.evaluate(() => ({ lang: document.documentElement.lang, title: document.title, btn: document.querySelector('#langBtn').textContent.trim() }));
    log('#langBtn switches zh -> en -> zh in place (decode animation then clean text)', loads() === initialLoads && midAnim && lang1.lang === 'en' && lang1.title.startsWith('Research Archive') && lang1.btn === '中文' && lang2.lang === 'zh-CN' && lang2.title.startsWith('研究档案') && lang2.btn === 'EN', JSON.stringify({ lang1, lang2, loads: loads() }));

    // ----- motionToggle -----
    const box = await p.locator('#motionToggle').boundingBox();
    await p.mouse.click(box.x + box.width / 2, box.y + box.height / 2); await sleep(500);
    const mOff = await p.evaluate(() => ({ reduced: document.documentElement.classList.contains('reduced'), label: document.querySelector('#motionToggle').textContent.trim(), cursor: getComputedStyle(document.querySelector('#cursor')).display, revealAll: [...document.querySelectorAll('.reveal')].every(el => el.classList.contains('in')) }));
    await p.mouse.click(box.x + box.width / 2, box.y + box.height / 2); await sleep(500);
    await p.mouse.move(420, 320); await sleep(600);
    const c1 = await p.evaluate(() => document.querySelector('#field').toDataURL().slice(-80)); await sleep(350);
    const c2 = await p.evaluate(() => document.querySelector('#field').toDataURL().slice(-80));
    const mOn = await p.evaluate(() => { const c = document.querySelector('#cursor'); return { reduced: document.documentElement.classList.contains('reduced'), label: document.querySelector('#motionToggle').textContent.trim(), rx: parseFloat(c.style.getPropertyValue('--rx')), ry: parseFloat(c.style.getPropertyValue('--ry')), cursor: getComputedStyle(c).display, aria: document.querySelector('#motionToggle').getAttribute('aria-pressed') }; });
    log('#motionToggle OFF then ON works (label, reveal, cursor follows, canvas resumes)', mOff.reduced && mOff.label === 'MOTION OFF' && mOff.cursor === 'none' && mOff.revealAll && !mOn.reduced && mOn.label === 'MOTION ON' && Math.abs(mOn.rx - 420) < 40 && Math.abs(mOn.ry - 320) < 40 && c1 !== c2, JSON.stringify({ mOff, mOn: { ...mOn }, canvasMoves: c1 !== c2 }));

    // ----- nav anchor links -----
    const navTargets = ['research', 'systems', 'ideas', 'methods', 'about'];
    let navAllOk = true; const navDetails = [];
    for (const id of navTargets) {
      await p.evaluate(() => scrollTo(0, 0)); await sleep(250);
      await p.evaluate(() => document.querySelector('#nav').classList.remove('hidden'));
      await p.click(`.nav-links a[href="#${id}"]`); await sleep(450);
      const r = await p.evaluate(id => { const el = document.getElementById(id); const top = Math.round(el.getBoundingClientRect().top); return { hash: location.hash, top, y: Math.round(scrollY) }; }, id);
      const ok = r.hash === '#' + id && r.top >= 40 && r.top <= 200 && r.y > 50;
      if (!ok) navAllOk = false; navDetails.push({ id, ...r, ok });
    }
    log('5 nav links scroll to their sections', navAllOk, JSON.stringify(navDetails.map(d => [d.id, d.ok, d.top])));

    // ----- index rail links -----
    const idxTargets = ['top', 'research', 'systems', 'ideas', 'methods', 'about'];
    let idxAllOk = true; const idxDetails = [];
    for (const id of idxTargets) {
      await p.evaluate(() => scrollTo(0, 0)); await sleep(200);
      await p.evaluate(() => document.body.classList.remove('pin-active'));
      await p.click(`aside.index a[data-index="${id}"]`); await sleep(450);
      const r = await p.evaluate(id => { const el = document.getElementById(id); const top = Math.round(el.getBoundingClientRect().top); return { hash: location.hash, top, y: Math.round(scrollY) }; }, id);
      const ok = id === 'top' ? r.y < 5 : (r.hash === '#' + id && r.top >= 40 && r.top <= 200);
      if (!ok) idxAllOk = false; idxDetails.push({ id, ...r, ok });
    }
    log('6 right-rail index links scroll to sections/top', idxAllOk, JSON.stringify(idxDetails.map(d => [d.id, d.ok, d.top])));

    // ----- brand link -----
    await p.evaluate(() => scrollTo(0, 2200)); await sleep(300);
    await p.evaluate(() => { const n = document.querySelector('#nav'); n.classList.remove('hidden'); });
    await p.click('.brand'); await sleep(500);
    const brandY = await p.evaluate(() => Math.round(scrollY));
    log('brand logo link returns to top', brandY < 5, 'scrollY=' + brandY);

    // ----- hero buttons -----
    await p.evaluate(() => scrollTo(0, 0)); await sleep(300);
    await p.click('.hero-actions .btn-primary'); await sleep(450);
    const heroBtn = await p.evaluate(() => ({ hash: location.hash, top: Math.round(document.querySelector('#research').getBoundingClientRect().top) }));
    log('hero primary button "Research" jumps to #research', heroBtn.hash === '#research' && heroBtn.top >= 40 && heroBtn.top <= 200, JSON.stringify(heroBtn));

    // ----- external target=_blank links: click each, expect popup GitHub -----
    const extCount = await p.evaluate(() => document.querySelectorAll('a[target="_blank"]').length);
    let extOk = 0; const extDetails = [];
    for (let i = 0; i < extCount; i++) {
      await p.evaluate(() => scrollTo(0, 0)); await sleep(200);
      const loc = p.locator('a[target="_blank"]').nth(i);
      await loc.scrollIntoViewIfNeeded(); await sleep(200);
      if (await loc.evaluate(el => !!el.closest('#nav'))) { await p.evaluate(() => document.querySelector('#nav').classList.remove('hidden')); }
      await sleep(150);
      const href = await loc.getAttribute('href');
      try {
        const [popup] = await Promise.all([ctx.waitForEvent('page', { timeout: 5000 }), loc.click()]);
        await popup.waitForTimeout(600);
        const url = popup.url();
        await popup.close({ runBeforeUnload: false }).catch(() => {});
        const ok = /github\.com\/fojian666/.test(url) && href === 'https://github.com/fojian666';
        if (ok) extOk++; extDetails.push({ i, cls: (await loc.getAttribute('class') || '').slice(0, 20), url, ok });
      } catch (e) {
        extDetails.push({ i, href, err: e.message.slice(0, 60) });
      }
    }
    log(`all ${extCount} external GitHub links open a new tab to github.com/fojian666`, extOk === extCount && extCount >= 5, JSON.stringify(extDetails));

    // ----- skip link via keyboard -----
    await p.goto(BASE + '/', { waitUntil: 'domcontentloaded' }); await sleep(3300);
    await p.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; });
    await p.keyboard.press('Tab'); await sleep(280);
    const skipFocus = await p.evaluate(() => ({ cls: document.activeElement.className, text: document.activeElement.textContent.trim(), top: Math.round(document.activeElement.getBoundingClientRect().top) }));
    await p.keyboard.press('Enter'); await sleep(450);
    const skipSeen = await p.evaluate(() => ({ hash: location.hash, y: Math.round(scrollY) }));
    log('skip link is first Tab stop and jumps to #research', skipFocus.cls === 'skip' && skipFocus.top >= 0 && skipSeen.hash === '#research' && skipSeen.y > 100, JSON.stringify({ skipFocus, skipSeen }));

    // ================= modal + paper buttons =================
    const pinTop = await p.evaluate(() => document.querySelector('#researchPin').getBoundingClientRect().top + scrollY);
    const gotoPin = async (frac = 0) => { await p.evaluate(([y, f]) => { const el = document.querySelector('#researchPin'); const d = el.offsetHeight - innerHeight; scrollTo(0, y + d * f); }, [pinTop, frac]); await sleep(500); };
    const ctr = () => p.evaluate(() => document.querySelector('#paperCounter').textContent.trim());
    const curPaper = () => p.evaluate(() => document.querySelector('.paper.is-current') ? document.querySelector('.paper.is-current').dataset.paper : '');

    await gotoPin(0);
    const pinInfo = await p.evaluate(() => ({ dist: parseFloat(getComputedStyle(document.querySelector('#researchPin')).getPropertyValue('--pin-dist')) || document.querySelector('#researchPin').style.getPropertyValue('--pin-dist'), tx: document.querySelector('#researchTrack').style.getPropertyValue('--tx') }));
    // prev at first
    await p.click('#paperPrev'); await sleep(500);
    const prevAtFirst = { ctr: await ctr(), cur: await curPaper() };
    // next -> 02
    await p.click('#paperNext'); await p.waitForFunction(() => document.querySelector('#paperCounter').textContent.trim() === '02 / 06', { timeout: 3000 }).catch(() => {}); await sleep(250);
    const next1 = { ctr: await ctr(), cur: await curPaper(), tx: await p.evaluate(() => document.querySelector('#researchTrack').style.getPropertyValue('--tx')) };
    // prev -> 01
    await p.click('#paperPrev'); await p.waitForFunction(() => document.querySelector('#paperCounter').textContent.trim() === '01 / 06', { timeout: 3000 }).catch(() => {}); await sleep(200);
    const prevBack = { ctr: await ctr(), cur: await curPaper() };
    log('#paperPrev / #paperNext change paper, stay clamped at start, and pan the track', prevAtFirst.ctr === '01 / 06' && prevAtFirst.cur === 'p1' && next1.ctr === '02 / 06' && next1.cur === 'p2' && next1.tx && next1.tx !== '0px' && prevBack.ctr === '01 / 06' && prevBack.cur === 'p1', JSON.stringify({ prevAtFirst, next1, prevBack }));

    // advance to 06 and confirm next clamps
    for (let k = 2; k <= 6; k++) {
      await p.click('#paperNext');
      await p.waitForFunction(k => document.querySelector('#paperCounter').textContent.trim().startsWith('0' + k), k, { timeout: 3000 }).catch(() => {});
      await sleep(200);
    }
    const six = { ctr: await ctr(), cur: await curPaper() };
    await p.click('#paperNext'); await sleep(500);
    const nextAtLast = { ctr: await ctr(), cur: await curPaper() };
    log('next button reaches 06 / 06 and clamps at the last paper', six.ctr === '06 / 06' && six.cur === 'p6' && nextAtLast.ctr === '06 / 06' && nextAtLast.cur === 'p6', JSON.stringify({ six, nextAtLast }));

    // keyboard arrows on the track
    await p.focus('#researchTrack'); await p.keyboard.press('ArrowLeft');
    await p.waitForFunction(() => document.querySelector('#paperCounter').textContent.trim() === '05 / 06', { timeout: 3000 }).catch(() => {}); await sleep(200);
    await p.keyboard.press('ArrowRight');
    await p.waitForFunction(() => document.querySelector('#paperCounter').textContent.trim() === '06 / 06', { timeout: 3000 }).catch(() => {}); await sleep(200);
    log('track keyboard ArrowLeft / ArrowRight switch papers', (await ctr()) === '06 / 06', 'ctr=' + await ctr());

    // every paper card: go to it, click it, verify modal title, click CLOSE button, verify closed + focus restored
    const titles = { p1: 'ParcelBridge-CA', p2: 'Verso', p3: 'AnisoShift', p4: 'CentraGate', p5: 'UNMUTE', p6: 'Relief' };
    let cardsOk = true; const cardDetails = [];
    await gotoPin(0);
    for (let i = 0; i < 6; i++) {
      const id = 'p' + (i + 1);
      if (i > 0) {
        await p.click('#paperNext');
        await p.waitForFunction(id => { const c = document.querySelector('.paper.is-current'); return c && c.dataset.paper === id; }, id, { timeout: 3000 }).catch(() => {});
        await sleep(350);
      }
      await p.locator(`.paper[data-paper="${id}"]`).click({ position: { x: 260, y: 180 } }).catch(async () => { await p.evaluate(id => document.querySelector(`.paper[data-paper="${id}"]`).click(), id); });
      await sleep(650);
      const open1 = await p.evaluate(() => ({ open: document.querySelector('#modal').classList.contains('open'), title: document.querySelector('#modalTitle') ? document.querySelector('#modalTitle').textContent : '', bodyLock: getComputedStyle(document.body).overflow }));
      // click the real CLOSE button
      await p.click('.modal-close'); await sleep(450);
      const closed = await p.evaluate((id) => ({ open: document.querySelector('#modal').classList.contains('open'), focusOnCard: document.activeElement === document.querySelector(`.paper[data-paper="${id}"]`) }), id);
      const ok = open1.open && open1.title === titles[id] && open1.bodyLock === 'hidden' && !closed.open;
      if (!ok) cardsOk = false; cardDetails.push({ id, title: open1.title, open: open1.open, closed: !closed.open, focusCard: closed.focusOnCard });
    }
    await gotoPin(0);
    for (let k = 1; k < 6; k++) { await p.click('#paperNext'); await sleep(180); }
    await sleep(250);
    log('all 6 paper cards open the right modal and CLOSE button closes each', cardsOk, JSON.stringify(cardDetails));

    // modal: backdrop click + ESC close + keyboard open (Enter / Space)
    await gotoPin(0);
    await p.locator('.paper[data-paper="p1"]').click({ position: { x: 260, y: 180 } }); await sleep(550);
    await p.click('.modal-backdrop', { position: { x: 30, y: 30 } }); await sleep(450);
    const backCloses = await p.evaluate(() => !document.querySelector('#modal').classList.contains('open'));
    await p.focus('.paper[data-paper="p1"]'); await p.keyboard.press('Enter'); await sleep(550);
    const enterOpens = await p.evaluate(() => document.querySelector('#modal').classList.contains('open'));
    await p.keyboard.press('Escape'); await sleep(450);
    const escCloses = await p.evaluate(() => !document.querySelector('#modal').classList.contains('open'));
    await p.focus('.paper[data-paper="p1"]'); await p.keyboard.press('Space'); await sleep(550);
    const spaceOpens = await p.evaluate(() => document.querySelector('#modal').classList.contains('open'));
    await p.click('.modal-close'); await sleep(350);
    log('modal closes by backdrop and ESC, opens by Enter / Space on card', backCloses && enterOpens && escCloses && spaceOpens, JSON.stringify({ backCloses, enterOpens, escCloses, spaceOpens }));

    // footer back-to-top
    await p.evaluate(() => scrollTo(0, document.documentElement.scrollHeight)); await sleep(450);
    await p.click('.footer-base a[href="#top"]'); await sleep(500);
    log('footer BACK TO TOP returns to top', (await p.evaluate(() => Math.round(scrollY))) < 5, 'y=' + await p.evaluate(() => Math.round(scrollY)));

    // ---- hover interactions (buttons / cards visual feedback) ----
    await p.evaluate(() => scrollTo(0, 0)); await sleep(300);
    await p.evaluate(() => document.querySelector('#nav').classList.remove('hidden'));
    const navLink = p.locator('.nav-links a').first();
    await navLink.hover(); await sleep(80);
    const scrambling = await navLink.evaluate(el => el.dataset.scrambling === '1');
    await sleep(750);
    const scrambleDone = await navLink.evaluate(el => el.textContent.trim() === 'Research' && el.dataset.scrambling === '0');
    log('nav link hover runs scramble and restores label', scrambling && scrambleDone, JSON.stringify({ scrambling, scrambleDone }));

    const mb = await p.locator('.hero-actions .btn-primary').boundingBox();
    await p.mouse.move(mb.x + mb.width * 0.8, mb.y + mb.height * 0.25); await sleep(350);
    const mag = await p.evaluate(() => { const el = document.querySelector('.hero-actions .btn-primary'); const cs = getComputedStyle(el); return { translate: cs.translate, inline: el.style.translate, transform: cs.transform }; });
    const magOk = mag.translate && mag.translate !== 'none' && !/^0(px)?( 0(px)?)?$/.test(mag.translate.trim());
    log('magnetic hover moves the primary button', magOk, JSON.stringify(mag));

    const sysY = await p.evaluate(() => document.querySelector('#systems').getBoundingClientRect().top + scrollY);
    await p.evaluate(y => scrollTo(0, y - 30), sysY); await sleep(800);
    const sb = await p.locator('.sys-media').first().boundingBox();
    await p.mouse.move(sb.x + sb.width / 2, sb.y + sb.height / 2); await sleep(500);
    const tiltTr = await p.evaluate(() => getComputedStyle(document.querySelector('.sys-media .tilt-inner')).transform);
    log('systems image tilts on hover', tiltTr !== 'none' && tiltTr !== 'matrix(1, 0, 0, 1, 0, 0)', tiltTr);

    const ideasY = await p.evaluate(() => document.querySelector('#ideas').getBoundingClientRect().top + scrollY);
    await p.evaluate(y => scrollTo(0, y - 40), ideasY); await sleep(900);
    const ib = await p.locator('.idea').first().boundingBox();
    await p.mouse.move(ib.x + ib.width / 2, ib.y + ib.height / 2); await sleep(500);
    const ideaTr = await p.evaluate(() => getComputedStyle(document.querySelector('.idea')).transform);
    log('idea card lifts on hover', ideaTr.includes('matrix') && !ideaTr.includes('1, 0, 0, 1, 0, 0'), ideaTr);

    // ---- live-only: LOCK SITE ----
    if (LIVE) {
      await p.evaluate(() => scrollTo(0, document.documentElement.scrollHeight)); await sleep(400);
      await Promise.all([p.waitForNavigation({ timeout: 8000 }).catch(() => {}), p.click('.footer-base a[href="/logout"]')]);
      await sleep(500);
      const afterLogout = { url: p.url(), hasKeyForm: await p.evaluate(() => !!document.querySelector('#key') && !!document.querySelector('#submit')) };
      log('footer LOCK SITE logs out and lands on /login', /\/login/.test(afterLogout.url) && afterLogout.hasKeyForm, JSON.stringify(afterLogout));
    } else {
      warn('LOCK SITE link', 'local preview has no gate backend; covered in LIVE run');
    }

    log('main page console errors = 0', errs.length === 0, errs.join(' | '));
    await ctx.close();
  }

  // ===================== 2. Mobile: visible buttons =====================
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    const p = await ctx.newPage(); const errs = [];
    p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
    await p.goto(BASE + (LIVE ? '/' : '/'), { waitUntil: 'domcontentloaded' });
    if (/\/login/.test(p.url())) { await p.fill('#key', gateKey()); await p.click('#submit'); await p.waitForTimeout(1600); }
    await sleep(3300);
    await p.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; });
    if (await p.evaluate(() => document.documentElement.lang.startsWith('en'))) { await p.click('#langBtn'); await settleLang(p); }
    await p.evaluate(() => scrollTo(0, 0)); await sleep(250);
    const vis = await p.evaluate(() => [...document.querySelectorAll('button')].map(b => { const r = b.getBoundingClientRect(); const cs = getComputedStyle(b); return { id: b.id || b.className, vis: cs.display !== 'none' && cs.visibility !== 'hidden' && r.width > 0 && r.height > 0 }; }));
    // lang
    await p.click('#langBtn'); await settleLang(p);
    const l1 = await p.evaluate(() => ({ lang: document.documentElement.lang, btn: document.querySelector('#langBtn').textContent.trim() }));
    await p.click('#langBtn'); await settleLang(p);
    // motion toggle (fixed bottom)
    await p.click('#motionToggle'); await sleep(400);
    const mo = await p.evaluate(() => ({ reduced: document.documentElement.classList.contains('reduced'), label: document.querySelector('#motionToggle').textContent.trim() }));
    await p.click('#motionToggle'); await sleep(400);
    const mn = await p.evaluate(() => ({ reduced: document.documentElement.classList.contains('reduced'), label: document.querySelector('#motionToggle').textContent.trim() }));
    // paper tap -> modal -> close
    const trY = await p.evaluate(() => { const t = document.querySelector('#researchTrack'); return t.getBoundingClientRect().top + scrollY; });
    await p.evaluate(y => scrollTo(0, y - 130), trY); await sleep(500);
    await p.locator('.paper[data-paper="p1"]').scrollIntoViewIfNeeded().catch(() => {});
    await p.locator('.paper[data-paper="p1"]').click({ position: { x: 120, y: 120 } }).catch(async () => { await p.evaluate(() => document.querySelector('.paper[data-paper="p1"]').click()); });
    await sleep(700);
    const mo1 = await p.evaluate(() => ({ open: document.querySelector('#modal').classList.contains('open'), title: document.querySelector('#modalTitle') ? document.querySelector('#modalTitle').textContent : '' }));
    await p.click('.modal-close'); await sleep(500);
    const mc = await p.evaluate(() => !document.querySelector('#modal').classList.contains('open'));
    const prevHidden = await p.evaluate(() => getComputedStyle(document.querySelector('.research-ctrl')).display === 'none');
    log('mobile: lang, motion toggle, paper card + modal close all respond', l1.lang === 'en' && l1.btn === '中文' && mo.reduced && mo.label === 'MOTION OFF' && !mn.reduced && mn.label === 'MOTION ON' && mo1.open && mo1.title === 'ParcelBridge-CA' && mc, JSON.stringify({ vis, l1, mo, mn, mo1, mc, prevHidden }));
    log('mobile console errors = 0', errs.length === 0, errs.join(' | '));
    await ctx.close();
  }

  // ===================== 3. Gate page buttons (local mock) =====================
  {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const p = await ctx.newPage(); const errs = [];
    p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
    let loads = 0; p.on('load', () => loads++);
    await p.goto('http://127.0.0.1:8413/login', { waitUntil: 'networkidle' }); await sleep(1500);
    const b0 = await p.evaluate(() => [...document.querySelectorAll('button')].map(b => ({ id: b.id, vis: b.offsetParent !== null, txt: b.textContent.trim() })));
    // lang button on gate
    await p.click('#langBtn'); await sleep(250);
    const gl = await p.evaluate(() => ({ lang: document.documentElement.lang, title: document.querySelector('#titleText').textContent, btn: document.querySelector('#submitLabel').textContent, sw: document.querySelector('#langBtn').textContent, loads: 0 }));
    log('gate #langBtn switches page language in place', loads === 1 && gl.lang === 'en' && gl.title === 'Enter access key' && gl.btn === 'Enter archive' && gl.sw === '中文', JSON.stringify({ gl, loads }));
    // submit empty via real click
    await p.click('#submit'); await sleep(300);
    const empty = await p.evaluate(() => ({ msg: document.querySelector('#msg').textContent, cls: document.querySelector('#msg').className, focus: document.activeElement.id }));
    // wrong key
    await p.fill('#key', 'definitely-wrong'); await p.click('#submit'); await sleep(900);
    const wrong = await p.evaluate(() => ({ msg: document.querySelector('#msg').textContent, cls: document.querySelector('#msg').className, disabled: document.querySelector('#submit').disabled, label: document.querySelector('#submitLabel').textContent }));
    // correct key via Enter
    await p.fill('#key', gateKey()); await p.press('#key', 'Enter'); await sleep(380);
    const granted = await p.evaluate(() => ({ granted: document.body.classList.contains('granted'), msg: document.querySelector('#msg').textContent, label: document.querySelector('#submitLabel').textContent }));
    log('gate #submit handles empty, wrong, and correct key (Enter) states', empty.msg === 'Access key required' && empty.focus === 'key' && /Access denied/.test(wrong.msg) && !wrong.disabled && wrong.label === 'Enter archive' && granted.granted && granted.label === 'Unlocked', JSON.stringify({ empty, wrong, granted }));
    log('gate console errors (excluding expected 401) = 0', errs.filter(e => !/401|Failed to load resource/.test(e)).length === 0, errs.join(' | '));
    await ctx.close();
  }

  const pass = results.filter(r => r.ok).length, fail = results.filter(r => !r.ok).length;
  console.log(`\nSUMMARY pass=${pass} fail=${fail} (BASE=${BASE}${LIVE ? ' LIVE' : ''})`);
  await browser.close();
  process.exit(fail ? 1 : 0);
})();
