const { chromium } = require('playwright-core');
const EXEC = process.env.CHROME || require("os").homedir() + "/Library/Caches/ms-playwright/chromium-1248/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing";
const BASE = "http://127.0.0.1:8412/";
const sleep = ms => new Promise(r => setTimeout(r, ms));
const settleLang = async p => { await p.waitForFunction(() => !document.documentElement.classList.contains('lang-anim'), null, { timeout: 3000 }).catch(() => {}); await new Promise(r => setTimeout(r, 60)); };

(async () => {
  const b = await chromium.launch({ executablePath: EXEC, headless: true });
  const out = [];
  const log = (n, ok, x = '') => out.push((ok ? 'PASS ' : 'FAIL ') + n + (x ? ' :: ' + x : ''));

  // ---------- Desktop instant toggle ----------
  {
    const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
    const p = await ctx.newPage(); const errs = [];
    p.on('pageerror', e => errs.push(e.message));
    p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
    p.on('requestfailed', r => { if (((r.failure() || {}).errorText || '') === 'net::ERR_ABORTED') return; errs.push('REQFAIL ' + r.url()); });
    let loads = 0; p.on('load', () => loads++);
    await p.goto(BASE, { waitUntil: 'networkidle' }); await sleep(3400);
    const zh = await p.evaluate(() => ({
      lang: document.documentElement.lang, dataLang: document.documentElement.dataset.lang, title: document.title,
      hero: document.querySelector('.hero-title .line-in').textContent, brand: document.querySelector('.brand-name').textContent,
      btn: document.querySelector('#langBtn').textContent.trim(), heroEnClass: document.querySelector('.hero-title').classList.contains('hero-title-en'),
      heroZhClass: document.querySelector('.hero-title').classList.contains('hero-title-zh'),
      saved: localStorage.getItem('archive-lang'), url: location.pathname + location.search, ready: document.documentElement.classList.contains('i18n-ready')
    }));
    log('default is Chinese single page', zh.lang === 'zh-CN' && zh.dataLang === 'zh' && zh.hero === 'Novel Journey' && zh.btn === 'EN' && zh.heroEnClass && !zh.heroZhClass && zh.ready, JSON.stringify(zh));

    const loadsBefore = loads;
    await p.click('#langBtn'); await settleLang(p);
    const en = await p.evaluate(() => {
      const clone = document.body.cloneNode(true);
      clone.querySelectorAll('#langBtn,#loader,.cursor,#modal,.motion-toggle,#cmdOverlay').forEach(n => n.remove());
      const t = clone.innerText || '';
      const cjk = t.match(/[\u4e00-\u9fff]/g) || [];
      const lines = [...document.querySelectorAll('.hero-title .line')].map(l => Math.round(l.getBoundingClientRect().height));
      return {
        lang: document.documentElement.lang, dataLang: document.documentElement.dataset.lang, title: document.title,
        heroLines: [...document.querySelectorAll('.hero-title .line-in')].map(e => e.textContent),
        heroEnClass: document.querySelector('.hero-title').classList.contains('hero-title-en'),
        brand: document.querySelector('.brand-name').textContent, btn: document.querySelector('#langBtn').textContent.trim(),
        desc: document.querySelector('meta[name="description"]').content.slice(0, 30),
        ogt: document.querySelector('meta[property="og:title"]').content.slice(0, 20),
        saved: localStorage.getItem('archive-lang'), url: location.pathname + location.search,
        cjkCount: cjk.length, cjkSample: [...new Set(cjk)].slice(0, 8),
        lines, sw: document.documentElement.scrollWidth, iw: innerWidth,
        titleRight: Math.round(document.querySelector('.hero-title').getBoundingClientRect().right)
      };
    });
    log('click switches to English instantly (no reload)', loads === loadsBefore && en.lang === 'en' && en.title.startsWith('Research Archive'), JSON.stringify({ loadsBefore, loads, url: en.url, title: en.title }));
    log('EN hero/brand/button/meta all swapped', en.heroEnClass && en.heroLines.join(' ') === 'Novel Journey Unites Pioneering Technology' && en.brand === 'Archive' && en.btn === '中文' && en.desc.startsWith('A research archive'), JSON.stringify({ heroLines: en.heroLines, brand: en.brand, btn: en.btn, desc: en.desc, ogt: en.ogt }));
    log('EN page has zero visible CJK', en.cjkCount === 0, JSON.stringify({ cjkCount: en.cjkCount, cjkSample: en.cjkSample }));
    log('preference + URL query stored', en.saved === 'en' && en.url === '/?lang=en', JSON.stringify({ saved: en.saved, url: en.url }));
    log('EN desktop hero single-line & no overflow', en.lines.every(h => h < 140) && en.titleRight <= 1440 && en.sw <= en.iw + 1, JSON.stringify({ lines: en.lines, titleRight: en.titleRight, sw: en.sw, iw: en.iw }));
    await p.mouse.move(760, 430); await sleep(300);
    await p.screenshot({ path: 'shots/i1-en-hero.png' });

    // hover scramble should still work after switch
    const navSel = '.nav-links a';
    const navBefore = await p.evaluate(s => document.querySelector(s).textContent, navSel);
    await p.hover(navSel); await sleep(900);
    const navAfter = await p.evaluate(s => document.querySelector(s).textContent, navSel);
    const navHasOrig = await p.evaluate(s => document.querySelector(s).dataset.orig || '', navSel);
    log('nav scramble still lands on Research after switch', navAfter.trim() === navBefore.trim() , JSON.stringify({ navBefore, navAfter, navHasOrig }));

    // back to Chinese
    await p.evaluate(() => document.querySelector('#nav').classList.remove('hidden'));
    await p.click('#langBtn'); await settleLang(p);
    const zh2 = await p.evaluate(() => {
      const clone = document.body.cloneNode(true);
      clone.querySelectorAll('#langBtn,#loader,.cursor,#modal,.motion-toggle,#cmdOverlay').forEach(n => n.remove());
      const t = clone.innerText || '';
      return {
        lang: document.documentElement.lang, title: document.title, hero: document.querySelectorAll('.hero-title .line-in')[1].innerHTML,
        brand: document.querySelector('.brand-name').textContent, btn: document.querySelector('#langBtn').textContent.trim(),
        heroEnClass: document.querySelector('.hero-title').classList.contains('hero-title-en'),
        heroZhClass: document.querySelector('.hero-title').classList.contains('hero-title-zh'), saved: localStorage.getItem('archive-lang'),
        url: location.pathname + location.search, hasZh: /[\u4e00-\u9fff]/.test(t), hasReadMore: t.includes('查看详情'),
        hasAside: t.includes('代码与实验记录'), ariaBrand: document.querySelector('.brand').getAttribute('aria-label'),
        alt: document.querySelector('.paper img').getAttribute('alt'), desc: document.querySelector('meta[name="description"]').content.slice(0, 12)
      };
    });
    log('switch back to Chinese restores DOM/text/attrs', zh2.lang === 'zh-CN' && zh2.hero === '<em>U</em>nites <em>P</em>ioneering' && zh2.brand === '研究档案' && zh2.btn === 'EN' && zh2.heroEnClass && !zh2.heroZhClass && zh2.hasZh && zh2.hasReadMore && zh2.hasAside && zh2.ariaBrand === '回到顶部' && zh2.alt.startsWith('ParcelBridge-CA 框架') && zh2.saved === 'zh' && zh2.url === '/', JSON.stringify(zh2));

    // modal bilingual while open
    await p.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; });
    const pinTop = await p.evaluate(() => document.querySelector('#researchPin').getBoundingClientRect().top + scrollY);
    await p.evaluate(y => scrollTo(0, y + 8), pinTop); await sleep(700);
    await p.evaluate(() => document.querySelector('.paper[data-paper="p1"]').click()); await sleep(1000);
    const m0 = await p.evaluate(() => ({ h: [...document.querySelectorAll('.m-h')].map(x => x.textContent), p: document.querySelector('.m-p').textContent.slice(0, 16), close: document.querySelector('.modal-close').getAttribute('aria-label') }));
    // scroll modal a bit then switch
    await p.evaluate(() => { document.querySelector('.modal-scroll').scrollTop = 240; });
    await sleep(150);
    await p.evaluate(() => document.querySelector('#langBtn').click()); await settleLang(p);
    const m1 = await p.evaluate(() => ({ h: [...document.querySelectorAll('.m-h')].map(x => x.textContent), p: document.querySelector('.m-p').textContent.slice(0, 14), close: document.querySelector('.modal-close').getAttribute('aria-label'), open: document.querySelector('#modal').classList.contains('open'), scroll: document.querySelector('.modal-scroll').scrollTop, title: document.querySelector('.m-title').textContent, cjk: (/[\u4e00-\u9fff]/.test(document.querySelector('#modalScroll').innerText)) }));
    log('open modal re-renders in English on switch', m1.open && m1.h.join(',') === 'QUESTION,APPROACH,RESULTS' && m1.p.startsWith('Land changes') && m1.close === 'Close details' && !m1.cjk && Math.abs(m1.scroll - 240) < 4 && m1.title === 'ParcelBridge-CA', JSON.stringify({ m0, m1 }));
    await p.screenshot({ path: 'shots/i2-en-modal.png' });
    await p.evaluate(() => document.querySelector('#langBtn').click()); await settleLang(p);
    const m2 = await p.evaluate(() => ({ h: [...document.querySelectorAll('.m-h')].map(x => x.textContent), close: document.querySelector('.modal-close').getAttribute('aria-label'), p: document.querySelector('.m-p').textContent.slice(0, 12) }));
    log('open modal re-renders back to Chinese', m2.h[0] === '问题 / QUESTION' && m2.close === '关闭详情' && /[\u4e00-\u9fff]/.test(m2.p), JSON.stringify(m2));
    await p.keyboard.press('Escape'); await sleep(600);

    // after switch, pinned horizontal pan + next button still work
    await p.evaluate(() => document.querySelector('#langBtn').click()); await settleLang(p); // to EN
    await p.evaluate(y => scrollTo(0, y + 8), pinTop); await sleep(500);
    const c0 = await p.textContent('#paperCounter');
    await p.click('#paperNext'); await sleep(900);
    const c1 = await p.textContent('#paperCounter');
    const car = await p.evaluate(() => ({ left: Math.round(document.querySelector('#researchTrack').scrollLeft), cur: document.querySelector('.paper.is-current')?.dataset.paper }));
    log('EN carousel next button still works', c0.trim() === '01 / 07' && c1.trim() === '02 / 07' && car.left > 0 && car.cur === 'p2', JSON.stringify({ c0, c1, car }));
    log('desktop console errors = 0', errs.length === 0, errs.join(' | '));

    // reload keeps English
    await p.reload({ waitUntil: 'networkidle' }); await sleep(3300);
    const r = await p.evaluate(() => ({ title: document.title, lang: document.documentElement.lang, hero: document.querySelector('.hero-title .line-in').textContent, visible: getComputedStyle(document.querySelector('main')).visibility, ready: document.documentElement.classList.contains('i18n-ready'), ctr: document.querySelector('#paperCounter').textContent }));
    log('reload boots directly in English', r.lang === 'en' && r.title.startsWith('Research Archive') && r.hero === 'Novel Journey' && r.visible === 'visible' && r.ready, JSON.stringify(r));
    await p.screenshot({ path: 'shots/i3-en-reload.png' });
    await ctx.close();
  }

  // ---------- EN switching on mobile ----------
  for (const w of [390, 320]) {
    const ctx = await b.newContext({ viewport: { width: w, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    const p = await ctx.newPage(); const errs = [];
    p.on('pageerror', e => errs.push(e.message));
    await p.goto(BASE, { waitUntil: 'networkidle' }); await sleep(3200);
    await p.click('#langBtn'); await settleLang(p);
    const r = await p.evaluate(() => ({
      lang: document.documentElement.lang, sw: document.documentElement.scrollWidth, iw: innerWidth,
      lines: [...document.querySelectorAll('.hero-title .line')].map(l => Math.round(l.getBoundingClientRect().height)),
      over: Math.max(...[...document.querySelectorAll('.hero-title .line-in')].map(e => e.getBoundingClientRect().right)) > innerWidth + 1,
      navRight: Math.round(document.querySelector('.nav-right').getBoundingClientRect().right)
    }));
    log(`mobile ${w}px instant EN switch no overflow, title single-line`, r.lang === 'en' && r.sw <= r.iw + 1 && !r.over && r.lines.every(h => h < 75) && r.navRight <= w, JSON.stringify(r));
    if (w === 390) await p.screenshot({ path: 'shots/i4-en-mobile.png' });
    await ctx.close();
  }

  // ---------- Query param / reduced motion / en.html redirect ----------
  {
    const ctx = await b.newContext({ viewport: { width: 1280, height: 800 } });
    const p = await ctx.newPage();
    await p.goto(BASE + '?lang=en', { waitUntil: 'networkidle' }); await sleep(800);
    const q = await p.evaluate(() => ({ lang: document.documentElement.lang, saved: localStorage.getItem('archive-lang'), hero: document.querySelector('.hero-title .line-in').textContent }));
    log('?lang=en forces English on first visit', q.lang === 'en' && q.saved === 'en' && q.hero === 'Novel Journey', JSON.stringify(q));
    await p.goto(BASE + 'en.html', { waitUntil: 'networkidle' }); await sleep(800);
    const red = await p.evaluate(() => ({ path: location.pathname + location.search, lang: document.documentElement.lang }));
    log('legacy en.html redirects to single page in English', red.path === '/?lang=en' && red.lang === 'en', JSON.stringify(red));
    await ctx.close();
  }
  {
    const ctx = await b.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' });
    const p = await ctx.addInitScript(() => { try { localStorage.setItem('archive-lang', 'en'); } catch (e) {} });
    const pg = await ctx.newPage(); const errs = [];
    pg.on('pageerror', e => errs.push(e.message));
    await pg.goto(BASE, { waitUntil: 'networkidle' }); await sleep(900);
    const r = await pg.evaluate(() => ({ lang: document.documentElement.lang, title: document.title, visible: getComputedStyle(document.querySelector('main')).visibility, loader: getComputedStyle(document.querySelector('#loader')).display, hero: document.querySelector('.hero-title .line-in').textContent, btn: document.querySelector('#langBtn').textContent.trim() }));
    log('reduced-motion + saved EN: no blank, English applied', r.lang === 'en' && r.title.startsWith('Research Archive') && r.visible === 'visible' && r.loader === 'none' && r.hero === 'Novel Journey' && r.btn === '中文', JSON.stringify(r));
    log('reduced-motion errors = 0', errs.length === 0, errs.join(' | '));
    await ctx.close();
  }
  console.log(out.join('\n'));
  console.log('\nSUMMARY pass=' + out.filter(x => x.startsWith('PASS')).length + ' fail=' + out.filter(x => x.startsWith('FAIL')).length);
  await b.close();
})();
