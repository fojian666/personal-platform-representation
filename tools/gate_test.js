const { chromium } = require('playwright-core');
const EXEC = process.env.CHROME || require("os").homedir() + "/Library/Caches/ms-playwright/chromium-1248/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing";
(async () => {
  const b = await chromium.launch({ executablePath: EXEC, headless: true });
  const errs = [];
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
  p.on('pageerror', e => errs.push(e.message));
  p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.goto('http://127.0.0.1:8413/login', { waitUntil: 'networkidle' });
  await p.waitForTimeout(1600);
  await p.screenshot({ path: 'shots/g1-gate.png' });
  // empty submit
  await p.click('#submit'); await p.waitForTimeout(300);
  console.log('EMPTY:', JSON.stringify(await p.evaluate(() => ({ msg: document.querySelector('#msg').textContent, cls: document.querySelector('#msg').className, focus: document.activeElement.id }))));
  // wrong key
  await p.fill('#key', 'wrong-key-for-test');
  await p.click('#submit'); await p.waitForTimeout(1000);
  console.log('WRONG:', JSON.stringify(await p.evaluate(() => ({ msg: document.querySelector('#msg').textContent, cls: document.querySelector('#msg').className, disabled: document.querySelector('#submit').disabled, label: document.querySelector('#submitLabel').textContent }))));
  await p.screenshot({ path: 'shots/g2-gate-wrong.png' });
  // right key (uppercase to test server/client case handling)
  await p.fill('#key', (process.env.GATE_KEY || 'mock-gate-key').toUpperCase());
  await p.keyboard.press('Enter');
  await p.waitForTimeout(450);
  await p.screenshot({ path: 'shots/g3-gate-granted.png' });
  console.log('GRANTED:', JSON.stringify(await p.evaluate(() => ({ msg: document.querySelector('#msg').textContent, cls: document.querySelector('#msg').className, granted: document.body.classList.contains('granted'), label: document.querySelector('#submitLabel').textContent }))));
  await p.waitForTimeout(1200);
  // mobile
  const c2 = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const m = await c2.newPage();
  await m.goto('http://127.0.0.1:8413/login', { waitUntil: 'networkidle' }); await m.waitForTimeout(1500);
  const info = await m.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: innerWidth, h: document.querySelector('.gate').scrollHeight, vh: innerHeight }));
  console.log('MOBILE:', JSON.stringify(info));
  await m.screenshot({ path: 'shots/g4-gate-mobile.png' });
  console.log('ERRS:', JSON.stringify(errs));
  await b.close();
})();
