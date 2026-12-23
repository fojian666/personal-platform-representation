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
    const maxDpr = W <= 640 ? 3 : 2.5;
    const budgetDpr = Math.sqrt(6000000 / Math.max(1, W * H));
    return Math.max(1, Math.min(raw, maxDpr, budgetDpr));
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
    const colTones = ['#F8F4EC', '#F4EFE4', '#EFE8DA', '#EAE2D2'];
    const forms = [
      { code: '01', label: 'FABLE', ver: '5.2', kind: 'fable', meta: 'Aesop · c. 6th c. BC', right: 'v5.2' },
      { code: '02', label: 'OPUS', ver: '5.6', kind: 'opus', meta: 'Homer · Odyssey I', right: 'v5.6' },
      { code: '03', label: 'SONNET', ver: '5.6', kind: 'sonnet', meta: 'Shakespeare · 1609', right: 'v5.6' },
      { code: '04', label: 'HAIKU', ver: '5.5', kind: 'haiku', meta: 'Matsuo Bashō · 1686', right: 'v5.5' }
    ];

    for (let i = 0; i < 4; i++) {
      const c = quadCell(i, W, H);
      const colP = settled ? 1 : easeOutCubic(clamp((tSec - i * 0.055) / 0.42, 0, 1));
      const shiftY = settled ? 0 : (1 - colP) * (i % 2 === 0 ? 16 : -16);
        const f = forms[i];
        const cx = c.x + c.w * 0.5;
        const padX = c.x + (mobile ? 14 : 28);
        const rightX = c.x + c.w - (mobile ? 14 : 28);

        ctx.save();
        ctx.beginPath(); ctx.rect(c.x, c.y, c.w + 0.5, c.h + 0.5); ctx.clip();

        // Warm archival paper tone
        ctx.fillStyle = colTones[i];
        ctx.fillRect(c.x, c.y, c.w + 1, c.h + 1);

        // Subtle ledger lines
        ctx.strokeStyle = 'rgba(27,23,18,0.030)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        const step = mobile ? 34 : 44;
        for (let y = c.y + step; y < c.y + c.h; y += step) {
          ctx.moveTo(c.x, y); ctx.lineTo(c.x + c.w, y);
        }
        ctx.stroke();

        // Hairline vertical divider + top ruler ticks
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
          ctx.strokeStyle = 'rgba(154,52,18,0.18)';
          ctx.beginPath();
          for (let tx = c.x + 24; tx < c.x + c.w - 12; tx += 22) {
            ctx.moveTo(tx, 16); ctx.lineTo(tx, tx % 66 === 0 ? 28 : 22);
          }
          ctx.stroke();
        }

        ctx.globalAlpha = colP;
        ctx.translate(0, shiftY);

        // Top folio header
        if (!mobile || i < 2) {
          const topY = c.y + (mobile ? 22 : 44) + (c.y === 0 ? quadTopInset : 0);
          ctx.fillStyle = 'rgba(154,52,18,0.88)';
          ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
          ctx.font = `600 ${mobile ? 10 : 11.5}px -apple-system, BlinkMacSystemFont, "SF Pro Text", "Helvetica Neue", "PingFang SC", "LXGW WenKai", sans-serif`;
          ctx.fillText(`${f.code} / ${f.label}`, padX, topY);
          ctx.fillStyle = 'rgba(27,23,18,0.46)';
          ctx.textAlign = 'right';
          ctx.fillText(f.right, rightX, topY);
        }

        // Upper focal band: real classic literary specimen typeset like a fine letterpress page
        const textTop = mobile ? (i < 2 ? c.y + 46 + quadTopInset : c.y + 110) : (c.y + 44 + (c.y === 0 ? quadTopInset : 0) + 24);
        const serifFont = '"EB Garamond", "Instrument Serif", Georgia, serif';
        const monoFont = '-apple-system, BlinkMacSystemFont, "SF Pro Text", "Helvetica Neue", "PingFang SC", "LXGW WenKai", sans-serif';
        const cjkFont = '"LXGW WenKai", "Noto Serif SC", "Songti SC", serif';

        if (f.kind === 'fable') {
          // Real Aesop prose block with terracotta drop-cap "T" + moral
          const xL = padX + (mobile ? 2 : 8);
          const lh = mobile ? 14.5 : 19.5;
          const fs = mobile ? 11.5 : 14.2;
          // Drop cap
          ctx.fillStyle = 'rgba(154,52,18,0.92)';
          ctx.font = `600 ${mobile ? 28 : 42}px ${serifFont}`;
          ctx.textAlign = 'left'; ctx.textBaseline = 'top';
          ctx.fillText('T', xL, textTop - 2);

          const dcW = mobile ? 20 : 30;
          const lines = mobile ? [
            'he North Wind and the',
            'Sun disputed which was',
            'the stronger, as a traveler',
            'passed in a warm cloak.',
            'Then the Sun shone gently,',
            'and he cast it off.'
          ] : [
            'he North Wind and the Sun',
            'disputed which was stronger,',
            'when a traveler came along wrapped',
            'in a warm cloak. The harder the Wind',
            'blew, the tighter he drew it; then the',
            'Sun shone gently, and he cast it off.'
          ];
          ctx.fillStyle = 'rgba(27,23,18,0.82)';
          ctx.font = `400 ${fs}px ${serifFont}`;
          lines.forEach((ln, li) => {
            const lx = li < 2 ? xL + dcW : xL;
            ctx.fillText(ln, lx, textTop + li * lh + 2);
          });
          // Hairline rule + italic moral
          const ruleY = textTop + lines.length * lh + (mobile ? 8 : 14);
          ctx.strokeStyle = 'rgba(154,52,18,0.34)'; ctx.lineWidth = 1;
          ctx.beginPath(); ctx.moveTo(xL, ruleY); ctx.lineTo(xL + (mobile ? 48 : 88), ruleY); ctx.stroke();
          ctx.fillStyle = 'rgba(154,52,18,0.86)';
          ctx.font = `italic 500 ${mobile ? 10.5 : 13.5}px ${serifFont}`;
          ctx.fillText(mobile ? 'Warmth persuades where force fails.' : 'Moral — Warmth persuades where force fails.', xL, ruleY + (mobile ? 7 : 10));

        } else if (f.kind === 'opus') {
          // Real Homer Odyssey Book I opening with classical margin line numbers
          const xL = padX + (mobile ? 2 : 8);
          const lh = mobile ? 14.5 : 19.5;
          const fs = mobile ? 11.5 : 14.2;
          ctx.fillStyle = 'rgba(154,52,18,0.82)';
          ctx.font = `600 ${mobile ? 8.5 : 10}px ${monoFont}`;
          ctx.textAlign = 'left'; ctx.textBaseline = 'top';
          ctx.fillText('BOOK I · INVOCATION', xL, textTop);

          const verse = mobile ? [
            'Tell me, O Muse, of that',
            'ingenious hero who travelled',
            'far and wide after he had',
            'sacked the town of Troy;',
            'many cities did he visit,',
            'and knew their minds.'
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
              ctx.fillStyle = 'rgba(27,23,18,0.34)';
              ctx.font = `500 9.5px ${monoFont}`;
              ctx.fillText(li === 0 ? '01' : '05', xL, yy + 3);
            }
            ctx.fillStyle = 'rgba(27,23,18,0.84)';
            ctx.font = `400 ${fs}px ${serifFont}`;
            ctx.fillText(ln, xL + numOff, yy);
          });
          if (!mobile) {
            ctx.fillStyle = 'rgba(27,23,18,0.46)';
            ctx.font = `italic 400 13px ${serifFont}`;
            ctx.fillText('— Homer, The Odyssey', xL + numOff, textTop + 22 + verse.length * lh + 10);
          }

        } else if (f.kind === 'sonnet') {
          // Real Shakespeare Sonnet 18: quatrain + terracotta rhyming couplet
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
          ctx.fillStyle = 'rgba(27,23,18,0.82)';
          ctx.font = `400 ${fs}px ${serifFont}`;
          quatrain.forEach((ln, li) => {
            ctx.fillText(ln, xL, textTop + li * lh);
          });

          // Ellipsis divider + iconic indented couplet in warm terracotta
          const cY = textTop + quatrain.length * lh + (mobile ? 8 : 14);
          ctx.fillStyle = 'rgba(27,23,18,0.34)';
          ctx.font = `500 ${mobile ? 9 : 10}px ${monoFont}`;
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
          // Real Matsuo Bashō haiku — generous zen whitespace + original Japanese + small seal
          const baseY = mobile ? (i < 2 ? c.y + 84 : c.y + 132) : H * 0.165;
          const lh = mobile ? 18 : 26;
          const fs = mobile ? 12.5 : 17;
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          const hLines = [
            'An old silent pond —',
            'A frog jumps into the pond,',
            'splash! Silence again.'
          ];
          hLines.forEach((ln, li) => {
            ctx.fillStyle = li === 1 ? 'rgba(27,23,18,0.94)' : 'rgba(27,23,18,0.74)';
            ctx.font = `italic ${li === 1 ? 500 : 400} ${fs}px ${serifFont}`;
            ctx.fillText(ln, cx, baseY + li * lh);
          });

          // Original Japanese line subtly below
          ctx.fillStyle = 'rgba(27,23,18,0.46)';
          ctx.font = `400 ${mobile ? 10.5 : 13.5}px ${cjkFont}`;
          ctx.fillText('古池や　蛙飛びこむ　水の音', cx, baseY + 3 * lh + (mobile ? 6 : 12));

          // Small crisp vermilion seal (below text on mobile, right of text on desktop)
          const sx = mobile ? cx : cx + 114;
          const sy = mobile ? baseY + 3 * lh + 28 : baseY + 3 * lh + 12;
          ctx.save();
          ctx.translate(sx, sy); ctx.rotate(-0.07);
          ctx.strokeStyle = 'rgba(154,52,18,0.88)'; ctx.lineWidth = 1.4;
          ctx.strokeRect(-10, -10, 20, 20);
          ctx.fillStyle = 'rgba(154,52,18,0.92)';
          ctx.font = '600 10.5px "LXGW WenKai", "Hiragino Mincho ProN", "Songti SC", serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText('俳', 0, 1);
          ctx.restore();
        }

        // Lower serif title + single crisp meta line (exact symmetry with Gemini & GPT)
        if (!mobile || i >= 2) {
          const nameY = mobile ? c.y + c.h - 68 : H * 0.77;
          ctx.fillStyle = 'rgba(27,23,18,0.94)';
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.font = `500 ${mobile ? 20 : clamp(c.w * 0.12, 28, 44)}px ${serifFont}`;
          ctx.fillText(`${f.label} ${f.ver}`, cx, nameY);

          ctx.fillStyle = 'rgba(27,23,18,0.54)';
          ctx.font = `italic 400 ${mobile ? 10.5 : 14}px ${serifFont}`;
          ctx.fillText(f.meta, cx, nameY + (mobile ? 17 : 27));
        }

      ctx.restore();
    }
  }

  function renderWorldScene(world, W, H, tSec, phase, p, parts) {
    if (world === 'paper') {
      if (phase === 'hold' && tSec >= 0.7) {
        const dpr = getCrispDpr(W, H);
        if (!paperBake || paperBake.W !== W || paperBake.H !== H || paperBake.dpr !== dpr || paperBake.inset !== quadTopInset || paperBake.fontGen !== fontGen) {
          const bc = paperBake ? paperBake.canvas : document.createElement('canvas');
          bc.width = Math.round(W * dpr);
          bc.height = Math.round(H * dpr);
          const bctx = bc.getContext('2d', { alpha: false });
          bctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          const prevCtx = ctx;
          ctx = bctx;
          try {
            renderPaperColumns(W, H, 1.2, true);
          } finally {
            ctx = prevCtx;
          }
          paperBake = { canvas: bc, W, H, dpr, inset: quadTopInset, fontGen };
        }
        ctx.drawImage(paperBake.canvas, 0, 0, W, H);
      } else {
        renderPaperColumns(W, H, tSec, false);
      }

      // Floating gold leaf & ink motes
      parts.forEach(pt => {
        pt.x += pt.vx; pt.y += pt.vy;
        if (pt.y < -10) pt.y = H + 10;
        ctx.fillStyle = pt.gold ? `rgba(196,148,54,${pt.a})` : `rgba(22,22,21,${pt.a * 0.30})`;
        ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2); ctx.fill();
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
        const focalY = mobile ? (i < 2 ? c.y + c.h * 0.52 : c.y + c.h * 0.44) : (H * 0.43);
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

        // Top metadata row drawn ON TOP of full-bleed artwork (skip inner seam on mobile)
        if (!mobile || i < 2) {
          const topY = c.y + (mobile ? 22 : 44) + (c.y === 0 ? quadTopInset : 0);
          ctx.fillStyle = 'rgba(232,244,255,0.92)';
          ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
          ctx.font = `600 ${mobile ? 10 : 11.5}px ${uiFont}`;
          ctx.fillText(`${el.z} / ${el.sym}`, padX, topY);

          if (!mobile) {
            ctx.fillStyle = 'rgba(202,226,255,0.68)';
            ctx.textAlign = 'right';
            ctx.font = `500 10px ${uiFont}`;
            ctx.fillText(el.cfg, rightX - 20, topY);
          }
          drawFourPointStar(ctx, rightX - 6, topY, mobile ? 7 : 8.5, 'rgba(228,242,255,0.88)');
        }

        // Lower section: Authentic Atomic Emission Spectrum Barcode + Serif Title + Physical Spec
        if (!mobile || i >= 2) {
          const nameY = mobile ? c.y + c.h - 68 : H * 0.78;

          const spW = mobile ? Math.min(c.w - 34, 126) : Math.min(c.w * 0.56, 178);
          const spH = mobile ? 4 : 5;
          const spX = cx - spW * 0.5;
          const spY = nameY - (mobile ? 26 : 38);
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
          ctx.font = `500 ${mobile ? 20 : clamp(c.w * 0.12, 28, 44)}px ${serifFont}`;
          ctx.fillText(el.name, cx, nameY);

          ctx.fillStyle = 'rgba(198,222,255,0.78)';
          ctx.font = `500 ${mobile ? 8.5 : 10.5}px ${uiFont}`;
          ctx.fillText(mobile ? el.mass : `${el.spec}  ·  ${el.mass}`, cx, nameY + (mobile ? 17 : 28));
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

      // Deep observatory darkroom velvet backdrop (zero 2010s warp streaks or mesh clutter)
      const g = ctx.createRadialGradient(W * 0.5, H * 0.44, 18, W * 0.5, H * 0.5, Math.max(W, H) * 0.82);
      g.addColorStop(0, '#091124');
      g.addColorStop(0.55, '#040712');
      g.addColorStop(1, '#010206');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);

      // Quiet, deep-sky photographic pinpoint field (ultra-slow celestial drift + gentle scintillation)
      parts.forEach((st, idx) => {
        const bx = ((st.ang * 197.3 + st.dist * 713.1) % 1 + 1) % 1;
        const by = ((st.dist * 419.7 + st.speed * 311.9) % 1 + 1) % 1;
        const driftX = (bx * W + tSec * (1.2 + st.speed * 1.4)) % W;
        const driftY = by * H;
        const tw = 0.62 + 0.38 * Math.sin(tSec * (1.1 + (idx % 5) * 0.35) + idx * 1.9);
        const a = clamp((0.12 + (idx % 4) * 0.08) * tw, 0.06, 0.44);
        const r = idx % 9 === 0 ? 1.05 : 0.65;
        ctx.fillStyle = idx % 5 === 0
          ? `rgba(238,224,198,${a.toFixed(3)})`
          : `rgba(218,232,252,${a.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(driftX, driftY, r, 0, Math.PI * 2);
        ctx.fill();
      });

      // Shared photographic diffraction optical glint (inverse-square bloom + razor-fine tapered cross needles)
      const drawStarGlint = (gx, gy, rx, ry, rgb, a, diagScale) => {
        const bloomR = Math.max(rx, ry) * 0.72;
        const bg = ctx.createRadialGradient(gx, gy, 0.5, gx, gy, bloomR);
        bg.addColorStop(0, `rgba(255,254,250,${Math.min(1, a * 0.96).toFixed(3)})`);
        bg.addColorStop(0.16, `rgba(${rgb},${(a * 0.44).toFixed(3)})`);
        bg.addColorStop(0.45, `rgba(${rgb},${(a * 0.11).toFixed(3)})`);
        bg.addColorStop(1, `rgba(${rgb},0)`);
        ctx.fillStyle = bg;
        ctx.beginPath(); ctx.arc(gx, gy, bloomR, 0, Math.PI * 2); ctx.fill();

        const gh = ctx.createLinearGradient(gx - rx, gy, gx + rx, gy);
        gh.addColorStop(0, `rgba(${rgb},0)`);
        gh.addColorStop(0.42, `rgba(${rgb},${(a * 0.46).toFixed(3)})`);
        gh.addColorStop(0.5, `rgba(255,254,250,${Math.min(1, a * 0.96).toFixed(3)})`);
        gh.addColorStop(0.58, `rgba(${rgb},${(a * 0.46).toFixed(3)})`);
        gh.addColorStop(1, `rgba(${rgb},0)`);
        ctx.strokeStyle = gh; ctx.lineWidth = 0.95;
        ctx.beginPath(); ctx.moveTo(gx - rx, gy); ctx.lineTo(gx + rx, gy); ctx.stroke();

        const gv = ctx.createLinearGradient(gx, gy - ry, gx, gy + ry);
        gv.addColorStop(0, `rgba(${rgb},0)`);
        gv.addColorStop(0.42, `rgba(${rgb},${(a * 0.42).toFixed(3)})`);
        gv.addColorStop(0.5, `rgba(255,254,250,${Math.min(1, a * 0.92).toFixed(3)})`);
        gv.addColorStop(0.58, `rgba(${rgb},${(a * 0.42).toFixed(3)})`);
        gv.addColorStop(1, `rgba(${rgb},0)`);
        ctx.strokeStyle = gv; ctx.lineWidth = 0.85;
        ctx.beginPath(); ctx.moveTo(gx, gy - ry); ctx.lineTo(gx, gy + ry); ctx.stroke();

        if (diagScale && diagScale > 0) {
          const dr = Math.min(rx, ry) * diagScale;
          [Math.PI / 4, -Math.PI / 4].forEach(ang => {
            const dx = Math.cos(ang) * dr, dy = Math.sin(ang) * dr;
            const gd = ctx.createLinearGradient(gx - dx, gy - dy, gx + dx, gy + dy);
            gd.addColorStop(0, `rgba(${rgb},0)`);
            gd.addColorStop(0.5, `rgba(255,252,244,${(a * 0.52).toFixed(3)})`);
            gd.addColorStop(1, `rgba(${rgb},0)`);
            ctx.strokeStyle = gd; ctx.lineWidth = 0.65;
            ctx.beginPath(); ctx.moveTo(gx - dx, gy - dy); ctx.lineTo(gx + dx, gy + dy); ctx.stroke();
          });
        }
      };

      const bodies = [
        { code: '01', name: 'ASTRA', ver: '6.3', ra: 'α 06h 45m', sub: 'Sirius A · B Binary Plate', kind: 'astra' },
        { code: '02', name: 'SOL', ver: '6.2', ra: '5778 K · CORONA', sub: 'Helios · Eclipse Diamond Limb', kind: 'sol' },
        { code: '03', name: 'TERRA', ver: '6.1', ra: 'LEO 408 KM', sub: 'Cupola · Nocturnal Airglow', kind: 'terra' },
        { code: '04', name: 'LUNA', ver: '6', ra: 'T 29.53 D', sub: 'Terminator · Brass Ephemeris', kind: 'luna' }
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

        // Subtle darkroom tonal alternation across columns
        ctx.fillStyle = i % 2 === 0 ? 'rgba(3,6,15,0.42)' : 'rgba(8,14,28,0.16)';
        ctx.fillRect(c.x, c.y, c.w + 1, c.h + 1);

        // Hairline antique champagne-gold column dividers
        ctx.strokeStyle = 'rgba(226,198,144,0.14)'; ctx.lineWidth = 1;
        if (!mobile && i > 0) {
          ctx.beginPath();
          ctx.moveTo(Math.round(c.x) + 0.5, 0); ctx.lineTo(Math.round(c.x) + 0.5, H);
          ctx.stroke();
        } else if (mobile) {
          ctx.strokeRect(c.x + 0.5, c.y + 0.5, c.w - 1, c.h - 1);
        }

        ctx.globalAlpha = colP;

        const topBase = c.y + (mobile ? 22 : 44) + (c.y === 0 ? quadTopInset : 0);

        // Full-column unframed darkroom showcase stage (mirrors 01 LIQUID CHROME spatial presence)
        const artTop = mobile ? (i < 2 ? topBase + 14 : c.y + 56) : topBase + 18;
        const artBot = mobile ? (i < 2 ? c.y + c.h - 16 : c.y + c.h - 92) : H * 0.70;
        const artH = Math.max(130, artBot - artTop);
        const artMidY = artTop + artH * 0.5;

        if (b.kind === 'astra') {
          // 01 / ASTRA 6.3 — Palomar/Hubble Deep-Sky Plate: Sirius A & B Binary + Canis Major Survey
          ctx.save();

          // Diagonal smoky Milky Way dust veil (layered low-opacity darkroom washes)
          ctx.save();
          ctx.translate(cx, artMidY);
          ctx.rotate(-0.42);
          const mw1 = ctx.createRadialGradient(0, 0, 8, 0, 0, artH * 0.62);
          mw1.addColorStop(0, 'rgba(138,176,232,0.095)');
          mw1.addColorStop(0.45, 'rgba(92,126,184,0.042)');
          mw1.addColorStop(1, 'rgba(40,60,110,0)');
          ctx.scale(0.46, 1.12);
          ctx.fillStyle = mw1;
          ctx.beginPath(); ctx.arc(0, 0, artH * 0.62, 0, Math.PI * 2); ctx.fill();
          ctx.restore();

          // Precision curved RA/Dec astrometric graticule (0.6px hairline)
          ctx.strokeStyle = 'rgba(182,204,238,0.085)'; ctx.lineWidth = 0.6;
          for (let gRow = 0; gRow < 5; gRow++) {
            const gy = artTop + artH * (0.08 + gRow * 0.21);
            ctx.beginPath();
            ctx.moveTo(c.x, gy + 14);
            ctx.quadraticCurveTo(cx, gy - 16, c.x + c.w, gy + 14);
            ctx.stroke();
          }
          for (let gCol = 1; gCol <= 3; gCol++) {
            const gx = c.x + c.w * (gCol * 0.25);
            ctx.beginPath();
            ctx.moveTo(gx + (gCol - 2) * 18, artTop - 10);
            ctx.quadraticCurveTo(gx, artMidY, gx - (gCol - 2) * 18, artBot + 16);
            ctx.stroke();
          }
          // Fine declination degree ticks along left column edge
          ctx.strokeStyle = 'rgba(226,198,144,0.22)'; ctx.lineWidth = 0.65;
          for (let tk = 0; tk < 14; tk++) {
            const ty = artTop + (tk / 13) * artH;
            const len = tk % 4 === 0 ? 7 : 3.5;
            ctx.beginPath(); ctx.moveTo(c.x + 1, ty); ctx.lineTo(c.x + 1 + len, ty); ctx.stroke();
          }

          // Full-column Canis Major star coordinates
          const stars = [
            { x: 0.43, y: 0.26, r: mobile ? 2.8 : 3.4, name: 'α Sirius A', hero: true },
            { x: 0.19, y: 0.35, r: 1.8, name: 'β Mirzam' },
            { x: 0.66, y: 0.17, r: 1.4, name: 'γ' },
            { x: 0.56, y: 0.45, r: 1.5, name: 'ο²' },
            { x: 0.53, y: 0.67, r: 2.1, name: 'δ Wezen' },
            { x: 0.34, y: 0.81, r: 2.4, name: 'ε Adhara', subHero: true },
            { x: 0.18, y: 0.88, r: 1.4, name: 'ζ' },
            { x: 0.79, y: 0.78, r: 1.7, name: 'η Aludra' }
          ];
          const pts = stars.map(s => ({
            ...s,
            px: c.x + c.w * s.x,
            py: artTop + artH * s.y
          }));

          // Delicate 0.65px antique champagne-gold astrometric links
          const edges = [[0, 1], [0, 2], [0, 3], [3, 4], [4, 5], [5, 6], [4, 7]];
          ctx.strokeStyle = 'rgba(226,198,144,0.26)'; ctx.lineWidth = 0.65;
          ctx.beginPath();
          edges.forEach(([aIdx, bIdx]) => {
            ctx.moveTo(pts[aIdx].px, pts[aIdx].py);
            ctx.lineTo(pts[bIdx].px, pts[bIdx].py);
          });
          ctx.stroke();

          // Restrained pearl astrometric light-pulse gliding along spine
          const spine = [1, 0, 3, 4, 5, 6];
          const sigPos = (tSec * 0.52) % (spine.length - 1);
          const segIdx = Math.floor(sigPos);
          const segF = sigPos - segIdx;
          const pA = pts[spine[segIdx]], pB = pts[spine[segIdx + 1]];
          const sigX = lerp(pA.px, pB.px, segF), sigY = lerp(pA.py, pB.py, segF);
          const tailF = Math.max(0, segF - 0.28);
          const tailX = lerp(pA.px, pB.px, tailF), tailY = lerp(pA.py, pB.py, tailF);
          const sg = ctx.createLinearGradient(tailX, tailY, sigX, sigY);
          sg.addColorStop(0, 'rgba(226,198,144,0)');
          sg.addColorStop(1, 'rgba(255,248,232,0.72)');
          ctx.strokeStyle = sg; ctx.lineWidth = 1.1;
          ctx.beginPath(); ctx.moveTo(tailX, tailY); ctx.lineTo(sigX, sigY); ctx.stroke();

          // Sirius A brass observatory Vernier reticle (double hairline ring)
          const s0 = pts[0];
          const retR = mobile ? 20 : 32;
          ctx.strokeStyle = 'rgba(226,198,144,0.22)'; ctx.lineWidth = 0.65;
          ctx.beginPath(); ctx.arc(s0.px, s0.py, retR, 0, Math.PI * 2); ctx.stroke();
          ctx.strokeStyle = 'rgba(226,198,144,0.12)'; ctx.lineWidth = 0.55;
          ctx.setLineDash([2, 4]);
          ctx.beginPath(); ctx.arc(s0.px, s0.py, retR * 1.48, 0, Math.PI * 2); ctx.stroke();
          ctx.setLineDash([]);
          ctx.strokeStyle = 'rgba(226,198,144,0.46)'; ctx.lineWidth = 0.7;
          for (let tk = 0; tk < 4; tk++) {
            const ta = tSec * 0.12 + (tk * Math.PI) / 2;
            ctx.beginPath();
            ctx.moveTo(s0.px + Math.cos(ta) * (retR - 3), s0.py + Math.sin(ta) * (retR - 3));
            ctx.lineTo(s0.px + Math.cos(ta) * (retR + 5), s0.py + Math.sin(ta) * (retR + 5));
            ctx.stroke();
          }

          // Render stars via photographic diffraction optics
          pts.forEach((pt, idx) => {
            const distToSig = Math.hypot(pt.px - sigX, pt.py - sigY);
            const boost = Math.max(0, 1 - distToSig / 46) * 0.24;
            const tw = 0.88 + 0.12 * Math.sin(tSec * 1.7 + idx * 1.4) + boost;

            if (pt.hero) {
              const rx = (mobile ? 38 : 66) * tw;
              const ry = (mobile ? 38 : 66) * tw;
              drawStarGlint(pt.px, pt.py, rx, ry, '172,212,255', 0.94, 0.34);

              // Authentic White-Dwarf Companion: Sirius B ("The Pup")
              const bx = pt.px + (mobile ? 13 : 20);
              const by = pt.py + (mobile ? 11 : 16);
              drawStarGlint(bx, by, mobile ? 8 : 13, mobile ? 8 : 13, '228,238,255', 0.72, 0);
              if (!mobile) {
                ctx.fillStyle = 'rgba(186,208,238,0.52)';
                ctx.font = `italic 400 10px ${serifFont}`;
                ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
                ctx.fillText('B', bx + 7, by + 1);
              }
            } else if (pt.subHero) {
              const rx = (mobile ? 18 : 28) * tw;
              drawStarGlint(pt.px, pt.py, rx, rx, '226,206,168', 0.76, 0.24);
            } else {
              const hr = pt.r * 3.8;
              const hg = ctx.createRadialGradient(pt.px, pt.py, 0.4, pt.px, pt.py, hr);
              hg.addColorStop(0, `rgba(255,253,248,${Math.min(1, 0.92 * tw).toFixed(3)})`);
              hg.addColorStop(0.35, `rgba(198,220,248,${(0.28 * tw).toFixed(3)})`);
              hg.addColorStop(1, 'rgba(160,195,245,0)');
              ctx.fillStyle = hg;
              ctx.beginPath(); ctx.arc(pt.px, pt.py, hr, 0, Math.PI * 2); ctx.fill();
              ctx.fillStyle = '#ffffff';
              ctx.beginPath(); ctx.arc(pt.px, pt.py, pt.r * 0.72, 0, Math.PI * 2); ctx.fill();
            }

            if (!mobile && pt.name.length > 2) {
              ctx.fillStyle = pt.hero ? 'rgba(240,228,204,0.82)' : 'rgba(196,210,234,0.52)';
              ctx.font = `italic 400 ${pt.hero ? 12 : 10.5}px ${serifFont}`;
              ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
              ctx.fillText(pt.name, pt.px + (pt.hero ? 16 : 8), pt.py - (pt.hero ? 12 : 4));
            }
          });
          ctx.restore();

        } else if (b.kind === 'sol') {
          // 02 / SOL 6.2 — Total Solar Eclipse Diamond Ring & SDO 304Å Obsidian Corona
          ctx.save();
          const sunR = mobile ? c.w * 0.78 : c.w * 0.88;
          const sx = c.x + c.w * 0.92;
          const sy = artTop + artH * 0.36;

          // Deep atmospheric corona envelope (dark-amber to muted bronze, zero bright yellow glare)
          const corona = ctx.createRadialGradient(sx, sy, sunR * 0.94, sx, sy, sunR * 1.72);
          corona.addColorStop(0, 'rgba(232,162,92,0.34)');
          corona.addColorStop(0.18, 'rgba(198,108,48,0.16)');
          corona.addColorStop(0.52, 'rgba(116,52,24,0.055)');
          corona.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = corona;
          ctx.beginPath(); ctx.arc(sx, sy, sunR * 1.72, 0, Math.PI * 2); ctx.fill();

          // 26 silk magnetic helmet-streamer coronal plumes sweeping outward from eclipsed limb
          for (let r = 0; r < 26; r++) {
            const frac = r / 25;
            const ang = Math.PI * 0.56 + frac * (Math.PI * 0.92);
            const sway = Math.sin(tSec * 0.45 + r * 0.65) * 0.025;
            const lenMul = 1.24 + 0.36 * Math.pow(Math.sin(frac * Math.PI), 1.4) + (r % 3) * 0.06;
            const x1 = sx + Math.cos(ang) * sunR * 0.99;
            const y1 = sy + Math.sin(ang) * sunR * 0.99;
            const midR = sunR * (1 + (lenMul - 1) * 0.52);
            const cpx = sx + Math.cos(ang + sway * 1.8 + (frac - 0.5) * 0.08) * midR;
            const cpy = sy + Math.sin(ang + sway * 1.8 + (frac - 0.5) * 0.08) * midR;
            const x2 = sx + Math.cos(ang + sway) * sunR * lenMul;
            const y2 = sy + Math.sin(ang + sway) * sunR * lenMul;

            const rg = ctx.createLinearGradient(x1, y1, x2, y2);
            const baseA = (0.09 + 0.14 * Math.sin(frac * Math.PI)) * (0.85 + 0.15 * Math.sin(tSec * 0.9 + r));
            rg.addColorStop(0, `rgba(244,202,146,${baseA.toFixed(3)})`);
            rg.addColorStop(0.45, `rgba(206,124,64,${(baseA * 0.42).toFixed(3)})`);
            rg.addColorStop(1, 'rgba(160,80,36,0)');
            ctx.strokeStyle = rg;
            ctx.lineWidth = r % 4 === 0 ? 1.15 : 0.65;
            ctx.beginPath();
            ctx.moveTo(x1, y1);
            ctx.quadraticCurveTo(cpx, cpy, x2, y2);
            ctx.stroke();
          }

          // 3 gossamer multi-strand magnetic prominence filaments (delicate translucent plasma ribbons)
          const proms = [
            { a1: 2.34, a2: 2.66, h: 0.21, a: 0.42 },
            { a1: 2.86, a2: 3.16, h: 0.16, a: 0.34 },
            { a1: 1.98, a2: 2.22, h: 0.13, a: 0.28 }
          ];
          proms.forEach((pr, pi) => {
            const breathe = 1 + 0.05 * Math.sin(tSec * 0.95 + pi * 1.8);
            for (let st = -1; st <= 1; st++) {
              const x1 = sx + Math.cos(pr.a1 + st * 0.014) * sunR * 0.995;
              const y1 = sy + Math.sin(pr.a1 + st * 0.014) * sunR * 0.995;
              const x2 = sx + Math.cos(pr.a2 - st * 0.014) * sunR * 0.995;
              const y2 = sy + Math.sin(pr.a2 - st * 0.014) * sunR * 0.995;
              const apexR = sunR * (1 + pr.h * breathe * (1 + st * 0.08));
              const cx1 = sx + Math.cos(pr.a1 + 0.05) * apexR;
              const cy1 = sy + Math.sin(pr.a1 + 0.05) * apexR;
              const cx2 = sx + Math.cos(pr.a2 - 0.05) * apexR;
              const cy2 = sy + Math.sin(pr.a2 - 0.05) * apexR;
              ctx.strokeStyle = st === 0
                ? `rgba(255,214,158,${pr.a.toFixed(3)})`
                : `rgba(214,104,54,${(pr.a * 0.48).toFixed(3)})`;
              ctx.lineWidth = st === 0 ? 1.05 : 0.65;
              ctx.beginPath();
              ctx.moveTo(x1, y1);
              ctx.bezierCurveTo(cx1, cy1, cx2, cy2, x2, y2);
              ctx.stroke();
            }
          });

          // Eclipsed obsidian-amber solar disc (volcanic dark core, subtle ember rim interior)
          const discG = ctx.createRadialGradient(sx + sunR * 0.12, sy - sunR * 0.08, sunR * 0.15, sx, sy, sunR);
          discG.addColorStop(0, '#040306');
          discG.addColorStop(0.76, '#070508');
          discG.addColorStop(0.92, '#1b0b07');
          discG.addColorStop(0.985, '#6e2e14');
          discG.addColorStop(1, '#f4c686');
          ctx.fillStyle = discG;
          ctx.beginPath(); ctx.arc(sx, sy, sunR, 0, Math.PI * 2); ctx.fill();

          // Incandescent razor chromospheric rim along exposed eclipse arc
          const rimG = ctx.createLinearGradient(sx - sunR, sy - sunR * 0.5, sx, sy + sunR);
          rimG.addColorStop(0, 'rgba(255,244,218,0.92)');
          rimG.addColorStop(0.45, 'rgba(246,192,126,0.72)');
          rimG.addColorStop(1, 'rgba(186,92,42,0.22)');
          ctx.strokeStyle = rimG; ctx.lineWidth = 1.2;
          ctx.beginPath(); ctx.arc(sx, sy, sunR, Math.PI * 0.55, Math.PI * 1.42); ctx.stroke();

          // Baily's Bead / Diamond Ring photographic flare at upper-left tangent
          const beadAng = Math.PI * 1.18;
          const bx = sx + Math.cos(beadAng) * sunR;
          const by = sy + Math.sin(beadAng) * sunR;
          const bPulse = 0.86 + 0.14 * Math.sin(tSec * 1.15);
          drawStarGlint(bx, by, (mobile ? 44 : 74) * bPulse, (mobile ? 26 : 44) * bPulse, '255,216,154', 0.96, 0.36);

          // Subtle solar latitude arc ticks outside the corona
          ctx.strokeStyle = 'rgba(226,198,144,0.16)'; ctx.lineWidth = 0.6;
          ctx.beginPath(); ctx.arc(sx, sy, sunR * 1.14, Math.PI * 0.72, Math.PI * 1.32); ctx.stroke();
          ctx.restore();

        } else if (b.kind === 'terra') {
          // 03 / TERRA 6.1 — ISS Cupola Nocturnal Long-Exposure Horizon (Zero radar cone / wave hill)
          ctx.save();
          const earthR = mobile ? c.w * 1.68 : c.w * 2.18;
          const ex = cx;
          const limbApexY = artTop + artH * 0.58;
          const ey = limbApexY + earthR;

          // Subtle nocturnal orbital star-trail exposure arc in the dark sky above the limb
          const trailR = earthR + (mobile ? 76 : 138);
          ctx.strokeStyle = 'rgba(216,230,248,0.14)'; ctx.lineWidth = 0.65;
          ctx.beginPath();
          ctx.arc(ex, ey, trailR, Math.PI * 1.38, Math.PI * 1.62);
          ctx.stroke();

          // Gliding ISS pinpoint with whisper-thin silver wake along the orbital arc
          const satFrac = (tSec * 0.085) % 1;
          const satAng = lerp(Math.PI * 1.39, Math.PI * 1.61, satFrac);
          const wakeAng = Math.max(Math.PI * 1.39, satAng - 0.045);
          const sx1 = ex + Math.cos(wakeAng) * trailR, sy1 = ey + Math.sin(wakeAng) * trailR;
          const sx2 = ex + Math.cos(satAng) * trailR, sy2 = ey + Math.sin(satAng) * trailR;
          const wg = ctx.createLinearGradient(sx1, sy1, sx2, sy2);
          wg.addColorStop(0, 'rgba(235,244,255,0)');
          wg.addColorStop(1, 'rgba(255,250,238,0.78)');
          ctx.strokeStyle = wg; ctx.lineWidth = 1.05;
          ctx.beginPath(); ctx.arc(ex, ey, trailR, wakeAng, satAng); ctx.stroke();
          drawStarGlint(sx2, sy2, mobile ? 8 : 13, mobile ? 5 : 8, '218,236,255', 0.78, 0);

          // Restrained vertical magnetic aurora curtain rays strictly tethered to the horizon
          const rayCount = mobile ? 14 : 20;
          for (let r = 0; r < rayCount; r++) {
            const rf = (r + 0.5) / rayCount;
            const ax = c.x + rf * c.w;
            const dx = ax - ex;
            const limbY = ey - Math.sqrt(Math.max(1, earthR * earthR - dx * dx));
            const env = Math.pow(Math.sin(rf * Math.PI), 1.3);
            const drift = 0.55 + 0.45 * Math.sin(tSec * 0.65 + r * 0.9);
            const rayH = (mobile ? 38 : 74) * (0.45 + 0.55 * env) * (0.75 + 0.25 * drift);
            const rg = ctx.createLinearGradient(ax, limbY - rayH, ax, limbY);
            const aMid = 0.16 * env * drift;
            rg.addColorStop(0, 'rgba(84,186,198,0)');
            rg.addColorStop(0.52, `rgba(96,216,204,${aMid.toFixed(3)})`);
            rg.addColorStop(0.88, `rgba(164,234,240,${(aMid * 1.45).toFixed(3)})`);
            rg.addColorStop(1, 'rgba(148,226,232,0)');
            ctx.strokeStyle = rg;
            ctx.lineWidth = mobile ? 3.2 : 5.5;
            ctx.beginPath();
            ctx.moveTo(ax, limbY - rayH);
            ctx.lineTo(ax, limbY - 2);
            ctx.stroke();
          }

          // Photographic atmospheric airglow halo strictly above the Earth curvature
          const atmR = earthR + (mobile ? 32 : 56);
          const atm = ctx.createRadialGradient(ex, ey, earthR, ex, ey, atmR);
          atm.addColorStop(0, 'rgba(226,246,255,0.82)');
          atm.addColorStop(0.16, 'rgba(98,178,244,0.36)');
          atm.addColorStop(0.46, 'rgba(38,88,174,0.12)');
          atm.addColorStop(1, 'rgba(10,24,62,0)');
          ctx.fillStyle = atm;
          ctx.beginPath();
          ctx.arc(ex, ey, atmR, Math.PI * 1.25, Math.PI * 1.75);
          ctx.arc(ex, ey, earthR, Math.PI * 1.75, Math.PI * 1.25, true);
          ctx.closePath();
          ctx.fill();

          // Pitch-black nocturnal Earth silhouette with micro warm-gold city-light dust clusters
          ctx.save();
          ctx.beginPath(); ctx.arc(ex, ey, earthR, 0, Math.PI * 2); ctx.clip();
          const ng = ctx.createLinearGradient(0, limbApexY, 0, artBot + 30);
          ng.addColorStop(0, 'rgba(4,9,22,0.96)');
          ng.addColorStop(0.55, 'rgba(2,5,13,0.90)');
          ng.addColorStop(1, 'rgba(2,4,10,0)');
          ctx.fillStyle = ng;
          ctx.fillRect(c.x, limbApexY - 4, c.w, artBot - limbApexY + 40);

          // Microscopic coastal/continental city-light pinpoints (fine warm-gold dust)
          const clusters = [
            [0.22, 0.66], [0.24, 0.68], [0.25, 0.67], [0.27, 0.69], [0.21, 0.70], [0.29, 0.71],
            [0.46, 0.62], [0.49, 0.64], [0.51, 0.63], [0.53, 0.65], [0.55, 0.64], [0.50, 0.67], [0.57, 0.66], [0.48, 0.69],
            [0.68, 0.68], [0.71, 0.69], [0.73, 0.71], [0.75, 0.70], [0.78, 0.72], [0.70, 0.73],
            [0.35, 0.75], [0.38, 0.76], [0.41, 0.74], [0.60, 0.76], [0.63, 0.77], [0.83, 0.75]
          ];
          clusters.forEach(([fx, fy], ci) => {
            const px = c.x + c.w * fx;
            const py = artTop + artH * fy;
            const twk = 0.58 + 0.42 * Math.sin(tSec * 1.4 + ci * 1.7);
            const rad = ci % 4 === 0 ? 1.15 : 0.72;
            ctx.fillStyle = `rgba(248,210,142,${(0.58 * twk).toFixed(3)})`;
            ctx.beginPath(); ctx.arc(px, py, rad, 0, Math.PI * 2); ctx.fill();
          });
          ctx.restore();

          // Subtle ISS orbital-dawn amber-gold refraction kiss on far-left horizon
          const dawnX = c.x + c.w * 0.16;
          const dawnY = ey - Math.sqrt(Math.max(1, earthR * earthR - (dawnX - ex) * (dawnX - ex)));
          const dawnG = ctx.createRadialGradient(dawnX, dawnY, 1, dawnX, dawnY, mobile ? 42 : 72);
          dawnG.addColorStop(0, 'rgba(255,204,142,0.34)');
          dawnG.addColorStop(0.45, 'rgba(218,128,82,0.12)');
          dawnG.addColorStop(1, 'rgba(180,88,62,0)');
          ctx.fillStyle = dawnG;
          ctx.beginPath(); ctx.arc(dawnX, dawnY, mobile ? 42 : 72, 0, Math.PI * 2); ctx.fill();

          // Razor-crisp ice-platinum airglow limb highlight
          ctx.strokeStyle = 'rgba(228,248,255,0.88)'; ctx.lineWidth = 1.1;
          ctx.beginPath(); ctx.arc(ex, ey, earthR, Math.PI * 1.32, Math.PI * 1.68); ctx.stroke();

          // Subtle upper-horizon orbital altitude arc (408 km)
          ctx.strokeStyle = 'rgba(186,216,246,0.12)'; ctx.lineWidth = 0.6;
          ctx.beginPath(); ctx.arc(ex, ey, earthR + (mobile ? 12 : 20), Math.PI * 1.36, Math.PI * 1.64); ctx.stroke();
          ctx.restore();

        } else if (b.kind === 'luna') {
          // 04 / LUNA 6 — Apollo Hasselblad Darkroom Terminator Portrait + Haute-Horlogerie Brass Ephemeris
          ctx.save();
          const moonR = mobile ? c.w * 0.36 : Math.min(c.w * 0.38, artH * 0.31);
          const mx = cx - (mobile ? 10 : 14);
          const my = artTop + artH * 0.46;

          // Subtle darkroom lunar limb aureole
          const aureole = ctx.createRadialGradient(mx + moonR * 0.35, my - moonR * 0.15, moonR * 0.75, mx, my, moonR * 1.55);
          aureole.addColorStop(0, 'rgba(232,226,212,0.12)');
          aureole.addColorStop(0.45, 'rgba(176,192,222,0.045)');
          aureole.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = aureole;
          ctx.beginPath(); ctx.arc(mx, my, moonR * 1.55, 0, Math.PI * 2); ctx.fill();

          // Dark side of the Moon (melts into obsidian with whisper-thin earthshine rim)
          const darkG = ctx.createRadialGradient(mx - moonR * 0.35, my + moonR * 0.2, moonR * 0.1, mx, my, moonR);
          darkG.addColorStop(0, '#070b16');
          darkG.addColorStop(0.84, '#050811');
          darkG.addColorStop(1, '#121a2d');
          ctx.fillStyle = darkG;
          ctx.beginPath(); ctx.arc(mx, my, moonR, 0, Math.PI * 2); ctx.fill();

          // Illuminated crescent-to-gibbous terminator sculpted with lunar maria & raking crater relief
          const phaseBreath = 0.34 + 0.04 * Math.sin(tSec * 0.42);
          ctx.save();
          ctx.beginPath(); ctx.arc(mx, my, moonR, 0, Math.PI * 2); ctx.clip();

          // Build terminator clipping path (lit right hemisphere minus elliptical shadow)
          ctx.save();
          ctx.beginPath();
          ctx.arc(mx, my, moonR, -Math.PI / 2, Math.PI / 2, false);
          const termRx = Math.abs(1 - 2 * phaseBreath) * moonR;
          ctx.ellipse(mx, my, termRx, moonR, 0, Math.PI / 2, -Math.PI / 2, phaseBreath < 0.5);
          ctx.closePath();
          ctx.clip();

          // Cool ivory-silver photosphere gradient (bright sunlit limb falling off steeply toward terminator)
          const litG = ctx.createRadialGradient(mx + moonR * 0.55, my - moonR * 0.22, moonR * 0.08, mx + moonR * 0.1, my, moonR * 1.15);
          litG.addColorStop(0, '#f4efe2');
          litG.addColorStop(0.45, '#d8d2c4');
          litG.addColorStop(0.78, '#8a8c94');
          litG.addColorStop(1, '#1e222e');
          ctx.fillStyle = litG;
          ctx.fillRect(mx - moonR, my - moonR, moonR * 2, moonR * 2);

          // Layered low-opacity lunar maria basalt basins (organic overlapping washes)
          const maria = [
            [0.34, -0.34, 0.34, 0.26], [0.46, -0.10, 0.30, 0.24], [0.22, -0.12, 0.28, 0.22],
            [0.54, 0.16, 0.26, 0.22], [0.32, 0.26, 0.32, 0.20], [0.64, -0.30, 0.22, 0.18],
            [0.44, 0.44, 0.24, 0.16], [0.16, -0.44, 0.22, 0.18]
          ];
          maria.forEach(([ox, oy, rxF, ryF], mi) => {
            const cxM = mx + ox * moonR, cyM = my + oy * moonR;
            const rM = Math.max(rxF, ryF) * moonR;
            const mg = ctx.createRadialGradient(cxM, cyM, rM * 0.08, cxM, cyM, rM);
            mg.addColorStop(0, mi % 2 === 0 ? 'rgba(38,44,58,0.34)' : 'rgba(52,56,70,0.24)');
            mg.addColorStop(0.65, 'rgba(38,44,58,0.12)');
            mg.addColorStop(1, 'rgba(38,44,58,0)');
            ctx.fillStyle = mg;
            ctx.beginPath(); ctx.arc(cxM, cyM, rM, 0, Math.PI * 2); ctx.fill();
          });

          // Silver-gelatin highland regolith & whisper-fine raking crater rims (zero polka-dot fills)
          const reliefs = [
            [0.30, -0.52, 0.052], [0.38, -0.30, 0.064], [0.33, -0.06, 0.044], [0.42, 0.14, 0.072],
            [0.36, 0.36, 0.056], [0.29, 0.54, 0.042], [0.54, -0.40, 0.038], [0.60, -0.14, 0.046],
            [0.58, 0.24, 0.050], [0.48, 0.48, 0.036], [0.70, 0.04, 0.032], [0.46, -0.18, 0.034]
          ];
          reliefs.forEach(([ox, oy, rf]) => {
            const crX = mx + ox * moonR, crY = my + oy * moonR, crR = rf * moonR;
            // Soft feathered basin depression (gradient, never flat solid circle)
            const cg = ctx.createRadialGradient(crX - crR * 0.25, crY, crR * 0.1, crX, crY, crR * 1.15);
            cg.addColorStop(0, 'rgba(24,28,38,0.20)');
            cg.addColorStop(0.65, 'rgba(24,28,38,0.06)');
            cg.addColorStop(1, 'rgba(24,28,38,0)');
            ctx.fillStyle = cg;
            ctx.beginPath(); ctx.arc(crX, crY, crR * 1.15, 0, Math.PI * 2); ctx.fill();
            // Razor-fine sunlit eastern rim highlight + faint opposite shadow arc
            ctx.strokeStyle = 'rgba(255,252,244,0.34)'; ctx.lineWidth = 0.55;
            ctx.beginPath(); ctx.arc(crX, crY, crR * 0.86, Math.PI * 0.65, Math.PI * 1.35); ctx.stroke();
            ctx.strokeStyle = 'rgba(18,22,34,0.22)'; ctx.lineWidth = 0.55;
            ctx.beginPath(); ctx.arc(crX, crY, crR * 0.86, -Math.PI * 0.35, Math.PI * 0.35); ctx.stroke();
          });
          // Delicate Tycho southern ray-system micro-glint
          const tyX = mx + moonR * 0.42, tyY = my + moonR * 0.56;
          const tyG = ctx.createRadialGradient(tyX, tyY, 0.5, tyX, tyY, moonR * 0.22);
          tyG.addColorStop(0, 'rgba(255,252,244,0.32)');
          tyG.addColorStop(0.35, 'rgba(236,232,222,0.09)');
          tyG.addColorStop(1, 'rgba(236,232,222,0)');
          ctx.fillStyle = tyG;
          ctx.beginPath(); ctx.arc(tyX, tyY, moonR * 0.22, 0, Math.PI * 2); ctx.fill();
          ctx.restore();

          // Soft terminator atmospheric penumbra feather so the shadow boundary feels photographic
          const termX = mx + (phaseBreath < 0.5 ? termRx : -termRx);
          const penG = ctx.createLinearGradient(termX - moonR * 0.14, my, termX + moonR * 0.16, my);
          penG.addColorStop(0, 'rgba(5,8,17,0.88)');
          penG.addColorStop(0.55, 'rgba(5,8,17,0.34)');
          penG.addColorStop(1, 'rgba(5,8,17,0)');
          ctx.fillStyle = penG;
          ctx.fillRect(mx - moonR, my - moonR, moonR * 2, moonR * 2);
          ctx.restore();

          // Crisp sunlit crescent rim + whisper earthshine outline
          ctx.strokeStyle = 'rgba(182,202,232,0.16)'; ctx.lineWidth = 0.65;
          ctx.beginPath(); ctx.arc(mx, my, moonR, 0, Math.PI * 2); ctx.stroke();
          ctx.strokeStyle = 'rgba(250,244,228,0.62)'; ctx.lineWidth = 0.95;
          ctx.beginPath(); ctx.arc(mx, my, moonR, -Math.PI * 0.46, Math.PI * 0.46); ctx.stroke();

          // Precision Haute-Horlogerie Brass Ephemeris Vernier along right margin (29.53 D)
          const ruleX = c.x + c.w - (mobile ? 18 : 28);
          const ruleTop = artTop + artH * 0.10;
          const ruleBot = artTop + artH * 0.86;
          const ruleH = ruleBot - ruleTop;

          ctx.strokeStyle = 'rgba(226,198,144,0.26)'; ctx.lineWidth = 0.65;
          ctx.beginPath(); ctx.moveTo(ruleX, ruleTop); ctx.lineTo(ruleX, ruleBot); ctx.stroke();

          for (let d = 0; d <= 28; d++) {
            const dy = ruleTop + (d / 28) * ruleH;
            const isQuarter = d % 7 === 0;
            const tLen = isQuarter ? 8 : 3.5;
            ctx.strokeStyle = isQuarter ? 'rgba(226,198,144,0.56)' : 'rgba(226,198,144,0.22)';
            ctx.lineWidth = isQuarter ? 0.85 : 0.55;
            ctx.beginPath(); ctx.moveTo(ruleX - tLen, dy); ctx.lineTo(ruleX, dy); ctx.stroke();
          }

          // Gliding synodic Vernier index pointer
          const idxF = 0.5 - 0.5 * Math.cos(tSec * 0.42);
          const idxY = ruleTop + (0.18 + 0.64 * idxF) * ruleH;
          ctx.strokeStyle = 'rgba(246,222,172,0.72)'; ctx.lineWidth = 0.75;
          ctx.beginPath(); ctx.moveTo(ruleX - 13, idxY); ctx.lineTo(ruleX + 3, idxY); ctx.stroke();
          ctx.fillStyle = '#fff9ec';
          ctx.beginPath(); ctx.arc(ruleX, idxY, 1.8, 0, Math.PI * 2); ctx.fill();
          ctx.restore();
        }

        // Top metadata row (uniform crisp champagne-gold over obsidian darkroom)
        if (!mobile || i < 2) {
          ctx.fillStyle = 'rgba(232,204,152,0.82)';
          ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
          ctx.font = `600 ${mobile ? 10 : 11.5}px ${uiFont}`;
          ctx.fillText(`${b.code} / ${b.ra}`, padX, topBase);

          ctx.fillStyle = 'rgba(208,222,246,0.48)';
          ctx.textAlign = 'right';
          ctx.font = `500 ${mobile ? 9.5 : 10.5}px ${uiFont}`;
          ctx.fillText(`v${b.ver}`, rightX, topBase);
        }

        // Lower editorial title block — clean hairline rule + Garamond serif + italic subtitle
        if (!mobile || i >= 2) {
          const nameY = mobile ? c.y + c.h - 68 : H * 0.77;

          ctx.strokeStyle = 'rgba(226,198,144,0.38)'; ctx.lineWidth = 0.85;
          ctx.beginPath();
          ctx.moveTo(cx - 16, nameY - (mobile ? 22 : 34));
          ctx.lineTo(cx + 16, nameY - (mobile ? 22 : 34));
          ctx.stroke();

          ctx.fillStyle = 'rgba(244,239,228,0.95)';
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.font = `500 ${mobile ? 20 : clamp(c.w * 0.12, 28, 44)}px ${serifFont}`;
          ctx.fillText(b.name + (b.kind === 'luna' ? ' 6' : ` ${b.ver}`), cx, nameY);

          ctx.fillStyle = 'rgba(226,198,144,0.70)';
          ctx.font = `italic 400 ${mobile ? 10.5 : 14}px ${serifFont}`;
          ctx.fillText(b.sub, cx, nameY + (mobile ? 18 : 28));
        }

        ctx.restore();
      }
    } else if (world === 'holo') {
      const g = ctx.createLinearGradient(0, 0, W, H);
      g.addColorStop(0, '#120826'); g.addColorStop(0.5, '#211042'); g.addColorStop(1, '#0d071e');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);

      // Flowing iridescent prism aurora orbs
      const orbs = [
        { x: W * (0.32 + 0.12 * Math.sin(tSec * 1.4)), y: H * 0.38, r: Math.min(W, H) * 0.42, c: 'rgba(255,122,217,0.28)' },
        { x: W * (0.68 + 0.10 * Math.cos(tSec * 1.2)), y: H * 0.56, r: Math.min(W, H) * 0.44, c: 'rgba(125,255,208,0.24)' },
        { x: W * 0.5, y: H * (0.45 + 0.12 * Math.sin(tSec * 1.7)), r: Math.min(W, H) * 0.38, c: 'rgba(140,165,255,0.26)' },
        { x: W * (0.45 + 0.15 * Math.cos(tSec)), y: H * 0.30, r: Math.min(W, H) * 0.30, c: 'rgba(255,233,138,0.18)' }
      ];
      orbs.forEach(o => {
        const og = ctx.createRadialGradient(o.x, o.y, 10, o.x, o.y, o.r);
        og.addColorStop(0, o.c); og.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = og;
        ctx.fillRect(0, 0, W, H);
      });

      // Floating translucent crystal prism shards
      parts.forEach(sh => {
        sh.x += sh.vx; sh.y += sh.vy; sh.rot += sh.vrot;
        if (sh.y < -40) sh.y = H + 40;
        ctx.save();
        ctx.translate(sh.x, sh.y);
        ctx.rotate(sh.rot);
        ctx.beginPath();
        ctx.moveTo(0, -sh.size * 0.6);
        ctx.lineTo(sh.size * 0.48, sh.size * 0.35);
        ctx.lineTo(-sh.size * 0.42, sh.size * 0.45);
        ctx.closePath();
        ctx.fillStyle = `hsla(${(sh.hue + tSec * 60) % 360}, 90%, 78%, 0.13)`;
        ctx.strokeStyle = `hsla(${(sh.hue + tSec * 60) % 360}, 95%, 86%, 0.45)`;
        ctx.lineWidth = 1;
        ctx.fill(); ctx.stroke();
        ctx.restore();
      });

      // Diagonal rainbow prism beam sweep
      const bx = lerp(-W * 0.3, W * 1.3, clamp(tSec / 1.2, 0, 1));
      ctx.save();
      ctx.translate(bx, H * 0.5);
      ctx.rotate(-0.32);
      const bg = ctx.createLinearGradient(-130, 0, 130, 0);
      bg.addColorStop(0, 'rgba(255,122,217,0)');
      bg.addColorStop(0.28, 'rgba(255,122,217,0.16)');
      bg.addColorStop(0.5, 'rgba(255,233,138,0.22)');
      bg.addColorStop(0.72, 'rgba(125,255,208,0.16)');
      bg.addColorStop(1, 'rgba(125,255,208,0)');
      ctx.fillStyle = bg;
      ctx.fillRect(-130, -H, 260, H * 2);
      ctx.restore();
    } else if (world === 'cyber') {
      const g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#050812'); g.addColorStop(0.58, '#0c1424'); g.addColorStop(1, '#13091f');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);

      // Advancing 3D neon perspective floor grid
      const horY = H * 0.62;
      ctx.save();
      ctx.strokeStyle = 'rgba(0,229,255,0.24)';
      ctx.lineWidth = 1;
      for (let i = -10; i <= 10; i++) {
        ctx.beginPath();
        ctx.moveTo(W * 0.5 + i * 24, horY);
        ctx.lineTo(W * 0.5 + i * 165, H + 40);
        ctx.stroke();
      }
      const gridPhase = (tSec * 2.2) % 1;
      for (let r = 0; r < 10; r++) {
        const frac = (r + gridPhase) / 10;
        const y = horY + Math.pow(frac, 2.0) * (H - horY + 20);
        ctx.strokeStyle = `rgba(255,46,136,${0.12 + frac * 0.34})`;
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
      }
      ctx.restore();

      // Cascading cyan & magenta cyber star-rain (fast zero-gradient strokes)
      ctx.lineWidth = 1.6;
      for (let i = 0; i < parts.length; i++) {
        const dr = parts[i];
        dr.y += dr.vy;
        if (dr.y - dr.len > H) dr.y = -20;
        ctx.strokeStyle = dr.pink ? `rgba(255,46,136,${dr.a * 0.55})` : `rgba(0,229,255,${dr.a * 0.55})`;
        ctx.beginPath(); ctx.moveTo(dr.x, dr.y - dr.len); ctx.lineTo(dr.x, dr.y); ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(dr.x - 1, dr.y - 3, 2, 4);
      }

      // Live signal oscilloscope waveform bars at top & bottom
      ctx.strokeStyle = 'rgba(0,229,255,0.38)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      for (let x = 40; x < W - 40; x += 12) {
        const amp = Math.sin(x * 0.04 + tSec * 14) * Math.cos(x * 0.013 - tSec * 6) * 10;
        if (x === 40) ctx.moveTo(x, 42 + amp); else ctx.lineTo(x, 42 + amp);
      }
      ctx.stroke();

      // HUD corner brackets
      const m = Math.min(44, W * 0.05), L = 24;
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#00e5ff';
      ctx.beginPath();
      ctx.moveTo(m, m + L); ctx.lineTo(m, m); ctx.lineTo(m + L, m);
      ctx.moveTo(W - m - L, H - m); ctx.lineTo(W - m, H - m); ctx.lineTo(W - m, H - m - L);
      ctx.stroke();
      ctx.strokeStyle = '#ff2e88';
      ctx.beginPath();
      ctx.moveTo(W - m - L, m); ctx.lineTo(W - m, m); ctx.lineTo(W - m, m + L);
      ctx.moveTo(m, H - m - L); ctx.lineTo(m, H - m); ctx.lineTo(m + L, H - m);
      ctx.stroke();
    } else if (world === 'vapor') {
      // Sunset sky gradient
      const horY = H * 0.58;
      const sky = ctx.createLinearGradient(0, 0, 0, horY);
      sky.addColorStop(0, '#120628');
      sky.addColorStop(0.42, '#2d1054');
      sky.addColorStop(0.78, '#7a1f6d');
      sky.addColorStop(1, '#d94d8c');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, W, horY + 2);

      // Water / dusk ground below horizon
      const sea = ctx.createLinearGradient(0, horY, 0, H);
      sea.addColorStop(0, '#2a0d4d');
      sea.addColorStop(0.5, '#190832');
      sea.addColorStop(1, '#0b0419');
      ctx.fillStyle = sea;
      ctx.fillRect(0, horY, W, H - horY);

      // Iconic striped vaporwave sun rising behind horizon
      const sunR = Math.min(W, H) * 0.23;
      const sunY = horY - sunR * (0.28 + 0.14 * easeOutCubic(clamp(tSec / 0.85, 0, 1)));
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, W, horY);
      ctx.clip();
      const sunGlow = ctx.createRadialGradient(W * 0.5, sunY, sunR * 0.4, W * 0.5, sunY, sunR * 2.1);
      sunGlow.addColorStop(0, 'rgba(255,140,180,0.42)');
      sunGlow.addColorStop(1, 'rgba(255,90,160,0)');
      ctx.fillStyle = sunGlow;
      ctx.fillRect(0, 0, W, horY);

      const sunGrad = ctx.createLinearGradient(0, sunY - sunR, 0, sunY + sunR);
      sunGrad.addColorStop(0, '#fff5a6');
      sunGrad.addColorStop(0.35, '#ffad66');
      sunGrad.addColorStop(0.72, '#ff529e');
      sunGrad.addColorStop(1, '#9d228f');
      ctx.fillStyle = sunGrad;
      ctx.beginPath(); ctx.arc(W * 0.5, sunY, sunR, 0, Math.PI * 2); ctx.fill();

      // Horizontal sunset Venetian cutouts
      ctx.fillStyle = '#4e155c';
      for (let s = 0; s < 6; s++) {
        const sy = sunY + sunR * (0.06 + s * 0.145);
        const sh = 2.2 + s * 1.65;
        ctx.fillRect(W * 0.5 - sunR - 4, sy, sunR * 2 + 8, sh);
      }
      ctx.restore();

      // Advancing 3D synthwave perspective grid below horizon
      ctx.save();
      ctx.strokeStyle = 'rgba(143,240,255,0.34)';
      ctx.lineWidth = 1.1;
      for (let i = -12; i <= 12; i++) {
        ctx.beginPath();
        ctx.moveTo(W * 0.5 + i * 26, horY);
        ctx.lineTo(W * 0.5 + i * 190, H + 40);
        ctx.stroke();
      }
      const gp = (tSec * 1.75) % 1;
      for (let r = 0; r < 11; r++) {
        const frac = (r + gp) / 11;
        const y = horY + Math.pow(frac, 2.1) * (H - horY + 24);
        ctx.strokeStyle = `rgba(255,93,162,${0.18 + frac * 0.45})`;
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
      }
      ctx.restore();

      // Glowing horizon line
      const hg = ctx.createLinearGradient(0, horY, W, horY);
      hg.addColorStop(0, 'rgba(255,93,162,0.1)');
      hg.addColorStop(0.5, 'rgba(255,233,138,0.95)');
      hg.addColorStop(1, 'rgba(143,240,255,0.1)');
      ctx.strokeStyle = hg;
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(0, horY); ctx.lineTo(W, horY); ctx.stroke();

      // Golden water reflection glints + silhouetted birds across the sun (落霞与孤鹜齐飞)
      parts.forEach(pt => {
        if (pt.kind === 'glint') {
          const a = 0.14 + 0.22 * (0.5 + 0.5 * Math.sin(tSec * 4.2 + pt.ph));
          ctx.fillStyle = `rgba(255,210,145,${a})`;
          ctx.fillRect(pt.x - pt.w * 0.5, pt.y, pt.w, 1.8);
        } else {
          pt.x += pt.vx;
          const flap = Math.sin(tSec * 6.5 + pt.wing) * 5 * pt.scale;
          const s = 9 * pt.scale;
          ctx.strokeStyle = 'rgba(24, 6, 44, 0.78)';
          ctx.lineWidth = 1.8 * pt.scale;
          ctx.beginPath();
          ctx.moveTo(pt.x - s, pt.y + flap);
          ctx.quadraticCurveTo(pt.x - s * 0.4, pt.y - s * 0.45, pt.x, pt.y);
          ctx.quadraticCurveTo(pt.x + s * 0.4, pt.y - s * 0.45, pt.x + s, pt.y + flap);
          ctx.stroke();
        }
      });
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
    const parts = buildParticles(toWorld, W, H);

    stageEl.dataset.to = toWorld;
    stageEl.dataset.dir = dir;
    stageEl.classList.toggle('is-en', isEn);
    stageEl.classList.remove('is-enter', 'is-hold', 'is-exit');
    stageEl.classList.add('is-open');
    document.body.classList.add('wt-open');

    if (wmEl) wmEl.textContent = (toWorld === 'paper' || toWorld === 'chrome' || toWorld === 'stars') ? '' : toMeta.num;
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
        stageEl.classList.remove('is-open', 'is-enter', 'is-hold', 'is-exit');
        document.body.classList.remove('wt-open');
        const done = st.onComplete;
        active = null;
        rafId = 0;
        if (typeof done === 'function') done();
        return;
      }

      if (st.toWorld === 'cyber') updateCyberDecode(st.spans, tSec);

      ctx.save();
      if (phase === 'exit') {
        if (st.toWorld === 'stars') {
          ctx.globalAlpha = 1 - easeInOutCubic(p);
        } else if (p > 0.86) {
          ctx.globalAlpha = clamp((1 - p) / 0.14, 0, 1);
        }
      }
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
  const QUAD_WORLDS = ['paper', 'chrome', 'stars'];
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
    if (document.hidden) return;
    const reduced = document.documentElement.classList.contains('reduced');
    let anyVisible = false;
    const tSec = now * 0.001;
    for (let i = 0; i < wipeEntries.length; i++) {
      const e = wipeEntries[i];
      if (!e.visible) continue;
      anyVisible = true;
      if (!active) {
        const rawWp = e.wipeEl.style.getPropertyValue('--wp');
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
    if (document.hidden) return;
    if (document.documentElement.classList.contains('reduced')) {
      wipeEntries.forEach(e => { if (e.visible) drawWipeEntry(e, 1.2); });
      return;
    }
    if (wipeRafId) return;
    if (wipeEntries.some(e => e.visible)) {
      wipeRafId = requestAnimationFrame(tickScrollWipes);
    }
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
              if (vis) {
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
        isFrom: layer.classList.contains('wipe-from'),
        isTo: layer.classList.contains('wipe-to'),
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

  window.WorldTransit = { run, mountScrollWipes, setMotion };
})();
