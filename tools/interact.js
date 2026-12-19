const { chromium } = require('playwright-core');
const EXEC = process.env.CHROME || require("os").homedir() + "/Library/Caches/ms-playwright/chromium-1248/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing";
(async () => {
  const b = await chromium.launch({ executablePath: EXEC, headless: true });
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, permissions: ['clipboard-read', 'clipboard-write'] });
  const p = await ctx.newPage(); const errs = [];
  p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  p.on('pageerror', e => errs.push(e.message));
  await p.goto("http://127.0.0.1:8412/index.html", { waitUntil: "networkidle" });
  await p.waitForTimeout(2800);
  await p.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; });
  const pinTop = await p.evaluate(() => document.querySelector('#researchPin').getBoundingClientRect().top + scrollY);
  await p.evaluate(y => scrollTo(0, y + 10), pinTop);
  await p.waitForTimeout(900);
  // next button
  await p.click('#paperNext');
  await p.waitForTimeout(1400);
  console.log('AFTER NEXT', JSON.stringify(await p.evaluate(() => ({ y: Math.round(scrollY), ctr: document.querySelector('#paperCounter').textContent, tx: document.querySelector('#researchTrack').style.getPropertyValue('--tx') }))));
  // open paper 2 modal via click
  await p.evaluate(() => document.querySelector('.paper[data-paper="p2"]').click());
  await p.waitForTimeout(1300);
  await p.evaluate(() => { document.querySelector('.modal-scroll').scrollTop = 520; });
  await p.waitForTimeout(600);
  await p.screenshot({ path: 'shots/15-modal-scroll.png' });
  console.log('MODAL', JSON.stringify(await p.evaluate(() => ({ open: document.querySelector('#modal').classList.contains('open'), active: document.activeElement.className, title: document.querySelector('#modalTitle')?.textContent, bodyOverflow: getComputedStyle(document.body).overflow }))));
  await p.keyboard.press('Escape');
  await p.waitForTimeout(800);
  console.log('CLOSED', JSON.stringify(await p.evaluate(() => ({ open: document.querySelector('#modal').classList.contains('open') }))));
  // scramble nav hover
  await p.evaluate(() => scrollTo(0, 0));
  await p.waitForTimeout(900);
  await p.evaluate(() => document.querySelector('#nav').classList.remove('hidden'));
  const before = await p.evaluate(() => document.querySelector('.nav-links a').textContent);
  await p.hover('.nav-links a');
  await p.waitForTimeout(120);
  const during = await p.evaluate(() => document.querySelector('.nav-links a').textContent);
  await p.waitForTimeout(650);
  const after = await p.evaluate(() => document.querySelector('.nav-links a').textContent);
  console.log('SCRAMBLE', JSON.stringify({ before, during, after }));
  // email copy
  await p.evaluate(() => document.querySelector('#emailBtn').scrollIntoView({ block: 'center' }));
  await p.waitForTimeout(700);
  await p.click('#emailBtn');
  await p.waitForTimeout(300);
  const copied = await p.evaluate(() => ({ label: document.querySelector('.email-copy').textContent, clip: navigator.clipboard.readText ? 'n/a' : '' }));
  console.log('EMAIL', JSON.stringify(copied));
  await p.screenshot({ path: 'shots/16-contact.png' });
  // footer
  await p.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
  await p.waitForTimeout(900);
  await p.screenshot({ path: 'shots/17-footer.png' });
  console.log('ERRS', JSON.stringify(errs));
  await b.close();
})();
