/* ============================================================
   INDEX / Research Archive
   Zero-dependency motion engine: loader, custom cursor, canvas
   parcel field, pinned horizontal research pan, counters,
   scramble labels, magnetic elements, tilt cards, paper dialog.
   ============================================================ */
(() => {
  'use strict';

  const html = document.documentElement;
  const body = document.body;
  let lang = html.dataset.lang === 'en' ? 'en' : 'zh';
  const qs = (s, c = document) => c.querySelector(s);
  const qsa = (s, c = document) => Array.from(c.querySelectorAll(s));
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const debounce = (fn, ms = 120) => { let t = 0; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
  const escHtml = s => String(s || '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const lerp = (a, b, t) => a + (b - a) * t;
  const easeOutExpo = t => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t));
  const easeOutCubic = t => 1 - Math.pow(1 - t, 3);

  const reduceMQ = window.matchMedia('(prefers-reduced-motion: reduce)');
  let motionOn = true;
  try {
    const saved = localStorage.getItem('archive-motion');
    if (saved === 'off') motionOn = false;
    else if (saved === 'on') motionOn = true;
    else motionOn = !reduceMQ.matches;
  } catch (e) { motionOn = !reduceMQ.matches; }

  const nav = qs('#nav');
  const loader = qs('#loader');
  const cursor = qs('#cursor');
  const cursorLabel = qs('#cursorLabel');
  const fieldCanvas = qs('#field');
  const hero = qs('#hero');
  const heroInner = qs('.hero-inner');
  const researchPin = qs('#researchPin');
  const researchTrack = qs('#researchTrack');
  const researchBar = qs('#researchBar');
  const paperCounter = qs('#paperCounter');
  const methodSection = qs('#methods');
  const themeSections = ['#research', '#systems', '#ideas', '#methods', '#about'].map(sel => qs(sel)).filter(Boolean);
  const methodRailFill = qs('#methodRailFill');
  const progressBar = qs('#progressBar');
  const motionToggle = qs('#motionToggle');
  const papers = qsa('.paper');
  const totalPapers = papers.length;

  // Read-only surface: block text selection, copy / cut / paste, context menu and dragging.
  const isEditable = e => !!(e.target && e.target.closest && e.target.closest('input, textarea, .chat-msg-body'));
  ['selectstart', 'copy', 'cut', 'paste', 'contextmenu', 'dragstart'].forEach(ev => {
    document.addEventListener(ev, e => { if (!isEditable(e)) e.preventDefault(); }, true);
  });

  /* ------------------------------------------------------------
     1. Research carousel: horizontal snap + auto-advance
     ------------------------------------------------------------ */
  let currentPaper = -1;
  function setPaperCounter(i) {
    i = clamp(i, 0, totalPapers - 1);
    if (i === currentPaper) return;
    currentPaper = i;
    paperCounter.textContent = String(i + 1).padStart(2, '0') + ' / ' + String(totalPapers).padStart(2, '0');
    paperCounter.classList.remove('bump');
    void paperCounter.offsetWidth;
    paperCounter.classList.add('bump');
    papers.forEach((p, idx) => p.classList.toggle('is-current', idx === i));
  }
  setPaperCounter(0);

  function updatePaperFocus(preReadRects, vwOpt) {
    if (!motionOn) return;
    const vw = vwOpt != null ? vwOpt : window.innerWidth, cx = vw / 2;
    const span = Math.max(1, vw * 0.58);
    const rects = preReadRects || papers.map(p => p.getBoundingClientRect());
    for (let i = 0; i < papers.length; i++) {
      const r = rects[i];
      if (!r || !r.width) continue;
      const d = Math.abs(r.left + r.width / 2 - cx);
      papers[i].style.setProperty('--off', clamp(d / span, 0, 1).toFixed(3));
    }
  }

  function updateCounterFromScrollLeft() {
    if (!researchTrack || !papers.length) return;
    const center = window.innerWidth / 2;
    let best = 0, bestD = Infinity;
    papers.forEach((c, i) => {
      const r = c.getBoundingClientRect();
      const d = Math.abs(r.left + r.width / 2 - center);
      if (d < bestD) { bestD = d; best = i; }
    });
    setPaperCounter(best);
    updatePaperFocus();
    const maxScroll = Math.max(1, researchTrack.scrollWidth - researchTrack.clientWidth);
    if (researchBar) researchBar.style.setProperty('--rprog', clamp(researchTrack.scrollLeft / maxScroll, 0, 1).toFixed(4));
  }

  function paperTarget(i) {
    const card = papers[i];
    if (!card || !researchTrack) return 0;
    return Math.max(0, card.offsetLeft - (researchTrack.clientWidth - card.offsetWidth) / 2);
  }

  function centerPaper(i, smooth = true) {
    if (!papers[i] || !researchTrack) return;
    cancelGlide();
    const animate = smooth && motionOn && !html.classList.contains('reduced');
    researchTrack.scrollTo({ left: paperTarget(i), behavior: animate ? 'smooth' : 'auto' });
  }

  /* Gentle rAF glide between cards, slower and softer than native smooth scrolling. */
  let glideRaf = 0, wrapGen = 0, wrapAnim = null;
  function cancelGlide(restoreSnap = true) {
    wrapGen++;
    if (wrapAnim) { try { wrapAnim.cancel(); } catch (_) {} wrapAnim = null; }
    if (glideRaf) { cancelAnimationFrame(glideRaf); glideRaf = 0; }
    if (researchTrack && restoreSnap) researchTrack.style.scrollSnapType = '';
  }
  function easeInOutCubic(t) { return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  function glideToPaper(idx, duration, done) {
    if (!researchTrack || !papers[idx]) return;
    const target = paperTarget(idx);
    const from = researchTrack.scrollLeft;
    const dist = target - from;
    if (Math.abs(dist) < 1 || !motionOn || html.classList.contains('reduced') || !researchTrack.animate) {
      cancelGlide();
      researchTrack.scrollLeft = target;
      setPaperCounter(idx);
      updatePaperFocus();
      if (done) done();
      return;
    }
    cancelGlide(false);
    researchTrack.style.scrollSnapType = 'none';
    const t0 = performance.now();
    const step = now => {
      const t = clamp((now - t0) / duration, 0, 1);
      researchTrack.scrollLeft = from + dist * easeInOutCubic(t);
      if (t < 1) { glideRaf = requestAnimationFrame(step); }
      else {
        glideRaf = 0;
        researchTrack.scrollLeft = target;
        researchTrack.style.scrollSnapType = '';
        setPaperCounter(idx);
        updatePaperFocus();
        if (done) done();
      }
    };
    glideRaf = requestAnimationFrame(step);
  }

  /* Loop wrap (last -> first): a short fade, then jump, so the carousel never rewinds across five cards. */
  function softWrapTo(idx, done) {
    if (!researchTrack || !papers[idx]) return;
    cancelGlide();
    const myGen = wrapGen;
    const jump = () => {
      if (myGen !== wrapGen) return;
      wrapAnim = null;
      researchTrack.scrollLeft = paperTarget(idx);
      setPaperCounter(idx);
      updatePaperFocus();
      if (researchTrack.animate) {
        const a = researchTrack.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 380, easing: 'ease' });
        wrapAnim = a;
        const fin = () => { if (myGen !== wrapGen) return; wrapAnim = null; if (done) done(); };
        a.finished.then(fin).catch(fin);
      } else if (done) done();
    };
    if (researchTrack.animate && motionOn && !html.classList.contains('reduced')) {
      const a = researchTrack.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 240, easing: 'ease' });
      wrapAnim = a;
      a.finished.then(jump).catch(() => {});
    } else jump();
  }

  function goToPaper(i, opts = {}) {
    if (!totalPapers) return;
    const wrap = opts.wrap !== false;
    const raw = Math.round(i);
    const idx = wrap ? ((raw % totalPapers) + totalPapers) % totalPapers : clamp(raw, 0, totalPapers - 1);
    const wrapped = raw < 0 || raw >= totalPapers;
    clearAutoplay();
    autoUserHoldUntil = 0;
    if (wrapped) softWrapTo(idx, () => resetAutoplay(3600));
    else glideToPaper(idx, opts.duration || 760, () => resetAutoplay(3600));
  }

  function syncResearch() {
    if (!researchTrack || !papers.length) return;
    updateCounterFromScrollLeft();
  }

  /* Auto-advance: a slow glide (3.2 s) followed by a short hold, wrapping from the last paper
     back to the first with a soft fade. It runs only while the carousel is on screen and stops
     for dialogs, reduced motion, hidden tabs, or right after a manual interaction. */
  const AUTOPLAY_HOLD = 1500, AUTOPLAY_GLIDE = 3200;
  let autoTimer = null, autoInView = false, autoUserHoldUntil = 0;
  function clearAutoplay() {
    if (autoTimer) { clearTimeout(autoTimer); autoTimer = null; }
  }
  function scheduleAutoplay(delay = AUTOPLAY_HOLD) {
    clearAutoplay();
    if (!autoInView || !motionOn || modalOpen || totalPapers < 2 || html.classList.contains('reduced')) return;
    const wait = Math.max(delay, autoUserHoldUntil - Date.now());
    if (wait <= 0) return;
    autoTimer = setTimeout(autoplayAdvance, wait);
  }
  function autoplayAdvance() {
    autoTimer = null;
    if (!autoInView || !motionOn || modalOpen || totalPapers < 2 || html.classList.contains('reduced')) return;
    if (Date.now() < autoUserHoldUntil) { scheduleAutoplay(autoUserHoldUntil - Date.now()); return; }
    const next = (Math.max(0, currentPaper) + 1) % totalPapers;
    if (next === 0) softWrapTo(0, () => scheduleAutoplay());
    else glideToPaper(next, AUTOPLAY_GLIDE, () => scheduleAutoplay());
  }
  function resetAutoplay(delay = AUTOPLAY_HOLD) { scheduleAutoplay(delay); }

  const researchSection = qs('#research');
  if (researchSection && researchTrack) {
    if ('IntersectionObserver' in window) {
      const autoIO = new IntersectionObserver(entries => {
        entries.forEach(en => {
          autoInView = en.isIntersecting;
          if (autoInView) scheduleAutoplay(900); else clearAutoplay();
        });
      }, { threshold: 0.18 });
      autoIO.observe(researchSection);
    }
    // No hover pause: readers asked for a carousel that visibly drifts on its own.
    // Only real interaction (press / swipe / horizontal wheel / keys) holds it briefly.
    const holdForInteraction = () => {
      autoUserHoldUntil = Date.now() + 6000;
      cancelGlide();
      clearAutoplay();
    };
    researchTrack.addEventListener('pointerdown', holdForInteraction);
    researchTrack.addEventListener('touchstart', holdForInteraction, { passive: true });
    researchTrack.addEventListener('wheel', e => {
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY) && Math.abs(e.deltaX) > 0) holdForInteraction();
    }, { passive: true });
    researchTrack.addEventListener('keydown', () => { autoUserHoldUntil = Date.now() + 6000; });
    document.addEventListener('pointerup', () => {
      if (autoInView && autoUserHoldUntil > Date.now()) scheduleAutoplay(autoUserHoldUntil - Date.now());
    });
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) clearAutoplay(); else scheduleAutoplay();
  });

  /* ------------------------------------------------------------
     1.5 Systems carousel (mirrors Research carousel rhythm & controls)
     ------------------------------------------------------------ */
  const sysSection = qs('#systems');
  const sysTrack = qs('#sysTrack');
  const sysCards = qsa('#systems .sys');
  const sysCounter = qs('#sysCounter');
  const sysBar = qs('#sysBar');
  const sysPrevBtn = qs('#sysPrev');
  const sysNextBtn = qs('#sysNext');
  const totalSys = sysCards.length;
  let currentSys = 0;
  let sysGlideRaf = 0, sysAutoTimer = null, sysInView = false, sysUserHoldUntil = 0;

  function setSysCounter(i) {
    if (!totalSys) return;
    const idx = clamp(Math.round(i), 0, totalSys - 1);
    currentSys = idx;
    if (sysCounter) sysCounter.textContent = `${String(idx + 1).padStart(2, '0')} / ${String(totalSys).padStart(2, '0')}`;
  }
  function updateSysFocus() {
    if (!sysCards.length) return;
    const cx = window.innerWidth / 2;
    const span = Math.max(window.innerWidth * 0.62, 420);
    sysCards.forEach(c => {
      const r = c.getBoundingClientRect();
      if (!r.width) return;
      const d = Math.abs(r.left + r.width / 2 - cx);
      c.style.setProperty('--off', clamp(d / span, 0, 1).toFixed(3));
    });
  }
  function updateSysCounterFromScroll() {
    if (!sysTrack || !sysCards.length) return;
    const center = window.innerWidth / 2;
    let best = 0, bestD = Infinity;
    sysCards.forEach((c, i) => {
      const r = c.getBoundingClientRect();
      const d = Math.abs(r.left + r.width / 2 - center);
      if (d < bestD) { bestD = d; best = i; }
    });
    setSysCounter(best);
    updateSysFocus();
    const maxScroll = Math.max(1, sysTrack.scrollWidth - sysTrack.clientWidth);
    if (sysBar) sysBar.style.setProperty('--sprog', clamp(sysTrack.scrollLeft / maxScroll, 0, 1).toFixed(4));
  }
  function sysTarget(i) {
    const card = sysCards[i];
    if (!card || !sysTrack) return 0;
    return Math.max(0, card.offsetLeft - (sysTrack.clientWidth - card.offsetWidth) / 2);
  }
  let sysWrapGen = 0, sysWrapAnim = null;
  function cancelSysGlide(restoreSnap = true) {
    sysWrapGen++;
    if (sysWrapAnim) { try { sysWrapAnim.cancel(); } catch (_) {} sysWrapAnim = null; }
    if (sysGlideRaf) { cancelAnimationFrame(sysGlideRaf); sysGlideRaf = 0; }
    if (sysTrack && restoreSnap) sysTrack.style.scrollSnapType = '';
  }
  function glideToSys(idx, duration, done) {
    if (!sysTrack || !sysCards[idx]) return;
    const target = sysTarget(idx);
    const from = sysTrack.scrollLeft;
    const dist = target - from;
    if (Math.abs(dist) < 1 || !motionOn || html.classList.contains('reduced') || !sysTrack.animate) {
      cancelSysGlide();
      sysTrack.scrollLeft = target;
      setSysCounter(idx);
      updateSysFocus();
      if (done) done();
      return;
    }
    cancelSysGlide(false);
    sysTrack.style.scrollSnapType = 'none';
    const t0 = performance.now();
    const step = now => {
      const t = clamp((now - t0) / duration, 0, 1);
      sysTrack.scrollLeft = from + dist * easeInOutCubic(t);
      if (t < 1) { sysGlideRaf = requestAnimationFrame(step); }
      else {
        sysGlideRaf = 0;
        sysTrack.scrollLeft = target;
        sysTrack.style.scrollSnapType = '';
        setSysCounter(idx);
        updateSysFocus();
        if (done) done();
      }
    };
    sysGlideRaf = requestAnimationFrame(step);
  }
  function softWrapSys(idx, done) {
    if (!sysTrack || !sysCards[idx]) return;
    cancelSysGlide();
    const myGen = sysWrapGen;
    const jump = () => {
      if (myGen !== sysWrapGen) return;
      sysWrapAnim = null;
      sysTrack.scrollLeft = sysTarget(idx);
      setSysCounter(idx);
      updateSysFocus();
      if (sysTrack.animate) {
        const a = sysTrack.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 380, easing: 'ease' });
        sysWrapAnim = a;
        const fin = () => { if (myGen !== sysWrapGen) return; sysWrapAnim = null; if (done) done(); };
        a.finished.then(fin).catch(fin);
      } else if (done) done();
    };
    if (sysTrack.animate && motionOn && !html.classList.contains('reduced')) {
      const a = sysTrack.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 240, easing: 'ease' });
      sysWrapAnim = a;
      a.finished.then(jump).catch(() => {});
    } else jump();
  }
  function clearSysAutoplay() {
    if (sysAutoTimer) { clearTimeout(sysAutoTimer); sysAutoTimer = null; }
  }
  function scheduleSysAutoplay(delay = 2200) {
    clearSysAutoplay();
    if (!sysInView || !motionOn || modalOpen || totalSys < 2 || html.classList.contains('reduced')) return;
    const wait = Math.max(delay, sysUserHoldUntil - Date.now());
    if (wait <= 0) return;
    sysAutoTimer = setTimeout(() => {
      sysAutoTimer = null;
      if (!sysInView || !motionOn || modalOpen || totalSys < 2 || html.classList.contains('reduced')) return;
      if (Date.now() < sysUserHoldUntil) { scheduleSysAutoplay(sysUserHoldUntil - Date.now()); return; }
      const next = (Math.max(0, currentSys) + 1) % totalSys;
      if (next === 0) softWrapSys(0, () => scheduleSysAutoplay());
      else glideToSys(next, 2800, () => scheduleSysAutoplay());
    }, wait);
  }
  function goToSys(i, opts = {}) {
    if (!totalSys) return;
    const wrap = opts.wrap !== false;
    const raw = Math.round(i);
    const idx = wrap ? ((raw % totalSys) + totalSys) % totalSys : clamp(raw, 0, totalSys - 1);
    const wrapped = raw < 0 || raw >= totalSys;
    clearSysAutoplay();
    sysUserHoldUntil = 0;
    if (wrapped) softWrapSys(idx, () => scheduleSysAutoplay(3600));
    else glideToSys(idx, opts.duration || 760, () => scheduleSysAutoplay(3600));
  }
  if (sysTrack && totalSys) {
    let sysScrollRaf = 0;
    sysTrack.addEventListener('scroll', () => {
      if (sysScrollRaf) return;
      sysScrollRaf = requestAnimationFrame(() => { sysScrollRaf = 0; updateSysCounterFromScroll(); });
    }, { passive: true });
    if (sysPrevBtn) sysPrevBtn.addEventListener('click', () => { SFX.tick(); goToSys(currentSys - 1); });
    if (sysNextBtn) sysNextBtn.addEventListener('click', () => { SFX.tick(); goToSys(currentSys + 1); });
    sysCards.forEach((card, i) => {
      card.setAttribute('aria-haspopup', 'dialog');
      let sDownX = null, sDownY = null;
      card.addEventListener('pointerdown', e => {
        if (e.pointerType === 'mouse' && e.button === 0) { sDownX = e.clientX; sDownY = e.clientY; }
      });
      card.addEventListener('click', e => {
        if (e.target.closest('a, button')) return;
        if (sDownX !== null && (Math.abs(e.clientX - sDownX) > 8 || Math.abs(e.clientY - sDownY) > 8)) {
          sDownX = sDownY = null;
          return;
        }
        sDownX = sDownY = null;
        const sel = window.getSelection && window.getSelection();
        if (sel && !sel.isCollapsed && sel.toString().trim()) return;
        if (i !== currentSys) { goToSys(i); }
        if (card.dataset.sys) openSystem(card.dataset.sys, card, e);
      });
      card.addEventListener('keydown', e => {
        if (e.key === 'Enter' || e.key === ' ') {
          if (e.target.closest('a, button')) return;
          e.preventDefault();
          if (card.dataset.sys) openSystem(card.dataset.sys, card, null);
        }
      });
    });
    sysTrack.addEventListener('keydown', e => {
      if (e.key === 'ArrowRight') { e.preventDefault(); goToSys(currentSys + 1); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); goToSys(currentSys - 1); }
      sysUserHoldUntil = Date.now() + 6000;
    });
    const holdSys = () => { sysUserHoldUntil = Date.now() + 6000; cancelSysGlide(); clearSysAutoplay(); };
    sysTrack.addEventListener('pointerdown', holdSys);
    sysTrack.addEventListener('touchstart', holdSys, { passive: true });
    sysTrack.addEventListener('wheel', e => {
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY) && Math.abs(e.deltaX) > 0) holdSys();
    }, { passive: true });
    document.addEventListener('pointerup', () => {
      if (sysInView && sysUserHoldUntil > Date.now()) scheduleSysAutoplay(sysUserHoldUntil - Date.now());
    });
    if (sysSection && 'IntersectionObserver' in window) {
      new IntersectionObserver(entries => {
        entries.forEach(en => {
          sysInView = en.isIntersecting;
          if (sysInView) scheduleSysAutoplay(1100); else clearSysAutoplay();
        });
      }, { threshold: 0.18 }).observe(sysSection);
    }
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) clearSysAutoplay(); else scheduleSysAutoplay();
    });
    window.addEventListener('resize', debounce(() => { updateSysCounterFromScroll(); }, 120), { passive: true });
    requestAnimationFrame(updateSysCounterFromScroll);
  }

  /* ------------------------------------------------------------
     2. Paper dialog data
     ------------------------------------------------------------ */
  const PAPER_DATA_ZH = (window.ARCHIVE_DATA && window.ARCHIVE_DATA.PAPER_DATA_ZH) || {};

  const PAPER_DATA_EN = (window.ARCHIVE_DATA && window.ARCHIVE_DATA.PAPER_DATA_EN) || {};

  function getPaperData() { return lang === 'en' ? PAPER_DATA_EN : PAPER_DATA_ZH; }

  // Intrinsic pixel sizes of the dialog figures, so the browser can reserve the exact
  // box before the (lazy-inserted) image decodes instead of shifting the layout.
  const PAPER_IMG_DIMS = {
    p1: [1500, 636], p2: [1500, 628], p3: [1500, 517],
    p4: [1500, 500], p5: [1500, 1063], p6: [1500, 638], p7: [1500, 602]
  };

  /* ------------------------------------------------------------
     3. Dialog
     ------------------------------------------------------------ */
  const modal = qs('#modal');
  const modalPanel = qs('.modal-panel');
  const modalScroll = qs('#modalScroll');
  let lastFocus = null;
  let modalOpen = false;
  let currentPaperId = null;
  let currentSysId = null;
  let currentIdeaId = null;
  let currentLabIdx = null;
  let currentLandmarkId = null;
  let lightboxOpen = false;
  let cmdOpen = false;
  const PAPER_ORDER = ['p1', 'p2', 'p3', 'p4', 'p5', 'p6', 'p7'];
  const LANDMARK_ORDER = ['b1', 'b2', 'b3', 'b4', 'b5', 'b6'];
  const LANDMARK_IMG_DIMS = { b1: [1400, 820], b2: [1400, 820], b3: [1400, 820], b4: [1400, 820], b5: [1400, 820], b6: [1400, 820] };
  const SYS_ORDER = ['s1', 's2', 's3', 's4'];
  const IDEA_ORDER = ['i1', 'i2', 'i3', 'i4'];
  let syncIdeasFilterLang = () => {};
  const SYS_IMG_DIMS = {
    s1: [1400, 710], s2: [1400, 972], s3: [512, 512], s4: [1400, 788]
  };
  const SYSTEM_DATA_ZH = (window.ARCHIVE_DATA && window.ARCHIVE_DATA.SYSTEM_DATA_ZH) || {};
  const SYSTEM_DATA_EN = (window.ARCHIVE_DATA && window.ARCHIVE_DATA.SYSTEM_DATA_EN) || {};
  function getSystemData() { return lang === 'en' ? SYSTEM_DATA_EN : SYSTEM_DATA_ZH; }

  function metricBarHtml(val) {
    const s = String(val || '');
    const vs = s.match(/([0-9]+(?:\.[0-9]+)?)\s*vs\.?\s*([0-9]+(?:\.[0-9]+)?)/i);
    if (vs) {
      const a = parseFloat(vs[1]), b = parseFloat(vs[2]);
      const max = Math.max(a, b, 0.0001);
      const wa = Math.max(12, Math.min(100, Math.round((a / max) * 100)));
      const wb = Math.max(12, Math.min(100, Math.round((b / max) * 100)));
      return `<div class="m-bar-wrap" aria-hidden="true">
        <div class="m-bar-track"><i class="m-bar-fill" style="--bar-w:${wa}%"></i></div>
        <div class="m-bar-track"><i class="m-bar-fill is-base" style="--bar-w:${wb}%"></i></div>
        <div class="m-bar-labels"><span>OURS ${vs[1]}</span><span>BASE ${vs[2]}</span></div>
      </div>`;
    }
    const rangeArr = s.match(/([0-9]+(?:\.[0-9]+)?)%?\s*[–-]\s*([0-9]+(?:\.[0-9]+)?)%?\s*(?:→|->)\s*([0-9]+(?:\.[0-9]+)?)%?\s*[–-]\s*([0-9]+(?:\.[0-9]+)?)%?/);
    if (rangeArr) {
      const a = (parseFloat(rangeArr[1]) + parseFloat(rangeArr[2])) / 2;
      const b = (parseFloat(rangeArr[3]) + parseFloat(rangeArr[4])) / 2;
      const max = Math.max(a, b, 0.0001);
      const wa = Math.max(14, Math.min(100, Math.round((a / max) * 100)));
      const wb = Math.max(14, Math.min(100, Math.round((b / max) * 100)));
      const isPct = s.includes('%') ? '%' : '';
      return `<div class="m-bar-wrap" aria-hidden="true">
        <div class="m-bar-track"><i class="m-bar-fill is-base" style="--bar-w:${wa}%"></i></div>
        <div class="m-bar-track"><i class="m-bar-fill" style="--bar-w:${wb}%"></i></div>
        <div class="m-bar-labels"><span>BEFORE ${rangeArr[1]}${isPct}–${rangeArr[2]}${isPct}</span><span>AFTER ${rangeArr[3]}${isPct}–${rangeArr[4]}${isPct}</span></div>
      </div>`;
    }
    const arr = s.match(/([0-9]+(?:\.[0-9]+)?)\s*(?:→|->)\s*([0-9]+(?:\.[0-9]+)?)/);
    if (arr) {
      const a = parseFloat(arr[1]), b = parseFloat(arr[2]);
      const max = Math.max(a, b, 0.0001);
      const wa = Math.max(14, Math.min(100, Math.round((a / max) * 100)));
      const wb = Math.max(14, Math.min(100, Math.round((b / max) * 100)));
      return `<div class="m-bar-wrap" aria-hidden="true">
        <div class="m-bar-track"><i class="m-bar-fill is-base" style="--bar-w:${wa}%"></i></div>
        <div class="m-bar-track"><i class="m-bar-fill" style="--bar-w:${wb}%"></i></div>
        <div class="m-bar-labels"><span>BEFORE ${arr[1]}</span><span>AFTER ${arr[2]}</span></div>
      </div>`;
    }
    const pct = s.match(/([+-]?[0-9]+(?:\.[0-9]+)?)\s*(%|pp)/i);
    if (pct) {
      const n = Math.abs(parseFloat(pct[1]));
      const w = pct[2].toLowerCase() === 'pp' ? Math.max(28, Math.min(96, Math.round(n * 3.1))) : Math.max(24, Math.min(100, Math.round(n)));
      return `<div class="m-bar-wrap" aria-hidden="true"><div class="m-bar-track"><i class="m-bar-fill" style="--bar-w:${w}%"></i></div></div>`;
    }
    const dec = s.match(/^0\.([0-9]{2,4})/);
    if (dec) {
      const w = Math.max(20, Math.min(100, Math.round(parseFloat('0.' + dec[1]) * 100)));
      return `<div class="m-bar-wrap" aria-hidden="true"><div class="m-bar-track"><i class="m-bar-fill" style="--bar-w:${w}%"></i></div></div>`;
    }
    return `<div class="m-bar-wrap" aria-hidden="true"><div class="m-bar-track"><i class="m-bar-fill" style="--bar-w:74%"></i></div></div>`;
  }

  function buildBibTeX(id) {
    const en = (typeof PAPER_DATA_EN !== 'undefined' && PAPER_DATA_EN[id]) || getPaperData()[id];
    if (!en || en.wip) return '';
    const key = (en.title || id).toLowerCase().replace(/[^a-z0-9]+/g, '').slice(0, 18) + '2026';
    return `@article{${key},\n  title   = {${en.title}: ${en.subtitle}},\n  author  = {School of Artificial Intelligence, NJUPT},\n  year    = {2026},\n  note    = {${en.status}}\n}`;
  }

  function copyTextSafe(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).catch(() => {
        const ta = document.createElement('textarea');
        ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
        document.body.appendChild(ta); ta.select();
        try { document.execCommand('copy'); } catch (_) {}
        document.body.removeChild(ta);
      });
    }
    const ta = document.createElement('textarea');
    ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); } catch (_) {}
    document.body.removeChild(ta);
    return Promise.resolve();
  }

  function renderModalMedia(item, dims, zoomLabel) {
    if (!item.img) {
      return `
      <figure class="m-figure m-wip-stage m-anim">
        <div class="wip-plate is-modal">
          <div class="wip-pill mono"><i class="wip-dot"></i>IN PREPARATION · SLOT ${escHtml(item.num || '07')}</div>
          <div class="wip-num">${escHtml(item.num || '07')}</div>
          <div class="wip-sub mono">${lang === 'en' ? 'MANUSCRIPT · FIGURE · PDF · DEMO PENDING' : '论文撰写中 · 主图 / PDF / 演示视频待接入'}</div>
        </div>
        <figcaption>${escHtml(item.caption || '')}</figcaption>
      </figure>`;
    }
    const figHtml = `
      <figure class="m-figure m-anim" data-media-panel="figure" data-lb-open tabindex="0" role="button" aria-label="${escHtml(zoomLabel)}">
        <img src="${escHtml(item.img)}" alt="${escHtml(item.alt)}" width="${dims[0]}" height="${dims[1]}">
        <figcaption>${escHtml(item.caption)}</figcaption>
      </figure>`;
    if (!item.video) return figHtml;
    return `
      <div class="m-media-bar m-anim">
        <div class="m-media-tabs" role="tablist" aria-label="${lang === 'en' ? 'Media view' : '媒体视图切换'}">
          <button type="button" class="m-media-tab is-active" role="tab" aria-selected="true" data-media-tab="figure">${lang === 'en' ? 'FIGURE' : '静态图解'}</button>
          <button type="button" class="m-media-tab" role="tab" aria-selected="false" data-media-tab="video">${lang === 'en' ? '▶ DEMO VIDEO' : '▶ 演示视频'}</button>
        </div>
        <div class="m-speed-group" data-speed-group aria-label="${lang === 'en' ? 'Playback speed' : '播放倍速'}">
          <button type="button" class="m-speed-btn is-active" data-speed="1">1×</button>
          <button type="button" class="m-speed-btn" data-speed="1.25">1.25×</button>
          <button type="button" class="m-speed-btn" data-speed="1.5">1.5×</button>
        </div>
      </div>
      ${figHtml}
      <figure class="m-video-stage m-anim" data-media-panel="video" hidden>
        <video class="m-video" controls playsinline preload="metadata" poster="${escHtml(item.img)}" src="${escHtml(item.video)}"></video>
        <figcaption>${escHtml(item.videoCaption || item.caption)}</figcaption>
      </figure>`;
  }

  function wireModalMedia(root) {
    const tabs = qsa('[data-media-tab]', root);
    const figPanel = qs('[data-media-panel="figure"]', root);
    const vidPanel = qs('[data-media-panel="video"]', root);
    if (!tabs.length || !figPanel || !vidPanel) return;
    const vid = qs('video', vidPanel);
    const speedGroup = qs('[data-speed-group]', root);
    const quickBtn = qs('[data-open-video-tab]', root);
    const setMode = (mode, autoPlay = false) => {
      const isVid = mode === 'video';
      tabs.forEach(t => {
        const on = t.dataset.mediaTab === mode;
        t.classList.toggle('is-active', on);
        t.setAttribute('aria-selected', String(on));
      });
      if (quickBtn) quickBtn.classList.toggle('is-active', isVid);
      figPanel.hidden = isVid;
      vidPanel.hidden = !isVid;
      if (speedGroup) speedGroup.classList.toggle('is-visible', isVid);
      if (vid) {
        if (isVid && autoPlay) { vid.play().catch(() => {}); }
        else if (!isVid) { try { vid.pause(); } catch (_) {} }
      }
    };
    tabs.forEach(t => t.addEventListener('click', () => { SFX.click(); setMode(t.dataset.mediaTab, t.dataset.mediaTab === 'video'); }));
    if (quickBtn) {
      quickBtn.addEventListener('click', () => {
        SFX.click();
        setMode('video', true);
        vidPanel.scrollIntoView({ behavior: motionOn ? 'smooth' : 'auto', block: 'nearest' });
      });
    }
    if (vid) {
      vid.addEventListener('error', () => {
        const cap = qs('figcaption', vidPanel);
        if (cap) {
          cap.textContent = lang === 'en'
            ? 'Video failed to load (network or session expired). Refresh or switch back to Figure.'
            : '演示视频加载失败（弱网或访问会话已过期），请刷新页面或切回静态图解。';
        }
      });
    }
    qsa('[data-speed]', root).forEach(b => {
      b.addEventListener('click', () => {
        SFX.tick();
        const rate = parseFloat(b.dataset.speed) || 1;
        if (vid) vid.playbackRate = rate;
        qsa('[data-speed]', root).forEach(x => x.classList.toggle('is-active', x === b));
      });
    });
  }

  function renderPaper(id) {
    const data = getPaperData();
    const p = data[id];
    if (!p) return '';
    const metrics = p.metrics.map(([v, l]) => `<div class="m-metric"><b>${v}</b><span>${l}</span>${metricBarHtml(v)}</div>`).join('');
    const points = p.approach.map(x => `<li>${x}</li>`).join('');
    const tags = p.tags.map(x => `<li>${x}</li>`).join('');
    const dims = PAPER_IMG_DIMS[id] || [1500, 700];
    const idx = PAPER_ORDER.indexOf(id);
    const prevId = PAPER_ORDER[(idx - 1 + PAPER_ORDER.length) % PAPER_ORDER.length];
    const nextId = PAPER_ORDER[(idx + 1) % PAPER_ORDER.length];
    const prevP = data[prevId];
    const nextP = data[nextId];
    return `
      <div class="m-meta m-anim"><span>${p.num} / ${String(totalPapers).padStart(2, '0')}</span><span class="m-kicker">${p.kicker}</span></div>
      <h3 class="m-title m-anim" id="modalTitle">${p.title}</h3>
      <p class="m-sub m-anim">${p.subtitle}</p>
      <div class="m-status-row m-anim">
        <span class="m-status">${p.status}</span>
        ${p.video ? `<button type="button" class="m-video-btn" data-open-video-tab>${lang === 'en' ? '▶ DEMO VIDEO' : '▶ 演示视频'}</button>` : ''}
        ${p.pdf ? `<a class="m-pdf-btn is-primary" href="${p.pdf}" target="_blank" rel="noopener">${lang === 'en' ? 'READ PDF ↗' : '预览全文 PDF ↗'}</a><a class="m-pdf-btn" href="${p.pdf}" download>${lang === 'en' ? 'DOWNLOAD' : '下载 PDF'}</a>` : ''}
        ${p.wip ? `<span class="m-wip-badge mono">${lang === 'en' ? 'SLOT RESERVED' : '槽位已预留'}</span>` : `<button type="button" class="m-cite-btn" data-copy-bib="${id}">${lang === 'en' ? 'COPY BIBTEX' : '复制引用 / BIBTEX'}</button>`}
      </div>
      ${renderModalMedia(p, dims, lang === 'en' ? 'Zoom figure' : '点击放大插图')}
      <div class="m-cols">
        <div>
          <h4 class="m-h m-anim">${lang === 'en' ? 'QUESTION' : '问题 / QUESTION'}</h4>
          <p class="m-p m-anim">${p.problem}</p>
          <h4 class="m-h m-anim">${lang === 'en' ? 'APPROACH' : '做法 / APPROACH'}</h4>
          <ul class="m-points m-anim">${points}</ul>
          <ul class="m-tags m-anim">${tags}</ul>
        </div>
        <div>
          <h4 class="m-h m-anim">${lang === 'en' ? 'RESULTS' : '关键结果 / RESULTS'}</h4>
          <div class="m-metrics m-anim">${metrics}</div>
          <p class="m-output m-anim"><b>OUTPUT</b>${p.output}</p>
        </div>
      </div>
      <div class="m-pager m-anim">
        <button type="button" class="m-page-btn prev" data-nav-paper="${prevId}">
          <span class="m-page-dir">← ${lang === 'en' ? 'PREVIOUS' : '上一篇'} · ${prevP ? prevP.num : ''}</span>
          <span class="m-page-name">${prevP ? prevP.title : ''}</span>
        </button>
        <button type="button" class="m-page-btn next" data-nav-paper="${nextId}">
          <span class="m-page-dir">${nextP ? nextP.num : ''} · ${lang === 'en' ? 'NEXT' : '下一篇'} →</span>
          <span class="m-page-name">${nextP ? nextP.title : ''}</span>
        </button>
      </div>`;
  }

  function wireModalInteractive(id) {
    const citeBtn = qs('[data-copy-bib]', modalScroll);
    if (citeBtn) {
      citeBtn.addEventListener('click', () => {
        const bib = buildBibTeX(id);
        copyTextSafe(bib).then(() => {
          SFX.click();
          const orig = citeBtn.textContent;
          citeBtn.classList.add('copied');
          citeBtn.textContent = lang === 'en' ? 'COPIED ✓' : '已复制 BIBTEX ✓';
          setTimeout(() => { citeBtn.classList.remove('copied'); citeBtn.textContent = orig; }, 1600);
        });
      });
    }
    const fig = qs('[data-lb-open]', modalScroll);
    if (fig) {
      const openLb = () => {
        const img = qs('img', fig);
        const cap = qs('figcaption', fig);
        if (img && typeof openLightbox === 'function') openLightbox(img.src, img.alt, cap ? cap.textContent : '');
      };
      fig.addEventListener('click', openLb);
      fig.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openLb(); } });
    }
    wireModalMedia(modalScroll);
    qsa('[data-nav-paper]', modalScroll).forEach(btn => {
      btn.addEventListener('click', () => {
        SFX.click();
        openPaper(btn.dataset.navPaper, null, null, { keepFocus: true });
      });
    });
  }

  function renderSystem(id) {
    const data = getSystemData();
    const s = data[id];
    if (!s) return '';
    const specs = s.specs.map(([v, l]) => `<div class="m-metric is-spec"><b>${escHtml(v)}</b><span>${escHtml(l)}</span></div>`).join('');
    const modules = s.modules.map(x => `<li>${escHtml(x)}</li>`).join('');
    const tags = s.tags.map(x => `<li>${escHtml(x)}</li>`).join('');
    const dims = SYS_IMG_DIMS[id] || [1400, 800];
    const idx = SYS_ORDER.indexOf(id);
    const prevId = SYS_ORDER[(idx - 1 + SYS_ORDER.length) % SYS_ORDER.length];
    const nextId = SYS_ORDER[(idx + 1) % SYS_ORDER.length];
    const prevS = data[prevId];
    const nextS = data[nextId];
    return `
      <div class="m-meta m-anim"><span>${s.num} / ${String(SYS_ORDER.length).padStart(2, '0')}</span><span class="m-kicker">${escHtml(s.kicker)}</span></div>
      <h3 class="m-title m-anim" id="modalTitle">${escHtml(s.title)}</h3>
      <p class="m-sub m-anim">${escHtml(s.subtitle)}</p>
      <div class="m-status-row m-anim">
        <span class="m-status">${escHtml(s.status)}</span>
        ${s.video ? `<button type="button" class="m-video-btn" data-open-video-tab>${lang === 'en' ? '▶ DEMO VIDEO' : '▶ 演示视频'}</button>` : ''}
        <a class="m-pdf-btn is-primary" href="${escHtml(s.repo)}" target="_blank" rel="noopener">${escHtml(s.repoLabel)}</a>
        ${s.companionRepo ? `<a class="m-pdf-btn" href="${escHtml(s.companionRepo)}" target="_blank" rel="noopener">${escHtml(s.companionLabel)}</a>` : ''}
        <button type="button" class="m-cite-btn" data-copy-repo="${escHtml(s.repo)}">${lang === 'en' ? 'COPY REPO URL' : '复制仓库地址'}</button>
      </div>
      ${renderModalMedia(s, dims, lang === 'en' ? 'Zoom preview' : '点击放大界面图')}
      <div class="m-cols">
        <div>
          <h4 class="m-h m-anim">${lang === 'en' ? 'OVERVIEW' : '系统概述 / OVERVIEW'}</h4>
          <p class="m-p m-anim">${escHtml(s.overview)}</p>
          <h4 class="m-h m-anim">${lang === 'en' ? 'CORE MODULES' : '核心模块 / CORE MODULES'}</h4>
          <ul class="m-points m-anim">${modules}</ul>
          <ul class="m-tags m-anim">${tags}</ul>
        </div>
        <div>
          <h4 class="m-h m-anim">${lang === 'en' ? 'TECH SPECS' : '技术规格 / TECH SPECS'}</h4>
          <div class="m-metrics m-anim">${specs}</div>
          <p class="m-output m-anim"><b>${lang === 'en' ? 'DEPLOYMENT & ACCESS' : '运行与获取'}</b>${escHtml(s.deploy)}</p>
        </div>
      </div>
      <div class="m-pager m-anim">
        <button type="button" class="m-page-btn prev" data-nav-sys="${prevId}">
          <span class="m-page-dir">← ${lang === 'en' ? 'PREVIOUS' : '上一个系统'} · ${prevS ? prevS.num : ''}</span>
          <span class="m-page-name">${prevS ? escHtml(prevS.title) : ''}</span>
        </button>
        <button type="button" class="m-page-btn next" data-nav-sys="${nextId}">
          <span class="m-page-dir">${nextS ? nextS.num : ''} · ${lang === 'en' ? 'NEXT' : '下一个系统'} →</span>
          <span class="m-page-name">${nextS ? escHtml(nextS.title) : ''}</span>
        </button>
      </div>
    `;
  }

  function wireSystemModal(id) {
    const copyBtn = qs('[data-copy-repo]', modalScroll);
    if (copyBtn) {
      copyBtn.addEventListener('click', () => {
        const url = copyBtn.dataset.copyRepo || '';
        copyTextSafe(url).then(() => {
          SFX.click();
          const orig = copyBtn.textContent;
          copyBtn.classList.add('copied');
          copyBtn.textContent = lang === 'en' ? 'COPIED ✓' : '已复制链接 ✓';
          setTimeout(() => { copyBtn.classList.remove('copied'); copyBtn.textContent = orig; }, 1600);
        });
      });
    }
    const fig = qs('[data-lb-open]', modalScroll);
    if (fig) {
      const openLb = () => {
        const img = qs('img', fig);
        const cap = qs('figcaption', fig);
        if (img && typeof openLightbox === 'function') openLightbox(img.src, img.alt, cap ? cap.textContent : '');
      };
      fig.addEventListener('click', openLb);
      fig.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openLb(); } });
    }
    wireModalMedia(modalScroll);
    qsa('[data-nav-sys]', modalScroll).forEach(btn => {
      btn.addEventListener('click', () => {
        SFX.click();
        openSystem(btn.dataset.navSys, null, null, { keepFocus: true });
      });
    });
  }

  const IDEA_DATA_ZH = (window.ARCHIVE_DATA && window.ARCHIVE_DATA.IDEA_DATA_ZH) || {};

  const IDEA_DATA_EN = (window.ARCHIVE_DATA && window.ARCHIVE_DATA.IDEA_DATA_EN) || {};
  function getIdeaData() { return lang === 'en' ? IDEA_DATA_EN : IDEA_DATA_ZH; }

  function renderIdea(id) {
    const data = getIdeaData();
    const it = data[id];
    if (!it) return '';
    const checks = it.checks.map(([v, l]) => `<div class="m-metric is-spec"><b>${escHtml(v)}</b><span>${escHtml(l)}</span></div>`).join('');
    const steps = it.design.map(x => `<li>${escHtml(x)}</li>`).join('');
    const tags = it.tags.map(x => `<li>${escHtml(x)}</li>`).join('');
    const relBtns = (it.related || []).map(r =>
      `<button type="button" class="m-pdf-btn${r.type === 'lab' ? ' is-primary' : ''}" data-idea-ref-type="${escHtml(r.type)}" data-idea-ref-id="${escHtml(r.id)}">${escHtml(r.label)}</button>`
    ).join('');
    const idx = IDEA_ORDER.indexOf(id);
    const prevId = IDEA_ORDER[(idx - 1 + IDEA_ORDER.length) % IDEA_ORDER.length];
    const nextId = IDEA_ORDER[(idx + 1) % IDEA_ORDER.length];
    const prevI = data[prevId];
    const nextI = data[nextId];
    return `
      <div class="m-meta m-anim"><span>${escHtml(it.code)} · ${it.num} / ${String(IDEA_ORDER.length).padStart(2, '0')}</span><span class="m-kicker">${escHtml(it.kicker)}</span></div>
      <h3 class="m-title m-anim" id="modalTitle">${escHtml(it.title)}</h3>
      <p class="m-sub m-anim">${escHtml(it.subtitle)}</p>
      <div class="m-status-row m-anim">
        <span class="m-status">${escHtml(it.stateLabel)}</span>
        ${relBtns}
        <button type="button" class="m-cite-btn" data-copy-idea="${id}">${lang === 'en' ? 'COPY MEMO' : '复制想法摘要'}</button>
      </div>
      <div class="m-cols">
        <div>
          <h4 class="m-h m-anim">${lang === 'en' ? 'CORE HYPOTHESIS' : '核心直觉 / HYPOTHESIS'}</h4>
          <p class="m-p m-anim">${escHtml(it.hypothesis)}</p>
          <h4 class="m-h m-anim">${lang === 'en' ? 'VALIDATION DESIGN' : '验证路线 / DESIGN'}</h4>
          <ul class="m-points m-anim">${steps}</ul>
          <ul class="m-tags m-anim">${tags}</ul>
        </div>
        <div>
          <h4 class="m-h m-anim">${lang === 'en' ? 'KEY CHECKS' : '关键检验点 / CHECKS'}</h4>
          <div class="m-metrics m-anim">${checks}</div>
          <p class="m-output m-anim"><b>${lang === 'en' ? 'BOUNDARY & RISK' : '边界与风险'}</b>${escHtml(it.risk)}</p>
        </div>
      </div>
      <div class="m-pager m-anim">
        <button type="button" class="m-page-btn prev" data-nav-idea="${prevId}">
          <span class="m-page-dir">← ${lang === 'en' ? 'PREVIOUS' : '上一条想法'} · ${prevI ? escHtml(prevI.code) : ''}</span>
          <span class="m-page-name">${prevI ? escHtml(prevI.title) : ''}</span>
        </button>
        <button type="button" class="m-page-btn next" data-nav-idea="${nextId}">
          <span class="m-page-dir">${nextI ? escHtml(nextI.code) : ''} · ${lang === 'en' ? 'NEXT' : '下一条想法'} →</span>
          <span class="m-page-name">${nextI ? escHtml(nextI.title) : ''}</span>
        </button>
      </div>
    `;
  }

  function wireIdeaModal(id) {
    const copyBtn = qs('[data-copy-idea]', modalScroll);
    if (copyBtn) {
      copyBtn.addEventListener('click', () => {
        const it = getIdeaData()[id];
        if (!it) return;
        const txt = `[${it.code}] ${it.title}\n${it.subtitle}\n\n${it.hypothesis}\n\n- ${it.design.join('\n- ')}`;
        copyTextSafe(txt).then(() => {
          SFX.click();
          const orig = copyBtn.textContent;
          copyBtn.classList.add('copied');
          copyBtn.textContent = lang === 'en' ? 'COPIED ✓' : '已复制摘要 ✓';
          setTimeout(() => { copyBtn.classList.remove('copied'); copyBtn.textContent = orig; }, 1600);
        });
      });
    }
    qsa('[data-idea-ref-type]', modalScroll).forEach(btn => {
      btn.addEventListener('click', () => {
        const refType = btn.dataset.ideaRefType;
        const refId = btn.dataset.ideaRefId;
        SFX.click();
        if (refType === 'paper') openPaper(refId, null, null, { keepFocus: true });
        else if (refType === 'system') openSystem(refId, null, null, { keepFocus: true });
        else if (refType === 'lab') {
          const idxMap = { l1: 0, l2: 1, l3: 2, l4: 3 };
          const tabIdx = idxMap[refId] ?? 0;
          openMethodLab(tabIdx, null, null, { keepFocus: true });
        }
      });
    });
    qsa('[data-nav-idea]', modalScroll).forEach(btn => {
      btn.addEventListener('click', () => {
        SFX.click();
        openIdea(btn.dataset.navIdea, null, null, { keepFocus: true });
      });
    });
  }

  function unmountActiveLab() {
    if (currentLabIdx !== null) {
      try { window.__archiveMethodLab && window.__archiveMethodLab.unmount(); } catch (_) {}
      currentLabIdx = null;
    }
    modalPanel.classList.remove('is-lab-modal');
    body.classList.remove('lab-open');
  }

  let methodLabPromise = null;
  function ensureMethodLab() {
    if (window.__archiveMethodLab && typeof window.__archiveMethodLab.mount === 'function') {
      return Promise.resolve(window.__archiveMethodLab);
    }
    if (!methodLabPromise) {
      methodLabPromise = new Promise((resolve, reject) => {
        const sc = document.createElement('script');
        sc.src = 'assets/js/method-lab.js?v=20261222m11';
        sc.async = true;
        sc.onload = () => resolve(window.__archiveMethodLab || null);
        sc.onerror = reject;
        document.body.appendChild(sc);
      }).catch(() => { methodLabPromise = null; return null; });
    }
    return methodLabPromise;
  }
  if (methodSection && 'IntersectionObserver' in window) {
    const mlIO = new IntersectionObserver(entries => {
      if (entries.some(en => en.isIntersecting)) {
        mlIO.disconnect();
        ensureMethodLab();
      }
    }, { rootMargin: '600px 0px' });
    mlIO.observe(methodSection);
  } else if (methodSection) {
    ensureMethodLab();
  }

  function openMethodLab(idx, trigger, evt, opts) {
    if (!window.__archiveMethodLab || typeof window.__archiveMethodLab.mount !== 'function') {
      ensureMethodLab().then(lab => { if (lab && typeof lab.mount === 'function') openMethodLab(idx, trigger, evt, opts); });
      return;
    }
    const count = window.__archiveMethodLab.count || 4;
    const nextIdx = clamp(typeof idx === 'number' ? idx : 0, 0, count - 1);
    currentPaperId = null;
    currentSysId = null;
    currentIdeaId = null;
    currentLandmarkId = null;
    syncModalHash(null);
    currentLabIdx = nextIdx;
    modalScroll.scrollTop = 0;
    modalPanel.classList.add('is-lab-modal');
    body.classList.add('lab-open');
    resetCursorHover();
    if (!modalOpen) {
      const rect = modalPanel.getBoundingClientRect();
      let ox = rect.width / 2, oy = rect.height / 2;
      const sx = evt && evt.clientX ? evt.clientX : trigger ? trigger.getBoundingClientRect().left + trigger.getBoundingClientRect().width / 2 : window.innerWidth / 2;
      const sy = evt && evt.clientY ? evt.clientY : trigger ? trigger.getBoundingClientRect().top + trigger.getBoundingClientRect().height / 2 : window.innerHeight / 2;
      ox = clamp(sx - rect.left, 0, rect.width || window.innerWidth);
      oy = clamp(sy - rect.top, 0, rect.height || window.innerHeight);
      modalPanel.style.setProperty('--ox', ox + 'px');
      modalPanel.style.setProperty('--oy', oy + 'px');
      lastFocus = document.activeElement;
      modal.classList.add('open');
      modal.setAttribute('aria-hidden', 'false');
      body.classList.add('modal-open');
      modalOpen = true;
      clearAutoplay();
      clearSysAutoplay();
      SFX.open();
      requestAnimationFrame(() => {
        if (!modalOpen || currentLabIdx !== nextIdx) return;
        window.__archiveMethodLab.mount(modalScroll, nextIdx);
      });
      setTimeout(() => { const btn = qs('.modal-close'); if (btn) btn.focus({ preventScroll: true }); }, 60);
    } else {
      window.__archiveMethodLab.mount(modalScroll, nextIdx);
      if (!(opts && opts.keepFocus)) {
        const btn = qs('.modal-close'); if (btn) btn.focus({ preventScroll: true });
      }
    }
  }

  function openIdea(id, trigger, evt, opts) {
    const htmlStr = renderIdea(id);
    if (!htmlStr) return;
    unmountActiveLab();
    modalScroll.innerHTML = htmlStr;
    modalScroll.scrollTop = 0;
    currentPaperId = null;
    currentSysId = null;
    currentLandmarkId = null;
    currentIdeaId = id;
    resetCursorHover();
    qsa('.m-anim', modalScroll).forEach((el, i) => el.style.setProperty('--i', i));
    wireIdeaModal(id);
    if (!modalOpen) {
      const rect = modalPanel.getBoundingClientRect();
      let ox = rect.width / 2, oy = rect.height / 2;
      const sx = evt && evt.clientX ? evt.clientX : trigger ? trigger.getBoundingClientRect().left + trigger.getBoundingClientRect().width / 2 : window.innerWidth / 2;
      const sy = evt && evt.clientY ? evt.clientY : trigger ? trigger.getBoundingClientRect().top + trigger.getBoundingClientRect().height / 2 : window.innerHeight / 2;
      ox = clamp(sx - rect.left, 0, rect.width || window.innerWidth);
      oy = clamp(sy - rect.top, 0, rect.height || window.innerHeight);
      modalPanel.style.setProperty('--ox', ox + 'px');
      modalPanel.style.setProperty('--oy', oy + 'px');
      lastFocus = document.activeElement;
      modal.classList.add('open');
      modal.setAttribute('aria-hidden', 'false');
      body.classList.add('modal-open');
      modalOpen = true;
      clearAutoplay();
      clearSysAutoplay();
      SFX.open();
      setTimeout(() => { const btn = qs('.modal-close'); if (btn) btn.focus({ preventScroll: true }); }, 60);
    } else if (!(opts && opts.keepFocus)) {
      const btn = qs('.modal-close'); if (btn) btn.focus({ preventScroll: true });
    }
  }

  function openSystem(id, trigger, evt, opts) {
    const htmlStr = renderSystem(id);
    if (!htmlStr) return;
    unmountActiveLab();
    modalScroll.innerHTML = htmlStr;
    modalScroll.scrollTop = 0;
    currentPaperId = null;
    currentIdeaId = null;
    currentLandmarkId = null;
    currentSysId = id;
    resetCursorHover();
    qsa('.m-anim', modalScroll).forEach((el, i) => el.style.setProperty('--i', i));
    wireSystemModal(id);
    if (!modalOpen) {
      const rect = modalPanel.getBoundingClientRect();
      let ox = rect.width / 2, oy = rect.height / 2;
      const sx = evt && evt.clientX ? evt.clientX : trigger ? trigger.getBoundingClientRect().left + trigger.getBoundingClientRect().width / 2 : window.innerWidth / 2;
      const sy = evt && evt.clientY ? evt.clientY : trigger ? trigger.getBoundingClientRect().top + trigger.getBoundingClientRect().height / 2 : window.innerHeight / 2;
      ox = clamp(sx - rect.left, 0, rect.width || window.innerWidth);
      oy = clamp(sy - rect.top, 0, rect.height || window.innerHeight);
      modalPanel.style.setProperty('--ox', ox + 'px');
      modalPanel.style.setProperty('--oy', oy + 'px');
      lastFocus = document.activeElement;
      modal.classList.add('open');
      modal.setAttribute('aria-hidden', 'false');
      body.classList.add('modal-open');
      modalOpen = true;
      clearAutoplay();
      clearSysAutoplay();
      SFX.open();
      setTimeout(() => { const btn = qs('.modal-close'); if (btn) btn.focus({ preventScroll: true }); }, 60);
    } else if (!(opts && opts.keepFocus)) {
      const btn = qs('.modal-close'); if (btn) btn.focus({ preventScroll: true });
    }
  }

  function syncModalHash(kind, id) {
    try {
      if (kind && id) {
        const target = '#' + kind + '=' + id;
        if (window.location.hash !== target) history.replaceState(null, '', target);
      } else if (/^#(paper|landmark)=/i.test(window.location.hash || '')) {
        history.replaceState(null, '', window.location.pathname + window.location.search);
      }
    } catch (_) {}
  }

  function handleDeepLinkHash() {
    const h = (window.location.hash || '').trim();
    const pm = /^#paper=(p\d+)$/i.exec(h);
    if (pm) {
      const pid = pm[1].toLowerCase();
      if (currentPaperId !== pid) openPaper(pid);
      return;
    }
    const lm = /^#landmark=(gate|b[1-6])$/i.exec(h);
    if (lm) {
      const lid = lm[1].toLowerCase();
      showDossierPlate(lid);
      if (lid !== 'gate' && currentLandmarkId !== lid) openLandmark(lid);
    }
  }
  window.addEventListener('hashchange', handleDeepLinkHash);
  setTimeout(handleDeepLinkHash, 220);

  function openPaper(id, trigger, evt, opts) {
    const htmlStr = renderPaper(id);
    if (!htmlStr) return;
    unmountActiveLab();
    modalScroll.innerHTML = htmlStr;
    modalScroll.scrollTop = 0;
    currentSysId = null;
    currentIdeaId = null;
    currentLandmarkId = null;
    currentPaperId = id;
    syncModalHash('paper', id);
    resetCursorHover();
    qsa('.m-anim', modalScroll).forEach((el, i) => el.style.setProperty('--i', i));
    wireModalInteractive(id);
    if (!modalOpen) {
      const rect = modalPanel.getBoundingClientRect();
      let ox = rect.width / 2, oy = rect.height / 2;
      const sx = evt && evt.clientX ? evt.clientX : trigger ? trigger.getBoundingClientRect().left + trigger.getBoundingClientRect().width / 2 : window.innerWidth / 2;
      const sy = evt && evt.clientY ? evt.clientY : trigger ? trigger.getBoundingClientRect().top + trigger.getBoundingClientRect().height / 2 : window.innerHeight / 2;
      ox = clamp(sx - rect.left, 0, rect.width || window.innerWidth);
      oy = clamp(sy - rect.top, 0, rect.height || window.innerHeight);
      modalPanel.style.setProperty('--ox', ox + 'px');
      modalPanel.style.setProperty('--oy', oy + 'px');
      lastFocus = document.activeElement;
      modal.classList.add('open');
      modal.setAttribute('aria-hidden', 'false');
      body.classList.add('modal-open');
      modalOpen = true;
      clearAutoplay();
      clearSysAutoplay();
      SFX.open();
      setTimeout(() => { const btn = qs('.modal-close'); if (btn) btn.focus({ preventScroll: true }); }, 60);
    } else if (!(opts && opts.keepFocus)) {
      const btn = qs('.modal-close'); if (btn) btn.focus({ preventScroll: true });
    }
  }


  /* ------------------------------------------------------------
     3.3b NJUPT Xianlin Campus Landmarks (Hero dossier modal)
     ------------------------------------------------------------ */
  const LANDMARK_DATA_ZH = (window.ARCHIVE_DATA && window.ARCHIVE_DATA.LANDMARK_DATA_ZH) || {};

  const LANDMARK_DATA_EN = (window.ARCHIVE_DATA && window.ARCHIVE_DATA.LANDMARK_DATA_EN) || {};

  function getLandmarkData() {
    return lang === 'en' ? LANDMARK_DATA_EN : LANDMARK_DATA_ZH;
  }

  function renderLandmark(id) {
    const data = getLandmarkData();
    const b = data[id];
    if (!b) return '';
    const specs = b.specs.map(([v, l]) => `<div class="m-metric is-spec"><b>${escHtml(v)}</b><span>${escHtml(l)}</span></div>`).join('');
    const points = b.highlights.map(x => `<li>${escHtml(x)}</li>`).join('');
    const tags = b.tags.map(x => `<li>${escHtml(x)}</li>`).join('');
    const dims = LANDMARK_IMG_DIMS[id] || [1400, 820];
    const idx = LANDMARK_ORDER.indexOf(id);
    const prevId = LANDMARK_ORDER[(idx - 1 + LANDMARK_ORDER.length) % LANDMARK_ORDER.length];
    const nextId = LANDMARK_ORDER[(idx + 1) % LANDMARK_ORDER.length];
    const prevB = data[prevId];
    const nextB = data[nextId];
    return `
      <div class="m-meta m-anim"><span>${b.num} / ${String(LANDMARK_ORDER.length).padStart(2, '0')}</span><span class="m-kicker">${escHtml(b.kicker)}</span></div>
      <h3 class="m-title m-anim" id="modalTitle">${escHtml(b.title)}</h3>
      <p class="m-sub m-anim">${escHtml(b.subtitle)}</p>
      <div class="m-status-row m-anim">
        <span class="m-status">${escHtml(b.status)}</span>
      </div>
      ${renderModalMedia(b, dims, lang === 'en' ? 'Zoom landmark view' : '点击放大地标图')}
      <div class="m-cols">
        <div>
          <h4 class="m-h m-anim">${lang === 'en' ? 'OVERVIEW' : '建筑概览 / OVERVIEW'}</h4>
          <p class="m-p m-anim">${escHtml(b.overview)}</p>
          <h4 class="m-h m-anim">${lang === 'en' ? 'HIGHLIGHTS' : '空间与亮点 / HIGHLIGHTS'}</h4>
          <ul class="m-points m-anim">${points}</ul>
          <ul class="m-tags m-anim">${tags}</ul>
        </div>
        <div>
          <h4 class="m-h m-anim">${lang === 'en' ? 'PROFILE' : '地标档案 / PROFILE'}</h4>
          <div class="m-metrics m-anim">${specs}</div>
          <p class="m-output m-anim"><b>${lang === 'en' ? 'CAMPUS NOTE' : '校区注记'}</b>${escHtml(b.note)}</p>
        </div>
      </div>
      <div class="m-pager m-anim">
        <button type="button" class="m-page-btn prev" data-nav-landmark="${prevId}">
          <span class="m-page-dir">← ${lang === 'en' ? 'PREVIOUS' : '上一处'} · ${prevB ? prevB.num : ''}</span>
          <span class="m-page-name">${prevB ? escHtml(prevB.title) : ''}</span>
        </button>
        <button type="button" class="m-page-btn next" data-nav-landmark="${nextId}">
          <span class="m-page-dir">${nextB ? nextB.num : ''} · ${lang === 'en' ? 'NEXT' : '下一处'} →</span>
          <span class="m-page-name">${nextB ? escHtml(nextB.title) : ''}</span>
        </button>
      </div>`;
  }

  function wireLandmarkModal(id) {
    const fig = qs('[data-lb-open]', modalScroll);
    if (fig) {
      const openLb = () => {
        const img = qs('img', fig);
        const cap = qs('figcaption', fig);
        if (img && typeof openLightbox === 'function') openLightbox(img.src, img.alt, cap ? cap.textContent : '');
      };
      fig.addEventListener('click', openLb);
      fig.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openLb(); } });
    }
    wireModalMedia(modalScroll);
    qsa('[data-nav-landmark]', modalScroll).forEach(btn => {
      btn.addEventListener('click', () => {
        const nextId = btn.dataset.navLandmark;
        SFX.click();
        showDossierPlate(nextId);
        openLandmark(nextId, null, null, { keepFocus: true });
      });
    });
  }

  function openLandmark(id, trigger, evt, opts) {
    const htmlStr = renderLandmark(id);
    if (!htmlStr) return;
    unmountActiveLab();
    modalScroll.innerHTML = htmlStr;
    modalScroll.scrollTop = 0;
    currentPaperId = null;
    currentSysId = null;
    currentIdeaId = null;
    currentLandmarkId = id;
    syncModalHash('landmark', id);
    resetCursorHover();
    qsa('.m-anim', modalScroll).forEach((el, i) => el.style.setProperty('--i', i));
    wireLandmarkModal(id);
    if (!modalOpen) {
      const rect = modalPanel.getBoundingClientRect();
      let ox = rect.width / 2, oy = rect.height / 2;
      const sx = evt && evt.clientX ? evt.clientX : trigger ? trigger.getBoundingClientRect().left + trigger.getBoundingClientRect().width / 2 : window.innerWidth / 2;
      const sy = evt && evt.clientY ? evt.clientY : trigger ? trigger.getBoundingClientRect().top + trigger.getBoundingClientRect().height / 2 : window.innerHeight / 2;
      ox = clamp(sx - rect.left, 0, rect.width || window.innerWidth);
      oy = clamp(sy - rect.top, 0, rect.height || window.innerHeight);
      modalPanel.style.setProperty('--ox', ox + 'px');
      modalPanel.style.setProperty('--oy', oy + 'px');
      lastFocus = document.activeElement;
      modal.classList.add('open');
      modal.setAttribute('aria-hidden', 'false');
      body.classList.add('modal-open');
      modalOpen = true;
      clearAutoplay();
      clearSysAutoplay();
      SFX.open();
      setTimeout(() => { const btn = qs('.modal-close'); if (btn) btn.focus({ preventScroll: true }); }, 60);
    } else if (!(opts && opts.keepFocus)) {
      const btn = qs('.modal-close'); if (btn) btn.focus({ preventScroll: true });
    }
  }

  function closePaper() {
    if (!modalOpen) return;
    qsa('video', modalScroll).forEach(v => { try { v.pause(); } catch (_) {} });
    unmountActiveLab();
    modal.classList.remove('open');
    modal.setAttribute('aria-hidden', 'true');
    body.classList.remove('modal-open');
    modalOpen = false;
    currentPaperId = null;
    currentSysId = null;
    currentIdeaId = null;
    currentLandmarkId = null;
    syncModalHash(null);
    resetCursorHover();
    SFX.close();
    if (lastFocus && typeof lastFocus.focus === 'function') lastFocus.focus({ preventScroll: true });
    resetAutoplay();
    scheduleSysAutoplay();
    startHeroLandmarkAuto();
  }

  function initIdeasInteractive() {
    const ideasSec = qs('#ideas');
    const grid = ideasSec && qs('.idea-grid', ideasSec);
    if (!ideasSec || !grid) return;
    const cards = qsa('.idea', grid);
    cards.forEach(card => {
      const id = card.dataset.idea;
      if (!id) return;
      card.setAttribute('aria-haspopup', 'dialog');
      let iDownX = null, iDownY = null;
      card.addEventListener('pointerdown', e => {
        if (e.pointerType === 'mouse' && e.button === 0) { iDownX = e.clientX; iDownY = e.clientY; }
      });
      card.addEventListener('click', e => {
        if (e.target.closest('a, button')) return;
        if (iDownX !== null && (Math.abs(e.clientX - iDownX) > 8 || Math.abs(e.clientY - iDownY) > 8)) {
          iDownX = iDownY = null;
          return;
        }
        iDownX = iDownY = null;
        const sel = window.getSelection && window.getSelection();
        if (sel && !sel.isCollapsed && sel.toString().trim()) return;
        openIdea(id, card, e);
      });
      card.addEventListener('keydown', e => {
        if (e.key === 'Enter' || e.key === ' ') {
          if (e.target.closest('a, button')) return;
          e.preventDefault();
          openIdea(id, card, null);
        }
      });
    });

    if (!qs('.idea-filter-bar', ideasSec)) {
      const bar = document.createElement('div');
      bar.className = 'idea-filter-bar mono';
      bar.setAttribute('role', 'tablist');
      const filters = [
        { key: 'all', zh: '全部', en: 'ALL' },
        { key: 'active', zh: '进行中', en: 'ACTIVE' },
        { key: 'seed', zh: '种子', en: 'SEED' },
        { key: 'paused', zh: '暂缓', en: 'PAUSED' }
      ];
      let activeFilter = 'all';
      const countFor = key => key === 'all' ? cards.length : cards.filter(c => c.dataset.state === key).length;
      bar.innerHTML = filters.map(f =>
        `<button type="button" class="idea-filter-btn${f.key === 'all' ? ' is-active' : ''}" data-filter="${f.key}" role="tab" aria-selected="${f.key === 'all'}"><span class="ifb-lbl">${lang === 'en' ? f.en : f.zh}</span><b class="ifb-cnt">${countFor(f.key)}</b></button>`
      ).join('');
      grid.parentNode.insertBefore(bar, grid);
      const applyFilter = key => {
        activeFilter = key;
        qsa('.idea-filter-btn', bar).forEach(b => {
          const on = b.dataset.filter === key;
          b.classList.toggle('is-active', on);
          b.setAttribute('aria-selected', String(on));
        });
        cards.forEach(c => {
          const hide = key !== 'all' && c.dataset.state !== key;
          c.classList.toggle('is-filtered-out', hide);
          c.hidden = hide;
        });
      };
      qsa('.idea-filter-btn', bar).forEach(btn => {
        btn.addEventListener('click', () => {
          if (btn.dataset.filter === activeFilter) return;
          SFX.tick();
          applyFilter(btn.dataset.filter);
        });
      });
      syncIdeasFilterLang = () => {
        bar.setAttribute('aria-label', lang === 'en' ? 'Filter open ideas by status' : '按状态筛选开放想法');
        filters.forEach(f => {
          const lbl = qs(`.idea-filter-btn[data-filter="${f.key}"] .ifb-lbl`, bar);
          if (lbl) lbl.textContent = lang === 'en' ? f.en : f.zh;
        });
      };
      syncIdeasFilterLang();
    }
  }

  papers.forEach(paper => {
    paper.setAttribute('aria-haspopup', 'dialog');
    let downX = null, downY = null;
    paper.addEventListener('pointerdown', e => {
      if (e.pointerType === 'mouse' && e.button === 0) { downX = e.clientX; downY = e.clientY; }
    });
    paper.addEventListener('click', e => {
      if (downX !== null && (Math.abs(e.clientX - downX) > 8 || Math.abs(e.clientY - downY) > 8)) return;
      const sel = window.getSelection && window.getSelection();
      if (sel && !sel.isCollapsed && sel.toString().trim()) return;
      openPaper(paper.dataset.paper, paper, e);
    });
    paper.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openPaper(paper.dataset.paper, paper, null); }
    });
  });
  qsa('[data-close]', modal).forEach(el => el.addEventListener('click', closePaper));
  document.addEventListener('keydown', e => {
    if (!modalOpen || lightboxOpen || cmdOpen) return;
    if (e.key === 'Escape') { closePaper(); return; }
    const inFormEl = e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName);
    if (inFormEl && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) return;
    if (e.key === 'ArrowLeft' && currentPaperId) {
      e.preventDefault();
      const idx = PAPER_ORDER.indexOf(currentPaperId);
      SFX.click();
      openPaper(PAPER_ORDER[(idx - 1 + PAPER_ORDER.length) % PAPER_ORDER.length], null, null, { keepFocus: true });
      return;
    }
    if (e.key === 'ArrowRight' && currentPaperId) {
      e.preventDefault();
      const idx = PAPER_ORDER.indexOf(currentPaperId);
      SFX.click();
      openPaper(PAPER_ORDER[(idx + 1) % PAPER_ORDER.length], null, null, { keepFocus: true });
      return;
    }
    if (e.key === 'ArrowLeft' && currentSysId) {
      e.preventDefault();
      const idx = SYS_ORDER.indexOf(currentSysId);
      SFX.click();
      openSystem(SYS_ORDER[(idx - 1 + SYS_ORDER.length) % SYS_ORDER.length], null, null, { keepFocus: true });
      return;
    }
    if (e.key === 'ArrowRight' && currentSysId) {
      e.preventDefault();
      const idx = SYS_ORDER.indexOf(currentSysId);
      SFX.click();
      openSystem(SYS_ORDER[(idx + 1) % SYS_ORDER.length], null, null, { keepFocus: true });
      return;
    }
    if (e.key === 'ArrowLeft' && currentIdeaId) {
      e.preventDefault();
      const idx = IDEA_ORDER.indexOf(currentIdeaId);
      SFX.click();
      openIdea(IDEA_ORDER[(idx - 1 + IDEA_ORDER.length) % IDEA_ORDER.length], null, null, { keepFocus: true });
      return;
    }
    if (e.key === 'ArrowRight' && currentIdeaId) {
      e.preventDefault();
      const idx = IDEA_ORDER.indexOf(currentIdeaId);
      SFX.click();
      openIdea(IDEA_ORDER[(idx + 1) % IDEA_ORDER.length], null, null, { keepFocus: true });
      return;
    }
    if (e.key === 'ArrowLeft' && currentLabIdx !== null) {
      e.preventDefault();
      SFX.click();
      openMethodLab((currentLabIdx - 1 + 4) % 4, null, null, { keepFocus: true });
      return;
    }
    if (e.key === 'ArrowRight' && currentLabIdx !== null) {
      e.preventDefault();
      SFX.click();
      openMethodLab((currentLabIdx + 1) % 4, null, null, { keepFocus: true });
      return;
    }
    if (e.key === 'ArrowLeft' && currentLandmarkId) {
      e.preventDefault();
      const idx = LANDMARK_ORDER.indexOf(currentLandmarkId);
      const prevId = LANDMARK_ORDER[(idx - 1 + LANDMARK_ORDER.length) % LANDMARK_ORDER.length];
      SFX.click();
      showDossierPlate(prevId);
      openLandmark(prevId, null, null, { keepFocus: true });
      return;
    }
    if (e.key === 'ArrowRight' && currentLandmarkId) {
      e.preventDefault();
      const idx = LANDMARK_ORDER.indexOf(currentLandmarkId);
      const nextId = LANDMARK_ORDER[(idx + 1) % LANDMARK_ORDER.length];
      SFX.click();
      showDossierPlate(nextId);
      openLandmark(nextId, null, null, { keepFocus: true });
      return;
    }
    if (e.key === 'Tab') {
      const f = qsa('button, [href], input, [tabindex]:not([tabindex="-1"])', modalPanel).filter(el => el.offsetParent !== null);
      if (!f.length) return;
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });

  /* ------------------------------------------------------------
     3.4 Hero dossier: six archive drawers
     Hover / focus a row to pull that paper's figure plate; click to jump to the paper.
     ------------------------------------------------------------ */
  const dossierEl = qs('#dossier');
  const dossierRowSel = '.dossier-row';
  const dossierRows = () => qsa(dossierRowSel);
  const dossierPeek = qs('#dossierPeek');
  const dossierPeekImg = qs('#dossierPeekImg');
  const dossierPeekCap = qs('#dossierPeekCap');
  const dossierPeekField = qs('#dossierPeekField');
  const dossierCount = qs('#dossierCount');
  const heroFoot = qs('.hero-foot');
  let dossierSwapTimer = 0;
  const HERO_LANDMARK_CYCLE = ['gate', 'b1', 'b2', 'b3', 'b4', 'b5', 'b6'];
  const HERO_LANDMARK_INTERVAL = 3000;
  let dossierActive = dossierRows().length ? dossierRows()[0].dataset.landmark : 'b1';
  let heroLandmarkKey = 'gate';
  let heroLandmarkTimer = 0;
  let heroLandmarkInView = true;
  let dossierHovering = false;
  let heroOrbiting = false;

  function syncHeroLandmarkBar() {
    const hlbBar = qs('#heroLandmarkBar');
    if (!hlbBar) return;
    const hlbIdx = qs('#heroLandmarkIdx', hlbBar);
    const hlbName = qs('#heroLandmarkName', hlbBar);
    const hlbCta = qs('#heroLandmarkCta', hlbBar);
    const hlbPrev = qs('#heroLandmarkPrev', hlbBar);
    const hlbNext = qs('#heroLandmarkNext', hlbBar);
    if (heroLandmarkKey === 'gate') {
      if (hlbIdx) hlbIdx.textContent = '00 / 06';
      if (hlbName) hlbName.textContent = lang === 'en' ? 'Xianlin South Gate' : '仙林南大门';
      if (hlbCta) hlbCta.textContent = lang === 'en' ? '6 LANDMARKS ↗' : '六大地标 ↗';
    } else {
      const b = getLandmarkData()[heroLandmarkKey];
      if (b) {
        if (hlbIdx) hlbIdx.textContent = b.num + ' / 06';
        if (hlbName) hlbName.textContent = b.title;
        if (hlbCta) hlbCta.textContent = lang === 'en' ? 'DETAILS ↗' : '建筑介绍 ↗';
      }
    }
    if (hlbPrev) hlbPrev.setAttribute('aria-label', lang === 'en' ? 'Previous landmark' : '上一处地标');
    if (hlbNext) hlbNext.setAttribute('aria-label', lang === 'en' ? 'Next landmark' : '下一处地标');
    hlbBar.setAttribute('aria-label', lang === 'en' ? 'Xianlin campus landmark switcher' : '仙林地标切换与介绍');
  }

  function dossierCapFor(id) {
    const rows = dossierRows();
    const row = rows.find(r => r.dataset.landmark === id);
    const idx = rows.indexOf(row);
    const num = String(idx + 1).padStart(2, '0');
    return 'LANDMARK ' + num + (row && row.dataset.fig ? ' · ' + row.dataset.fig : '');
  }
  function showDossierPlate(id) {
    if (id === 'gate') {
      heroLandmarkKey = 'gate';
      if (typeof Field !== 'undefined' && Field.setFocus) Field.setFocus('gate');
      dossierRows().forEach(r => r.classList.remove('is-active'));
      syncHeroLandmarkBar();
      return;
    }
    const b = getLandmarkData()[id];
    if (!b) return;
    dossierActive = id;
    heroLandmarkKey = id;
    if (typeof Field !== 'undefined' && Field.setFocus) Field.setFocus(id);
    dossierRows().forEach(r => r.classList.toggle('is-active', r.dataset.landmark === id));
    syncHeroLandmarkBar();
    if (!dossierPeek || !dossierPeekImg) return;
    if (dossierPeekImg.getAttribute('src') === b.img) {
      if (dossierPeekCap) dossierPeekCap.textContent = dossierCapFor(id);
      if (dossierPeekField) dossierPeekField.textContent = b.kicker || '';
      return;
    }
    dossierPeek.classList.add('is-swapping');
    clearTimeout(dossierSwapTimer);
    dossierSwapTimer = setTimeout(() => {
      const dims = LANDMARK_IMG_DIMS[id] || [1400, 820];
      dossierPeekImg.setAttribute('src', b.img);
      dossierPeekImg.setAttribute('width', dims[0]);
      dossierPeekImg.setAttribute('height', dims[1]);
      if (dossierPeekCap) dossierPeekCap.textContent = dossierCapFor(id);
      if (dossierPeekField) dossierPeekField.textContent = b.kicker || '';
      requestAnimationFrame(() => dossierPeek.classList.remove('is-swapping'));
    }, 170);
  }
  function restartHeroAutoBar() {
    [dossierEl, qs('#heroLandmarkBar')].forEach(el => {
      if (!el) return;
      el.classList.remove('is-ticking');
      void el.offsetWidth;
      if (html.classList.contains('hero-auto-running')) el.classList.add('is-ticking');
    });
  }
  function stopHeroLandmarkAuto() {
    if (heroLandmarkTimer) { clearInterval(heroLandmarkTimer); heroLandmarkTimer = 0; }
    html.classList.remove('hero-auto-running');
    if (dossierEl) dossierEl.classList.remove('is-ticking');
    const _hb = qs('#heroLandmarkBar'); if (_hb) _hb.classList.remove('is-ticking');
  }
  function startHeroLandmarkAuto() {
    stopHeroLandmarkAuto();
    if (!motionOn || html.classList.contains('reduced') || document.hidden || modalOpen || !heroLandmarkInView || dossierHovering || heroOrbiting) return;
    html.classList.add('hero-auto-running');
    restartHeroAutoBar();
    heroLandmarkTimer = setInterval(() => {
      if (!motionOn || html.classList.contains('reduced') || document.hidden || modalOpen || !heroLandmarkInView || dossierHovering || heroOrbiting) {
        stopHeroLandmarkAuto();
        return;
      }
      const idx = HERO_LANDMARK_CYCLE.indexOf(heroLandmarkKey);
      const nextKey = HERO_LANDMARK_CYCLE[(idx + 1) % HERO_LANDMARK_CYCLE.length];
      showDossierPlate(nextKey);
      restartHeroAutoBar();
    }, HERO_LANDMARK_INTERVAL);
  }
  function stepHeroLandmark(delta) {
    const idx = HERO_LANDMARK_CYCLE.indexOf(heroLandmarkKey);
    const nextKey = HERO_LANDMARK_CYCLE[(idx + delta + HERO_LANDMARK_CYCLE.length) % HERO_LANDMARK_CYCLE.length];
    showDossierPlate(nextKey);
    startHeroLandmarkAuto();
  }
  function jumpToPaper(id) {
    const idx = papers.findIndex(p => p.dataset.paper === id);
    if (idx < 0 || !researchPin) return;
    const y = Math.max(0, researchPin.getBoundingClientRect().top + window.scrollY - 24);
    const smooth = motionOn && !html.classList.contains('reduced');
    clearAutoplay();
    autoUserHoldUntil = 0;
    window.scrollTo({ top: y, behavior: smooth ? 'smooth' : 'auto' });
    if (smooth) setTimeout(() => goToPaper(idx, { wrap: false, duration: 900 }), 620);
    else goToPaper(idx, { wrap: false });
  }
  // delegated, so rows added later keep working
  if (dossierEl) {
    dossierEl.addEventListener('pointerover', e => {
      dossierHovering = true;
      stopHeroLandmarkAuto();
      const row = e.target.closest && e.target.closest(dossierRowSel);
      if (row) showDossierPlate(row.dataset.landmark);
    });
    dossierEl.addEventListener('pointerleave', () => {
      dossierHovering = false;
      startHeroLandmarkAuto();
    });
    dossierEl.addEventListener('focusin', e => {
      dossierHovering = true;
      stopHeroLandmarkAuto();
      const row = e.target.closest && e.target.closest(dossierRowSel);
      if (row) showDossierPlate(row.dataset.landmark);
    });
    dossierEl.addEventListener('focusout', e => {
      if (!dossierEl.contains(e.relatedTarget)) {
        dossierHovering = false;
        startHeroLandmarkAuto();
      }
    });
    dossierEl.addEventListener('click', e => {
      const row = e.target.closest && e.target.closest(dossierRowSel);
      if (!row) return;
      SFX.click();
      stopHeroLandmarkAuto();
      showDossierPlate(row.dataset.landmark);
      openLandmark(row.dataset.landmark, row, e);
    });
  }
  if (hero) {
    hero.addEventListener('click', e => {
      const prevBtn = e.target && e.target.closest && e.target.closest('#heroLandmarkPrev');
      if (prevBtn) { SFX.click(); stepHeroLandmark(-1); return; }
      const nextBtn = e.target && e.target.closest && e.target.closest('#heroLandmarkNext');
      if (nextBtn) { SFX.click(); stepHeroLandmark(1); return; }
      const openBtn = e.target && e.target.closest && e.target.closest('#heroLandmarkBtn');
      if (openBtn) {
        SFX.click();
        stopHeroLandmarkAuto();
        const targetId = heroLandmarkKey === 'gate' ? 'b1' : heroLandmarkKey;
        showDossierPlate(targetId);
        openLandmark(targetId, openBtn, e);
      }
    });
  }
  window.addEventListener('archive:lang', syncHeroLandmarkBar);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stopHeroLandmarkAuto();
    else startHeroLandmarkAuto();
  });
  window.addEventListener('hero-orbit-start', () => { heroOrbiting = true; stopHeroLandmarkAuto(); });
  window.addEventListener('hero-orbit-end', () => { heroOrbiting = false; startHeroLandmarkAuto(); });
  window.addEventListener('hero-landmark-swipe', e => {
    const d = e && e.detail && e.detail.delta ? e.detail.delta : 1;
    SFX.click();
    stepHeroLandmark(d);
  });
  document.addEventListener('keydown', e => {
    if (modalOpen || cmdOpen || lightboxOpen || body.classList.contains('wt-open') || !heroLandmarkInView || window.scrollY > window.innerHeight * 0.6) return;
    const ae = document.activeElement;
    if (ae && (ae.tagName === 'INPUT' || ae.tagName === 'TEXTAREA' || ae.tagName === 'SELECT' || ae.isContentEditable)) return;
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === 'ArrowLeft') { e.preventDefault(); SFX.click(); stepHeroLandmark(-1); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); SFX.click(); stepHeroLandmark(1); }
    else if (e.key === 'Enter' && (!ae || ae === document.body)) {
      e.preventDefault();
      SFX.click();
      stopHeroLandmarkAuto();
      const targetId = heroLandmarkKey === 'gate' ? 'b1' : heroLandmarkKey;
      showDossierPlate(targetId);
      openLandmark(targetId);
    }
  });
  syncHeroLandmarkBar();

  /* The card only appears when the right-hand column really has room for it. Everything is
     measured, never assumed: the HUD above and the footer below are the hard limits, and the
     figure plate shrinks (or drops) before the drawer list ever gets cut off. More papers
     simply make the list scroll inside its own box. */
  const DOSSIER_MIN_W = 1180, DOSSIER_MIN_AVAIL = 250;
  let dossierRaf = 0;
  let dossierIO = null;
  function layoutDossier() {
    if (!dossierEl || !hero) return;
    const n = dossierRows().length;
    if (dossierCount && n) dossierCount.textContent = String(n).padStart(2, '0') + ' / ' + String(n).padStart(2, '0');

    const wide = window.innerWidth >= DOSSIER_MIN_W;
    if (!wide) { html.classList.remove('dossier-on'); return; }

    const hud = qs('.hero-hud');
    const hudShown = hud && getComputedStyle(hud).display !== 'none';
    const heroRect = hero.getBoundingClientRect();
    // Everything below is measured in viewport space, so it must be converted back to
    // hero-relative offsets. Otherwise a reload that starts mid-page (browser restores the
    // scroll position) parks the card thousands of pixels above the hero.
    const heroTop = heroRect.top;
    const top = (hudShown ? hud.getBoundingClientRect().bottom - heroTop : 96) + 24;
    const bottom = (heroFoot ? heroFoot.getBoundingClientRect().top - heroTop : heroRect.height - 40) - 20;
    const avail = Math.round(bottom - top);
    if (avail < DOSSIER_MIN_AVAIL) { html.classList.remove('dossier-on'); return; }

    html.classList.add('dossier-on');
    dossierEl.style.setProperty('--dossier-top', Math.round(top) + 'px');
    dossierEl.style.setProperty('--dossier-h', avail + 'px');

    // measure the real list instead of guessing row heights, so a longer archive still fits
    const list = qs('.dossier-list', dossierEl);
    if (!list) return;
    const headH = qs('.dossier-head', dossierEl).getBoundingClientRect().height;
    const rowsH = list.scrollHeight;
    const room = avail - headH - 15;               // what the drawer list may use
    if (rowsH <= room) {
      // every drawer is visible: spend the leftover on the figure plate
      const plateImg = clamp(Math.round(room - rowsH - 39 - 4), 0, 104);
      dossierEl.classList.remove('is-scroll');
      dossierEl.classList.toggle('is-nopeek', plateImg < 52);
      dossierEl.style.setProperty('--peek-h', plateImg + 'px');
    } else {
      // a long archive: drop the plate and let the list scroll inside its own box
      dossierEl.classList.add('is-scroll');
      dossierEl.classList.add('is-nopeek');
      dossierEl.style.setProperty('--peek-h', '0px');
    }
  }
  function scheduleDossier() {
    if (dossierRaf) return;
    dossierRaf = requestAnimationFrame(() => { dossierRaf = 0; layoutDossier(); });
  }
  if (dossierEl) {
    layoutDossier();
    initDossierReveal();
    window.addEventListener('resize', debounce(scheduleDossier, 120), { passive: true });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(layoutDossier);
    window.addEventListener('load', layoutDossier);
    // the archive can grow at runtime (new papers rendered in): re-measure when it does
    if ('ResizeObserver' in window) new ResizeObserver(scheduleDossier).observe(qs('.dossier-list', dossierEl));
    if ('MutationObserver' in window) {
      new MutationObserver(scheduleDossier).observe(qs('.dossier-list', dossierEl), { childList: true });
    }
  }
  /* Replayable entrance, same rule as the .reveal blocks: play when the hero comes into view,
     reset when it has fully left, so scrolling back up shows the drawers sliding in again. */
  function initDossierReveal() {
    if (!dossierEl || !('IntersectionObserver' in window)) { if (dossierEl) dossierEl.classList.add('in'); return; }
    dossierIO = new IntersectionObserver(entries => {
      entries.forEach(en => {
        heroLandmarkInView = en.isIntersecting && en.intersectionRatio >= 0.12;
        if (heroLandmarkInView) {
          dossierEl.classList.add('in');
          startHeroLandmarkAuto();
        } else {
          if (!en.isIntersecting) dossierEl.classList.remove('in');
          stopHeroLandmarkAuto();
        }
      });
    }, { threshold: [0, 0.12], rootMargin: '0px 0px -6% 0px' });
    dossierIO.observe(hero);
    startHeroLandmarkAuto();
  }
  const LANDMARK_SHORT_TAG = {
    zh: { b1: '彩虹台阶 / 藏书', b2: '校史 · 通信馆', b3: '红色记忆 / 樱花', b4: '主馆 / 典礼场', b5: '演艺 / 思政堂', b6: '校园地标 / 全景' },
    en: { b1: 'Rainbow Steps', b2: 'History · Telecom', b3: 'Plaza · Blossoms', b4: 'Main Arena', b5: 'Youth Theater', b6: 'Campus Summit' }
  };
  function syncDossierLang() {
    const data = getLandmarkData();
    const isEn = lang === 'en';
    if (dossierEl) {
      dossierEl.setAttribute('aria-label', isEn ? 'Xianlin campus landmarks' : '仙林地标索引');
      const headLabel = qs('.dossier-head span:first-child', dossierEl);
      if (headLabel) headLabel.textContent = isEn ? 'XIANLIN LANDMARKS / CAMPUS INDEX' : '仙林地标 / CAMPUS INDEX';
      const tags = isEn ? LANDMARK_SHORT_TAG.en : LANDMARK_SHORT_TAG.zh;
      qsa('.dossier-row[data-landmark]', dossierEl).forEach(row => {
        const id = row.dataset.landmark;
        const b = data[id];
        if (!b) return;
        const tEl = qs('.d-title', row);
        const sEl = qs('.d-status', row);
        if (tEl) tEl.textContent = b.title;
        if (sEl) sEl.textContent = tags[id] || b.kicker || '';
      });
    }
    const db = data[dossierActive];
    if (db) {
      if (dossierPeekCap) {
        const activeRow = dossierEl && qs(`.dossier-row[data-landmark="${dossierActive}"]`, dossierEl);
        const fig = (activeRow && activeRow.dataset.fig) || 'LANDMARK';
        dossierPeekCap.textContent = `LANDMARK ${db.num} · ${fig}`;
      }
      if (dossierPeekField) dossierPeekField.textContent = db.kicker || '';
    }
    syncHeroLandmarkBar();
    layoutDossier();
  }

  /* ------------------------------------------------------------
     3.5 Instant language switch (no reload, in-place DOM swap)
     ------------------------------------------------------------ */
  const langBtn = qs('#langBtn');
  const I18N = window.ARCHIVE_I18N || null;
  const i18nTargets = [];
  if (I18N && Array.isArray(I18N.entries)) {
    I18N.entries.forEach(entry => {
      let el = body;
      const parts = entry.path.split('.');
      for (let i = 0; i < parts.length; i++) {
        el = el.children[Number(parts[i])];
        if (!el) return;
      }
      if (!el.tagName || el.tagName.toLowerCase() !== entry.tag) return;
      i18nTargets.push({ el, entry });
    });
  }

  function jumpToY(y) {
    const root = document.documentElement;
    const prev = root.style.scrollBehavior;
    root.style.scrollBehavior = 'auto';
    window.scrollTo(0, y);
    root.style.scrollBehavior = prev;
  }

  /* Cross-sector jump: short hops stay smooth; long jumps across multiple world wipes
     sweep through a directional luminous blade curtain with target-world atmosphere & transit plate. */
  const JUMP_TARGET_WORLD = {
    top: 'paper',
    hero: 'paper',
    research: 'chrome',
    systems: 'stars',
    ideas: 'holo',
    methods: 'cyber',
    about: 'vapor',
    contact: 'vapor'
  };
  const JUMP_WORLD_META = {
    paper:  {
      code: '00 PAPER DESK',
      zh: '「俱怀逸兴壮思飞，欲上青天览明月。」',
      zhCite: '— 李白',
      en: '“To strive, to seek, to find, and not to yield.”',
      enCite: '— Alfred, Lord Tennyson'
    },
    chrome: {
      code: '01 LIQUID CHROME',
      zh: '「滟滟随波千万里，何处春江无月明。」',
      zhCite: '— 张若虚',
      en: '“The tide is full, the moon lies fair upon the straits.”',
      enCite: '— Matthew Arnold'
    },
    stars:  {
      code: '02 CONSTELLATION',
      zh: '「星垂平野阔，月涌大江流。」',
      zhCite: '— 杜甫',
      en: '“Ye stars! which are the poetry of heaven!”',
      enCite: '— Lord Byron'
    },
    holo:   {
      code: '03 HOLO CARD',
      zh: '「云销雨霁，彩彻区明。」',
      zhCite: '— 王勃',
      en: '“Life, like a dome of many-coloured glass, stains the white radiance of Eternity.”',
      enCite: '— Percy Bysshe Shelley'
    },
    cyber:  {
      code: '04 CYBERPUNK',
      zh: '「东风夜放花千树，更吹落、星如雨。」',
      zhCite: '— 辛弃疾',
      en: '“Do not go gentle into that good night. Rage, rage against the dying of the light.”',
      enCite: '— Dylan Thomas'
    },
    vapor:  {
      code: '05 VAPORWAVE',
      zh: '「落霞与孤鹜齐飞，秋水共长天一色。」',
      zhCite: '— 王勃',
      en: '“Whose dwelling is the light of setting suns, and the round ocean and the living air.”',
      enCite: '— William Wordsworth'
    }
  };
  let jumpVeilEl = null;
  let jumpFromEl = null;
  let jumpToElRef = null;
  let jumpVerseEl = null;
  let jumpCiteEl = null;
  let jumpTimer = 0;
  let jumpRevealTimer = 0;
  let jumpEndTimer = 0;
  function ensureJumpVeil() {
    if (jumpVeilEl) return jumpVeilEl;
    jumpVeilEl = document.createElement('div');
    jumpVeilEl.className = 'jump-veil';
    jumpVeilEl.setAttribute('aria-hidden', 'true');
    jumpVeilEl.innerHTML =
      '<div class="jump-curtain">' +
        '<div class="jump-fx" aria-hidden="true">' +
          '<i class="jfx-a"></i><i class="jfx-b"></i><i class="jfx-c"></i><i class="jfx-d"></i>' +
        '</div>' +
        '<div class="jump-plate">' +
          '<div class="jump-route"><span class="jump-from">00 PAPER</span><span class="jump-arrow">⟶</span><span class="jump-to">05 VAPOR</span></div>' +
          '<p class="jump-verse"></p>' +
          '<div class="jump-cite"></div>' +
          '<div class="jump-bar"></div>' +
        '</div>' +
      '</div>' +
      '<div class="jump-blade"></div>';
    body.appendChild(jumpVeilEl);
    jumpFromEl = qs('.jump-from', jumpVeilEl);
    jumpToElRef = qs('.jump-to', jumpVeilEl);
    jumpVerseEl = qs('.jump-verse', jumpVeilEl);
    jumpCiteEl = qs('.jump-cite', jumpVeilEl);
    return jumpVeilEl;
  }
  function getTargetScrollY(el) {
    if (!el || el.id === 'top') return 0;
    const rawTop = el.getBoundingClientRect().top + window.scrollY;
    if (el.previousElementSibling && el.previousElementSibling.classList && el.previousElementSibling.classList.contains('world-wipe')) {
      return Math.max(0, Math.round(rawTop + 2));
    }
    const navH = nav ? (nav.getBoundingClientRect().height || 64) : 64;
    return Math.max(0, Math.round(rawTop - (navH + 20)));
  }
  function smoothJumpTo(targetOrSel, opts = {}) {
    const el = typeof targetOrSel === 'string' ? qs(targetOrSel) : targetOrSel;
    if (!el) return;
    const targetY = getTargetScrollY(el);
    const startY = window.scrollY;
    const dist = Math.abs(targetY - startY);
    if (!motionOn || html.classList.contains('reduced')) {
      jumpToY(targetY);
      syncWorldState();
      return;
    }
    const fromWorld = activeWorld || 'paper';
    const toWorld = JUMP_TARGET_WORLD[el.id] || 'chrome';
    if (fromWorld === toWorld && dist < window.innerHeight * 1.15 && !opts.forceVeil) {
      window.scrollTo({ top: targetY, behavior: 'smooth' });
      return;
    }
    const dir = targetY >= startY ? 'down' : 'up';
    if (window.WorldTransit && typeof window.WorldTransit.run === 'function') {
      html.classList.add('is-jumping');
      window.WorldTransit.run({
        fromWorld,
        toWorld,
        dir,
        lang,
        onMidpoint: () => {
          jumpToY(targetY);
          if (typeof scrollFrame === 'function') scrollFrame();
          else syncWorldState();
        },
        onComplete: () => {
          if (typeof scrollFrame === 'function') scrollFrame();
          html.classList.remove('is-jumping');
          if (restartThemes) restartThemes();
          if (typeof syncResearchGraphMotion === 'function') syncResearchGraphMotion();
        }
      });
      return;
    }
    const veil = ensureJumpVeil();
    const fromMeta = JUMP_WORLD_META[fromWorld] || JUMP_WORLD_META.paper;
    const toMeta = JUMP_WORLD_META[toWorld] || JUMP_WORLD_META.chrome;
    const isEn = lang === 'en';

    if (jumpFromEl) jumpFromEl.textContent = fromMeta.code;
    if (jumpToElRef) jumpToElRef.textContent = toMeta.code;
    if (jumpVerseEl) jumpVerseEl.textContent = isEn ? toMeta.en : toMeta.zh;
    if (jumpCiteEl) jumpCiteEl.textContent = isEn ? toMeta.enCite : toMeta.zhCite;

    clearTimeout(jumpTimer);
    clearTimeout(jumpRevealTimer);
    clearTimeout(jumpEndTimer);

    veil.dataset.to = toWorld;
    veil.dataset.dir = dir;
    veil.classList.toggle('is-en', isEn);
    veil.classList.remove('is-cover', 'is-reveal');
    veil.classList.add('is-open', 'is-prep');
    html.classList.add('is-jumping');
    void veil.offsetWidth;

    veil.classList.remove('is-prep');
    veil.classList.add('is-cover');

    // Silently reposition right after curtain finishes covering (430ms)
    jumpTimer = setTimeout(() => {
      jumpToY(targetY);
      if (typeof scrollFrame === 'function') scrollFrame();
      else syncWorldState();
      // Hold gracefully (~620ms) so the verse breathes, then glide curtain open
      jumpRevealTimer = setTimeout(() => {
        if (typeof scrollFrame === 'function') scrollFrame();
        veil.classList.remove('is-cover');
        veil.classList.add('is-reveal');
        jumpEndTimer = setTimeout(() => {
          veil.classList.remove('is-open', 'is-reveal');
          html.classList.remove('is-jumping');
        }, 480);
      }, 620);
    }, 430);
  }
  document.addEventListener('click', e => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = e.target && e.target.closest ? e.target.closest('a[href^="#"]') : null;
    if (!a) return;
    const href = a.getAttribute('href');
    if (!href || href === '#') return;
    const target = qs(href);
    if (!target) return;
    const dist = Math.abs(getTargetScrollY(target) - window.scrollY);
    if (dist >= window.innerHeight * 1.15) {
      e.preventDefault();
      smoothJumpTo(target);
      try { history.pushState(null, '', href); } catch (_) {}
    }
  });

  /* ---- language switch decode animation (same idea as the hover scramble) ---- */
  const DECODE_CJK = '研究空间模型语言档案系统实验方法数据问题推理评测几何机制证据向量图谱生成约束协议样本结果观察映射标记结构流程解码索引摘要';
  const DECODE_LOWER = 'abcdefghjkmnpqrstuvwxyz';
  const DECODE_UPPER = 'ABCDEFGHJKLMNPQRSTUVWXYZ0123456789/#%&_+';
  let langDecode = null;

  function isDecodeChar(ch) {
    const c = ch.codePointAt(0);
    return (c >= 0x3400 && c <= 0x9fff) || (c >= 48 && c <= 57) || (c >= 65 && c <= 90) || (c >= 97 && c <= 122);
  }
  function decodeGlyph(ch) {
    const c = ch.codePointAt(0);
    if (c >= 0x3400 && c <= 0x9fff) return DECODE_CJK[(Math.random() * DECODE_CJK.length) | 0];
    if (c >= 97 && c <= 122) return DECODE_LOWER[(Math.random() * DECODE_LOWER.length) | 0];
    if ((c >= 65 && c <= 90) || (c >= 48 && c <= 57)) return DECODE_UPPER[(Math.random() * DECODE_UPPER.length) | 0];
    return ch;
  }
  function makeDecodeItem(node, finalText, vh, extraDelay) {
    const chars = Array.from(finalText);
    const positions = [];
    chars.forEach((ch, i) => { if (isDecodeChar(ch)) positions.push(i); });
    if (!positions.length) return null;
    const host = node.parentElement || node.parentNode;
    if (!host || host.nodeType !== 1) return null;
    const cs = getComputedStyle(host);
    if (cs.display === 'none' || cs.visibility === 'hidden') return null;
    const r = host.getBoundingClientRect();
    if (!r.width || r.bottom < -60 || r.top > vh + 80) return null;
    const delay = 20 + extraDelay + clamp(r.top / vh, 0, 1) * 210 + Math.random() * 40;
    const span = clamp(210 + positions.length * 5, 240, 460);
    const revealAt = new Float32Array(chars.length);
    positions.forEach((ci, k) => {
      const p = positions.length === 1 ? 0.35 : k / (positions.length - 1);
      revealAt[ci] = delay + p * span * (0.72 + Math.random() * 0.28);
    });
    return { node, chars, revealAt, delay, finalText };
  }

  function finishLangDecode() {
    const d = langDecode;
    html.classList.remove('lang-anim');
    if (langBtn) langBtn.classList.remove('is-switching');
    if (!d) { langDecode = null; return; }
    langDecode = null;
    cancelAnimationFrame(d.raf);
    clearTimeout(d.timeout);
    d.items.forEach(it => { if (it.node.nodeValue !== it.finalText) it.node.nodeValue = it.finalText; });
    if (d.wash && d.wash.parentNode) d.wash.parentNode.removeChild(d.wash);
  }

  function langDecodeFrame(now) {
    const d = langDecode;
    if (!d) return;
    d.tick = (d.tick || 0) + 1;
    if (d.tick % 2 === 0) {
      const t = now - d.t0;
      let allDone = true;
      for (let k = 0; k < d.items.length; k++) {
        const it = d.items[k];
        if (it.done) continue;
        if (t < it.delay) { allDone = false; continue; }
        const cs = it.chars, ra = it.revealAt;
        let out = '';
        for (let i = 0; i < cs.length; i++) {
          const ch = cs[i];
          if (ra[i] === 0 || t >= ra[i]) out += ch;
          else { out += decodeGlyph(ch); allDone = false; }
        }
        if (out !== it.node.nodeValue) it.node.nodeValue = out;
      }
      if (allDone) { finishLangDecode(); return; }
    }
    langDecode.raf = requestAnimationFrame(langDecodeFrame);
  }

  function startLangDecode(oldText) {
    if (!motionOn) return;
    const vh = window.innerHeight;
    const items = [];
    const seen = new Set();
    const addFrom = (root) => {
      if (!root) return;
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
      let n;
      while ((n = walker.nextNode())) {
        const val = n.nodeValue;
        if (!val || !/\S/.test(val) || seen.has(n)) continue;
        if (oldText.get(n) === val) continue; // untouched by the translation
        const item = makeDecodeItem(n, val, vh, 0);
        if (item) { items.push(item); seen.add(n); }
      }
    };
    i18nTargets.forEach(({ el }) => addFrom(el));
    if (modalOpen && modalScroll) addFrom(modalScroll);
    if (langBtn && langBtn.firstChild && langBtn.firstChild.nodeType === 3 && !seen.has(langBtn.firstChild)) {
      const b = makeDecodeItem(langBtn.firstChild, langBtn.textContent, vh, 0);
      if (b) items.push(b);
    }
    if (!items.length) return;
    const wash = document.createElement('div');
    wash.className = 'lang-wash';
    wash.setAttribute('aria-hidden', 'true');
    body.appendChild(wash);
    html.classList.add('lang-anim');
    if (langBtn) langBtn.classList.add('is-switching');
    langDecode = { items, wash, raf: 0, timeout: 0, t0: performance.now(), tick: 0 };
    langDecode.raf = requestAnimationFrame(langDecodeFrame);
    // rAF pauses in background tabs; make sure the text always settles
    langDecode.timeout = setTimeout(finishLangDecode, 1500);
  }

  function applyLanguage(next, opts) {
    const isInitial = !!(opts && opts.initial);
    // Remember where the reader is vertically; the carousel keeps its own current card.
    const prevY = window.scrollY;
    if (langDecode) finishLangDecode();
    if (!isInitial) SFX.decode();
    const animate = !isInitial && motionOn;
    let oldText = null;
    if (animate) {
      oldText = new Map();
      const snap = root => {
        if (!root) return;
        const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
        let n; while ((n = walker.nextNode())) oldText.set(n, n.nodeValue);
      };
      i18nTargets.forEach(({ el }) => snap(el));
      if (modalOpen && modalScroll) snap(modalScroll);
    }
    lang = next === 'en' ? 'en' : 'zh';
    const l = lang;
    const patchHtmlInPlace = (el, htmlStr) => {
      if (el.classList && el.classList.contains('loader-inner')) {
        const topLabel = el.querySelector('.loader-top span:first-child');
        if (topLabel) topLabel.textContent = l === 'en' ? 'RESEARCH ARCHIVE' : '研究档案 / RESEARCH ARCHIVE';
        return;
      }
      if (el.tagName === 'FIGURE' && el.classList.contains('paper-fig')) {
        const tmp = document.createElement('div');
        tmp.innerHTML = htmlStr;
        const sImg = tmp.querySelector('img');
        const dImg = el.querySelector('img');
        if (sImg && dImg && sImg.hasAttribute('alt')) dImg.setAttribute('alt', sImg.getAttribute('alt'));
        return;
      }
      if (el.id === 'systems') {
        const tmp = document.createElement('div');
        tmp.innerHTML = htmlStr;
        const syncText = sel => { const s = tmp.querySelector(sel), d = el.querySelector(sel); if (s && d) d.textContent = s.textContent; };
        const syncAttr = (sel, attr) => { const s = tmp.querySelector(sel), d = el.querySelector(sel); if (s && d && s.hasAttribute(attr)) d.setAttribute(attr, s.getAttribute(attr)); };
        syncText('.sec-title span');
        syncText('.sec-lead');
        if (l === 'en') {
          const hint = el.querySelector('#sysHint'); if (hint) hint.textContent = 'Engineering Systems / 2026 / Auto-advance';
          const prev = el.querySelector('#sysPrev'); if (prev) prev.setAttribute('aria-label', 'Previous system');
          const next = el.querySelector('#sysNext'); if (next) next.setAttribute('aria-label', 'Next system');
          const track = el.querySelector('#sysTrack'); if (track) track.setAttribute('aria-label', 'Engineering systems list');
          const sysEn = (window.ARCHIVE_DATA && window.ARCHIVE_DATA.SYSTEM_DATA_EN) || {};
          el.querySelectorAll('article.sys[data-sys]').forEach(dc => {
            const id = dc.getAttribute('data-sys');
            const sd = sysEn[id];
            if (!sd) return;
            dc.setAttribute('aria-label', 'Open system details: ' + sd.title);
            const dImg = dc.querySelector('img'); if (dImg && sd.alt) dImg.setAttribute('alt', sd.alt);
            const dCat = dc.querySelector('.sys-cat'); if (dCat && sd.kicker) dCat.textContent = sd.kicker;
            const dTitle = dc.querySelector('.sys-title'); if (dTitle && sd.title) dTitle.textContent = sd.title;
            const dP = dc.querySelector('.sys-body > p'); if (dP && sd.overview) dP.textContent = sd.overview;
            const dTags = dc.querySelector('.sys-tags');
            if (dTags && Array.isArray(sd.tags) && sd.tags.length) {
              dTags.innerHTML = sd.tags.slice(0, 4).map(tag => '<li>' + tag + '</li>').join('');
            }
            const dRepo = dc.querySelector('.sys-repo-link'); if (dRepo) dRepo.textContent = 'GITHUB REPO ↗';
            const dMore = dc.querySelector('.read-more'); if (dMore) dMore.innerHTML = 'DETAILS <i>↗</i>';
          });
        } else {
          syncText('#sysHint');
          syncAttr('#sysPrev', 'aria-label');
          syncAttr('#sysNext', 'aria-label');
          syncAttr('#sysTrack', 'aria-label');
          tmp.querySelectorAll('article.sys[data-sys]').forEach(sc => {
            const id = sc.getAttribute('data-sys');
            const dc = el.querySelector('article.sys[data-sys="' + id + '"]');
            if (!dc) return;
            if (sc.hasAttribute('aria-label')) dc.setAttribute('aria-label', sc.getAttribute('aria-label'));
            const sImg = sc.querySelector('img'), dImg = dc.querySelector('img');
            if (sImg && dImg && sImg.hasAttribute('alt')) dImg.setAttribute('alt', sImg.getAttribute('alt'));
            const sCat = sc.querySelector('.sys-cat'), dCat = dc.querySelector('.sys-cat');
            if (sCat && dCat) dCat.textContent = sCat.textContent;
            const sTitle = sc.querySelector('.sys-title'), dTitle = dc.querySelector('.sys-title');
            if (sTitle && dTitle) dTitle.textContent = sTitle.textContent;
            const sP = sc.querySelector('.sys-body > p'), dP = dc.querySelector('.sys-body > p');
            if (sP && dP) dP.textContent = sP.textContent;
            const sTags = sc.querySelector('.sys-tags'), dTags = dc.querySelector('.sys-tags');
            if (sTags && dTags) dTags.innerHTML = sTags.innerHTML;
            const sRepo = sc.querySelector('.sys-repo-link'), dRepo = dc.querySelector('.sys-repo-link');
            if (sRepo && dRepo) dRepo.textContent = sRepo.textContent;
            const sMore = sc.querySelector('.read-more'), dMore = dc.querySelector('.read-more');
            if (sMore && dMore) dMore.innerHTML = sMore.innerHTML;
          });
        }
        return;
      }
      if (el.tagName === 'ARTICLE' && el.classList.contains('idea')) {
        const tmp = document.createElement('div');
        tmp.innerHTML = htmlStr;
        const sTop = tmp.querySelector('.idea-top'), dTop = el.querySelector('.idea-top');
        if (sTop && dTop) dTop.innerHTML = sTop.innerHTML;
        const sH3 = tmp.querySelector('h3'), dH3 = el.querySelector('h3');
        if (sH3 && dH3) {
          dH3.textContent = sH3.textContent;
          el.setAttribute('aria-label', (l === 'en' ? 'Open idea dossier: ' : '展开想法详情：') + sH3.textContent);
        }
        const sP = tmp.querySelector('p'), dP = el.querySelector('p');
        if (sP && dP) dP.textContent = sP.textContent;
        const sMeta = tmp.querySelector('.idea-meta'), dMeta = el.querySelector('.idea-meta');
        if (sMeta && dMeta) dMeta.innerHTML = sMeta.innerHTML;
        const cueSpan = el.querySelector('.idea-foot-cue span');
        if (cueSpan) cueSpan.textContent = l === 'en' ? 'OPEN IDEA DOSSIER' : '展开思考档案';
        return;
      }
      el.innerHTML = htmlStr;
    };
    if (!(isInitial && l === 'zh')) {
      i18nTargets.forEach(({ el, entry }) => {
        const t = entry[l];
        if (!t) return;
        if (t.html != null) {
          patchHtmlInPlace(el, t.html);
        } else if (t.text != null) {
          el.textContent = t.text;
        } else if (t.texts) {
          const slots = t.texts;
          // direct text node before the first child element (or at element start)
          let lead = el.firstChild;
          if (lead && lead.nodeType === 3) {
            lead.nodeValue = slots[0] || '';
          } else if (slots[0]) {
            el.insertBefore(document.createTextNode(slots[0]), lead);
          }
          // text node that follows each child element
          const kids = Array.from(el.children);
          for (let i = 0; i < kids.length; i++) {
            const kid = kids[i];
            const val = slots[i + 1] || '';
            const next = kid.nextSibling;
            if (next && next.nodeType === 3) {
              next.nodeValue = val;
            } else if (val) {
              el.insertBefore(document.createTextNode(val), next);
            }
          }
        }
        if (t.attrs) {
          for (const k in t.attrs) {
            const v = t.attrs[k];
            if (v == null) el.removeAttribute(k); else el.setAttribute(k, v);
          }
        }
      });
    }
    if (typeof initImages === 'function') initImages();
    if (typeof revealIO !== 'undefined' && revealIO) {
      qsa('.reveal, .reveal-lines').forEach(node => {
        if (!node.classList.contains('in')) revealIO.observe(node);
      });
    }
    document.documentElement.lang = l === 'en' ? 'en' : 'zh-CN';
    document.documentElement.dataset.lang = l;
    if (I18N && I18N.meta) {
      const m = I18N.meta;
      document.title = m.title[l];
      const setMeta = (sel, val) => { const node = qs(sel); if (node && val != null) node.setAttribute('content', val); };
      setMeta('meta[name="description"]', m.description[l]);
      setMeta('meta[property="og:title"]', m.ogTitle[l]);
      setMeta('meta[property="og:description"]', m.ogDescription[l]);
      const mc = qs('.modal-close');
      if (mc && m.modalCloseAria) mc.setAttribute('aria-label', m.modalCloseAria[l]);
    }
    if (l === 'en') {
      const mLead = qs('#methods .sec-lead');
      if (mLead) mLead.textContent = 'Formulas on paper stay abstract until you push them yourself. Each of the four research lines below includes a playable mini-lab — click any row to test the mechanism directly.';
      const mEn = [
        ['Spatial Simulation · Planner’s Line', 'Urban growth follows zoning permits rather than past land-use momentum alone. Place ecological levees and steer new cells into planned corridors to feel the core ParcelBridge-CA trade-off firsthand.'],
        ['Blind-Spot Placement · Tabletop Billiards', 'A single-view camera cannot see behind an object, making naive placements collide. Launch sliders like billiards and sweep radar pulses through occluded shadows to see how Verso and AnisoShift find safe slots.'],
        ['Precision Erasure · Subspace Sniper', 'Erasing a target concept from a diffusion model risks damaging innocent visuals. Sweep the sector onto red targets, spare cyan anchors, and tune gate angle τ to feel CentraGate’s erasure–utility balance.'],
        ['Protocol Audit · AI Affect Courtroom', 'When an LLM labels a review neutral or positive, opposing sentiments may have canceled out or sarcasm slipped past. Step in as auditor with three probes across five tricky cases from Relief and UNMUTE.']
      ];
      qsa('#methods .method-body').forEach((mb, idx) => {
        const pair = mEn[idx];
        if (!pair) return;
        const h3 = qs('h3', mb), p = qs('p', mb);
        if (h3) h3.textContent = pair[0];
        if (p) p.textContent = pair[1];
      });
    }
    syncDossierLang();
    syncDockLang();
    syncVersesLang();
    if (langBtn) {
      langBtn.textContent = l === 'en' ? '中文' : 'EN';
      langBtn.setAttribute('aria-label', l === 'en' ? '中文 — 切换到中文' : 'EN — Switch to English');
    }
    // scramble caches original text in data-orig; drop it so a hover after switching uses the new copy
    qsa('[data-scramble]').forEach(el => { delete el.dataset.orig; });
    if (typeof syncNavLabels === 'function') syncNavLabels();
    // an open dialog re-renders in the new language and keeps its scroll position
    if (modalOpen && currentPaperId) {
      const sc = modalScroll.scrollTop;
      modalScroll.innerHTML = renderPaper(currentPaperId);
      qsa('.m-anim', modalScroll).forEach((el, i) => el.style.setProperty('--i', i));
      wireModalInteractive(currentPaperId);
      modalScroll.scrollTop = sc;
    } else if (modalOpen && currentSysId) {
      const sc = modalScroll.scrollTop;
      modalScroll.innerHTML = renderSystem(currentSysId);
      qsa('.m-anim', modalScroll).forEach((el, i) => el.style.setProperty('--i', i));
      wireSystemModal(currentSysId);
      modalScroll.scrollTop = sc;
    } else if (modalOpen && currentIdeaId) {
      const sc = modalScroll.scrollTop;
      modalScroll.innerHTML = renderIdea(currentIdeaId);
      qsa('.m-anim', modalScroll).forEach((el, i) => el.style.setProperty('--i', i));
      wireIdeaModal(currentIdeaId);
      modalScroll.scrollTop = sc;
    } else if (modalOpen && currentLandmarkId) {
      const sc = modalScroll.scrollTop;
      modalScroll.innerHTML = renderLandmark(currentLandmarkId);
      qsa('.m-anim', modalScroll).forEach((el, i) => el.style.setProperty('--i', i));
      wireLandmarkModal(currentLandmarkId);
      modalScroll.scrollTop = sc;
    }
    syncIdeasFilterLang();
    document.documentElement.classList.add('i18n-ready');
    resetCursorHover();
    try { window.dispatchEvent(new CustomEvent('archive:lang', { detail: { lang: l } })); } catch (_) {}
    if (!isInitial) {
      const targetY = prevY;
      jumpToY(targetY);
      if (motionOn) {
        ticking = false;
        requestAnimationFrame(() => {
          jumpToY(targetY);
          requestAnimationFrame(scrollFrame);
        });
      } else {
        updatePaperFocus();
        updateCounterFromScrollLeft && updateCounterFromScrollLeft();
      }
      requestAnimationFrame(() => { if (currentPaper >= 0) centerPaper(currentPaper, false); });
      if (animate && oldText) startLangDecode(oldText);
    }
  }

  if (langBtn) {
    langBtn.addEventListener('click', () => {
      const next = lang === 'en' ? 'zh' : 'en';
      try { localStorage.setItem('archive-lang', next); } catch (e) {}
      applyLanguage(next);
      try { history.replaceState(null, '', next === 'en' ? (location.pathname + '?lang=en') : location.pathname); } catch (e) {}
    });
  }
  window.addEventListener('pageshow', e => {
    if (!e.persisted) return;
    try {
      const saved = localStorage.getItem('archive-lang') === 'en' ? 'en' : 'zh';
      if (saved !== lang) applyLanguage(saved, { initial: true });
    } catch (_) {}
  });
  window.addEventListener('storage', e => {
    if (e.key !== 'archive-lang') return;
    const saved = e.newValue === 'en' ? 'en' : 'zh';
    if (saved !== lang) applyLanguage(saved, { initial: true });
  });

  /* ------------------------------------------------------------
     5. Generic scroll reveal + counters
     ------------------------------------------------------------ */
  const revealEls = qsa('.reveal, .reveal-lines');
  // Replayable reveal: add .in once ~12% of the block is on screen; drop it again when the block
  // has fully left the viewport, so scrolling back (up or down) plays the entrance again.
  // Direction follows where a block sits when it is off screen: above the viewport -> it will be
  // entered by scrolling up, so it drops in from the top (.from-top); below the viewport -> it will
  // be entered by scrolling down, so it rises from the bottom (default .reveal, +42px).
  const revealIO = new IntersectionObserver(entries => {
    if (!motionOn || html.classList.contains('reduced')) return;
    entries.forEach(en => {
      if (en.isIntersecting) {
        if (en.intersectionRatio >= 0.12) en.target.classList.add('in');
      } else {
        en.target.classList.remove('in');
        en.target.classList.toggle('from-top', en.boundingClientRect.bottom <= 0);
      }
    });
  }, { threshold: [0, 0.12], rootMargin: '0px 0px -6% 0px' });
  revealEls.forEach(el => revealIO.observe(el));

  // stagger delays for grouped items
  ['.sys-grid', '.idea-grid', '.method-list'].forEach(sel => {
    const groups = qsa(sel);
    groups.forEach(g => qsa('.reveal', g).forEach((el, i) => el.style.setProperty('--d', (i % 4) * 90 + 'ms')));
  });

  function formatCount(val, decimals, prefix, suffix) {
    const fixed = Number(val).toFixed(decimals);
    const [int, dec] = fixed.split('.');
    return (prefix || '') + int + (decimals > 0 ? '.' + dec : '') + (suffix || '');
  }

  const counters = qsa('[data-count]');
  let counterIO = null;
  function animateCounter(el) {
    const target = parseFloat(el.dataset.count);
    const decimals = parseInt(el.dataset.decimals || '0', 10);
    const prefix = el.dataset.prefix || '';
    const suffix = el.dataset.suffix || '';
    const dur = 1500;
    const start = performance.now();
    el.classList.add('counting');
    function tick(now) {
      const t = clamp((now - start) / dur, 0, 1);
      const e = easeOutExpo(t);
      el.textContent = formatCount(target * e, decimals, prefix, suffix);
      if (t < 1 && motionOn) requestAnimationFrame(tick);
      else { el.textContent = formatCount(target, decimals, prefix, suffix); el.classList.remove('counting'); }
    }
    requestAnimationFrame(tick);
  }
  if (motionOn) {
    counterIO = new IntersectionObserver(entries => {
      entries.forEach(en => {
        if (en.isIntersecting) { animateCounter(en.target); counterIO.unobserve(en.target); }
      });
    }, { threshold: 0.5 });
    counters.forEach(el => counterIO.observe(el));
  }

  /* ------------------------------------------------------------
     6. Text scramble on hover (nav links, data-scramble)
     ------------------------------------------------------------ */
  const SCRAMBLE_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ/#%&_+01';
  function scramble(el) {
    if (!motionOn || activeNavWorld !== 'cyber' || el.dataset.scrambling === '1') return;
    const original = el.dataset.orig || el.textContent;
    el.dataset.orig = original;
    el.dataset.scrambling = '1';
    const chars = original.split('');
    const total = 12;
    let frame = 0;
    const charsCount = chars.length;
    function step() {
      frame++;
      let out = '';
      for (let i = 0; i < charsCount; i++) {
        const revealAt = Math.floor((i / charsCount) * (total * 0.65));
        if (frame >= revealAt + total * 0.35) out += chars[i];
        else if (chars[i] === ' ') out += ' ';
        else out += SCRAMBLE_CHARS[Math.floor(Math.random() * SCRAMBLE_CHARS.length)];
      }
      el.textContent = out;
      if (frame < total) requestAnimationFrame(step);
      else { el.textContent = original; el.dataset.scrambling = '0'; }
    }
    requestAnimationFrame(step);
  }
  qsa('[data-scramble]').forEach(el => {
    el.addEventListener('mouseenter', () => scramble(el));
    el.addEventListener('focus', () => scramble(el));
  });

  /* ------------------------------------------------------------
     7. Custom cursor + magnetic buttons + tilt cards
     ------------------------------------------------------------ */
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  const cur = { x: window.innerWidth / 2, y: window.innerHeight / 2, rx: window.innerWidth / 2, ry: window.innerHeight / 2, down: false };
  const CURSOR_EASE = { paper: 0.16, chrome: 0.13, stars: 0.075, holo: 0.21, cyber: 0.18, vapor: 0.1 };
  let activeWorld = 'paper';
  let activeCursorWorld = 'paper';
  let worldDefs = [];
  let worldWipes = [];

  function resetCursorHover() {
    if (!cursor) return;
    cur.down = false;
    cursor.classList.remove('is-open', 'is-link', 'is-down');
  }

  function initCursor() {
    if (!finePointer || !cursor) return;
    html.classList.add('has-cursor');
    const syncPointer = e => {
      if (e.pointerType && e.pointerType !== 'mouse' && e.pointerType !== 'pen') return;
      cur.x = e.clientX; cur.y = e.clientY;
      cursor.style.setProperty('--x', cur.x + 'px');
      cursor.style.setProperty('--y', cur.y + 'px');
      syncCursorWorld();
      if (!cursor.classList.contains('visible')) {
        cur.rx = cur.x; cur.ry = cur.y;
        cursor.style.setProperty('--rx', cur.x + 'px');
        cursor.style.setProperty('--ry', cur.y + 'px');
        cursor.classList.add('visible');
      } else {
        updateCursorLoop();
      }
    };
    document.addEventListener('mousemove', syncPointer, { passive: true });
    window.addEventListener('pointermove', syncPointer, { passive: true, capture: true });
    document.addEventListener('mouseover', e => {
      if (modalOpen) {
        cursor.classList.remove('is-open');
        const t = e.target && typeof e.target.closest === 'function' ? e.target : null;
        const linkEl = t ? t.closest('a, button, [role="button"]') : null;
        cursor.classList.toggle('is-link', !!linkEl);
        return;
      }
      const t = e.target && typeof e.target.closest === 'function' ? e.target : null;
      const openEl = t ? t.closest('[data-cursor]') : null;
      const linkEl = t ? t.closest('a, button, .paper') : null;
      cursor.classList.toggle('is-open', !!openEl);
      cursor.classList.toggle('is-link', !openEl && !!linkEl);
      if (openEl) cursorLabel.textContent = openEl.dataset.cursor || 'OPEN';
    }, { passive: true });
    document.addEventListener('mousedown', () => { cur.down = true; cursor.classList.add('is-down'); });
    window.addEventListener('mouseup', () => { cur.down = false; cursor.classList.remove('is-down'); });
    window.addEventListener('pointerup', () => { cur.down = false; cursor.classList.remove('is-down'); }, { passive: true });
    window.addEventListener('blur', () => { cur.down = false; cursor.classList.remove('is-down', 'visible'); });
    document.addEventListener('mouseleave', () => { cursor.classList.remove('visible'); });
    document.addEventListener('mouseenter', () => { cursor.classList.add('visible'); });
  }

  function updateCursor() {
    if (!finePointer || !cursor || !motionOn) return;
    const k = CURSOR_EASE[activeCursorWorld] || 0.16;
    cur.rx = lerp(cur.rx, cur.x, k);
    cur.ry = lerp(cur.ry, cur.y, k);
    cursor.style.setProperty('--rx', cur.rx.toFixed(1) + 'px');
    cursor.style.setProperty('--ry', cur.ry.toFixed(1) + 'px');
  }

  function initMagnetic() {
    if (!finePointer) return;
    qsa('.magnetic').forEach(el => {
      if (el.dataset.magWired === '1') return;
      el.dataset.magWired = '1';
      let raf = null, tx = 0, ty = 0, cx = 0, cy = 0, active = false;
      const max = parseFloat(el.dataset.mag || '9');
      const step = () => {
        if (!motionOn) { active = false; tx = 0; ty = 0; cx = 0; cy = 0; el.style.translate = ''; raf = null; return; }
        cx = lerp(cx, tx, 0.22); cy = lerp(cy, ty, 0.22);
        el.style.translate = `${cx.toFixed(2)}px ${cy.toFixed(2)}px`;
        if (active || Math.abs(cx) > 0.05 || Math.abs(cy) > 0.05) raf = requestAnimationFrame(step);
        else { el.style.translate = ''; raf = null; }
      };
      el.addEventListener('pointermove', e => {
        if (!motionOn || e.pointerType !== 'mouse') return;
        const r = el.getBoundingClientRect();
        const dx = (e.clientX - (r.left + r.width / 2)) / (r.width / 2);
        const dy = (e.clientY - (r.top + r.height / 2)) / (r.height / 2);
        tx = clamp(dx, -1, 1) * max; ty = clamp(dy, -1, 1) * max * 0.7;
        active = true; if (!raf) raf = requestAnimationFrame(step);
      });
      el.addEventListener('pointerleave', () => { active = false; tx = 0; ty = 0; if (!motionOn) { el.style.translate = ''; return; } if (!raf) raf = requestAnimationFrame(step); });
    });
  }

  function initTilt() {
    if (!finePointer) return;
    qsa('.tilt').forEach(el => {
      if (el.dataset.tiltWired === '1') return;
      el.dataset.tiltWired = '1';
      const inner = qs('.tilt-inner', el);
      if (!inner) return;
      let raf = null, rx = 0, ry = 0, trx = 0, tryy = 0, active = false;
      const step = () => {
        if (!motionOn) { active = false; trx = 0; tryy = 0; rx = 0; ry = 0; inner.style.transform = ''; raf = null; return; }
        rx = lerp(rx, trx, 0.12); ry = lerp(ry, tryy, 0.12);
        inner.style.transform = `rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) scale(${active ? 1.015 : 1})`;
        if (active || Math.abs(rx) > 0.03 || Math.abs(ry) > 0.03) raf = requestAnimationFrame(step);
        else { inner.style.transform = ''; raf = null; }
      };
      const card = el.closest('.sys') || el;
      card.addEventListener('pointermove', e => {
        if (!motionOn || e.pointerType !== 'mouse') return;
        const r = el.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width - 0.5;
        const py = (e.clientY - r.top) / r.height - 0.5;
        trx = clamp(-py * 6, -6, 6); tryy = clamp(px * 7, -7, 7);
        active = true; if (!raf) raf = requestAnimationFrame(step);
      });
      card.addEventListener('pointerleave', () => {
        active = false; trx = 0; tryy = 0;
        if (!motionOn) { inner.style.transform = ''; return; }
        if (!raf) raf = requestAnimationFrame(step);
      });
    });
  }

  /* ------------------------------------------------------------
     8. 45,000-Particle GPU WebGL2 NJUPT Library <-> Attractors
        (Delegated to assets/js/hero-field.js)
     ------------------------------------------------------------ */
  const Field = (() => {
    const noop = () => {};
    let inst = null;
    function ensure() {
      if (!inst && typeof window.HeroFieldFactory === 'function' && fieldCanvas && hero) {
        inst = window.HeroFieldFactory(fieldCanvas, hero, {
          getMotionOn: () => motionOn,
          getCyber: () => html.dataset.cyber === 'b'
        });
      }
      return inst;
    }
    return {
      init: () => { const f = ensure(); if (f) f.init(); },
      resize: () => { if (inst) inst.resize(); },
      drawOnce: () => { if (inst) inst.drawOnce(); },
      setMotion: on => { if (inst) inst.setMotion(on); },
      setFocus: key => { if (inst) inst.setFocus(key); else noop(); }
    };
  })();

  /* ------------------------------------------------------------
     9. Scroll engine: single rAF loop
     ------------------------------------------------------------ */
  let scrollRaf = null;
  let ticking = false;
  const sectionEls = { research: qs('#research'), systems: qs('#systems'), ideas: qs('#ideas'), methods: qs('#methods'), about: qs('#about') };
  const navLinksWrap = qs('.nav-links');
  const navLinks = qsa('.nav-links a');
  function syncNavLabels() {
    navLinks.forEach(a => {
      const txt = (a.dataset.orig || a.textContent || '').trim();
      if (txt) a.dataset.label = txt;
    });
  }
  syncNavLabels();
  const indexLinks = qsa('.index a');
  let navRailEl = null;
  let activeNavWorld = 'paper';
  if (navLinksWrap && !qs('.nav-rail', navLinksWrap)) {
    navRailEl = document.createElement('span');
    navRailEl.className = 'nav-rail';
    navRailEl.setAttribute('aria-hidden', 'true');
    navLinksWrap.appendChild(navRailEl);
  } else if (navLinksWrap) {
    navRailEl = qs('.nav-rail', navLinksWrap);
  }

  function syncNavRail(instant = false) {
    if (!navRailEl || !navLinksWrap) return;
    const activeA = qs('a.active', navLinksWrap);
    if (!activeA) { navRailEl.style.opacity = '0'; return; }
    if (instant || !motionOn) navRailEl.classList.add('no-trans');
    navRailEl.style.width = `${activeA.offsetWidth}px`;
    navRailEl.style.transform = `translate3d(${activeA.offsetLeft}px, 0, 0)`;
    navRailEl.style.opacity = '1';
    if (instant || !motionOn) {
      void navRailEl.offsetWidth;
      navRailEl.classList.remove('no-trans');
    }
  }

  let activeSecId = '';
  function setActiveSection(id) {
    if (id === activeSecId) return;
    activeSecId = id;
    navLinks.forEach(a => {
      const on = a.getAttribute('href') === '#' + id;
      a.classList.toggle('active', on);
      if (on) a.setAttribute('aria-current', 'location'); else a.removeAttribute('aria-current');
    });
    indexLinks.forEach(a => {
      const on = a.dataset.index === id;
      a.classList.toggle('active', on);
      if (on) a.setAttribute('aria-current', 'location'); else a.removeAttribute('aria-current');
    });
    syncNavRail(false);
  }
  setActiveSection('top');

  // Active section highlight is unified with syncWorldState() / scrollFrame() so nav, index, HUD, and CmdK never disagree.

  const WORLD_TO_SECTION = { paper: 'top', chrome: 'research', stars: 'systems', holo: 'ideas', cyber: 'methods', vapor: 'about' };
  const WORLD_THEME_COLOR = { paper: '#F1EEE5', chrome: '#0c1018', stars: '#050814', holo: '#120a22', cyber: '#070b14', vapor: '#190b28' };
  const themeColorMeta = qs('meta[name="theme-color"]');

  function probeWorldAt(py, wipeHit, worldRects) {
    if (wipeHit) return wipeHit.cutY > py ? wipeHit.w.from : wipeHit.w.to;
    for (let i = 0; i < worldDefs.length; i++) {
      const r = worldRects ? worldRects[i] : worldDefs[i][1].getBoundingClientRect();
      if (r.top <= py && r.bottom >= py) return worldDefs[i][0];
    }
    return 'paper';
  }

  function probeWorldAtPoint(py, vhOpt, wipeRects, worldRects) {
    const vh = vhOpt != null ? vhOpt : window.innerHeight;
    if (!(py >= 0 && py <= vh)) return activeWorld;
    for (let i = 0; i < worldWipes.length; i++) {
      const w = worldWipes[i];
      const r = wipeRects ? wipeRects[i] : w.el.getBoundingClientRect();
      if (r.top <= py && r.bottom >= py) {
        const travel = Math.max(1, r.height - vh);
        const wp = clamp(-r.top / travel, 0, 1);
        const cutY = motionOn ? (1 - wp) * vh : (r.top + r.height * 0.5);
        return py < cutY ? w.from : w.to;
      }
    }
    return probeWorldAt(py, null, worldRects);
  }

  function syncCursorWorld(cwOverride) {
    const cw = cwOverride != null ? cwOverride : probeWorldAtPoint(cur.y);
    if (cw !== activeCursorWorld) {
      activeCursorWorld = cw;
      html.dataset.cursorWorld = cw;
    }
    if (cursor) cursor.classList.toggle('on-dark', cw !== 'paper');
  }

  function applyWorldChrome(y, p, world, navWorld, cursorWorld) {
    nav.classList.toggle('scrolled', y > 24);
    const navDark = navWorld !== 'paper';
    const bodyDark = world !== 'paper';
    nav.classList.toggle('on-dark', navDark);
    body.classList.toggle('on-dark', bodyDark);
    if (navWorld !== activeNavWorld) { activeNavWorld = navWorld; html.dataset.navWorld = navWorld; if (themeColorMeta) themeColorMeta.setAttribute('content', WORLD_THEME_COLOR[navWorld] || '#F1EEE5'); }
    if (world !== activeWorld) { activeWorld = world; html.dataset.world = world; }
    syncCursorWorld(cursorWorld);
    if (WORLD_TO_SECTION[world]) setActiveSection(WORLD_TO_SECTION[world]);
    updateLiveTelemetry(p, world);
  }

  function syncWorldState() {
    const y = window.scrollY;
    const vh = window.innerHeight;
    const maxY = Math.max(1, document.documentElement.scrollHeight - vh);
    const p = clamp(y / maxY, 0, 1);
    const probeY = vh * 0.50;
    const navProbeY = 34;
    let navWipe = null;
    let probeWipe = null;
    for (let i = 0; i < worldWipes.length; i++) {
      const w = worldWipes[i];
      const r = w.el.getBoundingClientRect();
      const travel = Math.max(1, r.height - vh);
      const wp = motionOn ? clamp(-r.top / travel, 0, 1) : (r.top + r.height * 0.5 > probeY ? 0 : 1);
      const cutY = (1 - wp) * vh;
      if (r.top <= navProbeY && r.bottom >= navProbeY) navWipe = { w, cutY };
      if (r.top <= probeY && r.bottom >= probeY) probeWipe = { w, cutY };
    }
    const world = probeWorldAt(probeY, probeWipe);
    const navWorld = probeWorldAt(navProbeY, navWipe);
    applyWorldChrome(y, p, world, navWorld);
    return { y, vh, p, probeY, navProbeY, navWipe, probeWipe, world, navWorld };
  }

  function scrollFrame() {
    ticking = false;
    if (!motionOn) {
      syncWorldState();
      return;
    }

    // ── Phase 1: Batch all layout reads before any DOM/style writes ──
    const y = window.scrollY;
    const vh = window.innerHeight;
    const vw = window.innerWidth;
    const maxY = Math.max(1, document.documentElement.scrollHeight - vh);
    const p = clamp(y / maxY, 0, 1);
    const isJumping = html.classList.contains('is-jumping');
    const paperRects = papers.map(el => el.getBoundingClientRect());
    const methodRect = methodSection ? methodSection.getBoundingClientRect() : null;
    const wipeRects = worldWipes.map(w => w.el.getBoundingClientRect());
    const worldRects = worldDefs.map(d => d[1].getBoundingClientRect());

    const probeY = vh * 0.50;
    const navProbeY = 34;
    let navWipe = null;
    let probeWipe = null;
    let anyWipeCover = false;
    const wipeWps = new Array(worldWipes.length);
    for (let i = 0; i < worldWipes.length; i++) {
      const w = worldWipes[i];
      const r = wipeRects[i];
      if (r.top <= 2 && r.bottom >= vh - 2) anyWipeCover = true;
      const travel = Math.max(1, r.height - vh);
      const wp = clamp(-r.top / travel, 0, 1);
      wipeWps[i] = wp;
      const cutY = (1 - wp) * vh;
      if (r.top <= navProbeY && r.bottom >= navProbeY) navWipe = { w, cutY };
      if (r.top <= probeY && r.bottom >= probeY) probeWipe = { w, cutY };
    }
    const world = probeWorldAt(probeY, probeWipe, worldRects);
    const navWorld = probeWorldAt(navProbeY, navWipe, worldRects);
    const cursorWorld = probeWorldAtPoint(cur.y, vh, wipeRects, worldRects);

    // ── Phase 2: Apply all DOM/style writes without forcing reflow ──
    progressBar.style.setProperty('--progress', p.toFixed(4));

    // nav scrolled state (the bar stays visible; language and motion controls live in it)
    nav.classList.toggle('scrolled', y > 24);

    // hero parallax + fade
    if (y < vh * 1.15) {
      if (heroInner) {
        heroInner.style.transform = `translate3d(0, ${(y * 0.14).toFixed(1)}px, 0)`;
        heroInner.style.opacity = String(clamp(1 - y / (vh * 0.78), 0, 1).toFixed(3));
      }
      if (fieldCanvas) fieldCanvas.style.transform = `translate3d(0, ${(y * 0.22).toFixed(1)}px, 0)`;
    }

    updatePaperFocus(paperRects, vw);

    // methods progress rail
    if (methodSection && methodRect) {
      methodSection.style.setProperty('--mprog', clamp((vh - methodRect.top) / (methodRect.height + vh * 0.2), 0, 1).toFixed(4));
      if (methodRailFill) methodRailFill.style.setProperty('--mprog', clamp((vh - methodRect.top - vh * 0.25) / (methodRect.height * 0.78), 0, 1).toFixed(4));
    }

    // scroll-driven sticky world wipes: update --p (0 -> 1) and sync nav/world across the dividing blade
    const WIPE_GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789/+#◈✦';
    for (let i = 0; i < worldWipes.length; i++) {
      const w = worldWipes[i];
      const r = wipeRects[i];
      const wp = wipeWps[i];
      if (Math.abs(wp - w.lastP) > 0.0005) {
        w.lastP = wp;
        w.el.style.setProperty('--p', wp.toFixed(4));
        const heat = clamp(1 - Math.abs(wp - 0.5) * 3.1, 0, 1);
        w.el.style.setProperty('--heat', heat.toFixed(4));
        if (w.fx === 'cyber' && !isJumping && r.bottom > -120 && r.top < vh + 120) {
          const stepTick = Math.floor(wp * 140);
          const toWave = clamp((wp - 0.16) / 0.54, 0, 1) * 1.22;
          const toN = Math.max(1, w.toChars.length - 1);
          for (let j = 0; j < w.toChars.length; j++) {
            const c = w.toChars[j];
            if (c.isSpace) continue;
            const pos = j / toN;
            if (wp >= 0.74 || toWave >= pos + 0.13) {
              if (c.el.textContent !== c.ch) c.el.textContent = c.ch;
              c.el.classList.remove('is-hot', 'is-pre');
            } else if (toWave >= pos - 0.14 && wp > 0.14) {
              const g = WIPE_GLYPHS[(stepTick + j * 7 + i * 3) % WIPE_GLYPHS.length];
              if (c.el.textContent !== g) c.el.textContent = g;
              c.el.classList.add('is-hot');
              c.el.classList.remove('is-pre');
            } else {
              if (c.el.textContent !== c.ch) c.el.textContent = c.ch;
              c.el.classList.remove('is-hot');
              c.el.classList.add('is-pre');
            }
          }
          const fromWave = clamp((wp - 0.28) / 0.44, 0, 1) * 1.24;
          const fromN = Math.max(1, w.fromChars.length - 1);
          for (let j = 0; j < w.fromChars.length; j++) {
            const c = w.fromChars[j];
            if (c.isSpace) continue;
            const pos = j / fromN;
            if (wp <= 0.26) {
              if (c.el.textContent !== c.ch) c.el.textContent = c.ch;
              c.el.classList.remove('is-hot', 'is-gone');
            } else if (wp >= 0.76 || fromWave > pos + 0.16) {
              if (c.el.textContent !== c.ch) c.el.textContent = c.ch;
              c.el.classList.remove('is-hot');
              c.el.classList.add('is-gone');
            } else if (fromWave >= pos - 0.08) {
              const g = WIPE_GLYPHS[(stepTick + j * 5 + i * 11) % WIPE_GLYPHS.length];
              if (c.el.textContent !== g) c.el.textContent = g;
              c.el.classList.add('is-hot');
              c.el.classList.remove('is-gone');
            } else {
              if (c.el.textContent !== c.ch) c.el.textContent = c.ch;
              c.el.classList.remove('is-hot', 'is-gone');
            }
          }
        }
      }
      const pct = Math.round(wp * 100);
      if (w.pctEl && pct !== w.lastPct) {
        w.lastPct = pct;
        w.pctEl.textContent = String(pct).padStart(2, '0') + '%';
      }
    }
    if (anyWipeCover !== wipeOccluded) {
      wipeOccluded = anyWipeCover;
      if (!wipeOccluded) worldResumes.forEach(fn => fn());
    }

    applyWorldChrome(y, p, world, navWorld, cursorWorld);
  }

  function onScroll() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(scrollFrame);
  }

  let scrollLoopStarted = false;
  function startScrollLoop() {
    if (scrollLoopStarted) return;
    scrollLoopStarted = true;
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', debounce(onResize, 120), { passive: true });
    onScroll();
  }
  let resizeTimer = null;
  function onResize() {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      syncResearch();
      if (currentPaper >= 0) centerPaper(currentPaper, false);
      Field.resize();
      syncNavRail(true);
      onScroll();
    }, 160);
  }

  /* ------------------------------------------------------------
     10. Controls: prev / next, keyboard on track
     ------------------------------------------------------------ */
  const btnPrev = qs('#paperPrev'), btnNext = qs('#paperNext');
  if (btnPrev) btnPrev.addEventListener('click', () => { SFX.tick(); goToPaper(currentPaper - 1); });
  if (btnNext) btnNext.addEventListener('click', () => { SFX.tick(); goToPaper(currentPaper + 1); });
  if (researchTrack) {
    let scrollRaf = 0;
    researchTrack.addEventListener('scroll', () => {
      if (scrollRaf) return;
      scrollRaf = requestAnimationFrame(() => { scrollRaf = 0; updateCounterFromScrollLeft(); });
    }, { passive: true });
    researchTrack.addEventListener('keydown', e => {
      if (e.key === 'ArrowRight') { e.preventDefault(); goToPaper(currentPaper + 1); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); goToPaper(currentPaper - 1); }
    });
  }

  /* ------------------------------------------------------------
     11. Loader choreography
     ------------------------------------------------------------ */
  let loaderDone = false;
  function finishLoader() {
    if (loaderDone) return;
    loaderDone = true;
    if (loader) {
      // Force the curtain onto its compositor start frame before adding .done so the 1s slide-up never snaps
      void loader.offsetHeight;
      loader.classList.add('done');
    }
    body.classList.add('ready');
    const hideDelay = motionOn ? 1150 : 450;
    setTimeout(() => {
      body.classList.remove('loading');
    }, motionOn ? 80 : 0);
    setTimeout(() => {
      if (loader) loader.style.display = 'none';
      worldResumes.forEach(fn => fn());
      if (window.WorldTransit && window.WorldTransit.resumeWipes) window.WorldTransit.resumeWipes();
    }, hideDelay);
  }
  function runLoader() {
    if (!loader) {
      body.classList.remove('loading');
      body.classList.add('ready');
      return;
    }
    body.classList.add('loading');
    const countEl = qs('#loaderCount');
    const barEl = qs('#loaderBar');
    const worldPills = qsa('#loaderWorlds span');
    if (!motionOn) {
      if (countEl) countEl.textContent = '100';
      if (barEl) barEl.style.setProperty('--l', '1');
      worldPills.forEach(pill => {
        pill.classList.add('is-lit');
        pill.classList.remove('is-now');
      });
      setTimeout(finishLoader, 760);
      return;
    }
    const dur = 1050;
    let start = 0;
    function tick(now) {
      if (!start) start = now;
      const t = clamp((now - start) / dur, 0, 1);
      const e = easeOutCubic(t);
      if (countEl) countEl.textContent = String(Math.round(e * 100)).padStart(3, '0');
      if (barEl) barEl.style.setProperty('--l', e.toFixed(3));
      if (worldPills.length) {
        const lit = Math.max(1, Math.ceil(e * worldPills.length));
        const active = Math.min(worldPills.length - 1, lit - 1);
        worldPills.forEach((pill, i) => {
          pill.classList.toggle('is-lit', i < lit);
          pill.classList.toggle('is-now', i === active);
        });
      }
      if (t < 1) requestAnimationFrame(tick);
      else setTimeout(finishLoader, 180);
    }
    requestAnimationFrame(() => requestAnimationFrame(tick));
    setTimeout(finishLoader, 3200);
  }

  /* ------------------------------------------------------------
     12. Motion toggle
     ------------------------------------------------------------ */
  function applyMotionState(animateLoader) {
    html.classList.toggle('reduced', !motionOn);
    if (motionToggle) {
      motionToggle.textContent = motionOn ? 'MOTION ON' : 'MOTION OFF';
      motionToggle.setAttribute('aria-pressed', String(motionOn));
    }
    if (!motionOn) {
      // calm mode: show everything immediately
      revealEls.forEach(el => el.classList.add('in'));
      if (dossierEl) dossierEl.classList.add('in');
      qsa('.num-value').forEach(el => {
        const d = parseInt(el.dataset.decimals || '0', 10);
        el.textContent = formatCount(parseFloat(el.dataset.count), d, el.dataset.prefix || '', el.dataset.suffix || '');
      });
      clearAutoplay();
      clearSysAutoplay();
      stopHeroLandmarkAuto();
      cancelSysGlide();
      stopCardVideos();
      if (methodRailFill) methodRailFill.style.setProperty('--mprog', '1');
      progressBar.style.setProperty('--progress', '0');
      html.classList.remove('has-cursor');
      if (!animateLoader || loaderDone) {
        if (loader) loader.style.display = 'none';
        body.classList.remove('loading');
        body.classList.add('ready');
      }
      body.classList.remove('on-dark');
      if (nav) nav.classList.remove('on-dark');
      if (cursor) cursor.classList.remove('on-dark');
      papers.forEach(p => p.style.removeProperty('--off'));
      sysCards.forEach(c => c.style.removeProperty('--off'));
      worldWipes.forEach(w => {
        w.lastP = 0.5;
        w.lastPct = 50;
        w.el.style.setProperty('--p', '0.5');
        w.el.style.setProperty('--heat', '0');
        if (w.pctEl) w.pctEl.textContent = '50%';
        w.fromChars.forEach(c => { if (!c.isSpace) { c.el.textContent = c.ch; c.el.classList.remove('is-hot', 'is-gone'); } });
        w.toChars.forEach(c => { if (!c.isSpace) { c.el.textContent = c.ch; c.el.classList.remove('is-hot', 'is-pre'); } });
      });
      Field.drawOnce && Field.drawOnce();
    } else {
      html.classList.add('has-cursor');
      syncResearch();
      if (currentPaper >= 0) centerPaper(currentPaper, false);
      scheduleAutoplay();
      scheduleSysAutoplay();
      startHeroLandmarkAuto();
      ticking = false;
      requestAnimationFrame(scrollFrame);
    }
  }

  if (motionToggle) {
    motionToggle.addEventListener('click', () => {
      SFX.click();
      motionOn = !motionOn;
      try { localStorage.setItem('archive-motion', motionOn ? 'on' : 'off'); } catch (e) {}
      applyMotionState(false);
      Field.setMotion(motionOn);
      if (window.WorldTransit && window.WorldTransit.setMotion) window.WorldTransit.setMotion(motionOn);
      if (restartThemes) restartThemes();
      if (typeof syncResearchGraphMotion === 'function') syncResearchGraphMotion();
      if (motionOn) {
        // restart every rAF loop that paused while motion was off, otherwise the custom
        // cursor ring freezes where it was clicked (on this very button) and, when the page
        // booted with motion off, scroll-driven effects never listen for scroll again.
        startScrollLoop();
        updateCursorLoop();
        revealEls.forEach(el => { if (!el.classList.contains('in')) revealIO.observe(el); });
        ticking = false;
        requestAnimationFrame(scrollFrame);
      }
    });
  }

  /* ------------------------------------------------------------
     13. Boot
     ------------------------------------------------------------ */
  function initImages() {
    qsa('.paper-fig img, .sys-media img').forEach(img => {
      const mark = () => img.classList.add('loaded');
      if (img.complete && img.naturalWidth) mark();
      else img.addEventListener('load', mark, { once: true });
      if (!img.complete) img.addEventListener('load', () => { syncResearch(); }, { once: true });
      if (!img.dataset.errWired) {
        img.dataset.errWired = '1';
        img.addEventListener('error', () => {
          if (img.dataset.retried !== '1' && img.getAttribute('src')) {
            img.dataset.retried = '1';
            const base = img.getAttribute('src').split('?')[0];
            img.setAttribute('src', base + '?r=' + Date.now());
          } else {
            img.classList.add('loaded');
          }
        });
      }
    });
  }

  let stopCardVideos = () => {};
  function initCardVideoPreviews() {
    const cards = qsa('[data-video-preview]');
    if (!cards.length) return;
    const stopAll = () => {
      cards.forEach(card => {
        const fig = qs('.paper-fig, .sys-media', card);
        const vid = qs('video.paper-preview-vid', card);
        if (fig) fig.classList.remove('is-playing');
        if (vid) { try { vid.pause(); } catch (_) {} }
      });
    };
    stopCardVideos = stopAll;
    cards.forEach(card => {
      const src = card.dataset.videoPreview;
      const fig = qs('.paper-fig, .sys-media', card);
      const vid = qs('video.paper-preview-vid', card);
      if (!src || !fig || !vid) return;
      fig.classList.add('has-video');
      vid.addEventListener('playing', () => { if (card.matches(':hover')) fig.classList.add('is-playing'); });
      card.addEventListener('pointerenter', e => {
        if (e.pointerType === 'touch' || !finePointer || !motionOn || modalOpen || html.classList.contains('reduced')) return;
        if (!vid.getAttribute('src')) vid.setAttribute('src', src);
        vid.play().catch(() => {});
      });
      const stopOne = () => {
        fig.classList.remove('is-playing');
        try { vid.pause(); vid.currentTime = 0; } catch (_) {}
      };
      vid.addEventListener('error', stopOne);
      card.addEventListener('pointerleave', stopOne);
      card.addEventListener('click', stopOne);
    });
    document.addEventListener('visibilitychange', () => { if (document.hidden) stopAll(); });
    window.addEventListener('blur', stopAll);
  }

  /* ------------------------------------------------------------
     11.5 Section worlds: constellation canvas, holo tilt, vapor scene
     ------------------------------------------------------------ */
  let restartThemes = null;
  let themeBridge = null;
  function initConstellation() {
    const section = qs('#systems');
    if (!section) return;
    const canvas = document.createElement('canvas');
    canvas.className = 'sys-field';
    canvas.setAttribute('aria-hidden', 'true');
    section.insertBefore(canvas, section.firstChild);
    const ctx = canvas.getContext && canvas.getContext('2d');
    if (!ctx) return;
    let W = 0, H = 0, dpr = 1, pts = [], raf = 0, visible = false, built = false;
    const mouse = { x: -1, y: -1 };
    const rnd = (a, b) => a + Math.random() * (b - a);
    const still = () => !motionOn || html.classList.contains('reduced') || document.hidden || body.classList.contains('wt-open') || body.classList.contains('loading') || wipeOccluded;

    function build() {
      const rect = section.getBoundingClientRect();
      W = Math.max(320, Math.round(rect.width));
      H = Math.max(480, Math.round(rect.height));
      dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      canvas.style.width = W + 'px';
      canvas.style.height = H + 'px';
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const count = W < 700 ? 44 : 92;
      pts = Array.from({ length: count }, () => ({
        x: Math.random() * W, y: Math.random() * H,
        vx: rnd(-0.09, 0.09), vy: rnd(-0.07, 0.07),
        r: rnd(0.7, 2.1), ph: Math.random() * Math.PI * 2,
        tint: Math.random() < 0.24
      }));
    }

    function draw(t) {
      ctx.clearRect(0, 0, W, H);
      const link = W < 700 ? 116 : 150;
      for (let i = 0; i < pts.length; i++) {
        const p = pts[i];
        if (!still()) {
          p.x += p.vx; p.y += p.vy;
          if (p.x < -24) p.x = W + 24; else if (p.x > W + 24) p.x = -24;
          if (p.y < -24) p.y = H + 24; else if (p.y > H + 24) p.y = -24;
          if (mouse.x >= 0) {
            const dx = mouse.x - p.x, dy = mouse.y - p.y, d2 = dx * dx + dy * dy;
            if (d2 < 42000 && d2 > 4) { p.x += dx * 0.00022; p.y += dy * 0.00022; }
          }
        }
      }
      // links between neighbouring stars
      ctx.lineWidth = 0.7;
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i];
        for (let j = i + 1; j < pts.length; j++) {
          const b = pts[j];
          const dx = a.x - b.x, dy = a.y - b.y, d2 = dx * dx + dy * dy;
          if (d2 > link * link) continue;
          const alpha = (1 - Math.sqrt(d2) / link) * 0.34;
          ctx.strokeStyle = 'rgba(134,166,255,' + alpha.toFixed(3) + ')';
          ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
        }
        if (mouse.x >= 0) {
          const mdx = mouse.x - a.x, mdy = mouse.y - a.y, md2 = mdx * mdx + mdy * mdy;
          if (md2 < 32400) {
            ctx.strokeStyle = 'rgba(170,200,255,' + ((1 - Math.sqrt(md2) / 180) * 0.32).toFixed(3) + ')';
            ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(mouse.x, mouse.y); ctx.stroke();
          }
        }
      }
      // stars with a slow twinkle
      for (let i = 0; i < pts.length; i++) {
        const p = pts[i];
        const tw = 0.62 + 0.32 * Math.sin((t || 0) * 0.0015 + p.ph);
        ctx.fillStyle = p.tint ? 'rgba(150,182,255,' + tw.toFixed(3) + ')' : 'rgba(232,240,255,' + tw.toFixed(3) + ')';
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
        if (p.r > 1.7) {
          ctx.fillStyle = 'rgba(140,170,255,.16)';
          ctx.beginPath(); ctx.arc(p.x, p.y, p.r * 3.2, 0, Math.PI * 2); ctx.fill();
        }
      }
    }

    function loop(t) {
      raf = 0;
      if (!visible || still()) return;
      draw(t);
      raf = requestAnimationFrame(loop);
    }
    function ensureBuilt() {
      if (built) return;
      built = true;
      build();
      draw(0);
    }
    function start() {
      if (!visible || body.classList.contains('loading')) return;
      ensureBuilt();
      if (still()) return;
      if (!raf) raf = requestAnimationFrame(loop);
    }

    if ('IntersectionObserver' in window) {
      new IntersectionObserver(entries => {
        entries.forEach(en => { visible = en.isIntersecting; if (visible) start(); });
      }, { threshold: 0.01, rootMargin: '280px 0px' }).observe(section);
    } else { visible = true; start(); }
    let rz = 0;
    const rebuild = () => {
      if (!built) return;
      clearTimeout(rz);
      rz = setTimeout(() => {
        const rect = section.getBoundingClientRect();
        const nw = Math.max(320, Math.round(rect.width));
        const nh = Math.max(480, Math.round(rect.height));
        if (Math.abs(nw - W) <= 2 && Math.abs(nh - H) <= 2) return;
        build(); draw(0); start();
      }, 140);
    };
    window.addEventListener('resize', debounce(rebuild, 120), { passive: true });
    if ('ResizeObserver' in window) {
      let roRaf = 0;
      new ResizeObserver(() => {
        if (!built || roRaf) return;
        roRaf = requestAnimationFrame(() => {
          roRaf = 0;
          const rect = section.getBoundingClientRect();
          const nw = Math.max(320, Math.round(rect.width));
          const nh = Math.max(480, Math.round(rect.height));
          if (Math.abs(nw - W) <= 2 && Math.abs(nh - H) <= 2) return;
          build(); draw(0); start();
        });
      }).observe(section);
    }
    section.addEventListener('pointermove', e => {
      if (e.pointerType === 'touch') { mouse.x = -1; return; }
      const r = section.getBoundingClientRect();
      mouse.x = e.clientX - r.left; mouse.y = e.clientY - r.top;
    }, { passive: true });
    section.addEventListener('pointerleave', () => { mouse.x = -1; mouse.y = -1; });
    worldRestarts.push(() => { if (!built) return; build(); draw(0); start(); });
    worldResumes.push(start);
  }

  let wipeOccluded = false;
  const worldResumes = [];
  const worldRestarts = [];
  restartThemes = () => { worldRestarts.forEach(fn => fn()); };
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) worldRestarts.forEach(fn => fn());
  });

  function mountWorldCanvas(section, host, className, factory) {
    if (!section || !host) return;
    if (qs('.' + className, host)) return;
    const canvas = document.createElement('canvas');
    canvas.className = 'world-field ' + className;
    canvas.setAttribute('aria-hidden', 'true');
    host.insertBefore(canvas, host.firstChild);
    const ctx = canvas.getContext && canvas.getContext('2d');
    if (!ctx) return;

    let W = 0, H = 0, dpr = 1, raf = 0, visible = false, state = null, lastFrame = 0, built = false;
    const mouse = { x: -1, y: -1, active: false };
    const still = () => !motionOn || html.classList.contains('reduced') || document.hidden || body.classList.contains('wt-open') || body.classList.contains('loading') || wipeOccluded;

    function build() {
      const rect = host.getBoundingClientRect();
      W = Math.max(320, Math.round(rect.width));
      H = Math.max(260, Math.min(2600, Math.round(rect.height)));
      dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      state = factory.build(W, H);
    }

    function draw(t) {
      if (!state) return;
      factory.draw(ctx, W, H, t || 0, state, mouse, still());
    }

    function loop(t) {
      raf = 0;
      if (!visible || still()) return;
      if (!lastFrame || (t - lastFrame) >= 32) {
        lastFrame = t;
        draw(t);
      }
      raf = requestAnimationFrame(loop);
    }

    function ensureBuilt() {
      if (built) return;
      built = true;
      build();
      draw(0);
    }
    function start() {
      if (!visible || body.classList.contains('loading')) return;
      ensureBuilt();
      if (still()) return;
      if (!raf) raf = requestAnimationFrame(loop);
    }

    if ('IntersectionObserver' in window) {
      new IntersectionObserver(entries => {
        entries.forEach(en => {
          visible = en.isIntersecting;
          if (visible) start();
        });
      }, { threshold: 0.01, rootMargin: '280px 0px' }).observe(section);
    } else {
      visible = true;
      start();
    }

    let rz = 0;
    const rebuild = () => {
      if (!built) return;
      clearTimeout(rz);
      rz = setTimeout(() => {
        const rect = host.getBoundingClientRect();
        const nw = Math.max(320, Math.round(rect.width));
        const nh = Math.max(260, Math.min(2600, Math.round(rect.height)));
        if (Math.abs(nw - W) <= 2 && Math.abs(nh - H) <= 2) return;
        build(); draw(0); start();
      }, 150);
    };
    window.addEventListener('resize', debounce(rebuild, 120), { passive: true });
    if ('ResizeObserver' in window) {
      let roRaf = 0;
      new ResizeObserver(() => {
        if (!built || roRaf) return;
        roRaf = requestAnimationFrame(() => {
          roRaf = 0;
          const rect = host.getBoundingClientRect();
          const nw = Math.max(320, Math.round(rect.width));
          const nh = Math.max(260, Math.min(2600, Math.round(rect.height)));
          if (Math.abs(nw - W) <= 2 && Math.abs(nh - H) <= 2) return;
          build(); draw(0); start();
        });
      }).observe(host);
    }

    section.addEventListener('pointermove', e => {
      if (e.pointerType === 'touch') { mouse.active = false; mouse.x = -1; return; }
      const r = host.getBoundingClientRect();
      mouse.x = e.clientX - r.left;
      mouse.y = e.clientY - r.top;
      mouse.active = true;
    }, { passive: true });
    section.addEventListener('pointerleave', () => { mouse.active = false; mouse.x = -1; mouse.y = -1; });

    worldRestarts.push(() => { if (!built) return; build(); draw(0); start(); });
    worldResumes.push(start);
  }

  /* 01 Research: Liquid Chrome contour ribbons */
  function initResearchField() {
    const section = qs('#research');
    if (!section) return;
    mountWorldCanvas(section, section, 'research-field', {
      build(W, H) {
        const count = W < 700 ? 6 : 9;
        const ribbons = Array.from({ length: count }, (_, i) => ({
          yBase: H * (0.14 + (i / (count - 1)) * 0.74),
          amp: 16 + (i % 3) * 10,
          freq: 0.0022 + (i % 4) * 0.00055,
          speed: (0.00032 + (i % 3) * 0.00012) * (i % 2 ? 1 : -1),
          phase: i * 1.15,
          width: i % 3 === 0 ? 1.35 : 0.85,
          tint: i % 2 === 0
        }));
        const glints = Array.from({ length: W < 700 ? 14 : 26 }, (_, i) => ({
          ribbon: i % count,
          u: Math.random(),
          v: 0.00018 + Math.random() * 0.00028,
          r: 1.1 + Math.random() * 1.6,
          ph: Math.random() * Math.PI * 2
        }));
        return { ribbons, glints };
      },
      draw(ctx, W, H, t, s, mouse, paused) {
        ctx.clearRect(0, 0, W, H);
        const step = W < 700 ? 28 : 22;
        const waveY = (rb, x) => {
          let y = rb.yBase
            + Math.sin(x * rb.freq + t * rb.speed + rb.phase) * rb.amp
            + Math.cos(x * rb.freq * 0.52 - t * rb.speed * 0.7 + rb.phase * 1.4) * (rb.amp * 0.48);
          if (mouse.active) {
            const dx = x - mouse.x;
            const dy = y - mouse.y;
            const d2 = dx * dx + dy * dy;
            if (d2 < 36000) {
              const pull = (1 - Math.sqrt(d2) / 190);
              y += (dy >= 0 ? 1 : -1) * pull * pull * 26;
            }
          }
          return y;
        };

        if (s.gradW !== W) {
          s.gradW = W;
          const gTint = ctx.createLinearGradient(0, 0, W, 0);
          gTint.addColorStop(0, 'rgba(130,164,255,0)');
          gTint.addColorStop(0.22, 'rgba(166,196,255,0.16)');
          gTint.addColorStop(0.5, 'rgba(242,247,255,0.28)');
          gTint.addColorStop(0.78, 'rgba(150,180,255,0.16)');
          gTint.addColorStop(1, 'rgba(130,164,255,0)');
          const gCool = ctx.createLinearGradient(0, 0, W, 0);
          gCool.addColorStop(0, 'rgba(195,212,245,0)');
          gCool.addColorStop(0.28, 'rgba(220,232,255,0.14)');
          gCool.addColorStop(0.52, 'rgba(140,175,255,0.22)');
          gCool.addColorStop(0.8, 'rgba(220,232,255,0.12)');
          gCool.addColorStop(1, 'rgba(195,212,245,0)');
          s.gradTint = gTint;
          s.gradCool = gCool;
        }
        for (let i = 0; i < s.ribbons.length; i++) {
          const rb = s.ribbons[i];
          ctx.beginPath();
          for (let x = -step; x <= W + step; x += step) {
            const y = waveY(rb, x);
            if (x === -step) ctx.moveTo(x, y); else ctx.lineTo(x, y);
          }
          ctx.strokeStyle = rb.tint ? s.gradTint : s.gradCool;
          ctx.lineWidth = rb.width;
          ctx.stroke();
        }

        for (let i = 0; i < s.glints.length; i++) {
          const g = s.glints[i];
          if (!paused) {
            g.u += g.v * 16;
            if (g.u > 1.05) g.u = -0.05;
          }
          const x = g.u * W;
          const rb = s.ribbons[g.ribbon];
          const y = waveY(rb, x);
          const a = (0.28 + 0.35 * Math.sin(t * 0.0024 + g.ph)) * Math.sin(Math.max(0, Math.min(1, g.u)) * Math.PI);
          if (a <= 0.02) continue;
          ctx.fillStyle = 'rgba(232,242,255,' + a.toFixed(3) + ')';
          ctx.beginPath();
          ctx.arc(x, y, g.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = 'rgba(148,182,255,' + (a * 0.32).toFixed(3) + ')';
          ctx.beginPath();
          ctx.arc(x, y, g.r * 3.4, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    });
  }

  /* Now: Blueprint telemetry lattice & calm radar sweep */
  function initNowField() {
    const section = qs('.numbers');
    if (!section) return;
    mountWorldCanvas(section, section, 'now-field', {
      build(W, H) {
        const gap = W < 700 ? 64 : 74;
        const nodes = [];
        for (let x = gap * 0.5; x < W; x += gap) {
          for (let y = gap * 0.5; y < H; y += gap) {
            nodes.push({ x, y, ph: (x * 0.013 + y * 0.019) });
          }
        }
        const pulses = Array.from({ length: W < 700 ? 3 : 5 }, (_, i) => ({
          x: W * (0.14 + i * 0.18 + Math.random() * 0.08),
          y: H * (0.2 + Math.random() * 0.6),
          r: Math.random() * 90,
          maxR: 90 + Math.random() * 80,
          speed: 0.24 + Math.random() * 0.18
        }));
        return { nodes, pulses };
      },
      draw(ctx, W, H, t, s, mouse, paused) {
        ctx.clearRect(0, 0, W, H);
        const sweepX = ((t * 0.055) % (W + 360)) - 180;

        // soft vertical telemetry sweep glow
        const beam = ctx.createLinearGradient(sweepX - 130, 0, sweepX + 130, 0);
        beam.addColorStop(0, 'rgba(130,170,255,0)');
        beam.addColorStop(0.5, 'rgba(170,205,255,0.065)');
        beam.addColorStop(1, 'rgba(130,170,255,0)');
        ctx.fillStyle = beam;
        ctx.fillRect(sweepX - 130, 0, 260, H);

        // architectural crosshair lattice
        ctx.lineWidth = 0.8;
        for (let i = 0; i < s.nodes.length; i++) {
          const n = s.nodes[i];
          const dSweep = Math.abs(n.x - sweepX);
          const sweepBoost = dSweep < 150 ? (1 - dSweep / 150) * 0.34 : 0;
          let mouseBoost = 0;
          if (mouse.active) {
            const dx = n.x - mouse.x, dy = n.y - mouse.y;
            const d = Math.sqrt(dx * dx + dy * dy);
            if (d < 170) mouseBoost = (1 - d / 170) * 0.42;
          }
          const base = 0.075 + 0.03 * Math.sin(t * 0.0014 + n.ph);
          const alpha = Math.min(0.65, base + sweepBoost + mouseBoost);
          const arm = 2.6 + (sweepBoost + mouseBoost) * 3.6;
          ctx.strokeStyle = 'rgba(182,208,255,' + alpha.toFixed(3) + ')';
          ctx.beginPath();
          ctx.moveTo(n.x - arm, n.y); ctx.lineTo(n.x + arm, n.y);
          ctx.moveTo(n.x, n.y - arm); ctx.lineTo(n.x, n.y + arm);
          ctx.stroke();
        }

        // calm expanding sonar rings
        for (let i = 0; i < s.pulses.length; i++) {
          const p = s.pulses[i];
          if (!paused) {
            p.r += p.speed;
            if (p.r > p.maxR) {
              p.r = 2;
              p.x = W * (0.1 + Math.random() * 0.8);
              p.y = H * (0.18 + Math.random() * 0.64);
            }
          }
          const k = 1 - p.r / p.maxR;
          ctx.strokeStyle = 'rgba(165,198,255,' + (k * 0.24).toFixed(3) + ')';
          ctx.lineWidth = 0.9;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
    });
  }

  /* 03 Ideas: Prismatic Holo dust & refracted light shafts */
  function initIdeasField() {
    const section = qs('#ideas');
    if (!section) return;
    const palette = [
      [255, 166, 232],
      [154, 242, 255],
      [255, 232, 164],
      [208, 174, 255]
    ];
    mountWorldCanvas(section, section, 'ideas-field', {
      build(W, H) {
        const count = W < 700 ? 34 : 68;
        const motes = Array.from({ length: count }, (_, i) => ({
          x: Math.random() * W,
          y: Math.random() * H,
          vx: (Math.random() - 0.5) * 0.14,
          vy: -(0.12 + Math.random() * 0.24),
          r: 0.9 + Math.random() * 2.1,
          star: i % 5 === 0,
          col: palette[i % palette.length],
          ph: Math.random() * Math.PI * 2
        }));
        return { motes };
      },
      draw(ctx, W, H, t, s, mouse, paused) {
        ctx.clearRect(0, 0, W, H);

        // soft drifting diagonal prismatic shafts
        ctx.save();
        for (let i = 0; i < 3; i++) {
          const cx = W * (0.2 + i * 0.32) + Math.sin(t * 0.00032 + i * 2.1) * 70;
          const col = palette[i];
          const g = ctx.createLinearGradient(cx - 120, 0, cx + 120, H);
          g.addColorStop(0, 'rgba(' + col[0] + ',' + col[1] + ',' + col[2] + ',0)');
          g.addColorStop(0.5, 'rgba(' + col[0] + ',' + col[1] + ',' + col[2] + ',0.048)');
          g.addColorStop(1, 'rgba(' + col[0] + ',' + col[1] + ',' + col[2] + ',0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.moveTo(cx - 90, 0);
          ctx.lineTo(cx + 90, 0);
          ctx.lineTo(cx - 40, H);
          ctx.lineTo(cx - 220, H);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();

        // floating holo motes & 4-point sparkles
        for (let i = 0; i < s.motes.length; i++) {
          const m = s.motes[i];
          if (!paused) {
            m.x += m.vx + Math.sin(t * 0.0009 + m.ph) * 0.1;
            m.y += m.vy;
            if (m.y < -18) { m.y = H + 18; m.x = Math.random() * W; }
            if (m.x < -18) m.x = W + 18; else if (m.x > W + 18) m.x = -18;
            if (mouse.active) {
              const dx = m.x - mouse.x, dy = m.y - mouse.y, d2 = dx * dx + dy * dy;
              if (d2 < 28000 && d2 > 9) {
                const f = (1 - Math.sqrt(d2) / 168) * 0.32;
                m.x += (dx / Math.sqrt(d2)) * f;
                m.y += (dy / Math.sqrt(d2)) * f;
              }
            }
          }
          const tw = 0.35 + 0.45 * Math.sin(t * 0.002 + m.ph);
          const c = m.col;
          if (m.star) {
            const len = m.r * 3.1;
            ctx.strokeStyle = 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + (tw * 0.78).toFixed(3) + ')';
            ctx.lineWidth = 0.85;
            ctx.beginPath();
            ctx.moveTo(m.x - len, m.y); ctx.lineTo(m.x + len, m.y);
            ctx.moveTo(m.x, m.y - len); ctx.lineTo(m.x, m.y + len);
            ctx.stroke();
          }
          ctx.fillStyle = 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + tw.toFixed(3) + ')';
          ctx.beginPath();
          ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + (tw * 0.18).toFixed(3) + ')';
          ctx.beginPath();
          ctx.arc(m.x, m.y, m.r * 3.6, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    });
  }

  /* 04 Methods: Cyber oscilloscope harmonics & telemetry packets */
  function initMethodsField() {
    const section = qs('#methods');
    if (!section) return;
    mountWorldCanvas(section, section, 'methods-field', {
      build(W, H) {
        const lanes = Array.from({ length: W < 700 ? 7 : 12 }, (_, i) => ({
          y: H * (0.08 + (i / (W < 700 ? 7 : 12)) * 0.78),
          x: Math.random() * W,
          len: 52 + Math.random() * 110,
          speed: (0.75 + Math.random() * 1.35) * (i % 3 === 0 ? -1 : 1),
          magenta: i % 3 === 1
        }));
        const waves = [
          { y: H * 0.24, amp: 20, f1: 0.0046, f2: 0.011, sp: 0.0011, col: 'rgba(0,229,255,0.22)', w: 1.15 },
          { y: H * 0.50, amp: 26, f1: 0.0036, f2: 0.0085, sp: -0.00085, col: 'rgba(255,46,136,0.18)', w: 1.05 },
          { y: H * 0.74, amp: 16, f1: 0.0054, f2: 0.013, sp: 0.00095, col: 'rgba(156,246,255,0.14)', w: 0.85 }
        ];
        return { lanes, waves };
      },
      draw(ctx, W, H, t, s, mouse, paused) {
        ctx.clearRect(0, 0, W, H);
        const step = W < 700 ? 22 : 16;

        // horizontal telemetry bus streaks
        for (let i = 0; i < s.lanes.length; i++) {
          const l = s.lanes[i];
          if (!paused) {
            l.x += l.speed;
            if (l.speed > 0 && l.x - l.len > W + 40) l.x = -l.len - 40;
            if (l.speed < 0 && l.x + l.len < -40) l.x = W + l.len + 40;
          }
          const dir = l.speed > 0 ? 1 : -1;
          const x0 = l.x - dir * l.len;
          const g = ctx.createLinearGradient(x0, l.y, l.x, l.y);
          const rgb = l.magenta ? '255,46,136' : '0,229,255';
          g.addColorStop(0, 'rgba(' + rgb + ',0)');
          g.addColorStop(0.75, 'rgba(' + rgb + ',0.22)');
          g.addColorStop(1, 'rgba(255,255,255,0.52)');
          ctx.strokeStyle = g;
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.moveTo(x0, l.y);
          ctx.lineTo(l.x, l.y);
          ctx.stroke();

          ctx.fillStyle = 'rgba(' + rgb + ',0.65)';
          ctx.beginPath();
          ctx.arc(l.x, l.y, 1.4, 0, Math.PI * 2);
          ctx.fill();
        }

        // dual-harmonic oscilloscope waves
        for (let i = 0; i < s.waves.length; i++) {
          const wv = s.waves[i];
          ctx.beginPath();
          for (let x = 0; x <= W + step; x += step) {
            let localAmp = wv.amp;
            if (mouse.active) {
              const dx = x - mouse.x, dy = wv.y - mouse.y;
              const d = Math.sqrt(dx * dx + dy * dy);
              if (d < 220) localAmp += (1 - d / 220) * 18;
            }
            const y = wv.y
              + Math.sin(x * wv.f1 + t * wv.sp) * localAmp
              + Math.sin(x * wv.f2 - t * wv.sp * 1.6) * (localAmp * 0.35);
            if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
          }
          ctx.strokeStyle = wv.col;
          ctx.lineWidth = wv.w;
          ctx.stroke();
        }
      }
    });
  }

  /* 05 About: Vaporwave starlight & ascending horizon embers */
  function initAboutField() {
    const section = qs('#about');
    const scene = section && qs('.vapor-scene', section);
    if (!section || !scene) return;
    mountWorldCanvas(section, scene, 'about-field', {
      build(W, H) {
        const stars = Array.from({ length: W < 700 ? 28 : 54 }, (_, i) => ({
          x: Math.random() * W,
          y: Math.random() * (H * 0.62),
          r: 0.6 + Math.random() * 1.4,
          ph: Math.random() * Math.PI * 2,
          col: i % 3 === 0 ? '143,240,255' : (i % 3 === 1 ? '255,154,224' : '255,244,255')
        }));
        const embers = Array.from({ length: W < 700 ? 18 : 34 }, (_, i) => ({
          x: Math.random() * W,
          y: H * (0.48 + Math.random() * 0.52),
          vy: -(0.16 + Math.random() * 0.28),
          vx: (Math.random() - 0.5) * 0.14,
          r: 1.0 + Math.random() * 2.2,
          ph: Math.random() * Math.PI * 2,
          col: i % 2 === 0 ? '255,190,126' : '255,120,214'
        }));
        return { stars, embers };
      },
      draw(ctx, W, H, t, s, mouse, paused) {
        ctx.clearRect(0, 0, W, H);
        const px = mouse.active ? ((mouse.x / W) - 0.5) * 14 : 0;
        const py = mouse.active ? ((mouse.y / H) - 0.5) * 8 : 0;

        // upper-sky vaporwave stars
        for (let i = 0; i < s.stars.length; i++) {
          const st = s.stars[i];
          const tw = 0.28 + 0.56 * Math.sin(t * 0.0018 + st.ph);
          ctx.fillStyle = 'rgba(' + st.col + ',' + tw.toFixed(3) + ')';
          ctx.beginPath();
          ctx.arc(st.x + px * 0.4, st.y + py * 0.4, st.r, 0, Math.PI * 2);
          ctx.fill();
        }

        // subtle shimmering horizon line
        const hy = H * 0.66;
        const hg = ctx.createLinearGradient(0, hy, W, hy);
        hg.addColorStop(0, 'rgba(143,240,255,0)');
        hg.addColorStop(0.28, 'rgba(255,138,208,0.22)');
        hg.addColorStop(0.55, 'rgba(255,226,154,0.3)');
        hg.addColorStop(0.82, 'rgba(143,240,255,0.24)');
        hg.addColorStop(1, 'rgba(143,240,255,0)');
        ctx.strokeStyle = hg;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(0, hy);
        ctx.lineTo(W, hy);
        ctx.stroke();

        // warm ascending horizon embers
        for (let i = 0; i < s.embers.length; i++) {
          const e = s.embers[i];
          if (!paused) {
            e.x += e.vx + Math.sin(t * 0.0011 + e.ph) * 0.12;
            e.y += e.vy;
            if (e.y < H * 0.22) {
              e.y = H + 12;
              e.x = Math.random() * W;
            }
          }
          const fade = Math.max(0, Math.min(1, (e.y - H * 0.22) / (H * 0.25)));
          const a = (0.3 + 0.35 * Math.sin(t * 0.0022 + e.ph)) * fade;
          if (a <= 0.02) continue;
          const ex = e.x + px;
          const ey = e.y + py;
          ctx.fillStyle = 'rgba(' + e.col + ',' + a.toFixed(3) + ')';
          ctx.beginPath();
          ctx.arc(ex, ey, e.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = 'rgba(' + e.col + ',' + (a * 0.22).toFixed(3) + ')';
          ctx.beginPath();
          ctx.arc(ex, ey, e.r * 3.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    });
  }

  function initSectionThemes() {
    const about = qs('#about');
    if (about && !qs('.vapor-scene', about)) {
      const scene = document.createElement('div');
      scene.className = 'vapor-scene';
      scene.setAttribute('aria-hidden', 'true');
      scene.innerHTML = '<span class="vapor-sun"></span><span class="vapor-grid"></span>';
      about.insertBefore(scene, about.firstChild);
    }
    const ideas = qs('#ideas');
    if (ideas) {
      qsa('.idea', ideas).forEach(card => {
        let raf = 0, nx = 0, ny = 0;
        const apply = () => {
          raf = 0;
          card.style.setProperty('--mx', (50 + nx * 50).toFixed(1) + '%');
          card.style.setProperty('--my', (50 + ny * 50).toFixed(1) + '%');
          card.style.setProperty('--hue', (210 + nx * 130 + ny * 60).toFixed(0));
          card.style.setProperty('--holo-tilt', 'perspective(900px) rotateX(' + (-ny * 6.5).toFixed(2) + 'deg) rotateY(' + (nx * 7.5).toFixed(2) + 'deg)');
        };
        card.addEventListener('pointerenter', e => {
          if (e.pointerType === 'touch' || !motionOn) return;
          card.classList.add('holo-live');
        });
        card.addEventListener('pointermove', e => {
          if (e.pointerType === 'touch' || !motionOn) return;
          const r = card.getBoundingClientRect();
          nx = clamp(((e.clientX - r.left) / r.width - 0.5) * 2, -1, 1);
          ny = clamp(((e.clientY - r.top) / r.height - 0.5) * 2, -1, 1);
          if (!raf) raf = requestAnimationFrame(apply);
        });
        card.addEventListener('pointerleave', () => {
          card.classList.remove('holo-live');
          card.style.removeProperty('--holo-tilt');
          card.style.removeProperty('--hue');
          card.style.setProperty('--mx', '50%');
          card.style.setProperty('--my', '50%');
        });
      });
    }
    initResearchField();
    initNowField();
    initConstellation();
    initIdeasField();
    initMethodsField();
    initAboutField();
  }

  /* ------------------------------------------------------------
     12. Web Audio Tactile Synthesizer (SFX OFF by default)
     ------------------------------------------------------------ */
  const SFX = (() => {
    let on = false, ctx = null, lastTick = 0, btn = null;
    function ensureCtx() {
      if (!ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (AC) ctx = new AC();
      }
      if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
      return ctx;
    }
    function tone(freq, dur, gainPeak, type = 'sine', endFreq = null) {
      if (!on) return;
      const ac = ensureCtx();
      if (!ac) return;
      const now = ac.currentTime;
      const osc = ac.createOscillator();
      const g = ac.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (endFreq) osc.frequency.exponentialRampToValueAtTime(endFreq, now + dur);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(gainPeak, now + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      osc.connect(g); g.connect(ac.destination);
      osc.start(now); osc.stop(now + dur + 0.01);
    }
    function syncBtn() {
      if (!btn) return;
      btn.setAttribute('aria-pressed', String(on));
      btn.textContent = on ? 'SFX ON' : 'SFX OFF';
    }
    function toggle(force) {
      on = typeof force === 'boolean' ? force : !on;
      try { localStorage.setItem('archive_sfx', on ? '1' : '0'); } catch (_) {}
      syncBtn();
      if (on) tone(660, 0.07, 0.025, 'triangle', 920);
    }
    function init() {
      btn = qs('#sfxToggle');
      try { on = localStorage.getItem('archive_sfx') === '1'; } catch (_) { on = false; }
      syncBtn();
      if (btn) btn.addEventListener('click', () => toggle());
      document.addEventListener('pointerenter', e => {
        if (!on || e.pointerType === 'touch') return;
        const target = e.target && e.target.closest ? e.target.closest('button, a, .paper, .idea, .dossier-row') : null;
        if (!target) return;
        const now = performance.now();
        if (now - lastTick < 85) return;
        lastTick = now;
        tone(1180, 0.026, 0.008, 'sine', 960);
      }, true);
    }
    return {
      init,
      toggle,
      isOn: () => on,
      tick: () => tone(1120, 0.025, 0.009, 'sine', 900),
      click: () => tone(520, 0.055, 0.02, 'triangle', 740),
      open: () => { tone(300, 0.14, 0.022, 'sine', 540); setTimeout(() => tone(620, 0.11, 0.014, 'triangle', 840), 40); },
      close: () => tone(420, 0.1, 0.018, 'sine', 210),
      decode: () => { tone(780, 0.035, 0.012, 'square', 980); setTimeout(() => tone(940, 0.035, 0.01, 'square', 1240), 55); }
    };
  })();

  /* ------------------------------------------------------------
     13. Live Telemetry (Hero HUD + Right Rail + Narrow Mini-HUD)
     ------------------------------------------------------------ */
  let hudSectorEl = null, hudDepthEl = null, hudBarEl = null, indexSectorEl = null, indexDepthEl = null;
  let miniHudSectorEl = null, miniHudDepthEl = null, miniHudBarEl = null;
  let lastTelemetrySector = '00 HERO', lastTelemetryPct = '00%';
  const WORLD_LABELS = {
    paper: '00 HERO',
    chrome: '01 CHROME',
    stars: '02 STARS',
    holo: '03 HOLO',
    cyber: '04 CYBER',
    vapor: '05 VAPOR'
  };
  function updateLiveTelemetry(p, world) {
    const pct = String(Math.round(clamp(p, 0, 1) * 100)).padStart(2, '0') + '%';
    const label = WORLD_LABELS[world] || '00 HERO';
    lastTelemetrySector = label;
    lastTelemetryPct = pct;
    if (hudSectorEl) hudSectorEl.textContent = label;
    if (hudDepthEl) hudDepthEl.textContent = pct;
    if (hudBarEl) hudBarEl.style.setProperty('--hud-depth', pct);
    if (indexSectorEl) indexSectorEl.textContent = label;
    if (indexDepthEl) indexDepthEl.textContent = pct;
    if (miniHudSectorEl) miniHudSectorEl.textContent = label;
    if (miniHudDepthEl) miniHudDepthEl.textContent = pct;
    if (miniHudBarEl) miniHudBarEl.style.setProperty('--hud-depth', pct);
    const cmdFoot = qs('#cmdFootStatus');
    if (cmdOpen && cmdFoot && !cmdFoot.classList.contains('cmd-toast')) {
      cmdFoot.textContent = `${label} · ${pct}`;
    }
  }

  /* ------------------------------------------------------------
     14. Fullscreen Image Lightbox
     ------------------------------------------------------------ */
  let openLightbox = () => {};
  function initLightbox() {
    const lb = qs('#imgLightbox');
    const lbImg = qs('#imgLightboxImg');
    const lbCap = qs('#imgLightboxCap');
    if (!lb || !lbImg) return;
    function closeLb() {
      if (!lightboxOpen) return;
      lb.classList.remove('open');
      lb.setAttribute('aria-hidden', 'true');
      lbImg.classList.remove('zoomed');
      body.classList.remove('lb-open');
      lightboxOpen = false;
      SFX.close();
    }
    openLightbox = (src, alt, cap) => {
      lbImg.dataset.retried = '0';
      lbImg.src = src;
      lbImg.alt = alt || '';
      lbImg.classList.remove('zoomed');
      if (lbCap) lbCap.textContent = cap || '';
      lb.classList.add('open');
      lb.setAttribute('aria-hidden', 'false');
      body.classList.add('lb-open');
      lightboxOpen = true;
      SFX.open();
    };
    lbImg.addEventListener('error', () => {
      if (!lightboxOpen) return;
      if (lbImg.dataset.retried !== '1' && lbImg.getAttribute('src')) {
        lbImg.dataset.retried = '1';
        const base = lbImg.getAttribute('src').split('?')[0];
        lbImg.setAttribute('src', base + '?r=' + Date.now());
      } else if (lbCap) {
        lbCap.textContent = lang === 'en' ? 'Image failed to load. Please refresh the page.' : '大图加载失败，请刷新页面重试。';
      }
    });
    lbImg.addEventListener('click', () => {
      lbImg.classList.toggle('zoomed');
      SFX.click();
    });
    qsa('[data-lb-close]', lb).forEach(el => el.addEventListener('click', closeLb));
    document.addEventListener('keydown', e => {
      if (lightboxOpen && e.key === 'Escape') { e.stopPropagation(); closeLb(); }
    }, true);
  }

  /* ------------------------------------------------------------
     15. Research Knowledge Graph (Gallery / Graph Toggle)
     ------------------------------------------------------------ */
  let setResearchView = () => {};
  let syncResearchGraphMotion = () => {};
  function initResearchGraph() {
    const sw = qs('#researchViewSwitch');
    const wrap = qs('#researchGraphWrap');
    const stage = qs('#researchGraphStage');
    const canvas = qs('#researchGraphCanvas');
    const hoverCard = qs('#graphHoverCard');
    const ctrl = qs('.research-ctrl', qs('#researchSticky'));
    const progressEl = qs('.research-progress');
    if (!sw || !wrap || !canvas || !stage) return;
    const ctx = canvas.getContext && canvas.getContext('2d');
    if (!ctx) return;

    let mode = 'gallery', W = 0, H = 0, dpr = 1, raf = 0, visible = false;
    let hovered = null, dragging = null, dragMoved = false;

    const clusters = {
      spatial: { col: '#8fb8ff', glow: 'rgba(143,184,255,0.45)' },
      geometry: { col: '#d4a6ff', glow: 'rgba(212,166,255,0.45)' },
      eval: { col: '#8ff0ff', glow: 'rgba(143,240,255,0.45)' }
    };
    const nodeSpecs = [
      { id: 'p1', num: '01', cluster: 'eval', rx: 0.2, ry: 0.3, mx: 0.28, my: 0.19 },
      { id: 'p2', num: '02', cluster: 'spatial', rx: 0.36, ry: 0.56, mx: 0.72, my: 0.24 },
      { id: 'p3', num: '03', cluster: 'spatial', rx: 0.24, ry: 0.76, mx: 0.27, my: 0.48 },
      { id: 'p4', num: '04', cluster: 'geometry', rx: 0.66, ry: 0.3, mx: 0.73, my: 0.52 },
      { id: 'p5', num: '05', cluster: 'geometry', rx: 0.76, ry: 0.62, mx: 0.28, my: 0.75 },
      { id: 'p6', num: '06', cluster: 'eval', rx: 0.54, ry: 0.76, mx: 0.72, my: 0.76 },
      { id: 'p7', num: '07', cluster: 'eval', rx: 0.84, ry: 0.36, mx: 0.50, my: 0.90 }
    ];
    const edges = [
      ['p2', 'p3', 'RGB-D / Tabletop 3D', 'RGB-D / 桌面三维几何'],
      ['p1', 'p2', 'Spatial Geometry', '三维空间建模'],
      ['p4', 'p5', 'Inference-Time Masking', '推理期零权重门控'],
      ['p5', 'p6', 'LLM Protocol Shift', 'LLM 协议与阈值偏移'],
      ['p4', 'p6', 'Representation Audit', '表征可审计性'],
      ['p3', 'p6', 'Forensic Audit', '实验一致性审计'],
      ['p6', 'p7', 'Protocol & Audit Design', '协议与可审计评测'],
      ['p5', 'p7', 'LLM Verification Signal', 'LLM 校验与读出信号']
    ];
    let nodes = [];

    function build() {
      const r = stage.getBoundingClientRect();
      W = Math.max(300, Math.round(r.width));
      H = Math.max(360, Math.round(r.height));
      dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const compact = W < 600;
      const rad = compact ? 20 : (W < 760 ? 23 : 28);
      if (!nodes.length) {
        nodes = nodeSpecs.map(s => {
          const tx = (compact ? s.mx : s.rx) * W;
          const ty = (compact ? s.my : s.ry) * H;
          return { ...s, x: tx, y: ty, tx, ty, vx: 0, vy: 0, r: rad };
        });
      } else {
        nodes.forEach(n => {
          n.tx = (compact ? n.mx : n.rx) * W;
          n.ty = (compact ? n.my : n.ry) * H;
          n.x = n.tx; n.y = n.ty; n.vx = 0; n.vy = 0;
          n.r = rad;
        });
      }
    }

    function showHoverCard(node) {
      if (!hoverCard) return;
      if (!node) { hoverCard.classList.remove('show'); hoverCard.setAttribute('aria-hidden', 'true'); return; }
      const p = getPaperData()[node.id];
      if (!p) return;
      hoverCard.innerHTML = `<span class="ghc-k mono">${p.num} · ${p.kicker}</span><h4>${p.title}</h4><p>${p.subtitle}</p>`;
      hoverCard.classList.add('show');
      hoverCard.setAttribute('aria-hidden', 'false');
    }

    function stepPhysics(t) {
      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i];
        if (dragging === n) continue;
        const ax = n.tx + Math.sin(t * 0.0007 + i * 1.3) * (W < 600 ? 6 : 10);
        const ay = n.ty + Math.cos(t * 0.0006 + i * 1.7) * (W < 600 ? 5 : 8);
        n.vx += (ax - n.x) * 0.004;
        n.vy += (ay - n.y) * 0.004;
        for (let j = i + 1; j < nodes.length; j++) {
          const m = nodes[j];
          const dx = n.x - m.x, dy = n.y - m.y;
          const d = Math.sqrt(dx * dx + dy * dy) || 1;
          const minD = W < 600 ? 84 : 135;
          if (d < minD) {
            const f = (minD - d) * 0.003;
            n.vx += (dx / d) * f; n.vy += (dy / d) * f;
            m.vx -= (dx / d) * f; m.vy -= (dy / d) * f;
          }
        }
        n.vx *= 0.88; n.vy *= 0.88;
        n.x = clamp(n.x + n.vx, 42, W - 42);
        n.y = clamp(n.y + n.vy, 42, H - 64);
      }
    }

    function draw(t) {
      ctx.clearRect(0, 0, W, H);
      const data = getPaperData();
      const byId = Object.fromEntries(nodes.map(n => [n.id, n]));

      edges.forEach(([aId, bId, enLabel, zhLabel]) => {
        const a = byId[aId], b = byId[bId];
        if (!a || !b) return;
        const hot = hovered && (hovered.id === aId || hovered.id === bId);
        ctx.strokeStyle = hot ? 'rgba(180,218,255,0.68)' : 'rgba(140,170,230,0.22)';
        ctx.lineWidth = hot ? 1.6 : 1;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();

        const u = ((t * 0.00022 + (a.x + b.y) * 0.001) % 1);
        const px = a.x + (b.x - a.x) * u;
        const py = a.y + (b.y - a.y) * u;
        ctx.fillStyle = hot ? '#ffffff' : 'rgba(165,205,255,0.55)';
        ctx.beginPath();
        ctx.arc(px, py, hot ? 2.4 : 1.5, 0, Math.PI * 2);
        ctx.fill();

        if (hot || W >= 760) {
          const mx = (a.x + b.x) * 0.5, my = (a.y + b.y) * 0.5;
          ctx.font = '500 10px -apple-system, BlinkMacSystemFont, "SF Pro Text", "Helvetica Neue", sans-serif';
          ctx.fillStyle = hot ? 'rgba(235,245,255,0.92)' : 'rgba(165,186,225,0.5)';
          ctx.textAlign = 'center';
          ctx.fillText(lang === 'en' ? enLabel : zhLabel, mx, my - 6);
        }
      });

      nodes.forEach(n => {
        const p = data[n.id];
        const cl = clusters[n.cluster];
        const isHot = hovered === n || dragging === n;
        const r = n.r + (isHot ? 4 : 0);

        ctx.fillStyle = cl.glow;
        ctx.globalAlpha = isHot ? 0.5 : 0.22;
        ctx.beginPath();
        ctx.arc(n.x, n.y, r * 1.65, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;

        ctx.fillStyle = isHot ? 'rgba(18,26,48,0.96)' : (n.wip ? 'rgba(10,14,26,0.62)' : 'rgba(10,14,26,0.9)');
        ctx.strokeStyle = cl.col;
        ctx.lineWidth = isHot ? 2.2 : 1.3;
        if (n.wip) ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.arc(n.x, n.y, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        if (n.wip) ctx.setLineDash([]);

        ctx.font = '600 11px -apple-system, BlinkMacSystemFont, "SF Pro Text", "Helvetica Neue", sans-serif';
        ctx.fillStyle = cl.col;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(n.num, n.x, n.y);

        const maxLen = W < 600 ? 15 : 22;
        const shortTitle = p ? (p.title.length > maxLen ? p.title.slice(0, maxLen - 1) + '…' : p.title) : n.id;
        ctx.font = W < 600 ? '500 11px Georgia, serif' : '500 12px Georgia, serif';
        ctx.fillStyle = isHot ? '#ffffff' : 'rgba(225,235,255,0.88)';
        ctx.textBaseline = 'top';
        ctx.fillText(shortTitle, n.x, n.y + r + 7);
      });
    }

    const graphStill = () => !motionOn || html.classList.contains('reduced') || document.hidden || body.classList.contains('wt-open');
    function loop(t) {
      raf = 0;
      if (mode !== 'graph' || !visible || graphStill()) return;
      stepPhysics(t || 0);
      draw(t || 0);
      raf = requestAnimationFrame(loop);
    }
    function start() {
      if (mode !== 'graph' || !visible) return;
      if (graphStill()) { draw(performance.now()); return; }
      if (!raf) raf = requestAnimationFrame(loop);
    }
    syncResearchGraphMotion = () => {
      if (mode !== 'graph') return;
      if (graphStill()) {
        if (raf) { cancelAnimationFrame(raf); raf = 0; }
        draw(performance.now());
      } else if (visible) {
        start();
      }
    };
    window.addEventListener('archive:lang', () => {
      if (mode === 'graph') draw(performance.now());
    });

    function hitTest(x, y) {
      for (let i = nodes.length - 1; i >= 0; i--) {
        const n = nodes[i];
        const dx = x - n.x, dy = y - n.y;
        if (dx * dx + dy * dy <= (n.r + 10) * (n.r + 10)) return n;
      }
      return null;
    }

    let dragStartX = 0, dragStartY = 0;
    canvas.addEventListener('pointerdown', e => {
      const r = canvas.getBoundingClientRect();
      const x = e.clientX - r.left, y = e.clientY - r.top;
      const hit = hitTest(x, y);
      if (hit) {
        dragging = hit; dragMoved = false;
        dragStartX = x; dragStartY = y;
        canvas.classList.add('dragging');
        try { canvas.setPointerCapture && canvas.setPointerCapture(e.pointerId); } catch (_) {}
      }
    });
    canvas.addEventListener('pointermove', e => {
      const r = canvas.getBoundingClientRect();
      const x = e.clientX - r.left, y = e.clientY - r.top;
      if (dragging) {
        if (!dragMoved && Math.hypot(x - dragStartX, y - dragStartY) <= 5) return;
        dragging.x = clamp(x, 42, W - 42);
        dragging.y = clamp(y, 42, H - 56);
        dragging.vx = 0; dragging.vy = 0;
        dragMoved = true;
        return;
      }
      const hit = hitTest(x, y);
      if (hit !== hovered) {
        hovered = hit;
        canvas.classList.toggle('hovering', !!hit);
        showHoverCard(hit);
        if (hit) SFX.tick();
      }
    });
    const releaseDrag = () => {
      if (!dragging) return;
      const target = dragging;
      dragging = null;
      canvas.classList.remove('dragging');
      if (!dragMoved) {
        SFX.click();
        openPaper(target.id, null, null);
      }
    };
    canvas.addEventListener('pointerup', releaseDrag);
    canvas.addEventListener('pointercancel', releaseDrag);
    canvas.addEventListener('pointerleave', () => {
      if (!dragging) { hovered = null; canvas.classList.remove('hovering'); showHoverCard(null); }
    });

    setResearchView = next => {
      mode = next === 'graph' ? 'graph' : 'gallery';
      qsa('.view-btn', sw).forEach(b => {
        const on = b.dataset.view === mode;
        b.classList.toggle('active', on);
        b.setAttribute('aria-selected', String(on));
      });
      if (researchTrack) researchTrack.hidden = mode === 'graph';
      if (ctrl) ctrl.style.visibility = mode === 'graph' ? 'hidden' : '';
      if (progressEl) progressEl.hidden = mode === 'graph';
      wrap.hidden = mode !== 'graph';
      if (mode === 'graph') {
        clearAutoplay();
        visible = true;
        requestAnimationFrame(() => {
          build();
          draw(performance.now());
          start();
        });
      } else {
        resetAutoplay();
      }
    };

    qsa('.view-btn', sw).forEach(b => {
      b.addEventListener('click', () => {
        if (b.dataset.view === mode) return;
        SFX.click();
        setResearchView(b.dataset.view);
      });
    });

    if ('IntersectionObserver' in window) {
      new IntersectionObserver(entries => {
        entries.forEach(en => {
          if (mode === 'graph') {
            visible = en.isIntersecting;
            if (visible) start();
          }
        });
      }, { threshold: 0.02 }).observe(wrap);
    } else { visible = true; }
    window.addEventListener('resize', debounce(() => { if (mode === 'graph') { build(); draw(performance.now()); } }, 120), { passive: true });
  }

  /* ------------------------------------------------------------
     16. Pro Research Spotlight Command Palette (⌘K / Ctrl+K)
     ------------------------------------------------------------ */
  let openCommandPalette = () => {};
  let syncDockLang = () => {};
  let syncVersesLang = () => {};
  function initCommandPalette() {
    const overlay = qs('#cmdOverlay');
    const backdrop = qs('#cmdBackdrop');
    const dialog = qs('#cmdDialog');
    const floatTab = qs('#floatTab');
    const isMobileConsole = () => window.innerWidth <= 900 || window.matchMedia('(hover: none) and (pointer: coarse)').matches;
    const dockBar = qs('#dockBar');
    const dockModes = qs('#dockModes');
    const dockModePill = qs('#dockModePill');
    const dockResetPos = qs('#dockResetPos');
    const dockMinBtn = qs('#dockMinBtn');
    const paneConsole = qs('#cmdPaneConsole');
    const paneChat = qs('#cmdPaneChat');
    const input = qs('#cmdInput');
    const clearBtn = qs('#cmdClear');
    const tabsEl = qs('#cmdTabs');
    const list = qs('#cmdList');
    const preview = qs('#cmdPreview');
    const chatFeed = qs('#chatFeed');
    const chatInput = qs('#chatInput');
    const chatSend = qs('#chatSend');
    const chatClear = qs('#chatClear');
    const footStatus = qs('#cmdFootStatus');
    const footHints = qs('#cmdFootHints');
    const footCount = qs('#cmdFootCount');
    if (!overlay || !dialog || !input || !list || !preview) return;
    let dockMode = 'console';
    let lastChatPaperId = null;
    let chatInitialized = false;

    const SCOPES = ['all', 'papers', 'systems', 'ideas', 'sectors', 'commands'];
    let scope = 'all', allItems = [], items = [], activeIdx = 0, toastTimer = 0;

    function hlText(text, q) {
      const raw = String(text == null ? '' : text);
      if (!q) return escHtml(raw);
      const escapedQ = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const re = new RegExp(escapedQ, 'ig');
      let out = '', last = 0, m;
      while ((m = re.exec(raw)) !== null) {
        if (!m[0].length) { re.lastIndex++; continue; }
        out += escHtml(raw.slice(last, m.index)) + '<mark>' + escHtml(m[0]) + '</mark>';
        last = m.index + m[0].length;
      }
      return out + escHtml(raw.slice(last));
    }
    function flashToast(msg) {
      if (!footStatus) return;
      clearTimeout(toastTimer);
      footStatus.classList.add('cmd-toast');
      footStatus.textContent = msg;
      toastTimer = setTimeout(() => {
        footStatus.classList.remove('cmd-toast');
        footStatus.textContent = `${lastTelemetrySector} · ${lastTelemetryPct}`;
      }, 1900);
    }

    function buildItems() {
      const zh = typeof PAPER_DATA_ZH !== 'undefined' ? PAPER_DATA_ZH : getPaperData();
      const en = typeof PAPER_DATA_EN !== 'undefined' ? PAPER_DATA_EN : getPaperData();
      const out = [];

      // 1. Papers (6)
      PAPER_ORDER.forEach(id => {
        const pz = zh[id], pe = en[id];
        const p = lang === 'en' ? pe : pz;
        if (!p) return;
        const kw = [
          id, p.num,
          pz && pz.title, pz && pz.subtitle, pz && pz.kicker, pz && pz.status, ...(pz && pz.tags || []),
          pe && pe.title, pe && pe.subtitle, pe && pe.kicker, pe && pe.status, ...(pe && pe.tags || []),
          ...(p.metrics || []).map(m => m[0] + ' ' + m[1])
        ].join(' ').toLowerCase();
        out.push({
          scope: 'papers',
          group: lang === 'en' ? 'PAPERS · 06' : '研究论文 / PAPERS',
          ico: p.num,
          title: p.title,
          sub: p.subtitle,
          tag: 'PAPER',
          kw,
          paperId: id,
          paper: p,
          run: () => { closeCmd(); openPaper(id, null, null); }
        });
      });

      // 2. Systems (live from DOM so language always matches)
      const sysMap = getSystemData();
      qsa('#systems .sys').forEach((card, i) => {
        const sysId = card.dataset.sys || ('s' + (i + 1));
        const sysMeta = sysMap[sysId] || {};
        const titleEl = qs('.sys-title', card);
        const catEl = qs('.sys-cat', card);
        const descEl = qs('.sys-body p', card);
        const imgEl = qs('.sys-media img', card);
        const tags = qsa('.sys-tags li', card).map(li => li.textContent.trim());
        const title = titleEl ? titleEl.textContent.trim() : `System ${i + 1}`;
        const cat = catEl ? catEl.textContent.trim() : 'SYSTEM';
        const desc = descEl ? descEl.textContent.trim() : '';
        out.push({
          scope: 'systems',
          group: lang === 'en' ? `SYSTEMS · ${String(totalSys).padStart(2, '0')}` : '工程系统 / SYSTEMS',
          ico: 'S' + (i + 1),
          title,
          sub: cat,
          tag: 'SYS',
          kw: [title, cat, desc, ...tags, sysMeta.repo || '', 'system demo github 工程 系统 仓库'].join(' ').toLowerCase(),
          sys: {
            id: sysId,
            idx: i,
            title,
            cat,
            desc,
            img: imgEl ? imgEl.getAttribute('src') : '',
            tags,
            repo: sysMeta.repo || 'https://github.com/fojian666',
            repoLabel: sysMeta.repoLabel || 'GITHUB ↗'
          },
          run: () => {
            closeCmd();
            openSystem(sysId, null, null);
          },
          jump: () => {
            closeCmd();
            smoothJumpTo('#systems');
            setTimeout(() => goToSys(i, { duration: 640 }), 220);
          }
        });
      });

      // 3. Ideas (4, live from DOM)
      qsa('#ideas .idea').forEach((card, i) => {
        const ideaId = card.dataset.idea || ('i' + (i + 1));
        const idEl = qs('.idea-top span:first-child', card);
        const stateEl = qs('.idea-state', card);
        const titleEl = qs('h3', card);
        const descEl = qs('p', card);
        const nextEl = qs('.idea-meta span:last-child', card);
        const code = idEl ? idEl.textContent.trim() : `I-0${i + 1}`;
        const state = stateEl ? stateEl.textContent.trim() : '';
        const title = titleEl ? titleEl.textContent.trim() : code;
        const desc = descEl ? descEl.textContent.trim() : '';
        const next = nextEl ? nextEl.textContent.trim() : '';
        out.push({
          scope: 'ideas',
          group: lang === 'en' ? 'OPEN IDEAS · 04' : '开放想法 / IDEAS',
          ico: code.replace('I-', 'I'),
          title,
          sub: `${code} · ${state}`,
          tag: 'IDEA',
          kw: [ideaId, code, state, title, desc, next, 'idea 想法 全息 思考档案'].join(' ').toLowerCase(),
          idea: { id: ideaId, code, state, title, desc, next },
          run: () => {
            closeCmd();
            openIdea(ideaId, null, null);
          },
          jump: () => {
            closeCmd();
            smoothJumpTo('#ideas');
          }
        });
      });

      // 3.5 Campus Landmarks (6, live from archive-data)
      const lmData = getLandmarkData();
      LANDMARK_ORDER.forEach((lid, i) => {
        const b = lmData[lid];
        if (!b) return;
        const num = String(i + 1).padStart(2, '0');
        out.push({
          scope: 'all',
          group: lang === 'en' ? 'CAMPUS LANDMARKS · 06' : '仙林地标 / LANDMARKS',
          ico: 'L' + (i + 1),
          title: b.title || lid,
          sub: `${num} · ${b.subtitle || b.tag || 'NJUPT Xianlin'}`,
          tag: 'LANDMARK',
          kw: [lid, num, b.title, b.subtitle, b.tag, b.summary, 'landmark campus njupt xianlin 地标 仙林 南邮 校园'].filter(Boolean).join(' ').toLowerCase(),
          run: () => {
            closeCmd();
            showDossierPlate(lid);
            openLandmark(lid, null, null);
          }
        });
      });

      // 3.6 Interactive Method Labs (4)
      const labSpecs = [
        ['01', '规划师防线 · 批文引导 × 生态红线', 'Permit Defense · Permits vs. Redline', 'permit redline ca 规划 批文 红线 沙盘 lab'],
        ['02', '盲区抓放工坊 · 遮挡战争迷雾 × 桌面推挤', 'Blind-Zone Push · Occlusion Fog & Tabletop Physics', 'occlusion push robotics 盲区 推挤 机器人 沙盘 lab'],
        ['03', '子空间狙击手 · 极坐标正交擦除', 'Subspace Sniper · Polar Orthogonal Erasure', 'subspace erasure diffusion 擦除 子空间 狙击 lab'],
        ['04', 'AI 测谎法庭 · 拆穿翻车的情感报告', 'AI Lie Court · Catch Flawed Emotion Reports', 'emotion valence protocol court 测谎 法庭 情绪 lab']
      ];
      labSpecs.forEach(([num, zhT, enT, kw], idx) => {
        out.push({
          scope: 'all',
          group: lang === 'en' ? 'INTERACTIVE LABS · 04' : '互动实验室 / METHOD LABS',
          ico: 'M' + (idx + 1),
          title: lang === 'en' ? enT : zhT,
          sub: lang === 'en' ? `Method Lab ${num} · Interactive Simulation` : `方法实验室 ${num} · 交互式微模拟`,
          tag: 'LAB',
          kw: `${num} ${zhT} ${enT} ${kw} method lab 实验 互动 模拟`.toLowerCase(),
          run: () => {
            closeCmd();
            openMethodLab(idx, null, null);
          }
        });
      });

      // 4. Sectors (6)
      const sectors = [
        ['#top', '00', 'Hero / Index', 'PAPER DESK', '返回顶部、粒子场与论文索引', 'Back to top, particle field & paper index', 'top hero home 顶部 首页'],
        ['#research', '01', 'Research', 'LIQUID CHROME', '七篇论文画廊与交互式知识图谱', 'Seven working papers gallery & interactive knowledge graph', 'research papers 论文 研究 液态铬'],
        ['#systems', '02', 'Systems', 'CONSTELLATION', '四个工程系统与交互星图', 'Four engineering systems & interactive starfield', 'systems 工程 系统 星图'],
        ['#ideas', '03', 'Ideas', 'HOLO CARD', '四条开放研究直觉与全息卡片', 'Four open research intuitions & holographic cards', 'ideas 想法 全息'],
        ['#methods', '04', 'Methods', 'CYBERPUNK', '方法论、能力边界与示波遥测', 'Methods, scope boundaries & oscilloscope telemetry', 'methods 方法 赛博 原则'],
        ['#about', '05', 'About & Contact', 'VAPORWAVE', '个人简介、更新日志与学术邮箱', 'Biography, changelog & academic email', 'about contact github gitee 关于 联系']
      ];
      sectors.forEach(([sel, num, name, theme, descZh, descEn, kw]) => {
        const desc = lang === 'en' ? descEn : descZh;
        out.push({
          scope: 'sectors',
          group: lang === 'en' ? 'SECTORS · 06' : '板块导航 / SECTORS',
          ico: num,
          title: `${num} · ${name}`,
          sub: desc,
          tag: theme.split(' ')[0],
          kw: `${num} ${name} ${theme} ${descZh} ${descEn} ${kw}`.toLowerCase(),
          sector: { num, name, theme, desc },
          run: () => {
            closeCmd();
            smoothJumpTo(sel);
          }
        });
      });

      // 5. Rich Workstation Commands (8)
      const cmds = [
        {
          ico: '文',
          title: lang === 'en' ? 'Switch Language → 中文' : '切换界面语言 → English',
          sub: lang === 'en' ? 'Live matrix-decode switch to Chinese' : '全站实时解码切换至英文版',
          tag: 'LANG',
          kw: 'language lang zh en 中英 语言 切换 decode',
          run: () => { closeCmd(); applyLanguage(lang === 'en' ? 'zh' : 'en'); }
        },
        {
          ico: '◈',
          title: lang === 'en' ? 'Toggle Research Knowledge Graph' : '切换研究脉络知识图谱视图',
          sub: 'Gallery ↔ Interactive Force-Directed Graph',
          tag: 'GRAPH',
          kw: 'graph gallery knowledge map 图谱 画廊 脉络 节点',
          run: () => {
            closeCmd();
            const wrap = qs('#researchGraphWrap');
            setResearchView(wrap && wrap.hidden ? 'graph' : 'gallery');
            smoothJumpTo('#research');
          }
        },
        {
          ico: '♪',
          title: SFX.isOn()
            ? (lang === 'en' ? 'Mute Tactile UI Audio (SFX OFF)' : '关闭触觉合成音效 (SFX OFF)')
            : (lang === 'en' ? 'Enable Tactile UI Audio (SFX ON)' : '开启触觉合成音效 (SFX ON)'),
          sub: 'Web Audio synthesized ticks, clicks & sweeps',
          tag: SFX.isOn() ? 'ON' : 'OFF',
          kw: 'sound audio sfx mute 音效 声音 静音',
          run: () => {
            SFX.toggle();
            allItems = buildItems();
            render(input.value, activeIdx, { animate: false, instantPill: true });
            flashToast(SFX.isOn() ? 'SFX ENABLED ✓' : 'SFX MUTED ✓');
          }
        },
        {
          ico: '◎',
          title: motionOn
            ? (lang === 'en' ? 'Reduce Motion (MOTION OFF)' : '切换低动效节能模式 (MOTION OFF)')
            : (lang === 'en' ? 'Enable Full Motion (MOTION ON)' : '开启完整视觉动效 (MOTION ON)'),
          sub: 'Toggle ambient canvases, cursor & transitions',
          tag: motionOn ? 'ON' : 'OFF',
          kw: 'motion animation reduced 动效 动画 省电',
          run: () => {
            const mt = qs('#motionToggle');
            if (mt) mt.click();
            allItems = buildItems();
            render(input.value, activeIdx, { animate: false, instantPill: true });
            flashToast(motionOn ? 'MOTION ON ✓' : 'MOTION OFF ✓');
          }
        },
        {
          ico: '❝',
          title: lang === 'en' ? 'Copy All 7 BibTeX Entries' : '一键打包复制全部 7 篇论文 BibTeX',
          sub: 'ParcelBridge-CA · Verso · AnisoShift · CentraGate · UNMUTE · Relief · CrossProbe',
          tag: 'BIB×7',
          kw: 'bibtex cite citation all copy 引用 打包 复制 全部',
          run: () => {
            const bundle = PAPER_ORDER.map(id => buildBibTeX(id)).filter(Boolean).join('\n\n');
            copyTextSafe(bundle).then(() => {
              SFX.click();
              flashToast(lang === 'en' ? 'COPIED ALL 7 BIBTEX ✓' : '已复制全部 7 篇 BIBTEX ✓');
            });
          }
        },
        {
          ico: '✦',
          title: lang === 'en' ? 'Open a Random Paper' : '随机打开一篇论文',
          sub: lang === 'en' ? 'Jump straight into a random paper' : '从 7 篇研究工作里随机抽取一篇打开详情',
          tag: 'RAND',
          kw: 'random discover lucky 随机 探索 漫游',
          run: () => {
            const id = PAPER_ORDER[Math.floor(Math.random() * PAPER_ORDER.length)];
            closeCmd();
            openPaper(id, null, null);
          }
        },
        {
          ico: '@',
          title: lang === 'en' ? 'Copy Academic Email' : '复制学术邮箱 (NJUPT)',
          sub: 'B24042616@njupt.edu.cn',
          tag: 'COPY',
          kw: 'email mail contact njupt 复制 邮箱 联系',
          run: () => {
            copyTextSafe('B24042616@njupt.edu.cn').then(() => {
              SFX.click();
              flashToast('COPIED B24042616@njupt.edu.cn ✓');
            });
          }
        },
        {
          ico: '↗',
          title: lang === 'en' ? 'Copy GitHub Profile URL' : '复制 GitHub 主页链接',
          sub: 'https://github.com/fojian666',
          tag: 'COPY',
          kw: 'copy github url link code 复制 链接 代码',
          run: () => {
            copyTextSafe('https://github.com/fojian666').then(() => {
              SFX.click();
              flashToast('COPIED GITHUB URL ✓');
            });
          }
        },
        {
          ico: '⚿',
          title: lang === 'en' ? 'Lock Archive Session' : '锁定站点会话 (LOCK SITE)',
          sub: lang === 'en' ? 'Sign out & return to KeyGate' : '退出当前访问会话并返回密钥门禁',
          tag: 'LOCK',
          kw: 'lock logout exit signout 锁定 退出 登出',
          run: () => { closeCmd(); window.location.href = '/logout'; }
        }
      ];
      cmds.forEach(c => out.push({
        scope: 'commands',
        group: lang === 'en' ? 'COMMANDS' : '快捷指令 / COMMANDS',
        ...c
      }));

      return out;
    }

    let tabPillEl = null;
    let listRailEl = null;

    function ensureTabsDOM() {
      if (!tabsEl) return;
      if (qs('.cmd-tab-pill', tabsEl) && qsa('.cmd-tab', tabsEl).length === SCOPES.length) {
        tabPillEl = qs('.cmd-tab-pill', tabsEl);
        return;
      }
      tabsEl.innerHTML = '<span class="cmd-tab-pill" aria-hidden="true"></span>' + SCOPES.map(sc =>
        `<button type="button" class="cmd-tab" data-scope="${sc}" role="tab" aria-selected="false"><span></span><b>0</b></button>`
      ).join('');
      tabPillEl = qs('.cmd-tab-pill', tabsEl);
      qsa('.cmd-tab', tabsEl).forEach(btn => {
        btn.addEventListener('click', () => {
          if (scope === btn.dataset.scope) { if (!isMobileConsole()) input.focus(); return; }
          scope = btn.dataset.scope;
          SFX.tick();
          render(input.value, 0, { animate: true, instantPill: false });
          if (!isMobileConsole()) input.focus();
        });
      });
    }

    function syncTabPill(instant = false) {
      if (!tabsEl || !tabPillEl) return;
      const activeBtn = qs(`.cmd-tab[data-scope="${scope}"]`, tabsEl);
      if (!activeBtn) { tabPillEl.style.opacity = '0'; return; }
      if (instant || !motionOn) tabPillEl.classList.add('no-trans');
      tabPillEl.style.width = `${activeBtn.offsetWidth}px`;
      tabPillEl.style.height = `${activeBtn.offsetHeight}px`;
      tabPillEl.style.transform = `translate3d(${activeBtn.offsetLeft}px, ${activeBtn.offsetTop}px, 0)`;
      tabPillEl.style.opacity = '1';
      if (instant || !motionOn) {
        void tabPillEl.offsetWidth;
        tabPillEl.classList.remove('no-trans');
      }
      if (tabsEl.scrollWidth > tabsEl.clientWidth + 2) {
        activeBtn.scrollIntoView({ behavior: instant || !motionOn ? 'auto' : 'smooth', block: 'nearest', inline: 'nearest' });
      }
    }

    function syncListRail(instant = false) {
      if (!listRailEl) return;
      const activeEl = qs(`.cmd-item[data-cmd-idx="${activeIdx}"]`, list);
      if (!activeEl) { listRailEl.style.opacity = '0'; return; }
      if (instant || !motionOn) listRailEl.classList.add('no-trans');
      listRailEl.style.height = `${activeEl.offsetHeight}px`;
      listRailEl.style.transform = `translate3d(0, ${activeEl.offsetTop}px, 0)`;
      listRailEl.style.opacity = '1';
      if (instant || !motionOn) {
        void listRailEl.offsetWidth;
        listRailEl.classList.remove('no-trans');
      }
    }

    function renderTabs(q, instantPill = false) {
      if (!tabsEl) return;
      ensureTabsDOM();
      const labels = lang === 'en'
        ? { all: 'ALL', papers: 'PAPERS', systems: 'SYSTEMS', ideas: 'IDEAS', sectors: 'SECTORS', commands: 'COMMANDS' }
        : { all: '全部', papers: '论文', systems: '系统', ideas: '想法', sectors: '板块', commands: '指令' };
      const matched = q ? allItems.filter(it => it.kw.includes(q) || it.title.toLowerCase().includes(q) || it.sub.toLowerCase().includes(q)) : allItems;
      qsa('.cmd-tab', tabsEl).forEach(btn => {
        const sc = btn.dataset.scope;
        const cnt = sc === 'all' ? matched.length : matched.filter(it => it.scope === sc).length;
        const isActive = scope === sc;
        btn.classList.toggle('active', isActive);
        btn.setAttribute('aria-selected', String(isActive));
        const labelSpan = qs('span', btn);
        const countB = qs('b', btn);
        if (labelSpan) labelSpan.textContent = labels[sc] || sc;
        if (countB) countB.textContent = String(cnt);
      });
      syncTabPill(instantPill);
    }

    function renderPreview(it) {
      if (!it) {
        preview.innerHTML = `<div class="cp-eyebrow mono"><span>WORKSTATION</span><span class="cp-pill">${lastTelemetrySector}</span></div>
          <p class="cp-desc">${lang === 'en' ? 'Type any paper name, metric, method keyword, or command.' : '输入论文标题、关键词、指标或指令名称即可实时检索。'}</p>`;
        return;
      }
      if (it.paper) {
        const p = it.paper;
        const mHtml = (p.metrics || []).slice(0, 2).map(([v, l]) =>
          `<div class="cp-metric"><b>${escHtml(v)}</b><span>${escHtml(l)}</span></div>`
        ).join('');
        const tHtml = (p.tags || []).slice(0, 4).map(t => `<span>${escHtml(t)}</span>`).join('');
        preview.innerHTML = `
          <div class="cp-eyebrow mono"><span>${escHtml(p.num)} · ${escHtml(p.kicker)}</span><span class="cp-pill">${escHtml(p.status)}</span></div>
          <div class="cp-fig"><img src="${escHtml(p.img)}" alt="${escHtml(p.title)}"></div>
          <h4 class="cp-title">${escHtml(p.title)}</h4>
          <p class="cp-sub">${escHtml(p.subtitle)}</p>
          <div class="cp-metrics">${mHtml}</div>
          <div class="cp-tags">${tHtml}</div>
          <div class="cp-actions">
            <button type="button" class="cp-btn primary" data-cp-act="open">${lang === 'en' ? 'OPEN PAPER ↵' : '打开详情 ↵'}</button>
            ${p.pdf ? `<a class="cp-btn" href="${escHtml(p.pdf)}" target="_blank" rel="noopener">PDF ↗</a>` : ''}
            <button type="button" class="cp-btn" data-cp-act="bib">${lang === 'en' ? 'COPY BIBTEX' : '复制 BIBTEX'}</button>
            <button type="button" class="cp-btn" data-cp-act="graph">${lang === 'en' ? 'GRAPH VIEW' : '图谱视图'}</button>
          </div>`;
        const openBtn = qs('[data-cp-act="open"]', preview);
        const bibBtn = qs('[data-cp-act="bib"]', preview);
        const graphBtn = qs('[data-cp-act="graph"]', preview);
        if (openBtn) openBtn.addEventListener('click', () => { SFX.click(); it.run(); });
        if (bibBtn) bibBtn.addEventListener('click', () => {
          copyTextSafe(buildBibTeX(it.paperId)).then(() => {
            SFX.click();
            bibBtn.textContent = lang === 'en' ? 'COPIED ✓' : '已复制 ✓';
            flashToast(`COPIED ${p.title} BIBTEX ✓`);
          });
        });
        if (graphBtn) graphBtn.addEventListener('click', () => {
          SFX.click();
          closeCmd();
          setResearchView('graph');
          smoothJumpTo('#research');
        });
        return;
      }
      if (it.sys) {
        const s = it.sys;
        const tHtml = s.tags.map(t => `<span>#${escHtml(t)}</span>`).join('');
        preview.innerHTML = `
          <div class="cp-eyebrow mono"><span>SYSTEM ARTIFACT</span><span class="cp-pill">${escHtml(it.ico)}</span></div>
          ${s.img ? `<div class="cp-fig is-cover"><img src="${escHtml(s.img)}" alt="${escHtml(s.title)}"></div>` : ''}
          <h4 class="cp-title">${escHtml(s.title)}</h4>
          <p class="cp-sub cp-sys-cat mono">${escHtml(s.cat)}</p>
          <p class="cp-desc">${escHtml(s.desc)}</p>
          <div class="cp-tags">${tHtml}</div>
          <div class="cp-actions">
            <button type="button" class="cp-btn primary" data-cp-act="run">${lang === 'en' ? 'OPEN SYSTEM ↵' : '打开系统详情 ↵'}</button>
            ${s.repo ? `<a class="cp-btn" href="${escHtml(s.repo)}" target="_blank" rel="noopener">GITHUB ↗</a>` : ''}
            <button type="button" class="cp-btn" data-cp-act="jump">${lang === 'en' ? 'JUMP TO SECTION' : '跳转到板块'}</button>
          </div>`;
        const btn = qs('[data-cp-act="run"]', preview);
        if (btn) btn.addEventListener('click', () => { SFX.click(); it.run(); });
        const jbtn = qs('[data-cp-act="jump"]', preview);
        if (jbtn && it.jump) jbtn.addEventListener('click', () => { SFX.click(); it.jump(); });
        return;
      }
      if (it.idea) {
        const id = it.idea;
        preview.innerHTML = `
          <div class="cp-eyebrow mono"><span>OPEN RESEARCH IDEA · ${escHtml(id.code)}</span><span class="cp-pill">${escHtml(id.state)}</span></div>
          <h4 class="cp-title">${escHtml(id.title)}</h4>
          <p class="cp-desc">${escHtml(id.desc)}</p>
          <div class="cp-stat mono"><span>NEXT MILESTONE</span><b>${escHtml(id.next)}</b></div>
          <div class="cp-actions">
            <button type="button" class="cp-btn primary" data-cp-act="run">${lang === 'en' ? 'OPEN MEMO ↵' : '打开思考档案 ↵'}</button>
            <button type="button" class="cp-btn" data-cp-act="jump">${lang === 'en' ? 'JUMP TO CARD' : '定位到卡片'}</button>
          </div>`;
        const btn = qs('[data-cp-act="run"]', preview);
        if (btn) btn.addEventListener('click', () => { SFX.click(); it.run(); });
        const jbtn = qs('[data-cp-act="jump"]', preview);
        if (jbtn && it.jump) jbtn.addEventListener('click', () => { SFX.click(); it.jump(); });
        return;
      }
      const wrap = qs('#researchGraphWrap');
      const viewLabel = wrap && !wrap.hidden ? 'GRAPH' : 'GALLERY';
      preview.innerHTML = `
        <div class="cp-eyebrow mono"><span>${escHtml(it.sector ? 'SECTOR JUMP' : 'WORKSTATION ACTION')}</span><span class="cp-pill">${escHtml(it.tag)}</span></div>
        <h4 class="cp-title">${escHtml(it.title)}</h4>
        <p class="cp-desc">${escHtml(it.sub)}</p>
        <div class="cp-status-grid mono">
          <div class="cp-stat"><span>SECTOR</span><b>${escHtml(lastTelemetrySector)}</b></div>
          <div class="cp-stat"><span>DEPTH</span><b>${escHtml(lastTelemetryPct)}</b></div>
          <div class="cp-stat"><span>AUDIO / MOTION</span><b>${SFX.isOn() ? 'SFX ON' : 'SFX OFF'} · ${motionOn ? 'FULL' : 'CALM'}</b></div>
          <div class="cp-stat"><span>LANG / VIEW</span><b>${lang.toUpperCase()} · ${viewLabel}</b></div>
        </div>
        <div class="cp-actions">
          <button type="button" class="cp-btn primary" data-cp-act="run">${lang === 'en' ? 'EXECUTE ↵' : '立即执行 ↵'}</button>
        </div>`;
      const btn = qs('[data-cp-act="run"]', preview);
      if (btn) btn.addEventListener('click', () => { SFX.click(); it.run(); });
    }

    function render(query, keepIdx, opts = {}) {
      const { animate = false, instantPill = false } = opts;
      const q = (query || '').trim().toLowerCase();
      if (clearBtn) clearBtn.classList.toggle('show', !!q);
      renderTabs(q, instantPill);
      const scoped = scope === 'all' ? allItems : allItems.filter(it => it.scope === scope);
      items = q ? scoped.filter(it => it.kw.includes(q) || it.title.toLowerCase().includes(q) || it.sub.toLowerCase().includes(q)) : scoped;
      activeIdx = typeof keepIdx === 'number' && items.length ? clamp(keepIdx, 0, items.length - 1) : 0;
      if (footCount) footCount.textContent = `${items.length} / ${allItems.length}`;
      if (footStatus && !footStatus.classList.contains('cmd-toast')) {
        footStatus.textContent = `${lastTelemetrySector} · ${lastTelemetryPct}`;
      }
      if (!items.length) {
        listRailEl = null;
        list.scrollTop = 0;
        const rawQ = (query || '').trim();
        list.innerHTML = `<div class="cmd-empty"><div>${lang === 'en' ? 'No matching archive entries.' : '未找到匹配的论文、系统或指令。'}</div>${rawQ ? `<button type="button" class="cmd-empty-ask mono" id="cmdAskBotBtn">${lang === 'en' ? `Ask Assistant "${escHtml(rawQ)}" →` : `问对话助手「${escHtml(rawQ)}」→`}</button>` : ''}</div>`;
        const askBtn = qs('#cmdAskBotBtn', list);
        if (askBtn) askBtn.addEventListener('click', () => { SFX.click(); setDockMode('chat', false); submitChatQuery(rawQ); });
        renderPreview(null);
        return;
      }
      let htmlOut = '<span class="cmd-list-rail" id="cmdListRail" aria-hidden="true"></span>', lastGroup = '';
      const doAnim = animate && motionOn;
      items.forEach((it, i) => {
        if (it.group !== lastGroup) {
          htmlOut += `<div class="cmd-group">${escHtml(it.group)}</div>`;
          lastGroup = it.group;
        }
        const staggerStyle = doAnim ? ` style="--stagger:${Math.min(i, 10) * 18}ms"` : '';
        htmlOut += `<button type="button" class="cmd-item${i === activeIdx ? ' active' : ''}${doAnim ? ' cmd-item-enter' : ''}" data-cmd-idx="${i}" role="option" aria-selected="${i === activeIdx}"${staggerStyle}>
          <span class="cmd-item-ico">${escHtml(it.ico)}</span>
          <span class="cmd-item-main"><span class="cmd-item-title">${hlText(it.title, q)}</span><span class="cmd-item-sub">${hlText(it.sub, q)}</span></span>
          <span class="cmd-item-tag">${escHtml(it.tag)}</span>
        </button>`;
      });
      list.innerHTML = htmlOut;
      if (activeIdx === 0) list.scrollTop = 0;
      listRailEl = qs('#cmdListRail', list);
      qsa('.cmd-item', list).forEach(el => {
        el.addEventListener('click', () => runItem(Number(el.dataset.cmdIdx)));
        el.addEventListener('pointerenter', () => setActive(Number(el.dataset.cmdIdx), false));
      });
      syncListRail(true);
      renderPreview(items[activeIdx]);
    }

    function setActive(i, scrollInto = true) {
      if (!items.length) return;
      const nextIdx = (i + items.length) % items.length;
      if (nextIdx === activeIdx) {
        syncListRail(false);
        return;
      }
      activeIdx = nextIdx;
      qsa('.cmd-item', list).forEach((el, idx) => {
        const on = idx === activeIdx;
        el.classList.toggle('active', on);
        el.setAttribute('aria-selected', String(on));
        if (on && scrollInto) el.scrollIntoView({ block: 'nearest' });
      });
      syncListRail(false);
      renderPreview(items[activeIdx]);
    }

    function runItem(i) {
      const it = items[i];
      if (!it) return;
      SFX.click();
      it.run();
    }

    /* --- Draggable Floating Behavior (collapsed tab & expanded window) --- */
    function makeDraggable(handleEl, targetEl, storageKey, opts = {}) {
      if (!handleEl || !targetEl) return { clampPos: () => {}, resetPos: () => {} };
      const minTop = opts.minTop || 12;
      const pad = opts.pad || 12;
      const ignoreSel = opts.ignoreSel || 'button, input, textarea, a';
      let moved = false;

      function clearDocked() {
        targetEl.classList.remove('is-docked-left', 'is-docked-right');
      }

      function applyPos(left, top, dockSide = null) {
        const rect = targetEl.getBoundingClientRect();
        const w = rect.width || targetEl.offsetWidth || 200;
        const h = rect.height || targetEl.offsetHeight || 44;
        const maxL = Math.max(pad, window.innerWidth - w - pad);
        const maxT = Math.max(minTop, window.innerHeight - h - pad);
        const ct = clamp(Math.round(top), minTop, maxT);
        clearDocked();
        if (opts.edgeSnap && dockSide === 'left') {
          targetEl.style.left = '0px';
          targetEl.style.right = 'auto';
          targetEl.style.top = ct + 'px';
          targetEl.style.bottom = 'auto';
          targetEl.classList.add('is-docked-left');
          return { left: 0, top: ct, dock: 'left' };
        }
        if (opts.edgeSnap && dockSide === 'right') {
          targetEl.style.left = 'auto';
          targetEl.style.right = '0px';
          targetEl.style.top = ct + 'px';
          targetEl.style.bottom = 'auto';
          targetEl.classList.add('is-docked-right');
          return { left: window.innerWidth - w, top: ct, dock: 'right' };
        }
        const cl = clamp(Math.round(left), pad, maxL);
        targetEl.style.left = cl + 'px';
        targetEl.style.top = ct + 'px';
        targetEl.style.right = 'auto';
        targetEl.style.bottom = 'auto';
        return { left: cl, top: ct, dock: null };
      }

      function loadSaved() {
        if (!storageKey || (opts.disableOnMobile && isMobileConsole())) return;
        try {
          const raw = localStorage.getItem(storageKey);
          if (!raw) return;
          const pos = JSON.parse(raw);
          if (pos && typeof pos === 'object' && Number.isFinite(pos.top)) {
            applyPos(Number.isFinite(pos.left) ? pos.left : 0, pos.top, (pos.dock === 'left' || pos.dock === 'right') ? pos.dock : null);
          }
        } catch (_) {}
      }

      function clampPos() {
        if (opts.disableOnMobile && isMobileConsole()) {
          clearDocked();
          targetEl.style.left = '';
          targetEl.style.top = '';
          targetEl.style.right = '';
          targetEl.style.bottom = '';
          return;
        }
        const isLeft = targetEl.classList.contains('is-docked-left');
        const isRight = targetEl.classList.contains('is-docked-right');
        if (!isLeft && !isRight && (!targetEl.style.left || targetEl.style.left === 'auto')) return;
        const r = targetEl.getBoundingClientRect();
        applyPos(r.left, r.top, isLeft ? 'left' : (isRight ? 'right' : null));
      }

      function resetPos() {
        clearDocked();
        targetEl.style.left = '';
        targetEl.style.top = '';
        targetEl.style.right = '';
        targetEl.style.bottom = '';
        targetEl.style.removeProperty('--drag-tilt');
        if (storageKey) {
          try { localStorage.removeItem(storageKey); } catch (_) {}
        }
      }

      let dragging = false, pointerId = null, startX = 0, startY = 0, origL = 0, origT = 0, lastX = 0;
      handleEl.addEventListener('pointerdown', e => {
        if (e.button !== 0 && e.pointerType === 'mouse') return;
        if (ignoreSel && e.target.closest && e.target.closest(ignoreSel)) return;
        if (opts.disableOnMobile && isMobileConsole()) {
          if (opts.onClick) {
            dragging = true;
            moved = false;
            pointerId = e.pointerId;
          }
          return;
        }
        const r = targetEl.getBoundingClientRect();
        dragging = true;
        moved = false;
        pointerId = e.pointerId;
        startX = lastX = e.clientX;
        startY = e.clientY;
        origL = r.left;
        origT = r.top;
        try { handleEl.setPointerCapture(pointerId); } catch (_) {}
      });
      handleEl.addEventListener('pointermove', e => {
        if (!dragging || e.pointerId !== pointerId) return;
        if (opts.disableOnMobile && isMobileConsole()) return;
        const dx = e.clientX - startX;
        const dy = e.clientY - startY;
        const vx = e.clientX - lastX;
        lastX = e.clientX;
        if (!moved && Math.hypot(dx, dy) > 5) {
          moved = true;
          clearDocked();
          targetEl.classList.add('is-dragging');
        }
        if (moved) {
          if (opts.tilt && motionOn) {
            targetEl.style.setProperty('--drag-tilt', clamp(vx * 0.32, -5.5, 5.5).toFixed(2) + 'deg');
          }
          applyPos(origL + dx, origT + dy);
        }
      });
      function endDrag(e) {
        if (!dragging || (pointerId !== null && e.pointerId !== pointerId)) return;
        dragging = false;
        try { handleEl.releasePointerCapture(pointerId); } catch (_) {}
        pointerId = null;
        targetEl.classList.remove('is-dragging');
        targetEl.style.removeProperty('--drag-tilt');
        if (moved) {
          const r = targetEl.getBoundingClientRect();
          let dockSide = null;
          if (opts.edgeSnap) {
            if (r.left <= 36) dockSide = 'left';
            else if (window.innerWidth - r.right <= 36) dockSide = 'right';
          }
          const saved = applyPos(r.left, r.top, dockSide);
          if (storageKey) {
            try { localStorage.setItem(storageKey, JSON.stringify(saved)); } catch (_) {}
          }
          if (opts.onDragEnd) opts.onDragEnd();
        } else if (opts.onClick) {
          opts.onClick(e);
        }
      }
      handleEl.addEventListener('pointerup', endDrag);
      handleEl.addEventListener('pointercancel', endDrag);
      loadSaved();
      return { clampPos, resetPos };
    }

    try { localStorage.removeItem('archive-float-tab-pos'); } catch (_) {}
    const tabDrag = makeDraggable(floatTab, floatTab, null, {
      minTop: 12,
      pad: 12,
      ignoreSel: '.float-quick-btn',
      tilt: true,
      edgeSnap: true,
      disableOnMobile: true,
      onClick: () => openCmd()
    });
    const dockDrag = makeDraggable(dockBar, dialog, 'archive-dock-pos', {
      minTop: 72,
      pad: 12,
      disableOnMobile: true,
      ignoreSel: 'button, input, textarea, a, .dock-modes'
    });

    // Quick-launch buttons inside hover-expanded floating pill
    qsa('.float-quick-btn', floatTab).forEach(btn => {
      btn.addEventListener('click', e => {
        e.stopPropagation();
        SFX.click();
        openCmd(btn.dataset.quickMode || 'console');
      });
    });

    // Cursor-reactive surface spotlight inside expanded glass window
    dialog.addEventListener('pointermove', e => {
      if (!motionOn) return;
      const r = dialog.getBoundingClientRect();
      dialog.style.setProperty('--mx', Math.round(e.clientX - r.left) + 'px');
      dialog.style.setProperty('--my', Math.round(e.clientY - r.top) + 'px');
    }, { passive: true });

    // Resizable bottom-right handle with localStorage persistence
    const dockResize = qs('#dockResize', dialog);
    function clampDockSize() {
      const maxW = Math.max(300, window.innerWidth - 28);
      const maxH = Math.max(300, window.innerHeight - 88);
      const curW = parseFloat(dialog.style.width);
      const curH = parseFloat(dialog.style.height);
      if (Number.isFinite(curW) && curW > maxW) dialog.style.width = Math.round(maxW) + 'px';
      if (Number.isFinite(curH) && curH > maxH) dialog.style.height = Math.round(maxH) + 'px';
    }
    function loadDockSize() {
      try {
        const raw = localStorage.getItem('archive-dock-size');
        if (!raw) return;
        const sz = JSON.parse(raw);
        const maxW = Math.max(320, window.innerWidth - 28);
        const maxH = Math.max(320, window.innerHeight - 88);
        if (sz && typeof sz === 'object' && Number.isFinite(sz.w) && Number.isFinite(sz.h) && sz.w >= 500 && sz.h >= 400 && maxW >= 500 && maxH >= 400) {
          dialog.style.width = clamp(sz.w, 500, maxW) + 'px';
          dialog.style.height = clamp(sz.h, 400, maxH) + 'px';
        }
      } catch (_) {}
    }
    loadDockSize();
    if (dockResize) {
      let rsz = false, rPid = null, rx0 = 0, ry0 = 0, rw0 = 0, rh0 = 0;
      dockResize.addEventListener('pointerdown', e => {
        if (e.button !== 0 && e.pointerType === 'mouse') return;
        e.stopPropagation();
        const r = dialog.getBoundingClientRect();
        rsz = true; rPid = e.pointerId; rx0 = e.clientX; ry0 = e.clientY; rw0 = r.width; rh0 = r.height;
        dialog.style.left = Math.round(r.left) + 'px';
        dialog.style.top = Math.round(r.top) + 'px';
        dialog.style.right = 'auto';
        dialog.style.bottom = 'auto';
        dialog.classList.add('is-resizing');
        try { dockResize.setPointerCapture(rPid); } catch (_) {}
      });
      dockResize.addEventListener('pointermove', e => {
        if (!rsz || e.pointerId !== rPid) return;
        const r = dialog.getBoundingClientRect();
        const maxW = Math.max(500, window.innerWidth - r.left - 12);
        const maxH = Math.max(400, window.innerHeight - r.top - 12);
        dialog.style.width = clamp(Math.round(rw0 + e.clientX - rx0), 500, maxW) + 'px';
        dialog.style.height = clamp(Math.round(rh0 + e.clientY - ry0), 400, maxH) + 'px';
        syncModePill(true);
        syncTabPill(true);
        syncListRail(true);
      });
      function endResize(e) {
        if (!rsz || (rPid !== null && e.pointerId !== rPid)) return;
        rsz = false;
        try { dockResize.releasePointerCapture(rPid); } catch (_) {}
        rPid = null;
        dialog.classList.remove('is-resizing');
        const r = dialog.getBoundingClientRect();
        try { localStorage.setItem('archive-dock-size', JSON.stringify({ w: Math.round(r.width), h: Math.round(r.height) })); } catch (_) {}
      }
      dockResize.addEventListener('pointerup', endResize);
      dockResize.addEventListener('pointercancel', endResize);
    }

    let activeMorphAnim = null, landingTimer = 0;
    function computeFlipTransform(tabRect) {
      if (!floatTab || !dialog) return 'translate3d(0, 32px, 0) scale(0.26, 0.10)';
      const tr = tabRect || floatTab.getBoundingClientRect();
      const dr = dialog.getBoundingClientRect();
      if (!dr.width || !dr.height || !tr.width || !tr.height) {
        return 'translate3d(0, 32px, 0) scale(0.26, 0.10)';
      }
      const dx = (tr.left + tr.width / 2) - (dr.left + dr.width / 2);
      const dy = (tr.top + tr.height / 2) - (dr.top + dr.height / 2);
      const sx = clamp(tr.width / dr.width, 0.14, 0.65);
      const sy = clamp(tr.height / dr.height, 0.06, 0.35);
      return `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0) scale(${sx.toFixed(3)}, ${sy.toFixed(3)})`;
    }

    if (floatTab) {
      floatTab.addEventListener('keydown', e => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openCmd(); }
      });
    }

    /* --- Dual-Mode Switch (Console ↔ Built-in Archive AI Chat) --- */
    function syncModePill(instant = false) {
      if (!dockModes || !dockModePill) return;
      const activeBtn = qs('.dock-mode-btn.active', dockModes);
      if (!activeBtn) return;
      if (instant) dockModePill.classList.add('no-trans');
      dockModePill.style.width = activeBtn.offsetWidth + 'px';
      dockModePill.style.height = activeBtn.offsetHeight + 'px';
      dockModePill.style.transform = `translate3d(${activeBtn.offsetLeft}px, ${activeBtn.offsetTop}px, 0)`;
      dockModePill.style.opacity = '1';
      if (instant) {
        void dockModePill.offsetWidth;
        dockModePill.classList.remove('no-trans');
      }
    }

    function updateFootHints() {
      if (!footHints) return;
      if (dockMode === 'chat') {
        footHints.innerHTML = lang === 'en'
          ? '<span>↵ Send</span><span>Drag Titlebar</span><span>ESC Minimize</span>'
          : '<span>↵ 发送</span><span>拖顶栏移动</span><span>ESC 收起</span>';
      } else {
        footHints.innerHTML = lang === 'en'
          ? '<span>↑↓ Navigate</span><span>Tab Scope</span><span>↵ Run</span>'
          : '<span>↑↓ 导航</span><span>Tab 分类</span><span>↵ 执行</span>';
      }
      if (footCount) {
        footCount.textContent = dockMode === 'chat'
          ? (lang === 'en' ? 'LOCAL · 0 API' : '本地索引 · 零 API')
          : `${items.length} / ${allItems.length}`;
      }
    }

    function setDockMode(nextMode, instant = false) {
      dockMode = nextMode === 'chat' ? 'chat' : 'console';
      qsa('.dock-mode-btn', dockModes).forEach(btn => {
        const on = btn.dataset.dockMode === dockMode;
        btn.classList.toggle('active', on);
        btn.setAttribute('aria-selected', String(on));
      });
      if (paneConsole) paneConsole.hidden = dockMode !== 'console';
      if (paneChat) paneChat.hidden = dockMode !== 'chat';
      syncModePill(instant);
      updateFootHints();
      if (dockMode === 'chat') {
        if (!chatInitialized) renderChatWelcome();
        if (!isMobileConsole()) setTimeout(() => { if (chatInput) chatInput.focus(); }, 20);
      } else {
        requestAnimationFrame(() => { syncTabPill(true); syncListRail(true); });
        if (!isMobileConsole()) setTimeout(() => input.focus(), 20);
      }
    }

    /* --- Zero-API Intelligent Archive Assistant --- */
    const PAPER_ALIASES = {
      p1: ['p1', '01', 'parcelbridge', 'parcel', 'ca', 'gis', 'postgis', '元胞', '城市扩展', '审批文本', '斯塔滕', '奥斯汀', '墨尔本', '连云港', '第一篇', '第1篇'],
      p2: ['p2', '02', 'verso', '可逆', '双层', '反向', '编辑', '第二篇', '第2篇'],
      p3: ['p3', '03', 'anisoshift', 'aniso', 'push', '推挤', '桌面', 'rgb-d', 'rgbd', '各向异性', '第三篇', '第3篇'],
      p4: ['p4', '04', 'centragate', 'centra', 'erasure', '擦除', '概念擦除', '扩散', 'diffusion', 'flux', '第四篇', '第4篇'],
      p5: ['p5', '05', 'unmute', '缄默', '语义', '路由', '多语言', '第五篇', '第5篇'],
      p6: ['p6', '06', 'relief', 'valence', '情绪', '效价', '评判', '协议依赖', '第六篇', '第6篇'],
      p7: ['p7', '07', 'crossprobe', 'provenance', 'alignscore', '溯源', '交叉探测', '多智能体', '受限访问', '文本依赖', '第七篇', '第7篇']
    };

    function matchPapersInText(qLow) {
      const found = [];
      const zh = typeof PAPER_DATA_ZH !== 'undefined' ? PAPER_DATA_ZH : getPaperData();
      const en = typeof PAPER_DATA_EN !== 'undefined' ? PAPER_DATA_EN : getPaperData();
      PAPER_ORDER.forEach(id => {
        const aliases = PAPER_ALIASES[id] || [];
        const pz = zh[id], pe = en[id];
        const extra = [
          pz && pz.title, pe && pe.title,
          ...(pz && pz.tags || []), ...(pe && pe.tags || [])
        ].filter(Boolean).map(s => String(s).toLowerCase());
        const hit = aliases.some(a => qLow.includes(a)) || extra.some(t => t.length >= 3 && qLow.includes(t));
        if (hit) found.push(id);
      });
      return found;
    }

    function formatPaperMetricsList(p) {
      return '<div class="chat-metric-grid">' + (p.metrics || []).map(([v, l]) => `<div class="chat-metric-card"><b>${escHtml(v)}</b><span>${escHtml(l)}</span></div>`).join('') + '</div>';
    }

    function jumpToEl(sel) {
      if (cmdOpen) closeCmd();
      smoothJumpTo(sel);
    }

    function answerArchiveQuery(raw) {
      const q = (raw || '').trim();
      const qLow = q.toLowerCase();
      const isEn = lang === 'en';
      const data = getPaperData();
      const matchedPapers = matchPapersInText(qLow);

      // 1. Direct Workstation Action Intents
      if (/(切换语言|switch lang|英文版|中文版|english|切换英文|切换中文)/.test(qLow) && !matchedPapers.length) {
        const target = /英文|english/.test(qLow) ? 'en' : (/中文|chinese/.test(qLow) ? 'zh' : (lang === 'en' ? 'zh' : 'en'));
        applyLanguage(target);
        return {
          html: `<p>${target === 'en' ? 'Switched the archive interface to <strong>English</strong>.' : '已将全站界面实时切换为<strong>中文</strong>。'}</p>`,
          actions: [{ label: target === 'en' ? 'Switch Back → 中文' : '切回 English', run: () => applyLanguage(target === 'en' ? 'zh' : 'en') }]
        };
      }
      if (/(知识图谱|打开图谱|graph view|knowledge graph|研究脉络)/.test(qLow)) {
        jumpToEl('#research');
        setResearchView('graph');
        return {
          html: `<p>${isEn ? 'Switched Research to the interactive <strong>Knowledge Graph</strong> view and scrolled to Section 01.' : '已切换到<strong>研究脉络知识图谱</strong>视图，并滚动至 01 Research 板块。节点支持拖拽与点击直达论文详情。'}</p>`,
          actions: [{ label: isEn ? 'Back to Gallery' : '切回画廊视图', run: () => { jumpToEl('#research'); setResearchView('gallery'); } }]
        };
      }
      if (/(画廊视图|gallery view|切回画廊)/.test(qLow)) {
        jumpToEl('#research');
        setResearchView('gallery');
        return {
          html: `<p>${isEn ? 'Switched Research back to <strong>Gallery</strong> view.' : '已切回 01 Research <strong>论文画廊</strong>视图。'}</p>`,
          actions: [{ label: isEn ? 'Open Graph' : '打开知识图谱', run: () => { jumpToEl('#research'); setResearchView('graph'); } }]
        };
      }
      if (/(音效|静音|声音|sfx|sound|mute)/.test(qLow) && !qLow.includes('unmute')) {
        const nextSfx = SFX.toggle();
        return {
          html: `<p>${isEn ? `UI sound effects are now <strong>${nextSfx ? 'ON' : 'OFF'}</strong>.` : `交互音效已切换为 <strong>${nextSfx ? '开启 (SFX ON)' : '静音 (SFX OFF)'}</strong>。`}</p>`
        };
      }
      if (/(减弱动效|冷静模式|动效|motion|calm)/.test(qLow)) {
        const btn = qs('#motionToggle');
        if (btn) btn.click();
        return {
          html: `<p>${isEn ? `Motion mode is now <strong>${motionOn ? 'FULL' : 'CALM'}</strong>.` : `全站动效模式已切换为 <strong>${motionOn ? '完整动效' : '冷静减弱模式'}</strong>。`}</p>`
        };
      }
      if (/(全部.*bibtex|所有.*bibtex|all bibtex|批量.*引用)/.test(qLow)) {
        const allBib = PAPER_ORDER.map(id => buildBibTeX(id)).join('\n\n');
        copyTextSafe(allBib);
        flashToast(`COPIED ALL ${PAPER_ORDER.length} BIBTEX ✓`);
        return {
          html: `<p>${isEn ? 'Copied all <strong>7 BibTeX entries</strong> to your clipboard.' : '已将全部 <strong>7 篇论文的 BibTeX</strong> 复制到剪贴板。'}</p>`
        };
      }
      if (/(随机|抽一篇|random paper|surprise)/.test(qLow)) {
        const pickId = PAPER_ORDER[Math.floor(Math.random() * PAPER_ORDER.length)];
        const p = data[pickId];
        lastChatPaperId = pickId;
        return {
          html: `<p>${isEn ? 'Picked a random paper for you:' : '随机为你抽取一篇论文：'} <strong>${escHtml(p.num)} · ${escHtml(p.title)}</strong></p><p>${escHtml(p.subtitle)}</p>${formatPaperMetricsList(p)}`,
          actions: [
            { label: isEn ? 'Open Paper' : '打开论文详情', primary: true, run: () => openPaper(pickId, null, null) },
            { label: 'Copy BibTeX', run: () => copyTextSafe(buildBibTeX(pickId)).then(() => flashToast(`COPIED ${p.title} BIBTEX ✓`)) }
          ]
        };
      }
      if (/(锁定|退出访问|lock site|logout)/.test(qLow)) {
        return {
          html: `<p>${isEn ? 'Click below to lock the site and return to the KeyGate screen.' : '点击下方按钮即可锁定当前会话并返回 KeyGate 密钥验证界面。'}</p>`,
          actions: [{ label: isEn ? 'Lock Now' : '立即锁定站点', primary: true, run: () => { const b = qs('#keygateLock'); if (b) b.click(); else window.location.reload(); } }]
        };
      }

      // 2. Multi-Paper Comparison
      const isCompare = /(对比|比较|区别|差异|vs\b|versus|compare|diff)/.test(qLow) || matchedPapers.length >= 2;
      if (isCompare && matchedPapers.length >= 2) {
        const pair = matchedPapers.slice(0, 2);
        const [pA, pB] = pair.map(id => data[id]);
        lastChatPaperId = pair[0];
        const cardHtml = pair.map(id => {
          const p = data[id];
          const topM = (p.metrics || []).slice(0, 2).map(([v, l]) => `<b>${escHtml(v)}</b><span>${escHtml(l)}</span>`).join('');
          return `<div class="chat-cmp-card"><h5>${escHtml(p.num)} · ${escHtml(p.title)}</h5><span>${escHtml(p.kicker)} · <code>${escHtml(p.status)}</code></span><span>${escHtml(p.subtitle)}</span>${topM}</div>`;
        }).join('');
        return {
          html: `<p>${isEn ? `Side-by-side comparison of <strong>${escHtml(pA.title)}</strong> and <strong>${escHtml(pB.title)}</strong>:` : `<strong>${escHtml(pA.title)}</strong> 与 <strong>${escHtml(pB.title)}</strong> 核心维度对比：`}</p><div class="chat-cmp-grid">${cardHtml}</div>`,
          actions: [
            { label: `${isEn ? 'Open' : '打开'} ${pA.title}`, primary: true, run: () => openPaper(pair[0], null, null) },
            { label: `${isEn ? 'Open' : '打开'} ${pB.title}`, run: () => openPaper(pair[1], null, null) },
            { label: isEn ? 'View in Graph' : '在图谱中查看', run: () => { jumpToEl('#research'); setResearchView('graph'); } }
          ]
        };
      }

      // 3. Single Paper Deep Q&A (explicit match OR follow-up pronoun referencing lastChatPaperId)
      const followUp = !matchedPapers.length && lastChatPaperId && /(它|这篇|指标|方法|做法|问题|状态|产出|结论|bibtex|引用|metric|method|approach|problem|status|output)/.test(qLow);
      const targetPaperId = matchedPapers[0] || (followUp ? lastChatPaperId : null);
      if (targetPaperId && data[targetPaperId]) {
        const p = data[targetPaperId];
        lastChatPaperId = targetPaperId;
        if (/(bibtex|引用|cite)/.test(qLow)) {
          const bib = buildBibTeX(targetPaperId);
          copyTextSafe(bib);
          flashToast(`COPIED ${p.title} BIBTEX ✓`);
          return {
            html: `<p>${isEn ? `Copied BibTeX for <strong>${escHtml(p.title)}</strong>:` : `已复制 <strong>${escHtml(p.title)}</strong> 的 BibTeX 到剪贴板：`}</p><p><code>${escHtml(bib.split('\n')[0])} ...</code></p>`,
            actions: [{ label: isEn ? 'Open Paper' : '打开论文详情', primary: true, run: () => openPaper(targetPaperId, null, null) }]
          };
        }
        const askMetrics = /(指标|结果|数据|提升|分数|表现|metric|result|score|benchmark)/.test(qLow);
        const askMethod = /(方法|做法|架构|怎么实现|原理|approach|method|how|architecture)/.test(qLow);
        const askProblem = /(问题|背景|动机|痛点|为什么|problem|motivation|why)/.test(qLow);
        const askOutput = /(产出|投稿|状态|进度|专利|软著|output|status|venue)/.test(qLow);
        let bodyHtml = `<p><strong>${escHtml(p.num)} · ${escHtml(p.title)}</strong> — ${escHtml(p.subtitle)} <code>${escHtml(p.status)}</code></p>`;
        if (askMetrics) {
          bodyHtml += `<p>${isEn ? 'Key verified metrics:' : '核心量化指标：'}</p>${formatPaperMetricsList(p)}`;
        } else if (askMethod) {
          bodyHtml += `<p>${isEn ? 'Core approach:' : '核心方法路径：'}</p><ul>${(p.approach || []).map(a => `<li>${escHtml(a)}</li>`).join('')}</ul>`;
        } else if (askProblem) {
          bodyHtml += `<p>${escHtml(p.problem)}</p>`;
        } else if (askOutput) {
          bodyHtml += `<p>${escHtml(p.output)}</p>`;
        } else {
          bodyHtml += `<p>${escHtml(p.problem)}</p><p>${isEn ? 'Key metrics:' : '代表指标：'}</p>${formatPaperMetricsList(p)}`;
        }
        return {
          html: bodyHtml,
          actions: [
            { label: isEn ? 'Open Full Details' : '打开完整详情', primary: true, run: () => openPaper(targetPaperId, null, null) },
            ...(p.pdf ? [{ label: isEn ? 'Read PDF ↗' : '预览 PDF ↗', run: () => window.open(p.pdf, '_blank', 'noopener') }] : []),
            { label: 'Copy BibTeX', run: () => copyTextSafe(buildBibTeX(targetPaperId)).then(() => flashToast(`COPIED ${p.title} BIBTEX ✓`)) },
            { label: isEn ? 'Graph View' : '图谱视图', run: () => { jumpToEl('#research'); setResearchView('graph'); } }
          ]
        };
      }

      // 4. All 7 Papers Overview
      if (/(论文|研究|6篇|六篇|7篇|七篇|总览|清单|paper|research|overview|list)/.test(qLow)) {
        const rows = PAPER_ORDER.map(id => {
          const p = data[id];
          return `<li><strong>${escHtml(p.num)} ${escHtml(p.title)}</strong> (${escHtml(p.kicker)}) — ${escHtml(p.subtitle)} <code>${escHtml(p.status)}</code></li>`;
        }).join('');
        return {
          html: `<p>${isEn ? 'Archive contains <strong>7 research papers</strong>:' : '本站共收录 <strong>7 篇研究工作</strong>：'}</p><ul>${rows}</ul>`,
          actions: [
            { label: isEn ? 'Jump to Research' : '跳转到 01 Research', primary: true, run: () => jumpToEl('#research') },
            { label: isEn ? 'Knowledge Graph' : '切换知识图谱', run: () => { jumpToEl('#research'); setResearchView('graph'); } }
          ]
        };
      }

      // 5. Systems (live DOM + direct detail modal actions)
      if (/(系统|工程|demo|system|project|星图|研信|skyeye|金陵|平安区|物联网)/.test(qLow)) {
        const cards = qsa('#systems .sys');
        const rows = cards.map((c, i) => {
          const t = qs('.sys-title', c)?.textContent.trim() || `System ${i + 1}`;
          const cat = qs('.sys-cat', c)?.textContent.trim() || '';
          const desc = qs('.sys-body p', c)?.textContent.trim() || '';
          return `<li><strong>S${i + 1} · ${escHtml(t)}</strong> (<code>${escHtml(cat)}</code>) — ${escHtml(desc)}</li>`;
        }).join('');
        const sysActions = cards.slice(0, 4).map((c, i) => {
          const sid = c.dataset.sys || ('s' + (i + 1));
          const shortTitle = (qs('.sys-title', c)?.textContent.trim() || `S${i + 1}`).split('/')[0].trim();
          return { label: shortTitle, primary: i === 0, run: () => { closeCmd(); openSystem(sid, null, null); } };
        });
        sysActions.push({ label: isEn ? 'Jump to Systems' : '跳转到 02 Systems', run: () => jumpToEl('#systems') });
        return {
          html: `<p>${isEn ? `There are <strong>${cards.length} engineering systems</strong> in Section 02:` : `02 Systems 板块收录 <strong>${cards.length} 个工程系统</strong>：`}</p><ul>${rows}</ul>`,
          actions: sysActions
        };
      }

      // 6. Ideas (4, live DOM + direct memo actions)
      if (/(想法|直觉|全息|idea|open question)/.test(qLow)) {
        const cards = qsa('#ideas .idea');
        const rows = cards.map((c, i) => {
          const code = qs('.idea-top span:first-child', c)?.textContent.trim() || `I-0${i + 1}`;
          const st = qs('.idea-state', c)?.textContent.trim() || '';
          const t = qs('h3', c)?.textContent.trim() || '';
          return `<li><strong>${escHtml(code)} · ${escHtml(t)}</strong> <code>${escHtml(st)}</code></li>`;
        }).join('');
        const ideaActions = cards.slice(0, 4).map((c, i) => {
          const iid = c.dataset.idea || ('i' + (i + 1));
          const code = qs('.idea-top span:first-child', c)?.textContent.trim() || `I-0${i + 1}`;
          return { label: code, primary: i === 0, run: () => { closeCmd(); openIdea(iid, null, null); } };
        });
        ideaActions.push({ label: isEn ? 'Jump to Ideas' : '跳转到 03 Ideas', run: () => jumpToEl('#ideas') });
        return {
          html: `<p>${isEn ? `There are <strong>${cards.length} open research ideas</strong> in Section 03:` : `03 Ideas 板块记录了 <strong>${cards.length} 条开放研究想法</strong>：`}</p><ul>${rows}</ul>`,
          actions: ideaActions
        };
      }

      // 7. Methods & Scope
      if (/(方法论|原则|边界|能力|method|scope|principle)/.test(qLow)) {
        const ms = qsa('#methods .method').map(m => {
          const t = qs('h3', m)?.textContent.trim() || '';
          const p = qs('p', m)?.textContent.trim() || '';
          return `<li><strong>${escHtml(t)}</strong> — ${escHtml(p)}</li>`;
        }).join('');
        return {
          html: `<p>${isEn ? 'Core research principles from Section 04 Methods:' : '04 Methods 方法论与工程原则：'}</p><ul>${ms}</ul>`,
          actions: [{ label: isEn ? 'Jump to Methods' : '跳转到 04 Methods', primary: true, run: () => jumpToEl('#methods') }]
        };
      }

      // 7.5 NJUPT Xianlin Campus Landmarks (6)
      if (/(地标|仙林|图书馆|圆楼|战邮|体育馆|剧场|鼎山|南邮|校园|landmark|campus|njupt|library|rotunda|dingshan)/.test(qLow)) {
        const lm = getLandmarkData();
        const rows = LANDMARK_ORDER.map((lid, i) => {
          const b = lm[lid];
          return b ? `<li><strong>0${i + 1} · ${escHtml(b.title)}</strong> — ${escHtml(b.subtitle || b.tag || '')}</li>` : '';
        }).join('');
        const lmActions = LANDMARK_ORDER.slice(0, 4).map((lid, i) => ({
          label: (lm[lid] && lm[lid].title) || lid,
          primary: i === 0,
          run: () => { closeCmd(); showDossierPlate(lid); openLandmark(lid, null, null); }
        }));
        return {
          html: `<p>${isEn ? 'There are <strong>6 NJUPT Xianlin campus landmarks</strong> in the Hero showcase:' : '顶部 Hero 板块收录了 <strong>6 处南邮仙林校园地标</strong>：'}</p><ul>${rows}</ul>`,
          actions: lmActions
        };
      }

      // 8. About / Contact / Now
      if (/(关于|联系|邮箱|作者|是谁|简介|github|gitee|更新|now|about|contact|email|who)/.test(qLow)) {
        const bio = qs('#about .about-bio')?.textContent.trim() || '';
        const mails = qsa('#about .contact-mails a').map(a => a.textContent.trim()).filter(Boolean);
        return {
          html: `<p>${escHtml(bio || (isEn ? 'Personal Research Archive at NJUPT.' : '个人研究档案，涵盖空间模拟、机器人操作、扩散模型擦除与大语言模型可解释性。'))}</p>${mails.length ? `<p>${isEn ? 'Contact:' : '学术联系：'} ${mails.map(m => `<code>${escHtml(m)}</code>`).join(' · ')}</p>` : ''}`,
          actions: [{ label: isEn ? 'Jump to About' : '跳转到 05 About', primary: true, run: () => jumpToEl('#about') }]
        };
      }

      // 9. Fallback: fuzzy search across allItems or guide user
      const hits = allItems.filter(it => it.kw.includes(qLow) || it.title.toLowerCase().includes(qLow) || it.sub.toLowerCase().includes(qLow)).slice(0, 4);
      if (hits.length) {
        const listHtml = hits.map(it => `<li><strong>${escHtml(it.title)}</strong> (<code>${escHtml(it.tag)}</code>) — ${escHtml(it.sub)}</li>`).join('');
        return {
          html: `<p>${isEn ? `Found ${hits.length} related entries for "${escHtml(q)}":` : `在档案中找到 ${hits.length} 条与「${escHtml(q)}」相关的内容：`}</p><ul>${listHtml}</ul>`,
          actions: hits.slice(0, 3).map((it, idx) => ({ label: it.title, primary: idx === 0, run: () => it.run() }))
        };
      }

      return {
        html: `<p>${isEn
          ? `I can answer questions about the <strong>7 papers</strong> (ParcelBridge-CA, Verso, AnisoShift, CentraGate, UNMUTE, Relief, CrossProbe), compare any two papers, inspect <strong>${totalSys} systems / 4 ideas / methods</strong>, or run workstation commands.`
          : `我可以解答关于 <strong>7 篇论文</strong>（ParcelBridge-CA、Verso、AnisoShift、CentraGate、UNMUTE、Relief、CrossProbe）的细节、对比任意两篇论文、检索 <strong>${totalSys} 个系统 / 4 条想法 / 方法论</strong>，或直接执行工作台指令。`}</p>`,
        chips: isEn
          ? ['Compare Verso vs AnisoShift', 'CentraGate key metrics', 'List all 7 papers', 'Open Knowledge Graph']
          : ['对比 Verso 和 AnisoShift', 'CentraGate 的核心指标是什么？', '7 篇论文总览', '打开知识图谱']
      };
    }

    function appendChatMsg(role, contentHtml, opts = {}) {
      if (!chatFeed) return;
      const wrap = document.createElement('div');
      wrap.className = `chat-msg ${role === 'user' ? 'is-user' : 'is-bot'}`;
      const meta = document.createElement('div');
      meta.className = 'chat-msg-meta mono';
      meta.textContent = role === 'user'
        ? (lang === 'en' ? 'YOU' : '你')
        : (lang === 'en' ? 'ARCHIVE AI · LOCAL' : '档案助手 · LOCAL');
      const bodyEl = document.createElement('div');
      bodyEl.className = 'chat-msg-body';
      bodyEl.innerHTML = contentHtml;
      wrap.appendChild(meta);
      wrap.appendChild(bodyEl);
      if (opts.actions && opts.actions.length) {
        const actRow = document.createElement('div');
        actRow.className = 'chat-actions';
        opts.actions.forEach(a => {
          const b = document.createElement('button');
          b.type = 'button';
          b.className = 'chat-act-btn' + (a.primary ? ' primary' : '');
          b.textContent = a.label;
          b.addEventListener('click', () => { SFX.click(); a.run(); });
          actRow.appendChild(b);
        });
        wrap.appendChild(actRow);
      }
      if (opts.chips && opts.chips.length) {
        const chipRow = document.createElement('div');
        chipRow.className = 'chat-chips';
        opts.chips.forEach(txt => {
          const b = document.createElement('button');
          b.type = 'button';
          b.className = 'chat-chip';
          b.textContent = txt;
          b.addEventListener('click', () => { SFX.click(); submitChatQuery(txt); });
          chipRow.appendChild(b);
        });
        wrap.appendChild(chipRow);
      }
      chatFeed.appendChild(wrap);
      chatFeed.scrollTop = chatFeed.scrollHeight;
    }

    function renderChatWelcome() {
      if (!chatFeed) return;
      chatInitialized = true;
      chatFeed.innerHTML = '';
      const isEn = lang === 'en';
      appendChatMsg('bot',
        `<p>${isEn
          ? 'Hi — I am the built-in <strong>Archive Assistant</strong>. Ask about any paper, compare methods/metrics, or trigger site actions directly.'
          : '你好，我是内置<strong>研究档案助手</strong>。你可以直接追问任意论文的方法与指标、对比两篇工作，或让我直接帮你切换视图与复制 BibTeX。'}</p>`,
        {
          chips: isEn
            ? ['Compare Verso vs AnisoShift', 'CentraGate key metrics?', 'Overview of 7 papers', 'Open Knowledge Graph']
            : ['对比 Verso 和 AnisoShift', 'CentraGate 的核心指标是什么？', '7 篇论文总览', '打开知识图谱']
        }
      );
    }

    function submitChatQuery(text) {
      const q = (text || '').trim();
      if (!q) return;
      if (!chatInitialized) renderChatWelcome();
      if (!allItems.length) allItems = buildItems();
      appendChatMsg('user', `<p>${escHtml(q)}</p>`);
      if (chatInput) chatInput.value = '';
      const res = answerArchiveQuery(q);
      if (!motionOn || !chatFeed) {
        appendChatMsg('bot', res.html, { actions: res.actions, chips: res.chips });
        SFX.tick();
        return;
      }
      const think = document.createElement('div');
      think.className = 'chat-msg is-bot';
      think.innerHTML = `<div class="chat-msg-meta mono">${lang === 'en' ? 'ARCHIVE AI · THINKING' : '档案助手 · 检索中'}</div><div class="chat-msg-body"><span class="chat-thinking"><i></i><i></i><i></i></span></div>`;
      chatFeed.appendChild(think);
      chatFeed.scrollTop = chatFeed.scrollHeight;
      setTimeout(() => {
        if (!think.parentNode) return;
        think.remove();
        appendChatMsg('bot', res.html, { actions: res.actions, chips: res.chips });
        SFX.tick();
      }, 170);
    }

    syncDockLang = () => {
      const isEn = lang === 'en';
      const tabLabel = qs('.float-tab-label', floatTab);
      if (tabLabel) tabLabel.textContent = isEn ? 'CONSOLE · AI' : '控制台 · 对话';
      const titleEl = qs('#dockTitle', dialog);
      if (titleEl) titleEl.textContent = isEn ? 'RESEARCH CONSOLE' : '研究控制台';
      const btnConsole = qs('.dock-mode-btn[data-dock-mode="console"]', dockModes);
      const btnChat = qs('.dock-mode-btn[data-dock-mode="chat"]', dockModes);
      if (btnConsole) btnConsole.textContent = isEn ? 'CONSOLE' : '控制台';
      if (btnChat) btnChat.textContent = isEn ? 'AI CHAT' : '对话助手';
      if (input) input.placeholder = isEn
        ? 'Search papers, systems, ideas, metrics, or commands...'
        : '搜索论文、系统、想法、指标或指令…';
      if (chatInput) chatInput.placeholder = isEn
        ? 'Ask about any paper, compare methods, or run commands...'
        : '问论文细节、对比两篇工作，或直接下达指令…';
      const qCon = qs('.float-quick-btn[data-quick-mode="console"]', floatTab);
      const qChat = qs('.float-quick-btn[data-quick-mode="chat"]', floatTab);
      if (qCon) qCon.textContent = isEn ? '⌘ Console' : '⌘ 控制台';
      if (qChat) qChat.textContent = isEn ? '✦ Chat' : '✦ 对话';
      if (chatSend) { chatSend.textContent = '↑'; chatSend.title = isEn ? 'Send (Enter)' : '发送 (Enter)'; }
      if (chatClear) { chatClear.title = isEn ? 'Clear chat' : '清空对话'; chatClear.setAttribute('aria-label', isEn ? 'Clear conversation' : '清空对话'); }
      if (clearBtn) clearBtn.setAttribute('aria-label', isEn ? 'Clear search' : '清空搜索');
      if (dockModes) dockModes.setAttribute('aria-label', isEn ? 'Switch mode' : '模式切换');
      if (dockResetPos) { dockResetPos.title = isEn ? 'Reset position' : '重置位置'; dockResetPos.setAttribute('aria-label', isEn ? 'Reset floating position' : '重置悬浮位置'); }
      if (dockMinBtn) { dockMinBtn.title = isEn ? 'Minimize to floating tab (ESC)' : '收起为悬浮标签 (ESC)'; dockMinBtn.setAttribute('aria-label', isEn ? 'Minimize console' : '收起控制台'); }
      const mhCmd = qs('#miniHudCmd');
      if (mhCmd) mhCmd.setAttribute('aria-label', isEn ? 'Open research console' : '打开研究控制台');
      if (chatInitialized && chatFeed && !qs('.chat-msg.is-user', chatFeed)) {
        renderChatWelcome();
      }
      if (cmdOpen) {
        allItems = buildItems();
        render(input.value, activeIdx, { animate: false, instantPill: true });
        syncModePill(true);
        updateFootHints();
      }
    };

    function openCmd(initialMode) {
      if (cmdOpen) {
        if (initialMode) setDockMode(initialMode, false);
        return;
      }
      if (activeMorphAnim) { activeMorphAnim.cancel(); activeMorphAnim = null; }
      clearTimeout(landingTimer);
      overlay.classList.remove('is-closing');

      const tabRect = floatTab ? floatTab.getBoundingClientRect() : null;
      cmdOpen = true;
      syncWorldState();
      scope = 'all';
      allItems = buildItems();
      overlay.classList.add('open');
      overlay.setAttribute('aria-hidden', 'false');
      dialog.setAttribute('aria-modal', isMobileConsole() ? 'true' : 'false');
      body.classList.add('cmd-open');
      if (floatTab) {
        floatTab.classList.remove('is-landing');
        floatTab.classList.add('is-hidden');
      }
      input.value = '';
      render('', 0, { animate: true, instantPill: true });
      setDockMode(initialMode || dockMode, true);
      dockDrag.clampPos();
      syncModePill(true);
      syncTabPill(true);
      syncListRail(true);

      if (motionOn && typeof dialog.animate === 'function') {
        const flipFrom = computeFlipTransform(tabRect);
        const endRadius = getComputedStyle(dialog).borderRadius || '20px';
        activeMorphAnim = dialog.animate([
          { transform: flipFrom, borderRadius: '999px', opacity: 0.35, filter: 'blur(6px)' },
          { transform: 'translate3d(0, 0, 0) scale(1, 1)', borderRadius: endRadius, opacity: 1, filter: 'blur(0px)' }
        ], {
          duration: 440,
          easing: 'cubic-bezier(0.19, 1.12, 0.32, 1)'
        });
        qsa(':scope > :not(.dock-hud-corners)', dialog).forEach(child => {
          child.animate([
            { opacity: 0, transform: 'translateY(10px)' },
            { opacity: 1, transform: 'translateY(0)' }
          ], { duration: 280, delay: 95, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'backwards' });
        });
        activeMorphAnim.onfinish = () => { activeMorphAnim = null; };
      }
      SFX.open();
    }

    function closeCmd() {
      if (!cmdOpen) return;
      cmdOpen = false;
      if (document.activeElement && dialog.contains(document.activeElement) && typeof document.activeElement.blur === 'function') {
        document.activeElement.blur();
      }
      if (activeMorphAnim) { activeMorphAnim.cancel(); activeMorphAnim = null; }
      clearTimeout(landingTimer);
      overlay.setAttribute('aria-hidden', 'true');
      body.classList.remove('cmd-open');

      if (!motionOn || typeof dialog.animate !== 'function') {
        overlay.classList.remove('open', 'is-closing');
        if (floatTab) {
          floatTab.classList.remove('is-hidden');
          tabDrag.clampPos();
        }
        SFX.close();
        return;
      }

      const flipTo = computeFlipTransform();
      const startRadius = getComputedStyle(dialog).borderRadius || '20px';
      overlay.classList.add('is-closing');
      overlay.classList.remove('open');
      SFX.close();

      qsa(':scope > :not(.dock-hud-corners)', dialog).forEach(child => {
        child.animate([
          { opacity: 1 },
          { opacity: 0 }
        ], { duration: 120, easing: 'ease', fill: 'forwards' });
      });

      const anim = dialog.animate([
        { transform: 'translate3d(0, 0, 0) scale(1, 1)', borderRadius: startRadius, opacity: 1, filter: 'blur(0px)' },
        { transform: flipTo, borderRadius: '999px', opacity: 0, filter: 'blur(4px)' }
      ], {
        duration: 320,
        easing: 'cubic-bezier(0.4, 0, 0.2, 1)',
        fill: 'forwards'
      });
      activeMorphAnim = anim;

      landingTimer = setTimeout(() => {
        if (!cmdOpen && floatTab) {
          floatTab.classList.remove('is-hidden');
          tabDrag.clampPos();
          floatTab.classList.remove('is-landing');
          void floatTab.offsetWidth;
          floatTab.classList.add('is-landing');
          setTimeout(() => floatTab.classList.remove('is-landing'), 380);
        }
      }, 210);

      anim.onfinish = () => {
        if (activeMorphAnim === anim) activeMorphAnim = null;
        if (!cmdOpen) {
          overlay.classList.remove('is-closing');
          anim.cancel();
          qsa(':scope > :not(.dock-hud-corners)', dialog).forEach(c => {
            c.getAnimations().forEach(a => a.cancel());
          });
        }
      };
    }

    openCommandPalette = openCmd;
    syncDockLang();

    if (dockModes) {
      qsa('.dock-mode-btn', dockModes).forEach(btn => {
        btn.addEventListener('click', () => {
          SFX.tick();
          setDockMode(btn.dataset.dockMode, false);
        });
      });
    }
    if (backdrop) backdrop.addEventListener('click', e => { e.stopPropagation(); closeCmd(); });
    if (dockMinBtn) dockMinBtn.addEventListener('click', closeCmd);
    if (dockResetPos) {
      dockResetPos.addEventListener('click', () => {
        SFX.tick();
        dockDrag.resetPos();
        tabDrag.resetPos();
        dialog.style.width = '';
        dialog.style.height = '';
        try { localStorage.removeItem('archive-dock-size'); } catch (_) {}
        flashToast(lang === 'en' ? 'POSITION & SIZE RESET ✓' : '已重置悬浮位置与尺寸 ✓');
      });
    }
    if (clearBtn) clearBtn.addEventListener('click', () => { input.value = ''; render('', 0, { animate: true, instantPill: true }); if (!isMobileConsole()) input.focus(); });
    if (chatSend) chatSend.addEventListener('click', () => submitChatQuery(chatInput ? chatInput.value : ''));
    if (chatClear) chatClear.addEventListener('click', () => { SFX.tick(); lastChatPaperId = null; renderChatWelcome(); if (!isMobileConsole() && chatInput) chatInput.focus(); });
    if (chatInput) {
      chatInput.addEventListener('keydown', e => {
        if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); submitChatQuery(chatInput.value); }
        else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeCmd(); }
      });
    }
    input.addEventListener('input', () => render(input.value, 0, { animate: false, instantPill: true }));
    window.addEventListener('resize', () => {
      tabDrag.clampPos();
      clampDockSize();
      if (cmdOpen) {
        dockDrag.clampPos();
        syncModePill(true);
        syncTabPill(true);
        syncListRail(true);
      }
    }, { passive: true });
    input.addEventListener('keydown', e => {
      if (e.key === 'ArrowDown') { e.preventDefault(); setActive(activeIdx + 1); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); setActive(activeIdx - 1); }
      else if (e.key === 'Tab') {
        e.preventDefault();
        const dir = e.shiftKey ? -1 : 1;
        scope = SCOPES[(SCOPES.indexOf(scope) + dir + SCOPES.length) % SCOPES.length];
        SFX.tick();
        render(input.value, 0, { animate: true, instantPill: false });
      }
      else if (e.key === 'Enter') { e.preventDefault(); runItem(activeIdx); }
      else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeCmd(); }
    });
    document.addEventListener('keydown', e => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        if (body.classList.contains('wt-open')) return;
        e.preventDefault();
        if (cmdOpen) closeCmd(); else openCmd();
      } else if (cmdOpen && e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        closeCmd();
      }
    }, true);
  }

  function initCyberUI() {
    const hero = qs('#hero');
    if (hero && !qs('.hero-hud')) {
      const hud = document.createElement('div');
      hud.className = 'hero-hud';
      hud.setAttribute('aria-hidden', 'true');
      hud.innerHTML =
        '<div class="hud-head"><i></i><span>SYS // ONLINE</span></div>' +
        '<div class="hud-row"><span>SECTOR</span><b id="hudSector">00 HERO</b></div>' +
        '<div class="hud-row"><span>DEPTH</span><b id="hudDepth">00%</b></div>' +
        '<div class="hud-row"><span>NODE</span><b>NJUPT-AI</b></div>' +
        '<div class="hud-row"><span>ARCHIVE</span><b>07 / 07</b></div>' +
        '<div class="hud-depth-bar"><i id="hudBar"></i></div>' +
        '<div class="hud-signal"><i></i><i></i><i></i><i></i><i></i><i></i></div>';
      hero.appendChild(hud);
      hudSectorEl = qs('#hudSector', hud);
      hudDepthEl = qs('#hudDepth', hud);
      hudBarEl = qs('#hudBar', hud);
    }
    const idxEl = qs('#index');
    if (idxEl && !qs('.index-telemetry', idxEl)) {
      const box = document.createElement('div');
      box.className = 'index-telemetry mono';
      box.innerHTML = '<span class="idx-sec" id="indexSector">00 HERO</span><span id="indexDepth">00%</span>';
      idxEl.appendChild(box);
      indexSectorEl = qs('#indexSector', box);
      indexDepthEl = qs('#indexDepth', box);
    }
    if (!qs('#miniHud')) {
      const mh = document.createElement('div');
      mh.className = 'mini-hud mono';
      mh.id = 'miniHud';
      mh.setAttribute('aria-label', '实时位置与快捷命令');
      mh.innerHTML =
        '<i class="mini-hud-dot" aria-hidden="true"></i>' +
        '<span class="mini-hud-sec" id="miniHudSector">00 HERO</span>' +
        '<span class="mini-hud-bar" aria-hidden="true"><i id="miniHudBar"></i></span>' +
        '<span class="mini-hud-depth" id="miniHudDepth">00%</span>' +
        '<button type="button" class="mini-hud-cmd" id="miniHudCmd" aria-label="打开命令面板">⌘K</button>';
      body.appendChild(mh);
      miniHudSectorEl = qs('#miniHudSector', mh);
      miniHudDepthEl = qs('#miniHudDepth', mh);
      miniHudBarEl = qs('#miniHudBar', mh);
      const mhBtn = qs('#miniHudCmd', mh);
      if (mhBtn) mhBtn.addEventListener('click', () => openCommandPalette());
    }
    // 5 full-screen sticky scroll-driven world wipes (Option C)
    const wipeSpecs = [
      {
        sel: '#research', cls: 'wipe-01', fx: 'mercury', code: '// 00 → 01',
        from: 'paper', fromDark: false, fromNum: '00', fromTitle: 'PAPER DESK', fromSub: 'ARCHIVAL STUDY',
        fromVerse: '俱怀逸兴壮思飞，欲上青天览明月。', fromPoet: '李白',
        fromVerseEn: 'To strive, to seek, to find, and not to yield.', fromPoetEn: 'Alfred, Lord Tennyson',
        to: 'chrome', toDark: true, toNum: '01', toTitle: 'LIQUID CHROME', toSub: 'RESEARCH ARCHIVE',
        toVerse: '滟滟随波千万里，何处春江无月明。', toPoet: '张若虚',
        toVerseEn: 'The tide is full, the moon lies fair upon the straits.', toPoetEn: 'Matthew Arnold'
      },
      {
        sel: '#systems', cls: 'wipe-12', fx: 'orbit', code: '// 01 → 02',
        from: 'chrome', fromDark: true, fromNum: '01', fromTitle: 'LIQUID CHROME', fromSub: 'BLUEPRINT VAULT',
        fromVerse: '滟滟随波千万里，何处春江无月明。', fromPoet: '张若虚',
        fromVerseEn: 'The tide is full, the moon lies fair upon the straits.', fromPoetEn: 'Matthew Arnold',
        to: 'stars', toDark: true, toNum: '02', toTitle: 'CONSTELLATION', toSub: 'SYSTEMS ORBIT',
        toVerse: '星垂平野阔，月涌大江流。', toPoet: '杜甫',
        toVerseEn: 'Ye stars! which are the poetry of heaven!', toPoetEn: 'Lord Byron'
      },
      {
        sel: '#ideas', cls: 'wipe-23', fx: 'prism', code: '// 02 → 03',
        from: 'stars', fromDark: true, fromNum: '02', fromTitle: 'CONSTELLATION', fromSub: 'STAR FIELD',
        fromVerse: '星垂平野阔，月涌大江流。', fromPoet: '杜甫',
        fromVerseEn: 'Ye stars! which are the poetry of heaven!', fromPoetEn: 'Lord Byron',
        to: 'holo', toDark: true, toNum: '03', toTitle: 'HOLO CARD', toSub: 'OPEN IDEAS',
        toVerse: '云销雨霁，彩彻区明。', toPoet: '王勃',
        toVerseEn: 'Life, like a dome of many-coloured glass, stains the white radiance of Eternity.', toPoetEn: 'Percy Bysshe Shelley'
      },
      {
        sel: '#methods', cls: 'wipe-34', fx: 'cyber', code: '// 03 → 04',
        from: 'holo', fromDark: true, fromNum: '03', fromTitle: 'HOLO CARD', fromSub: 'PRISM DECK',
        fromVerse: '云销雨霁，彩彻区明。', fromPoet: '王勃',
        fromVerseEn: 'Life, like a dome of many-coloured glass, stains the white radiance of Eternity.', fromPoetEn: 'Percy Bysshe Shelley',
        to: 'cyber', toDark: true, toNum: '04', toTitle: 'CYBERPUNK', toSub: 'METHODS LOG',
        toVerse: '东风夜放花千树，更吹落、星如雨。', toPoet: '辛弃疾',
        toVerseEn: 'Do not go gentle into that good night. Rage, rage against the dying of the light.', toPoetEn: 'Dylan Thomas'
      },
      {
        sel: '#about', cls: 'wipe-45', fx: 'vhs', code: '// 04 → 05',
        from: 'cyber', fromDark: true, fromNum: '04', fromTitle: 'CYBERPUNK', fromSub: 'NIGHT SECTOR',
        fromVerse: '东风夜放花千树，更吹落、星如雨。', fromPoet: '辛弃疾',
        fromVerseEn: 'Do not go gentle into that good night. Rage, rage against the dying of the light.', fromPoetEn: 'Dylan Thomas',
        to: 'vapor', toDark: true, toNum: '05', toTitle: 'VAPORWAVE', toSub: 'SUNSET HORIZON',
        toVerse: '落霞与孤鹜齐飞，秋水共长天一色。', toPoet: '王勃',
        toVerseEn: 'Whose dwelling is the light of setting suns, and the round ocean and the living air.', toPoetEn: 'William Wordsworth'
      }
    ];
    const splitWipeChars = str => {
      const arr = Array.from(str);
      const denom = Math.max(1, arr.length - 1);
      return arr.map((ch, idx) => {
        if (ch === ' ') return '<span class="wc is-space">&nbsp;</span>';
        const cu = (idx / denom).toFixed(3);
        const ox = (Math.sin(idx * 2.35 + 0.7) * 28).toFixed(1);
        const oy = (Math.cos(idx * 1.95 + 1.1) * 34).toFixed(1);
        return '<span class="wc" style="--ci:' + idx + ';--cu:' + cu + ';--ox:' + ox + 'px;--oy:' + oy + 'px">' + ch + '</span>';
      }).join('');
    };
    worldWipes = [];
    wipeSpecs.forEach(sp => {
      const target = qs(sp.sel);
      if (!target || qs('.' + sp.cls)) return;
      const el = document.createElement('div');
      el.className = 'world-wipe ' + sp.cls;
      el.setAttribute('aria-hidden', 'true');
      el.style.setProperty('--p', '0');
      el.style.setProperty('--heat', '0');
      const escAttr = s => String(s || '').replace(/[&"<>]/g, c => ({ '&': '&amp;', '"': '&quot;', '<': '&lt;', '>': '&gt;' }[c]));
      const isEnNow = lang === 'en';
      el.innerHTML =
        '<div class="wipe-stage">' +
          '<div class="wipe-layer is-from w-' + sp.from + '">' +
            '<div class="wipe-decor"></div>' +
            '<div class="container wipe-copy">' +
              '<span class="wipe-kicker mono">' + sp.fromNum + ' // DEPARTING</span>' +
              '<div class="wipe-title" data-text="' + escAttr(sp.fromTitle) + '">' + splitWipeChars(sp.fromTitle) + '</div>' +
              '<span class="wipe-sub mono">' + escAttr(sp.fromSub) + '</span>' +
              '<p class="wipe-verse" data-zh="' + escAttr(sp.fromVerse) + '" data-zh-poet="' + escAttr(sp.fromPoet) + '" data-en="' + escAttr(sp.fromVerseEn) + '" data-en-poet="' + escAttr(sp.fromPoetEn) + '"><span>' + escAttr(isEnNow ? ('“' + sp.fromVerseEn + '”') : sp.fromVerse) + '</span><cite>— ' + escAttr(isEnNow ? sp.fromPoetEn : sp.fromPoet) + '</cite></p>' +
            '</div>' +
          '</div>' +
          '<div class="wipe-layer is-to w-' + sp.to + '">' +
            '<div class="wipe-decor"></div>' +
            '<div class="container wipe-copy">' +
              '<span class="wipe-kicker mono">' + sp.toNum + ' // ENTERING</span>' +
              '<div class="wipe-title" data-text="' + escAttr(sp.toTitle) + '">' + splitWipeChars(sp.toTitle) + '</div>' +
              '<span class="wipe-sub mono">' + escAttr(sp.toSub) + '</span>' +
              '<p class="wipe-verse" data-zh="' + escAttr(sp.toVerse) + '" data-zh-poet="' + escAttr(sp.toPoet) + '" data-en="' + escAttr(sp.toVerseEn) + '" data-en-poet="' + escAttr(sp.toPoetEn) + '"><span>' + escAttr(isEnNow ? ('“' + sp.toVerseEn + '”') : sp.toVerse) + '</span><cite>— ' + escAttr(isEnNow ? sp.toPoetEn : sp.toPoet) + '</cite></p>' +
            '</div>' +
          '</div>' +
          '<div class="wipe-blade">' +
            '<span class="wipe-line"></span>' +
            '<span class="wipe-readout mono"><i></i><span>' + sp.code + '</span><b class="wipe-pct">00%</b></span>' +
          '</div>' +
        '</div>';
      target.parentNode.insertBefore(el, target);
      const mapChars = (sel, text) => {
        const spans = qsa(sel + ' .wipe-title .wc', el);
        const raw = Array.from(text);
        return spans.map((span, idx) => ({ el: span, ch: raw[idx] || '', isSpace: raw[idx] === ' ' }));
      };
      worldWipes.push({
        el,
        fx: sp.fx,
        pctEl: qs('.wipe-pct', el),
        fromChars: mapChars('.is-from', sp.fromTitle),
        toChars: mapChars('.is-to', sp.toTitle),
        from: sp.from,
        to: sp.to,
        fromDark: sp.fromDark,
        toDark: sp.toDark,
        lastP: -1,
        lastPct: -1
      });
    });
    worldDefs = [
      [qs('#research'), 'chrome'],
      [qs('#systems'), 'stars'],
      [qs('#ideas'), 'holo'],
      [qs('#methods'), 'cyber'],
      [qs('#about'), 'vapor']
    ].filter(pair => pair[0]).map(pair => [pair[1], pair[0]]);
    html.dataset.world = activeWorld;
    html.dataset.cursorWorld = activeCursorWorld;
  }

  /* Mount interactive workstation DOM nodes AFTER i18nTargets resolves original HTML paths */
  function mountWorkstationDOM() {
    const navRight = qs('.nav-right');
    const motionBtn = qs('#motionToggle');
    if (navRight && !qs('#sfxToggle')) {
      const sfxBtn = document.createElement('button');
      sfxBtn.className = 'sfx-toggle mono';
      sfxBtn.id = 'sfxToggle';
      sfxBtn.type = 'button';
      sfxBtn.setAttribute('aria-pressed', 'false');
      sfxBtn.title = 'Toggle subtle UI sound';
      sfxBtn.textContent = 'SFX OFF';
      navRight.insertBefore(sfxBtn, motionBtn || navRight.firstChild);
    }

    const rTop = qs('.research-top');
    const rCtrl = rTop && qs('.research-ctrl', rTop);
    if (rTop && !qs('#researchViewSwitch')) {
      const sw = document.createElement('div');
      sw.className = 'view-switch mono';
      sw.id = 'researchViewSwitch';
      sw.setAttribute('role', 'tablist');
      sw.setAttribute('aria-label', '研究视图切换');
      sw.innerHTML =
        '<button type="button" class="view-btn active" data-view="gallery" role="tab" aria-selected="true">GALLERY</button>' +
        '<button type="button" class="view-btn" data-view="graph" role="tab" aria-selected="false">GRAPH</button>';
      rTop.insertBefore(sw, rCtrl || null);
    }

    const rSticky = qs('#researchSticky');
    if (rSticky && !qs('#researchGraphWrap')) {
      const wrap = document.createElement('div');
      wrap.className = 'research-graph-wrap container';
      wrap.id = 'researchGraphWrap';
      wrap.hidden = true;
      wrap.innerHTML =
        '<div class="research-graph-stage" id="researchGraphStage">' +
          '<canvas class="research-graph-canvas" id="researchGraphCanvas" aria-label="研究脉络知识图谱"></canvas>' +
          '<div class="graph-legend mono" id="graphLegend">' +
            '<span><i style="--dot:#8fb8ff"></i>Spatial / Robotics</span>' +
            '<span><i style="--dot:#d4a6ff"></i>Inference Geometry</span>' +
            '<span><i style="--dot:#8ff0ff"></i>Eval &amp; Simulation</span>' +
            '<span class="graph-tip">DRAG NODES · CLICK TO OPEN</span>' +
          '</div>' +
          '<div class="graph-hover-card" id="graphHoverCard" aria-hidden="true"></div>' +
        '</div>';
      rSticky.insertBefore(wrap, qs('#researchTrack', rSticky) || null);
    }

    if (!qs('#imgLightbox')) {
      const lb = document.createElement('div');
      lb.className = 'img-lightbox';
      lb.id = 'imgLightbox';
      lb.setAttribute('aria-hidden', 'true');
      lb.setAttribute('role', 'dialog');
      lb.setAttribute('aria-modal', 'true');
      lb.setAttribute('aria-label', '论文插图放大预览');
      lb.innerHTML =
        '<div class="img-lightbox-backdrop" data-lb-close></div>' +
        '<div class="img-lightbox-body">' +
          '<button class="img-lightbox-close mono" type="button" data-lb-close aria-label="关闭预览">CLOSE [ESC]</button>' +
          '<img id="imgLightboxImg" alt="">' +
          '<p class="img-lightbox-cap mono" id="imgLightboxCap"></p>' +
        '</div>';
      body.appendChild(lb);
    }

    if (!qs('#floatTab')) {
      const ft = document.createElement('div');
      ft.className = 'float-tab mono';
      ft.id = 'floatTab';
      ft.setAttribute('role', 'button');
      ft.setAttribute('tabindex', '0');
      ft.setAttribute('aria-label', '打开悬浮控制台与对话助手 (⌘K)');
      ft.title = '拖动移动 · 点击打开控制台 / 对话 (⌘K)';
      ft.innerHTML =
        '<span class="float-wave" aria-hidden="true"><i></i><i></i><i></i></span>' +
        '<span class="float-tab-label">控制台 · 对话</span>' +
        '<span class="float-quick">' +
          '<button type="button" class="float-quick-btn" data-quick-mode="console">⌘ 控制台</button>' +
          '<button type="button" class="float-quick-btn" data-quick-mode="chat">✦ 对话</button>' +
        '</span>' +
        '<kbd class="float-tab-kbd">⌘K</kbd>';
      body.appendChild(ft);
    }

    if (!qs('#cmdOverlay')) {
      const ov = document.createElement('div');
      ov.className = 'cmd-overlay';
      ov.id = 'cmdOverlay';
      ov.setAttribute('aria-hidden', 'true');
      ov.innerHTML =
        '<div class="cmd-backdrop" id="cmdBackdrop" aria-hidden="true"></div>' +
        '<div class="cmd-dialog" id="cmdDialog" role="dialog" aria-modal="false" aria-label="Floating Research Workstation & AI Chat">' +
          '<span class="dock-hud-corners" aria-hidden="true"></span>' +
          '<div class="dock-bar" id="dockBar">' +
            '<div class="dock-brand">' +
              '<span class="dock-grip" aria-hidden="true">⋮⋮</span>' +
              '<span class="dock-dot" aria-hidden="true"></span>' +
              '<span class="dock-title mono" id="dockTitle">研究控制台</span>' +
            '</div>' +
            '<div class="dock-modes mono" id="dockModes" role="tablist" aria-label="模式切换">' +
              '<span class="dock-mode-pill" id="dockModePill" aria-hidden="true"></span>' +
              '<button type="button" class="dock-mode-btn active" data-dock-mode="console" role="tab" aria-selected="true">控制台</button>' +
              '<button type="button" class="dock-mode-btn" data-dock-mode="chat" role="tab" aria-selected="false">对话助手</button>' +
            '</div>' +
            '<div class="dock-ctrls">' +
              '<button type="button" class="dock-ctrl-btn" id="dockResetPos" title="重置位置" aria-label="重置悬浮位置"><svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true"><circle cx="8" cy="8" r="3.5"/><path d="M8 1.5v2M8 12.5v2M1.5 8h2M12.5 8h2"/></svg></button>' +
              '<button type="button" class="dock-ctrl-btn" id="dockMinBtn" title="收起为悬浮标签 (ESC)" aria-label="收起控制台"><svg viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M3.5 8h9"/></svg></button>' +
            '</div>' +
          '</div>' +
          '<div class="cmd-pane cmd-pane-console" id="cmdPaneConsole">' +
            '<div class="cmd-head">' +
              '<span class="cmd-prompt mono">&gt;_</span>' +
              '<input type="text" id="cmdInput" class="cmd-input" placeholder="搜索论文、系统、想法、指标或指令…" autocomplete="off" spellcheck="false">' +
              '<button type="button" id="cmdClear" class="cmd-clear" aria-label="清空搜索">×</button>' +
              '<kbd class="cmd-esc mono">ESC</kbd>' +
            '</div>' +
            '<div class="cmd-tabs" id="cmdTabs" role="tablist" aria-label="检索范围"></div>' +
            '<div class="cmd-body">' +
              '<div class="cmd-list" id="cmdList" role="listbox"></div>' +
              '<aside class="cmd-preview" id="cmdPreview" aria-label="实时预览"></aside>' +
            '</div>' +
          '</div>' +
          '<div class="cmd-pane cmd-pane-chat" id="cmdPaneChat" hidden>' +
            '<div class="chat-feed" id="chatFeed" aria-live="polite"></div>' +
            '<div class="chat-composer">' +
              '<div class="chat-composer-pill">' +
                '<input type="text" id="chatInput" class="chat-input" placeholder="问论文细节、对比两篇工作，或直接下达指令…" autocomplete="off" spellcheck="false">' +
                '<button type="button" id="chatClear" class="chat-clear-btn mono" title="清空对话" aria-label="清空对话">↺</button>' +
                '<button type="button" id="chatSend" class="chat-send mono" title="发送 (Enter)" aria-label="发送消息">↑</button>' +
              '</div>' +
            '</div>' +
          '</div>' +
          '<div class="cmd-foot mono">' +
            '<span class="cmd-foot-status" id="cmdFootStatus">00 HERO · 00%</span>' +
            '<span class="cmd-foot-hints" id="cmdFootHints"><span>↑↓ 导航</span><span>Tab 分类</span><span>↵ 执行</span></span>' +
            '<span id="cmdFootCount">0 / 0</span>' +
          '</div>' +
          '<div class="dock-resize" id="dockResize" aria-hidden="true"></div>' +
        '</div>';
      body.appendChild(ov);
    }

    // Bilingual poetry epigraphs (Classical Chinese in ZH · Classic English poetry in EN)
    const secVerses = [
      ['#hero .hero-actions', '俱怀逸兴壮思飞，欲上青天览明月。', '李白', 'To strive, to seek, to find, and not to yield.', 'Alfred, Lord Tennyson', 'is-paper'],
      ['#research .research-intro .sec-lead', '滟滟随波千万里，何处春江无月明。', '张若虚', 'The tide is full, the moon lies fair upon the straits.', 'Matthew Arnold', 'is-chrome'],
      ['#systems .sec-head .sec-lead', '星垂平野阔，月涌大江流。', '杜甫', 'Ye stars! which are the poetry of heaven!', 'Lord Byron', 'is-stars'],
      ['#ideas .sec-head .sec-lead', '云销雨霁，彩彻区明。', '王勃', 'Life, like a dome of many-coloured glass, stains the white radiance of Eternity.', 'Percy Bysshe Shelley', 'is-holo'],
      ['#methods .sec-lead', '东风夜放花千树，更吹落、星如雨。', '辛弃疾', 'Do not go gentle into that good night. Rage, rage against the dying of the light.', 'Dylan Thomas', 'is-cyber'],
      ['#about .about-bio:last-of-type', '落霞与孤鹜齐飞，秋水共长天一色。', '王勃', 'Whose dwelling is the light of setting suns, and the round ocean and the living air.', 'William Wordsworth', 'is-vapor']
    ];
    secVerses.forEach(([sel, zh, zhPoet, en, enPoet, cls]) => {
      const anchor = qs(sel);
      if (!anchor || (anchor.nextElementSibling && anchor.nextElementSibling.classList.contains('sec-verse'))) return;
      const p = document.createElement('p');
      p.className = 'sec-verse ' + cls;
      p.dataset.zh = zh;
      p.dataset.zhPoet = zhPoet;
      p.dataset.en = en;
      p.dataset.enPoet = enPoet;
      p.innerHTML = '<span></span><cite></cite>';
      anchor.insertAdjacentElement('afterend', p);
    });

    const footerEl = qs('.footer');
    if (footerEl && !qs('#footerVerse', footerEl)) {
      const fv = document.createElement('p');
      fv.className = 'footer-verse container';
      fv.id = 'footerVerse';
      fv.dataset.zh = '行到水穷处，坐看云起时。';
      fv.dataset.zhPoet = '王维《终南别业》';
      fv.dataset.en = 'We shall not cease from exploration, and the end of all our exploring will be to arrive where we started and know the place for the first time.';
      fv.dataset.enPoet = 'T. S. Eliot';
      fv.innerHTML = '<span></span><cite></cite>';
      footerEl.appendChild(fv);
    }

    syncVersesLang = () => {
      const isEn = lang === 'en';
      qsa('.wipe-verse').forEach(el => {
        const sp = qs('span', el), ct = qs('cite', el);
        if (sp) sp.textContent = isEn ? ('“' + (el.dataset.en || '') + '”') : (el.dataset.zh || '');
        if (ct) ct.textContent = '— ' + (isEn ? (el.dataset.enPoet || '') : (el.dataset.zhPoet || ''));
      });
      qsa('.sec-verse, #footerVerse').forEach(el => {
        const sp = qs('span', el), ct = qs('cite', el);
        if (sp) sp.textContent = isEn ? ('“' + (el.dataset.en || '') + '”') : ('「' + (el.dataset.zh || '') + '」');
        if (ct) ct.textContent = '— ' + (isEn ? (el.dataset.enPoet || '') : (el.dataset.zhPoet || ''));
      });
      const lv = qs('#loaderVerse');
      if (lv) {
        const sp = qs('span', lv), ct = qs('cite', lv);
        if (sp) sp.textContent = isEn ? '“To see a World in a Grain of Sand, And a Heaven in a Wild Flower.”' : '问渠那得清如许，为有源头活水来。';
        if (ct) ct.textContent = isEn ? '— William Blake' : '— 朱熹';
      }
    };
    syncVersesLang();
  }

  function boot() {
    mountWorkstationDOM();
    SFX.init();
    window.__archiveOpenPaper = id => openPaper(id, null, null);
    window.__archiveOpenSystem = id => openSystem(id, null, null);
    window.__archiveOpenIdea = id => openIdea(id, null, null);
    window.__archiveOpenMethodLab = (idx, trigger, evt) => openMethodLab(idx, trigger, evt);
    window.__archiveSFX = SFX;
    applyLanguage(lang, { initial: true });
    initCyberUI();
    syncVersesLang();
    initSectionThemes();
    initIdeasInteractive();
    initLightbox();
    initResearchGraph();
    initCommandPalette();
    initCursor();
    initMagnetic();
    initTilt();
    initImages();
    initCardVideoPreviews();
    if (!motionOn) {
      applyMotionState(true);
      if (window.WorldTransit && window.WorldTransit.setMotion) window.WorldTransit.setMotion(false);
      Field.init();
      startScrollLoop();
      syncWorldState();
      runLoader();
      return;
    }
    applyMotionState(true);
    if (revealIO) revealEls.forEach(el => { if (!el.classList.contains('in')) revealIO.observe(el); });
    Field.init();
    syncResearch();
    startScrollLoop();
    runLoader();
    updateCursorLoop();
    // re-measure after fonts/images settle
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { syncResearch(); if (motionOn) onScroll(); });
    window.addEventListener('load', () => { syncResearch(); if (motionOn) onScroll(); });
  }

  let cursorLoopActive = false;
  function updateCursorLoop() {
    if (!finePointer || !cursor || !motionOn || cursorLoopActive) return;
    cursorLoopActive = true;
    const loop = () => {
      if (!motionOn || document.hidden) { cursorLoopActive = false; return; }
      updateCursor();
      if (Math.abs(cur.x - cur.rx) < 0.05 && Math.abs(cur.y - cur.ry) < 0.05) {
        cur.rx = cur.x; cur.ry = cur.y;
        cursor.style.setProperty('--rx', cur.rx.toFixed(1) + 'px');
        cursor.style.setProperty('--ry', cur.ry.toFixed(1) + 'px');
        cursorLoopActive = false;
        return;
      }
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

})();
