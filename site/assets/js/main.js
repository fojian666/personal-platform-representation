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

  function updatePaperFocus() {
    if (!motionOn) return;
    const vw = window.innerWidth, cx = vw / 2;
    const span = Math.max(1, vw * 0.58);
    papers.forEach(p => {
      const r = p.getBoundingClientRect();
      if (!r.width) return;
      const d = Math.abs(r.left + r.width / 2 - cx);
      p.style.setProperty('--off', clamp(d / span, 0, 1).toFixed(3));
    });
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
    window.addEventListener('resize', () => { updateSysCounterFromScroll(); }, { passive: true });
    requestAnimationFrame(updateSysCounterFromScroll);
  }

  /* ------------------------------------------------------------
     2. Paper dialog data
     ------------------------------------------------------------ */
  const PAPER_DATA_ZH = {
    p1: {
      num: "01",
      kicker: "空间模拟 / GIS",
      title: "ParcelBridge-CA",
      subtitle: "融合规划审批文本与元胞自动机的城市扩展模拟研究",
      status: "投稿包完成",
      img: "assets/img/p1-parcelbridge.webp",
      pdf: "papers/p1-parcelbridge-ca.pdf",
      video: "videos/p1-parcelbridge.mp4",
      videoPreview: "videos/p1-parcelbridge-preview.mp4",
      videoCaption: "演示视频：ParcelBridge-CA 语义-空间解耦流水线、三大洲六城尺度对齐与 0.95√s_c 多地类校准（30s）。",
      alt: "ParcelBridge-CA 框架总览图",
      caption: "Figure: ParcelBridge-CA architecture, English submission pack.",
      problem: "土地的变化常常先写在纸上：一纸施工许可、一份供地批文，已经透露哪块地将在何时醒来。传统元胞自动机却只读历史覆被与区位因子，看不见这些尚未落地的意图。把大模型直接请进来，又会撞上三重暗礁：它会编造坐标；批文的空间载体、时间窗与新增斑块尺度彼此错位；老城翻修的存量噪声与多地类的维持惯性，又会淹没真正的外围信号。怎样让纸面上的“已批未建”，在格网里被准确认出？",
      approach: [
        "让语义与空间各司其职：本地 Qwen3-4B 只读懂批文里的开发意向并指出原句；坐标投影、地块关联、审批时窗与生态红线，全交给确定性的 GIS。任何一步校验失败，文本权重便归零，退回无文本的基线；台账已有规范法定工程代码时，不惊动模型。",
        "先辨认土地以何种形态生长：看训练期的转化富集比 E[R] 与新增斑块尺度——细碎处绑定法定地块，连片处改以 150 m 点位缓冲；审批记录再按中窗对齐，既追得上施工，也等得起滞后。",
        "为惯性搭一座桥：在多地类 FLUS-CA 里，由背景维持概率定出 0.95√s_c 的平方根校准，让外围获批地块越过原类的维持门槛，而不必逐城重新调参。"
      ],
      metrics: [
        ["+153.6%", "斯塔滕岛二类 CA FoM 上界（叠加 Qwen3-4B）；基础方案 +145.9%"],
        ["0.3035", "墨尔本二类 CA FoM，越过逐像元 LLM-CA 基线"],
        ["+143.4% 至 +243.3%", "奥斯汀多地类 Type-FoM 提升区间（零缺口收敛 / 马尔可夫 1,000 轮）"],
        ["p = 0.0017", "连云港区级汇总与无文本基准 TOST 等价；跳过汇总后 +35.4%"]
      ],
      output: "从斯塔滕岛到墨尔本，从奥斯汀到连云港——六个研究区、三大洲，同一套评测。附发明专利申请文件、软件著作权 V1.0 与 14 套期刊投稿包；112/112 条主张都可回到原始 JSON。",
      tags: ["元胞自动机", "审批文本", "Qwen3-4B", "PostGIS", "0.95√s_c 校准"]
    },
    p2: {
      num: "02",
      kicker: "3D 视觉 / 空间推理",
      title: "Verso",
      subtitle: "单图遮挡感知物体落位的嵌套可行距离场",
      status: "工作论文 / 初稿（10 页）",
      img: "assets/img/p2-verso.webp",
      pdf: "papers/p2-verso.pdf",
      video: "videos/p2-verso.mp4",
      videoPreview: "videos/p2-verso-preview.mp4",
      videoCaption: "演示视频：Verso 单图遮挡感知落位与真实桌面零重训推演（ICME 2027 Demo）。",
      alt: "Verso 单图遮挡感知落位与一步微移示意",
      caption: "Figure: occlusion-aware placement and one-step correction on real tabletop data.",
      problem: "单张已校准的桌面照片，只肯交出桌面平面与可见的轮廓；每一件遮挡物的背面厚度、每一段被挡住的桌沿，都藏在同一族与图像相符的三维场景里。二维落位网络看不见厚度，像素级深度损失对不可见的背面又给不出梯度。能不能只借“放得成或放不成”的联合反馈，一步找到那个桌面容得下、物体碰不着、正面商标仍看得见的位置？",
      approach: [
        "把几何写进距离：用解析相机几何、不学一个参数地算出桌面包含与正面可见度；再用有符号欧氏距离变换 sEDT，把层层嵌套的安全区化成零交叉的距离场，让排序与一步微移在一枚 CPU 核心上完成。",
        "向看不见的地方要厚度：让联合落位的成败直接监督那层不可见的背面厚度包络（六维几何厚度包络），绕过像素级深度监督照不到的死角。",
        "在噪声里站稳：轻量接触射线融合与解析高斯误差传播，接住真实单目深度的抖动；未见过的尺寸、杂乱的实拍桌面，依然不晃。"
      ],
      metrics: [
        ["+7 至 +13 pp", "Hit@1 超过二维、VLM 与单目深度基线"],
        ["4.1 ms", "单核 CPU 完成排序与一步修正"],
        ["×2 以上", "大尺寸商品盒的一步修正成功率翻倍有余"],
        ["0 重训", "冻结权重即可跨相机迁移，无需 RGB-D 真值"]
      ],
      output: "在 YCB-Video、HOPE 与 NOCS REAL275 上走过一遍；零重训、纯 CPU / MPS 推理，可复现实验记录按需展开。",
      tags: ["可行距离场", "sEDT", "遮挡推理", "YCB-Video", "不确定性传播"]
    },
    p3: {
      num: "03",
      kicker: "机器人 / 桌面重排",
      title: "AnisoShift",
      subtitle: "利用观测射线不对称性的单视角桌面推挤落位规划",
      status: "在投 / 审稿中",
      img: "assets/img/p3-anisoshift.webp",
      pdf: "papers/p3-anisoshift.pdf",
      video: "videos/p3-anisoshift.mp4",
      videoPreview: "videos/p3-anisoshift-preview.mp4",
      videoCaption: "演示视频：AnisoShift 真实 RGB-D 桌面推挤对比、三侧观测射线余量与 7-DoF Franka 闭环推演（30s）。",
      alt: "AnisoShift 观测射线不对称与局部推挤规划示意",
      caption: "Figure: hidden-back clashes and safe make-room pushes on NOCS and HOPE scenes.",
      problem: "在杂乱桌面上只凭一帧 RGB-D 为物体腾一处落位，是一个两难：忽略遮挡后方的碰撞，余量便为零；各向同性地膨胀，又把通道堵死。真实世界里，可见性的缺口沿视线方向拉得很长、呈强不对称——能否把这份方向性写进几何与线性规划，用最小的推挤代价，换一个安全的落位？",
      approach: [
        "三侧射线余量：从真实 RGB-D 里估计物体背后与两侧 scene-disjoint 的支持缺口，把它们写成固定法向的凸多边形约束，保住观测射线的不对称。",
        "单调主动集线性规划：让余量进入线性规划，求最小推挤；若不可行，由 Phase-I 对偶引导局部分离轴修复；再用扫掠足迹图确认推挤顺序无环。",
        "系统级验证：在 HOPE-val 与 NOCS REAL275 的真实桌面、浮空推杆，以及 100 个场景的 7-DoF Franka 仿真里，走完端到端闭环。"
      ],
      metrics: [
        ["+19.25 pp", "端到端成功率对比各向同性基线（±12 cm 内）"],
        ["4.50×", "真实数据中，背后支持缺口相对侧向的最大宽度比"],
        ["+21.9 pp", "Franka 严格成功提升；扰动减少 93%–95%"],
        ["13-54 ms", "NOCS / HOPE 场景的规划耗时"]
      ],
      output: "投稿包里附中英文对照精读稿、三位盲审专家意见，以及一份法证一致性审计报告。",
      tags: ["RGB-D", "线性规划", "遮挡推理", "桌面重排", "Franka 仿真"]
    },
    p4: {
      num: "04",
      kicker: "扩散模型 / 概念擦除",
      title: "CentraGate",
      subtitle: "突破扩散模型连续概念擦除三难困境的均值中心化双尺度门控投影",
      status: "稿件 / 修改中",
      img: "assets/img/p4-centragate.webp",
      pdf: "papers/p4-centragate.pdf",
      video: "videos/p4-centragate.mp4",
      videoPreview: "videos/p4-centragate-preview.mp4",
      videoCaption: "演示视频：CentraGate 真实 SDXL/SD 1.5 埃菲尔铁塔目标擦除、T=100~1000 未见概念零误伤、DINOv2 扩展曲线与双尺度门控机制（30s）。",
      alt: "CentraGate 与基线在未见提示保真、组合保留、改写擦除上的定性对比",
      caption: "Figure: real SD 1.5 and SDXL generations under T = 100 and T = 1000 erasure banks.",
      problem: "真正部署时，概念库总是越擦越长，T 远大于 1，而模型不能重训：闭式线性权重编辑会撞上“线性张成天花板”，未见过的概念随之失真，图像保真一并滑落；整句语义过滤会误伤共现的保留实体；只改 token 的门控又漏掉改写的间接指代。能不能冻结 U-Net，只在推理期亮起门控，同时做到擦得掉、保得住、可恢复？",
      approach: [
        "“线性张成墙”：证明任意线性交叉注意力权重编辑，在连续擦除下都会落到同一堵不可见概念失真墙；并给出 60 秒可读完的诊断证明。",
        "均值中心化双尺度门控：在 500 条不交叠的无标签短语上估计均值、移去 CLIP 各向异性的锥；token 级的局部定位护住共现实体，EOS 的全局归因捕捉无词面重叠的改写。",
        "O(1) 精确选择性恢复：模块化概念库只要删去对应的一行，那个概念便完整归来，对其余 T-1 个概念零干扰；门控开销只添 +1.44 ms（0.11%）。"
      ],
      metrics: [
        ["0.9421 vs 0.8022", "T=100 未见提示 ImgSim，对比 DP-PriorLock（p=0.0001）"],
        ["+0.0770", "组合保留 CompR：0.2729 对 0.1960（p=0.0001）"],
        ["0.2184→0.1946", "改写提示上的擦除指标 Para（SD 1.5，T=100）"],
        ["0.97-0.98", "T 从 10 到 100，未见提示保真几乎不随库增大而走低"]
      ],
      output: "在真实 SD 1.5 / SDXL 上生成评测：T=100 时 480 张 512×512 图像、独立 CLIP-ViT-B/32；U-Net 权重 100% 冻结。",
      tags: ["扩散模型", "概念擦除", "CLIP 各向异性", "子空间投影", "零权重编辑"]
    },
    p5: {
      num: "05",
      kicker: "NLP / 讽刺识别",
      title: "UNMUTE",
      subtitle: "超越阈值：用稀疏 MLP 掩码让大语言模型中的反讽重新发声",
      status: "投稿版 / 合作完成",
      img: "assets/img/p5-unmute.webp",
      pdf: "papers/p5-unmute.pdf",
      video: "videos/p5-unmute.mp4",
      videoPreview: "videos/p5-unmute-preview.mp4",
      videoCaption: "演示视频：UNMUTE 128 条无标签提示偏移检测、末层稀疏 MLP 掩码与跨十检查点净纠正结果（30s）。",
      alt: "UNMUTE 稀疏 MLP 掩码与读出分数重排机制示意",
      caption: "Figure: Beyond the Threshold, UNMUTE sparse MLP mask overview.",
      problem: "指令微调之后，模型本可以把讽刺样例排得更准，默认阈值下的 F1 反而更低：分数像潮水一样整体偏移，默认决策把许多反讽按成了字面义。能否不更新任何权重，也不为每个模型重新标注数据，只把这道偏移轻轻拨回？",
      approach: [
        "带符号的激活加权读出投影：只需 128 条无标签提示，便判定分数偏移的方向；再按带符号的激活加权读出投影，为最后一层 MLP 单元排定次序。",
        "一枚固定稀疏掩码：选定固定大小的稀疏掩码，跨所有输入保持不变，不改模型权重；明文提示、4-bit NF4 量化与任务标签下都可落子。",
        "跨基座与跨协议：三个反讽基准、十个检查点、多个基座家族；并坦率检验这份收益对读出协议的依赖。"
      ],
      metrics: [
        ["+45,530", "十个检查点合计，净纠正的严格反转次数"],
        ["+6.59 pp", "平衡准确率提升（总准确率 -1.14）"],
        ["128 条", "无标签提示即可定偏移方向与掩码"],
        ["1.10 倍", "净纠正量超过所测的 Residual Steering 基线"]
      ],
      output: "附补充材料与可复现实验配置；这份收益明确依赖读出协议，我们只把它写成有条件的回升，而非无条件的普适提升。",
      tags: ["讽刺识别", "MLP 干预", "稀疏掩码", "阈值偏移", "跨基座"]
    },
    p6: {
      num: "06",
      kicker: "NLP / 情感评测",
      title: "Relief",
      subtitle: "How You Ask Changes What You Measure: 大模型释然判断中的读出依赖",
      status: "工作论文 / 初稿完成",
      pdf: "papers/p6-relief.pdf",
      img: "assets/img/p6-readout.webp",
      video: "videos/p6-relief.mp4",
      videoPreview: "videos/p6-relief-preview.mp4",
      videoCaption: "演示视频：VCB-150 最小对不对称、M1 二元到 M2 细粒度读出跃升、结构化事实闭合与外部语料验证（30s）。",
      alt: "四阶段行为协议诊断总览：VCB-150 最小对、M1/M2 读出、结构化事实检查与外部验证",
      caption: "Figure: four-stage behavioral protocol diagnostic — VCB-150 minimal pairs, M1/M2 readouts, structured elicitation, and external validation (draft).",
      problem: "同一场暴雨，落在两个人身上是两种天气：盼着团聚的人听见失望，厌倦应酬的人听见释然。故事、定义、六个情绪词都未改，只把“正 / 负”二选一换成从六种具体情绪里挑一个，判断便翻了面。是模型没有读懂，还是提问的方式，悄悄改写了被测量的东西？",
      approach: [
        "VCB-150 最小对：30 个日常场景 × 5 种条件，共 150 题；表面负面的事件不动，只改主角先前的处境，配成负担取消（NEG-CANCEL）、正向非典型（POS-ATYP）、负面叠加（NEG-COMP）与规范对照。10 位读者答两份问卷，分清“相较未发生的反事实变化”与“事件之后的整体感受”。",
        "四阶段行为诊断：二元与思维链基线（Exp 1）→ 同一张六情绪词表下的 M1 二元与 M2 细粒度映射（Module 1）→ 同轮结构化事实诱发 PriorState / EventEffect / FinalValence（Module 2）→ 外部语料 crowd-enVENT 1,200 条与 EBS 150 事件 × 5 情绪（Module 3）。",
        "把代价与边界一并摊开：90 条负面标签对照逐题数 wrong→right / right→wrong；比较 AUROC、F1 与阈值扫描上界；再查第四模型家族 Phi-4-14B、提示改写、OLMo-2 从基座到 SFT→DPO→Instruct 的轨迹、13 情绪扩展与量化稳健性。"
      ],
      metrics: [
        ["83.3%–100% → 0%–50%", "四种对照近乎饱和；负担取消 NEG-CANCEL 却跌到 0%–50%（二元与思维链基线）"],
        ["+23.3 至 +40.0 pp", "同故事、同六情绪词表：M1 二元 → M2 细粒度在 3/4 核心模型上回升；NEG-CANCEL 零题级回退"],
        ["0 / 20–22", "同轮结构化事实检查：中间事实全对且终答可解析时，三个改进模型的最终极性错误数"],
        ["88.9% vs 52.1%", "crowd-enVENT 上 Mistral-7B 的 M2 极性准确率与精确释然召回率：极性对了，仍可能认错具体情绪"]
      ],
      output: "VCB-150、crowd-enVENT（1,200 条，7 模型 4 家族）与 EBS（150 事件 × 5 情绪，3,000 次评估）三方会合；并附协议依赖评测的报告规范。行为层面的诊断，未改权重或激活；初稿完成，尚未投稿。",
      tags: ["读出依赖", "最小对", "结构化诱发", "构念效度", "外部验证"]
    }
  };

  const PAPER_DATA_EN = {
    p1: {
      num: "01",
      kicker: "Spatial Simulation / GIS",
      title: "ParcelBridge-CA",
      subtitle: "Fusing planning-permit text with cellular automata for urban expansion simulation",
      status: "Submission package ready",
      img: "assets/img/p1-parcelbridge.webp",
      pdf: "papers/p1-parcelbridge-ca.pdf",
      video: "videos/p1-parcelbridge.mp4",
      videoPreview: "videos/p1-parcelbridge-preview.mp4",
      videoCaption: "Demo video: ParcelBridge-CA decoupled LLM–PostGIS pipeline, six-city scale alignment, and 0.95√s_c multi-class calibration (30s).",
      alt: "ParcelBridge-CA framework overview",
      caption: "Figure: ParcelBridge-CA architecture, English submission pack.",
      problem: "Land changes first on paper: a construction permit, a land-supply approval already whispers where and when the next parcel will wake. Conventional cellular automata read only historical cover and locational drivers; they cannot hear intentions not yet built. Inviting a large language model in directly runs onto three reefs: it invents coordinates; the spatial carrier, time window, and new-patch scale of permits fall out of step; and infill renovation plus strong persistence across land classes drowns the true peripheral signal. Can the “approved but not yet built” on paper be recognised, accurately, in the grid?",
      approach: [
        "Let meaning and space keep to their own work: a local Qwen3-4B only reads development intent and quotes the source line; coordinate projection, parcel linkage, permit windows, and ecological red lines stay entirely with deterministic GIS. If any check fails, the text weight falls to zero and the no-text baseline returns; when statutory codes already exist in the ledger, the model is never woken.",
        "Read how the land grows before modelling it: from the training-period enrichment ratio E[R] and new-patch scale, fragmented growth binds to statutory parcels while contiguous sprawl takes a 150 m point buffer; permit records align to a middle window, close enough to construction yet patient with its lag.",
        "Build a bridge across inertia: in multi-class FLUS-CA, a square-root calibration 0.95√s_c set from background persistence lets permitted peripheral parcels cross their old-class threshold, without retuning for each city."
      ],
      metrics: [
        ["+153.6%", "Staten Island binary CA FoM upper bound (with Qwen3-4B); base variant +145.9%"],
        ["0.3035", "Melbourne binary CA FoM, past the per-pixel LLM-CA baseline"],
        ["+143.4% to +243.3%", "Austin multi-class Type-FoM gain (zero-gap convergence / Markov 1,000 rounds)"],
        ["p = 0.0017", "Lianyungang district aggregation equivalent to the no-text baseline (TOST); skipping aggregation gives +35.4%"]
      ],
      output: "From Staten Island to Melbourne, from Austin to Lianyungang—six study areas across three continents, one evaluation harness. With an invention patent application, software copyright V1.0, and 14 journal submission packages; all 112/112 claims trace back to raw JSON.",
      tags: ["Cellular automata", "Permit text", "Qwen3-4B", "PostGIS", "0.95√s_c calibration"]
    },
    p2: {
      num: "02",
      kicker: "3D Vision / Spatial Reasoning",
      title: "Verso",
      subtitle: "Nested feasible distance fields for occlusion-aware object placement from a single image",
      status: "Working paper / draft (10 pages)",
      img: "assets/img/p2-verso.webp",
      pdf: "papers/p2-verso.pdf",
      video: "videos/p2-verso.mp4",
      videoPreview: "videos/p2-verso-preview.mp4",
      videoCaption: "Demo video: Verso occlusion-aware placement and zero-retraining real tabletop rollout (ICME 2027 Demo).",
      alt: "Verso occlusion-aware placement and one-step correction",
      caption: "Figure: occlusion-aware placement and one-step correction on real tabletop data.",
      problem: "A single calibrated tabletop image gives up only the table plane and the visible contours; the back thickness of every occluder, the hidden edge of the table, live inside a family of 3D scenes consistent with that one picture. 2D placement networks cannot see thickness, and pixel-wise depth losses have zero gradient over the occluded back. Can joint success/failure feedback alone supervise a one-step placement that the table contains, collisions avoid, and the front label still shows?",
      approach: [
        "Write geometry into distance: analytic camera geometry gives table containment and front visibility with no learned parameter; a signed Euclidean distance transform (sEDT) then turns the nested safe region into a zero-crossing distance field, so ranking and one-step correction run on a single CPU core.",
        "Ask thickness of the unseen: joint placement success and failure supervise the unseen back-thickness envelope (a six-dimensional geometric thickness envelope) directly, slipping past the blind spot of pixel-wise depth supervision.",
        "Stand firm in noise: lightweight contact-ray fusion with analytic Gaussian error propagation absorbs the tremor of real monocular depth, staying steady on unseen sizes and cluttered real tables."
      ],
      metrics: [
        ["+7 to +13 pp", "Hit@1 over 2D, VLM and monocular-depth baselines"],
        ["4.1 ms", "Single-core CPU sorting and one-step correction"],
        ["More than 2x", "One-step correction success on large retail boxes, more than doubled"],
        ["Zero retraining", "Frozen weights transfer across cameras; no RGB-D ground truth needed"]
      ],
      output: "Tested across YCB-Video, HOPE and NOCS REAL275; zero retraining, CPU/MPS inference only, with reproducible experiment records available on request.",
      tags: ["Feasible distance field", "sEDT", "Occlusion reasoning", "YCB-Video", "Uncertainty propagation"]
    },
    p3: {
      num: "03",
      kicker: "Robotics / Tabletop Rearrangement",
      title: "AnisoShift",
      subtitle: "Exploiting viewing-ray asymmetry for single-view tabletop push-to-place planning",
      status: "Submitted / under review",
      img: "assets/img/p3-anisoshift.webp",
      pdf: "papers/p3-anisoshift.pdf",
      video: "videos/p3-anisoshift.mp4",
      videoPreview: "videos/p3-anisoshift-preview.mp4",
      videoCaption: "Demo video: AnisoShift real RGB-D tabletop push comparisons, three-sided viewing-ray margins, and 7-DoF Franka rollout (30s).",
      alt: "AnisoShift viewing-ray asymmetry and local push planning",
      caption: "Figure: hidden-back clashes and safe make-room pushes on NOCS and HOPE scenes.",
      problem: "To make room on a cluttered table from a single RGB-D frame is to stand between two failures: ignore collisions behind occlusion and the margin is zero; inflate isotropically and the corridor closes. In real scenes, the visibility deficit stretches along the viewing ray, strongly asymmetric. Can that directionality be written into geometry and a linear program—trading the fewest pushes for a safe place to land?",
      approach: [
        "Three-sided ray margins: scene-disjoint support deficits behind and beside each object are estimated from real RGB-D and written into fixed-normal convex-polygon constraints, keeping the viewing-ray asymmetry alive.",
        "Monotone active-set linear program: margins enter an LP for minimal pushes; when infeasible, Phase-I duals guide a local separating-axis repair, and a swept-footprint graph checks that the push order stays acyclic.",
        "System-level validation: an end-to-end closed loop on HOPE-val and NOCS REAL275 real tabletops, floating pushers, and 100-scene 7-DoF Franka rollouts."
      ],
      metrics: [
        ["+19.25 pp", "End-to-end success over isotropic baselines (within ±12 cm)"],
        ["4.50x", "Widest ratio of rear support deficit to lateral deficit in real data"],
        ["+21.9 pp", "Strict execution success on Franka; disturbances cut by 93%–95%"],
        ["13-54 ms", "Planning time on NOCS / HOPE scenes"]
      ],
      output: "The submission draft carries a bilingual close-reading note, three blind reviews, and a forensic consistency audit.",
      tags: ["RGB-D", "Linear programming", "Occlusion reasoning", "Tabletop rearrangement", "Franka simulation"]
    },
    p4: {
      num: "04",
      kicker: "Diffusion Models / Concept Erasure",
      title: "CentraGate",
      subtitle: "Breaking the continual erasure trilemma beyond the linear-span wall via mean-centered dual-scale gated projection",
      status: "Manuscript / in revision",
      img: "assets/img/p4-centragate.webp",
      pdf: "papers/p4-centragate.pdf",
      video: "videos/p4-centragate.mp4",
      videoPreview: "videos/p4-centragate-preview.mp4",
      videoCaption: "Demo video: CentraGate real SDXL/SD 1.5 target erasure (Eiffel Tower), T=100–1000 unseen-prompt preservation, DINOv2 scaling curve, and dual-scale gating (30s).",
      alt: "CentraGate qualitative comparison with baselines on unseen-prompt fidelity, composition retention, and paraphrase erasure",
      caption: "Figure: real SD 1.5 and SDXL generations under T = 100 and T = 1000 erasure banks.",
      problem: "In deployment, the erasure bank keeps growing—T far beyond 1—while the model cannot be retrained: closed-form linear weight editors hit the “linear-span wall”, unseen concepts distort, and image fidelity slips with them; whole-prompt semantic filters wound co-occurring retained entities; token-only gates miss indirect references under paraphrase. Can a frozen U-Net be gated only at inference, so that concepts are erased, the rest preserved, and any erased concept restored?",
      approach: [
        "The Linear-Span Wall: any linear cross-attention weight editor, under continual erasure, is shown to reach the same distortion wall for unseen concepts—with a diagnostic proof readable in sixty seconds.",
        "Mean-centered dual-scale gating: means estimated on 500 disjoint unlabeled phrases remove the cone of CLIP anisotropy; token-level localisation protects co-occurring entities, while global EOS attribution catches paraphrases with no lexical overlap.",
        "O(1) exact selective restoration: deleting one row from the modular concept bank returns that concept whole, with zero interference to the other T-1; gate overhead is just +1.44 ms (0.11%)."
      ],
      metrics: [
        ["0.9421 vs 0.8022", "Unseen-prompt ImgSim at T=100 against DP-PriorLock (p=0.0001)"],
        ["+0.0770", "Composition retention CompR: 0.2729 vs 0.1960 (p=0.0001)"],
        ["0.2184 to 0.1946", "Paraphrased erasure Para on SD 1.5, T=100"],
        ["0.97-0.98", "Unseen-prompt fidelity barely moves from T=10 to T=100"]
      ],
      output: "Real SD 1.5 / SDXL generations — 480 real 512x512 images at T=100, judged by an independent CLIP-ViT-B/32; 100% of U-Net weights stay frozen.",
      tags: ["Diffusion models", "Concept erasure", "CLIP anisotropy", "Subspace projection", "Zero weight editing"]
    },
    p5: {
      num: "05",
      kicker: "NLP / Sarcasm Detection",
      title: "UNMUTE",
      subtitle: "Beyond the Threshold: Unmuting Sarcasm in LLMs with Sparse MLP Masks",
      status: "Submission draft / with a collaborator",
      img: "assets/img/p5-unmute.webp",
      pdf: "papers/p5-unmute.pdf",
      video: "videos/p5-unmute.mp4",
      videoPreview: "videos/p5-unmute-preview.mp4",
      videoCaption: "Demo video: UNMUTE 128-prompt unlabeled shift detection, last-layer sparse MLP masking, and 10-checkpoint net rescues (30s).",
      alt: "UNMUTE sparse MLP mask and readout score offset mechanism",
      caption: "Figure: Beyond the Threshold, UNMUTE sparse MLP mask overview.",
      problem: "After instruction tuning, a model can rank sarcastic examples better than before, and still score a lower F1 at the default threshold: the scores drift like a tide, and the default cut reads much irony as literal. Can the offset be corrected without updating a single weight or re-labelling data for each model?",
      approach: [
        "Signed activation-weighted readout projection: 128 unlabeled prompts are enough to tell which way the score offset leans; the last-layer MLP units are then ranked by the projection of their signed, activation-weighted readout.",
        "One fixed sparse mask: a sparse mask of fixed size, shared by every input, leaves all weights untouched; it works under plaintext prompts, 4-bit NF4 quantization, and task labels.",
        "Across backbones and protocols: three sarcasm benchmarks, ten checkpoints, several model families—and an explicit test of how much these gains depend on the readout protocol."
      ],
      metrics: [
        ["+45,530", "Net strict inversions corrected across ten checkpoints"],
        ["+6.59 pp", "Balanced-accuracy gain (overall accuracy -1.14)"],
        ["128 prompts", "Unlabeled prompts suffice to fix offset direction and mask size"],
        ["1.10x", "Net corrections exceed the tested Residual Steering baseline"]
      ],
      output: "With supplementary material and reproducible configurations; these gains are explicitly protocol-dependent—reported as a conditional recovery, never a blanket one.",
      tags: ["Sarcasm detection", "MLP intervention", "Sparse mask", "Threshold offset", "Cross-backbone"]
    },
    p6: {
      num: "06",
      kicker: "NLP / Emotion Evaluation",
      title: "Relief",
      subtitle: "How You Ask Changes What You Measure: Readout Dependence in LLM Relief Judgments",
      status: "Working paper / draft complete",
      pdf: "papers/p6-relief.pdf",
      img: "assets/img/p6-readout.webp",
      video: "videos/p6-relief.mp4",
      videoPreview: "videos/p6-relief-preview.mp4",
      videoCaption: "Demo video: VCB-150 minimal-pair asymmetry, M1-to-M2 fine-grained readout lift, structured fact closure, and external validation (30s).",
      alt: "Four-stage behavioral protocol diagnostic: VCB-150 minimal pairs, M1/M2 readouts, structured fact checks, and external validation",
      caption: "Figure: four-stage behavioral protocol diagnostic — VCB-150 minimal pairs, M1/M2 readouts, structured elicitation, and external validation (draft).",
      problem: "The same rainstorm falls as two different weathers: a disappointment to the one longing to reunite, a relief to the one dreading the visit. The story, the definitions, the six emotion words are all unchanged; only “positive / negative” gives way to a choice among six specific emotions—and the judgment turns. Has the model failed to understand, or has the question quietly rewritten what is being measured?",
      approach: [
        "VCB-150 minimal pairs: 30 everyday scenarios × 5 conditions, 150 items; the surface-negative event stays fixed while only the protagonist’s prior state changes, pairing burden cancellation (NEG-CANCEL) with positive-atypical, negative-compounding, and canonical controls. Ten readers answer two questionnaires, separating “change compared with non-occurrence” from “overall feeling after the event”.",
        "A four-stage behavioural diagnostic: binary and CoT baselines (Exp 1) → M1 binary versus M2 fine-grained mapping over the same six-emotion vocabulary (Module 1) → same-turn structured elicitation of PriorState / EventEffect / FinalValence (Module 2) → external corpora crowd-enVENT (1,200 narratives) and EBS (150 events × 5 emotions, 3,000 evaluations) (Module 3).",
        "Costs and boundaries laid open: item-level wrong→right / right→wrong counts across 90 negative-label controls; AUROC, F1 and a threshold-sweep upper bound; then a fourth model family (Phi-4-14B), prompt paraphrases, the OLMo-2 Base→SFT→DPO→Instruct trajectory, a 13-emotion extension, and quantisation robustness."
      ],
      metrics: [
        ["83.3%–100% → 0%–50%", "Four control conditions near saturation, while NEG-CANCEL falls to 0%–50% (direct and CoT baselines)"],
        ["+23.3 to +40.0 pp", "Same story, same six-emotion vocabulary: M1 binary → M2 fine-grained recovery in 3/4 core models, zero NEG-CANCEL regressions"],
        ["0 / 20–22", "Final polarity errors under same-turn structured elicitation when both facts are correct and the final answer is parseable (three improving models)"],
        ["88.9% vs 52.1%", "Mistral-7B on crowd-enVENT: M2 mapped polarity accuracy vs exact relief recall — right polarity can still hide exact-emotion confusion"]
      ],
      output: "VCB-150 joins crowd-enVENT (1,200 items; seven models, four families) and EBS (150 events × 5 emotions, 3,000 evaluations), together with reporting rules for protocol-dependent evaluation. A behavioural diagnostic—no weights or activations touched. Draft complete, not yet submitted.",
      tags: ["Readout dependence", "Minimal pairs", "Structured elicitation", "Construct validity", "External validation"]
    }
  };

  function getPaperData() { return lang === 'en' ? PAPER_DATA_EN : PAPER_DATA_ZH; }

  // Intrinsic pixel sizes of the dialog figures, so the browser can reserve the exact
  // box before the (lazy-inserted) image decodes instead of shifting the layout.
  const PAPER_IMG_DIMS = {
    p1: [1500, 636], p2: [1500, 628], p3: [1500, 517],
    p4: [1500, 500], p5: [1500, 1063], p6: [1500, 638]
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
  const PAPER_ORDER = ['p1', 'p2', 'p3', 'p4', 'p5', 'p6'];
  const LANDMARK_ORDER = ['b1', 'b2', 'b3', 'b4', 'b5', 'b6'];
  const LANDMARK_IMG_DIMS = { b1: [1400, 820], b2: [1400, 820], b3: [1400, 820], b4: [1400, 820], b5: [1400, 820], b6: [1400, 820] };
  const SYS_ORDER = ['s1', 's2', 's3', 's4'];
  const IDEA_ORDER = ['i1', 'i2', 'i3', 'i4'];
  let syncIdeasFilterLang = () => {};
  const SYS_IMG_DIMS = {
    s1: [1400, 710], s2: [1400, 972], s3: [512, 512], s4: [1400, 788]
  };
  const SYSTEM_DATA_ZH = {
  "s1": {
    "num": "01",
    "kicker": "RESEARCH ARTIFACT / 软著 V1.0",
    "title": "ParcelBridge-CA 演示系统",
    "subtitle": "规划许可文本与元胞自动机耦合的城镇扩张逐轮推演工具",
    "status": "软著 V1.0 · GitHub 仓库",
    "repo": "https://github.com/fojian666/ParcelBridge-CA",
    "repoLabel": "查看 GITHUB 仓库 ↗",
    "companionRepo": "",
    "companionLabel": "",
    "img": "assets/img/s1-parcelbridge-sys.webp",
    "alt": "ParcelBridge-CA 多情景模拟结果图",
    "caption": "ParcelBridge-CA 多情景城镇扩张模拟结果与逐轮空间分配输出示意。",
    "overview": "把论文中的文本条件空间分配框架封装为可本地安装、可复现的演示系统：后端以 FastAPI 驱动元胞自动机逐轮推演，前端实时回放每一轮斑块分配与指标变化，并支持一键导出 6 波段 GeoTIFF 与完整任务归档 ZIP。",
    "modules": [
      "文本-空间耦合引擎：将规划许可与政策语义约束注入 CA 逐轮迭代，支持多情景对比运行。",
      "逐轮分配回放前端：基于 React 可视化展示每轮演化状态与关键统计曲线，便于逐帧排查偏差。",
      "断点续跑与持久化：基于 SQLite 维护任务状态与检查点，服务意外重启后可自动恢复未完成推演。",
      "标准 GIS 成果导出：直接输出 6 波段 GeoTIFF 栅格及参数/日志 ZIP 包，已通过 7/7 接口与权限回归测试。"
    ],
    "specs": [
      [
        "FastAPI + React",
        "前后端分离架构"
      ],
      [
        "6-band GeoTIFF",
        "标准遥感栅格与 ZIP 导出"
      ],
      [
        "7 / 7 PASS",
        "接口与权限回归测试通过"
      ],
      [
        "软著 V1.0",
        "断点续跑 · MIT 开源参考实现"
      ]
    ],
    "tags": [
      "FastAPI",
      "React",
      "SQLite",
      "GeoTIFF",
      "Cellular Automata"
    ],
    "deploy": "已获软件著作权 V1.0，参考实现与基准脚本托管于 GitHub（ParcelBridge-CA，MIT 协议）。本地配置 Python 环境与 PARCELBRIDGE_ROOT 数据目录后即可运行各城市基准与演示流程。"
  },
  "s2": {
    "num": "02",
    "kicker": "SPATIOTEMPORAL IOT DEMO",
    "title": "时空智能物联网系统 / 平安区",
    "subtitle": "青海海东平安区湟水河流域空天地一体化感知与智能推演平台",
    "status": "开源仓库 · TypeScript / FastAPI",
    "repo": "https://github.com/fojian666/spatiotemporal-iot-system",
    "repoLabel": "查看 GITHUB 仓库 ↗",
    "companionRepo": "https://github.com/fojian666/spatiotemporal-iot-system-simplified-",
    "companionLabel": "精简版仓库 ↗",
    "img": "assets/img/s2-iot.webp",
    "alt": "时空智能物联网系统平台界面截图",
    "caption": "时空智能物联网系统界面：覆盖态势总览、一网统飞、时空一张图、知识图谱与物联大模型。",
    "overview": "以青海海东平安区湟水河流域为虚拟业务场景构建的空天地物联网全栈演示系统，整合 8 大功能模块，面向应急调度、流域生态监测与低空无人机协同巡检提供可视化与智能决策闭环。",
    "modules": [
      "一网统飞与时空一张图：基于 MapLibre GL 实现机场选址、地图交互航点编辑、实时飞行控制、AI 线索闭环及卫星过境/电子围栏叠加。",
      "物联仿真与态势总览：内置常态、洪涝、山火、水污染 4 类仿真情景与 9 组环境参数，联动实时 KPI、告警流与智能体建议。",
      "流域知识图谱：内置 56 实体、126 关系、7 大知识域，支持关系检索与任意节点间最短路径推理。",
      "物联大模型与文档中心：支持可选 DeepSeek 接入与本地规则引擎兜底（附证据链，严禁下发真实硬件指令），配套 6 组 23 篇开发文档。"
    ],
    "specs": [
      [
        "8 大模块",
        "欢迎页/态势/统飞/一张图/图谱/仿真/大模型/文档"
      ],
      [
        "56 / 126 / 7",
        "知识图谱实体 / 关系 / 知识域"
      ],
      [
        "4 情景 · 9 参数",
        "洪涝 / 山火 / 水污染 / 常态仿真"
      ],
      [
        "React 18 + FastAPI",
        "MapLibre GL · PostGIS · SSE"
      ]
    ],
    "tags": [
      "React 18",
      "TypeScript",
      "MapLibre GL",
      "FastAPI",
      "PostGIS",
      "ECharts",
      "SSE"
    ],
    "deploy": "源码已完整开源至 GitHub（另提供轻量精简版仓库）。本地可通过 Vite + FastAPI + PostgreSQL/PostGIS 启动，未配置外部 LLM Key 时自动无缝回退到本地规则引擎。"
  },
  "s3": {
    "num": "03",
    "kicker": "LOW-ALTITUDE AI + GIS / SKYEYE",
    "title": "金陵阡陌 / SkyEye 低空遥感智能巡检平台",
    "subtitle": "融合二三维 GIS、无人机实时遥测与 DeepSeek 智能体的低空巡检系统",
    "status": "开源仓库 · Vue 2 / Django / LangGraph",
    "repo": "https://github.com/fojian666/skyeye-AI-assistant",
    "repoLabel": "查看 GITHUB 仓库 ↗",
    "companionRepo": "https://github.com/fojian666/skyeye-prototype",
    "companionLabel": "一期原型仓库 ↗",
    "img": "assets/img/s3-farmland.webp",
    "alt": "高分遥感耕地切片示例",
    "caption": "高分遥感耕地切片与低空巡检变化检测示意（SkyEye 平台及一期原型底座）。",
    "overview": "面向耕地保护与低空遥感巡检的 AI+GIS 综合平台。系统在早期 PostGIS + FastAPI + Streamlit 一期原型（skyeye-prototype）基础上演进为完整的 SkyEye 低空巡检平台，打通二三维地图、全景解析、航线规划与自然语言空间交互。",
    "modules": [
      "二三维融合与全景分析：前端基于 Vue 2 + Element UI 集成 Leaflet（2D）、Cesium（3D）、Pannellum 全景与 ECharts 图表，支持地块变化检测与 AI 目标识别。",
      "DeepSeek 空间智能助手：基于 LangChain + LangGraph 与 SSE 流式响应，支持自然语言地图跳转、区域框选绘制、巡检任务查询与统计分析。",
      "本地三级地理编码：内置离线 GeoJSON 地理编码库，覆盖全国 690 个地市、5,651 个区县与 22,841 个乡镇/村庄，无外网亦可精准定位。",
      "无人机实时遥测链路：基于 Django 后端、PostgreSQL 数据库及 MQTT + WebSocket 通道，承接低空无人机航线规划与实时状态回传。"
    ],
    "specs": [
      [
        "Leaflet + Cesium",
        "2D/3D GIS 与 Pannellum 全景"
      ],
      [
        "LangGraph + SSE",
        "DeepSeek 自然语言控图与问答"
      ],
      [
        "690 / 5,651 / 22,841",
        "本地地市 / 区县 / 村镇地理编码"
      ],
      [
        "MQTT + WebSocket",
        "Django + PostgreSQL 实时遥测"
      ]
    ],
    "tags": [
      "Vue 2",
      "Leaflet / Cesium",
      "Django",
      "DeepSeek",
      "LangGraph",
      "MQTT",
      "PostgreSQL"
    ],
    "deploy": "主仓库 skyeye-AI-assistant 与一期底座 skyeye-prototype 均已托管在 GitHub。克隆后按 README 配置 Django + PostgreSQL + MQTT 服务与 DeepSeek API Key 即可本地运行。"
  },
  "s4": {
    "num": "04",
    "kicker": "RESEARCH INTEGRITY RAG / V1.0",
    "title": "研信智评 / 科研诚信 RAG 评审助手",
    "subtitle": "江苏省自然资源科研全周期诚信智慧治理与双模智能评审平台",
    "status": "开源仓库 · React 19 / FastAPI / Dual-Mode RAG",
    "repo": "https://github.com/fojian666/yanxin-review",
    "repoLabel": "查看 GITHUB 仓库 ↗",
    "companionRepo": "",
    "companionLabel": "",
    "img": "assets/img/s4-yanxin.webp",
    "alt": "研信智评 · 江苏省自然资源科研诚信智慧治理平台封面",
    "caption": "研信智评平台封面：面向自然资源科研全周期的诚信治理、句级溯源问答与合规预审原型。",
    "overview": "面向自然资源科研全周期（立项、评审、验收与诚信档案）的智慧治理原型系统，围绕“可追溯、可审计、可内网独立部署”设计，将多格式申报书解析、法规依据检索、案件流转与专家评审统一到单套工程底座中。",
    "modules": [
      "11 类文档解析与句级引用问答：支持 DOCX/DOC/PDF/OFD/ODT/RTF/PPTX/XLSX/HTML/TXT/MD 结构化切片与上传进度追踪，SSE 流式输出带 [1][2] 句级引用与证据定位面板。",
      "全流程案件与专家评审工作台：/review-cases 实现初审 → 专家评审 → 终审原子状态流转与完整审计日志；/expert-review 提供按角色隔离的独立评审与利益冲突回避声明。",
      "precheck-v1 六维百分制合规预审：自动核验申报书六大合规维度，逐条输出“文件 + 章 + 条”政策依据、免责声明，并支持 Markdown 与 PDF 报告导出。",
      "三维趋势与内网双模运行：集成 ECharts GL 多年度文献趋势 3D 可视化；支持千问（Qwen）大模型与离线 TF-IDF 双模式检索，附完整 SECURITY.md 与 DESIGN.md 内网部署说明。"
    ],
    "specs": [
      [
        "11 类文档格式",
        "含 PDF / DOCX / OFD 结构化切片"
      ],
      [
        "precheck-v1",
        "六维百分制合规预审 · 条款级引用"
      ],
      [
        "Qwen / TF-IDF",
        "在线大模型与离线内网双模式 RAG"
      ],
      [
        "React 19 + FastAPI",
        "SQLite · SSE · ECharts GL 3D"
      ]
    ],
    "tags": [
      "React 19",
      "TypeScript",
      "FastAPI",
      "SQLite",
      "RAG / SSE",
      "ECharts GL",
      "Qwen / TF-IDF"
    ],
    "deploy": "源码已开源至 GitHub（yanxin-review），支持零外网依赖的离线 TF-IDF 模式与内网独立启动；配置 Qwen API Key 后可切换增强生成模式。"
  }
};
  const SYSTEM_DATA_EN = {
  "s1": {
    "num": "01",
    "kicker": "RESEARCH ARTIFACT / SOFTWARE COPYRIGHT V1.0",
    "title": "ParcelBridge-CA Demo System",
    "subtitle": "Step-by-step urban expansion simulator coupling planning-permit text with cellular automata",
    "status": "Software Copyright V1.0 · GitHub Repo",
    "repo": "https://github.com/fojian666/ParcelBridge-CA",
    "repoLabel": "VIEW GITHUB REPO ↗",
    "companionRepo": "",
    "companionLabel": "",
    "img": "assets/img/s1-parcelbridge-sys.webp",
    "alt": "ParcelBridge-CA multi-scenario simulation output",
    "caption": "ParcelBridge-CA multi-scenario urban expansion simulation and round-by-round spatial allocation output.",
    "overview": "Packages the paper's text-conditioned spatial allocation framework into an installable local tool: a FastAPI backend drives step-by-step cellular automata simulation, a React UI replays every allocation round, and jobs export 6-band GeoTIFF rasters plus zipped archives.",
    "modules": [
      "Text-to-CA simulation engine: injects planning-permit and policy constraints into iterative CA allocation for multi-scenario comparison.",
      "Round-by-round replay frontend: visualizes per-step parcel allocation and trajectory metrics in React to inspect drift and failure modes.",
      "Checkpoint resume & persistence: SQLite-backed job state lets interrupted runs resume cleanly after server restarts.",
      "GIS-ready export & regression suite: exports 6-band GeoTIFF and parameter/log ZIP bundles, with 7/7 API and permission regression tests passing."
    ],
    "specs": [
      [
        "FastAPI + React",
        "Decoupled full-stack architecture"
      ],
      [
        "6-band GeoTIFF",
        "Standard GIS raster & ZIP export"
      ],
      [
        "7 / 7 PASS",
        "API & permission regression suite"
      ],
      [
        "Copyright V1.0",
        "Checkpoint resume · MIT reference repo"
      ]
    ],
    "tags": [
      "FastAPI",
      "React",
      "SQLite",
      "GeoTIFF",
      "Cellular Automata"
    ],
    "deploy": "Registered under Software Copyright V1.0 with reference implementation and benchmark scripts hosted on GitHub (ParcelBridge-CA, MIT License). Configure Python and PARCELBRIDGE_ROOT locally to run the city benchmarks and demo pipeline."
  },
  "s2": {
    "num": "02",
    "kicker": "SPATIOTEMPORAL IOT DEMO",
    "title": "Spatiotemporal IoT System / Ping'an District",
    "subtitle": "Air-ground sensing and intelligent dispatch platform set in the Huangshui River Basin, Qinghai",
    "status": "Open Source · TypeScript / FastAPI",
    "repo": "https://github.com/fojian666/spatiotemporal-iot-system",
    "repoLabel": "VIEW GITHUB REPO ↗",
    "companionRepo": "https://github.com/fojian666/spatiotemporal-iot-system-simplified-",
    "companionLabel": "SIMPLIFIED REPO ↗",
    "img": "assets/img/s2-iot.webp",
    "alt": "Spatiotemporal IoT system platform interface screenshot",
    "caption": "Spatiotemporal IoT platform spanning situational overview, unified UAV flight dispatch, spatiotemporal map, knowledge graph, and IoT LLM.",
    "overview": "A full-stack air-ground IoT demonstration platform set in a virtual Huangshui River Basin scenario (Ping'an District, Haidong, Qinghai), uniting 8 functional modules for basin monitoring, emergency simulation, and coordinated UAV inspection.",
    "modules": [
      "Unified UAV dispatch & spatiotemporal map: MapLibre GL interface for hangar management, interactive waypoint editing, live flight control, AI clue loops, geofences, and satellite transit layers.",
      "IoT simulation & situational overview: 4 built-in scenarios (normal, flood, forest fire, water pollution) with 9 environment parameter groups linked to KPIs, alerts, and agent advice.",
      "Basin knowledge graph: 56 entities, 126 relations, and 7 knowledge domains with interactive exploration and shortest-path reasoning.",
      "IoT LLM & developer docs: optional DeepSeek integration backed by a deterministic local rule engine with evidence chains (never sends real hardware commands), plus 6 groups / 23 developer docs."
    ],
    "specs": [
      [
        "8 Modules",
        "Welcome / Overview / UAV / Map / KG / Sim / LLM / Docs"
      ],
      [
        "56 / 126 / 7",
        "Knowledge graph entities / relations / domains"
      ],
      [
        "4 Scenarios · 9 Groups",
        "Normal / flood / wildfire / pollution sim"
      ],
      [
        "React 18 + FastAPI",
        "MapLibre GL · PostGIS · SSE"
      ]
    ],
    "tags": [
      "React 18",
      "TypeScript",
      "MapLibre GL",
      "FastAPI",
      "PostGIS",
      "ECharts",
      "SSE"
    ],
    "deploy": "Full source code is public on GitHub alongside a lightweight simplified edition. Runs locally with Vite + FastAPI + PostgreSQL/PostGIS and falls back cleanly to the local rule engine without an external LLM key."
  },
  "s3": {
    "num": "03",
    "kicker": "LOW-ALTITUDE AI + GIS / SKYEYE",
    "title": "Jinling Qianmo / SkyEye Low-Altitude UAV Inspection Platform",
    "subtitle": "AI + GIS platform uniting 2D/3D maps, live UAV telemetry, and a DeepSeek LangGraph assistant",
    "status": "Open Source · Vue 2 / Django / LangGraph",
    "repo": "https://github.com/fojian666/skyeye-AI-assistant",
    "repoLabel": "VIEW GITHUB REPO ↗",
    "companionRepo": "https://github.com/fojian666/skyeye-prototype",
    "companionLabel": "PHASE 1 PROTOTYPE ↗",
    "img": "assets/img/s3-farmland.webp",
    "alt": "Sample high-resolution farmland image patch",
    "caption": "High-resolution farmland patch and low-altitude inspection change-detection preview (SkyEye platform & Phase 1 prototype).",
    "overview": "An AI + GIS platform for farmland protection and low-altitude UAV inspection. Evolved from the Phase 1 PostGIS + FastAPI + Streamlit foundation (skyeye-prototype) into the full SkyEye platform integrating 2D/3D GIS, panorama review, route planning, and natural-language map control.",
    "modules": [
      "2D/3D GIS & panorama workspace: Vue 2 + Element UI integrating Leaflet (2D), Cesium (3D), Pannellum panoramas, and ECharts for AI object detection and parcel change analysis.",
      "DeepSeek spatial AI assistant: LangChain + LangGraph with SSE streaming for natural-language map navigation, region drawing, and inspection task/data queries.",
      "Offline 3-tier GeoJSON geocoding: local gazetteer covering 690 prefectures, 5,651 counties, and 22,841 villages for fast zero-network spatial lookup.",
      "Live UAV telemetry pipeline: Django + PostgreSQL backend with MQTT + WebSocket channels for mission routing and real-time drone telemetry."
    ],
    "specs": [
      [
        "Leaflet + Cesium",
        "2D/3D GIS & Pannellum panoramas"
      ],
      [
        "LangGraph + SSE",
        "DeepSeek natural-language map agent"
      ],
      [
        "690 / 5,651 / 22,841",
        "Local prefecture / county / village geocoding"
      ],
      [
        "MQTT + WebSocket",
        "Django + PostgreSQL live telemetry"
      ]
    ],
    "tags": [
      "Vue 2",
      "Leaflet / Cesium",
      "Django",
      "DeepSeek",
      "LangGraph",
      "MQTT",
      "PostgreSQL"
    ],
    "deploy": "Both the main skyeye-AI-assistant repository and the Phase 1 skyeye-prototype repository are public on GitHub. Follow the README to launch Django, PostgreSQL, MQTT, and configure a DeepSeek API key."
  },
  "s4": {
    "num": "04",
    "kicker": "RESEARCH INTEGRITY RAG / V1.0",
    "title": "Yanxin / Research Integrity RAG Review Assistant",
    "subtitle": "Full-lifecycle natural-resources research integrity governance and dual-mode review platform",
    "status": "Open Source · React 19 / FastAPI / Dual-Mode RAG",
    "repo": "https://github.com/fojian666/yanxin-review",
    "repoLabel": "VIEW GITHUB REPO ↗",
    "companionRepo": "",
    "companionLabel": "",
    "img": "assets/img/s4-yanxin.webp",
    "alt": "Yanxin · Jiangsu Natural Resources Research Integrity Smart Governance Platform cover",
    "caption": "Yanxin platform cover: full-lifecycle natural-resources research integrity governance, sentence-cited RAG Q&A, and compliance pre-review.",
    "overview": "A full-lifecycle research-integrity governance and AI review prototype for natural-resources projects, engineered around traceability, auditability, and intranet-ready standalone deployment—unifying multi-format parsing, policy-grounded Q&A, case workflows, and expert review.",
    "modules": [
      "11-format ingestion & sentence-cited Q&A: structured chunking with upload progress for DOCX/DOC/PDF/OFD/ODT/RTF/PPTX/XLSX/HTML/TXT/MD, plus SSE streaming Q&A with [1][2] sentence citations and an evidence panel.",
      "End-to-end case & expert review workflow: /review-cases manages pre-review → expert review → final decision with atomic state transitions and audit trails; /expert-review enforces role-scoped independent review and conflict-of-interest declarations.",
      "precheck-v1 6-dimension compliance check: 100-point proposal pre-review outputting policy citations (document + chapter + article), disclaimers, and Markdown/PDF report exports.",
      "3D trends & dual-mode intranet deployment: ECharts GL 3D multi-year literature trends, Qwen API + offline TF-IDF dual-mode RAG, and standalone deployment docs (SECURITY.md & DESIGN.md)."
    ],
    "specs": [
      [
        "11 Document Formats",
        "Structured chunking incl. PDF / DOCX / OFD"
      ],
      [
        "precheck-v1",
        "6-dimension 100-pt check · policy citations"
      ],
      [
        "Qwen / TF-IDF",
        "Online LLM + offline intranet RAG fallback"
      ],
      [
        "React 19 + FastAPI",
        "SQLite · SSE · ECharts GL 3D"
      ]
    ],
    "tags": [
      "React 19",
      "TypeScript",
      "FastAPI",
      "SQLite",
      "RAG / SSE",
      "ECharts GL",
      "Qwen / TF-IDF"
    ],
    "deploy": "Public on GitHub (yanxin-review). Runs fully offline on an intranet via the built-in TF-IDF fallback, or switches to enhanced Qwen generation when an API key is provided."
  }
};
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
    if (!en) return '';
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
        <button type="button" class="m-cite-btn" data-copy-bib="${id}">${lang === 'en' ? 'COPY BIBTEX' : '复制引用 / BIBTEX'}</button>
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

  const IDEA_DATA_ZH = {
    i1: {
      num: '01',
      code: 'I-01',
      state: 'active',
      stateLabel: '进行中 / ACTIVE',
      kicker: 'OPEN IDEA · NLP / EMOTION ATTRIBUTION',
      title: '情绪与证据的绑定',
      subtitle: '当大模型同时报出混合情绪时，能否把每种判断精准绑定到各自的文本依据？',
      hypothesis: '在 Relief（VCB-150）中我们已经看到：同一段日常叙事下，仅改变提问协议（二元极性 vs 六类细粒度）就会让模型翻转判断。更深一步的问题是——当一段故事里同时包含负担取消（释然）与表面损失（惋惜）时，模型虽然可以同时吐出两个情绪词，但它是否真的分清了哪条证据驱动了哪一种情绪？',
      design: [
        '反事实最小干预：固定人物、事件与时间窗，仅替换一条决定情绪归因的先验状态或结果句，检测目标情绪得分是否定向变化、而非目标情绪是否保持稳定。',
        '双协议盲标对照：同时在自由生成、结构化三元组（PriorState / EventEffect / Attribution）与细粒度打分三种协议下记录归因漂移。',
        '外部跨语料复核：复用 crowd-enVENT 与 EBS 的多情绪标注切片，区分“表面关键词共现”与“真实因果绑定”。'
      ],
      checks: [
        ['反事实扰动', '单句先验替换下的归因专一性'],
        ['双协议对照', '自由回答 vs 结构化事实检查'],
        ['零泄漏盲标', '先固定标注规则再跑模型推理'],
        ['外部核验', 'crowd-enVENT · EBS 联合切片']
      ],
      risk: '最大的混淆项是词面情感先验（lexical valence prior）：模型可能只是记住了“暴雨/取消”这类表面负向词，而不是在做真正的反事实归因。因此必须设计同事件、反先验的成对测试集。',
      related: [
        { type: 'paper', id: 'p6', label: '关联论文 · 06 Relief' },
        { type: 'paper', id: 'p5', label: '关联论文 · 05 UNMUTE' },
        { type: 'lab', id: 'l4', label: '进入 04 协议审计沙盒 ↗' }
      ],
      tags: ['情绪归因', '反事实最小对', '协议依赖', '盲标设计']
    },
    i2: {
      num: '02',
      code: 'I-02',
      state: 'seed',
      stateLabel: '种子 / SEED',
      kicker: 'OPEN IDEA · SPATIAL SIMULATION / URBAN PLANNING',
      title: '“已批未建”还能进入哪些决策',
      subtitle: '把确定性 GIS 对齐 + 按需 LLM 的审批文本框架，拓展到控规调整、城市更新与配套时序校核',
      hypothesis: 'ParcelBridge-CA 验证了施工许可与供地批文中的“已批未建”信号可以显著提升城市扩张元胞自动机的空间命中率。但规划管理里还有大量先于物理建造发生的文本档案——控规调整公示、城市更新批复、市政管网与学校/医院配套立项——它们都面临同样的时空错位与口径不一致难题。',
      design: [
        '多源台账确定性对齐：沿用“法定代码直连优先、无规范代码再唤醒轻量 LLM、失败即熔断回退”的零幻觉管线，避免大模型编造宗地坐标。',
        '时窗滞后建模：不同类型批文从公示到开工的滞后分布差异极大，需要按工程类型建立中窗/长窗对齐机制。',
        '供需配套错配审计：对比住宅供地批文与周边公共设施立项的时空重叠度，提前预警“建了房、缺配套”的潜在盲区。'
      ],
      checks: [
        ['确定性 GIS', '坐标投影、宗地绑定与红线零幻觉'],
        ['按需熔断', '校验不通过即归零回退基线'],
        ['跨城数据', '先核查公开公示台账的时间跨度'],
        ['反事实检验', '以 TOST 等价检验排除伪相关']
      ],
      risk: '公开控规调整与城市更新台账的颗粒度在不同城市差异很大，部分地区只有区级汇总；正如连云港对照所示，一旦空间载体退化为区级汇总，文本增益就会消失，必须先做载体可行性筛查。',
      related: [
        { type: 'paper', id: 'p1', label: '关联论文 · 01 ParcelBridge-CA' },
        { type: 'system', id: 's1', label: '关联系统 · ParcelBridge-CA 演示' },
        { type: 'lab', id: 'l1', label: '进入 01 元胞自动机沙盒 ↗' }
      ],
      tags: ['已批未建', '城市更新', '确定性 GIS', '时序校核']
    },
    i3: {
      num: '03',
      code: 'I-03',
      state: 'seed',
      stateLabel: '种子 / SEED',
      kicker: 'OPEN IDEA · 3D GEOMETRY / OCCLUSION PRIOR',
      title: '看不见的背面作为通用几何先验',
      subtitle: '把 Verso 的嵌套可行距离场与 AnisoShift 的观测射线不对称，抽象成统一的单视角遮挡先验',
      hypothesis: '单视角桌面落位（Verso）与单视角推挤重排（AnisoShift）表面上是两个任务，底层却撞上了同一堵几何墙：相机视线背后永远存在一片没有像素、也没有深度梯度的盲区。与其为每个下游任务单独补丁，能否抽出一套可复用的“观测射线方向性不确定度包络”？',
      design: [
        '统一表示层：将物体的可见前沿轮廓与沿视线延伸的背面支持缺口，共同编码为带方向权重的有符号可行距离场。',
        '下游接口解耦：让该几何先验同时服务于静态落位评分、主动集线性规划推挤以及机械臂抓放避障。',
        '跨数据集统一基准：在 YCB-Video、HOPE 与 NOCS REAL275 上建立同一套遮挡几何评测协议，量化方向性余量对比各向同性膨胀的通用收益。'
      ],
      checks: [
        ['观测射线不对称', '背面支持缺口可达侧向 4.5×'],
        ['零重训迁移', '解析相机几何 + sEDT 跨相机复用'],
        ['端到端闭环', '同时检验静态落位与推挤重排'],
        ['实时预算', '保持在 5–50 ms 级 CPU 求解内']
      ],
      risk: '如果把先验抽象得过于宽泛，可能会丢失特定任务（例如推挤中的扫掠足迹无环约束）的紧致性；必须在“通用几何包络”与“任务特化求解器”之间划清接口边界。',
      related: [
        { type: 'paper', id: 'p2', label: '关联论文 · 02 Verso' },
        { type: 'paper', id: 'p3', label: '关联论文 · 03 AnisoShift' },
        { type: 'lab', id: 'l2', label: '进入 02 遮挡落位沙盒 ↗' }
      ],
      tags: ['遮挡几何', '可行距离场', '观测射线', '统一基准']
    },
    i4: {
      num: '04',
      code: 'I-04',
      state: 'paused',
      stateLabel: '暂缓 / PAUSED',
      kicker: 'OPEN IDEA · AGENT GOVERNANCE / AUDIT LAYER',
      title: 'Agent 的审计层',
      subtitle: '让进入科研与政务流程的 Agent 具备可追溯的 claim 台账、失败即关闭熔断与原始数据自动核算',
      hypothesis: '当前多数 Agent 框架把精力花在工具编排和提示词技巧上，但在真实的科研评审、自然资源治理与论文实验核算里，真正决定系统能不能上线的不是“会不会调工具”，而是“每条结论能不能回溯到原始文件、出错时能不能安静停机”。',
      design: [
        'Claim 台账强制绑定：Agent 输出的每一条量化主张必须附带来源文件、章节/行号与校验哈希，未绑定的断言自动降级为待复核。',
        '失败即关闭熔断器：借鉴 ParcelBridge-CA 与研信智评的工程原则——当检索置信度不足或外部模型不可用时，立刻切回确定性规则/离线基线，绝不硬编答案。',
        '原始 JSON 自动对账：把文本报告中的数字与底层实验 JSON / 数据库快照做自动化一致性比对，拦截口径漂移。'
      ],
      checks: [
        ['句级证据链', '每条断言绑定来源文档与原始 JSON'],
        ['失败即关闭', '异常状态自动熔断，拒绝幻觉输出'],
        ['离线兜底', '无外网环境下可降级为确定性规则'],
        ['工作流提炼', '从 6 篇论文审计与研信智评抽象']
      ],
      risk: '目前暂缓推进为独立论文，原因是需要更多跨场景的失败案例沉淀；先继续在现有论文核算脚本与研信智评系统中打磨最小可用组件。',
      related: [
        { type: 'system', id: 's4', label: '关联系统 · 研信智评 RAG' },
        { type: 'system', id: 's2', label: '关联系统 · 时空物联网平台' },
        { type: 'lab', id: 'l4', label: '进入 04 协议审计沙盒 ↗' }
      ],
      tags: ['Agent 审计', 'Claim 台账', '失败即关闭', '自动核算']
    }
  };

  const IDEA_DATA_EN = {
    i1: {
      num: '01',
      code: 'I-01',
      state: 'active',
      stateLabel: 'ACTIVE',
      kicker: 'OPEN IDEA · NLP / EMOTION ATTRIBUTION',
      title: 'Binding emotions to their evidence',
      subtitle: 'When an LLM reports two emotions at once, can it bind each inference to its own causal span?',
      hypothesis: 'In Relief (VCB-150), we saw that changing only the readout protocol (binary polarity vs. six specific emotions) flips model judgments on the exact same story. The deeper question: when a narrative carries both burden cancellation (relief) and surface loss (regret), does the model truly know which clause supports which emotion?',
      design: [
        'Counterfactual minimal edits: hold character, event, and time window fixed, modifying only one supporting clause to test whether target emotion shifts while non-target emotion stays invariant.',
        'Cross-protocol blind audit: log attribution drift across free-form answers, structured triples (PriorState / EventEffect / Attribution), and fine-grained scores.',
        'External corpus checks: slice multi-emotion annotations in crowd-enVENT and EBS to separate lexical valence shortcuts from genuine causal binding.'
      ],
      checks: [
        ['Counterfactual Swap', 'Attribution specificity under single-clause edits'],
        ['Dual Protocol', 'Free-form vs. structured fact elicitation'],
        ['Blind Annotation', 'Freeze rubrics before running model inference'],
        ['External Validation', 'Joint crowd-enVENT & EBS slices']
      ],
      risk: 'The main confounder is lexical valence prior: models may react to surface-negative tokens ("storm", "canceled") rather than counterfactual relief. Same-event, opposite-prior minimal pairs are essential.',
      related: [
        { type: 'paper', id: 'p6', label: 'Related Paper · 06 Relief' },
        { type: 'paper', id: 'p5', label: 'Related Paper · 05 UNMUTE' },
        { type: 'lab', id: 'l4', label: 'Open Lab 04: Protocol Audit ↗' }
      ],
      tags: ['Emotion Attribution', 'Minimal Pairs', 'Protocol Dependence', 'Blind Audit']
    },
    i2: {
      num: '02',
      code: 'I-02',
      state: 'seed',
      stateLabel: 'SEED',
      kicker: 'OPEN IDEA · SPATIAL SIMULATION / URBAN PLANNING',
      title: 'Where else can “approved, not yet built” enter decisions',
      subtitle: 'Extending deterministic GIS alignment + on-demand LLM from permits to zoning revisions and urban renewal',
      hypothesis: 'ParcelBridge-CA showed that “approved, not yet built” signals in construction permits sharply raise urban CA accuracy. Many other municipal records—zoning adjustments, urban renewal approvals, and public-facility filings—precede physical construction yet suffer the same spatiotemporal mismatch.',
      design: [
        'Zero-hallucination ledger alignment: keep statutory-code fast paths and deterministic GIS projection, waking a compact LLM only for ambiguous prose with hard circuit breakers.',
        'Lag-window calibration: different approval categories carry distinct lead-time distributions from notice to groundbreaking.',
        'Infrastructure-housing sync audit: cross-check residential land approvals against school, transit, and utility filings to flag spatial-temporal mismatches early.'
      ],
      checks: [
        ['Deterministic GIS', 'Zero coordinate hallucination on parcel joins'],
        ['Fail-Closed Gate', 'Fallback to no-text baseline on any check failure'],
        ['Carrier Screening', 'Verify parcel-level vs. district-level granularity'],
        ['Equivalence Test', 'TOST verification against spurious correlation']
      ],
      risk: 'Public planning ledgers vary sharply in granularity across cities; as Lianyungang showed, once records collapse to district totals, text gains vanish—so carrier screening must come first.',
      related: [
        { type: 'paper', id: 'p1', label: 'Related Paper · 01 ParcelBridge-CA' },
        { type: 'system', id: 's1', label: 'Related System · ParcelBridge-CA Demo' },
        { type: 'lab', id: 'l1', label: 'Open Lab 01: Permit CA Sandbox ↗' }
      ],
      tags: ['Approved-Not-Built', 'Urban Renewal', 'Deterministic GIS', 'Temporal Audit']
    },
    i3: {
      num: '03',
      code: 'I-03',
      state: 'seed',
      stateLabel: 'SEED',
      kicker: 'OPEN IDEA · 3D GEOMETRY / OCCLUSION PRIOR',
      title: 'The unseen back as a general geometric prior',
      subtitle: 'Unifying Verso’s nested feasible distance field and AnisoShift’s viewing-ray asymmetry into one 3D prior',
      hypothesis: 'Single-view placement (Verso) and single-view push-to-place planning (AnisoShift) hit the exact same geometric wall: behind every occluder lies a blind zone with no pixels and zero depth gradient. Can we distill this directional visibility deficit into one reusable 3D prior?',
      design: [
        'Unified directional representation: encode visible front contours and ray-aligned rear support deficits into a single anisotropic signed feasible distance field.',
        'Solver-agnostic interface: feed the same geometric envelope into static placement scoring, active-set LP push planning, and arm collision checks.',
        'Shared benchmark suite: evaluate directional margins vs. isotropic inflation uniformly across YCB-Video, HOPE, and NOCS REAL275.'
      ],
      checks: [
        ['Ray Asymmetry', 'Rear support deficit up to 4.5x lateral width'],
        ['Zero Retraining', 'Analytic camera geometry + sEDT transfer'],
        ['Closed-Loop Eval', 'Joint static placement & rearrangement test'],
        ['Real-Time Budget', 'Stay within 5–50 ms CPU solve latency']
      ],
      risk: 'Over-generalizing the prior risks losing tightness for task-specific constraints like acyclic swept footprints; the boundary between shared geometry and task solver must stay crisp.',
      related: [
        { type: 'paper', id: 'p2', label: 'Related Paper · 02 Verso' },
        { type: 'paper', id: 'p3', label: 'Related Paper · 03 AnisoShift' },
        { type: 'lab', id: 'l2', label: 'Open Lab 02: Occlusion Sandbox ↗' }
      ],
      tags: ['Occlusion Geometry', 'Feasible Distance Field', 'Viewing Ray', 'Unified Benchmark']
    },
    i4: {
      num: '04',
      code: 'I-04',
      state: 'paused',
      stateLabel: 'PAUSED',
      kicker: 'OPEN IDEA · AGENT GOVERNANCE / AUDIT LAYER',
      title: 'An audit layer for agents',
      subtitle: 'Traceable claim ledgers, fail-closed circuit breakers, and automated raw-data reconciliation for real workflows',
      hypothesis: 'Most agent tooling focuses on orchestration and prompting, yet in research review and public-sector workflows, deployability hinges on whether every claim traces back to a primary record—and whether the system halts cleanly when evidence is missing.',
      design: [
        'Mandatory claim ledger: bind every quantitative statement to source file, section/line, and checksum; ungrounded assertions downgrade automatically.',
        'Fail-closed circuit breakers: adopt the ParcelBridge-CA & Yanxin principle—fall back to deterministic rules or offline baselines instead of fabricating answers.',
        'Automated raw-JSON reconciliation: diff prose tables against raw experiment JSON and database snapshots to block silent drift.'
      ],
      checks: [
        ['Sentence Provenance', 'Every claim bound to source docs & raw JSON'],
        ['Fail-Closed Gate', 'Halt or fallback on low confidence'],
        ['Offline Fallback', 'Deterministic rule engine with zero external API'],
        ['Workflow Extraction', 'Distilled from 6 paper audits & Yanxin']
      ],
      risk: 'Paused as a standalone paper until more cross-domain failure traces accumulate; components continue maturing inside the paper audit scripts and Yanxin platform.',
      related: [
        { type: 'system', id: 's4', label: 'Related System · Yanxin RAG' },
        { type: 'system', id: 's2', label: 'Related System · Spatiotemporal IoT' },
        { type: 'lab', id: 'l4', label: 'Open Lab 04: Protocol Audit ↗' }
      ],
      tags: ['Agent Audit', 'Claim Ledger', 'Fail-Closed', 'Auto-Reconciliation']
    }
  };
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

  function openMethodLab(idx, trigger, evt, opts) {
    if (!window.__archiveMethodLab || typeof window.__archiveMethodLab.mount !== 'function') return;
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
    const pm = /^#paper=(p[1-6])$/i.exec(h);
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
  const LANDMARK_DATA_ZH = {
    b1: {
      num: '01',
      kicker: '彩虹台阶 / 核心学术地标',
      title: '仙林图书馆',
      subtitle: '南京邮电大学仙林校区主馆 · 信息通信藏书与自习中枢',
      status: '南京邮电大学 · 仙林校区（文苑路 9 号）',
      img: 'assets/img/landmark-b1.webp',
      alt: '南京邮电大学仙林图书馆 3D 点云示意',
      caption: '仙林图书馆 3D 点云重建：玻璃幕墙立面、彩虹台阶与中轴广场。',
      overview: '南京邮电大学图书馆由仙林校区、三牌楼校区等分馆组成，馆藏以工科与信息通信学科为特色、多学科交融。仙林馆坐落于校园核心轴线之上，大面积通透玻璃幕墙与标志性的彩色台阶构成南邮人日常研读、备考与会合的精神坐标。',
      highlights: [
        '建筑体量开阔规整，玻璃幕墙随日光角度映出天空与绿荫，夜间暖色阅读灯光透出建筑立面。',
        '馆前「彩虹台阶」串联下沉空间与主入口，是仙林校区辨识度最高的校园打卡与留影地标之一。',
        '馆内覆盖纸电融合资源检索、研讨间与静谧阅览区，支撑信息通信、人工智能等多学科科研检索。',
        '开屏默认展示仙林南大门，悬停或切换至本条时，3D 点云平滑形变为图书馆立面与彩虹台阶。'
      ],
      tags: ['彩虹台阶', '玻璃幕墙', '工科与信息通信藏书', '校园中轴'],
      specs: [
        ['主馆', '仙林校区核心馆舍'],
        ['学科特色', '工科 · 信息通信'],
        ['标志景观', '彩虹台阶 · 幕墙'],
        ['点云角色', '01 / 06 地标']
      ],
      note: '仙林校区占地 2026 亩，图书馆与毗邻的鼎山、教学楼群共同构成日常研学动线；可点击上方大图放大查看点云细节，或按键盘 ← / → 浏览其余五处仙林地标。'
    },
    b2: {
      num: '02',
      kicker: '校史馆 · 通信展览馆 · 邮政馆',
      title: '仙林圆楼',
      subtitle: '湖畔环形展馆 · 承载南邮八秩红色通信文脉',
      status: '2007 年建成 · 2022 年八十周年焕新',
      img: 'assets/img/landmark-b2.webp',
      alt: '南京邮电大学仙林圆楼 3D 点云示意',
      caption: '仙林圆楼 3D 点云重建：环状鼓形体量、浅水倒影与滨湖步道。',
      overview: '仙林校区圆楼依湖而建，是南京邮电大学校史馆、通信展览馆与邮政馆的所在地。建筑建成于 2007 年，展区面积约 2,200 平方米，2008 年底移交档案馆管理，并于 2022 年建校 80 周年之际完成全面焕新升级，是新生入学教育与校友返校必访的校史地标。',
      highlights: [
        '三馆合一：系统梳理学校自 1942 年山东抗日根据地战邮干训班起步的办学历程，以及通信技术与邮政文化演进。',
        '环形建筑轮廓舒展通透，临水一侧形成清晰倒影，在四季湖景与绿树掩映下极具建筑辨识度。',
        '2022 年八十周年焕新后引入更丰富的实物陈列与多媒体叙事，成为传承「信达天下，自强不息」南邮精神的重要窗口。'
      ],
      tags: ['2007 年建成', '2,200 ㎡ 展区', '校史 · 通信 · 邮政三馆', '滨湖倒影'],
      specs: [
        ['2007', '圆楼建成时间'],
        ['~2,200 ㎡', '展区总面积'],
        ['2022', '建校 80 周年焕新'],
        ['三馆合一', '校史 · 通信 · 邮政']
      ],
      note: '圆楼既是一座临水公共建筑，也是南邮从战邮烽火走向信息时代的历史档案馆。'
    },
    b3: {
      num: '03',
      kicker: '红色基因纪念广场 / 樱花步道',
      title: '战邮广场',
      subtitle: '三维通信战邮广场 · 红色校史记忆与春日樱花长廊',
      status: '八十华诞校友捐赠共建项目',
      img: 'assets/img/landmark-b3.webp',
      alt: '南京邮电大学战邮广场 3D 点云示意',
      caption: '战邮广场 3D 点云重建：纪念碑雕塑主体、开阔铺装与周围绿植。',
      overview: '仙林校区「三维通信战邮广场」为南京邮电大学建校八十华诞校友捐赠共建项目之一。广场以「战邮精神」红色基因纪念碑为视觉核心，将厚重的战时邮政通信历史与开阔的现代校园公共空间融为一体。',
      highlights: [
        '纪念碑与主题雕塑浓缩了南邮源自抗战时期战时邮务总局干训班的红色血脉与家国情怀。',
        '每逢春季，广场周边樱花盛放，与纪念景观、铺装广场交相辉映，是仙林校区人气最高的赏樱与漫步节点之一。',
        '平时承担校园升旗、主题团日、校史寻访与校友合影等集体仪式功能。'
      ],
      tags: ['三维通信战邮广场', '八十华诞校友共建', '战邮精神', '春日樱花'],
      specs: [
        ['80 周年', '校友捐赠共建节点'],
        ['红色记忆', '战邮精神纪念碑'],
        ['季节景观', '春日樱花大道'],
        ['点云角色', '03 / 06 地标']
      ],
      note: '战邮广场把「厚德、弘毅、求是、笃行」的校训记忆落在日常穿行的校园广场之中。'
    },
    b4: {
      num: '04',
      kicker: '综合体育场馆 / 典礼主会场',
      title: '仙林体育馆',
      subtitle: '双曲大跨屋面体育综合体 · 运动竞技与开学毕业典礼主场',
      status: '总建筑面积 17,321.63 ㎡ · 鼎山西路北侧',
      img: 'assets/img/landmark-b4.webp',
      alt: '南京邮电大学仙林体育馆 3D 点云示意',
      caption: '仙林体育馆 3D 点云重建：大跨弧形金属屋面、主馆与毗邻田径操场。',
      overview: '仙林体育馆坐落于青年教师公寓南侧、鼎山西路北侧，西北侧紧邻体育场主看台，东侧衔接风雨操场。建筑由南京大学建筑规划设计研究院有限公司设计，总建筑面积 17,321.63 平方米，是仙林校区体育教学、大型赛事与全校重要典礼的核心空间。',
      highlights: [
        '屋面紧密型金属系统总面积约 6,500 ㎡，其中体育馆主馆屋顶约 4,800 ㎡、羽毛球馆屋顶约 1,700 ㎡，流线轮廓舒展轻盈。',
        '西北侧与室外标准田径场主看台形成动静呼应，东侧衔接风雨操场，构成完整的校园体育片区。',
        '除日常球类与体测活动外，亦承担新生开学典礼、毕业典礼暨学位授予仪式等全校级大型集会。'
      ],
      tags: ['17,321.63 ㎡', '大跨弧形屋面', '田径场与风雨操场', '开学 / 毕业典礼'],
      specs: [
        ['17,321.63 ㎡', '总建筑面积'],
        ['~4,800 ㎡', '主馆屋顶面积'],
        ['~1,700 ㎡', '羽毛球馆屋顶'],
        ['南大设计院', '建筑规划设计']
      ],
      note: '场馆兼具日常运动活力与全校大型典礼记忆，是每位南邮学子入学与毕业的重要见证。'
    },
    b5: {
      num: '05',
      kicker: '校园演艺中心 / 沉浸式思政堂',
      title: '安恒青春剧场',
      subtitle: '校友捐赠冠名剧场 · 校园文艺展演、表彰与大思政课舞台',
      status: '八十华诞校友捐赠冠名项目',
      img: 'assets/img/landmark-b5.webp',
      alt: '南京邮电大学安恒青春剧场 3D 点云示意',
      caption: '安恒青春剧场 3D 点云重建：阶梯式观众席、舞台声学空间与暖色剧场灯光。',
      overview: '安恒青春剧场是南京邮电大学建校八十华诞校友捐赠冠名项目之一，也是仙林校区最具代表性的室内演艺与文化礼堂。剧场配备专业舞台灯光、扩声系统与阶梯式观众席，常年上演校园文化与思政育人精品活动。',
      highlights: [
        '阶梯式座椅阵列与高挑舞台形成紧凑沉浸的观演视角，声学与灯光系统满足话剧、合唱、交响与报告会等多元需求。',
        '高频承办教师节表彰大会、沉浸式主题思政课、青少年高校科学营开营仪式、十佳歌手与迎新晚会等品牌活动。',
        '点云可视化保留了剧场标志性的阶梯座席、舞台灯光束与对称空间秩序。'
      ],
      tags: ['八十华诞冠名', '阶梯观众席', '沉浸式思政课', '文艺与表彰主舞台'],
      specs: [
        ['校友冠名', '八十华诞捐赠项目'],
        ['功能定位', '演艺 · 思政 · 表彰'],
        ['空间形态', '阶梯座席 + 专业舞台'],
        ['点云角色', '05 / 06 地标']
      ],
      note: '从迎新之夜到沉浸式红色校史剧，安恒青春剧场记录了一届又一届南邮学子的青春舞台。'
    },
    b6: {
      num: '06',
      kicker: '校园制高点 / 精神地标',
      title: '鼎山',
      subtitle: '仙林校区标志性山体景观 · 俯瞰教学楼群与校园四季',
      status: '南京邮电大学 · 仙林校区核心景观带',
      img: 'assets/img/landmark-b6.webp',
      alt: '南京邮电大学鼎山 3D 点云示意',
      caption: '鼎山 3D 点云重建：层叠绿坡、环山步道与周边校园天际线。',
      overview: '鼎山是南京邮电大学仙林校区极具辨识度的自然山体与精神坐标，毗邻教学楼群区、图书馆彩虹台阶与行政楼。校内「鼎山研习营」「鼎山新秋」等育人品牌与文化意象皆因山得名，是连接自然山色与书院气息的校园制高点。',
      highlights: [
        '坐落于仙林校区核心区位，与周边教学楼、图书馆和道路网络自然融合，形成「山在校中、校在绿中」的校园格局。',
        '四季风貌各异：春有新绿繁花，秋有层林尽染，「鼎山新秋」成为南邮校园文化中高频出现的诗意符号。',
        '登高可望仙林校区建筑群轮廓，3D 点云以等高起伏与林木点阵勾勒出开阔的全景层次。'
      ],
      tags: ['鼎山研习营', '鼎山新秋', '校园自然山体', '全景天际线'],
      specs: [
        ['校园山体', '仙林核心自然地标'],
        ['毗邻区域', '教学楼 · 图书馆 · 行政楼'],
        ['文化意象', '鼎山研习营 · 鼎山新秋'],
        ['点云角色', '06 / 06 地标']
      ],
      note: '与开屏默认的仙林南大门遥相呼应，鼎山与五座建筑共同拼出仙林校区的立体空间记忆。'
    }
  };

  const LANDMARK_DATA_EN = {
    b1: {
      num: '01',
      kicker: 'Academic Core / Rainbow Steps',
      title: 'Xianlin Library',
      subtitle: 'Main Library of NJUPT Xianlin Campus · Engineering & ICT Collection Hub',
      status: 'NJUPT · Xianlin Campus (9 Wenyuan Rd)',
      img: 'assets/img/landmark-b1.webp',
      alt: '3D point cloud of NJUPT Xianlin Library',
      caption: '3D point-cloud reconstruction of Xianlin Library: glass curtain walls, rainbow steps, and central axis plaza.',
      overview: 'Part of the NJUPT Library system spanning Xianlin and Sanpailou campuses, the Xianlin Library centers on engineering and information-communications collections across an interdisciplinary catalog. Anchored on the main campus axis, its luminous glass facade and iconic rainbow steps form the daily academic heart of the university.',
      highlights: [
        'Clean, expansive architectural massing whose glass curtain walls mirror changing daylight and radiate warm study light after dusk.',
        'The signature "Rainbow Steps" connect the lower plaza to the main entrance, making it one of the most recognizable campus landmarks.',
        'Integrates print and digital holdings, seminar rooms, and quiet reading halls supporting ICT and AI research.',
        'While the South Gate opens the Hero canvas by default, hovering or selecting this entry morphs the 3D point cloud directly into the library.'
      ],
      tags: ['Rainbow Steps', 'Glass Curtain Wall', 'Engineering & ICT Holdings', 'Campus Axis'],
      specs: [
        ['Main Hall', 'Xianlin Academic Core'],
        ['Collection', 'Engineering & ICT Focus'],
        ['Signature', 'Rainbow Steps & Facade'],
        ['Cloud Slot', '01 / 06 Landmarks']
      ],
      note: 'Set within the 2,026-mu Xianlin Campus, the library anchors the daily study route alongside Dingshan Hill and the teaching blocks. Click the plate above to zoom, or use ← / → to browse all six landmarks.'
    },
    b2: {
      num: '02',
      kicker: 'University History · Telecom · Postal Museums',
      title: 'Xianlin Rotunda',
      subtitle: 'Lakeside Circular Pavilion · Preserving 80+ Years of NJUPT Telecom Heritage',
      status: 'Built 2007 · Renovated for 80th Anniversary (2022)',
      img: 'assets/img/landmark-b2.webp',
      alt: '3D point cloud of NJUPT Xianlin Rotunda',
      caption: '3D point-cloud reconstruction of Xianlin Rotunda: cylindrical pavilion, lakeside reflection, and promenade.',
      overview: 'Rising beside the campus lake, the Xianlin Rotunda houses the NJUPT University History Museum, Telecommunications Exhibition Hall, and Postal Museum. Completed in 2007 with roughly 2,200 m² of exhibition space, it was placed under the University Archives in late 2008 and comprehensively renewed in 2022 for NJUPT’s 80th anniversary.',
      highlights: [
        'Three museums under one roof, tracing NJUPT from its 1942 wartime postal training roots to modern information and communications engineering.',
        'Its circular drum geometry casts a crisp reflection across the lake, creating a distinct architectural silhouette year-round.',
        'The 2022 renewal added curated artifacts and multimedia storytelling, making it a cornerstone stop for incoming students and returning alumni.'
      ],
      tags: ['Built 2007', '~2,200 m² Exhibition', 'Three-in-One Museum', 'Lakeside Reflection'],
      specs: [
        ['2007', 'Completion Year'],
        ['~2,200 m²', 'Exhibition Floor Area'],
        ['2022', '80th Anniversary Renewal'],
        ['3 Museums', 'History · Telecom · Post']
      ],
      note: 'Both a serene lakeside pavilion and a living archive linking NJUPT’s wartime postal heritage to the information age.'
    },
    b3: {
      num: '03',
      kicker: 'Red-Heritage Plaza / Cherry Blossoms',
      title: 'Zhanyou Square',
      subtitle: 'Sunwave Zhanyou Square · Wartime Postal Memorial & Spring Blossom Promenade',
      status: '80th Anniversary Alumni-Donated Landmark',
      img: 'assets/img/landmark-b3.webp',
      alt: '3D point cloud of NJUPT Zhanyou Square',
      caption: '3D point-cloud reconstruction of Zhanyou Square: memorial monument, open stone paving, and surrounding trees.',
      overview: 'Sunwave Zhanyou Square on the Xianlin Campus was co-built through alumni donations celebrating NJUPT’s 80th anniversary. Centered on the Wartime Postal Spirit memorial monument, the plaza weaves the university’s red historical memory into an open, welcoming civic space.',
      highlights: [
        'The central monument commemorates NJUPT’s origins in the wartime postal training corps and its enduring commitment to communications.',
        'Each spring, cherry blossoms frame the memorial plaza and walkways, making it one of the campus’s favorite seasonal gathering spots.',
        'Regularly hosts flag-raising ceremonies, heritage tours, and alumni commemorations.'
      ],
      tags: ['Sunwave Zhanyou Square', '80th Anniversary Gift', 'Wartime Postal Spirit', 'Cherry Blossoms'],
      specs: [
        ['80th Anniv.', 'Alumni Co-Built Project'],
        ['Memorial', 'Wartime Postal Monument'],
        ['Seasonality', 'Spring Cherry Blossoms'],
        ['Cloud Slot', '03 / 06 Landmarks']
      ],
      note: 'Zhanyou Square brings NJUPT’s founding spirit into the everyday rhythm of campus life.'
    },
    b4: {
      num: '04',
      kicker: 'Sports Complex / Commencement Arena',
      title: 'Xianlin Gymnasium',
      subtitle: 'Long-Span Curved-Roof Arena · Athletics Hub & University Ceremony Venue',
      status: '17,321.63 m² GFA · North of Dingshan West Rd',
      img: 'assets/img/landmark-b4.webp',
      alt: '3D point cloud of NJUPT Xianlin Gymnasium',
      caption: '3D point-cloud reconstruction of Xianlin Gymnasium: long-span curved roof, main arena, and adjacent track field.',
      overview: 'Located south of the Young Faculty Apartments and north of Dingshan West Road—flanked by the main stadium grandstand to the northwest and the covered sports ground to the east—the Xianlin Gymnasium was designed by the Architectural Planning and Design Institute of Nanjing University with a total gross floor area of 17,321.63 m².',
      highlights: [
        'Its compact metal roofing system spans roughly 6,500 m² in total, including about 4,800 m² over the main arena and 1,700 m² over the badminton hall.',
        'Pairs with the outdoor track-and-field grandstand and adjacent covered sports ground to form a cohesive athletics precinct.',
        'Serves both daily athletics and university-wide milestones, including opening convocations and commencement ceremonies.'
      ],
      tags: ['17,321.63 m² GFA', 'Curved Long-Span Roof', 'Track & Covered Field', 'Commencement Venue'],
      specs: [
        ['17,321.63 m²', 'Total Gross Floor Area'],
        ['~4,800 m²', 'Main Arena Roof'],
        ['~1,700 m²', 'Badminton Hall Roof'],
        ['NJU Design', 'Architectural Institute']
      ],
      note: 'A venue shared by daily athletics and every student’s arrival convocation and graduation ceremony.'
    },
    b5: {
      num: '05',
      kicker: 'Performing Arts / Cultural Hall',
      title: 'Anheng Youth Theater',
      subtitle: 'Alumni-Named Auditorium · Stage for Arts, Honors & Immersive Lectures',
      status: '80th Anniversary Alumni-Named Project',
      img: 'assets/img/landmark-b5.webp',
      alt: '3D point cloud of NJUPT Anheng Youth Theater',
      caption: '3D point-cloud reconstruction of Anheng Youth Theater: terraced seating, acoustic stage, and warm theatrical lighting.',
      overview: 'Named through an alumni donation for NJUPT’s 80th anniversary, Anheng Youth Theater is the flagship indoor performance and cultural auditorium on the Xianlin Campus. Equipped with professional stage lighting, acoustics, and tiered seating, it hosts major campus productions and assemblies year-round.',
      highlights: [
        'Terraced seating rows and a high proscenium stage provide clear sightlines and warm acoustic presence for drama, choral, and lecture events.',
        'Hosts Teachers’ Day commendations, immersive civic-education stage courses, youth science-camp openings, and student galas.',
        'The 3D point cloud preserves the hall’s layered seating geometry, stage beams, and symmetrical spatial rhythm.'
      ],
      tags: ['80th Anniv. Naming', 'Tiered Auditorium', 'Immersive Stage', 'Campus Arts Hub'],
      specs: [
        ['Alumni Named', '80th Anniversary Project'],
        ['Role', 'Arts · Lectures · Honors'],
        ['Layout', 'Tiered Seating + Stage'],
        ['Cloud Slot', '05 / 06 Landmarks']
      ],
      note: 'From freshman welcome nights to campus theater productions, Anheng Youth Theater frames generations of student memories.'
    },
    b6: {
      num: '06',
      kicker: 'Campus Summit / Natural Landmark',
      title: 'Dingshan Hill',
      subtitle: 'Signature Wooded Hill of Xianlin Campus · Overlooking Teaching Blocks & Seasons',
      status: 'NJUPT · Xianlin Campus Core Landscape',
      img: 'assets/img/landmark-b6.webp',
      alt: '3D point cloud of NJUPT Dingshan Hill',
      caption: '3D point-cloud reconstruction of Dingshan Hill: layered wooded slopes, trails, and surrounding campus skyline.',
      overview: 'Dingshan Hill is the defining natural elevation and cultural symbol of NJUPT’s Xianlin Campus, nestled beside the teaching building clusters, the library’s rainbow steps, and the administration building. Campus traditions such as the "Dingshan Study Camp" and "Dingshan New Autumn" take their name from this hill.',
      highlights: [
        'Anchored at the heart of the campus, blending natural topography with academic buildings to create a green, hillside university landscape.',
        'Shifts dramatically through the seasons—lush foliage in spring and layered autumn colors celebrated across campus photography and writing.',
        'The 3D point cloud captures its gentle topographic contours and wooded crown overlooking the surrounding campus skyline.'
      ],
      tags: ['Dingshan Study Camp', 'Dingshan New Autumn', 'Natural Campus Hill', 'Campus Panorama'],
      specs: [
        ['Topography', 'Signature Campus Hill'],
        ['Neighbors', 'Teaching · Library · Admin'],
        ['Traditions', 'Study Camp · New Autumn'],
        ['Cloud Slot', '06 / 06 Landmarks']
      ],
      note: 'Echoing the South Gate on the opening canvas, Dingshan Hill and the five buildings complete the spatial portrait of Xianlin Campus.'
    }
  };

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

  const hlbBar = qs('#heroLandmarkBar');
  const hlbBtn = qs('#heroLandmarkBtn');
  const hlbIdx = qs('#heroLandmarkIdx');
  const hlbName = qs('#heroLandmarkName');
  const hlbCta = qs('#heroLandmarkCta');
  const hlbPrev = qs('#heroLandmarkPrev');
  const hlbNext = qs('#heroLandmarkNext');

  function syncHeroLandmarkBar() {
    if (!hlbBar) return;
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
    [dossierEl, hlbBar].forEach(el => {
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
    if (hlbBar) hlbBar.classList.remove('is-ticking');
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
  if (hlbBtn) {
    hlbBtn.addEventListener('click', e => {
      SFX.click();
      stopHeroLandmarkAuto();
      const targetId = heroLandmarkKey === 'gate' ? 'b1' : heroLandmarkKey;
      showDossierPlate(targetId);
      openLandmark(targetId, hlbBtn, e);
    });
  }
  if (hlbPrev) {
    hlbPrev.addEventListener('click', () => { SFX.click(); stepHeroLandmark(-1); });
  }
  if (hlbNext) {
    hlbNext.addEventListener('click', () => { SFX.click(); stepHeroLandmark(1); });
  }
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
    if (modalOpen || cmdOpen || !heroLandmarkInView || window.scrollY > window.innerHeight * 0.6) return;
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
    window.addEventListener('resize', scheduleDossier, { passive: true });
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
  function syncDossierLang() {
    if (dossierPeekField) {
      const db = getLandmarkData()[dossierActive];
      if (db) dossierPeekField.textContent = db.kicker || '';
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
    i18nTargets.forEach(({ el, entry }) => {
      const t = entry[l];
      if (!t) return;
      if (t.html != null) {
        el.innerHTML = t.html;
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
    if (!finePointer || !motionOn) return;
    qsa('.magnetic').forEach(el => {
      let raf = null, tx = 0, ty = 0, cx = 0, cy = 0, active = false;
      const max = parseFloat(el.dataset.mag || '9');
      const step = () => {
        cx = lerp(cx, tx, 0.22); cy = lerp(cy, ty, 0.22);
        el.style.translate = `${cx.toFixed(2)}px ${cy.toFixed(2)}px`;
        if (active || Math.abs(cx) > 0.05 || Math.abs(cy) > 0.05) raf = requestAnimationFrame(step);
        else { el.style.translate = ''; raf = null; }
      };
      el.addEventListener('pointermove', e => {
        if (e.pointerType !== 'mouse') return;
        const r = el.getBoundingClientRect();
        const dx = (e.clientX - (r.left + r.width / 2)) / (r.width / 2);
        const dy = (e.clientY - (r.top + r.height / 2)) / (r.height / 2);
        tx = clamp(dx, -1, 1) * max; ty = clamp(dy, -1, 1) * max * 0.7;
        active = true; if (!raf) raf = requestAnimationFrame(step);
      });
      el.addEventListener('pointerleave', () => { active = false; tx = 0; ty = 0; if (!raf) raf = requestAnimationFrame(step); });
    });
  }

  function initTilt() {
    if (!finePointer || !motionOn) return;
    qsa('.tilt').forEach(el => {
      const inner = qs('.tilt-inner', el);
      if (!inner) return;
      let raf = null, rx = 0, ry = 0, trx = 0, tryy = 0, active = false, leaveTimer = null;
      const step = () => {
        rx = lerp(rx, trx, 0.12); ry = lerp(ry, tryy, 0.12);
        inner.style.transform = `rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) scale(${active ? 1.015 : 1})`;
        if (active || Math.abs(rx) > 0.03 || Math.abs(ry) > 0.03) raf = requestAnimationFrame(step);
        else { inner.style.transform = ''; raf = null; }
      };
      const card = el.closest('.sys') || el;
      card.addEventListener('pointermove', e => {
        if (e.pointerType !== 'mouse') return;
        const r = el.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width - 0.5;
        const py = (e.clientY - r.top) / r.height - 0.5;
        trx = clamp(-py * 6, -6, 6); tryy = clamp(px * 7, -7, 7);
        active = true; if (!raf) raf = requestAnimationFrame(step);
      });
      card.addEventListener('pointerleave', () => {
        active = false; trx = 0; tryy = 0;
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

  function probeWorldAt(py, wipeHit) {
    if (wipeHit) return wipeHit.cutY > py ? wipeHit.w.from : wipeHit.w.to;
    for (let i = 0; i < worldDefs.length; i++) {
      const r = worldDefs[i][1].getBoundingClientRect();
      if (r.top <= py && r.bottom >= py) return worldDefs[i][0];
    }
    return 'paper';
  }

  function probeWorldAtPoint(py) {
    const vh = window.innerHeight;
    if (!(py >= 0 && py <= vh)) return activeWorld;
    for (let i = 0; i < worldWipes.length; i++) {
      const w = worldWipes[i];
      const r = w.el.getBoundingClientRect();
      if (r.top <= py && r.bottom >= py) {
        const travel = Math.max(1, r.height - vh);
        const wp = clamp(-r.top / travel, 0, 1);
        const cutY = motionOn ? (1 - wp) * vh : (r.top + r.height * 0.5);
        return py < cutY ? w.from : w.to;
      }
    }
    return probeWorldAt(py, null);
  }

  function syncCursorWorld() {
    const cw = probeWorldAtPoint(cur.y);
    if (cw !== activeCursorWorld) {
      activeCursorWorld = cw;
      html.dataset.cursorWorld = cw;
    }
    if (cursor) cursor.classList.toggle('on-dark', cw !== 'paper');
  }

  function applyWorldChrome(y, p, world, navWorld) {
    nav.classList.toggle('scrolled', y > 24);
    const navDark = navWorld !== 'paper';
    const bodyDark = world !== 'paper';
    nav.classList.toggle('on-dark', navDark);
    body.classList.toggle('on-dark', bodyDark);
    if (navWorld !== activeNavWorld) { activeNavWorld = navWorld; html.dataset.navWorld = navWorld; if (themeColorMeta) themeColorMeta.setAttribute('content', WORLD_THEME_COLOR[navWorld] || '#F1EEE5'); }
    if (world !== activeWorld) { activeWorld = world; html.dataset.world = world; }
    syncCursorWorld();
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
    const y = window.scrollY;
    const vh = window.innerHeight;
    const maxY = Math.max(1, document.documentElement.scrollHeight - vh);
    const p = clamp(y / maxY, 0, 1);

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

    updatePaperFocus();

    // methods progress rail
    if (methodSection) {
      const r = methodSection.getBoundingClientRect();
      methodSection.style.setProperty('--mprog', clamp((vh - r.top) / (r.height + vh * 0.2), 0, 1).toFixed(4));
      if (methodRailFill) methodRailFill.style.setProperty('--mprog', clamp((vh - r.top - vh * 0.25) / (r.height * 0.78), 0, 1).toFixed(4));
    }

    // scroll-driven sticky world wipes: update --p (0 -> 1) and sync nav/world across the dividing blade
    const probeY = vh * 0.50;
    const navProbeY = 34;
    let navWipe = null;
    let probeWipe = null;
    const WIPE_GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789/+#◈✦';
    for (let i = 0; i < worldWipes.length; i++) {
      const w = worldWipes[i];
      const r = w.el.getBoundingClientRect();
      const travel = Math.max(1, r.height - vh);
      const wp = clamp(-r.top / travel, 0, 1);
      if (Math.abs(wp - w.lastP) > 0.0005) {
        w.lastP = wp;
        w.el.style.setProperty('--p', wp.toFixed(4));
        const heat = clamp(1 - Math.abs(wp - 0.5) * 3.1, 0, 1);
        w.el.style.setProperty('--heat', heat.toFixed(4));
        if (w.fx === 'cyber' && !html.classList.contains('is-jumping') && r.bottom > -120 && r.top < vh + 120) {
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
      const cutY = (1 - wp) * vh;
      if (r.top <= navProbeY && r.bottom >= navProbeY) navWipe = { w, cutY };
      if (r.top <= probeY && r.bottom >= probeY) probeWipe = { w, cutY };
    }

    const world = probeWorldAt(probeY, probeWipe);
    const navWorld = probeWorldAt(navProbeY, navWipe);
    applyWorldChrome(y, p, world, navWorld);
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
    window.addEventListener('resize', onResize, { passive: true });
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
  if (btnPrev) btnPrev.addEventListener('click', () => goToPaper(currentPaper - 1));
  if (btnNext) btnNext.addEventListener('click', () => goToPaper(currentPaper + 1));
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
    if (loader) loader.classList.add('done');
    body.classList.remove('loading');
    body.classList.add('ready');
    setTimeout(() => { if (loader) loader.style.display = 'none'; }, 1150);
  }
  function runLoader() {
    if (!motionOn || !loader) {
      if (loader) loader.style.display = 'none';
      body.classList.add('ready');
      return;
    }
    body.classList.add('loading');
    const countEl = qs('#loaderCount');
    const barEl = qs('#loaderBar');
    const worldPills = qsa('#loaderWorlds span');
    const dur = 1050;
    const start = performance.now();
    function tick(now) {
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
    requestAnimationFrame(tick);
    setTimeout(finishLoader, 2400);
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
      if (methodRailFill) methodRailFill.style.setProperty('--mprog', '1');
      progressBar.style.setProperty('--progress', '0');
      html.classList.remove('has-cursor');
      if (loader) loader.style.display = 'none';
      body.classList.remove('loading');
      body.classList.add('ready');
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
      motionOn = !motionOn;
      try { localStorage.setItem('archive-motion', motionOn ? 'on' : 'off'); } catch (e) {}
      applyMotionState(false);
      Field.setMotion(motionOn);
      if (restartThemes) restartThemes();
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
      if (img.complete && img.naturalWidth) mark(); else img.addEventListener('load', mark, { once: true });
      if (!img.complete) img.addEventListener('load', () => { syncResearch(); }, { once: true });
    });
  }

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
    let W = 0, H = 0, dpr = 1, pts = [], raf = 0, visible = false;
    const mouse = { x: -1, y: -1 };
    const rnd = (a, b) => a + Math.random() * (b - a);
    const still = () => !motionOn || html.classList.contains('reduced') || document.hidden;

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
    function start() {
      if (!visible || still()) return;
      if (!raf) raf = requestAnimationFrame(loop);
    }

    build();
    draw(0);
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(entries => {
        entries.forEach(en => { visible = en.isIntersecting; if (visible) start(); });
      }, { threshold: 0.04 }).observe(section);
    } else { visible = true; start(); }
    let rz = 0;
    const rebuild = () => { clearTimeout(rz); rz = setTimeout(() => { build(); draw(0); start(); }, 140); };
    window.addEventListener('resize', rebuild);
    if ('ResizeObserver' in window) {
      let roRaf = 0;
      new ResizeObserver(() => {
        if (roRaf) return;
        roRaf = requestAnimationFrame(() => { roRaf = 0; build(); draw(0); start(); });
      }).observe(section);
    }
    section.addEventListener('pointermove', e => {
      if (e.pointerType === 'touch') { mouse.x = -1; return; }
      const r = section.getBoundingClientRect();
      mouse.x = e.clientX - r.left; mouse.y = e.clientY - r.top;
    }, { passive: true });
    section.addEventListener('pointerleave', () => { mouse.x = -1; mouse.y = -1; });
    worldRestarts.push(() => { build(); draw(0); start(); });
  }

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

    let W = 0, H = 0, dpr = 1, raf = 0, visible = false, state = null;
    const mouse = { x: -1, y: -1, active: false };
    const still = () => !motionOn || html.classList.contains('reduced') || document.hidden;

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
      draw(t);
      raf = requestAnimationFrame(loop);
    }

    function start() {
      if (!visible || still()) return;
      if (!raf) raf = requestAnimationFrame(loop);
    }

    build();
    draw(0);
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(entries => {
        entries.forEach(en => {
          visible = en.isIntersecting;
          if (visible) start();
        });
      }, { threshold: 0.02, rootMargin: '80px 0px' }).observe(section);
    } else {
      visible = true;
      start();
    }

    let rz = 0;
    const rebuild = () => { clearTimeout(rz); rz = setTimeout(() => { build(); draw(0); start(); }, 150); };
    window.addEventListener('resize', rebuild);
    if ('ResizeObserver' in window) {
      let roRaf = 0;
      new ResizeObserver(() => {
        if (roRaf) return;
        roRaf = requestAnimationFrame(() => { roRaf = 0; build(); draw(0); start(); });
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

    worldRestarts.push(() => { build(); draw(0); start(); });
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

        for (let i = 0; i < s.ribbons.length; i++) {
          const rb = s.ribbons[i];
          const grad = ctx.createLinearGradient(0, rb.yBase, W, rb.yBase);
          if (rb.tint) {
            grad.addColorStop(0, 'rgba(130,164,255,0)');
            grad.addColorStop(0.22, 'rgba(166,196,255,0.16)');
            grad.addColorStop(0.5, 'rgba(242,247,255,0.28)');
            grad.addColorStop(0.78, 'rgba(150,180,255,0.16)');
            grad.addColorStop(1, 'rgba(130,164,255,0)');
          } else {
            grad.addColorStop(0, 'rgba(195,212,245,0)');
            grad.addColorStop(0.28, 'rgba(220,232,255,0.14)');
            grad.addColorStop(0.52, 'rgba(140,175,255,0.22)');
            grad.addColorStop(0.8, 'rgba(220,232,255,0.12)');
            grad.addColorStop(1, 'rgba(195,212,245,0)');
          }
          ctx.beginPath();
          for (let x = -step; x <= W + step; x += step) {
            const y = waveY(rb, x);
            if (x === -step) ctx.moveTo(x, y); else ctx.lineTo(x, y);
          }
          ctx.strokeStyle = grad;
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
      { id: 'p6', num: '06', cluster: 'eval', rx: 0.54, ry: 0.76, mx: 0.72, my: 0.76 }
    ];
    const edges = [
      ['p2', 'p3', 'RGB-D / Tabletop 3D', 'RGB-D / 桌面三维几何'],
      ['p1', 'p2', 'Spatial Geometry', '三维空间建模'],
      ['p4', 'p5', 'Inference-Time Masking', '推理期零权重门控'],
      ['p5', 'p6', 'LLM Protocol Shift', 'LLM 协议与阈值偏移'],
      ['p4', 'p6', 'Representation Audit', '表征可审计性'],
      ['p3', 'p6', 'Forensic Audit', '实验一致性审计']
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

        ctx.fillStyle = isHot ? 'rgba(18,26,48,0.96)' : 'rgba(10,14,26,0.9)';
        ctx.strokeStyle = cl.col;
        ctx.lineWidth = isHot ? 2.2 : 1.3;
        ctx.beginPath();
        ctx.arc(n.x, n.y, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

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

    function loop(t) {
      raf = 0;
      if (mode !== 'graph' || !visible || document.hidden) return;
      if (motionOn && !html.classList.contains('reduced')) stepPhysics(t || 0);
      draw(t || 0);
      raf = requestAnimationFrame(loop);
    }
    function start() {
      if (mode !== 'graph' || !visible) return;
      if (!raf) raf = requestAnimationFrame(loop);
    }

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
    window.addEventListener('resize', () => { if (mode === 'graph') { build(); draw(performance.now()); } });
  }

  /* ------------------------------------------------------------
     16. Pro Research Spotlight Command Palette (⌘K / Ctrl+K)
     ------------------------------------------------------------ */
  let openCommandPalette = () => {};
  let syncDockLang = () => {};
  let syncVersesLang = () => {};
  function initCommandPalette() {
    const overlay = qs('#cmdOverlay');
    const dialog = qs('#cmdDialog');
    const floatTab = qs('#floatTab');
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
            card.scrollIntoView({ behavior: motionOn ? 'smooth' : 'auto', block: 'center' });
          }
        });
      });

      // 4. Sectors (6)
      const sectors = [
        ['#top', '00', 'Hero / Index', 'PAPER DESK', '返回顶部、粒子场与论文索引', 'Back to top, particle field & paper index', 'top hero home 顶部 首页'],
        ['#research', '01', 'Research', 'LIQUID CHROME', '六篇论文画廊与交互式知识图谱', 'Six working papers gallery & interactive knowledge graph', 'research papers 论文 研究 液态铬'],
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
            const sec = qs('#research');
            if (sec) sec.scrollIntoView({ behavior: motionOn ? 'smooth' : 'auto' });
            const wrap = qs('#researchGraphWrap');
            setResearchView(wrap && wrap.hidden ? 'graph' : 'gallery');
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
          title: lang === 'en' ? 'Copy All 6 BibTeX Entries' : '一键打包复制全部 6 篇论文 BibTeX',
          sub: 'ParcelBridge-CA · Verso · AnisoShift · CentraGate · UNMUTE · Relief',
          tag: 'BIB×6',
          kw: 'bibtex cite citation all copy 引用 打包 复制 全部',
          run: () => {
            const bundle = PAPER_ORDER.map(id => buildBibTeX(id)).filter(Boolean).join('\n\n');
            copyTextSafe(bundle).then(() => {
              SFX.click();
              flashToast(lang === 'en' ? 'COPIED ALL 6 BIBTEX ✓' : '已复制全部 6 篇 BIBTEX ✓');
            });
          }
        },
        {
          ico: '✦',
          title: lang === 'en' ? 'Open a Random Paper' : '随机打开一篇论文',
          sub: lang === 'en' ? 'Jump straight into a random paper' : '从 6 篇研究工作里随机抽取一篇打开详情',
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
          if (scope === btn.dataset.scope) { input.focus(); return; }
          scope = btn.dataset.scope;
          SFX.tick();
          render(input.value, 0, { animate: true, instantPill: false });
          input.focus();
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
          const sec = qs('#research');
          if (sec) sec.scrollIntoView({ behavior: motionOn ? 'smooth' : 'auto' });
          setResearchView('graph');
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
        if (!storageKey) return;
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
      onClick: () => openCmd()
    });
    const dockDrag = makeDraggable(dockBar, dialog, 'archive-dock-pos', {
      minTop: 72,
      pad: 12,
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
        setTimeout(() => { if (chatInput) chatInput.focus(); }, 20);
      } else {
        requestAnimationFrame(() => { syncTabPill(true); syncListRail(true); });
        setTimeout(() => input.focus(), 20);
      }
    }

    /* --- Zero-API Intelligent Archive Assistant --- */
    const PAPER_ALIASES = {
      p1: ['p1', '01', 'parcelbridge', 'parcel', 'ca', 'gis', 'postgis', '元胞', '城市扩展', '审批文本', '斯塔滕', '奥斯汀', '墨尔本', '连云港', '第一篇', '第1篇'],
      p2: ['p2', '02', 'verso', '可逆', '双层', '反向', '编辑', '第二篇', '第2篇'],
      p3: ['p3', '03', 'anisoshift', 'aniso', 'push', '推挤', '桌面', 'rgb-d', 'rgbd', '各向异性', '第三篇', '第3篇'],
      p4: ['p4', '04', 'centragate', 'centra', 'erasure', '擦除', '概念擦除', '扩散', 'diffusion', 'flux', '第四篇', '第4篇'],
      p5: ['p5', '05', 'unmute', '缄默', '语义', '路由', '多语言', '第五篇', '第5篇'],
      p6: ['p6', '06', 'relief', 'valence', '情绪', '效价', '评判', '协议依赖', '第六篇', '第6篇']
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
        flashToast('COPIED ALL 6 BIBTEX ✓');
        return {
          html: `<p>${isEn ? 'Copied all <strong>6 BibTeX entries</strong> to your clipboard.' : '已将全部 <strong>6 篇论文的 BibTeX</strong> 复制到剪贴板。'}</p>`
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

      // 4. All 6 Papers Overview
      if (/(论文|研究|6篇|六篇|总览|清单|paper|research|overview|list)/.test(qLow)) {
        const rows = PAPER_ORDER.map(id => {
          const p = data[id];
          return `<li><strong>${escHtml(p.num)} ${escHtml(p.title)}</strong> (${escHtml(p.kicker)}) — ${escHtml(p.subtitle)} <code>${escHtml(p.status)}</code></li>`;
        }).join('');
        return {
          html: `<p>${isEn ? 'Archive contains <strong>6 research papers</strong>:' : '本站共收录 <strong>6 篇研究工作</strong>：'}</p><ul>${rows}</ul>`,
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
          ? `I can answer questions about the <strong>6 papers</strong> (ParcelBridge-CA, Verso, AnisoShift, CentraGate, UNMUTE, Relief), compare any two papers, inspect <strong>${totalSys} systems / 4 ideas / methods</strong>, or run workstation commands.`
          : `我可以解答关于 <strong>6 篇论文</strong>（ParcelBridge-CA、Verso、AnisoShift、CentraGate、UNMUTE、Relief）的细节、对比任意两篇论文、检索 <strong>${totalSys} 个系统 / 4 条想法 / 方法论</strong>，或直接执行工作台指令。`}</p>`,
        chips: isEn
          ? ['Compare Verso vs AnisoShift', 'CentraGate key metrics', 'List all 6 papers', 'Open Knowledge Graph']
          : ['对比 Verso 和 AnisoShift', 'CentraGate 的核心指标是什么？', '6 篇论文总览', '打开知识图谱']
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
            ? ['Compare Verso vs AnisoShift', 'CentraGate key metrics?', 'Overview of 6 papers', 'Open Knowledge Graph']
            : ['对比 Verso 和 AnisoShift', 'CentraGate 的核心指标是什么？', '6 篇论文总览', '打开知识图谱']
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
    if (clearBtn) clearBtn.addEventListener('click', () => { input.value = ''; render('', 0, { animate: true, instantPill: true }); input.focus(); });
    if (chatSend) chatSend.addEventListener('click', () => submitChatQuery(chatInput ? chatInput.value : ''));
    if (chatClear) chatClear.addEventListener('click', () => { SFX.tick(); lastChatPaperId = null; renderChatWelcome(); if (chatInput) chatInput.focus(); });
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
        '<div class="hud-row"><span>ARCHIVE</span><b>06 / 06</b></div>' +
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
          '<img id="imgLightboxImg" src="" alt="">' +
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
      applyMotionState(false);
      Field.init();
      startScrollLoop();
      syncWorldState();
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
    if (!motionOn || cursorLoopActive) return;
    cursorLoopActive = true;
    const loop = () => {
      if (!motionOn) { cursorLoopActive = false; return; }
      updateCursor();
      requestAnimationFrame(loop);
    };
    loop();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

})();
