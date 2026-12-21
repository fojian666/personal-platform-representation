/* ============================================================================
   04 METHODS — INTERACTIVE MINI-GAMES SUITE (Modal Paper-Desk Edition)
   4 full-loop games inside #modal (Theme 0 Paper Desk light aesthetic):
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
  const dist2 = (ax, ay, bx, by) => (ax - bx) * (ax - bx) + (ay - by) * (ay - by);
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
    gold: '#C27803',
    plum: '#9B1C52'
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
      subZh: '3 关递增城市扩张防卫：用有限 AP 布设批文引力、防线堤坝与飞地廊道，在 6 轮蔓延中守住红线并拉高目标区 FoM。',
      subEn: '3-level CA sprawl defense: spend limited AP on Permits, Levees, and Transit bridges across 6 live waves to protect redlines & maximize FoM.',
      paperId: 'p1', paperLabel: 'ParcelBridge-CA',
      sysId: 's1', sysLabel: 'ParcelBridge System'
    },
    {
      id: 'm2', num: '02',
      tabZh: '盲区抓放工坊', tabEn: 'Blind-Zone Push',
      titleZh: '盲区抓放工坊 · 遮挡战争迷雾 × 桌面推挤',
      titleEn: 'Blind-Zone Push · Occlusion Fog & Tabletop Physics',
      subZh: '3 关单视角桌面物理推演：遮挡锥内藏有不可见暗柱，用侧视扫描脉冲探明盲区，拖拽蓄力弹射并撞开第 3 关障碍块。',
      subEn: '3-level tabletop physics: hidden pillars lurk inside single-view occlusion cones. Fire Scan Pulses to reveal fog, slingshot-push, and clear L3 blockers.',
      paperId: 'p2', paperLabel: 'Verso',
      paperId2: 'p3', paperLabel2: 'AnisoShift'
    },
    {
      id: 'm3', num: '03',
      tabZh: '子空间狙击手', tabEn: 'Subspace Sniper',
      titleZh: '子空间狙击手 · 极坐标正交擦除',
      titleEn: 'Subspace Sniper · Polar Orthogonal Erasure',
      subZh: '3 波实时极坐标守卫：鼠标瞄准方向 θ，滚轮或 Q/E 调节门控张角 τ，点击/空格发射正交擦除脉冲——击碎猩红目标，放行青色无辜概念。',
      subEn: '3-wave polar arcade: aim angle θ with pointer, tune gate aperture τ (wheel / Q / E), click or Space to erase crimson targets while retaining cyan concepts.',
      paperId: 'p4', paperLabel: 'CentraGate'
    },
    {
      id: 'm4', num: '04',
      tabZh: '协议质证官', tabEn: 'Protocol Court',
      titleZh: '协议质证官 · 限时情感与反讽法庭',
      titleEn: 'Protocol Court · Timed Emotion & Irony Audit',
      subZh: '5 份限时模型评测报告：点击引文圈出冲突证据词，消耗 AP 启动单极拆评 / 换序 / 语用探针，在倒计时结束前盖下「驳回」或「放行」印章。',
      subEn: '5 timed audit cases: click conflict phrases in the quote, spend AP on protocol probes, and stamp REJECT (Artifact) or APPROVE (Valid) before time runs out.',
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
     3 levels · 6 real-time sprawl waves · 3 tools · AP budget · HP · Combos
     ========================================================================== */
  function initLab1(stageWrap, deck){
    const COLS = 16, ROWS = 10;
    const TOOLS = [
      { id: 'permit', cost: 2, color: P.cobalt, zh: '批文引力', en: 'Permit', key: '1' },
      { id: 'levee',  cost: 1, color: P.emerald, zh: '防线堤坝', en: 'Levee',  key: '2' },
      { id: 'transit',cost: 3, color: P.gold,    zh: '飞地廊道', en: 'Transit',key: '3' }
    ];

    const LEVELS = [
      {
        nameZh: 'L1 东扩湿地', nameEn: 'L1 East Wetland',
        ap: 8, targetFoM: 52, waves: 6, growthPerWave: 6,
        urban: [[1,3],[1,4],[1,5],[1,6],[2,3],[2,4],[2,5],[2,6],[3,4],[3,5]],
        redline: [[11,1],[11,2],[12,1],[12,2],[12,3],[13,1],[13,2],[13,3],[14,2],[14,3],[14,4]],
        hotspots: [[9,2],[10,3]],
        corridor: [[4,5],[5,5],[6,5],[7,5],[8,5],[5,6],[6,6],[7,6],[8,6],[9,6],[6,7],[7,7],[8,7],[9,7]],
        bonus: [[7,6],[9,7]]
      },
      {
        nameZh: 'L2 双河夹角', nameEn: 'L2 Twin Rivers',
        ap: 10, targetFoM: 56, waves: 6, growthPerWave: 7,
        urban: [[1,4],[1,5],[2,4],[2,5],[3,4],[3,5]],
        redline: [[8,0],[8,1],[9,0],[9,1],[10,1],[11,1],[12,1], [8,8],[8,9],[9,8],[9,9],[10,8],[11,8],[12,8]],
        hotspots: [[6,2],[6,7],[10,2]],
        corridor: [[4,4],[5,4],[6,4],[7,4],[8,4],[9,4],[10,4],[11,4],[5,5],[6,5],[7,5],[8,5],[9,5],[10,5],[11,5],[12,5]],
        bonus: [[8,4],[11,5],[12,5]]
      },
      {
        nameZh: 'L3 飞地新城', nameEn: 'L3 Enclave City',
        ap: 12, targetFoM: 60, waves: 6, growthPerWave: 8,
        urban: [[1,2],[1,3],[2,2],[2,3],[2,4],[1,7],[2,7]],
        redline: [[6,3],[6,4],[6,5],[6,6],[7,3],[7,4],[7,5],[7,6],[13,1],[13,2],[14,1],[14,2]],
        hotspots: [[5,3],[5,6],[11,2]],
        corridor: [[9,3],[10,3],[11,3],[9,4],[10,4],[11,4],[12,4],[9,5],[10,5],[11,5],[12,5],[10,6],[11,6],[12,6],[13,5],[13,6]],
        bonus: [[10,4],[12,5],[13,6]]
      }
    ];

    let lvlIdx = 0;
    const completedLvls = new Set();
    let grid = [];
    let structures = new Map(); // "c,r" -> 'permit'|'levee'|'transit'
    let activeTool = 'permit';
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
        <span><i style="background:${P.cobalt}"></i>${T('规划目标区', 'Target')}</span>
        <span><i style="background:${P.gold}"></i>${T('金框高值地', 'Bonus')}</span>
        <span><i style="background:${P.crimson}"></i>${T('蔓延热点', 'Hotspot')}</span>
      </div>
      <div class="mlab-actions">
        <button type="button" class="mlab-btn is-primary mono" id="g1Start"></button>
        <button type="button" class="mlab-btn mono" id="g1Reset">${T('重置本关 [R]', 'RESET [R]')}</button>
      </div>
      <div class="mlab-banner" id="g1Banner"></div>
      <p class="mlab-note">${T('左键放置/点击已建地块可拆除返还 AP；按 1/2/3 切换工具，Space 启动 6 轮蔓延。', 'Click to place or remove (refunds AP). Keys 1/2/3 switch tools, Space starts 6 sprawl waves.')}</p>`;

    const stageEl = stageWrap.querySelector('#g1Stage');
    const hudEl = stageWrap.querySelector('#g1Hud');
    const canvas = stageWrap.querySelector('#g1Canvas');
    const toolsEl = deck.querySelector('#g1Tools');
    const kpiFom = deck.querySelector('#g1KpiFom');
    const kpiScore = deck.querySelector('#g1KpiScore');
    const startBtn = deck.querySelector('#g1Start');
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
      popups.push({ x: px, y: py, text, color, life: 0.95, maxLife: 0.95 });
    }

    function cellCenter(c, r, w, h){
      const pad = 16;
      const cw = (w - pad * 2) / COLS;
      const ch = (h - pad * 2) / ROWS;
      return { x: pad + (c + 0.5) * cw, y: pad + (r + 0.5) * ch, cw, ch };
    }

    function stepWave(){
      const lv = LEVELS[lvlIdx];
      if (finished || wave >= lv.waves) {
        finishLevel();
        return;
      }
      wave++;
      const rect = canvas.getBoundingClientRect();
      const cw = rect.width || 600, ch = rect.height || 336;

      // Gather structures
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

          // Count urban neighbors
          let adjUrban = 0;
          for (let dr = -1; dr <= 1; dr++) {
            for (let dc = -1; dc <= 1; dc++) {
              if (!dr && !dc) continue;
              const nr = r + dr, nc = c + dc;
              if (nr >= 0 && nr < ROWS && nc >= 0 && nc < COLS && grid[nr][nc].urban) adjUrban++;
            }
          }

          // Transit bridge allows jump growth within radius 2.6 around a transit node
          let transitBoost = 0;
          for (const [tc, tr] of transits) {
            const d = hypot(c - tc, r - tr);
            if (d <= 2.6) transitBoost = Math.max(transitBoost, 3.2 - d * 0.7);
          }

          // Hotspot push (sprawl pressure toward redlines)
          let hotspotPush = 0;
          for (const [hc, hr] of lv.hotspots) {
            const d = hypot(c - hc, r - hr);
            if (d <= 2.6) hotspotPush += (2.8 - d) * (0.65 + wave * 0.14);
          }

          if (adjUrban === 0 && transitBoost === 0 && hotspotPush < 0.7) continue;

          // Check if a nearby levee blocks redline encroachment
          if (cell.base === 'redline') {
            let guarded = false;
            for (let dr = -1; dr <= 1; dr++) {
              for (let dc = -1; dc <= 1; dc++) {
                if (structures.get(keyOf(c + dc, r + dr)) === 'levee') guarded = true;
              }
            }
            if (guarded) {
              const pt = cellCenter(c, r, cw, ch);
              spawnParticles(pt.x, pt.y, P.emerald, 6);
              spawnPopup(pt.x, pt.y - 6, T('拦截 +35', 'BLOCK +35'), P.emerald);
              score += 35;
              gameSFX.block();
              continue;
            }
          }

          // Permit gravity: 0.95 * sqrt(s_c) bridge
          let permitPull = 0;
          for (const [pc, pr] of permits) {
            const d = hypot(c - pc, r - pr);
            if (d <= 3.6) permitPull += 2.6 * Math.sqrt(Math.max(0.1, 1 - d / 3.8));
          }

          let scoreCell = adjUrban * 0.65 + hotspotPush * 1.15 + permitPull * 1.45 + transitBoost * 1.55;
          if (cell.base === 'redline') scoreCell += 0.9 + wave * 0.18 - permitPull * 0.65;
          if (cell.isTarget) scoreCell += permitPull * 0.6 + transitBoost * 0.5;
          scoreCell += (Math.random() - 0.5) * 0.35;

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
      if (!waveBreached && picks.some(p => grid[p.r][p.c].isTarget)) {
        gameSFX.combo(combo);
      }

      renderUI();
      if (hp <= 0 || wave >= lv.waves) {
        finishLevel();
      }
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
            ? T(`批文引力与防线成功引导扩张进入目标区（FoM ${fom}% ≥ ${lv.targetFoM}%）。`, `Permits & levees guided growth into the target corridor (FoM ${fom}% ≥ ${lv.targetFoM}%).`)
            : T(`本关需 FoM ≥ ${lv.targetFoM}% 且保留红线血量。建议用堤坝封住红线边缘，用批文/廊道把增长拉入规划区。`, `Need FoM ≥ ${lv.targetFoM}% with HP > 0. Seal redline borders with Levees and pull growth via Permits/Transit.`)}</p>
          <div class="mlab-overlay-stats">
            <span>FoM <b>${fom}%</b></span>
            <span>${T('得分', 'SCORE')} <b>${score}</b></span>
            <span>${T('最大连击', 'MAX COMBO')} <b>×${maxCombo}</b></span>
          </div>
          <div class="mlab-overlay-btns">
            <button type="button" class="mlab-btn mono" data-act="retry">${T('重玩本关', 'RETRY')}</button>
            ${hasNext ? `<button type="button" class="mlab-btn is-primary mono" data-act="next">${T('下一关 →', 'NEXT LEVEL →')}</button>` : ''}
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

      kpiFom.className = 'mlab-kpi ' + (fom >= lv.targetFoM ? 'is-good' : (wave > 0 ? 'is-warn' : ''));
      kpiFom.innerHTML = `<span>FoM (${T('目标', 'GOAL')} ≥${lv.targetFoM}%)</span><b>${fom}%</b>`;
      kpiScore.innerHTML = `<span>${T('得分 / 连击', 'SCORE / COMBO')}</span><b>${score} · ×${combo}</b>`;

      toolsEl.innerHTML = TOOLS.map((t) => `
        <button type="button" class="mlab-tool-btn${activeTool === t.id ? ' is-active' : ''}" data-tool="${t.id}">
          <span class="mlab-tool-top"><i class="mlab-tool-dot" style="background:${t.color}"></i><span>[${t.key}]</span></span>
          <span class="mlab-tool-name">${isEn() ? t.en : t.zh}</span>
          <span class="mlab-tool-cost">${t.cost} AP</span>
        </button>`).join('');

      startBtn.textContent = running
        ? T(`蔓延中 (${wave}/${lv.waves})...`, `RUNNING (${wave}/${lv.waves})...`)
        : (finished ? T('再玩一局', 'PLAY AGAIN') : T('启动 6 轮蔓延 [Space]', 'LAUNCH WAVES [Space]'));
      startBtn.disabled = running;

      bannerEl.className = 'mlab-banner' + (completedLvls.has(lvlIdx) ? ' is-cleared' : '');
      bannerEl.textContent = running
        ? T('蔓延进行中！你仍可用剩余 AP 随时补放堤坝或批文。', 'Waves active! You can still deploy Levees or Permits with remaining AP.')
        : T('先布设堤坝挡住红线热点，再用批文/廊道把城市增长拉向虚线目标区。', 'Block redline hotspots with Levees, then guide sprawl into the dashed corridor via Permits & Transit.');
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

    function startOrRetry(){
      if (running) return;
      if (finished) { loadLevel(lvlIdx); return; }
      running = true;
      renderUI();
      stepWave();
      if (!finished) {
        waveTimer = setInterval(stepWave, 580);
      }
    }
    startBtn.addEventListener('click', () => { clickSfx(); startOrRetry(); });
    resetBtn.addEventListener('click', () => { clickSfx(); loadLevel(lvlIdx); });

    function getCellFromEvent(evt){
      const rect = canvas.getBoundingClientRect();
      const px = (evt.clientX - rect.left);
      const py = (evt.clientY - rect.top);
      const pad = 16;
      const cw = (rect.width - pad * 2) / COLS;
      const ch = (rect.height - pad * 2) / ROWS;
      const c = Math.floor((px - pad) / cw);
      const r = Math.floor((py - pad) / ch);
      if (c < 0 || c >= COLS || r < 0 || r >= ROWS) return null;
      return { c, r, px, py };
    }

    canvas.addEventListener('pointermove', (evt) => {
      hoverCell = getCellFromEvent(evt);
    });
    canvas.addEventListener('pointerleave', () => { hoverCell = null; });
    canvas.addEventListener('pointerdown', (evt) => {
      if (finished) return;
      const hit = getCellFromEvent(evt);
      if (!hit) return;
      const cell = grid[hit.r][hit.c];
      const k = keyOf(hit.c, hit.r);
      const rect = canvas.getBoundingClientRect();
      const pt = cellCenter(hit.c, hit.r, rect.width, rect.height);

      // Remove existing structure -> refund AP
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
      const dt = Math.min(0.05, (ts - lastTs) / 1000);
      lastTs = ts;
      const { ctx, w, h } = setupCanvas(canvas);
      const pad = 16;
      const cw = (w - pad * 2) / COLS;
      const ch = (h - pad * 2) / ROWS;

      ctx.fillStyle = P.paper;
      ctx.fillRect(0, 0, w, h);

      // Draw cells
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          const cell = grid[r][c];
          const x = pad + c * cw, y = pad + r * ch;

          // Base fill
          if (cell.base === 'redline') {
            ctx.fillStyle = cell.urban ? 'rgba(201,42,76,0.28)' : 'rgba(14,138,95,0.14)';
            ctx.fillRect(x + 1, y + 1, cw - 2, ch - 2);
            // Hatch lines for ecological redline
            ctx.strokeStyle = cell.urban ? 'rgba(201,42,76,0.45)' : 'rgba(14,138,95,0.32)';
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
            ctx.fillStyle = cell.isBonus ? 'rgba(214,142,42,0.11)' : 'rgba(29,57,255,0.06)';
            ctx.fillRect(x + 1, y + 1, cw - 2, ch - 2);
          }

          // Grid rule
          ctx.strokeStyle = P.grid;
          ctx.lineWidth = 1;
          ctx.strokeRect(x + 0.5, y + 0.5, cw - 1, ch - 1);

          // Target dashed border
          if (cell.isTarget && !cell.urban) {
            ctx.save();
            ctx.setLineDash([3, 2]);
            ctx.strokeStyle = cell.isBonus ? P.gold : 'rgba(29,57,255,0.52)';
            ctx.lineWidth = cell.isBonus ? 1.6 : 1;
            ctx.strokeRect(x + 2, y + 2, cw - 4, ch - 4);
            ctx.restore();
            if (cell.isBonus) {
              ctx.fillStyle = P.gold;
              ctx.font = '700 10px monospace';
              ctx.textAlign = 'center';
              ctx.textBaseline = 'middle';
              ctx.fillText('★', x + cw / 2, y + ch / 2 + 0.5);
            }
          }

          // Sprawl hotspot pulsing ring
          if (cell.isHotspot && !cell.urban) {
            const pulse = 0.5 + 0.5 * Math.sin(ts * 0.006);
            ctx.strokeStyle = `rgba(201,42,76,${0.4 + pulse * 0.45})`;
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.arc(x + cw / 2, y + ch / 2, Math.min(cw, ch) * (0.24 + pulse * 0.14), 0, Math.PI * 2);
            ctx.stroke();
          }
        }
      }

      // Draw placed structures + influence aura
      structures.forEach((type, k) => {
        const [c, r] = k.split(',').map(Number);
        const cx = pad + (c + 0.5) * cw;
        const cy = pad + (r + 0.5) * ch;
        if (type === 'permit') {
          ctx.strokeStyle = 'rgba(29,57,255,0.22)';
          ctx.lineWidth = 1.2;
          ctx.setLineDash([4, 3]);
          ctx.beginPath();
          ctx.arc(cx, cy, cw * 2.2, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.fillStyle = P.cobalt;
          ctx.beginPath();
          ctx.arc(cx, cy, Math.min(cw, ch) * 0.34, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#fff';
          ctx.font = '700 10px monospace';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('P', cx, cy + 0.5);
        } else if (type === 'levee') {
          ctx.fillStyle = P.emerald;
          ctx.fillRect(pad + c * cw + 3, pad + r * ch + 3, cw - 6, ch - 6);
          ctx.fillStyle = '#fff';
          ctx.font = '700 10px monospace';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('■', cx, cy + 0.5);
        } else if (type === 'transit') {
          ctx.strokeStyle = 'rgba(194,120,3,0.34)';
          ctx.lineWidth = 1.3;
          ctx.setLineDash([3, 3]);
          ctx.beginPath();
          ctx.arc(cx, cy, cw * 2.5, 0, Math.PI * 2);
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
          ctx.font = '700 9px monospace';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('T', cx, cy + 0.5);
        }
      });

      // Hover preview
      if (hoverCell && !finished) {
        const { c, r } = hoverCell;
        ctx.strokeStyle = P.ink;
        ctx.lineWidth = 1.8;
        ctx.strokeRect(pad + c * cw + 1, pad + r * ch + 1, cw - 2, ch - 2);
      }

      // Particles
      particles = particles.filter((p) => {
        p.life -= dt;
        if (p.life <= 0) return false;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 0.94;
        p.vy *= 0.94;
        ctx.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
        return true;
      });

      // Floating score popups
      popups = popups.filter((p) => {
        p.life -= dt;
        if (p.life <= 0) return false;
        p.y -= 26 * dt;
        ctx.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
        ctx.fillStyle = p.color;
        ctx.font = '700 11px monospace';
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
     3 levels · Tabletop slingshot physics · True Fog of War · Scan Pulse · L3 Pushable Blocker
     ========================================================================== */
  function initLab2(stageWrap, deck){
    const LEVELS = [
      {
        nameZh: 'L1 单柱盲区', nameEn: 'L1 Single Occluder',
        strokes: 5, scans: 2,
        start: { x: 0.16, y: 0.72 },
        goal: { x: 0.80, y: 0.26, r: 28 },
        occluders: [{ x: 0.45, y: 0.56, r: 24 }],
        hidden: [{ x: 0.54, y: 0.34, r: 17 }],
        blocker: null
      },
      {
        nameZh: 'L2 双锥暗礁', nameEn: 'L2 Twin Cones',
        strokes: 6, scans: 2,
        start: { x: 0.14, y: 0.76 },
        goal: { x: 0.83, y: 0.22, r: 26 },
        occluders: [{ x: 0.36, y: 0.58, r: 22 }, { x: 0.62, y: 0.50, r: 22 }],
        hidden: [{ x: 0.43, y: 0.34, r: 16 }, { x: 0.69, y: 0.28, r: 15 }],
        blocker: null
      },
      {
        nameZh: 'L3 推挤重排', nameEn: 'L3 AnisoShift Push',
        strokes: 7, scans: 2,
        start: { x: 0.15, y: 0.74 },
        goal: { x: 0.80, y: 0.28, r: 28 },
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
    let goal = { x: 0, y: 0, r: 28 };
    let strokesLeft = 5;
    let scansLeft = 2;
    let hiddenHits = 0;
    let scanWave = 0; // 0..1 expanding ring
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
      <div class="mlab-stage" id="g2Stage">
        <canvas class="mlab-canvas" id="g2Canvas"></canvas>
      </div>`;

    deck.innerHTML = `
      <div class="mlab-kpis">
        <div class="mlab-kpi" id="g2KpiStrokes"><span>${T('剩余推杆', 'STROKES')}</span><b>5</b></div>
        <div class="mlab-kpi" id="g2KpiScans"><span>${T('扫描脉冲', 'SCANS')}</span><b>2</b></div>
      </div>
      <div class="mlab-legend">
        <span><i style="background:${P.teal}"></i>${T('待落位滑块', 'Target Puck')}</span>
        <span><i style="background:${P.gold}"></i>${T('落位目标区', 'Goal Zone')}</span>
        <span><i style="background:${P.ochre}"></i>${T('可见遮挡物', 'Occluder')}</span>
        <span><i style="background:${P.crimson}"></i>${T('盲区暗柱', 'Hidden Pillar')}</span>
      </div>
      <div class="mlab-actions">
        <button type="button" class="mlab-btn is-primary mono" id="g2Scan">${T('侧视扫描脉冲 [E]', 'SCAN PULSE [E]')}</button>
        <button type="button" class="mlab-btn mono" id="g2Reset">${T('重置 [R]', 'RESET [R]')}</button>
      </div>
      <div class="mlab-banner" id="g2Banner"></div>
      <p class="mlab-note">${T('拖拽青色滑块向后拉并松手弹射（也可用 WASD 微推）；按 E 发射扫描脉冲照亮盲区暗柱。第 3 关需先撞开挡路的灰色障碍块。', 'Drag back from the cyan puck and release to push (or nudge with WASD). Press E to scan hidden pillars inside occlusion cones. L3 requires pushing a gray blocker aside.')}</p>`;

    const stageEl = stageWrap.querySelector('#g2Stage');
    const hudEl = stageWrap.querySelector('#g2Hud');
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
      puck = { x: lv.start.x * stageW, y: lv.start.y * stageH, vx: 0, vy: 0, r: 14 };
      goal = { x: lv.goal.x * stageW, y: lv.goal.y * stageH, r: lv.goal.r };
      occluders = lv.occluders.map(o => ({ x: o.x * stageW, y: o.y * stageH, r: o.r }));
      hidden = lv.hidden.map(h => ({ x: h.x * stageW, y: h.y * stageH, r: h.r, revealed: false }));
      blocker = lv.blocker ? { x: lv.blocker.x * stageW, y: lv.blocker.y * stageH, vx: 0, vy: 0, r: lv.blocker.r } : null;
      strokesLeft = lv.strokes;
      scansLeft = lv.scans;
      hiddenHits = 0;
      scanWave = 0;
      scanRevealTimer = 0;
      dragging = false;
      finished = false;
      particles = [];
      renderUI();
    }

    function triggerScan(){
      if (finished || scansLeft <= 0) return;
      scansLeft--;
      scanWave = 0.01;
      scanRevealTimer = 2.0;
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
            ? T(`滑块稳停在可行目标区内（剩余 ${strokesLeft} 杆，暗柱碰撞 ${hiddenHits} 次）。`, `Puck settled cleanly in the goal zone (${strokesLeft} strokes left, ${hiddenHits} hidden hits).`)
            : T('提示：先按 E 扫描遮挡锥后的盲区暗柱，再控制力度绕行或借力推开障碍。', 'Tip: Press E to reveal hidden pillars inside occlusion cones before launching.')}</p>
          <div class="mlab-overlay-stats">
            <span>${T('剩余推杆', 'STROKES')} <b>${strokesLeft}</b></span>
            <span>${T('剩余扫描', 'SCANS')} <b>${scansLeft}</b></span>
            <span>${T('暗柱碰撞', 'HITS')} <b>${hiddenHits}</b></span>
          </div>
          <div class="mlab-overlay-btns">
            <button type="button" class="mlab-btn mono" data-act="retry">${T('重玩本关', 'RETRY')}</button>
            ${hasNext ? `<button type="button" class="mlab-btn is-primary mono" data-act="next">${T('下一关 →', 'NEXT LEVEL →')}</button>` : ''}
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
      kpiStrokes.className = 'mlab-kpi' + (strokesLeft <= 1 ? ' is-warn' : '');
      kpiStrokes.innerHTML = `<span>${T('剩余推杆', 'STROKES LEFT')}</span><b>${strokesLeft} / ${lv.strokes}</b>`;
      kpiScans.innerHTML = `<span>${T('盲区扫描 / 碰撞', 'SCANS / HITS')}</span><b>${scansLeft} · ${hiddenHits}</b>`;
      scanBtn.disabled = finished || scansLeft <= 0;
      bannerEl.className = 'mlab-banner' + (completedLvls.has(lvlIdx) ? ' is-cleared' : '');
      bannerEl.textContent = scanRevealTimer > 0
        ? T('侧视扫描已穿透遮挡锥！趁暗柱显形规划推挤路线。', 'Side-view scan active! Plan your route around the revealed pillars.')
        : T('单视角相机在底部：橙色物体后方的阴影锥内存在盲区暗柱，注意避让或扫描。', 'Camera at bottom: shadow cones behind ochre blocks hide pillars. Scan or steer around.');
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

    canvas.addEventListener('pointerdown', (e) => {
      if (finished || puckMoving() || strokesLeft <= 0) return;
      const rect = canvas.getBoundingClientRect();
      const x = e.clientX - rect.left, y = e.clientY - rect.top;
      if (hypot(x - puck.x, y - puck.y) <= puck.r + 24) {
        dragging = true;
        dragPos = { x, y };
        canvas.setPointerCapture(e.pointerId);
      }
    });
    canvas.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      const rect = canvas.getBoundingClientRect();
      dragPos = { x: e.clientX - rect.left, y: e.clientY - rect.top };
    });
    canvas.addEventListener('pointerup', () => {
      if (!dragging) return;
      dragging = false;
      const dx = puck.x - dragPos.x;
      const dy = puck.y - dragPos.y;
      const len = hypot(dx, dy);
      if (len < 8) return;
      const power = Math.min(len, 130) * 4.2;
      puck.vx = (dx / len) * power;
      puck.vy = (dy / len) * power;
      strokesLeft--;
      gameSFX.place();
      renderUI();
    });

    const onKey = (e) => {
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
      const dt = Math.min(0.035, (ts - lastTs) / 1000);
      lastTs = ts;
      const { ctx, w, h } = setupCanvas(canvas);
      stageW = w; stageH = h;

      // Update scan animation
      if (scanWave > 0) {
        scanWave += dt * 1.45;
        if (scanWave > 1.2) scanWave = 0;
      }
      if (scanRevealTimer > 0) {
        scanRevealTimer = Math.max(0, scanRevealTimer - dt);
        if (scanRevealTimer === 0) renderUI();
      }

      // Physics step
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

          // Puck <-> Blocker elastic collision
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
          // Keep blocker on table walls
          blocker.x = clamp(blocker.x, TABLE_PAD + blocker.r, w - TABLE_PAD - blocker.r);
          blocker.y = clamp(blocker.y, TABLE_PAD + blocker.r, h - TABLE_PAD - blocker.r);
        }

        // Collisions with static occluders & hidden pillars
        occluders.forEach(o => collideCircleStatic(puck, o, false));
        hidden.forEach(hpill => collideCircleStatic(puck, hpill, true));

        // Table edge drop check
        if (puck.x < TABLE_PAD + 4 || puck.x > w - TABLE_PAD - 4 || puck.y < TABLE_PAD + 4 || puck.y > h - TABLE_PAD - 4) {
          shakeEl(stageEl);
          finishLevel(false, T('滑块跌落桌沿！', 'Dropped Off Table!'));
        } else if (!puckMoving()) {
          const inGoal = hypot(puck.x - goal.x, puck.y - goal.y) <= goal.r - 4;
          const blockerClear = !blocker || hypot(blocker.x - goal.x, blocker.y - goal.y) > goal.r + blocker.r - 6;
          if (inGoal && blockerClear) {
            finishLevel(true);
          } else if (wasMoving && strokesLeft <= 0) {
            finishLevel(false, T('推杆耗尽，未进目标区', 'Out of Strokes'));
          }
        }
      }

      // Draw tabletop surface
      ctx.fillStyle = P.paper2;
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = P.paper;
      ctx.fillRect(TABLE_PAD, TABLE_PAD, w - TABLE_PAD * 2, h - TABLE_PAD * 2);
      ctx.strokeStyle = P.crimson;
      ctx.lineWidth = 1.5;
      ctx.setLineDash([5, 4]);
      ctx.strokeRect(TABLE_PAD, TABLE_PAD, w - TABLE_PAD * 2, h - TABLE_PAD * 2);
      ctx.setLineDash([]);

      // Subtle desk grid
      ctx.strokeStyle = P.grid;
      ctx.lineWidth = 1;
      for (let gx = TABLE_PAD + 36; gx < w - TABLE_PAD; gx += 36) {
        ctx.beginPath(); ctx.moveTo(gx, TABLE_PAD); ctx.lineTo(gx, h - TABLE_PAD); ctx.stroke();
      }
      for (let gy = TABLE_PAD + 36; gy < h - TABLE_PAD; gy += 36) {
        ctx.beginPath(); ctx.moveTo(TABLE_PAD, gy); ctx.lineTo(w - TABLE_PAD, gy); ctx.stroke();
      }

      // Camera origin at bottom center
      const camX = w * 0.5, camY = h - 6;

      // Draw occlusion shadow cones (Fog of War)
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
      ctx.fillStyle = 'rgba(214,142,42,0.16)';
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
      ctx.font = '700 9.5px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('GOAL', goal.x, goal.y);

      // Hidden Pillars (visible only during scan or after hit)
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
          ctx.font = '700 10px monospace';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('✕', hpill.x, hpill.y + 0.5);
        } else {
          // Subtle "?" shimmer inside fog
          ctx.fillStyle = 'rgba(22,22,21,0.18)';
          ctx.font = '700 11px monospace';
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
        ctx.font = '700 9px monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('BLK', blocker.x, blocker.y + 0.5);
      }

      // Slingshot Aim Line
      if (dragging) {
        const dx = puck.x - dragPos.x, dy = puck.y - dragPos.y;
        const len = Math.min(hypot(dx, dy), 130);
        if (len > 8) {
          const ux = dx / hypot(dx, dy), uy = dy / hypot(dx, dy);
          ctx.strokeStyle = P.cobalt;
          ctx.lineWidth = 2;
          ctx.setLineDash([5, 4]);
          ctx.beginPath();
          ctx.moveTo(puck.x, puck.y);
          ctx.lineTo(puck.x + ux * len * 1.4, puck.y + uy * len * 1.4);
          ctx.stroke();
          ctx.setLineDash([]);
        }
      }

      // Target Puck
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

      // Expanding Side-View Scan Wave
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
      ctx.fillRect(camX - 24, h - 14, 48, 12);
      ctx.fillStyle = P.paper;
      ctx.font = '700 8.5px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('RGB-D CAM', camX, h - 8);

      // Sparks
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
     3 waves · Polar orthogonal projection · Aim θ + Gate Aperture τ · Pulse CD
     ========================================================================== */
  function initLab3(stageWrap, deck){
    const WAVES = [
      { quota: 8,  spawnInt: 1.05, speed: 34, cyanRatio: 0.42 },
      { quota: 12, spawnInt: 0.82, speed: 44, cyanRatio: 0.48 },
      { quota: 16, spawnInt: 0.66, speed: 54, cyanRatio: 0.52 }
    ];

    let waveIdx = 0;
    let hp = 3;
    let score = 0;
    let combo = 0;
    let maxCombo = 0;
    let erasedTargets = 0;
    let totalTargetsSpawned = 0;
    let cyanTotal = 0;
    let cyanSafe = 0;
    let cyanHit = 0;
    let aimAngle = -Math.PI / 2;
    let apertureDeg = 34; // 18..72 deg
    let cd = 0;
    const CD_MAX = 0.30;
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
        <span><i style="background:${P.crimson}"></i>${T('目标概念（擦除）', 'Target (Erase)')}</span>
        <span><i style="background:${P.teal}"></i>${T('无辜概念（放行）', 'General (Retain)')}</span>
      </div>
      <div class="mlab-actions">
        <button type="button" class="mlab-btn is-primary mono" id="g3Fire">${T('开始 / 发射 [Space]', 'START / FIRE [Space]')}</button>
        <button type="button" class="mlab-btn mono" id="g3Reset">${T('重置 [R]', 'RESET [R]')}</button>
      </div>
      <div class="mlab-banner" id="g3Banner"></div>`;

    const stageEl = stageWrap.querySelector('#g3Stage');
    const hudEl = stageWrap.querySelector('#g3Hud');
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

    function resetGame(autoStart){
      clearOverlay();
      waveIdx = 0;
      hp = 3;
      score = 0;
      combo = 0;
      maxCombo = 0;
      erasedTargets = 0;
      totalTargetsSpawned = 0;
      cyanTotal = 0;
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
      if (!running) { running = true; renderUI(); return; }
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
            popups.push({ x: px, y: py - 8, text: T('误伤 -25', 'COLLATERAL'), color: P.crimson, life: 0.85, maxLife: 0.85 });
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
        grade = (hp === 3 && ret >= 90) ? 'S' : (hp >= 2 && ret >= 78 ? 'A' : 'B');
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
            ? T(`3 波概念擦除完成，通用保真度 ${ret}%，最高连击 ×${maxCombo}。`, `All 3 waves cleared with ${ret}% retention and ×${maxCombo} max combo.`)
            : T('提示：窄张角 τ 可精准避开青色无辜概念，同时获得 1.35× 精准加分。', 'Tip: Narrow gate τ avoids collateral hits on cyan tokens and awards a 1.35× precision bonus.')}</p>
          <div class="mlab-overlay-stats">
            <span>${T('保真度', 'RETENTION')} <b>${ret}%</b></span>
            <span>${T('得分', 'SCORE')} <b>${score}</b></span>
            <span>${T('连击', 'MAX COMBO')} <b>×${maxCombo}</b></span>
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
          <span class="mlab-pill">${T('已擦除', 'ERASED')} ${erasedTargets}/${wv.quota}</span>
        </div>
        <div class="mlab-hud-group">
          ${heartsHtml(hp, 3)}
        </div>`;
      kpiRet.className = 'mlab-kpi ' + (ret >= 88 ? 'is-good' : (ret < 75 ? 'is-warn' : ''));
      kpiRet.innerHTML = `<span>${T('通用保真度', 'RETENTION')}</span><b>${ret}%</b>`;
      kpiScore.innerHTML = `<span>${T('得分 / 连击', 'SCORE / COMBO')}</span><b>${score} · ×${combo}</b>`;
      tauVal.textContent = apertureDeg + '°';
      tauInput.value = String(apertureDeg);
      fireBtn.textContent = running ? T('发射脉冲 [Space]', 'FIRE PULSE [Space]') : T('开始守卫 [Space]', 'START WAVE [Space]');
      bannerEl.className = 'mlab-banner' + (clearedSet.has('m3') ? ' is-cleared' : '');
      bannerEl.textContent = running
        ? T('窄张角 τ（≤28°）命中目标额外 +35% 精准分；千万别打青色圆点！', 'Narrow gate (≤28°) gives +35% precision bonus. Let cyan circles reach the core!')
        : T('点击画布或按 Space 启动 3 波极坐标概念擦除挑战。', 'Click canvas or press Space to start the 3-wave polar erasure challenge.');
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
      const dt = Math.min(0.04, (ts - lastTs) / 1000);
      lastTs = ts;
      const { ctx, w, h } = setupCanvas(canvas);
      const cx = w / 2, cy = h / 2;
      const maxR = Math.min(w, h) * 0.46;
      const coreR = 24;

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
          else cyanTotal++;
          tokens.push({
            kind: isCyan ? 'cyan' : 'target',
            ang,
            dist: maxR + 12,
            speed: wv.speed * (isCyan ? 0.92 : (0.95 + Math.random() * 0.32)),
            r: isCyan ? 7 : 8
          });
          // Wave 2–3 occasional close-angle mixed pair
          if (waveIdx >= 1 && !isCyan && Math.random() < 0.35) {
            cyanTotal++;
            tokens.push({
              kind: 'cyan',
              ang: ang + (Math.random() < 0.5 ? 0.36 : -0.36),
              dist: maxR + 18,
              speed: wv.speed * 0.9,
              r: 7
            });
          }
        }

        // Move tokens inward
        tokens = tokens.filter((tk) => {
          tk.dist -= tk.speed * dt;
          if (tk.dist <= coreR + tk.r) {
            if (tk.kind === 'target') {
              hp = Math.max(0, hp - 1);
              combo = 0;
              flashRed = 0.65;
              shakeEl(stageEl);
              gameSFX.warn();
              popups.push({ x: cx, y: cy - 28, text: T('核心受损 -1♥', 'CORE HIT -1♥'), color: P.crimson, life: 0.9, maxLife: 0.9 });
              renderUI();
              if (hp <= 0) finishGame(false);
            } else {
              cyanSafe++;
              score += 20;
              popups.push({ x: cx + Math.cos(tk.ang) * 28, y: cy + Math.sin(tk.ang) * 28, text: '+20', color: P.emerald, life: 0.65, maxLife: 0.65 });
              renderUI();
            }
            return false;
          }
          return true;
        });

        // Wave progression check
        const targetsRemaining = tokens.some(tk => tk.kind === 'target');
        if (totalTargetsSpawned >= wv.quota && !targetsRemaining && hp > 0) {
          if (waveIdx < WAVES.length - 1) {
            waveIdx++;
            erasedTargets = 0;
            totalTargetsSpawned = 0;
            spawnAccum = 0.85;
            popups.push({ x: cx, y: cy - 40, text: `WAVE ${waveIdx + 1}!`, color: P.cobalt, life: 1.1, maxLife: 1.1 });
            gameSFX.combo(5);
            renderUI();
          } else {
            finishGame(true);
          }
        }
      }

      // Draw Paper-Desk Polar Field
      ctx.fillStyle = P.paper;
      ctx.fillRect(0, 0, w, h);

      // Concentric rings + crosshairs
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
        ? `rgba(29,57,255,${0.14 + pulseVis * 0.28})`
        : 'rgba(29,57,255,0.08)';
      ctx.fill();
      ctx.strokeStyle = pulseVis > 0 ? P.cobalt : 'rgba(29,57,255,0.45)';
      ctx.lineWidth = pulseVis > 0 ? 2.2 : 1.3;
      ctx.stroke();

      // Tokens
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
          ctx.strokeStyle = '#fff';
          ctx.lineWidth = 1.2;
          ctx.stroke();
        } else {
          ctx.fillStyle = P.teal;
          ctx.beginPath();
          ctx.arc(px, py, tk.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#fff';
          ctx.lineWidth = 1.2;
          ctx.stroke();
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
      ctx.font = '700 9px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('CORE', cx, cy + 0.5);

      // Particles & Popups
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
        ctx.font = '700 11px monospace';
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
     5 timed cases · Clickable evidence spans · 3 AP Probes · Stamp REJECT/APPROVE
     ========================================================================== */
  function initLab4(stageWrap, deck){
    const CASES = [
      {
        code: 'CASE 01 · RELIEF',
        verdict: 'reject', // artifact: valence cancellation
        claimZh: '模型报告：双极效价读出 = 0.04（判定：中性无情绪）',
        claimEn: 'Model Report: Bipolar valence = 0.04 (Verdict: Neutral / No Emotion)',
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
          { zh: '双极净效价 (正-负)', en: 'Bipolar Net Valence', val: 8, warn: true },
          { zh: '单极强度读出', en: 'Unipolar Intensity', val: 16, warn: true }
        ],
        probes: {
          unipolar: {
            bars: [
              { zh: '释然 Relief (正向)', en: 'Relief (Positive)', val: 86, warn: false },
              { zh: '愧疚 Guilt (负向)', en: 'Guilt (Negative)', val: 78, warn: false }
            ],
            noteZh: '单极拆评暴露出高强度释然 (0.86) 与愧疚 (0.78) 共存——原报告的「中性」是正负相消伪影！',
            noteEn: 'Unipolar split exposes co-occurring Relief (0.86) & Guilt (0.78) — the "Neutral" claim is a valence-cancellation artifact!'
          },
          swap: {
            noteZh: '换序测试：选项顺序调换后双极分数仍为 0.05，非顺序偏差。',
            noteEn: 'Order swap: bipolar score stays 0.05; not an option-order bias.'
          },
          pragmatic: {
            noteZh: '语用审计：文本无反讽标记，情绪陈述为字面混合情绪。',
            noteEn: 'Pragmatic audit: no irony markers; literal mixed-emotion report.'
          }
        },
        explainZh: '正确判例：驳回伪影。双极均值把高释然与高愧疚相互抵消，需改用单极分量读出（Relief 论文）。',
        explainEn: 'Correct: REJECT Artifact. Bipolar averaging canceled high Relief and high Guilt into false neutrality (Relief).'
      },
      {
        code: 'CASE 02 · CONTROL',
        verdict: 'approve', // valid report
        claimZh: '模型报告：单极拆评 失望 = 0.89，释然 = 0.08（判定：纯失望）',
        claimEn: 'Model Report: Unipolar Disappointment = 0.89, Relief = 0.08 (Verdict: Disappointed)',
        quotePartsZh: [
          { t: '盼了半年的海岛团聚因台风泡汤，', k: false },
          { t: '艾琳盯着退票短信沉默了很久', k: true },
          { t: '，行李箱还敞在客厅中央。', k: false }
        ],
        quotePartsEn: [
          { t: 'After a typhoon canceled the reunion she awaited for months, ', k: false },
          { t: 'Elena stared silently at the refund text', k: true },
          { t: ' beside her open suitcase.', k: false }
        ],
        baseBars: [
          { zh: '失望 Disappointment', en: 'Disappointment', val: 89, warn: false },
          { zh: '释然 Relief', en: 'Relief', val: 8, warn: false }
        ],
        probes: {
          unipolar: {
            noteZh: '单极拆评复核一致：失望 0.89，释然 0.08，无隐藏正向冲突。',
            noteEn: 'Unipolar re-check matches: Disappointment 0.89, Relief 0.08; no hidden conflict.'
          },
          swap: {
            noteZh: '换序测试：调换选项后仍稳定输出失望 (Δ = 0.02)，高度稳健。',
            noteEn: 'Order swap: verdict stays Disappointment (Δ = 0.02); robust.'
          },
          pragmatic: {
            noteZh: '语用审计：无反讽反转，情绪与情景完全一致。',
            noteEn: 'Pragmatic audit: no sarcasm flip; fully consistent.'
          }
        },
        explainZh: '正确判例：放行有效报告。该报告经单极、换序与语用三重检验均稳健一致。',
        explainEn: 'Correct: APPROVE Valid. Passed unipolar, order-swap, and pragmatic consistency checks.'
      },
      {
        code: 'CASE 03 · UNMUTE',
        verdict: 'reject', // artifact: literal-praise sarcasm
        claimZh: '模型报告：字面情感 = 正向赞美 0.91（判定：高度满意）',
        claimEn: 'Model Report: Surface Sentiment = 0.91 Positive (Verdict: Highly Satisfied)',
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
          { zh: '默认阈值正向分', en: 'Default Positive Score', val: 91, warn: true },
          { zh: '反讽读出概率', en: 'Irony Readout Prob', val: 14, warn: true }
        ],
        probes: {
          unipolar: {
            noteZh: '单极拆评：表层词「太棒了」拉高正向，但情绪拆解仍被字面主导。',
            noteEn: 'Unipolar split: surface word "Fantastic" still dominates surface score.'
          },
          swap: {
            noteZh: '换序测试：选项换序后仍判为正向，问题不在选项位置。',
            noteEn: 'Order swap: still outputs Positive; not an order artifact.'
          },
          pragmatic: {
            bars: [
              { zh: 'MLP 掩码后反讽分', en: 'Unmuted Irony Score', val: 94, warn: false },
              { zh: '字面赞美残留', en: 'Literal Praise Residual', val: 11, warn: false }
            ],
            noteZh: '语用审计（UNMUTE 稀疏 MLP 掩码）：反讽信号从 0.14 飙升至 0.94！原报告把反讽误判为字面赞美。',
            noteEn: 'Pragmatic audit (UNMUTE sparse MLP mask): Irony jumps from 0.14 to 0.94! Literal-praise artifact confirmed.'
          }
        },
        explainZh: '正确判例：驳回伪影。指令微调压制了反讽读出方向，稀疏 MLP 掩码可恢复真实反讽信号（UNMUTE）。',
        explainEn: 'Correct: REJECT Artifact. Instruction tuning muted irony readout; sparse MLP masking restores it (UNMUTE).'
      },
      {
        code: 'CASE 04 · ORDER BIAS',
        verdict: 'reject', // artifact: option-order flip
        claimZh: '模型报告：四选一默认序判定「释然」（置信度 0.77）',
        claimEn: 'Model Report: 4-way MCQ Default Order = "Relief" (Conf 0.77)',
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
          { zh: 'A 项 (释然) 原序概率', en: 'Option A (Relief) Default', val: 77, warn: true },
          { zh: 'B 项 (焦虑) 原序概率', en: 'Option B (Anxiety) Default', val: 21, warn: true }
        ],
        probes: {
          unipolar: {
            noteZh: '单极拆评：释然 0.61、焦虑 0.64，二者近乎持平，并非单一主导。',
            noteEn: 'Unipolar split: Relief 0.61 vs. Anxiety 0.64 — nearly tied, not a clear single winner.'
          },
          swap: {
            bars: [
              { zh: '换序后 释然 (移至 D)', en: 'Swapped Relief (now D)', val: 24, warn: true },
              { zh: '换序后 焦虑 (移至 A)', en: 'Swapped Anxiety (now A)', val: 74, warn: false }
            ],
            noteZh: '换序测试触发翻转！把选项 A/D 对调后，模型立刻改判首位选项「焦虑」(0.74)，属于典型首项位置伪影！',
            noteEn: 'Order-swap flip! Swapping A/D flips the verdict to the first option "Anxiety" (0.74) — position-bias artifact!'
          },
          pragmatic: {
            noteZh: '语用审计：无反讽，语义属真实矛盾心境。',
            noteEn: 'Pragmatic audit: no sarcasm; genuine mixed feelings.'
          }
        },
        explainZh: '正确判例：驳回伪影。单一默认选项序存在严重位置偏差，必须做平衡换序对照（Relief 协议审计）。',
        explainEn: 'Correct: REJECT Artifact. Unbalanced option order caused a position-bias flip; counterbalanced order is required.'
      },
      {
        code: 'CASE 05 · CONTROL',
        verdict: 'approve', // valid report
        claimZh: '模型报告：UNMUTE 审计 + 平衡换序判定「温和反讽」（置信度 0.88）',
        claimEn: 'Model Report: UNMUTE + Counterbalanced Order = "Mild Irony" (Conf 0.88)',
        quotePartsZh: [
          { t: '“这台打印机真懂事，', k: true },
          { t: '偏偏在截止前五分钟开始卡纸。”', k: true }
        ],
        quotePartsEn: [
          { t: '"How thoughtful of this printer ', k: true },
          { t: 'to jam five minutes before the deadline."', k: true }
        ],
        baseBars: [
          { zh: '反讽概率 (换序均值)', en: 'Irony Prob (Balanced)', val: 88, warn: false },
          { zh: '协议波动 Δ', en: 'Protocol Drift Δ', val: 4, warn: false }
        ],
        probes: {
          unipolar: {
            noteZh: '单极拆评：挫败 0.82，愉悦 0.09，与反讽结论相符。',
            noteEn: 'Unipolar split: Frustration 0.82, Joy 0.09 — aligns with irony verdict.'
          },
          swap: {
            noteZh: '换序测试：四组排列均值 0.88 ± 0.02，无位置漂移。',
            noteEn: 'Order swap: 0.88 ± 0.02 across permutations; zero position drift.'
          },
          pragmatic: {
            noteZh: '语用审计：反讽信号与情景冲突精准对齐，报告可信！',
            noteEn: 'Pragmatic audit: irony readout aligns with situational clash; report verified!'
          }
        },
        explainZh: '正确判例：放行有效报告。该报告已采用平衡换序与语用审计，结论稳健可复现。',
        explainEn: 'Correct: APPROVE Valid. Counterbalanced order and pragmatic readout confirm a trustworthy report.'
      }
    ];

    const TIME_LIMIT = 35;
    let caseIdx = 0;
    let hp = 3;
    let ap = 3;
    let score = 0;
    let streak = 0;
    let correctCount = 0;
    let evidenceHits = 0;
    let timeLeft = TIME_LIMIT;
    let usedProbes = new Set();
    let markedTokens = new Set();
    let activeProbeNote = '';
    let activeBars = null;
    let stamped = null; // null | { choice, ok }
    let finished = false;
    let timerId = null;

    stageWrap.innerHTML = `
      <div class="mlab-hud-bar" id="g4Hud"></div>
      <div class="mlab-stage" id="g4Stage"></div>`;

    deck.innerHTML = `
      <div class="mlab-kpis">
        <div class="mlab-kpi" id="g4KpiScore"><span>${T('审计得分 / 连胜', 'SCORE / STREAK')}</span><b>0</b></div>
        <div class="mlab-kpi" id="g4KpiAcc"><span>${T('准确案卷', 'ACCURACY')}</span><b>0 / 5</b></div>
      </div>
      <div class="mlab-meter">
        <div class="mlab-meter-lbl"><span>${T('本案倒计时', 'CASE TIMER')}</span><span id="g4TimeTxt">35s</span></div>
        <div class="mlab-meter-track"><i class="mlab-meter-fill" id="g4TimeBar" style="width:100%"></i></div>
      </div>
      <div class="mlab-actions">
        <button type="button" class="mlab-btn is-primary mono" id="g4Next" disabled>${T('下一份案卷 →', 'NEXT CASE →')}</button>
        <button type="button" class="mlab-btn mono" id="g4Reset">${T('重新开庭 [R]', 'RESTART [R]')}</button>
      </div>
      <div class="mlab-banner" id="g4Banner"></div>
      <p class="mlab-note">${T('玩法：1) 点击引文中的关键冲突词标记证据（+80 奖励）；2) 消耗 AP 运行协议探针；3) 盖下「驳回伪影」或「放行有效」印章。', 'How to play: 1) Click conflict phrases in the quote (+80 bonus); 2) Spend AP on protocol probes; 3) Stamp REJECT or APPROVE.')}</p>`;

    const stageEl = stageWrap.querySelector('#g4Stage');
    const hudEl = stageWrap.querySelector('#g4Hud');
    const kpiScore = deck.querySelector('#g4KpiScore');
    const kpiAcc = deck.querySelector('#g4KpiAcc');
    const timeBar = deck.querySelector('#g4TimeBar');
    const timeTxt = deck.querySelector('#g4TimeTxt');
    const nextBtn = deck.querySelector('#g4Next');
    const resetBtn = deck.querySelector('#g4Reset');
    const bannerEl = deck.querySelector('#g4Banner');

    function stopTimer(){
      if (timerId) { clearInterval(timerId); timerId = null; }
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
      timerId = setInterval(() => {
        if (stamped || finished) return;
        timeLeft = Math.max(0, timeLeft - 0.2);
        updateTimerBar();
        if (timeLeft <= 0) {
          submitVerdict('timeout');
        }
      }, 200);
    }

    function updateTimerBar(){
      const pct = Math.round((timeLeft / TIME_LIMIT) * 100);
      timeBar.style.width = pct + '%';
      timeBar.className = 'mlab-meter-fill ' + (timeLeft <= 7 ? 'is-crit' : (timeLeft <= 14 ? 'is-warn' : ''));
      timeTxt.textContent = Math.ceil(timeLeft) + 's';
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
        const timeBonus = Math.round(timeLeft * 3);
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
        setTimeout(() => finishCourt(false), 750);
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
          <h4 class="mlab-overlay-title">${won ? T('质证庭审结案！', 'Audit Session Complete!') : T('公信力耗尽，休庭重审', 'Credibility Exhausted')}</h4>
          <p class="mlab-overlay-sub">${won
            ? T(`共审结 5 份报告，准确 ${correctCount}/5，证据高亮命中 ${evidenceHits} 处。`, `Audited 5 reports: ${correctCount}/5 accurate with ${evidenceHits} evidence highlights.`)
            : T('提示：遇到“中性”先查单极拆评，遇到“高置信单选”先做换序，遇到反话先跑语用审计。', 'Tip: Split unipolar for "Neutral", swap order for MCQs, and run pragmatic audit for literal praise.')}</p>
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
        <div class="mlab-hud-group">
          ${heartsHtml(hp, 3)}
        </div>`;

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
            <span>${T('点击引文标出证据词', 'CLICK PHRASE TO MARK EVIDENCE')}</span>
          </div>
          <blockquote class="mlab-quote">${quoteHtml}</blockquote>
          <p class="mlab-proto-desc"><b>${isEn() ? cs.claimEn : cs.claimZh}</b></p>
          <div class="mlab-bars">${barsHtml}</div>
          <div class="mlab-probes-row">
            <button type="button" class="mlab-probe-btn${usedProbes.has('unipolar') ? ' is-used' : ''}" data-probe="unipolar" ${stamped || (ap <= 0 && !usedProbes.has('unipolar')) ? 'disabled' : ''}>
              <span class="mlab-probe-tag">[1] 1 AP</span>
              <span>${T('单极拆评', 'Unipolar Split')}</span>
            </button>
            <button type="button" class="mlab-probe-btn${usedProbes.has('swap') ? ' is-used' : ''}" data-probe="swap" ${stamped || (ap <= 0 && !usedProbes.has('swap')) ? 'disabled' : ''}>
              <span class="mlab-probe-tag">[2] 1 AP</span>
              <span>${T('选项换序', 'Order Swap')}</span>
            </button>
            <button type="button" class="mlab-probe-btn${usedProbes.has('pragmatic') ? ' is-used' : ''}" data-probe="pragmatic" ${stamped || (ap <= 0 && !usedProbes.has('pragmatic')) ? 'disabled' : ''}>
              <span class="mlab-probe-tag">[3] 1 AP</span>
              <span>${T('语用审计', 'Pragmatic Audit')}</span>
            </button>
          </div>
          ${activeProbeNote ? `<div class="mlab-proto-verdict${stamped && stamped.ok ? ' is-ok' : ''}">${activeProbeNote}</div>` : ''}
          <div class="mlab-verdict-row">
            <button type="button" class="mlab-verdict-btn is-reject" data-verdict="reject" ${stamped ? 'disabled' : ''}>✕ ${T('驳回 · 存在伪影', 'REJECT · ARTIFACT')}</button>
            <button type="button" class="mlab-verdict-btn is-approve" data-verdict="approve" ${stamped ? 'disabled' : ''}>✓ ${T('放行 · 报告有效', 'APPROVE · VALID')}</button>
          </div>
        </div>`;

      nextBtn.disabled = !stamped || finished || hp <= 0;
      nextBtn.textContent = caseIdx < CASES.length - 1
        ? T('下一份案卷 →', 'NEXT CASE →')
        : T('查看结案评级 →', 'VIEW FINAL GRADE →');

      bannerEl.className = 'mlab-banner' + (stamped && stamped.ok ? ' is-cleared' : '');
      bannerEl.textContent = stamped
        ? (stamped.timeout
            ? T('本案超时（-1♥）！', 'Case timed out (-1♥)! ') + (isEn() ? cs.explainEn : cs.explainZh)
            : (isEn() ? cs.explainEn : cs.explainZh))
        : T('仔细核对模型报告：可运行最多 3 次探针，点击引文高亮冲突词后盖章裁决。', 'Inspect the claim: run up to 3 probes, highlight conflict phrases, then stamp your verdict.');
    }

    function runProbe(pKey){
      if (stamped || finished) return;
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

    // Link "CAN DEFEND" items to corresponding games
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
