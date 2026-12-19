const { chromium } = require('playwright-core');
const EXEC = process.env.CHROME || require("os").homedir() + "/Library/Caches/ms-playwright/chromium-1248/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing";
const URL = "http://127.0.0.1:8412/index.html";
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await chromium.launch({ executablePath: EXEC, headless: true });
  const out = [];
  const log = (n, ok, x='') => out.push((ok?'PASS ':'FAIL ')+n+(x?' :: '+x:''));
  {
    const p = await b.newPage({ viewport: { width: 1440, height: 900 } }); const errs = [];
    p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type()==='error') errs.push(m.text()); });
    await p.goto(URL, { waitUntil: 'networkidle' }); await sleep(3400);
    let st = await p.evaluate(() => ({ topOp: getComputedStyle(document.querySelector('.hero-top')).opacity, imgLoaded: [...document.querySelectorAll('.paper-fig img, .sys-media img')].filter(i => i.classList.contains('loaded')).length, imgTotal: document.querySelectorAll('.paper-fig img, .sys-media img').length }));
    log('hero-top revealed', parseFloat(st.topOp) > 0.95, JSON.stringify(st));
    await p.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; });
    const pinTop = await p.evaluate(() => document.querySelector('#researchPin').getBoundingClientRect().top + scrollY);
    await p.evaluate(y => scrollTo(0, y + 10), pinTop); await sleep(800);
    let f0 = await p.evaluate(() => [...document.querySelectorAll('.paper')].map(c => ({ off: c.style.getPropertyValue('--off'), op: getComputedStyle(c).opacity })));
    log('paper focus: current card off=0, neighbour dimmed', parseFloat(f0[0].off) < 0.02 && parseFloat(f0[1].off) > 0.8 && parseFloat(f0[0].op) > 0.98 && parseFloat(f0[1].op) < 0.65, JSON.stringify(f0.slice(0,2)));
    await p.click('#paperNext'); await sleep(900);
    let f1 = await p.evaluate(() => [...document.querySelectorAll('.paper')].map(c => parseFloat(c.style.getPropertyValue('--off') || 0)));
    log('paper focus shifts to 2nd card', f1[1] < 0.05 && f1[0] > 0.3, JSON.stringify(f1.map(v=>v.toFixed(2))));
    log('counter bump class applied', await p.evaluate(() => document.querySelector('#paperCounter').classList.contains('bump')));
    // ideas hover lift
    const ideasY = await p.evaluate(() => document.querySelector('#ideas').getBoundingClientRect().top + scrollY);
    await p.evaluate(y => scrollTo(0, y - 40), ideasY); await sleep(1200);
    const idea = p.locator('.idea').nth(1); const box = await idea.boundingBox();
    await p.mouse.move(box.x + box.width/2, box.y + box.height/2); await sleep(700);
    const tr = await p.evaluate(() => getComputedStyle(document.querySelectorAll('.idea')[1]).transform);
    log('idea card lifts on hover', tr.includes('matrix') && !tr.includes('1, 0, 0, 1, 0, 0'), tr);
    // about info + news stagger visible
    const aY = await p.evaluate(() => document.querySelector('#about').getBoundingClientRect().top + scrollY);
    await p.evaluate(y => scrollTo(0, y - 20), aY); await sleep(1600);
    const aboutVis = await p.evaluate(() => ({ rows: [...document.querySelectorAll('.info-row')].map(r => parseFloat(getComputedStyle(r).opacity)), news: [...document.querySelectorAll('.news li')].map(r => parseFloat(getComputedStyle(r).opacity)) }));
    log('info rows & news items visible after reveal', aboutVis.rows.every(v => v > .95) && aboutVis.news.every(v => v > .95), JSON.stringify(aboutVis));
    // scope stagger visible
    await p.evaluate(() => { const s = document.querySelector('#methods'); scrollTo(0, s.getBoundingClientRect().top + scrollY + s.offsetHeight - innerHeight * 0.9); });
    await sleep(1600);
    const scopeVis = await p.evaluate(() => [...document.querySelectorAll('.scope-col li')].map(l => parseFloat(getComputedStyle(l).opacity)));
    log('scope list items visible', scopeVis.every(v => v > .95), JSON.stringify(scopeVis));
    log('desktop errors = 0', errs.length === 0, errs.join(' | '));
    await p.close();
  }
  // reduced mode: images visible
  {
    const ctx = await b.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' });
    const p = await ctx.newPage(); await p.goto(URL, { waitUntil: 'networkidle' }); await sleep(1200);
    const r = await p.evaluate(() => ({ imgs: [...document.querySelectorAll('.paper-fig img, .sys-media img')].map(i => parseFloat(getComputedStyle(i).opacity)), top: parseFloat(getComputedStyle(document.querySelector('.hero-top')).opacity), paperOp: parseFloat(getComputedStyle(document.querySelector('.paper')).opacity) }));
    log('reduced mode: hero-top, papers, images all visible', r.top > .95 && r.imgs.every(v => v > .95) && r.paperOp > .95, JSON.stringify({top:r.top, paper:r.paperOp, imgsMin: Math.min(...r.imgs)}));
    await ctx.close();
  }
  // mobile scroll focus
  {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    const p = await ctx.newPage(); const errs = [];
    p.on('pageerror', e => errs.push(e.message));
    await p.goto(URL, { waitUntil: 'networkidle' }); await sleep(3000);
    await p.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; const t = document.querySelector('#researchTrack'); scrollTo(0, t.getBoundingClientRect().top + scrollY - 120); });
    await sleep(500);
    await p.evaluate(() => { const t = document.querySelector('#researchTrack'); t.scrollTo({ left: t.scrollWidth * 0.5, behavior: 'auto' }); });
    await sleep(600);
    const m = await p.evaluate(() => ({ ctr: document.querySelector('#paperCounter').textContent.trim(), offs: [...document.querySelectorAll('.paper')].map(c => parseFloat(c.style.getPropertyValue('--off') || 0)) }));
    log('mobile horizontal scroll updates focus + counter', /^0[2-6]/.test(m.ctr) && m.offs.some(o => o < 0.08), JSON.stringify({ctr:m.ctr, offs:m.offs.map(v=>v.toFixed(2))}));
    log('mobile errors = 0', errs.length === 0, errs.join(' | '));
    await ctx.close();
  }
  console.log(out.join('\n'));
  console.log('\nSUMMARY pass=' + out.filter(x=>x.startsWith('PASS')).length + ' fail=' + out.filter(x=>x.startsWith('FAIL')).length);
  await b.close();
})();
