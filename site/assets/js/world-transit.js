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

  function renderWorldScene(world, W, H, tSec, phase, p, parts) {
    if (world === 'paper') {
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
        const colP = easeOutCubic(clamp((tSec - i * 0.055) / 0.42, 0, 1));
        const shiftY = (1 - colP) * (i % 2 === 0 ? 16 : -16);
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
          cfg: '[He] 2s² 2p²', spec: 'sp³ 109.5° · 3550 °C',
          glow: 'rgba(155,210,255,0.22)',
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
          cfg: '[He] 2s² 2p⁶', spec: '2p⁶ CLOSED · λ 640.2 nm',
          glow: 'rgba(255,168,125,0.20)',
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
          cfg: '1s²', spec: 'He-II · Tλ 2.17 K',
          glow: 'rgba(245,222,162,0.20)',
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
          cfg: '1s¹', spec: 'a₀ 0.529 Å · 13.60 eV',
          glow: 'rgba(130,218,255,0.23)',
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

        // Top metadata row (skip inner seam on mobile)
        if (!mobile || i < 2) {
          const topY = c.y + (mobile ? 22 : 44) + (c.y === 0 ? quadTopInset : 0);
          ctx.fillStyle = 'rgba(222,238,255,0.90)';
          ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
          ctx.font = `600 ${mobile ? 10 : 11.5}px ${uiFont}`;
          ctx.fillText(`${el.z} / ${el.sym}`, padX, topY);

          if (!mobile) {
            ctx.fillStyle = 'rgba(176,206,248,0.58)';
            ctx.textAlign = 'right';
            ctx.font = `500 10px ${uiFont}`;
            ctx.fillText(el.cfg, rightX - 20, topY);
          }
          drawFourPointStar(ctx, rightX - 6, topY, mobile ? 7 : 8.5, 'rgba(218,236,255,0.82)');
        }

        // Upper focal band: high-precision quantum / crystallographic instrument emblem
        const by = mobile ? (i < 2 ? c.y + c.h * 0.48 : c.y + c.h * 0.56) : (H * 0.235 + quadTopInset * 0.35);
        const br = mobile ? 42 : Math.min(c.w * 0.245, 86);

        ctx.save();
        ctx.translate(cx, by);

        // Soft element-tinted radial halo
        const halo = ctx.createRadialGradient(0, 0, br * 0.08, 0, 0, br * 1.48);
        halo.addColorStop(0, el.glow);
        halo.addColorStop(0.55, 'rgba(145,188,255,0.06)');
        halo.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = halo;
        ctx.beginPath(); ctx.arc(0, 0, br * 1.48, 0, Math.PI * 2); ctx.fill();

        // Precision observatory instrument bezel ring (hairline ticks every 15deg)
        const bezelR = br * 1.14;
        ctx.strokeStyle = 'rgba(195,222,255,0.16)'; ctx.lineWidth = 0.85;
        ctx.beginPath(); ctx.arc(0, 0, bezelR, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath();
        for (let d = 0; d < 24; d++) {
          const a = (d * Math.PI) / 12;
          const major = d % 6 === 0;
          const r0 = bezelR - (major ? 6 : 3);
          ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
          ctx.lineTo(Math.cos(a) * bezelR, Math.sin(a) * bezelR);
        }
        ctx.stroke();

        if (el.kind === 'carbon') {
          // 06 / C — Twisted Bilayer Graphene Honeycomb Lattice + 3D Diamond sp3 Tetrahedron
          const hexR = br * 0.30;
          const drawHoneycomb = (rot, alpha, lw, nodeR) => {
            ctx.save();
            ctx.rotate(rot);
            const centers = [[0, 0]];
            for (let k = 0; k < 6; k++) {
              const a = (k * Math.PI) / 3 + Math.PI / 6;
              centers.push([Math.cos(a) * hexR * Math.sqrt(3), Math.sin(a) * hexR * Math.sqrt(3)]);
            }
            ctx.strokeStyle = `rgba(205,228,255,${alpha})`;
            ctx.lineWidth = lw;
            const seen = new Set();
            centers.forEach(([hx, hy]) => {
              ctx.beginPath();
              for (let v = 0; v < 6; v++) {
                const a = (v * Math.PI) / 3;
                const vx = hx + Math.cos(a) * hexR;
                const vy = hy + Math.sin(a) * hexR;
                if (v === 0) ctx.moveTo(vx, vy); else ctx.lineTo(vx, vy);
              }
              ctx.closePath();
              ctx.stroke();
              if (nodeR > 0) {
                for (let v = 0; v < 6; v++) {
                  const a = (v * Math.PI) / 3;
                  const vx = hx + Math.cos(a) * hexR;
                  const vy = hy + Math.sin(a) * hexR;
                  const key = `${Math.round(vx * 2)},${Math.round(vy * 2)}`;
                  if (!seen.has(key)) {
                    seen.add(key);
                    ctx.fillStyle = `rgba(232,244,255,${Math.min(1, alpha * 1.45)})`;
                    ctx.beginPath(); ctx.arc(vx, vy, nodeR, 0, Math.PI * 2); ctx.fill();
                  }
                }
              }
            });
            ctx.restore();
          };

          drawHoneycomb(tSec * 0.06, 0.24, 0.85, 1.3);
          drawHoneycomb(tSec * 0.06 + 0.205, 0.56, 1.15, 2.0);

          // Core 3D rotating Diamond sp3 Tetrahedron
          const tr = br * 0.44;
          const ry = tSec * 0.35, rx = 0.42;
          const verts3d = [
            [0, -1, 0],
            [0.943, 0.333, 0],
            [-0.471, 0.333, 0.816],
            [-0.471, 0.333, -0.816]
          ];
          const proj = verts3d.map(([x, y, z]) => {
            const x1 = x * Math.cos(ry) - z * Math.sin(ry);
            const z1 = x * Math.sin(ry) + z * Math.cos(ry);
            const y2 = y * Math.cos(rx) - z1 * Math.sin(rx);
            const z2 = y * Math.sin(rx) + z1 * Math.cos(rx);
            return [x1 * tr, y2 * tr, z2];
          });
          ctx.strokeStyle = 'rgba(225,242,255,0.68)'; ctx.lineWidth = 1.15;
          for (let a = 0; a < 4; a++) {
            for (let b = a + 1; b < 4; b++) {
              ctx.beginPath();
              ctx.moveTo(proj[a][0], proj[a][1]);
              ctx.lineTo(proj[b][0], proj[b][1]);
              ctx.stroke();
            }
          }
          ctx.strokeStyle = 'rgba(130,210,255,0.92)'; ctx.lineWidth = 1.5;
          proj.forEach(([px, py]) => {
            ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(px, py); ctx.stroke();
            ctx.fillStyle = '#ffffff';
            ctx.beginPath(); ctx.arc(px, py, 2.8, 0, Math.PI * 2); ctx.fill();
          });
          drawFourPointStar(ctx, 0, 0, br * 0.22, '#ffffff');

          for (let e = 0; e < 4; e++) {
            const ea = tSec * 0.42 + (e * Math.PI) / 2 + 0.4;
            ctx.fillStyle = 'rgba(180,226,255,0.92)';
            ctx.beginPath(); ctx.arc(Math.cos(ea) * bezelR, Math.sin(ea) * bezelR, 2.3, 0, Math.PI * 2); ctx.fill();
          }

        } else if (el.kind === 'neon') {
          // 10 / Ne — 3D Orthogonal 2p_x / 2p_y / 2p_z Dumbbell Orbital Clouds + Full 2+8 Closed Shell
          const innerR = br * 0.54;
          const outerR = br * 0.96;

          ctx.strokeStyle = 'rgba(200,226,255,0.24)'; ctx.lineWidth = 0.9;
          ctx.setLineDash([3, 5]);
          ctx.beginPath(); ctx.arc(0, 0, innerR, 0, Math.PI * 2); ctx.stroke();
          ctx.setLineDash([]);
          ctx.strokeStyle = 'rgba(215,234,255,0.34)'; ctx.lineWidth = 1.05;
          ctx.beginPath(); ctx.arc(0, 0, outerR, 0, Math.PI * 2); ctx.stroke();

          const lobeAngles = [0, Math.PI / 3, (2 * Math.PI) / 3];
          lobeAngles.forEach((ang, li) => {
            ctx.save();
            ctx.rotate(ang + tSec * 0.14);
            const lobeL = br * 0.84;
            const lobeW = br * 0.27;
            ctx.strokeStyle = li === 0 ? 'rgba(255,162,124,0.62)' : 'rgba(188,220,255,0.48)';
            ctx.lineWidth = 1.05;
            for (const dir of [-1, 1]) {
              ctx.beginPath();
              ctx.moveTo(0, 0);
              ctx.bezierCurveTo(dir * lobeL * 0.45, -lobeW, dir * lobeL, -lobeW * 0.72, dir * lobeL, 0);
              ctx.bezierCurveTo(dir * lobeL, lobeW * 0.72, dir * lobeL * 0.45, lobeW, 0, 0);
              ctx.stroke();

              ctx.strokeStyle = li === 0 ? 'rgba(255,190,152,0.28)' : 'rgba(210,234,255,0.22)';
              ctx.beginPath();
              ctx.moveTo(0, 0);
              ctx.bezierCurveTo(dir * lobeL * 0.34, -lobeW * 0.56, dir * lobeL * 0.74, -lobeW * 0.42, dir * lobeL * 0.74, 0);
              ctx.bezierCurveTo(dir * lobeL * 0.74, lobeW * 0.42, dir * lobeL * 0.34, lobeW * 0.56, 0, 0);
              ctx.stroke();

              for (let s = 0; s < 16; s++) {
                const u = hash01(li * 100 + (dir > 0 ? 50 : 0) + s * 3 + 1);
                const v = (hash01(li * 100 + (dir > 0 ? 50 : 0) + s * 3 + 2) - 0.5) * 2;
                const px = dir * (0.20 + u * 0.72) * lobeL;
                const env = Math.sin(u * Math.PI) * lobeW * 0.78;
                const py = v * env;
                ctx.fillStyle = li === 0 ? 'rgba(255,186,148,0.58)' : 'rgba(215,236,255,0.52)';
                ctx.beginPath(); ctx.arc(px, py, 1.15, 0, Math.PI * 2); ctx.fill();
              }
            }
            ctx.restore();
          });

          for (let e = 0; e < 8; e++) {
            const ea = tSec * 0.36 + (e * Math.PI) / 4;
            const ex = Math.cos(ea) * outerR, ey = Math.sin(ea) * outerR;
            ctx.fillStyle = e % 2 === 0 ? '#ffffff' : 'rgba(255,176,138,0.95)';
            ctx.beginPath(); ctx.arc(ex, ey, 2.5, 0, Math.PI * 2); ctx.fill();
          }
          for (let e = 0; e < 2; e++) {
            const ea = -tSec * 0.72 + e * Math.PI;
            ctx.fillStyle = 'rgba(205,230,255,0.88)';
            ctx.beginPath(); ctx.arc(Math.cos(ea) * innerR, Math.sin(ea) * innerR, 2.0, 0, Math.PI * 2); ctx.fill();
          }
          const ng = ctx.createRadialGradient(0, 0, 1, 0, 0, br * 0.16);
          ng.addColorStop(0, '#ffffff'); ng.addColorStop(0.65, '#ffd8c2'); ng.addColorStop(1, 'rgba(255,130,90,0)');
          ctx.fillStyle = ng; ctx.beginPath(); ctx.arc(0, 0, br * 0.16, 0, Math.PI * 2); ctx.fill();

        } else if (el.kind === 'helium') {
          // 02 / He — Superfluid He-II Quantum Vortex Field + Standing-Wave 1s2 Spin Pair + Alpha-Particle Core
          for (let v = 0; v < 10; v++) {
            const baseA = (v * Math.PI * 2) / 10 + tSec * 0.22;
            ctx.strokeStyle = v % 2 === 0 ? 'rgba(245,226,174,0.22)' : 'rgba(182,216,255,0.20)';
            ctx.lineWidth = 0.9;
            ctx.beginPath();
            for (let step = 0; step <= 26; step++) {
              const frac = step / 26;
              const r = br * (0.20 + frac * 0.92);
              const a = baseA + frac * 1.45;
              const px = Math.cos(a) * r, py = Math.sin(a) * r;
              if (step === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
            }
            ctx.stroke();
          }

          const waveR = br * 0.74;
          ctx.strokeStyle = 'rgba(248,232,188,0.62)'; ctx.lineWidth = 1.15;
          ctx.beginPath();
          for (let s = 0; s <= 96; s++) {
            const a = (s / 96) * Math.PI * 2;
            const r = waveR + Math.sin(a * 6 - tSec * 2.4) * (br * 0.065);
            const px = Math.cos(a) * r, py = Math.sin(a) * r;
            if (s === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
          }
          ctx.closePath(); ctx.stroke();

          [0.52, -0.52].forEach((rot, oi) => {
            ctx.save(); ctx.rotate(rot);
            ctx.strokeStyle = 'rgba(205,230,255,0.44)'; ctx.lineWidth = 1.05;
            ctx.beginPath(); ctx.ellipse(0, 0, br * 0.96, br * 0.42, 0, 0, Math.PI * 2); ctx.stroke();
            const ea = tSec * (oi === 0 ? 1.15 : -1.15) + oi * Math.PI;
            const ex = Math.cos(ea) * br * 0.96, ey = Math.sin(ea) * br * 0.42;
            ctx.fillStyle = oi === 0 ? '#ffffff' : '#ffe394';
            ctx.beginPath(); ctx.arc(ex, ey, 3.1, 0, Math.PI * 2); ctx.fill();
            ctx.strokeStyle = oi === 0 ? 'rgba(255,255,255,0.85)' : 'rgba(255,227,148,0.90)';
            ctx.lineWidth = 1.1;
            const dir = oi === 0 ? -1 : 1;
            ctx.beginPath(); ctx.moveTo(ex, ey + dir * 2); ctx.lineTo(ex, ey + dir * 11); ctx.stroke();
            ctx.restore();
          });

          const nuc = [
            [-4.2, -3.2, '#ffffff'],
            [4.4, 2.8, '#ffe69e'],
            [3.6, -4.0, 'rgba(155,195,245,0.92)'],
            [-3.8, 3.8, 'rgba(155,195,245,0.92)']
          ];
          nuc.forEach(([nx, ny, col]) => {
            ctx.fillStyle = col;
            ctx.beginPath(); ctx.arc(nx, ny, mobile ? 3.5 : 4.6, 0, Math.PI * 2); ctx.fill();
          });

        } else {
          // 01 / H — Schrodinger 3d_z2 Wavefunction Probability Density Cloud |psi|^2 + Bohr Polar Reticle
          ctx.strokeStyle = 'rgba(165,212,255,0.16)'; ctx.lineWidth = 0.8;
          for (let a = 0; a < 6; a++) {
            const ang = (a * Math.PI) / 6;
            ctx.beginPath();
            ctx.moveTo(-Math.cos(ang) * br * 1.05, -Math.sin(ang) * br * 1.05);
            ctx.lineTo(Math.cos(ang) * br * 1.05, Math.sin(ang) * br * 1.05);
            ctx.stroke();
          }
          [0.34, 0.68, 1.0].forEach((rf, ri) => {
            ctx.strokeStyle = `rgba(188,224,255,${0.26 - ri * 0.05})`;
            ctx.setLineDash(ri < 2 ? [3, 5] : []);
            ctx.beginPath(); ctx.arc(0, 0, br * rf, 0, Math.PI * 2); ctx.stroke();
          });
          ctx.setLineDash([]);

          ctx.save();
          ctx.rotate(Math.sin(tSec * 0.45) * 0.08);
          ctx.strokeStyle = 'rgba(115,222,255,0.52)'; ctx.lineWidth = 1.1;
          ctx.beginPath(); ctx.ellipse(0, 0, br * 0.68, br * 0.22, 0, 0, Math.PI * 2); ctx.stroke();
          ctx.strokeStyle = 'rgba(190,235,255,0.28)'; ctx.lineWidth = 0.9;
          ctx.beginPath(); ctx.ellipse(0, 0, br * 0.46, br * 0.14, 0, 0, Math.PI * 2); ctx.stroke();

          for (const dir of [-1, 1]) {
            ctx.strokeStyle = 'rgba(205,234,255,0.58)'; ctx.lineWidth = 1.15;
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.bezierCurveTo(-br * 0.44, dir * br * 0.42, -br * 0.36, dir * br * 0.98, 0, dir * br * 0.98);
            ctx.bezierCurveTo(br * 0.36, dir * br * 0.98, br * 0.44, dir * br * 0.42, 0, 0);
            ctx.stroke();
          }

          const nPts = mobile ? 95 : 175;
          for (let k = 0; k < nPts; k++) {
            const u1 = hash01(k * 7 + 11);
            const u2 = hash01(k * 7 + 23);
            const u3 = hash01(k * 7 + 37);
            let px, py, col;
            if (u1 < 0.66) {
              const dir = u2 < 0.5 ? -1 : 1;
              const t = 0.16 + hash01(k * 7 + 53) * 0.80;
              const spread = Math.sin(t * Math.PI) * br * 0.34;
              px = (u3 - 0.5) * 2 * spread;
              py = dir * t * br * 0.96;
              col = `rgba(215,238,255,${0.32 + 0.52 * Math.sin(t * Math.PI)})`;
            } else {
              const ang = u2 * Math.PI * 2 + tSec * 0.18;
              const rad = br * (0.42 + u3 * 0.28);
              px = Math.cos(ang) * rad;
              py = Math.sin(ang) * rad * 0.32;
              col = 'rgba(110,224,255,0.62)';
            }
            ctx.fillStyle = col;
            ctx.beginPath(); ctx.arc(px, py, 1.15, 0, Math.PI * 2); ctx.fill();
          }
          ctx.restore();

          const ea = tSec * 0.85 - 0.6;
          const ex = Math.cos(ea) * br * 1.0, ey = Math.sin(ea) * br * 1.0;
          ctx.fillStyle = '#ffffff';
          ctx.beginPath(); ctx.arc(ex, ey, 3.2, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#ffffff';
          ctx.beginPath(); ctx.arc(0, 0, mobile ? 4.2 : 5.5, 0, Math.PI * 2); ctx.fill();
        }
        ctx.restore();

        // Compact physical spec readout beneath emblem on desktop
        if (!mobile) {
          ctx.fillStyle = 'rgba(176,208,248,0.52)';
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.font = `500 9.5px ${uiFont}`;
          ctx.fillText(el.spec, cx, by + br * 1.34);
        }

        // Lower section: Authentic Atomic Emission Spectrum Barcode + Serif Title + Mass
        if (!mobile || i >= 2) {
          const nameY = mobile ? c.y + c.h - 68 : H * 0.77;

          const spW = mobile ? Math.min(c.w - 34, 126) : Math.min(c.w * 0.56, 178);
          const spH = mobile ? 4 : 5;
          const spX = cx - spW * 0.5;
          const spY = nameY - (mobile ? 26 : 38);
          ctx.fillStyle = 'rgba(2,5,12,0.78)';
          ctx.fillRect(spX, spY, spW, spH);
          ctx.strokeStyle = 'rgba(190,218,255,0.22)'; ctx.lineWidth = 0.75;
          ctx.strokeRect(spX, spY, spW, spH);
          el.lines.forEach(ln => {
            const frac = clamp((ln.nm - 380) / 320, 0.03, 0.97);
            const lx = spX + frac * spW;
            ctx.save();
            ctx.globalAlpha = colP * ln.a;
            ctx.fillStyle = ln.col;
            ctx.fillRect(lx - 0.9, spY + 0.5, 1.8, spH - 1);
            ctx.globalAlpha = colP * ln.a * 0.28;
            ctx.fillRect(lx - 2.4, spY - 1.5, 4.8, spH + 3);
            ctx.restore();
          });

          ctx.fillStyle = 'rgba(240,246,255,0.96)';
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.font = `500 ${mobile ? 20 : clamp(c.w * 0.12, 28, 44)}px ${serifFont}`;
          ctx.fillText(el.name, cx, nameY);

          ctx.fillStyle = 'rgba(186,214,255,0.72)';
          ctx.font = `500 ${mobile ? 8.5 : 10.5}px ${uiFont}`;
          ctx.fillText(el.mass, cx, nameY + (mobile ? 17 : 28));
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
      g.addColorStop(0, '#10214e'); g.addColorStop(0.52, '#070f26'); g.addColorStop(1, '#02040c');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);

      // Subtle celestial equatorial & ecliptic coordinate arcs across the backdrop
      ctx.save();
      ctx.strokeStyle = 'rgba(243,210,140,0.055)'; ctx.lineWidth = 0.9;
      for (let k = 0; k < 4; k++) {
        const rr = Math.max(W, H) * (0.28 + k * 0.16);
        ctx.beginPath();
        ctx.arc(W * 0.5, H * 0.52, rr, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(165,205,255,0.05)';
      ctx.beginPath();
      ctx.ellipse(W * 0.5, H * 0.5, W * 0.62, H * 0.28, -0.22, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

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
        const alpha = clamp(1.0 - st.z, 0.12, 0.72);

        ctx.strokeStyle = `hsla(${st.hue}, 88%, 86%, ${alpha * 0.46})`;
        ctx.lineWidth = st.r * (0.6 + (1 - st.z) * 0.62);
        ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(x, y); ctx.stroke();

        ctx.fillStyle = `rgba(240,247,255,${alpha})`;
        ctx.beginPath(); ctx.arc(x, y, st.r * 0.88, 0, Math.PI * 2); ctx.fill();

        if (st.anchor && x > 40 && x < W - 40 && y > 40 && y < H - 40) anchors.push({ x, y, a: alpha });
      });

      ctx.lineWidth = 0.75;
      for (let i = 0; i < anchors.length; i++) {
        for (let j = i + 1; j < anchors.length; j++) {
          const d = Math.hypot(anchors[i].x - anchors[j].x, anchors[i].y - anchors[j].y);
          if (d < Math.min(W, H) * 0.22) {
            ctx.strokeStyle = `rgba(155,195,255,${(1 - d / (Math.min(W, H) * 0.22)) * 0.22})`;
            ctx.beginPath(); ctx.moveTo(anchors[i].x, anchors[i].y); ctx.lineTo(anchors[j].x, anchors[j].y); ctx.stroke();
          }
        }
      }

      const bodies = [
        {
          code: '01', name: 'ASTRA', ver: '6.3', ra: 'α 06h 45m',
          spec: 'A1V · 8.60 ly · MAG −1.46',
          meta: 'SIRIUS A/B · BINARY STAR',
          glow: 'rgba(182,216,255,0.22)',
          kind: 'astra'
        },
        {
          code: '02', name: 'SOL', ver: '6.2', ra: 'λ 0°–360°',
          spec: 'G2V · 5778 K · 1.00 AU',
          meta: 'HELIOS · CORONA DIPOLE',
          glow: 'rgba(255,214,132,0.22)',
          kind: 'sol'
        },
        {
          code: '03', name: 'TERRA', ver: '6.1', ra: 'ε 23.44°',
          spec: '365.25 d · LEO / GEO',
          meta: 'ARMILLARY · TERMINATOR',
          glow: 'rgba(145,205,255,0.20)',
          kind: 'terra'
        },
        {
          code: '04', name: 'LUNA', ver: '6', ra: 'T 29.53 d',
          spec: '384,400 km · 8 PHASES',
          meta: 'SYNODIC DIAL · LIBRATION',
          glow: 'rgba(235,232,220,0.18)',
          kind: 'luna'
        }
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

        ctx.fillStyle = i % 2 === 0 ? 'rgba(5,10,24,0.36)' : 'rgba(9,16,36,0.20)';
        ctx.fillRect(c.x, c.y, c.w + 1, c.h + 1);

        // Starlight-gold meridian dividers + top astrometric ruler ticks
        ctx.strokeStyle = 'rgba(243,210,140,0.20)'; ctx.lineWidth = 1;
        if (!mobile && i > 0) {
          ctx.beginPath();
          ctx.moveTo(Math.round(c.x) + 0.5, 0); ctx.lineTo(Math.round(c.x) + 0.5, H);
          ctx.stroke();
        } else if (mobile) {
          ctx.strokeRect(c.x + 0.5, c.y + 0.5, c.w - 1, c.h - 1);
        }

        if (!mobile) {
          ctx.strokeStyle = 'rgba(243,210,140,0.15)';
          ctx.beginPath();
          for (let tx = c.x + 24; tx < c.x + c.w - 12; tx += 22) {
            ctx.moveTo(tx, 16); ctx.lineTo(tx, tx % 66 === 0 ? 28 : 22);
          }
          ctx.stroke();
        }

        ctx.globalAlpha = colP;

        // Top metadata row (skip inner seam on mobile)
        if (!mobile || i < 2) {
          const topY = c.y + (mobile ? 22 : 44) + (c.y === 0 ? quadTopInset : 0);
          ctx.fillStyle = 'rgba(243,210,140,0.88)';
          ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
          ctx.font = `600 ${mobile ? 10 : 11.5}px ${uiFont}`;
          ctx.fillText(`${b.code} / ${b.ra}`, padX, topY);

          ctx.fillStyle = 'rgba(220,234,255,0.56)';
          ctx.textAlign = 'right';
          ctx.font = `500 ${mobile ? 9.5 : 10.5}px ${uiFont}`;
          ctx.fillText(`v${b.ver}`, rightX, topY);
        }

        // Upper focal band: precision astronomical observatory plate (symmetric with Gemini)
        const by = mobile ? (i < 2 ? c.y + c.h * 0.48 : c.y + c.h * 0.56) : (H * 0.235 + quadTopInset * 0.35);
        const br = mobile ? 42 : Math.min(c.w * 0.245, 86);

        ctx.save();
        ctx.translate(cx, by);

        // Soft body-tinted celestial halo
        const halo = ctx.createRadialGradient(0, 0, br * 0.08, 0, 0, br * 1.48);
        halo.addColorStop(0, b.glow);
        halo.addColorStop(0.55, 'rgba(130,175,245,0.05)');
        halo.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = halo;
        ctx.beginPath(); ctx.arc(0, 0, br * 1.48, 0, Math.PI * 2); ctx.fill();

        // Precision astrolabe bezel ring (24 graduation ticks every 15deg)
        const bezelR = br * 1.14;
        ctx.strokeStyle = 'rgba(243,210,140,0.20)'; ctx.lineWidth = 0.85;
        ctx.beginPath(); ctx.arc(0, 0, bezelR, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath();
        for (let d = 0; d < 24; d++) {
          const a = (d * Math.PI) / 12;
          const major = d % 6 === 0;
          const r0 = bezelR - (major ? 6.5 : 3);
          ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
          ctx.lineTo(Math.cos(a) * bezelR, Math.sin(a) * bezelR);
        }
        ctx.stroke();

        if (b.kind === 'astra') {
          // 01 / ASTRA — Sirius A/B Binary Astrometry Plate + 8-Spike Telescope Diffraction + Asterism
          [0.42, 0.78].forEach((rf, ri) => {
            ctx.strokeStyle = ri === 0 ? 'rgba(190,222,255,0.24)' : 'rgba(243,210,140,0.22)';
            ctx.lineWidth = 0.85;
            ctx.setLineDash(ri === 1 ? [3, 5] : []);
            ctx.beginPath(); ctx.arc(0, 0, br * rf, 0, Math.PI * 2); ctx.stroke();
          });
          ctx.setLineDash([]);

          // Background magnitude asterism (Canis Major inspired constellation filaments)
          const aster = [
            [-0.74, -0.44, 1.8], [-0.46, -0.68, 1.4], [0.58, -0.56, 1.9],
            [0.80, -0.14, 1.5], [0.62, 0.56, 2.0], [-0.52, 0.64, 1.6], [-0.82, 0.16, 1.4]
          ];
          ctx.strokeStyle = 'rgba(165,205,255,0.26)'; ctx.lineWidth = 0.75;
          ctx.beginPath();
          [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 0], [0, 3]].forEach(([a, bb]) => {
            ctx.moveTo(aster[a][0] * br, aster[a][1] * br);
            ctx.lineTo(aster[bb][0] * br, aster[bb][1] * br);
          });
          ctx.stroke();
          aster.forEach(([ax, ay, ar]) => {
            ctx.fillStyle = 'rgba(224,238,255,0.82)';
            ctx.beginPath(); ctx.arc(ax * br, ay * br, ar, 0, Math.PI * 2); ctx.fill();
          });

          // Sirius B tilted binary orbit + animated white-dwarf companion
          ctx.save();
          ctx.rotate(-0.46);
          ctx.strokeStyle = 'rgba(243,210,140,0.52)'; ctx.lineWidth = 1.05;
          ctx.beginPath(); ctx.ellipse(br * 0.14, 0, br * 0.72, br * 0.36, 0, 0, Math.PI * 2); ctx.stroke();
          const bAng = tSec * 0.55 + 0.7;
          const bx = br * 0.14 + Math.cos(bAng) * br * 0.72;
          const by2 = Math.sin(bAng) * br * 0.36;
          // Faint connecting apsidal line
          ctx.strokeStyle = 'rgba(243,210,140,0.26)'; ctx.setLineDash([2, 3]);
          ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(bx, by2); ctx.stroke();
          ctx.setLineDash([]);
          const bglow = ctx.createRadialGradient(bx, by2, 0.5, bx, by2, 8);
          bglow.addColorStop(0, '#ffffff'); bglow.addColorStop(0.5, 'rgba(160,218,255,0.65)'); bglow.addColorStop(1, 'rgba(160,218,255,0)');
          ctx.fillStyle = bglow; ctx.beginPath(); ctx.arc(bx, by2, 8, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(bx, by2, 2.2, 0, Math.PI * 2); ctx.fill();
          ctx.restore();

          // 8-spike telescope diffraction pattern around Sirius A
          ctx.save();
          ctx.rotate(tSec * 0.08);
          for (let s = 0; s < 4; s++) {
            const ang = (s * Math.PI) / 4;
            const len = s % 2 === 0 ? br * 1.02 : br * 0.58;
            const sg = ctx.createLinearGradient(
              Math.cos(ang) * -len, Math.sin(ang) * -len,
              Math.cos(ang) * len, Math.sin(ang) * len
            );
            sg.addColorStop(0, 'rgba(200,226,255,0)');
            sg.addColorStop(0.35, s % 2 === 0 ? 'rgba(255,248,228,0.65)' : 'rgba(182,220,255,0.45)');
            sg.addColorStop(0.5, '#ffffff');
            sg.addColorStop(0.65, s % 2 === 0 ? 'rgba(255,248,228,0.65)' : 'rgba(182,220,255,0.45)');
            sg.addColorStop(1, 'rgba(200,226,255,0)');
            ctx.strokeStyle = sg;
            ctx.lineWidth = s % 2 === 0 ? 1.45 : 0.95;
            ctx.beginPath();
            ctx.moveTo(Math.cos(ang) * -len, Math.sin(ang) * -len);
            ctx.lineTo(Math.cos(ang) * len, Math.sin(ang) * len);
            ctx.stroke();
          }
          ctx.restore();

          // Sirius A core star
          const coreG = ctx.createRadialGradient(0, 0, 1, 0, 0, br * 0.36);
          coreG.addColorStop(0, '#ffffff'); coreG.addColorStop(0.32, 'rgba(225,242,255,0.78)'); coreG.addColorStop(1, 'rgba(160,210,255,0)');
          ctx.fillStyle = coreG; ctx.beginPath(); ctx.arc(0, 0, br * 0.36, 0, Math.PI * 2); ctx.fill();
          drawFourPointStar(ctx, 0, 0, br * 0.30, '#fffdf5');

        } else if (b.kind === 'sol') {
          // 02 / SOL — Solar Corona Dipole Magnetosphere + Sunspot Photosphere + Ecliptic Dial
          ctx.save();
          ctx.rotate(tSec * 0.06);
          for (let side of [-1, 1]) {
            [0.58, 0.82, 1.04].forEach((scale, li) => {
              ctx.strokeStyle = `rgba(255,222,155,${0.44 - li * 0.11})`;
              ctx.lineWidth = 1.0 - li * 0.18;
              ctx.beginPath();
              ctx.moveTo(0, -br * 0.34);
              ctx.bezierCurveTo(side * br * scale * 1.15, -br * scale * 0.96, side * br * scale * 1.15, br * scale * 0.96, 0, br * 0.34);
              ctx.stroke();
            });
          }
          // Subtle polar coronal streamer plumes
          for (let pIdx = -2; pIdx <= 2; pIdx++) {
            const pa = pIdx * 0.19;
            ctx.strokeStyle = 'rgba(255,232,180,0.22)'; ctx.lineWidth = 0.8;
            ctx.beginPath();
            ctx.moveTo(Math.sin(pa) * br * 0.38, -Math.cos(pa) * br * 0.38);
            ctx.lineTo(Math.sin(pa * 1.55) * br * 0.96, -Math.cos(pa * 0.7) * br * 0.96);
            ctx.moveTo(Math.sin(pa) * br * 0.38, Math.cos(pa) * br * 0.38);
            ctx.lineTo(Math.sin(pa * 1.55) * br * 0.96, Math.cos(pa * 0.7) * br * 0.96);
            ctx.stroke();
          }
          ctx.restore();

          // Concentric ecliptic graduation rings (12 zodiac sectors + 36 fine degree ticks)
          ctx.strokeStyle = 'rgba(243,210,140,0.34)'; ctx.lineWidth = 0.95;
          ctx.beginPath(); ctx.arc(0, 0, br * 0.68, 0, Math.PI * 2); ctx.stroke();
          ctx.beginPath(); ctx.arc(0, 0, br * 0.94, 0, Math.PI * 2); ctx.stroke();
          ctx.save();
          ctx.rotate(-tSec * 0.12);
          for (let t = 0; t < 36; t++) {
            const ang = (t / 36) * Math.PI * 2;
            const major = t % 3 === 0;
            const r1 = major ? br * 0.76 : br * 0.85;
            ctx.strokeStyle = major ? 'rgba(255,236,188,0.72)' : 'rgba(243,210,140,0.30)';
            ctx.lineWidth = major ? 1.05 : 0.75;
            ctx.beginPath();
            ctx.moveTo(Math.cos(ang) * r1, Math.sin(ang) * r1);
            ctx.lineTo(Math.cos(ang) * br * 0.94, Math.sin(ang) * br * 0.94);
            ctx.stroke();
          }
          ctx.restore();

          // Photosphere disk with limb darkening + tiny sunspot active regions
          const sunR = br * 0.37;
          const sg = ctx.createRadialGradient(-sunR * 0.18, -sunR * 0.18, sunR * 0.08, 0, 0, sunR);
          sg.addColorStop(0, '#fffdf2');
          sg.addColorStop(0.55, '#ffe7a8');
          sg.addColorStop(0.88, '#f0b65a');
          sg.addColorStop(1, '#c97c2c');
          ctx.fillStyle = sg;
          ctx.beginPath(); ctx.arc(0, 0, sunR, 0, Math.PI * 2); ctx.fill();

          // Chromospheric rim
          ctx.strokeStyle = 'rgba(255,244,210,0.72)'; ctx.lineWidth = 1.1;
          ctx.beginPath(); ctx.arc(0, 0, sunR + 1.5, 0, Math.PI * 2); ctx.stroke();

          // Delicate active-region sunspot pairs
          [[0.28, -0.22, 2.3], [0.40, -0.16, 1.5], [-0.34, 0.24, 2.0]].forEach(([sx, sy, sr]) => {
            ctx.fillStyle = 'rgba(138,72,20,0.38)';
            ctx.beginPath(); ctx.arc(sx * sunR, sy * sunR, sr * 1.65, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = 'rgba(72,34,10,0.68)';
            ctx.beginPath(); ctx.arc(sx * sunR, sy * sunR, sr * 0.85, 0, Math.PI * 2); ctx.fill();
          });

        } else if (b.kind === 'terra') {
          // 03 / TERRA — 23.44deg Tilted Armillary Sphere + Day/Night Terminator + Dual LEO/GEO Orbits
          const globeR = br * 0.56;

          ctx.save();
          ctx.rotate(-0.409); // exact 23.44 deg axial obliquity

          // Outer brass armillary meridian & ecliptic colure rings
          ctx.strokeStyle = 'rgba(243,210,140,0.38)'; ctx.lineWidth = 1.05;
          ctx.beginPath(); ctx.arc(0, 0, br * 0.84, 0, Math.PI * 2); ctx.stroke();
          ctx.strokeStyle = 'rgba(243,210,140,0.28)'; ctx.lineWidth = 0.9;
          ctx.beginPath(); ctx.ellipse(0, 0, br * 0.84, br * 0.24, 0.409, 0, Math.PI * 2); ctx.stroke();

          // Subtle illuminated day/night globe body clipped to sphere
          ctx.save();
          ctx.beginPath(); ctx.arc(0, 0, globeR, 0, Math.PI * 2); ctx.clip();
          const gg = ctx.createRadialGradient(-globeR * 0.35, -globeR * 0.25, globeR * 0.1, 0, 0, globeR * 1.15);
          gg.addColorStop(0, 'rgba(155,212,255,0.28)');
          gg.addColorStop(0.55, 'rgba(56,105,185,0.16)');
          gg.addColorStop(1, 'rgba(6,14,36,0.62)');
          ctx.fillStyle = gg; ctx.fillRect(-globeR, -globeR, globeR * 2, globeR * 2);

          // Terminator night shadow crescent on right hemisphere
          ctx.fillStyle = 'rgba(4,9,24,0.58)';
          ctx.beginPath();
          ctx.arc(0, 0, globeR, -Math.PI * 0.5, Math.PI * 0.5);
          ctx.ellipse(0, 0, globeR * 0.34, globeR, 0, Math.PI * 0.5, -Math.PI * 0.5, true);
          ctx.closePath();
          ctx.fill();
          ctx.restore();

          // Sphere outline + latitude parallels (Equator gold, Tropics dashed)
          ctx.strokeStyle = 'rgba(195,228,255,0.78)'; ctx.lineWidth = 1.15;
          ctx.beginPath(); ctx.arc(0, 0, globeR, 0, Math.PI * 2); ctx.stroke();

          [-0.64, -0.39, 0, 0.39, 0.64].forEach(lat => {
            const y = globeR * lat;
            const w = Math.sqrt(Math.max(0, 1 - lat * lat)) * globeR;
            const isEq = lat === 0;
            const isTropic = Math.abs(lat) === 0.39;
            ctx.strokeStyle = isEq ? 'rgba(243,210,140,0.68)' : 'rgba(182,216,255,0.32)';
            ctx.lineWidth = isEq ? 1.1 : 0.8;
            ctx.setLineDash(isTropic ? [2.5, 3.5] : []);
            ctx.beginPath(); ctx.ellipse(0, y, w, w * 0.22, 0, 0, Math.PI * 2); ctx.stroke();
          });
          ctx.setLineDash([]);

          // Longitude meridians
          [0.28, 0.68].forEach(sc => {
            ctx.strokeStyle = 'rgba(182,216,255,0.34)'; ctx.lineWidth = 0.85;
            ctx.beginPath(); ctx.ellipse(0, 0, globeR * sc, globeR, 0, 0, Math.PI * 2); ctx.stroke();
          });

          // Polar axis + tiny axial precession cone ellipse at north pole
          ctx.strokeStyle = 'rgba(243,210,140,0.56)'; ctx.lineWidth = 1.0;
          ctx.beginPath(); ctx.moveTo(0, -br * 0.96); ctx.lineTo(0, br * 0.96); ctx.stroke();
          ctx.strokeStyle = 'rgba(243,210,140,0.44)'; ctx.lineWidth = 0.8;
          ctx.beginPath(); ctx.ellipse(0, -br * 0.92, br * 0.13, br * 0.045, 0, 0, Math.PI * 2); ctx.stroke();

          // Dual satellite orbits: inclined LEO + equatorial GEO
          ctx.strokeStyle = 'rgba(130,218,255,0.52)'; ctx.lineWidth = 0.95;
          ctx.beginPath(); ctx.ellipse(0, 0, br * 0.78, br * 0.24, -0.52, 0, Math.PI * 2); ctx.stroke();
          const leoA = tSec * 1.15;
          ctx.save(); ctx.rotate(-0.52);
          ctx.fillStyle = '#9ce4ff';
          ctx.beginPath(); ctx.arc(Math.cos(leoA) * br * 0.78, Math.sin(leoA) * br * 0.24, 2.2, 0, Math.PI * 2); ctx.fill();
          ctx.restore();

          ctx.strokeStyle = 'rgba(243,210,140,0.62)'; ctx.lineWidth = 1.05;
          ctx.beginPath(); ctx.ellipse(0, 0, br * 1.06, br * 0.29, 0.14, 0, Math.PI * 2); ctx.stroke();
          const geoA = tSec * 0.55 + 1.2;
          ctx.save(); ctx.rotate(0.14);
          ctx.fillStyle = '#fff9eb';
          ctx.beginPath(); ctx.arc(Math.cos(geoA) * br * 1.06, Math.sin(geoA) * br * 0.29, 2.8, 0, Math.PI * 2); ctx.fill();
          ctx.restore();

          ctx.restore();

        } else if (b.kind === 'luna') {
          // 04 / LUNA — Synodic 8-Phase Lunar Dial + Lunar Maria & Terminator Cartography + Libration Reticle
          ctx.strokeStyle = 'rgba(205,224,250,0.16)'; ctx.lineWidth = 0.8;
          ctx.beginPath();
          ctx.moveTo(-br * 1.04, 0); ctx.lineTo(br * 1.04, 0);
          ctx.moveTo(0, -br * 1.04); ctx.lineTo(0, br * 1.04);
          ctx.stroke();

          // Synodic orbital track
          const dialR = br * 0.94;
          ctx.strokeStyle = 'rgba(210,226,252,0.28)'; ctx.setLineDash([3, 5]); ctx.lineWidth = 0.9;
          ctx.beginPath(); ctx.arc(0, 0, dialR, 0, Math.PI * 2); ctx.stroke();
          ctx.setLineDash([]);

          // 8 miniature synodic moon phases around the dial
          const miniR = mobile ? 4.2 : 5.6;
          for (let k = 0; k < 8; k++) {
            const ang = (k * Math.PI) / 4 - Math.PI / 2;
            const mx = Math.cos(ang) * dialR, my = Math.sin(ang) * dialR;
            ctx.save();
            ctx.translate(mx, my);
            ctx.fillStyle = '#081026';
            ctx.beginPath(); ctx.arc(0, 0, miniR, 0, Math.PI * 2); ctx.fill();
            ctx.save();
            ctx.beginPath(); ctx.arc(0, 0, miniR, 0, Math.PI * 2); ctx.clip();
            ctx.fillStyle = k === 2 ? '#fff4d2' : 'rgba(235,232,222,0.86)';
            if (k === 0) {
              // New moon
            } else if (k === 4) {
              ctx.beginPath(); ctx.arc(0, 0, miniR, 0, Math.PI * 2); ctx.fill();
            } else if (k < 4) {
              ctx.beginPath(); ctx.arc(0, 0, miniR, -Math.PI / 2, Math.PI / 2); ctx.fill();
              if (k === 1) {
                ctx.fillStyle = '#081026';
                ctx.beginPath(); ctx.ellipse(0, 0, miniR * 0.55, miniR, 0, 0, Math.PI * 2); ctx.fill();
              } else if (k === 3) {
                ctx.beginPath(); ctx.ellipse(0, 0, miniR * 0.55, miniR, 0, 0, Math.PI * 2); ctx.fill();
              }
            } else {
              ctx.beginPath(); ctx.arc(0, 0, miniR, Math.PI / 2, -Math.PI / 2); ctx.fill();
              if (k === 7) {
                ctx.fillStyle = '#081026';
                ctx.beginPath(); ctx.ellipse(0, 0, miniR * 0.55, miniR, 0, 0, Math.PI * 2); ctx.fill();
              } else if (k === 5) {
                ctx.beginPath(); ctx.ellipse(0, 0, miniR * 0.55, miniR, 0, 0, Math.PI * 2); ctx.fill();
              }
            }
            ctx.restore();
            ctx.strokeStyle = k === 2 ? 'rgba(243,210,140,0.92)' : 'rgba(210,226,252,0.44)';
            ctx.lineWidth = k === 2 ? 1.2 : 0.75;
            ctx.beginPath(); ctx.arc(0, 0, miniR, 0, Math.PI * 2); ctx.stroke();
            ctx.restore();
          }

          // Central Moon disk with subtle maria & terminator craters
          const moonR = br * 0.54;
          ctx.save();
          ctx.beginPath(); ctx.arc(0, 0, moonR, 0, Math.PI * 2); ctx.clip();

          const mg = ctx.createRadialGradient(-moonR * 0.25, -moonR * 0.2, moonR * 0.08, 0, 0, moonR);
          mg.addColorStop(0, '#f8f3e6');
          mg.addColorStop(0.7, '#ded7c5');
          mg.addColorStop(1, '#b8b2a4');
          ctx.fillStyle = mg; ctx.fillRect(-moonR, -moonR, moonR * 2, moonR * 2);

          // Delicate lunar maria
          ctx.fillStyle = 'rgba(92,98,118,0.22)';
          [
            [-0.36, -0.22, 0.26, 0.20, -0.3],
            [-0.44, 0.16, 0.22, 0.28, 0.2],
            [-0.14, 0.36, 0.18, 0.13, -0.2],
            [-0.18, -0.44, 0.15, 0.11, 0.1]
          ].forEach(([mx, my, rx, ry, rot]) => {
            ctx.beginPath();
            ctx.ellipse(mx * moonR, my * moonR, rx * moonR, ry * moonR, rot, 0, Math.PI * 2);
            ctx.fill();
          });

          // Fine crater rims near terminator
          ctx.strokeStyle = 'rgba(110,115,134,0.34)'; ctx.lineWidth = 0.8;
          [[-0.22, -0.06, 0.09], [-0.32, 0.32, 0.07], [-0.14, -0.30, 0.06]].forEach(([cx2, cy2, cr]) => {
            ctx.beginPath(); ctx.arc(cx2 * moonR, cy2 * moonR, cr * moonR, 0, Math.PI * 2); ctx.stroke();
          });

          // Crisp waning-crescent / quarter night shadow
          ctx.fillStyle = 'rgba(7,14,34,0.92)';
          ctx.beginPath();
          ctx.arc(moonR * 0.42, -moonR * 0.08, moonR * 0.96, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();

          // Earthshine silver rim around full disk
          ctx.strokeStyle = 'rgba(220,234,255,0.44)'; ctx.lineWidth = 1.05;
          ctx.beginPath(); ctx.arc(0, 0, moonR, 0, Math.PI * 2); ctx.stroke();
        }
        ctx.restore();

        // Compact astronomical spec readout beneath emblem on desktop (mirrors Gemini)
        if (!mobile) {
          ctx.fillStyle = 'rgba(224,210,174,0.58)';
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.font = `500 9.5px ${uiFont}`;
          ctx.fillText(b.spec, cx, by + br * 1.34);
        }

        // Lower section: Calibrated Celestial Scale Strip + Serif Title + Meta (skip inner seam on mobile)
        if (!mobile || i >= 2) {
          const nameY = mobile ? c.y + c.h - 68 : H * 0.77;

          const spW = mobile ? Math.min(c.w - 34, 126) : Math.min(c.w * 0.56, 178);
          const spH = mobile ? 4 : 5;
          const spX = cx - spW * 0.5;
          const spY = nameY - (mobile ? 26 : 38);

          ctx.fillStyle = 'rgba(3,7,18,0.82)';
          ctx.fillRect(spX, spY, spW, spH);
          ctx.strokeStyle = 'rgba(243,210,140,0.24)'; ctx.lineWidth = 0.75;
          ctx.strokeRect(spX, spY, spW, spH);

          if (b.kind === 'astra') {
            // O-B-A-F-G-K-M spectral classification strip with highlighted A1V marker
            const spCols = ['#80aaff', '#a8c8ff', '#dceaff', '#fffdf5', '#ffe9a8', '#ffbe78', '#ff7b66'];
            const seg = spW / spCols.length;
            spCols.forEach((col, si) => {
              ctx.fillStyle = col;
              ctx.globalAlpha = colP * (si === 2 ? 0.95 : 0.34);
              ctx.fillRect(spX + si * seg + 1, spY + 0.8, seg - 2, spH - 1.6);
            });
            ctx.globalAlpha = colP;
            const mx = spX + 2.35 * seg;
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(mx - 1, spY - 2, 2, spH + 4);
          } else if (b.kind === 'sol') {
            // Solar continuum with Fraunhofer absorption lines (C, D, E, F, G)
            const sg = ctx.createLinearGradient(spX, 0, spX + spW, 0);
            sg.addColorStop(0, '#6a82ff'); sg.addColorStop(0.28, '#66e3ff');
            sg.addColorStop(0.52, '#ffe98a'); sg.addColorStop(0.78, '#ff9a4d'); sg.addColorStop(1, '#e64949');
            ctx.globalAlpha = colP * 0.78;
            ctx.fillStyle = sg;
            ctx.fillRect(spX + 0.5, spY + 0.5, spW - 1, spH - 1);
            ctx.globalAlpha = colP;
            ctx.fillStyle = '#040814';
            [0.18, 0.36, 0.51, 0.64, 0.84].forEach(f => {
              ctx.fillRect(spX + f * spW - 0.8, spY + 0.5, 1.6, spH - 1);
            });
          } else if (b.kind === 'terra') {
            // Annual orbital ephemeris bar with 4 seasonal equinox/solstice nodes
            ctx.fillStyle = 'rgba(130,205,255,0.42)';
            ctx.fillRect(spX + 1, spY + spH * 0.35, spW - 2, spH * 0.3);
            [0.12, 0.37, 0.63, 0.88].forEach((f, si) => {
              ctx.fillStyle = si === 3 ? '#fff7df' : 'rgba(243,210,140,0.82)';
              ctx.fillRect(spX + f * spW - 1, spY - 1.5, 2, spH + 3);
            });
          } else {
            // Synodic 29.53-day illumination gauge with 8 phase ticks
            const lg = ctx.createLinearGradient(spX, 0, spX + spW, 0);
            lg.addColorStop(0, 'rgba(20,30,55,0.6)');
            lg.addColorStop(0.5, 'rgba(244,239,224,0.88)');
            lg.addColorStop(1, 'rgba(20,30,55,0.6)');
            ctx.fillStyle = lg;
            ctx.fillRect(spX + 0.5, spY + 0.5, spW - 1, spH - 1);
            for (let t = 1; t < 8; t++) {
              ctx.fillStyle = t === 2 ? '#fff4d2' : 'rgba(8,14,32,0.75)';
              ctx.fillRect(spX + (t / 8) * spW - 0.7, spY - (t === 2 ? 2 : 0), 1.4, spH + (t === 2 ? 4 : 0));
            }
          }

          ctx.fillStyle = 'rgba(244,239,228,0.96)';
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.font = `500 ${mobile ? 20 : clamp(c.w * 0.12, 28, 44)}px ${serifFont}`;
          ctx.fillText(b.name + (b.kind === 'luna' ? ' 6' : ` ${b.ver}`), cx, nameY);

          ctx.fillStyle = 'rgba(243,210,140,0.72)';
          ctx.font = `500 ${mobile ? 8.5 : 10.5}px ${uiFont}`;
          ctx.fillText(b.meta, cx, nameY + (mobile ? 17 : 28));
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
    const H = Math.max(320, Math.round(rect.height || window.innerHeight || 720));
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    if (entry.W === W && entry.H === H && entry.dpr === dpr) return false;
    entry.W = W;
    entry.H = H;
    entry.dpr = dpr;
    entry.canvas.width = Math.round(W * dpr);
    entry.canvas.height = Math.round(H * dpr);
    entry.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    entry.parts = buildParticles(entry.world, W, H);
    return true;
  }

  function drawWipeEntry(entry, tSec) {
    if (!entry.W || !entry.H) sizeWipeEntry(entry);
    renderIntoTarget(entry.ctx, entry.world, entry.W, entry.H, tSec, entry.parts);
  }

  function tickScrollWipes(now) {
    wipeRafId = 0;
    const reduced = document.documentElement.classList.contains('reduced');
    let anyVisible = false;
    const tSec = now * 0.001;
    for (let i = 0; i < wipeEntries.length; i++) {
      const e = wipeEntries[i];
      if (!e.visible) continue;
      anyVisible = true;
      if (!active) {
        drawWipeEntry(e, tSec);
      }
    }
    if (anyVisible && !reduced) {
      wipeRafId = requestAnimationFrame(tickScrollWipes);
    }
  }

  function kickScrollWipes() {
    if (wipeRafId) return;
    if (document.documentElement.classList.contains('reduced')) {
      wipeEntries.forEach(e => { if (e.visible) drawWipeEntry(e, 1.2); });
      return;
    }
    if (wipeEntries.some(e => e.visible)) {
      wipeRafId = requestAnimationFrame(tickScrollWipes);
    }
  }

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
      }, { rootMargin: '220px 0px' });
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
        canvas: c,
        ctx: c.getContext('2d', { alpha: false }),
        W: 0,
        H: 0,
        dpr: 1,
        parts: null,
        visible: false
      };
      sizeWipeEntry(entry);
      drawWipeEntry(entry, 1.2);
      wipeEntries.push(entry);
      observedWipes.add(wipeEl);
    });

    if (wipeObserver) {
      observedWipes.forEach(w => wipeObserver.observe(w));
    }

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => {
        wipeEntries.forEach(e => drawWipeEntry(e, performance.now() * 0.001));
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

  window.WorldTransit = { run, mountScrollWipes };
})();
