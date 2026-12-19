const { chromium } = require('playwright-core');
const EXEC = process.env.CHROME || require("os").homedir() + "/Library/Caches/ms-playwright/chromium-1248/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing";
const GATE_KEY = process.env.GATE_KEY;
if (!GATE_KEY) { console.error('GATE_KEY env var is required'); process.exit(2); }
(async () => {
  const b = await chromium.launch({ executablePath: EXEC, headless: true });
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } }); const errs = [];
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  try {
    await p.goto('http://47.96.38.154/', { waitUntil: 'domcontentloaded', timeout: 15000 }); await p.waitForTimeout(1500);
    if (/\/login/.test(p.url())) { await p.fill('#key', GATE_KEY); await p.click('#submit'); await p.waitForTimeout(1500); }
    await p.waitForTimeout(3300);
    if (await p.evaluate(() => document.documentElement.lang.startsWith('en'))) {
      await p.evaluate(() => document.querySelector('#langBtn').click());
      await p.waitForFunction(() => !document.documentElement.classList.contains('lang-anim'), null, { timeout: 3000 }).catch(() => {});
    }
    const js = await p.evaluate(() => (document.querySelector('script[src*="main.js"]') || {}).src);
    const t0 = Date.now();
    await p.click('#langBtn'); await p.waitForTimeout(110);
    const mid = await p.evaluate(() => ({ anim: document.documentElement.classList.contains('lang-anim'), wash: !!document.querySelector('.lang-wash'), hero: document.querySelector('.hero-title .line-in').textContent, lang: document.documentElement.lang }));
    await p.waitForFunction(() => !document.documentElement.classList.contains('lang-anim'), null, { timeout: 3000 }).catch(() => {});
    await p.waitForTimeout(80);
    const elapsed = Date.now() - t0;
    const end = await p.evaluate(() => ({ hero: document.querySelector('.hero-title .line-in').textContent, hero2: document.querySelectorAll('.hero-title .line-in')[1].textContent, lang: document.documentElement.lang, wash: !!document.querySelector('.lang-wash'), anim: document.documentElement.classList.contains('lang-anim'), btn: document.querySelector('#langBtn').textContent.trim(), title: document.title }));
    await p.evaluate(() => document.querySelector('#langBtn').click());
    await p.waitForFunction(() => !document.documentElement.classList.contains('lang-anim'), null, { timeout: 3000 }).catch(() => {});
    const back = await p.evaluate(() => ({ hero: document.querySelector('.hero-title .line-in').textContent, lang: document.documentElement.lang, btn: document.querySelector('#langBtn').textContent.trim() }));
    console.log('LIVE_ANIM', JSON.stringify({ js: js.split('/').pop(), mid, elapsed, end, back, errs: errs.slice(0, 2) }));
  } catch (e) { console.log('LIVE_BLOCKED', e.message.slice(0, 160)); }
  await b.close();
})();
