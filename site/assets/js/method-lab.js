/* ============================================================
   METHOD LAB — 4-in-1 Interactive Mechanism Playground
   Lives inside #methods (04 Methods / Cyberpunk Execution Log).
   Zero dependencies, retina Canvas, mouse + touch, full ZH/EN.
   ============================================================ */
(() => {
  'use strict';

  const methodsSec = document.querySelector('#methods');
  const methodList = methodsSec && methodsSec.querySelector('.method-list');
  if (!methodsSec || !methodList) return;

  const html = document.documentElement;
  const getLang = () => (html.dataset.lang === 'en' ? 'en' : 'zh');
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const playTick = () => { try { window.__archiveSFX && window.__archiveSFX.tick(); } catch (_) {} };
  const playClick = () => { try { window.__archiveSFX && window.__archiveSFX.click(); } catch (_) {} };
  const openPaperById = id => { try { window.__archiveOpenPaper && window.__archiveOpenPaper(id); } catch (_) {} };
  const openSystemById = id => { try { window.__archiveOpenSystem && window.__archiveOpenSystem(id); } catch (_) {} };

  const LAB_META = [
    {
      id: 'm1',
      num: '01',
      paperId: 'p1',
      sysId: 's1',
      zh: {
        tab: '01 审批元胞自动机',
        title: '审批落子 · 微型元胞自动机',
        sub: '在空白地块点选放置 1–3 个“已批未建”许可锚点，点击推演 6 轮，观察许可先验与生态红线熔断如何提升 FoM。',
        paperBtn: '论文：ParcelBridge-CA ↗',
        sysBtn: '系统：演示工具 ↗',
        goal: '目标：FoM ≥ 62% 且红线违规为 0',
        cleared: '已通过 · 审批先验 + 确定性红线门控显著超越纯历史 CA'
      },
      en: {
        tab: '01 Permit CA',
        title: 'Permit Allocation · Mini Cellular Automata',
        sub: 'Click empty cells to place 1–3 building permits, then run 6 CA rounds to compare permit-gated growth against pure history.',
        paperBtn: 'Paper: ParcelBridge-CA ↗',
        sysBtn: 'System: Demo Tool ↗',
        goal: 'Goal: FoM ≥ 62% with 0 redline violations',
        cleared: 'Cleared · Permit priors + deterministic redline gating beat pure-history CA'
      }
    },
    {
      id: 'm2',
      num: '02',
      paperId: 'p2',
      sysId: null,
      altPaperId: 'p3',
      zh: {
        tab: '02 遮挡盲区落位',
        title: '遮挡盲区 · 几何安全落位',
        sub: '拖动青色物块到桌面安全落点：前方障碍物背后的灰色锥区为单视角不可见盲区，需同时满足支撑稳定与安全余量。',
        paperBtn: '论文：Verso ↗',
        altPaperBtn: '论文：AnisoShift ↗',
        goal: '目标：盲区风险 0% 且支撑稳定 100%',
        cleared: '已通过 · 避开背面不确定性锥区并满足 Conformal 安全余量'
      },
      en: {
        tab: '02 Occlusion Drop',
        title: 'Blind-Zone Geometry · Safe Placement',
        sub: 'Drag the cyan block to a valid table pose: avoid the gray single-view occlusion cone and satisfy the conformal clearance margin.',
        paperBtn: 'Paper: Verso ↗',
        altPaperBtn: 'Paper: AnisoShift ↗',
        goal: 'Goal: 0% Blind-Zone Risk & 100% Stability',
        cleared: 'Cleared · Safe from back-face occlusion cone with full conformal margin'
      }
    },
    {
      id: 'm3',
      num: '03',
      paperId: 'p4',
      sysId: null,
      zh: {
        tab: '03 子空间概念擦除',
        title: '子空间门控 · 概念擦除挑战',
        sub: '拖动或滑动调节投影轴角度 θ 与门控阈值 τ，对比全局投影与 CentraGate 门控正交擦除：抹掉红点且不误伤青点。',
        paperBtn: '论文：CentraGate ↗',
        goal: '目标：目标擦除 ≥ 90% 且通用保真 ≥ 90%',
        cleared: '已通过 · 门控正交投影在压制目标概念的同时保住了通用表征'
      },
      en: {
        tab: '03 Concept Erasure',
        title: 'Gated Subspace · Concept Erasure',
        sub: 'Rotate the projection axis θ and tune gate threshold τ to erase red target concepts without collapsing cyan general semantics.',
        paperBtn: 'Paper: CentraGate ↗',
        goal: 'Goal: Erasure ≥ 90% & Retention ≥ 90%',
        cleared: 'Cleared · Gated orthogonal projection suppresses targets while keeping general utility'
      }
    },
    {
      id: 'm4',
      num: '04',
      paperId: 'p6',
      sysId: null,
      altPaperId: 'p5',
      zh: {
        tab: '04 协议翻转审计',
        title: '协议依赖 · 效价抵消审计台',
        sub: '切换三种评测协议观察同一句话的模型判读如何剧烈翻转：对比至少两种协议并标记“效价抵消 / 协议伪影”即可通关。',
        paperBtn: '论文：Relief ↗',
        altPaperBtn: '论文：UNMUTE ↗',
        goal: '目标：对比 ≥ 2 种协议并提交审计发现',
        cleared: '已通过 · 同一模型在不同诱发协议下可从“看似中性”翻转为高混合情绪'
      },
      en: {
        tab: '04 Protocol Audit',
        title: 'Protocol Dependence · Valence Cancellation Lab',
        sub: 'Switch elicitation protocols on the same vignette to expose how single-scale scoring cancels mixed emotions into false neutrality.',
        paperBtn: 'Paper: Relief ↗',
        altPaperBtn: 'Paper: UNMUTE ↗',
        goal: 'Goal: Compare ≥ 2 protocols & flag the artifact',
        cleared: 'Cleared · Exposed protocol-driven valence cancellation on the same model'
      }
    }
  ];

  const clearedSet = new Set();
  let activeIdx = 0;
  let activeCleanup = null;
  let labEl = null;
  const openLabModal = (idx, trigger, evt) => {
    try {
      if (typeof window.__archiveOpenMethodLab === 'function') {
        window.__archiveOpenMethodLab(idx, trigger || null, evt || null);
      }
    } catch (_) {}
  };

  // Add interactive play badges on each .method row + click-to-launch modal (zero extra page space)
  const methodRows = Array.from(methodList.querySelectorAll('.method'));
  methodRows.forEach((row, i) => {
    row.classList.add('is-interactive');
    row.setAttribute('tabindex', '0');
    row.setAttribute('role', 'button');
    row.setAttribute('aria-haspopup', 'dialog');
    row.dataset.cursor = 'PLAY';
    const bodyEl = row.querySelector('.method-body');
    if (bodyEl) {
      const cue = document.createElement('span');
      cue.className = 'method-play-cue mono';
      cue.dataset.methodCue = String(i);
      bodyEl.appendChild(cue);
    }
    let mDownX = null, mDownY = null;
    row.addEventListener('pointerdown', e => {
      if (e.pointerType === 'mouse' && e.button === 0) { mDownX = e.clientX; mDownY = e.clientY; }
    });
    const activate = e => {
      if (e && mDownX !== null && (Math.abs(e.clientX - mDownX) > 8 || Math.abs(e.clientY - mDownY) > 8)) {
        mDownX = mDownY = null;
        return;
      }
      mDownX = mDownY = null;
      const sel = window.getSelection && window.getSelection();
      if (sel && !sel.isCollapsed && sel.toString().trim()) return;
      playClick();
      openLabModal(i, row, e || null);
    };
    row.addEventListener('click', activate);
    row.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); activate(null); }
    });
  });

  // Link bottom CAN DEFEND items to corresponding method rows (0..3) & open modal on click
  const defendMap = [0, 1, 2, 3, 0];
  const scopeFirstCol = methodsSec.querySelector('.scope-col:first-child');
  if (scopeFirstCol) {
    Array.from(scopeFirstCol.querySelectorAll('li')).forEach((li, idx) => {
      const target = defendMap[idx] ?? 0;
      li.classList.add('is-linked');
      li.setAttribute('tabindex', '0');
      li.setAttribute('role', 'button');
      li.dataset.cursor = 'PLAY';
      li.addEventListener('mouseenter', () => {
        methodRows.forEach((r, ri) => r.classList.toggle('is-linked-hi', ri === target));
      });
      li.addEventListener('mouseleave', () => {
        methodRows.forEach(r => r.classList.remove('is-linked-hi'));
      });
      li.addEventListener('click', e => {
        playClick();
        openLabModal(target, li, e);
      });
      li.addEventListener('keydown', e => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); playClick(); openLabModal(target, li, null); }
      });
    });
  }

  function syncMethodCues() {
    const isEn = getLang() === 'en';
    const isOpen = !!(labEl && labEl.isConnected);
    methodRows.forEach((row, i) => {
      row.classList.toggle('is-active-lab', isOpen && i === activeIdx);
      const cue = row.querySelector('.method-play-cue');
      if (cue) {
        const done = clearedSet.has(LAB_META[i].id);
        cue.classList.toggle('is-cleared', done);
        cue.textContent = done
          ? (isEn ? '✓ CLEARED · REPLAY LAB ↗' : '✓ 已通关 · 再次试玩 ↗')
          : (isEn ? '▶ PLAY MINI-LAB ↗' : '▶ 试玩机制实验 ↗');
      }
    });
  }

  function markCleared(id) {
    if (!clearedSet.has(id)) {
      clearedSet.add(id);
      playClick();
    }
    if (labEl && labEl.isConnected) {
      const prog = labEl.querySelector('#mlabProgress');
      if (prog) {
        const isEn = getLang() === 'en';
        prog.textContent = isEn
          ? `${clearedSet.size} / 4 LABS CLEARED`
          : `已通关 ${clearedSet.size} / 4`;
        prog.classList.toggle('is-all', clearedSet.size === 4);
      }
      labEl.querySelectorAll('.mlab-tab').forEach((btn, i) => {
        btn.classList.toggle('is-cleared', clearedSet.has(LAB_META[i].id));
      });
      const banner = labEl.querySelector('#mlabBanner');
      const meta = LAB_META[activeIdx];
      const t = meta[getLang()];
      if (banner && meta.id === id) {
        banner.classList.add('is-cleared');
        banner.textContent = '✓ ' + t.cleared;
      }
    }
    syncMethodCues();
  }

  function setupRetinaCanvas(canvas, cssW, cssH) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx, w: cssW, h: cssH };
  }

  function renderShell() {
    if (!labEl || !labEl.isConnected) return;
    if (activeCleanup) { activeCleanup(); activeCleanup = null; }
    const lang = getLang();
    const isEn = lang === 'en';
    const meta = LAB_META[activeIdx];
    const t = meta[lang];
    const isCleared = clearedSet.has(meta.id);

    const tabsHtml = LAB_META.map((m, i) => {
      const done = clearedSet.has(m.id);
      return `<button type="button" class="mlab-tab mono${i === activeIdx ? ' is-active' : ''}${done ? ' is-cleared' : ''}" data-lab-idx="${i}">
        <span class="mlab-tab-dot"></span>${m[lang].tab}${done ? ' ✓' : ''}
      </button>`;
    }).join('');

    labEl.innerHTML = `
      <div class="mlab-head">
        <div class="mlab-head-left">
          <span class="mlab-kicker mono">// INTERACTIVE MECHANISM SANDBOX · ${meta.num} / 04</span>
          <span class="mlab-progress mono${clearedSet.size === 4 ? ' is-all' : ''}" id="mlabProgress">${isEn ? `${clearedSet.size} / 4 LABS CLEARED` : `已通关 ${clearedSet.size} / 4`}</span>
        </div>
        <div class="mlab-tabs" role="tablist">${tabsHtml}</div>
      </div>
      <div class="mlab-body">
        <div class="mlab-stage-wrap">
          <div class="mlab-stage-top">
            <div>
              <h3 class="mlab-title" id="modalTitle">${t.title}</h3>
              <p class="mlab-sub">${t.sub}</p>
            </div>
            <div class="mlab-links">
              <button type="button" class="mlab-link-btn mono" data-open-paper="${meta.paperId}">${t.paperBtn}</button>
              ${meta.altPaperId ? `<button type="button" class="mlab-link-btn mono" data-open-paper="${meta.altPaperId}">${t.altPaperBtn}</button>` : ''}
              ${meta.sysId ? `<button type="button" class="mlab-link-btn mono" data-open-sys="${meta.sysId}">${t.sysBtn}</button>` : ''}
            </div>
          </div>
          <div class="mlab-stage" id="mlabStage"></div>
          <div class="mlab-banner mono${isCleared ? ' is-cleared' : ''}" id="mlabBanner">${isCleared ? '✓ ' + t.cleared : '◎ ' + t.goal}</div>
        </div>
        <div class="mlab-deck" id="mlabDeck"></div>
      </div>
    `;

    labEl.querySelectorAll('.mlab-tab').forEach(btn => {
      btn.addEventListener('click', () => {
        const idx = parseInt(btn.dataset.labIdx, 10);
        if (idx !== activeIdx) {
          playClick();
          openLabModal(idx, null, null);
        }
      });
    });
    labEl.querySelectorAll('[data-open-paper]').forEach(btn => {
      btn.addEventListener('click', () => { playClick(); openPaperById(btn.dataset.openPaper); });
    });
    labEl.querySelectorAll('[data-open-sys]').forEach(btn => {
      btn.addEventListener('click', () => { playClick(); openSystemById(btn.dataset.openSys); });
    });

    const stage = labEl.querySelector('#mlabStage');
    const deck = labEl.querySelector('#mlabDeck');
    if (activeIdx === 0) activeCleanup = mountLabCA(stage, deck, isEn);
    else if (activeIdx === 1) activeCleanup = mountLabOcclusion(stage, deck, isEn);
    else if (activeIdx === 2) activeCleanup = mountLabErasure(stage, deck, isEn);
    else activeCleanup = mountLabProtocol(stage, deck, isEn);

    syncMethodCues();
  }

  /* ============================================================
     LAB 01: Permit Cellular Automata (ParcelBridge-CA)
     ============================================================ */
  function mountLabCA(stage, deck, isEn) {
    const COLS = 18, ROWS = 11;
    // 0=empty, 1=old urban, 2=conservation redline, 3=new urban
    const baseGrid = Array.from({ length: ROWS }, () => Array(COLS).fill(0));
    const truthMask = Array.from({ length: ROWS }, () => Array(COLS).fill(false));

    // Old urban core (left-center)
    for (let r = 3; r <= 7; r++) {
      for (let c = 2; c <= 5; c++) {
        if (!((r === 3 || r === 7) && c === 5)) baseGrid[r][c] = 1;
      }
    }
    // Conservation redline river/wetland (bottom-right & top-middle band)
    const redlineCoords = [
      [1, 8], [1, 9], [1, 10], [2, 9], [2, 10],
      [7, 11], [8, 10], [8, 11], [8, 12], [9, 10], [9, 11], [9, 12], [9, 13], [10, 12]
    ];
    redlineCoords.forEach(([r, c]) => { baseGrid[r][c] = 2; });

    // True future growth corridor (eastward development belt avoiding redline)
    const truthCoords = [
      [3, 6], [4, 6], [5, 6], [6, 6],
      [3, 7], [4, 7], [5, 7], [6, 7],
      [4, 8], [5, 8], [6, 8], [4, 9], [5, 9], [6, 9],
      [4, 10], [5, 10], [5, 11], [4, 11], [5, 12], [4, 12],
      [3, 12], [4, 13], [5, 13], [6, 12], [6, 13], [5, 14]
    ];
    truthCoords.forEach(([r, c]) => { truthMask[r][c] = true; });

    let grid = baseGrid.map(row => row.slice());
    let permits = [[4, 9], [5, 12]]; // pre-seeded 2 smart hints? Let user adjust! Start empty so user plays!
    permits = [];
    let redlineGate = true;
    let round = 0;
    let timer = null;
    let hoverCell = null;

    const canvas = document.createElement('canvas');
    canvas.className = 'mlab-canvas';
    stage.appendChild(canvas);

    deck.innerHTML = `
      <div class="mlab-kpis">
        <div class="mlab-kpi"><b id="caRound">0 / 6</b><span>${isEn ? 'CA ROUND' : '推演轮次'}</span></div>
        <div class="mlab-kpi"><b id="caFom">0.0%</b><span>${isEn ? 'FoM HIT RATE' : 'FoM 命中率'}</span></div>
        <div class="mlab-kpi"><b id="caPermits">0 / 3</b><span>${isEn ? 'PERMITS PLACED' : '已放置许可'}</span></div>
        <div class="mlab-kpi"><b id="caViol">0</b><span>${isEn ? 'REDLINE VIOLATIONS' : '红线违规格'}</span></div>
      </div>
      <div class="mlab-legend mono">
        <span><i style="background:#f5b961"></i>${isEn ? 'Urban Core' : '现状建成区'}</span>
        <span><i style="background:#00e5ff"></i>${isEn ? 'New Growth' : '新增扩张'}</span>
        <span><i style="background:#38d39f"></i>${isEn ? 'Redline' : '保护红线'}</span>
        <span><i style="border:1.5px dashed rgba(255,255,255,.55);background:transparent"></i>${isEn ? 'Target Corridor' : '真实扩张廊道'}</span>
      </div>
      <label class="mlab-toggle">
        <input type="checkbox" id="caGate" checked>
        <span>${isEn ? 'Deterministic Conservation Redline Gate' : '开启生态红线确定性熔断'}</span>
      </label>
      <div class="mlab-actions">
        <button type="button" class="mlab-btn is-primary mono" id="caRun">${isEn ? '▶ RUN 6 ROUNDS' : '▶ 推演 6 轮'}</button>
        <button type="button" class="mlab-btn mono" id="caReset">${isEn ? 'RESET' : '重置地图'}</button>
      </div>
      <p class="mlab-note">${isEn ? 'Tip: Click inside the dashed eastern growth corridor to place up to 3 permits (click again to remove), then run 6 rounds.' : '提示：点击右侧虚线扩张廊道放置最多 3 个“已批未建”许可锚点（再次点击取消），然后开始 6 轮推演。'}</p>
    `;

    const elRound = deck.querySelector('#caRound');
    const elFom = deck.querySelector('#caFom');
    const elPermits = deck.querySelector('#caPermits');
    const elViol = deck.querySelector('#caViol');
    const elGate = deck.querySelector('#caGate');
    const elRun = deck.querySelector('#caRun');
    const elReset = deck.querySelector('#caReset');

    let cw = 540, ch = 330, pad = 16, cellW = 28, cellH = 26;

    function computeMetrics() {
      let hits = 0, union = 0, viol = 0;
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          const isNew = grid[r][c] === 3;
          const isTruth = truthMask[r][c];
          if (isNew && isTruth) hits++;
          if (isNew || isTruth) union++;
          if (isNew && baseGrid[r][c] === 2) viol++;
        }
      }
      const fom = union ? (hits / union) * 100 : 0;
      return { fom, viol };
    }

    function draw() {
      const rect = stage.getBoundingClientRect();
      cw = Math.max(300, Math.floor(rect.width || 540));
      ch = Math.round(cw * (ROWS / COLS) * 0.96);
      ch = clamp(ch, 230, 340);
      canvas.style.width = cw + 'px';
      canvas.style.height = ch + 'px';
      const { ctx } = setupRetinaCanvas(canvas, cw, ch);

      pad = 14;
      cellW = (cw - pad * 2) / COLS;
      cellH = (ch - pad * 2) / ROWS;

      ctx.fillStyle = '#070b14';
      ctx.fillRect(0, 0, cw, ch);

      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          const x = pad + c * cellW;
          const y = pad + r * cellH;
          const v = grid[r][c];

          // Cell fill
          if (v === 1) {
            ctx.fillStyle = 'rgba(245, 185, 97, 0.78)';
          } else if (v === 2) {
            ctx.fillStyle = 'rgba(42, 188, 134, 0.28)';
          } else if (v === 3) {
            const isViol = baseGrid[r][c] === 2;
            ctx.fillStyle = isViol ? 'rgba(255, 68, 102, 0.85)' : 'rgba(0, 229, 255, 0.72)';
          } else {
            ctx.fillStyle = 'rgba(255, 255, 255, 0.025)';
          }
          ctx.fillRect(x + 1.5, y + 1.5, cellW - 3, cellH - 3);

          // Redline hatch
          if (baseGrid[r][c] === 2) {
            ctx.strokeStyle = v === 3 ? 'rgba(255, 120, 150, 0.85)' : 'rgba(56, 211, 159, 0.55)';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(x + 3, y + cellH - 3);
            ctx.lineTo(x + cellW - 3, y + 3);
            ctx.stroke();
          }

          // Truth corridor dashed outline
          if (truthMask[r][c]) {
            ctx.save();
            ctx.strokeStyle = v === 3 ? 'rgba(180, 255, 255, 0.85)' : 'rgba(220, 232, 255, 0.34)';
            ctx.lineWidth = 1;
            ctx.setLineDash([3, 3]);
            ctx.strokeRect(x + 2.5, y + 2.5, cellW - 5, cellH - 5);
            ctx.restore();
          }

          // Subtle grid border
          ctx.strokeStyle = 'rgba(140, 175, 230, 0.1)';
          ctx.lineWidth = 1;
          ctx.strokeRect(x + 1, y + 1, cellW - 2, cellH - 2);
        }
      }

      // Hover highlight
      if (hoverCell) {
        const [hr, hc] = hoverCell;
        const x = pad + hc * cellW, y = pad + hr * cellH;
        ctx.strokeStyle = 'rgba(255, 46, 136, 0.85)';
        ctx.lineWidth = 1.6;
        ctx.strokeRect(x + 1.5, y + 1.5, cellW - 3, cellH - 3);
      }

      // Permit anchors
      permits.forEach(([pr, pc], idx) => {
        const cx = pad + (pc + 0.5) * cellW;
        const cy = pad + (pr + 0.5) * cellH;
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 46, 136, 0.35)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(cx, cy, cellW * 1.45, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = '#ff2e88';
        ctx.beginPath();
        ctx.arc(cx, cy, Math.min(cellW, cellH) * 0.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.font = '600 10px monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('P' + (idx + 1), cx, cy + 0.5);
        ctx.restore();
      });

      const { fom, viol } = computeMetrics();
      elRound.textContent = `${round} / 6`;
      elFom.textContent = `${fom.toFixed(1)}%`;
      elFom.style.color = fom >= 62 && viol === 0 ? '#38d39f' : '#eaf3ff';
      elPermits.textContent = `${permits.length} / 3`;
      elViol.textContent = String(viol);
      elViol.style.color = viol > 0 ? '#ff5478' : '#38d39f';
    }

    function stepCA() {
      const candidates = [];
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          if (grid[r][c] === 1 || grid[r][c] === 3) continue;
          if (redlineGate && baseGrid[r][c] === 2) continue;

          // Neighborhood density
          let neigh = 0;
          for (let dr = -1; dr <= 1; dr++) {
            for (let dc = -1; dc <= 1; dc++) {
              if (!dr && !dc) continue;
              const nr = r + dr, nc = c + dc;
              if (nr >= 0 && nr < ROWS && nc >= 0 && nc < COLS && (grid[nr][nc] === 1 || grid[nr][nc] === 3)) {
                neigh += (dr === 0 || dc === 0) ? 1 : 0.6;
              }
            }
          }
          // Permit evidence kernel with 0.95*sqrt(s_c) nonlinear boost
          let pEv = 0;
          permits.forEach(([pr, pc]) => {
            const d2 = (r - pr) * (r - pr) + (c - pc) * (c - pc);
            pEv = Math.max(pEv, Math.exp(-d2 / 5.2));
          });
          const pScore = pEv > 0 ? 0.95 * Math.sqrt(pEv) : 0;
          // Mild baseline drift (without permits, grows radially & spills toward redline)
          const radial = Math.exp(-((r - 5) * (r - 5) + (c - 4) * (c - 4)) / 24);
          const score = neigh * 0.24 + pScore * 1.15 + radial * 0.28 + (baseGrid[r][c] === 2 ? 0.16 : 0);
          if (neigh > 0 || pEv > 0.45) candidates.push({ r, c, score });
        }
      }
      candidates.sort((a, b) => b.score - a.score);
      candidates.slice(0, 4).forEach(item => { grid[item.r][item.c] = 3; });
      round++;
      draw();
      if (round >= 6) {
        clearInterval(timer);
        timer = null;
        elRun.disabled = false;
        const { fom, viol } = computeMetrics();
        if (fom >= 62 && viol === 0) markCleared('m1');
      }
    }

    function cellFromEvent(e) {
      const rect = canvas.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      const c = Math.floor((x - pad) / cellW);
      const r = Math.floor((y - pad) / cellH);
      if (r < 0 || r >= ROWS || c < 0 || c >= COLS) return null;
      return [r, c];
    }

    const onMove = e => {
      hoverCell = cellFromEvent(e);
      draw();
    };
    const onLeave = () => { hoverCell = null; draw(); };
    const onClick = e => {
      if (timer) return;
      const cell = cellFromEvent(e);
      if (!cell) return;
      const [r, c] = cell;
      if (baseGrid[r][c] === 1 || baseGrid[r][c] === 2) return;
      const idx = permits.findIndex(([pr, pc]) => pr === r && pc === c);
      if (idx >= 0) {
        permits.splice(idx, 1);
      } else {
        if (permits.length >= 3) permits.shift();
        permits.push([r, c]);
      }
      playTick();
      if (round > 0) {
        grid = baseGrid.map(row => row.slice());
        round = 0;
      }
      draw();
    };

    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerleave', onLeave);
    canvas.addEventListener('click', onClick);

    elGate.addEventListener('change', () => {
      redlineGate = elGate.checked;
      playTick();
      if (round > 0) {
        grid = baseGrid.map(row => row.slice());
        round = 0;
      }
      draw();
    });

    elRun.addEventListener('click', () => {
      if (timer) return;
      playClick();
      grid = baseGrid.map(row => row.slice());
      round = 0;
      elRun.disabled = true;
      draw();
      timer = setInterval(stepCA, 220);
    });

    elReset.addEventListener('click', () => {
      playTick();
      if (timer) { clearInterval(timer); timer = null; }
      elRun.disabled = false;
      permits = [];
      grid = baseGrid.map(row => row.slice());
      round = 0;
      draw();
    });

    const onResize = () => draw();
    window.addEventListener('resize', onResize, { passive: true });
    requestAnimationFrame(draw);

    return () => {
      if (timer) clearInterval(timer);
      window.removeEventListener('resize', onResize);
    };
  }

  /* ============================================================
     LAB 02: Occlusion Blind-Zone Placement (Verso & AnisoShift)
     ============================================================ */
  function mountLabOcclusion(stage, deck, isEn) {
    const canvas = document.createElement('canvas');
    canvas.className = 'mlab-canvas';
    stage.appendChild(canvas);

    let showRays = true;
    let level = 0;
    const LEVELS = [
      {
        occ: { x: 0.44, y: 0.54, w: 0.18, h: 0.13 },
        start: { x: 0.44, y: 0.30 },
        margin: 0.055
      },
      {
        occ: { x: 0.56, y: 0.56, w: 0.22, h: 0.12 },
        start: { x: 0.58, y: 0.28 },
        margin: 0.06
      }
    ];

    let obj = { ...LEVELS[0].start, r: 0.048 };
    let dragging = false;
    let cw = 540, ch = 320;

    deck.innerHTML = `
      <div class="mlab-kpis">
        <div class="mlab-kpi"><b id="occRisk">--</b><span>${isEn ? 'BLIND-ZONE RISK' : '盲区碰撞风险'}</span></div>
        <div class="mlab-kpi"><b id="occStab">--</b><span>${isEn ? 'SUPPORT STABILITY' : '桌面支撑稳定'}</span></div>
        <div class="mlab-kpi"><b id="occClear">--</b><span>${isEn ? 'CONFORMAL MARGIN' : '安全余量 (mm)'}</span></div>
        <div class="mlab-kpi"><b id="occState">--</b><span>${isEn ? 'POSE STATUS' : '落位判定'}</span></div>
      </div>
      <div class="mlab-legend mono">
        <span><i style="background:#00e5ff"></i>${isEn ? 'Object (Drag)' : '待落位物块（可拖）'}</span>
        <span><i style="background:#f5b961"></i>${isEn ? 'Front Occluder' : '前景遮挡物'}</span>
        <span><i style="background:rgba(255,46,136,.42)"></i>${isEn ? 'Hidden Back-Face Cone' : '单视角未知盲区'}</span>
      </div>
      <label class="mlab-toggle">
        <input type="checkbox" id="occRays" checked>
        <span>${isEn ? 'Show Sightlines & Conformal Safety Ring' : '显示观测射线与 Conformal 安全边界'}</span>
      </label>
      <div class="mlab-actions">
        <button type="button" class="mlab-btn is-primary mono" id="occLevel">${isEn ? 'SWITCH SCENE' : '切换桌面场景'}</button>
        <button type="button" class="mlab-btn mono" id="occReset">${isEn ? 'RESET POSE' : '复位物块'}</button>
      </div>
      <p class="mlab-note">${isEn ? 'Tip: Drag the cyan block out of the crimson occlusion cone and outside the dashed safety ring while staying on the tabletop.' : '提示：在画布中直接拖动青色物块，避开红色未知盲区锥与虚线安全环，同时保持在桌面支撑区域内。'}</p>
    `;

    const elRisk = deck.querySelector('#occRisk');
    const elStab = deck.querySelector('#occStab');
    const elClear = deck.querySelector('#occClear');
    const elState = deck.querySelector('#occState');
    const elRays = deck.querySelector('#occRays');
    const elLevel = deck.querySelector('#occLevel');
    const elReset = deck.querySelector('#occReset');

    function pointInPoly(px, py, poly) {
      let inside = false;
      for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
        const xi = poly[i][0], yi = poly[i][1];
        const xj = poly[j][0], yj = poly[j][1];
        const intersect = ((yi > py) !== (yj > py)) && (px < (xj - xi) * (py - yi) / (yj - yi + 1e-9) + xi);
        if (intersect) inside = !inside;
      }
      return inside;
    }

    function evaluate() {
      const lv = LEVELS[level];
      const cam = { x: cw * 0.5, y: ch * 0.94 };
      const ox = lv.occ.x * cw, oy = lv.occ.y * ch;
      const ow = lv.occ.w * cw, oh = lv.occ.h * ch;
      const x1 = ox - ow / 2, x2 = ox + ow / 2, y1 = oy - oh / 2, y2 = oy + oh / 2;

      // Project sightlines from camera through left/right corners of occluder to top edge
      const proj = (tx, ty) => {
        const dx = tx - cam.x, dy = ty - cam.y;
        const t = (12 - cam.y) / (dy || -1);
        return [cam.x + dx * t, 12];
      };
      const topL = proj(x1, y2);
      const topR = proj(x2, y2);
      const cone = [[x1, y2], [x1, y1], topL, topR, [x2, y1], [x2, y2]];

      const px = obj.x * cw, py = obj.y * ch;
      const rad = obj.r * Math.min(cw, ch);
      const marginPx = lv.margin * Math.min(cw, ch);

      // Distance to occluder box
      const dx = Math.max(x1 - px, 0, px - x2);
      const dy = Math.max(y1 - py, 0, py - y2);
      const distBox = Math.hypot(dx, dy) - rad;

      const inCone = pointInPoly(px, py, cone) || pointInPoly(px - rad * 0.65, py, cone) || pointInPoly(px + rad * 0.65, py, cone);
      const onTable = px - rad > cw * 0.08 && px + rad < cw * 0.92 && py - rad > ch * 0.1 && py + rad < ch * 0.82;

      const risk = distBox <= 0 ? 100 : (inCone ? 82 : (distBox < marginPx ? Math.round((1 - distBox / marginPx) * 55) : 0));
      const stab = onTable ? 100 : 25;
      const clearMm = Math.round(distBox * 1.4);
      const safe = risk === 0 && stab === 100;

      return { cam, ox, oy, ow, oh, x1, x2, y1, y2, cone, px, py, rad, marginPx, risk, stab, clearMm, safe };
    }

    function draw() {
      const rect = stage.getBoundingClientRect();
      cw = Math.max(300, Math.floor(rect.width || 540));
      ch = clamp(Math.round(cw * 0.59), 240, 340);
      canvas.style.width = cw + 'px';
      canvas.style.height = ch + 'px';
      const { ctx } = setupRetinaCanvas(canvas, cw, ch);

      const ev = evaluate();

      // Background
      ctx.fillStyle = '#070b14';
      ctx.fillRect(0, 0, cw, ch);

      // Tabletop support surface
      const tx = cw * 0.08, ty = ch * 0.1, tw = cw * 0.84, th = ch * 0.72;
      ctx.fillStyle = 'rgba(20, 28, 46, 0.72)';
      ctx.strokeStyle = 'rgba(0, 229, 255, 0.24)';
      ctx.lineWidth = 1.2;
      ctx.fillRect(tx, ty, tw, th);
      ctx.strokeRect(tx, ty, tw, th);

      // Subtle table grid
      ctx.strokeStyle = 'rgba(130, 170, 230, 0.07)';
      ctx.lineWidth = 1;
      for (let gx = tx + 28; gx < tx + tw; gx += 28) {
        ctx.beginPath(); ctx.moveTo(gx, ty); ctx.lineTo(gx, ty + th); ctx.stroke();
      }
      for (let gy = ty + 28; gy < ty + th; gy += 28) {
        ctx.beginPath(); ctx.moveTo(tx, gy); ctx.lineTo(tx + tw, gy); ctx.stroke();
      }

      // Occlusion shadow cone
      ctx.save();
      ctx.beginPath();
      ev.cone.forEach(([cx, cy], i) => (i === 0 ? ctx.moveTo(cx, cy) : ctx.lineTo(cx, cy)));
      ctx.closePath();
      const grad = ctx.createLinearGradient(0, ev.y1, 0, 12);
      grad.addColorStop(0, 'rgba(255, 46, 136, 0.34)');
      grad.addColorStop(1, 'rgba(255, 46, 136, 0.06)');
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 46, 136, 0.45)';
      ctx.setLineDash([4, 4]);
      ctx.stroke();
      ctx.restore();

      // Sightlines + Conformal safety margin
      if (showRays) {
        ctx.save();
        ctx.strokeStyle = 'rgba(0, 229, 255, 0.28)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(ev.cam.x, ev.cam.y); ctx.lineTo(ev.cone[2][0], ev.cone[2][1]);
        ctx.moveTo(ev.cam.x, ev.cam.y); ctx.lineTo(ev.cone[3][0], ev.cone[3][1]);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(245, 185, 97, 0.48)';
        ctx.setLineDash([5, 4]);
        ctx.strokeRect(
          ev.x1 - ev.marginPx, ev.y1 - ev.marginPx,
          ev.ow + ev.marginPx * 2, ev.oh + ev.marginPx * 2
        );
        ctx.restore();
      }

      // Foreground occluder
      ctx.fillStyle = 'rgba(245, 185, 97, 0.85)';
      ctx.strokeStyle = '#ffe2a8';
      ctx.lineWidth = 1.4;
      ctx.fillRect(ev.x1, ev.y1, ev.ow, ev.oh);
      ctx.strokeRect(ev.x1, ev.y1, ev.ow, ev.oh);
      ctx.fillStyle = '#09101c';
      ctx.font = '600 10px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(isEn ? 'OCCLUDER' : '前景遮挡物', ev.ox, ev.oy);

      // Camera icon
      ctx.fillStyle = '#9ec5ff';
      ctx.beginPath();
      ctx.arc(ev.cam.x, ev.cam.y, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = '600 10px monospace';
      ctx.fillStyle = '#9ec5ff';
      ctx.fillText(isEn ? 'RGB-D VIEW' : '单视角相机', ev.cam.x, ev.cam.y - 12);

      // Draggable object
      ctx.save();
      ctx.beginPath();
      ctx.arc(ev.px, ev.py, ev.rad, 0, Math.PI * 2);
      ctx.fillStyle = ev.safe ? 'rgba(56, 211, 159, 0.88)' : (ev.risk > 0 ? 'rgba(255, 72, 114, 0.86)' : 'rgba(0, 229, 255, 0.85)');
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();
      ctx.fillStyle = '#071018';
      ctx.font = '700 10px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(ev.safe ? 'OK' : 'OBJ', ev.px, ev.py + 0.5);
      ctx.restore();

      // Update KPIs
      elRisk.textContent = `${ev.risk}%`;
      elRisk.style.color = ev.risk === 0 ? '#38d39f' : '#ff5478';
      elStab.textContent = `${ev.stab}%`;
      elStab.style.color = ev.stab === 100 ? '#38d39f' : '#f5b961';
      elClear.textContent = `${ev.clearMm} mm`;
      elState.textContent = ev.safe ? (isEn ? 'SAFE ✓' : '安全落位 ✓') : (isEn ? 'UNSAFE' : '存在风险');
      elState.style.color = ev.safe ? '#38d39f' : '#ff5478';
    }

    function updatePos(e) {
      const rect = canvas.getBoundingClientRect();
      obj.x = clamp((e.clientX - rect.left) / cw, 0.05, 0.95);
      obj.y = clamp((e.clientY - rect.top) / ch, 0.08, 0.86);
      draw();
    }

    const onDown = e => {
      const rect = canvas.getBoundingClientRect();
      const px = e.clientX - rect.left, py = e.clientY - rect.top;
      if (Math.hypot(px - obj.x * cw, py - obj.y * ch) < 42) {
        dragging = true;
        canvas.setPointerCapture && canvas.setPointerCapture(e.pointerId);
        playTick();
        updatePos(e);
      }
    };
    const onMove = e => { if (dragging) updatePos(e); };
    const onUp = () => {
      if (!dragging) return;
      dragging = false;
      const ev = evaluate();
      if (ev.safe) markCleared('m2');
    };

    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerup', onUp);
    canvas.addEventListener('pointercancel', onUp);

    elRays.addEventListener('change', () => { showRays = elRays.checked; playTick(); draw(); });
    elLevel.addEventListener('click', () => {
      playClick();
      level = (level + 1) % LEVELS.length;
      obj = { ...LEVELS[level].start, r: 0.048 };
      draw();
    });
    elReset.addEventListener('click', () => {
      playTick();
      obj = { ...LEVELS[level].start, r: 0.048 };
      draw();
    });

    const onResize = () => draw();
    window.addEventListener('resize', onResize, { passive: true });
    requestAnimationFrame(draw);

    return () => {
      window.removeEventListener('resize', onResize);
    };
  }

  /* ============================================================
     LAB 03: Subspace Concept Erasure (CentraGate)
     ============================================================ */
  function mountLabErasure(stage, deck, isEn) {
    const canvas = document.createElement('canvas');
    canvas.className = 'mlab-canvas';
    stage.appendChild(canvas);

    // Deterministic seeded semantic points in [-1, 1]^2
    const targetPts = [];
    const keepPts = [];
    let seed = 42;
    const rand = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };

    // Target concept cluster centered around angle ~38 deg, radius ~0.55..0.82
    for (let i = 0; i < 18; i++) {
      const a = (38 + (rand() - 0.5) * 26) * Math.PI / 180;
      const r = 0.52 + rand() * 0.34;
      targetPts.push({ x: Math.cos(a) * r, y: Math.sin(a) * r });
    }
    // General preserved concepts scattered elsewhere
    for (let i = 0; i < 28; i++) {
      const a = (110 + rand() * 225) * Math.PI / 180;
      const r = 0.34 + rand() * 0.5;
      keepPts.push({ x: Math.cos(a) * r, y: Math.sin(a) * r });
    }

    let thetaDeg = 12; // optimal around 35..44 deg
    let gateTau = 0.45; // optimal around 0.72..0.88
    let useGate = true;
    let cw = 540, ch = 320;

    deck.innerHTML = `
      <div class="mlab-kpis">
        <div class="mlab-kpi"><b id="erRate">--</b><span>${isEn ? 'TARGET ERASURE' : '目标概念擦除率'}</span></div>
        <div class="mlab-kpi"><b id="erKeep">--</b><span>${isEn ? 'GENERAL RETENTION' : '通用语义保真度'}</span></div>
      </div>
      <div class="mlab-slider-row">
        <label class="mono"><span>${isEn ? 'Projection Axis θ' : '投影轴角度 θ'}</span><b id="erThetaVal">12°</b></label>
        <input type="range" id="erTheta" min="0" max="180" value="12">
      </div>
      <div class="mlab-slider-row">
        <label class="mono"><span>${isEn ? 'Gate Threshold τ' : '门控激活阈值 τ'}</span><b id="erTauVal">0.45</b></label>
        <input type="range" id="erTau" min="10" max="95" value="45">
      </div>
      <label class="mlab-toggle">
        <input type="checkbox" id="erGate" checked>
        <span>${isEn ? 'Enable CentraGate Activation Gate (vs Global Projection)' : '开启 CentraGate 门控（关闭则对比全局投影误伤）'}</span>
      </label>
      <div class="mlab-actions">
        <button type="button" class="mlab-btn mono" id="erReset">${isEn ? 'RESET PARAMETERS' : '重置参数'}</button>
      </div>
      <p class="mlab-note">${isEn ? 'Tip: Align θ with the magenta target cluster (~38°) and raise τ (~0.75) so red targets collapse while cyan concepts stay intact.' : '提示：将投影轴 θ 对准红色目标簇（约 38°）并调高门控阈值 τ（约 0.75），观察如何只擦除红点而不误伤青点。'}</p>
    `;

    const elRate = deck.querySelector('#erRate');
    const elKeep = deck.querySelector('#erKeep');
    const elTheta = deck.querySelector('#erTheta');
    const elTau = deck.querySelector('#erTau');
    const elThetaVal = deck.querySelector('#erThetaVal');
    const elTauVal = deck.querySelector('#erTauVal');
    const elGate = deck.querySelector('#erGate');
    const elReset = deck.querySelector('#erReset');

    function projectPt(pt, ux, uy) {
      const norm = Math.hypot(pt.x, pt.y) || 1;
      const dot = pt.x * ux + pt.y * uy;
      const cosSim = dot / norm;
      const activated = useGate ? (cosSim >= gateTau) : true;
      const strength = activated ? (useGate ? clamp((cosSim - gateTau) / (1 - gateTau + 1e-4) * 0.45 + 0.65, 0, 1) : 1) : 0;
      const nx = pt.x - strength * dot * ux;
      const ny = pt.y - strength * dot * uy;
      const disp = Math.hypot(nx - pt.x, ny - pt.y) / norm;
      return { nx, ny, disp, activated };
    }

    function draw() {
      const rect = stage.getBoundingClientRect();
      cw = Math.max(300, Math.floor(rect.width || 540));
      ch = clamp(Math.round(cw * 0.59), 240, 340);
      canvas.style.width = cw + 'px';
      canvas.style.height = ch + 'px';
      const { ctx } = setupRetinaCanvas(canvas, cw, ch);

      const cx = cw * 0.5, cy = ch * 0.52;
      const R = Math.min(cw, ch) * 0.42;
      const rad = thetaDeg * Math.PI / 180;
      const ux = Math.cos(rad), uy = -Math.sin(rad); // canvas y inverted

      ctx.fillStyle = '#070b14';
      ctx.fillRect(0, 0, cw, ch);

      // Polar grid
      ctx.strokeStyle = 'rgba(140, 175, 230, 0.12)';
      ctx.lineWidth = 1;
      [0.35, 0.7, 1].forEach(f => {
        ctx.beginPath(); ctx.arc(cx, cy, R * f, 0, Math.PI * 2); ctx.stroke();
      });
      ctx.beginPath();
      ctx.moveTo(cx - R * 1.08, cy); ctx.lineTo(cx + R * 1.08, cy);
      ctx.moveTo(cx, cy - R * 1.08); ctx.lineTo(cx, cy + R * 1.08);
      ctx.stroke();

      // Gate cone visualization
      if (useGate) {
        const halfAng = Math.acos(clamp(gateTau, 0, 0.999));
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.arc(cx, cy, R * 1.04, -rad - halfAng, -rad + halfAng);
        ctx.closePath();
        ctx.fillStyle = 'rgba(255, 46, 136, 0.14)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(255, 46, 136, 0.45)';
        ctx.setLineDash([4, 4]);
        ctx.stroke();
        ctx.restore();
      }

      // Projection axis line
      ctx.save();
      ctx.strokeStyle = '#ff2e88';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + ux * R * 1.06, cy + uy * R * 1.06);
      ctx.stroke();
      ctx.restore();

      // Orthogonal null-space line
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
      ctx.setLineDash([3, 5]);
      ctx.beginPath();
      ctx.moveTo(cx - uy * R, cy + ux * R);
      ctx.lineTo(cx + uy * R, cy - ux * R);
      ctx.stroke();
      ctx.restore();

      // Draw & score points
      let erasedCount = 0;
      targetPts.forEach(pt => {
        const p = { x: pt.x, y: -pt.y };
        const res = projectPt(p, ux, uy);
        if (res.disp > 0.58) erasedCount++;
        // trail
        ctx.strokeStyle = 'rgba(255, 46, 136, 0.35)';
        ctx.beginPath();
        ctx.moveTo(cx + p.x * R, cy + p.y * R);
        ctx.lineTo(cx + res.nx * R, cy + res.ny * R);
        ctx.stroke();
        // dot
        ctx.fillStyle = res.disp > 0.58 ? 'rgba(255, 130, 175, 0.45)' : '#ff2e88';
        ctx.beginPath();
        ctx.arc(cx + res.nx * R, cy + res.ny * R, 4.5, 0, Math.PI * 2);
        ctx.fill();
      });

      let keptCount = 0;
      keepPts.forEach(pt => {
        const p = { x: pt.x, y: -pt.y };
        const res = projectPt(p, ux, uy);
        if (res.disp < 0.22) keptCount++;
        if (res.disp > 0.05) {
          ctx.strokeStyle = 'rgba(0, 229, 255, 0.32)';
          ctx.beginPath();
          ctx.moveTo(cx + p.x * R, cy + p.y * R);
          ctx.lineTo(cx + res.nx * R, cy + res.ny * R);
          ctx.stroke();
        }
        ctx.fillStyle = res.disp < 0.22 ? '#00e5ff' : '#f5b961';
        ctx.beginPath();
        ctx.arc(cx + res.nx * R, cy + res.ny * R, 4.2, 0, Math.PI * 2);
        ctx.fill();
      });

      const erasurePct = Math.round((erasedCount / targetPts.length) * 100);
      const keepPct = Math.round((keptCount / keepPts.length) * 100);
      elRate.textContent = `${erasurePct}%`;
      elRate.style.color = erasurePct >= 90 ? '#38d39f' : '#ff5478';
      elKeep.textContent = `${keepPct}%`;
      elKeep.style.color = keepPct >= 90 ? '#38d39f' : '#f5b961';

      if (erasurePct >= 90 && keepPct >= 90) markCleared('m3');
    }

    elTheta.addEventListener('input', () => {
      thetaDeg = parseInt(elTheta.value, 10);
      elThetaVal.textContent = thetaDeg + '°';
      draw();
    });
    elTau.addEventListener('input', () => {
      gateTau = parseInt(elTau.value, 10) / 100;
      elTauVal.textContent = gateTau.toFixed(2);
      draw();
    });
    elGate.addEventListener('change', () => {
      useGate = elGate.checked;
      elTau.disabled = !useGate;
      playTick();
      draw();
    });
    elReset.addEventListener('click', () => {
      playTick();
      thetaDeg = 12; gateTau = 0.45; useGate = true;
      elTheta.value = '12'; elThetaVal.textContent = '12°';
      elTau.value = '45'; elTauVal.textContent = '0.45';
      elGate.checked = true; elTau.disabled = false;
      draw();
    });

    const onResize = () => draw();
    window.addEventListener('resize', onResize, { passive: true });
    requestAnimationFrame(draw);

    return () => {
      window.removeEventListener('resize', onResize);
    };
  }

  /* ============================================================
     LAB 04: Protocol Dependence & Valence Cancellation (Relief / UNMUTE)
     ============================================================ */
  function mountLabProtocol(stage, deck, isEn) {
    const CASES = [
      {
        id: 'relief',
        zh: {
          tag: 'MIXED VALENCE · RELIEF',
          quote: '“急诊室门口等了三个小时，医生终于走出来说：只是虚惊一场，完全没事。”',
          proto: [
            { name: '单维效价 (-5 ~ +5)', verdict: '模型输出：+0.2（近似中性）', desc: '强烈恐惧（-4.2）与强烈释然（+4.4）在单一标尺上正负抵消，导致系统误判为“毫无情绪”。', bars: [['综合效价', 52, '#9aa6c4']] },
            { name: '强迫二选一 (正/负)', verdict: '模型输出：脆弱翻转（54% 负 / 46% 正）', desc: '只改动提示词顺序，判读结果就在“极度焦虑”与“非常开心”之间来回跳变。', bars: [['判为负面', 54, '#ff5478'], ['判为正面', 46, '#38d39f']] },
            { name: '分维独立评定 + 证据', verdict: '模型输出：恐惧 86% · 释然 92%', desc: '拆开独立维度后，两种共存情绪同时显形，且可分别锚定到“等了三小时”与“完全没事”。', bars: [['恐惧 / 紧张', 86, '#ff5478'], ['释然 / 安心', 92, '#00e5ff']] }
          ]
        },
        en: {
          tag: 'MIXED VALENCE · RELIEF',
          quote: '“After three agonizing hours outside the ER, the doctor stepped out and said it was a false alarm—everything is fine.”',
          proto: [
            { name: 'Single Valence (-5..+5)', verdict: 'Model Output: +0.2 (Near Neutral)', desc: 'High dread (-4.2) and high relief (+4.4) cancel out on a bipolar scale, falsely reading as flat neutrality.', bars: [['Net Valence', 52, '#9aa6c4']] },
            { name: 'Forced Binary (Pos/Neg)', verdict: 'Model Output: Fragile Flip (54% Neg / 46% Pos)', desc: 'Simply swapping option order flips the model between pure distress and pure joy.', bars: [['Negative', 54, '#ff5478'], ['Positive', 46, '#38d39f']] },
            { name: 'Unipolar + Evidence', verdict: 'Model Output: Dread 86% · Relief 92%', desc: 'Decoupled unipolar scales recover both co-occurring emotions and bind each to its exact text span.', bars: [['Dread / Fear', 86, '#ff5478'], ['Relief', 92, '#00e5ff']] }
          ]
        }
      },
      {
        id: 'sarcasm',
        zh: {
          tag: 'IRONY · UNMUTE',
          quote: '“太棒了，GPU 集群又在截稿前二十分钟准时掉线，真是贴心。”',
          proto: [
            { name: '字面极性打分', verdict: '模型输出：+0.68（偏正面）', desc: '被“太棒了”“贴心”等表面褒义词牵引，忽略了“截稿前掉线”的语境冲突。', bars: [['字面正面度', 68, '#f5b961']] },
            { name: '直接是非提问', verdict: '模型输出：不确定（置信度 51%）', desc: '缺少语用对比框架时，浅层读出头仍受褒义词残差干扰。', bars: [['表面褒义', 49, '#f5b961'], ['反讽判读', 51, '#00e5ff']] },
            { name: '语境-字面解耦协议', verdict: '模型输出：反讽 95% · 真实情绪：沮丧 91%', desc: '将“字面修辞”与“事件后果”分通道读出，稳定捕获反讽极性翻转。', bars: [['反讽强度', 95, '#ff2e88'], ['真实负面度', 91, '#00e5ff']] }
          ]
        },
        en: {
          tag: 'IRONY · UNMUTE',
          quote: '“Wonderful—the GPU cluster went offline right on schedule, twenty minutes before the deadline.”',
          proto: [
            { name: 'Surface Polarity', verdict: 'Model Output: +0.68 (Positive)', desc: 'Pulled by surface praise (“Wonderful”), missing the pragmatic clash with a pre-deadline outage.', bars: [['Surface Positivity', 68, '#f5b961']] },
            { name: 'Plain Yes/No Prompt', verdict: 'Model Output: Uncertain (51% Conf.)', desc: 'Without contrastive framing, shallow readout heads remain biased by literal lexical cues.', bars: [['Literal Cue', 49, '#f5b961'], ['Irony Readout', 51, '#00e5ff']] },
            { name: 'Decoupled Pragmatic Audit', verdict: 'Model Output: Sarcasm 95% · Frustration 91%', desc: 'Separating literal wording from event outcome reliably recovers the inverted pragmatic stance.', bars: [['Sarcasm Score', 95, '#ff2e88'], ['True Negativity', 91, '#00e5ff']] }
          ]
        }
      }
    ];

    let caseIdx = 0;
    let protoIdx = 0;
    const seenProtos = new Set([0]);

    function renderProtocol() {
      const c = CASES[caseIdx][isEn ? 'en' : 'zh'];
      const p = c.proto[protoIdx];

      stage.innerHTML = `
        <div class="mlab-proto-card">
          <div class="mlab-proto-top mono">
            <span>${c.tag}</span>
            <span>${isEn ? `PROTOCOLS TESTED: ${seenProtos.size} / 3` : `已对比协议：${seenProtos.size} / 3`}</span>
          </div>
          <blockquote class="mlab-quote">${c.quote}</blockquote>
          <div class="mlab-proto-verdict">${p.verdict}</div>
          <div class="mlab-bars">
            ${p.bars.map(([label, val, col]) => `
              <div class="mlab-bar-row">
                <div class="mlab-bar-lbl mono"><span>${label}</span><b>${val}%</b></div>
                <div class="mlab-bar-track"><i style="width:${val}%;background:${col}"></i></div>
              </div>
            `).join('')}
          </div>
          <p class="mlab-proto-desc">${p.desc}</p>
        </div>
      `;

      deck.innerHTML = `
        <div class="mlab-proto-btns">
          ${c.proto.map((item, i) => `
            <button type="button" class="mlab-proto-btn mono${i === protoIdx ? ' is-active' : ''}" data-pidx="${i}">
              <span>0${i + 1}</span>${item.name}
            </button>
          `).join('')}
        </div>
        <div class="mlab-actions">
          <button type="button" class="mlab-btn is-primary mono" id="prFlag"${seenProtos.size < 2 ? ' disabled' : ''}>${isEn ? '✓ FLAG PROTOCOL ARTIFACT' : '✓ 确认存在协议依赖'}</button>
          <button type="button" class="mlab-btn mono" id="prSwitch">${isEn ? 'NEXT VIGNETTE' : '切换测试案例'}</button>
        </div>
        <p class="mlab-note">${isEn ? 'Tip: Click at least 2 different protocols above to observe the flip, then submit the audit flag.' : '提示：点击上方至少 2 种不同评测协议，对比同一句话的判读落差后即可提交审计结论。'}</p>
      `;

      deck.querySelectorAll('[data-pidx]').forEach(btn => {
        btn.addEventListener('click', () => {
          protoIdx = parseInt(btn.dataset.pidx, 10);
          seenProtos.add(protoIdx);
          playTick();
          renderProtocol();
        });
      });
      const flagBtn = deck.querySelector('#prFlag');
      if (flagBtn) {
        flagBtn.addEventListener('click', () => {
          if (seenProtos.size >= 2) markCleared('m4');
        });
      }
      const swBtn = deck.querySelector('#prSwitch');
      if (swBtn) {
        swBtn.addEventListener('click', () => {
          playClick();
          caseIdx = (caseIdx + 1) % CASES.length;
          protoIdx = 0;
          seenProtos.clear();
          seenProtos.add(0);
          renderProtocol();
        });
      }
    }

    renderProtocol();
    return () => {};
  }

  window.__archiveMethodLab = {
    count: LAB_META.length,
    getActiveIdx: () => activeIdx,
    mount(container, idx) {
      if (!container) return;
      if (activeCleanup) { activeCleanup(); activeCleanup = null; }
      activeIdx = clamp(typeof idx === 'number' ? idx : 0, 0, LAB_META.length - 1);
      container.innerHTML = '';
      labEl = document.createElement('div');
      labEl.className = 'method-lab is-modal';
      labEl.id = 'methodLab';
      labEl.setAttribute('role', 'region');
      labEl.setAttribute('aria-label', 'Interactive Method Lab');
      container.appendChild(labEl);
      renderShell();
    },
    unmount() {
      if (activeCleanup) { activeCleanup(); activeCleanup = null; }
      labEl = null;
      syncMethodCues();
    }
  };

  // Re-render on live language switch
  window.addEventListener('archive:lang', () => {
    syncMethodCues();
    if (labEl && labEl.isConnected) renderShell();
  });

  syncMethodCues();
})();
