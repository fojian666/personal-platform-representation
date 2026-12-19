const { chromium } = require('playwright-core');
const EXEC = process.env.CHROME || require("os").homedir() + "/Library/Caches/ms-playwright/chromium-1248/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing";
const BASE = "http://127.0.0.1:8412/";
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await chromium.launch({ executablePath: EXEC, headless: true });
  const out = [];
  const log = (n, ok, x = '') => out.push((ok ? 'PASS ' : 'FAIL ') + n + (x ? ' :: ' + x : ''));

  // ---- EN page desktop ----
  {
    const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
    const p = await ctx.newPage(); const errs = [];
    p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
    await p.goto(BASE + 'en.html', { waitUntil: 'networkidle' }); await sleep(3400);
    await p.mouse.move(780, 440); await sleep(300);
    await p.screenshot({ path: 'shots/e1-hero.png' });
    const info = await p.evaluate(() => {
      const clone = document.body.cloneNode(true); clone.querySelectorAll('.lang-switch').forEach(n => n.remove());
      const t = clone.innerText + ' ' + document.title;
      const cjk = (t.match(/[\u4e00-\u9fff]/g) || []);
      const title = document.querySelector('.hero-title').getBoundingClientRect();
      return { lang: document.documentElement.lang, title: document.title, cjkCount: cjk.length, cjk: [...new Set(cjk)].slice(0, 12), sw: document.documentElement.scrollWidth, iw: innerWidth, h1w: Math.round(title.width), lineHeights: [...document.querySelectorAll('.hero-title .line')].map(l => Math.round(l.getBoundingClientRect().height)), titleRight: Math.round(title.right) };
    });
    log('EN page has zero CJK characters in visible text', info.cjkCount === 0, JSON.stringify(info));
    log('EN hero lines single-line (no wrap)', info.lineHeights.every(h => h < 140), JSON.stringify(info.lineHeights));
    await p.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; });
    const pinTop = await p.evaluate(() => document.querySelector('#researchPin').getBoundingClientRect().top + scrollY);
    await p.evaluate(y => scrollTo(0, y + 10), pinTop); await sleep(900);
    await p.screenshot({ path: 'shots/e2-research.png' });
    await p.evaluate(() => document.querySelector('.paper[data-paper="p1"]').click()); await sleep(1200);
    const modal = await p.evaluate(() => ({ open: document.querySelector('#modal').classList.contains('open'), title: document.querySelector('#modalTitle').textContent, hs: [...document.querySelectorAll('.m-h')].map(h => h.textContent), text: document.querySelector('#modalScroll').innerText }));
    log('EN modal uses English content', modal.open && modal.hs.includes('QUESTION') && modal.hs.includes('APPROACH') && modal.hs.includes('RESULTS') && modal.text.includes('Urban cellular automata'), JSON.stringify({ title: modal.title, hs: modal.hs }));
    await p.screenshot({ path: 'shots/e3-modal.png' });
    await p.keyboard.press('Escape'); await sleep(700);
    const sysY = await p.evaluate(() => document.querySelector('#systems').getBoundingClientRect().top + scrollY);
    await p.evaluate(y => scrollTo(0, y - 40), sysY); await sleep(1100);
    await p.screenshot({ path: 'shots/e4-systems.png' });
    const ideasY = await p.evaluate(() => document.querySelector('#ideas').getBoundingClientRect().top + scrollY);
    await p.evaluate(y => scrollTo(0, y - 40), ideasY); await sleep(1100);
    await p.screenshot({ path: 'shots/e5-ideas.png' });
    log('EN console errors = 0', errs.length === 0, errs.join(' | '));

    // toggle to Chinese from EN
    await p.evaluate(() => scrollTo(0, 0)); await sleep(600);
    await p.evaluate(() => document.querySelector('#nav').classList.remove('hidden'));
    const before = await p.evaluate(() => location.pathname);
    await p.click('.lang-switch'); await sleep(900);
    const after = await p.evaluate(() => ({ path: location.pathname, lang: document.documentElement.lang, saved: localStorage.getItem('archive-lang'), title: document.title }));
    log('EN -> 中文 toggle works and remembers choice', before.endsWith('en.html') && after.path.endsWith('index.html') && after.lang.startsWith('zh') && after.saved === 'zh', JSON.stringify(after));
    // visiting en.html with saved zh should bounce back to zh
    await p.goto(BASE + 'en.html', { waitUntil: 'domcontentloaded' }); await sleep(900);
    const bounced = await p.evaluate(() => location.pathname);
    log('saved zh preference redirects en.html to zh index', bounced.endsWith('index.html'), bounced);
    // toggle to EN from zh
    await p.evaluate(() => document.querySelector('#nav').classList.remove('hidden'));
    await p.click('.lang-switch'); await sleep(900);
    const after2 = await p.evaluate(() => ({ path: location.pathname, lang: document.documentElement.lang, saved: localStorage.getItem('archive-lang') }));
    log('中文 -> EN toggle works and remembers choice', after2.path.endsWith('en.html') && after2.lang === 'en' && after2.saved === 'en', JSON.stringify(after2));
    await p.goto(BASE + 'index.html', { waitUntil: 'domcontentloaded' }); await sleep(900);
    const bounced2 = await p.evaluate(() => location.pathname);
    log('saved en preference redirects index.html to en.html', bounced2.endsWith('en.html'), bounced2);
    await ctx.close();
  }

  // ---- EN mobile widths ----
  for (const w of [390, 320]) {
    const ctx = await b.newContext({ viewport: { width: w, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    const p = await ctx.newPage(); const errs = [];
    p.on('pageerror', e => errs.push(e.message));
    await p.goto(BASE + 'en.html', { waitUntil: 'networkidle' }); await sleep(3200);
    const r = await p.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: innerWidth, lines: [...document.querySelectorAll('.hero-title .line')].map(l => Math.round(l.getBoundingClientRect().height)), titleOverflow: Math.max(...[...document.querySelectorAll('.hero-title .line-in')].map(e => e.getBoundingClientRect().right)) > innerWidth }));
    log(`EN mobile ${w}px no overflow & title lines stay on one line`, r.sw <= r.iw && !r.titleOverflow && r.lines.every(h => h < 70), JSON.stringify(r));
    if (w === 390) await p.screenshot({ path: 'shots/e6-mobile-hero.png' });
    await ctx.close();
  }

  // ---- Gate page EN toggle (mock at 8413) ----
  {
    const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
    const p = await ctx.newPage();
    await p.goto('http://127.0.0.1:8413/login', { waitUntil: 'networkidle' }); await sleep(1500);
    const zh = await p.evaluate(() => ({ h1: document.querySelector('#titleText').textContent, btn: document.querySelector('#submitLabel').textContent, langBtn: document.querySelector('#langBtn').textContent }));
    await p.click('#langBtn'); await sleep(400);
    const en = await p.evaluate(() => ({ h1: document.querySelector('#titleText').textContent, btn: document.querySelector('#submitLabel').textContent, langBtn: document.querySelector('#langBtn').textContent, lang: document.documentElement.lang, title: document.title, saved: localStorage.getItem('archive-lang'), aff: document.querySelector('#aff').textContent }));
    log('gate toggle switches to English & stores preference', zh.h1 === '输入访问密钥' && en.h1 === 'Enter access key' && en.lang === 'en' && en.saved === 'en' && en.langBtn === '中文', JSON.stringify({ zh, en }));
    await p.click('#submit'); await sleep(400);
    const m1 = await p.evaluate(() => document.querySelector('#msg').textContent);
    await p.fill('#key', 'wrong-key'); await p.click('#submit'); await sleep(900);
    const m2 = await p.evaluate(() => document.querySelector('#msg').textContent);
    log('gate EN validation messages', m1 === 'Access key required' && /Access denied/.test(m2), JSON.stringify({ m1, m2 }));
    await p.screenshot({ path: 'shots/e7-gate-en.png' });
    await ctx.close();
  }

  console.log(out.join('\n'));
  console.log('\nSUMMARY pass=' + out.filter(x => x.startsWith('PASS')).length + ' fail=' + out.filter(x => x.startsWith('FAIL')).length);
  await b.close();
})();
