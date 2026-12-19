const { chromium } = require('playwright-core');
const path = require('path');
const EXEC = process.env.CHROME || require("os").homedir() + "/Library/Caches/ms-playwright/chromium-1248/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing";
const URL = "http://127.0.0.1:8412/index.html";
(async () => {
  const browser = await chromium.launch({ executablePath: EXEC, headless: true });
  const errors = [];
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  page.on('console', m => { if (m.type() === 'error') errors.push('CONSOLE: ' + m.text()); });
  page.on('pageerror', e => errors.push('PAGEERROR: ' + e.message));
  page.on('requestfailed', r => errors.push('REQFAIL: ' + r.url()));
  await page.goto(URL, { waitUntil: 'networkidle' });
  await page.waitForTimeout(3600);
  await page.mouse.move(760, 430);
  await page.waitForTimeout(600);
  await page.screenshot({ path: 'shots/01-hero.png' });
  await page.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; });
  const info = await page.evaluate(() => ({
    title: document.title,
    h: document.documentElement.scrollHeight,
    pinTop: document.querySelector('#researchPin').offsetTop,
    pinH: document.querySelector('#researchPin').offsetHeight,
    trackW: document.querySelector('#researchTrack').scrollWidth,
    vh: innerHeight
  }));
  console.log('INFO', JSON.stringify(info));

  // research start
  const pinTop = await page.evaluate(() => document.querySelector('#researchPin').getBoundingClientRect().top + scrollY);
  await page.evaluate(y => scrollTo(0, y), pinTop - 60);
  await page.waitForTimeout(1400);
  await page.screenshot({ path: 'shots/02-research-intro.png' });

  await page.evaluate(y => scrollTo(0, y), pinTop + 10);
  await page.waitForTimeout(1200);
  await page.screenshot({ path: 'shots/03-research-pin-0.png' });

  const pinDist = await page.evaluate(() => document.querySelector('#researchPin').offsetHeight - innerHeight);
  await page.evaluate(([y]) => scrollTo(0, y), [pinTop + pinDist * 0.5]);
  await page.waitForTimeout(1200);
  await page.screenshot({ path: 'shots/04-research-pin-mid.png' });

  await page.evaluate(([y]) => scrollTo(0, y), [pinTop + pinDist * 0.82]);
  await page.waitForTimeout(1200);
  await page.screenshot({ path: 'shots/05-research-pin-late.png' });

  // open modal on current paper (click the most centered paper)
  const clicked = await page.evaluate(() => {
    const cards = [...document.querySelectorAll('.paper')];
    const cx = innerWidth/2; let best=cards[0], bd=1e9;
    cards.forEach(c => { const r = c.getBoundingClientRect(); const d = Math.abs(r.left + r.width/2 - cx); if (d<bd){bd=d;best=c;} });
    const r = best.getBoundingClientRect();
    return { x: r.left + r.width*0.62, y: r.top + r.height*0.5 };
  });
  await page.mouse.move(clicked.x, clicked.y);
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'shots/06-paper-hover.png' });
  await page.mouse.click(clicked.x, clicked.y);
  await page.waitForTimeout(1300);
  await page.screenshot({ path: 'shots/07-modal.png' });
  await page.keyboard.press('Escape');
  await page.waitForTimeout(900);

  // numbers
  const numsY = await page.evaluate(() => document.querySelector('.numbers').getBoundingClientRect().top + scrollY);
  await page.evaluate(y => scrollTo(0, y - 120), numsY);
  await page.waitForTimeout(1900);
  await page.screenshot({ path: 'shots/08-numbers.png' });

  // systems
  const sysY = await page.evaluate(() => document.querySelector('#systems').getBoundingClientRect().top + scrollY);
  await page.evaluate(y => scrollTo(0, y - 40), sysY);
  await page.waitForTimeout(1300);
  await page.screenshot({ path: 'shots/09-systems.png' });
  await page.evaluate(y => scrollTo(0, y + 640), sysY);
  await page.waitForTimeout(1200);
  await page.screenshot({ path: 'shots/10-systems-2.png' });

  // methods
  const mY = await page.evaluate(() => document.querySelector('#methods').getBoundingClientRect().top + scrollY);
  await page.evaluate(y => scrollTo(0, y - 60), mY);
  await page.waitForTimeout(1300);
  await page.screenshot({ path: 'shots/11-methods.png' });
  await page.evaluate(y => scrollTo(0, y + 520), mY);
  await page.waitForTimeout(1200);
  await page.screenshot({ path: 'shots/12-methods-2.png' });

  // about
  const aY = await page.evaluate(() => document.querySelector('#about').getBoundingClientRect().top + scrollY);
  await page.evaluate(y => scrollTo(0, y - 20), aY);
  await page.waitForTimeout(1300);
  await page.screenshot({ path: 'shots/13-about.png' });
  const fY = await page.evaluate(() => document.querySelector('.footer-mark').getBoundingClientRect().top + scrollY);
  await page.evaluate(y => scrollTo(0, y - 240), fY);
  await page.waitForTimeout(1200);
  await page.screenshot({ path: 'shots/14-footer.png' });

  console.log('ERRORS', JSON.stringify(errors, null, 1));
  await browser.close();
})();
