/* ============================================================
   INDEX / Research Archive
   Zero-dependency motion engine: loader, custom cursor, canvas
   parcel field, pinned horizontal research pan, counters,
   scramble labels, magnetic elements, tilt cards, paper dialog.
   ============================================================ */
(() => {
  'use strict';

  const html = document.documentElement;
  const body = document.body;
  let lang = html.dataset.lang === 'en' ? 'en' : 'zh';
  const qs = (s, c = document) => c.querySelector(s);
  const qsa = (s, c = document) => Array.from(c.querySelectorAll(s));
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const easeOutExpo = t => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t));
  const easeOutCubic = t => 1 - Math.pow(1 - t, 3);

  const reduceMQ = window.matchMedia('(prefers-reduced-motion: reduce)');
  let motionOn = true;
  try {
    const saved = localStorage.getItem('archive-motion');
    if (saved === 'off') motionOn = false;
    else if (saved === 'on') motionOn = true;
    else motionOn = !reduceMQ.matches;
  } catch (e) { motionOn = !reduceMQ.matches; }

  const nav = qs('#nav');
  const loader = qs('#loader');
  const cursor = qs('#cursor');
  const cursorLabel = qs('#cursorLabel');
  const fieldCanvas = qs('#field');
  const hero = qs('#hero');
  const heroInner = qs('.hero-inner');
  const researchPin = qs('#researchPin');
  const researchTrack = qs('#researchTrack');
  const researchBar = qs('#researchBar');
  const paperCounter = qs('#paperCounter');
  const methodSection = qs('#methods');
  const methodRailFill = qs('#methodRailFill');
  const progressBar = qs('#progressBar');
  const motionToggle = qs('#motionToggle');
  const papers = qsa('.paper');
  const totalPapers = papers.length;

  // Read-only surface: block text selection, copy / cut / paste, context menu and dragging.
  const isEditable = e => !!(e.target && e.target.closest && e.target.closest('input, textarea'));
  ['selectstart', 'copy', 'cut', 'paste', 'contextmenu', 'dragstart'].forEach(ev => {
    document.addEventListener(ev, e => { if (!isEditable(e)) e.preventDefault(); }, true);
  });

  /* ------------------------------------------------------------
     1. Pinned horizontal research pan: measurement
     ------------------------------------------------------------ */
  let pinTop = 0, pinDist = 0, pinActive = false;
  let panStops = [0];

  function computePin() {
    if (!motionOn || window.innerWidth < 980) {
      researchPin.style.removeProperty('--pin-dist');
      researchPin.style.height = '';
      researchTrack.style.removeProperty('--tx');
      pinDist = 0;
      pinActive = false;
      panStops = [0];
      body.classList.remove('pin-active');
      updateCounterFromScrollLeft();
      return;
    }
    // Measure directly: temporarily zeroing --pin-dist used to collapse this section
    // to one viewport and let the browser clamp the scroll position (looked like a jump
    // to the bottom of the page whenever the language was switched mid-page).
    const dist = Math.max(0, researchTrack.scrollWidth - window.innerWidth);
    pinDist = dist;
    researchPin.style.setProperty('--pin-dist', dist + 'px');
    pinTop = researchPin.getBoundingClientRect().top + window.scrollY;
    pinActive = dist > 0;
    // travel stops: centre each paper in the viewport, then the end plate
    const vw = window.innerWidth;
    panStops = papers.map(c => clamp(c.offsetLeft + c.offsetWidth / 2 - vw / 2, 0, dist));
    for (let i = 1; i < panStops.length; i++) panStops[i] = Math.max(panStops[i], panStops[i - 1]);
    panStops.push(dist);
    if (!pinActive) researchPin.style.removeProperty('--pin-dist');
    // keep the horizontal pan in sync after any re-measure (fonts, images, resize)
    if (typeof scrollFrame === 'function' && motionOn) {
      ticking = false;
      requestAnimationFrame(scrollFrame);
    }
  }

  let currentPaper = -1;
  function setPaperCounter(i) {
    i = clamp(i, 0, totalPapers - 1);
    if (i === currentPaper) return;
    currentPaper = i;
    paperCounter.textContent = String(i + 1).padStart(2, '0') + ' / ' + String(totalPapers).padStart(2, '0');
    paperCounter.classList.remove('bump');
    void paperCounter.offsetWidth;
    paperCounter.classList.add('bump');
    papers.forEach((p, idx) => p.classList.toggle('is-current', idx === i));
  }
  setPaperCounter(0);

  function updateCounterFromScrollLeft() {
    if (pinActive) return;
    const cards = papers;
    if (!cards.length) return;
    const rect = researchTrack.getBoundingClientRect();
    const center = window.innerWidth / 2;
    let best = 0, bestD = Infinity;
    cards.forEach((c, i) => {
      const r = c.getBoundingClientRect();
      const d = Math.abs(r.left + r.width / 2 - center);
      if (d < bestD) { bestD = d; best = i; }
    });
    setPaperCounter(best);
    updatePaperFocus();
  }

  function updatePaperFocus() {
    if (!motionOn) return;
    const vw = window.innerWidth, cx = vw / 2;
    const span = Math.max(1, vw * 0.58);
    papers.forEach(p => {
      const r = p.getBoundingClientRect();
      if (!r.width) return;
      const d = Math.abs(r.left + r.width / 2 - cx);
      p.style.setProperty('--off', clamp(d / span, 0, 1).toFixed(3));
    });
  }

  function goToPaper(i) {
    i = clamp(i, 0, totalPapers - 1);
    if (pinActive) {
      const stopCount = Math.max(1, panStops.length - 1);
      const targetY = pinTop + (pinDist * clamp(i, 0, stopCount)) / stopCount;
      window.scrollTo({ top: targetY, behavior: 'smooth' });
    } else {
      const card = papers[i];
      if (card) {
        const left = card.offsetLeft - (researchTrack.clientWidth - card.clientWidth) / 2;
        researchTrack.scrollTo({ left: Math.max(0, left), behavior: 'smooth' });
      }
    }
  }

  /* ------------------------------------------------------------
     2. Paper dialog data
     ------------------------------------------------------------ */
  const PAPER_DATA_ZH = {
    p1: {
      num: '01', kicker: '空间模拟 / GIS',
      title: 'ParcelBridge-CA',
      subtitle: '融合规划审批文本与元胞自动机的城市扩展模拟研究',
      status: '投稿包完成 / 拟投 Applied Geography',
      img: 'assets/img/p1-parcelbridge.webp',
      alt: 'ParcelBridge-CA 框架总览图',
      caption: 'Figure: ParcelBridge-CA architecture, English submission pack.',
      problem: '现有土地利用元胞自动机主要依赖历史土地覆被与自然区位因子外推，读不懂已经记录在施工许可与供地批文中的近期开发意向。直接把大语言模型接进来又会遇到三重麻烦：模型直接推断坐标会产生空间幻觉；审批文本的空间载体、时间窗与新增斑块尺度不匹配；老城区存量翻修混杂，加上多地类竞争中的高维持惯性，会淹没真正的外围新增信号。',
      approach: [
        '神经符号解耦与熔断：本地 Qwen3-4B 只判别开发意向并给出原文摘录；坐标投影、地块关联、审批时间窗与生态红线管控全部交给确定性 GIS。校验不通过就清零文本权重，回退到无文本基线；台账已有规范法定工程代码时不调用模型。',
        '建模前筛空间载体：依据训练期历史转化富集比 E[R] 与新增斑块尺度，细碎斑块区绑定法定地块，连片外延区改用 150 m 点位缓冲，并把审批记录按中窗对齐以兼顾覆盖与施工滞后。',
        '跨动力学概率桥接：在多地类 FLUS-CA 中按背景维持概率标定平方根校准 0.95√s_c，让外围获批地块跨过原类惯性门槛，且无需逐城重新调参。'
      ],
      metrics: [
        ['+153.6%', '斯塔滕岛二类 CA FoM 上界（加 Qwen3-4B），基础方案 +145.9%'],
        ['0.3035', '墨尔本二类 CA FoM，超过逐像元 LLM-CA'],
        ['+143.4% 至 +243.3%', '奥斯汀多地类 Type-FoM 提升区间（零缺口收敛 / 马尔可夫 1,000 轮）'],
        ['p = 0.0017', '连云港区级汇总与无文本基准 TOST 等价；跳过汇总后 +35.4%']
      ],
      output: '六个跨三大洲研究区统一评测。附发明专利申请文件、软件著作权 V1.0 与 14 套期刊投稿包；论文主张 112/112 条可追溯到原始 JSON。',
      tags: ['元胞自动机', '审批文本', 'Qwen3-4B', 'PostGIS', '0.95√s_c 校准']
    },
    p2: {
      num: '02', kicker: '3D 视觉 / 空间推理',
      title: 'Verso',
      subtitle: '单图遮挡感知物体落位的嵌套可行距离场',
      status: '工作论文 / CVPR 风格初稿（10 页）',
      img: 'assets/img/p2-verso.webp',
      alt: 'Verso 单图遮挡感知落位与一步微移示意',
      caption: 'Figure: occlusion-aware placement and one-step correction on real tabletop data.',
      problem: '单张已校准桌面图像只揭示桌面平面与可见轮廓，每个遮挡物的背面厚度和被挡住的桌沿都隐藏在一族与图像一致的三维场景里。二维落位网络看不见厚度；像素级深度损失对被遮挡的背面梯度恒为零。能否只用联合落位成败做监督，一步找到“桌面包含、不碰撞、正面商标可见”的位置？',
      approach: [
        '嵌套可行距离场：用解析相机几何无参数计算可见桌面包含与正面可见度，再用有符号欧氏距离变换 sEDT 把单调嵌套的安全区转成零交叉距离场，在单核 CPU 上完成排序与一步位置修正。',
        '厚度包络学习：联合落位成败反馈直接监督不可见的背面厚度包络（六维几何厚度包络），绕开像素级深度监督的盲区。',
        '抗深度噪声：轻量接触射线融合与解析高斯误差传播，应对真实单目深度噪声，在未见尺寸与杂乱实拍桌面上保持稳定。'
      ],
      metrics: [
        ['+7 至 +13 pp', 'Hit@1 超过二维、VLM 与单目深度基线'],
        ['4.1 ms', '单核 CPU 完成排序与一步位置修正'],
        ['×2 以上', '大尺寸商品盒一步修正成功率提升'],
        ['0 重训', '冻结跨相机迁移，无需 RGB-D 真值']
      ],
      output: '评测覆盖 YCB-Video、HOPE 与 NOCS REAL275；零重训、纯 CPU / MPS 推理，可按需输出可复现实验记录。',
      tags: ['可行距离场', 'sEDT', '遮挡推理', 'YCB-Video', '不确定性传播']
    },
    p3: {
      num: '03', kicker: '机器人 / 桌面重排',
      title: 'AnisoShift',
      subtitle: '利用观测射线不对称性的单视角桌面推挤落位规划',
      status: '在投 / ICME 2027',
      img: 'assets/img/p3-anisoshift.webp',
      alt: 'AnisoShift 观测射线不对称与局部推挤规划示意',
      caption: 'Figure: hidden-back clashes and safe make-room pushes on NOCS and HOPE scenes.',
      problem: '在杂乱桌面上只凭一帧 RGB-D 为物体腾出落位空间，是一个两难：忽视遮挡后方的碰撞（零余量），或采用各向同性膨胀挡住通道。真实可见性缺口沿视线方向呈强不对称，能否把方向性写进几何与线性规划，并用最小的推挤代价换来安全落位？',
      approach: [
        '三侧射线余量：从真实 RGB-D 估计物体背后、两侧的 scene-disjoint 支持缺口，写进固定的法向凸多边形约束，保留观测射线的不对称。',
        '单调主动集线性规划：把余量嵌入线性规划求最小推挤；不可行时用 Phase-I 对偶引导局部分离轴修复；扫掠足迹图检查推挤顺序无环。',
        '系统级验证：在 HOPE-val 与 NOCS REAL275 真实桌面、浮空推杆与 100 场景 7-DoF Franka 仿真中做端到端闭环。'
      ],
      metrics: [
        ['+19.25 pp', '端到端成功率对比各向同性基线（±12 cm 内）'],
        ['4.50×', '真实数据中遮挡物背后支持缺口相对侧向的最大宽度比'],
        ['+21.9 pp', 'Franka 严格控制成功提升；扰动减少 93% 至 95%'],
        ['13-54 ms', 'NOCS / HOPE 场景规划耗时']
      ],
      output: '投稿稿含中英文对照精读稿、三位盲审专家意见与法证一致性审计报告。',
      tags: ['RGB-D', '线性规划', '遮挡推理', '桌面重排', 'Franka 仿真']
    },
    p4: {
      num: '04', kicker: '扩散模型 / 概念擦除',
      title: 'CentraGate',
      subtitle: '突破扩散模型连续概念擦除三难困境的均值中心化双尺度门控投影',
      status: '稿件 / 目标 ICCV 2027',
      img: 'assets/img/p4-centragate.webp',
      alt: 'CentraGate 与基线在未见提示保真、组合保留、改写擦除上的定性对比',
      caption: 'Figure: real SD 1.5 and SDXL generations under T = 100 and T = 1000 erasure banks.',
      problem: '真实部署需要连续擦除 T 远大于 1 的概念库且不重训：闭式线性权重编辑会撞上“线性张成天花板”，未概念表征失真并拖垮图像保真；整句语义过滤会误伤共现的保留实体；只改 token 的门控又漏掉改写的间接指代。能否冻结 U-Net，只在推理期做门控，同时做到擦得掉、保得住、可恢复？',
      approach: [
        'Linear-Span Wall：证明任意线性交叉注意力权重编辑在连续擦除下都会落到同一不可见概念失真墙，并给出 60 秒诊断证明。',
        '均值中心化双尺度门控：在 500 条不交叠无标签短语上估计均值并移除 CLIP 各向异性锥；token 级局部定位保留共现实体，EOS 全局语义归因捕捉无词面重叠的改写。',
        'O(1) 精确选择性恢复：模块化概念库删除任意一行即可完全恢复该概念，对剩余 T-1 个概念零干扰；门控开销仅 +1.44 ms（0.11%）。'
      ],
      metrics: [
        ['0.9421 vs 0.8022', 'T=100 未见提示 ImgSim，对比 DP-PriorLock（p=0.0001）'],
        ['+0.0770', '组合保留 CompR，0.2729 vs 0.1960（p=0.0001）'],
        ['0.2184→0.1946', '改写提示擦除指标 Para（SD 1.5，T=100）'],
        ['0.97-0.98', 'T=10 至 100 未见提示保真几乎不随库增大而下降']
      ],
      output: '真实 SD 1.5 / SDXL 生成评测（T=100 下 480 张 512×512 真实图、独立 CLIP-ViT-B/32），U-Net 权重 100% 冻结。',
      tags: ['扩散模型', '概念擦除', 'CLIP 各向异性', '子空间投影', '零权重编辑']
    },
    p5: {
      num: '05', kicker: 'NLP / 讽刺识别',
      title: 'UNMUTE',
      subtitle: '超越阈值：用稀疏 MLP 掩码让大语言模型中的反讽重新发声',
      status: 'ACL 投稿稿 / 合作完成',
      img: 'assets/img/p5-unmute.webp',
      alt: 'UNMUTE 稀疏 MLP 掩码与读出分数重排机制示意',
      caption: 'Figure: Beyond the Threshold, UNMUTE sparse MLP mask overview.',
      problem: '指令微调后的模型能把讽刺样例排得更准，却在默认阈值下拿到更低的 F1：分数整体偏移，默认决策把大量反讽判成字面义。怎样不更新任何权重、也不为每个模型重新标注数据，只修正这个阈值偏移？',
      approach: [
        '带符号激活加权读出投影：用 128 条无标签提示确定分数偏移方向，按带符号的激活加权读出投影给最后一层 MLP 单元排序。',
        '固定稀疏掩码：选一个固定大小的稀疏掩码，跨所有输入保持不变，不改模型权重；明文提示、4-bit NF4 量化与任务标签条件下都可用。',
        '跨基座与跨协议检验：三个反讽基准、十个检查点、多种基座家族，并显式检验收益对读出协议的依赖。'
      ],
      metrics: [
        ['+45,530', '净纠正的严格反转次数（十个检查点合计）'],
        ['+6.59 pp', '平衡准确率提升（总准确率 -1.14）'],
        ['128 条', '无标签提示即可确定偏移方向与掩码'],
        ['1.10 倍', '净纠正量超过所测试的 Residual Steering 基线']
      ],
      output: '含补充材料与可复现实验配置；收益明确依赖读出协议，不写成无条件普适提升。',
      tags: ['讽刺识别', 'MLP 干预', '稀疏掩码', '阈值偏移', '跨基座']
    },
    p6: {
      num: '06', kicker: 'NLP / 情感评测',
      title: 'Relief',
      subtitle: 'How You Ask Changes What You Measure: 大模型释然判断中的读出依赖',
      status: '工作论文 / 初稿完成（未投）',
      img: 'assets/img/p6-readout.webp',
      alt: '四阶段行为协议诊断总览：VCB-150 最小对、M1/M2 读出、结构化事实检查与外部验证',
      caption: 'Figure: four-stage behavioral protocol diagnostic — VCB-150 minimal pairs, M1/M2 readouts, structured elicitation, and external validation (draft).',
      problem: '同一句表面负面的事件，可能对应两种相反的情绪：航班因暴雨取消，对盼着团聚的人是失望，对厌倦应酬的人却是释然。常见二元情感评测里，模型却在后一种情形上系统性失手；而同一段故事、同一套定义，只把“正/负”改成“从六种具体情绪里选”，判断又会翻转。到底是模型读不懂，还是提问方式改变了被测量的东西？',
      approach: [
        'VCB-150 最小对：30 个日常场景 × 5 种条件共 150 题；固定表面负面事件，只改主角先前的处境，配对负担取消（NEG-CANCEL）与正向非典型（POS-ATYP）、负面叠加（NEG-COMP）及规范对照；10 位读者完成两份问卷，区分“相较未发生的反事实变化”与“事件后的整体感受”。',
        '四阶段行为诊断：二元与思维链基线（Exp 1）→ 同一六情绪词表下 M1 二元 vs M2 细粒度映射（Module 1）→ 同轮结构化事实诱发 PriorState / EventEffect / FinalValence（Module 2）→ 外部语料 crowd-enVENT 1,200 条与 EBS 150 事件 × 5 情绪（Module 3）。',
        '代价与边界：在 90 条负面标签对照上逐题统计 wrong→right / right→wrong；比较 AUROC、F1 与阈值扫描上界；并查第四模型家族 Phi-4-14B、提示改写、OLMo-2 基座→SFT→DPO→Instruct 轨迹、13 情绪扩展与量化稳健性。'
      ],
      metrics: [
        ['83.3%–100% → 0%–50%', '四种对照接近饱和，负担取消 NEG-CANCEL 仅 0%–50%（二元与思维链基线）'],
        ['+23.3 至 +40.0 pp', '同故事、同六情绪词表，M1 二元 → M2 细粒度在 3/4 核心模型上的提升；NEG-CANCEL 零题级回退'],
        ['0 / 20–22', '同轮结构化事实检查：中间事实全对且终答可解析时，三个改进模型的最终极性错误数'],
        ['88.9% vs 52.1%', 'crowd-enVENT 上 Mistral-7B 的 M2 极性准确率与精确释然召回率：极性对了，仍可能认错具体情绪']
      ],
      output: 'VCB-150 + crowd-enVENT（1,200 条，7 模型 4 家族）+ EBS（150 事件 × 5 情绪，3,000 次评估），并给出协议依赖评测的报告规范。行为层面诊断，未改权重或激活；初稿完成，尚未投稿。',
      tags: ['读出依赖', '最小对', '结构化诱发', '构念效度', '外部验证']
    }
  };

  const PAPER_DATA_EN = {
    p1: {
      num: '01', kicker: 'Spatial Simulation / GIS',
      title: 'ParcelBridge-CA',
      subtitle: 'Fusing planning-permit text with cellular automata for urban expansion simulation',
      status: 'Submission package ready / targeting Applied Geography',
      img: 'assets/img/p1-parcelbridge.webp',
      alt: 'ParcelBridge-CA framework overview',
      caption: 'Figure: ParcelBridge-CA architecture, English submission pack.',
      problem: 'Urban cellular automata mostly extrapolate from historical land cover and natural drivers; they cannot read the recent development intentions recorded in construction permits and land-supply approvals. Plugging a large language model in directly raises three issues: models hallucinate coordinates; the spatial carrier and time window of permit text mismatch the scale of new patches; and infill renovation in mature districts, together with strong inertia in multi-class competition, drowns the real peripheral signal.',
      approach: [
        'Neural-symbolic decoupling with a fail-closed check: a local Qwen3-4B only classifies development intent and quotes source text; coordinate projection, parcel linkage, permit time windows and red-line control are all handled deterministically by GIS. Any failed check zeroes the text weight and falls back to the no-text baseline; when statutory codes exist in the ledger, the model is never called.',
        'Pre-modelling carrier screening: based on the training-period enrichment ratio E[R] and new-patch scale, fragmented growth is bound to statutory parcels while contiguous sprawl uses a 150 m point buffer; records are aligned to a middle window to cover both main waves and construction lag.',
        'Cross-dynamics probability bridge: in multi-class FLUS-CA, a square-root calibration 0.95√s_c is set from background persistence probabilities so permitted peripheral parcels cross the inertia threshold, without per-city recalibration.'
      ],
      metrics: [
        ['+153.6%', 'Staten Island binary CA FoM upper bound (with Qwen3-4B); base variant +145.9%'],
        ['0.3035', 'Melbourne binary CA FoM, above per-pixel LLM-CA'],
        ['+143.4% to +243.3%', 'Austin multi-class Type-FoM gain range (zero-gap convergence / Markov 1,000 rounds)'],
        ['p = 0.0017', 'Lianyungang district aggregation statistically equivalent to the no-text baseline (TOST); skipping aggregation gives +35.4%']
      ],
      output: 'Six study areas across three continents. Includes an invention patent application, software copyright V1.0, and 14 journal submission packages; 112/112 claims traceable to raw JSON.',
      tags: ['Cellular automata', 'Permit text', 'Qwen3-4B', 'PostGIS', '0.95√s_c calibration']
    },
    p2: {
      num: '02', kicker: '3D Vision / Spatial Reasoning',
      title: 'Verso',
      subtitle: 'Nested feasible distance fields for occlusion-aware object placement from a single image',
      status: 'Working paper / CVPR-style draft (10 pages)',
      img: 'assets/img/p2-verso.webp',
      alt: 'Verso occlusion-aware placement and one-step correction',
      caption: 'Figure: occlusion-aware placement and one-step correction on real tabletop data.',
      problem: 'A single calibrated tabletop image reveals only the table plane and visible contours; the back thickness of every occluder and the hidden rear edge live in a family of 3D scenes consistent with the image. 2D placement networks cannot see thickness, and pixel-level depth losses have zero gradient with respect to occluded back thickness. Can joint placement success supervise a one-step, table-contained, collision-free, front-visible placement?',
      approach: [
        'Nested feasible distance fields: analytic camera geometry computes table containment and front visibility with zero learned parameters; a signed Euclidean distance transform turns the monotone nested safe region into a zero-crossing distance field for ranking and one-step correction on a single CPU core.',
        'Thickness envelope learning: joint placement success/failure feedback supervises the unseen back-thickness envelope (a six-dimensional geometric thickness envelope), bypassing the blind spot of pixel-level depth supervision.',
        'Robust to depth noise: lightweight contact-ray fusion plus analytic Gaussian error propagation handles real monocular depth noise, staying stable on unseen sizes and cluttered real tables.'
      ],
      metrics: [
        ['+7 to +13 pp', 'Hit@1 over 2D, VLM and monocular-depth baselines'],
        ['4.1 ms', 'Single-core CPU sorting and one-step position correction'],
        ['More than 2x', 'One-step correction success rate on large retail boxes'],
        ['Zero retraining', 'Frozen cross-camera transfer, no RGB-D ground truth needed']
      ],
      output: 'Evaluated on YCB-Video, HOPE and NOCS REAL275; zero retraining, CPU/MPS only, with reproducible experiment records.',
      tags: ['Feasible distance field', 'sEDT', 'Occlusion reasoning', 'YCB-Video', 'Uncertainty propagation']
    },
    p3: {
      num: '03', kicker: 'Robotics / Tabletop Rearrangement',
      title: 'AnisoShift',
      subtitle: 'Exploiting viewing-ray asymmetry for single-view tabletop push-to-place planning',
      status: 'Submitted / ICME 2027',
      img: 'assets/img/p3-anisoshift.webp',
      alt: 'AnisoShift viewing-ray asymmetry and local push planning',
      caption: 'Figure: hidden-back clashes and safe make-room pushes on NOCS and HOPE scenes.',
      problem: 'Making room on a cluttered table from a single RGB-D frame faces a dilemma: ignore occluded-rear collisions (zero margin) or inflate isotropically and block corridors. Real visibility deficits are strongly asymmetric along the viewing ray. Can directionality enter the geometry and the linear program, trading minimal pushes for safe placement?',
      approach: [
        'Three-sided ray margins: scene-disjoint support deficits behind and beside each object are estimated from real RGB-D data and written into fixed-normal convex-polygon constraints, preserving viewing-ray asymmetry.',
        'Monotone active-set linear program: margins enter an LP for minimal pushes; when infeasible, Phase-I duals guide local separating-axis repair, and a swept-footprint graph checks acyclic push order.',
        'System-level validation: end-to-end closed loop on HOPE-val and NOCS REAL275 real tabletops, floating pushers, and 100-scene 7-DoF Franka rollouts.'
      ],
      metrics: [
        ['+19.25 pp', 'End-to-end success over isotropic baselines (within ±12 cm)'],
        ['4.50x', 'Maximum ratio of rear support deficit to lateral deficit in real data'],
        ['+21.9 pp', 'Strict execution success gain on Franka; disturbances cut by 93%-95%'],
        ['13-54 ms', 'Planning time on NOCS / HOPE scenes']
      ],
      output: 'Submission draft includes a bilingual close-reading note, three blind reviews and a forensic consistency audit.',
      tags: ['RGB-D', 'Linear programming', 'Occlusion reasoning', 'Tabletop rearrangement', 'Franka simulation']
    },
    p4: {
      num: '04', kicker: 'Diffusion Models / Concept Erasure',
      title: 'CentraGate',
      subtitle: 'Breaking the continual erasure trilemma beyond the linear-span wall via mean-centered dual-scale gated projection',
      status: 'Manuscript / targeting ICCV 2027',
      img: 'assets/img/p4-centragate.webp',
      alt: 'CentraGate qualitative comparison with baselines on unseen-prompt fidelity, composition retention, and paraphrase erasure',
      caption: 'Figure: real SD 1.5 and SDXL generations under T = 100 and T = 1000 erasure banks.',
      problem: 'Deployment requires continually erasing T >> 1 concepts without retraining: closed-form weight editors hit the linear-span wall and distort unseen concepts, prompt filters erase co-occurring retained entities, and token-only gates miss indirect paraphrases. Can a frozen U-Net with inference-time gating erase, preserve, and restore?',
      approach: [
        'The Linear-Span Wall: proves that any linear cross-attention weight editor hits the same unseen-concept distortion wall under continual erasure, with a 60-second diagnostic proof.',
        'Mean-centered dual-scale gating: means estimated on 500 disjoint unlabeled phrases remove the CLIP anisotropy cone; token-level localization preserves co-occurring entities, while global EOS attribution catches paraphrases with no lexical overlap.',
        'O(1) exact selective restoration: deleting one row from the modular concept bank restores that concept with zero interference to the remaining T-1 concepts; gate overhead is +1.44 ms (0.11%).'
      ],
      metrics: [
        ['0.9421 vs 0.8022', 'Unseen-prompt ImgSim at T=100 against DP-PriorLock (p=0.0001)'],
        ['+0.0770', 'Composition retention CompR, 0.2729 vs 0.1960 (p=0.0001)'],
        ['0.2184 to 0.1946', 'Paraphrased erasure Para on SD 1.5, T=100'],
        ['0.97-0.98', 'Unseen-prompt fidelity stays flat from T=10 to T=100']
      ],
      output: 'Real SD 1.5 / SDXL generations (480 real 512x512 images at T=100, independent CLIP-ViT-B/32); U-Net weights 100% frozen.',
      tags: ['Diffusion models', 'Concept erasure', 'CLIP anisotropy', 'Subspace projection', 'Zero weight editing']
    },
    p5: {
      num: '05', kicker: 'NLP / Sarcasm Detection',
      title: 'UNMUTE',
      subtitle: 'Beyond the Threshold: Unmuting Sarcasm in LLMs with Sparse MLP Masks',
      status: 'ACL submission / with a collaborator',
      img: 'assets/img/p5-unmute.webp',
      alt: 'UNMUTE sparse MLP mask and readout score offset mechanism',
      caption: 'Figure: Beyond the Threshold, UNMUTE sparse MLP mask overview.',
      problem: 'An instruction-tuned model can rank sarcastic examples more accurately than its base checkpoint yet achieve a lower F1 at the default threshold: a global score offset makes the default decision call many sarcastic inputs literal. How can the offset be fixed without updating any weight or re-labeling data per model?',
      approach: [
        'Signed activation-weighted readout projection: 128 unlabeled prompts determine the direction of the score offset, and last-layer MLP units are ranked by the projection of their signed, activation-weighted readout.',
        'Fixed sparse mask: one fixed-size sparse mask is shared across all inputs and leaves weights unchanged; works with plaintext prompts, 4-bit NF4 quantization, and task labels.',
        'Cross-backbone and cross-protocol tests: three sarcasm benchmarks, ten checkpoints, multiple model families, plus an explicit check that gains depend on the readout protocol.'
      ],
      metrics: [
        ['+45,530', 'Net strict inversions corrected across ten checkpoints'],
        ['+6.59 pp', 'Balanced accuracy gain (overall accuracy -1.14)'],
        ['128 prompts', 'Unlabeled prompts suffice to fix offset direction and mask size'],
        ['1.10x', 'Net corrections exceed the tested Residual Steering baseline']
      ],
      output: 'Includes supplementary material and reproducible configurations; gains are reported as protocol-dependent rather than universally unconditional.',
      tags: ['Sarcasm detection', 'MLP intervention', 'Sparse mask', 'Threshold offset', 'Cross-backbone']
    },
    p6: {
      num: '06', kicker: 'NLP / Emotion Evaluation',
      title: 'Relief',
      subtitle: 'How You Ask Changes What You Measure: Readout Dependence in LLM Relief Judgments',
      status: 'Working paper / draft complete (not submitted)',
      img: 'assets/img/p6-readout.webp',
      alt: 'Four-stage behavioral protocol diagnostic: VCB-150 minimal pairs, M1/M2 readouts, structured fact checks, and external validation',
      caption: 'Figure: four-stage behavioral protocol diagnostic — VCB-150 minimal pairs, M1/M2 readouts, structured elicitation, and external validation (draft).',
      problem: 'A superficially negative event can map to opposite emotions: a flight cancelled by a storm is disappointment for someone eager to reunite, but relief for someone dreading the visit. On binary emotion benchmarks, models fail systematically on the latter—yet the same story and the same definitions flip once “positive/negative” becomes a choice among six specific emotions. Is the model failing to understand, or is the question changing what gets measured?',
      approach: [
        'VCB-150 minimal pairs: 30 everyday scenarios × 5 conditions = 150 items; holding the surface-negative event fixed while changing the protagonist\'s prior state, pairing burden cancellation (NEG-CANCEL) with positive-atypical, negative-compounding, and canonical controls; ten readers completed two questionnaires separating counterfactual change from overall post-event feeling.',
        'Four-stage behavioral diagnostic: direct binary and CoT baselines (Exp 1) → M1 binary vs M2 fine-grained mapping over the same six-emotion vocabulary (Module 1) → same-turn structured fact elicitation of PriorState / EventEffect / FinalValence (Module 2) → external corpora crowd-enVENT (1,200 narratives) and EBS (150 events × 5 emotions, 3,000 evaluations) (Module 3).',
        'Cost and boundary checks: item-level wrong→right / right→wrong transitions across 90 negative-label controls; AUROC, F1 and a threshold-sweep upper bound; a fourth model family (Phi-4-14B), prompt paraphrases, the OLMo-2 Base→SFT→DPO→Instruct trajectory, a 13-emotion extension, and quantization robustness.'
      ],
      metrics: [
        ['83.3%–100% → 0%–50%', 'Four control conditions near saturation, while NEG-CANCEL reaches only 0%–50% (direct and CoT baselines)'],
        ['+23.3 to +40.0 pp', 'M1 binary → M2 fine-grained gain in 3/4 core models over the same six-emotion vocabulary, with zero NEG-CANCEL regressions'],
        ['0 / 20–22', 'Final polarity errors under structured elicitation when both facts are correct and the final answer is parseable (three improving models)'],
        ['88.9% vs 52.1%', 'Mistral-7B on crowd-enVENT: M2 mapped polarity accuracy vs exact relief recall — right polarity can still hide exact-emotion confusion']
      ],
      output: 'VCB-150 + crowd-enVENT (1,200 items; seven models, four families) + EBS (150 events × 5 emotions, 3,000 evaluations), with reporting rules for protocol-dependent evaluation. Behavioral diagnostic; no weight or activation interventions. Draft complete, not submitted.',
      tags: ['Readout dependence', 'Minimal pairs', 'Structured elicitation', 'Construct validity', 'External validation']
    }
  };

  function getPaperData() { return lang === 'en' ? PAPER_DATA_EN : PAPER_DATA_ZH; }

  // Intrinsic pixel sizes of the dialog figures, so the browser can reserve the exact
  // box before the (lazy-inserted) image decodes instead of shifting the layout.
  const PAPER_IMG_DIMS = {
    p1: [1500, 636], p2: [1500, 628], p3: [1500, 517],
    p4: [1500, 500], p5: [1500, 1063], p6: [1500, 638]
  };

  /* ------------------------------------------------------------
     3. Dialog
     ------------------------------------------------------------ */
  const modal = qs('#modal');
  const modalPanel = qs('.modal-panel');
  const modalScroll = qs('#modalScroll');
  let lastFocus = null;
  let modalOpen = false;
  let currentPaperId = null;

  function renderPaper(id) {
    const p = getPaperData()[id];
    if (!p) return '';
    const metrics = p.metrics.map(([v, l]) => `<div class="m-metric"><b>${v}</b><span>${l}</span></div>`).join('');
    const points = p.approach.map(x => `<li>${x}</li>`).join('');
    const tags = p.tags.map(x => `<li>${x}</li>`).join('');
    const dims = PAPER_IMG_DIMS[id] || [1500, 700];
    return `
      <div class="m-meta m-anim"><span>${p.num} / ${String(totalPapers).padStart(2, '0')}</span><span class="m-kicker">${p.kicker}</span></div>
      <h3 class="m-title m-anim" id="modalTitle">${p.title}</h3>
      <p class="m-sub m-anim">${p.subtitle}</p>
      <span class="m-status m-anim">${p.status}</span>
      <figure class="m-figure m-anim">
        <img src="${p.img}" alt="${p.alt}" width="${dims[0]}" height="${dims[1]}">
        <figcaption>${p.caption}</figcaption>
      </figure>
      <div class="m-cols">
        <div>
          <h4 class="m-h m-anim">${lang === 'en' ? 'QUESTION' : '问题 / QUESTION'}</h4>
          <p class="m-p m-anim">${p.problem}</p>
          <h4 class="m-h m-anim">${lang === 'en' ? 'APPROACH' : '做法 / APPROACH'}</h4>
          <ul class="m-points m-anim">${points}</ul>
          <ul class="m-tags m-anim">${tags}</ul>
        </div>
        <div>
          <h4 class="m-h m-anim">${lang === 'en' ? 'RESULTS' : '关键结果 / RESULTS'}</h4>
          <div class="m-metrics m-anim">${metrics}</div>
          <p class="m-output m-anim"><b>OUTPUT</b>${p.output}</p>
        </div>
      </div>`;
  }

  function openPaper(id, trigger, evt) {
    const htmlStr = renderPaper(id);
    if (!htmlStr) return;
    modalScroll.innerHTML = htmlStr;
    modalScroll.scrollTop = 0;
    currentPaperId = id;
    qsa('.m-anim', modalScroll).forEach((el, i) => el.style.setProperty('--i', i));
    // origin for circular clip reveal
    const rect = modalPanel.getBoundingClientRect();
    let ox = rect.width / 2, oy = rect.height / 2;
    const sx = evt && evt.clientX ? evt.clientX : trigger ? trigger.getBoundingClientRect().left + trigger.getBoundingClientRect().width / 2 : window.innerWidth / 2;
    const sy = evt && evt.clientY ? evt.clientY : trigger ? trigger.getBoundingClientRect().top + trigger.getBoundingClientRect().height / 2 : window.innerHeight / 2;
    ox = sx - rect.left; oy = sy - rect.top;
    modalPanel.style.setProperty('--ox', ox + 'px');
    modalPanel.style.setProperty('--oy', oy + 'px');
    lastFocus = document.activeElement;
    modal.classList.add('open');
    modal.setAttribute('aria-hidden', 'false');
    body.classList.add('modal-open');
    modalOpen = true;
    setTimeout(() => { const btn = qs('.modal-close'); if (btn) btn.focus({ preventScroll: true }); }, 60);
  }

  function closePaper() {
    if (!modalOpen) return;
    modal.classList.remove('open');
    modal.setAttribute('aria-hidden', 'true');
    body.classList.remove('modal-open');
    modalOpen = false;
    currentPaperId = null;
    if (lastFocus && typeof lastFocus.focus === 'function') lastFocus.focus({ preventScroll: true });
  }

  papers.forEach(paper => {
    paper.setAttribute('aria-haspopup', 'dialog');
    let downX = null, downY = null;
    paper.addEventListener('pointerdown', e => {
      if (e.pointerType === 'mouse' && e.button === 0) { downX = e.clientX; downY = e.clientY; }
    });
    paper.addEventListener('click', e => {
      // dragging to select text inside a card (or any drag gesture) must not open the dialog
      if (downX !== null && (Math.abs(e.clientX - downX) > 8 || Math.abs(e.clientY - downY) > 8)) return;
      const sel = window.getSelection && window.getSelection();
      if (sel && !sel.isCollapsed && sel.toString().trim()) return;
      openPaper(paper.dataset.paper, paper, e);
    });
    paper.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openPaper(paper.dataset.paper, paper, null); }
    });
  });
  qsa('[data-close]', modal).forEach(el => el.addEventListener('click', closePaper));
  document.addEventListener('keydown', e => {
    if (!modalOpen) return;
    if (e.key === 'Escape') { closePaper(); return; }
    if (e.key === 'Tab') {
      const f = qsa('button, [href], input, [tabindex]:not([tabindex="-1"])', modalPanel).filter(el => el.offsetParent !== null);
      if (!f.length) return;
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });

  /* ------------------------------------------------------------
     3.5 Instant language switch (no reload, in-place DOM swap)
     ------------------------------------------------------------ */
  const langBtn = qs('#langBtn');
  const I18N = window.ARCHIVE_I18N || null;
  const i18nTargets = [];
  if (I18N && Array.isArray(I18N.entries)) {
    I18N.entries.forEach(entry => {
      let el = body;
      const parts = entry.path.split('.');
      for (let i = 0; i < parts.length; i++) {
        el = el.children[Number(parts[i])];
        if (!el) return;
      }
      if (!el.tagName || el.tagName.toLowerCase() !== entry.tag) return;
      i18nTargets.push({ el, entry });
    });
  }

  function jumpToY(y) {
    const root = document.documentElement;
    const prev = root.style.scrollBehavior;
    root.style.scrollBehavior = 'auto';
    window.scrollTo(0, y);
    root.style.scrollBehavior = prev;
  }

  /* ---- language switch decode animation (same idea as the hover scramble) ---- */
  const DECODE_CJK = '研究空间模型语言档案系统实验方法数据问题推理评测几何机制证据向量图谱生成约束协议样本结果观察映射标记结构流程解码索引摘要';
  const DECODE_LOWER = 'abcdefghjkmnpqrstuvwxyz';
  const DECODE_UPPER = 'ABCDEFGHJKLMNPQRSTUVWXYZ0123456789/#%&_+';
  let langDecode = null;

  function isDecodeChar(ch) {
    const c = ch.codePointAt(0);
    return (c >= 0x3400 && c <= 0x9fff) || (c >= 48 && c <= 57) || (c >= 65 && c <= 90) || (c >= 97 && c <= 122);
  }
  function decodeGlyph(ch) {
    const c = ch.codePointAt(0);
    if (c >= 0x3400 && c <= 0x9fff) return DECODE_CJK[(Math.random() * DECODE_CJK.length) | 0];
    if (c >= 97 && c <= 122) return DECODE_LOWER[(Math.random() * DECODE_LOWER.length) | 0];
    if ((c >= 65 && c <= 90) || (c >= 48 && c <= 57)) return DECODE_UPPER[(Math.random() * DECODE_UPPER.length) | 0];
    return ch;
  }
  function makeDecodeItem(node, finalText, vh, extraDelay) {
    const chars = Array.from(finalText);
    const positions = [];
    chars.forEach((ch, i) => { if (isDecodeChar(ch)) positions.push(i); });
    if (!positions.length) return null;
    const host = node.parentElement || node.parentNode;
    if (!host || host.nodeType !== 1) return null;
    const cs = getComputedStyle(host);
    if (cs.display === 'none' || cs.visibility === 'hidden') return null;
    const r = host.getBoundingClientRect();
    if (!r.width || r.bottom < -60 || r.top > vh + 80) return null;
    const delay = 20 + extraDelay + clamp(r.top / vh, 0, 1) * 210 + Math.random() * 40;
    const span = clamp(210 + positions.length * 5, 240, 460);
    const revealAt = new Float32Array(chars.length);
    positions.forEach((ci, k) => {
      const p = positions.length === 1 ? 0.35 : k / (positions.length - 1);
      revealAt[ci] = delay + p * span * (0.72 + Math.random() * 0.28);
    });
    return { node, chars, revealAt, delay, finalText };
  }

  function finishLangDecode() {
    const d = langDecode;
    html.classList.remove('lang-anim');
    if (langBtn) langBtn.classList.remove('is-switching');
    if (!d) { langDecode = null; return; }
    langDecode = null;
    cancelAnimationFrame(d.raf);
    clearTimeout(d.timeout);
    d.items.forEach(it => { if (it.node.nodeValue !== it.finalText) it.node.nodeValue = it.finalText; });
    if (d.wash && d.wash.parentNode) d.wash.parentNode.removeChild(d.wash);
  }

  function langDecodeFrame(now) {
    const d = langDecode;
    if (!d) return;
    d.tick = (d.tick || 0) + 1;
    if (d.tick % 2 === 0) {
      const t = now - d.t0;
      let allDone = true;
      for (let k = 0; k < d.items.length; k++) {
        const it = d.items[k];
        if (it.done) continue;
        if (t < it.delay) { allDone = false; continue; }
        const cs = it.chars, ra = it.revealAt;
        let out = '';
        for (let i = 0; i < cs.length; i++) {
          const ch = cs[i];
          if (ra[i] === 0 || t >= ra[i]) out += ch;
          else { out += decodeGlyph(ch); allDone = false; }
        }
        if (out !== it.node.nodeValue) it.node.nodeValue = out;
      }
      if (allDone) { finishLangDecode(); return; }
    }
    langDecode.raf = requestAnimationFrame(langDecodeFrame);
  }

  function startLangDecode(oldText) {
    if (!motionOn) return;
    const vh = window.innerHeight;
    const items = [];
    const seen = new Set();
    const addFrom = (root) => {
      if (!root) return;
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
      let n;
      while ((n = walker.nextNode())) {
        const val = n.nodeValue;
        if (!val || !/\S/.test(val) || seen.has(n)) continue;
        if (oldText.get(n) === val) continue; // untouched by the translation
        const item = makeDecodeItem(n, val, vh, 0);
        if (item) { items.push(item); seen.add(n); }
      }
    };
    i18nTargets.forEach(({ el }) => addFrom(el));
    if (modalOpen && modalScroll) addFrom(modalScroll);
    if (langBtn && langBtn.firstChild && langBtn.firstChild.nodeType === 3 && !seen.has(langBtn.firstChild)) {
      const b = makeDecodeItem(langBtn.firstChild, langBtn.textContent, vh, 0);
      if (b) items.push(b);
    }
    if (!items.length) return;
    const wash = document.createElement('div');
    wash.className = 'lang-wash';
    wash.setAttribute('aria-hidden', 'true');
    body.appendChild(wash);
    html.classList.add('lang-anim');
    if (langBtn) langBtn.classList.add('is-switching');
    langDecode = { items, wash, raf: 0, timeout: 0, t0: performance.now(), tick: 0 };
    langDecode.raf = requestAnimationFrame(langDecodeFrame);
    // rAF pauses in background tabs; make sure the text always settles
    langDecode.timeout = setTimeout(finishLangDecode, 1500);
  }

  function applyLanguage(next, opts) {
    const isInitial = !!(opts && opts.initial);
    // Remember where the reader is. Inside the pinned paper pan we keep the relative
    // progress (same paper on screen); elsewhere we keep the absolute scroll offset.
    const prevY = window.scrollY;
    const inPin = !isInitial && pinActive && pinDist > 0 && prevY > pinTop - 12 && prevY < pinTop + pinDist + 12;
    const pinProgress = inPin ? clamp((prevY - pinTop) / pinDist, 0, 1) : 0;
    if (langDecode) finishLangDecode();
    const animate = !isInitial && motionOn;
    let oldText = null;
    if (animate) {
      oldText = new Map();
      const snap = root => {
        if (!root) return;
        const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
        let n; while ((n = walker.nextNode())) oldText.set(n, n.nodeValue);
      };
      i18nTargets.forEach(({ el }) => snap(el));
      if (modalOpen && modalScroll) snap(modalScroll);
    }
    lang = next === 'en' ? 'en' : 'zh';
    const l = lang;
    i18nTargets.forEach(({ el, entry }) => {
      const t = entry[l];
      if (!t) return;
      if (t.html != null) {
        el.innerHTML = t.html;
      } else if (t.text != null) {
        el.textContent = t.text;
      } else if (t.texts) {
        const slots = t.texts;
        // direct text node before the first child element (or at element start)
        let lead = el.firstChild;
        if (lead && lead.nodeType === 3) {
          lead.nodeValue = slots[0] || '';
        } else if (slots[0]) {
          el.insertBefore(document.createTextNode(slots[0]), lead);
        }
        // text node that follows each child element
        const kids = Array.from(el.children);
        for (let i = 0; i < kids.length; i++) {
          const kid = kids[i];
          const val = slots[i + 1] || '';
          const next = kid.nextSibling;
          if (next && next.nodeType === 3) {
            next.nodeValue = val;
          } else if (val) {
            el.insertBefore(document.createTextNode(val), next);
          }
        }
      }
      if (t.attrs) {
        for (const k in t.attrs) {
          const v = t.attrs[k];
          if (v == null) el.removeAttribute(k); else el.setAttribute(k, v);
        }
      }
    });
    document.documentElement.lang = l === 'en' ? 'en' : 'zh-CN';
    document.documentElement.dataset.lang = l;
    if (I18N && I18N.meta) {
      const m = I18N.meta;
      document.title = m.title[l];
      const setMeta = (sel, val) => { const node = qs(sel); if (node && val != null) node.setAttribute('content', val); };
      setMeta('meta[name="description"]', m.description[l]);
      setMeta('meta[property="og:title"]', m.ogTitle[l]);
      setMeta('meta[property="og:description"]', m.ogDescription[l]);
      const mc = qs('.modal-close');
      if (mc && m.modalCloseAria) mc.setAttribute('aria-label', m.modalCloseAria[l]);
    }
    qsa('.hero-title').forEach(el => el.classList.add('hero-title-en'));
    if (langBtn) {
      langBtn.textContent = l === 'en' ? '中文' : 'EN';
      langBtn.setAttribute('aria-label', l === 'en' ? '中文 — 切换到中文' : 'EN — Switch to English');
    }
    // scramble caches original text in data-orig; drop it so a hover after switching uses the new copy
    qsa('[data-scramble]').forEach(el => { delete el.dataset.orig; });
    // an open dialog re-renders in the new language and keeps its scroll position
    if (modalOpen && currentPaperId) {
      const sc = modalScroll.scrollTop;
      modalScroll.innerHTML = renderPaper(currentPaperId);
      qsa('.m-anim', modalScroll).forEach((el, i) => el.style.setProperty('--i', i));
      modalScroll.scrollTop = sc;
    }
    document.documentElement.classList.add('i18n-ready');
    computePin();
    if (!isInitial) {
      const targetY = inPin && pinActive && pinDist > 0 ? pinTop + pinProgress * pinDist : prevY;
      jumpToY(targetY);
      if (motionOn) {
        ticking = false;
        requestAnimationFrame(() => {
          jumpToY(targetY);
          requestAnimationFrame(scrollFrame);
        });
      } else {
        updatePaperFocus();
        updateCounterFromScrollLeft && updateCounterFromScrollLeft();
      }
      if (animate && oldText) startLangDecode(oldText);
    }
  }

  if (langBtn) {
    langBtn.addEventListener('click', () => {
      const next = lang === 'en' ? 'zh' : 'en';
      try { localStorage.setItem('archive-lang', next); } catch (e) {}
      applyLanguage(next);
      try { history.replaceState(null, '', next === 'en' ? (location.pathname + '?lang=en') : location.pathname); } catch (e) {}
    });
  }

  /* ------------------------------------------------------------
     5. Generic scroll reveal + counters
     ------------------------------------------------------------ */
  const revealEls = qsa('.reveal, .reveal-lines');
  const revealIO = new IntersectionObserver(entries => {
    entries.forEach(en => {
      if (en.isIntersecting) {
        en.target.classList.add('in');
        revealIO.unobserve(en.target);
      }
    });
  }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
  revealEls.forEach(el => revealIO.observe(el));

  // stagger delays for grouped items
  ['.sys-grid', '.idea-grid', '.method-list', '.num-grid'].forEach(sel => {
    const groups = qsa(sel);
    groups.forEach(g => qsa('.reveal', g).forEach((el, i) => el.style.setProperty('--d', (i % 4) * 90 + 'ms')));
  });

  function formatCount(val, decimals, prefix, suffix) {
    const fixed = Number(val).toFixed(decimals);
    const [int, dec] = fixed.split('.');
    return (prefix || '') + int + (decimals > 0 ? '.' + dec : '') + (suffix || '');
  }

  const counters = qsa('[data-count]');
  let counterIO = null;
  function animateCounter(el) {
    const target = parseFloat(el.dataset.count);
    const decimals = parseInt(el.dataset.decimals || '0', 10);
    const prefix = el.dataset.prefix || '';
    const suffix = el.dataset.suffix || '';
    const dur = 1500;
    const start = performance.now();
    el.classList.add('counting');
    function tick(now) {
      const t = clamp((now - start) / dur, 0, 1);
      const e = easeOutExpo(t);
      el.textContent = formatCount(target * e, decimals, prefix, suffix);
      if (t < 1 && motionOn) requestAnimationFrame(tick);
      else { el.textContent = formatCount(target, decimals, prefix, suffix); el.classList.remove('counting'); }
    }
    requestAnimationFrame(tick);
  }
  if (motionOn) {
    counterIO = new IntersectionObserver(entries => {
      entries.forEach(en => {
        if (en.isIntersecting) { animateCounter(en.target); counterIO.unobserve(en.target); }
      });
    }, { threshold: 0.5 });
    counters.forEach(el => counterIO.observe(el));
  }

  /* ------------------------------------------------------------
     6. Text scramble on hover (nav links, data-scramble)
     ------------------------------------------------------------ */
  const SCRAMBLE_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ/#%&_+01';
  function scramble(el) {
    if (!motionOn || el.dataset.scrambling === '1') return;
    const original = el.dataset.orig || el.textContent;
    el.dataset.orig = original;
    el.dataset.scrambling = '1';
    const chars = original.split('');
    const total = 12;
    let frame = 0;
    const charsCount = chars.length;
    function step() {
      frame++;
      let out = '';
      for (let i = 0; i < charsCount; i++) {
        const revealAt = Math.floor((i / charsCount) * (total * 0.65));
        if (frame >= revealAt + total * 0.35) out += chars[i];
        else if (chars[i] === ' ') out += ' ';
        else out += SCRAMBLE_CHARS[Math.floor(Math.random() * SCRAMBLE_CHARS.length)];
      }
      el.textContent = out;
      if (frame < total) requestAnimationFrame(step);
      else { el.textContent = original; el.dataset.scrambling = '0'; }
    }
    requestAnimationFrame(step);
  }
  qsa('[data-scramble]').forEach(el => {
    el.addEventListener('mouseenter', () => scramble(el));
    el.addEventListener('focus', () => scramble(el));
  });

  /* ------------------------------------------------------------
     7. Custom cursor + magnetic buttons + tilt cards
     ------------------------------------------------------------ */
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  const cur = { x: window.innerWidth / 2, y: window.innerHeight / 2, rx: window.innerWidth / 2, ry: window.innerHeight / 2, down: false };

  function initCursor() {
    if (!finePointer || !cursor) return;
    html.classList.add('has-cursor');
    let shown = false;
    document.addEventListener('mousemove', e => {
      cur.x = e.clientX; cur.y = e.clientY;
      cursor.style.setProperty('--x', cur.x + 'px');
      cursor.style.setProperty('--y', cur.y + 'px');
      if (!shown) { shown = true; cur.rx = cur.x; cur.ry = cur.y; cursor.style.setProperty('--rx', cur.x + 'px'); cursor.style.setProperty('--ry', cur.y + 'px'); cursor.classList.add('visible'); }
    }, { passive: true });
    document.addEventListener('mouseover', e => {
      const openEl = e.target.closest('[data-cursor]');
      const linkEl = e.target.closest('a, button, .paper');
      cursor.classList.toggle('is-open', !!openEl);
      cursor.classList.toggle('is-link', !openEl && !!linkEl);
      if (openEl) cursorLabel.textContent = openEl.dataset.cursor || 'OPEN';
    }, { passive: true });
    document.addEventListener('mousedown', () => { cur.down = true; cursor.classList.add('is-down'); });
    document.addEventListener('mouseup', () => { cur.down = false; cursor.classList.remove('is-down'); });
    document.addEventListener('mouseleave', () => { cursor.classList.remove('visible'); });
    document.addEventListener('mouseenter', () => { cursor.classList.add('visible'); });
  }

  function updateCursor() {
    if (!finePointer || !cursor || !motionOn) return;
    cur.rx = lerp(cur.rx, cur.x, 0.16);
    cur.ry = lerp(cur.ry, cur.y, 0.16);
    cursor.style.setProperty('--rx', cur.rx.toFixed(1) + 'px');
    cursor.style.setProperty('--ry', cur.ry.toFixed(1) + 'px');
  }

  function initMagnetic() {
    if (!finePointer || !motionOn) return;
    qsa('.magnetic').forEach(el => {
      let raf = null, tx = 0, ty = 0, cx = 0, cy = 0, active = false;
      const max = parseFloat(el.dataset.mag || '9');
      const step = () => {
        cx = lerp(cx, tx, 0.22); cy = lerp(cy, ty, 0.22);
        el.style.translate = `${cx.toFixed(2)}px ${cy.toFixed(2)}px`;
        if (active || Math.abs(cx) > 0.05 || Math.abs(cy) > 0.05) raf = requestAnimationFrame(step);
        else { el.style.translate = ''; raf = null; }
      };
      el.addEventListener('pointermove', e => {
        if (e.pointerType !== 'mouse') return;
        const r = el.getBoundingClientRect();
        const dx = (e.clientX - (r.left + r.width / 2)) / (r.width / 2);
        const dy = (e.clientY - (r.top + r.height / 2)) / (r.height / 2);
        tx = clamp(dx, -1, 1) * max; ty = clamp(dy, -1, 1) * max * 0.7;
        active = true; if (!raf) raf = requestAnimationFrame(step);
      });
      el.addEventListener('pointerleave', () => { active = false; tx = 0; ty = 0; if (!raf) raf = requestAnimationFrame(step); });
    });
  }

  function initTilt() {
    if (!finePointer || !motionOn) return;
    qsa('.tilt').forEach(el => {
      const inner = qs('.tilt-inner', el);
      if (!inner) return;
      let raf = null, rx = 0, ry = 0, trx = 0, tryy = 0, active = false, leaveTimer = null;
      const step = () => {
        rx = lerp(rx, trx, 0.12); ry = lerp(ry, tryy, 0.12);
        inner.style.transform = `rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) scale(${active ? 1.015 : 1})`;
        if (active || Math.abs(rx) > 0.03 || Math.abs(ry) > 0.03) raf = requestAnimationFrame(step);
        else { inner.style.transform = ''; raf = null; }
      };
      const card = el.closest('.sys') || el;
      card.addEventListener('pointermove', e => {
        if (e.pointerType !== 'mouse') return;
        const r = el.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width - 0.5;
        const py = (e.clientY - r.top) / r.height - 0.5;
        trx = clamp(-py * 6, -6, 6); tryy = clamp(px * 7, -7, 7);
        active = true; if (!raf) raf = requestAnimationFrame(step);
      });
      card.addEventListener('pointerleave', () => {
        active = false; trx = 0; tryy = 0;
        if (!raf) raf = requestAnimationFrame(step);
      });
    });
  }

  /* ------------------------------------------------------------
     8. Canvas parcel field (hero background)
     ------------------------------------------------------------ */
  const Field = (() => {
    let ctx = null, W = 0, H = 0, dpr = 1, gap = 28, cols = 0, rows = 0;
    let mx = -999, my = -999, tmx = -999, tmy = -999;
    let visible = true, running = false, rafId = null, t0 = performance.now();
    let reduceDraw = false;

    function hash2(x, y) {
      const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
      return s - Math.floor(s);
    }
    function smoothNoise(x, y) {
      const ix = Math.floor(x), iy = Math.floor(y);
      const fx = x - ix, fy = y - iy;
      const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
      const a = hash2(ix, iy), b = hash2(ix + 1, iy), c = hash2(ix, iy + 1), d = hash2(ix + 1, iy + 1);
      return lerp(lerp(a, b, ux), lerp(c, d, ux), uy);
    }
    function fbm(x, y) {
      return smoothNoise(x, y) * 0.62 + smoothNoise(x * 2.1 + 7.3, y * 2.1 - 3.1) * 0.26 + smoothNoise(x * 4.3 - 1.7, y * 4.3 + 9.2) * 0.12;
    }
    function resize() {
      if (!fieldCanvas || !ctx) return;
      const rect = hero.getBoundingClientRect();
      W = rect.width; H = Math.max(rect.height, window.innerHeight);
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      fieldCanvas.width = Math.round(W * dpr);
      fieldCanvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      gap = W < 700 ? 28 : 30;
      cols = Math.ceil(W / gap) + 2; rows = Math.ceil(H / gap) + 2;
      if (reduceDraw) draw(0);
    }
    function draw(t) {
      if (!ctx) return;
      ctx.clearRect(0, 0, W, H);
      const cyber = html.dataset.cyber === 'b';
      const time = t * 0.00016;
      const mrad = W < 700 ? 150 : 260;
      for (let iy = 0; iy < rows; iy++) {
        for (let ix = 0; ix < cols; ix++) {
          const bx = ix * gap - gap * 0.5;
          const by = iy * gap - gap * 0.5;
          const nx = ix * 0.085 + Math.sin(time * 0.7 + iy * 0.15) * 0.25;
          const ny = iy * 0.085 + Math.cos(time * 0.5 + ix * 0.12) * 0.25;
          let n = fbm(nx + time, ny - time * 0.6);
          const dx = bx - mx, dy = by - my;
          const d2 = dx * dx + dy * dy;
          const infl = Math.exp(-d2 / (mrad * mrad));
          n = n + infl * 0.55 + (1 - infl) * 0.0;
          const centered = n - 0.5;
          const energy = clamp(Math.abs(centered) * 3.0, 0, 1);
          const leftFade = (0.16 + 0.84 * clamp((bx / W - 0.2) / 0.42, 0, 1)) * (W < 700 ? 0.55 : 1);
          const size = (0.8 + energy * 5.4) * (0.72 + 0.28 * leftFade);
          const drift = Math.sin(time * 2 + ix * 0.4 + iy * 0.3) * 2.2;
          const px = bx + drift * (0.3 + energy);
          const py = by + Math.cos(time * 1.6 + iy * 0.5) * 1.6;
          const isAccent = (n > 0.705) || (infl > 0.56 && centered > 0.01);
          if (isAccent) {
            const a = ((0.13 + energy * 0.42) * leftFade).toFixed(3);
            ctx.fillStyle = cyber
              ? (n > 0.865 ? `rgba(255,46,136,${a})` : `rgba(0,168,200,${a})`)
              : `rgba(29,57,255,${((0.12 + energy * 0.4) * leftFade).toFixed(3)})`;
          } else {
            const a = ((0.06 + energy * 0.22) * leftFade).toFixed(3);
            ctx.fillStyle = cyber ? `rgba(15,19,32,${a})` : `rgba(22,22,21,${a})`;
          }
          ctx.fillRect(px - size / 2, py - size / 2, size, size);
        }
      }
    }
    let lastDraw = 0;
    function loop(now) {
      if (!running) return;
      rafId = requestAnimationFrame(loop);
      // ~30 fps is plenty for a background field (same budget as the login gate canvas)
      if (now - lastDraw < 33) return;
      lastDraw = now;
      const t = now - t0;
      if (tmx < -900) { tmx = W * 0.68; tmy = H * 0.42; mx = tmx; my = tmy; }
      mx = lerp(mx, tmx, 0.05); my = lerp(my, tmy, 0.05);
      draw(t);
    }
    function start() {
      if (!ctx || !motionOn || reduceDraw) return;
      if (!visible || running) return;
      running = true;
      rafId = requestAnimationFrame(loop);
    }
    function stop() {
      running = false;
      if (rafId) cancelAnimationFrame(rafId);
      rafId = null;
    }
    function init() {
      if (!fieldCanvas) return;
      ctx = fieldCanvas.getContext('2d');
      resize();
      if (!motionOn) {
        reduceDraw = true;
        mx = W * 0.68; my = H * 0.42;
        draw(0);
        return;
      }
      reduceDraw = false;
      const io = new IntersectionObserver(en => {
        visible = en[0].isIntersecting;
        if (visible && !document.hidden) start(); else stop();
      }, { threshold: 0.02 });
      io.observe(hero);
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) stop(); else if (visible) start();
      });
      hero.addEventListener('pointermove', e => {
        const r = hero.getBoundingClientRect();
        tmx = e.clientX - r.left; tmy = e.clientY - r.top;
      }, { passive: true });
      start();
    }
    function drawOnce() { if (ctx) { reduceDraw = true; mx = W * 0.68; my = H * 0.42; draw(0); } }
    function setMotion(on) {
      if (!ctx) return;
      if (on) {
        reduceDraw = false;
        resize();
        if (visible && !document.hidden) start();
      } else {
        stop();
        drawOnce();
      }
    }
    return { init, resize, drawOnce, setMotion };
  })();

  /* ------------------------------------------------------------
     9. Scroll engine: single rAF loop
     ------------------------------------------------------------ */
  let scrollRaf = null;
  let ticking = false;
  const sectionEls = { research: qs('#research'), systems: qs('#systems'), ideas: qs('#ideas'), methods: qs('#methods'), about: qs('#about') };
  const navLinks = qsa('.nav-links a');
  const indexLinks = qsa('.index a');

  function setActiveSection(id) {
    navLinks.forEach(a => {
      const on = a.getAttribute('href') === '#' + id;
      a.classList.toggle('active', on);
      if (on) a.setAttribute('aria-current', 'location'); else a.removeAttribute('aria-current');
    });
    indexLinks.forEach(a => {
      const on = a.dataset.index === id;
      a.classList.toggle('active', on);
      if (on) a.setAttribute('aria-current', 'location'); else a.removeAttribute('aria-current');
    });
  }
  setActiveSection('top');

  const sectionIO = new IntersectionObserver(entries => {
    entries.forEach(en => {
      if (en.isIntersecting) setActiveSection(en.target.id);
    });
  }, { rootMargin: '-42% 0px -52% 0px', threshold: 0 });
  Object.values(sectionEls).forEach(el => el && sectionIO.observe(el));
  const heroIO = new IntersectionObserver(entries => {
    entries.forEach(en => { if (en.isIntersecting) setActiveSection('top'); });
  }, { rootMargin: '-42% 0px -52% 0px', threshold: 0 });
  heroIO.observe(hero);

  function scrollFrame() {
    ticking = false;
    if (!motionOn) return;
    const y = window.scrollY;
    const vh = window.innerHeight;
    const maxY = Math.max(1, document.documentElement.scrollHeight - vh);
    const p = clamp(y / maxY, 0, 1);

    progressBar.style.setProperty('--progress', p.toFixed(4));

    // nav scrolled state (the bar stays visible; language and motion controls live in it)
    nav.classList.toggle('scrolled', y > 24);

    // hero parallax + fade
    if (y < vh * 1.15) {
      if (heroInner) {
        heroInner.style.transform = `translate3d(0, ${(y * 0.14).toFixed(1)}px, 0)`;
        heroInner.style.opacity = String(clamp(1 - y / (vh * 0.78), 0, 1).toFixed(3));
      }
      if (fieldCanvas) fieldCanvas.style.transform = `translate3d(0, ${(y * 0.22).toFixed(1)}px, 0)`;
    }

    updatePaperFocus();

    // pinned horizontal research
    if (pinActive && pinDist > 0) {
      body.classList.toggle('pin-active', y > pinTop - 12 && y < pinTop + pinDist + 12);
      const local = clamp((y - pinTop) / pinDist, 0, 1);
      const stopCount = Math.max(1, panStops.length - 1);
      const scaled = local * stopCount;
      const i0 = Math.min(stopCount - 1, Math.floor(scaled));
      const frac = scaled - i0;
      const travel = lerp(panStops[i0], panStops[i0 + 1], frac);
      researchTrack.style.setProperty('--tx', (-travel).toFixed(2) + 'px');
      researchBar && researchBar.style.setProperty('--rprog', local.toFixed(4));
      const idx = Math.min(totalPapers - 1, Math.round(scaled));
      setPaperCounter(idx);
    } else {
      body.classList.remove('pin-active');
      updateCounterFromScrollLeft();
    }

    // methods progress rail + dark nav state
    if (methodSection) {
      const r = methodSection.getBoundingClientRect();
      const local = clamp((vh * 0.55 - r.top) / r.height, 0, 1);
      methodSection.style.setProperty('--mprog', clamp((vh - r.top) / (r.height + vh * 0.2), 0, 1).toFixed(4));
      if (methodRailFill) methodRailFill.style.setProperty('--mprog', clamp((vh - r.top - vh * 0.25) / (r.height * 0.78), 0, 1).toFixed(4));
      const darkNow = r.top <= vh * 0.42 && r.bottom >= vh * 0.42;
      nav.classList.toggle('on-dark', darkNow);
      body.classList.toggle('on-dark', darkNow);
      if (cursor) cursor.classList.toggle('on-dark', darkNow);
    }

    // hero canvas visibility not needed (IntersectionObserver handles)
  }

  function onScroll() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(scrollFrame);
  }

  let scrollLoopStarted = false;
  function startScrollLoop() {
    if (scrollLoopStarted) return;
    scrollLoopStarted = true;
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onResize, { passive: true });
    onScroll();
  }
  let resizeTimer = null;
  function onResize() {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      computePin();
      Field.resize();
      if (motionOn) onScroll();
    }, 160);
  }

  /* ------------------------------------------------------------
     10. Controls: prev / next, keyboard on track
     ------------------------------------------------------------ */
  const btnPrev = qs('#paperPrev'), btnNext = qs('#paperNext');
  if (btnPrev) btnPrev.addEventListener('click', () => goToPaper(Math.max(0, currentPaper - 1)));
  if (btnNext) btnNext.addEventListener('click', () => goToPaper(Math.min(totalPapers - 1, currentPaper + 1)));
  if (researchTrack) {
    researchTrack.addEventListener('scroll', () => {
      if (pinActive) return;
      requestAnimationFrame(updateCounterFromScrollLeft);
    }, { passive: true });
    researchTrack.addEventListener('keydown', e => {
      if (e.key === 'ArrowRight') { e.preventDefault(); goToPaper(currentPaper + 1); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); goToPaper(currentPaper - 1); }
    });
  }

  /* ------------------------------------------------------------
     11. Loader choreography
     ------------------------------------------------------------ */
  let loaderDone = false;
  function finishLoader() {
    if (loaderDone) return;
    loaderDone = true;
    if (loader) loader.classList.add('done');
    body.classList.remove('loading');
    body.classList.add('ready');
    setTimeout(() => { if (loader) loader.style.display = 'none'; }, 1150);
  }
  function runLoader() {
    if (!motionOn || !loader) {
      if (loader) loader.style.display = 'none';
      body.classList.add('ready');
      return;
    }
    body.classList.add('loading');
    const countEl = qs('#loaderCount');
    const barEl = qs('#loaderBar');
    const dur = 900;
    const start = performance.now();
    function tick(now) {
      const t = clamp((now - start) / dur, 0, 1);
      const e = easeOutCubic(t);
      if (countEl) countEl.textContent = String(Math.round(e * 100)).padStart(3, '0');
      if (barEl) barEl.style.setProperty('--l', e.toFixed(3));
      if (t < 1) requestAnimationFrame(tick);
      else setTimeout(finishLoader, 160);
    }
    requestAnimationFrame(tick);
    setTimeout(finishLoader, 2200);
  }

  /* ------------------------------------------------------------
     12. Motion toggle
     ------------------------------------------------------------ */
  function applyMotionState(animateLoader) {
    html.classList.toggle('reduced', !motionOn);
    if (motionToggle) {
      motionToggle.textContent = motionOn ? 'MOTION ON' : 'MOTION OFF';
      motionToggle.setAttribute('aria-pressed', String(motionOn));
    }
    if (!motionOn) {
      // calm mode: show everything immediately
      revealEls.forEach(el => el.classList.add('in'));
      qsa('.num-value').forEach(el => {
        const d = parseInt(el.dataset.decimals || '0', 10);
        el.textContent = formatCount(parseFloat(el.dataset.count), d, el.dataset.prefix || '', el.dataset.suffix || '');
      });
      researchPin.style.removeProperty('--pin-dist');
      researchPin.style.height = '';
      researchTrack.style.removeProperty('--tx');
      if (methodRailFill) methodRailFill.style.setProperty('--mprog', '1');
      progressBar.style.setProperty('--progress', '0');
      html.classList.remove('has-cursor');
      if (loader) loader.style.display = 'none';
      body.classList.remove('loading');
      body.classList.add('ready');
      body.classList.remove('on-dark', 'pin-active');
      if (nav) nav.classList.remove('on-dark');
      if (cursor) cursor.classList.remove('on-dark');
      papers.forEach(p => p.style.removeProperty('--off'));
      Field.drawOnce && Field.drawOnce();
    } else {
      html.classList.add('has-cursor');
      computePin();
      ticking = false;
      requestAnimationFrame(scrollFrame);
    }
  }

  if (motionToggle) {
    motionToggle.addEventListener('click', () => {
      motionOn = !motionOn;
      try { localStorage.setItem('archive-motion', motionOn ? 'on' : 'off'); } catch (e) {}
      applyMotionState(false);
      Field.setMotion(motionOn);
      if (motionOn) {
        // restart every rAF loop that paused while motion was off, otherwise the custom
        // cursor ring freezes where it was clicked (on this very button) and, when the page
        // booted with motion off, scroll-driven effects never listen for scroll again.
        startScrollLoop();
        updateCursorLoop();
        revealEls.forEach(el => { if (!el.classList.contains('in')) revealIO.observe(el); });
        ticking = false;
        requestAnimationFrame(scrollFrame);
      }
    });
  }

  /* ------------------------------------------------------------
     13. Boot
     ------------------------------------------------------------ */
  function initImages() {
    qsa('.paper-fig img, .sys-media img').forEach(img => {
      const mark = () => img.classList.add('loaded');
      if (img.complete && img.naturalWidth) mark(); else img.addEventListener('load', mark, { once: true });
      if (!img.complete) img.addEventListener('load', () => { computePin(); }, { once: true });
    });
  }

  function initCyberUI() {
    const hero = qs('#hero');
    if (hero && !qs('.hero-hud')) {
      const hud = document.createElement('div');
      hud.className = 'hero-hud';
      hud.setAttribute('aria-hidden', 'true');
      hud.innerHTML =
        '<div class="hud-head"><i></i><span>SYS // ONLINE</span></div>' +
        '<div class="hud-row"><span>LAT</span><b>32.06 N</b></div>' +
        '<div class="hud-row"><span>LON</span><b>118.56 E</b></div>' +
        '<div class="hud-row"><span>NODE</span><b>NJUPT-AI</b></div>' +
        '<div class="hud-row"><span>ARCHIVE</span><b>06 / 06</b></div>' +
        '<div class="hud-signal"><i></i><i></i><i></i><i></i><i></i><i></i></div>';
      hero.appendChild(hud);
    }
    // light -> dark handoff strip between Ideas (03) and Methods (04)
    const methods = qs('#methods');
    if (methods && !qs('.sector-bridge')) {
      const bridge = document.createElement('div');
      bridge.className = 'sector-bridge';
      bridge.setAttribute('aria-hidden', 'true');
      bridge.innerHTML =
        '<div class="container bridge-inner">' +
          '<div class="bridge-tag mono"><i></i><span class="bt-code">// 03 → 04</span><span class="bt-name">SIGNAL HANDOFF</span></div>' +
          '<div class="bridge-track"><span></span><span></span></div>' +
          '<div class="bridge-tag bridge-tag-r mono"><span class="bt-name">ENTERING DARK SECTOR</span><span class="bt-code">NIGHT_MODE</span><i></i></div>' +
        '</div>';
      methods.parentNode.insertBefore(bridge, methods);
    }
  }

  function boot() {
    applyLanguage(lang, { initial: true });
    initCyberUI();
    initCursor();
    initMagnetic();
    initTilt();
    initImages();
    if (!motionOn) {
      applyMotionState(false);
      Field.init();
      return;
    }
    applyMotionState(true);
    if (revealIO) revealEls.forEach(el => { if (!el.classList.contains('in')) revealIO.observe(el); });
    Field.init();
    computePin();
    startScrollLoop();
    runLoader();
    updateCursorLoop();
    // re-measure after fonts/images settle
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { computePin(); if (motionOn) onScroll(); });
    window.addEventListener('load', () => { computePin(); if (motionOn) onScroll(); });
  }

  let cursorLoopActive = false;
  function updateCursorLoop() {
    if (!motionOn || cursorLoopActive) return;
    cursorLoopActive = true;
    const loop = () => {
      if (!motionOn) { cursorLoopActive = false; return; }
      updateCursor();
      requestAnimationFrame(loop);
    };
    loop();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

})();
