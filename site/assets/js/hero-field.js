/* ============================================================================
   HERO-FIELD.JS — 45,000-Particle GPU WebGL2 Hybrid Engine
   - Default state ('lib'): Dense 3D architectural point cloud of NJUPT Xianlin
     Library loaded from assets/data/njupt-lib.bin (45,000 points, baked AO &
     architectural lighting, recessed glass curtain wall, 5 warm interior floors,
     cantilevered canopy, 3D LIBRARY signage, 16-step staircase & reflection).
   - Hovering paper index rows ('p1'..'p6'): GPU vertex-shader helical curl
     morph into 6 mathematical strange attractors & minimal surfaces.
   - Zero external dependencies. Calibrated for warm paper (#F1EEE5) Hero theme.
   ============================================================================ */
(() => {
  'use strict';

  const DATA_URL = 'assets/data/njupt-lib.bin?v=20261222b1';
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;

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
  uniform float uIsLibA;
  uniform float uIsLibB;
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
    float libWeight = mix(uIsLibA, uIsLibB, m);

    // Helical curl-twist displacement mid-morph
    if (arc > 0.001) {
      float ang = arc * (1.85 + aSeed * 2.2);
      float ca = cos(ang), sa = sin(ang);
      vec2 xz = vec2(pos.x * ca - pos.z * sa, pos.x * sa + pos.z * ca);
      pos.x = mix(pos.x, xz.x, arc * 0.72);
      pos.z = mix(pos.z, xz.y, arc * 0.72);
      pos.y += arc * (sin(aSeed * 25.1327 + uTime * 2.0) * 0.28);
    }

    // Living architectural micro-physics in NJUPT Library state
    float glint = 0.0;
    if (uMotion > 0.5 && libWeight > 0.05) {
      if (role > 4.5 && role < 5.5) {
        // Plaza pool reflection gentle water shimmer
        pos.y += sin(uTime * 2.2 + pos.x * 5.2 + pos.z * 3.6) * 0.014 * libWeight;
        pos.x += cos(uTime * 1.7 + pos.z * 4.4) * 0.008 * libWeight;
      } else if (role > 5.5) {
        // Campus trees subtle breeze sway
        float sway = sin(uTime * 1.35 + pos.x * 2.1 + aSeed * 6.283) * 0.011 * libWeight;
        pos.x += sway;
      } else if (role > 0.5 && role < 1.5) {
        // Diagonal sunlight sheen sweeping across glass curtain wall
        float wavePos = mod(uTime * 0.42, 3.6) - 1.5;
        float d = (pos.x * 0.65 - pos.y * 0.45) - wavePos;
        glint = exp(-(d * d) / 0.045) * libWeight;
        col = mix(col, vec3(0.04, 0.56, 0.88), glint * 0.52);
      } else if (role > 2.5 && role < 3.5) {
        // Warm interior reading-hall lamp breathing
        float pulse = 0.92 + 0.08 * sin(uTime * 1.6 + pos.x * 2.0 + aSeed * 6.28);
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
        // Radial lift + Lorentz tangential swirl
        screenPos += (n * 24.0 + tang * 28.0) * f;
        rp.z += f * 0.62;
        hoverBoost = f;
        col = mix(col, vec3(0.02, 0.54, 0.86), f * 0.45);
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
    float depthFade = clamp((rp.z + 2.6) / 4.8, 0.28, 1.0);
    float leftMask = (uIsMobile > 0.5)
      ? 0.88
      : (0.14 + 0.86 * smoothstep(uRes.x * 0.10, uRes.x * 0.42, screenPos.x));

    // Role-based opacity tuning calibrated for warm paper (#F1EEE5)
    float roleAlpha = 0.84;
    if (libWeight > 0.5) {
      if (role > 4.5 && role < 5.5) roleAlpha = 0.36;       // water reflection
      else if (role > 1.5 && role < 2.5) roleAlpha = 0.96;  // LIBRARY signage & canopy
      else if (role > 0.5 && role < 1.5) roleAlpha = 0.88;  // glass curtain wall
      else if (role > 2.5 && role < 3.5) roleAlpha = 0.86;  // warm interior floors
      else if (role > 5.5) roleAlpha = 0.74;                // campus trees
    } else {
      roleAlpha = 0.86;
    }

    vCol = col;
    vAlpha = roleAlpha * (0.42 + 0.58 * depthFade) * leftMask * (1.0 - arc * 0.12);

    float basePx = (0.34 * szNibble + 0.55) * (uFov / (zDist * 140.0));
    float ptSize = basePx * uDpr * (1.0 + glint * 0.45 + hoverBoost * 0.42 + arc * 0.25);
    gl_PointSize = clamp(ptSize, 1.45 * uDpr, 7.8 * uDpr);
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
    // Crisp circular architectural bokeh sprite with smooth anti-aliased edge
    float soft = exp(-r2 * 10.5);
    float a = soft * vAlpha;
    if (a < 0.015) discard;
    outColor = vec4(vCol, a);
  }
  `;

  /* --------------------------------------------------------------------------
     6 High-Density 45,000-Particle Mathematical Attractors / Surfaces
     Each returns { pos: Float32Array(N*3), col: Float32Array(N*3), attr: Float32Array(N*2) }
     -------------------------------------------------------------------------- */
  function mixRGB(a, b, t) {
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  }

  function buildAttractor(key, N) {
    const pos = new Float32Array(N * 3);
    const col = new Float32Array(N * 3);
    const attr = new Float32Array(N * 2);

    // Deterministic PRNG
    let seed = (key.charCodeAt(1) || 49) * 1664525 + 20261942;
    const rnd = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    if (key === 'p1') {
      // Hopf Fibration S^3 -> S^2 (72 linked Clifford fibers)
      const cA = [0.02, 0.46, 0.34], cB = [0.05, 0.58, 0.62], cC = [0.82, 0.46, 0.04];
      const fibers = 72;
      const per = Math.floor(N / fibers);
      let idx = 0;
      for (let f = 0; f < fibers; f++) {
        const u = f / fibers;
        const eta = 0.22 + u * 1.18;
        const xi1 = (f * 2.3999632) % (Math.PI * 2);
        const fc = u < 0.5 ? mixRGB(cA, cB, u * 2) : mixRGB(cB, cC, (u - 0.5) * 2);
        for (let k = 0; k < per && idx < N; k++) {
          const xi2 = (k / per) * Math.PI * 2;
          const x1 = Math.cos(xi1 + xi2) * Math.sin(eta);
          const x2 = Math.sin(xi1 + xi2) * Math.sin(eta);
          const x3 = Math.cos(xi1 - xi2) * Math.cos(eta);
          const x4 = Math.sin(xi1 - xi2) * Math.cos(eta);
          const denom = Math.max(0.32, 1.04 - x4);
          const j = (rnd() - 0.5) * 0.015;
          pos[idx * 3]     = clamp(x1 / denom, -2.6, 2.6) * 0.88 + j;
          pos[idx * 3 + 1] = clamp(x2 / denom, -2.0, 2.0) * 0.78 + j;
          pos[idx * 3 + 2] = clamp(x3 / denom, -2.6, 2.6) * 0.88 + j;
          col[idx * 3] = fc[0]; col[idx * 3 + 1] = fc[1]; col[idx * 3 + 2] = fc[2];
          attr[idx * 2] = 4.6 + (k % 3 === 0 ? 1.6 : 0.0);
          attr[idx * 2 + 1] = 1.0;
          idx++;
        }
      }
      while (idx < N) {
        pos[idx * 3] = (rnd() - 0.5) * 2.0; pos[idx * 3 + 1] = (rnd() - 0.5) * 1.4; pos[idx * 3 + 2] = (rnd() - 0.5) * 2.0;
        col[idx * 3] = cA[0]; col[idx * 3 + 1] = cA[1]; col[idx * 3 + 2] = cA[2];
        attr[idx * 2] = 4.2; attr[idx * 2 + 1] = 1.0;
        idx++;
      }
    } else if (key === 'p2') {
      // Gyroid Triply Periodic Minimal Surface: sin(x)cos(y)+sin(y)cos(z)+sin(z)cos(x)=0
      const cA = [0.07, 0.24, 0.68], cB = [0.02, 0.48, 0.78], cC = [0.30, 0.22, 0.72];
      const L = Math.PI * 1.55;
      let idx = 0, guard = 0;
      while (idx < N && guard < N * 18) {
        guard++;
        let x = (rnd() * 2 - 1) * L;
        let y = (rnd() * 2 - 1) * L;
        let z = (rnd() * 2 - 1) * L;
        if (x * x + y * y + z * z > L * L) continue;
        // 2 Newton-Raphson steps onto the exact zero level set f(x,y,z)=0
        let f = Math.sin(x) * Math.cos(y) + Math.sin(y) * Math.cos(z) + Math.sin(z) * Math.cos(x);
        if (Math.abs(f) > 0.48) continue;
        for (let it = 0; it < 2; it++) {
          const gx = Math.cos(x) * Math.cos(y) - Math.sin(z) * Math.sin(x);
          const gy = -Math.sin(x) * Math.sin(y) + Math.cos(y) * Math.cos(z);
          const gz = -Math.sin(y) * Math.sin(z) + Math.cos(z) * Math.cos(x);
          const g2 = gx * gx + gy * gy + gz * gz + 1e-4;
          const step = f / g2;
          x -= gx * step; y -= gy * step; z -= gz * step;
          f = Math.sin(x) * Math.cos(y) + Math.sin(y) * Math.cos(z) + Math.sin(z) * Math.cos(x);
        }
        if (Math.abs(f) > 0.04) continue;
        const sc = 0.36;
        pos[idx * 3] = x * sc; pos[idx * 3 + 1] = y * sc; pos[idx * 3 + 2] = z * sc;
        const t = clamp((y / L) * 0.5 + 0.5, 0, 1);
        const fc = t < 0.5 ? mixRGB(cA, cB, t * 2) : mixRGB(cB, cC, (t - 0.5) * 2);
        col[idx * 3] = fc[0]; col[idx * 3 + 1] = fc[1]; col[idx * 3 + 2] = fc[2];
        attr[idx * 2] = 4.8; attr[idx * 2 + 1] = 1.0;
        idx++;
      }
      while (idx < N) {
        const src = (idx % Math.max(1, idx - 1)) * 3;
        pos[idx * 3] = pos[src]; pos[idx * 3 + 1] = pos[src + 1]; pos[idx * 3 + 2] = pos[src + 2];
        col[idx * 3] = cB[0]; col[idx * 3 + 1] = cB[1]; col[idx * 3 + 2] = cB[2];
        attr[idx * 2] = 4.4; attr[idx * 2 + 1] = 1.0;
        idx++;
      }
    } else if (key === 'p3') {
      // Lorenz Strange Attractor via RK4 (multi-trajectory silk sheets)
      const cA = [0.05, 0.44, 0.46], cB = [0.08, 0.32, 0.72], cC = [0.02, 0.56, 0.68];
      const s = 10, rho = 28, beta = 8 / 3, dt = 0.0052;
      let x = 0.12, y = 0.0, z = 0.0;
      const step = () => {
        const dx1 = s * (y - x), dy1 = x * (rho - z) - y, dz1 = x * y - beta * z;
        const x2 = x + dx1 * dt * 0.5, y2 = y + dy1 * dt * 0.5, z2 = z + dz1 * dt * 0.5;
        const dx2 = s * (y2 - x2), dy2 = x2 * (rho - z2) - y2, dz2 = x2 * y2 - beta * z2;
        const x3 = x + dx2 * dt * 0.5, y3 = y + dy2 * dt * 0.5, z3 = z + dz2 * dt * 0.5;
        const dx3 = s * (y3 - x3), dy3 = x3 * (rho - z3) - y3, dz3 = x3 * y3 - beta * z3;
        const x4 = x + dx3 * dt, y4 = y + dy3 * dt, z4 = z + dz3 * dt;
        const dx4 = s * (y4 - x4), dy4 = x4 * (rho - z4) - y4, dz4 = x4 * y4 - beta * z4;
        x += (dx1 + 2 * dx2 + 2 * dx3 + dx4) * dt / 6;
        y += (dy1 + 2 * dy2 + 2 * dy3 + dy4) * dt / 6;
        z += (dz1 + 2 * dz2 + 2 * dz3 + dz4) * dt / 6;
      };
      for (let w = 0; w < 800; w++) step();
      for (let i = 0; i < N; i++) {
        step();
        const j = 0.012;
        pos[i * 3]     = x * 0.095 + (rnd() - 0.5) * j;
        pos[i * 3 + 1] = (z - 25.5) * 0.078 + (rnd() - 0.5) * j;
        pos[i * 3 + 2] = y * 0.095 + (rnd() - 0.5) * j;
        const t = clamp((x + 20) / 40, 0, 1);
        const fc = t < 0.5 ? mixRGB(cA, cB, t * 2) : mixRGB(cB, cC, (t - 0.5) * 2);
        col[i * 3] = fc[0]; col[i * 3 + 1] = fc[1]; col[i * 3 + 2] = fc[2];
        attr[i * 2] = 4.6; attr[i * 2 + 1] = 1.0;
      }
    } else if (key === 'p4') {
      // 4D Clifford Torus with Clean Erased Core Cavity (CentraGate signature!)
      const cA = [0.74, 0.09, 0.36], cB = [0.02, 0.48, 0.68], cGold = [0.84, 0.50, 0.05];
      const invS2 = 1 / Math.sqrt(2);
      for (let i = 0; i < N; i++) {
        const u = rnd() * Math.PI * 2;
        const v = rnd() * Math.PI * 2;
        // Clean concept-erasure cavity wedge around u ~ 0.85
        const du = Math.abs(Math.atan2(Math.sin(u - 0.85), Math.cos(u - 0.85)));
        const inCavity = du < 0.34;
        const uu = inCavity ? (0.85 + (du < 0.17 ? -0.35 : 0.35) + (rnd() - 0.5) * 0.03) : u;
        const onRim = inCavity || Math.abs(du - 0.36) < 0.06;
        const x1 = Math.cos(uu) * invS2, x2 = Math.sin(uu) * invS2;
        const x3 = Math.cos(v) * invS2,  x4 = Math.sin(v) * invS2;
        const d = Math.max(0.38, 1.36 - x4);
        pos[i * 3]     = (x1 / d) * 1.92;
        pos[i * 3 + 1] = (x3 / d) * 1.48;
        pos[i * 3 + 2] = (x2 / d) * 1.92;
        const t = (Math.sin(v) + 1) * 0.5;
        const fc = onRim ? cGold : mixRGB(cA, cB, t);
        col[i * 3] = fc[0]; col[i * 3 + 1] = fc[1]; col[i * 3 + 2] = fc[2];
        attr[i * 2] = onRim ? 6.2 : 4.6;
        attr[i * 2 + 1] = onRim ? 2.0 : 1.0;
      }
    } else if (key === 'p5') {
      // Aizawa Strange Attractor via RK4 (organic spindle-torus)
      const cA = [0.36, 0.12, 0.72], cB = [0.12, 0.38, 0.82], cC = [0.64, 0.12, 0.68];
      const a = 0.95, b = 0.7, c = 0.6, d = 3.5, e = 0.25, f = 0.1, dt = 0.0085;
      let x = 0.1, y = 0.0, z = 0.0;
      const deriv = (px, py, pz) => [
        (pz - b) * px - d * py,
        d * px + (pz - b) * py,
        c + a * pz - (pz * pz * pz) / 3 - (px * px + py * py) * (1 + e * pz) + f * pz * px * px * px
      ];
      const step = () => {
        const k1 = deriv(x, y, z);
        const k2 = deriv(x + k1[0] * dt * 0.5, y + k1[1] * dt * 0.5, z + k1[2] * dt * 0.5);
        const k3 = deriv(x + k2[0] * dt * 0.5, y + k2[1] * dt * 0.5, z + k2[2] * dt * 0.5);
        const k4 = deriv(x + k3[0] * dt, y + k3[1] * dt, z + k3[2] * dt);
        x += (k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0]) * dt / 6;
        y += (k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1]) * dt / 6;
        z += (k1[2] + 2 * k2[2] + 2 * k3[2] + k4[2]) * dt / 6;
      };
      for (let w = 0; w < 600; w++) step();
      for (let i = 0; i < N; i++) {
        step();
        pos[i * 3]     = x * 1.18 + (rnd() - 0.5) * 0.01;
        pos[i * 3 + 1] = (z - 0.62) * 1.12 + (rnd() - 0.5) * 0.01;
        pos[i * 3 + 2] = y * 1.18 + (rnd() - 0.5) * 0.01;
        const t = clamp((z + 0.5) / 2.2, 0, 1);
        const fc = t < 0.5 ? mixRGB(cA, cB, t * 2) : mixRGB(cB, cC, (t - 0.5) * 2);
        col[i * 3] = fc[0]; col[i * 3 + 1] = fc[1]; col[i * 3 + 2] = fc[2];
        attr[i * 2] = 4.8; attr[i * 2 + 1] = 1.0;
      }
    } else {
      // p6: Halvorsen 3-Fold Symmetric Strange Attractor (RK4, a=1.4)
      const cA = [0.76, 0.08, 0.24], cB = [0.84, 0.46, 0.05], cC = [0.48, 0.14, 0.66];
      const a = 1.4, dt = 0.0048;
      let x = -1.48, y = -1.51, z = 2.04;
      const deriv = (px, py, pz) => [
        -a * px - 4 * py - 4 * pz - py * py,
        -a * py - 4 * pz - 4 * px - pz * pz,
        -a * pz - 4 * px - 4 * py - px * px
      ];
      const step = () => {
        const k1 = deriv(x, y, z);
        const k2 = deriv(x + k1[0] * dt * 0.5, y + k1[1] * dt * 0.5, z + k1[2] * dt * 0.5);
        const k3 = deriv(x + k2[0] * dt * 0.5, y + k2[1] * dt * 0.5, z + k2[2] * dt * 0.5);
        const k4 = deriv(x + k3[0] * dt, y + k3[1] * dt, z + k3[2] * dt);
        x += (k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0]) * dt / 6;
        y += (k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1]) * dt / 6;
        z += (k1[2] + 2 * k2[2] + 2 * k3[2] + k4[2]) * dt / 6;
      };
      for (let w = 0; w < 900; w++) step();
      for (let i = 0; i < N; i++) {
        step();
        pos[i * 3]     = x * 0.22 + (rnd() - 0.5) * 0.012;
        pos[i * 3 + 1] = y * 0.20 + (rnd() - 0.5) * 0.012;
        pos[i * 3 + 2] = z * 0.22 + (rnd() - 0.5) * 0.012;
        const r = Math.hypot(x, y, z);
        const t = clamp(r / 12.5, 0, 1);
        const fc = t < 0.5 ? mixRGB(cA, cB, t * 2) : mixRGB(cB, cC, (t - 0.5) * 2);
        col[i * 3] = fc[0]; col[i * 3 + 1] = fc[1]; col[i * 3 + 2] = fc[2];
        attr[i * 2] = 4.7; attr[i * 2 + 1] = 1.0;
      }
    }

    // Shuffle attractors with deterministic stride so morphing sweeps cleanly across space
    return { pos, col, attr };
  }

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

  function HeroFieldFactory(canvas, heroEl, opts = {}) {
    const getMotionOn = opts.getMotionOn || (() => true);

    let gl = null, prog = null, vao = null;
    let bufPosA = null, bufColA = null, bufAttrA = null;
    let bufPosB = null, bufColB = null, bufAttrB = null;
    let bufSeed = null;
    let U = {};

    let N = 0;
    let ready = false;
    let shapes = {};
    let fromKey = 'lib', toKey = 'lib';
    let morph = 1.0;
    let morphStart = 0;
    const MORPH_MS = 1050;

    let W = 0, H = 0, dpr = 1;
    let visible = true, running = false, rafId = null, t0 = performance.now();
    let reduceDraw = false;

    let mx = -999, my = -999, tmx = -999, tmy = -999;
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

    function getShape(key) {
      if (!shapes[key]) {
        if (key === 'lib') return shapes.lib;
        shapes[key] = buildAttractor(key, N);
      }
      return shapes[key];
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
        'uTime', 'uMorph', 'uIsLibA', 'uIsLibB', 'uYaw', 'uPitch',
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

    function unpackBinary(buf) {
      const dv = new DataView(buf);
      if (buf.byteLength < 8) return false;
      const magic = String.fromCharCode(dv.getUint8(0), dv.getUint8(1), dv.getUint8(2), dv.getUint8(3));
      if (magic !== 'NLIB') return false;
      const count = dv.getUint32(4, true);
      if (count <= 0 || buf.byteLength < 8 + count * 10) return false;

      N = count;
      const pos = new Float32Array(N * 3);
      const col = new Float32Array(N * 3);
      const attr = new Float32Array(N * 2);
      const seeds = new Float32Array(N);

      let off = 8;
      for (let i = 0; i < N; i++) {
        pos[i * 3]     = dv.getInt16(off, true) * 0.0001;
        pos[i * 3 + 1] = dv.getInt16(off + 2, true) * 0.0001;
        pos[i * 3 + 2] = dv.getInt16(off + 4, true) * 0.0001;
        col[i * 3]     = dv.getUint8(off + 6) / 255.0;
        col[i * 3 + 1] = dv.getUint8(off + 7) / 255.0;
        col[i * 3 + 2] = dv.getUint8(off + 8) / 255.0;
        const aByte = dv.getUint8(off + 9);
        attr[i * 2]     = (aByte >> 4) & 0x0f;
        attr[i * 2 + 1] = aByte & 0x0f;
        seeds[i] = ((i * 2654435761) >>> 0) / 4294967296;
        off += 10;
      }

      shapes.lib = { pos, col, attr };
      gl.bindBuffer(gl.ARRAY_BUFFER, bufSeed);
      gl.bufferData(gl.ARRAY_BUFFER, seeds, gl.STATIC_DRAW);
      uploadSlotA(shapes.lib);
      uploadSlotB(shapes.lib);
      fromKey = 'lib';
      toKey = 'lib';
      morph = 1.0;
      ready = true;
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
      const isMobile = W < 768;

      if (morph < 1.0) {
        morph = reduceDraw ? 1.0 : clamp((now - morphStart) / MORPH_MS, 0.0, 1.0);
      }

      // Smooth pointer tracking
      if (tmx < -900) { tmx = W * 0.58; tmy = H * 0.52; mx = tmx; my = tmy; }
      mx = lerp(mx, tmx, 0.11);
      my = lerp(my, tmy, 0.11);
      hoverActive = lerp(hoverActive, reduceDraw ? 0.0 : targetHover, 0.09);

      // Update expanding shockwaves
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

      const isLibA = fromKey === 'lib' ? 1.0 : 0.0;
      const isLibB = toKey === 'lib' ? 1.0 : 0.0;
      const libBlend = lerp(isLibA, isLibB, morph);

      // Iconic 3/4 architectural orbit for NJUPT Library; continuous 3D spin for attractors
      const libYaw = -0.26 + normMx * 0.62 + Math.sin(time * 0.30) * 0.11;
      const libPitch = 0.12 + normMy * 0.28 + Math.cos(time * 0.24) * 0.035;
      const attYaw = time * 0.32 + normMx * 1.15;
      const attPitch = 0.24 + normMy * 0.62 + Math.sin(time * 0.20) * 0.16;

      const yaw = lerp(attYaw, libYaw, libBlend);
      const pitch = lerp(attPitch, libPitch, libBlend);

      const cx = isMobile ? W * 0.50 : W * 0.56;
      const cy = isMobile ? H * 0.54 : H * 0.52;
      const camDist = isMobile ? 6.0 : 5.35;
      const fov = isMobile ? 480.0 : 720.0;
      const scale = (Math.min(W, H) / 760.0) * (isMobile ? 1.08 : 1.32);

      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.useProgram(prog);
      gl.bindVertexArray(vao);

      gl.uniform1f(U.uTime, time);
      gl.uniform1f(U.uMorph, morph);
      gl.uniform1f(U.uIsLibA, isLibA);
      gl.uniform1f(U.uIsLibB, isLibB);
      gl.uniform1f(U.uYaw, yaw);
      gl.uniform1f(U.uPitch, pitch);
      gl.uniform2f(U.uRes, W, H);
      gl.uniform2f(U.uCenter, cx, cy);
      gl.uniform1f(U.uScale, scale);
      gl.uniform1f(U.uCamDist, camDist);
      gl.uniform1f(U.uFov, fov);
      gl.uniform1f(U.uDpr, dpr);
      gl.uniform1f(U.uIsMobile, isMobile ? 1.0 : 0.0);
      gl.uniform1f(U.uMotion, reduceDraw ? 0.0 : 1.0);
      gl.uniform2f(U.uMouse, mx, my);
      gl.uniform1f(U.uHoverActive, hoverActive);
      gl.uniform4f(U.uPulse0, pulses[0].x, pulses[0].y, pulses[0].r, pulses[0].amp);
      gl.uniform4f(U.uPulse1, pulses[1].x, pulses[1].y, pulses[1].r, pulses[1].amp);
      gl.uniform4f(U.uPulse2, pulses[2].x, pulses[2].y, pulses[2].r, pulses[2].amp);

      const drawCount = isMobile ? Math.min(N, 24000) : N;
      gl.drawArrays(gl.POINTS, 0, drawCount);
      gl.bindVertexArray(null);
    }

    function loop(now) {
      if (!running) return;
      rafId = requestAnimationFrame(loop);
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
      const valid = { lib: 1, p1: 1, p2: 1, p3: 1, p4: 1, p5: 1, p6: 1 };
      const next = (key && valid[key]) ? key : 'lib';
      if (!ready || next === toKey) return;
      const curTarget = getShape(toKey);
      const nextTarget = getShape(next);
      if (!curTarget || !nextTarget) return;
      uploadSlotA(curTarget);
      uploadSlotB(nextTarget);
      fromKey = toKey;
      toKey = next;
      morph = 0.0;
      morphStart = performance.now();
      if (W && H) addPulse(W * 0.56, H * 0.52, 0.65);
      if (reduceDraw) {
        morph = 1.0;
        draw(performance.now());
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
        if (e.target && e.target.closest && e.target.closest('a,button,.dossier')) return;
        const r = heroEl.getBoundingClientRect();
        addPulse(e.clientX - r.left, e.clientY - r.top, 1.0);
      }, { passive: true });

      fetch(DATA_URL)
        .then(res => {
          if (!res.ok) throw new Error('HTTP ' + res.status);
          return res.arrayBuffer();
        })
        .then(buf => {
          if (!unpackBinary(buf)) return;
          if (reduceDraw) draw(performance.now());
          else if (visible && !document.hidden) start();
        })
        .catch(err => {
          console.warn('[HeroField] Failed to load NJUPT point cloud:', err);
        });
    }

    return { init, resize, drawOnce, setMotion, setFocus };
  }

  window.HeroFieldFactory = HeroFieldFactory;
})();
