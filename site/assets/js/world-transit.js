/* ============================================================================
   WORLD-TRANSIT.JS — Six-World Bespoke Canvas Cinema Transit Engine
   Renders per-world real-time Canvas 2D visuals, distinct entry/exit geometry,
   kinetic bilingual poetry typography, click/wheel skip, and optional SFX.
   Zero idle overhead: RAF runs strictly during active ~1.65s world jumps.
   ============================================================================ */
(() => {
  'use strict';

  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const easeOutCubic = t => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
  const easeInOutCubic = t => {
    const x = clamp(t, 0, 1);
    return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
  };
  const easeOutExpo = t => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * clamp(t, 0, 1)));

  const CYBER_GLYPHS = '0123456789ABCDEF/+#◈✦⚡▓▒';

  const WORLD_META = {
    paper: {
      num: '00', code: '00 PAPER DESK', dark: false,
      zh: '「俱怀逸兴壮思飞，欲上青天览明月。」', zhCite: '— 李白',
      en: '“To strive, to seek, to find, and not to yield.”', enCite: '— Alfred, Lord Tennyson'
    },
    chrome: {
      num: '01', code: '01 LIQUID CHROME', dark: true,
      zh: '「滟滟随波千万里，何处春江无月明。」', zhCite: '— 张若虚',
      en: '“The tide is full, the moon lies fair upon the straits.”', enCite: '— Matthew Arnold'
    },
    stars: {
      num: '02', code: '02 CONSTELLATION', dark: true,
      zh: '「星垂平野阔，月涌大江流。」', zhCite: '— 杜甫',
      en: '“Ye stars! which are the poetry of heaven!”', enCite: '— Lord Byron'
    },
    holo: {
      num: '03', code: '03 HOLO CARD', dark: true,
      zh: '「云销雨霁，彩彻区明。」', zhCite: '— 王勃',
      en: '“Life, like a dome of many-coloured glass, stains the white radiance of Eternity.”', enCite: '— Percy Bysshe Shelley'
    },
    cyber: {
      num: '04', code: '04 CYBERPUNK', dark: true,
      zh: '「东风夜放花千树，更吹落、星如雨。」', zhCite: '— 辛弃疾',
      en: '“Do not go gentle into that good night. Rage, rage against the dying of the light.”', enCite: '— Dylan Thomas'
    },
    vapor: {
      num: '05', code: '05 VAPORWAVE', dark: true,
      zh: '「落霞与孤鹜齐飞，秋水共长天一色。」', zhCite: '— 王勃',
      en: '“Whose dwelling is the light of setting suns, and the round ocean and the living air.”', enCite: '— William Wordsworth'
    }
  };

  let stageEl = null, canvas = null, ctx = null;
  let wmEl = null, routeFromEl = null, routeToEl = null, verseEl = null, citeEl = null, hintEl = null;
  let rafId = 0;
  let active = null;
  let audioCtx = null;

  function playWorldSound(world) {
    const btn = document.getElementById('sfxToggle');
    if (!btn || btn.getAttribute('aria-pressed') !== 'true') return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      if (!audioCtx) audioCtx = new AC();
      if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
      const now = audioCtx.currentTime;
      const playTone = (f0, f1, dur, delay, gainPeak, type) => {
        const osc = audioCtx.createOscillator();
        const g = audioCtx.createGain();
        osc.type = type || 'sine';
        osc.frequency.setValueAtTime(f0, now + delay);
        if (f1 && f1 !== f0) osc.frequency.exponentialRampToValueAtTime(f1, now + delay + dur);
        g.gain.setValueAtTime(0.0001, now + delay);
        g.gain.exponentialRampToValueAtTime(gainPeak, now + delay + 0.03);
        g.gain.exponentialRampToValueAtTime(0.0001, now + delay + dur);
        osc.connect(g); g.connect(audioCtx.destination);
        osc.start(now + delay); osc.stop(now + delay + dur + 0.02);
      };
      if (world === 'paper') {
        playTone(220, 196, 0.42, 0.02, 0.024, 'sine');
        playTone(330, 330, 0.35, 0.09, 0.014, 'triangle');
      } else if (world === 'chrome') {
        playTone(440, 660, 0.48, 0.0, 0.020, 'sine');
        playTone(880, 1175, 0.40, 0.06, 0.012, 'triangle');
      } else if (world === 'stars') {
        playTone(261.6, 261.6, 0.65, 0.0, 0.018, 'sine');
        playTone(392.0, 392.0, 0.65, 0.08, 0.015, 'sine');
        playTone(587.3, 587.3, 0.55, 0.16, 0.012, 'triangle');
      } else if (world === 'holo') {
        playTone(523.2, 659.2, 0.38, 0.0, 0.016, 'sine');
        playTone(784.0, 987.8, 0.42, 0.07, 0.014, 'sine');
        playTone(1046.5, 1318.5, 0.38, 0.14, 0.010, 'triangle');
      } else if (world === 'cyber') {
        playTone(140, 520, 0.18, 0.0, 0.020, 'sawtooth');
        playTone(880, 440, 0.22, 0.12, 0.014, 'square');
      } else if (world === 'vapor') {
        playTone(196, 246.9, 0.62, 0.0, 0.022, 'triangle');
        playTone(293.7, 370.0, 0.60, 0.09, 0.016, 'sine');
        playTone(440.0, 493.9, 0.55, 0.18, 0.012, 'sine');
      }
    } catch (_) {}
  }

  function ensureStage() {
    if (stageEl) return stageEl;
    stageEl = document.createElement('div');
    stageEl.className = 'wt-stage';
    stageEl.setAttribute('aria-hidden', 'true');
    stageEl.innerHTML =
      '<canvas class="wt-canvas"></canvas>' +
      '<div class="wt-watermark" aria-hidden="true">00</div>' +
      '<div class="wt-plate">' +
        '<div class="wt-route"><span class="wt-from"></span><span class="wt-arrow">⟶</span><span class="wt-to"></span></div>' +
        '<p class="wt-verse"></p>' +
        '<div class="wt-cite"></div>' +
        '<div class="wt-bar"></div>' +
      '</div>' +
      '<div class="wt-hint mono"></div>';
    document.body.appendChild(stageEl);
    canvas = stageEl.querySelector('.wt-canvas');
    ctx = canvas.getContext('2d');
    wmEl = stageEl.querySelector('.wt-watermark');
    routeFromEl = stageEl.querySelector('.wt-from');
    routeToEl = stageEl.querySelector('.wt-to');
    verseEl = stageEl.querySelector('.wt-verse');
    citeEl = stageEl.querySelector('.wt-cite');
    hintEl = stageEl.querySelector('.wt-hint');

    const trySkip = () => {
      if (!active || active.skipping) return;
      const elapsed = performance.now() - active.t0;
      if (elapsed > active.enterMs + 40 && elapsed < active.enterMs + active.holdMs - 60) {
        active.skipping = true;
        active.holdMs = Math.max(40, elapsed - active.enterMs);
      }
    };
    window.addEventListener('pointerdown', trySkip, { passive: true });
    window.addEventListener('wheel', trySkip, { passive: true });
    window.addEventListener('keydown', e => {
      if (e.key === 'Escape' && active) {
        e.preventDefault();
        e.stopPropagation();
        trySkip();
      }
    }, true);
    return stageEl;
  }

  function getCrispDpr(W, H) {
    const raw = Math.max(1, window.devicePixelRatio || 1);
    const maxDpr = 2;
    const budgetDpr = Math.sqrt(6000000 / Math.max(1, W * H));
    return Math.max(1, Math.min(raw, maxDpr, budgetDpr));
  }

  // Offscreen high-quality plate/logo baker: runs bicubic downsample ONCE per size/image,
  // then blits at 1:1 Retina resolution on every animation frame (zero perceptible quality loss).
  const bakedPlates = new Map();
  function clearBakedCaches() {
    bakedPlates.clear();
    paperBake = null;
  }
  function drawBakedCover(targetCtx, img, rx, ry, rw, rh, focusY, overscan) {
    if (!img || !img.complete || !img.naturalWidth) return false;
    const fy = focusY == null ? 0.5 : focusY;
    const ov = overscan || 1.05;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const pw = Math.max(1, Math.round(rw * ov * dpr));
    const ph = Math.max(1, Math.round(rh * ov * dpr));
    const key = (img.currentSrc || img.src) + '|' + pw + 'x' + ph + '|' + fy.toFixed(2);
    let oc = bakedPlates.get(key);
    if (!oc) {
      if (bakedPlates.size > 24) bakedPlates.clear();
      oc = document.createElement('canvas');
      oc.width = pw;
      oc.height = ph;
      const octx = oc.getContext('2d');
      const ir = img.naturalWidth / img.naturalHeight;
      const rr = rw / rh;
      let sx = 0, sy = 0, sw = img.naturalWidth, sh = img.naturalHeight;
      if (ir > rr) {
        sw = img.naturalHeight * rr;
        sx = (img.naturalWidth - sw) * 0.5;
      } else {
        sh = img.naturalWidth / rr;
        sy = (img.naturalHeight - sh) * fy;
      }
      octx.imageSmoothingEnabled = true;
      octx.imageSmoothingQuality = 'high';
      octx.drawImage(img, sx, sy, sw, sh, 0, 0, pw, ph);
      bakedPlates.set(key, oc);
    }
    targetCtx.drawImage(oc, rx, ry, rw, rh);
    return true;
  }
  function drawBakedLogo(targetCtx, img, dx, dy, dw, dh) {
    if (!img || !img.complete || !img.naturalWidth) return false;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const pw = Math.max(1, Math.round(dw * dpr));
    const ph = Math.max(1, Math.round(dh * dpr));
    const key = 'logo|' + (img.currentSrc || img.src) + '|' + pw + 'x' + ph;
    let oc = bakedPlates.get(key);
    if (!oc) {
      if (bakedPlates.size > 24) bakedPlates.clear();
      oc = document.createElement('canvas');
      oc.width = pw;
      oc.height = ph;
      const octx = oc.getContext('2d');
      octx.imageSmoothingEnabled = true;
      octx.imageSmoothingQuality = 'high';
      octx.drawImage(img, 0, 0, pw, ph);
      bakedPlates.set(key, oc);
    }
    targetCtx.drawImage(oc, dx, dy, dw, dh);
    return true;
  }

  let cachedDims = { W: 1280, H: 720, dpr: 1 };
  function resizeCanvas() {
    if (!canvas) return cachedDims;
    const W = window.innerWidth || 1280;
    const H = window.innerHeight || 720;
    const dpr = getCrispDpr(W, H);
    const cw = Math.round(W * dpr), ch = Math.round(H * dpr);
    if (canvas.width !== cw || canvas.height !== ch) {
      canvas.width = cw;
      canvas.height = ch;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    cachedDims = { W, H, dpr };
    return cachedDims;
  }
  window.addEventListener('resize', () => { if (active) resizeCanvas(); }, { passive: true });

  function buildParticles(world, W, H) {
    const list = [];
    if (world === 'paper') {
      for (let i = 0; i < 65; i++) {
        list.push({
          x: Math.random() * W, y: Math.random() * H,
          vx: (Math.random() - 0.5) * 0.45, vy: -0.25 - Math.random() * 0.55,
          r: 1.0 + Math.random() * 2.4,
          gold: Math.random() < 0.35,
          a: 0.16 + Math.random() * 0.42
        });
      }
    } else if (world === 'chrome') {
      for (let i = 0; i < 42; i++) {
        list.push({
          x: Math.random() * W, y: Math.random() * H,
          vx: (Math.random() - 0.5) * 0.9, vy: (Math.random() - 0.5) * 0.5,
          r: 2.0 + Math.random() * 6.5,
          ph: Math.random() * Math.PI * 2
        });
      }
    } else if (world === 'stars') {
      for (let i = 0; i < 150; i++) {
        const ang = Math.random() * Math.PI * 2;
        const dist = 0.08 + Math.random() * 0.95;
        list.push({
          ang, dist,
          z: 0.15 + Math.random() * 0.95,
          speed: 0.45 + Math.random() * 1.15,
          r: 0.8 + Math.random() * 1.9,
          anchor: i < 24,
          hue: 210 + Math.random() * 30
        });
      }
    } else if (world === 'holo') {
      for (let i = 0; i < 34; i++) {
        list.push({
          x: Math.random() * W, y: Math.random() * H,
          vx: (Math.random() - 0.5) * 1.1, vy: -0.35 - Math.random() * 0.8,
          size: 14 + Math.random() * 38,
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 0.03,
          hue: Math.random() * 360
        });
      }
    } else if (world === 'cyber') {
      const cols = Math.max(24, Math.floor(W / 32));
      for (let i = 0; i < cols; i++) {
        list.push({
          x: (i + 0.5) * (W / cols) + (Math.random() - 0.5) * 10,
          y: -Math.random() * H * 0.7,
          vy: 7 + Math.random() * 13,
          len: 36 + Math.random() * 95,
          pink: Math.random() < 0.34,
          a: 0.35 + Math.random() * 0.55
        });
      }
    } else if (world === 'vapor') {
      // Silhouetted birds + water glints
      for (let i = 0; i < 7; i++) {
        list.push({
          kind: 'bird',
          x: W * (0.28 + Math.random() * 0.44),
          y: H * (0.26 + Math.random() * 0.18),
          vx: (0.8 + Math.random() * 0.9) * (i % 2 === 0 ? 1 : -0.7),
          wing: Math.random() * Math.PI * 2,
          scale: 0.65 + Math.random() * 0.7
        });
      }
      for (let i = 0; i < 45; i++) {
        list.push({
          kind: 'glint',
          x: W * (0.18 + Math.random() * 0.64),
          y: H * (0.58 + Math.random() * 0.38),
          w: 14 + Math.random() * 48,
          ph: Math.random() * Math.PI * 2
        });
      }
    }
    return list;
  }

  function buildVerseSpans(text, world, isEn) {
    verseEl.innerHTML = '';
    const tokens = isEn ? text.split(/(\s+)/) : Array.from(text);
    const spans = [];
    let visIdx = 0;
    tokens.forEach(tok => {
      if (!tok) return;
      if (/^\s+$/.test(tok)) {
        verseEl.appendChild(document.createTextNode(tok));
        return;
      }
      const sp = document.createElement('span');
      sp.className = 'wt-ch';
      sp.textContent = world === 'cyber' ? CYBER_GLYPHS[visIdx % CYBER_GLYPHS.length] : tok;
      sp.dataset.real = tok;
      sp.style.setProperty('--i', visIdx);
      verseEl.appendChild(sp);
      spans.push(sp);
      visIdx++;
    });
    return spans;
  }

  function applyWorldClip(world, phase, p, dir, W, H) {
    ctx.beginPath();
    if (world === 'paper') {
      if (phase === 'enter') {
        const e = easeOutCubic(p);
        const maxR = Math.hypot(W, H) * 0.68;
        const r = maxR * e;
        const cx = W * 0.5, cy = H * 0.5;
        const steps = 64;
        for (let i = 0; i <= steps; i++) {
          const a = (i / steps) * Math.PI * 2;
          const wob = 1 + (1 - e) * (0.09 * Math.sin(a * 5 + p * 6) + 0.05 * Math.cos(a * 9 - p * 4));
          const px = cx + Math.cos(a) * r * wob;
          const py = cy + Math.sin(a) * r * wob;
          if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.closePath();
      } else if (phase === 'exit') {
        const e = easeInOutCubic(p);
        const xCut = W * e;
        ctx.rect(xCut, 0, W - xCut, H);
      } else {
        ctx.rect(0, 0, W, H);
      }
    } else if (world === 'chrome') {
      if (phase === 'enter') {
        const e = easeOutCubic(p);
        const h = (H * 0.56) * e;
        const amp = 26 * (1 - e * 0.85);
        const segs = 64;
        // Top liquid crest (clockwise)
        ctx.moveTo(0, 0);
        ctx.lineTo(W, 0);
        for (let i = segs; i >= 0; i--) {
          const x = (i / segs) * W;
          const wave = Math.sin(x * 0.011 + p * 8) * amp;
          ctx.lineTo(x, h + wave);
        }
        ctx.closePath();
        // Bottom liquid crest (also clockwise so overlap fills solid under nonzero rule)
        for (let i = 0; i <= segs; i++) {
          const x = (i / segs) * W;
          const wave = Math.cos(x * 0.012 - p * 8) * amp;
          if (i === 0) ctx.moveTo(x, H - h + wave);
          else ctx.lineTo(x, H - h + wave);
        }
        ctx.lineTo(W, H);
        ctx.lineTo(0, H);
        ctx.closePath();
      } else if (phase === 'exit') {
        const e = easeInOutCubic(p);
        const gap = (H * 0.55) * e;
        ctx.rect(0, 0, W, Math.max(0, H * 0.5 - gap));
        ctx.rect(0, Math.min(H, H * 0.5 + gap), W, Math.max(0, H * 0.5 - gap));
      } else {
        ctx.rect(0, 0, W, H);
      }
    } else if (world === 'stars') {
      if (phase === 'enter') {
        const e = easeOutExpo(p);
        const r = Math.hypot(W, H) * 0.62 * e;
        ctx.arc(W * 0.5, H * 0.5, r, 0, Math.PI * 2);
      } else {
        ctx.rect(0, 0, W, H);
      }
    } else if (world === 'holo') {
      const blades = 6;
      const skew = H * 0.24;
      const totalW = W + skew;
      const bw = totalW / blades;
      for (let i = 0; i < blades; i++) {
        const stagger = i * 0.065;
        let fill = 1;
        if (phase === 'enter') fill = easeOutCubic((p - stagger) / (1 - stagger * 0.85));
        else if (phase === 'exit') fill = 1 - easeInOutCubic((p - stagger) / (1 - stagger * 0.85));
        if (fill <= 0.002) continue;
        const x0 = i * bw - skew * 0.5 + bw * (1 - fill) * 0.5;
        const w = bw * fill + 1.5;
        ctx.moveTo(x0 + skew * 0.5, 0);
        ctx.lineTo(x0 + w + skew * 0.5, 0);
        ctx.lineTo(x0 + w - skew * 0.5, H);
        ctx.lineTo(x0 - skew * 0.5, H);
        ctx.closePath();
      }
    } else if (world === 'cyber') {
      const slices = 8;
      const sh = H / slices;
      for (let i = 0; i < slices; i++) {
        const stagger = ((i * 3) % slices) * 0.04;
        let f = 1;
        if (phase === 'enter') f = easeOutExpo((p - stagger) / (1 - stagger * 0.8));
        else if (phase === 'exit') f = 1 - easeInOutCubic((p - stagger) / (1 - stagger * 0.8));
        if (f <= 0.002) continue;
        const fromLeft = i % 2 === 0;
        const w = W * f;
        const x = fromLeft ? 0 : W - w;
        ctx.rect(x, i * sh, w, sh + 1);
      }
    } else if (world === 'vapor') {
      if (phase === 'enter') {
        const e = easeOutCubic(p);
        const h = H * 0.52 * e;
        ctx.rect(0, 0, W, h);
        ctx.rect(0, H - h, W, h);
      } else if (phase === 'exit') {
        const e = easeInOutCubic(p);
        const open = H * 0.52 * e;
        ctx.rect(0, 0, W, Math.max(0, H * 0.5 - open));
        ctx.rect(0, Math.min(H, H * 0.5 + open), W, Math.max(0, H * 0.5 - open));
      } else {
        ctx.rect(0, 0, W, H);
      }
    }
    ctx.clip();
  }

  function drawFourPointStar(ctx, x, y, r, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = color;
    ctx.beginPath();
    const inner = r * 0.22;
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4 - Math.PI / 2;
      const rad = i % 2 === 0 ? r : inner;
      const px = Math.cos(a) * rad, py = Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function quadCell(idx, W, H) {
    const mobile = W <= 640;
    if (!mobile) {
      const cw = W / 4;
      return { x: idx * cw, y: 0, w: cw, h: H, mobile: false };
    }
    const cw = W / 2, ch = H / 2;
    return { x: (idx % 2) * cw, y: Math.floor(idx / 2) * ch, w: cw, h: ch, mobile: true };
  }

  const hash01 = n => {
    const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
    return x - Math.floor(x);
  };

  // Precomputed unit-radius geometry for Gemini Carbon/Neon/Hydrogen (zero per-frame Set/string allocs)
  const HEX_CENTERS = [[0, 0]];
  for (let k = 0; k < 6; k++) {
    const a = (k * Math.PI) / 3 + Math.PI / 6;
    HEX_CENTERS.push([Math.cos(a) * Math.sqrt(3), Math.sin(a) * Math.sqrt(3)]);
  }
  const HEX_UNIT_VERTS = [];
  for (let v = 0; v < 6; v++) {
    const a = (v * Math.PI) / 3;
    HEX_UNIT_VERTS.push([Math.cos(a), Math.sin(a)]);
  }
  const HEX_UNIQUE_NODES = (() => {
    const seen = new Set();
    const out = [];
    for (let c = 0; c < HEX_CENTERS.length; c++) {
      const [hx, hy] = HEX_CENTERS[c];
      for (let v = 0; v < 6; v++) {
        const vx = hx + HEX_UNIT_VERTS[v][0];
        const vy = hy + HEX_UNIT_VERTS[v][1];
        const key = Math.round(vx * 100) + ',' + Math.round(vy * 100);
        if (!seen.has(key)) {
          seen.add(key);
          out.push([vx, vy]);
        }
      }
    }
    return out;
  })();

  const NEON_LOBE_DOTS = [0, 1, 2].map(li => {
    const pts = [];
    for (const dir of [-1, 1]) {
      for (let s = 0; s < 16; s++) {
        const u = hash01(li * 100 + (dir > 0 ? 50 : 0) + s * 3 + 1);
        const v = (hash01(li * 100 + (dir > 0 ? 50 : 0) + s * 3 + 2) - 0.5) * 2;
        pts.push([dir * (0.20 + u * 0.72), v * Math.sin(u * Math.PI) * 0.78]);
      }
    }
    return pts;
  });

  const H_CLOUD_PTS = (() => {
    const pts = [];
    for (let k = 0; k < 175; k++) {
      const u1 = hash01(k * 7 + 11);
      const u2 = hash01(k * 7 + 23);
      const u3 = hash01(k * 7 + 37);
      if (u1 < 0.66) {
        const dir = u2 < 0.5 ? -1 : 1;
        const t = 0.16 + hash01(k * 7 + 53) * 0.80;
        const s = Math.sin(t * Math.PI);
        const band = s < 0.45 ? 0 : (s < 0.78 ? 1 : 2);
        pts.push({ lobe: true, ux: (u3 - 0.5) * 2 * s * 0.34, uy: dir * t * 0.96, band });
      } else {
        pts.push({ lobe: false, baseAng: u2 * Math.PI * 2, radF: 0.42 + u3 * 0.28 });
      }
    }
    return pts;
  })();

  let paperBake = null;
  let fontGen = 0;

  function renderPaperColumns(W, H, tSec, settled) {
    const mobile = W <= 640;
    const colTones = ['#F7F2E8', '#F2ECDF', '#EDE5D5', '#E7DEC9'];
    const forms = [
      { code: '01', label: 'FABLE', ver: '5.2', kind: 'fable', meta: 'Aesop · c. 6th c. BC', right: 'v5.2' },
      { code: '02', label: 'OPUS', ver: '5.6', kind: 'opus', meta: 'Homer · Odyssey I', right: 'v5.6' },
      { code: '03', label: 'SONNET', ver: '5.6', kind: 'sonnet', meta: 'Shakespeare · 1609', right: 'v5.6' },
      { code: '04', label: 'HAIKU', ver: '5.5', kind: 'haiku', meta: 'Matsuo Bashō · 1686', right: 'v5.5' }
    ];

    // One-time cached cold-press cotton-rag laid paper grain pattern (256x256, 0ms/frame)
    if (!window.__wtPaperTile) {
      const pc = document.createElement('canvas');
      pc.width = 256; pc.height = 256;
      const pctx = pc.getContext('2d');
      const img = pctx.createImageData(256, 256);
      const d = img.data;
      for (let y = 0; y < 256; y++) {
        // Subtle horizontal laid-paper wire mould lines every 8px
        const laid = (y % 8 === 0) ? -7 : 0;
        for (let x = 0; x < 256; x++) {
          const chain = (x % 64 === 0) ? -5 : 0;
          const n = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
          const g = ((n - Math.floor(n)) - 0.5) * 18 + laid + chain;
          const idx = (y * 256 + x) * 4;
          if (g < 0) {
            d[idx] = 48; d[idx + 1] = 36; d[idx + 2] = 22;
            d[idx + 3] = Math.min(28, Math.round(-g * 1.15));
          } else {
            d[idx] = 255; d[idx + 1] = 252; d[idx + 2] = 244;
            d[idx + 3] = Math.min(22, Math.round(g * 1.05));
          }
        }
      }
      pctx.putImageData(img, 0, 0);
      window.__wtPaperTile = pc;
    }

    // Preload museum archival plates (copperplate Sun/North Wind engraving + Edo sumi-e Enso)
    if (!window.__wtFableImg) {
      const fi = new Image();
      fi.decoding = 'async';
      fi.src = 'assets/img/fable-plate.webp?v=20261223m26';
      window.__wtFableImg = fi;
    }
    if (!window.__wtHaikuImg) {
      const hi = new Image();
      hi.decoding = 'async';
      hi.src = 'assets/img/haiku-enso.webp?v=20261223m26';
      window.__wtHaikuImg = hi;
    }

    const serifFont = '"EB Garamond", "Instrument Serif", Georgia, serif';
    const uiFont = '-apple-system, BlinkMacSystemFont, "SF Pro Text", "Helvetica Neue", "PingFang SC", "LXGW WenKai", sans-serif';
    const cjkFont = '"LXGW WenKai", "Noto Serif SC", "Songti SC", serif';

    // Offscreen-bake static 4-column cotton-rag paper base + spine shadows once per size/DPR
    const pbDpr = getCrispDpr(W, H);
    const pbKey = W + 'x' + H + '@' + pbDpr.toFixed(2) + ':' + (mobile ? 1 : 0);
    if (!paperBake || paperBake.key !== pbKey) {
      const bc = document.createElement('canvas');
      bc.width = Math.round(W * pbDpr);
      bc.height = Math.round(H * pbDpr);
      const bctx = bc.getContext('2d');
      bctx.setTransform(pbDpr, 0, 0, pbDpr, 0, 0);
      const bPat = bctx.createPattern(window.__wtPaperTile, 'repeat');
      for (let i = 0; i < 4; i++) {
        const c = quadCell(i, W, H);
        bctx.fillStyle = colTones[i];
        bctx.fillRect(c.x, c.y, c.w + 1, c.h + 1);
        if (bPat) {
          bctx.fillStyle = bPat;
          bctx.fillRect(c.x, c.y, c.w + 1, c.h + 1);
        }
        if (!mobile && i > 0) {
          const spG = bctx.createLinearGradient(c.x, 0, c.x + 26, 0);
          spG.addColorStop(0, 'rgba(38,26,16,0.065)');
          spG.addColorStop(0.35, 'rgba(38,26,16,0.020)');
          spG.addColorStop(1, 'rgba(38,26,16,0)');
          bctx.fillStyle = spG;
          bctx.fillRect(c.x, c.y, 26, c.h);
        }
      }
      paperBake = { key: pbKey, canvas: bc };
    }
    ctx.drawImage(paperBake.canvas, 0, 0, W, H);

    for (let i = 0; i < 4; i++) {
      const c = quadCell(i, W, H);
      const colP = settled ? 1 : easeOutCubic(clamp((tSec - i * 0.055) / 0.42, 0, 1));
      const shiftY = settled ? 0 : (1 - colP) * (i % 2 === 0 ? 14 : -14);
      const f = forms[i];
      const cx = c.x + c.w * 0.5;
      const padX = c.x + (mobile ? 14 : 28);
      const rightX = c.x + c.w - (mobile ? 14 : 28);

      ctx.save();
      ctx.beginPath(); ctx.rect(c.x, c.y, c.w + 0.5, c.h + 0.5); ctx.clip();

      // Whisper archival ledger hairlines
      ctx.strokeStyle = 'rgba(27,23,18,0.028)';
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      const step = mobile ? 34 : 44;
      for (let y = c.y + step; y < c.y + c.h; y += step) {
        ctx.moveTo(c.x, y); ctx.lineTo(c.x + c.w, y);
      }
      ctx.stroke();

      // Hairline terracotta folio divider + top archival ruler ticks
      ctx.strokeStyle = 'rgba(154,52,18,0.18)';
      ctx.lineWidth = 1;
      if (!mobile && i > 0) {
        ctx.beginPath();
        ctx.moveTo(Math.round(c.x) + 0.5, 0); ctx.lineTo(Math.round(c.x) + 0.5, H);
        ctx.stroke();
      } else if (mobile) {
        ctx.strokeRect(c.x + 0.5, c.y + 0.5, c.w - 1, c.h - 1);
      }

      if (!mobile) {
        ctx.strokeStyle = 'rgba(154,52,18,0.16)';
        ctx.beginPath();
        for (let tx = c.x + 24; tx < c.x + c.w - 12; tx += 22) {
          ctx.moveTo(tx, 16); ctx.lineTo(tx, tx % 66 === 0 ? 27 : 21);
        }
        ctx.stroke();
      }

      ctx.globalAlpha = colP;
      ctx.translate(0, shiftY);

      const artTop = mobile ? (i < 2 ? c.y + 42 + quadTopInset : c.y + 52) : (c.y + 58 + (c.y === 0 ? quadTopInset : 0));
      const artBot = mobile ? (i < 2 ? c.y + c.h - 14 : c.y + c.h - 86) : H * 0.74;
      const artH = Math.max(120, artBot - artTop);

      // =========================================================================
      // MONUMENTAL ARCHIVAL FOLIO PLATES (rendered behind crisp letterpress text)
      // =========================================================================
      if (f.kind === 'fable') {
        // 01 / FABLE 5.2 — Monumental 17th-Century Copperplate Intaglio Sun & North Wind Engraving
        ctx.save();
        const plateSize = mobile ? c.w * 1.12 : c.w * 1.28;
        const px = c.x + c.w * (mobile ? 0.36 : 0.34);
        const py = mobile ? (c.y + c.h * 0.77) : (H * 0.57);

        // Subtle warm parchment vignette glow behind the engraved sun
        const sunGlow = ctx.createRadialGradient(px, py, plateSize * 0.06, px, py, plateSize * 0.54);
        sunGlow.addColorStop(0, 'rgba(202,132,68,0.10)');
        sunGlow.addColorStop(0.55, 'rgba(154,52,18,0.035)');
        sunGlow.addColorStop(1, 'rgba(154,52,18,0)');
        ctx.fillStyle = sunGlow;
        ctx.beginPath(); ctx.arc(px, py, plateSize * 0.54, 0, Math.PI * 2); ctx.fill();

        // Hairline copperplate azimuth compass ring & rotating brass degree vernier
        const ringR = plateSize * 0.44;
        ctx.strokeStyle = 'rgba(154,52,18,0.16)'; ctx.lineWidth = 0.7;
        ctx.beginPath(); ctx.arc(px, py, ringR, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = 'rgba(62,41,26,0.10)'; ctx.lineWidth = 0.55;
        ctx.setLineDash([2, 5]);
        ctx.beginPath(); ctx.arc(px, py, ringR * 1.09, 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]);

        ctx.strokeStyle = 'rgba(154,52,18,0.28)'; ctx.lineWidth = 0.65;
        for (let tk = 0; tk < 36; tk++) {
          const ang = (tk / 36) * Math.PI * 2 + tSec * 0.025;
          const isMaj = tk % 3 === 0;
          const r1 = ringR * (isMaj ? 0.965 : 0.985);
          const r2 = ringR * (isMaj ? 1.035 : 1.015);
          ctx.beginPath();
          ctx.moveTo(px + Math.cos(ang) * r1, py + Math.sin(ang) * r1);
          ctx.lineTo(px + Math.cos(ang) * r2, py + Math.sin(ang) * r2);
          ctx.stroke();
        }

        // Draw authentic copperplate engraving plate (burin crosshatching in sepia-umber)
        if (window.__wtFableImg && window.__wtFableImg.complete && window.__wtFableImg.naturalWidth > 0) {
          ctx.save();
          ctx.translate(px, py);
          ctx.rotate(Math.sin(tSec * 0.10) * 0.028);
          ctx.globalAlpha = colP * (mobile ? 0.30 : 0.36);
          ctx.drawImage(window.__wtFableImg, -plateSize * 0.5, -plateSize * 0.5, plateSize, plateSize);
          ctx.restore();
        }
        ctx.restore();

      } else if (f.kind === 'opus') {
        // 02 / OPUS 5.6 — Monumental 16th-Century Mediterranean Portolan Sea Chart & 32-Point Rhumb Wind Rose
        ctx.save();
        const rx = c.x + c.w * (mobile ? 0.62 : 0.64);
        const ry = mobile ? (c.y + c.h * 0.77) : (H * 0.57);
        const roseR = mobile ? c.w * 0.68 : c.w * 0.86;

        // Subtle warm parchment oceanic wash ("the wine-dark sea")
        const seaG = ctx.createRadialGradient(rx, ry, roseR * 0.05, rx, ry, roseR * 1.15);
        seaG.addColorStop(0, 'rgba(138,74,42,0.08)');
        seaG.addColorStop(0.55, 'rgba(64,46,32,0.035)');
        seaG.addColorStop(1, 'rgba(64,46,32,0)');
        ctx.fillStyle = seaG;
        ctx.beginPath(); ctx.arc(rx, ry, roseR * 1.15, 0, Math.PI * 2); ctx.fill();

        // 32 Portolan rhumb lines radiating across the ENTIRE column height
        for (let k = 0; k < 32; k++) {
          const ang = (k / 32) * Math.PI * 2;
          const isCard = k % 8 === 0;
          const isHalf = k % 4 === 0;
          const len = Math.max(c.w, c.h) * 1.15;
          ctx.strokeStyle = isCard
            ? 'rgba(154,52,18,0.20)'
            : isHalf
              ? 'rgba(62,41,26,0.12)'
              : 'rgba(62,41,26,0.055)';
          ctx.lineWidth = isCard ? 0.85 : 0.5;
          ctx.beginPath();
          ctx.moveTo(rx, ry);
          ctx.lineTo(rx + Math.cos(ang) * len, ry + Math.sin(ang) * len);
          ctx.stroke();
        }

        // Concentric engraved brass astrolabe navigational rings + 72 degree ticks
        [0.34, 0.66, 0.94, 1.0].forEach((rf, ri) => {
          ctx.strokeStyle = ri === 2 ? 'rgba(154,52,18,0.22)' : 'rgba(62,41,26,0.14)';
          ctx.lineWidth = ri === 2 ? 0.85 : 0.55;
          ctx.beginPath(); ctx.arc(rx, ry, roseR * rf, 0, Math.PI * 2); ctx.stroke();
        });
        ctx.strokeStyle = 'rgba(62,41,26,0.20)'; ctx.lineWidth = 0.55;
        for (let dg = 0; dg < 72; dg++) {
          const a = (dg / 72) * Math.PI * 2;
          const maj = dg % 6 === 0;
          ctx.beginPath();
          ctx.moveTo(rx + Math.cos(a) * roseR * (maj ? 0.90 : 0.94), ry + Math.sin(a) * roseR * (maj ? 0.90 : 0.94));
          ctx.lineTo(rx + Math.cos(a) * roseR, ry + Math.sin(a) * roseR);
          ctx.stroke();
        }

        // Classical 16-point hand-engraved Portolan Wind Rose star (two-tone sepia/ivory faceted needles)
        ctx.save();
        ctx.translate(rx, ry);
        ctx.rotate(Math.sin(tSec * 0.14) * 0.022);
        for (let p = 0; p < 16; p++) {
          const a = (p / 16) * Math.PI * 2 - Math.PI / 2;
          const isCard = p % 4 === 0;
          const isInter = p % 2 === 0;
          const tipR = roseR * (isCard ? 0.64 : isInter ? 0.44 : 0.28);
          const baseR = roseR * (isCard ? 0.11 : 0.075);
          const aL = a - (isCard ? 0.17 : 0.12);
          const aR = a + (isCard ? 0.17 : 0.12);
          // Dark shaded half of engraved compass point
          ctx.fillStyle = isCard ? 'rgba(154,52,18,0.26)' : 'rgba(62,41,26,0.18)';
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(Math.cos(a) * tipR, Math.sin(a) * tipR);
          ctx.lineTo(Math.cos(aR) * baseR, Math.sin(aR) * baseR);
          ctx.closePath();
          ctx.fill();
          // Light engraved outline half
          ctx.strokeStyle = isCard ? 'rgba(154,52,18,0.34)' : 'rgba(62,41,26,0.22)';
          ctx.lineWidth = 0.65;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(Math.cos(a) * tipR, Math.sin(a) * tipR);
          ctx.lineTo(Math.cos(aL) * baseR, Math.sin(aL) * baseR);
          ctx.closePath();
          ctx.stroke();
        }
        ctx.fillStyle = '#F2ECDF';
        ctx.beginPath(); ctx.arc(0, 0, roseR * 0.055, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(154,52,18,0.52)'; ctx.lineWidth = 0.9;
        ctx.beginPath(); ctx.arc(0, 0, roseR * 0.055, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();

        // Sweeping Odyssey voyage trajectory across the Aegean with slowly gliding astrolabe waypoint
        const p0x = c.x + c.w * 0.08, p0y = mobile ? c.y + c.h * 0.80 : H * 0.69;
        const p1x = c.x + c.w * 0.34, p1y = mobile ? c.y + c.h * 0.44 : H * 0.48;
        const p2x = c.x + c.w * 0.72, p2y = mobile ? c.y + c.h * 0.72 : H * 0.66;
        const p3x = c.x + c.w * 0.95, p3y = mobile ? c.y + c.h * 0.34 : H * 0.38;
        ctx.strokeStyle = 'rgba(154,52,18,0.34)'; ctx.lineWidth = 0.95;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(p0x, p0y);
        ctx.bezierCurveTo(p1x, p1y, p2x, p2y, p3x, p3y);
        ctx.stroke();
        ctx.setLineDash([]);

        const vt = (tSec * 0.095) % 1;
        const invV = 1 - vt;
        const vx = invV*invV*invV*p0x + 3*invV*invV*vt*p1x + 3*invV*vt*vt*p2x + vt*vt*vt*p3x;
        const vy = invV*invV*invV*p0y + 3*invV*invV*vt*p1y + 3*invV*vt*vt*p2y + vt*vt*vt*p3y;
        const vg = ctx.createRadialGradient(vx, vy, 0.5, vx, vy, 14);
        vg.addColorStop(0, 'rgba(154,52,18,0.68)');
        vg.addColorStop(0.45, 'rgba(196,138,54,0.22)');
        vg.addColorStop(1, 'rgba(196,138,54,0)');
        ctx.fillStyle = vg;
        ctx.beginPath(); ctx.arc(vx, vy, 14, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = 'rgba(154,52,18,0.92)';
        ctx.beginPath(); ctx.arc(vx, vy, 2.2, 0, Math.PI * 2); ctx.fill();
        ctx.restore();

      } else if (f.kind === 'sonnet') {
        // 03 / SONNET 5.6 — Monumental 1609 Quarto Architectural Prosody Blueprint (Vaulted Arch + 14 Staves + Cathedral Rhyme Arcs + Iambic Wave)
        ctx.save();
        const stTop = mobile ? (c.y + c.h * 0.42) : H * 0.382;
        const stBot = mobile ? (c.y + c.h * 0.735) : H * 0.718;
        const stH = stBot - stTop;
        const stLeft = padX + (mobile ? 10 : 18);
        const stRight = rightX - (mobile ? 14 : 20);
        const stW = stRight - stLeft;

        // Monumental Elizabethan Folio Architectural Vault & Warm Tonal Recess
        const archR = stW * (mobile ? 0.43 : 0.48);
        const archCY = stTop + archR * (mobile ? 1.02 : 0.92);
        const archGrad = ctx.createLinearGradient(cx, archCY - archR, cx, stBot + 8);
        archGrad.addColorStop(0, 'rgba(154,52,18,0.065)');
        archGrad.addColorStop(0.55, 'rgba(62,41,26,0.032)');
        archGrad.addColorStop(1, 'rgba(62,41,26,0.06)');
        ctx.fillStyle = archGrad;
        ctx.beginPath();
        ctx.arc(cx, archCY, archR, Math.PI, 0);
        ctx.lineTo(cx + archR, stBot + 8);
        ctx.lineTo(cx - archR, stBot + 8);
        ctx.closePath();
        ctx.fill();

        // Outer & inner architectural arch ribs + base plinth line
        ctx.strokeStyle = 'rgba(48,30,18,0.40)'; ctx.lineWidth = mobile ? 1.25 : 1.45;
        ctx.beginPath();
        ctx.arc(cx, archCY, archR, Math.PI, 0);
        ctx.lineTo(cx + archR, stBot + 8);
        ctx.moveTo(cx - archR, archCY);
        ctx.lineTo(cx - archR, stBot + 8);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(154,52,18,0.34)'; ctx.lineWidth = 0.85;
        ctx.beginPath();
        ctx.arc(cx, archCY, archR * 0.88, Math.PI, 0);
        ctx.stroke();

        // Base plinth rule & engraved keystone diamond rosette at arch crown
        ctx.strokeStyle = 'rgba(48,30,18,0.38)'; ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(cx - archR - 6, stBot + 8);
        ctx.lineTo(cx + archR + 6, stBot + 8);
        ctx.stroke();

        const crownY = archCY - archR;
        const ks = mobile ? 4.5 : 6;
        ctx.fillStyle = 'rgba(154,52,18,0.72)';
        ctx.beginPath();
        ctx.moveTo(cx, crownY - ks);
        ctx.lineTo(cx + ks * 0.72, crownY);
        ctx.lineTo(cx, crownY + ks);
        ctx.lineTo(cx - ks * 0.72, crownY);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = 'rgba(48,30,18,0.48)'; ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.arc(cx, crownY, ks * 1.45, 0, Math.PI * 2);
        ctx.stroke();

        // 10 vertical iambic pentameter (da-DUM x 5) architectural cadence columns
        for (let bt = 0; bt < 10; bt++) {
          const bx = stLeft + ((bt + 0.5) / 10) * stW;
          const stressed = bt % 2 === 1;
          ctx.strokeStyle = stressed ? 'rgba(154,52,18,0.17)' : 'rgba(62,41,26,0.08)';
          ctx.lineWidth = stressed ? 0.85 : 0.55;
          ctx.beginPath(); ctx.moveTo(bx, stTop - 4); ctx.lineTo(bx, stBot + 5); ctx.stroke();
        }

        // 14 crisp horizontal sonnet line staves (grouped 4 + 4 + 4 + 2 with breathing stanza gaps)
        const lineYs = [];
        for (let ln = 0; ln < 14; ln++) {
          const stanzaGap = Math.floor(ln / 4) * (mobile ? 5 : 9);
          const ly = stTop + (ln / 13) * (stH - (mobile ? 15 : 27)) + stanzaGap;
          lineYs.push(ly);
          const isCouplet = ln >= 12;
          ctx.strokeStyle = isCouplet ? 'rgba(154,52,18,0.46)' : 'rgba(48,30,18,0.20)';
          ctx.lineWidth = isCouplet ? 1.1 : 0.75;
          ctx.beginPath(); ctx.moveTo(stLeft, ly); ctx.lineTo(stRight, ly); ctx.stroke();

          // Classical Roman stanza markers + subtle left stanza ticks
          if (ln === 0 || ln === 4 || ln === 8 || ln === 12) {
            ctx.strokeStyle = isCouplet ? 'rgba(154,52,18,0.68)' : 'rgba(48,30,18,0.42)';
            ctx.lineWidth = 1.1;
            ctx.beginPath(); ctx.moveTo(stLeft - 4, ly); ctx.lineTo(stLeft + 3, ly); ctx.stroke();
            if (!mobile) {
              const rom = ln === 0 ? 'I' : ln === 4 ? 'V' : ln === 8 ? 'IX' : 'XIII';
              ctx.fillStyle = isCouplet ? 'rgba(154,52,18,0.85)' : 'rgba(48,30,18,0.62)';
              ctx.font = `600 9.5px ${serifFont}`;
              ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
              ctx.fillText(rom, stLeft - 7, ly);
            }
          }
        }

        // Subtle classical prosody scansion notation (da-DUM breves & ictuses) along top quatrain
        if (!mobile) {
          ctx.font = `500 9px ${serifFont}`;
          ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
          for (let bt = 0; bt < 10; bt++) {
            const bx = stLeft + ((bt + 0.5) / 10) * stW;
            const stressed = bt % 2 === 1;
            ctx.fillStyle = stressed ? 'rgba(154,52,18,0.62)' : 'rgba(48,30,18,0.40)';
            ctx.fillText(stressed ? '/' : 'u', bx, stTop - 5);
          }
        }

        // Monumental Cathedral Rhyme-Scheme Paraboloid Arcs (ABAB CDCD EFEF GG)
        const rhymePairs = [
          [0, 2, 0.38, false, 'A'], [1, 3, 0.66, false, 'B'],
          [4, 6, 0.38, false, 'C'], [5, 7, 0.66, false, 'D'],
          [8, 10, 0.38, false, 'E'], [9, 11, 0.66, false, 'F'],
          [12, 13, 0.48, true, 'G'] // Iconic Shakespearean Heroic Couplet lock (GG)
        ];
        const activePair = Math.floor((tSec * 0.45) % rhymePairs.length);
        rhymePairs.forEach(([a, bIdx, bulge, isGG, letter], pi) => {
          const y1 = lineYs[a], y2 = lineYs[bIdx];
          const midY = (y1 + y2) * 0.5;
          const isLit = pi === activePair;
          const archX = stRight - stW * bulge;

          // Subtle tonal lock fill for the Heroic Couplet (GG) and active rhyme arc
          if (isGG || isLit) {
            ctx.fillStyle = isGG ? 'rgba(154,52,18,0.10)' : 'rgba(154,52,18,0.055)';
            ctx.beginPath();
            ctx.moveTo(stRight, y1);
            ctx.quadraticCurveTo(archX, midY, stRight, y2);
            ctx.closePath();
            ctx.fill();
          }

          // Soft wide under-stroke for active/GG arcs (zero shadowBlur)
          if (isGG || isLit) {
            ctx.strokeStyle = 'rgba(154,52,18,0.20)';
            ctx.lineWidth = isGG ? 3.8 : 3.2;
            ctx.beginPath();
            ctx.moveTo(stRight, y1);
            ctx.quadraticCurveTo(archX, midY, stRight, y2);
            ctx.stroke();
          }

          ctx.strokeStyle = isGG
            ? `rgba(154,52,18,${isLit ? 0.96 : 0.78})`
            : isLit
              ? 'rgba(154,52,18,0.88)'
              : 'rgba(48,30,18,0.46)';
          ctx.lineWidth = isGG ? 1.85 : (isLit ? 1.65 : 1.1);
          ctx.beginPath();
          ctx.moveTo(stRight, y1);
          ctx.quadraticCurveTo(archX, midY, stRight, y2);
          ctx.stroke();

          // Crisp anchor nodes + letterpress rhyme-scheme letters on right margin
          [y1, y2].forEach(ny => {
            const nr = isGG ? 2.8 : (isLit ? 2.5 : 2.0);
            ctx.fillStyle = (isGG || isLit) ? 'rgba(154,52,18,0.92)' : 'rgba(48,30,18,0.62)';
            ctx.beginPath(); ctx.arc(stRight, ny, nr, 0, Math.PI * 2); ctx.fill();
            if (isGG || isLit) {
              ctx.fillStyle = '#F5EFE4';
              ctx.beginPath(); ctx.arc(stRight, ny, nr * 0.42, 0, Math.PI * 2); ctx.fill();
            }
            if (!mobile) {
              ctx.fillStyle = (isGG || isLit) ? 'rgba(154,52,18,0.92)' : 'rgba(48,30,18,0.58)';
              ctx.font = `italic 600 10.5px ${serifFont}`;
              ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
              ctx.fillText(letter, stRight + 6, ny);
            }
          });
        });

        // Expressive 5-foot iambic pentameter (da-DUM x 5) cadence wave with stressed-beat beads
        const waveY = (lineYs[6] + lineYs[7]) * 0.5;
        const amp = mobile ? 13 : 22;

        // Translucent terracotta ribbon under the cadence wave
        ctx.fillStyle = 'rgba(154,52,18,0.08)';
        ctx.beginPath();
        ctx.moveTo(stLeft, waveY);
        for (let s = 0; s <= 64; s++) {
          const sf = s / 64;
          const wx = stLeft + sf * stW;
          const wy = waveY - Math.sin(sf * Math.PI * 10 - tSec * 1.1) * amp * Math.sin(sf * Math.PI);
          ctx.lineTo(wx, wy);
        }
        ctx.lineTo(stRight, waveY);
        ctx.closePath();
        ctx.fill();

        // Harmonic sepia overtone stroke
        ctx.strokeStyle = 'rgba(48,30,18,0.34)'; ctx.lineWidth = 0.85;
        ctx.beginPath();
        for (let s = 0; s <= 64; s++) {
          const sf = s / 64;
          const wx = stLeft + sf * stW;
          const wy = waveY - Math.sin(sf * Math.PI * 10 - tSec * 1.1 + 0.55) * (amp * 0.55) * Math.sin(sf * Math.PI);
          if (s === 0) ctx.moveTo(wx, wy); else ctx.lineTo(wx, wy);
        }
        ctx.stroke();

        // Primary crisp terracotta iambic wave
        ctx.strokeStyle = 'rgba(154,52,18,0.78)'; ctx.lineWidth = mobile ? 1.45 : 1.75;
        ctx.beginPath();
        for (let s = 0; s <= 64; s++) {
          const sf = s / 64;
          const wx = stLeft + sf * stW;
          const wy = waveY - Math.sin(sf * Math.PI * 10 - tSec * 1.1) * amp * Math.sin(sf * Math.PI);
          if (s === 0) ctx.moveTo(wx, wy); else ctx.lineTo(wx, wy);
        }
        ctx.stroke();

        // 5 gliding stressed-beat crest beads riding the iambic pentameter feet
        for (let ft = 0; ft < 5; ft++) {
          const sf = (ft * 2 + 1.5) / 10;
          const bx = stLeft + sf * stW;
          const by = waveY - Math.sin(sf * Math.PI * 10 - tSec * 1.1) * amp * Math.sin(sf * Math.PI);
          ctx.fillStyle = 'rgba(154,52,18,0.88)';
          ctx.beginPath(); ctx.arc(bx, by, mobile ? 2.1 : 2.5, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#F5EFE4';
          ctx.beginPath(); ctx.arc(bx, by, mobile ? 0.85 : 1.0, 0, Math.PI * 2); ctx.fill();
        }
        ctx.restore();

      } else if (f.kind === 'haiku') {
        // 04 / HAIKU 5.5 — Monumental Edo Master Sumi-e Dry-Brush Enso + Ancient Pond Ink-Water Ripples
        ctx.save();
        const ensoSize = mobile ? c.w * 0.96 : c.w * 1.12;
        const ex = c.x + c.w * 0.52;
        const ey = mobile ? (c.y + c.h * 0.54) : (H * 0.56);

        // Draw authentic master sumi-e dry-brush Enso circle (kasure flying-white bristle strokes)
        if (window.__wtHaikuImg && window.__wtHaikuImg.complete && window.__wtHaikuImg.naturalWidth > 0) {
          ctx.save();
          const breathe = 1 + 0.012 * Math.sin(tSec * 0.45);
          ctx.translate(ex, ey);
          ctx.scale(breathe, breathe);
          ctx.globalAlpha = colP * (mobile ? 0.28 : 0.32);
          ctx.drawImage(window.__wtHaikuImg, -ensoSize * 0.5, -ensoSize * 0.5, ensoSize, ensoSize);
          ctx.restore();
        }

        // 3 quiet concentric ancient-pond ("古池や") ink-water ripples expanding gently inside the Enso
        const pondY = ey + ensoSize * 0.08;
        for (let rp = 0; rp < 3; rp++) {
          const rf = (tSec * 0.14 + rp / 3) % 1;
          const rr = (mobile ? 12 : 18) + rf * (ensoSize * 0.34);
          const ra = Math.sin(rf * Math.PI) * 0.20 * (1 - rf * 0.45);
          ctx.strokeStyle = `rgba(29,26,22,${ra.toFixed(3)})`;
          ctx.lineWidth = 0.75 * (1 - rf * 0.5);
          ctx.beginPath();
          ctx.ellipse(ex, pondY, rr, rr * 0.42, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      }

      // =========================================================================
      // TOP FOLIO HEADER & CLASSIC LETTERPRESS LITERARY SPECIMENS
      // =========================================================================
      if (!mobile) {
        const topY = c.y + 44 + (c.y === 0 ? quadTopInset : 0);
        ctx.fillStyle = 'rgba(154,52,18,0.88)';
        ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
        ctx.font = `600 ${mobile ? 10 : 11.5}px ${uiFont}`;
        ctx.fillText(`${f.code} / ${f.label}`, padX, topY);
        ctx.fillStyle = 'rgba(27,23,18,0.46)';
        ctx.textAlign = 'right';
        ctx.fillText(f.right, rightX, topY);
      }

      const textTop = mobile ? (i < 2 ? c.y + 216 : c.y + 24) : (c.y + 44 + (c.y === 0 ? quadTopInset : 0) + 24);

      if (f.kind === 'fable') {
        const xL = padX + (mobile ? 2 : 8);
        const lh = mobile ? 14.5 : 19.5;
        const fs = mobile ? 11.5 : 14.2;
        ctx.fillStyle = 'rgba(154,52,18,0.92)';
        ctx.font = `600 ${mobile ? 28 : 42}px ${serifFont}`;
        ctx.textAlign = 'left'; ctx.textBaseline = 'top';
        ctx.fillText('T', xL, textTop - 2);

        const dcW = mobile ? 20 : 30;
        const lines = mobile ? [
          'he North Wind and Sun',
          'disputed; the Sun won.'
        ] : [
          'he North Wind and the Sun',
          'disputed which was stronger,',
          'when a traveler came along wrapped',
          'in a warm cloak. The harder the Wind',
          'blew, the tighter he drew it; then the',
          'Sun shone gently, and he cast it off.'
        ];
        ctx.fillStyle = 'rgba(27,23,18,0.84)';
        ctx.font = `400 ${fs}px ${serifFont}`;
        lines.forEach((ln, li) => {
          ctx.fillText(ln, li < 2 ? xL + dcW : xL, textTop + li * lh + 2);
        });
        const ruleY = textTop + lines.length * lh + (mobile ? 8 : 14);
        ctx.strokeStyle = 'rgba(154,52,18,0.36)'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(xL, ruleY); ctx.lineTo(xL + (mobile ? 48 : 88), ruleY); ctx.stroke();
        ctx.fillStyle = 'rgba(154,52,18,0.88)';
        ctx.font = `italic 500 ${mobile ? 10.5 : 13.5}px ${serifFont}`;
        ctx.fillText(mobile ? 'Warmth persuades where force fails.' : 'Moral — Warmth persuades where force fails.', xL, ruleY + (mobile ? 7 : 10));

      } else if (f.kind === 'opus') {
        const xL = padX + (mobile ? 2 : 8);
        const lh = mobile ? 14.5 : 19.5;
        const fs = mobile ? 11.5 : 14.2;
        ctx.fillStyle = 'rgba(154,52,18,0.84)';
        ctx.font = `600 ${mobile ? 8.5 : 10}px ${uiFont}`;
        ctx.textAlign = 'left'; ctx.textBaseline = 'top';
        ctx.fillText('BOOK I · INVOCATION', xL, textTop);

        const verse = mobile ? [
          'Tell me, O Muse, of that',
          'ingenious hero after Troy.'
        ] : [
          'Tell me, O Muse, of that ingenious hero',
          'who travelled far and wide after he had',
          'sacked the famous town of Troy. Many',
          'cities did he visit, and many were the',
          'nations whose minds he came to know,',
          'striving on the wine-dark sea to return.'
        ];
        const numOff = mobile ? 0 : 24;
        verse.forEach((ln, li) => {
          const yy = textTop + (mobile ? 16 : 22) + li * lh;
          if (!mobile && (li === 0 || li === 4)) {
            ctx.fillStyle = 'rgba(27,23,18,0.36)';
            ctx.font = `500 9.5px ${uiFont}`;
            ctx.fillText(li === 0 ? '01' : '05', xL, yy + 3);
          }
          ctx.fillStyle = 'rgba(27,23,18,0.86)';
          ctx.font = `400 ${fs}px ${serifFont}`;
          ctx.fillText(ln, xL + numOff, yy);
        });
        if (!mobile) {
          ctx.fillStyle = 'rgba(27,23,18,0.48)';
          ctx.font = `italic 400 13px ${serifFont}`;
          ctx.fillText('— Homer, The Odyssey', xL + numOff, textTop + 22 + verse.length * lh + 10);
        }

      } else if (f.kind === 'sonnet') {
        const xL = padX + (mobile ? 2 : 8);
        const lh = mobile ? 15 : 21.5;
        const fs = mobile ? 11.2 : 14.8;
        ctx.textAlign = 'left'; ctx.textBaseline = 'top';
        const quatrain = mobile ? [
          'Shall I compare thee to a',
          'summer’s day? Thou art more',
          'lovely and more temperate:',
          'Rough winds do shake the'
        ] : [
          'Shall I compare thee to a summer’s day?',
          'Thou art more lovely and more temperate:',
          'Rough winds do shake the darling buds of May,',
          'And summer’s lease hath all too short a date;'
        ];
        ctx.fillStyle = 'rgba(27,23,18,0.84)';
        ctx.font = `400 ${fs}px ${serifFont}`;
        quatrain.forEach((ln, li) => {
          ctx.fillText(ln, xL, textTop + li * lh);
        });

        const cY = textTop + quatrain.length * lh + (mobile ? 8 : 14);
        ctx.fillStyle = 'rgba(27,23,18,0.34)';
        ctx.font = `500 ${mobile ? 9 : 10}px ${uiFont}`;
        ctx.fillText('· · ·', xL, cY - (mobile ? 2 : 4));

        const couplet = mobile ? [
          'So long as men can breathe,',
          'this gives life to thee.'
        ] : [
          'So long as men can breathe or eyes can see,',
          'So long lives this, and this gives life to thee.'
        ];
        ctx.fillStyle = 'rgba(154,52,18,0.92)';
        ctx.font = `italic 500 ${fs}px ${serifFont}`;
        couplet.forEach((ln, li) => {
          ctx.fillText(ln, xL + (mobile ? 8 : 14), cY + (mobile ? 12 : 16) + li * lh);
        });

      } else if (f.kind === 'haiku') {
        const baseY = mobile ? (i < 2 ? c.y + 160 : c.y + 38) : H * 0.165;
        const lh = mobile ? 18 : 26;
        const fs = mobile ? 12.5 : 17;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        const hLines = [
          'An old silent pond —',
          'A frog jumps into the pond,',
          'splash! Silence again.'
        ];
        hLines.forEach((ln, li) => {
          ctx.fillStyle = li === 1 ? 'rgba(27,23,18,0.94)' : 'rgba(27,23,18,0.76)';
          ctx.font = `italic ${li === 1 ? 500 : 400} ${fs}px ${serifFont}`;
          ctx.fillText(ln, cx, baseY + li * lh);
        });

        ctx.fillStyle = 'rgba(27,23,18,0.48)';
        ctx.font = `400 ${mobile ? 10.5 : 13.5}px ${cjkFont}`;
        ctx.fillText('古池や　蛙飛びこむ　水の音', cx, baseY + 3 * lh + (mobile ? 6 : 12));

        // Handcrafted weathered vermilion stone seal (朱文金石篆印)
        const sx = mobile ? cx : cx + 114;
        const sy = mobile ? baseY + 3 * lh + 28 : baseY + 3 * lh + 12;
        ctx.save();
        ctx.translate(sx, sy); ctx.rotate(-0.08);
        ctx.fillStyle = 'rgba(164,46,24,0.10)';
        ctx.beginPath(); ctx.roundRect(-10.5, -10.5, 21, 21, 2.2); ctx.fill();
        ctx.strokeStyle = 'rgba(164,46,24,0.84)'; ctx.lineWidth = 1.5;
        ctx.beginPath();
        // Slightly organic broken stone border
        ctx.moveTo(-10, -8); ctx.lineTo(-10, 9.5); ctx.lineTo(9.5, 10);
        ctx.moveTo(10, 7); ctx.lineTo(10, -9.5); ctx.lineTo(-7.5, -10);
        ctx.stroke();
        ctx.fillStyle = 'rgba(164,46,24,0.90)';
        ctx.font = '600 11px "LXGW WenKai", "Hiragino Mincho ProN", "Songti SC", serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('俳', 0, 0.5);
        ctx.restore();
      }

      // Serif title + meta line (mirrored top/bottom symmetry on mobile, lower editorial bar on desktop)
      {
        const isMobileTop = mobile && i < 2;
        const nameY = mobile ? (isMobileTop ? c.y + 178 : c.y + c.h - 84) : H * 0.77;
        const ruleY = mobile ? (isMobileTop ? nameY + 28 : nameY - 22) : nameY - 34;

        ctx.strokeStyle = 'rgba(154,52,18,0.34)'; ctx.lineWidth = 0.85;
        ctx.beginPath();
        ctx.moveTo(cx - 16, ruleY);
        ctx.lineTo(cx + 16, ruleY);
        ctx.stroke();

        ctx.fillStyle = 'rgba(27,23,18,0.96)';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.font = `500 ${mobile ? 19.5 : clamp(c.w * 0.12, 28, 44)}px ${serifFont}`;
        ctx.fillText(`${f.label} ${f.ver}`, cx, nameY);

        ctx.fillStyle = 'rgba(27,23,18,0.58)';
        ctx.font = `italic 400 ${mobile ? 10 : 14}px ${serifFont}`;
        ctx.fillText(f.meta, cx, nameY + (mobile ? 16 : 27));
      }

      ctx.restore();
    }

    // Monumental raking afternoon Bodleian library window light & soft mullion shadows across the 4-column desk
    ctx.save();
    const drift = Math.sin(tSec * 0.14) * W * 0.035;
    const beamG = ctx.createLinearGradient(W * 0.12 + drift, 0, W * 0.88 + drift, H);
    beamG.addColorStop(0, 'rgba(38,26,16,0.065)');
    beamG.addColorStop(0.22, 'rgba(255,244,218,0.22)');
    beamG.addColorStop(0.36, 'rgba(38,26,16,0.048)');
    beamG.addColorStop(0.56, 'rgba(255,242,212,0.18)');
    beamG.addColorStop(0.74, 'rgba(38,26,16,0.055)');
    beamG.addColorStop(1, 'rgba(255,244,220,0.08)');
    ctx.fillStyle = beamG;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }

  function renderWorldScene(world, W, H, tSec, phase, p, parts) {
    if (world === 'paper') {
      renderPaperColumns(W, H, tSec, phase === 'hold' && tSec >= 0.7);

      // Quiet sunlit archival dust motes drifting inside the afternoon window beam
      parts.forEach(pt => {
        pt.x += pt.vx * 0.45; pt.y += pt.vy * 0.45;
        if (pt.y < -10) pt.y = H + 10;
        if (pt.x > W + 10) pt.x = -10;
        ctx.fillStyle = pt.gold
          ? `rgba(196,144,58,${(pt.a * 0.55).toFixed(3)})`
          : `rgba(42,32,22,${(pt.a * 0.16).toFixed(3)})`;
        ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.r * 0.8, 0, Math.PI * 2); ctx.fill();
      });

    } else if (world === 'chrome') {
      const mobile = W <= 640;
      const uiFont = '-apple-system, BlinkMacSystemFont, "SF Pro Text", "Helvetica Neue", "PingFang SC", "LXGW WenKai", sans-serif';
      const serifFont = '"EB Garamond", "Instrument Serif", Georgia, serif';

      // Deep obsidian-chrome radial field
      const g = ctx.createRadialGradient(W * 0.5, H * 0.42, 20, W * 0.5, H * 0.5, Math.max(W, H) * 0.80);
      g.addColorStop(0, '#16233a'); g.addColorStop(0.52, '#0a1120'); g.addColorStop(1, '#04070e');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);

      // Subtle liquid-chrome topographic contour waves across backdrop
      ctx.strokeStyle = 'rgba(195,220,255,0.065)'; ctx.lineWidth = 1;
      for (let k = 0; k < 6; k++) {
        const yBase = H * (0.18 + k * 0.13);
        ctx.beginPath();
        for (let x = 0; x <= W; x += 28) {
          const yy = yBase + Math.sin(x * 0.0085 + tSec * 1.1 + k * 0.85) * 11 + Math.cos(x * 0.004 - tSec * 0.6 + k) * 5;
          if (x === 0) ctx.moveTo(x, yy); else ctx.lineTo(x, yy);
        }
        ctx.stroke();
      }

      // Authentic atomic emission spectral lines (wavelength in nm mapped across 380..700nm)
      const elems = [
        {
          z: '06', sym: 'C', name: 'CARBON', mass: 'Z=06 · 12.011 u', kind: 'carbon',
          cfg: 'SOLID · CRYSTAL', spec: 'DIAMOND PRISM · n 2.417',
          glow: 'rgba(175,216,255,0.24)',
          lines: [
            { nm: 426.7, col: '#7c8cff', a: 0.90 },
            { nm: 477.1, col: '#5ee7ff', a: 0.72 },
            { nm: 505.2, col: '#48f5c8', a: 0.75 },
            { nm: 538.0, col: '#7ef99b', a: 0.68 },
            { nm: 658.7, col: '#ff5d6c', a: 0.85 }
          ]
        },
        {
          z: '10', sym: 'Ne', name: 'NEON', mass: 'Z=10 · 20.180 u', kind: 'neon',
          cfg: 'GAS · DISCHARGE', spec: 'NEON TUBE · λ 640.2 nm',
          glow: 'rgba(255,102,68,0.26)',
          lines: [
            { nm: 540.0, col: '#76ff9c', a: 0.55 },
            { nm: 585.2, col: '#ffe26a', a: 0.95 },
            { nm: 609.6, col: '#ff9d47', a: 0.88 },
            { nm: 614.3, col: '#ff7d45', a: 0.92 },
            { nm: 640.2, col: '#ff4b4b', a: 1.00 },
            { nm: 650.6, col: '#ff3b52', a: 0.85 },
            { nm: 692.9, col: '#d9384a', a: 0.68 }
          ]
        },
        {
          z: '02', sym: 'He', name: 'HELIUM', mass: 'Z=02 · 4.0026 u', kind: 'helium',
          cfg: 'LIQUID · He-II', spec: 'SUPERFLUID · Tλ 2.17 K',
          glow: 'rgba(245,222,162,0.22)',
          lines: [
            { nm: 447.1, col: '#6998ff', a: 0.82 },
            { nm: 471.3, col: '#5cd9ff', a: 0.65 },
            { nm: 501.6, col: '#55f2b8', a: 0.78 },
            { nm: 587.6, col: '#ffd966', a: 1.00 },
            { nm: 667.8, col: '#ff5266', a: 0.88 }
          ]
        },
        {
          z: '01', sym: 'H', name: 'HYDROGEN', mass: 'Z=01 · 1.008 u', kind: 'hydrogen',
          cfg: 'PLASMA · BALMER', spec: 'H-α 656.3 nm · H-β 486.1 nm',
          glow: 'rgba(255,104,158,0.22)',
          lines: [
            { nm: 410.2, col: '#9e7bff', a: 0.78 },
            { nm: 434.0, col: '#638eff', a: 0.88 },
            { nm: 486.1, col: '#4be8ff', a: 0.96 },
            { nm: 656.3, col: '#ff485e', a: 1.00 }
          ]
        }
      ];
      const hash01 = n => {
        const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
        return x - Math.floor(x);
      };

      for (let i = 0; i < 4; i++) {
        const c = quadCell(i, W, H);
        const colP = easeOutCubic(clamp((tSec - i * 0.055) / 0.42, 0, 1));
        const el = elems[i];
        const cx = c.x + c.w * 0.5;
        const padX = c.x + (mobile ? 14 : 26);
        const rightX = c.x + c.w - (mobile ? 14 : 26);

        ctx.save();
        ctx.beginPath(); ctx.rect(c.x, c.y, c.w + 0.5, c.h + 0.5); ctx.clip();

        // Subtle alternating column depth tint
        ctx.fillStyle = i % 2 === 0 ? 'rgba(10,18,34,0.34)' : 'rgba(16,28,50,0.18)';
        ctx.fillRect(c.x, c.y, c.w + 1, c.h + 1);

        // Crisp silver meridian divider + top instrument ruler ticks
        ctx.strokeStyle = 'rgba(200,224,255,0.20)'; ctx.lineWidth = 1;
        if (!mobile && i > 0) {
          ctx.beginPath();
          ctx.moveTo(Math.round(c.x) + 0.5, 0); ctx.lineTo(Math.round(c.x) + 0.5, H);
          ctx.stroke();
        } else if (mobile) {
          ctx.strokeRect(c.x + 0.5, c.y + 0.5, c.w - 1, c.h - 1);
        }

        if (!mobile) {
          ctx.strokeStyle = 'rgba(200,224,255,0.14)';
          ctx.beginPath();
          for (let tx = c.x + 24; tx < c.x + c.w - 12; tx += 22) {
            ctx.moveTo(tx, 16); ctx.lineTo(tx, tx % 66 === 0 ? 28 : 22);
          }
          ctx.stroke();
        }

        ctx.globalAlpha = colP;

        // Full-bleed unframed macro optical-sculpture stage (fills entire column like GPT panorama)
        const focalY = mobile ? (i < 2 ? c.y + c.h * 0.74 : c.y + c.h * 0.39) : (H * 0.43);
        const spanW = c.w;
        const spanH = c.h;
        const scR = mobile ? Math.min(spanW, spanH) * 0.42 : Math.min(spanW * 0.44, H * 0.28);

        ctx.save();
        // Photographic anamorphic optical glint (replaces cartoon star polygons)
        const drawOpticalGlint = (gx, gy, rx, ry, rgb, a) => {
          const ga = clamp(a == null ? 1 : a, 0, 1);
          const haloR = Math.max(rx, ry) * 0.55;
          const rg = ctx.createRadialGradient(gx, gy, 0.5, gx, gy, haloR);
          rg.addColorStop(0, `rgba(255,255,255,${(0.92 * ga).toFixed(3)})`);
          rg.addColorStop(0.18, `rgba(${rgb},${(0.42 * ga).toFixed(3)})`);
          rg.addColorStop(0.55, `rgba(${rgb},${(0.08 * ga).toFixed(3)})`);
          rg.addColorStop(1, `rgba(${rgb},0)`);
          ctx.fillStyle = rg;
          ctx.beginPath(); ctx.arc(gx, gy, haloR, 0, Math.PI * 2); ctx.fill();

          // Razor-thin tapered horizontal anamorphic needle
          const hg = ctx.createLinearGradient(gx - rx, gy, gx + rx, gy);
          hg.addColorStop(0, `rgba(${rgb},0)`);
          hg.addColorStop(0.35, `rgba(${rgb},${(0.28 * ga).toFixed(3)})`);
          hg.addColorStop(0.5, `rgba(255,255,255,${(0.92 * ga).toFixed(3)})`);
          hg.addColorStop(0.65, `rgba(${rgb},${(0.28 * ga).toFixed(3)})`);
          hg.addColorStop(1, `rgba(${rgb},0)`);
          ctx.strokeStyle = hg; ctx.lineWidth = mobile ? 0.85 : 1.05;
          ctx.beginPath(); ctx.moveTo(gx - rx, gy); ctx.lineTo(gx + rx, gy); ctx.stroke();

          // Subtle vertical diffraction needle
          const vg = ctx.createLinearGradient(gx, gy - ry, gx, gy + ry);
          vg.addColorStop(0, `rgba(${rgb},0)`);
          vg.addColorStop(0.38, `rgba(${rgb},${(0.22 * ga).toFixed(3)})`);
          vg.addColorStop(0.5, `rgba(255,255,255,${(0.86 * ga).toFixed(3)})`);
          vg.addColorStop(0.62, `rgba(${rgb},${(0.22 * ga).toFixed(3)})`);
          vg.addColorStop(1, `rgba(${rgb},0)`);
          ctx.strokeStyle = vg; ctx.lineWidth = mobile ? 0.75 : 0.9;
          ctx.beginPath(); ctx.moveTo(gx, gy - ry); ctx.lineTo(gx, gy + ry); ctx.stroke();

          ctx.fillStyle = `rgba(255,255,255,${(0.96 * ga).toFixed(3)})`;
          ctx.beginPath(); ctx.arc(gx, gy, mobile ? 1.1 : 1.4, 0, Math.PI * 2); ctx.fill();
        };

        if (el.kind === 'carbon') {
          // 06 / C (SOLID) — Dark-Studio Obsidian Optical Prism Monolith & Subdued Spectral Caustics
          const bgWash = ctx.createRadialGradient(cx + spanW * 0.08, focalY - spanH * 0.06, 8, cx, focalY, Math.max(spanW, spanH) * 0.78);
          bgWash.addColorStop(0, 'rgba(148,176,214,0.14)');
          bgWash.addColorStop(0.45, 'rgba(26,40,66,0.10)');
          bgWash.addColorStop(1, 'rgba(3,5,10,0)');
          ctx.fillStyle = bgWash;
          ctx.fillRect(c.x, c.y, spanW, spanH);

          ctx.save();
          ctx.translate(cx, focalY);

          // Ultra-fine optical goniometer hairlines (critical angle 24.4° monograph drafting)
          ctx.strokeStyle = 'rgba(195,216,240,0.08)';
          ctx.lineWidth = 0.65;
          ctx.beginPath(); ctx.arc(0, 0, scR * 1.48, -Math.PI * 0.85, Math.PI * 0.35); ctx.stroke();
          ctx.setLineDash([2, 6]);
          ctx.beginPath(); ctx.arc(0, 0, scR * 1.18, 0, Math.PI * 2); ctx.stroke();
          ctx.setLineDash([]);

          // Whisper-subtle physical chromatic aberration dispersion veil (low-saturation museum glass, NOT candy rainbow)
          const dispShift = Math.sin(tSec * 0.42) * 0.04;
          const fanLen = Math.max(spanW, spanH) * 0.78;
          const veilBands = [
            { col: 'rgba(130,175,235,0.13)', a0: -0.34, a1: -0.18 },
            { col: 'rgba(218,236,252,0.16)', a0: -0.22, a1: -0.04 },
            { col: 'rgba(244,230,208,0.12)', a0: -0.08, a1: 0.08 },
            { col: 'rgba(205,152,168,0.09)', a0: 0.04, a1: 0.18 }
          ];
          veilBands.forEach(vb => {
            const ox = scR * 0.06, oy = -scR * 0.14;
            const x1 = ox + Math.cos(vb.a0 + dispShift) * fanLen, y1 = oy + Math.sin(vb.a0 + dispShift) * fanLen;
            const x2 = ox + Math.cos(vb.a1 + dispShift) * fanLen, y2 = oy + Math.sin(vb.a1 + dispShift) * fanLen;
            const dg = ctx.createLinearGradient(ox, oy, (x1 + x2) * 0.5, (y1 + y2) * 0.5);
            dg.addColorStop(0, vb.col);
            dg.addColorStop(0.55, vb.col.replace(/0\.\d+\)/, '0.04)'));
            dg.addColorStop(1, 'rgba(180,205,235,0)');
            ctx.fillStyle = dg;
            ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(x1, y1); ctx.lineTo(x2, y2); ctx.closePath();
            ctx.fill();
          });

          // Razor-thin collimated incident light beam from upper-left grazing the obsidian prism edge
          const incX = -spanW * 0.58, incY = -spanH * 0.34;
          const hitX = -scR * 0.18, hitY = -scR * 0.54;
          const beamG = ctx.createLinearGradient(incX, incY, hitX, hitY);
          beamG.addColorStop(0, 'rgba(220,235,252,0)');
          beamG.addColorStop(0.65, 'rgba(225,238,252,0.22)');
          beamG.addColorStop(1, 'rgba(255,255,255,0.88)');
          ctx.strokeStyle = beamG; ctx.lineWidth = mobile ? 3.2 : 5.2;
          ctx.beginPath(); ctx.moveTo(incX, incY); ctx.lineTo(hitX, hitY); ctx.stroke();
          ctx.strokeStyle = 'rgba(255,255,255,0.82)'; ctx.lineWidth = 0.85;
          ctx.beginPath(); ctx.moveTo(incX, incY); ctx.lineTo(hitX, hitY); ctx.stroke();

          // Monumental slow-breathing 3D architectural dark-quartz monolith (sleek elongated octahedron-prism, smoked obsidian glass)
          const yaw = tSec * 0.24;
          const tilt = 0.22 + 0.06 * Math.sin(tSec * 0.45);
          const cosY = Math.cos(yaw), sinY = Math.sin(yaw);
          const cosT = Math.cos(tilt), sinT = Math.sin(tilt);
          const proj = (x, y, z) => {
            const rx = x * cosY - z * sinY;
            const rz = x * sinY + z * cosY;
            const ry = y * cosT - rz * sinT;
            const rz2 = y * sinT + rz * cosT;
            const sc = scR * 1.48 / (2.65 - rz2 * 0.38);
            return { x: rx * sc, y: ry * sc, z: rz2, rx, ry, rz: rz2 };
          };

          const nSides = 6;
          const crown = [], mid = [], lower = [];
          for (let k = 0; k < nSides; k++) {
            const a = (k * Math.PI * 2) / nSides;
            crown.push(proj(Math.cos(a) * 0.58, -1.24, Math.sin(a) * 0.58));
            mid.push(proj(Math.cos(a + Math.PI / nSides) * 1.28, -0.18, Math.sin(a + Math.PI / nSides) * 1.28));
            lower.push(proj(Math.cos(a) * 0.72, 1.15, Math.sin(a) * 0.72));
          }
          const apexTop = proj(0, -1.78, 0);
          const apexBot = proj(0, 2.08, 0);

          const faces = [];
          for (let k = 0; k < nSides; k++) {
            const kn = (k + 1) % nSides;
            faces.push({ pts: [apexTop, crown[k], crown[kn]], z: (apexTop.z + crown[k].z + crown[kn].z) / 3, kind: 'top' });
            faces.push({ pts: [crown[k], mid[k], crown[kn]], z: (crown[k].z + mid[k].z + crown[kn].z) / 3, kind: 'upper' });
            faces.push({ pts: [crown[kn], mid[k], mid[kn]], z: (crown[kn].z + mid[k].z + mid[kn].z) / 3, kind: 'upper' });
            faces.push({ pts: [mid[k], lower[k], mid[kn]], z: (mid[k].z + lower[k].z + mid[kn].z) / 3, kind: 'mid' });
            faces.push({ pts: [mid[kn], lower[k], lower[kn]], z: (mid[kn].z + lower[k].z + lower[kn].z) / 3, kind: 'mid' });
            faces.push({ pts: [apexBot, lower[kn], lower[k]], z: (apexBot.z + lower[kn].z + lower[k].z) / 3, kind: 'bot' });
          }
          faces.sort((a, b) => a.z - b.z);

          // Whisper-thin internal sp3 tetrahedral carbon lattice faintly refracting inside the dark crystal
          const tetPts = [
            [0, -0.05, 0],
            [0.48, -0.52, 0.48], [-0.48, -0.52, -0.48],
            [0.48, 0.56, -0.48], [-0.48, 0.56, 0.48],
            [0, -0.92, 0], [0, 1.02, 0]
          ].map(([x, y, z]) => proj(x, y, z));
          ctx.strokeStyle = 'rgba(186,214,244,0.16)'; ctx.lineWidth = 0.65;
          ctx.beginPath();
          [[0,1],[0,2],[0,3],[0,4],[1,5],[2,5],[3,6],[4,6]].forEach(([a, b]) => {
            ctx.moveTo(tetPts[a].x, tetPts[a].y); ctx.lineTo(tetPts[b].x, tetPts[b].y);
          });
          ctx.stroke();
          tetPts.forEach((v, vi) => {
            ctx.fillStyle = vi === 0 ? 'rgba(235,246,255,0.58)' : 'rgba(190,220,248,0.34)';
            ctx.beginPath(); ctx.arc(v.x, v.y, vi === 0 ? 1.8 : 1.1, 0, Math.PI * 2); ctx.fill();
          });

          // Smoked obsidian-platinum crystal shading (high-contrast chiaroscuro, whisper-thin chamfer edges)
          const lx = -0.62, ly = -0.54, lz = 0.66;
          let peakPt = crown[0], peakVal = -1;
          faces.forEach(fc => {
            const [p0, p1, p2] = fc.pts;
            const ux = p1.rx - p0.rx, uy = p1.ry - p0.ry, uz = p1.rz - p0.rz;
            const vx = p2.rx - p0.rx, vy = p2.ry - p0.ry, vz = p2.rz - p0.rz;
            let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
            const nl = Math.hypot(nx, ny, nz) || 1;
            nx /= nl; ny /= nl; nz /= nl;
            const lit = clamp(nx * lx + ny * ly + nz * lz, 0, 1);
            const rim = clamp(1 - Math.abs(nz), 0, 1);
            const spec = Math.pow(lit, 3.8);
            ctx.beginPath();
            ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.closePath();
            if (fc.z > -0.15) {
              const fg = ctx.createLinearGradient(p0.x, p0.y, (p1.x + p2.x) * 0.5, (p1.y + p2.y) * 0.5);
              fg.addColorStop(0, `rgba(228,240,252,${(0.05 + spec * 0.44 + rim * 0.08).toFixed(3)})`);
              fg.addColorStop(0.55, `rgba(38,54,82,${(0.24 + lit * 0.16).toFixed(3)})`);
              fg.addColorStop(1, 'rgba(6,10,20,0.68)');
              ctx.fillStyle = fg; ctx.fill();
              ctx.strokeStyle = `rgba(218,234,252,${(0.10 + spec * 0.52 + rim * 0.18).toFixed(3)})`;
              ctx.lineWidth = spec > 0.35 ? 1.05 : 0.65;
              ctx.stroke();
              if (spec > peakVal) { peakVal = spec; peakPt = p1; }
            } else {
              ctx.strokeStyle = 'rgba(150,180,218,0.08)'; ctx.lineWidth = 0.5; ctx.stroke();
            }
          });

          // Photographic anamorphic glints at incident hit & brightest chamfer
          drawOpticalGlint(hitX, hitY, mobile ? 26 : 46, mobile ? 14 : 24, '195,224,255', 0.85);
          drawOpticalGlint(peakPt.x, peakPt.y, mobile ? 34 : 58, mobile ? 16 : 26, '220,236,255', 0.68 + 0.28 * peakVal);
          drawOpticalGlint(apexBot.x, apexBot.y, mobile ? 16 : 26, mobile ? 10 : 16, '175,212,248', 0.42);

          // Pinpoint silver micro-dust (quiet, understated)
          for (let d = 0; d < 16; d++) {
            const da = hash01(d * 17 + 1) * Math.PI * 2 + tSec * 0.05;
            const dr = scR * (0.88 + hash01(d * 31 + 5) * 0.88);
            const tw = 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(tSec * 1.8 + d * 2.1));
            ctx.fillStyle = `rgba(215,232,250,${(0.42 * tw).toFixed(3)})`;
            ctx.beginPath(); ctx.arc(Math.cos(da) * dr, Math.sin(da) * dr, 0.9, 0, Math.PI * 2); ctx.fill();
          }
          ctx.restore();

        } else if (el.kind === 'neon') {
          // 10 / Ne (GAS DISCHARGE) — Dan Flavin / James Turrell Smoked Fluted-Glass & Cropped Architectural Light Sculpture
          const breathe = 0.92 + 0.08 * Math.sin(tSec * 1.8);
          const cyc = (tSec * 0.22) % 1;
          const microHum = (cyc > 0.92 && cyc < 0.935) ? 0.82 : breathe;

          // Deep gallery obsidian-carmine chiaroscuro wash
          const wall = ctx.createRadialGradient(cx + spanW * 0.06, focalY, 10, cx, focalY, Math.max(spanW, spanH) * 0.82);
          wall.addColorStop(0, `rgba(218,64,40,${(0.32 * microHum).toFixed(3)})`);
          wall.addColorStop(0.38, `rgba(148,26,56,${(0.20 * microHum).toFixed(3)})`);
          wall.addColorStop(0.75, `rgba(48,10,24,${(0.14 * microHum).toFixed(3)})`);
          wall.addColorStop(1, 'rgba(6,4,10,0)');
          ctx.fillStyle = wall;
          ctx.fillRect(c.x, c.y, spanW, spanH);

          // 22 Architectural smoked fluted-glass ribs (fine tactile luxury texture)
          const nRibs = mobile ? 14 : 22;
          const ribW = spanW / nRibs;
          for (let r = 0; r < nRibs; r++) {
            const rx = c.x + r * ribW;
            const distC = Math.abs((rx + ribW * 0.5 - cx) / (spanW * 0.5));
            const caust = Math.max(0, 1 - distC * 0.95) * (0.65 + 0.35 * Math.sin(r * 0.65 - tSec * 1.1));
            const rg = ctx.createLinearGradient(rx, 0, rx + ribW, 0);
            rg.addColorStop(0, 'rgba(0,0,0,0.34)');
            rg.addColorStop(0.20, `rgba(235,98,68,${(0.03 + 0.085 * caust * microHum).toFixed(3)})`);
            rg.addColorStop(0.55, `rgba(195,46,82,${(0.02 + 0.045 * caust * microHum).toFixed(3)})`);
            rg.addColorStop(0.92, 'rgba(255,224,205,0.025)');
            rg.addColorStop(1, 'rgba(0,0,0,0.30)');
            ctx.fillStyle = rg;
            ctx.fillRect(rx, c.y, ribW, spanH);
          }

          ctx.save();
          ctx.translate(cx, focalY);

          // Monumental OFF-CENTER CROPPED neon arc bleeding cleanly off the column edges (gallery installation scale)
          const arcR = mobile ? spanW * 0.86 : spanW * 0.88;
          const arcCx = spanW * 0.54;
          const arcCy = -spanH * 0.04;
          const traceGiantArc = () => {
            ctx.beginPath();
            ctx.arc(arcCx, arcCy, arcR, Math.PI * 0.58, Math.PI * 1.44);
          };

          // Wide atmospheric bloom -> deep crimson glass body -> warm ivory-vermilion core
          ctx.lineCap = 'round';
          traceGiantArc();
          ctx.strokeStyle = `rgba(218,46,84,${(0.14 * microHum).toFixed(3)})`; ctx.lineWidth = mobile ? 34 : 58; ctx.stroke();
          traceGiantArc();
          ctx.strokeStyle = `rgba(238,76,94,${(0.32 * microHum).toFixed(3)})`; ctx.lineWidth = mobile ? 12 : 20; ctx.stroke();
          traceGiantArc();
          ctx.strokeStyle = `rgba(255,168,142,${(0.84 * microHum).toFixed(3)})`; ctx.lineWidth = mobile ? 3.2 : 4.6; ctx.stroke();
          traceGiantArc();
          ctx.strokeStyle = `rgba(255,244,234,${(0.96 * microHum).toFixed(3)})`; ctx.lineWidth = mobile ? 1.15 : 1.65; ctx.stroke();

          // Architectural razor-straight vertical neon light-slit meridian (cleanly above spectral bar)
          const barX = -spanW * 0.14;
          const barTop = -(mobile ? spanH * 0.34 : spanH * 0.30);
          const barBot = mobile ? spanH * 0.25 : spanH * 0.22;

          // Delicate brushed-titanium suspension wire rising to top edge
          ctx.strokeStyle = 'rgba(218,224,235,0.22)'; ctx.lineWidth = 0.7;
          ctx.beginPath(); ctx.moveTo(barX, -spanH * 0.65); ctx.lineTo(barX, barTop - 4); ctx.stroke();

          // Soft horizontal fluted-glass reflection smear around the vertical light-slit
          const smearG = ctx.createLinearGradient(barX - spanW * 0.34, 0, barX + spanW * 0.42, 0);
          smearG.addColorStop(0, 'rgba(225,72,44,0)');
          smearG.addColorStop(0.44, `rgba(240,86,52,${(0.18 * microHum).toFixed(3)})`);
          smearG.addColorStop(0.54, `rgba(255,152,102,${(0.24 * microHum).toFixed(3)})`);
          smearG.addColorStop(1, 'rgba(180,38,72,0)');
          ctx.fillStyle = smearG;
          ctx.fillRect(barX - spanW * 0.34, barTop, spanW * 0.76, barBot - barTop);

          // Vertical tungsten-vermilion 640.2nm glass light tube (graduated optical falloff)
          const traceBar = () => {
            ctx.beginPath(); ctx.moveTo(barX, barTop); ctx.lineTo(barX, barBot);
          };
          traceBar(); ctx.strokeStyle = `rgba(245,76,42,${(0.16 * microHum).toFixed(3)})`; ctx.lineWidth = mobile ? 36 : 62; ctx.stroke();
          traceBar(); ctx.strokeStyle = `rgba(255,96,54,${(0.38 * microHum).toFixed(3)})`; ctx.lineWidth = mobile ? 13 : 22; ctx.stroke();
          traceBar(); ctx.strokeStyle = `rgba(255,186,142,${(0.90 * microHum).toFixed(3)})`; ctx.lineWidth = mobile ? 3.8 : 5.6; ctx.stroke();
          traceBar(); ctx.strokeStyle = `rgba(255,250,244,${(0.99 * microHum).toFixed(3)})`; ctx.lineWidth = mobile ? 1.4 : 2.1; ctx.stroke();

          // Subtle longitudinal plasma luminance wave breathing slowly along the vertical glass tube
          const waveY = lerp(barTop + 18, barBot - 18, 0.5 + 0.5 * Math.sin(tSec * 0.85));
          const wg = ctx.createRadialGradient(barX, waveY, 1, barX, waveY, mobile ? 26 : 44);
          wg.addColorStop(0, `rgba(255,252,245,${(0.65 * microHum).toFixed(3)})`);
          wg.addColorStop(0.4, `rgba(255,132,88,${(0.22 * microHum).toFixed(3)})`);
          wg.addColorStop(1, 'rgba(255,80,50,0)');
          ctx.fillStyle = wg;
          ctx.beginPath(); ctx.arc(barX, waveY, mobile ? 26 : 44, 0, Math.PI * 2); ctx.fill();

          // Minimal machined dark-titanium end-collars (sleek architectural cylinders, zero cartoon boxes)
          [barTop, barBot].forEach(ey => {
            const cw = mobile ? 7 : 10, ch = mobile ? 4 : 5.5;
            const cg = ctx.createLinearGradient(barX - cw * 0.5, ey, barX + cw * 0.5, ey);
            cg.addColorStop(0, '#141822'); cg.addColorStop(0.45, '#b8c4d8'); cg.addColorStop(1, '#1a202e');
            ctx.fillStyle = cg;
            ctx.fillRect(barX - cw * 0.5, ey - ch * 0.5, cw, ch);
          });

          // Refined anamorphic optical glint where the giant neon arc intersects the vertical meridian
          const dxI = barX - arcCx;
          if (Math.abs(dxI) < arcR) {
            const iy = arcCy - Math.sqrt(arcR * arcR - dxI * dxI);
            if (iy > barTop && iy < barBot) {
              drawOpticalGlint(barX, iy, mobile ? 36 : 64, mobile ? 14 : 24, '255,168,128', 0.88 * microHum);
            }
          }
          ctx.restore();

        } else if (el.kind === 'helium') {
          // 02 / He (LIQUID) — Dark Liquid-Mercury Studio Horizon & Superfluid Acoustic Interference Study (2.17 K)
          const seaY = mobile ? c.y + c.h * 0.62 : H * 0.57;

          // Restrained cryogenic champagne-silver atmospheric backlight
          const heBack = ctx.createRadialGradient(cx, seaY - scR * 0.45, 8, cx, seaY - scR * 0.3, Math.max(spanW, spanH) * 0.72);
          heBack.addColorStop(0, 'rgba(232,212,172,0.16)');
          heBack.addColorStop(0.42, 'rgba(92,138,196,0.11)');
          heBack.addColorStop(1, 'rgba(4,8,16,0)');
          ctx.fillStyle = heBack;
          ctx.fillRect(c.x, c.y, spanW, spanH);

          // Delicate translucent superfluid capillary bridge subtly linking the liquid mirror to the levitated sphere
          const orbY = seaY - (mobile ? spanH * 0.21 : H * 0.19) + Math.sin(tSec * 1.15) * (mobile ? 3 : 6);
          const orbR = scR * 0.76;
          const capG = ctx.createLinearGradient(cx, seaY, cx, orbY + orbR * 0.7);
          capG.addColorStop(0, 'rgba(230,214,180,0.22)');
          capG.addColorStop(0.5, 'rgba(170,202,235,0.14)');
          capG.addColorStop(1, 'rgba(235,244,255,0.28)');
          ctx.fillStyle = capG;
          ctx.beginPath();
          const pinchW = mobile ? 3.5 : 5.5;
          const baseW = mobile ? 24 : 40;
          ctx.moveTo(cx - baseW, seaY + 2);
          ctx.quadraticCurveTo(cx - pinchW, lerp(seaY, orbY + orbR * 0.75, 0.55), cx - pinchW * 1.3, orbY + orbR * 0.78);
          ctx.lineTo(cx + pinchW * 1.3, orbY + orbR * 0.78);
          ctx.quadraticCurveTo(cx + pinchW, lerp(seaY, orbY + orbR * 0.75, 0.55), cx + baseW, seaY + 2);
          ctx.closePath();
          ctx.fill();

          // Dark liquid-mercury studio mirror sea + vertical mirrored reflection of the hovering sphere
          const seaG = ctx.createLinearGradient(0, seaY, 0, c.y + spanH);
          seaG.addColorStop(0, 'rgba(18,28,46,0.72)');
          seaG.addColorStop(0.28, 'rgba(8,14,28,0.86)');
          seaG.addColorStop(1, 'rgba(3,6,14,0.96)');
          ctx.fillStyle = seaG;
          ctx.fillRect(c.x, seaY, spanW, c.y + spanH - seaY);

          // Mirrored soft reflection shimmering downward into the dark liquid sea
          const refG = ctx.createRadialGradient(cx, seaY + (mobile ? 18 : 34), 4, cx, seaY + (mobile ? 26 : 48), orbR * 1.35);
          refG.addColorStop(0, 'rgba(235,220,188,0.24)');
          refG.addColorStop(0.45, 'rgba(128,172,222,0.10)');
          refG.addColorStop(1, 'rgba(10,18,36,0)');
          ctx.fillStyle = refG;
          ctx.fillRect(c.x, seaY, spanW, c.y + spanH - seaY);

          // 7 Silk-thin concentric superfluid standing-wave interference ripples on the mirror plane
          for (let r = 0; r < 7; r++) {
            const rf = (tSec * 0.24 + r / 7) % 1;
            const rw = spanW * (0.10 + easeOutCubic(rf) * 0.62);
            const rh = rw * 0.14;
            const ra = Math.sin(rf * Math.PI) * 0.42;
            ctx.strokeStyle = r % 2 === 0 ? `rgba(235,220,186,${ra.toFixed(3)})` : `rgba(176,208,240,${(ra * 0.85).toFixed(3)})`;
            ctx.lineWidth = rf < 0.25 ? 1.05 : 0.7;
            ctx.beginPath(); ctx.ellipse(cx, seaY + 2, rw, rh, 0, 0, Math.PI * 2); ctx.stroke();
          }

          // Razor-fine horizon specular line
          const horG = ctx.createLinearGradient(c.x, seaY, c.x + spanW, seaY);
          horG.addColorStop(0, 'rgba(180,208,240,0)');
          horG.addColorStop(0.28, 'rgba(190,218,244,0.28)');
          horG.addColorStop(0.5, 'rgba(244,232,204,0.68)');
          horG.addColorStop(0.72, 'rgba(190,218,244,0.28)');
          horG.addColorStop(1, 'rgba(180,208,240,0)');
          ctx.strokeStyle = horG; ctx.lineWidth = 1.0;
          ctx.beginPath(); ctx.moveTo(c.x, seaY); ctx.lineTo(c.x + spanW, seaY); ctx.stroke();

          // Photographic Chiaroscuro Liquid-Mercury Sphere (ZERO cartoon white outline — sculpted by studio rim-light!)
          ctx.save();
          ctx.translate(cx, orbY);
          const traceMercury = () => {
            ctx.beginPath();
            for (let s = 0; s <= 72; s++) {
              const a = (s / 72) * Math.PI * 2;
              const wob = Math.sin(a * 3 - tSec * 1.45) * (orbR * 0.028) + Math.cos(a * 5 + tSec * 1.1) * (orbR * 0.012);
              const px = Math.cos(a) * (orbR + wob), py = Math.sin(a) * (orbR + wob);
              if (s === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
            }
            ctx.closePath();
          };

          // Base dark obsidian-mercury sphere body
          traceMercury();
          const bodyG = ctx.createRadialGradient(-orbR * 0.36, -orbR * 0.38, orbR * 0.04, orbR * 0.12, orbR * 0.18, orbR * 1.18);
          bodyG.addColorStop(0, '#f8f2e4');
          bodyG.addColorStop(0.16, '#d9cbb0');
          bodyG.addColorStop(0.38, '#536c90');
          bodyG.addColorStop(0.68, '#101b30');
          bodyG.addColorStop(0.92, '#060c18');
          bodyG.addColorStop(1, '#283e60');
          ctx.fillStyle = bodyG; ctx.fill();

          // Clipped internal liquid-chrome studio horizon reflection inside the sphere
          ctx.save();
          traceMercury(); ctx.clip();
          const reflY = orbR * (0.14 + 0.06 * Math.sin(tSec * 0.9));
          const chromeBand = ctx.createLinearGradient(0, reflY - orbR * 0.32, 0, reflY + orbR * 0.24);
          chromeBand.addColorStop(0, 'rgba(255,250,238,0)');
          chromeBand.addColorStop(0.42, 'rgba(232,218,188,0.22)');
          chromeBand.addColorStop(0.52, 'rgba(255,252,244,0.46)');
          chromeBand.addColorStop(0.64, 'rgba(130,174,224,0.16)');
          chromeBand.addColorStop(1, 'rgba(12,24,48,0)');
          ctx.fillStyle = chromeBand;
          ctx.fillRect(-orbR * 1.2, reflY - orbR * 0.32, orbR * 2.4, orbR * 0.56);

          // Soft backlit cool-silver Fresnel crescent strictly along the upper-left rim
          ctx.strokeStyle = 'rgba(236,245,255,0.68)';
          ctx.lineWidth = mobile ? 1.8 : 2.6;
          ctx.lineCap = 'round';
          ctx.beginPath(); ctx.arc(0, 0, orbR * 0.96, Math.PI * 1.02, Math.PI * 1.56); ctx.stroke();

          // Subtle warm reflected bounce-light along the bottom rim from the mercury sea
          ctx.strokeStyle = 'rgba(235,216,178,0.34)';
          ctx.lineWidth = mobile ? 1.2 : 1.6;
          ctx.beginPath(); ctx.arc(0, 0, orbR * 0.96, Math.PI * 0.28, Math.PI * 0.72); ctx.stroke();
          ctx.restore();

          // Crisp pinpoint studio highlight on the upper-left mercury pole
          drawOpticalGlint(-orbR * 0.34, -orbR * 0.36, mobile ? 22 : 38, mobile ? 10 : 18, '244,232,202', 0.72);
          ctx.restore();

          // Tiny pinpoint cryogenic micro-condensation speculars (no cartoon hollow rings)
          for (let b = 0; b < 22; b++) {
            const bf = (tSec * (0.14 + (b % 4) * 0.035) + hash01(b * 13 + 7)) % 1;
            const bx = c.x + spanW * (0.10 + hash01(b * 29 + 3) * 0.80) + Math.sin(tSec * 1.2 + b) * 5;
            const byB = lerp(seaY + spanH * 0.16, c.y + spanH * 0.10, bf);
            const ba = Math.sin(bf * Math.PI) * 0.58;
            ctx.fillStyle = b % 3 === 0 ? `rgba(240,226,192,${ba.toFixed(3)})` : `rgba(205,228,250,${ba.toFixed(3)})`;
            ctx.beginPath(); ctx.arc(bx, byB, b % 5 === 0 ? 1.35 : 0.85, 0, Math.PI * 2); ctx.fill();
          }

        } else {
          // 01 / H (PLASMA) — Deep-Field Optical Interferometry & Relativistic Accretion Plate (JWST Monograph)
          const hGlow = ctx.createRadialGradient(cx, focalY, 6, cx, focalY, Math.max(spanW, spanH) * 0.80);
          hGlow.addColorStop(0, 'rgba(218,86,128,0.22)');
          hGlow.addColorStop(0.36, 'rgba(84,174,212,0.12)');
          hGlow.addColorStop(0.75, 'rgba(34,20,56,0.08)');
          hGlow.addColorStop(1, 'rgba(4,6,14,0)');
          ctx.fillStyle = hGlow;
          ctx.fillRect(c.x, c.y, spanW, spanH);

          // Velvety long-exposure Balmer nebula filaments (gossamer photographic gas veils, zero thick vector noodles)
          ctx.lineCap = 'round';
          for (let r = 0; r < 5; r++) {
            const isAlpha = r % 2 === 0;
            const spd = (isAlpha ? 0.58 : -0.52) * (0.85 + (r % 3) * 0.14);
            const traceVeil = () => {
              ctx.beginPath();
              for (let s = 0; s <= 48; s++) {
                const u = s / 48;
                const y = lerp(c.y - 10, c.y + spanH + 10, u);
                const pinch = 0.16 + 0.84 * Math.abs(u - 0.43);
                const x = cx + Math.sin(u * Math.PI * (2.1 + (r % 2) * 0.65) + tSec * spd + r * 1.1) * spanW * 0.44 * pinch;
                if (s === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
              }
            };
            traceVeil();
            ctx.strokeStyle = isAlpha ? 'rgba(218,74,118,0.075)' : 'rgba(88,188,220,0.068)';
            ctx.lineWidth = mobile ? 26 : 46;
            ctx.stroke();
            traceVeil();
            ctx.strokeStyle = isAlpha ? 'rgba(232,126,162,0.34)' : 'rgba(138,214,236,0.32)';
            ctx.lineWidth = 0.75;
            ctx.stroke();
          }

          ctx.save();
          ctx.translate(cx, focalY);

          // Precision Balmer interferometry reticle rings (0.6px observatory hairlines)
          [0.88, 1.34].forEach((rf, ri) => {
            const rr = scR * rf;
            ctx.strokeStyle = ri === 0 ? 'rgba(225,168,192,0.16)' : 'rgba(155,212,235,0.11)';
            ctx.lineWidth = 0.65;
            ctx.setLineDash(ri === 1 ? [3, 6] : []);
            ctx.beginPath(); ctx.arc(0, 0, rr, 0, Math.PI * 2); ctx.stroke();
            ctx.setLineDash([]);
          });

          const jetAng = -0.62 + Math.sin(tSec * 0.28) * 0.04;
          const diskRot = jetAng + Math.PI * 0.5;
          const diskRx = scR * 1.62, diskRy = scR * 0.28;

          // 3D Relativistic Accretion Plane — BACK HALF
          ctx.save();
          ctx.rotate(diskRot);
          const backG = ctx.createLinearGradient(-diskRx, 0, diskRx, 0);
          backG.addColorStop(0, 'rgba(96,192,224,0)');
          backG.addColorStop(0.28, 'rgba(116,204,232,0.22)');
          backG.addColorStop(0.5, 'rgba(244,236,226,0.32)');
          backG.addColorStop(0.72, 'rgba(218,86,126,0.22)');
          backG.addColorStop(1, 'rgba(218,74,118,0)');
          ctx.strokeStyle = backG; ctx.lineWidth = mobile ? 6 : 11;
          ctx.beginPath(); ctx.ellipse(0, 0, diskRx * 0.82, diskRy * 0.82, 0, Math.PI, Math.PI * 2); ctx.stroke();
          ctx.strokeStyle = 'rgba(215,232,248,0.14)'; ctx.lineWidth = 0.65;
          ctx.beginPath(); ctx.ellipse(0, 0, diskRx * 1.04, diskRy * 1.04, 0, Math.PI, Math.PI * 2); ctx.stroke();
          ctx.restore();

          // Collimated Hairline Polar Relativistic Light Beam (razor-thin photographic optical beam, zero toy beads)
          ctx.save();
          ctx.rotate(jetAng);
          const jetLen = Math.max(spanW, spanH) * 0.78;
          const sheathG = ctx.createLinearGradient(-jetLen, 0, jetLen, 0);
          sheathG.addColorStop(0, 'rgba(92,196,228,0)');
          sheathG.addColorStop(0.32, 'rgba(110,204,232,0.14)');
          sheathG.addColorStop(0.5, 'rgba(255,248,242,0.48)');
          sheathG.addColorStop(0.68, 'rgba(222,88,132,0.16)');
          sheathG.addColorStop(1, 'rgba(218,74,118,0)');
          ctx.strokeStyle = sheathG; ctx.lineWidth = mobile ? 10 : 18;
          ctx.beginPath(); ctx.moveTo(-jetLen, 0); ctx.lineTo(jetLen, 0); ctx.stroke();

          const coreJetG = ctx.createLinearGradient(-jetLen, 0, jetLen, 0);
          coreJetG.addColorStop(0, 'rgba(130,218,240,0)');
          coreJetG.addColorStop(0.28, 'rgba(175,232,248,0.52)');
          coreJetG.addColorStop(0.5, 'rgba(255,255,255,0.96)');
          coreJetG.addColorStop(0.72, 'rgba(238,148,178,0.54)');
          coreJetG.addColorStop(1, 'rgba(224,96,138,0)');
          ctx.strokeStyle = coreJetG; ctx.lineWidth = mobile ? 1.15 : 1.55;
          ctx.beginPath(); ctx.moveTo(-jetLen, 0); ctx.lineTo(jetLen, 0); ctx.stroke();
          ctx.restore();

          // Subtle gravitational-lensing photon ring halo + dark inner contrast
          const ringR = scR * 0.24;
          const phG = ctx.createRadialGradient(0, 0, ringR * 0.55, 0, 0, scR * 0.62);
          phG.addColorStop(0, 'rgba(255,252,248,0.88)');
          phG.addColorStop(0.26, 'rgba(225,238,252,0.36)');
          phG.addColorStop(0.58, 'rgba(218,86,128,0.14)');
          phG.addColorStop(1, 'rgba(218,74,118,0)');
          ctx.fillStyle = phG;
          ctx.beginPath(); ctx.arc(0, 0, scR * 0.62, 0, Math.PI * 2); ctx.fill();

          // 3D Relativistic Accretion Plane — FRONT HALF (Doppler blue-shifted left, warm pearl center, rose-carmine right)
          ctx.save();
          ctx.rotate(diskRot);
          const frontG = ctx.createLinearGradient(-diskRx, 0, diskRx, 0);
          frontG.addColorStop(0, 'rgba(104,198,228,0)');
          frontG.addColorStop(0.22, 'rgba(128,214,238,0.62)');
          frontG.addColorStop(0.46, 'rgba(250,246,238,0.92)');
          frontG.addColorStop(0.54, 'rgba(252,240,224,0.92)');
          frontG.addColorStop(0.78, 'rgba(228,108,148,0.58)');
          frontG.addColorStop(1, 'rgba(218,74,118,0)');
          ctx.strokeStyle = frontG; ctx.lineWidth = mobile ? 2.6 : 4.2;
          ctx.beginPath(); ctx.ellipse(0, 0, diskRx * 0.82, diskRy * 0.82, 0, 0, Math.PI); ctx.stroke();

          ctx.strokeStyle = 'rgba(255,252,246,0.72)'; ctx.lineWidth = 0.85;
          ctx.beginPath(); ctx.ellipse(0, 0, diskRx * 0.64, diskRy * 0.64, 0, 0.08, Math.PI - 0.08); ctx.stroke();
          ctx.strokeStyle = 'rgba(205,228,248,0.22)'; ctx.lineWidth = 0.65;
          ctx.beginPath(); ctx.ellipse(0, 0, diskRx * 1.04, diskRy * 1.04, 0, 0, Math.PI); ctx.stroke();

          // Quiet pinpoint orbital knots drifting smoothly along the accretion plane
          for (let cl = 0; cl < 8; cl++) {
            const ca = tSec * (0.72 + (cl % 3) * 0.16) + (cl / 8) * Math.PI * 2;
            const cFrac = 0.66 + (cl % 3) * 0.18;
            const cxP = Math.cos(ca) * diskRx * cFrac, cyP = Math.sin(ca) * diskRy * cFrac;
            const front = Math.sin(ca) >= 0;
            ctx.fillStyle = cxP < 0 ? `rgba(195,238,252,${front ? 0.82 : 0.28})` : `rgba(244,182,204,${front ? 0.78 : 0.26})`;
            ctx.beginPath(); ctx.arc(cxP, cyP, front ? 1.35 : 0.85, 0, Math.PI * 2); ctx.fill();
          }
          ctx.restore();

          // Photographic point-source diffraction cross at the protostellar core (ZERO chunky star polygon!)
          const pulse = 0.88 + 0.12 * Math.sin(tSec * 2.0);
          drawOpticalGlint(0, 0, (mobile ? 48 : 88) * pulse, (mobile ? 28 : 48) * pulse, '218,234,250', 0.96);

          // 28 Quiet deep-field pinpoint stars
          for (let sp = 0; sp < 28; sp++) {
            const sa = hash01(sp * 19 + 5) * Math.PI * 2 + tSec * 0.03;
            const sr = scR * (0.45 + hash01(sp * 37 + 11) * 1.35);
            const tw = 0.30 + 0.70 * (0.5 + 0.5 * Math.sin(tSec * 1.6 + sp * 2.3));
            ctx.fillStyle = sp % 4 === 0 ? `rgba(240,180,202,${(0.55 * tw).toFixed(3)})`
              : sp % 4 === 1 ? `rgba(175,228,248,${(0.55 * tw).toFixed(3)})`
              : `rgba(242,246,252,${(0.48 * tw).toFixed(3)})`;
            ctx.beginPath(); ctx.arc(Math.cos(sa) * sr, Math.sin(sa) * sr, sp % 6 === 0 ? 1.2 : 0.75, 0, Math.PI * 2); ctx.fill();
          }
          ctx.restore();
        }
        ctx.restore();

        // Soft bottom legibility scrim so spectrum barcode & serif titles stay razor-sharp over full-bleed visuals
        const legScrim = ctx.createLinearGradient(0, c.y + spanH * 0.62, 0, c.y + spanH);
        legScrim.addColorStop(0, 'rgba(4,8,18,0)');
        legScrim.addColorStop(0.58, 'rgba(4,8,18,0.62)');
        legScrim.addColorStop(1, 'rgba(4,8,18,0.88)');
        ctx.fillStyle = legScrim;
        ctx.fillRect(c.x, c.y + spanH * 0.62, spanW, spanH * 0.38);

        // Top legibility scrim on mobile top row so mirrored title reads crisply
        if (mobile && i < 2) {
          const topScrim = ctx.createLinearGradient(0, c.y, 0, c.y + 224);
          topScrim.addColorStop(0, 'rgba(2,5,12,0.78)');
          topScrim.addColorStop(0.78, 'rgba(2,5,12,0.44)');
          topScrim.addColorStop(1, 'rgba(2,5,12,0)');
          ctx.fillStyle = topScrim;
          ctx.fillRect(c.x, c.y, spanW, 224);
        }

        // Top metadata row (desktop only; mobile uses mirrored serif title + spectrum)
        if (!mobile) {
          const topY = c.y + 44 + (c.y === 0 ? quadTopInset : 0);
          ctx.fillStyle = 'rgba(232,244,255,0.92)';
          ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
          ctx.font = `600 11.5px ${uiFont}`;
          ctx.fillText(`${el.z} / ${el.sym}`, padX, topY);

          ctx.fillStyle = 'rgba(202,226,255,0.68)';
          ctx.textAlign = 'right';
          ctx.font = `500 10px ${uiFont}`;
          ctx.fillText(el.cfg, rightX - 20, topY);
          drawFourPointStar(ctx, rightX - 6, topY, 8.5, 'rgba(228,242,255,0.88)');
        }

        // Atomic Emission Spectrum Barcode + Serif Title + Physical Spec (mirrored top/bottom on mobile)
        {
          const isMobileTop = mobile && i < 2;
          const nameY = mobile ? (isMobileTop ? c.y + 178 : c.y + c.h - 84) : H * 0.78;

          const spW = mobile ? Math.min(c.w - 34, 122) : Math.min(c.w * 0.56, 178);
          const spH = mobile ? 4 : 5;
          const spX = cx - spW * 0.5;
          const spY = mobile ? (isMobileTop ? nameY + 26 : nameY - 26) : nameY - 38;
          ctx.fillStyle = 'rgba(2,5,12,0.82)';
          ctx.fillRect(spX, spY, spW, spH);
          ctx.strokeStyle = 'rgba(205,228,255,0.28)'; ctx.lineWidth = 0.75;
          ctx.strokeRect(spX, spY, spW, spH);
          el.lines.forEach(ln => {
            const frac = clamp((ln.nm - 380) / 320, 0.03, 0.97);
            const lx = spX + frac * spW;
            ctx.save();
            ctx.globalAlpha = colP * ln.a;
            ctx.fillStyle = ln.col;
            ctx.fillRect(lx - 0.9, spY + 0.5, 1.8, spH - 1);
            ctx.globalAlpha = colP * ln.a * 0.34;
            ctx.fillRect(lx - 2.6, spY - 1.5, 5.2, spH + 3);
            ctx.restore();
          });

          ctx.fillStyle = 'rgba(244,248,255,0.98)';
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.font = `500 ${mobile ? 19.5 : clamp(c.w * 0.12, 28, 44)}px ${serifFont}`;
          ctx.fillText(el.name, cx, nameY);

          ctx.fillStyle = 'rgba(198,222,255,0.78)';
          ctx.font = `500 ${mobile ? 8.5 : 10.5}px ${uiFont}`;
          ctx.fillText(mobile ? `${el.z} ${el.sym} · ${el.mass}` : `${el.spec}  ·  ${el.mass}`, cx, nameY + (mobile ? 15.5 : 28));
        }

        ctx.restore();
      }

      // Diagonal liquid-silver sheen slowly sweeping across the chrome plates
      const sweepPhase = (tSec * 0.28) % 1.4;
      const sweepX = lerp(-W * 0.35, W * 1.35, easeInOutCubic(clamp(sweepPhase, 0, 1)));
      const sg = ctx.createLinearGradient(sweepX - 180, 0, sweepX + 180, H * 0.42);
      sg.addColorStop(0, 'rgba(255,255,255,0)');
      sg.addColorStop(0.45, 'rgba(205,226,255,0.08)');
      sg.addColorStop(0.52, 'rgba(255,255,255,0.18)');
      sg.addColorStop(0.60, 'rgba(155,196,255,0.07)');
      sg.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = sg; ctx.fillRect(0, 0, W, H);

      for (let i = 0; i < Math.min(28, parts.length); i++) {
        const pt = parts[i];
        pt.x += pt.vx; pt.y += pt.vy;
        const pulse = 0.7 + 0.3 * Math.sin(tSec * 3.5 + pt.ph);
        ctx.fillStyle = `rgba(220,236,255,${0.42 * pulse})`;
        ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.r * 0.46, 0, Math.PI * 2); ctx.fill();
      }

    } else if (world === 'stars') {
      const mobile = W <= 640;
      const uiFont = '-apple-system, BlinkMacSystemFont, "SF Pro Text", "Helvetica Neue", "PingFang SC", "LXGW WenKai", sans-serif';
      const serifFont = '"EB Garamond", "Instrument Serif", Georgia, serif';

      // One-time cached offscreen photographic plates (procedural fBm + physically-inspired shading, 0ms/frame after init)
      if (!window.__wtStarPlates) {
        const hash2 = (x, y) => {
          let n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
          return n - Math.floor(n);
        };
        const vnoise = (x, y) => {
          const ix = Math.floor(x), iy = Math.floor(y);
          const fx = x - ix, fy = y - iy;
          const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
          const a = hash2(ix, iy), b = hash2(ix + 1, iy);
          const c = hash2(ix, iy + 1), d = hash2(ix + 1, iy + 1);
          return (a + (b - a) * ux) + ((c - a) + (a - b - c + d) * ux) * uy;
        };
        const fbm = (x, y, oct) => {
          let v = 0, amp = 0.5, freq = 1;
          for (let o = 0; o < oct; o++) {
            v += amp * vnoise(x * freq, y * freq);
            freq *= 2.04; amp *= 0.5;
          }
          return v;
        };
        const mkCvs = (w, h) => {
          const cv = document.createElement('canvas');
          cv.width = w; cv.height = h;
          return cv;
        };

        // 1. LUNA: Authentic fine-art silver-gelatin Near-Side Moon (smooth basalt Maria + luminous highlands + velvety Terminator)
        const lunaC = mkCvs(300, 300);
        const lctx = lunaC.getContext('2d');
        const lImg = lctx.createImageData(300, 300);
        const ld = lImg.data;
        // Graceful waxing-gibbous/quarter raking sunlight from right-upper-front (serene curved Terminator)
        const lx = 0.88, ly = -0.18, lz = 0.44;
        // Real Near-Side Lunar Maria (Mare Crisium, Tranquillitatis, Serenitatis, Fecunditatis, Nectaris, Foecunditatis, Imbrium)
        const mariaBlobs = [
          [0.58, -0.22, 0.14, 0.12, 0.42],  // Mare Crisium (distinct oval near east limb)
          [0.34,  0.04, 0.25, 0.20, 0.44],  // Mare Tranquillitatis
          [0.20, -0.26, 0.22, 0.20, 0.40],  // Mare Serenitatis
          [0.52,  0.14, 0.18, 0.22, 0.36],  // Mare Fecunditatis
          [0.36,  0.26, 0.14, 0.14, 0.34],  // Mare Nectaris
          [0.06, -0.48, 0.24, 0.10, 0.32],  // Mare Frigoris
          [-0.18, -0.24, 0.34, 0.30, 0.42], // Mare Imbrium
          [-0.42,  0.04, 0.32, 0.38, 0.40], // Oceanus Procellarum
          [-0.14,  0.22, 0.22, 0.18, 0.36]  // Mare Nubium
        ];
        const mareDensity = (nx, ny) => {
          // Gentle organic shoreline domain warp
          const wx = (fbm(nx * 3.2 + 1.4, ny * 3.2 + 2.1, 3) - 0.5) * 0.18;
          const wy = (fbm(nx * 3.2 + 6.7, ny * 3.2 + 4.3, 3) - 0.5) * 0.18;
          const px = nx + wx, py = ny + wy;
          let m = 0;
          for (let k = 0; k < mariaBlobs.length; k++) {
            const b = mariaBlobs[k];
            const dx = (px - b[0]) / b[2], dy = (py - b[1]) / b[3];
            const d2 = dx * dx + dy * dy;
            if (d2 < 2.2) m += Math.exp(-d2 * 1.45) * b[4];
          }
          // Subtle fine mottled basalt texture inside maria
          const mottle = fbm(px * 6.5 + 3.1, py * 6.5 - 2.4, 3);
          return clamp(m * (0.78 + 0.44 * mottle), 0, 0.62);
        };
        for (let py = 0; py < 300; py++) {
          const ny = (py / 149.5) - 1;
          for (let px = 0; px < 300; px++) {
            const nx = (px / 149.5) - 1;
            const r2 = nx * nx + ny * ny;
            const idx = (py * 300 + px) * 4;
            if (r2 > 1.0) { ld[idx + 3] = 0; continue; }
            const nz = Math.sqrt(Math.max(0, 1 - r2));

            // Whisper-gentle micro-relief ONLY (no crunchy black rock noise!)
            const eps = 0.014;
            const h0 = fbm(nx * 7.5 + 2.1, ny * 7.5 + 4.8, 3);
            const dhx = (fbm((nx + eps) * 7.5 + 2.1, ny * 7.5 + 4.8, 3) - h0) / eps;
            const dhy = (fbm(nx * 7.5 + 2.1, (ny + eps) * 7.5 + 4.8, 3) - h0) / eps;
            const bump = 0.028; // ultra-delicate baryta-print lunar regolith grain
            let pnx = nx - dhx * bump, pny = ny - dhy * bump, pnz = nz;
            const invL = 1 / Math.sqrt(pnx * pnx + pny * pny + pnz * pnz);
            pnx *= invL; pny *= invL; pnz *= invL;

            const baseNdl = nx * lx + ny * ly + nz * lz;
            const ndl = pnx * lx + pny * ly + pnz * lz;
            // Silky powdery lunar terminator falloff (bright velvet sunlit limb -> soft poetic shadow roll)
            const lit = clamp((baseNdl + 0.04) / 1.04, 0, 1);
            const microLit = clamp((ndl + 0.04) / 1.04, 0, 1);
            const shade = Math.pow(lit * 0.72 + microLit * 0.28, 0.52) * clamp((baseNdl + 0.05) / 0.16, 0, 1);

            // Albedo: luminous platinum-ivory highlands (0.94) vs smooth dark-slate basalt Maria (0.44)
            const maria = mareDensity(nx, ny);
            const highlandDetail = (fbm(nx * 9.0 + 5.2, ny * 9.0 - 1.8, 3) - 0.5) * 0.12;
            // Subtle Tycho southern highland brightness glow (0.14, 0.66)
            const tyD = Math.hypot(nx - 0.18, ny - 0.62);
            const tyGlow = Math.exp(-tyD * tyD * 32) * 0.14;
            const grain = (hash2(px * 0.9, py * 0.9) - 0.5) * 0.022;
            const albedo = clamp(0.92 - maria * 0.78 + highlandDetail * (1 - maria) + tyGlow + grain, 0.36, 1.0);

            // Soft limb darkening + subtle cool-slate earthshine on dark hemisphere
            const limbSoft = 0.86 + 0.14 * Math.pow(nz, 0.35);
            const earthshine = (1 - clamp((baseNdl + 0.08) / 0.22, 0, 1)) * (0.024 + 0.028 * Math.pow(1 - nz, 2.2));
            const lum = clamp(shade * albedo * limbSoft * 1.04 + earthshine, 0, 1);
            const edgeAA = clamp((1 - Math.sqrt(r2)) * 72, 0, 1);

            // Warm silver-ivory highlights -> cool pearl-slate midtones -> deep midnight earthshine
            ld[idx]     = Math.round(clamp(lum * 246 + earthshine * 95, 0, 255));
            ld[idx + 1] = Math.round(clamp(lum * 241 + earthshine * 122, 0, 255));
            ld[idx + 2] = Math.round(clamp(lum * 230 + earthshine * 172, 0, 255));
            ld[idx + 3] = Math.round(edgeAA * 255);
          }
        }
        lctx.putImageData(lImg, 0, 0);

        // 2. ASTRA: Hubble/Palomar Deep-Sky Reflection Nebula & Dark Dust Plate
        const astraC = mkCvs(220, 340);
        const actx = astraC.getContext('2d');
        const aImg = actx.createImageData(220, 340);
        const ad = aImg.data;
        for (let py = 0; py < 340; py++) {
          const fy = py / 340;
          for (let px = 0; px < 220; px++) {
            const fx = px / 220;
            // Diagonal cosmic dust rift + warped fBm reflection nebula wisps
            const diag = (fx - 0.5) * 0.85 + (fy - 0.45) * 0.55;
            const env = Math.exp(-diag * diag * 7.5) * Math.sin(fy * Math.PI);
            const wx = fbm(fx * 3.4 + 2.1, fy * 5.0 + 1.3, 4);
            const wy = fbm(fx * 3.4 + 8.7, fy * 5.0 + 6.4, 4);
            const neb = fbm(fx * 3.8 + wx * 1.4, fy * 5.4 + wy * 1.4, 5);
            // Dark Bok-globule dust absorption veins
            const dust = fbm(fx * 6.2 - wy * 0.9, fy * 8.5 + wx * 0.9, 4);
            const absorb = dust > 0.56 ? (1 - (dust - 0.56) * 1.85) : 1;
            const wisp = Math.pow(clamp((neb - 0.34) * 1.8, 0, 1), 1.65) * env * clamp(absorb, 0.15, 1);
            const warmTint = Math.pow(clamp(wx - 0.45, 0, 1), 1.5) * wisp;
            const grain = (hash2(px, py) - 0.5) * 6;
            const idx = (py * 220 + px) * 4;
            ad[idx]     = Math.round(clamp(wisp * 98 + warmTint * 125 + grain, 0, 255));
            ad[idx + 1] = Math.round(clamp(wisp * 136 + warmTint * 78 + grain, 0, 255));
            ad[idx + 2] = Math.round(clamp(wisp * 212 + warmTint * 42 + grain, 0, 255));
            ad[idx + 3] = Math.round(clamp(wisp * 165, 0, 255));
          }
        }
        actx.putImageData(aImg, 0, 0);

        // 3. SOL: Druckmüller-Style Anisotropic Eclipse Corona Streamers Plate
        const solC = mkCvs(280, 280);
        const sctx = solC.getContext('2d');
        const sImg = sctx.createImageData(280, 280);
        const sd = sImg.data;
        for (let py = 0; py < 280; py++) {
          const dy = (py - 140) / 140;
          for (let px = 0; px < 280; px++) {
            const dx = (px - 140) / 140;
            const r = Math.sqrt(dx * dx + dy * dy);
            const idx = (py * 280 + px) * 4;
            if (r < 0.44 || r > 1.0) { sd[idx + 3] = 0; continue; }
            const ang = Math.atan2(dy, dx);
            const dr = (r - 0.45) / 0.55; // 0 at limb, 1 at outer corona
            // Polar-coordinate anisotropic helmet streamers (curved magnetic field lines)
            const twist = ang + Math.sin(ang * 2.0 + 0.6) * 0.24 * dr;
            const s1 = fbm(Math.cos(twist) * 4.5 + 3.1, Math.sin(twist) * 4.5 + dr * 1.4, 4);
            const s2 = fbm(Math.cos(twist * 2.0) * 6.0 - 2.4, Math.sin(twist * 2.0) * 6.0 + dr * 2.1, 3);
            const fine = Math.pow(clamp(s1 * 0.65 + s2 * 0.45, 0, 1), 2.1);
            // Equatorial helmet-streamer brightness bias
            const helmet = 0.48 + 0.52 * Math.pow(Math.abs(Math.cos(ang - 0.35)), 1.3);
            const radialFalloff = Math.pow(1 - dr, 2.35);
            const innerBoost = Math.exp(-dr * 9.5) * 0.85;
            const intensity = clamp((fine * helmet * 1.35 + innerBoost) * radialFalloff, 0, 1);
            // Deep ember-copper outer corona -> incandescent pearl-ivory inner chromosphere
            const hot = Math.pow(intensity, 1.45);
            sd[idx]     = Math.round(clamp(intensity * 248 + hot * 40, 0, 255));
            sd[idx + 1] = Math.round(clamp(intensity * 158 + hot * 85, 0, 255));
            sd[idx + 2] = Math.round(clamp(intensity * 84 + hot * 120, 0, 255));
            sd[idx + 3] = Math.round(clamp(intensity * 235, 0, 255));
          }
        }
        sctx.putImageData(sImg, 0, 0);

        // 4. TERRA: Nocturnal Orbital Cloud-Deck & Coastal City-Light Web Plate
        const terraC = mkCvs(260, 180);
        const tctx = terraC.getContext('2d');
        const tImg = tctx.createImageData(260, 180);
        const td = tImg.data;
        for (let py = 0; py < 180; py++) {
          const fy = py / 180;
          for (let px = 0; px < 260; px++) {
            const fx = px / 260;
            const idx = (py * 260 + px) * 4;
            // Moonlight-lit swirling oceanic cloud formations
            const wx = fbm(fx * 4.2 + 1.1, fy * 3.6 + 2.4, 4);
            const cloud = fbm(fx * 5.2 + wx * 1.5, fy * 4.2 - wx * 1.1, 5);
            const cloudLit = Math.pow(clamp((cloud - 0.46) * 2.2, 0, 1), 1.7) * (1 - fy * 0.65);

            // Realistic continental arterial city-light webs (filamentous ridge noise masked by continent & cloud gaps)
            const cont = fbm(fx * 2.8 + 5.2, fy * 2.4 + 3.8, 3);
            const webRaw = 1 - Math.abs(fbm(fx * 13.5 + 1.4, fy * 11.5 + 7.2, 4) - 0.5) * 2;
            const hub = Math.pow(clamp(fbm(fx * 9.0 + 3.3, fy * 8.0 + 2.1, 3) - 0.54, 0, 1) * 3.8, 2.0);
            const cityMask = (cont > 0.44 ? 1 : 0.08) * (1 - cloudLit * 0.72) * Math.sin(fx * Math.PI) * (1 - fy * 0.75);
            const city = clamp((Math.pow(clamp(webRaw - 0.76, 0, 1) * 4.4, 2.2) + hub * 1.2) * cityMask, 0, 1);

            td[idx]     = Math.round(clamp(cloudLit * 68 + city * 255, 0, 255));
            td[idx + 1] = Math.round(clamp(cloudLit * 96 + city * 198, 0, 255));
            td[idx + 2] = Math.round(clamp(cloudLit * 148 + city * 112, 0, 255));
            td[idx + 3] = Math.round(clamp((cloudLit * 92 + city * 230), 0, 255));
          }
        }
        tctx.putImageData(tImg, 0, 0);

        window.__wtStarPlates = { luna: lunaC, astra: astraC, sol: solC, terra: terraC };
      }
      const plates = window.__wtStarPlates;

      // Deep observatory darkroom velvet backdrop
      const g = ctx.createRadialGradient(W * 0.5, H * 0.44, 18, W * 0.5, H * 0.5, Math.max(W, H) * 0.85);
      g.addColorStop(0, '#070d1c');
      g.addColorStop(0.55, '#03050d');
      g.addColorStop(1, '#010104');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);

      // Quiet Planck-blackbody deep-field star pinpoints (stationary photographic field with faint atmospheric scintillation)
      parts.forEach((st, idx) => {
        const bx = ((st.ang * 197.3 + st.dist * 713.1) % 1 + 1) % 1;
        const by = ((st.dist * 419.7 + st.speed * 311.9) % 1 + 1) % 1;
        const driftX = (bx * W + tSec * (0.45 + st.speed * 0.55)) % W;
        const driftY = by * H;
        const tw = 0.68 + 0.32 * Math.sin(tSec * (0.9 + (idx % 5) * 0.28) + idx * 1.9);
        const a = clamp((0.10 + (idx % 5) * 0.075) * tw, 0.05, 0.48);
        const r = idx % 11 === 0 ? 1.05 : 0.6;
        ctx.fillStyle = idx % 6 === 0
          ? `rgba(242,216,178,${a.toFixed(3)})`
          : idx % 3 === 0
            ? `rgba(186,214,252,${a.toFixed(3)})`
            : `rgba(238,242,248,${a.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(driftX, driftY, r, 0, Math.PI * 2);
        ctx.fill();
      });

      // Photographic optical spider-vane diffraction glint (inverse-square core + razor tapered needles + subtle chromatic shift)
      const drawStarGlint = (gx, gy, rx, ry, rgb, a, diagScale, anamorphic) => {
        const bloomR = Math.max(rx, ry) * 0.68;
        const bg = ctx.createRadialGradient(gx, gy, 0.5, gx, gy, bloomR);
        bg.addColorStop(0, `rgba(255,254,252,${Math.min(1, a * 0.98).toFixed(3)})`);
        bg.addColorStop(0.12, `rgba(${rgb},${(a * 0.48).toFixed(3)})`);
        bg.addColorStop(0.38, `rgba(${rgb},${(a * 0.12).toFixed(3)})`);
        bg.addColorStop(1, `rgba(${rgb},0)`);
        ctx.fillStyle = bg;
        ctx.beginPath(); ctx.arc(gx, gy, bloomR, 0, Math.PI * 2); ctx.fill();

        const gh = ctx.createLinearGradient(gx - rx, gy, gx + rx, gy);
        gh.addColorStop(0, `rgba(${rgb},0)`);
        gh.addColorStop(0.38, `rgba(${rgb},${(a * 0.36).toFixed(3)})`);
        gh.addColorStop(0.5, `rgba(255,254,252,${Math.min(1, a * 0.98).toFixed(3)})`);
        gh.addColorStop(0.62, `rgba(${rgb},${(a * 0.36).toFixed(3)})`);
        gh.addColorStop(1, `rgba(${rgb},0)`);
        ctx.strokeStyle = gh; ctx.lineWidth = anamorphic ? 1.15 : 0.9;
        ctx.beginPath(); ctx.moveTo(gx - rx, gy); ctx.lineTo(gx + rx, gy); ctx.stroke();

        const gv = ctx.createLinearGradient(gx, gy - ry, gx, gy + ry);
        gv.addColorStop(0, `rgba(${rgb},0)`);
        gv.addColorStop(0.38, `rgba(${rgb},${(a * 0.34).toFixed(3)})`);
        gv.addColorStop(0.5, `rgba(255,254,252,${Math.min(1, a * 0.94).toFixed(3)})`);
        gv.addColorStop(0.62, `rgba(${rgb},${(a * 0.34).toFixed(3)})`);
        gv.addColorStop(1, `rgba(${rgb},0)`);
        ctx.strokeStyle = gv; ctx.lineWidth = 0.8;
        ctx.beginPath(); ctx.moveTo(gx, gy - ry); ctx.lineTo(gx, gy + ry); ctx.stroke();

        if (diagScale && diagScale > 0) {
          const dr = Math.min(rx, ry) * diagScale;
          [Math.PI / 4, -Math.PI / 4].forEach(ang => {
            const dx = Math.cos(ang) * dr, dy = Math.sin(ang) * dr;
            const gd = ctx.createLinearGradient(gx - dx, gy - dy, gx + dx, gy + dy);
            gd.addColorStop(0, `rgba(${rgb},0)`);
            gd.addColorStop(0.5, `rgba(255,252,246,${(a * 0.44).toFixed(3)})`);
            gd.addColorStop(1, `rgba(${rgb},0)`);
            ctx.strokeStyle = gd; ctx.lineWidth = 0.6;
            ctx.beginPath(); ctx.moveTo(gx - dx, gy - dy); ctx.lineTo(gx + dx, gy + dy); ctx.stroke();
          });
        }
      };

      const bodies = [
        { code: '01', name: 'ASTRA', ver: '6.3', ra: 'α 06h 45m', sub: 'Sirius A · B Deep-Field Plate', kind: 'astra' },
        { code: '02', name: 'SOL', ver: '6.2', ra: '5778 K · CORONA', sub: 'Helios · Total Eclipse Corona', kind: 'sol' },
        { code: '03', name: 'TERRA', ver: '6.1', ra: 'LEO 408 KM', sub: 'Cupola · Nocturnal Limb Roll', kind: 'terra' },
        { code: '04', name: 'LUNA', ver: '6', ra: 'T 29.53 D', sub: 'Mare · Raking Terminator Relief', kind: 'luna' }
      ];

      for (let i = 0; i < 4; i++) {
        const c = quadCell(i, W, H);
        const colP = easeOutCubic(clamp((tSec - i * 0.055) / 0.42, 0, 1));
        const b = bodies[i];
        const cx = c.x + c.w * 0.5;
        const padX = c.x + (mobile ? 14 : 26);
        const rightX = c.x + c.w - (mobile ? 14 : 26);

        ctx.save();
        ctx.beginPath(); ctx.rect(c.x, c.y, c.w + 0.5, c.h + 0.5); ctx.clip();

        ctx.fillStyle = i % 2 === 0 ? 'rgba(2,4,10,0.46)' : 'rgba(6,11,22,0.18)';
        ctx.fillRect(c.x, c.y, c.w + 1, c.h + 1);

        // Whisper hairline antique champagne-gold column dividers
        ctx.strokeStyle = 'rgba(224,196,144,0.13)'; ctx.lineWidth = 1;
        if (!mobile && i > 0) {
          ctx.beginPath();
          ctx.moveTo(Math.round(c.x) + 0.5, 0); ctx.lineTo(Math.round(c.x) + 0.5, H);
          ctx.stroke();
        } else if (mobile) {
          ctx.strokeRect(c.x + 0.5, c.y + 0.5, c.w - 1, c.h - 1);
        }

        ctx.globalAlpha = colP;

        const topBase = c.y + (mobile ? 22 : 44) + (c.y === 0 ? quadTopInset : 0);
        const artTop = mobile ? (i < 2 ? c.y + 214 : c.y + 18) : topBase + 12;
        const artBot = mobile ? (i < 2 ? c.y + c.h - 12 : c.y + c.h - 114) : H * 0.72;
        const artH = Math.max(130, artBot - artTop);
        const artMidY = artTop + artH * 0.5;

        if (b.kind === 'astra') {
          // 01 / ASTRA 6.3 — Monumental Hubble/Palomar Deep-Field Plate (Reflection Nebula + Sirius A & B Optical Ghost)
          ctx.save();

          // Cached multi-octave reflection nebula & dark cosmic dust lanes
          ctx.save();
          ctx.globalAlpha = colP * 0.92;
          ctx.drawImage(plates.astra, c.x - c.w * 0.06, c.y, c.w * 1.12, c.h * 0.96);
          ctx.restore();

          // Subliminal astrometric RA/Dec hairline grid (0.5px)
          ctx.strokeStyle = 'rgba(176,200,236,0.065)'; ctx.lineWidth = 0.55;
          for (let gRow = 0; gRow < 5; gRow++) {
            const gy = artTop + artH * (0.08 + gRow * 0.21);
            ctx.beginPath();
            ctx.moveTo(c.x, gy + 16);
            ctx.quadraticCurveTo(cx, gy - 16, c.x + c.w, gy + 16);
            ctx.stroke();
          }
          for (let gCol = 1; gCol <= 3; gCol++) {
            const gx = c.x + c.w * (gCol * 0.25);
            ctx.beginPath();
            ctx.moveTo(gx + (gCol - 2) * 18, artTop - 10);
            ctx.quadraticCurveTo(gx, artMidY, gx - (gCol - 2) * 18, artBot + 16);
            ctx.stroke();
          }

          // Deep-field Canis Major coordinates
          const stars = [
            { x: 0.46, y: 0.30, r: mobile ? 3.0 : 3.8, name: 'α Sirius A', hero: true },
            { x: 0.18, y: 0.40, r: 1.7, name: 'β Mirzam' },
            { x: 0.72, y: 0.18, r: 1.3, name: 'γ' },
            { x: 0.60, y: 0.50, r: 1.5, name: 'ο²' },
            { x: 0.54, y: 0.71, r: 2.0, name: 'δ Wezen' },
            { x: 0.33, y: 0.84, r: 2.3, name: 'ε Adhara', subHero: true },
            { x: 0.16, y: 0.90, r: 1.3, name: 'ζ' },
            { x: 0.82, y: 0.81, r: 1.6, name: 'η Aludra' }
          ];
          const pts = stars.map(s => ({ ...s, px: c.x + c.w * s.x, py: artTop + artH * s.y }));

          // Subliminal 0.55px antique gold astrometric links (photographic plate first, chart second)
          const edges = [[0, 1], [0, 2], [0, 3], [3, 4], [4, 5], [5, 6], [4, 7]];
          ctx.strokeStyle = 'rgba(224,196,144,0.18)'; ctx.lineWidth = 0.55;
          ctx.beginPath();
          edges.forEach(([aIdx, bIdx]) => { ctx.moveTo(pts[aIdx].px, pts[aIdx].py); ctx.lineTo(pts[bIdx].px, pts[bIdx].py); });
          ctx.stroke();

          // Authentic telescope optical ghost rings & Airy halo around Sirius A
          const s0 = pts[0];
          const ghostR1 = mobile ? 34 : 56;
          const ghostR2 = mobile ? 58 : 96;
          const haloG = ctx.createRadialGradient(s0.px, s0.py, 2, s0.px, s0.py, ghostR2 * 1.45);
          haloG.addColorStop(0, 'rgba(218,236,255,0.26)');
          haloG.addColorStop(0.28, 'rgba(136,184,248,0.12)');
          haloG.addColorStop(0.65, 'rgba(72,118,204,0.035)');
          haloG.addColorStop(1, 'rgba(40,70,150,0)');
          ctx.fillStyle = haloG;
          ctx.beginPath(); ctx.arc(s0.px, s0.py, ghostR2 * 1.45, 0, Math.PI * 2); ctx.fill();

          // Faint concentric Schmidt-telescope glass reflection ghosts
          ctx.strokeStyle = 'rgba(168,208,255,0.14)'; ctx.lineWidth = 0.65;
          ctx.beginPath(); ctx.arc(s0.px, s0.py, ghostR1, 0, Math.PI * 2); ctx.stroke();
          ctx.strokeStyle = 'rgba(148,188,248,0.08)'; ctx.lineWidth = 0.55;
          ctx.beginPath(); ctx.arc(s0.px + 6, s0.py + 8, ghostR2, 0, Math.PI * 2); ctx.stroke();

          // Render stars with monumental Hubble spider-vane diffraction spikes
          pts.forEach((pt, idx) => {
            const tw = 0.90 + 0.10 * Math.sin(tSec * 1.45 + idx * 1.3);
            if (pt.hero) {
              const rx = (mobile ? 76 : 138) * tw;
              const ry = (mobile ? 88 : 158) * tw;
              drawStarGlint(pt.px, pt.py, rx, ry, '166,210,255', 0.98, 0.28, true);

              // Razor-sharp White Dwarf Companion: Sirius B nestled inside the first optical ghost
              const bx = pt.px + (mobile ? 16 : 24);
              const by = pt.py + (mobile ? 13 : 19);
              drawStarGlint(bx, by, mobile ? 10 : 16, mobile ? 10 : 16, '232,242,255', 0.80, 0, false);
              if (!mobile) {
                ctx.fillStyle = 'rgba(186,210,242,0.56)';
                ctx.font = `italic 400 10px ${serifFont}`;
                ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
                ctx.fillText('B', bx + 8, by + 1);
              }
            } else if (pt.subHero) {
              const rx = (mobile ? 26 : 44) * tw;
              drawStarGlint(pt.px, pt.py, rx, rx, '228,208,172', 0.82, 0.22, false);
            } else {
              const hr = pt.r * 4.2;
              const hg = ctx.createRadialGradient(pt.px, pt.py, 0.3, pt.px, pt.py, hr);
              hg.addColorStop(0, `rgba(255,253,248,${(0.92 * tw).toFixed(3)})`);
              hg.addColorStop(0.32, `rgba(196,220,250,${(0.28 * tw).toFixed(3)})`);
              hg.addColorStop(1, 'rgba(160,195,245,0)');
              ctx.fillStyle = hg;
              ctx.beginPath(); ctx.arc(pt.px, pt.py, hr, 0, Math.PI * 2); ctx.fill();
              ctx.fillStyle = '#ffffff';
              ctx.beginPath(); ctx.arc(pt.px, pt.py, pt.r * 0.68, 0, Math.PI * 2); ctx.fill();
            }

            if (!mobile && pt.name.length > 2) {
              ctx.fillStyle = pt.hero ? 'rgba(242,232,210,0.78)' : 'rgba(194,208,232,0.46)';
              ctx.font = `italic 400 ${pt.hero ? 11.5 : 10}px ${serifFont}`;
              ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
              ctx.fillText(pt.name, pt.px + (pt.hero ? 18 : 8), pt.py - (pt.hero ? 14 : 4));
            }
          });
          ctx.restore();

        } else if (b.kind === 'sol') {
          // 02 / SOL 6.2 — Druckmüller Total Solar Eclipse: Volumetric Anisotropic Corona + Baily's Bead Anamorphic Flare
          ctx.save();
          const sunR = mobile ? c.w * 0.78 : c.w * 0.90;
          const sx = c.x + c.w * 0.96;
          const sy = artTop + artH * 0.40;

          // Cached Druckmüller polar-turbulence anisotropic eclipse corona (slow majestic rotation + breathing)
          const corSize = sunR / 0.45; // matches 0.45 inner radius in 280x280 plate
          ctx.save();
          ctx.translate(sx, sy);
          ctx.rotate(Math.sin(tSec * 0.14) * 0.045);
          const corScale = 1 + 0.018 * Math.sin(tSec * 0.65);
          ctx.scale(corScale, corScale);
          ctx.globalAlpha = colP * 0.96;
          ctx.drawImage(plates.sol, -corSize, -corSize, corSize * 2, corSize * 2);
          ctx.restore();

          // Deep atmospheric copper-amber outer halo
          const outerG = ctx.createRadialGradient(sx, sy, sunR * 0.98, sx, sy, sunR * 1.95);
          outerG.addColorStop(0, 'rgba(238,168,96,0.26)');
          outerG.addColorStop(0.24, 'rgba(182,88,38,0.10)');
          outerG.addColorStop(0.60, 'rgba(92,36,18,0.03)');
          outerG.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = outerG;
          ctx.beginPath(); ctx.arc(sx, sy, sunR * 1.95, 0, Math.PI * 2); ctx.fill();

          // Organic chromospheric ruby-vermilion edge prominences hugging the limb (zero smooth wire loops!)
          const promAngles = [2.12, 2.54, 2.98, 3.42];
          promAngles.forEach((pa, pi) => {
            const pBreath = 0.75 + 0.25 * Math.sin(tSec * 0.9 + pi * 1.7);
            const px = sx + Math.cos(pa) * (sunR * 1.005);
            const py = sy + Math.sin(pa) * (sunR * 1.005);
            const pr = (mobile ? 10 : 18) * (0.75 + (pi % 2) * 0.38) * pBreath;
            const pg = ctx.createRadialGradient(px, py, 0.5, px, py, pr);
            pg.addColorStop(0, `rgba(255,142,118,${(0.62 * pBreath).toFixed(3)})`);
            pg.addColorStop(0.35, `rgba(222,68,58,${(0.28 * pBreath).toFixed(3)})`);
            pg.addColorStop(1, 'rgba(180,38,42,0)');
            ctx.fillStyle = pg;
            ctx.beginPath(); ctx.arc(px, py, pr, 0, Math.PI * 2); ctx.fill();
          });

          // Pitch-obsidian eclipsed lunar silhouette occluding the Sun (velvety dark core, subtle ember scatter on limb)
          const discG = ctx.createRadialGradient(sx + sunR * 0.15, sy - sunR * 0.08, sunR * 0.1, sx, sy, sunR);
          discG.addColorStop(0, '#020204');
          discG.addColorStop(0.84, '#040306');
          discG.addColorStop(0.955, '#160805');
          discG.addColorStop(0.992, '#783214');
          discG.addColorStop(1, '#fae0b2');
          ctx.fillStyle = discG;
          ctx.beginPath(); ctx.arc(sx, sy, sunR, 0, Math.PI * 2); ctx.fill();

          // Razor incandescent chromospheric crescent rim
          const rimG = ctx.createLinearGradient(sx - sunR, sy - sunR * 0.6, sx, sy + sunR);
          rimG.addColorStop(0, 'rgba(255,248,230,0.96)');
          rimG.addColorStop(0.38, 'rgba(248,196,128,0.74)');
          rimG.addColorStop(0.82, 'rgba(186,86,40,0.22)');
          rimG.addColorStop(1, 'rgba(140,56,28,0.05)');
          ctx.strokeStyle = rimG; ctx.lineWidth = 1.25;
          ctx.beginPath(); ctx.arc(sx, sy, sunR, Math.PI * 0.54, Math.PI * 1.44); ctx.stroke();

          // Iconic Baily's Bead / Diamond Ring + subtle horizontal cinema anamorphic lens flare
          const beadAng = Math.PI * 1.17;
          const bx = sx + Math.cos(beadAng) * sunR;
          const by = sy + Math.sin(beadAng) * sunR;
          const bPulse = 0.88 + 0.12 * Math.sin(tSec * 1.05);
          drawStarGlint(bx, by, (mobile ? 64 : 118) * bPulse, (mobile ? 32 : 58) * bPulse, '255,214,152', 0.98, 0.34, true);
          ctx.restore();

        } else if (b.kind === 'terra') {
          // 03 / TERRA 6.1 — Cinematic Tilted ISS Cupola Limb Roll (Nocturnal Cloud/City Web + Dual-Layer Airglow)
          ctx.save();
          // Roll camera ~16° like an actual ISS Cupola / Interstellar orbital horizon frame
          ctx.translate(cx, artMidY);
          ctx.rotate(-0.27);

          const earthR = mobile ? c.w * 1.85 : c.w * 2.45;
          const limbY0 = artH * 0.06;
          const ey = limbY0 + earthR;

          // Deep-space orbital star-trail arc sweeping high above the tilted limb
          const trailR = earthR + (mobile ? 72 : 132);
          ctx.strokeStyle = 'rgba(216,232,250,0.14)'; ctx.lineWidth = 0.6;
          ctx.beginPath(); ctx.arc(0, ey, trailR, Math.PI * 1.36, Math.PI * 1.64); ctx.stroke();

          const satFrac = (tSec * 0.075) % 1;
          const satAng = lerp(Math.PI * 1.38, Math.PI * 1.62, satFrac);
          const wakeAng = Math.max(Math.PI * 1.38, satAng - 0.055);
          const sx1 = Math.cos(wakeAng) * trailR, sy1 = ey + Math.sin(wakeAng) * trailR;
          const sx2 = Math.cos(satAng) * trailR, sy2 = ey + Math.sin(satAng) * trailR;
          const wg = ctx.createLinearGradient(sx1, sy1, sx2, sy2);
          wg.addColorStop(0, 'rgba(220,238,255,0)');
          wg.addColorStop(1, 'rgba(255,252,244,0.84)');
          ctx.strokeStyle = wg; ctx.lineWidth = 1.0;
          ctx.beginPath(); ctx.arc(0, ey, trailR, wakeAng, satAng); ctx.stroke();
          drawStarGlint(sx2, sy2, mobile ? 9 : 14, mobile ? 5 : 8, '218,238,255', 0.80, 0, false);

          // Upper mesospheric green-gold sodium/oxygen airglow detached shell (90 km altitude — real ISS signature!)
          const shellR = earthR + (mobile ? 18 : 30);
          const shellG = ctx.createRadialGradient(0, ey, shellR - 4, 0, ey, shellR + (mobile ? 14 : 22));
          shellG.addColorStop(0, 'rgba(92,218,176,0)');
          shellG.addColorStop(0.32, 'rgba(116,226,184,0.22)');
          shellG.addColorStop(0.55, 'rgba(216,196,124,0.12)');
          shellG.addColorStop(1, 'rgba(84,180,196,0)');
          ctx.fillStyle = shellG;
          ctx.beginPath();
          ctx.arc(0, ey, shellR + (mobile ? 14 : 22), Math.PI * 1.24, Math.PI * 1.76);
          ctx.arc(0, ey, shellR - 4, Math.PI * 1.76, Math.PI * 1.24, true);
          ctx.closePath();
          ctx.fill();

          // Photographic Rayleigh blue-platinum atmospheric limb scattering strictly above Earth
          const atmR = earthR + (mobile ? 38 : 64);
          const atm = ctx.createRadialGradient(0, ey, earthR, 0, ey, atmR);
          atm.addColorStop(0, 'rgba(232,248,255,0.88)');
          atm.addColorStop(0.14, 'rgba(98,178,246,0.44)');
          atm.addColorStop(0.42, 'rgba(36,88,182,0.14)');
          atm.addColorStop(1, 'rgba(10,24,62,0)');
          ctx.fillStyle = atm;
          ctx.beginPath();
          ctx.arc(0, ey, atmR, Math.PI * 1.24, Math.PI * 1.76);
          ctx.arc(0, ey, earthR, Math.PI * 1.76, Math.PI * 1.24, true);
          ctx.closePath();
          ctx.fill();

          // Clipped nocturnal Earth sphere with procedural moonlight clouds & branching city-light arteries
          ctx.save();
          ctx.beginPath(); ctx.arc(0, ey, earthR, 0, Math.PI * 2); ctx.clip();
          const ng = ctx.createLinearGradient(0, limbY0, 0, limbY0 + (mobile ? 150 : 240));
          ng.addColorStop(0, 'rgba(5,12,28,0.98)');
          ng.addColorStop(0.52, 'rgba(2,5,14,0.96)');
          ng.addColorStop(1, 'rgba(2,4,10,0.40)');
          ctx.fillStyle = ng;
          ctx.fillRect(-c.w, limbY0 - 10, c.w * 2, mobile ? 190 : 300);

          // Draw cached nocturnal cloud + city-light arterial texture with ultra-slow orbital drift
          const panX = ((tSec * 2.2) % (c.w * 0.4));
          ctx.globalAlpha = colP * 0.94;
          ctx.drawImage(plates.terra, -c.w * 0.85 - panX * 0.25, limbY0 - 4, c.w * 1.85, mobile ? 145 : 225);
          ctx.restore();

          // Orbital-dawn golden-amber solar scatter on upper-left horizon tangent
          const dawnAng = Math.PI * 1.41;
          const dxD = Math.cos(dawnAng) * earthR, dyD = ey + Math.sin(dawnAng) * earthR;
          const dawnR = mobile ? 56 : 96;
          const dawnG = ctx.createRadialGradient(dxD, dyD, 1, dxD, dyD, dawnR);
          dawnG.addColorStop(0, 'rgba(255,216,158,0.48)');
          dawnG.addColorStop(0.32, 'rgba(224,132,78,0.18)');
          dawnG.addColorStop(1, 'rgba(180,80,58,0)');
          ctx.fillStyle = dawnG;
          ctx.beginPath(); ctx.arc(dxD, dyD, dawnR, 0, Math.PI * 2); ctx.fill();

          // Razor-crisp sunlit atmospheric limb highlight
          ctx.strokeStyle = 'rgba(236,250,255,0.92)'; ctx.lineWidth = 1.15;
          ctx.beginPath(); ctx.arc(0, ey, earthR, Math.PI * 1.30, Math.PI * 1.70); ctx.stroke();
          ctx.restore();

        } else if (b.kind === 'luna') {
          // 04 / LUNA 6 — Monumental Cropped Apollo Hasselblad Lunar Limb + Raking Regolith Relief + Brass Ephemeris
          ctx.save();
          // Serene fine-art lunar portrait poised in the darkroom column (full circular poise, luminous crescent)
          const moonR = mobile ? c.w * 0.37 : Math.min(c.w * 0.39, artH * 0.34);
          const mx = cx - (mobile ? 10 : 12);
          const my = artTop + artH * 0.48;

          // Poetic winter-night moonlight aureole (soft silver-ivory atmospheric mist around lit crescent)
          const aureole = ctx.createRadialGradient(mx + moonR * 0.48, my - moonR * 0.12, moonR * 0.62, mx, my, moonR * 1.72);
          aureole.addColorStop(0, 'rgba(244,238,224,0.18)');
          aureole.addColorStop(0.38, 'rgba(182,202,232,0.065)');
          aureole.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = aureole;
          ctx.beginPath(); ctx.arc(mx, my, moonR * 1.72, 0, Math.PI * 2); ctx.fill();

          // Preload high-resolution telescopic silver-gelatin Moon plate (falls back seamlessly to procedural plate until loaded)
          if (!window.__wtLunaImg) {
            const li = new Image();
            li.decoding = 'async';
            li.src = 'assets/img/luna-plate.webp?v=20261223m25';
            window.__wtLunaImg = li;
          }
          const lunaSrc = (window.__wtLunaImg && window.__wtLunaImg.complete && window.__wtLunaImg.naturalWidth > 0)
            ? window.__wtLunaImg
            : plates.luna;

          ctx.save();
          ctx.translate(mx, my);
          ctx.rotate(Math.sin(tSec * 0.12) * 0.014);
          ctx.beginPath(); ctx.arc(0, 0, moonR, 0, Math.PI * 2); ctx.clip();
          ctx.drawImage(lunaSrc, -moonR, -moonR, moonR * 2, moonR * 2);
          ctx.restore();

          // Whisper earthshine outline + luminous sunlit limb edge
          ctx.strokeStyle = 'rgba(176,198,232,0.12)'; ctx.lineWidth = 0.6;
          ctx.beginPath(); ctx.arc(mx, my, moonR, 0, Math.PI * 2); ctx.stroke();
          const rimG = ctx.createLinearGradient(mx + moonR * 0.5, my - moonR, mx + moonR, my + moonR * 0.8);
          rimG.addColorStop(0, 'rgba(255,253,246,0.76)');
          rimG.addColorStop(0.55, 'rgba(236,230,218,0.40)');
          rimG.addColorStop(1, 'rgba(168,186,216,0.06)');
          ctx.strokeStyle = rimG; ctx.lineWidth = 0.85;
          ctx.beginPath(); ctx.arc(mx, my, moonR, -Math.PI * 0.45, Math.PI * 0.43); ctx.stroke();

          // Precision Haute-Horlogerie Brass Ephemeris Vernier along right margin (29.53 D)
          const ruleX = c.x + c.w - (mobile ? 16 : 24);
          const ruleTop = artTop + artH * 0.08;
          const ruleBot = artTop + artH * 0.88;
          const ruleH = ruleBot - ruleTop;

          ctx.strokeStyle = 'rgba(226,198,144,0.26)'; ctx.lineWidth = 0.6;
          ctx.beginPath(); ctx.moveTo(ruleX, ruleTop); ctx.lineTo(ruleX, ruleBot); ctx.stroke();

          for (let d = 0; d <= 28; d++) {
            const dy = ruleTop + (d / 28) * ruleH;
            const isQuarter = d % 7 === 0;
            const tLen = isQuarter ? 8 : 3.5;
            ctx.strokeStyle = isQuarter ? 'rgba(226,198,144,0.56)' : 'rgba(226,198,144,0.20)';
            ctx.lineWidth = isQuarter ? 0.8 : 0.5;
            ctx.beginPath(); ctx.moveTo(ruleX - tLen, dy); ctx.lineTo(ruleX, dy); ctx.stroke();
          }

          const idxF = 0.5 - 0.5 * Math.cos(tSec * 0.36);
          const idxY = ruleTop + (0.16 + 0.68 * idxF) * ruleH;
          ctx.strokeStyle = 'rgba(246,222,172,0.76)'; ctx.lineWidth = 0.7;
          ctx.beginPath(); ctx.moveTo(ruleX - 13, idxY); ctx.lineTo(ruleX + 3, idxY); ctx.stroke();
          ctx.fillStyle = '#fffaf0';
          ctx.beginPath(); ctx.arc(ruleX, idxY, 1.7, 0, Math.PI * 2); ctx.fill();
          ctx.restore();
        }

        // Subtle top obsidian scrim on mobile top row for mirrored title legibility
        if (mobile && i < 2) {
          const topScrim = ctx.createLinearGradient(0, c.y, 0, c.y + 224);
          topScrim.addColorStop(0, 'rgba(3,5,12,0.82)');
          topScrim.addColorStop(0.78, 'rgba(3,5,12,0.45)');
          topScrim.addColorStop(1, 'rgba(3,5,12,0)');
          ctx.fillStyle = topScrim;
          ctx.fillRect(c.x, c.y, c.w, 224);
        }

        // Top metadata row (desktop only; mobile uses mirrored editorial title block)
        if (!mobile) {
          ctx.fillStyle = 'rgba(232,204,152,0.82)';
          ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
          ctx.font = `600 11.5px ${uiFont}`;
          ctx.fillText(`${b.code} / ${b.ra}`, padX, topBase);

          ctx.fillStyle = 'rgba(208,222,246,0.48)';
          ctx.textAlign = 'right';
          ctx.font = `500 10.5px ${uiFont}`;
          ctx.fillText(`v${b.ver}`, rightX, topBase);
        }

        // Editorial title block — mirrored top/bottom symmetry on mobile, lower bar on desktop
        {
          const isMobileTop = mobile && i < 2;
          const nameY = mobile ? (isMobileTop ? c.y + 178 : c.y + c.h - 84) : H * 0.77;
          const ruleY = mobile ? (isMobileTop ? nameY + 28 : nameY - 22) : nameY - 34;

          ctx.strokeStyle = 'rgba(226,198,144,0.42)'; ctx.lineWidth = 0.85;
          ctx.beginPath();
          ctx.moveTo(cx - 16, ruleY);
          ctx.lineTo(cx + 16, ruleY);
          ctx.stroke();

          ctx.fillStyle = 'rgba(244,239,228,0.97)';
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.font = `500 ${mobile ? 19.5 : clamp(c.w * 0.12, 28, 44)}px ${serifFont}`;
          ctx.fillText(b.name + (b.kind === 'luna' ? ' 6' : ` ${b.ver}`), cx, nameY);

          ctx.fillStyle = 'rgba(226,198,144,0.76)';
          ctx.font = `italic 400 ${mobile ? 10 : 14}px ${serifFont}`;
          ctx.fillText(b.sub, cx, nameY + (mobile ? 16 : 28));
        }

        ctx.restore();
      }
    } else if (world === 'holo') {
      // 03 HOLO CARD — 4-Track Holographic Vinyl Collector Gallery:
      // 01 I Really Want to Stay at Your House | 02 Midnight City | 03 富士山下 | 04 One Last Kiss
      const mobile = W <= 640;
      const serifFont = '"EB Garamond", "Instrument Serif", Georgia, serif';
      const cjkSerif = '"Songti SC", "STSong", "Noto Serif SC", "Noto Serif CJK SC", Georgia, serif';
      const uiFont = '-apple-system, BlinkMacSystemFont, "SF Pro Text", "Helvetica Neue", "PingFang SC", sans-serif';

      // Lazy-load 4 native 832x1248 darkroom collector plates (cached once globally)
      if (!window.__wtHoloImgs) {
        const srcs = {
          moon: 'assets/img/holo-moon-plate.webp?v=20261223m35',
          midnight: 'assets/img/holo-midnight-plate.webp?v=20261223m35',
          fuji: 'assets/img/holo-fuji-plate.webp?v=20261223m35',
          kiss: 'assets/img/holo-kiss-plate.webp?v=20261223m35'
        };
        window.__wtHoloImgs = {};
        Object.keys(srcs).forEach(k => {
          const im = new Image();
          im.decoding = 'async';
          im.src = srcs[k];
          window.__wtHoloImgs[k] = im;
        });
      }

      ctx.fillStyle = '#05070e';
      ctx.fillRect(0, 0, W, H);

      const tracks = [
        { side: 'SIDE A · 01', year: '2020', title: ['I REALLY WANT TO', 'STAY AT YOUR HOUSE'], artist: 'Rosa Walton · Edgerunners', kind: 'moon', accent: '124,224,255', cjk: false },
        { side: 'SIDE A · 02', year: '2011', title: ['MIDNIGHT CITY'], artist: "M83 · Hurry Up, We're Dreaming", kind: 'midnight', accent: '236,124,226', cjk: false },
        { side: 'SIDE B · 03', year: '2006', title: ['富士山下'], artist: "陈奕迅 · What's Going On...?", kind: 'fuji', accent: '198,218,242', cjk: true },
        { side: 'SIDE B · 04', year: '2021', title: ['ONE LAST KISS'], artist: '宇多田光 · Evangelion 3.0+1.0', kind: 'kiss', accent: '234,186,218', cjk: false }
      ];

      const drawCover = (img, rx, ry, rw, rh, focusY) => drawBakedCover(ctx, img, rx, ry, rw, rh, focusY, 1.045);

      for (let i = 0; i < 4; i++) {
        const tr = tracks[i];
        const c = quadCell(i, W, H);
        const colP = easeOutCubic(clamp((tSec - i * 0.055) / 0.5, 0, 1));
        const cx = c.x + c.w * 0.5;
        const padX = c.x + (mobile ? 12 : 24);
        const rightX = c.x + c.w - (mobile ? 12 : 24);
        const topBase = c.y + (mobile ? 22 : 44) + (c.y === 0 ? quadTopInset : 0);

        ctx.save();
        ctx.beginPath();
        ctx.rect(c.x, c.y, c.w + 0.5, c.h + 0.5);
        ctx.clip();

        // 1. Crisp native darkroom photographic plate with gentle breathing zoom
        const img = window.__wtHoloImgs[tr.kind];
        const driftScale = 1.02 + 0.012 * Math.sin(tSec * 0.18 + i * 1.4);
        ctx.save();
        ctx.globalAlpha = colP * 0.94;
        ctx.translate(cx, c.y + c.h * 0.5);
        ctx.scale(driftScale, driftScale);
        ctx.translate(-cx, -(c.y + c.h * 0.5));
        const focusY = mobile ? (i < 2 ? 0.40 : 0.48) : 0.46;
        drawCover(img, c.x, c.y, c.w, c.h, focusY);
        ctx.restore();

        // 2. Iridescent holographic prism foil sweep across each collector card (03 HOLO signature)
        ctx.save();
        ctx.globalAlpha = colP;
        const sweepP = ((tSec * 0.14 + i * 0.27) % 1.6) - 0.3;
        const sx = c.x + sweepP * c.w;
        ctx.translate(sx, c.y + c.h * 0.5);
        ctx.rotate(-0.34);
        const foilW = mobile ? 74 : 120;
        const fg = ctx.createLinearGradient(-foilW, 0, foilW, 0);
        fg.addColorStop(0, 'rgba(124,224,255,0)');
        fg.addColorStop(0.28, 'rgba(124,224,255,0.085)');
        fg.addColorStop(0.50, 'rgba(255,236,184,0.105)');
        fg.addColorStop(0.72, 'rgba(236,138,224,0.085)');
        fg.addColorStop(1, 'rgba(236,138,224,0)');
        ctx.fillStyle = fg;
        ctx.fillRect(-foilW, -c.h, foilW * 2, c.h * 2);
        ctx.restore();

        // 3. Darkroom top & bottom legibility scrims
        const topVigH = mobile && i < 2 ? 222 : c.h * 0.30;
        const topVig = ctx.createLinearGradient(0, c.y, 0, c.y + topVigH);
        topVig.addColorStop(0, 'rgba(5,7,14,0.84)');
        topVig.addColorStop(0.58, mobile && i < 2 ? 'rgba(5,7,14,0.44)' : 'rgba(5,7,14,0.20)');
        topVig.addColorStop(1, 'rgba(5,7,14,0)');
        ctx.fillStyle = topVig;
        ctx.fillRect(c.x, c.y, c.w, topVigH);

        const botVig = ctx.createLinearGradient(0, c.y + c.h * 0.58, 0, c.y + c.h);
        botVig.addColorStop(0, 'rgba(5,7,14,0)');
        botVig.addColorStop(0.50, 'rgba(5,7,14,0.56)');
        botVig.addColorStop(1, 'rgba(5,7,14,0.92)');
        ctx.fillStyle = botVig;
        ctx.fillRect(c.x, c.y + c.h * 0.58, c.w, c.h * 0.42);

        // Whisper prismatic hairline dividers & subtle collector-card inner frame on desktop
        ctx.strokeStyle = 'rgba(220,232,250,0.13)';
        ctx.lineWidth = 1;
        if (!mobile && i > 0) {
          ctx.beginPath();
          ctx.moveTo(Math.round(c.x) + 0.5, 0); ctx.lineTo(Math.round(c.x) + 0.5, H);
          ctx.stroke();
        } else if (mobile) {
          ctx.strokeRect(c.x + 0.5, c.y + 0.5, c.w - 1, c.h - 1);
        }

        ctx.globalAlpha = colP;

        // 4. Slow-rotating ultra-fine vinyl record groove arcs + track-specific living visuals (zero shadowBlur)
        ctx.save();
        const focalY = mobile ? (i < 2 ? c.y + c.h * 0.72 : c.y + c.h * 0.42) : H * 0.43;
        const vR = mobile ? Math.min(c.w * 0.34, 62) : Math.min(c.w * 0.36, 108);
        const rot = tSec * 0.42 + i * 0.9;
        for (let g = 0; g < 3; g++) {
          const r = vR * (0.72 + g * 0.14);
          ctx.strokeStyle = `rgba(${tr.accent},${(0.11 + g * 0.035).toFixed(3)})`;
          ctx.lineWidth = 0.7;
          ctx.beginPath();
          ctx.arc(cx, focalY, r, rot + g * 1.1, rot + g * 1.1 + Math.PI * 0.65);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(cx, focalY, r, rot + g * 1.1 + Math.PI, rot + g * 1.1 + Math.PI * 1.55);
          ctx.stroke();
        }

        if (tr.kind === 'moon') {
          // 01 / STAY AT YOUR HOUSE — Orbital ring around Earth + zero-g iridescent lunar dust
          const eY = c.y + c.h * 0.405;
          const orbR = mobile ? c.w * 0.24 : Math.min(c.w * 0.25, 76);
          ctx.strokeStyle = 'rgba(124,224,255,0.28)';
          ctx.lineWidth = 0.8;
          ctx.beginPath(); ctx.ellipse(cx, eY, orbR * 1.35, orbR * 0.42, -0.26, 0, Math.PI * 2); ctx.stroke();
          const satA = tSec * 0.55;
          const sxp = cx + Math.cos(satA) * orbR * 1.35 * Math.cos(-0.26) - Math.sin(satA) * orbR * 0.42 * Math.sin(-0.26);
          const syp = eY + Math.cos(satA) * orbR * 1.35 * Math.sin(-0.26) + Math.sin(satA) * orbR * 0.42 * Math.cos(-0.26);
          ctx.fillStyle = 'rgba(255,156,220,0.92)';
          ctx.beginPath(); ctx.arc(sxp, syp, 2.0, 0, Math.PI * 2); ctx.fill();

          for (let d = 0; d < (mobile ? 12 : 20); d++) {
            const seed = d * 1.83;
            const prog = (tSec * (0.065 + (d % 4) * 0.018) + seed) % 1;
            const dx = c.x + ((Math.sin(seed * 6.7) * 0.5 + 0.5) * 0.86 + 0.07) * c.w + Math.sin(tSec * 0.7 + seed) * 8;
            const dy = c.y + c.h * (0.72 - prog * 0.50);
            const da = Math.sin(prog * Math.PI) * 0.65;
            ctx.fillStyle = d % 2 === 0 ? `rgba(124,224,255,${da.toFixed(3)})` : `rgba(255,134,206,${(da * 0.85).toFixed(3)})`;
            ctx.beginPath(); ctx.arc(dx, dy, (d % 3 === 0 ? 1.45 : 0.9), 0, Math.PI * 2); ctx.fill();
          }

        } else if (tr.kind === 'midnight') {
          // 02 / MIDNIGHT CITY — Pulsing highway light streaks + sax/synth harmonic equalizer ribbon
          const wy = c.y + c.h * (mobile ? 0.44 : 0.34);
          const ww = c.w * 0.66;
          ctx.strokeStyle = 'rgba(236,124,226,0.72)';
          ctx.lineWidth = 1.05;
          ctx.beginPath();
          for (let s = 0; s <= 40; s++) {
            const f = s / 40;
            const env = Math.sin(f * Math.PI);
            const amp = (Math.sin(f * 20 - tSec * 4.2) * 0.6 + Math.sin(f * 42 + tSec * 6.8) * 0.4) * (mobile ? 6 : 11) * env;
            const px = cx - ww * 0.5 + f * ww;
            if (s === 0) ctx.moveTo(px, wy + amp); else ctx.lineTo(px, wy + amp);
          }
          ctx.stroke();
          ctx.strokeStyle = 'rgba(116,228,255,0.45)';
          ctx.lineWidth = 0.8;
          ctx.beginPath();
          for (let s = 0; s <= 40; s++) {
            const f = s / 40;
            const env = Math.sin(f * Math.PI);
            const amp = (Math.sin(f * 16 + tSec * 3.4) * 0.65 + Math.cos(f * 34 - tSec * 5.2) * 0.35) * (mobile ? 4.5 : 8) * env;
            const px = cx - ww * 0.5 + f * ww;
            if (s === 0) ctx.moveTo(px, wy + amp); else ctx.lineTo(px, wy + amp);
          }
          ctx.stroke();

          // Luminous magenta & cyan velocity pulses racing down the expressway S-curve
          for (let v = 0; v < 8; v++) {
            const p = ((tSec * 0.32 + v / 8) % 1);
            const curveX = c.x + c.w * (0.24 + p * 0.62 + Math.sin(p * Math.PI * 1.4) * 0.14);
            const curveY = c.y + c.h * (0.44 + p * 0.32);
            const va = Math.sin(p * Math.PI) * 0.85;
            ctx.fillStyle = v % 2 === 0 ? `rgba(255,98,214,${va.toFixed(3)})` : `rgba(116,232,255,${va.toFixed(3)})`;
            ctx.beginPath(); ctx.arc(curveX, curveY, 1.7 + p * 0.7, 0, Math.PI * 2); ctx.fill();
          }

        } else if (tr.kind === 'fuji') {
          // 03 / 富士山下 — Silent parallax winter snowfall + gliding warm valley train glow + piano ripples
          for (let sn = 0; sn < (mobile ? 16 : 28); sn++) {
            const seed = sn * 2.31;
            const prog = (tSec * (0.055 + (sn % 4) * 0.018) + seed) % 1;
            const sxp = c.x + ((Math.sin(seed * 8.3) * 0.5 + 0.5) * 0.92 + 0.04) * c.w + Math.sin(tSec * 0.8 + seed) * 12;
            const syp = c.y + prog * c.h * 0.88;
            const sa = Math.sin(prog * Math.PI) * (0.42 + (sn % 3) * 0.18);
            ctx.fillStyle = `rgba(232,242,255,${sa.toFixed(3)})`;
            ctx.beginPath(); ctx.arc(sxp, syp, (sn % 4 === 0 ? 1.5 : 0.85), 0, Math.PI * 2); ctx.fill();
          }

          // Distant warm amber night-train gliding slowly across the dark valley track
          const trP = (tSec * 0.08) % 1;
          const tx = c.x + c.w * (0.34 + trP * 0.32);
          const ty = c.y + c.h * (0.82 - trP * 0.045);
          const ta = Math.sin(trP * Math.PI) * 0.86;
          for (let car = 0; car < 4; car++) {
            ctx.fillStyle = `rgba(255,214,136,${(ta * (1 - car * 0.14)).toFixed(3)})`;
            ctx.fillRect(tx - car * 5, ty + car * 0.8, 3.2, 1.3);
          }

          // Calm concentric acoustic piano resonance rings around the snow peak
          const pkY = c.y + c.h * 0.455;
          const rp = (tSec * 0.24) % 1;
          ctx.strokeStyle = `rgba(206,226,252,${((1 - rp) * 0.34).toFixed(3)})`;
          ctx.lineWidth = 0.8;
          ctx.beginPath(); ctx.arc(cx, pkY, 10 + rp * (mobile ? 46 : 74), Math.PI * 1.12, Math.PI * 1.88); ctx.stroke();

        } else if (tr.kind === 'kiss') {
          // 04 / ONE LAST KISS — Pearlescent twilight horizon shimmer + poetic vocal farewell waveform
          const hy = c.y + c.h * 0.50;
          const breathe = 0.30 + 0.18 * Math.sin(tSec * 0.7);
          const hg = ctx.createLinearGradient(c.x + c.w * 0.08, hy, c.x + c.w * 0.92, hy);
          hg.addColorStop(0, 'rgba(234,186,218,0)');
          hg.addColorStop(0.5, `rgba(255,232,246,${breathe.toFixed(3)})`);
          hg.addColorStop(1, 'rgba(234,186,218,0)');
          ctx.strokeStyle = hg;
          ctx.lineWidth = 1.1;
          ctx.beginPath(); ctx.moveTo(c.x + c.w * 0.08, hy); ctx.lineTo(c.x + c.w * 0.92, hy); ctx.stroke();

          // Ethereal sea-mirror glints + floating pearl twilight motes
          for (let gl = 0; gl < 6; gl++) {
            const gy = hy + 10 + gl * (mobile ? 11 : 16);
            const gw = (mobile ? 26 : 44) + Math.sin(tSec * 0.9 + gl * 1.2) * 12;
            const ga = (0.28 - gl * 0.032) * (0.7 + 0.3 * Math.sin(tSec * 1.1 + gl));
            ctx.strokeStyle = `rgba(244,212,236,${ga.toFixed(3)})`;
            ctx.lineWidth = 0.85;
            ctx.beginPath(); ctx.moveTo(cx - gw * 0.5, gy); ctx.lineTo(cx + gw * 0.5, gy); ctx.stroke();
          }
          for (let pt = 0; pt < (mobile ? 10 : 16); pt++) {
            const seed = pt * 1.67;
            const prog = (tSec * (0.05 + (pt % 3) * 0.018) + seed) % 1;
            const px = c.x + ((Math.sin(seed * 7.1) * 0.5 + 0.5) * 0.82 + 0.09) * c.w + Math.sin(tSec * 0.6 + seed) * 6;
            const py = hy - prog * c.h * 0.24;
            const pa = Math.sin(prog * Math.PI) * 0.58;
            ctx.fillStyle = pt % 2 === 0 ? `rgba(255,224,242,${pa.toFixed(3)})` : `rgba(196,214,255,${pa.toFixed(3)})`;
            ctx.beginPath(); ctx.arc(px, py, 1.25, 0, Math.PI * 2); ctx.fill();
          }
        }
        ctx.restore();

        // 5. Top vinyl collector metadata row (desktop only)
        if (!mobile) {
          ctx.fillStyle = `rgba(${tr.accent},0.84)`;
          ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
          ctx.font = `500 10.5px ${uiFont}`;
          ctx.fillText(tr.side, padX, topBase);

          ctx.fillStyle = 'rgba(222,232,248,0.62)';
          ctx.textAlign = 'right';
          ctx.font = `400 10.5px ${uiFont}`;
          ctx.fillText(`33⅓ RPM · ${tr.year}`, rightX, topBase);
        }

        // 6. Live miniature audio spectrum equalizer + collector title block (mirrored on mobile)
        {
          const isMobileTop = mobile && i < 2;
          const nameY = mobile ? (isMobileTop ? c.y + 176 : c.y + c.h - 94) : H * 0.765;

          // Compact 13-bar rhythmic audio equalizer floating cleanly above/below the title
          const bars = mobile ? 9 : 13;
          const barGap = mobile ? 4.2 : 5.2;
          const eqW = (bars - 1) * barGap;
          const eqY = mobile ? (isMobileTop ? nameY + 34 : nameY - 30) : nameY - 46;
          for (let b = 0; b < bars; b++) {
            const centerDist = 1 - Math.abs((b / (bars - 1)) * 2 - 1);
            const h = 2.5 + (mobile ? 8 : 13) * centerDist * (0.35 + 0.65 * Math.abs(Math.sin(tSec * (2.6 + i * 0.35) + b * 0.75 + i)));
            const bx = cx - eqW * 0.5 + b * barGap;
            ctx.fillStyle = `rgba(${tr.accent},${(0.45 + 0.40 * centerDist).toFixed(3)})`;
            ctx.fillRect(bx - 0.8, eqY - h * 0.5, 1.6, h);
          }

          ctx.fillStyle = 'rgba(248,246,242,0.97)';
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          if (tr.title.length === 2) {
            const tSize = mobile ? 12.2 : clamp(c.w * 0.072, 17.5, 25);
            ctx.font = `400 ${tSize}px ${serifFont}`;
            ctx.fillText(tr.title[0], cx, nameY - (mobile ? 8 : 12));
            ctx.fillText(tr.title[1], cx, nameY + (mobile ? 8 : 13));
          } else if (tr.cjk) {
            const tSize = mobile ? 20 : clamp(c.w * 0.125, 28, 42);
            ctx.font = `400 ${tSize}px ${cjkSerif}`;
            ctx.fillText(tr.title[0], cx, nameY);
          } else {
            const tSize = mobile ? 16.5 : clamp(c.w * 0.102, 24, 38);
            ctx.font = `400 ${tSize}px ${serifFont}`;
            ctx.fillText(tr.title[0], cx, nameY);
          }

          const subY = mobile
            ? nameY + (tr.title.length === 2 ? 21 : 19)
            : nameY + (tr.title.length === 2 ? 34 : 30);
          ctx.fillStyle = `rgba(${tr.accent},0.86)`;
          ctx.font = tr.cjk
            ? `400 ${mobile ? 9.2 : 12.5}px ${uiFont}`
            : `italic 400 ${mobile ? 9.5 : 13.5}px ${serifFont}`;
          ctx.fillText(tr.artist, cx, subY);

          // Delicate live-advancing vinyl playhead hairline below artist on desktop
          if (!mobile) {
            const barW = Math.min(c.w * 0.54, 148);
            const py = subY + 18;
            const playP = ((tSec * 0.035 + i * 0.22) % 1);
            ctx.fillStyle = 'rgba(220,232,250,0.16)';
            ctx.fillRect(cx - barW * 0.5, py, barW, 1);
            ctx.fillStyle = `rgba(${tr.accent},0.80)`;
            ctx.fillRect(cx - barW * 0.5, py, barW * playP, 1);
          }
        }

        ctx.restore();
      }
    } else if (world === 'cyber') {
      // 04 CYBERPUNK — Monumental 4-Column Darkroom Game Gallery:
      // 01 ELDEN RING | 02 CYBERPUNK 2077 | 03 GTA V | 04 HORIZON 6
      const mobile = W <= 640;
      const serifFont = '"EB Garamond", "Instrument Serif", Georgia, serif';
      const uiFont = '-apple-system, BlinkMacSystemFont, "SF Pro Text", "Helvetica Neue", "PingFang SC", "LXGW WenKai", sans-serif';

      // Lazy-load 4 curated darkroom photographic plates (cached once globally)
      if (!window.__wtCyberImgs) {
        const srcs = {
          elden: 'assets/img/elden-plate.webp?v=20261223m29',
          cp2077: 'assets/img/cp2077-plate.webp?v=20261223m29',
          gtav: 'assets/img/gtav-plate.webp?v=20261223m29',
          horizon6: 'assets/img/horizon6-plate.webp?v=20261223m29'
        };
        window.__wtCyberImgs = {};
        Object.keys(srcs).forEach(k => {
          const im = new Image();
          im.decoding = 'async';
          im.src = srcs[k];
          window.__wtCyberImgs[k] = im;
        });
      }
      // Lazy-load 4 official transparent game wordmark logos (cached once globally)
      if (!window.__wtCyberLogos) {
        const lsrcs = {
          elden: 'assets/img/elden-logo.webp?v=20261223m30',
          cp2077: 'assets/img/cp2077-logo.webp?v=20261223m30',
          gtav: 'assets/img/gtav-logo.webp?v=20261223m30',
          horizon6: 'assets/img/horizon6-logo.webp?v=20261223m30'
        };
        window.__wtCyberLogos = {};
        Object.keys(lsrcs).forEach(k => {
          const im = new Image();
          im.decoding = 'async';
          im.src = lsrcs[k];
          window.__wtCyberLogos[k] = im;
        });
      }

      // Deep obsidian gallery void base
      ctx.fillStyle = '#04060b';
      ctx.fillRect(0, 0, W, H);

      const games = [
        { code: '01', tag: 'THE LANDS BETWEEN', name: 'ELDEN RING', sub: 'FromSoftware · 2022', kind: 'elden', accent: '226,188,112', year: '2022' },
        { code: '02', tag: 'NIGHT CITY', name: 'CYBERPUNK 2077', sub: 'CD Projekt Red · 2020', kind: 'cp2077', accent: '255,46,76', year: '2077' },
        { code: '03', tag: 'LOS SANTOS', name: 'GTA V', sub: 'Rockstar Games · 2013', kind: 'gtav', accent: '245,166,78', year: '2013' },
        { code: '04', tag: 'JAPAN · TOUGE', name: 'HORIZON 6', sub: 'Playground Games · 2026', kind: 'horizon6', accent: '255,68,92', year: '2026' }
      ];

      const drawCover = (img, rx, ry, rw, rh, focusY) => drawBakedCover(ctx, img, rx, ry, rw, rh, focusY, 1.055);

      for (let i = 0; i < 4; i++) {
        const g = games[i];
        const c = quadCell(i, W, H);
        const colP = easeOutCubic(clamp((tSec - i * 0.055) / 0.45, 0, 1));
        const cx = c.x + c.w * 0.5;
        const padX = c.x + (mobile ? 12 : 24);
        const rightX = c.x + c.w - (mobile ? 12 : 24);
        const topBase = c.y + (mobile ? 22 : 44) + (c.y === 0 ? quadTopInset : 0);

        ctx.save();
        ctx.beginPath();
        ctx.rect(c.x, c.y, c.w + 0.5, c.h + 0.5);
        ctx.clip();

        // 1. Full-bleed darkroom photographic plate with ultra-slow subtle drift
        const img = window.__wtCyberImgs[g.kind];
        const driftScale = 1.03 + 0.014 * Math.sin(tSec * 0.22 + i * 1.4);
        ctx.save();
        ctx.globalAlpha = colP * 0.88;
        ctx.translate(cx, c.y + c.h * 0.5);
        ctx.scale(driftScale, driftScale);
        ctx.translate(-cx, -(c.y + c.h * 0.5));
        const focusY = mobile ? (i < 2 ? 0.36 : 0.54) : 0.46;
        drawCover(img, c.x, c.y, c.w, c.h, focusY);
        ctx.restore();

        // 2. Darkroom gallery vignette & editorial legibility scrims (top + bottom)
        const topVigH = mobile && i < 2 ? 226 : c.h * 0.34;
        const topVig = ctx.createLinearGradient(0, c.y, 0, c.y + topVigH);
        topVig.addColorStop(0, 'rgba(4,6,11,0.88)');
        topVig.addColorStop(0.58, mobile && i < 2 ? 'rgba(4,6,11,0.52)' : 'rgba(4,6,11,0.28)');
        topVig.addColorStop(1, 'rgba(4,6,11,0)');
        ctx.fillStyle = topVig;
        ctx.fillRect(c.x, c.y, c.w, topVigH);

        const botVig = ctx.createLinearGradient(0, c.y + c.h * 0.56, 0, c.y + c.h);
        botVig.addColorStop(0, 'rgba(4,6,11,0)');
        botVig.addColorStop(0.48, 'rgba(4,6,11,0.58)');
        botVig.addColorStop(1, 'rgba(4,6,11,0.92)');
        ctx.fillStyle = botVig;
        ctx.fillRect(c.x, c.y + c.h * 0.56, c.w, c.h * 0.44);

        // Whisper hairline column dividers
        ctx.strokeStyle = 'rgba(220,232,250,0.14)'; ctx.lineWidth = 1;
        if (!mobile && i > 0) {
          ctx.beginPath();
          ctx.moveTo(Math.round(c.x) + 0.5, 0); ctx.lineTo(Math.round(c.x) + 0.5, H);
          ctx.stroke();
        } else if (mobile) {
          ctx.strokeRect(c.x + 0.5, c.y + 0.5, c.w - 1, c.h - 1);
        }

        ctx.globalAlpha = colP;

        // 3. Precision living canvas overlay unique to each game's true visual DNA (zero shadowBlur)
        const focalY = mobile ? (i < 2 ? c.y + c.h * 0.72 : c.y + c.h * 0.40) : H * 0.45;

        if (g.kind === 'elden') {
          // 01 / ELDEN RING — Interlocking Great Runes + Marika Arc + Radagon Crossed Lattice + Grace Embers
          ctx.save();
          const R = mobile ? Math.min(c.w * 0.22, 40) : Math.min(c.w * 0.24, 72);
          const breathe = 0.74 + 0.18 * Math.sin(tSec * 0.9);

          // Radagon's crossed-thorn diamond lattice behind the rings
          ctx.strokeStyle = `rgba(226,188,112,${(0.24 * breathe).toFixed(3)})`;
          ctx.lineWidth = 0.7;
          for (let d = -3; d <= 3; d++) {
            const off = d * (R * 0.24);
            ctx.beginPath();
            ctx.moveTo(cx - R * 0.75 + off * 0.5, focalY - R * 0.95);
            ctx.lineTo(cx + R * 0.75 + off * 0.5, focalY + R * 0.95);
            ctx.moveTo(cx + R * 0.75 - off * 0.5, focalY - R * 0.95);
            ctx.lineTo(cx - R * 0.75 - off * 0.5, focalY + R * 0.95);
            ctx.stroke();
          }

          // Vertical central rune staff (Marika's spine)
          ctx.strokeStyle = `rgba(244,214,142,${(0.80 * breathe).toFixed(3)})`;
          ctx.lineWidth = mobile ? 1.15 : 1.45;
          ctx.beginPath();
          ctx.moveTo(cx, focalY - R * 1.42);
          ctx.lineTo(cx, focalY + R * 1.38);
          ctx.stroke();

          // Upper sweeping Marika crucifixion arc
          ctx.beginPath();
          ctx.arc(cx, focalY - R * 1.28, R * 0.85, Math.PI * 0.16, Math.PI * 0.84);
          ctx.stroke();

          // 4 Interlocking Great Rune Rings (top, center-left, center-right, bottom)
          const ringCenters = [
            [cx, focalY - R * 0.42],
            [cx - R * 0.36, focalY + R * 0.12],
            [cx + R * 0.36, focalY + R * 0.12],
            [cx, focalY + R * 0.52]
          ];
          ringCenters.forEach(([rx, ry], ri) => {
            ctx.strokeStyle = `rgba(226,182,92,${(0.22 * breathe).toFixed(3)})`;
            ctx.lineWidth = mobile ? 3.0 : 4.2;
            ctx.beginPath(); ctx.arc(rx, ry, R * 0.54, 0, Math.PI * 2); ctx.stroke();
            ctx.strokeStyle = `rgba(248,224,158,${((ri === 0 ? 0.84 : 0.70) * breathe).toFixed(3)})`;
            ctx.lineWidth = mobile ? 0.95 : 1.2;
            ctx.beginPath(); ctx.arc(rx, ry, R * 0.54, 0, Math.PI * 2); ctx.stroke();
          });

          // Lower basin arc cradling the Ring
          ctx.strokeStyle = `rgba(232,196,118,${(0.64 * breathe).toFixed(3)})`;
          ctx.lineWidth = mobile ? 1.1 : 1.35;
          ctx.beginPath();
          ctx.arc(cx, focalY + R * 0.18, R * 1.22, Math.PI * 0.22, Math.PI * 0.78);
          ctx.stroke();

          // Slow-rising golden Grace embers
          for (let e = 0; e < (mobile ? 10 : 18); e++) {
            const seed = e * 1.731;
            const prog = ((tSec * (0.08 + (e % 4) * 0.025) + seed) % 1);
            const ex = c.x + ((Math.sin(seed * 7.3) * 0.5 + 0.5) * 0.82 + 0.09) * c.w + Math.sin(tSec * 0.9 + seed) * 7;
            const ey = c.y + c.h * (0.86 - prog * 0.68);
            const ea = Math.sin(prog * Math.PI) * 0.78;
            ctx.fillStyle = `rgba(255,222,140,${ea.toFixed(3)})`;
            ctx.beginPath(); ctx.arc(ex, ey, (e % 3 === 0 ? 1.5 : 0.95), 0, Math.PI * 2); ctx.fill();
          }
          ctx.restore();

        } else if (g.kind === 'cp2077') {
          // 02 / CYBERPUNK 2077 — Kiroshi Optics Surgical Scan Reticle + Relic Biochip Engram Waveform
          ctx.save();
          const bw = mobile ? c.w * 0.56 : Math.min(c.w * 0.62, 185);
          const bh = mobile ? c.h * 0.24 : Math.min(H * 0.26, 200);
          const bx = cx - bw * 0.5, by = focalY - bh * 0.5;
          const cor = mobile ? 10 : 14;

          ctx.strokeStyle = 'rgba(255,46,76,0.80)'; ctx.lineWidth = 1.25;
          ctx.beginPath();
          ctx.moveTo(bx, by + cor); ctx.lineTo(bx, by); ctx.lineTo(bx + cor, by);
          ctx.moveTo(bx + bw - cor, by); ctx.lineTo(bx + bw, by); ctx.lineTo(bx + bw, by + cor);
          ctx.moveTo(bx, by + bh - cor); ctx.lineTo(bx, by + bh); ctx.lineTo(bx + cor, by + bh);
          ctx.moveTo(bx + bw - cor, by + bh); ctx.lineTo(bx + bw, by + bh); ctx.lineTo(bx + bw, by + bh - cor);
          ctx.stroke();

          // Drifting electric-cyan Kiroshi scan beam
          const scanP = (tSec * 0.35) % 1;
          const sy = by + scanP * bh;
          const sg = ctx.createLinearGradient(bx, sy, bx + bw, sy);
          sg.addColorStop(0, 'rgba(0,229,255,0)');
          sg.addColorStop(0.25, 'rgba(0,229,255,0.52)');
          sg.addColorStop(0.5, 'rgba(210,250,255,0.86)');
          sg.addColorStop(0.75, 'rgba(0,229,255,0.52)');
          sg.addColorStop(1, 'rgba(0,229,255,0)');
          ctx.strokeStyle = sg; ctx.lineWidth = 1.0;
          ctx.beginPath(); ctx.moveTo(bx + 3, sy); ctx.lineTo(bx + bw - 3, sy); ctx.stroke();

          // Relic biochip neural-engram oscilloscope trace
          const wy = by + bh + (mobile ? 12 : 18);
          ctx.strokeStyle = 'rgba(0,229,255,0.62)'; ctx.lineWidth = 0.95;
          ctx.beginPath();
          for (let s = 0; s <= 48; s++) {
            const sf = s / 48;
            const wx = bx + sf * bw;
            const env = Math.sin(sf * Math.PI);
            const amp = (Math.sin(sf * 28 - tSec * 3.8) * 0.6 + Math.sin(sf * 64 + tSec * 6.2) * 0.4) * (mobile ? 4.5 : 7.5) * env;
            if (s === 0) ctx.moveTo(wx, wy + amp); else ctx.lineTo(wx, wy + amp);
          }
          ctx.stroke();

          if (!mobile) {
            ctx.fillStyle = 'rgba(255,46,76,0.78)';
            ctx.font = `600 8.5px ${uiFont}`;
            ctx.textAlign = 'left'; ctx.textBaseline = 'bottom';
            ctx.fillText('KIROSHI MK.3 // RELIC SYNC', bx, by - 6);
          }
          ctx.restore();

        } else if (g.kind === 'gtav') {
          // 03 / GTA V — Satellite Character-Switch Reticle + Tri-Protagonist Pips + 5-Star Outline
          ctx.save();
          const rw = mobile ? c.w * 0.54 : Math.min(c.w * 0.60, 178);
          const rh = mobile ? c.h * 0.22 : Math.min(H * 0.23, 180);
          const rx = cx - rw * 0.5, ry = focalY - rh * 0.5;

          ctx.strokeStyle = 'rgba(255,228,182,0.38)'; ctx.lineWidth = 0.75;
          ctx.strokeRect(rx, ry, rw, rh);
          ctx.strokeStyle = 'rgba(245,166,78,0.62)'; ctx.lineWidth = 1.1;
          const tk = mobile ? 7 : 10;
          ctx.beginPath();
          ctx.moveTo(cx - tk, focalY); ctx.lineTo(cx + tk, focalY);
          ctx.moveTo(cx, focalY - tk); ctx.lineTo(cx, focalY + tk);
          ctx.stroke();

          // Michael Blue / Franklin Green / Trevor Amber identity pips
          const pips = ['rgba(86,184,248,0.92)', 'rgba(92,214,132,0.92)', 'rgba(248,158,64,0.92)'];
          const pipY = ry + rh + (mobile ? 12 : 16);
          pips.forEach((col, pi) => {
            const px = cx + (pi - 1) * (mobile ? 14 : 18);
            const active = Math.floor(tSec * 0.5) % 3 === pi;
            ctx.fillStyle = col;
            ctx.beginPath(); ctx.arc(px, pipY, active ? 3.0 : 2.0, 0, Math.PI * 2); ctx.fill();
            if (active) {
              ctx.strokeStyle = col; ctx.lineWidth = 0.85;
              ctx.beginPath(); ctx.arc(px, pipY, 5.5, 0, Math.PI * 2); ctx.stroke();
            }
          });

          if (!mobile) {
            const starY = ry - 12;
            const activeStars = 3 + (Math.floor(tSec * 0.4) % 3);
            for (let st = 0; st < 5; st++) {
              const sx = cx + (st - 2) * 14;
              ctx.fillStyle = st < activeStars ? 'rgba(255,232,196,0.78)' : 'rgba(255,232,196,0.24)';
              ctx.beginPath();
              for (let p = 0; p < 10; p++) {
                const ang = -Math.PI / 2 + p * Math.PI / 5;
                const rad = p % 2 === 0 ? 4.2 : 1.8;
                const px = sx + Math.cos(ang) * rad;
                const py = starY + Math.sin(ang) * rad;
                if (p === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
              }
              ctx.closePath(); ctx.fill();
            }
          }
          ctx.restore();

        } else if (g.kind === 'horizon6') {
          // 04 / HORIZON 6 — Precision JDM 9,000 RPM Mechanical Tachometer Arc + Redline Needle
          ctx.save();
          const tR = mobile ? Math.min(c.w * 0.30, 56) : Math.min(c.w * 0.32, 92);
          const ty = focalY + (mobile ? 12 : 20);
          const aStart = Math.PI * 0.82;
          const aEnd = Math.PI * 2.18;
          const aSpan = aEnd - aStart;

          ctx.strokeStyle = 'rgba(220,234,255,0.26)'; ctx.lineWidth = 1.0;
          ctx.beginPath(); ctx.arc(cx, ty, tR, aStart, aEnd); ctx.stroke();

          const redStart = aStart + aSpan * (7 / 9);
          ctx.strokeStyle = 'rgba(255,54,84,0.85)'; ctx.lineWidth = mobile ? 2.2 : 2.8;
          ctx.beginPath(); ctx.arc(cx, ty, tR, redStart, aEnd); ctx.stroke();

          for (let tk = 0; tk <= 36; tk++) {
            const frac = tk / 36;
            const ang = aStart + frac * aSpan;
            const isMajor = tk % 4 === 0;
            const isRed = frac >= 7 / 9;
            const rIn = tR - (isMajor ? (mobile ? 7 : 10) : (mobile ? 3.5 : 5));
            ctx.strokeStyle = isRed ? 'rgba(255,68,92,0.86)' : (isMajor ? 'rgba(240,246,255,0.72)' : 'rgba(220,234,255,0.28)');
            ctx.lineWidth = isMajor ? 1.15 : 0.6;
            ctx.beginPath();
            ctx.moveTo(cx + Math.cos(ang) * rIn, ty + Math.sin(ang) * rIn);
            ctx.lineTo(cx + Math.cos(ang) * tR, ty + Math.sin(ang) * tR);
            ctx.stroke();
          }

          const rpmFrac = 0.76 + 0.11 * Math.sin(tSec * 1.35) + 0.03 * Math.sin(tSec * 3.7);
          const nAng = aStart + rpmFrac * aSpan;
          ctx.strokeStyle = 'rgba(255,72,96,0.94)'; ctx.lineWidth = mobile ? 1.35 : 1.75;
          ctx.beginPath();
          ctx.moveTo(cx - Math.cos(nAng) * 8, ty - Math.sin(nAng) * 8);
          ctx.lineTo(cx + Math.cos(nAng) * (tR - 4), ty + Math.sin(nAng) * (tR - 4));
          ctx.stroke();
          ctx.fillStyle = '#f8fbff';
          ctx.beginPath(); ctx.arc(cx, ty, mobile ? 2.4 : 3.2, 0, Math.PI * 2); ctx.fill();

          if (!mobile) {
            ctx.fillStyle = 'rgba(240,246,255,0.68)';
            ctx.font = `600 9px ${uiFont}`;
            ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
            ctx.fillText('GR GT · 9,000 RPM', cx, ty + tR * 0.44);
          }
          ctx.restore();
        }

        // 4. Top metadata row (desktop only; mobile uses mirrored editorial title block)
        if (!mobile) {
          ctx.fillStyle = `rgba(${g.accent},0.86)`;
          ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
          ctx.font = `600 11px ${uiFont}`;
          ctx.fillText(`${g.code} / ${g.tag}`, padX, topBase);

          ctx.fillStyle = 'rgba(214,226,244,0.54)';
          ctx.textAlign = 'right';
          ctx.font = `500 10.5px ${uiFont}`;
          ctx.fillText(g.year, rightX, topBase);
        }

        // 5. Official game logo title block — mirrored top/bottom symmetry on mobile, lower gallery bar on desktop
        {
          const isMobileTop = mobile && i < 2;
          const logoImg = window.__wtCyberLogos && window.__wtCyberLogos[g.kind];
          const hasLogo = logoImg && logoImg.complete && logoImg.naturalWidth > 0;
          const nameY = mobile ? (isMobileTop ? c.y + 178 : c.y + c.h - 94) : H * 0.765;

          // Optical per-logo bounding boxes so wide wordmarks & square GTA V emblem share equal visual presence
          let maxW, maxH;
          if (g.kind === 'gtav') {
            maxW = mobile ? c.w * 0.42 : Math.min(c.w * 0.36, 126);
            maxH = mobile ? 54 : 88;
          } else if (g.kind === 'cp2077') {
            maxW = mobile ? c.w * 0.84 : Math.min(c.w * 0.78, 250);
            maxH = mobile ? 40 : 62;
          } else if (g.kind === 'horizon6') {
            maxW = mobile ? c.w * 0.86 : Math.min(c.w * 0.82, 260);
            maxH = mobile ? 34 : 52;
          } else {
            // elden ring
            maxW = mobile ? c.w * 0.84 : Math.min(c.w * 0.80, 254);
            maxH = mobile ? 30 : 48;
          }

          let drawH = mobile ? 28 : 44;
          if (hasLogo) {
            const lr = logoImg.naturalWidth / logoImg.naturalHeight;
            let dw = maxW, dh = dw / lr;
            if (dh > maxH) {
              dh = maxH;
              dw = dh * lr;
            }
            drawH = dh;
            drawBakedLogo(ctx, logoImg, cx - dw * 0.5, nameY - dh * 0.5, dw, dh);
          } else {
            ctx.fillStyle = 'rgba(246,244,238,0.97)';
            ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
            const titleSize = mobile
              ? (g.name.length > 11 ? 16.0 : 19.5)
              : clamp(c.w * (g.name.length > 11 ? 0.095 : 0.115), 24, 40);
            ctx.font = `500 ${titleSize}px ${serifFont}`;
            ctx.fillText(g.name, cx, nameY);
          }

          // Align baseline consistently across desktop columns so subtitles sit on a museum datum line
          const subY = mobile
            ? nameY + Math.max(drawH * 0.5, 16) + 12
            : H * 0.765 + 48;
          const ruleY = mobile
            ? (isMobileTop ? subY + 11 : nameY - Math.max(drawH * 0.5, 16) - 9)
            : H * 0.765 - 50;

          ctx.strokeStyle = `rgba(${g.accent},0.56)`; ctx.lineWidth = 0.9;
          ctx.beginPath();
          ctx.moveTo(cx - 16, ruleY);
          ctx.lineTo(cx + 16, ruleY);
          ctx.stroke();

          ctx.fillStyle = `rgba(${g.accent},0.84)`;
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.font = `italic 400 ${mobile ? 9.8 : 13.5}px ${serifFont}`;
          ctx.fillText(g.sub, cx, subY);
        }

        ctx.restore();
      }
    } else if (world === 'vapor') {
      // 05 VAPORWAVE — Quiet-Luxury 4-Plate Architectural Monograph Gallery:
      // 01 SHA (Shanghai) | 02 HKG (Hong Kong) | 03 SIN (Singapore) | 04 TYO (Tokyo)
      const mobile = W <= 640;
      const serifFont = '"EB Garamond", "Instrument Serif", Georgia, serif';
      const cjkSerif = '"Songti SC", "STSong", "Noto Serif SC", "Noto Serif CJK SC", Georgia, serif';
      const uiFont = '-apple-system, BlinkMacSystemFont, "SF Pro Text", "Helvetica Neue", "PingFang SC", sans-serif';

      // Lazy-load 4 museum-grade 35mm darkroom plates (cached once globally)
      if (!window.__wtVaporImgs) {
        const srcs = {
          shanghai: 'assets/img/shanghai-plate.webp?v=20261223m32',
          hongkong: 'assets/img/hongkong-plate.webp?v=20261223m32',
          singapore: 'assets/img/singapore-plate.webp?v=20261223m32',
          tokyo: 'assets/img/tokyo-plate.webp?v=20261223m32'
        };
        window.__wtVaporImgs = {};
        Object.keys(srcs).forEach(k => {
          const im = new Image();
          im.decoding = 'async';
          im.src = srcs[k];
          window.__wtVaporImgs[k] = im;
        });
      }

      // One-time cached fine 35mm film grain tile (zero per-frame alloc)
      if (!window.__wtFilmGrainPat) {
        const gc = document.createElement('canvas');
        gc.width = 128; gc.height = 128;
        const gctx = gc.getContext('2d');
        const imgd = gctx.createImageData(128, 128);
        const d = imgd.data;
        let seed = 1337;
        for (let idx = 0; idx < d.length; idx += 4) {
          seed = (seed * 16807) % 2147483647;
          const v = (seed & 255);
          d[idx] = v; d[idx + 1] = v; d[idx + 2] = v; d[idx + 3] = 5;
        }
        gctx.putImageData(imgd, 0, 0);
        window.__wtFilmGrainPat = ctx.createPattern(gc, 'repeat');
      }

      // Deep Prussian-obsidian gallery base
      ctx.fillStyle = '#05070c';
      ctx.fillRect(0, 0, W, H);

      const now = new Date();
      const formatCityTime = (offsetHours) => {
        const utcMs = now.getTime() + now.getTimezoneOffset() * 60000;
        const local = new Date(utcMs + offsetHours * 3600000);
        const hh = String(local.getHours()).padStart(2, '0');
        const mm = String(local.getMinutes()).padStart(2, '0');
        return `${hh}:${mm}`;
      };

      const cities = [
        { code: 'SHA', glyph: '滬', city: 'Shanghai', coord: '31.23°N  121.47°E', tz: 'UTC+8', off: 8, kind: 'shanghai', accent: '232,196,132', idx: '01' },
        { code: 'HKG', glyph: '港', city: 'Hong Kong', coord: '22.32°N  114.17°E', tz: 'UTC+8', off: 8, kind: 'hongkong', accent: '226,112,126', idx: '02' },
        { code: 'SIN', glyph: '獅', city: 'Singapore', coord: '1.28°N  103.85°E', tz: 'UTC+8', off: 8, kind: 'singapore', accent: '176,162,228', idx: '03' },
        { code: 'TYO', glyph: '京', city: 'Tokyo', coord: '35.68°N  139.69°E', tz: 'UTC+9', off: 9, kind: 'tokyo', accent: '240,98,92', idx: '04' }
      ];

      const drawCover = (img, rx, ry, rw, rh, focusY) => drawBakedCover(ctx, img, rx, ry, rw, rh, focusY, 1.045);

      for (let i = 0; i < 4; i++) {
        const ct = cities[i];
        const c = quadCell(i, W, H);
        const colP = easeOutCubic(clamp((tSec - i * 0.06) / 0.55, 0, 1));
        const cx = c.x + c.w * 0.5;
        const padX = c.x + (mobile ? 12 : 24);
        const rightX = c.x + c.w - (mobile ? 12 : 24);
        const topBase = c.y + (mobile ? 22 : 44) + (c.y === 0 ? quadTopInset : 0);

        ctx.save();
        ctx.beginPath();
        ctx.rect(c.x, c.y, c.w + 0.5, c.h + 0.5);
        ctx.clip();

        // 1. Silver-gelatin 35mm darkroom plate with serene ultra-slow breathing drift
        const img = window.__wtVaporImgs[ct.kind];
        const driftScale = 1.02 + 0.011 * Math.sin(tSec * 0.16 + i * 1.5);
        ctx.save();
        ctx.globalAlpha = colP * 0.94;
        ctx.translate(cx, c.y + c.h * 0.5);
        ctx.scale(driftScale, driftScale);
        ctx.translate(-cx, -(c.y + c.h * 0.5));
        const focusY = mobile ? (i < 2 ? 0.42 : 0.48) : 0.47;
        drawCover(img, c.x, c.y, c.w, c.h, focusY);
        ctx.restore();

        // 2. Subtle gallery legibility vignettes (top + bottom, Prussian-obsidian #05070c)
        const topVigH = mobile && i < 2 ? 220 : c.h * 0.30;
        const topVig = ctx.createLinearGradient(0, c.y, 0, c.y + topVigH);
        topVig.addColorStop(0, 'rgba(5,7,12,0.82)');
        topVig.addColorStop(0.56, mobile && i < 2 ? 'rgba(5,7,12,0.42)' : 'rgba(5,7,12,0.20)');
        topVig.addColorStop(1, 'rgba(5,7,12,0)');
        ctx.fillStyle = topVig;
        ctx.fillRect(c.x, c.y, c.w, topVigH);

        const botVig = ctx.createLinearGradient(0, c.y + c.h * 0.58, 0, c.y + c.h);
        botVig.addColorStop(0, 'rgba(5,7,12,0)');
        botVig.addColorStop(0.5, 'rgba(5,7,12,0.52)');
        botVig.addColorStop(1, 'rgba(5,7,12,0.90)');
        ctx.fillStyle = botVig;
        ctx.fillRect(c.x, c.y + c.h * 0.58, c.w, c.h * 0.42);

        // Whisper hairline gallery dividers
        ctx.strokeStyle = 'rgba(218,228,244,0.11)';
        ctx.lineWidth = 1;
        if (!mobile && i > 0) {
          ctx.beginPath();
          ctx.moveTo(Math.round(c.x) + 0.5, 0); ctx.lineTo(Math.round(c.x) + 0.5, H);
          ctx.stroke();
        } else if (mobile) {
          ctx.strokeRect(c.x + 0.5, c.y + 0.5, c.w - 1, c.h - 1);
        }

        ctx.globalAlpha = colP;

        // 3 & 4. Rich living architectural & atmospheric overlays — museum-grade detail (zero shadowBlur)
        ctx.save();
        if (ct.kind === 'shanghai') {
          // A. Drifting advection mist veils gliding lazily across the Lujiazui base
          for (let m = 0; m < 2; m++) {
            const drift = Math.sin(tSec * (0.28 + m * 0.14) + m * 2.1) * c.w * 0.18;
            const my = c.y + c.h * (0.50 + m * 0.05);
            const mg = ctx.createLinearGradient(cx - c.w * 0.55 + drift, my, cx + c.w * 0.55 + drift, my);
            mg.addColorStop(0, 'rgba(182,198,220,0)');
            mg.addColorStop(0.5, `rgba(196,210,228,${(0.12 - m * 0.03).toFixed(3)})`);
            mg.addColorStop(1, 'rgba(182,198,220,0)');
            ctx.fillStyle = mg;
            ctx.fillRect(c.x, my - 18, c.w, 36);
          }

          // B. Undulating liquid champagne-amber Huangpu River reflection bands (14 harmonic lines)
          for (let r = 0; r < 14; r++) {
            const frac = r / 13;
            const ry = c.y + c.h * (0.572 + frac * 0.19);
            const shiftX = Math.sin(tSec * 1.15 + r * 0.72) * (4 + frac * 7);
            const len = (mobile ? 18 : 34) + frac * (mobile ? 24 : 54) + Math.sin(tSec * 1.6 + r * 1.1) * 7;
            const alpha = (0.36 - frac * 0.19) * (0.72 + 0.28 * Math.sin(tSec * 1.4 + r * 0.9));
            ctx.strokeStyle = `rgba(244,208,136,${alpha.toFixed(3)})`;
            ctx.lineWidth = 0.85 + frac * 0.5;
            ctx.beginPath();
            ctx.moveTo(cx + shiftX - len * 0.5, ry);
            ctx.lineTo(cx + shiftX + len * 0.5, ry);
            ctx.stroke();
          }

          // C. Two tiny slow-gliding Huangpu River ferry lights with whisper wakes
          for (let f = 0; f < 2; f++) {
            const dir = f === 0 ? 1 : -1;
            const prog = ((tSec * (0.028 + f * 0.009) + f * 0.52) % 1);
            const fx = c.x + (dir === 1 ? prog : 1 - prog) * c.w;
            const fy = c.y + c.h * (0.592 + f * 0.034);
            const fa = Math.sin(prog * Math.PI) * 0.85;
            ctx.strokeStyle = `rgba(238,204,142,${(fa * 0.34).toFixed(3)})`;
            ctx.lineWidth = 0.7;
            ctx.beginPath();
            ctx.moveTo(fx, fy + 1.5);
            ctx.lineTo(fx - dir * (mobile ? 14 : 26), fy + 2.5);
            ctx.stroke();
            ctx.fillStyle = `rgba(255,232,178,${fa.toFixed(3)})`;
            ctx.beginPath(); ctx.arc(fx, fy, 1.4, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = f === 0 ? `rgba(255,96,88,${(fa * 0.8).toFixed(3)})` : `rgba(98,228,176,${(fa * 0.8).toFixed(3)})`;
            ctx.beginPath(); ctx.arc(fx - dir * 3.5, fy, 0.95, 0, Math.PI * 2); ctx.fill();
          }

          // D. Architectural elevation scale (632m Shanghai Tower) + sweeping altitude node + summit strobe
          const ax = c.x + c.w * 0.598, ay = c.y + c.h * 0.246;
          const baseLineY = c.y + c.h * 0.555;
          ctx.strokeStyle = 'rgba(232,196,132,0.24)';
          ctx.lineWidth = 0.7;
          ctx.beginPath(); ctx.moveTo(ax, ay + 6); ctx.lineTo(ax, baseLineY); ctx.stroke();
          if (!mobile) {
            const scaleX = ax + 12;
            ctx.strokeStyle = 'rgba(232,196,132,0.28)';
            ctx.beginPath(); ctx.moveTo(scaleX, ay); ctx.lineTo(scaleX, baseLineY); ctx.stroke();
            for (let t = 0; t <= 6; t++) {
              const ty = ay + (t / 6) * (baseLineY - ay);
              ctx.beginPath(); ctx.moveTo(scaleX, ty); ctx.lineTo(scaleX + (t % 3 === 0 ? 5 : 2.5), ty); ctx.stroke();
            }
            ctx.fillStyle = 'rgba(232,196,132,0.62)';
            ctx.font = `400 8.5px ${uiFont}`;
            ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
            ctx.fillText('632m', scaleX + 8, ay);
          }
          const sweepY = baseLineY - ((tSec * 0.22) % 1) * (baseLineY - ay);
          ctx.fillStyle = 'rgba(248,220,156,0.78)';
          ctx.beginPath(); ctx.arc(ax, sweepY, 1.5, 0, Math.PI * 2); ctx.fill();

          const ringP = (tSec * 0.55) % 1;
          ctx.strokeStyle = `rgba(255,242,212,${((1 - ringP) * 0.62).toFixed(3)})`;
          ctx.lineWidth = 0.9;
          ctx.beginPath(); ctx.arc(ax, ay, 2 + ringP * 20, 0, Math.PI * 2); ctx.stroke();
          ctx.fillStyle = 'rgba(255,248,226,0.95)';
          ctx.beginPath(); ctx.arc(ax, ay, 1.8, 0, Math.PI * 2); ctx.fill();

          // E. Subtle breathing skyline window micro-glints
          const winPts = [[0.27,0.44],[0.52,0.41],[0.59,0.34],[0.61,0.42],[0.65,0.40],[0.48,0.48]];
          winPts.forEach(([wx, wy], wi) => {
            const wa = 0.22 + 0.45 * (0.5 + 0.5 * Math.sin(tSec * (1.2 + wi * 0.35) + wi * 1.9));
            ctx.fillStyle = `rgba(255,226,164,${wa.toFixed(3)})`;
            ctx.beginPath(); ctx.arc(c.x + c.w * wx, c.y + c.h * wy, 1.05, 0, Math.PI * 2); ctx.fill();
          });

        } else if (ct.kind === 'hongkong') {
          // A. Sweeping Fan Ho volumetric mist-light shaft slicing the Kowloon canyon
          const sway = Math.sin(tSec * 0.42) * 14;
          const pulseA = 0.12 + 0.045 * Math.sin(tSec * 0.85);
          const bx1 = c.x + c.w * 0.35 + sway, by1 = c.y + c.h * 0.24;
          const bx2 = c.x + c.w * 0.43 + sway;
          const bx3 = c.x + c.w * 0.74 + sway * 1.3, by3 = c.y + c.h * 0.76;
          const bx4 = c.x + c.w * 0.46 + sway * 1.3;
          const beamG = ctx.createLinearGradient(bx1, by1, (bx3 + bx4) * 0.5, by3);
          beamG.addColorStop(0, `rgba(226,238,248,${pulseA.toFixed(3)})`);
          beamG.addColorStop(0.55, `rgba(226,238,248,${(pulseA * 0.55).toFixed(3)})`);
          beamG.addColorStop(1, 'rgba(226,238,248,0)');
          ctx.fillStyle = beamG;
          ctx.beginPath();
          ctx.moveTo(bx1, by1); ctx.lineTo(bx2, by1);
          ctx.lineTo(bx3, by3); ctx.lineTo(bx4, by3);
          ctx.closePath(); ctx.fill();

          // B. Restrained vertical Kowloon neon-frame wireframes anchored to canyon walls
          if (!mobile) {
            const signs = [
              { x: 0.16, y: 0.34, w: 12, h: 46, col: '242,84,112', side: -1, ph: 0.4 },
              { x: 0.80, y: 0.30, w: 11, h: 38, col: '88,214,172', side: 1, ph: 2.1 },
              { x: 0.78, y: 0.46, w: 13, h: 52, col: '244,174,98', side: 1, ph: 4.0 }
            ];
            signs.forEach(sg => {
              const sx = c.x + c.w * sg.x, sy = c.y + c.h * sg.y;
              const flicker = 0.52 + 0.34 * Math.sin(tSec * 1.9 + sg.ph) + (Math.sin(tSec * 17 + sg.ph) > 0.94 ? -0.28 : 0);
              ctx.strokeStyle = `rgba(${sg.col},${Math.max(0.15, flicker * 0.58).toFixed(3)})`;
              ctx.lineWidth = 0.85;
              ctx.strokeRect(sx, sy, sg.w, sg.h);
              // Mounting bracket struts to building facade
              ctx.strokeStyle = 'rgba(218,228,244,0.20)';
              ctx.lineWidth = 0.65;
              const wallX = sg.side < 0 ? c.x : c.x + c.w;
              const edgeX = sg.side < 0 ? sx : sx + sg.w;
              ctx.beginPath();
              ctx.moveTo(edgeX, sy + 8); ctx.lineTo(wallX, sy + 8);
              ctx.moveTo(edgeX, sy + sg.h - 8); ctx.lineTo(wallX, sy + sg.h - 8);
              ctx.stroke();
              // Inner vertical neon tube bar
              ctx.strokeStyle = `rgba(${sg.col},${Math.max(0.12, flicker * 0.72).toFixed(3)})`;
              ctx.lineWidth = 1.1;
              ctx.beginPath();
              ctx.moveTo(sx + sg.w * 0.5, sy + 6);
              ctx.lineTo(sx + sg.w * 0.5, sy + sg.h - 6);
              ctx.stroke();
            });
          }

          // C. Illuminated drifting rain-mist motes falling through the canyon light beam
          for (let m = 0; m < (mobile ? 12 : 24); m++) {
            const seed = m * 1.913;
            const prog = (tSec * (0.12 + (m % 4) * 0.032) + seed) % 1;
            const spread = (Math.sin(seed * 7.7) * 0.5 + 0.5);
            const mx = (bx1 + (bx4 - bx1) * prog) + spread * ((bx2 - bx1) + (bx3 - bx4 - (bx2 - bx1)) * prog);
            const my = by1 + prog * (by3 - by1);
            const ma = Math.sin(prog * Math.PI) * 0.64;
            ctx.fillStyle = `rgba(236,244,252,${ma.toFixed(3)})`;
            ctx.beginPath(); ctx.arc(mx, my, (m % 3 === 0 ? 1.4 : 0.85), 0, Math.PI * 2); ctx.fill();
          }

          // D. Raindrop concentric puddle ripples on the wet canyon asphalt
          for (let rp = 0; rp < 3; rp++) {
            const p = ((tSec * 0.42 + rp / 3) % 1);
            const rx = c.x + c.w * (0.38 + rp * 0.12);
            const ry = c.y + c.h * (0.77 + rp * 0.025);
            ctx.strokeStyle = `rgba(226,238,248,${((1 - p) * 0.34).toFixed(3)})`;
            ctx.lineWidth = 0.75;
            ctx.beginPath();
            ctx.ellipse(rx, ry, 3 + p * 18, 1 + p * 5.2, 0, 0, Math.PI * 2);
            ctx.stroke();
          }

          // E. Subtle crimson & jade neon wet-asphalt reflection ripples
          for (let nr = 0; nr < 6; nr++) {
            const ny = c.y + c.h * (0.68 + nr * 0.022);
            const nw = (mobile ? 18 : 32) + Math.sin(tSec * 1.8 + nr * 1.3) * 8;
            const na = 0.24 + 0.12 * Math.sin(tSec * 2.1 + nr);
            ctx.strokeStyle = nr % 2 === 0 ? `rgba(242,84,112,${na.toFixed(3)})` : `rgba(88,214,172,${(na * 0.82).toFixed(3)})`;
            ctx.lineWidth = 1.0;
            ctx.beginPath(); ctx.moveTo(cx - nw * 0.5 + Math.sin(tSec + nr) * 6, ny); ctx.lineTo(cx + nw * 0.5 + Math.sin(tSec + nr) * 6, ny); ctx.stroke();
          }

        } else if (ct.kind === 'singapore') {
          // A. Equatorial latitude astrolabe arc with precision degree ticks + zenith plumb line
          const hy = c.y + c.h * 0.502;
          const arcR = mobile ? c.w * 0.48 : Math.min(c.w * 0.54, 192);
          const arcCy = hy + arcR * 0.12;
          ctx.strokeStyle = 'rgba(198,184,244,0.24)';
          ctx.lineWidth = 0.8;
          ctx.beginPath();
          ctx.arc(cx, arcCy, arcR, Math.PI * 1.12, Math.PI * 1.88);
          ctx.stroke();

          // Fine celestial degree ticks along the arc
          for (let tk = 0; tk <= 12; tk++) {
            const ang = Math.PI * (1.14 + (tk / 12) * 0.72);
            const major = tk % 3 === 0;
            const r1 = arcR - (major ? 6 : 3);
            ctx.strokeStyle = major ? 'rgba(218,210,252,0.44)' : 'rgba(198,184,244,0.20)';
            ctx.lineWidth = major ? 0.85 : 0.55;
            ctx.beginPath();
            ctx.moveTo(cx + Math.cos(ang) * r1, arcCy + Math.sin(ang) * r1);
            ctx.lineTo(cx + Math.cos(ang) * arcR, arcCy + Math.sin(ang) * arcR);
            ctx.stroke();
          }

          // Orbiting luminous equatorial meridian marker along the arc
          const mAng = Math.PI * (1.16 + ((tSec * 0.085) % 0.68));
          const ox = cx + Math.cos(mAng) * arcR;
          const oy = arcCy + Math.sin(mAng) * arcR;
          ctx.strokeStyle = 'rgba(218,210,255,0.24)';
          ctx.lineWidth = 0.7;
          ctx.beginPath(); ctx.arc(ox, oy, 5.5, 0, Math.PI * 2); ctx.stroke();
          ctx.fillStyle = 'rgba(236,230,255,0.92)';
          ctx.beginPath(); ctx.arc(ox, oy, 1.9, 0, Math.PI * 2); ctx.fill();

          // B. Ultra-delicate Spectra Marina Bay sky light beams sweeping slowly above the bay
          for (let lb = 0; lb < 2; lb++) {
            const baseX = c.x + c.w * (0.44 + lb * 0.14);
            const tilt = Math.sin(tSec * (0.26 + lb * 0.09) + lb * 1.8) * 0.24 + (lb === 0 ? -0.18 : 0.20);
            const topX = baseX + Math.sin(tilt) * c.h * 0.34;
            const topY = hy - c.h * 0.34;
            const lg = ctx.createLinearGradient(baseX, hy, topX, topY);
            lg.addColorStop(0, lb === 0 ? 'rgba(186,168,248,0.16)' : 'rgba(148,218,244,0.13)');
            lg.addColorStop(1, 'rgba(186,168,248,0)');
            ctx.strokeStyle = lg;
            ctx.lineWidth = mobile ? 5 : 9;
            ctx.beginPath(); ctx.moveTo(baseX, hy); ctx.lineTo(topX, topY); ctx.stroke();
          }

          // C. Cantilevered SkyPark scanning vector beam across Marina Bay Sands
          const spanP = (tSec * 0.34) % 1;
          const sx1 = c.x + c.w * 0.20, sx2 = c.x + c.w * 0.80;
          const hg = ctx.createLinearGradient(sx1, hy, sx2, hy);
          hg.addColorStop(0, 'rgba(196,184,244,0.04)');
          hg.addColorStop(Math.max(0, Math.min(1, spanP)), 'rgba(232,224,255,0.72)');
          hg.addColorStop(1, 'rgba(196,184,244,0.04)');
          ctx.strokeStyle = hg;
          ctx.lineWidth = 1.05;
          ctx.beginPath(); ctx.moveTo(sx1, hy); ctx.lineTo(sx2, hy); ctx.stroke();

          // D. Gentle mirror harmonic water ripples + shimmering bay micro-bokeh
          for (let wr = 0; wr < 7; wr++) {
            const p = ((tSec * 0.26 + wr / 7) % 1);
            const ry = hy + 6 + p * (c.h * 0.22);
            const rw = (mobile ? 28 : 48) + p * (mobile ? 76 : 136);
            const ra = (1 - p) * 0.28;
            ctx.strokeStyle = `rgba(196,184,244,${ra.toFixed(3)})`;
            ctx.lineWidth = 0.85;
            ctx.beginPath(); ctx.moveTo(cx - rw * 0.5, ry); ctx.lineTo(cx + rw * 0.5, ry); ctx.stroke();
          }
          for (let bk = 0; bk < 8; bk++) {
            const bx = c.x + c.w * (0.34 + bk * 0.045);
            const by = hy + 3 + (bk % 3) * 4;
            const ba = 0.18 + 0.38 * (0.5 + 0.5 * Math.sin(tSec * (1.3 + bk * 0.27) + bk));
            ctx.fillStyle = `rgba(226,216,255,${ba.toFixed(3)})`;
            ctx.beginPath(); ctx.arc(bx, by, 1.0, 0, Math.PI * 2); ctx.fill();
          }

          // E. Rising silver-violet equatorial mist sparks around the Supertree canopies
          for (let sp = 0; sp < (mobile ? 8 : 14); sp++) {
            const seed = sp * 2.13;
            const prog = (tSec * (0.09 + (sp % 3) * 0.03) + seed) % 1;
            const px = c.x + c.w * (0.64 + (Math.sin(seed * 5.2) * 0.5 + 0.5) * 0.24) + Math.sin(tSec * 0.8 + seed) * 5;
            const py = hy - prog * c.h * 0.20;
            const pa = Math.sin(prog * Math.PI) * 0.58;
            ctx.fillStyle = `rgba(218,200,255,${pa.toFixed(3)})`;
            ctx.beginPath(); ctx.arc(px, py, 1.25, 0, Math.PI * 2); ctx.fill();
          }

        } else if (ct.kind === 'tokyo') {
          // A. Dual-ring expanding vermilion aviation beacon + 333m precision registration crosshair
          const ax = c.x + c.w * 0.625, ay = c.y + c.h * 0.312;
          const pulse = Math.pow(Math.max(0, Math.sin(tSec * 1.57)), 4);
          if (!mobile) {
            ctx.strokeStyle = 'rgba(240,98,92,0.28)';
            ctx.lineWidth = 0.7;
            ctx.beginPath();
            ctx.moveTo(ax + 12, ay); ctx.lineTo(ax + 34, ay);
            ctx.moveTo(ax, ay - 22); ctx.lineTo(ax, ay - 9);
            ctx.stroke();
            ctx.fillStyle = 'rgba(244,126,118,0.68)';
            ctx.font = `400 8.5px ${uiFont}`;
            ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
            ctx.fillText('333m', ax + 38, ay);
          }

          const ring1 = (tSec * 0.52) % 1;
          const ring2 = (tSec * 0.52 + 0.5) % 1;
          [ring1, ring2].forEach(rp => {
            ctx.strokeStyle = `rgba(255,92,82,${((1 - rp) * 0.64).toFixed(3)})`;
            ctx.lineWidth = 0.95;
            ctx.beginPath(); ctx.arc(ax, ay, 3 + rp * (mobile ? 18 : 28), 0, Math.PI * 2); ctx.stroke();
          });
          ctx.fillStyle = `rgba(255,86,74,${(0.28 + pulse * 0.34).toFixed(3)})`;
          ctx.beginPath(); ctx.arc(ax, ay, 7.5 + pulse * 3, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = `rgba(255,196,184,${(0.68 + pulse * 0.32).toFixed(3)})`;
          ctx.beginPath(); ctx.arc(ax, ay, 2.0, 0, Math.PI * 2); ctx.fill();

          // B. Two-way highway light streams (ruby taillights flowing down + warm white headlights rising)
          for (let tl = 0; tl < 6; tl++) {
            const p = ((tSec * 0.24 + tl / 6) % 1);
            const tx = c.x + c.w * (0.515 + p * 0.065) + Math.sin(p * 6 + tl) * 1.8;
            const ty = c.y + c.h * (0.72 + p * 0.22);
            const ta = Math.sin(p * Math.PI) * 0.80;
            ctx.fillStyle = `rgba(255,78,68,${ta.toFixed(3)})`;
            ctx.beginPath(); ctx.arc(tx, ty, 1.5 + p * 0.9, 0, Math.PI * 2); ctx.fill();
          }
          for (let hl = 0; hl < 4; hl++) {
            const p = ((tSec * 0.20 + hl / 4 + 0.3) % 1);
            const hx = c.x + c.w * (0.562 - p * 0.048);
            const hy = c.y + c.h * (0.93 - p * 0.20);
            const ha = Math.sin(p * Math.PI) * 0.66;
            ctx.fillStyle = `rgba(255,238,210,${ha.toFixed(3)})`;
            ctx.beginPath(); ctx.arc(hx, hy, 1.25, 0, Math.PI * 2); ctx.fill();
          }

          // C. Saul Leiter glass-window bokeh droplets catching faint vermilion & indigo city glow
          const drops = [[0.22,0.28,3.6],[0.31,0.44,2.4],[0.78,0.24,3.0],[0.84,0.48,4.2],[0.26,0.62,2.8],[0.76,0.64,3.2]];
          drops.forEach(([dx, dy, dr], di) => {
            const da = 0.14 + 0.10 * Math.sin(tSec * 0.9 + di * 1.7);
            ctx.strokeStyle = di % 2 === 0 ? `rgba(255,156,142,${da.toFixed(3)})` : `rgba(186,214,250,${da.toFixed(3)})`;
            ctx.lineWidth = 0.7;
            ctx.beginPath(); ctx.arc(c.x + c.w * dx, c.y + c.h * dy, dr, 0, Math.PI * 2); ctx.stroke();
          });

          // D. Living angled backlit raindrops gliding smoothly across the dark window glass
          for (let rn = 0; rn < (mobile ? 12 : 24); rn++) {
            const seed = rn * 2.17;
            const spd = 0.14 + (rn % 4) * 0.055;
            const prog = (tSec * spd + seed) % 1;
            const rx = c.x + ((Math.sin(seed * 9.1) * 0.5 + 0.5) * 0.92 + 0.04) * c.w + prog * 10;
            const ry = c.y + prog * c.h;
            const rlen = 18 + (rn % 3) * 14;
            const ra = (0.14 + (rn % 3) * 0.06) * Math.sin(prog * Math.PI);
            ctx.strokeStyle = `rgba(210,226,252,${ra.toFixed(3)})`;
            ctx.lineWidth = 0.7 + (rn % 2) * 0.25;
            ctx.beginPath(); ctx.moveTo(rx, ry); ctx.lineTo(rx + 2, ry + rlen); ctx.stroke();
          }
        }
        ctx.restore();

        // 5. Top museum metadata row (desktop only)
        if (!mobile) {
          ctx.fillStyle = `rgba(${ct.accent},0.78)`;
          ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
          ctx.font = `500 10.5px ${uiFont}`;
          ctx.fillText(`${ct.idx}  /  ${ct.glyph}`, padX, topBase);

          ctx.fillStyle = 'rgba(226,236,248,0.70)';
          ctx.textAlign = 'right';
          ctx.font = `400 10.5px ${uiFont}`;
          const secTick = (now.getSeconds() % 2 === 0) ? ':' : ' ';
          const hmStr = formatCityTime(ct.off).replace(':', secTick);
          ctx.fillText(`${hmStr}  ${ct.tz}`, rightX, topBase);
          const secProg = (now.getSeconds() + now.getMilliseconds() / 1000) / 60;
          ctx.fillStyle = 'rgba(218,228,244,0.16)';
          ctx.fillRect(rightX - 58, topBase + 9, 58, 1);
          ctx.fillStyle = `rgba(${ct.accent},0.78)`;
          ctx.fillRect(rightX - 58, topBase + 9, 58 * secProg, 1);
        }

        // 6. Editorial Swiss/monograph title block — airport code anchor + coordinates + live clock
        {
          const isMobileTop = mobile && i < 2;
          const nameY = mobile ? (isMobileTop ? c.y + 178 : c.y + c.h - 90) : H * 0.77;
          const ruleY = mobile ? (isMobileTop ? nameY + 34 : nameY - 26) : nameY - 36;

          ctx.strokeStyle = `rgba(${ct.accent},0.50)`;
          ctx.lineWidth = 0.8;
          ctx.beginPath();
          ctx.moveTo(cx - 14, ruleY);
          ctx.lineTo(cx + 14, ruleY);
          ctx.stroke();

          ctx.fillStyle = 'rgba(246,244,238,0.97)';
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          const cityLabel = ct.city.toUpperCase();
          const nameSize = mobile
            ? (cityLabel.length > 8 ? 16.5 : 19.5)
            : clamp(c.w * (cityLabel.length > 8 ? 0.105 : 0.122), 26, 42);
          ctx.font = `400 ${nameSize}px ${serifFont}`;
          ctx.fillText(cityLabel, cx, nameY);

          if (mobile) {
            ctx.fillStyle = `rgba(${ct.accent},0.88)`;
            ctx.font = `500 9.2px ${uiFont}`;
            ctx.fillText(`${ct.glyph}  ${ct.code}  ·  ${formatCityTime(ct.off)}`, cx, nameY + 19);
          } else {
            ctx.fillStyle = `rgba(${ct.accent},0.88)`;
            ctx.font = `italic 400 15px ${serifFont}`;
            ctx.fillText(ct.code, cx, nameY + 29);

            ctx.fillStyle = 'rgba(206,218,236,0.52)';
            ctx.font = `400 9.5px ${uiFont}`;
            ctx.fillText(ct.coord, cx, nameY + 47);
          }
        }

        // 7. Ultra-subtle 35mm film grain veil across each plate
        if (window.__wtFilmGrainPat) {
          ctx.fillStyle = window.__wtFilmGrainPat;
          ctx.fillRect(c.x, c.y, c.w, c.h);
        }

        ctx.restore();
      }
    }
  }

  function updateCyberDecode(spans, tSec) {
    const start = 0.18;
    const total = Math.max(1, spans.length);
    const tick = Math.floor(tSec * 28);
    for (let i = 0; i < total; i++) {
      const sp = spans[i];
      const lockAt = start + (i / total) * 0.48;
      if (tSec >= lockAt) {
        if (sp.textContent !== sp.dataset.real) {
          sp.textContent = sp.dataset.real;
          sp.classList.add('is-locked');
        }
      } else if (tSec > 0.08) {
        sp.textContent = CYBER_GLYPHS[(tick + i * 5) % CYBER_GLYPHS.length];
      }
    }
  }

  let midTimer = 0;

  function run(opts) {
    ensureStage();
    if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
    if (midTimer) { clearTimeout(midTimer); midTimer = 0; }

    const fromWorld = WORLD_META[opts.fromWorld] ? opts.fromWorld : 'paper';
    const toWorld = WORLD_META[opts.toWorld] ? opts.toWorld : 'chrome';
    const isEn = opts.lang === 'en';
    const dir = opts.dir || 'down';
    const fromMeta = WORLD_META[fromWorld];
    const toMeta = WORLD_META[toWorld];

    const { W, H } = resizeCanvas();
    canvas.style.opacity = '1';
    const parts = buildParticles(toWorld, W, H);

    stageEl.dataset.to = toWorld;
    stageEl.dataset.dir = dir;
    stageEl.classList.toggle('is-en', isEn);
    stageEl.classList.remove('is-enter', 'is-hold', 'is-exit');
    stageEl.classList.add('is-open');
    document.body.classList.add('wt-open');

    if (wmEl) wmEl.textContent = (toWorld === 'paper' || toWorld === 'chrome' || toWorld === 'stars' || toWorld === 'holo' || toWorld === 'cyber' || toWorld === 'vapor') ? '' : toMeta.num;
    if (routeFromEl) routeFromEl.textContent = fromMeta.code;
    if (routeToEl) routeToEl.textContent = toMeta.code;
    if (citeEl) citeEl.textContent = isEn ? toMeta.enCite : toMeta.zhCite;
    if (hintEl) hintEl.textContent = isEn ? 'CLICK OR SCROLL TO SKIP' : '点击或滚动可提前跳过';

    const spans = buildVerseSpans(isEn ? toMeta.en : toMeta.zh, toWorld, isEn);
    void stageEl.offsetWidth;
    stageEl.classList.add('is-enter');

    playWorldSound(toWorld);

    active = {
      toWorld, dir, parts, spans,
      t0: performance.now(),
      enterMs: 320,
      holdMs: 560,
      exitMs: 340,
      midFired: false,
      skipping: false,
      onMidpoint: opts.onMidpoint,
      onComplete: opts.onComplete
    };

    const tick = now => {
      if (!active) return;
      const st = active;
      const elapsed = now - st.t0;
      const tSec = elapsed * 0.001;
      const dims = cachedDims;
      ctx.clearRect(0, 0, dims.W, dims.H);

      let phase = 'enter', p = 0;
      if (elapsed < st.enterMs) {
        phase = 'enter';
        p = clamp(elapsed / st.enterMs, 0, 1);
      } else if (elapsed < st.enterMs + st.holdMs) {
        phase = 'hold';
        p = clamp((elapsed - st.enterMs) / Math.max(1, st.holdMs), 0, 1);
        if (!st.midFired) {
          st.midFired = true;
          stageEl.classList.add('is-hold');
          if (typeof st.onMidpoint === 'function') {
            const midFn = st.onMidpoint;
            midTimer = setTimeout(() => {
              midTimer = 0;
              if (active === st) midFn();
            }, 28);
          }
        }
      } else if (elapsed < st.enterMs + st.holdMs + st.exitMs) {
        phase = 'exit';
        p = clamp((elapsed - st.enterMs - st.holdMs) / st.exitMs, 0, 1);
        if (!st.midFired) {
          st.midFired = true;
          if (typeof st.onMidpoint === 'function') st.onMidpoint();
        }
        if (!stageEl.classList.contains('is-exit')) {
          stageEl.classList.remove('is-enter', 'is-hold');
          stageEl.classList.add('is-exit');
        }
      } else {
        ctx.clearRect(0, 0, dims.W, dims.H);
        canvas.style.opacity = '';
        stageEl.classList.remove('is-open', 'is-enter', 'is-hold', 'is-exit');
        document.body.classList.remove('wt-open');
        const done = st.onComplete;
        active = null;
        rafId = 0;
        if (typeof done === 'function') done();
        return;
      }

      if (st.toWorld === 'cyber') updateCyberDecode(st.spans, tSec);

      let exitAlpha = 1;
      if (phase === 'exit') {
        if (st.toWorld === 'stars') {
          exitAlpha = 1 - easeInOutCubic(p);
        } else if (p > 0.86) {
          exitAlpha = clamp((1 - p) / 0.14, 0, 1);
        }
      }
      canvas.style.opacity = exitAlpha.toFixed(4);

      ctx.save();
      applyWorldClip(st.toWorld, phase, p, st.dir, dims.W, dims.H);
      renderWorldScene(st.toWorld, dims.W, dims.H, tSec, phase, p, st.parts);
      ctx.restore();

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
  }

  /* ============================================================================
     SCROLL-DRIVEN STICKY WORLD WIPE QUAD-POSTER ENGINE
     Mounts the 4-column Claude / Gemini / GPT canvases directly into
     .world-wipe .wipe-layer (.w-paper / .w-chrome / .w-stars) so scrolling
     between 00 -> 01 -> 02 slices column-for-column from one 4-model poster
     into the next. Zero idle overhead: IntersectionObserver pauses offscreen.
     ============================================================================ */
  let quadTopInset = 0;
  const QUAD_WORLDS = ['paper', 'chrome', 'stars', 'holo', 'cyber', 'vapor'];
  const wipeEntries = [];
  let wipeRafId = 0;
  let wipeObserver = null;

  function renderIntoTarget(targetCtx, world, W, H, tSec, parts) {
    const prevCtx = ctx;
    const prevInset = quadTopInset;
    ctx = targetCtx;
    quadTopInset = W <= 640 ? 44 : 36;
    try {
      ctx.save();
      renderWorldScene(world, W, H, tSec, 'hold', 0.5, parts);
      ctx.restore();
    } finally {
      ctx = prevCtx;
      quadTopInset = prevInset;
    }
  }

  function sizeWipeEntry(entry) {
    const rect = entry.layer.getBoundingClientRect();
    const W = Math.max(320, Math.round(rect.width || window.innerWidth || 1280));
    const H = Math.max(160, Math.round(rect.height || window.innerHeight || 720));
    const dpr = getCrispDpr(W, H);
    const cw = Math.round(W * dpr), ch = Math.round(H * dpr);
    if (entry.W === W && entry.H === H && entry.dpr === dpr && entry.canvas.width === cw && entry.canvas.height === ch) return false;
    const needParts = !entry.parts || Math.abs(entry.W - W) > 4 || Math.abs(entry.H - H) > 140;
    entry.W = W;
    entry.H = H;
    entry.dpr = dpr;
    entry.canvas.width = cw;
    entry.canvas.height = ch;
    entry.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (needParts) entry.parts = buildParticles(entry.world, W, H);
    return true;
  }

  function drawWipeEntry(entry, tSec) {
    if (!entry.W || !entry.H) sizeWipeEntry(entry);
    renderIntoTarget(entry.ctx, entry.world, entry.W, entry.H, tSec, entry.parts);
  }

  function tickScrollWipes(now) {
    wipeRafId = 0;
    if (document.hidden || document.body.classList.contains('loading')) return;
    const reduced = document.documentElement.classList.contains('reduced');
    let anyVisible = false;
    const tSec = now * 0.001;
    for (let i = 0; i < wipeEntries.length; i++) {
      const e = wipeEntries[i];
      if (!e.visible) continue;
      anyVisible = true;
      if (!active) {
        const rawWp = e.wipeEl.style.getPropertyValue('--p');
        const wp = rawWp ? parseFloat(rawWp) : 0;
        if ((e.isFrom && wp >= 0.999) || (e.isTo && wp <= 0.001)) continue;
        drawWipeEntry(e, tSec);
      }
    }
    if (anyVisible && !reduced && !document.hidden) {
      wipeRafId = requestAnimationFrame(tickScrollWipes);
    }
  }

  function kickScrollWipes() {
    if (document.hidden || document.body.classList.contains('loading')) return;
    if (document.documentElement.classList.contains('reduced')) {
      wipeEntries.forEach(e => { if (e.visible) drawWipeEntry(e, 1.2); });
      return;
    }
    if (wipeRafId) return;
    if (wipeEntries.some(e => e.visible)) {
      wipeRafId = requestAnimationFrame(tickScrollWipes);
    }
  }

  function resumeWipes() {
    if (document.hidden || document.body.classList.contains('loading')) return;
    const vh = window.innerHeight || 720;
    const tSec = performance.now() * 0.001;
    wipeEntries.forEach(e => {
      const r = e.wipeEl.getBoundingClientRect();
      e.visible = r.bottom >= -80 && r.top <= vh + 80;
      if (!e.visible) return;
      sizeWipeEntry(e);
      drawWipeEntry(e, tSec);
    });
    kickScrollWipes();
  }

  function setMotion(on) {
    if (!on && wipeRafId) {
      cancelAnimationFrame(wipeRafId);
      wipeRafId = 0;
    }
    requestAnimationFrame(() => {
      const tSec = on ? performance.now() * 0.001 : 1.2;
      wipeEntries.forEach(e => {
        if (!e.visible) return;
        sizeWipeEntry(e);
        drawWipeEntry(e, tSec);
      });
      if (on) kickScrollWipes();
    });
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      if (wipeRafId) { cancelAnimationFrame(wipeRafId); wipeRafId = 0; }
    } else {
      kickScrollWipes();
    }
  });

  let fontsWired = false;
  function mountScrollWipes() {
    const layers = document.querySelectorAll('.world-wipe .wipe-layer');
    if (!layers.length) return;
    if (!wipeObserver && typeof IntersectionObserver !== 'undefined') {
      wipeObserver = new IntersectionObserver(records => {
        for (let i = 0; i < records.length; i++) {
          const rec = records[i];
          const wipeEl = rec.target;
          const vis = rec.isIntersecting;
          for (let j = 0; j < wipeEntries.length; j++) {
            if (wipeEntries[j].wipeEl === wipeEl) {
              wipeEntries[j].visible = vis;
              if (vis && !document.body.classList.contains('loading')) {
                sizeWipeEntry(wipeEntries[j]);
                drawWipeEntry(wipeEntries[j], performance.now() * 0.001);
              }
            }
          }
        }
        kickScrollWipes();
      }, { rootMargin: '80px 0px' });
    }

    const observedWipes = new Set();
    layers.forEach(layer => {
      if (layer.dataset.quadMounted === '1') return;
      let world = null;
      for (let i = 0; i < QUAD_WORLDS.length; i++) {
        if (layer.classList.contains('w-' + QUAD_WORLDS[i])) {
          world = QUAD_WORLDS[i];
          break;
        }
      }
      if (!world) return;
      const wipeEl = layer.closest('.world-wipe');
      if (!wipeEl) return;

      layer.dataset.quadMounted = '1';
      layer.classList.add('has-quad-canvas');
      const c = document.createElement('canvas');
      c.className = 'wipe-quad-canvas';
      c.setAttribute('aria-hidden', 'true');
      layer.insertBefore(c, layer.firstChild);

      const entry = {
        wipeEl,
        layer,
        world,
        isFrom: layer.classList.contains('is-from'),
        isTo: layer.classList.contains('is-to'),
        canvas: c,
        ctx: c.getContext('2d', { alpha: false }),
        W: 0,
        H: 0,
        dpr: 1,
        parts: null,
        visible: false
      };
      if (!wipeObserver) {
        sizeWipeEntry(entry);
        drawWipeEntry(entry, 1.2);
      }
      wipeEntries.push(entry);
      observedWipes.add(wipeEl);
    });

    if (wipeObserver) {
      observedWipes.forEach(w => wipeObserver.observe(w));
    }

    if (!fontsWired && document.fonts && document.fonts.ready) {
      fontsWired = true;
      document.fonts.ready.then(() => {
        fontGen++;
        paperBake = null;
        const tSec = performance.now() * 0.001;
        wipeEntries.forEach(e => {
          if (e.visible) drawWipeEntry(e, tSec);
        });
      });
    }
  }

  let wipeResizeTimer = 0;
  window.addEventListener('resize', () => {
    if (!wipeEntries.length) return;
    clearTimeout(wipeResizeTimer);
    wipeResizeTimer = setTimeout(() => {
      clearBakedCaches();
      const tSec = performance.now() * 0.001;
      wipeEntries.forEach(e => {
        if (!e.visible) return;
        sizeWipeEntry(e);
        drawWipeEntry(e, tSec);
      });
    }, 120);
  }, { passive: true });

  function scheduleMountScrollWipes() {
    mountScrollWipes();
    setTimeout(mountScrollWipes, 60);
    setTimeout(mountScrollWipes, 350);
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', scheduleMountScrollWipes, { once: true });
  } else {
    scheduleMountScrollWipes();
  }

  window.WorldTransit = { run, mountScrollWipes, setMotion, resumeWipes, meta: WORLD_META };
})();
