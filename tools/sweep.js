const { chromium } = require('playwright-core');
const EXEC = process.env.CHROME || require("os").homedir() + "/Library/Caches/ms-playwright/chromium-1248/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing";
const URL = "http://127.0.0.1:8412/index.html";
(async () => {
  const b = await chromium.launch({ executablePath: EXEC, headless: true });
  for (const [w,h] of [[320,680],[360,780],[390,844],[768,1024],[1024,768],[1280,800],[1440,900],[1920,1080]]) {
    const ctx = await b.newContext({ viewport: { width: w, height: h } });
    const p = await ctx.newPage(); const errs = [];
    p.on('pageerror', e => errs.push(e.message));
    await p.goto(URL, { waitUntil: 'networkidle' }); await p.waitForTimeout(2700);
    const r = await p.evaluate(async () => {
      // trigger all images load by scrolling through
      const imgs = [...document.querySelectorAll('img')];
      imgs.forEach(i => i.loading = 'eager');
      await new Promise(res => { let y = 0; const step = () => { y += innerHeight; scrollTo(0, y); if (y < document.documentElement.scrollHeight) setTimeout(step, 30); else setTimeout(res, 600); }; step(); });
      return {
        sw: document.documentElement.scrollWidth, iw: innerWidth,
        brokenImgs: imgs.filter(i => i.getAttribute('src') && (!i.complete || i.naturalWidth === 0)).length,
        h1: document.querySelectorAll('h1').length, imgsMissingAlt: imgs.filter(i => !i.hasAttribute('alt')).length,
        loader: getComputedStyle(document.querySelector('#loader')).display,
        docH: document.documentElement.scrollHeight
      };
    });
    console.log(`${w}x${h}`, JSON.stringify(r), 'errs=' + errs.length);
    await ctx.close();
  }
  await b.close();
})();
