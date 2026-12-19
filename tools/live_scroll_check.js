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
    await p.waitForTimeout(3200);
    await p.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; scrollTo(0, 2500); }); await p.waitForTimeout(500);
    const before = await p.evaluate(() => ({ y: scrollY, max: document.documentElement.scrollHeight - innerHeight, ctr: document.querySelector('#paperCounter').textContent.trim(), js: (document.querySelector('script[src*="main.js"]') || {}).src }));
    await p.evaluate(() => document.querySelector('#langBtn').click()); await p.waitForTimeout(500);
    const en = await p.evaluate(() => ({ y: scrollY, max: document.documentElement.scrollHeight - innerHeight, ctr: document.querySelector('#paperCounter').textContent.trim(), lang: document.documentElement.lang, title: document.title }));
    await p.evaluate(() => document.querySelector('#langBtn').click()); await p.waitForTimeout(450);
    const zh = await p.evaluate(() => ({ y: scrollY, max: document.documentElement.scrollHeight - innerHeight, ctr: document.querySelector('#paperCounter').textContent.trim(), lang: document.documentElement.lang }));
    console.log('LIVE_SCROLL', JSON.stringify({ before, en, zh, jumpedToBottom: en.y > en.max - 60, errs: errs.slice(0, 2) }));
  } catch (e) { console.log('LIVE_BLOCKED', e.message.slice(0, 160)); }
  await b.close();
})();
