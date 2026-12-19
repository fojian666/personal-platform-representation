const { chromium } = require('playwright-core');
const EXEC = process.env.CHROME || require("os").homedir() + "/Library/Caches/ms-playwright/chromium-1248/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing";
const BASE = "http://47.96.38.154/";
const sleep = ms => new Promise(r => setTimeout(r, ms));
const GATE_KEY = process.env.GATE_KEY;
if (!GATE_KEY) { console.error('GATE_KEY env var is required'); process.exit(2); }
const revealNav = p => p.evaluate(() => { window.scrollBy(0, -120); });
(async () => {
  const b = await chromium.launch({ executablePath: EXEC, headless: true });
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
  const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.goto(BASE + 'login', { waitUntil: 'networkidle' }); await sleep(1200);
  await p.fill('#key', GATE_KEY); await p.evaluate(() => document.querySelector('#submit').click());
  await p.waitForURL(u => !/login/.test(u.pathname), { timeout: 20000 }).catch(() => {});
  await p.waitForLoadState('networkidle'); await sleep(3600);
  const st = await p.evaluate(() => {
    const mt = document.querySelector('#motionToggle');
    const kids = [...document.querySelector('.nav-right').children].map(e => e.id || e.className.split(' ')[0]);
    const br = document.querySelector('.sector-bridge');
    return { url: location.pathname + location.search, cyber: document.documentElement.dataset.cyber,
      styleBtn: !!document.querySelector('#styleToggle'), mtParent: mt && mt.parentElement.className, kids,
      bridge: !!br, bridgeText: br && br.innerText.replace(/\s+/g,' ').trim(),
      hud: getComputedStyle(document.querySelector('.hero-hud')).display,
      ver: (document.querySelector('script[src*="main.js"]')||{}).src.split('?')[1],
      sw: document.documentElement.scrollWidth, iw: innerWidth };
  });
  console.log('LIVE_STATE ' + JSON.stringify(st));
  await p.evaluate(() => { document.documentElement.style.scrollBehavior='auto'; const y = document.querySelector('.sector-bridge').getBoundingClientRect().top + scrollY; scrollTo(0, y - 500); });
  await sleep(900); await p.screenshot({ path: 'shots/live-bridge.png' });
  await p.evaluate(() => scrollTo(0, 2600)); await sleep(700);
  await revealNav(p); await sleep(500);
  const y0 = await p.evaluate(() => scrollY);
  await p.click('#langBtn'); await sleep(1500);
  const en = await p.evaluate(() => ({ lang: document.documentElement.lang, y: scrollY, btn: document.querySelector('#langBtn').textContent.trim(), mt: document.querySelector('#motionToggle').textContent.trim(), br: document.querySelector('.sector-bridge').innerText.replace(/\s+/g,' ').trim() }));
  console.log('LIVE_EN ' + JSON.stringify({ y0, ...en }));
  await revealNav(p); await sleep(400);
  await p.click('#langBtn'); await sleep(1500);
  const zh = await p.evaluate(() => ({ lang: document.documentElement.lang, y: scrollY, btn: document.querySelector('#langBtn').textContent.trim() }));
  console.log('LIVE_ZH ' + JSON.stringify(zh));
  // motion toggle from nav on live
  await revealNav(p); await sleep(400);
  await p.click('#motionToggle'); await sleep(500);
  const m1 = await p.evaluate(() => ({ reduced: document.documentElement.classList.contains('reduced'), label: document.querySelector('#motionToggle').textContent.trim() }));
  await revealNav(p); await sleep(400);
  await p.click('#motionToggle'); await sleep(500);
  const m2 = await p.evaluate(() => ({ reduced: document.documentElement.classList.contains('reduced'), label: document.querySelector('#motionToggle').textContent.trim() }));
  console.log('LIVE_MOTION ' + JSON.stringify({ m1, m2 }));
  console.log('LIVE_ERRORS ' + errs.length + ' ' + errs.join(' | '));
  await b.close();
})();
