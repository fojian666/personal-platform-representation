const { chromium } = require('playwright-core');
const EXEC = process.env.CHROME || require("os").homedir() + "/Library/Caches/ms-playwright/chromium-1248/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing";
const URL = "http://127.0.0.1:8412/index.html";
const sleep = ms => new Promise(r => setTimeout(r, ms));
const settle = async p => { await p.waitForFunction(() => !document.documentElement.classList.contains('lang-anim'), null, { timeout: 3000 }).catch(() => {}); await sleep(60); };
(async () => {
  const b = await chromium.launch({ executablePath: EXEC, headless: true });
  const out = []; const log = (n, ok, x = '') => out.push((ok ? 'PASS ' : 'FAIL ') + n + (x ? ' :: ' + x : ''));

  // ---------- fixed B mode (stale A preference and ?cyber=a are ignored) ----------
  {
    const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
    const p = await ctx.newPage(); const errs = [];
    p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
    await p.addInitScript(() => { try { localStorage.setItem('archive-cyber', 'a'); localStorage.setItem('archive-motion', 'on'); } catch (e) {} });
    await p.goto(URL + '?cyber=a', { waitUntil: 'networkidle' }); await sleep(3400);
    await p.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; });
    const st = await p.evaluate(() => {
      const mt = document.querySelector('#motionToggle');
      const r = mt.getBoundingClientRect(); const navR = document.querySelector('.nav-right').getBoundingClientRect();
      const kids = [...document.querySelector('.nav-right').children].map(e => ({ id: e.id || e.className.split(' ')[0], l: Math.round(e.getBoundingClientRect().left) }));
      return {
        cyber: document.documentElement.dataset.cyber, styleBtn: !!document.querySelector('#styleToggle'),
        mtInNav: mt.parentElement.className, mtRect: { top: Math.round(r.top), right: Math.round(r.right), bottom: Math.round(r.bottom) }, navR: { top: Math.round(navR.top), right: Math.round(navR.right) },
        kids, hud: getComputedStyle(document.querySelector('.hero-hud')).display,
        label: mt.textContent.trim(), lang: document.documentElement.lang
      };
    });
    log('Style A removed: fixed cyber B even with stale localStorage and ?cyber=a', st.cyber === 'b' && !st.styleBtn && st.hud === 'flex' && st.cyber === 'b', JSON.stringify({ cyber: st.cyber, styleBtn: st.styleBtn, hud: st.hud }));
    log('#motionToggle sits top-right inside nav-right next to EN and GitHub', st.mtInNav === 'nav-right' && st.mtRect.top < 64 && st.navR.right > 1300 && st.kids.map(k => k.id).join(',') === 'motionToggle,langBtn,nav-cta' && st.kids[0].l < st.kids[1].l && st.kids[1].l < st.kids[2].l, JSON.stringify({ mtRect: st.mtRect, kids: st.kids }));

    // motion toggle still works from the nav
    await p.click('#motionToggle'); await sleep(450);
    const off = await p.evaluate(() => ({ reduced: document.documentElement.classList.contains('reduced'), label: document.querySelector('#motionToggle').textContent.trim() }));
    await p.click('#motionToggle'); await sleep(450);
    const on = await p.evaluate(() => ({ reduced: document.documentElement.classList.contains('reduced'), label: document.querySelector('#motionToggle').textContent.trim() }));
    log('nav Motion button toggles OFF / ON correctly', off.reduced && off.label === 'MOTION OFF' && !on.reduced && on.label === 'MOTION ON', JSON.stringify({ off, on }));

    // 03 -> 04 bridge
    const br = await p.evaluate(() => {
      const el = document.querySelector('.sector-bridge'); const next = el && el.nextElementSibling;
      const tagL = el.querySelector('.bridge-tag'); const tagR = el.querySelector('.bridge-tag-r'); const tr = el.querySelector('.bridge-track');
      const r = el.getBoundingClientRect(); const mr = next.getBoundingClientRect(); const il = el.previousElementSibling;
      const mcs = getComputedStyle(next); const ics = getComputedStyle(il);
      const span = tr.querySelector('span');
      return {
        exists: !!el, beforeMethods: next && next.id === 'methods', afterIdeas: il && il.id === 'ideas',
        height: Math.round(r.height), text: el.innerText.replace(/\s+/g, ' ').trim(),
        pulseAnim: getComputedStyle(span).animationName, trackW: Math.round(tr.getBoundingClientRect().width),
        methodsRadius: mcs.borderTopLeftRadius, ideasPadBottom: ics.paddingBottom,
        bridgeBg: getComputedStyle(el).backgroundImage.slice(0, 40), lineZ: getComputedStyle(el, '::after').backgroundImage.slice(0, 30),
        overlapTags: tagL.getBoundingClientRect().right > tagR.getBoundingClientRect().left
      };
    });
    log('03→04 signal bridge exists between Ideas and Methods with handoff labels and moving pulses', br.exists && br.beforeMethods && br.afterIdeas && br.height >= 100 && /03 → 04/.test(br.text) && /SIGNAL HANDOFF/.test(br.text) && /ENTERING DARK SECTOR/.test(br.text) && /NIGHT_MODE/.test(br.text) && br.pulseAnim === 'bridgePulse' && br.trackW > 40 && !br.overlapTags, JSON.stringify(br));
    log('bridge visually joins sections (Methods square top, reduced Ideas gap, gradient fade)', br.methodsRadius === '0px' && parseFloat(br.ideasPadBottom) < 45 && /linear-gradient/.test(br.bridgeBg), JSON.stringify({ radius: br.methodsRadius, ideasPad: br.ideasPadBottom, bg: br.bridgeBg }));
    await p.evaluate(() => { const y = document.querySelector('.sector-bridge').getBoundingClientRect().top + scrollY; scrollTo(0, y - 500); }); await sleep(800);
    await p.screenshot({ path: 'shots/cy-bridge.png' });

    // language switch still works with regenerated i18n paths and moved button
    await p.evaluate(() => scrollTo(0, 0)); await sleep(300);
    await p.click('#langBtn'); await settle(p);
    const en = await p.evaluate(() => ({ lang: document.documentElement.lang, hero: document.querySelector('.hero-title .line-in').textContent, btn: document.querySelector('#langBtn').textContent.trim(), mtNav: document.querySelector('#motionToggle').parentElement.className, mtLabel: document.querySelector('#motionToggle').textContent.trim(), bridgeText: document.querySelector('.sector-bridge').innerText.replace(/\s+/g, ' ').trim().slice(0, 40), title: document.title }));
    await p.click('#langBtn'); await settle(p);
    const zh = await p.evaluate(() => ({ lang: document.documentElement.lang, hero: document.querySelector('.hero-title .line-in').textContent, btn: document.querySelector('#langBtn').textContent.trim(), mtLabel: document.querySelector('#motionToggle').textContent.trim() }));
    log('language switch works after nav DOM move + i18n rebuild (motion button stays in nav)', en.lang === 'en' && en.hero === 'Bringing large models' && en.btn === '中文' && en.mtNav === 'nav-right' && en.mtLabel === 'MOTION ON' && /03 → 04/.test(en.bridgeText) && zh.lang === 'zh-CN' && zh.hero === '把大模型接进' && zh.btn === 'EN' && zh.mtLabel === 'MOTION ON', JSON.stringify({ en, zh }));
    log('desktop cyber UI errors = 0', errs.length === 0, errs.join(' | '));
    await ctx.close();
  }

  // ---------- nav tightness on mobile ----------
  for (const w of [390, 360, 320]) {
    const ctx = await b.newContext({ viewport: { width: w, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    const p = await ctx.newPage(); const errs = [];
    p.on('pageerror', e => errs.push(e.message));
    await p.goto(URL, { waitUntil: 'networkidle' }); await sleep(3200);
    const r = await p.evaluate(() => {
      const b = document.querySelector('.brand').getBoundingClientRect();
      const items = ['.brand', '#motionToggle', '#langBtn', '.nav-cta'].map(s => { const x = document.querySelector(s).getBoundingClientRect(); return { s, l: x.left, r: x.right, w: x.width, top: x.top, bottom: x.bottom }; });
      let ok = true; for (let i = 1; i < items.length; i++) { if (items[i].l < items[i - 1].r + 2 || items[i].top > 70 || Math.abs((items[i].top + items[i].bottom) / 2 - (items[0].top + items[0].bottom) / 2) > 12) ok = false; }
      const br = document.querySelector('.sector-bridge'); const tags = [...br.querySelectorAll('.bridge-tag')].map(e => e.getBoundingClientRect());
      const tr = br.querySelector('.bridge-track').getBoundingClientRect();
      return { sw: document.documentElement.scrollWidth, iw: innerWidth, items, navOk: ok, lastRight: items[3].r, bridgeH: Math.round(br.getBoundingClientRect().height), bridgeOverlap: tags[0].right > tags[1].left || tr.width < 10, bridgeSw: br.scrollWidth, bridgeClient: br.clientWidth };
    });
    log(`mobile ${w}px: nav items fit without overlap/overflow; bridge labels fit`, r.navOk && r.sw <= r.iw + 1 && r.lastRight <= w && r.bridgeOverlap === false && r.bridgeSw <= r.bridgeClient + 1, JSON.stringify({ sw: r.sw, iw: r.iw, items: r.items.map(i => [i.s, Math.round(i.l), Math.round(i.r)]), bridgeH: r.bridgeH, bridgeOverlap: r.bridgeOverlap, bridgeSw: r.bridgeSw }));
    if (w === 390) await p.screenshot({ path: 'shots/cy-mobile.png' });
    await ctx.close();
  }

  // ---------- reduced motion: static bridge, no pulse ----------
  {
    const ctx = await b.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' });
    const p = await ctx.newPage(); const errs = [];
    p.on('pageerror', e => errs.push(e.message));
    await p.goto(URL, { waitUntil: 'networkidle' }); await sleep(900);
    const r = await p.evaluate(() => ({ reduced: document.documentElement.classList.contains('reduced'), bridge: !!document.querySelector('.sector-bridge'), pulse: getComputedStyle(document.querySelector('.bridge-track span')).display, mt: !!document.querySelector('.nav-right #motionToggle'), hud: getComputedStyle(document.querySelector('.hero-hud')).display }));
    log('reduced motion: bridge exists, pulses hidden, HUD static, nav Motion button present', r.reduced && r.bridge && r.pulse === 'none' && r.mt && r.hud === 'flex', JSON.stringify(r));
    log('reduced errors = 0', errs.length === 0, errs.join(' | '));
    await ctx.close();
  }
  console.log(out.join('\n'));
  console.log('\nSUMMARY pass=' + out.filter(x => x.startsWith('PASS')).length + ' fail=' + out.filter(x => x.startsWith('FAIL')).length);
  await b.close();
})();
