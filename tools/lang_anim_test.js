const { chromium } = require('playwright-core');
const EXEC = process.env.CHROME || require("os").homedir() + "/Library/Caches/ms-playwright/chromium-1248/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing";
const URL = "http://127.0.0.1:8412/index.html";
const sleep = ms => new Promise(r => setTimeout(r, ms));
const settle = async (p, timeout = 3000) => { await p.waitForFunction(() => !document.documentElement.classList.contains('lang-anim'), null, { timeout }).catch(() => {}); await sleep(60); };

(async () => {
  const b = await chromium.launch({ executablePath: EXEC, headless: true });
  const out = []; const log = (n, ok, x = '') => out.push((ok ? 'PASS ' : 'FAIL ') + n + (x ? ' :: ' + x : ''));

  // ---------- desktop decode transition ----------
  {
    const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
    const p = await ctx.newPage(); const errs = [];
    p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
    await p.goto(URL, { waitUntil: 'networkidle' }); await sleep(3400);
    await p.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; });
    const t0 = Date.now();
    await p.click('#langBtn');
    await sleep(110);
    const mid = await p.evaluate(() => {
      const hero = document.querySelector('.hero-title .line-in').textContent;
      const stmt = document.querySelector('.hero-statement').textContent;
      const brand = document.querySelector('.brand-name').textContent;
      const wash = document.querySelector('.lang-wash');
      const btn = document.querySelector('#langBtn');
      return {
        anim: document.documentElement.classList.contains('lang-anim'),
        wash: !!wash, washAnim: wash ? getComputedStyle(wash, '::before').animationName : '',
        btnSwitching: btn.classList.contains('is-switching'), btnText: btn.textContent,
        lang: document.documentElement.lang, title: document.title,
        heroSample: hero.slice(0, 20), brandSample: brand,
        stmtSample: stmt.slice(0, 24), stmtIsFinal: stmt.startsWith('A research archive'),
        stmtUnchanged: stmt.startsWith('南京邮电大学')
      };
    });
    await p.screenshot({ path: 'shots/lg1-mid-120ms.png' });
    await sleep(300);
    await p.screenshot({ path: 'shots/lg2-mid-420ms.png' });
    await settle(p);
    const elapsed = Date.now() - t0;
    const end = await p.evaluate(() => {
      const clone = document.body.cloneNode(true);
      clone.querySelectorAll('#langBtn,#loader,.cursor,#modal,.motion-toggle,.lang-wash,#cmdOverlay').forEach(n => n.remove());
      const t = clone.innerText || '';
      const cjk = (t.match(/[\u4e00-\u9fff]/g) || []);
      return {
        anim: document.documentElement.classList.contains('lang-anim'),
        wash: !!document.querySelector('.lang-wash'),
        btnSwitching: document.querySelector('#langBtn').classList.contains('is-switching'),
        lang: document.documentElement.lang, title: document.title, btnText: document.querySelector('#langBtn').textContent.trim(),
        hero: document.querySelector('.hero-title .line-in').textContent, brand: document.querySelector('.brand-name').textContent,
        heroLines: [...document.querySelectorAll('.hero-title .line-in')].map(e => e.textContent),
        paperSub: document.querySelector('.paper .paper-sub').textContent.slice(0, 30),
        sysTitle: document.querySelector('.sys-title').textContent,
        ideaH3: document.querySelector('.idea h3').textContent,
        cjkCount: cjk.length, cjkSample: [...new Set(cjk)].slice(0, 6)
      };
    });
    log('switch starts decode animation + scan wash + button highlight', mid.anim && mid.wash && mid.washAnim === 'langSweep' && mid.btnSwitching && mid.lang === 'en' && mid.title.startsWith('Research Archive'), JSON.stringify(mid));
    log('mid-transition text is scrambled (not final yet)', mid.brandSample !== 'Archive' && mid.brandSample !== '研究档案' && mid.brandSample.length > 0 && mid.heroSample.length > 0 && !/[\u4e00-\u9fff]/.test(mid.heroSample), JSON.stringify({ brandSample: mid.brandSample, heroSample: mid.heroSample }));
    log('animation settles within ~1.4s and removes overlay', !end.anim && !end.wash && !end.btnSwitching && elapsed >= 500 && elapsed <= 1500, JSON.stringify({ elapsed, end: { anim: end.anim, wash: end.wash, btnSwitching: end.btnSwitching } }));
    log('final English copy is clean (no leftover glyphs, zero CJK)', end.lang === 'en' && end.heroLines.join(' ') === 'Novel Journey Unites Pioneering Technology' && end.btnText === '中文' && end.cjkCount === 0 && end.paperSub.length > 5 && /[A-Za-z]/.test(end.paperSub) && /[A-Za-z]/.test(end.sysTitle) && /[A-Za-z]/.test(end.ideaH3), JSON.stringify({ heroLines: end.heroLines, btn: end.btnText, cjk: end.cjkCount, paperSub: end.paperSub, sysTitle: end.sysTitle.slice(0, 30), ideaH3: end.ideaH3 }));

    // switch back to zh with same animation
    const t1 = Date.now();
    await p.click('#langBtn'); await sleep(100);
    const mid2 = await p.evaluate(() => ({ anim: document.documentElement.classList.contains('lang-anim'), wash: !!document.querySelector('.lang-wash'), hero: document.querySelector('.hero-title .line-in').textContent }));
    await p.screenshot({ path: 'shots/lg3-back-mid.png' });
    await settle(p);
    const back = await p.evaluate(() => ({ lang: document.documentElement.lang, title: document.title, hero: document.querySelectorAll('.hero-title .line-in')[1].innerHTML, stmt: document.querySelector('.hero-statement').textContent.slice(0, 12), btn: document.querySelector('#langBtn').textContent.trim(), anim: document.documentElement.classList.contains('lang-anim'), wash: !!document.querySelector('.lang-wash') }));
    log('switch back to Chinese animates and settles cleanly', mid2.anim && mid2.wash && back.lang === 'zh-CN' && back.hero === '<em>U</em>nites <em>P</em>ioneering' && back.stmt.startsWith('南京邮电大学') && back.btn === 'EN' && !back.anim && !back.wash && Date.now() - t1 < 1500, JSON.stringify({ mid2, back }));

    // scroll stays while animating at pinned paper
    const pinTop = await p.evaluate(() => document.querySelector('#researchPin').getBoundingClientRect().top + scrollY);
    await p.evaluate(y => scrollTo(0, y + 2500), pinTop); await sleep(500);
    const yBefore = await p.evaluate(() => ({ y: scrollY, ctr: document.querySelector('#paperCounter').textContent.trim() }));
    await p.evaluate(() => document.querySelector('#langBtn').click());
    await settle(p);
    const yAfter = await p.evaluate(() => ({ y: scrollY, max: document.documentElement.scrollHeight - innerHeight, ctr: document.querySelector('#paperCounter').textContent.trim(), lang: document.documentElement.lang }));
    log('scroll position + current paper survive the decode animation', yAfter.lang === 'en' && Math.abs(yAfter.y - yBefore.y) < 220 && yAfter.y < yAfter.max - 500 && yAfter.ctr === yBefore.ctr, JSON.stringify({ yBefore, yAfter }));

    // rapid double click mid-animation -> cancels first run and returns cleanly to the starting language
    await p.evaluate(() => scrollTo(0, 0)); await sleep(300);
    await p.evaluate(() => { const n = document.querySelector('#nav'); n.classList.remove('hidden'); });
    const startLang = await p.evaluate(() => document.documentElement.lang);
    await p.click('#langBtn'); await sleep(130);
    await p.click('#langBtn'); await settle(p);
    const rapid = await p.evaluate(() => ({ lang: document.documentElement.lang, title: document.title, btn: document.querySelector('#langBtn').textContent.trim(), wash: !!document.querySelector('.lang-wash'), anim: document.documentElement.classList.contains('lang-anim'), hero: document.querySelector('.hero-title .line-in').textContent, hero2: document.querySelectorAll('.hero-title .line-in')[1].innerHTML }));
    const backToStart = startLang === 'zh-CN' ? (rapid.lang === 'zh-CN' && rapid.title.startsWith('研究档案') && rapid.btn === 'EN' && rapid.hero === 'Novel Journey' && rapid.hero2 === '<em>U</em>nites <em>P</em>ioneering') : (rapid.lang === 'en' && rapid.title.startsWith('Research Archive') && rapid.btn === '中文' && rapid.hero === 'Novel Journey');
    log('rapid double click cancels and ends cleanly in the starting language', backToStart && !rapid.wash && !rapid.anim, JSON.stringify({ startLang, rapid }));

    // modal open -> text decodes too (make sure we start from Chinese)
    if (await p.evaluate(() => document.documentElement.lang === 'en')) {
      await p.evaluate(() => document.querySelector('#langBtn').click()); await settle(p);
    }
    const pinY = await p.evaluate(() => document.querySelector('#researchPin').getBoundingClientRect().top + scrollY);
    await p.evaluate(y => scrollTo(0, y + 5), pinY); await sleep(500);
    await p.locator('.paper[data-paper="p1"]').click({ position: { x: 260, y: 180 } }); await sleep(600);
    await p.evaluate(() => { document.querySelector('.modal-scroll').scrollTop = 180; }); await sleep(100);
    await p.evaluate(() => document.querySelector('#langBtn').click()); await sleep(140);
    const modMid = await p.evaluate(() => ({ anim: document.documentElement.classList.contains('lang-anim'), wash: !!document.querySelector('.lang-wash'), open: document.querySelector('#modal').classList.contains('open'), h: [...document.querySelectorAll('.m-h')].map(x => x.textContent), p: (document.querySelector('.m-p') || {}).textContent || '' }));
    await p.screenshot({ path: 'shots/lg4-modal-mid.png' });
    await settle(p);
    const modEnd = await p.evaluate(() => ({ open: document.querySelector('#modal').classList.contains('open'), h: [...document.querySelectorAll('.m-h')].map(x => x.textContent), p: document.querySelector('.m-p').textContent.slice(0, 16), scroll: document.querySelector('.modal-scroll').scrollTop, close: document.querySelector('.modal-close').getAttribute('aria-label'), cjk: /[\u4e00-\u9fff]/.test(document.querySelector('#modalScroll').innerText) }));
    log('open modal decodes to English and keeps its scroll', modMid.anim && modMid.wash && modEnd.open && modEnd.h.join(',') === 'QUESTION,APPROACH,RESULTS' && modEnd.p.startsWith('Land changes') && Math.abs(modEnd.scroll - 180) < 4 && modEnd.close === 'Close details' && !modEnd.cjk, JSON.stringify({ modMid: { anim: modMid.anim, open: modMid.open, h: modMid.h }, modEnd }));
    await p.keyboard.press('Escape'); await sleep(400);
    log('desktop decode errors = 0', errs.length === 0, errs.join(' | '));
    await ctx.close();
  }

  // ---------- reduced motion / motion OFF: immediate, no overlay ----------
  {
    const ctx = await b.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' });
    const p = await ctx.newPage(); const errs = [];
    p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
    await p.goto(URL, { waitUntil: 'networkidle' }); await sleep(900);
    await p.click('#langBtn'); await sleep(50);
    const r = await p.evaluate(() => ({ lang: document.documentElement.lang, hero: document.querySelector('.hero-title .line-in').textContent, stmt: document.querySelector('.hero-statement').textContent.slice(0, 12), anim: document.documentElement.classList.contains('lang-anim'), wash: !!document.querySelector('.lang-wash'), title: document.title }));
    log('reduced motion: switch is immediate with no decode overlay', r.lang === 'en' && r.hero === 'Novel Journey' && r.stmt.startsWith('A research') && !r.anim && !r.wash && r.title.startsWith('Research Archive'), JSON.stringify(r));
    log('reduced motion errors = 0', errs.length === 0, errs.join(' | '));
    await ctx.close();
  }
  {
    const ctx = await b.newContext({ viewport: { width: 1280, height: 800 } });
    const p = await ctx.newPage(); const errs = [];
    p.on('pageerror', e => errs.push(e.message));
    await p.addInitScript(() => { try { localStorage.setItem('archive-motion', 'off'); } catch (e) {} });
    await p.goto(URL, { waitUntil: 'networkidle' }); await sleep(700);
    await p.click('#langBtn'); await sleep(50);
    const r = await p.evaluate(() => ({ lang: document.documentElement.lang, hero: document.querySelector('.hero-title .line-in').textContent, stmt: document.querySelector('.hero-statement').textContent.slice(0, 12), anim: document.documentElement.classList.contains('lang-anim'), wash: !!document.querySelector('.lang-wash'), reduced: document.documentElement.classList.contains('reduced') }));
    log('MOTION OFF: switch is immediate with no decode overlay', r.reduced && r.lang === 'en' && r.hero === 'Novel Journey' && r.stmt.startsWith('A research') && !r.anim && !r.wash, JSON.stringify(r));
    log('motion-off errors = 0', errs.length === 0, errs.join(' | '));
    await ctx.close();
  }

  // ---------- mobile decode transition ----------
  {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    const p = await ctx.newPage(); const errs = [];
    p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
    await p.goto(URL, { waitUntil: 'networkidle' }); await sleep(3300);
    await p.click('#langBtn'); await sleep(120);
    const mid = await p.evaluate(() => ({ anim: document.documentElement.classList.contains('lang-anim'), wash: !!document.querySelector('.lang-wash'), sw: document.documentElement.scrollWidth, iw: innerWidth, hero: document.querySelector('.hero-title .line-in').textContent, brand: document.querySelector('.brand-name').textContent }));
    await p.screenshot({ path: 'shots/lg5-mobile-mid.png' });
    await settle(p);
    const end = await p.evaluate(() => ({ lang: document.documentElement.lang, sw: document.documentElement.scrollWidth, iw: innerWidth, hero: document.querySelector('.hero-title .line-in').textContent, brand: document.querySelector('.brand-name').textContent, wash: !!document.querySelector('.lang-wash'), anim: document.documentElement.classList.contains('lang-anim'), title: document.title }));
    log('mobile decode transition runs, settles, no horizontal overflow mid-way', mid.anim && mid.wash && mid.sw <= mid.iw + 1 && mid.hero.length > 0 && !/[\u4e00-\u9fff]/.test(mid.hero) && mid.brand !== '研究档案' && mid.brand !== 'Archive' && end.lang === 'en' && end.sw <= end.iw + 1 && end.hero === 'Novel Journey' && end.brand === 'Archive' && !end.wash && !end.anim, JSON.stringify({ mid: { anim: mid.anim, sw: mid.sw, hero: mid.hero, brand: mid.brand }, end }));
    log('mobile decode errors = 0', errs.length === 0, errs.join(' | '));
    await ctx.close();
  }
  console.log(out.join('\n'));
  console.log('\nSUMMARY pass=' + out.filter(x => x.startsWith('PASS')).length + ' fail=' + out.filter(x => x.startsWith('FAIL')).length);
  await b.close();
})();
