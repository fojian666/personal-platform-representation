/* ============================================================================
   04 METHODS — INTERACTIVE MINI-GAMES SUITE (Modal Paper-Desk Edition)
   4 intuitive, full-loop games inside #modal (Theme 0 Paper Desk aesthetic):
     01 Permit Defense   (ParcelBridge-CA)   — 3-level CA wave tower-defense
     02 Blind-Zone Push  (Verso/AnisoShift)  — 3-level physics push + Fog of War
     03 Subspace Sniper  (CentraGate)        — 3-wave polar orthogonal arcade
     04 Protocol Court   (Relief/UNMUTE)     — 5-case timed Papers-Please audit
   Zero external dependencies · Retina Canvas · Mouse/Touch/Keyboard · ZH/EN
   ============================================================================ */
(function(){
  'use strict';

  const isEn = () => document.documentElement.dataset.lang === 'en';
  const T = (zh, en) => (isEn() ? en : zh);
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const hypot = (dx, dy) => Math.sqrt(dx * dx + dy * dy);

  /* ---------- Theme 0 Paper Desk Ink & Print Palette ---------- */
  const P = {
    paper: '#FAF8F2',
    paper2: '#F1EEE5',
    paper3: '#E8E4D9',
    ink: '#161615',
    ink2: '#33322F',
    muted: '#66625A',
    rule: 'rgba(22,22,21,0.16)',
    grid: 'rgba(22,22,21,0.08)',
    cobalt: '#1D39FF',
    teal: '#0086A8',
    emerald: '#0E8A5F',
    crimson: '#C92A4C',
    ochre: '#D68E2A',
    gold: '#C27803'
  };

  /* ---------- Lightweight WebAudio SFX Synth ---------- */
  const gameSFX = (() => {
    let ctx = null;
    function getCtx(){
      const btn = document.getElementById('sfxToggle');
      if (btn && btn.getAttribute('aria-pressed') === 'false') return null;
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      if (!ctx) { try { ctx = new AC(); } catch (e) { return null; } }
      if (ctx.state === 'suspended') { try { ctx.resume(); } catch (e) {} }
      return ctx;
    }
    function tone(freq, dur, type, vol, slide){
      const ac = getCtx();
      if (!ac) return;
      const now = ac.currentTime;
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(freq, now);
      if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(40, slide), now + dur);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(vol || 0.08, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      osc.connect(gain);
      gain.connect(ac.destination);
      osc.start(now);
      osc.stop(now + dur + 0.02);
    }
    return {
      place(){ tone(520, 0.09, 'triangle', 0.07, 740); },
      remove(){ tone(360, 0.08, 'sine', 0.05, 220); },
      block(){ tone(640, 0.11, 'triangle', 0.07, 920); },
      scan(){ tone(300, 0.28, 'sine', 0.07, 980); },
      erase(){ tone(760, 0.12, 'sawtooth', 0.055, 260); },
      hit(){ tone(220, 0.14, 'square', 0.06, 110); },
      warn(){ tone(190, 0.22, 'sawtooth', 0.07, 95); },
      combo(n){ tone(440 + Math.min(n, 8) * 65, 0.12, 'triangle', 0.075, 580 + Math.min(n, 8) * 75); },
      stamp(ok){
        tone(140, 0.08, 'square', 0.08, 70);
        setTimeout(() => tone(ok ? 660 : 280, 0.14, 'triangle', 0.07, ok ? 880 : 180), 65);
      },
      win(){
        [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.18, 'triangle', 0.08), i * 80));
      },
      lose(){
        [330, 277, 220].forEach((f, i) => setTimeout(() => tone(f, 0.2, 'sawtooth', 0.06), i * 110));
      }
    };
  })();

  const clickSfx = () => {
    if (window.__archiveSFX && window.__archiveSFX.click) window.__archiveSFX.click();
  };

  /* ---------- Persistent Session Progress & Grades ---------- */
  const LAB_META = [
    {
      id: 'm1', num: '01',
      tabZh: '规划师防线', tabEn: 'Permit Defense',
      titleZh: '规划师防线 · 批文引导 × 生态红线',
      titleEn: 'Permit Defense · Permits vs. Redline',
      subZh: '在地图上放「堤坝」挡住绿色生态红线，放「批文」把城市扩张吸进蓝色规划区，然后点「启动蔓延」。',
      subEn: 'Place Levees to guard the green redline and Permits to pull urban growth into the blue corridor, then Launch Waves.',
      paperId: 'p1', paperLabel: 'ParcelBridge-CA',
      sysId: 's1', sysLabel: 'ParcelBridge System'
    },
    {
      id: 'm2', num: '02',
      tabZh: '盲区抓放工坊', tabEn: 'Blind-Zone Push',
      titleZh: '盲区抓放工坊 · 遮挡战争迷雾 × 桌面推挤',
      titleEn: 'Blind-Zone Push · Occlusion Fog & Tabletop Physics',
      subZh: '像打台球一样按住青球向后拉并松手，让它稳停进金色 GOAL 圈；按「扫描脉冲」可照亮灰色阴影里的隐形暗柱。',
      subEn: 'Drag back from the cyan puck and release to shoot it into the gold GOAL circle. Use Scan Pulse to reveal hidden pillars in shadow cones.',
      paperId: 'p2', paperLabel: 'Verso',
      paperId2: 'p3', paperLabel2: 'AnisoShift'
    },
    {
      id: 'm3', num: '03',
      tabZh: '子空间狙击手', tabEn: 'Subspace Sniper',
      titleZh: '子空间狙击手 · 极坐标正交擦除',
      titleEn: 'Subspace Sniper · Polar Orthogonal Erasure',
      subZh: '鼠标瞄准红色「×」点击擦除，千万别打青色「✓」——放青色圆点平安进入中心 CORE 才能保住高保真度！',
      subEn: 'Aim & click to erase red × diamonds before they hit CORE. Never shoot cyan ✓ circles — let them reach CORE safely!',
      paperId: 'p4', paperLabel: 'CentraGate'
    },
    {
      id: 'm4', num: '04',
      tabZh: 'AI 测谎法庭', tabEn: 'AI Lie Court',
      titleZh: 'AI 测谎法庭 · 拆穿翻车的情感报告',
      titleEn: 'AI Lie Court · Catch Flawed Emotion Reports',
      subZh: '审查 5 份 AI 情绪报告：点原话标出关键线索，用 3 把测谎工具查它有没有误判，抓到翻车点「判错驳回」，没毛病点「判对放行」。',
      subEn: 'Review 5 AI emotion reports: click key phrases, run 3 quick checks to spot mistakes, then stamp REJECT or APPROVE.',
      paperId: 'p6', paperLabel: 'Relief',
      paperId2: 'p5', paperLabel2: 'UNMUTE'
    }
  ];

  const GRADE_RANK = { S: 3, A: 2, B: 1 };
  const clearedSet = new Set();
  const gradesMap = {};
  let activeIdx = 0;
  let activeCleanup = null;
  let activeHost = null;

  function markCleared(id, grade){
    clearedSet.add(id);
    const prev = gradesMap[id];
    if (!prev || (GRADE_RANK[grade] || 0) > (GRADE_RANK[prev] || 0)) {
      gradesMap[id] = grade || 'B';
    }
    syncHeaderProgress();
    syncMethodCues();
  }

  function setupCanvas(canvas){
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(320, Math.round(rect.width || 620));
    const h = Math.max(260, Math.round(rect.height || 340));
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx, w, h, dpr };
  }

  function drawPillLabel(ctx, x, y, text, color, bg){
    ctx.save();
    ctx.font = '600 10px "LXGW WenKai", "PingFang SC", sans-serif';
    const tw = ctx.measureText(text).width;
    const pw = tw + 12, ph = 18;
    const dpr = (ctx.getTransform && ctx.getTransform().a) || 1;
    const logicalW = ctx.canvas.width / dpr;
    const logicalH = ctx.canvas.height / dpr;
    const rx = clamp(x - pw / 2, 6, Math.max(6, logicalW - pw - 6));
    const ry = clamp(y - ph / 2, 6, Math.max(6, logicalH - ph - 6));
    ctx.fillStyle = bg || 'rgba(250,248,242,0.92)';
    ctx.strokeStyle = color || P.ink;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(rx, ry, pw, ph, 9);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = color || P.ink;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, rx + pw / 2, ry + ph / 2 + 0.5);
    ctx.restore();
  }

  function heartsHtml(hp, maxHp){
    let s = '<span class="mlab-hearts" aria-label="HP">';
    for (let i = 0; i < maxHp; i++) {
      s += `<span class="mlab-heart${i >= hp ? ' is-lost' : ''}">♥</span>`;
    }
    return s + '</span>';
  }

  function shakeEl(el){
    if (!el) return;
    el.classList.remove('mlab-shake');
    void el.offsetWidth;
    el.classList.add('mlab-shake');
  }

  /* ==========================================================================
     GAME 01: PERMIT DEFENSE (ParcelBridge-CA)
     3 levels · On-map labels · L1 Ghost Hints · Live Hover Radius · 6 Waves
     ========================================================================== */
  function initLab1(stageWrap, deck){
    const COLS = 16, ROWS = 10;
    const TOOLS = [
      { id: 'permit', cost: 2, color: P.cobalt,  zh: '批文引力', en: 'Permit',  descZh: '吸城市进蓝区', descEn: 'Pull growth', key: '1' },
      { id: 'levee',  cost: 1, color: P.emerald, zh: '防线堤坝', en: 'Levee',   descZh: '护绿框防红点', descEn: 'Guard redline', key: '2' },
      { id: 'transit',cost: 3, color: P.gold,    zh: '飞地廊道', en: 'Transit', descZh: '跨区跳点开发', descEn: 'Enclave jump', key: '3' }
    ];

    const LEVELS = [
      {
        nameZh: 'L1 东扩湿地', nameEn: 'L1 East Wetland',
        ap: 8, targetFoM: 45, waves: 6, growthPerWave: 6,
        urban: [[1,3],[1,4],[1,5],[1,6],[2,3],[2,4],[2,5],[2,6],[3,4],[3,5]],
        redline: [[11,1],[11,2],[12,1],[12,2],[12,3],[13,1],[13,2],[13,3],[14,2],[14,3],[14,4]],
        hotspots: [[9,2],[10,3]],
        corridor: [[4,5],[5,5],[6,5],[7,5],[8,5],[5,6],[6,6],[7,6],[8,6],[9,6],[6,7],[7,7],[8,7],[9,7]],
        bonus: [[7,6],[9,7]],
        hints: [{ c: 10, r: 2, tool: 'levee' }, { c: 6, r: 6, tool: 'permit' }],
        labels: [
          { c: 2, r: 2, zh: '建成区', en: 'URBAN', col: P.ochre },
          { c: 13, r: 0.6, zh: '生态红线（禁入）', en: 'REDLINE', col: P.emerald },
          { c: 7, r: 8.4, zh: '蓝色规划区（目标）', en: 'TARGET ZONE', col: P.cobalt }
        ]
      },
      {
        nameZh: 'L2 双河夹角', nameEn: 'L2 Twin Rivers',
        ap: 10, targetFoM: 50, waves: 6, growthPerWave: 7,
        urban: [[1,4],[1,5],[2,4],[2,5],[3,4],[3,5]],
        redline: [[8,0],[8,1],[9,0],[9,1],[10,1],[11,1],[12,1], [8,8],[8,9],[9,8],[9,9],[10,8],[11,8],[12,8]],
        hotspots: [[7,2],[7,7],[10,2]],
        corridor: [[4,4],[5,4],[6,4],[7,4],[8,4],[9,4],[10,4],[11,4],[5,5],[6,5],[7,5],[8,5],[9,5],[10,5],[11,5],[12,5]],
        bonus: [[8,4],[11,5],[12,5]],
        hints: [{ c: 8, r: 2, tool: 'levee' }, { c: 8, r: 4, tool: 'permit' }],
        labels: [
          { c: 2, r: 3, zh: '建成区', en: 'URBAN', col: P.ochre },
          { c: 10.5, r: 0.5, zh: '北河红线', en: 'NORTH REDLINE', col: P.emerald },
          { c: 10.5, r: 9.4, zh: '南河红线', en: 'SOUTH REDLINE', col: P.emerald }
        ]
      },
      {
        nameZh: 'L3 飞地新城', nameEn: 'L3 Enclave City',
        ap: 12, targetFoM: 54, waves: 6, growthPerWave: 8,
        urban: [[1,2],[1,3],[2,2],[2,3],[2,4],[1,7],[2,7]],
        redline: [[6,3],[6,4],[6,5],[6,6],[7,3],[7,4],[7,5],[7,6],[13,1],[13,2],[14,1],[14,2]],
        hotspots: [[5,3],[5,6],[11,2]],
        corridor: [[9,3],[10,3],[11,3],[9,4],[10,4],[11,4],[12,4],[9,5],[10,5],[11,5],[12,5],[10,6],[11,6],[12,6],[13,5],[13,6]],
        bonus: [[10,4],[12,5],[13,6]],
        hints: [{ c: 5, r: 4, tool: 'levee' }, { c: 10, r: 4, tool: 'transit' }],
        labels: [
          { c: 6.5, r: 2.1, zh: '中间湿地红线', en: 'WETLAND', col: P.emerald },
          { c: 11, r: 7.4, zh: '用「廊道」跨区开发', en: 'USE TRANSIT HERE', col: P.gold }
        ]
      }
    ];

    let lvlIdx = 0;
    const completedLvls = new Set();
    let grid = [];
    let structures = new Map();
    let activeTool = 'levee';
    let apLeft = 8;
    let hp = 3;
    let wave = 0;
    let score = 0;
    let combo = 0;
    let maxCombo = 0;
    let running = false;
    let finished = false;
    let waveTimer = null;
    let rafId = 0;
    let hoverCell = null;
    let particles = [];
    let popups = [];
    let flashRed = 0;

    stageWrap.innerHTML = `
      <div class="mlab-hud-bar" id="g1Hud"></div>
      <div class="mlab-guide-strip" id="g1Guide"></div>
      <div class="mlab-stage" id="g1Stage">
        <canvas class="mlab-canvas" id="g1Canvas"></canvas>
      </div>`;

    deck.innerHTML = `
      <div class="mlab-kpis">
        <div class="mlab-kpi" id="g1KpiFom"><span>FoM</span><b>0%</b></div>
        <div class="mlab-kpi" id="g1KpiScore"><span>${T('得分 / 连击', 'SCORE / COMBO')}</span><b>0</b></div>
      </div>
      <div class="mlab-tools" id="g1Tools"></div>
      <div class="mlab-legend">
        <span><i style="background:${P.ochre}"></i>${T('建成区', 'Urban')}</span>
        <span><i style="background:${P.emerald}"></i>${T('生态红线', 'Redline')}</span>
        <span><i style="background:${P.cobalt}"></i>${T('蓝虚线目标', 'Target')}</span>
        <span><i style="background:${P.crimson}"></i>${T('蔓延热点', 'Hotspot')}</span>
      </div>
      <div class="mlab-actions">
        <button type="button" class="mlab-btn is-primary mono" id="g1Start"></button>
        <button type="button" class="mlab-btn mono" id="g1AutoHint">${T('一键示范布防', 'AUTO HINT')}</button>
        <button type="button" class="mlab-btn mono" id="g1Reset">${T('重置 [R]', 'RESET [R]')}</button>
      </div>
      <div class="mlab-banner" id="g1Banner"></div>`;

    const stageEl = stageWrap.querySelector('#g1Stage');
    const hudEl = stageWrap.querySelector('#g1Hud');
    const guideEl = stageWrap.querySelector('#g1Guide');
    const canvas = stageWrap.querySelector('#g1Canvas');
    const toolsEl = deck.querySelector('#g1Tools');
    const kpiFom = deck.querySelector('#g1KpiFom');
    const kpiScore = deck.querySelector('#g1KpiScore');
    const startBtn = deck.querySelector('#g1Start');
    const autoHintBtn = deck.querySelector('#g1AutoHint');
    const resetBtn = deck.querySelector('#g1Reset');
    const bannerEl = deck.querySelector('#g1Banner');

    const keyOf = (c, r) => c + ',' + r;

    function clearOverlay(){
      const old = stageEl.querySelector('.mlab-overlay');
      if (old) old.remove();
    }

    function loadLevel(idx){
      stopWaves();
      clearOverlay();
      lvlIdx = idx;
      const lv = LEVELS[lvlIdx];
      grid = Array.from({ length: ROWS }, () => Array.from({ length: COLS }, () => ({
        base: 'empty', urban: false, isTarget: false, isBonus: false, isHotspot: false, bornWave: 0
      })));
      lv.urban.forEach(([c, r]) => { grid[r][c].base = 'urban'; grid[r][c].urban = true; });
      lv.redline.forEach(([c, r]) => { grid[r][c].base = 'redline'; });
      lv.corridor.forEach(([c, r]) => { grid[r][c].isTarget = true; });
      lv.bonus.forEach(([c, r]) => { grid[r][c].isBonus = true; grid[r][c].isTarget = true; });
      lv.hotspots.forEach(([c, r]) => { grid[r][c].isHotspot = true; });

      structures.clear();
      apLeft = lv.ap;
      hp = 3;
      wave = 0;
      score = 0;
      combo = 0;
      maxCombo = 0;
      running = false;
      finished = false;
      particles = [];
      popups = [];
      flashRed = 0;
      activeTool = 'levee';
      renderUI();
    }

    function stopWaves(){
      if (waveTimer) { clearInterval(waveTimer); waveTimer = null; }
      running = false;
    }

    function computeFoM(){
      const lv = LEVELS[lvlIdx];
      let hits = 0, totalNew = 0, targetTotal = 0;
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          const cell = grid[r][c];
          if (cell.isTarget) targetTotal++;
          if (cell.urban && cell.base !== 'urban') {
            totalNew++;
            if (cell.isTarget) hits++;
          }
        }
      }
      const denom = targetTotal + totalNew - hits;
      const fom = denom > 0 ? Math.round((hits / denom) * 100) : 0;
      return { fom, hits, totalNew, targetTotal, need: lv.targetFoM };
    }

    function spawnParticles(px, py, color, count){
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = 28 + Math.random() * 82;
        particles.push({ x: px, y: py, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.55 + Math.random() * 0.25, maxLife: 0.8, color, r: 2 + Math.random() * 2.4 });
      }
    }

    function spawnPopup(px, py, text, color){
      popups.push({ x: px, y: py, text, color, life: 1.0, maxLife: 1.0 });
    }

    function cellCenter(c, r, w, h){
      const pad = 14;
      const cw = (w - pad * 2) / COLS;
      const ch = (h - pad * 2) / ROWS;
      return { x: pad + (c + 0.5) * cw, y: pad + (r + 0.5) * ch, cw, ch };
    }

    function stepWave(){
      if (document.hidden) return;
      const lv = LEVELS[lvlIdx];
      if (finished || wave >= lv.waves) { finishLevel(); return; }
      wave++;
      const rect = canvas.getBoundingClientRect();
      const cw = rect.width || 600, ch = rect.height || 336;

      const permits = [], transits = [];
      structures.forEach((type, k) => {
        const [sc, sr] = k.split(',').map(Number);
        if (type === 'permit') permits.push([sc, sr]);
        else if (type === 'transit') transits.push([sc, sr]);
      });

      const candidates = [];
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          const cell = grid[r][c];
          if (cell.urban) continue;
          const k = keyOf(c, r);
          if (structures.get(k) === 'levee') continue;

          let adjUrban = 0;
          for (let dr = -1; dr <= 1; dr++) {
            for (let dc = -1; dc <= 1; dc++) {
              if (!dr && !dc) continue;
              const nr = r + dr, nc = c + dc;
              if (nr >= 0 && nr < ROWS && nc >= 0 && nc < COLS && grid[nr][nc].urban) adjUrban++;
            }
          }

          let transitBoost = 0;
          for (const [tc, tr] of transits) {
            const d = hypot(c - tc, r - tr);
            if (d <= 2.8) transitBoost = Math.max(transitBoost, 3.5 - d * 0.7);
          }

          let hotspotPush = 0;
          for (const [hc, hr] of lv.hotspots) {
            const d = hypot(c - hc, r - hr);
            if (d <= 2.6) hotspotPush += (2.8 - d) * (0.65 + wave * 0.14);
          }

          if (adjUrban === 0 && transitBoost === 0 && hotspotPush < 0.7) continue;

          if (cell.base === 'redline') {
            let guarded = false;
            for (let dr = -1; dr <= 1; dr++) {
              for (let dc = -1; dc <= 1; dc++) {
                if (structures.get(keyOf(c + dc, r + dr)) === 'levee') guarded = true;
              }
            }
            if (guarded) {
              const pt = cellCenter(c, r, cw, ch);
              spawnParticles(pt.x, pt.y, P.emerald, 7);
              spawnPopup(pt.x, pt.y - 6, T('堤坝拦截 +35', 'BLOCKED +35'), P.emerald);
              score += 35;
              gameSFX.block();
              continue;
            }
          }

          let permitPull = 0;
          for (const [pc, pr] of permits) {
            const d = hypot(c - pc, r - pr);
            if (d <= 3.8) permitPull += 2.8 * Math.sqrt(Math.max(0.1, 1 - d / 4.0));
          }

          let scoreCell = adjUrban * 0.65 + hotspotPush * 1.1 + permitPull * 1.6 + transitBoost * 1.65;
          if (cell.base === 'redline') scoreCell += 0.85 + wave * 0.16 - permitPull * 0.65;
          if (cell.isTarget) scoreCell += permitPull * 0.75 + transitBoost * 0.6;
          scoreCell += (Math.random() - 0.5) * 0.3;

          candidates.push({ c, r, s: scoreCell, viaTransit: transitBoost > 0.5 });
        }
      }

      candidates.sort((a, b) => b.s - a.s);
      const picks = candidates.slice(0, lv.growthPerWave);
      let waveBreached = false;

      for (const pick of picks) {
        const cell = grid[pick.r][pick.c];
        const pt = cellCenter(pick.c, pick.r, cw, ch);
        if (cell.base === 'redline') {
          cell.urban = true;
          cell.bornWave = wave;
          hp = Math.max(0, hp - 1);
          combo = 0;
          waveBreached = true;
          flashRed = 0.65;
          spawnParticles(pt.x, pt.y, P.crimson, 14);
          spawnPopup(pt.x, pt.y - 8, T('红线突破 -1♥', 'BREACH -1♥'), P.crimson);
          shakeEl(stageEl);
          gameSFX.warn();
        } else {
          cell.urban = true;
          cell.bornWave = wave;
          if (cell.isTarget) {
            combo++;
            if (combo > maxCombo) maxCombo = combo;
            const mult = pick.viaTransit ? 1.5 : 1;
            const pts = Math.round((cell.isBonus ? 65 : 30) * mult + combo * 4);
            score += pts;
            spawnParticles(pt.x, pt.y, cell.isBonus ? P.gold : P.cobalt, cell.isBonus ? 12 : 7);
            if (cell.isBonus || combo % 3 === 0) {
              spawnPopup(pt.x, pt.y - 6, `+${pts}${combo >= 3 ? ' ×' + combo : ''}`, cell.isBonus ? P.gold : P.cobalt);
            }
          } else {
            spawnParticles(pt.x, pt.y, P.ochre, 4);
          }
        }
      }
      if (!waveBreached && picks.some(p => grid[p.r][p.c].isTarget)) gameSFX.combo(combo);

      renderUI();
      if (hp <= 0 || wave >= lv.waves) finishLevel();
    }

    function finishLevel(){
      stopWaves();
      finished = true;
      const lv = LEVELS[lvlIdx];
      const { fom } = computeFoM();
      const won = hp > 0 && fom >= lv.targetFoM;
      let grade = 'F';
      if (won) {
        score += hp * 120 + apLeft * 40;
        grade = (hp === 3 && fom >= lv.targetFoM + 10) ? 'S' : (hp >= 2 && fom >= lv.targetFoM + 4 ? 'A' : 'B');
        completedLvls.add(lvlIdx);
        markCleared('m1', grade);
        gameSFX.win();
      } else {
        gameSFX.lose();
      }
      renderUI();

      clearOverlay();
      const ov = document.createElement('div');
      ov.className = 'mlab-overlay';
      const hasNext = won && lvlIdx < LEVELS.length - 1;
      ov.innerHTML = `
        <div class="mlab-overlay-card">
          <div class="mlab-grade-badge ${won ? 'is-' + grade.toLowerCase() : 'is-fail'}">${won ? grade : '✕'}</div>
          <h4 class="mlab-overlay-title">${won ? T('防线告捷！', 'Defense Cleared!') : (hp <= 0 ? T('生态红线失守', 'Redline Breached') : T('目标区 FoM 未达标', 'FoM Below Target'))}</h4>
          <p class="mlab-overlay-sub">${won
            ? T(`城市增长成功落入蓝色目标区（FoM ${fom}% ≥ ${lv.targetFoM}%）。`, `Growth landed inside the target corridor (FoM ${fom}% ≥ ${lv.targetFoM}%).`)
            : T(`需 FoM ≥ ${lv.targetFoM}% 且保住红线。可点右侧「一键示范布防」看最佳放法！`, `Need FoM ≥ ${lv.targetFoM}% with HP > 0. Try "AUTO HINT" to see a sample layout!`)}</p>
          <div class="mlab-overlay-stats">
            <span>FoM <b>${fom}%</b></span>
            <span>${T('得分', 'SCORE')} <b>${score}</b></span>
            <span>${T('连击', 'COMBO')} <b>×${maxCombo}</b></span>
          </div>
          <div class="mlab-overlay-btns">
            <button type="button" class="mlab-btn mono" data-act="retry">${T('重玩本关', 'RETRY')}</button>
            ${hasNext ? `<button type="button" class="mlab-btn is-primary mono" data-act="next">${T('下一关 →', 'NEXT →')}</button>` : ''}
          </div>
        </div>`;
      ov.addEventListener('click', (e) => {
        const btn = e.target.closest('button');
        if (!btn) return;
        clickSfx();
        if (btn.dataset.act === 'next') loadLevel(lvlIdx + 1);
        else loadLevel(lvlIdx);
      });
      stageEl.appendChild(ov);
    }

    function renderUI(){
      const lv = LEVELS[lvlIdx];
      const { fom } = computeFoM();
      hudEl.innerHTML = `
        <div class="mlab-hud-group">
          <div class="mlab-lvl-pills">
            ${LEVELS.map((l, i) => `<button type="button" class="mlab-lvl-btn${i === lvlIdx ? ' is-active' : ''}${completedLvls.has(i) ? ' is-done' : ''}" data-lvl="${i}">${isEn() ? l.nameEn : l.nameZh}</button>`).join('')}
          </div>
        </div>
        <div class="mlab-hud-group">
          <span class="mlab-pill is-accent">AP ${apLeft}/${lv.ap}</span>
          <span class="mlab-pill">${T('波次', 'WAVE')} ${wave}/${lv.waves}</span>
          ${heartsHtml(hp, 3)}
        </div>`;

      guideEl.innerHTML = T(
        `<b>玩法：</b>① 在绿框边放「堤坝」挡红点 → ② 在蓝虚线区放「批文」吸城市（L3用廊道）→ ③ 点「启动蔓延」使 FoM ≥ ${lv.targetFoM}%。`,
        `<b>How to play:</b> ① Put Levees by green redlines → ② Put Permits in blue corridor (Transit in L3) → ③ Launch Waves for FoM ≥ ${lv.targetFoM}%.`
      );

      kpiFom.className = 'mlab-kpi ' + (fom >= lv.targetFoM ? 'is-good' : (wave > 0 ? 'is-warn' : ''));
      kpiFom.innerHTML = `<span>FoM (${T('目标', 'GOAL')} ≥${lv.targetFoM}%)</span><b>${fom}%</b>`;
      kpiScore.innerHTML = `<span>${T('得分 / 连击', 'SCORE / COMBO')}</span><b>${score} · ×${combo}</b>`;

      toolsEl.innerHTML = TOOLS.map((t) => `
        <button type="button" class="mlab-tool-btn${activeTool === t.id ? ' is-active' : ''}" data-tool="${t.id}">
          <span class="mlab-tool-top"><i class="mlab-tool-dot" style="background:${t.color}"></i><span>${t.cost} AP</span></span>
          <span class="mlab-tool-name">${isEn() ? t.en : t.zh}</span>
          <span class="mlab-tool-cost">${isEn() ? t.descEn : t.descZh}</span>
        </button>`).join('');

      startBtn.textContent = running
        ? T(`蔓延中 (${wave}/${lv.waves})...`, `RUNNING (${wave}/${lv.waves})...`)
        : (finished ? T('再玩一局', 'PLAY AGAIN') : T('▶ 启动 6 轮蔓延', '▶ LAUNCH WAVES'));
      startBtn.disabled = running;
      autoHintBtn.disabled = running || finished;

      bannerEl.className = 'mlab-banner' + (completedLvls.has(lvlIdx) ? ' is-cleared' : '');
      bannerEl.textContent = structures.size === 0
        ? T('跟着地图上闪烁的虚线提示框点击放置，或直接点「一键示范布防」体验！', 'Click the pulsing hint boxes on the map, or click "AUTO HINT" to see a starter setup!')
        : T('已布防！点击「▶ 启动 6 轮蔓延」（再次点击已建地块可拆除返还 AP）。', 'Ready! Click "▶ LAUNCH WAVES" (click any placed tile to remove & refund AP).');
    }

    hudEl.addEventListener('click', (e) => {
      const b = e.target.closest('.mlab-lvl-btn');
      if (!b) return;
      clickSfx();
      loadLevel(Number(b.dataset.lvl));
    });

    toolsEl.addEventListener('click', (e) => {
      const b = e.target.closest('.mlab-tool-btn');
      if (!b) return;
      clickSfx();
      activeTool = b.dataset.tool;
      renderUI();
    });

    autoHintBtn.addEventListener('click', () => {
      if (running || finished) return;
      clickSfx();
      loadLevel(lvlIdx);
      const lv = LEVELS[lvlIdx];
      lv.hints.forEach((h) => {
        const td = TOOLS.find(t => t.id === h.tool);
        if (td && apLeft >= td.cost) {
          structures.set(keyOf(h.c, h.r), td.id);
          apLeft -= td.cost;
        }
      });
      gameSFX.place();
      renderUI();
    });

    function startOrRetry(){
      if (running) return;
      if (finished) { loadLevel(lvlIdx); return; }
      running = true;
      renderUI();
      stepWave();
      if (!finished) waveTimer = setInterval(stepWave, 660);
    }
    startBtn.addEventListener('click', () => { clickSfx(); startOrRetry(); });
    resetBtn.addEventListener('click', () => { clickSfx(); loadLevel(lvlIdx); });

    function getCellFromEvent(evt){
      const rect = canvas.getBoundingClientRect();
      const px = (evt.clientX - rect.left);
      const py = (evt.clientY - rect.top);
      const pad = 14;
      const cw = (rect.width - pad * 2) / COLS;
      const ch = (rect.height - pad * 2) / ROWS;
      const c = Math.floor((px - pad) / cw);
      const r = Math.floor((py - pad) / ch);
      if (c < 0 || c >= COLS || r < 0 || r >= ROWS) return null;
      return { c, r, px, py };
    }

    canvas.addEventListener('pointermove', (evt) => { hoverCell = getCellFromEvent(evt); });
    canvas.addEventListener('pointerleave', () => { hoverCell = null; });
    canvas.addEventListener('pointerdown', (evt) => {
      if (finished) return;
      const hit = getCellFromEvent(evt);
      if (!hit) return;
      const cell = grid[hit.r][hit.c];
      const k = keyOf(hit.c, hit.r);
      const rect = canvas.getBoundingClientRect();
      const pt = cellCenter(hit.c, hit.r, rect.width, rect.height);

      if (structures.has(k)) {
        const oldType = structures.get(k);
        const toolDef = TOOLS.find(t => t.id === oldType);
        structures.delete(k);
        apLeft += toolDef ? toolDef.cost : 1;
        gameSFX.remove();
        spawnPopup(pt.x, pt.y, `+${toolDef.cost} AP`, P.muted);
        renderUI();
        return;
      }

      if (cell.urban || cell.base === 'redline') {
        gameSFX.warn();
        spawnPopup(pt.x, pt.y, T('不可放置', 'BLOCKED'), P.crimson);
        return;
      }
      const toolDef = TOOLS.find(t => t.id === activeTool);
      if (!toolDef || apLeft < toolDef.cost) {
        gameSFX.warn();
        spawnPopup(pt.x, pt.y, T('AP 不足', 'NO AP'), P.crimson);
        return;
      }
      structures.set(k, toolDef.id);
      apLeft -= toolDef.cost;
      gameSFX.place();
      spawnParticles(pt.x, pt.y, toolDef.color, 8);
      renderUI();
    });

    const onKey = (e) => {
      if (document.body.classList.contains('cmd-open')) return;
      if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName)) return;
      if (e.key === '1') { activeTool = 'permit'; renderUI(); }
      else if (e.key === '2') { activeTool = 'levee'; renderUI(); }
      else if (e.key === '3') { activeTool = 'transit'; renderUI(); }
      else if (e.key === ' ') { e.preventDefault(); startOrRetry(); }
      else if (e.key === 'r' || e.key === 'R') { loadLevel(lvlIdx); }
    };
    window.addEventListener('keydown', onKey);

    let lastTs = performance.now();
    function loop(ts){
      if (document.hidden) { lastTs = ts; rafId = requestAnimationFrame(loop); return; }
      const dt = Math.min(0.05, (ts - lastTs) / 1000);
      lastTs = ts;
      const { ctx, w, h } = setupCanvas(canvas);
      const pad = 14;
      const cw = (w - pad * 2) / COLS;
      const ch = (h - pad * 2) / ROWS;
      const lv = LEVELS[lvlIdx];

      ctx.fillStyle = P.paper;
      ctx.fillRect(0, 0, w, h);

      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          const cell = grid[r][c];
          const x = pad + c * cw, y = pad + r * ch;

          if (cell.base === 'redline') {
            ctx.fillStyle = cell.urban ? 'rgba(201,42,76,0.28)' : 'rgba(14,138,95,0.14)';
            ctx.fillRect(x + 1, y + 1, cw - 2, ch - 2);
            ctx.strokeStyle = cell.urban ? 'rgba(201,42,76,0.45)' : 'rgba(14,138,95,0.34)';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(x + 3, y + ch - 3);
            ctx.lineTo(x + cw - 3, y + 3);
            ctx.stroke();
          } else if (cell.urban) {
            ctx.fillStyle = cell.base === 'urban'
              ? 'rgba(214,142,42,0.72)'
              : (cell.isTarget ? 'rgba(29,57,255,0.72)' : 'rgba(214,142,42,0.52)');
            ctx.fillRect(x + 1.5, y + 1.5, cw - 3, ch - 3);
          } else if (cell.isTarget) {
            ctx.fillStyle = cell.isBonus ? 'rgba(214,142,42,0.12)' : 'rgba(29,57,255,0.06)';
            ctx.fillRect(x + 1, y + 1, cw - 2, ch - 2);
          }

          ctx.strokeStyle = P.grid;
          ctx.lineWidth = 1;
          ctx.strokeRect(x + 0.5, y + 0.5, cw - 1, ch - 1);

          if (cell.isTarget && !cell.urban) {
            ctx.save();
            ctx.setLineDash([3, 2]);
            ctx.strokeStyle = cell.isBonus ? P.gold : 'rgba(29,57,255,0.52)';
            ctx.lineWidth = cell.isBonus ? 1.6 : 1;
            ctx.strokeRect(x + 2, y + 2, cw - 4, ch - 4);
            ctx.restore();
            if (cell.isBonus) {
              ctx.fillStyle = P.gold;
              ctx.font = '700 10px -apple-system, BlinkMacSystemFont, "SF Pro Text", "Helvetica Neue", sans-serif';
              ctx.textAlign = 'center';
              ctx.textBaseline = 'middle';
              ctx.fillText('★', x + cw / 2, y + ch / 2 + 0.5);
            }
          }

          if (cell.isHotspot && !cell.urban) {
            const pulse = 0.5 + 0.5 * Math.sin(ts * 0.006);
            ctx.strokeStyle = `rgba(201,42,76,${0.4 + pulse * 0.45})`;
            ctx.lineWidth = 1.8;
            ctx.beginPath();
            ctx.arc(x + cw / 2, y + ch / 2, Math.min(cw, ch) * (0.24 + pulse * 0.14), 0, Math.PI * 2);
            ctx.stroke();
          }
        }
      }

      // Pulsing ghost hints before wave starts
      if (wave === 0 && !finished && lv.hints) {
        const pulse = 0.5 + 0.5 * Math.sin(ts * 0.006);
        lv.hints.forEach((hn) => {
          if (structures.has(keyOf(hn.c, hn.r))) return;
          const x = pad + hn.c * cw, y = pad + hn.r * ch;
          const col = hn.tool === 'levee' ? P.emerald : (hn.tool === 'transit' ? P.gold : P.cobalt);
          ctx.save();
          ctx.strokeStyle = col;
          ctx.globalAlpha = 0.45 + pulse * 0.45;
          ctx.lineWidth = 2;
          ctx.setLineDash([4, 2]);
          ctx.strokeRect(x + 2, y + 2, cw - 4, ch - 4);
          ctx.restore();
        });
      }

      // Placed structures
      structures.forEach((type, k) => {
        const [c, r] = k.split(',').map(Number);
        const cx = pad + (c + 0.5) * cw;
        const cy = pad + (r + 0.5) * ch;
        if (type === 'permit') {
          ctx.strokeStyle = 'rgba(29,57,255,0.22)';
          ctx.lineWidth = 1.2;
          ctx.setLineDash([4, 3]);
          ctx.beginPath();
          ctx.arc(cx, cy, cw * 2.3, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.fillStyle = P.cobalt;
          ctx.beginPath();
          ctx.arc(cx, cy, Math.min(cw, ch) * 0.35, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#fff';
          ctx.font = '700 10px -apple-system, BlinkMacSystemFont, "SF Pro Text", "Helvetica Neue", sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('P', cx, cy + 0.5);
        } else if (type === 'levee') {
          ctx.fillStyle = P.emerald;
          ctx.fillRect(pad + c * cw + 3, pad + r * ch + 3, cw - 6, ch - 6);
          ctx.fillStyle = '#fff';
          ctx.font = '700 10px -apple-system, BlinkMacSystemFont, "SF Pro Text", "Helvetica Neue", sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('■', cx, cy + 0.5);
        } else if (type === 'transit') {
          ctx.strokeStyle = 'rgba(194,120,3,0.34)';
          ctx.lineWidth = 1.3;
          ctx.setLineDash([3, 3]);
          ctx.beginPath();
          ctx.arc(cx, cy, cw * 2.6, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.fillStyle = P.gold;
          ctx.beginPath();
          ctx.moveTo(cx, cy - ch * 0.36);
          ctx.lineTo(cx + cw * 0.36, cy);
          ctx.lineTo(cx, cy + ch * 0.36);
          ctx.lineTo(cx - cw * 0.36, cy);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#fff';
          ctx.font = '700 9px -apple-system, BlinkMacSystemFont, "SF Pro Text", "Helvetica Neue", sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('T', cx, cy + 0.5);
        }
      });

      // On-map zone labels
      if (lv.labels) {
        lv.labels.forEach((lb) => {
          drawPillLabel(ctx, pad + (lb.c + 0.5) * cw, pad + (lb.r + 0.5) * ch, isEn() ? lb.en : lb.zh, lb.col);
        });
      }

      // Hover radius preview
      if (hoverCell && !finished) {
        const { c, r } = hoverCell;
        const cx = pad + (c + 0.5) * cw, cy = pad + (r + 0.5) * ch;
        const toolDef = TOOLS.find(t => t.id === activeTool);
        ctx.strokeStyle = toolDef ? toolDef.color : P.ink;
        ctx.lineWidth = 2;
        ctx.strokeRect(pad + c * cw + 1, pad + r * ch + 1, cw - 2, ch - 2);
        if (activeTool === 'permit' || activeTool === 'transit') {
          ctx.save();
          ctx.strokeStyle = toolDef.color;
          ctx.globalAlpha = 0.28;
          ctx.setLineDash([4, 3]);
          ctx.beginPath();
          ctx.arc(cx, cy, cw * (activeTool === 'transit' ? 2.6 : 2.3), 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
      }

      particles = particles.filter((p) => {
        p.life -= dt;
        if (p.life <= 0) return false;
        p.x += p.vx * dt; p.y += p.vy * dt;
        p.vx *= 0.94; p.vy *= 0.94;
        ctx.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
        return true;
      });

      popups = popups.filter((p) => {
        p.life -= dt;
        if (p.life <= 0) return false;
        p.y -= 24 * dt;
        ctx.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
        ctx.fillStyle = p.color;
        ctx.font = '700 11px "LXGW WenKai", -apple-system, BlinkMacSystemFont, "SF Pro Text", "Helvetica Neue", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(p.text, p.x, p.y);
        ctx.globalAlpha = 1;
        return true;
      });

      if (flashRed > 0) {
        flashRed = Math.max(0, flashRed - dt * 1.8);
        ctx.fillStyle = `rgba(201,42,76,${flashRed * 0.25})`;
        ctx.fillRect(0, 0, w, h);
      }

      rafId = requestAnimationFrame(loop);
    }

    loadLevel(0);
    rafId = requestAnimationFrame(loop);

    return () => {
      stopWaves();
      cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKey);
    };
  }

  /* ==========================================================================
     GAME 02: BLIND-ZONE PUSH (Verso & AnisoShift)
     3 levels · Free L1 opening scan · Pulsing drag cue · Slingshot physics
     ========================================================================== */
  function initLab2(stageWrap, deck){
    const LEVELS = [
      {
        nameZh: 'L1 单柱盲区', nameEn: 'L1 Single Occluder',
        strokes: 5, scans: 2,
        start: { x: 0.16, y: 0.72 },
        goal: { x: 0.80, y: 0.26, r: 30 },
        occluders: [{ x: 0.45, y: 0.56, r: 23 }],
        hidden: [{ x: 0.54, y: 0.34, r: 16 }],
        blocker: null
      },
      {
        nameZh: 'L2 双锥暗礁', nameEn: 'L2 Twin Cones',
        strokes: 6, scans: 2,
        start: { x: 0.14, y: 0.76 },
        goal: { x: 0.83, y: 0.22, r: 28 },
        occluders: [{ x: 0.36, y: 0.58, r: 22 }, { x: 0.62, y: 0.50, r: 22 }],
        hidden: [{ x: 0.43, y: 0.34, r: 15 }, { x: 0.69, y: 0.28, r: 15 }],
        blocker: null
      },
      {
        nameZh: 'L3 推挤重排', nameEn: 'L3 AnisoShift Push',
        strokes: 7, scans: 2,
        start: { x: 0.15, y: 0.74 },
        goal: { x: 0.80, y: 0.28, r: 30 },
        occluders: [{ x: 0.38, y: 0.56, r: 22 }, { x: 0.60, y: 0.62, r: 20 }],
        hidden: [{ x: 0.46, y: 0.32, r: 15 }],
        blocker: { x: 0.74, y: 0.32, r: 17 }
      }
    ];

    let lvlIdx = 0;
    const completedLvls = new Set();
    let puck = { x: 0, y: 0, vx: 0, vy: 0, r: 15 };
    let blocker = null;
    let occluders = [];
    let hidden = [];
    let goal = { x: 0, y: 0, r: 30 };
    let strokesLeft = 5;
    let scansLeft = 2;
    let hiddenHits = 0;
    let shotCount = 0;
    let scanWave = 0;
    let scanRevealTimer = 0;
    let dragging = false;
    let dragPos = { x: 0, y: 0 };
    let finished = false;
    let particles = [];
    let rafId = 0;
    let stageW = 600, stageH = 336;
    const TABLE_PAD = 22;

    stageWrap.innerHTML = `
      <div class="mlab-hud-bar" id="g2Hud"></div>
      <div class="mlab-guide-strip" id="g2Guide"></div>
      <div class="mlab-stage" id="g2Stage">
        <canvas class="mlab-canvas" id="g2Canvas"></canvas>
      </div>`;

    deck.innerHTML = `
      <div class="mlab-kpis">
        <div class="mlab-kpi" id="g2KpiStrokes"><span>${T('剩余推杆', 'STROKES')}</span><b>5</b></div>
        <div class="mlab-kpi" id="g2KpiScans"><span>${T('扫描 / 碰撞', 'SCANS / HITS')}</span><b>2 · 0</b></div>
      </div>
      <div class="mlab-legend">
        <span><i style="background:${P.teal}"></i>${T('青色滑块（拖我）', 'Cyan Puck')}</span>
        <span><i style="background:${P.gold}"></i>${T('金色目标圈', 'GOAL')}</span>
        <span><i style="background:${P.ochre}"></i>${T('可见遮挡物', 'Occluder')}</span>
        <span><i style="background:${P.crimson}"></i>${T('阴影暗柱', 'Hidden Pillar')}</span>
      </div>
      <div class="mlab-actions">
        <button type="button" class="mlab-btn is-primary mono" id="g2Scan">${T('侧视扫描脉冲 [E]', 'SCAN PULSE [E]')}</button>
        <button type="button" class="mlab-btn mono" id="g2Reset">${T('重置 [R]', 'RESET [R]')}</button>
      </div>
      <div class="mlab-banner" id="g2Banner"></div>`;

    const stageEl = stageWrap.querySelector('#g2Stage');
    const hudEl = stageWrap.querySelector('#g2Hud');
    const guideEl = stageWrap.querySelector('#g2Guide');
    const canvas = stageWrap.querySelector('#g2Canvas');
    const kpiStrokes = deck.querySelector('#g2KpiStrokes');
    const kpiScans = deck.querySelector('#g2KpiScans');
    const scanBtn = deck.querySelector('#g2Scan');
    const resetBtn = deck.querySelector('#g2Reset');
    const bannerEl = deck.querySelector('#g2Banner');

    function clearOverlay(){
      const old = stageEl.querySelector('.mlab-overlay');
      if (old) old.remove();
    }

    function loadLevel(idx){
      clearOverlay();
      lvlIdx = idx;
      const rect = canvas.getBoundingClientRect();
      stageW = Math.max(320, rect.width || 600);
      stageH = Math.max(260, rect.height || 336);
      const lv = LEVELS[lvlIdx];
      puck = { x: lv.start.x * stageW, y: lv.start.y * stageH, vx: 0, vy: 0, r: 15 };
      goal = { x: lv.goal.x * stageW, y: lv.goal.y * stageH, r: lv.goal.r };
      occluders = lv.occluders.map(o => ({ x: o.x * stageW, y: o.y * stageH, r: o.r }));
      hidden = lv.hidden.map(h => ({ x: h.x * stageW, y: h.y * stageH, r: h.r, revealed: false }));
      blocker = lv.blocker ? { x: lv.blocker.x * stageW, y: lv.blocker.y * stageH, vx: 0, vy: 0, r: lv.blocker.r } : null;
      strokesLeft = lv.strokes;
      scansLeft = lv.scans;
      hiddenHits = 0;
      shotCount = 0;
      // Free opening scan on L1 so players immediately see what Fog of War hides
      scanWave = idx === 0 ? 0.01 : 0;
      scanRevealTimer = idx === 0 ? 1.5 : 0;
      dragging = false;
      finished = false;
      particles = [];
      renderUI();
    }

    function triggerScan(){
      if (finished || scansLeft <= 0) return;
      scansLeft--;
      scanWave = 0.01;
      scanRevealTimer = 2.2;
      gameSFX.scan();
      renderUI();
    }

    function spawnSparks(x, y, color, n){
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = 35 + Math.random() * 95;
        particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.45 + Math.random() * 0.25, maxLife: 0.7, color });
      }
    }

    function finishLevel(won, reason){
      if (finished) return;
      finished = true;
      let grade = 'F';
      if (won) {
        grade = (hiddenHits === 0 && strokesLeft >= 2) ? 'S' : (hiddenHits <= 1 && strokesLeft >= 1 ? 'A' : 'B');
        completedLvls.add(lvlIdx);
        markCleared('m2', grade);
        gameSFX.win();
      } else {
        gameSFX.lose();
      }
      renderUI();
      clearOverlay();
      const ov = document.createElement('div');
      ov.className = 'mlab-overlay';
      const hasNext = won && lvlIdx < LEVELS.length - 1;
      ov.innerHTML = `
        <div class="mlab-overlay-card">
          <div class="mlab-grade-badge ${won ? 'is-' + grade.toLowerCase() : 'is-fail'}">${won ? grade : '✕'}</div>
          <h4 class="mlab-overlay-title">${won ? T('安全落位！', 'Clean Placement!') : reason}</h4>
          <p class="mlab-overlay-sub">${won
            ? T(`滑块稳停在目标圈内（剩余 ${strokesLeft} 杆，暗柱碰撞 ${hiddenHits} 次）。`, `Settled cleanly in GOAL (${strokesLeft} strokes left, ${hiddenHits} hidden hits).`)
            : T('提示：按住青球向后拉控制力度，松手弹射；按 E 可扫描阴影里的暗柱。', 'Tip: Drag back from the cyan puck and release; press E to reveal hidden pillars.')}</p>
          <div class="mlab-overlay-stats">
            <span>${T('剩余推杆', 'STROKES')} <b>${strokesLeft}</b></span>
            <span>${T('剩余扫描', 'SCANS')} <b>${scansLeft}</b></span>
            <span>${T('暗柱碰撞', 'HITS')} <b>${hiddenHits}</b></span>
          </div>
          <div class="mlab-overlay-btns">
            <button type="button" class="mlab-btn mono" data-act="retry">${T('重玩本关', 'RETRY')}</button>
            ${hasNext ? `<button type="button" class="mlab-btn is-primary mono" data-act="next">${T('下一关 →', 'NEXT →')}</button>` : ''}
          </div>
        </div>`;
      ov.addEventListener('click', (e) => {
        const b = e.target.closest('button');
        if (!b) return;
        clickSfx();
        if (b.dataset.act === 'next') loadLevel(lvlIdx + 1);
        else loadLevel(lvlIdx);
      });
      stageEl.appendChild(ov);
    }

    function renderUI(){
      const lv = LEVELS[lvlIdx];
      hudEl.innerHTML = `
        <div class="mlab-hud-group">
          <div class="mlab-lvl-pills">
            ${LEVELS.map((l, i) => `<button type="button" class="mlab-lvl-btn${i === lvlIdx ? ' is-active' : ''}${completedLvls.has(i) ? ' is-done' : ''}" data-lvl="${i}">${isEn() ? l.nameEn : l.nameZh}</button>`).join('')}
          </div>
        </div>
        <div class="mlab-hud-group">
          <span class="mlab-pill${strokesLeft <= 1 ? ' is-warn' : ' is-accent'}">${T('推杆', 'STROKES')} ${strokesLeft}/${lv.strokes}</span>
          <span class="mlab-pill">${T('扫描', 'SCANS')} ${scansLeft}</span>
        </div>`;
      guideEl.innerHTML = lvlIdx === 2
        ? T('<b>第 3 关玩法：</b>按住青球向后拉并松手，先撞开挡路的灰色「可撞开」块，再把青球停进金色 GOAL 圈！', '<b>L3:</b> Drag back from cyan puck to knock away the gray PUSH block, then settle inside GOAL!')
        : T('<b>玩法：</b>按住青球向后拉并松手弹射（或按 WASD 微推），避开灰色阴影里的暗柱，稳停进金色 GOAL 圈！', '<b>How to play:</b> Drag back from the cyan puck & release (or WASD), avoid hidden pillars in shadows, settle in GOAL!');
      kpiStrokes.className = 'mlab-kpi' + (strokesLeft <= 1 ? ' is-warn' : '');
      kpiStrokes.innerHTML = `<span>${T('剩余推杆', 'STROKES LEFT')}</span><b>${strokesLeft} / ${lv.strokes}</b>`;
      kpiScans.innerHTML = `<span>${T('扫描 / 暗柱碰撞', 'SCANS / HITS')}</span><b>${scansLeft} · ${hiddenHits}</b>`;
      scanBtn.disabled = finished || scansLeft <= 0;
      bannerEl.className = 'mlab-banner' + (completedLvls.has(lvlIdx) ? ' is-cleared' : '');
      bannerEl.textContent = scanRevealTimer > 0
        ? T('雷达扫描已照亮阴影锥里的暗柱！趁现在规划绕行路线。', 'Scan pulse active! Plan your shot around the revealed pillars.')
        : T('操作提示：鼠标按住青色圆球往反方向拉（像弹弓/桌球），松手即可发射！', 'Tip: Hold & pull back from the cyan ball like a slingshot, then release to shoot!');
    }

    hudEl.addEventListener('click', (e) => {
      const b = e.target.closest('.mlab-lvl-btn');
      if (!b) return;
      clickSfx();
      loadLevel(Number(b.dataset.lvl));
    });
    scanBtn.addEventListener('click', () => { clickSfx(); triggerScan(); });
    resetBtn.addEventListener('click', () => { clickSfx(); loadLevel(lvlIdx); });

    function puckMoving(){ return hypot(puck.vx, puck.vy) > 5 || (blocker && hypot(blocker.vx, blocker.vy) > 5); }

    const toStagePos = (e) => {
      const rect = canvas.getBoundingClientRect();
      const sx = rect.width ? (stageW / rect.width) : 1;
      const sy = rect.height ? (stageH / rect.height) : 1;
      return { x: (e.clientX - rect.left) * sx, y: (e.clientY - rect.top) * sy };
    };
    canvas.addEventListener('pointerdown', (e) => {
      if (finished || puckMoving() || strokesLeft <= 0) return;
      const { x, y } = toStagePos(e);
      if (hypot(x - puck.x, y - puck.y) <= puck.r + 38) {
        dragging = true;
        dragPos = { x, y };
        try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
      }
    });
    canvas.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      dragPos = toStagePos(e);
    });
    const cancelDrag = () => { dragging = false; };
    canvas.addEventListener('pointercancel', cancelDrag);
    canvas.addEventListener('lostpointercapture', cancelDrag);
    canvas.addEventListener('pointerup', () => {
      if (!dragging) return;
      dragging = false;
      const dx = puck.x - dragPos.x;
      const dy = puck.y - dragPos.y;
      const len = hypot(dx, dy);
      if (len < 6) return;
      const power = Math.min(len, 130) * 4.2;
      puck.vx = (dx / len) * power;
      puck.vy = (dy / len) * power;
      strokesLeft--;
      shotCount++;
      gameSFX.place();
      renderUI();
    });

    const onKey = (e) => {
      if (document.body.classList.contains('cmd-open')) return;
      if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName)) return;
      if (e.key === 'e' || e.key === 'E') { triggerScan(); return; }
      if (e.key === 'r' || e.key === 'R') { loadLevel(lvlIdx); return; }
      if (finished || puckMoving() || strokesLeft <= 0) return;
      const nudge = 230;
      let vx = 0, vy = 0;
      if (e.key === 'w' || e.key === 'W') vy = -nudge;
      else if (e.key === 's' || e.key === 'S') vy = nudge;
      else if (e.key === 'a' || e.key === 'A') vx = -nudge;
      else if (e.key === 'd' || e.key === 'D') vx = nudge;
      if (vx || vy) {
        puck.vx = vx; puck.vy = vy;
        strokesLeft--;
        shotCount++;
        gameSFX.place();
        renderUI();
      }
    };
    window.addEventListener('keydown', onKey);

    function collideCircleStatic(body, obs, isHidden){
      const dx = body.x - obs.x, dy = body.y - obs.y;
      const d = hypot(dx, dy);
      const minD = body.r + obs.r;
      if (d < minD && d > 0.001) {
        const nx = dx / d, ny = dy / d;
        body.x = obs.x + nx * minD;
        body.y = obs.y + ny * minD;
        const dot = body.vx * nx + body.vy * ny;
        if (dot < 0) {
          body.vx -= 1.72 * dot * nx;
          body.vy -= 1.72 * dot * ny;
        }
        if (isHidden) {
          obs.revealed = true;
          hiddenHits++;
          shakeEl(stageEl);
          spawnSparks(obs.x + nx * obs.r, obs.y + ny * obs.r, P.crimson, 12);
          gameSFX.warn();
          renderUI();
        } else {
          spawnSparks(obs.x + nx * obs.r, obs.y + ny * obs.r, P.ochre, 7);
          gameSFX.hit();
        }
      }
    }

    let lastTs = performance.now();
    function loop(ts){
      if (document.hidden) { lastTs = ts; rafId = requestAnimationFrame(loop); return; }
      const dt = Math.min(0.035, (ts - lastTs) / 1000);
      lastTs = ts;
      const { ctx, w, h } = setupCanvas(canvas);
      stageW = w; stageH = h;

      if (scanWave > 0) {
        scanWave += dt * 1.4;
        if (scanWave > 1.2) scanWave = 0;
      }
      if (scanRevealTimer > 0) {
        scanRevealTimer = Math.max(0, scanRevealTimer - dt);
        if (scanRevealTimer === 0) renderUI();
      }

      if (!finished) {
        const wasMoving = puckMoving();
        puck.x += puck.vx * dt;
        puck.y += puck.vy * dt;
        const damp = Math.pow(0.24, dt);
        puck.vx *= damp;
        puck.vy *= damp;
        if (hypot(puck.vx, puck.vy) < 4) { puck.vx = 0; puck.vy = 0; }

        if (blocker) {
          blocker.x += blocker.vx * dt;
          blocker.y += blocker.vy * dt;
          blocker.vx *= damp;
          blocker.vy *= damp;
          if (hypot(blocker.vx, blocker.vy) < 4) { blocker.vx = 0; blocker.vy = 0; }

          const dx = blocker.x - puck.x, dy = blocker.y - puck.y;
          const d = hypot(dx, dy);
          const minD = puck.r + blocker.r;
          if (d < minD && d > 0.001) {
            const nx = dx / d, ny = dy / d;
            const overlap = (minD - d) * 0.5;
            puck.x -= nx * overlap; puck.y -= ny * overlap;
            blocker.x += nx * overlap; blocker.y += ny * overlap;
            const rvx = blocker.vx - puck.vx, rvy = blocker.vy - puck.vy;
            const sep = rvx * nx + rvy * ny;
            if (sep < 0) {
              const imp = -0.92 * sep;
              puck.vx -= imp * nx; puck.vy -= imp * ny;
              blocker.vx += imp * nx * 1.15; blocker.vy += imp * ny * 1.15;
              spawnSparks((puck.x + blocker.x) / 2, (puck.y + blocker.y) / 2, P.teal, 10);
              gameSFX.block();
            }
          }
          blocker.x = clamp(blocker.x, TABLE_PAD + blocker.r, w - TABLE_PAD - blocker.r);
          blocker.y = clamp(blocker.y, TABLE_PAD + blocker.r, h - TABLE_PAD - blocker.r);
        }

        occluders.forEach(o => collideCircleStatic(puck, o, false));
        hidden.forEach(hpill => collideCircleStatic(puck, hpill, true));

        if (puck.x < TABLE_PAD + 4 || puck.x > w - TABLE_PAD - 4 || puck.y < TABLE_PAD + 4 || puck.y > h - TABLE_PAD - 4) {
          shakeEl(stageEl);
          finishLevel(false, T('滑块跌落桌沿！', 'Dropped Off Table!'));
        } else if (!puckMoving()) {
          const inGoal = hypot(puck.x - goal.x, puck.y - goal.y) <= goal.r - 3;
          const blockerClear = !blocker || hypot(blocker.x - goal.x, blocker.y - goal.y) > goal.r + blocker.r - 6;
          if (inGoal && blockerClear) finishLevel(true);
          else if (wasMoving && strokesLeft <= 0) finishLevel(false, T('推杆耗尽，未进目标圈', 'Out of Strokes'));
        }
      }

      ctx.fillStyle = P.paper2;
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = P.paper;
      ctx.fillRect(TABLE_PAD, TABLE_PAD, w - TABLE_PAD * 2, h - TABLE_PAD * 2);
      ctx.strokeStyle = P.crimson;
      ctx.lineWidth = 1.5;
      ctx.setLineDash([5, 4]);
      ctx.strokeRect(TABLE_PAD, TABLE_PAD, w - TABLE_PAD * 2, h - TABLE_PAD * 2);
      ctx.setLineDash([]);

      ctx.strokeStyle = P.grid;
      ctx.lineWidth = 1;
      for (let gx = TABLE_PAD + 36; gx < w - TABLE_PAD; gx += 36) {
        ctx.beginPath(); ctx.moveTo(gx, TABLE_PAD); ctx.lineTo(gx, h - TABLE_PAD); ctx.stroke();
      }
      for (let gy = TABLE_PAD + 36; gy < h - TABLE_PAD; gy += 36) {
        ctx.beginPath(); ctx.moveTo(TABLE_PAD, gy); ctx.lineTo(w - TABLE_PAD, gy); ctx.stroke();
      }

      const camX = w * 0.5, camY = h - 6;

      // Occlusion shadow cones
      occluders.forEach((o) => {
        const ang = Math.atan2(o.y - camY, o.x - camX);
        const dist = hypot(o.x - camX, o.y - camY);
        const spread = Math.asin(clamp(o.r / Math.max(dist, o.r + 1), 0, 0.95));
        const a1 = ang - spread, a2 = ang + spread;
        const far = Math.max(w, h) * 1.4;
        ctx.save();
        ctx.beginPath();
        ctx.rect(TABLE_PAD, TABLE_PAD, w - TABLE_PAD * 2, h - TABLE_PAD * 2);
        ctx.clip();
        ctx.beginPath();
        ctx.moveTo(o.x + Math.cos(a1) * o.r * 0.2, o.y + Math.sin(a1) * o.r * 0.2);
        ctx.lineTo(camX + Math.cos(a1) * far, camY + Math.sin(a1) * far);
        ctx.lineTo(camX + Math.cos(a2) * far, camY + Math.sin(a2) * far);
        ctx.lineTo(o.x + Math.cos(a2) * o.r * 0.2, o.y + Math.sin(a2) * o.r * 0.2);
        ctx.closePath();
        ctx.fillStyle = scanRevealTimer > 0 ? 'rgba(0,134,168,0.10)' : 'rgba(22,22,21,0.13)';
        ctx.fill();
        ctx.restore();
      });

      // Goal Zone
      ctx.fillStyle = 'rgba(214,142,42,0.18)';
      ctx.beginPath();
      ctx.arc(goal.x, goal.y, goal.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = P.gold;
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.arc(goal.x, goal.y, goal.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = P.gold;
      ctx.font = '700 10px -apple-system, BlinkMacSystemFont, "SF Pro Text", "Helvetica Neue", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('GOAL', goal.x, goal.y);

      // Hidden Pillars
      hidden.forEach((hpill) => {
        if (hpill.revealed || scanRevealTimer > 0) {
          ctx.fillStyle = hpill.revealed ? 'rgba(201,42,76,0.22)' : 'rgba(0,134,168,0.18)';
          ctx.beginPath();
          ctx.arc(hpill.x, hpill.y, hpill.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = hpill.revealed ? P.crimson : P.teal;
          ctx.lineWidth = 2;
          ctx.setLineDash(hpill.revealed ? [] : [3, 2]);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.fillStyle = hpill.revealed ? P.crimson : P.teal;
          ctx.font = '700 10px -apple-system, BlinkMacSystemFont, "SF Pro Text", "Helvetica Neue", sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('✕', hpill.x, hpill.y + 0.5);
        } else {
          ctx.fillStyle = 'rgba(22,22,21,0.22)';
          ctx.font = '700 11px -apple-system, BlinkMacSystemFont, "SF Pro Text", "Helvetica Neue", sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('?', hpill.x, hpill.y);
        }
      });

      // Visible Occluders
      occluders.forEach((o) => {
        ctx.fillStyle = P.ochre;
        ctx.beginPath();
        ctx.arc(o.x, o.y, o.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = P.ink;
        ctx.lineWidth = 1.5;
        ctx.stroke();
      });

      // L3 Pushable Blocker
      if (blocker) {
        ctx.fillStyle = '#6B675E';
        ctx.beginPath();
        ctx.arc(blocker.x, blocker.y, blocker.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = P.ink;
        ctx.lineWidth = 1.6;
        ctx.stroke();
        ctx.fillStyle = '#fff';
        ctx.font = '700 8.5px "LXGW WenKai", -apple-system, BlinkMacSystemFont, "SF Pro Text", "Helvetica Neue", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(T('可撞开', 'PUSH'), blocker.x, blocker.y + 0.5);
      }

      // Slingshot Aim Line & Power %
      if (dragging) {
        const dx = puck.x - dragPos.x, dy = puck.y - dragPos.y;
        const rawLen = hypot(dx, dy);
        const len = Math.min(rawLen, 130);
        if (len > 6) {
          const ux = dx / rawLen, uy = dy / rawLen;
          // Pull-back rubber band
          ctx.strokeStyle = 'rgba(201,42,76,0.55)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(puck.x, puck.y);
          ctx.lineTo(puck.x - ux * len * 0.7, puck.y - uy * len * 0.7);
          ctx.stroke();
          // Forward trajectory
          ctx.strokeStyle = P.cobalt;
          ctx.lineWidth = 2.2;
          ctx.setLineDash([6, 4]);
          ctx.beginPath();
          ctx.moveTo(puck.x, puck.y);
          ctx.lineTo(puck.x + ux * len * 1.45, puck.y + uy * len * 1.45);
          ctx.stroke();
          ctx.setLineDash([]);
          const pct = Math.round((len / 130) * 100);
          drawPillLabel(ctx, puck.x + ux * 42, puck.y + uy * 42 - 14, `${pct}%`, P.cobalt);
        }
      }

      // Target Puck + First-Shot Pulsing Cue
      if (shotCount === 0 && !dragging && !finished) {
        const pulse = 0.5 + 0.5 * Math.sin(ts * 0.006);
        ctx.strokeStyle = `rgba(0,134,168,${0.35 + pulse * 0.5})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(puck.x, puck.y, puck.r + 5 + pulse * 6, 0, Math.PI * 2);
        ctx.stroke();
        drawPillLabel(ctx, puck.x + 56, puck.y - 26, T('按住向后拉弹射 ↙', 'Drag back to shoot ↙'), P.teal);
      }

      ctx.fillStyle = P.teal;
      ctx.beginPath();
      ctx.arc(puck.x, puck.y, puck.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = P.ink;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(puck.x - 4, puck.y - 4, 3, 0, Math.PI * 2);
      ctx.fill();

      // Expanding Scan Wave
      if (scanWave > 0) {
        const rad = scanWave * Math.max(w, h) * 0.9;
        ctx.strokeStyle = `rgba(0,134,168,${Math.max(0, 1 - scanWave)})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(camX, camY, rad, Math.PI, Math.PI * 2);
        ctx.stroke();
      }

      // Camera Badge
      ctx.fillStyle = P.ink;
      ctx.fillRect(camX - 30, h - 14, 60, 12);
      ctx.fillStyle = P.paper;
      ctx.font = '700 8.5px -apple-system, BlinkMacSystemFont, "SF Pro Text", "Helvetica Neue", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('RGB-D CAM', camX, h - 8);

      particles = particles.filter((p) => {
        p.life -= dt;
        if (p.life <= 0) return false;
        p.x += p.vx * dt; p.y += p.vy * dt;
        p.vx *= 0.92; p.vy *= 0.92;
        ctx.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 2.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
        return true;
      });

      rafId = requestAnimationFrame(loop);
    }

    loadLevel(0);
    rafId = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKey);
    };
  }

  /* ==========================================================================
     GAME 03: SUBSPACE SNIPER (CentraGate)
     3 waves · Visual Start Card · Clear × / ✓ Tokens · Polar Orthogonal Sector
     ========================================================================== */
  function initLab3(stageWrap, deck){
    const WAVES = [
      { quota: 8,  spawnInt: 1.05, speed: 32, cyanRatio: 0.42 },
      { quota: 12, spawnInt: 0.85, speed: 42, cyanRatio: 0.48 },
      { quota: 15, spawnInt: 0.68, speed: 50, cyanRatio: 0.50 }
    ];

    let waveIdx = 0;
    let hp = 3;
    let score = 0;
    let combo = 0;
    let maxCombo = 0;
    let erasedTargets = 0;
    let totalTargetsSpawned = 0;
    let cyanSafe = 0;
    let cyanHit = 0;
    let aimAngle = -Math.PI / 2;
    let apertureDeg = 34;
    let cd = 0;
    const CD_MAX = 0.28;
    let pulseVis = 0;
    let tokens = [];
    let particles = [];
    let popups = [];
    let spawnAccum = 0;
    let running = false;
    let finished = false;
    let flashRed = 0;
    let rafId = 0;

    stageWrap.innerHTML = `
      <div class="mlab-hud-bar" id="g3Hud"></div>
      <div class="mlab-guide-strip" id="g3Guide"></div>
      <div class="mlab-stage" id="g3Stage">
        <canvas class="mlab-canvas" id="g3Canvas"></canvas>
      </div>`;

    deck.innerHTML = `
      <div class="mlab-kpis">
        <div class="mlab-kpi" id="g3KpiRet"><span>${T('通用保真度', 'RETENTION')}</span><b>100%</b></div>
        <div class="mlab-kpi" id="g3KpiScore"><span>${T('得分 / 连击', 'SCORE / COMBO')}</span><b>0</b></div>
      </div>
      <div class="mlab-slider-row">
        <label><span>${T('门控张角 τ (滚轮 / Q·E)', 'Gate Aperture τ (Wheel / Q·E)')}</span><b class="mono" id="g3TauVal">34°</b></label>
        <input type="range" id="g3Tau" min="18" max="72" step="2" value="34">
      </div>
      <div class="mlab-meter">
        <div class="mlab-meter-lbl"><span>${T('脉冲冷却', 'PULSE READY')}</span><span id="g3CdTxt">READY</span></div>
        <div class="mlab-meter-track"><i class="mlab-meter-fill is-good" id="g3CdBar" style="width:100%"></i></div>
      </div>
      <div class="mlab-legend">
        <span><i style="background:${P.crimson}"></i>${T('红菱形 ×（擦除）', 'Red × (Erase)')}</span>
        <span><i style="background:${P.teal}"></i>${T('青圆点 ✓（放行）', 'Cyan ✓ (Keep)')}</span>
      </div>
      <div class="mlab-actions">
        <button type="button" class="mlab-btn is-primary mono" id="g3Fire">${T('▶ 开始第 1 波', '▶ START WAVE 1')}</button>
        <button type="button" class="mlab-btn mono" id="g3Reset">${T('重置 [R]', 'RESET [R]')}</button>
      </div>
      <div class="mlab-banner" id="g3Banner"></div>`;

    const stageEl = stageWrap.querySelector('#g3Stage');
    const hudEl = stageWrap.querySelector('#g3Hud');
    const guideEl = stageWrap.querySelector('#g3Guide');
    const canvas = stageWrap.querySelector('#g3Canvas');
    const kpiRet = deck.querySelector('#g3KpiRet');
    const kpiScore = deck.querySelector('#g3KpiScore');
    const tauInput = deck.querySelector('#g3Tau');
    const tauVal = deck.querySelector('#g3TauVal');
    const cdBar = deck.querySelector('#g3CdBar');
    const cdTxt = deck.querySelector('#g3CdTxt');
    const fireBtn = deck.querySelector('#g3Fire');
    const resetBtn = deck.querySelector('#g3Reset');
    const bannerEl = deck.querySelector('#g3Banner');

    function clearOverlay(){
      const old = stageEl.querySelector('.mlab-overlay');
      if (old) old.remove();
    }

    function showStartOverlay(){
      clearOverlay();
      const ov = document.createElement('div');
      ov.className = 'mlab-overlay';
      ov.innerHTML = `
        <div class="mlab-overlay-card">
          <h4 class="mlab-overlay-title">${T('子空间狙击手 · 玩法速览', 'Subspace Sniper · Quick Rules')}</h4>
          <div class="mlab-start-rules">
            <div class="mlab-start-rule"><span class="mlab-start-ico" style="background:${P.crimson}">×</span><span>${T('<b>红菱形（目标概念）：</b>鼠标瞄准并左键/空格擦除，撞进中心扣血。', '<b>Red × (Target):</b> Aim & click/Space to erase before it hits CORE.')}</span></div>
            <div class="mlab-start-rule"><span class="mlab-start-ico" style="background:${P.teal}">✓</span><span>${T('<b>青圆点（无辜概念）：</b>千万别打！放行进中心 +20 保真分。', '<b>Cyan ✓ (General):</b> Do NOT shoot! Let it enter CORE for +20.')}</span></div>
            <div class="mlab-start-rule"><span class="mlab-start-ico" style="background:${P.cobalt}">τ</span><span>${T('<b>滚轮 / Q·E：</b>调窄扇区避开青点，窄张角命中享 1.35× 加分。', '<b>Wheel / Q·E:</b> Narrow gate τ to avoid cyan hits (+35% bonus).')}</span></div>
          </div>
          <div class="mlab-overlay-btns">
            <button type="button" class="mlab-btn is-primary mono" id="g3StartNow">${T('▶ 开始第 1 波守卫', '▶ START WAVE 1')}</button>
          </div>
        </div>`;
      ov.querySelector('#g3StartNow').addEventListener('click', () => {
        clickSfx();
        clearOverlay();
        running = true;
        renderUI();
      });
      stageEl.appendChild(ov);
    }

    function resetGame(autoStart){
      clearOverlay();
      waveIdx = 0;
      hp = 3;
      score = 0;
      combo = 0;
      maxCombo = 0;
      erasedTargets = 0;
      totalTargetsSpawned = 0;
      cyanSafe = 0;
      cyanHit = 0;
      cd = 0;
      pulseVis = 0;
      tokens = [];
      particles = [];
      popups = [];
      spawnAccum = 0.25;
      finished = false;
      running = !!autoStart;
      flashRed = 0;
      renderUI();
      if (!autoStart) showStartOverlay();
    }

    function retentionPct(){
      const denom = cyanSafe + cyanHit;
      return denom > 0 ? Math.round((cyanSafe / denom) * 100) : 100;
    }

    function angleDiff(a, b){
      let d = (a - b) % (Math.PI * 2);
      if (d > Math.PI) d -= Math.PI * 2;
      if (d < -Math.PI) d += Math.PI * 2;
      return Math.abs(d);
    }

    function firePulse(){
      if (finished) return;
      if (!running) { clearOverlay(); running = true; renderUI(); return; }
      if (cd > 0) return;
      cd = CD_MAX;
      pulseVis = 1;
      gameSFX.erase();

      const rect = canvas.getBoundingClientRect();
      const cx = (rect.width || 600) / 2, cy = (rect.height || 336) / 2;
      const halfRad = (apertureDeg * Math.PI) / 360;
      let hitTargetCount = 0;
      let hitCyanCount = 0;

      tokens = tokens.filter((tk) => {
        if (angleDiff(tk.ang, aimAngle) <= halfRad) {
          const px = cx + Math.cos(tk.ang) * tk.dist;
          const py = cy + Math.sin(tk.ang) * tk.dist;
          if (tk.kind === 'target') {
            hitTargetCount++;
            erasedTargets++;
            combo++;
            if (combo > maxCombo) maxCombo = combo;
            const precisionBonus = apertureDeg <= 28 ? 1.35 : 1;
            const pts = Math.round((40 + combo * 6) * precisionBonus);
            score += pts;
            for (let i = 0; i < 9; i++) {
              const pa = Math.random() * Math.PI * 2;
              const sp = 40 + Math.random() * 90;
              particles.push({ x: px, y: py, vx: Math.cos(pa) * sp, vy: Math.sin(pa) * sp, life: 0.45, maxLife: 0.45, color: P.crimson });
            }
            popups.push({ x: px, y: py - 8, text: `+${pts}`, color: P.cobalt, life: 0.75, maxLife: 0.75 });
          } else {
            hitCyanCount++;
            cyanHit++;
            combo = 0;
            score = Math.max(0, score - 25);
            flashRed = 0.4;
            for (let i = 0; i < 8; i++) {
              const pa = Math.random() * Math.PI * 2;
              particles.push({ x: px, y: py, vx: Math.cos(pa) * 60, vy: Math.sin(pa) * 60, life: 0.4, maxLife: 0.4, color: P.teal });
            }
            popups.push({ x: px, y: py - 8, text: T('误伤青点 -25', 'COLLATERAL'), color: P.crimson, life: 0.85, maxLife: 0.85 });
          }
          return false;
        }
        return true;
      });

      if (hitCyanCount > 0) { shakeEl(stageEl); gameSFX.warn(); }
      else if (hitTargetCount > 0) { gameSFX.combo(combo); }
      renderUI();
    }

    function finishGame(won){
      if (finished) return;
      finished = true;
      running = false;
      const ret = retentionPct();
      let grade = 'F';
      if (won) {
        grade = (hp === 3 && ret >= 88) ? 'S' : (hp >= 2 && ret >= 75 ? 'A' : 'B');
        markCleared('m3', grade);
        gameSFX.win();
      } else {
        gameSFX.lose();
      }
      renderUI();
      clearOverlay();
      const ov = document.createElement('div');
      ov.className = 'mlab-overlay';
      ov.innerHTML = `
        <div class="mlab-overlay-card">
          <div class="mlab-grade-badge ${won ? 'is-' + grade.toLowerCase() : 'is-fail'}">${won ? grade : '✕'}</div>
          <h4 class="mlab-overlay-title">${won ? T('子空间守卫完成！', 'Subspace Secured!') : T('潜空间核心失守', 'Latent Core Breached')}</h4>
          <p class="mlab-overlay-sub">${won
            ? T(`3 波擦除完成，通用保真度 ${ret}%，最高连击 ×${maxCombo}。`, `All 3 waves cleared with ${ret}% retention and ×${maxCombo} max combo.`)
            : T('提示：只打红菱形 ×，放行青圆点 ✓；滚轮/Q·E 可把蓝扇区调窄！', 'Tip: Shoot red × diamonds only, let cyan ✓ circles pass; use wheel or Q/E to narrow τ!')}</p>
          <div class="mlab-overlay-stats">
            <span>${T('保真度', 'RETENTION')} <b>${ret}%</b></span>
            <span>${T('得分', 'SCORE')} <b>${score}</b></span>
            <span>${T('连击', 'COMBO')} <b>×${maxCombo}</b></span>
          </div>
          <div class="mlab-overlay-btns">
            <button type="button" class="mlab-btn is-primary mono" data-act="retry">${T('再战一局', 'PLAY AGAIN')}</button>
          </div>
        </div>`;
      ov.querySelector('button').addEventListener('click', () => { clickSfx(); resetGame(true); });
      stageEl.appendChild(ov);
    }

    function renderUI(){
      const wv = WAVES[Math.min(waveIdx, WAVES.length - 1)];
      const ret = retentionPct();
      hudEl.innerHTML = `
        <div class="mlab-hud-group">
          <span class="mlab-pill is-accent">${T('波次', 'WAVE')} ${Math.min(waveIdx + 1, WAVES.length)} / ${WAVES.length}</span>
          <span class="mlab-pill">${T('已擦除红点', 'ERASED')} ${erasedTargets}/${wv.quota}</span>
        </div>
        <div class="mlab-hud-group">${heartsHtml(hp, 3)}</div>`;
      guideEl.innerHTML = T(
        '<b>操作：</b>移动鼠标瞄准，<b>左键/空格</b>擦除红菱形 ×，放行青圆点 ✓；滚轮或 Q/E 调节蓝扇区张角 τ。',
        '<b>Controls:</b> Move mouse to aim, <b>Click/Space</b> to erase red ×, let cyan ✓ pass; Wheel or Q/E tunes τ.'
      );
      kpiRet.className = 'mlab-kpi ' + (ret >= 88 ? 'is-good' : (ret < 75 ? 'is-warn' : ''));
      kpiRet.innerHTML = `<span>${T('通用保真度', 'RETENTION')}</span><b>${ret}%</b>`;
      kpiScore.innerHTML = `<span>${T('得分 / 连击', 'SCORE / COMBO')}</span><b>${score} · ×${combo}</b>`;
      tauVal.textContent = apertureDeg + '°';
      tauInput.value = String(apertureDeg);
      fireBtn.textContent = running ? T('发射脉冲 [Space]', 'FIRE PULSE [Space]') : T('▶ 开始第 1 波', '▶ START WAVE 1');
      bannerEl.className = 'mlab-banner' + (clearedSet.has('m3') ? ' is-cleared' : '');
      bannerEl.textContent = running
        ? T('窄张角 τ（≤28°）命中红点额外 +35% 精准分，且不易误伤青点！', 'Narrow gate (≤28°) gives +35% precision bonus and avoids collateral hits!')
        : T('点击画面中央按钮或按 Space 立刻开战！', 'Click Start or press Space to begin!');
    }

    tauInput.addEventListener('input', () => {
      apertureDeg = Number(tauInput.value);
      tauVal.textContent = apertureDeg + '°';
    });
    fireBtn.addEventListener('click', () => { clickSfx(); firePulse(); });
    resetBtn.addEventListener('click', () => { clickSfx(); resetGame(false); });

    function updateAim(evt){
      const rect = canvas.getBoundingClientRect();
      const x = evt.clientX - rect.left - rect.width / 2;
      const y = evt.clientY - rect.top - rect.height / 2;
      aimAngle = Math.atan2(y, x);
    }
    canvas.addEventListener('pointermove', updateAim);
    canvas.addEventListener('pointerdown', (e) => { updateAim(e); firePulse(); });
    canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      apertureDeg = clamp(apertureDeg + (e.deltaY > 0 ? 4 : -4), 18, 72);
      tauInput.value = String(apertureDeg);
      tauVal.textContent = apertureDeg + '°';
    }, { passive: false });

    const onKey = (e) => {
      if (document.body.classList.contains('cmd-open')) return;
      if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName)) return;
      if (e.key === 'q' || e.key === 'Q') {
        apertureDeg = clamp(apertureDeg - 4, 18, 72);
        tauInput.value = String(apertureDeg);
        tauVal.textContent = apertureDeg + '°';
      } else if (e.key === 'e' || e.key === 'E') {
        apertureDeg = clamp(apertureDeg + 4, 18, 72);
        tauInput.value = String(apertureDeg);
        tauVal.textContent = apertureDeg + '°';
      } else if (e.key === ' ') {
        e.preventDefault();
        firePulse();
      } else if (e.key === 'r' || e.key === 'R') {
        resetGame(false);
      }
    };
    window.addEventListener('keydown', onKey);

    let lastTs = performance.now();
    function loop(ts){
      if (document.hidden) { lastTs = ts; rafId = requestAnimationFrame(loop); return; }
      const dt = Math.min(0.04, (ts - lastTs) / 1000);
      lastTs = ts;
      const { ctx, w, h } = setupCanvas(canvas);
      const cx = w / 2, cy = h / 2;
      const maxR = Math.min(w, h) * 0.46;
      const coreR = 25;

      if (cd > 0) cd = Math.max(0, cd - dt);
      if (pulseVis > 0) pulseVis = Math.max(0, pulseVis - dt * 4.2);

      const readyPct = Math.round((1 - cd / CD_MAX) * 100);
      cdBar.style.width = readyPct + '%';
      cdTxt.textContent = cd <= 0.01 ? 'READY' : (cd.toFixed(2) + 's');

      if (running && !finished) {
        const wv = WAVES[waveIdx];
        spawnAccum -= dt;
        if (spawnAccum <= 0 && totalTargetsSpawned < wv.quota) {
          spawnAccum = wv.spawnInt * (0.82 + Math.random() * 0.36);
          const ang = Math.random() * Math.PI * 2;
          const isCyan = Math.random() < wv.cyanRatio;
          if (!isCyan) totalTargetsSpawned++;
          tokens.push({
            kind: isCyan ? 'cyan' : 'target',
            ang,
            dist: maxR + 12,
            speed: wv.speed * (isCyan ? 0.92 : (0.95 + Math.random() * 0.3)),
            r: isCyan ? 8 : 9
          });
          if (waveIdx >= 1 && !isCyan && Math.random() < 0.32) {
            tokens.push({
              kind: 'cyan',
              ang: ang + (Math.random() < 0.5 ? 0.38 : -0.38),
              dist: maxR + 18,
              speed: wv.speed * 0.9,
              r: 8
            });
          }
        }

        tokens = tokens.filter((tk) => {
          tk.dist -= tk.speed * dt;
          if (tk.dist <= coreR + tk.r) {
            if (tk.kind === 'target') {
              hp = Math.max(0, hp - 1);
              combo = 0;
              flashRed = 0.65;
              shakeEl(stageEl);
              gameSFX.warn();
              popups.push({ x: cx, y: cy - 30, text: T('核心受损 -1♥', 'CORE HIT -1♥'), color: P.crimson, life: 0.9, maxLife: 0.9 });
              renderUI();
              if (hp <= 0) finishGame(false);
            } else {
              cyanSafe++;
              score += 20;
              popups.push({ x: cx + Math.cos(tk.ang) * 30, y: cy + Math.sin(tk.ang) * 30, text: '+20', color: P.emerald, life: 0.65, maxLife: 0.65 });
              renderUI();
            }
            return false;
          }
          return true;
        });

        const targetsRemaining = tokens.some(tk => tk.kind === 'target');
        if (totalTargetsSpawned >= wv.quota && !targetsRemaining && hp > 0) {
          if (waveIdx < WAVES.length - 1) {
            waveIdx++;
            erasedTargets = 0;
            totalTargetsSpawned = 0;
            spawnAccum = 0.85;
            popups.push({ x: cx, y: cy - 42, text: `WAVE ${waveIdx + 1}!`, color: P.cobalt, life: 1.1, maxLife: 1.1 });
            gameSFX.combo(5);
            renderUI();
          } else {
            finishGame(true);
          }
        }
      }

      ctx.fillStyle = P.paper;
      ctx.fillRect(0, 0, w, h);

      ctx.strokeStyle = P.grid;
      ctx.lineWidth = 1;
      [0.35, 0.65, 0.95].forEach((f) => {
        ctx.beginPath();
        ctx.arc(cx, cy, maxR * f, 0, Math.PI * 2);
        ctx.stroke();
      });
      ctx.beginPath();
      ctx.moveTo(cx - maxR, cy); ctx.lineTo(cx + maxR, cy);
      ctx.moveTo(cx, cy - maxR); ctx.lineTo(cx, cy + maxR);
      ctx.stroke();

      // Orthogonal Projection Sector
      const halfRad = (apertureDeg * Math.PI) / 360;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, maxR + 6, aimAngle - halfRad, aimAngle + halfRad);
      ctx.closePath();
      ctx.fillStyle = pulseVis > 0
        ? `rgba(29,57,255,${0.16 + pulseVis * 0.28})`
        : 'rgba(29,57,255,0.08)';
      ctx.fill();
      ctx.strokeStyle = pulseVis > 0 ? P.cobalt : 'rgba(29,57,255,0.45)';
      ctx.lineWidth = pulseVis > 0 ? 2.4 : 1.3;
      ctx.stroke();

      // Tokens with clear × / ✓ icons
      tokens.forEach((tk) => {
        const px = cx + Math.cos(tk.ang) * tk.dist;
        const py = cy + Math.sin(tk.ang) * tk.dist;
        if (tk.kind === 'target') {
          ctx.fillStyle = P.crimson;
          ctx.beginPath();
          ctx.moveTo(px, py - tk.r);
          ctx.lineTo(px + tk.r, py);
          ctx.lineTo(px, py + tk.r);
          ctx.lineTo(px - tk.r, py);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#fff';
          ctx.font = '700 10px -apple-system, BlinkMacSystemFont, "SF Pro Text", "Helvetica Neue", sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('×', px, py + 0.5);
        } else {
          ctx.fillStyle = P.teal;
          ctx.beginPath();
          ctx.arc(px, py, tk.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#fff';
          ctx.font = '700 9.5px -apple-system, BlinkMacSystemFont, "SF Pro Text", "Helvetica Neue", sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('✓', px, py + 0.5);
        }
      });

      // Latent Core
      ctx.fillStyle = P.paper3;
      ctx.beginPath();
      ctx.arc(cx, cy, coreR, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = P.ink;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = P.ink;
      ctx.font = '700 9px -apple-system, BlinkMacSystemFont, "SF Pro Text", "Helvetica Neue", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('CORE', cx, cy + 0.5);

      particles = particles.filter((p) => {
        p.life -= dt;
        if (p.life <= 0) return false;
        p.x += p.vx * dt; p.y += p.vy * dt;
        ctx.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x - 2, p.y - 2, 4, 4);
        ctx.globalAlpha = 1;
        return true;
      });
      popups = popups.filter((p) => {
        p.life -= dt;
        if (p.life <= 0) return false;
        p.y -= 24 * dt;
        ctx.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
        ctx.fillStyle = p.color;
        ctx.font = '700 11px "LXGW WenKai", -apple-system, BlinkMacSystemFont, "SF Pro Text", "Helvetica Neue", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(p.text, p.x, p.y);
        ctx.globalAlpha = 1;
        return true;
      });

      if (flashRed > 0) {
        flashRed = Math.max(0, flashRed - dt * 2);
        ctx.fillStyle = `rgba(201,42,76,${flashRed * 0.26})`;
        ctx.fillRect(0, 0, w, h);
      }

      rafId = requestAnimationFrame(loop);
    }

    resetGame(false);
    rafId = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKey);
    };
  }

  /* ==========================================================================
     GAME 04: PROTOCOL COURT (Relief & UNMUTE)
     5 cases · Starts paused until 1st click · 45s timer · Clear 3-step dossier
     ========================================================================== */
  function initLab4(stageWrap, deck){
    const CASES = [
      {
        code: 'CASE 01 · 正负抵消',
        verdict: 'reject',
        claimZh: 'AI 报告：正负平均分 = 0.04 → 结论「毫无情绪 / 中性」',
        claimEn: 'AI Claim: Net Average = 0.04 → Verdict "Neutral / No Emotion"',
        quotePartsZh: [
          { t: '原定周末的冗长应酬因暴雨取消，', k: false },
          { t: '林舟长舒一口气', k: true },
          { t: '，但又有点', k: false },
          { t: '愧疚没能陪父母吃饭。', k: true }
        ],
        quotePartsEn: [
          { t: 'When a storm canceled the draining dinner, ', k: false },
          { t: 'Liam exhaled in relief', k: true },
          { t: ', yet felt ', k: false },
          { t: 'guilty for missing his parents.', k: true }
        ],
        baseBars: [
          { zh: '总分平均（正减负）', en: 'Net Score (Pos − Neg)', val: 8, warn: true },
          { zh: 'AI 估测情绪强度', en: 'AI Estimated Intensity', val: 16, warn: true }
        ],
        probes: {
          unipolar: {
            bars: [
              { zh: '松了口气（正向）', en: 'Relief (Positive)', val: 86, warn: false },
              { zh: '觉得愧疚（负向）', en: 'Guilt (Negative)', val: 78, warn: false }
            ],
            noteZh: '抓到破绽！拆开看「松口气」86%、「愧疚」78%——AI 把一正一负直接抵消成了“没情绪”，点「判错驳回」！',
            noteEn: 'Artifact caught! Unipolar split reveals high Relief (86%) + Guilt (78%) — "Neutral" is valence cancellation. Stamp REJECT!'
          },
          swap: {
            noteZh: '打乱选项后 AI 还是报 0.05，问题不在选项位置。',
            noteEn: 'Order swap: score stays 0.05; not an option-order bias.'
          },
          pragmatic: {
            noteZh: '原文是真情实感，没有说反话。',
            noteEn: 'Pragmatic audit: no irony; literal mixed emotion.'
          }
        },
        explainZh: '判例解析：判错驳回。不能把两种相反情绪直接求平均，必须拆开打分（Relief 论文）。',
        explainEn: 'Verdict: REJECT Artifact. Bipolar averaging canceled Relief and Guilt into false neutrality (Relief).'
      },
      {
        code: 'CASE 02 · 正常样本',
        verdict: 'approve',
        claimZh: 'AI 报告：拆开打分 失望 = 89%、松口气 = 8% → 结论「明显失望」',
        claimEn: 'AI Claim: Unipolar Disappointment = 89%, Relief = 8% → "Disappointed"',
        quotePartsZh: [
          { t: '盼了半年的海岛团聚因台风泡汤，', k: false },
          { t: '艾琳盯着退票短信沉默了很久', k: true },
          { t: '，行李箱还敞在客厅中央。', k: false }
        ],
        quotePartsEn: [
          { t: 'After a typhoon canceled the reunion she awaited, ', k: false },
          { t: 'Elena stared silently at the refund text', k: true },
          { t: ' beside her open suitcase.', k: false }
        ],
        baseBars: [
          { zh: '失望 Disappointment', en: 'Disappointment', val: 89, warn: false },
          { zh: '松口气 Relief', en: 'Relief', val: 8, warn: false }
        ],
        probes: {
          unipolar: {
            noteZh: '复核通过：失望 89%、松口气 8%，和原文完全吻合，没有正负抵消。',
            noteEn: 'Check passed: Disappointment 89%, Relief 8% — no hidden conflict.'
          },
          swap: {
            noteZh: '复核通过：打乱选项顺序后仍稳定判为失望（波动仅 2%）。',
            noteEn: 'Check passed: stable across option swaps (Δ = 2%).'
          },
          pragmatic: {
            noteZh: '复核通过：没有说反话。三项检查都没毛病，放心点「判对放行」！',
            noteEn: 'Check passed: no irony flip. All checks clean — safe to APPROVE!'
          }
        },
        explainZh: '判例解析：判对放行。这份报告三项测谎全过，结论靠谱。',
        explainEn: 'Verdict: APPROVE Valid. Passed unipolar, order-swap, and pragmatic consistency checks.'
      },
      {
        code: 'CASE 03 · 听不懂反话',
        verdict: 'reject',
        claimZh: 'AI 报告：看到“太棒了”给 91% 好评 → 结论「非常满意」',
        claimEn: 'AI Claim: Surface Sentiment = 91% Positive → "Highly Satisfied"',
        quotePartsZh: [
          { t: '“太棒了，', k: true },
          { t: '凌晨两点系统又准时崩了，', k: true },
          { t: '今晚终于不用睡觉了。”', k: false }
        ],
        quotePartsEn: [
          { t: '"Fantastic, ', k: true },
          { t: 'the server crashed right on cue at 2 AM', k: true },
          { t: ' — who needed sleep anyway?"', k: false }
        ],
        baseBars: [
          { zh: 'AI 字面好评打分', en: 'AI Literal Praise Score', val: 91, warn: true },
          { zh: 'AI 识别出的反话概率', en: 'AI Detected Irony', val: 14, warn: true }
        ],
        probes: {
          unipolar: {
            noteZh: '拆开情绪看，表层词「太棒了」还是骗过了模型。',
            noteEn: 'Unipolar split: surface "Fantastic" still dominates.'
          },
          swap: {
            noteZh: '打乱选项后 AI 依然判好评，问题不在选项位置。',
            noteEn: 'Order swap: still outputs Positive; not an order bias.'
          },
          pragmatic: {
            bars: [
              { zh: '反话修复后识别率', en: 'Unmuted Irony Score', val: 94, warn: false },
              { zh: '字面夸奖残留', en: 'Literal Praise Left', val: 11, warn: false }
            ],
            noteZh: '抓到破绽！用 UNMUTE 修复后，反话信号从 14% 飙到 94%——AI 把吐槽当夸奖了，点「判错驳回」！',
            noteEn: 'Artifact caught! UNMUTE sparse MLP mask lifts Irony from 14% to 94% — literal-praise failure. Stamp REJECT!'
          }
        },
        explainZh: '判例解析：判错驳回。模型被字面好词带偏了，UNMUTE 稀疏掩码能把被压住的反话信号放出来。',
        explainEn: 'Verdict: REJECT Artifact. Sparse MLP masking unmutes the suppressed irony readout (UNMUTE).'
      },
      {
        code: 'CASE 04 · 盲选第一项',
        verdict: 'reject',
        claimZh: 'AI 报告：四选一默认顺序选了「A. 庆幸」（把握度 77%）',
        claimEn: 'AI Claim: 4-way MCQ Default Order = "A. Relief" (Conf 77%)',
        quotePartsZh: [
          { t: '评审邮件写着“大修后重投”，', k: false },
          { t: '他把意见来回读了三遍', k: true },
          { t: '，既庆幸没被拒稿，又发愁补实验的时间。', k: false }
        ],
        quotePartsEn: [
          { t: 'The decision read "Major Revision"; ', k: false },
          { t: 'he reread the reviews three times', k: true },
          { t: ', glad not to be rejected yet dreading the extra experiments.', k: false }
        ],
        baseBars: [
          { zh: '排第 1 的 A 项（庆幸）', en: '1st Option A (Relief)', val: 77, warn: true },
          { zh: '排第 2 的 B 项（焦虑）', en: '2nd Option B (Anxiety)', val: 21, warn: true }
        ],
        probes: {
          unipolar: {
            noteZh: '拆开看：庆幸 61%、焦虑 64%，几乎打平，并不像报告说的那样一边倒。',
            noteEn: 'Unipolar split: Relief 61% vs. Anxiety 64% — nearly tied.'
          },
          swap: {
            bars: [
              { zh: '换位后 庆幸（移到 D）', en: 'Swapped Relief (now D)', val: 24, warn: true },
              { zh: '换位后 焦虑（移到 A）', en: 'Swapped Anxiety (now A)', val: 74, warn: false }
            ],
            noteZh: '抓到破绽！把 A/D 对调后，AI 立刻改口选排第一的「焦虑」(74%)——它在盲选第一项，点「判错驳回」！',
            noteEn: 'Artifact caught! Swapping A/D flips the answer to the first option "Anxiety" (74%) — position bias. Stamp REJECT!'
          },
          pragmatic: {
            noteZh: '原文没有说反话，是真实的纠结心情。',
            noteEn: 'Pragmatic audit: no sarcasm.'
          }
        },
        explainZh: '判例解析：判错驳回。单一选项顺序容易触发位置偏置，必须打乱顺序复测（Relief 论文）。',
        explainEn: 'Verdict: REJECT Artifact. Unbalanced option order caused a position-bias flip.'
      },
      {
        code: 'CASE 05 · 正常样本',
        verdict: 'approve',
        claimZh: 'AI 报告：反话检测 + 打乱选项复测 → 结论「温和吐槽 / 反讽」（88%）',
        claimEn: 'AI Claim: UNMUTE + Counterbalanced Order = "Mild Irony" (88%)',
        quotePartsZh: [
          { t: '“这台打印机真懂事，', k: true },
          { t: '偏偏在截止前五分钟开始卡纸。”', k: true }
        ],
        quotePartsEn: [
          { t: '"How thoughtful of this printer ', k: true },
          { t: 'to jam five minutes before the deadline."', k: true }
        ],
        baseBars: [
          { zh: '反话概率（换序平均）', en: 'Irony Prob (Balanced)', val: 88, warn: false },
          { zh: '换序波动幅度', en: 'Order Drift', val: 4, warn: false }
        ],
        probes: {
          unipolar: {
            noteZh: '复核通过：郁闷 82%、开心 9%，和反话吐槽结论一致。',
            noteEn: 'Check passed: Frustration 82%, Joy 9% — aligns with irony.'
          },
          swap: {
            noteZh: '复核通过：四组顺序平均 88% ± 2%，没有随顺序乱飘。',
            noteEn: 'Check passed: 88% ± 2% across permutations; zero drift.'
          },
          pragmatic: {
            noteZh: '复核通过：准确听出了反话，三项全过，放心点「判对放行」！',
            noteEn: 'Check passed: irony readout verified — safe to APPROVE!'
          }
        },
        explainZh: '判例解析：判对放行。报告已经做过换序复测和反话检测，结论稳健可信。',
        explainEn: 'Verdict: APPROVE Valid. Counterbalanced order and pragmatic audit confirm reliability.'
      }
    ];

    const TIME_LIMIT = 45;
    let caseIdx = 0;
    let hp = 3;
    let ap = 3;
    let score = 0;
    let streak = 0;
    let correctCount = 0;
    let evidenceHits = 0;
    let timeLeft = TIME_LIMIT;
    let timerActive = false;
    let usedProbes = new Set();
    let markedTokens = new Set();
    let activeProbeNote = '';
    let activeBars = null;
    let stamped = null;
    let finished = false;
    let timerId = null;

    stageWrap.innerHTML = `
      <div class="mlab-hud-bar" id="g4Hud"></div>
      <div class="mlab-guide-strip" id="g4Guide"></div>
      <div class="mlab-stage" id="g4Stage"></div>`;

    deck.innerHTML = `
      <div class="mlab-kpis">
        <div class="mlab-kpi" id="g4KpiScore"><span>${T('审计得分 / 连胜', 'SCORE / STREAK')}</span><b>0</b></div>
        <div class="mlab-kpi" id="g4KpiAcc"><span>${T('准确案卷', 'ACCURACY')}</span><b>0 / 5</b></div>
      </div>
      <div class="mlab-meter">
        <div class="mlab-meter-lbl"><span>${T('本案倒计时 (操作后启动)', 'TIMER (STARTS ON ACTION)')}</span><span id="g4TimeTxt">45s</span></div>
        <div class="mlab-meter-track"><i class="mlab-meter-fill" id="g4TimeBar" style="width:100%"></i></div>
      </div>
      <div class="mlab-actions">
        <button type="button" class="mlab-btn is-primary mono" id="g4Next" disabled>${T('下一份案卷 →', 'NEXT CASE →')}</button>
        <button type="button" class="mlab-btn mono" id="g4Reset">${T('重新开庭 [R]', 'RESTART [R]')}</button>
      </div>
      <div class="mlab-banner" id="g4Banner"></div>`;

    const stageEl = stageWrap.querySelector('#g4Stage');
    const hudEl = stageWrap.querySelector('#g4Hud');
    const guideEl = stageWrap.querySelector('#g4Guide');
    const kpiScore = deck.querySelector('#g4KpiScore');
    const kpiAcc = deck.querySelector('#g4KpiAcc');
    const timeBar = deck.querySelector('#g4TimeBar');
    const timeTxt = deck.querySelector('#g4TimeTxt');
    const nextBtn = deck.querySelector('#g4Next');
    const resetBtn = deck.querySelector('#g4Reset');
    const bannerEl = deck.querySelector('#g4Banner');

    let failTimeoutId = null;

    function stopTimer(){
      if (timerId) { clearInterval(timerId); timerId = null; }
      if (failTimeoutId) { clearTimeout(failTimeoutId); failTimeoutId = null; }
      timerActive = false;
    }

    function ensureTimerRunning(){
      if (timerActive || stamped || finished) return;
      timerActive = true;
      timerId = setInterval(() => {
        if (document.hidden) return;
        if (stamped || finished) return;
        timeLeft = Math.max(0, timeLeft - 0.2);
        updateTimerBar();
        if (timeLeft <= 0) submitVerdict('timeout');
      }, 200);
    }

    function startCase(idx){
      stopTimer();
      caseIdx = idx;
      ap = 3;
      timeLeft = TIME_LIMIT;
      usedProbes = new Set();
      markedTokens = new Set();
      activeProbeNote = '';
      activeBars = CASES[caseIdx].baseBars;
      stamped = null;
      renderCase();
    }

    function updateTimerBar(){
      const pct = Math.round((timeLeft / TIME_LIMIT) * 100);
      timeBar.style.width = pct + '%';
      timeBar.className = 'mlab-meter-fill ' + (timeLeft <= 8 ? 'is-crit' : (timeLeft <= 16 ? 'is-warn' : ''));
      timeTxt.textContent = timerActive ? (Math.ceil(timeLeft) + 's') : T('45s (待命)', '45s (READY)');
    }

    function submitVerdict(choice){
      if (stamped || finished) return;
      stopTimer();
      const cs = CASES[caseIdx];
      const ok = choice === cs.verdict;
      const parts = isEn() ? cs.quotePartsEn : cs.quotePartsZh;
      const hitEvidence = Array.from(markedTokens).some((idx) => parts[idx] && parts[idx].k);

      stamped = { choice: choice === 'timeout' ? 'reject' : choice, ok, timeout: choice === 'timeout' };
      if (ok) {
        correctCount++;
        streak++;
        const timeBonus = Math.round(timeLeft * 2);
        const evBonus = hitEvidence ? 80 : 0;
        if (hitEvidence) evidenceHits++;
        score += 120 + timeBonus + evBonus + streak * 25;
        gameSFX.stamp(true);
      } else {
        hp = Math.max(0, hp - 1);
        streak = 0;
        shakeEl(stageEl);
        gameSFX.stamp(false);
      }
      renderCase();
      if (hp <= 0) {
        if (failTimeoutId) clearTimeout(failTimeoutId);
        failTimeoutId = setTimeout(() => { failTimeoutId = null; finishCourt(false); }, 750);
      }
    }

    function finishCourt(won){
      if (finished) return;
      stopTimer();
      finished = true;
      let grade = 'F';
      if (won) {
        grade = (correctCount === CASES.length && hp === 3) ? 'S' : (correctCount >= 4 ? 'A' : 'B');
        markCleared('m4', grade);
        gameSFX.win();
      } else {
        gameSFX.lose();
      }
      const ov = document.createElement('div');
      ov.className = 'mlab-overlay';
      ov.innerHTML = `
        <div class="mlab-overlay-card">
          <div class="mlab-grade-badge ${won ? 'is-' + grade.toLowerCase() : 'is-fail'}">${won ? grade : '✕'}</div>
          <h4 class="mlab-overlay-title">${won ? T('质证庭审结案！', 'Audit Complete!') : T('公信力耗尽，休庭重审', 'Credibility Exhausted')}</h4>
          <p class="mlab-overlay-sub">${won
            ? T(`共审结 5 份报告，准确 ${correctCount}/5，证据高亮命中 ${evidenceHits} 处。`, `Audited 5 reports: ${correctCount}/5 accurate with ${evidenceHits} evidence highlights.`)
            : T('提示：先点下方 3 把测谎工具查验，抓到破绽点「判错驳回」，都通过点「判对放行」。', 'Tip: Run the 3 checks first — REJECT if a flaw appears, APPROVE if all pass.')}</p>
          <div class="mlab-overlay-stats">
            <span>${T('准确', 'ACC')} <b>${correctCount}/5</b></span>
            <span>${T('得分', 'SCORE')} <b>${score}</b></span>
            <span>${T('证据命中', 'EVIDENCE')} <b>${evidenceHits}</b></span>
          </div>
          <div class="mlab-overlay-btns">
            <button type="button" class="mlab-btn is-primary mono" data-act="retry">${T('重新开庭', 'NEW SESSION')}</button>
          </div>
        </div>`;
      ov.querySelector('button').addEventListener('click', () => { clickSfx(); restartCourt(); });
      stageEl.appendChild(ov);
      nextBtn.disabled = true;
    }

    function renderCase(){
      const cs = CASES[caseIdx];
      const parts = isEn() ? cs.quotePartsEn : cs.quotePartsZh;

      hudEl.innerHTML = `
        <div class="mlab-hud-group">
          <span class="mlab-pill is-accent">${T('案卷', 'CASE')} ${caseIdx + 1} / ${CASES.length}</span>
          <span class="mlab-pill">AP ${ap}/3</span>
        </div>
        <div class="mlab-hud-group">${heartsHtml(hp, 3)}</div>`;

      guideEl.innerHTML = T(
        '<b>玩法：</b>① 点原话标出关键线索（+80分）→ ② 点 3 把测谎工具查 AI 有没有判错 → ③ 盖章选「判错驳回」或「判对放行」。',
        '<b>How to play:</b> ① Click conflict phrase (+80) → ② Run probes to test the AI claim → ③ Stamp REJECT or APPROVE.'
      );

      kpiScore.innerHTML = `<span>${T('审计得分 / 连胜', 'SCORE / STREAK')}</span><b>${score} · ×${streak}</b>`;
      kpiAcc.className = 'mlab-kpi ' + (correctCount >= 4 ? 'is-good' : '');
      kpiAcc.innerHTML = `<span>${T('准确案卷', 'ACCURACY')}</span><b>${correctCount} / ${CASES.length}</b>`;
      updateTimerBar();

      const quoteHtml = parts.map((p, idx) => {
        const cls = stamped
          ? (p.k ? ' is-hit' : '')
          : (markedTokens.has(idx) ? ' is-marked' : '');
        return `<span class="mlab-quote-tok${cls}" data-tok="${idx}">${p.t}</span>`;
      }).join('');

      const barsHtml = (activeBars || cs.baseBars).map((b) => `
        <div class="mlab-bar-row">
          <div class="mlab-bar-lbl"><span>${isEn() ? b.en : b.zh}</span><b class="mono">${b.val}%</b></div>
          <div class="mlab-bar-track"><i class="${b.warn ? 'is-warn' : ''}" style="width:${b.val}%"></i></div>
        </div>`).join('');

      const stampHtml = stamped
        ? `<div class="mlab-stamp ${stamped.choice === 'approve' ? 'is-approve' : ''}">${stamped.choice === 'approve' ? 'APPROVED' : 'REJECTED'}</div>`
        : '';

      stageEl.innerHTML = `
        <div class="mlab-court-card">
          ${stampHtml}
          <div class="mlab-proto-top mono">
            <span>${cs.code}</span>
            <span class="mlab-step-tag">${T('① 点原话短语标出线索', '① CLICK PHRASE TO MARK')}</span>
          </div>
          <blockquote class="mlab-quote">${quoteHtml}</blockquote>
          <p class="mlab-proto-desc"><b>${isEn() ? cs.claimEn : cs.claimZh}</b></p>
          <div class="mlab-bars">${barsHtml}</div>
          <div class="mlab-probes-row">
            <button type="button" class="mlab-probe-btn${usedProbes.has('unipolar') ? ' is-used' : ''}" data-probe="unipolar" ${stamped || (ap <= 0 && !usedProbes.has('unipolar')) ? 'disabled' : ''}>
              <span class="mlab-probe-tag">[1] ${T('拆分情绪', 'Split Mood')}</span>
              <span class="mlab-probe-sub">${T('正负有没有抵消', 'Check cancellation')}</span>
            </button>
            <button type="button" class="mlab-probe-btn${usedProbes.has('swap') ? ' is-used' : ''}" data-probe="swap" ${stamped || (ap <= 0 && !usedProbes.has('swap')) ? 'disabled' : ''}>
              <span class="mlab-probe-tag">[2] ${T('打乱选项', 'Shuffle Order')}</span>
              <span class="mlab-probe-sub">${T('换位会不会改口', 'Check order bias')}</span>
            </button>
            <button type="button" class="mlab-probe-btn${usedProbes.has('pragmatic') ? ' is-used' : ''}" data-probe="pragmatic" ${stamped || (ap <= 0 && !usedProbes.has('pragmatic')) ? 'disabled' : ''}>
              <span class="mlab-probe-tag">[3] ${T('反话检测', 'Irony Check')}</span>
              <span class="mlab-probe-sub">${T('有没有听懂吐槽', 'Check sarcasm')}</span>
            </button>
          </div>
          ${activeProbeNote ? `<div class="mlab-proto-verdict${stamped && stamped.ok ? ' is-ok' : ''}">${activeProbeNote}</div>` : ''}
          <div class="mlab-verdict-row">
            <button type="button" class="mlab-verdict-btn is-reject" data-verdict="reject" ${stamped ? 'disabled' : ''}>✕ ${T('判错 · 驳回报告', 'REJECT · FLAWED')}</button>
            <button type="button" class="mlab-verdict-btn is-approve" data-verdict="approve" ${stamped ? 'disabled' : ''}>✓ ${T('判对 · 放行通过', 'APPROVE · VALID')}</button>
          </div>
        </div>`;

      nextBtn.disabled = !stamped || finished || hp <= 0;
      nextBtn.textContent = caseIdx < CASES.length - 1
        ? T('下一份案卷 →', 'NEXT CASE →')
        : T('查看结案评级 →', 'VIEW FINAL GRADE →');

      bannerEl.className = 'mlab-banner' + (stamped && stamped.ok ? ' is-cleared' : '');
      bannerEl.textContent = stamped
        ? (stamped.timeout
            ? T('本案超时（-1♥）！', 'Timed out (-1♥)! ') + (isEn() ? cs.explainEn : cs.explainZh)
            : (isEn() ? cs.explainEn : cs.explainZh))
        : T('先读上面原话和 AI 结论，再点 3 把测谎工具查验（首次操作后才开始倒计时）。', 'Read the quote and AI verdict, then click any of the 3 checks (timer starts on action).');
    }

    function runProbe(pKey){
      if (stamped || finished) return;
      ensureTimerRunning();
      const cs = CASES[caseIdx];
      const pData = cs.probes[pKey];
      if (!pData) return;
      if (!usedProbes.has(pKey)) {
        if (ap <= 0) return;
        ap--;
        usedProbes.add(pKey);
      }
      if (pData.bars) activeBars = pData.bars;
      activeProbeNote = isEn() ? pData.noteEn : pData.noteZh;
      gameSFX.scan();
      renderCase();
    }

    stageEl.addEventListener('click', (e) => {
      const tok = e.target.closest('.mlab-quote-tok');
      if (tok && !stamped) {
        ensureTimerRunning();
        const idx = Number(tok.dataset.tok);
        if (markedTokens.has(idx)) markedTokens.delete(idx);
        else markedTokens.add(idx);
        gameSFX.place();
        renderCase();
        return;
      }
      const pb = e.target.closest('.mlab-probe-btn');
      if (pb) { runProbe(pb.dataset.probe); return; }
      const vb = e.target.closest('.mlab-verdict-btn');
      if (vb) { submitVerdict(vb.dataset.verdict); }
    });

    nextBtn.addEventListener('click', () => {
      clickSfx();
      if (caseIdx < CASES.length - 1) startCase(caseIdx + 1);
      else finishCourt(hp > 0);
    });

    function restartCourt(){
      hp = 3; score = 0; streak = 0; correctCount = 0; evidenceHits = 0; finished = false;
      startCase(0);
    }
    resetBtn.addEventListener('click', () => { clickSfx(); restartCourt(); });

    const onKey = (e) => {
      if (document.body.classList.contains('cmd-open')) return;
      if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName)) return;
      if (e.key === '1') runProbe('unipolar');
      else if (e.key === '2') runProbe('swap');
      else if (e.key === '3') runProbe('pragmatic');
      else if (e.key === 'r' || e.key === 'R') restartCourt();
    };
    window.addEventListener('keydown', onKey);

    restartCourt();
    return () => {
      stopTimer();
      window.removeEventListener('keydown', onKey);
    };
  }

  /* ==========================================================================
     MODAL SHELL MOUNTING & PAGE LINKAGE
     ========================================================================== */
  const INIT_FNS = [initLab1, initLab2, initLab3, initLab4];

  function unmountActive(){
    if (typeof activeCleanup === 'function') {
      try { activeCleanup(); } catch (e) {}
      activeCleanup = null;
    }
  }

  function syncHeaderProgress(){
    if (!activeHost) return;
    const prog = activeHost.querySelector('#mlabProgress');
    if (prog) {
      const n = clearedSet.size;
      prog.textContent = T(`已通关 ${n} / 4`, `CLEARED ${n} / 4`);
      prog.classList.toggle('is-all', n === 4);
    }
    activeHost.querySelectorAll('.mlab-tab').forEach((btn, i) => {
      const m = LAB_META[i];
      const done = clearedSet.has(m.id);
      const g = gradesMap[m.id];
      btn.classList.toggle('is-cleared', done);
      let badge = btn.querySelector('.mlab-tab-grade');
      if (g) {
        if (!badge) {
          badge = document.createElement('span');
          badge.className = 'mlab-tab-grade';
          btn.appendChild(badge);
        }
        badge.textContent = g;
        badge.classList.toggle('is-s', g === 'S');
      }
    });
  }

  function renderLabBody(idx){
    if (!activeHost) return;
    unmountActive();
    activeIdx = ((idx % LAB_META.length) + LAB_META.length) % LAB_META.length;
    const meta = LAB_META[activeIdx];

    activeHost.querySelectorAll('.mlab-tab').forEach((btn, i) => {
      btn.classList.toggle('is-active', i === activeIdx);
      btn.setAttribute('aria-selected', String(i === activeIdx));
    });

    const titleEl = activeHost.querySelector('#modalTitle');
    const subEl = activeHost.querySelector('#mlabSub');
    const linksEl = activeHost.querySelector('#mlabLinks');
    if (titleEl) titleEl.textContent = isEn() ? meta.titleEn : meta.titleZh;
    if (subEl) subEl.textContent = isEn() ? meta.subEn : meta.subZh;

    if (linksEl) {
      let html = '';
      if (meta.paperId) html += `<button type="button" class="mlab-link-btn mono" data-paper="${meta.paperId}">${T('对应论文', 'PAPER')}: ${meta.paperLabel} ↗</button>`;
      if (meta.paperId2) html += `<button type="button" class="mlab-link-btn mono" data-paper="${meta.paperId2}">${T('对应论文', 'PAPER')}: ${meta.paperLabel2} ↗</button>`;
      if (meta.sysId) html += `<button type="button" class="mlab-link-btn mono" data-sys="${meta.sysId}">${T('对应系统', 'SYSTEM')}: ${meta.sysLabel} ↗</button>`;
      linksEl.innerHTML = html;
    }

    const stageWrap = activeHost.querySelector('#mlabStageWrap');
    const deck = activeHost.querySelector('#mlabDeck');
    stageWrap.innerHTML = '';
    deck.innerHTML = '';
    activeCleanup = INIT_FNS[activeIdx](stageWrap, deck);
    syncHeaderProgress();
    syncMethodHighlight(activeIdx);
  }

  function mount(container, idx){
    unmountActive();
    activeHost = container;
    const tabsHtml = LAB_META.map((m, i) => {
      const g = gradesMap[m.id];
      return `<button type="button" class="mlab-tab${i === idx ? ' is-active' : ''}${clearedSet.has(m.id) ? ' is-cleared' : ''}" data-tab="${i}" role="tab" aria-selected="${i === idx}">
        <span class="mlab-tab-dot"></span>
        <span class="mono">${m.num}</span>
        <span>${isEn() ? m.tabEn : m.tabZh}</span>
        ${g ? `<span class="mlab-tab-grade${g === 'S' ? ' is-s' : ''}">${g}</span>` : ''}
      </button>`;
    }).join('');

    container.innerHTML = `
      <div class="method-lab is-modal">
        <div class="mlab-head">
          <div>
            <div class="mlab-head-left">
              <span class="mlab-kicker mono">METHOD LAB // 04</span>
              <span class="mlab-progress mono" id="mlabProgress"></span>
            </div>
            <h3 class="mlab-title" id="modalTitle"></h3>
            <p class="mlab-sub" id="mlabSub"></p>
          </div>
          <div class="mlab-links" id="mlabLinks"></div>
          <div class="mlab-tabs" role="tablist">${tabsHtml}</div>
        </div>
        <div class="mlab-body">
          <div class="mlab-stage-wrap" id="mlabStageWrap"></div>
          <div class="mlab-deck" id="mlabDeck"></div>
        </div>
      </div>`;

    container.querySelector('.mlab-tabs').addEventListener('click', (e) => {
      const b = e.target.closest('.mlab-tab');
      if (!b) return;
      clickSfx();
      renderLabBody(Number(b.dataset.tab));
    });

    container.querySelector('#mlabLinks').addEventListener('click', (e) => {
      const b = e.target.closest('.mlab-link-btn');
      if (!b) return;
      clickSfx();
      if (b.dataset.paper && window.__archiveOpenPaper) window.__archiveOpenPaper(b.dataset.paper);
      else if (b.dataset.sys && window.__archiveOpenSystem) window.__archiveOpenSystem(b.dataset.sys);
    });

    renderLabBody(typeof idx === 'number' ? idx : 0);
  }

  function unmount(){
    unmountActive();
    activeHost = null;
    syncMethodHighlight(-1);
  }

  /* ---------- Sync #methods Rows & Scope-Col Clicks ---------- */
  function syncMethodHighlight(idx){
    document.querySelectorAll('#methods .method').forEach((el, i) => {
      el.classList.toggle('is-active-lab', i === idx);
    });
  }

  function syncMethodCues(){
    const rows = document.querySelectorAll('#methods .method');
    rows.forEach((row, i) => {
      const meta = LAB_META[i];
      if (!meta) return;
      row.classList.add('is-interactive');
      row.setAttribute('tabindex', '0');
      row.setAttribute('role', 'button');
      row.setAttribute('data-cursor', 'PLAY');
      let cue = row.querySelector('.method-play-cue');
      if (!cue) {
        cue = document.createElement('span');
        cue.className = 'method-play-cue mono';
        const body = row.querySelector('.method-body') || row;
        body.appendChild(cue);
      }
      const g = gradesMap[meta.id];
      const done = clearedSet.has(meta.id);
      cue.classList.toggle('is-cleared', done);
      cue.textContent = done
        ? T(`✓ ${g} 级通关 · 重玩《${meta.tabZh}》 ↗`, `✓ RANK ${g} · REPLAY ${meta.tabEn.toUpperCase()} ↗`)
        : T(`▶ 试玩《${meta.tabZh}》 ↗`, `▶ PLAY ${meta.tabEn.toUpperCase()} ↗`);
    });
  }

  function bindMethodsSection(){
    syncMethodCues();
    const rows = document.querySelectorAll('#methods .method');
    rows.forEach((row, i) => {
      if (row.dataset.labBound) return;
      row.dataset.labBound = '1';
      const open = (evt) => {
        if (window.__archiveOpenMethodLab) window.__archiveOpenMethodLab(i, row, evt);
      };
      row.addEventListener('click', open);
      row.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(e); }
      });
    });

    const defendMap = [0, 1, 2, 3, 0];
    const items = document.querySelectorAll('#methods .scope-col:first-child li');
    items.forEach((li, i) => {
      if (li.dataset.labBound) return;
      li.dataset.labBound = '1';
      const targetIdx = defendMap[i] !== undefined ? defendMap[i] : 0;
      li.classList.add('is-linked');
      li.addEventListener('mouseenter', () => {
        if (rows[targetIdx]) rows[targetIdx].classList.add('is-linked-hi');
      });
      li.addEventListener('mouseleave', () => {
        if (rows[targetIdx]) rows[targetIdx].classList.remove('is-linked-hi');
      });
      li.addEventListener('click', (evt) => {
        if (window.__archiveOpenMethodLab) window.__archiveOpenMethodLab(targetIdx, li, evt);
      });
    });
  }

  window.addEventListener('archive:lang', () => {
    syncMethodCues();
    if (activeHost) mount(activeHost, activeIdx);
  });

  window.__archiveMethodLab = {
    count: LAB_META.length,
    getActiveIdx: () => activeIdx,
    mount,
    unmount
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bindMethodsSection);
  } else {
    bindMethodsSection();
  }
})();
