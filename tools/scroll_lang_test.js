const { chromium } = require('playwright-core');
const EXEC = process.env.CHROME || require("os").homedir() + "/Library/Caches/ms-playwright/chromium-1248/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing";
const URL = "http://127.0.0.1:8412/index.html";
const sleep = ms => new Promise(r => setTimeout(r, ms));
const settleLang = async p => { await p.waitForFunction(() => !document.documentElement.classList.contains('lang-anim'), null, { timeout: 3000 }).catch(() => {}); await new Promise(r => setTimeout(r, 60)); };

(async () => {
  const b = await chromium.launch({ executablePath: EXEC, headless: true });
  const out = []; const log = (n, ok, x = '') => out.push((ok ? 'PASS ' : 'FAIL ') + n + (x ? ' :: ' + x : ''));
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } }); const errs = [];
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.goto(URL, { waitUntil: 'networkidle' }); await sleep(3400);
  await p.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; });
  const pinPos = await p.evaluate(() => { const el = document.querySelector('#researchPin'); return { top: el.getBoundingClientRect().top + scrollY, height: el.offsetHeight, vh: innerHeight }; });
  const midPin = Math.round(pinPos.top + (pinPos.height - pinPos.vh) * 0.5);
  const tests = [
    ['hero top', 0],
    ['research intro', pinPos.top - 240],
    ['pinned pan 25%', Math.round(pinPos.top + (pinPos.height - pinPos.vh) * 0.25)],
    ['pinned pan 70%', Math.round(pinPos.top + (pinPos.height - pinPos.vh) * 0.70)],
    ['systems', 8200],
    ['methods', 10100],
    ['about', 11700]
  ];
  for (const [name, y] of tests) {
    await p.evaluate(y => scrollTo(0, y), y); await sleep(450);
    const before = await p.evaluate(() => ({ y: scrollY, lang: document.documentElement.lang, maxY: document.documentElement.scrollHeight - innerHeight, ctr: document.querySelector('#paperCounter').textContent.trim(), sec: [...document.querySelectorAll('main section')].find(s => { const r = s.getBoundingClientRect(); return r.top <= 200 && r.bottom > 200; })?.className || '' }));
    await p.click('#langBtn', { force: true }).catch(async () => { await p.evaluate(() => document.querySelector('#langBtn').click()); });
    await settleLang(p);
    const after = await p.evaluate(() => ({ y: scrollY, lang: document.documentElement.lang, maxY: document.documentElement.scrollHeight - innerHeight, ctr: document.querySelector('#paperCounter').textContent.trim(), sec: [...document.querySelectorAll('main section')].find(s => { const r = s.getBoundingClientRect(); return r.top <= 200 && r.bottom > 200; })?.className || '' }));
    const toBot = after.y > after.maxY - 40 && before.y < before.maxY - 400;
    const inPinBefore = before.y > pinPos.top && before.y < pinPos.top + pinPos.height - pinPos.vh;
    const ok = !toBot && Math.abs(after.y - before.y) < 220 && (name.startsWith('pinned') ? after.ctr === before.ctr : true);
    log(`${name}: scroll kept after switch to EN`, ok, JSON.stringify({ before, after }));
    // back to zh, ensure restore
    await p.evaluate(() => document.querySelector('#langBtn').click()); await settleLang(p);
    const back = await p.evaluate(() => ({ y: scrollY, lang: document.documentElement.lang, ctr: document.querySelector('#paperCounter').textContent.trim() }));
    log(`${name}: scroll kept after switch back to ZH`, Math.abs(back.y - before.y) < 12 && back.lang === 'zh-CN' && (name.startsWith('pinned') ? back.ctr === before.ctr : true), JSON.stringify(back));
  }
  // real mouse click on fixed nav while scrolled to mid page
  await p.evaluate(y => scrollTo(0, y), 2500); await sleep(400);
  await p.mouse.move(1380, 42); // near lang button at top? nav may be hidden; use evaluate scroll to 0? check nav
  const ym = await p.evaluate(() => scrollY);
  log('errors = 0', errs.length === 0, errs.join(' | '));
  await p.close();

  // mobile bounce
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const m = await ctx.newPage(); await m.goto(URL, { waitUntil: 'networkidle' }); await sleep(3200);
  await m.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; scrollTo(0, 5200); }); await sleep(400);
  const my0 = await m.evaluate(() => scrollY);
  await m.evaluate(() => document.querySelector('#langBtn').click()); await settleLang(m);
  const my1 = await m.evaluate(() => ({ y: scrollY, max: document.documentElement.scrollHeight - innerHeight, lang: document.documentElement.lang }));
  log('mobile keeps scroll position on switch', my1.lang === 'en' && Math.abs(my1.y - my0) < 120 && my1.y < my1.max - 400, JSON.stringify({ my0, my1 }));
  await ctx.close();
  console.log(out.join('\n'));
  console.log('\nSUMMARY pass=' + out.filter(x => x.startsWith('PASS')).length + ' fail=' + out.filter(x => x.startsWith('FAIL')).length);
  await b.close();
})();
