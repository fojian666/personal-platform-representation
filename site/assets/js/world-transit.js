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
        if (el.kind === 'carbon') {
          // 06 / C (SOLID) — Monumental 12-Facet Diamond Prism + Snell 7-Band Dispersion Fan + Internal 3D sp3 Carbon Lattice
          const bgWash = ctx.createRadialGradient(cx, focalY, scR * 0.08, cx, focalY, Math.max(spanW, spanH) * 0.82);
          bgWash.addColorStop(0, 'rgba(135,205,255,0.26)');
          bgWash.addColorStop(0.42, 'rgba(46,82,165,0.14)');
          bgWash.addColorStop(1, 'rgba(4,8,18,0)');
          ctx.fillStyle = bgWash;
          ctx.fillRect(c.x, c.y, spanW, spanH);

          ctx.save();
          ctx.translate(cx, focalY);

          // Calibrated optical goniometer arcs (critical angle 24.4° & refractive index n = 2.417)
          ctx.strokeStyle = 'rgba(170,218,255,0.14)';
          ctx.lineWidth = 0.85;
          ctx.setLineDash([3, 5]);
          ctx.beginPath(); ctx.arc(0, 0, scR * 1.38, 0, Math.PI * 2); ctx.stroke();
          ctx.beginPath(); ctx.arc(0, 0, scR * 1.72, -Math.PI * 0.65, Math.PI * 0.45); ctx.stroke();
          ctx.setLineDash([]);
          for (let tk = 0; tk < 24; tk++) {
            const ta = (tk / 24) * Math.PI * 2 + tSec * 0.06;
            const r1 = scR * 1.34, r2 = scR * (tk % 3 === 0 ? 1.44 : 1.39);
            ctx.strokeStyle = tk % 3 === 0 ? 'rgba(195,234,255,0.28)' : 'rgba(160,208,255,0.13)';
            ctx.beginPath(); ctx.moveTo(Math.cos(ta) * r1, Math.sin(ta) * r1); ctx.lineTo(Math.cos(ta) * r2, Math.sin(ta) * r2); ctx.stroke();
          }

          // Incident razor-white laser beam striking the diamond crown from top-left
          const hitX = -scR * 0.24, hitY = -scR * 0.58;
          const incX = -spanW * 0.62, incY = -spanH * 0.34;
          const incG = ctx.createLinearGradient(incX, incY, hitX, hitY);
          incG.addColorStop(0, 'rgba(215,240,255,0)');
          incG.addColorStop(0.55, 'rgba(225,246,255,0.42)');
          incG.addColorStop(1, 'rgba(255,255,255,0.96)');
          ctx.strokeStyle = incG; ctx.lineWidth = mobile ? 5 : 9;
          ctx.beginPath(); ctx.moveTo(incX, incY); ctx.lineTo(hitX, hitY); ctx.stroke();
          ctx.strokeStyle = 'rgba(255,255,255,0.92)'; ctx.lineWidth = mobile ? 1.2 : 1.8;
          ctx.beginPath(); ctx.moveTo(incX, incY); ctx.lineTo(hitX, hitY); ctx.stroke();

          // True 7-Band Snell Chromatic Rainbow Dispersion Fan exploding across the right side
          const dispBands = [
            { col: 'rgba(155,107,255,0.44)', ang: -0.58 },
            { col: 'rgba(92,140,255,0.42)', ang: -0.44 },
            { col: 'rgba(72,232,255,0.48)', ang: -0.30 },
            { col: 'rgba(82,245,180,0.40)', ang: -0.16 },
            { col: 'rgba(255,224,102,0.44)', ang: -0.02 },
            { col: 'rgba(255,140,66,0.40)', ang: 0.12 },
            { col: 'rgba(255,66,117,0.42)', ang: 0.26 }
          ];
          const fanBase = 0.08 * Math.sin(tSec * 0.72);
          const fanLen = Math.max(spanW, spanH) * 0.72;
          dispBands.forEach((b, bi) => {
            const a1 = b.ang + fanBase - 0.055;
            const a2 = b.ang + fanBase + 0.055;
            const ox = scR * 0.14, oy = -scR * 0.18 + bi * 2.5;
            const ex1 = ox + Math.cos(a1) * fanLen, ey1 = oy + Math.sin(a1) * fanLen;
            const ex2 = ox + Math.cos(a2) * fanLen, ey2 = oy + Math.sin(a2) * fanLen;
            const dg = ctx.createLinearGradient(ox, oy, (ex1 + ex2) * 0.5, (ey1 + ey2) * 0.5);
            dg.addColorStop(0, b.col);
            dg.addColorStop(0.55, b.col.replace(/0\.\d+\)/, '0.14)'));
            dg.addColorStop(1, 'rgba(120,180,255,0)');
            ctx.fillStyle = dg;
            ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(ex1, ey1); ctx.lineTo(ex2, ey2); ctx.closePath();
            ctx.fill();
          });

          // Secondary opposite caustic shafts
          for (let r = 0; r < 6; r++) {
            const ra = Math.PI * 0.65 + (r / 5) * Math.PI * 0.78 + Math.sin(tSec * 0.7 + r) * 0.05;
            const len = Math.max(spanW, spanH) * (0.48 + 0.14 * Math.sin(tSec * 1.3 + r));
            const x2 = Math.cos(ra) * len, y2 = Math.sin(ra) * len;
            const cg = ctx.createLinearGradient(0, 0, x2, y2);
            cg.addColorStop(0.06, r % 2 === 0 ? 'rgba(135,224,255,0.34)' : 'rgba(225,185,255,0.28)');
            cg.addColorStop(1, 'rgba(120,180,255,0)');
            ctx.strokeStyle = cg; ctx.lineWidth = r % 2 === 0 ? (mobile ? 3.2 : 5.5) : (mobile ? 1.5 : 2.4);
            ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(x2, y2); ctx.stroke();
          }

          // Giant rotating 3D 12-sided brilliant-cut diamond monolith
          const yaw = tSec * 0.38;
          const tilt = 0.25 + 0.11 * Math.sin(tSec * 0.62);
          const cosY = Math.cos(yaw), sinY = Math.sin(yaw);
          const cosT = Math.cos(tilt), sinT = Math.sin(tilt);
          const proj = (x, y, z) => {
            const rx = x * cosY - z * sinY;
            const rz = x * sinY + z * cosY;
            const ry = y * cosT - rz * sinT;
            const rz2 = y * sinT + rz * cosT;
            const sc = scR * 1.44 / (2.52 - rz2 * 0.44);
            return { x: rx * sc, y: ry * sc, z: rz2, rx, ry, rz: rz2 };
          };

          const nSides = 12;
          const table = [], girdle = [];
          for (let k = 0; k < nSides; k++) {
            const a = (k * Math.PI * 2) / nSides;
            table.push(proj(Math.cos(a) * 0.74, -1.16, Math.sin(a) * 0.74));
            girdle.push(proj(Math.cos(a + Math.PI / nSides) * 1.52, -0.22, Math.sin(a + Math.PI / nSides) * 1.52));
          }
          const apexBot = proj(0, 2.02, 0);
          const tableCenter = proj(0, -1.16, 0);

          const faces = [];
          for (let k = 0; k < nSides; k++) {
            const kn = (k + 1) % nSides;
            faces.push({ pts: [tableCenter, table[k], table[kn]], z: (tableCenter.z + table[k].z + table[kn].z) / 3, kind: 'table', idx: k });
            faces.push({ pts: [table[k], girdle[k], table[kn]], z: (table[k].z + girdle[k].z + table[kn].z) / 3, kind: 'crown', idx: k });
            faces.push({ pts: [table[kn], girdle[k], girdle[kn]], z: (table[kn].z + girdle[k].z + girdle[kn].z) / 3, kind: 'crown', idx: k + 12 });
            faces.push({ pts: [apexBot, girdle[kn], girdle[k]], z: (apexBot.z + girdle[kn].z + girdle[k].z) / 3, kind: 'pav', idx: k });
          }
          faces.sort((a, b) => a.z - b.z);

          // Draw back-half wireframe first
          faces.forEach(fc => {
            if (fc.z > -0.12) return;
            const [p0, p1, p2] = fc.pts;
            ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.closePath();
            ctx.strokeStyle = 'rgba(135,196,255,0.18)'; ctx.lineWidth = 0.65; ctx.stroke();
          });

          // Embedded 3D sp3 Tetrahedral Carbon Crystal Lattice Cage glowing inside the diamond!
          const tetVerts = [
            [0, 0.08, 0],
            [0.54, -0.46, 0.54], [-0.54, -0.46, -0.54],
            [0.54, 0.62, -0.54], [-0.54, 0.62, 0.54],
            [0, -0.78, 0], [0, 1.05, 0]
          ].map(([x, y, z]) => proj(x, y, z));
          const tetEdges = [[0, 1], [0, 2], [0, 3], [0, 4], [1, 5], [2, 5], [3, 6], [4, 6], [1, 3], [2, 4]];
          ctx.strokeStyle = 'rgba(128,236,255,0.52)'; ctx.lineWidth = mobile ? 1.0 : 1.35;
          ctx.beginPath();
          tetEdges.forEach(([a, b]) => {
            ctx.moveTo(tetVerts[a].x, tetVerts[a].y);
            ctx.lineTo(tetVerts[b].x, tetVerts[b].y);
          });
          ctx.stroke();
          tetVerts.forEach((v, vi) => {
            const nr = vi === 0 ? (mobile ? 3.8 : 5.2) : (mobile ? 2.2 : 3.2);
            const ng = ctx.createRadialGradient(v.x, v.y, 0.5, v.x, v.y, nr * 3.0);
            ng.addColorStop(0, '#ffffff');
            ng.addColorStop(0.38, 'rgba(110,234,255,0.75)');
            ng.addColorStop(1, 'rgba(110,234,255,0)');
            ctx.fillStyle = ng;
            ctx.beginPath(); ctx.arc(v.x, v.y, nr * 3.0, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#ffffff';
            ctx.beginPath(); ctx.arc(v.x, v.y, nr * 0.65, 0, Math.PI * 2); ctx.fill();
          });

          // Front faceted diamond crystal planes with chromatic prismatic fire reflections
          const lx = Math.cos(tSec * 0.65) * 0.74, ly = -0.56, lz = 0.76;
          let glintPt = table[0], glintScore = -1, secGlintPt = girdle[0], secScore = -1;
          faces.forEach(fc => {
            if (fc.z <= -0.12) return;
            const [p0, p1, p2] = fc.pts;
            const ux = p1.rx - p0.rx, uy = p1.ry - p0.ry, uz = p1.rz - p0.rz;
            const vx = p2.rx - p0.rx, vy = p2.ry - p0.ry, vz = p2.rz - p0.rz;
            let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
            const nl = Math.hypot(nx, ny, nz) || 1;
            nx /= nl; ny /= nl; nz /= nl;
            const lit = clamp(Math.abs(nx * lx + ny * ly + nz * lz), 0, 1);
            const spec = Math.pow(lit, 2.8);
            const fireHue = (fc.idx * 47 + Math.floor(tSec * 22)) % 360;
            ctx.beginPath();
            ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.closePath();
            const fg = ctx.createLinearGradient(p0.x, p0.y, (p1.x + p2.x) * 0.5, (p1.y + p2.y) * 0.5);
            if (fc.kind === 'table') {
              fg.addColorStop(0, `rgba(250,254,255,${(0.28 + spec * 0.62).toFixed(3)})`);
              fg.addColorStop(1, `rgba(128,208,255,${(0.14 + lit * 0.34).toFixed(3)})`);
            } else if (fc.kind === 'crown') {
              fg.addColorStop(0, `rgba(240,250,255,${(0.20 + spec * 0.72).toFixed(3)})`);
              fg.addColorStop(0.5, spec > 0.42 ? `hsla(${fireHue},92%,76%,${(0.24 + spec * 0.38).toFixed(3)})` : `rgba(110,185,255,${(0.14 + lit * 0.36).toFixed(3)})`);
              fg.addColorStop(1, `rgba(12,26,56,${(0.30 + (1 - lit) * 0.32).toFixed(3)})`);
            } else {
              fg.addColorStop(0, spec > 0.45 ? `hsla(${fireHue},88%,72%,${(0.22 + spec * 0.34).toFixed(3)})` : `rgba(155,218,255,${(0.12 + spec * 0.50).toFixed(3)})`);
              fg.addColorStop(0.62, `rgba(36,78,154,${(0.22 + lit * 0.24).toFixed(3)})`);
              fg.addColorStop(1, 'rgba(6,14,34,0.62)');
            }
            ctx.fillStyle = fg; ctx.fill();
            ctx.strokeStyle = `rgba(235,248,255,${(0.26 + lit * 0.64).toFixed(3)})`;
            ctx.lineWidth = fc.kind === 'table' ? 1.35 : 0.9;
            ctx.stroke();
            if (fc.kind !== 'pav' && spec > glintScore) { glintScore = spec; glintPt = p1; }
            else if (fc.kind === 'crown' && spec > secScore) { secScore = spec; secGlintPt = p2; }
          });

          // Triple razor-sharp specular star flares + 24 sparkling diamond dust motes
          drawFourPointStar(ctx, hitX, hitY, scR * (0.20 + 0.08 * Math.sin(tSec * 3.1)), '#ffffff');
          drawFourPointStar(ctx, glintPt.x, glintPt.y, scR * (0.30 + 0.16 * glintScore), '#ffffff');
          drawFourPointStar(ctx, secGlintPt.x, secGlintPt.y, scR * (0.14 + 0.08 * secScore), 'rgba(205,240,255,0.95)');
          drawFourPointStar(ctx, apexBot.x, apexBot.y, scR * (0.18 + 0.06 * Math.sin(tSec * 2.6)), 'rgba(175,234,255,0.94)');
          for (let d = 0; d < 24; d++) {
            const da = hash01(d * 17 + 1) * Math.PI * 2 + tSec * (0.09 + (d % 3) * 0.04);
            const dr = scR * (0.78 + hash01(d * 31 + 5) * 0.92);
            const tw = 0.28 + 0.72 * Math.sin(tSec * 3.1 + d * 1.9);
            ctx.fillStyle = d % 4 === 0 ? `rgba(175,238,255,${(0.82 * tw).toFixed(3)})`
              : d % 4 === 1 ? `rgba(225,185,255,${(0.76 * tw).toFixed(3)})`
              : `rgba(255,255,255,${(0.70 * tw).toFixed(3)})`;
            ctx.beginPath(); ctx.arc(Math.cos(da) * dr, Math.sin(da) * dr, mobile ? 1.2 : 1.9, 0, Math.PI * 2); ctx.fill();
          }
          ctx.restore();

        } else if (el.kind === 'neon') {
          // 10 / Ne (GAS DISCHARGE) — Layered Architectural Glass Neon Sculpture + Twin-Helix Braid + Transformer Arcs
          const cyc = (tSec * 0.28) % 1;
          const flick = (cyc > 0.87 && cyc < 0.892) || (cyc > 0.915 && cyc < 0.93) ? 0.54 : (0.94 + 0.06 * Math.sin(tSec * 9.5));

          // Deep saturated neon vermilion-crimson-magenta atmospheric wall wash
          const wall = ctx.createRadialGradient(cx, focalY, scR * 0.08, cx, focalY, Math.max(spanW, spanH) * 0.82);
          wall.addColorStop(0, `rgba(255,76,36,${(0.48 * flick).toFixed(3)})`);
          wall.addColorStop(0.36, `rgba(242,32,96,${(0.28 * flick).toFixed(3)})`);
          wall.addColorStop(0.70, `rgba(98,10,54,${(0.18 * flick).toFixed(3)})`);
          wall.addColorStop(1, 'rgba(6,4,14,0)');
          ctx.fillStyle = wall;
          ctx.fillRect(c.x, c.y, spanW, spanH);

          // 16-Rib Fluted Cathedral Glass refraction ribs across the full column
          const nRibs = mobile ? 10 : 16;
          const ribW = spanW / nRibs;
          for (let r = 0; r < nRibs; r++) {
            const rx = c.x + r * ribW;
            const wave = 0.5 + 0.5 * Math.sin(r * 0.82 - tSec * 2.0);
            const rg = ctx.createLinearGradient(rx, 0, rx + ribW, 0);
            rg.addColorStop(0, 'rgba(0,0,0,0.22)');
            rg.addColorStop(0.22, `rgba(255,124,78,${(0.06 + 0.11 * wave * flick).toFixed(3)})`);
            rg.addColorStop(0.58, `rgba(255,44,122,${(0.04 + 0.08 * (1 - wave) * flick).toFixed(3)})`);
            rg.addColorStop(0.92, 'rgba(255,220,180,0.03)');
            rg.addColorStop(1, 'rgba(0,0,0,0.20)');
            ctx.fillStyle = rg;
            ctx.fillRect(rx, c.y, ribW, spanH);
          }

          ctx.save();
          ctx.translate(cx, focalY);
          const tubeH = mobile ? spanH * 0.33 : spanH * 0.275;
          const tubeW = mobile ? spanW * 0.38 : spanW * 0.36;

          // Brushed dark-steel horizontal mounting busbars & porcelain standoff insulators
          [-0.78, -0.26, 0.26, 0.72].forEach(yf => {
            const by = tubeH * yf;
            ctx.strokeStyle = 'rgba(215,195,215,0.14)'; ctx.lineWidth = mobile ? 1.5 : 2.2;
            ctx.beginPath(); ctx.moveTo(-spanW * 0.48, by); ctx.lineTo(spanW * 0.48, by); ctx.stroke();
            [-0.72, 0.72].forEach(xf => {
              ctx.fillStyle = 'rgba(28,22,36,0.9)';
              ctx.strokeStyle = 'rgba(255,165,140,0.34)'; ctx.lineWidth = 0.9;
              ctx.beginPath(); ctx.arc(tubeW * xf, by, mobile ? 2.5 : 3.6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
            });
          });

          // Tube geometry helpers (all staying cleanly above the bottom spectral barcode)
          const helixA = u => [
            Math.sin(u * Math.PI * 2.5 + tSec * 0.45) * tubeW * 0.74,
            lerp(-tubeH * 1.06, tubeH * 0.90, u)
          ];
          const helixB = u => [
            -Math.sin(u * Math.PI * 2.5 + tSec * 0.45 + 0.55) * tubeW * 0.62,
            lerp(-tubeH * 0.98, tubeH * 0.86, u)
          ];
          const traceCurve = (fn, dx) => {
            ctx.beginPath();
            for (let s = 0; s <= 64; s++) {
              const [px, py] = fn(s / 64);
              if (s === 0) ctx.moveTo(px + (dx || 0), py); else ctx.lineTo(px + (dx || 0), py);
            }
          };

          const ringR1 = tubeW * 1.02, ringR2 = tubeH * 0.54;
          const ringRot = -0.34 + Math.sin(tSec * 0.42) * 0.06;
          const ring2Rot = 0.38 - Math.sin(tSec * 0.36) * 0.05;
          const traceEllipse = (r1, r2, rot, dx) => {
            ctx.beginPath();
            ctx.ellipse(dx || 0, 0, r1, r2, rot, 0, Math.PI * 2);
          };

          const strokeNeonTube = (traceFn, outerCol, midCol, innerCol, scale) => {
            const k = scale || 1;
            traceFn(); ctx.strokeStyle = outerCol; ctx.lineWidth = (mobile ? 18 : 32) * k; ctx.stroke();
            traceFn(); ctx.strokeStyle = midCol; ctx.lineWidth = (mobile ? 8.5 : 14) * k; ctx.stroke();
            traceFn(); ctx.strokeStyle = innerCol; ctx.lineWidth = (mobile ? 3.5 : 5.4) * k; ctx.stroke();
            traceFn(); ctx.strokeStyle = `rgba(255,252,246,${(0.98 * flick).toFixed(3)})`; ctx.lineWidth = (mobile ? 1.35 : 2.1) * k; ctx.stroke();
          };

          ctx.lineCap = 'round'; ctx.lineJoin = 'round';

          // Fluted-glass horizontal double-ghost refraction reflection
          ctx.save();
          ctx.globalAlpha *= 0.24 * flick;
          traceCurve(helixA, mobile ? 11 : 18);
          ctx.strokeStyle = 'rgba(255,68,52,0.55)'; ctx.lineWidth = mobile ? 9 : 14; ctx.stroke();
          traceEllipse(ringR1, ringR2, ringRot, mobile ? -10 : -16);
          ctx.strokeStyle = 'rgba(255,44,126,0.48)'; ctx.lineWidth = mobile ? 8 : 12; ctx.stroke();
          ctx.restore();

          // Tube #1 (Back): Counter-tilted Art-Deco 650.6nm Deep Magenta-Crimson Halo
          strokeNeonTube(
            () => traceEllipse(ringR1 * 0.92, ringR2 * 0.86, ring2Rot),
            `rgba(220,26,118,${(0.16 * flick).toFixed(3)})`,
            `rgba(255,62,146,${(0.38 * flick).toFixed(3)})`,
            `rgba(255,168,205,${(0.84 * flick).toFixed(3)})`,
            0.82
          );

          // Tube #2 (Mid): Primary 650nm Electric Rose-Amber Ring
          strokeNeonTube(
            () => traceEllipse(ringR1, ringR2, ringRot),
            `rgba(255,46,118,${(0.22 * flick).toFixed(3)})`,
            `rgba(255,96,144,${(0.48 * flick).toFixed(3)})`,
            `rgba(255,204,154,${(0.90 * flick).toFixed(3)})`,
            0.94
          );

          // Tube #3 (Mid-Front): 585.2nm Molten Gold-Amber Companion Helix (braided counter-helix)
          strokeNeonTube(
            () => traceCurve(helixB),
            `rgba(255,152,32,${(0.20 * flick).toFixed(3)})`,
            `rgba(255,186,66,${(0.48 * flick).toFixed(3)})`,
            `rgba(255,232,148,${(0.92 * flick).toFixed(3)})`,
            0.84
          );

          // Tube #4 (Hero Foreground): 640.2nm Blazing Neon Vermilion-Orange S-Helix
          strokeNeonTube(
            () => traceCurve(helixA),
            `rgba(255,54,28,${(0.26 * flick).toFixed(3)})`,
            `rgba(255,92,42,${(0.56 * flick).toFixed(3)})`,
            `rgba(255,176,118,${(0.95 * flick).toFixed(3)})`,
            1.08
          );

          // 32 High-voltage ionized plasma striations racing along all tubes
          for (let k = 0; k < 14; k++) {
            const u = ((k / 14) + tSec * 0.36) % 1;
            const [sx, sy] = helixA(u);
            const [sx2, sy2] = helixA(Math.min(1, u + 0.026));
            ctx.strokeStyle = `rgba(255,255,250,${(0.94 * flick).toFixed(3)})`;
            ctx.lineWidth = mobile ? 3.2 : 4.8;
            ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx2, sy2); ctx.stroke();
          }
          for (let k = 0; k < 10; k++) {
            const u = (1 - ((k / 10) + tSec * 0.29) % 1);
            const [sx, sy] = helixB(u);
            const [sx2, sy2] = helixB(Math.max(0, u - 0.025));
            ctx.strokeStyle = `rgba(255,248,205,${(0.90 * flick).toFixed(3)})`;
            ctx.lineWidth = mobile ? 2.4 : 3.6;
            ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx2, sy2); ctx.stroke();
          }
          for (let k = 0; k < 8; k++) {
            const a = (k / 8) * Math.PI * 2 - tSec * 1.25;
            const ex = Math.cos(a) * ringR1, ey = Math.sin(a) * ringR2;
            const rx = ex * Math.cos(ringRot) - ey * Math.sin(ringRot);
            const ry = ex * Math.sin(ringRot) + ey * Math.cos(ringRot);
            ctx.fillStyle = `rgba(255,246,216,${(0.92 * flick).toFixed(3)})`;
            ctx.beginPath(); ctx.arc(rx, ry, mobile ? 2.1 : 3.1, 0, Math.PI * 2); ctx.fill();
          }

          // 4 Brushed-Chrome Transformer Electrode Caps + live high-voltage spark arc between top pair
          const ends = [helixA(0), helixB(0), helixA(1), helixB(1)];
          ends.forEach(([ex, ey], ei) => {
            const capW = mobile ? 14 : 21, capH = mobile ? 8.5 : 12.5;
            const cg = ctx.createLinearGradient(ex - capW * 0.5, ey, ex + capW * 0.5, ey);
            cg.addColorStop(0, '#24324a'); cg.addColorStop(0.45, '#f2f7ff'); cg.addColorStop(1, '#2b3a58');
            ctx.fillStyle = cg;
            ctx.fillRect(ex - capW * 0.5, ey - capH * 0.5, capW, capH);
            ctx.strokeStyle = 'rgba(240,248,255,0.85)'; ctx.lineWidth = 1;
            ctx.strokeRect(ex - capW * 0.5, ey - capH * 0.5, capW, capH);
            const sp = 0.5 + 0.5 * Math.sin(tSec * 7.2 + ei * 1.6);
            drawFourPointStar(ctx, ex, ey, (mobile ? 8 : 13) * (0.65 + 0.45 * sp) * flick, '#fff6e8');
          });

          // Live jagged high-voltage blue-white spark arc crackling between top electrodes
          const arcPulse = Math.sin(tSec * 11.5);
          if (arcPulse > 0.15) {
            const [ax0, ay0] = ends[0], [ax1, ay1] = ends[1];
            const arcA = clamp((arcPulse - 0.15) * 1.15, 0, 1) * flick;
            ctx.strokeStyle = `rgba(170,228,255,${(0.45 * arcA).toFixed(3)})`; ctx.lineWidth = mobile ? 3.5 : 5.5;
            ctx.beginPath();
            for (let s = 0; s <= 7; s++) {
              const f = s / 7;
              const j = (s === 0 || s === 7) ? 0 : (hash01(Math.floor(tSec * 24) * 13 + s * 7) - 0.5) * (mobile ? 12 : 20);
              const px = lerp(ax0, ax1, f), py = lerp(ay0, ay1, f) + j;
              if (s === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
            }
            ctx.stroke();
            ctx.strokeStyle = `rgba(255,255,255,${(0.95 * arcA).toFixed(3)})`; ctx.lineWidth = 1.2;
            ctx.stroke();
          }

          // Warm bokeh condensation glints on dark fluted glass
          for (let g = 0; g < 16; g++) {
            const gx = (hash01(g * 19 + 3) - 0.5) * spanW * 0.84;
            const gy = (hash01(g * 37 + 9) - 0.5) * spanH * 0.62;
            const gr = (mobile ? 2.0 : 3.5) + (g % 3) * 1.6;
            const ga = (0.14 + 0.20 * Math.sin(tSec * 2.4 + g * 1.7)) * flick;
            ctx.fillStyle = g % 2 === 0 ? `rgba(255,148,96,${ga.toFixed(3)})` : `rgba(255,96,158,${ga.toFixed(3)})`;
            ctx.beginPath(); ctx.arc(gx, gy, gr, 0, Math.PI * 2); ctx.fill();
          }
          ctx.restore();

        } else if (el.kind === 'helium') {
          // 02 / He (LIQUID) — Explosive Superfluid He-II Anti-Gravity Fountain + Flowing Liquid-Mirror Orb + Underwater God-Rays
          const seaY = mobile ? c.y + c.h * 0.64 : H * 0.58;

          // Cryogenic golden-sapphire atmospheric aura
          const heGlow = ctx.createRadialGradient(cx, seaY - scR * 0.52, 10, cx, seaY - scR * 0.25, Math.max(spanW, spanH) * 0.78);
          heGlow.addColorStop(0, 'rgba(255,232,162,0.34)');
          heGlow.addColorStop(0.40, 'rgba(88,192,255,0.22)');
          heGlow.addColorStop(1, 'rgba(6,16,40,0)');
          ctx.fillStyle = heGlow;
          ctx.fillRect(c.x, c.y, spanW, spanH);

          // 10 Delicate 6-fold cryo-frost micro-crystals twinkling in the upper cold vapor
          for (let cr = 0; cr < 10; cr++) {
            const crx = c.x + spanW * (0.10 + hash01(cr * 23 + 5) * 0.80);
            const cry = c.y + spanH * (0.10 + hash01(cr * 41 + 11) * 0.34) + Math.sin(tSec * 1.1 + cr) * 5;
            const crr = (mobile ? 3.5 : 5.5) + (cr % 3) * 1.8;
            const cra = 0.22 + 0.38 * (0.5 + 0.5 * Math.sin(tSec * 2.3 + cr * 1.9));
            ctx.save();
            ctx.translate(crx, cry); ctx.rotate(tSec * 0.25 * (cr % 2 === 0 ? 1 : -1) + cr);
            ctx.strokeStyle = cr % 2 === 0 ? `rgba(215,244,255,${cra.toFixed(3)})` : `rgba(255,240,192,${cra.toFixed(3)})`;
            ctx.lineWidth = 0.85;
            for (let arm = 0; arm < 3; arm++) {
              const aa = (arm * Math.PI) / 3;
              ctx.beginPath();
              ctx.moveTo(-Math.cos(aa) * crr, -Math.sin(aa) * crr);
              ctx.lineTo(Math.cos(aa) * crr, Math.sin(aa) * crr);
              ctx.stroke();
            }
            ctx.restore();
          }

          // Standing Bessel concentric ripple rings on the liquid sea around the fountain base
          for (let br = 0; br < 4; br++) {
            const bf = (tSec * 0.42 + br / 4) % 1;
            const brW = spanW * (0.14 + bf * 0.42);
            const brH = brW * 0.19;
            const ba = (1 - bf) * (1 - bf) * 0.56;
            ctx.strokeStyle = br % 2 === 0 ? `rgba(255,238,184,${ba.toFixed(3)})` : `rgba(148,224,255,${ba.toFixed(3)})`;
            ctx.lineWidth = 1.25;
            ctx.beginPath(); ctx.ellipse(cx, seaY + 4, brW, brH, 0, 0, Math.PI * 2); ctx.stroke();
          }

          // Explosive Anti-Gravity Superfluid He-II Fountain (7 braided quantum vortex filaments)
          const jetTopY = mobile ? c.y + spanH * 0.11 : H * 0.12;
          for (let f = 0; f < 7; f++) {
            const ph = (f / 7) * Math.PI * 2;
            ctx.strokeStyle = f === 0 ? 'rgba(255,250,230,0.72)'
              : f % 2 === 0 ? 'rgba(255,230,158,0.48)'
              : 'rgba(128,218,255,0.48)';
            ctx.lineWidth = f === 0 ? (mobile ? 2.6 : 3.8) : (mobile ? 1.2 : 1.75);
            ctx.beginPath();
            for (let s = 0; s <= 44; s++) {
              const u = s / 44;
              const y = lerp(seaY + 14, jetTopY, u);
              const flare = Math.pow(u, 2.0) * spanW * 0.39 + (1 - u) * spanW * 0.085;
              const x = cx + Math.sin(u * Math.PI * 3.8 - tSec * 2.6 + ph) * flare;
              if (s === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
            }
            ctx.stroke();
          }

          // 18 Ballistic fountain spray micro-droplets arcing outward from the superfluid plume
          for (let sp = 0; sp < 18; sp++) {
            const sf = (tSec * (0.48 + (sp % 4) * 0.09) + sp / 18) % 1;
            const dir = sp % 2 === 0 ? 1 : -1;
            const spread = spanW * (0.12 + hash01(sp * 19 + 2) * 0.34);
            const sx = cx + dir * sf * spread;
            const sy = lerp(seaY - 12, jetTopY + 10, Math.sin(sf * Math.PI * 0.88)) + sf * sf * (mobile ? 36 : 62);
            const sa = Math.sin(sf * Math.PI) * 0.88;
            ctx.fillStyle = sp % 2 === 0 ? `rgba(255,244,205,${sa.toFixed(3)})` : `rgba(175,236,255,${sa.toFixed(3)})`;
            ctx.beginPath(); ctx.arc(sx, sy, (mobile ? 1.3 : 2.1) * (1 - sf * 0.4), 0, Math.PI * 2); ctx.fill();
          }

          // Hyper-Detailed Levitated Superfluid Liquid-Mirror Orb + Clipped Internal Counter-Currents
          const orbY = lerp(seaY, jetTopY, 0.56) + Math.sin(tSec * 1.65) * (mobile ? 4 : 9);
          const orbR = scR * 0.68;
          ctx.save();
          ctx.translate(cx, orbY);

          // Pulsing quantum resonance halos
          for (let r = 0; r < 3; r++) {
            const rf = (tSec * 0.36 + r / 3) % 1;
            const rr = orbR * (1.06 + rf * 1.32);
            const ra = (1 - rf) * (1 - rf) * 0.48;
            ctx.strokeStyle = r % 2 === 0 ? `rgba(255,234,174,${ra.toFixed(3)})` : `rgba(145,222,255,${ra.toFixed(3)})`;
            ctx.lineWidth = 1.25;
            ctx.beginPath(); ctx.ellipse(0, 0, rr, rr * 0.40, Math.sin(tSec * 0.5) * 0.22, 0, Math.PI * 2); ctx.stroke();
          }

          // Morphing liquid-mirror orb path
          const traceOrb = () => {
            ctx.beginPath();
            for (let s = 0; s <= 72; s++) {
              const a = (s / 72) * Math.PI * 2;
              const wob = Math.sin(a * 3 - tSec * 2.3) * (orbR * 0.062) + Math.cos(a * 5 + tSec * 1.8) * (orbR * 0.032);
              const px = Math.cos(a) * (orbR + wob), py = Math.sin(a) * (orbR + wob);
              if (s === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
            }
            ctx.closePath();
          };
          traceOrb();
          const lg = ctx.createRadialGradient(-orbR * 0.34, -orbR * 0.36, orbR * 0.05, 0, 0, orbR * 1.18);
          lg.addColorStop(0, '#ffffff');
          lg.addColorStop(0.22, '#fce6a8');
          lg.addColorStop(0.54, '#4eb0ff');
          lg.addColorStop(0.84, '#0c224a');
          lg.addColorStop(1, 'rgba(195,238,255,0.92)');
          ctx.fillStyle = lg; ctx.fill();

          // Clipped internal flowing superfluid bands gliding inside the orb
          ctx.save();
          traceOrb(); ctx.clip();
          for (let cb = 0; cb < 4; cb++) {
            const by = lerp(-orbR * 0.65, orbR * 0.65, cb / 3) + Math.sin(tSec * 1.4 + cb) * orbR * 0.12;
            ctx.strokeStyle = cb % 2 === 0 ? 'rgba(255,244,198,0.34)' : 'rgba(135,230,255,0.32)';
            ctx.lineWidth = orbR * (cb === 1 ? 0.16 : 0.10);
            ctx.beginPath();
            for (let s = 0; s <= 24; s++) {
              const f = s / 24;
              const px = lerp(-orbR * 1.15, orbR * 1.15, f);
              const py = by + Math.sin(f * Math.PI * 2.4 + tSec * (cb % 2 === 0 ? 2.2 : -1.9) + cb) * orbR * 0.16;
              if (s === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
            }
            ctx.stroke();
          }
          ctx.restore();

          traceOrb();
          ctx.strokeStyle = 'rgba(244,252,255,0.90)'; ctx.lineWidth = 1.6; ctx.stroke();
          // Double curved studio specular reflections
          ctx.strokeStyle = 'rgba(255,255,252,0.95)'; ctx.lineWidth = mobile ? 2.4 : 3.6; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.arc(0, 0, orbR * 0.78, Math.PI * 1.04, Math.PI * 1.48); ctx.stroke();
          ctx.strokeStyle = 'rgba(180,235,255,0.72)'; ctx.lineWidth = mobile ? 1.4 : 2.0;
          ctx.beginPath(); ctx.arc(0, 0, orbR * 0.82, Math.PI * 0.12, Math.PI * 0.36); ctx.stroke();

          // 3 Orbiting satellite liquid-mercury micro-droplets with wake arcs
          for (let sat = 0; sat < 3; sat++) {
            const sa = tSec * (1.25 + sat * 0.35) * (sat % 2 === 0 ? 1 : -1) + sat * 2.1;
            const srX = orbR * (1.28 + sat * 0.22), srY = srX * 0.44;
            const tiltS = (sat - 1) * 0.38;
            const sx0 = Math.cos(sa) * srX, sy0 = Math.sin(sa) * srY;
            const sx = sx0 * Math.cos(tiltS) - sy0 * Math.sin(tiltS);
            const sy = sx0 * Math.sin(tiltS) + sy0 * Math.cos(tiltS);
            const dr = (mobile ? 3.2 : 4.8) - sat * 0.6;
            const dg = ctx.createRadialGradient(sx - dr * 0.3, sy - dr * 0.3, 0.5, sx, sy, dr);
            dg.addColorStop(0, '#ffffff'); dg.addColorStop(0.5, '#fae2a2'); dg.addColorStop(1, '#3b95e8');
            ctx.fillStyle = dg;
            ctx.beginPath(); ctx.arc(sx, sy, dr, 0, Math.PI * 2); ctx.fill();
          }
          ctx.restore();

          // 4-Layer Deep Abyssal Liquid-Mirror Wave Sea + Underwater Refracted God-Rays
          for (let w = 0; w < 4; w++) {
            const wy = seaY + w * (mobile ? 11 : 20);
            ctx.beginPath();
            for (let s = 0; s <= 44; s++) {
              const f = s / 44;
              const wx = c.x + f * spanW;
              const amp = (mobile ? 7.5 : 14) * (1 - w * 0.16);
              const dy = Math.sin(f * Math.PI * 3.2 + tSec * (1.9 - w * 0.32) + w * 1.65) * amp
                + Math.cos(f * Math.PI * 6.2 - tSec * 1.2 + w) * (amp * 0.36);
              if (s === 0) ctx.moveTo(wx, wy + dy); else ctx.lineTo(wx, wy + dy);
            }
            ctx.lineTo(c.x + spanW, c.y + spanH);
            ctx.lineTo(c.x, c.y + spanH);
            ctx.closePath();
            const sg = ctx.createLinearGradient(0, wy - 14, 0, c.y + spanH);
            sg.addColorStop(0, w === 0 ? 'rgba(252,228,158,0.28)' : w === 1 ? 'rgba(102,202,255,0.24)' : w === 2 ? 'rgba(46,112,212,0.26)' : 'rgba(18,52,126,0.34)');
            sg.addColorStop(0.36, 'rgba(14,32,70,0.48)');
            sg.addColorStop(1, 'rgba(4,9,22,0.88)');
            ctx.fillStyle = sg; ctx.fill();
            ctx.strokeStyle = w === 0 ? 'rgba(255,244,198,0.82)' : w === 1 ? 'rgba(175,232,255,0.52)' : 'rgba(115,188,255,0.30)';
            ctx.lineWidth = w === 0 ? 1.6 : 1.0;
            ctx.stroke();
          }

          // 6 Underwater refracted god-ray light shafts plunging below the wave sea
          for (let gr = 0; gr < 6; gr++) {
            const gx = c.x + spanW * (0.14 + gr * 0.145) + Math.sin(tSec * 0.9 + gr) * 10;
            const gw = spanW * (0.04 + (gr % 2) * 0.03);
            const gg = ctx.createLinearGradient(gx, seaY, gx + 18, c.y + spanH * 0.95);
            gg.addColorStop(0, gr % 2 === 0 ? 'rgba(255,236,178,0.16)' : 'rgba(128,220,255,0.16)');
            gg.addColorStop(1, 'rgba(60,140,255,0)');
            ctx.fillStyle = gg;
            ctx.beginPath();
            ctx.moveTo(gx - gw * 0.4, seaY); ctx.lineTo(gx + gw * 0.4, seaY);
            ctx.lineTo(gx + gw * 1.4 + 16, c.y + spanH * 0.96); ctx.lineTo(gx - gw * 0.6 + 16, c.y + spanH * 0.96);
            ctx.closePath(); ctx.fill();
          }

          // 30 Rising glowing cryogenic micro-bubbles with inner specular crescents
          for (let b = 0; b < 30; b++) {
            const bf = (tSec * (0.20 + (b % 5) * 0.055) + hash01(b * 13 + 7)) % 1;
            const bx = c.x + spanW * (0.08 + hash01(b * 29 + 3) * 0.84) + Math.sin(tSec * 2.2 + b) * 8;
            const byB = lerp(c.y + spanH * 0.90, c.y + spanH * 0.08, bf);
            const ba = Math.sin(bf * Math.PI) * 0.86;
            const bRad = (mobile ? 1.6 : 2.5) + (b % 4) * 1.15;
            ctx.strokeStyle = b % 2 === 0 ? `rgba(255,240,188,${ba.toFixed(3)})` : `rgba(170,234,255,${ba.toFixed(3)})`;
            ctx.lineWidth = 1.0;
            ctx.beginPath(); ctx.arc(bx, byB, bRad, 0, Math.PI * 2); ctx.stroke();
            ctx.fillStyle = `rgba(255,255,255,${(ba * 0.82).toFixed(3)})`;
            ctx.beginPath(); ctx.arc(bx - bRad * 0.32, byB - bRad * 0.32, bRad * 0.30, 0, Math.PI * 2); ctx.fill();
          }

        } else {
          // 01 / H (PLASMA) — Protostellar Fusion Accretion Disk + Bipolar Mach Shock-Diamond Relativistic Jets + Magnetic Flux Ropes
          const hGlow = ctx.createRadialGradient(cx, focalY, scR * 0.06, cx, focalY, Math.max(spanW, spanH) * 0.84);
          hGlow.addColorStop(0, 'rgba(255,96,158,0.40)');
          hGlow.addColorStop(0.35, 'rgba(68,224,255,0.24)');
          hGlow.addColorStop(0.72, 'rgba(104,24,132,0.18)');
          hGlow.addColorStop(1, 'rgba(6,8,20,0)');
          ctx.fillStyle = hGlow;
          ctx.fillRect(c.x, c.y, spanW, spanH);

          // 8 Full-Height H-alpha (656nm crimson) & H-beta (486nm electric cyan) Magnetic Flux Ropes
          ctx.lineCap = 'round';
          for (let r = 0; r < 8; r++) {
            const isAlpha = r % 2 === 0;
            const spd = (isAlpha ? 1.32 : -1.22) * (0.82 + (r % 4) * 0.14);
            const traceArc = () => {
              ctx.beginPath();
              for (let s = 0; s <= 52; s++) {
                const u = s / 52;
                const y = lerp(c.y - 10, c.y + spanH + 10, u);
                const pinch = 0.18 + 0.82 * Math.abs(u - 0.43);
                const x = cx + Math.sin(u * Math.PI * (2.5 + (r % 3) * 0.7) + tSec * spd + r * 0.95) * spanW * 0.46 * pinch;
                if (s === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
              }
            };
            traceArc();
            ctx.strokeStyle = isAlpha ? 'rgba(255,58,124,0.16)' : 'rgba(56,226,255,0.15)';
            ctx.lineWidth = mobile ? 14 : 26;
            ctx.stroke();
            traceArc();
            ctx.strokeStyle = isAlpha ? 'rgba(255,142,188,0.82)' : 'rgba(160,245,255,0.80)';
            ctx.lineWidth = r < 2 ? (mobile ? 1.8 : 2.5) : (mobile ? 1.1 : 1.6);
            ctx.stroke();
          }

          ctx.save();
          ctx.translate(cx, focalY);

          // Quantum Balmer orbital calibration rings (n=3->2 crimson & n=4->2 cyan)
          [0.92, 1.32, 1.68].forEach((rf, ri) => {
            const rr = scR * rf;
            ctx.strokeStyle = ri === 0 ? 'rgba(255,132,180,0.24)' : ri === 1 ? 'rgba(120,236,255,0.20)' : 'rgba(210,185,255,0.13)';
            ctx.lineWidth = 0.85;
            ctx.setLineDash(ri === 1 ? [5, 5] : []);
            ctx.beginPath(); ctx.arc(0, 0, rr, 0, Math.PI * 2); ctx.stroke();
            ctx.setLineDash([]);
            const ma = tSec * (0.45 - ri * 0.12) * (ri % 2 === 0 ? 1 : -1) + ri * 2.0;
            ctx.fillStyle = ri === 0 ? '#ff6496' : '#58ecff';
            ctx.beginPath(); ctx.arc(Math.cos(ma) * rr, Math.sin(ma) * rr, mobile ? 2.0 : 2.8, 0, Math.PI * 2); ctx.fill();
          });

          const jetAng = -0.60 + Math.sin(tSec * 0.42) * 0.07;
          const diskRot = jetAng + Math.PI * 0.5;
          const diskRx = scR * 1.48, diskRy = scR * 0.42;

          // 3D Tilted Relativistic Accretion Disk — BACK HALF (passes behind the ignition core)
          ctx.save();
          ctx.rotate(diskRot);
          for (let d = 0; d < 4; d++) {
            const frac = 0.62 + d * 0.15;
            ctx.strokeStyle = d % 2 === 0 ? `rgba(255,78,136,${(0.32 - d * 0.05).toFixed(3)})` : `rgba(88,224,255,${(0.28 - d * 0.04).toFixed(3)})`;
            ctx.lineWidth = (mobile ? 5 : 9) * (1 - d * 0.16);
            ctx.beginPath(); ctx.ellipse(0, 0, diskRx * frac, diskRy * frac, 0, Math.PI, Math.PI * 2); ctx.stroke();
          }
          ctx.restore();

          // Collimated Bipolar Relativistic Polar Jets with Marching Mach Shock-Diamond Knots
          ctx.save();
          ctx.rotate(jetAng);
          const jetLen = Math.max(spanW, spanH) * 0.74;
          const sheathG = ctx.createLinearGradient(-jetLen, 0, jetLen, 0);
          sheathG.addColorStop(0, 'rgba(64,228,255,0)');
          sheathG.addColorStop(0.28, 'rgba(82,232,255,0.24)');
          sheathG.addColorStop(0.5, 'rgba(255,255,255,0.72)');
          sheathG.addColorStop(0.72, 'rgba(255,96,158,0.28)');
          sheathG.addColorStop(1, 'rgba(255,58,124,0)');
          ctx.strokeStyle = sheathG; ctx.lineWidth = mobile ? 14 : 24;
          ctx.beginPath(); ctx.moveTo(-jetLen, 0); ctx.lineTo(jetLen, 0); ctx.stroke();

          const coreJetG = ctx.createLinearGradient(-jetLen, 0, jetLen, 0);
          coreJetG.addColorStop(0, 'rgba(92,238,255,0)');
          coreJetG.addColorStop(0.25, 'rgba(145,244,255,0.62)');
          coreJetG.addColorStop(0.5, '#ffffff');
          coreJetG.addColorStop(0.75, 'rgba(255,148,192,0.65)');
          coreJetG.addColorStop(1, 'rgba(255,82,140,0)');
          ctx.strokeStyle = coreJetG; ctx.lineWidth = mobile ? 3.0 : 5.0;
          ctx.beginPath(); ctx.moveTo(-jetLen, 0); ctx.lineTo(jetLen, 0); ctx.stroke();

          // 10 Marching Mach Shock-Diamond pressure knots along both bipolar jet axes
          for (let mk = 0; mk < 5; mk++) {
            const mf = (tSec * 0.55 + mk / 5) % 1;
            const dist = scR * 0.25 + mf * jetLen * 0.72;
            const ma = Math.sin(mf * Math.PI) * 0.94;
            const mLen = (mobile ? 8 : 14) * (1 - mf * 0.35);
            const mWid = (mobile ? 3.2 : 5.4) * (1 - mf * 0.35);
            [-1, 1].forEach(dir => {
              const kx = dir * dist;
              ctx.fillStyle = dir < 0 ? `rgba(185,248,255,${ma.toFixed(3)})` : `rgba(255,192,218,${ma.toFixed(3)})`;
              ctx.beginPath();
              ctx.moveTo(kx - mLen, 0); ctx.lineTo(kx, -mWid); ctx.lineTo(kx + mLen, 0); ctx.lineTo(kx, mWid);
              ctx.closePath(); ctx.fill();
            });
          }
          ctx.restore();

          // Expanding Dual Balmer Ignition Shockwaves
          for (let w = 0; w < 2; w++) {
            const igT = (tSec * 0.46 + w * 0.5) % 1;
            const igR = scR * (0.20 + easeOutCubic(igT) * 1.58);
            const igA = (1 - igT) * (1 - igT);
            ctx.strokeStyle = w === 0 ? `rgba(255,118,172,${(0.62 * igA).toFixed(3)})` : `rgba(115,240,255,${(0.56 * igA).toFixed(3)})`;
            ctx.lineWidth = 1.5;
            ctx.beginPath(); ctx.arc(0, 0, igR, 0, Math.PI * 2); ctx.stroke();
          }

          // Blazing Multi-Layer Protostellar Supernova Core
          const cPulse = 1 + 0.16 * Math.sin(tSec * 2.9);
          const coreG = ctx.createRadialGradient(0, 0, 1, 0, 0, scR * 0.72 * cPulse);
          coreG.addColorStop(0, '#ffffff');
          coreG.addColorStop(0.20, 'rgba(185,248,255,0.92)');
          coreG.addColorStop(0.48, 'rgba(255,82,146,0.52)');
          coreG.addColorStop(1, 'rgba(255,58,124,0)');
          ctx.fillStyle = coreG;
          ctx.beginPath(); ctx.arc(0, 0, scR * 0.72 * cPulse, 0, Math.PI * 2); ctx.fill();
          drawFourPointStar(ctx, 0, 0, scR * 0.48 * cPulse, '#ffffff');

          // 3D Tilted Relativistic Accretion Disk — FRONT HALF (Doppler blue-shifted left, red-shifted right)
          ctx.save();
          ctx.rotate(diskRot);
          const dg = ctx.createLinearGradient(-diskRx, 0, diskRx, 0);
          dg.addColorStop(0, 'rgba(98,238,255,0.88)');
          dg.addColorStop(0.32, 'rgba(225,250,255,0.95)');
          dg.addColorStop(0.50, 'rgba(255,246,214,0.98)');
          dg.addColorStop(0.72, 'rgba(255,134,178,0.92)');
          dg.addColorStop(1, 'rgba(255,62,126,0.82)');
          for (let d = 0; d < 4; d++) {
            const frac = 0.62 + d * 0.15;
            ctx.strokeStyle = d === 1 ? dg : (d % 2 === 0 ? 'rgba(255,236,245,0.48)' : 'rgba(135,240,255,0.42)');
            ctx.lineWidth = d === 1 ? (mobile ? 3.8 : 6.4) : (mobile ? 1.5 : 2.4);
            ctx.beginPath(); ctx.ellipse(0, 0, diskRx * frac, diskRy * frac, 0, 0, Math.PI); ctx.stroke();
          }
          // 14 Bright orbiting plasma clumps along the accretion disk
          for (let cl = 0; cl < 14; cl++) {
            const ca = tSec * (1.8 + (cl % 3) * 0.45) + (cl / 14) * Math.PI * 2;
            const cFrac = 0.64 + (cl % 4) * 0.14;
            const cxP = Math.cos(ca) * diskRx * cFrac, cyP = Math.sin(ca) * diskRy * cFrac;
            const front = Math.sin(ca) >= 0;
            ctx.fillStyle = cxP < 0 ? `rgba(175,248,255,${front ? 0.96 : 0.45})` : `rgba(255,176,208,${front ? 0.94 : 0.42})`;
            ctx.beginPath(); ctx.arc(cxP, cyP, (mobile ? 1.7 : 2.6) * (front ? 1.15 : 0.75), 0, Math.PI * 2); ctx.fill();
          }
          ctx.restore();

          // 36 Spiraling Ionized Hydrogen Plasma Sparks with Velocity Trails
          for (let sp = 0; sp < 36; sp++) {
            const pf = (tSec * (0.26 + (sp % 4) * 0.06) + sp / 36) % 1;
            const pa = sp * 1.72 + pf * 5.2;
            const pr = scR * (0.14 + pf * 1.52);
            const paPrev = pa - 0.14;
            const prPrev = Math.max(4, pr - scR * 0.08);
            const paA = Math.sin(pf * Math.PI) * 0.92;
            ctx.strokeStyle = sp % 2 === 0 ? `rgba(255,134,182,${(paA * 0.72).toFixed(3)})` : `rgba(128,242,255,${(paA * 0.72).toFixed(3)})`;
            ctx.lineWidth = mobile ? 1.2 : 1.7;
            ctx.beginPath();
            ctx.moveTo(Math.cos(paPrev) * prPrev, Math.sin(paPrev) * prPrev);
            ctx.lineTo(Math.cos(pa) * pr, Math.sin(pa) * pr);
            ctx.stroke();
            ctx.fillStyle = `rgba(255,255,255,${paA.toFixed(3)})`;
            ctx.beginPath(); ctx.arc(Math.cos(pa) * pr, Math.sin(pa) * pr, mobile ? 1.2 : 1.8, 0, Math.PI * 2); ctx.fill();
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

      // Deep midnight-observatory radial field
      const g = ctx.createRadialGradient(W * 0.5, H * 0.46, 12, W * 0.5, H * 0.5, Math.max(W, H) * 0.78);
      g.addColorStop(0, '#0e1d44'); g.addColorStop(0.52, '#060d22'); g.addColorStop(1, '#02040a');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);

      const cxAll = W * 0.5, cyAll = H * 0.5;
      const warpFactor = phase === 'enter' ? (1 - p * 0.65) : (phase === 'exit' ? 0.35 + p * 0.9 : 0.22);
      const anchors = [];

      parts.forEach(st => {
        st.z -= st.speed * 0.011 * (0.6 + warpFactor * 1.9);
        if (st.z <= 0.08) st.z = 1.0;
        const rNow = (st.dist / st.z) * Math.min(W, H) * 0.42;
        const rPrev = (st.dist / Math.min(1.05, st.z + 0.04 * (0.4 + warpFactor * 2.1))) * Math.min(W, H) * 0.42;
        const x = cxAll + Math.cos(st.ang) * rNow, y = cyAll + Math.sin(st.ang) * rNow;
        const px = cxAll + Math.cos(st.ang) * rPrev, py = cyAll + Math.sin(st.ang) * rPrev;
        const alpha = clamp(1.0 - st.z, 0.10, 0.62);

        ctx.strokeStyle = `hsla(${st.hue}, 88%, 86%, ${alpha * 0.40})`;
        ctx.lineWidth = st.r * (0.55 + (1 - st.z) * 0.55);
        ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(x, y); ctx.stroke();

        ctx.fillStyle = `rgba(240,247,255,${alpha})`;
        ctx.beginPath(); ctx.arc(x, y, st.r * 0.82, 0, Math.PI * 2); ctx.fill();

        if (st.anchor && x > 40 && x < W - 40 && y > 40 && y < H - 40) anchors.push({ x, y, a: alpha });
      });

      ctx.lineWidth = 0.7;
      for (let i = 0; i < anchors.length; i++) {
        for (let j = i + 1; j < anchors.length; j++) {
          const d = Math.hypot(anchors[i].x - anchors[j].x, anchors[i].y - anchors[j].y);
          if (d < Math.min(W, H) * 0.20) {
            ctx.strokeStyle = `rgba(155,195,255,${(1 - d / (Math.min(W, H) * 0.20)) * 0.18})`;
            ctx.beginPath(); ctx.moveTo(anchors[i].x, anchors[i].y); ctx.lineTo(anchors[j].x, anchors[j].y); ctx.stroke();
          }
        }
      }

      const bodies = [
        { code: '01', name: 'ASTRA', ver: '6.3', ra: 'α 06h 45m', sub: 'Sirius α · Canis Major Chart', kind: 'astra' },
        { code: '02', name: 'SOL', ver: '6.2', ra: '5778 K · LIMB', sub: 'Helios · Coronal Prominences', kind: 'sol' },
        { code: '03', name: 'TERRA', ver: '6.1', ra: 'LEO 408 KM', sub: 'Orbital Airglow · Aurora Horizon', kind: 'terra' },
        { code: '04', name: 'LUNA', ver: '6', ra: 'T 29.53 D', sub: 'Synodic Almanac · Tidal Wave', kind: 'luna' }
      ];

      const drawPhaseDisc = (x, y, r, phaseFrac, highlight) => {
        ctx.save();
        ctx.translate(x, y);
        ctx.fillStyle = '#070e22';
        ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();

        ctx.save();
        ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.clip();
        const litCol = highlight ? '#faf4e6' : 'rgba(236,231,218,0.88)';
        ctx.fillStyle = litCol;

        if (phaseFrac > 0.02 && phaseFrac < 0.98) {
          if (Math.abs(phaseFrac - 0.5) < 0.03) {
            const mg = ctx.createRadialGradient(-r * 0.22, -r * 0.2, r * 0.08, 0, 0, r);
            mg.addColorStop(0, '#fffcf2'); mg.addColorStop(0.72, '#dfd8c6'); mg.addColorStop(1, '#b5ae9e');
            ctx.fillStyle = mg;
            ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
            if (r >= 14) {
              ctx.fillStyle = 'rgba(72,78,98,0.22)';
              [
                [-0.30, -0.20, 0.28, 0.22, -0.3],
                [0.24, -0.14, 0.24, 0.20, 0.2],
                [-0.22, 0.24, 0.22, 0.16, 0.15],
                [0.14, 0.28, 0.16, 0.14, -0.2]
              ].forEach(([mx, my, rx, ry, rot]) => {
                ctx.beginPath(); ctx.ellipse(mx * r, my * r, rx * r, ry * r, rot, 0, Math.PI * 2); ctx.fill();
              });
            }
          } else {
            const waxing = phaseFrac < 0.5;
            const k = waxing ? (phaseFrac / 0.5) : ((1 - phaseFrac) / 0.5);
            ctx.beginPath();
            ctx.arc(0, 0, r, waxing ? -Math.PI / 2 : Math.PI / 2, waxing ? Math.PI / 2 : -Math.PI / 2);
            ctx.fill();
            const ex = Math.abs(1 - 2 * k) * r;
            ctx.fillStyle = k < 0.5 ? '#070e22' : litCol;
            ctx.beginPath();
            ctx.ellipse(0, 0, ex, r, 0, 0, Math.PI * 2);
            ctx.fill();
            if (r >= 14) {
              ctx.fillStyle = 'rgba(72,78,98,0.18)';
              ctx.beginPath(); ctx.ellipse((waxing ? 0.24 : -0.24) * r, -0.16 * r, 0.24 * r, 0.20 * r, 0.2, 0, Math.PI * 2); ctx.fill();
            }
          }
        }
        ctx.restore();

        ctx.strokeStyle = highlight ? 'rgba(243,210,140,0.78)' : 'rgba(210,226,252,0.34)';
        ctx.lineWidth = highlight ? 1.15 : 0.75;
        ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      };

      for (let i = 0; i < 4; i++) {
        const c = quadCell(i, W, H);
        const colP = easeOutCubic(clamp((tSec - i * 0.055) / 0.42, 0, 1));
        const b = bodies[i];
        const cx = c.x + c.w * 0.5;
        const padX = c.x + (mobile ? 14 : 26);
        const rightX = c.x + c.w - (mobile ? 14 : 26);

        ctx.save();
        ctx.beginPath(); ctx.rect(c.x, c.y, c.w + 0.5, c.h + 0.5); ctx.clip();

        ctx.fillStyle = i % 2 === 0 ? 'rgba(4,9,22,0.36)' : 'rgba(9,16,36,0.18)';
        ctx.fillRect(c.x, c.y, c.w + 1, c.h + 1);

        // Starlight-gold column dividers
        ctx.strokeStyle = 'rgba(243,210,140,0.18)'; ctx.lineWidth = 1;
        if (!mobile && i > 0) {
          ctx.beginPath();
          ctx.moveTo(Math.round(c.x) + 0.5, 0); ctx.lineTo(Math.round(c.x) + 0.5, H);
          ctx.stroke();
        } else if (mobile) {
          ctx.strokeRect(c.x + 0.5, c.y + 0.5, c.w - 1, c.h - 1);
        }

        ctx.globalAlpha = colP;

        // Top metadata row (rendered AFTER macro artwork so it stays crisp over the blazing Sun)
        const topBase = c.y + (mobile ? 22 : 44) + (c.y === 0 ? quadTopInset : 0);

        // Upper-to-mid unframed macro astronomical showcase zone
        const zoneTop = mobile ? (i < 2 ? topBase + 16 : c.y + 72) : topBase + 22;
        const zoneBot = mobile ? (i < 2 ? c.y + c.h - 24 : c.y + c.h - 102) : H * 0.43;
        const zoneH = Math.max(110, zoneBot - zoneTop);
        const zoneMidY = zoneTop + zoneH * 0.5;

        if (b.kind === 'astra') {
          // 01 / ASTRA — Unframed Full-Column Deep-Sky Star Chart (Canis Major + RA/Dec Curved Grid)
          ctx.save();
          ctx.strokeStyle = 'rgba(165,205,255,0.12)'; ctx.lineWidth = 0.75;
          for (let gRow = 0; gRow < 4; gRow++) {
            const gy = zoneTop + zoneH * (0.14 + gRow * 0.25);
            ctx.beginPath();
            ctx.moveTo(c.x, gy + 10);
            ctx.quadraticCurveTo(cx, gy - 14, c.x + c.w, gy + 10);
            ctx.stroke();
          }
          for (let gCol = 1; gCol <= 3; gCol++) {
            const gx = c.x + c.w * (gCol * 0.25);
            ctx.beginPath();
            ctx.moveTo(gx + (gCol - 2) * 14, zoneTop - 8);
            ctx.quadraticCurveTo(gx, zoneMidY, gx - (gCol - 2) * 14, zoneBot + 14);
            ctx.stroke();
          }

          // Seamless elliptical Milky Way nebula wash (zero hard box edges)
          const mw = ctx.createRadialGradient(cx, zoneMidY, 10, cx, zoneMidY, Math.max(c.w, zoneH) * 0.62);
          mw.addColorStop(0, 'rgba(145,192,255,0.11)');
          mw.addColorStop(0.6, 'rgba(110,160,240,0.04)');
          mw.addColorStop(1, 'rgba(110,160,240,0)');
          ctx.fillStyle = mw;
          ctx.beginPath(); ctx.arc(cx, zoneMidY, Math.max(c.w, zoneH) * 0.62, 0, Math.PI * 2); ctx.fill();

          const stars = [
            { x: 0.44, y: 0.24, r: mobile ? 4.2 : 5.4, name: 'α Sirius', hero: true },
            { x: 0.20, y: 0.34, r: 2.6, name: 'β Mirzam' },
            { x: 0.62, y: 0.16, r: 2.0, name: 'γ' },
            { x: 0.56, y: 0.44, r: 2.2, name: 'ο²' },
            { x: 0.52, y: 0.66, r: 3.1, name: 'δ Wezen' },
            { x: 0.34, y: 0.80, r: 3.4, name: 'ε Adhara', subHero: true },
            { x: 0.18, y: 0.86, r: 2.1, name: 'ζ' },
            { x: 0.78, y: 0.78, r: 2.5, name: 'η Aludra' }
          ];
          const pts = stars.map(s => ({
            ...s,
            px: c.x + c.w * s.x,
            py: zoneTop + zoneH * s.y
          }));

          const edges = [[0, 1], [0, 2], [0, 3], [3, 4], [4, 5], [5, 6], [4, 7]];
          ctx.strokeStyle = 'rgba(243,210,140,0.44)'; ctx.lineWidth = 0.95;
          ctx.beginPath();
          edges.forEach(([a, bb]) => {
            ctx.moveTo(pts[a].px, pts[a].py);
            ctx.lineTo(pts[bb].px, pts[bb].py);
          });
          ctx.stroke();

          // Traveling starlight telemetry pulse along Canis Major spine
          const spine = [1, 0, 3, 4, 5, 6];
          const sigPos = (tSec * 0.95) % (spine.length - 1);
          const segIdx = Math.floor(sigPos);
          const segF = sigPos - segIdx;
          const pA = pts[spine[segIdx]], pB = pts[spine[segIdx + 1]];
          const sigX = lerp(pA.px, pB.px, segF), sigY = lerp(pA.py, pB.py, segF);
          const tailF = Math.max(0, segF - 0.35);
          const tailX = lerp(pA.px, pB.px, tailF), tailY = lerp(pA.py, pB.py, tailF);
          const sg = ctx.createLinearGradient(tailX, tailY, sigX, sigY);
          sg.addColorStop(0, 'rgba(243,210,140,0)');
          sg.addColorStop(1, 'rgba(255,250,232,0.92)');
          ctx.strokeStyle = sg; ctx.lineWidth = 1.9;
          ctx.beginPath(); ctx.moveTo(tailX, tailY); ctx.lineTo(sigX, sigY); ctx.stroke();
          ctx.fillStyle = '#fffdf4';
          ctx.beginPath(); ctx.arc(sigX, sigY, 2.2, 0, Math.PI * 2); ctx.fill();

          // Periodic slender meteor streak across upper sky
          const mCycle = (tSec * 0.28) % 1;
          if (mCycle < 0.24) {
            const mf = easeOutCubic(mCycle / 0.24);
            const mx0 = c.x + c.w * 0.92, my0 = zoneTop + zoneH * 0.06;
            const mx1 = c.x + c.w * 0.30, my1 = zoneTop + zoneH * 0.34;
            const hx = lerp(mx0, mx1, mf), hy = lerp(my0, my1, mf);
            const tx = lerp(mx0, mx1, Math.max(0, mf - 0.24)), ty = lerp(my0, my1, Math.max(0, mf - 0.24));
            const ma = Math.sin((mCycle / 0.24) * Math.PI);
            const mg = ctx.createLinearGradient(tx, ty, hx, hy);
            mg.addColorStop(0, 'rgba(180,220,255,0)');
            mg.addColorStop(1, `rgba(255,252,240,${(0.86 * ma).toFixed(3)})`);
            ctx.strokeStyle = mg; ctx.lineWidth = 1.3;
            ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(hx, hy); ctx.stroke();
            ctx.fillStyle = `rgba(255,255,255,${(0.95 * ma).toFixed(3)})`;
            ctx.beginPath(); ctx.arc(hx, hy, 1.5, 0, Math.PI * 2); ctx.fill();
          }

          // Sirius rotating astronomical reticle
          const s0 = pts[0];
          const retR = mobile ? 16 : 24;
          ctx.strokeStyle = 'rgba(243,210,140,0.36)'; ctx.lineWidth = 0.8;
          ctx.beginPath(); ctx.arc(s0.px, s0.py, retR, 0, Math.PI * 2); ctx.stroke();
          ctx.strokeStyle = 'rgba(243,210,140,0.58)'; ctx.lineWidth = 0.9;
          for (let tk = 0; tk < 4; tk++) {
            const ta = tSec * 0.22 + (tk * Math.PI) / 2;
            ctx.beginPath();
            ctx.moveTo(s0.px + Math.cos(ta) * (retR - 3), s0.py + Math.sin(ta) * (retR - 3));
            ctx.lineTo(s0.px + Math.cos(ta) * (retR + 4), s0.py + Math.sin(ta) * (retR + 4));
            ctx.stroke();
          }

          pts.forEach((pt, idx) => {
            const distToSig = Math.hypot(pt.px - sigX, pt.py - sigY);
            const boost = Math.max(0, 1 - distToSig / 42) * 0.32;
            const tw = 0.86 + 0.14 * Math.sin(tSec * 2.4 + idx * 1.3) + boost;
            if (pt.hero || pt.subHero) {
              const hr = (pt.hero ? (mobile ? 28 : 44) : (mobile ? 14 : 22)) * (1 + boost * 0.45);
              const hg = ctx.createRadialGradient(pt.px, pt.py, 1, pt.px, pt.py, hr);
              hg.addColorStop(0, 'rgba(255,253,245,0.95)');
              hg.addColorStop(0.28, pt.hero ? 'rgba(175,220,255,0.48)' : 'rgba(243,210,140,0.34)');
              hg.addColorStop(1, 'rgba(140,190,255,0)');
              ctx.fillStyle = hg;
              ctx.beginPath(); ctx.arc(pt.px, pt.py, hr, 0, Math.PI * 2); ctx.fill();

              const spk = pt.hero ? (mobile ? 24 : 38) * tw : (mobile ? 11 : 17) * tw;
              ctx.strokeStyle = pt.hero ? 'rgba(255,252,240,0.88)' : 'rgba(225,238,255,0.62)';
              ctx.lineWidth = pt.hero ? 1.15 : 0.85;
              ctx.beginPath();
              ctx.moveTo(pt.px - spk, pt.py); ctx.lineTo(pt.px + spk, pt.py);
              ctx.moveTo(pt.px, pt.py - spk); ctx.lineTo(pt.px, pt.py + spk);
              ctx.stroke();
              drawFourPointStar(ctx, pt.px, pt.py, pt.r * (1.9 + boost * 0.6), '#ffffff');
            } else {
              ctx.fillStyle = `rgba(235,244,255,${Math.min(1, 0.86 * tw)})`;
              ctx.beginPath(); ctx.arc(pt.px, pt.py, pt.r * (1 + boost * 0.5), 0, Math.PI * 2); ctx.fill();
            }

            if (!mobile && pt.name.length > 2) {
              ctx.fillStyle = pt.hero ? 'rgba(255,245,214,0.88)' : 'rgba(195,220,252,0.58)';
              ctx.font = `italic 400 ${pt.hero ? 12.5 : 11}px ${serifFont}`;
              ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
              ctx.fillText(pt.name, pt.px + (pt.hero ? 14 : 8), pt.py - (pt.hero ? 10 : 4));
            }
          });
          ctx.restore();

        } else if (b.kind === 'sol') {
          // 02 / SOL — Macro Cropped Solar Limb + Erupting Coronal Prominence Arches
          ctx.save();
          const sunR = mobile ? c.w * 0.92 : c.w * 1.02;
          const sx = c.x + c.w * 0.84;
          const sy = zoneTop - sunR * 0.56;

          const corona = ctx.createRadialGradient(sx, sy, sunR * 0.88, sx, sy, sunR * 1.58);
          corona.addColorStop(0, 'rgba(255,198,102,0.42)');
          corona.addColorStop(0.32, 'rgba(245,134,54,0.18)');
          corona.addColorStop(0.70, 'rgba(180,75,35,0.05)');
          corona.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = corona;
          ctx.beginPath(); ctx.arc(sx, sy, sunR * 1.58, 0, Math.PI * 2); ctx.fill();

          for (let r = 0; r < 14; r++) {
            const ang = Math.PI * 0.56 + (r / 13) * (Math.PI * 0.44);
            const sway = Math.sin(tSec * 0.85 + r * 0.9) * 0.022;
            const ext = 0.08 * Math.sin(tSec * 1.25 + r * 0.75);
            const len = sunR * (1.26 + (r % 3) * 0.14 + ext);
            const x1 = sx + Math.cos(ang) * sunR * 0.99;
            const y1 = sy + Math.sin(ang) * sunR * 0.99;
            const x2 = sx + Math.cos(ang + sway) * len;
            const y2 = sy + Math.sin(ang + sway) * len;
            const rg = ctx.createLinearGradient(x1, y1, x2, y2);
            rg.addColorStop(0, `rgba(255,226,160,${(0.38 + 0.16 * Math.sin(tSec * 1.6 + r)).toFixed(3)})`);
            rg.addColorStop(1, 'rgba(255,160,80,0)');
            ctx.strokeStyle = rg;
            ctx.lineWidth = r % 3 === 0 ? 1.65 : 0.85;
            ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
          }

          const loops = [
            { a1: 2.02, a2: 2.34, h: 0.24, col: 'rgba(255,176,92,0.72)', lw: 1.8, spd: 0.26, knots: 2 },
            { a1: 2.06, a2: 2.30, h: 0.16, col: 'rgba(255,224,158,0.58)', lw: 1.1, spd: -0.32, knots: 1 },
            { a1: 2.48, a2: 2.74, h: 0.18, col: 'rgba(255,148,74,0.62)', lw: 1.4, spd: 0.29, knots: 2 },
            { a1: 1.78, a2: 1.96, h: 0.14, col: 'rgba(255,212,135,0.52)', lw: 1.1, spd: -0.35, knots: 1 }
          ];
          const evalBez = (t, p0, p1, p2, p3) => {
            const inv = 1 - t;
            return inv * inv * inv * p0 + 3 * inv * inv * t * p1 + 3 * inv * t * t * p2 + t * t * t * p3;
          };
          loops.forEach((lp, li) => {
            const pulse = 1 + 0.08 * Math.sin(tSec * 1.9 + li * 1.4);
            const x1 = sx + Math.cos(lp.a1) * sunR * 0.995;
            const y1 = sy + Math.sin(lp.a1) * sunR * 0.995;
            const x2 = sx + Math.cos(lp.a2) * sunR * 0.995;
            const y2 = sy + Math.sin(lp.a2) * sunR * 0.995;
            const apexR = sunR * (1 + lp.h * pulse);
            const cx1 = sx + Math.cos(lp.a1 + 0.04) * apexR;
            const cy1 = sy + Math.sin(lp.a1 + 0.04) * apexR;
            const cx2 = sx + Math.cos(lp.a2 - 0.04) * apexR;
            const cy2 = sy + Math.sin(lp.a2 - 0.04) * apexR;
            ctx.strokeStyle = lp.col; ctx.lineWidth = lp.lw;
            ctx.beginPath();
            ctx.moveTo(x1, y1);
            ctx.bezierCurveTo(cx1, cy1, cx2, cy2, x2, y2);
            ctx.stroke();

            // Multi-stream bidirectional plasma knots with trailing luminous arc
            for (let k = 0; k < lp.knots; k++) {
              let kt = ((tSec * lp.spd + k / lp.knots + li * 0.23) % 1 + 1) % 1;
              const prevT = clamp(kt - (lp.spd > 0 ? 0.09 : -0.09), 0, 1);
              const kx = evalBez(kt, x1, cx1, cx2, x2), ky = evalBez(kt, y1, cy1, cy2, y2);
              const px = evalBez(prevT, x1, cx1, cx2, x2), py = evalBez(prevT, y1, cy1, cy2, y2);
              ctx.strokeStyle = 'rgba(255,244,205,0.72)'; ctx.lineWidth = li === 0 ? 2.1 : 1.5;
              ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(kx, ky); ctx.stroke();
              ctx.fillStyle = '#fffdf0';
              ctx.beginPath(); ctx.arc(kx, ky, li === 0 ? 2.5 : 1.9, 0, Math.PI * 2); ctx.fill();
            }
          });

          const pg = ctx.createRadialGradient(sx - sunR * 0.15, sy - sunR * 0.1, sunR * 0.35, sx, sy, sunR);
          pg.addColorStop(0, '#fffef4');
          pg.addColorStop(0.68, '#ffe69e');
          pg.addColorStop(0.90, '#f0a03a');
          pg.addColorStop(0.98, '#c95e1a');
          pg.addColorStop(1, '#fff2c4');
          ctx.fillStyle = pg;
          ctx.beginPath(); ctx.arc(sx, sy, sunR, 0, Math.PI * 2); ctx.fill();

          // Breathing chromospheric flare blooms on the solar limb
          [2.16, 2.60].forEach((fa, fi) => {
            const fPulse = 0.55 + 0.45 * Math.sin(tSec * 2.1 + fi * 2.4);
            const fx = sx + Math.cos(fa) * sunR, fy = sy + Math.sin(fa) * sunR;
            const fr = (mobile ? 18 : 28) * (0.75 + 0.35 * fPulse);
            const fg = ctx.createRadialGradient(fx, fy, 1, fx, fy, fr);
            fg.addColorStop(0, `rgba(255,252,235,${(0.75 * fPulse).toFixed(3)})`);
            fg.addColorStop(0.45, `rgba(255,196,105,${(0.32 * fPulse).toFixed(3)})`);
            fg.addColorStop(1, 'rgba(255,140,60,0)');
            ctx.fillStyle = fg;
            ctx.beginPath(); ctx.arc(fx, fy, fr, 0, Math.PI * 2); ctx.fill();
          });

          ctx.strokeStyle = 'rgba(255,244,210,0.88)'; ctx.lineWidth = 1.6;
          ctx.beginPath(); ctx.arc(sx, sy, sunR, Math.PI * 0.52, Math.PI * 1.05); ctx.stroke();
          ctx.restore();

        } else if (b.kind === 'terra') {
          // 03 / TERRA — Orbital Cupola View: Curved Blue Airglow Horizon + Silky Aurora Curtains + Ground-Track Wave
          ctx.save();
          const earthR = mobile ? c.w * 1.75 : c.w * 2.05;
          const ex = cx;
          const limbApexY = zoneTop + zoneH * 0.72;
          const ey = limbApexY + earthR;

          // Organic, layered silky aurora borealis ribbons (no rigid bars)
          for (let layer = 0; layer < 2; layer++) {
            ctx.beginPath();
            const steps = 42;
            const yOff = layer === 0 ? 0 : 12;
            for (let s = 0; s <= steps; s++) {
              const f = s / steps;
              const ax = c.x + f * c.w;
              const dx = ax - ex;
              const limbY = ey - Math.sqrt(Math.max(1, earthR * earthR - dx * dx));
              const h = (mobile ? 34 : 58) + Math.sin(f * Math.PI * 3.2 + tSec * 0.9 + layer * 2.1) * 18 + Math.cos(f * Math.PI * 7.0 - tSec * 0.6) * 8;
              const env = Math.sin(f * Math.PI);
              const py = limbY - 4 - h * (0.35 + 0.65 * env) - yOff;
              if (s === 0) ctx.moveTo(ax, py); else ctx.lineTo(ax, py);
            }
            for (let s = steps; s >= 0; s--) {
              const f = s / steps;
              const ax = c.x + f * c.w;
              const dx = ax - ex;
              const limbY = ey - Math.sqrt(Math.max(1, earthR * earthR - dx * dx));
              ctx.lineTo(ax, limbY - 2);
            }
            ctx.closePath();
            const shimmer = 0.78 + 0.22 * Math.sin(tSec * 1.35 + layer * 1.9);
            const ag = ctx.createLinearGradient(0, limbApexY - (mobile ? 64 : 108), 0, limbApexY + 10);
            ag.addColorStop(0, 'rgba(90,170,255,0)');
            ag.addColorStop(0.45, layer === 0 ? `rgba(64,238,196,${(0.20 * shimmer).toFixed(3)})` : `rgba(92,210,255,${(0.16 * shimmer).toFixed(3)})`);
            ag.addColorStop(0.85, layer === 0 ? `rgba(72,248,188,${(0.38 * shimmer).toFixed(3)})` : `rgba(62,195,255,${(0.25 * shimmer).toFixed(3)})`);
            ag.addColorStop(1, 'rgba(72,248,188,0)');
            ctx.fillStyle = ag;
            ctx.fill();
          }

          // Electric-blue atmospheric airglow halo strictly ABOVE the horizon arc (annular ribbon, zero bleed below)
          const atmR = earthR + (mobile ? 34 : 56);
          const atm = ctx.createRadialGradient(ex, ey, earthR, ex, ey, atmR);
          atm.addColorStop(0, 'rgba(205,240,255,0.88)');
          atm.addColorStop(0.20, 'rgba(72,175,255,0.48)');
          atm.addColorStop(0.55, 'rgba(32,96,215,0.16)');
          atm.addColorStop(1, 'rgba(12,35,95,0)');
          ctx.fillStyle = atm;
          ctx.beginPath();
          ctx.arc(ex, ey, atmR, Math.PI * 1.25, Math.PI * 1.75);
          ctx.arc(ex, ey, earthR, Math.PI * 1.75, Math.PI * 1.25, true);
          ctx.closePath();
          ctx.fill();

          // Dark night-side Earth body fading seamlessly into deep space (zero hard bottom seam)
          ctx.save();
          ctx.beginPath(); ctx.arc(ex, ey, earthR, 0, Math.PI * 2); ctx.clip();
          const ng = ctx.createLinearGradient(0, limbApexY, 0, limbApexY + (mobile ? 85 : 130));
          ng.addColorStop(0, 'rgba(7,18,44,0.92)');
          ng.addColorStop(0.45, 'rgba(4,9,24,0.78)');
          ng.addColorStop(1, 'rgba(4,9,24,0)');
          ctx.fillStyle = ng;
          ctx.fillRect(c.x, limbApexY - 4, c.w, mobile ? 95 : 140);

          [
            [0.24, 0.78], [0.27, 0.81], [0.29, 0.79],
            [0.54, 0.75], [0.58, 0.78], [0.61, 0.76], [0.56, 0.83],
            [0.78, 0.84], [0.82, 0.86]
          ].forEach(([cxF, cyF], ci) => {
            const twk = 0.48 + 0.52 * Math.sin(tSec * 2.2 + ci * 1.7);
            ctx.fillStyle = ci % 2 === 0
              ? `rgba(255,214,132,${(0.68 * twk).toFixed(3)})`
              : `rgba(255,196,110,${(0.48 * twk).toFixed(3)})`;
            ctx.beginPath();
            ctx.arc(c.x + c.w * cxF, zoneTop + zoneH * cyF, ci % 3 === 0 ? 1.8 : 1.15, 0, Math.PI * 2);
            ctx.fill();
          });
          ctx.restore();

          ctx.strokeStyle = 'rgba(215,244,255,0.92)'; ctx.lineWidth = 1.6;
          ctx.beginPath(); ctx.arc(ex, ey, earthR, Math.PI * 1.32, Math.PI * 1.68); ctx.stroke();

          ctx.strokeStyle = 'rgba(243,210,140,0.48)'; ctx.lineWidth = 1.0;
          ctx.setLineDash([4, 4]);
          ctx.beginPath();
          const gtAmp = mobile ? 20 : 32;
          const gtMid = zoneTop + zoneH * 0.32;
          for (let s = 0; s <= 40; s++) {
            const f = s / 40;
            const gx = c.x + f * c.w;
            const gy = gtMid + Math.sin(f * Math.PI * 2 - 0.5) * gtAmp;
            if (s === 0) ctx.moveTo(gx, gy); else ctx.lineTo(gx, gy);
          }
          ctx.stroke();
          ctx.setLineDash([]);

          // Orbiting satellite with luminous wake trail + periodic telemetry scan ring
          const satF = (tSec * 0.16) % 1;
          const satX = c.x + satF * c.w;
          const satY = gtMid + Math.sin(satF * Math.PI * 2 - 0.5) * gtAmp;
          const wakeStart = Math.max(0, satF - 0.16);
          ctx.strokeStyle = 'rgba(255,232,168,0.72)'; ctx.lineWidth = 1.8;
          ctx.beginPath();
          for (let s = 0; s <= 12; s++) {
            const f = lerp(wakeStart, satF, s / 12);
            const wx = c.x + f * c.w;
            const wy = gtMid + Math.sin(f * Math.PI * 2 - 0.5) * gtAmp;
            if (s === 0) ctx.moveTo(wx, wy); else ctx.lineTo(wx, wy);
          }
          ctx.stroke();
          ctx.fillStyle = 'rgba(130,220,255,0.14)';
          ctx.beginPath();
          ctx.moveTo(satX, satY);
          ctx.lineTo(satX - 19, satY + 48);
          ctx.lineTo(satX + 19, satY + 48);
          ctx.closePath(); ctx.fill();
          const pingT = (tSec * 0.85) % 1;
          ctx.strokeStyle = `rgba(130,228,255,${((1 - pingT) * 0.58).toFixed(3)})`;
          ctx.lineWidth = 1.0;
          ctx.beginPath(); ctx.arc(satX, satY, 3 + pingT * 18, 0, Math.PI * 2); ctx.stroke();
          ctx.fillStyle = '#fff9eb';
          ctx.beginPath(); ctx.arc(satX, satY, 2.9, 0, Math.PI * 2); ctx.fill();
          ctx.restore();

        } else if (b.kind === 'luna') {
          // 04 / LUNA — Vertical Synodic Lunar Phase Almanac Pillar + Twin Tidal-Gravity Sine Waves
          ctx.save();
          ctx.strokeStyle = 'rgba(243,210,140,0.24)'; ctx.lineWidth = 0.85;
          ctx.beginPath();
          ctx.moveTo(cx, zoneTop + 4);
          ctx.lineTo(cx, zoneBot - 4);
          ctx.stroke();

          [-1, 1].forEach((side, si) => {
            ctx.strokeStyle = si === 0 ? 'rgba(165,212,255,0.34)' : 'rgba(243,210,140,0.26)';
            ctx.lineWidth = 0.95;
            ctx.beginPath();
            for (let s = 0; s <= 48; s++) {
              const f = s / 48;
              const ty = zoneTop + f * zoneH;
              const env = Math.sin(f * Math.PI);
              const wave = Math.sin(f * Math.PI * 4 - tSec * (si === 0 ? 1.2 : -1.0)) * (mobile ? 18 : 34) * env;
              const tx = cx + side * ((mobile ? 24 : 44) + wave);
              if (s === 0) ctx.moveTo(tx, ty); else ctx.lineTo(tx, ty);
            }
            ctx.stroke();
          });

          const phases = [
            { f: 0.14, r: mobile ? 7.5 : 10.5, yF: 0.10, hi: false },
            { f: 0.30, r: mobile ? 10.5 : 15.0, yF: 0.28, hi: false },
            { f: 0.50, r: mobile ? 16.5 : 25.0, yF: 0.50, hi: true },
            { f: 0.72, r: mobile ? 10.5 : 15.0, yF: 0.72, hi: false },
            { f: 0.86, r: mobile ? 7.5 : 10.5, yF: 0.90, hi: false }
          ];
          const sweepF = 0.10 + 0.80 * (0.5 - 0.5 * Math.cos(tSec * 0.78));
          phases.forEach(ph => {
            const py = zoneTop + zoneH * ph.yF;
            const prox = Math.max(0, 1 - Math.abs(ph.yF - sweepF) / 0.22);
            const env = Math.sin(ph.yF * Math.PI);
            const wL = cx - ((mobile ? 24 : 44) + Math.sin(ph.yF * Math.PI * 4 - tSec * 1.2) * (mobile ? 18 : 34) * env);
            const wR = cx + ((mobile ? 24 : 44) + Math.sin(ph.yF * Math.PI * 4 + tSec * 1.0) * (mobile ? 18 : 34) * env);

            // Tidal-gravity coupling tethers linking lunar phase to instantaneous wave crests
            ctx.strokeStyle = `rgba(243,210,140,${(0.12 + 0.38 * prox).toFixed(3)})`;
            ctx.lineWidth = 0.8;
            ctx.setLineDash([2, 3]);
            ctx.beginPath();
            ctx.moveTo(wL, py); ctx.lineTo(cx - ph.r - 4, py);
            ctx.moveTo(cx + ph.r + 4, py); ctx.lineTo(wR, py);
            ctx.stroke();
            ctx.setLineDash([]);
            ctx.fillStyle = `rgba(195,228,255,${(0.35 + 0.55 * prox).toFixed(3)})`;
            ctx.beginPath(); ctx.arc(wL, py, 1.5 + prox * 1.1, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = `rgba(243,210,140,${(0.32 + 0.55 * prox).toFixed(3)})`;
            ctx.beginPath(); ctx.arc(wR, py, 1.5 + prox * 1.1, 0, Math.PI * 2); ctx.fill();

            if (ph.hi || prox > 0.08) {
              const glowR = ph.r * (ph.hi ? (2.15 + 0.28 * Math.sin(tSec * 1.35)) : (1.7 + 0.45 * prox));
              const glowA = ph.hi ? (0.24 + 0.14 * prox) : (0.22 * prox);
              const lg = ctx.createRadialGradient(cx, py, ph.r * 0.45, cx, py, glowR);
              lg.addColorStop(0, `rgba(244,238,220,${glowA.toFixed(3)})`);
              lg.addColorStop(1, 'rgba(244,238,220,0)');
              ctx.fillStyle = lg;
              ctx.beginPath(); ctx.arc(cx, py, glowR, 0, Math.PI * 2); ctx.fill();
            }
            if (prox > 0.12) {
              ctx.strokeStyle = `rgba(243,210,140,${(0.55 * prox).toFixed(3)})`;
              ctx.lineWidth = 0.9;
              ctx.beginPath(); ctx.arc(cx, py, ph.r + 4 + (1 - prox) * 4, 0, Math.PI * 2); ctx.stroke();
            }
            ctx.strokeStyle = ph.hi ? 'rgba(243,210,140,0.52)' : `rgba(205,222,250,${(0.22 + 0.32 * prox).toFixed(3)})`;
            ctx.lineWidth = 0.8;
            ctx.beginPath();
            ctx.moveTo(cx - ph.r - 12, py); ctx.lineTo(cx - ph.r - 4, py);
            ctx.moveTo(cx + ph.r + 4, py); ctx.lineTo(cx + ph.r + 12, py);
            ctx.stroke();

            drawPhaseDisc(cx, py, ph.r, ph.f, ph.hi || prox > 0.65);
          });
          ctx.restore();
        }

        // Top metadata row drawn ON TOP of macro artwork (dark amber ink over blazing Sun)
        if (!mobile || i < 2) {
          const onSun = b.kind === 'sol';
          ctx.fillStyle = onSun ? 'rgba(68,26,6,0.86)' : 'rgba(243,210,140,0.86)';
          ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
          ctx.font = `600 ${mobile ? 10 : 11.5}px ${uiFont}`;
          ctx.fillText(`${b.code} / ${b.ra}`, padX, topBase);

          ctx.fillStyle = onSun ? 'rgba(68,26,6,0.68)' : 'rgba(220,234,255,0.52)';
          ctx.textAlign = 'right';
          ctx.font = `500 ${mobile ? 9.5 : 10.5}px ${uiFont}`;
          ctx.fillText(`v${b.ver}`, rightX, topBase);
        }

        // Lower editorial title block — NO 5px barcode (clean hairline rule + italic Garamond subtitle)
        if (!mobile || i >= 2) {
          const nameY = mobile ? c.y + c.h - 68 : H * 0.77;

          ctx.strokeStyle = 'rgba(243,210,140,0.44)'; ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(cx - 16, nameY - (mobile ? 22 : 34));
          ctx.lineTo(cx + 16, nameY - (mobile ? 22 : 34));
          ctx.stroke();

          ctx.fillStyle = 'rgba(244,239,228,0.96)';
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.font = `500 ${mobile ? 20 : clamp(c.w * 0.12, 28, 44)}px ${serifFont}`;
          ctx.fillText(b.name + (b.kind === 'luna' ? ' 6' : ` ${b.ver}`), cx, nameY);

          ctx.fillStyle = 'rgba(243,210,140,0.74)';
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
