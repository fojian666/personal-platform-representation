/* ============================================================================
   HERO-FIELD.JS — 45,000-Particle GPU WebGL2 NJUPT Landmarks Engine
   - Default opening state ('gate'): NJUPT Xianlin South Gate (assets/data/njupt-p1.bin)
   - Hovering landmark index rows ('b1'..'b6'): GPU vertex-shader helical curl
     morph into 6 NJUPT Xianlin Campus architectural landmarks:
       b1: 仙林图书馆 (Xianlin Library)
       b2: 仙林圆楼 (Xianlin Rotunda)
       b3: 战邮广场 (Zhanyou Square)
       b4: 仙林体育馆 (Xianlin Gymnasium)
       b5: 安恒青春剧场 (Anheng Youth Theater)
       b6: 鼎山 (Dingshan Hill)
   - On-demand lazy loading + idle background preloading. Zero external deps.
   - Calibrated for warm paper (#F1EEE5) Hero theme & MOTION ON/OFF.
   ============================================================================ */
(() => {
  'use strict';

  const CACHE_VER = '20261222c1';
  const LANDMARKS = {
    gate: { url: 'assets/data/njupt-p1.bin?v=' + CACHE_VER, yaw: -0.06, pitch: 0.14, camDist: 5.65, yOff: 0.09 },
    b1:   { url: 'assets/data/njupt-lib.bin?v=' + CACHE_VER,  yaw: -0.26, pitch: 0.12, camDist: 5.35, yOff: 0.00 },
    b2:   { url: 'assets/data/njupt-p2.bin?v=' + CACHE_VER, yaw: -0.05, pitch: 0.22, camDist: 4.80, yOff: 0.06 },
    b3:   { url: 'assets/data/njupt-p3.bin?v=' + CACHE_VER, yaw: -0.04, pitch: 0.11, camDist: 4.70, yOff: 0.13 },
    b4:   { url: 'assets/data/njupt-p4.bin?v=' + CACHE_VER, yaw: -0.46, pitch: 0.44, camDist: 4.95, yOff: 0.01 },
    b5:   { url: 'assets/data/njupt-p5.bin?v=' + CACHE_VER, yaw:  0.00, pitch: 0.19, camDist: 5.15, yOff: 0.06 },
    b6:   { url: 'assets/data/njupt-p6.bin?v=' + CACHE_VER, yaw:  0.00, pitch: 0.38, camDist: 4.85, yOff: 0.03 }
  };
  const PRELOAD_ORDER = ['b1', 'b2', 'b3', 'b4', 'b5', 'b6'];

  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const smoothstep01 = t => {
    const x = clamp(t, 0, 1);
    return x * x * (3 - 2 * x);
  };

  const VS_SRC = `#version 300 es
  precision highp float;

  layout(location = 0) in vec3 aPosA;
  layout(location = 1) in vec3 aColA;
  layout(location = 2) in vec2 aAttrA;
  layout(location = 3) in vec3 aPosB;
  layout(location = 4) in vec3 aColB;
  layout(location = 5) in vec2 aAttrB;
  layout(location = 6) in float aSeed;

  uniform float uTime;
  uniform float uMorph;
  uniform float uYaw;
  uniform float uPitch;
  uniform vec2  uRes;
  uniform vec2  uCenter;
  uniform float uScale;
  uniform float uCamDist;
  uniform float uFov;
  uniform float uDpr;
  uniform float uIsMobile;
  uniform float uMotion;
  uniform vec2  uMouse;
  uniform float uHoverActive;
  uniform vec4  uPulse0;
  uniform vec4  uPulse1;
  uniform vec4  uPulse2;

  out vec3 vCol;
  out float vAlpha;

  vec3 rotY(vec3 p, float a) {
    float c = cos(a), s = sin(a);
    return vec3(p.x * c + p.z * s, p.y, -p.x * s + p.z * c);
  }
  vec3 rotX(vec3 p, float a) {
    float c = cos(a), s = sin(a);
    return vec3(p.x, p.y * c - p.z * s, p.y * s + p.z * c);
  }

  void main() {
    // Per-particle staggered smoothstep for organic wave morphing
    float stagger = aSeed * 0.34;
    float m = smoothstep(stagger, stagger + 0.66, clamp(uMorph, 0.0, 1.0));
    float arc = sin(m * 3.14159265);

    vec3 pos = mix(aPosA, aPosB, m);
    vec3 col = mix(aColA, aColB, m);
    float szNibble = mix(aAttrA.x, aAttrB.x, m);
    float role = (m < 0.5) ? aAttrA.y : aAttrB.y;

    // Helical curl-twist displacement mid-morph
    if (arc > 0.001) {
      float ang = arc * (1.65 + aSeed * 1.95);
      float ca = cos(ang), sa = sin(ang);
      vec2 xz = vec2(pos.x * ca - pos.z * sa, pos.x * sa + pos.z * ca);
      pos.x = mix(pos.x, xz.x, arc * 0.68);
      pos.z = mix(pos.z, xz.y, arc * 0.68);
      pos.y += arc * (sin(aSeed * 25.1327 + uTime * 2.0) * 0.24);
    }

    // Living architectural micro-physics across all 7 NJUPT landmarks
    float glint = 0.0;
    if (uMotion > 0.5) {
      if (role > 4.5 && role < 5.5) {
        // Water reflection & distant horizon gentle shimmer
        pos.y += sin(uTime * 2.2 + pos.x * 5.2 + pos.z * 3.6) * 0.012;
        pos.x += cos(uTime * 1.7 + pos.z * 4.4) * 0.007;
      } else if (role > 5.5) {
        // Campus trees & lawns subtle breeze sway
        float sway = sin(uTime * 1.35 + pos.x * 2.1 + aSeed * 6.283) * 0.010;
        pos.x += sway;
      } else if (role > 0.5 && role < 1.5) {
        // Diagonal sunlight sheen sweeping across glass curtain walls
        float wavePos = mod(uTime * 0.42, 3.6) - 1.5;
        float d = (pos.x * 0.65 - pos.y * 0.45) - wavePos;
        glint = exp(-(d * d) / 0.045);
        col = mix(col, vec3(0.06, 0.54, 0.86), glint * 0.44);
      } else if (role > 2.5 && role < 3.5) {
        // Warm interior lamps, stage lights & gold calligraphy subtle breathing
        float pulse = 0.93 + 0.07 * sin(uTime * 1.6 + pos.x * 2.0 + aSeed * 6.28);
        col *= pulse;
      }
    }

    // 3D camera rotation (yaw then pitch)
    vec3 rp = rotX(rotY(pos, uYaw), uPitch);

    // Perspective projection into CSS pixel space
    float zDist = max(1.15, uCamDist - rp.z);
    float proj = (uFov / zDist) * uScale;
    vec2 screenPos = vec2(uCenter.x + rp.x * proj, uCenter.y - rp.y * proj);

    // Interactive 3D mouse hover vortex dispersion + Z-lift
    float hoverBoost = 0.0;
    if (uMotion > 0.5 && uHoverActive > 0.01) {
      vec2 d = screenPos - uMouse;
      float dist = length(d);
      float rad = mix(155.0, 95.0, uIsMobile);
      if (dist < rad && dist > 1.0) {
        float t = 1.0 - dist / rad;
        float f = t * t * uHoverActive;
        vec2 n = d / dist;
        vec2 tang = vec2(-n.y, n.x);
        screenPos += (n * 22.0 + tang * 26.0) * f;
        rp.z += f * 0.58;
        hoverBoost = f;
        col = mix(col, vec3(0.04, 0.52, 0.84), f * 0.40);
      }
    }

    // Up to 3 concurrent click spherical shockwaves
    if (uMotion > 0.5) {
      vec4 pulses[3] = vec4[3](uPulse0, uPulse1, uPulse2);
      for (int i = 0; i < 3; i++) {
        vec4 pl = pulses[i];
        if (pl.w > 0.01) {
          vec2 pd = screenPos - pl.xy;
          float pdist = length(pd);
          float ring = exp(-pow((pdist - pl.z) / 36.0, 2.0)) * pl.w;
          if (ring > 0.005 && pdist > 1.0) {
            screenPos += (pd / pdist) * ring * 22.0;
            rp.z += ring * 0.55;
            hoverBoost = max(hoverBoost, ring * 0.7);
          }
        }
      }
    }

    // Convert CSS pixels to WebGL NDC [-1, 1]
    vec2 ndc = (screenPos / uRes) * 2.0 - 1.0;
    ndc.y = -ndc.y;
    gl_Position = vec4(ndc, clamp(-rp.z * 0.14, -0.95, 0.95), 1.0);

    // Depth attenuation + left-side Hero typography readability mask
    float depthFade = clamp((rp.z + 2.6) / 4.8, 0.30, 1.0);
    float leftMask = (uIsMobile > 0.5)
      ? 0.88
      : (0.14 + 0.86 * smoothstep(uRes.x * 0.10, uRes.x * 0.42, screenPos.x));

    // Role-based opacity tuning calibrated for warm paper (#F1EEE5)
    float roleAlpha = 0.84;
    if (role > 4.5 && role < 5.5) roleAlpha = 0.42;       // water reflection / distant mountains
    else if (role > 3.5 && role < 4.5) roleAlpha = 0.54;  // plaza / ground stipple
    else if (role > 1.5 && role < 2.5) roleAlpha = 0.96;  // wireframe edges, calligraphy, flames, emblems
    else if (role > 0.5 && role < 1.5) roleAlpha = 0.88;  // glass curtain walls
    else if (role > 2.5 && role < 3.5) roleAlpha = 0.88;  // warm interior glow & downlights
    else if (role > 5.5) roleAlpha = 0.78;                // trees & turf

    vCol = col;
    vAlpha = roleAlpha * (0.44 + 0.56 * depthFade) * leftMask * (1.0 - arc * 0.12);

    float scaleBoost = clamp(0.72 + 0.18 * uScale, 0.80, 1.26);
    float basePx = (0.34 * szNibble + 0.55) * (uFov / (zDist * 140.0)) * scaleBoost;
    float ptSize = basePx * uDpr * (1.0 + glint * 0.42 + hoverBoost * 0.40 + arc * 0.22);
    float minPt = mix(1.45, 1.15, uIsMobile) * uDpr;
    gl_PointSize = clamp(ptSize, minPt, 7.8 * uDpr);
  }
  `;

  const FS_SRC = `#version 300 es
  precision mediump float;
  in vec3 vCol;
  in float vAlpha;
  out vec4 outColor;

  void main() {
    vec2 c = gl_PointCoord - vec2(0.5);
    float r2 = dot(c, c);
    if (r2 > 0.25) discard;
    float soft = exp(-r2 * 10.5);
    float a = soft * vAlpha;
    if (a < 0.015) discard;
    outColor = vec4(vCol, a);
  }
  `;

  function compileShader(gl, type, src) {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      console.warn('[HeroField] Shader compile error:', gl.getShaderInfoLog(sh));
      gl.deleteShader(sh);
      return null;
    }
    return sh;
  }

  function parseNlibBuffer(buf, expectedCount) {
    const dv = new DataView(buf);
    if (buf.byteLength < 8) return null;
    const magic = String.fromCharCode(dv.getUint8(0), dv.getUint8(1), dv.getUint8(2), dv.getUint8(3));
    if (magic !== 'NLIB') return null;
    const count = dv.getUint32(4, true);
    if (count <= 0 || buf.byteLength < 8 + count * 10) return null;
    const N = expectedCount || count;
    const pos = new Float32Array(N * 3);
    const col = new Float32Array(N * 3);
    const attr = new Float32Array(N * 2);

    const copyCount = Math.min(count, N);
    let off = 8;
    for (let i = 0; i < copyCount; i++) {
      pos[i * 3]     = dv.getInt16(off, true) * 0.0001;
      pos[i * 3 + 1] = dv.getInt16(off + 2, true) * 0.0001;
      pos[i * 3 + 2] = dv.getInt16(off + 4, true) * 0.0001;
      col[i * 3]     = dv.getUint8(off + 6) / 255.0;
      col[i * 3 + 1] = dv.getUint8(off + 7) / 255.0;
      col[i * 3 + 2] = dv.getUint8(off + 8) / 255.0;
      const aByte = dv.getUint8(off + 9);
      attr[i * 2]     = (aByte >> 4) & 0x0f;
      attr[i * 2 + 1] = aByte & 0x0f;
      off += 10;
    }
    for (let i = copyCount; i < N; i++) {
      const s = i % copyCount;
      pos[i * 3] = pos[s * 3]; pos[i * 3 + 1] = pos[s * 3 + 1]; pos[i * 3 + 2] = pos[s * 3 + 2];
      col[i * 3] = col[s * 3]; col[i * 3 + 1] = col[s * 3 + 1]; col[i * 3 + 2] = col[s * 3 + 2];
      attr[i * 2] = attr[s * 2]; attr[i * 2 + 1] = attr[s * 2 + 1];
    }
    return { count: N, pos, col, attr };
  }

  function HeroFieldFactory(canvas, heroEl, opts = {}) {
    const getMotionOn = opts.getMotionOn || (() => true);

    let gl = null, prog = null, vao = null;
    let bufPosA = null, bufColA = null, bufAttrA = null;
    let bufPosB = null, bufColB = null, bufAttrB = null;
    let bufSeed = null;
    let U = {};

    let N = 0;
    let ready = false;
    const shapes = {};
    const inflight = {};
    let fromKey = 'gate', toKey = 'gate', desiredKey = 'gate';
    let morph = 1.0;
    let morphStart = 0;
    const MORPH_MS = 1050;

    let W = 0, H = 0, dpr = 1;
    let visible = true, running = false, rafId = null, t0 = performance.now();
    let reduceDraw = false;

    let mx = -999, my = -999, tmx = -999, tmy = -999;
    let dragYaw = 0, dragPitch = 0, tDragYaw = 0, tDragPitch = 0;
    let dragging = false, dragPointerId = null, orbitNotified = false;
    let dragStartX = 0, dragStartY = 0, dragLastX = 0, dragLastY = 0, dragMoved = 0, dragStartT = 0;
    let hoverActive = 0, targetHover = 0;
    const pulses = [
      { x: 0, y: 0, r: 0, amp: 0 },
      { x: 0, y: 0, r: 0, amp: 0 },
      { x: 0, y: 0, r: 0, amp: 0 }
    ];
    let pulseCursor = 0;

    function addPulse(x, y, amp) {
      const p = pulses[pulseCursor % 3];
      pulseCursor++;
      p.x = x; p.y = y; p.r = 12; p.amp = amp;
    }

    function uploadSlotA(sh) {
      gl.bindBuffer(gl.ARRAY_BUFFER, bufPosA);  gl.bufferData(gl.ARRAY_BUFFER, sh.pos, gl.DYNAMIC_DRAW);
      gl.bindBuffer(gl.ARRAY_BUFFER, bufColA);  gl.bufferData(gl.ARRAY_BUFFER, sh.col, gl.DYNAMIC_DRAW);
      gl.bindBuffer(gl.ARRAY_BUFFER, bufAttrA); gl.bufferData(gl.ARRAY_BUFFER, sh.attr, gl.DYNAMIC_DRAW);
    }

    function uploadSlotB(sh) {
      gl.bindBuffer(gl.ARRAY_BUFFER, bufPosB);  gl.bufferData(gl.ARRAY_BUFFER, sh.pos, gl.DYNAMIC_DRAW);
      gl.bindBuffer(gl.ARRAY_BUFFER, bufColB);  gl.bufferData(gl.ARRAY_BUFFER, sh.col, gl.DYNAMIC_DRAW);
      gl.bindBuffer(gl.ARRAY_BUFFER, bufAttrB); gl.bufferData(gl.ARRAY_BUFFER, sh.attr, gl.DYNAMIC_DRAW);
    }

    function loadLandmark(key) {
      if (shapes[key]) return Promise.resolve(shapes[key]);
      if (inflight[key]) return inflight[key];
      const meta = LANDMARKS[key];
      if (!meta) return Promise.resolve(null);
      inflight[key] = fetch(meta.url)
        .then(res => {
          if (!res.ok) throw new Error('HTTP ' + res.status);
          return res.arrayBuffer();
        })
        .then(buf => {
          const parsed = parseNlibBuffer(buf, N || 0);
          if (!parsed) return null;
          shapes[key] = parsed;
          return parsed;
        })
        .catch(err => {
          console.warn('[HeroField] Failed to load landmark ' + key + ':', err);
          return null;
        })
        .finally(() => {
          delete inflight[key];
        });
      return inflight[key];
    }

    function scheduleIdlePreload() {
      let idx = 0;
      const idle = window.requestIdleCallback || (fn => setTimeout(fn, 900));
      const next = () => {
        if (idx >= PRELOAD_ORDER.length) return;
        const key = PRELOAD_ORDER[idx++];
        if (shapes[key]) { next(); return; }
        loadLandmark(key).then(() => idle(next));
      };
      idle(next);
    }

    function applyTransition(nextKey) {
      if (!ready || nextKey === toKey) return;
      const curTarget = shapes[toKey];
      const nextTarget = shapes[nextKey];
      if (!curTarget || !nextTarget) return;
      uploadSlotA(curTarget);
      uploadSlotB(nextTarget);
      fromKey = toKey;
      toKey = nextKey;
      morph = 0.0;
      morphStart = performance.now();
      tDragYaw *= 0.35;
      tDragPitch *= 0.35;
      if (W && H) addPulse(W * 0.56, H * 0.52, 0.58);
      if (reduceDraw) {
        morph = 1.0;
        draw(performance.now());
      }
    }

    function setupGL() {
      gl = canvas.getContext('webgl2', {
        alpha: true,
        antialias: false,
        depth: false,
        premultipliedAlpha: false,
        powerPreference: 'high-performance'
      });
      if (!gl) return false;

      const vs = compileShader(gl, gl.VERTEX_SHADER, VS_SRC);
      const fs = compileShader(gl, gl.FRAGMENT_SHADER, FS_SRC);
      if (!vs || !fs) return false;

      prog = gl.createProgram();
      gl.attachShader(prog, vs);
      gl.attachShader(prog, fs);
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
        console.warn('[HeroField] Program link error:', gl.getProgramInfoLog(prog));
        return false;
      }

      const uNames = [
        'uTime', 'uMorph', 'uYaw', 'uPitch',
        'uRes', 'uCenter', 'uScale', 'uCamDist', 'uFov', 'uDpr',
        'uIsMobile', 'uMotion', 'uMouse', 'uHoverActive',
        'uPulse0', 'uPulse1', 'uPulse2'
      ];
      uNames.forEach(n => { U[n] = gl.getUniformLocation(prog, n); });

      vao = gl.createVertexArray();
      gl.bindVertexArray(vao);

      const makeVBO = (loc, size) => {
        const b = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, b);
        gl.enableVertexAttribArray(loc);
        gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0);
        return b;
      };
      bufPosA  = makeVBO(0, 3);
      bufColA  = makeVBO(1, 3);
      bufAttrA = makeVBO(2, 2);
      bufPosB  = makeVBO(3, 3);
      bufColB  = makeVBO(4, 3);
      bufAttrB = makeVBO(5, 2);
      bufSeed  = makeVBO(6, 1);

      gl.bindVertexArray(null);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.disable(gl.DEPTH_TEST);
      return true;
    }

    function resize() {
      if (!canvas || !heroEl) return;
      const rect = heroEl.getBoundingClientRect();
      W = Math.max(320, Math.round(rect.width));
      H = Math.max(rect.height, window.innerHeight);
      dpr = Math.min(window.devicePixelRatio || 1, W < 768 ? 1.5 : 2.0);
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      if (gl) gl.viewport(0, 0, canvas.width, canvas.height);
      if (ready && reduceDraw) draw(performance.now());
    }

    function draw(now) {
      if (!gl || !ready || !W || !H) return;
      const time = reduceDraw ? 0.0 : (now - t0) * 0.001;
      const isShortLandscape = H < 560 && W > H;
      const isPortraitMobile = W < 768 && !isShortLandscape;
      const isMobile = isPortraitMobile || W < 768;

      if (morph < 1.0) {
        morph = reduceDraw ? 1.0 : clamp((now - morphStart) / MORPH_MS, 0.0, 1.0);
      }

      if (tmx < -900) { tmx = W * 0.54; tmy = H * 0.52; mx = tmx; my = tmy; }
      mx = lerp(mx, tmx, 0.11);
      my = lerp(my, tmy, 0.11);
      hoverActive = lerp(hoverActive, reduceDraw ? 0.0 : targetHover, 0.09);

      for (let i = 0; i < 3; i++) {
        const pl = pulses[i];
        if (pl.amp > 0.005) {
          pl.r += 11.5;
          pl.amp *= 0.942;
          if (pl.amp < 0.008) pl.amp = 0;
        }
      }

      const normMx = (mx / Math.max(1, W)) - 0.5;
      const normMy = (my / Math.max(1, H)) - 0.5;

      const mA = LANDMARKS[fromKey] || LANDMARKS.gate;
      const mB = LANDMARKS[toKey] || LANDMARKS.gate;
      const camT = smoothstep01(morph);

      const baseYaw = lerp(mA.yaw, mB.yaw, camT);
      const basePitch = lerp(mA.pitch, mB.pitch, camT);
      const baseCamDist = lerp(mA.camDist, mB.camDist, camT);
      const baseYOff = lerp(mA.yOff, mB.yOff, camT);

      // Interactive drag-to-orbit spring return + architectural 3D parallax & breathing sway
      if (!dragging) {
        tDragYaw = lerp(tDragYaw, 0, 0.032);
        tDragPitch = lerp(tDragPitch, 0, 0.032);
      }
      const dragEase = dragging ? 0.24 : 0.12;
      dragYaw = lerp(dragYaw, tDragYaw, dragEase);
      dragPitch = lerp(dragPitch, tDragPitch, dragEase);

      const swayScale = toKey === 'b5' ? 0.55 : 1.0;
      const yaw = baseYaw + dragYaw + normMx * (0.48 * swayScale) + Math.sin(time * 0.30) * (0.09 * swayScale);
      const pitch = basePitch + dragPitch + normMy * (0.20 * swayScale) + Math.cos(time * 0.24) * (0.028 * swayScale);

      // 5-tier responsive safe-box framing (dual-axis width/height constraint)
      const viewH = Math.min(H, Math.max(window.innerHeight || H, 320));
      const dossierOn = document.documentElement.classList.contains('dossier-on');
      const SPAN_W = 3.15;
      const SPAN_H = 2.05;
      const REF_DIST = 5.15;
      let boxW, boxH, cx, cy, camDist, fov;

      if (isShortLandscape) {
        fov = 520.0;
        boxW = clamp(W * 0.48, 220, 480);
        boxH = clamp(viewH * 0.72, 220, 420);
        cx = W * 0.68;
        cy = viewH * (0.52 + baseYOff * 0.85);
        camDist = baseCamDist + 0.15;
      } else if (isPortraitMobile) {
        fov = 480.0;
        boxW = clamp(W * 0.90, 260, 620);
        boxH = clamp(viewH * 0.42, 240, 420);
        cx = W * 0.50;
        cy = viewH * (0.69 + baseYOff * 0.65);
        camDist = baseCamDist + 0.25;
      } else if (!dossierOn) {
        fov = 640.0;
        boxW = clamp(W * 0.70, 460, 820);
        boxH = clamp(viewH * 0.60, 360, 560);
        cx = W * 0.54;
        cy = viewH * (0.54 + baseYOff * 0.90);
        camDist = baseCamDist;
      } else if (W >= 1600) {
        fov = 740.0;
        boxW = clamp(W * 0.49, 780, 960);
        boxH = clamp(viewH * 0.68, 520, 700);
        cx = W * 0.52;
        cy = viewH * (0.52 + baseYOff);
        camDist = baseCamDist;
      } else {
        fov = 720.0;
        boxW = clamp(W * 0.50, 620, 820);
        boxH = clamp(viewH * 0.66, 420, 620);
        cx = W * 0.52;
        cy = viewH * (0.52 + baseYOff);
        camDist = baseCamDist;
      }

      const fitPxPerUnit = Math.min(boxW / SPAN_W, boxH / SPAN_H);
      const scale = fitPxPerUnit * (REF_DIST / fov);

      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.useProgram(prog);
      gl.bindVertexArray(vao);

      gl.uniform1f(U.uTime, time);
      gl.uniform1f(U.uMorph, morph);
      gl.uniform1f(U.uYaw, yaw);
      gl.uniform1f(U.uPitch, pitch);
      gl.uniform2f(U.uRes, W, H);
      gl.uniform2f(U.uCenter, cx, cy);
      gl.uniform1f(U.uScale, scale);
      gl.uniform1f(U.uCamDist, camDist);
      gl.uniform1f(U.uFov, fov);
      gl.uniform1f(U.uDpr, dpr);
      gl.uniform1f(U.uIsMobile, isPortraitMobile ? 1.0 : 0.0);
      gl.uniform1f(U.uMotion, reduceDraw ? 0.0 : 1.0);
      gl.uniform2f(U.uMouse, mx, my);
      gl.uniform1f(U.uHoverActive, hoverActive);
      gl.uniform4f(U.uPulse0, pulses[0].x, pulses[0].y, pulses[0].r, pulses[0].amp);
      gl.uniform4f(U.uPulse1, pulses[1].x, pulses[1].y, pulses[1].r, pulses[1].amp);
      gl.uniform4f(U.uPulse2, pulses[2].x, pulses[2].y, pulses[2].r, pulses[2].amp);

      const drawCount = isPortraitMobile ? Math.min(N, 24000) : (isShortLandscape && W < 900 ? Math.min(N, 26000) : N);
      gl.drawArrays(gl.POINTS, 0, drawCount);
      gl.bindVertexArray(null);
    }

    function loop(now) {
      if (!running) return;
      rafId = requestAnimationFrame(loop);
      if (document.documentElement.classList.contains('is-jumping')) return;
      draw(now);
    }

    function start() {
      if (!gl || !ready || !getMotionOn() || reduceDraw) return;
      if (!visible || running) return;
      running = true;
      rafId = requestAnimationFrame(loop);
    }

    function stop() {
      running = false;
      if (rafId) cancelAnimationFrame(rafId);
      rafId = null;
    }

    function setFocus(key) {
      const next = (key && LANDMARKS[key]) ? key : 'gate';
      desiredKey = next;
      if (!ready) return;
      if (shapes[next]) {
        applyTransition(next);
      } else {
        loadLandmark(next).then(loaded => {
          if (loaded && desiredKey === next) applyTransition(next);
        });
      }
    }

    function drawOnce() {
      reduceDraw = true;
      stop();
      if (ready) draw(performance.now());
    }

    function setMotion(on) {
      if (!gl) return;
      if (on) {
        reduceDraw = false;
        resize();
        if (ready && visible && !document.hidden) start();
      } else {
        drawOnce();
      }
    }

    function init() {
      if (!canvas || !heroEl) return;
      const ok = setupGL();
      resize();
      if (!ok) return;

      reduceDraw = !getMotionOn();

      const io = new IntersectionObserver(en => {
        visible = en[0].isIntersecting;
        if (visible && !document.hidden && !reduceDraw) start();
        else stop();
      }, { threshold: 0.02 });
      io.observe(heroEl);

      document.addEventListener('visibilitychange', () => {
        if (document.hidden) stop();
        else if (visible && !reduceDraw) start();
      });

      heroEl.addEventListener('pointermove', e => {
        const r = heroEl.getBoundingClientRect();
        tmx = e.clientX - r.left;
        tmy = e.clientY - r.top;
        targetHover = 1.0;
      }, { passive: true });

      heroEl.addEventListener('pointerleave', () => {
        targetHover = 0.0;
      }, { passive: true });

      heroEl.addEventListener('pointerdown', e => {
        if (e.button && e.button > 0) return;
        if (e.target && e.target.closest && e.target.closest('a,button,input,textarea,.dossier,.hero-landmark-bar,.nav')) return;
        dragging = true;
        dragPointerId = e.pointerId;
        orbitNotified = false;
        dragStartX = dragLastX = e.clientX;
        dragStartY = dragLastY = e.clientY;
        dragMoved = 0;
        dragStartT = performance.now();
      }, { passive: true });

      window.addEventListener('pointermove', e => {
        if (!dragging || e.pointerId !== dragPointerId) return;
        const dx = e.clientX - dragLastX;
        const dy = e.clientY - dragLastY;
        dragLastX = e.clientX;
        dragLastY = e.clientY;
        dragMoved += Math.hypot(dx, dy);
        tDragYaw = clamp(tDragYaw + dx * 0.0055, -1.15, 1.15);
        tDragPitch = clamp(tDragPitch + dy * 0.0038, -0.45, 0.55);
        if (dragMoved > 6 && !orbitNotified) {
          orbitNotified = true;
          heroEl.classList.add('is-orbiting');
          window.dispatchEvent(new CustomEvent('hero-orbit-start'));
        }
      }, { passive: true });

      const finishDrag = e => {
        if (!dragging || (e && e.pointerId !== undefined && e.pointerId !== dragPointerId)) return;
        const endX = e && e.clientX !== undefined ? e.clientX : dragLastX;
        const endY = e && e.clientY !== undefined ? e.clientY : dragLastY;
        const totalDx = endX - dragStartX;
        const totalDy = endY - dragStartY;
        const dt = performance.now() - dragStartT;
        if (dragMoved < 10) {
          const r = heroEl.getBoundingClientRect();
          addPulse(endX - r.left, endY - r.top, 1.0);
        } else if (e && e.pointerType === 'touch' && dt < 440 && Math.abs(totalDx) > 48 && Math.abs(totalDx) > Math.abs(totalDy) * 1.45) {
          window.dispatchEvent(new CustomEvent('hero-landmark-swipe', { detail: { delta: totalDx < 0 ? 1 : -1 } }));
        }
        dragging = false;
        dragPointerId = null;
        heroEl.classList.remove('is-orbiting');
        if (orbitNotified) {
          orbitNotified = false;
          window.dispatchEvent(new CustomEvent('hero-orbit-end'));
        }
      };
      window.addEventListener('pointerup', finishDrag, { passive: true });
      window.addEventListener('pointercancel', finishDrag, { passive: true });

      loadLandmark('gate').then(gate => {
        if (!gate) return;
        N = gate.count;
        const seeds = new Float32Array(N);
        for (let i = 0; i < N; i++) {
          seeds[i] = ((i * 2654435761) >>> 0) / 4294967296;
        }
        gl.bindBuffer(gl.ARRAY_BUFFER, bufSeed);
        gl.bufferData(gl.ARRAY_BUFFER, seeds, gl.STATIC_DRAW);
        uploadSlotA(gate);
        uploadSlotB(gate);
        fromKey = 'gate';
        toKey = 'gate';
        morph = 1.0;
        ready = true;
        if (reduceDraw) draw(performance.now());
        else if (visible && !document.hidden) start();
        setTimeout(scheduleIdlePreload, 2200);
        if (desiredKey !== 'gate') setFocus(desiredKey);
      });
    }

    return { init, resize, drawOnce, setMotion, setFocus };
  }

  window.HeroFieldFactory = HeroFieldFactory;
})();
