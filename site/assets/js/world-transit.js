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
    return stageEl;
  }

  let cachedDims = { W: 1280, H: 720, dpr: 1 };
  function resizeCanvas() {
    if (!canvas) return cachedDims;
    const W = window.innerWidth || 1280;
    const H = window.innerHeight || 720;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.25);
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

  function renderWorldScene(world, W, H, tSec, phase, p, parts) {
    if (world === 'paper') {
      const g = ctx.createLinearGradient(0, 0, W, H);
      g.addColorStop(0, '#F6F3EB'); g.addColorStop(0.55, '#F1EEE5'); g.addColorStop(1, '#E8E2D4');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);

      // Subtle architectural drafting grid
      ctx.strokeStyle = 'rgba(22,22,21,0.048)';
      ctx.lineWidth = 1;
      const step = 48;
      ctx.beginPath();
      for (let x = step; x < W; x += step) { ctx.moveTo(x, 0); ctx.lineTo(x, H); }
      for (let y = step; y < H; y += step) { ctx.moveTo(0, y); ctx.lineTo(W, y); }
      ctx.stroke();

      // Dynamic ink-wash brush sweep arc across paper
      const arcProg = clamp(tSec / 0.9, 0, 1);
      ctx.save();
      ctx.strokeStyle = 'rgba(0, 132, 168, 0.14)';
      ctx.lineWidth = 22;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(W * 0.5, H * 0.58, Math.min(W, H) * 0.38, Math.PI * 1.15, Math.PI * (1.15 + 0.72 * easeOutCubic(arcProg)));
      ctx.stroke();
      ctx.strokeStyle = 'rgba(22, 22, 21, 0.08)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(W * 0.5, H * 0.58, Math.min(W, H) * 0.42, Math.PI * 1.10, Math.PI * (1.10 + 0.80 * easeOutCubic(arcProg)));
      ctx.stroke();
      ctx.restore();

      // Floating gold leaf & ink motes
      parts.forEach(pt => {
        pt.x += pt.vx; pt.y += pt.vy;
        if (pt.y < -10) pt.y = H + 10;
        ctx.fillStyle = pt.gold ? `rgba(196,148,54,${pt.a})` : `rgba(22,22,21,${pt.a * 0.45})`;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
        ctx.fill();
      });

      // Editorial border frame + vermilion seal stamp
      const pad = Math.min(42, W * 0.045);
      ctx.strokeStyle = 'rgba(22,22,21,0.14)';
      ctx.lineWidth = 1;
      ctx.strokeRect(pad, pad, W - pad * 2, H - pad * 2);

      const stampP = easeOutCubic(clamp((tSec - 0.22) / 0.36, 0, 1));
      if (stampP > 0.01) {
        ctx.save();
        ctx.translate(W - pad - 44, H - pad - 44);
        ctx.rotate(-0.07);
        ctx.scale(1.25 - 0.25 * stampP, 1.25 - 0.25 * stampP);
        ctx.globalAlpha = 0.82 * stampP;
        ctx.strokeStyle = '#b92b27';
        ctx.lineWidth = 2;
        ctx.strokeRect(-22, -22, 44, 44);
        ctx.strokeRect(-17, -17, 34, 34);
        ctx.fillStyle = '#b92b27';
        ctx.font = '600 18px serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('印', 0, 1);
        ctx.restore();
      }
    } else if (world === 'chrome') {
      const g = ctx.createRadialGradient(W * 0.5, H * 0.42, 20, W * 0.5, H * 0.5, Math.max(W, H) * 0.75);
      g.addColorStop(0, '#1e2b45'); g.addColorStop(0.45, '#0e1524'); g.addColorStop(1, '#060912');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);

      // Liquid mercury moonlit wave ribbons
      for (let k = 0; k < 7; k++) {
        const yBase = H * (0.22 + k * 0.105);
        ctx.beginPath();
        for (let x = 0; x <= W; x += 20) {
          const y = yBase + Math.sin(x * 0.008 + tSec * (1.8 + k * 0.25) + k) * (14 + k * 2.5);
          if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = k % 2 === 0 ? 'rgba(218,234,255,0.22)' : 'rgba(130,175,245,0.14)';
        ctx.lineWidth = k === 3 ? 2.2 : 1.2;
        ctx.stroke();
      }

      // Rotating concentric liquid silver rings
      const r0 = Math.min(W, H) * 0.34;
      ctx.save();
      ctx.translate(W * 0.5, H * 0.5);
      ctx.rotate(tSec * 0.45);
      ctx.strokeStyle = 'rgba(214,230,255,0.28)';
      ctx.lineWidth = 1.4;
      ctx.setLineDash([48, 22, 12, 22]);
      ctx.beginPath(); ctx.arc(0, 0, r0, 0, Math.PI * 2); ctx.stroke();
      ctx.rotate(-tSec * 0.85);
      ctx.setLineDash([28, 34]);
      ctx.strokeStyle = 'rgba(148,190,255,0.22)';
      ctx.beginPath(); ctx.arc(0, 0, r0 * 0.72, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();

      // Specular metallic sheen sweeping diagonally
      const sweepX = lerp(-W * 0.35, W * 1.35, easeInOutCubic(clamp(tSec / 1.15, 0, 1)));
      const sg = ctx.createLinearGradient(sweepX - 180, 0, sweepX + 180, H * 0.4);
      sg.addColorStop(0, 'rgba(255,255,255,0)');
      sg.addColorStop(0.45, 'rgba(205,226,255,0.12)');
      sg.addColorStop(0.52, 'rgba(255,255,255,0.26)');
      sg.addColorStop(0.60, 'rgba(155,196,255,0.10)');
      sg.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = sg;
      ctx.fillRect(0, 0, W, H);

      // Floating mercury beads (zero per-frame gradient allocation)
      for (let i = 0; i < parts.length; i++) {
        const pt = parts[i];
        pt.x += pt.vx; pt.y += pt.vy;
        const pulse = 0.75 + 0.25 * Math.sin(tSec * 3.5 + pt.ph);
        ctx.fillStyle = `rgba(175,205,245,${0.32 * pulse})`;
        ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = `rgba(255,255,255,${0.82 * pulse})`;
        ctx.beginPath(); ctx.arc(pt.x - pt.r * 0.28, pt.y - pt.r * 0.28, pt.r * 0.38, 0, Math.PI * 2); ctx.fill();
      }
    } else if (world === 'stars') {
      const g = ctx.createRadialGradient(W * 0.5, H * 0.5, 10, W * 0.5, H * 0.5, Math.max(W, H) * 0.75);
      g.addColorStop(0, '#0f1f4a'); g.addColorStop(0.55, '#070e24'); g.addColorStop(1, '#02040b');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);

      const cx = W * 0.5, cy = H * 0.5;
      const warpFactor = phase === 'enter' ? (1 - p * 0.65) : (phase === 'exit' ? 0.35 + p * 0.9 : 0.22);
      const anchors = [];

      parts.forEach(st => {
        st.z -= st.speed * 0.012 * (0.6 + warpFactor * 2.2);
        if (st.z <= 0.08) st.z = 1.0;
        const rNow = (st.dist / st.z) * Math.min(W, H) * 0.42;
        const rPrev = (st.dist / Math.min(1.05, st.z + 0.045 * (0.4 + warpFactor * 2.4))) * Math.min(W, H) * 0.42;
        const x = cx + Math.cos(st.ang) * rNow;
        const y = cy + Math.sin(st.ang) * rNow;
        const px = cx + Math.cos(st.ang) * rPrev;
        const py = cy + Math.sin(st.ang) * rPrev;
        const alpha = clamp(1.15 - st.z, 0.15, 0.95);

        ctx.strokeStyle = `hsla(${st.hue}, 90%, 86%, ${alpha * 0.65})`;
        ctx.lineWidth = st.r * (0.7 + (1 - st.z) * 0.8);
        ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(x, y); ctx.stroke();

        ctx.fillStyle = `rgba(240,247,255,${alpha})`;
        ctx.beginPath(); ctx.arc(x, y, st.r, 0, Math.PI * 2); ctx.fill();

        if (st.anchor && x > 40 && x < W - 40 && y > 40 && y < H - 40) {
          anchors.push({ x, y, a: alpha });
        }
      });

      // Constellation connecting lines
      ctx.lineWidth = 0.85;
      for (let i = 0; i < anchors.length; i++) {
        for (let j = i + 1; j < anchors.length; j++) {
          const d = Math.hypot(anchors[i].x - anchors[j].x, anchors[i].y - anchors[j].y);
          if (d < Math.min(W, H) * 0.24) {
            ctx.strokeStyle = `rgba(155,195,255,${(1 - d / (Math.min(W, H) * 0.24)) * 0.32})`;
            ctx.beginPath();
            ctx.moveTo(anchors[i].x, anchors[i].y);
            ctx.lineTo(anchors[j].x, anchors[j].y);
            ctx.stroke();
          }
        }
      }

      // Dual counter-rotating celestial astrolabe rings
      const rad = Math.min(W, H) * 0.34;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(tSec * 0.22);
      ctx.strokeStyle = 'rgba(165,202,255,0.26)';
      ctx.lineWidth = 1;
      ctx.setLineDash([6, 8]);
      ctx.beginPath(); ctx.arc(0, 0, rad, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(rad, 0, 3.2, 0, Math.PI * 2); ctx.fill();
      ctx.rotate(-tSec * 0.55);
      ctx.setLineDash([]);
      ctx.strokeStyle = 'rgba(130,175,255,0.18)';
      ctx.beginPath(); ctx.arc(0, 0, rad * 0.68, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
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

  function run(opts) {
    ensureStage();
    if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }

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

    if (wmEl) wmEl.textContent = toMeta.num;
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
      enterMs: 420,
      holdMs: 780,
      exitMs: 440,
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
            setTimeout(() => { midFn(); }, 28);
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

  window.WorldTransit = { run };
})();
