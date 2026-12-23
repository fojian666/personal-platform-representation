/* ============================================================
   INDEX / Research Archive — Bilingual Content Data
   Decoupled from main.js for cleaner maintenance & caching.
   ============================================================ */
(() => {
  'use strict';

  const PAPER_DATA_ZH = {
    p1: {
      num: "01",
      kicker: "空间模拟 / GIS",
      title: "ParcelBridge-CA",
      subtitle: "融合规划审批文本与元胞自动机的城市扩展模拟研究",
      status: "投稿包完成",
      img: "assets/img/p1-parcelbridge.webp",
      pdf: "papers/p1-parcelbridge-ca.pdf",
      video: "videos/p1-parcelbridge.mp4",
      videoPreview: "videos/p1-parcelbridge-preview.mp4",
      videoCaption: "演示视频：ParcelBridge-CA 语义-空间解耦流水线、三大洲六城尺度对齐与 0.95√s_c 多地类校准（30s）。",
      alt: "ParcelBridge-CA 框架总览图",
      caption: "Figure: ParcelBridge-CA architecture, English submission pack.",
      problem: "土地的变化常常先写在纸上：一纸施工许可、一份供地批文，已经透露哪块地将在何时醒来。传统元胞自动机却只读历史覆被与区位因子，看不见这些尚未落地的意图。把大模型直接请进来，又会撞上三重暗礁：它会编造坐标；批文的空间载体、时间窗与新增斑块尺度彼此错位；老城翻修的存量噪声与多地类的维持惯性，又会淹没真正的外围信号。怎样让纸面上的“已批未建”，在格网里被准确认出？",
      approach: [
        "让语义与空间各司其职：本地 Qwen3-4B 只读懂批文里的开发意向并指出原句；坐标投影、地块关联、审批时窗与生态红线，全交给确定性的 GIS。任何一步校验失败，文本权重便归零，退回无文本的基线；台账已有规范法定工程代码时，不惊动模型。",
        "先辨认土地以何种形态生长：看训练期的转化富集比 E[R] 与新增斑块尺度——细碎处绑定法定地块，连片处改以 150 m 点位缓冲；审批记录再按中窗对齐，既追得上施工，也等得起滞后。",
        "为惯性搭一座桥：在多地类 FLUS-CA 里，由背景维持概率定出 0.95√s_c 的平方根校准，让外围获批地块越过原类的维持门槛，而不必逐城重新调参。"
      ],
      metrics: [
        ["+153.6%", "斯塔滕岛二类 CA FoM 上界（叠加 Qwen3-4B）；基础方案 +145.9%"],
        ["0.3035", "墨尔本二类 CA FoM，越过逐像元 LLM-CA 基线"],
        ["+143.4% 至 +243.3%", "奥斯汀多地类 Type-FoM 提升区间（零缺口收敛 / 马尔可夫 1,000 轮）"],
        ["p = 0.0017", "连云港区级汇总与无文本基准 TOST 等价；跳过汇总后 +35.4%"]
      ],
      output: "从斯塔滕岛到墨尔本，从奥斯汀到连云港——六个研究区、三大洲，同一套评测。附发明专利申请文件、软件著作权 V1.0 与 14 套期刊投稿包；112/112 条主张都可回到原始 JSON。",
      tags: ["元胞自动机", "审批文本", "Qwen3-4B", "PostGIS", "0.95√s_c 校准"]
    },
    p2: {
      num: "02",
      kicker: "3D 视觉 / 空间推理",
      title: "Verso",
      subtitle: "单图遮挡感知物体落位的嵌套可行距离场",
      status: "工作论文 / 初稿（10 页）",
      img: "assets/img/p2-verso.webp",
      pdf: "papers/p2-verso.pdf",
      video: "videos/p2-verso.mp4",
      videoPreview: "videos/p2-verso-preview.mp4",
      videoCaption: "演示视频：Verso 单图遮挡感知落位与真实桌面零重训推演（ICME 2027 Demo）。",
      alt: "Verso 单图遮挡感知落位与一步微移示意",
      caption: "Figure: occlusion-aware placement and one-step correction on real tabletop data.",
      problem: "单张已校准的桌面照片，只肯交出桌面平面与可见的轮廓；每一件遮挡物的背面厚度、每一段被挡住的桌沿，都藏在同一族与图像相符的三维场景里。二维落位网络看不见厚度，像素级深度损失对不可见的背面又给不出梯度。能不能只借“放得成或放不成”的联合反馈，一步找到那个桌面容得下、物体碰不着、正面商标仍看得见的位置？",
      approach: [
        "把几何写进距离：用解析相机几何、不学一个参数地算出桌面包含与正面可见度；再用有符号欧氏距离变换 sEDT，把层层嵌套的安全区化成零交叉的距离场，让排序与一步微移在一枚 CPU 核心上完成。",
        "向看不见的地方要厚度：让联合落位的成败直接监督那层不可见的背面厚度包络（六维几何厚度包络），绕过像素级深度监督照不到的死角。",
        "在噪声里站稳：轻量接触射线融合与解析高斯误差传播，接住真实单目深度的抖动；未见过的尺寸、杂乱的实拍桌面，依然不晃。"
      ],
      metrics: [
        ["+7 至 +13 pp", "Hit@1 超过二维、VLM 与单目深度基线"],
        ["4.1 ms", "单核 CPU 完成排序与一步修正"],
        ["×2 以上", "大尺寸商品盒的一步修正成功率翻倍有余"],
        ["0 重训", "冻结权重即可跨相机迁移，无需 RGB-D 真值"]
      ],
      output: "在 YCB-Video、HOPE 与 NOCS REAL275 上走过一遍；零重训、纯 CPU / MPS 推理，可复现实验记录按需展开。",
      tags: ["可行距离场", "sEDT", "遮挡推理", "YCB-Video", "不确定性传播"]
    },
    p3: {
      num: "03",
      kicker: "机器人 / 桌面重排",
      title: "AnisoShift",
      subtitle: "利用观测射线不对称性的单视角桌面推挤落位规划",
      status: "在投 / 审稿中",
      img: "assets/img/p3-anisoshift.webp",
      pdf: "papers/p3-anisoshift.pdf",
      video: "videos/p3-anisoshift.mp4",
      videoPreview: "videos/p3-anisoshift-preview.mp4",
      videoCaption: "演示视频：AnisoShift 真实 RGB-D 桌面推挤对比、三侧观测射线余量与 7-DoF Franka 闭环推演（30s）。",
      alt: "AnisoShift 观测射线不对称与局部推挤规划示意",
      caption: "Figure: hidden-back clashes and safe make-room pushes on NOCS and HOPE scenes.",
      problem: "在杂乱桌面上只凭一帧 RGB-D 为物体腾一处落位，是一个两难：忽略遮挡后方的碰撞，余量便为零；各向同性地膨胀，又把通道堵死。真实世界里，可见性的缺口沿视线方向拉得很长、呈强不对称——能否把这份方向性写进几何与线性规划，用最小的推挤代价，换一个安全的落位？",
      approach: [
        "三侧射线余量：从真实 RGB-D 里估计物体背后与两侧 scene-disjoint 的支持缺口，把它们写成固定法向的凸多边形约束，保住观测射线的不对称。",
        "单调主动集线性规划：让余量进入线性规划，求最小推挤；若不可行，由 Phase-I 对偶引导局部分离轴修复；再用扫掠足迹图确认推挤顺序无环。",
        "系统级验证：在 HOPE-val 与 NOCS REAL275 的真实桌面、浮空推杆，以及 100 个场景的 7-DoF Franka 仿真里，走完端到端闭环。"
      ],
      metrics: [
        ["+19.25 pp", "端到端成功率对比各向同性基线（±12 cm 内）"],
        ["4.50×", "真实数据中，背后支持缺口相对侧向的最大宽度比"],
        ["+21.9 pp", "Franka 严格成功提升；扰动减少 93%–95%"],
        ["13-54 ms", "NOCS / HOPE 场景的规划耗时"]
      ],
      output: "投稿包里附中英文对照精读稿、三位盲审专家意见，以及一份法证一致性审计报告。",
      tags: ["RGB-D", "线性规划", "遮挡推理", "桌面重排", "Franka 仿真"]
    },
    p4: {
      num: "04",
      kicker: "扩散模型 / 概念擦除",
      title: "CentraGate",
      subtitle: "突破扩散模型连续概念擦除三难困境的均值中心化双尺度门控投影",
      status: "稿件 / 修改中",
      img: "assets/img/p4-centragate.webp",
      pdf: "papers/p4-centragate.pdf",
      video: "videos/p4-centragate.mp4",
      videoPreview: "videos/p4-centragate-preview.mp4",
      videoCaption: "演示视频：CentraGate 真实 SDXL/SD 1.5 埃菲尔铁塔目标擦除、T=100~1000 未见概念零误伤、DINOv2 扩展曲线与双尺度门控机制（30s）。",
      alt: "CentraGate 与基线在未见提示保真、组合保留、改写擦除上的定性对比",
      caption: "Figure: real SD 1.5 and SDXL generations under T = 100 and T = 1000 erasure banks.",
      problem: "真正部署时，概念库总是越擦越长，T 远大于 1，而模型不能重训：闭式线性权重编辑会撞上“线性张成天花板”，未见过的概念随之失真，图像保真一并滑落；整句语义过滤会误伤共现的保留实体；只改 token 的门控又漏掉改写的间接指代。能不能冻结 U-Net，只在推理期亮起门控，同时做到擦得掉、保得住、可恢复？",
      approach: [
        "“线性张成墙”：证明任意线性交叉注意力权重编辑，在连续擦除下都会落到同一堵不可见概念失真墙；并给出 60 秒可读完的诊断证明。",
        "均值中心化双尺度门控：在 500 条不交叠的无标签短语上估计均值、移去 CLIP 各向异性的锥；token 级的局部定位护住共现实体，EOS 的全局归因捕捉无词面重叠的改写。",
        "O(1) 精确选择性恢复：模块化概念库只要删去对应的一行，那个概念便完整归来，对其余 T-1 个概念零干扰；门控开销只添 +1.44 ms（0.11%）。"
      ],
      metrics: [
        ["0.9421 vs 0.8022", "T=100 未见提示 ImgSim，对比 DP-PriorLock（p=0.0001）"],
        ["+0.0770", "组合保留 CompR：0.2729 对 0.1960（p=0.0001）"],
        ["0.2184→0.1946", "改写提示上的擦除指标 Para（SD 1.5，T=100）"],
        ["0.97-0.98", "T 从 10 到 100，未见提示保真几乎不随库增大而走低"]
      ],
      output: "在真实 SD 1.5 / SDXL 上生成评测：T=100 时 480 张 512×512 图像、独立 CLIP-ViT-B/32；U-Net 权重 100% 冻结。",
      tags: ["扩散模型", "概念擦除", "CLIP 各向异性", "子空间投影", "零权重编辑"]
    },
    p5: {
      num: "05",
      kicker: "NLP / 讽刺识别",
      title: "UNMUTE",
      subtitle: "超越阈值：用稀疏 MLP 掩码让大语言模型中的反讽重新发声",
      status: "投稿版 / 合作完成",
      img: "assets/img/p5-unmute.webp",
      pdf: "papers/p5-unmute.pdf",
      video: "videos/p5-unmute.mp4",
      videoPreview: "videos/p5-unmute-preview.mp4",
      videoCaption: "演示视频：UNMUTE 128 条无标签提示偏移检测、末层稀疏 MLP 掩码与跨十检查点净纠正结果（30s）。",
      alt: "UNMUTE 稀疏 MLP 掩码与读出分数重排机制示意",
      caption: "Figure: Beyond the Threshold, UNMUTE sparse MLP mask overview.",
      problem: "指令微调之后，模型本可以把讽刺样例排得更准，默认阈值下的 F1 反而更低：分数像潮水一样整体偏移，默认决策把许多反讽按成了字面义。能否不更新任何权重，也不为每个模型重新标注数据，只把这道偏移轻轻拨回？",
      approach: [
        "带符号的激活加权读出投影：只需 128 条无标签提示，便判定分数偏移的方向；再按带符号的激活加权读出投影，为最后一层 MLP 单元排定次序。",
        "一枚固定稀疏掩码：选定固定大小的稀疏掩码，跨所有输入保持不变，不改模型权重；明文提示、4-bit NF4 量化与任务标签下都可落子。",
        "跨基座与跨协议：三个反讽基准、十个检查点、多个基座家族；并坦率检验这份收益对读出协议的依赖。"
      ],
      metrics: [
        ["+45,530", "十个检查点合计，净纠正的严格反转次数"],
        ["+6.59 pp", "平衡准确率提升（总准确率 -1.14）"],
        ["128 条", "无标签提示即可定偏移方向与掩码"],
        ["1.10 倍", "净纠正量超过所测的 Residual Steering 基线"]
      ],
      output: "附补充材料与可复现实验配置；这份收益明确依赖读出协议，我们只把它写成有条件的回升，而非无条件的普适提升。",
      tags: ["讽刺识别", "MLP 干预", "稀疏掩码", "阈值偏移", "跨基座"]
    },
    p6: {
      num: "06",
      kicker: "NLP / 情感评测",
      title: "Relief",
      subtitle: "How You Ask Changes What You Measure: 大模型释然判断中的读出依赖",
      status: "工作论文 / 初稿完成",
      pdf: "papers/p6-relief.pdf",
      img: "assets/img/p6-readout.webp",
      video: "videos/p6-relief.mp4",
      videoPreview: "videos/p6-relief-preview.mp4",
      videoCaption: "演示视频：VCB-150 最小对不对称、M1 二元到 M2 细粒度读出跃升、结构化事实闭合与外部语料验证（30s）。",
      alt: "四阶段行为协议诊断总览：VCB-150 最小对、M1/M2 读出、结构化事实检查与外部验证",
      caption: "Figure: four-stage behavioral protocol diagnostic — VCB-150 minimal pairs, M1/M2 readouts, structured elicitation, and external validation (draft).",
      problem: "同一场暴雨，落在两个人身上是两种天气：盼着团聚的人听见失望，厌倦应酬的人听见释然。故事、定义、六个情绪词都未改，只把“正 / 负”二选一换成从六种具体情绪里挑一个，判断便翻了面。是模型没有读懂，还是提问的方式，悄悄改写了被测量的东西？",
      approach: [
        "VCB-150 最小对：30 个日常场景 × 5 种条件，共 150 题；表面负面的事件不动，只改主角先前的处境，配成负担取消（NEG-CANCEL）、正向非典型（POS-ATYP）、负面叠加（NEG-COMP）与规范对照。10 位读者答两份问卷，分清“相较未发生的反事实变化”与“事件之后的整体感受”。",
        "四阶段行为诊断：二元与思维链基线（Exp 1）→ 同一张六情绪词表下的 M1 二元与 M2 细粒度映射（Module 1）→ 同轮结构化事实诱发 PriorState / EventEffect / FinalValence（Module 2）→ 外部语料 crowd-enVENT 1,200 条与 EBS 150 事件 × 5 情绪（Module 3）。",
        "把代价与边界一并摊开：90 条负面标签对照逐题数 wrong→right / right→wrong；比较 AUROC、F1 与阈值扫描上界；再查第四模型家族 Phi-4-14B、提示改写、OLMo-2 从基座到 SFT→DPO→Instruct 的轨迹、13 情绪扩展与量化稳健性。"
      ],
      metrics: [
        ["83.3%–100% → 0%–50%", "四种对照近乎饱和；负担取消 NEG-CANCEL 却跌到 0%–50%（二元与思维链基线）"],
        ["+23.3 至 +40.0 pp", "同故事、同六情绪词表：M1 二元 → M2 细粒度在 3/4 核心模型上回升；NEG-CANCEL 零题级回退"],
        ["0 / 20–22", "同轮结构化事实检查：中间事实全对且终答可解析时，三个改进模型的最终极性错误数"],
        ["88.9% vs 52.1%", "crowd-enVENT 上 Mistral-7B 的 M2 极性准确率与精确释然召回率：极性对了，仍可能认错具体情绪"]
      ],
      output: "VCB-150、crowd-enVENT（1,200 条，7 模型 4 家族）与 EBS（150 事件 × 5 情绪，3,000 次评估）三方会合；并附协议依赖评测的报告规范。行为层面的诊断，未改权重或激活；初稿完成，尚未投稿。",
      tags: ["读出依赖", "最小对", "结构化诱发", "构念效度", "外部验证"]
    },
    p7: {
      num: "07",
      kicker: "多智能体 / 文本溯源",
      title: "CrossProbe",
      subtitle: "Same Facts, Same Source? 受限访问下的多智能体文本依赖交叉探测",
      status: "工作论文 / 完整成稿",
      pdf: "papers/p7-crossprobe.pdf",
      img: "assets/img/p7-crossprobe.webp",
      video: "videos/p7-crossprobe.mp4",
      videoPreview: "videos/p7-crossprobe-preview.mp4",
      videoCaption: "演示视频：受限访问交叉探测协议、主测试 AUROC 与 2×2 角色互换消融、9 配置跨家族稳健性与分诊结论（30s）。",
      alt: "受限访问接口与 CrossProbe 单轮双向交叉探测协议总览：私有报道、摘要加四条非标题具体细节与固定 8 次互验",
      caption: "Figure 1: Restricted-access interface and CrossProbe one-round reciprocal protocol — each agent holds one private article (<=768 tokens), exposes a summary plus 4 concrete non-headline details, and cross-verifies peer details under an 8-call budget.",
      problem: "两篇报道可以在所有主要事实上完全一致，却来自各自独立的采写。当每个本地智能体只能私有持有单篇报道、协调者无法集中读取全文时，仅靠简短公开摘要很难区分“同源改写”与“独立报道”。我们形式化定义了受限访问文本溯源探测问题，并追问：双向细节交叉验证能否显著提升排序，以及排序提升是否足以支撑自动合并？",
      approach: [
        "CrossProbe 单轮双向协议：每个智能体私有持有单篇报道（≤768 词元），仅公开摘要与 4 条具体、非标题的细粒度事实槽位，并在固定 8 次调用预算下对同伴提出的细节做双向交叉核验。",
        "跨家族严格评测：在自然同事件新闻对（Main Test N=97，81 簇）及两套外部迁移子集（Ext-Det N=89、Ext-Unl 9+/19-）上，横向评测 9 组开源配置（8 个不同检查点、覆盖 Qwen2.5 / Qwen3 / OLMo / Phi / Mistral 五大族系），并与同披露被动基线、匹配预算通用探测及 AlignScore（Track A）系统对比。",
        "机制消融与分诊边界：通过 Qwen2.5-7B 与 OLMo-7B 的 2×2 提取器—核验器角色互换与有效槽位覆盖消融，证明受限访问性能主要由提取质量与有效槽位覆盖驱动；同时以训练集冻结阈值检验严格自动合并门控，明确将“事实佐证、成对排序、自动合并”三层决策解耦。"
      ],
      metrics: [
        ["70.92% vs 62.21%", "9 配置宏平均 AUROC：9/9 胜 AlignScore (+8.71 pp)，9/9 胜被动基线 (+6.61 pp)"],
        ["82.27% vs 71.20%", "主模型 Qwen2.5-7B (BF16) Main Test AUROC，显著领先 LLM Judge 与通用探测 (70.23%)"],
        ["96.63% (86/89)", "主模型外部检出集 Ext-Det 召回率；外部未链接集 Ext-Unl AUROC 达 94.74%"],
        ["1 / 9 配置通过", "严格自动合并联合门控（且置信区间跨零）：证明应部署为人工分诊层而非无监督自动合并"]
      ],
      output: "工作论文完整成稿（含 ACL 匿名版、UNMUTE 风格英文署名版与中文 KaTeX 复刻版），覆盖 9 组开源配置、2×2 机制消融与受限访问溯源三轴报告规范。",
      tags: ["受限访问溯源", "单轮 8 次互验", "9 配置 5 模型家族", "2×2 角色消融", "分诊与合并解耦"]
    }
  };

  const PAPER_DATA_EN = {
    p1: {
      num: "01",
      kicker: "Spatial Simulation / GIS",
      title: "ParcelBridge-CA",
      subtitle: "Fusing planning-permit text with cellular automata for urban expansion simulation",
      status: "Submission package ready",
      img: "assets/img/p1-parcelbridge.webp",
      pdf: "papers/p1-parcelbridge-ca.pdf",
      video: "videos/p1-parcelbridge.mp4",
      videoPreview: "videos/p1-parcelbridge-preview.mp4",
      videoCaption: "Demo video: ParcelBridge-CA decoupled LLM–PostGIS pipeline, six-city scale alignment, and 0.95√s_c multi-class calibration (30s).",
      alt: "ParcelBridge-CA framework overview",
      caption: "Figure: ParcelBridge-CA architecture, English submission pack.",
      problem: "Land changes first on paper: a construction permit, a land-supply approval already whispers where and when the next parcel will wake. Conventional cellular automata read only historical cover and locational drivers; they cannot hear intentions not yet built. Inviting a large language model in directly runs onto three reefs: it invents coordinates; the spatial carrier, time window, and new-patch scale of permits fall out of step; and infill renovation plus strong persistence across land classes drowns the true peripheral signal. Can the “approved but not yet built” on paper be recognised, accurately, in the grid?",
      approach: [
        "Let meaning and space keep to their own work: a local Qwen3-4B only reads development intent and quotes the source line; coordinate projection, parcel linkage, permit windows, and ecological red lines stay entirely with deterministic GIS. If any check fails, the text weight falls to zero and the no-text baseline returns; when statutory codes already exist in the ledger, the model is never woken.",
        "Read how the land grows before modelling it: from the training-period enrichment ratio E[R] and new-patch scale, fragmented growth binds to statutory parcels while contiguous sprawl takes a 150 m point buffer; permit records align to a middle window, close enough to construction yet patient with its lag.",
        "Build a bridge across inertia: in multi-class FLUS-CA, a square-root calibration 0.95√s_c set from background persistence lets permitted peripheral parcels cross their old-class threshold, without retuning for each city."
      ],
      metrics: [
        ["+153.6%", "Staten Island binary CA FoM upper bound (with Qwen3-4B); base variant +145.9%"],
        ["0.3035", "Melbourne binary CA FoM, past the per-pixel LLM-CA baseline"],
        ["+143.4% to +243.3%", "Austin multi-class Type-FoM gain (zero-gap convergence / Markov 1,000 rounds)"],
        ["p = 0.0017", "Lianyungang district aggregation equivalent to the no-text baseline (TOST); skipping aggregation gives +35.4%"]
      ],
      output: "From Staten Island to Melbourne, from Austin to Lianyungang—six study areas across three continents, one evaluation harness. With an invention patent application, software copyright V1.0, and 14 journal submission packages; all 112/112 claims trace back to raw JSON.",
      tags: ["Cellular automata", "Permit text", "Qwen3-4B", "PostGIS", "0.95√s_c calibration"]
    },
    p2: {
      num: "02",
      kicker: "3D Vision / Spatial Reasoning",
      title: "Verso",
      subtitle: "Nested feasible distance fields for occlusion-aware object placement from a single image",
      status: "Working paper / draft (10 pages)",
      img: "assets/img/p2-verso.webp",
      pdf: "papers/p2-verso.pdf",
      video: "videos/p2-verso.mp4",
      videoPreview: "videos/p2-verso-preview.mp4",
      videoCaption: "Demo video: Verso occlusion-aware placement and zero-retraining real tabletop rollout (ICME 2027 Demo).",
      alt: "Verso occlusion-aware placement and one-step correction",
      caption: "Figure: occlusion-aware placement and one-step correction on real tabletop data.",
      problem: "A single calibrated tabletop image gives up only the table plane and the visible contours; the back thickness of every occluder, the hidden edge of the table, live inside a family of 3D scenes consistent with that one picture. 2D placement networks cannot see thickness, and pixel-wise depth losses have zero gradient over the occluded back. Can joint success/failure feedback alone supervise a one-step placement that the table contains, collisions avoid, and the front label still shows?",
      approach: [
        "Write geometry into distance: analytic camera geometry gives table containment and front visibility with no learned parameter; a signed Euclidean distance transform (sEDT) then turns the nested safe region into a zero-crossing distance field, so ranking and one-step correction run on a single CPU core.",
        "Ask thickness of the unseen: joint placement success and failure supervise the unseen back-thickness envelope (a six-dimensional geometric thickness envelope) directly, slipping past the blind spot of pixel-wise depth supervision.",
        "Stand firm in noise: lightweight contact-ray fusion with analytic Gaussian error propagation absorbs the tremor of real monocular depth, staying steady on unseen sizes and cluttered real tables."
      ],
      metrics: [
        ["+7 to +13 pp", "Hit@1 over 2D, VLM and monocular-depth baselines"],
        ["4.1 ms", "Single-core CPU sorting and one-step correction"],
        ["More than 2x", "One-step correction success on large retail boxes, more than doubled"],
        ["Zero retraining", "Frozen weights transfer across cameras; no RGB-D ground truth needed"]
      ],
      output: "Tested across YCB-Video, HOPE and NOCS REAL275; zero retraining, CPU/MPS inference only, with reproducible experiment records available on request.",
      tags: ["Feasible distance field", "sEDT", "Occlusion reasoning", "YCB-Video", "Uncertainty propagation"]
    },
    p3: {
      num: "03",
      kicker: "Robotics / Tabletop Rearrangement",
      title: "AnisoShift",
      subtitle: "Exploiting viewing-ray asymmetry for single-view tabletop push-to-place planning",
      status: "Submitted / under review",
      img: "assets/img/p3-anisoshift.webp",
      pdf: "papers/p3-anisoshift.pdf",
      video: "videos/p3-anisoshift.mp4",
      videoPreview: "videos/p3-anisoshift-preview.mp4",
      videoCaption: "Demo video: AnisoShift real RGB-D tabletop push comparisons, three-sided viewing-ray margins, and 7-DoF Franka rollout (30s).",
      alt: "AnisoShift viewing-ray asymmetry and local push planning",
      caption: "Figure: hidden-back clashes and safe make-room pushes on NOCS and HOPE scenes.",
      problem: "To make room on a cluttered table from a single RGB-D frame is to stand between two failures: ignore collisions behind occlusion and the margin is zero; inflate isotropically and the corridor closes. In real scenes, the visibility deficit stretches along the viewing ray, strongly asymmetric. Can that directionality be written into geometry and a linear program—trading the fewest pushes for a safe place to land?",
      approach: [
        "Three-sided ray margins: scene-disjoint support deficits behind and beside each object are estimated from real RGB-D and written into fixed-normal convex-polygon constraints, keeping the viewing-ray asymmetry alive.",
        "Monotone active-set linear program: margins enter an LP for minimal pushes; when infeasible, Phase-I duals guide a local separating-axis repair, and a swept-footprint graph checks that the push order stays acyclic.",
        "System-level validation: an end-to-end closed loop on HOPE-val and NOCS REAL275 real tabletops, floating pushers, and 100-scene 7-DoF Franka rollouts."
      ],
      metrics: [
        ["+19.25 pp", "End-to-end success over isotropic baselines (within ±12 cm)"],
        ["4.50x", "Widest ratio of rear support deficit to lateral deficit in real data"],
        ["+21.9 pp", "Strict execution success on Franka; disturbances cut by 93%–95%"],
        ["13-54 ms", "Planning time on NOCS / HOPE scenes"]
      ],
      output: "The submission draft carries a bilingual close-reading note, three blind reviews, and a forensic consistency audit.",
      tags: ["RGB-D", "Linear programming", "Occlusion reasoning", "Tabletop rearrangement", "Franka simulation"]
    },
    p4: {
      num: "04",
      kicker: "Diffusion Models / Concept Erasure",
      title: "CentraGate",
      subtitle: "Breaking the continual erasure trilemma beyond the linear-span wall via mean-centered dual-scale gated projection",
      status: "Manuscript / in revision",
      img: "assets/img/p4-centragate.webp",
      pdf: "papers/p4-centragate.pdf",
      video: "videos/p4-centragate.mp4",
      videoPreview: "videos/p4-centragate-preview.mp4",
      videoCaption: "Demo video: CentraGate real SDXL/SD 1.5 target erasure (Eiffel Tower), T=100–1000 unseen-prompt preservation, DINOv2 scaling curve, and dual-scale gating (30s).",
      alt: "CentraGate qualitative comparison with baselines on unseen-prompt fidelity, composition retention, and paraphrase erasure",
      caption: "Figure: real SD 1.5 and SDXL generations under T = 100 and T = 1000 erasure banks.",
      problem: "In deployment, the erasure bank keeps growing—T far beyond 1—while the model cannot be retrained: closed-form linear weight editors hit the “linear-span wall”, unseen concepts distort, and image fidelity slips with them; whole-prompt semantic filters wound co-occurring retained entities; token-only gates miss indirect references under paraphrase. Can a frozen U-Net be gated only at inference, so that concepts are erased, the rest preserved, and any erased concept restored?",
      approach: [
        "The Linear-Span Wall: any linear cross-attention weight editor, under continual erasure, is shown to reach the same distortion wall for unseen concepts—with a diagnostic proof readable in sixty seconds.",
        "Mean-centered dual-scale gating: means estimated on 500 disjoint unlabeled phrases remove the cone of CLIP anisotropy; token-level localisation protects co-occurring entities, while global EOS attribution catches paraphrases with no lexical overlap.",
        "O(1) exact selective restoration: deleting one row from the modular concept bank returns that concept whole, with zero interference to the other T-1; gate overhead is just +1.44 ms (0.11%)."
      ],
      metrics: [
        ["0.9421 vs 0.8022", "Unseen-prompt ImgSim at T=100 against DP-PriorLock (p=0.0001)"],
        ["+0.0770", "Composition retention CompR: 0.2729 vs 0.1960 (p=0.0001)"],
        ["0.2184 to 0.1946", "Paraphrased erasure Para on SD 1.5, T=100"],
        ["0.97-0.98", "Unseen-prompt fidelity barely moves from T=10 to T=100"]
      ],
      output: "Real SD 1.5 / SDXL generations — 480 real 512x512 images at T=100, judged by an independent CLIP-ViT-B/32; 100% of U-Net weights stay frozen.",
      tags: ["Diffusion models", "Concept erasure", "CLIP anisotropy", "Subspace projection", "Zero weight editing"]
    },
    p5: {
      num: "05",
      kicker: "NLP / Sarcasm Detection",
      title: "UNMUTE",
      subtitle: "Beyond the Threshold: Unmuting Sarcasm in LLMs with Sparse MLP Masks",
      status: "Submission draft / with a collaborator",
      img: "assets/img/p5-unmute.webp",
      pdf: "papers/p5-unmute.pdf",
      video: "videos/p5-unmute.mp4",
      videoPreview: "videos/p5-unmute-preview.mp4",
      videoCaption: "Demo video: UNMUTE 128-prompt unlabeled shift detection, last-layer sparse MLP masking, and 10-checkpoint net rescues (30s).",
      alt: "UNMUTE sparse MLP mask and readout score offset mechanism",
      caption: "Figure: Beyond the Threshold, UNMUTE sparse MLP mask overview.",
      problem: "After instruction tuning, a model can rank sarcastic examples better than before, and still score a lower F1 at the default threshold: the scores drift like a tide, and the default cut reads much irony as literal. Can the offset be corrected without updating a single weight or re-labelling data for each model?",
      approach: [
        "Signed activation-weighted readout projection: 128 unlabeled prompts are enough to tell which way the score offset leans; the last-layer MLP units are then ranked by the projection of their signed, activation-weighted readout.",
        "One fixed sparse mask: a sparse mask of fixed size, shared by every input, leaves all weights untouched; it works under plaintext prompts, 4-bit NF4 quantization, and task labels.",
        "Across backbones and protocols: three sarcasm benchmarks, ten checkpoints, several model families—and an explicit test of how much these gains depend on the readout protocol."
      ],
      metrics: [
        ["+45,530", "Net strict inversions corrected across ten checkpoints"],
        ["+6.59 pp", "Balanced-accuracy gain (overall accuracy -1.14)"],
        ["128 prompts", "Unlabeled prompts suffice to fix offset direction and mask size"],
        ["1.10x", "Net corrections exceed the tested Residual Steering baseline"]
      ],
      output: "With supplementary material and reproducible configurations; these gains are explicitly protocol-dependent—reported as a conditional recovery, never a blanket one.",
      tags: ["Sarcasm detection", "MLP intervention", "Sparse mask", "Threshold offset", "Cross-backbone"]
    },
    p6: {
      num: "06",
      kicker: "NLP / Emotion Evaluation",
      title: "Relief",
      subtitle: "How You Ask Changes What You Measure: Readout Dependence in LLM Relief Judgments",
      status: "Working paper / draft complete",
      pdf: "papers/p6-relief.pdf",
      img: "assets/img/p6-readout.webp",
      video: "videos/p6-relief.mp4",
      videoPreview: "videos/p6-relief-preview.mp4",
      videoCaption: "Demo video: VCB-150 minimal-pair asymmetry, M1-to-M2 fine-grained readout lift, structured fact closure, and external validation (30s).",
      alt: "Four-stage behavioral protocol diagnostic: VCB-150 minimal pairs, M1/M2 readouts, structured fact checks, and external validation",
      caption: "Figure: four-stage behavioral protocol diagnostic — VCB-150 minimal pairs, M1/M2 readouts, structured elicitation, and external validation (draft).",
      problem: "The same rainstorm falls as two different weathers: a disappointment to the one longing to reunite, a relief to the one dreading the visit. The story, the definitions, the six emotion words are all unchanged; only “positive / negative” gives way to a choice among six specific emotions—and the judgment turns. Has the model failed to understand, or has the question quietly rewritten what is being measured?",
      approach: [
        "VCB-150 minimal pairs: 30 everyday scenarios × 5 conditions, 150 items; the surface-negative event stays fixed while only the protagonist’s prior state changes, pairing burden cancellation (NEG-CANCEL) with positive-atypical, negative-compounding, and canonical controls. Ten readers answer two questionnaires, separating “change compared with non-occurrence” from “overall feeling after the event”.",
        "A four-stage behavioural diagnostic: binary and CoT baselines (Exp 1) → M1 binary versus M2 fine-grained mapping over the same six-emotion vocabulary (Module 1) → same-turn structured elicitation of PriorState / EventEffect / FinalValence (Module 2) → external corpora crowd-enVENT (1,200 narratives) and EBS (150 events × 5 emotions, 3,000 evaluations) (Module 3).",
        "Costs and boundaries laid open: item-level wrong→right / right→wrong counts across 90 negative-label controls; AUROC, F1 and a threshold-sweep upper bound; then a fourth model family (Phi-4-14B), prompt paraphrases, the OLMo-2 Base→SFT→DPO→Instruct trajectory, a 13-emotion extension, and quantisation robustness."
      ],
      metrics: [
        ["83.3%–100% → 0%–50%", "Four control conditions near saturation, while NEG-CANCEL falls to 0%–50% (direct and CoT baselines)"],
        ["+23.3 to +40.0 pp", "Same story, same six-emotion vocabulary: M1 binary → M2 fine-grained recovery in 3/4 core models, zero NEG-CANCEL regressions"],
        ["0 / 20–22", "Final polarity errors under same-turn structured elicitation when both facts are correct and the final answer is parseable (three improving models)"],
        ["88.9% vs 52.1%", "Mistral-7B on crowd-enVENT: M2 mapped polarity accuracy vs exact relief recall — right polarity can still hide exact-emotion confusion"]
      ],
      output: "VCB-150 joins crowd-enVENT (1,200 items; seven models, four families) and EBS (150 events × 5 emotions, 3,000 evaluations), together with reporting rules for protocol-dependent evaluation. A behavioural diagnostic—no weights or activations touched. Draft complete, not yet submitted.",
      tags: ["Readout dependence", "Minimal pairs", "Structured elicitation", "Construct validity", "External validation"]
    },
    p7: {
      num: "07",
      kicker: "Multi-Agent NLP / Provenance",
      title: "CrossProbe",
      subtitle: "Same Facts, Same Source? Multi-Agent Cross-Probing for Textual Dependence under Restricted Access",
      status: "Working paper / draft complete",
      pdf: "papers/p7-crossprobe.pdf",
      img: "assets/img/p7-crossprobe.webp",
      video: "videos/p7-crossprobe.mp4",
      videoPreview: "videos/p7-crossprobe-preview.mp4",
      videoCaption: "Demo video: restricted-access cross-probing protocol, primary AUROC & 2x2 role-swap ablation, 9-config robustness, and triage takeaways (30s).",
      alt: "Restricted-access interface and CrossProbe one-round reciprocal protocol across siloed local agents",
      caption: "Figure 1: Restricted-access interface and CrossProbe one-round reciprocal protocol — each agent holds one private article (<=768 tokens), exposes a summary plus 4 concrete non-headline details, and cross-verifies peer details under an 8-call budget.",
      problem: "Two news reports can agree on every major fact yet come from independent reporting. When local agents hold siloed articles and a coordinator cannot centralize full texts, comparing brief public disclosures struggles to separate rewrites from independent coverage. We formalize restricted-access provenance probing and ask whether reciprocal detail verification improves ranking—and whether better ranking translates into reliable automatic merging.",
      approach: [
        "CrossProbe one-round reciprocal protocol: each agent holds one private article (<=768 tokens), exposes a public summary plus four concrete, non-headline details, and cross-verifies the peer's details under a fixed eight-call budget.",
        "Cross-family evaluation: tested across nine open-weight configurations (eight distinct checkpoints spanning Qwen2.5, Qwen3, OLMo, Phi, and Mistral) on natural same-event news pairs (Main Test N=97, 81 clusters) and stratified external transfer splits (Ext-Det N=89; Ext-Unl 9+/19-), benchmarked against passive baselines, matched-verifier generic probing, and same-disclosure AlignScore.",
        "Mechanism ablation & triage framing: a 2x2 extractor-verifier role swap (Qwen2.5-7B vs. OLMo-7B) and valid-slot ablation show performance is driven far more by extraction quality than verifier choice, while frozen-threshold testing separates factual corroboration, pairwise ranking, and automated merge decisions."
      ],
      metrics: [
        ["70.92% vs 62.21%", "9-config macro AUROC: beats AlignScore in 9/9 (+8.71 pp) and passive baselines in 9/9 (+6.61 pp)"],
        ["82.27% vs 71.20%", "Primary Qwen2.5-7B (BF16) Main Test AUROC vs. LLM Judge and generic probing (70.23%)"],
        ["96.63% (86/89)", "Primary Ext-Det recall; 94.74% AUROC on External Unlinked (9+/19-)"],
        ["1 / 9 configs", "Underpowered directional pass on the strict merge gate—deploy as a triage layer, not auto-merge"]
      ],
      output: "Complete working paper (ACL anonymous, signed English full version, and Chinese KaTeX replica) with 9-config evaluation, 2x2 mechanism ablations, and three-axis provenance reporting guidelines.",
      tags: ["Restricted-access provenance", "8-call reciprocal probe", "9 configs · 5 families", "2x2 role ablation", "Triage vs. auto-merge"]
    }
  };

  const SYSTEM_DATA_ZH = {
  "s1": {
    "num": "01",
    "kicker": "RESEARCH ARTIFACT / 软著 V1.0",
    "title": "ParcelBridge-CA 演示系统",
    "subtitle": "规划许可文本与元胞自动机耦合的城镇扩张逐轮推演工具",
    "status": "软著 V1.0 · GitHub 仓库",
    "repo": "https://github.com/fojian666/ParcelBridge-CA",
    "repoLabel": "查看 GITHUB 仓库 ↗",
    "companionRepo": "",
    "companionLabel": "",
    "img": "assets/img/s1-parcelbridge-sys.webp",
    "alt": "ParcelBridge-CA 多情景模拟结果图",
    "caption": "ParcelBridge-CA 多情景城镇扩张模拟结果与逐轮空间分配输出示意。",
    "overview": "把论文中的文本条件空间分配框架封装为可本地安装、可复现的演示系统：后端以 FastAPI 驱动元胞自动机逐轮推演，前端实时回放每一轮斑块分配与指标变化，并支持一键导出 6 波段 GeoTIFF 与完整任务归档 ZIP。",
    "modules": [
      "文本-空间耦合引擎：将规划许可与政策语义约束注入 CA 逐轮迭代，支持多情景对比运行。",
      "逐轮分配回放前端：基于 React 可视化展示每轮演化状态与关键统计曲线，便于逐帧排查偏差。",
      "断点续跑与持久化：基于 SQLite 维护任务状态与检查点，服务意外重启后可自动恢复未完成推演。",
      "标准 GIS 成果导出：直接输出 6 波段 GeoTIFF 栅格及参数/日志 ZIP 包，已通过 7/7 接口与权限回归测试。"
    ],
    "specs": [
      [
        "FastAPI + React",
        "前后端分离架构"
      ],
      [
        "6-band GeoTIFF",
        "标准遥感栅格与 ZIP 导出"
      ],
      [
        "7 / 7 PASS",
        "接口与权限回归测试通过"
      ],
      [
        "软著 V1.0",
        "断点续跑 · MIT 开源参考实现"
      ]
    ],
    "tags": [
      "FastAPI",
      "React",
      "SQLite",
      "GeoTIFF",
      "Cellular Automata"
    ],
    "deploy": "已获软件著作权 V1.0，参考实现与基准脚本托管于 GitHub（ParcelBridge-CA，MIT 协议）。本地配置 Python 环境与 PARCELBRIDGE_ROOT 数据目录后即可运行各城市基准与演示流程。"
  },
  "s2": {
    "num": "02",
    "kicker": "SPATIOTEMPORAL IOT DEMO",
    "title": "时空智能物联网系统 / 平安区",
    "subtitle": "青海海东平安区湟水河流域空天地一体化感知与智能推演平台",
    "status": "开源仓库 · TypeScript / FastAPI",
    "repo": "https://github.com/fojian666/spatiotemporal-iot-system",
    "repoLabel": "查看 GITHUB 仓库 ↗",
    "companionRepo": "https://github.com/fojian666/spatiotemporal-iot-system-simplified-",
    "companionLabel": "精简版仓库 ↗",
    "img": "assets/img/s2-iot.webp",
    "alt": "时空智能物联网系统平台界面截图",
    "caption": "时空智能物联网系统界面：覆盖态势总览、一网统飞、时空一张图、知识图谱与物联大模型。",
    "overview": "以青海海东平安区湟水河流域为虚拟业务场景构建的空天地物联网全栈演示系统，整合 8 大功能模块，面向应急调度、流域生态监测与低空无人机协同巡检提供可视化与智能决策闭环。",
    "modules": [
      "一网统飞与时空一张图：基于 MapLibre GL 实现机场选址、地图交互航点编辑、实时飞行控制、AI 线索闭环及卫星过境/电子围栏叠加。",
      "物联仿真与态势总览：内置常态、洪涝、山火、水污染 4 类仿真情景与 9 组环境参数，联动实时 KPI、告警流与智能体建议。",
      "流域知识图谱：内置 56 实体、126 关系、7 大知识域，支持关系检索与任意节点间最短路径推理。",
      "物联大模型与文档中心：支持可选 DeepSeek 接入与本地规则引擎兜底（附证据链，严禁下发真实硬件指令），配套 6 组 23 篇开发文档。"
    ],
    "specs": [
      [
        "8 大模块",
        "欢迎页/态势/统飞/一张图/图谱/仿真/大模型/文档"
      ],
      [
        "56 / 126 / 7",
        "知识图谱实体 / 关系 / 知识域"
      ],
      [
        "4 情景 · 9 参数",
        "洪涝 / 山火 / 水污染 / 常态仿真"
      ],
      [
        "React 18 + FastAPI",
        "MapLibre GL · PostGIS · SSE"
      ]
    ],
    "tags": [
      "React 18",
      "TypeScript",
      "MapLibre GL",
      "FastAPI",
      "PostGIS",
      "ECharts",
      "SSE"
    ],
    "deploy": "源码已完整开源至 GitHub（另提供轻量精简版仓库）。本地可通过 Vite + FastAPI + PostgreSQL/PostGIS 启动，未配置外部 LLM Key 时自动无缝回退到本地规则引擎。"
  },
  "s3": {
    "num": "03",
    "kicker": "LOW-ALTITUDE AI + GIS / SKYEYE",
    "title": "金陵阡陌 / SkyEye 低空遥感智能巡检平台",
    "subtitle": "融合二三维 GIS、无人机实时遥测与 DeepSeek 智能体的低空巡检系统",
    "status": "开源仓库 · Vue 2 / Django / LangGraph",
    "repo": "https://github.com/fojian666/skyeye-AI-assistant",
    "repoLabel": "查看 GITHUB 仓库 ↗",
    "companionRepo": "https://github.com/fojian666/skyeye-prototype",
    "companionLabel": "一期原型仓库 ↗",
    "img": "assets/img/s3-farmland.webp",
    "alt": "高分遥感耕地切片示例",
    "caption": "高分遥感耕地切片与低空巡检变化检测示意（SkyEye 平台及一期原型底座）。",
    "overview": "面向耕地保护与低空遥感巡检的 AI+GIS 综合平台。系统在早期 PostGIS + FastAPI + Streamlit 一期原型（skyeye-prototype）基础上演进为完整的 SkyEye 低空巡检平台，打通二三维地图、全景解析、航线规划与自然语言空间交互。",
    "modules": [
      "二三维融合与全景分析：前端基于 Vue 2 + Element UI 集成 Leaflet（2D）、Cesium（3D）、Pannellum 全景与 ECharts 图表，支持地块变化检测与 AI 目标识别。",
      "DeepSeek 空间智能助手：基于 LangChain + LangGraph 与 SSE 流式响应，支持自然语言地图跳转、区域框选绘制、巡检任务查询与统计分析。",
      "本地三级地理编码：内置离线 GeoJSON 地理编码库，覆盖全国 690 个地市、5,651 个区县与 22,841 个乡镇/村庄，无外网亦可精准定位。",
      "无人机实时遥测链路：基于 Django 后端、PostgreSQL 数据库及 MQTT + WebSocket 通道，承接低空无人机航线规划与实时状态回传。"
    ],
    "specs": [
      [
        "Leaflet + Cesium",
        "2D/3D GIS 与 Pannellum 全景"
      ],
      [
        "LangGraph + SSE",
        "DeepSeek 自然语言控图与问答"
      ],
      [
        "690 / 5,651 / 22,841",
        "本地地市 / 区县 / 村镇地理编码"
      ],
      [
        "MQTT + WebSocket",
        "Django + PostgreSQL 实时遥测"
      ]
    ],
    "tags": [
      "Vue 2",
      "Leaflet / Cesium",
      "Django",
      "DeepSeek",
      "LangGraph",
      "MQTT",
      "PostgreSQL"
    ],
    "deploy": "主仓库 skyeye-AI-assistant 与一期底座 skyeye-prototype 均已托管在 GitHub。克隆后按 README 配置 Django + PostgreSQL + MQTT 服务与 DeepSeek API Key 即可本地运行。"
  },
  "s4": {
    "num": "04",
    "kicker": "RESEARCH INTEGRITY RAG / V1.0",
    "title": "研信智评 / 科研诚信 RAG 评审助手",
    "subtitle": "江苏省自然资源科研全周期诚信智慧治理与双模智能评审平台",
    "status": "开源仓库 · React 19 / FastAPI / Dual-Mode RAG",
    "repo": "https://github.com/fojian666/yanxin-review",
    "repoLabel": "查看 GITHUB 仓库 ↗",
    "companionRepo": "",
    "companionLabel": "",
    "img": "assets/img/s4-yanxin.webp",
    "alt": "研信智评 · 江苏省自然资源科研诚信智慧治理平台封面",
    "caption": "研信智评平台封面：面向自然资源科研全周期的诚信治理、句级溯源问答与合规预审原型。",
    "overview": "面向自然资源科研全周期（立项、评审、验收与诚信档案）的智慧治理原型系统，围绕“可追溯、可审计、可内网独立部署”设计，将多格式申报书解析、法规依据检索、案件流转与专家评审统一到单套工程底座中。",
    "modules": [
      "11 类文档解析与句级引用问答：支持 DOCX/DOC/PDF/OFD/ODT/RTF/PPTX/XLSX/HTML/TXT/MD 结构化切片与上传进度追踪，SSE 流式输出带 [1][2] 句级引用与证据定位面板。",
      "全流程案件与专家评审工作台：/review-cases 实现初审 → 专家评审 → 终审原子状态流转与完整审计日志；/expert-review 提供按角色隔离的独立评审与利益冲突回避声明。",
      "precheck-v1 六维百分制合规预审：自动核验申报书六大合规维度，逐条输出“文件 + 章 + 条”政策依据、免责声明，并支持 Markdown 与 PDF 报告导出。",
      "三维趋势与内网双模运行：集成 ECharts GL 多年度文献趋势 3D 可视化；支持千问（Qwen）大模型与离线 TF-IDF 双模式检索，附完整 SECURITY.md 与 DESIGN.md 内网部署说明。"
    ],
    "specs": [
      [
        "11 类文档格式",
        "含 PDF / DOCX / OFD 结构化切片"
      ],
      [
        "precheck-v1",
        "六维百分制合规预审 · 条款级引用"
      ],
      [
        "Qwen / TF-IDF",
        "在线大模型与离线内网双模式 RAG"
      ],
      [
        "React 19 + FastAPI",
        "SQLite · SSE · ECharts GL 3D"
      ]
    ],
    "tags": [
      "React 19",
      "TypeScript",
      "FastAPI",
      "SQLite",
      "RAG / SSE",
      "ECharts GL",
      "Qwen / TF-IDF"
    ],
    "deploy": "源码已开源至 GitHub（yanxin-review），支持零外网依赖的离线 TF-IDF 模式与内网独立启动；配置 Qwen API Key 后可切换增强生成模式。"
  }
};

  const SYSTEM_DATA_EN = {
  "s1": {
    "num": "01",
    "kicker": "RESEARCH ARTIFACT / SOFTWARE COPYRIGHT V1.0",
    "title": "ParcelBridge-CA Demo System",
    "subtitle": "Step-by-step urban expansion simulator coupling planning-permit text with cellular automata",
    "status": "Software Copyright V1.0 · GitHub Repo",
    "repo": "https://github.com/fojian666/ParcelBridge-CA",
    "repoLabel": "VIEW GITHUB REPO ↗",
    "companionRepo": "",
    "companionLabel": "",
    "img": "assets/img/s1-parcelbridge-sys.webp",
    "alt": "ParcelBridge-CA multi-scenario simulation output",
    "caption": "ParcelBridge-CA multi-scenario urban expansion simulation and round-by-round spatial allocation output.",
    "overview": "Packages the paper's text-conditioned spatial allocation framework into an installable local tool: a FastAPI backend drives step-by-step cellular automata simulation, a React UI replays every allocation round, and jobs export 6-band GeoTIFF rasters plus zipped archives.",
    "modules": [
      "Text-to-CA simulation engine: injects planning-permit and policy constraints into iterative CA allocation for multi-scenario comparison.",
      "Round-by-round replay frontend: visualizes per-step parcel allocation and trajectory metrics in React to inspect drift and failure modes.",
      "Checkpoint resume & persistence: SQLite-backed job state lets interrupted runs resume cleanly after server restarts.",
      "GIS-ready export & regression suite: exports 6-band GeoTIFF and parameter/log ZIP bundles, with 7/7 API and permission regression tests passing."
    ],
    "specs": [
      [
        "FastAPI + React",
        "Decoupled full-stack architecture"
      ],
      [
        "6-band GeoTIFF",
        "Standard GIS raster & ZIP export"
      ],
      [
        "7 / 7 PASS",
        "API & permission regression suite"
      ],
      [
        "Copyright V1.0",
        "Checkpoint resume · MIT reference repo"
      ]
    ],
    "tags": [
      "FastAPI",
      "React",
      "SQLite",
      "GeoTIFF",
      "Cellular Automata"
    ],
    "deploy": "Registered under Software Copyright V1.0 with reference implementation and benchmark scripts hosted on GitHub (ParcelBridge-CA, MIT License). Configure Python and PARCELBRIDGE_ROOT locally to run the city benchmarks and demo pipeline."
  },
  "s2": {
    "num": "02",
    "kicker": "SPATIOTEMPORAL IOT DEMO",
    "title": "Spatiotemporal IoT System / Ping'an District",
    "subtitle": "Air-ground sensing and intelligent dispatch platform set in the Huangshui River Basin, Qinghai",
    "status": "Open Source · TypeScript / FastAPI",
    "repo": "https://github.com/fojian666/spatiotemporal-iot-system",
    "repoLabel": "VIEW GITHUB REPO ↗",
    "companionRepo": "https://github.com/fojian666/spatiotemporal-iot-system-simplified-",
    "companionLabel": "SIMPLIFIED REPO ↗",
    "img": "assets/img/s2-iot.webp",
    "alt": "Spatiotemporal IoT system platform interface screenshot",
    "caption": "Spatiotemporal IoT platform spanning situational overview, unified UAV flight dispatch, spatiotemporal map, knowledge graph, and IoT LLM.",
    "overview": "A full-stack air-ground IoT demonstration platform set in a virtual Huangshui River Basin scenario (Ping'an District, Haidong, Qinghai), uniting 8 functional modules for basin monitoring, emergency simulation, and coordinated UAV inspection.",
    "modules": [
      "Unified UAV dispatch & spatiotemporal map: MapLibre GL interface for hangar management, interactive waypoint editing, live flight control, AI clue loops, geofences, and satellite transit layers.",
      "IoT simulation & situational overview: 4 built-in scenarios (normal, flood, forest fire, water pollution) with 9 environment parameter groups linked to KPIs, alerts, and agent advice.",
      "Basin knowledge graph: 56 entities, 126 relations, and 7 knowledge domains with interactive exploration and shortest-path reasoning.",
      "IoT LLM & developer docs: optional DeepSeek integration backed by a deterministic local rule engine with evidence chains (never sends real hardware commands), plus 6 groups / 23 developer docs."
    ],
    "specs": [
      [
        "8 Modules",
        "Welcome / Overview / UAV / Map / KG / Sim / LLM / Docs"
      ],
      [
        "56 / 126 / 7",
        "Knowledge graph entities / relations / domains"
      ],
      [
        "4 Scenarios · 9 Groups",
        "Normal / flood / wildfire / pollution sim"
      ],
      [
        "React 18 + FastAPI",
        "MapLibre GL · PostGIS · SSE"
      ]
    ],
    "tags": [
      "React 18",
      "TypeScript",
      "MapLibre GL",
      "FastAPI",
      "PostGIS",
      "ECharts",
      "SSE"
    ],
    "deploy": "Full source code is public on GitHub alongside a lightweight simplified edition. Runs locally with Vite + FastAPI + PostgreSQL/PostGIS and falls back cleanly to the local rule engine without an external LLM key."
  },
  "s3": {
    "num": "03",
    "kicker": "LOW-ALTITUDE AI + GIS / SKYEYE",
    "title": "Jinling Qianmo / SkyEye Low-Altitude UAV Inspection Platform",
    "subtitle": "AI + GIS platform uniting 2D/3D maps, live UAV telemetry, and a DeepSeek LangGraph assistant",
    "status": "Open Source · Vue 2 / Django / LangGraph",
    "repo": "https://github.com/fojian666/skyeye-AI-assistant",
    "repoLabel": "VIEW GITHUB REPO ↗",
    "companionRepo": "https://github.com/fojian666/skyeye-prototype",
    "companionLabel": "PHASE 1 PROTOTYPE ↗",
    "img": "assets/img/s3-farmland.webp",
    "alt": "Sample high-resolution farmland image patch",
    "caption": "High-resolution farmland patch and low-altitude inspection change-detection preview (SkyEye platform & Phase 1 prototype).",
    "overview": "An AI + GIS platform for farmland protection and low-altitude UAV inspection. Evolved from the Phase 1 PostGIS + FastAPI + Streamlit foundation (skyeye-prototype) into the full SkyEye platform integrating 2D/3D GIS, panorama review, route planning, and natural-language map control.",
    "modules": [
      "2D/3D GIS & panorama workspace: Vue 2 + Element UI integrating Leaflet (2D), Cesium (3D), Pannellum panoramas, and ECharts for AI object detection and parcel change analysis.",
      "DeepSeek spatial AI assistant: LangChain + LangGraph with SSE streaming for natural-language map navigation, region drawing, and inspection task/data queries.",
      "Offline 3-tier GeoJSON geocoding: local gazetteer covering 690 prefectures, 5,651 counties, and 22,841 villages for fast zero-network spatial lookup.",
      "Live UAV telemetry pipeline: Django + PostgreSQL backend with MQTT + WebSocket channels for mission routing and real-time drone telemetry."
    ],
    "specs": [
      [
        "Leaflet + Cesium",
        "2D/3D GIS & Pannellum panoramas"
      ],
      [
        "LangGraph + SSE",
        "DeepSeek natural-language map agent"
      ],
      [
        "690 / 5,651 / 22,841",
        "Local prefecture / county / village geocoding"
      ],
      [
        "MQTT + WebSocket",
        "Django + PostgreSQL live telemetry"
      ]
    ],
    "tags": [
      "Vue 2",
      "Leaflet / Cesium",
      "Django",
      "DeepSeek",
      "LangGraph",
      "MQTT",
      "PostgreSQL"
    ],
    "deploy": "Both the main skyeye-AI-assistant repository and the Phase 1 skyeye-prototype repository are public on GitHub. Follow the README to launch Django, PostgreSQL, MQTT, and configure a DeepSeek API key."
  },
  "s4": {
    "num": "04",
    "kicker": "RESEARCH INTEGRITY RAG / V1.0",
    "title": "Yanxin / Research Integrity RAG Review Assistant",
    "subtitle": "Full-lifecycle natural-resources research integrity governance and dual-mode review platform",
    "status": "Open Source · React 19 / FastAPI / Dual-Mode RAG",
    "repo": "https://github.com/fojian666/yanxin-review",
    "repoLabel": "VIEW GITHUB REPO ↗",
    "companionRepo": "",
    "companionLabel": "",
    "img": "assets/img/s4-yanxin.webp",
    "alt": "Yanxin · Jiangsu Natural Resources Research Integrity Smart Governance Platform cover",
    "caption": "Yanxin platform cover: full-lifecycle natural-resources research integrity governance, sentence-cited RAG Q&A, and compliance pre-review.",
    "overview": "A full-lifecycle research-integrity governance and AI review prototype for natural-resources projects, engineered around traceability, auditability, and intranet-ready standalone deployment—unifying multi-format parsing, policy-grounded Q&A, case workflows, and expert review.",
    "modules": [
      "11-format ingestion & sentence-cited Q&A: structured chunking with upload progress for DOCX/DOC/PDF/OFD/ODT/RTF/PPTX/XLSX/HTML/TXT/MD, plus SSE streaming Q&A with [1][2] sentence citations and an evidence panel.",
      "End-to-end case & expert review workflow: /review-cases manages pre-review → expert review → final decision with atomic state transitions and audit trails; /expert-review enforces role-scoped independent review and conflict-of-interest declarations.",
      "precheck-v1 6-dimension compliance check: 100-point proposal pre-review outputting policy citations (document + chapter + article), disclaimers, and Markdown/PDF report exports.",
      "3D trends & dual-mode intranet deployment: ECharts GL 3D multi-year literature trends, Qwen API + offline TF-IDF dual-mode RAG, and standalone deployment docs (SECURITY.md & DESIGN.md)."
    ],
    "specs": [
      [
        "11 Document Formats",
        "Structured chunking incl. PDF / DOCX / OFD"
      ],
      [
        "precheck-v1",
        "6-dimension 100-pt check · policy citations"
      ],
      [
        "Qwen / TF-IDF",
        "Online LLM + offline intranet RAG fallback"
      ],
      [
        "React 19 + FastAPI",
        "SQLite · SSE · ECharts GL 3D"
      ]
    ],
    "tags": [
      "React 19",
      "TypeScript",
      "FastAPI",
      "SQLite",
      "RAG / SSE",
      "ECharts GL",
      "Qwen / TF-IDF"
    ],
    "deploy": "Public on GitHub (yanxin-review). Runs fully offline on an intranet via the built-in TF-IDF fallback, or switches to enhanced Qwen generation when an API key is provided."
  }
};

  const IDEA_DATA_ZH = {
    i1: {
      num: '01',
      code: 'I-01',
      state: 'active',
      stateLabel: '进行中 / ACTIVE',
      kicker: 'OPEN IDEA · NLP / EMOTION ATTRIBUTION',
      title: '情绪与证据的绑定',
      subtitle: '当大模型同时报出混合情绪时，能否把每种判断精准绑定到各自的文本依据？',
      hypothesis: '在 Relief（VCB-150）中我们已经看到：同一段日常叙事下，仅改变提问协议（二元极性 vs 六类细粒度）就会让模型翻转判断。更深一步的问题是——当一段故事里同时包含负担取消（释然）与表面损失（惋惜）时，模型虽然可以同时吐出两个情绪词，但它是否真的分清了哪条证据驱动了哪一种情绪？',
      design: [
        '反事实最小干预：固定人物、事件与时间窗，仅替换一条决定情绪归因的先验状态或结果句，检测目标情绪得分是否定向变化、而非目标情绪是否保持稳定。',
        '双协议盲标对照：同时在自由生成、结构化三元组（PriorState / EventEffect / Attribution）与细粒度打分三种协议下记录归因漂移。',
        '外部跨语料复核：复用 crowd-enVENT 与 EBS 的多情绪标注切片，区分“表面关键词共现”与“真实因果绑定”。'
      ],
      checks: [
        ['反事实扰动', '单句先验替换下的归因专一性'],
        ['双协议对照', '自由回答 vs 结构化事实检查'],
        ['零泄漏盲标', '先固定标注规则再跑模型推理'],
        ['外部核验', 'crowd-enVENT · EBS 联合切片']
      ],
      risk: '最大的混淆项是词面情感先验（lexical valence prior）：模型可能只是记住了“暴雨/取消”这类表面负向词，而不是在做真正的反事实归因。因此必须设计同事件、反先验的成对测试集。',
      related: [
        { type: 'paper', id: 'p6', label: '关联论文 · 06 Relief' },
        { type: 'paper', id: 'p5', label: '关联论文 · 05 UNMUTE' },
        { type: 'lab', id: 'l4', label: '进入 04 协议审计沙盒 ↗' }
      ],
      tags: ['情绪归因', '反事实最小对', '协议依赖', '盲标设计']
    },
    i2: {
      num: '02',
      code: 'I-02',
      state: 'seed',
      stateLabel: '种子 / SEED',
      kicker: 'OPEN IDEA · SPATIAL SIMULATION / URBAN PLANNING',
      title: '“已批未建”还能进入哪些决策',
      subtitle: '把确定性 GIS 对齐 + 按需 LLM 的审批文本框架，拓展到控规调整、城市更新与配套时序校核',
      hypothesis: 'ParcelBridge-CA 验证了施工许可与供地批文中的“已批未建”信号可以显著提升城市扩张元胞自动机的空间命中率。但规划管理里还有大量先于物理建造发生的文本档案——控规调整公示、城市更新批复、市政管网与学校/医院配套立项——它们都面临同样的时空错位与口径不一致难题。',
      design: [
        '多源台账确定性对齐：沿用“法定代码直连优先、无规范代码再唤醒轻量 LLM、失败即熔断回退”的零幻觉管线，避免大模型编造宗地坐标。',
        '时窗滞后建模：不同类型批文从公示到开工的滞后分布差异极大，需要按工程类型建立中窗/长窗对齐机制。',
        '供需配套错配审计：对比住宅供地批文与周边公共设施立项的时空重叠度，提前预警“建了房、缺配套”的潜在盲区。'
      ],
      checks: [
        ['确定性 GIS', '坐标投影、宗地绑定与红线零幻觉'],
        ['按需熔断', '校验不通过即归零回退基线'],
        ['跨城数据', '先核查公开公示台账的时间跨度'],
        ['反事实检验', '以 TOST 等价检验排除伪相关']
      ],
      risk: '公开控规调整与城市更新台账的颗粒度在不同城市差异很大，部分地区只有区级汇总；正如连云港对照所示，一旦空间载体退化为区级汇总，文本增益就会消失，必须先做载体可行性筛查。',
      related: [
        { type: 'paper', id: 'p1', label: '关联论文 · 01 ParcelBridge-CA' },
        { type: 'system', id: 's1', label: '关联系统 · ParcelBridge-CA 演示' },
        { type: 'lab', id: 'l1', label: '进入 01 元胞自动机沙盒 ↗' }
      ],
      tags: ['已批未建', '城市更新', '确定性 GIS', '时序校核']
    },
    i3: {
      num: '03',
      code: 'I-03',
      state: 'seed',
      stateLabel: '种子 / SEED',
      kicker: 'OPEN IDEA · 3D GEOMETRY / OCCLUSION PRIOR',
      title: '看不见的背面作为通用几何先验',
      subtitle: '把 Verso 的嵌套可行距离场与 AnisoShift 的观测射线不对称，抽象成统一的单视角遮挡先验',
      hypothesis: '单视角桌面落位（Verso）与单视角推挤重排（AnisoShift）表面上是两个任务，底层却撞上了同一堵几何墙：相机视线背后永远存在一片没有像素、也没有深度梯度的盲区。与其为每个下游任务单独补丁，能否抽出一套可复用的“观测射线方向性不确定度包络”？',
      design: [
        '统一表示层：将物体的可见前沿轮廓与沿视线延伸的背面支持缺口，共同编码为带方向权重的有符号可行距离场。',
        '下游接口解耦：让该几何先验同时服务于静态落位评分、主动集线性规划推挤以及机械臂抓放避障。',
        '跨数据集统一基准：在 YCB-Video、HOPE 与 NOCS REAL275 上建立同一套遮挡几何评测协议，量化方向性余量对比各向同性膨胀的通用收益。'
      ],
      checks: [
        ['观测射线不对称', '背面支持缺口可达侧向 4.5×'],
        ['零重训迁移', '解析相机几何 + sEDT 跨相机复用'],
        ['端到端闭环', '同时检验静态落位与推挤重排'],
        ['实时预算', '保持在 5–50 ms 级 CPU 求解内']
      ],
      risk: '如果把先验抽象得过于宽泛，可能会丢失特定任务（例如推挤中的扫掠足迹无环约束）的紧致性；必须在“通用几何包络”与“任务特化求解器”之间划清接口边界。',
      related: [
        { type: 'paper', id: 'p2', label: '关联论文 · 02 Verso' },
        { type: 'paper', id: 'p3', label: '关联论文 · 03 AnisoShift' },
        { type: 'lab', id: 'l2', label: '进入 02 遮挡落位沙盒 ↗' }
      ],
      tags: ['遮挡几何', '可行距离场', '观测射线', '统一基准']
    },
    i4: {
      num: '04',
      code: 'I-04',
      state: 'paused',
      stateLabel: '暂缓 / PAUSED',
      kicker: 'OPEN IDEA · AGENT GOVERNANCE / AUDIT LAYER',
      title: 'Agent 的审计层',
      subtitle: '让进入科研与政务流程的 Agent 具备可追溯的 claim 台账、失败即关闭熔断与原始数据自动核算',
      hypothesis: '当前多数 Agent 框架把精力花在工具编排和提示词技巧上，但在真实的科研评审、自然资源治理与论文实验核算里，真正决定系统能不能上线的不是“会不会调工具”，而是“每条结论能不能回溯到原始文件、出错时能不能安静停机”。',
      design: [
        'Claim 台账强制绑定：Agent 输出的每一条量化主张必须附带来源文件、章节/行号与校验哈希，未绑定的断言自动降级为待复核。',
        '失败即关闭熔断器：借鉴 ParcelBridge-CA 与研信智评的工程原则——当检索置信度不足或外部模型不可用时，立刻切回确定性规则/离线基线，绝不硬编答案。',
        '原始 JSON 自动对账：把文本报告中的数字与底层实验 JSON / 数据库快照做自动化一致性比对，拦截口径漂移。'
      ],
      checks: [
        ['句级证据链', '每条断言绑定来源文档与原始 JSON'],
        ['失败即关闭', '异常状态自动熔断，拒绝幻觉输出'],
        ['离线兜底', '无外网环境下可降级为确定性规则'],
        ['工作流提炼', '从 6 篇论文审计与研信智评抽象']
      ],
      risk: '目前暂缓推进为独立论文，原因是需要更多跨场景的失败案例沉淀；先继续在现有论文核算脚本与研信智评系统中打磨最小可用组件。',
      related: [
        { type: 'system', id: 's4', label: '关联系统 · 研信智评 RAG' },
        { type: 'system', id: 's2', label: '关联系统 · 时空物联网平台' },
        { type: 'lab', id: 'l4', label: '进入 04 协议审计沙盒 ↗' }
      ],
      tags: ['Agent 审计', 'Claim 台账', '失败即关闭', '自动核算']
    }
  };

  const IDEA_DATA_EN = {
    i1: {
      num: '01',
      code: 'I-01',
      state: 'active',
      stateLabel: 'ACTIVE',
      kicker: 'OPEN IDEA · NLP / EMOTION ATTRIBUTION',
      title: 'Binding emotions to their evidence',
      subtitle: 'When an LLM reports two emotions at once, can it bind each inference to its own causal span?',
      hypothesis: 'In Relief (VCB-150), we saw that changing only the readout protocol (binary polarity vs. six specific emotions) flips model judgments on the exact same story. The deeper question: when a narrative carries both burden cancellation (relief) and surface loss (regret), does the model truly know which clause supports which emotion?',
      design: [
        'Counterfactual minimal edits: hold character, event, and time window fixed, modifying only one supporting clause to test whether target emotion shifts while non-target emotion stays invariant.',
        'Cross-protocol blind audit: log attribution drift across free-form answers, structured triples (PriorState / EventEffect / Attribution), and fine-grained scores.',
        'External corpus checks: slice multi-emotion annotations in crowd-enVENT and EBS to separate lexical valence shortcuts from genuine causal binding.'
      ],
      checks: [
        ['Counterfactual Swap', 'Attribution specificity under single-clause edits'],
        ['Dual Protocol', 'Free-form vs. structured fact elicitation'],
        ['Blind Annotation', 'Freeze rubrics before running model inference'],
        ['External Validation', 'Joint crowd-enVENT & EBS slices']
      ],
      risk: 'The main confounder is lexical valence prior: models may react to surface-negative tokens ("storm", "canceled") rather than counterfactual relief. Same-event, opposite-prior minimal pairs are essential.',
      related: [
        { type: 'paper', id: 'p6', label: 'Related Paper · 06 Relief' },
        { type: 'paper', id: 'p5', label: 'Related Paper · 05 UNMUTE' },
        { type: 'lab', id: 'l4', label: 'Open Lab 04: Protocol Audit ↗' }
      ],
      tags: ['Emotion Attribution', 'Minimal Pairs', 'Protocol Dependence', 'Blind Audit']
    },
    i2: {
      num: '02',
      code: 'I-02',
      state: 'seed',
      stateLabel: 'SEED',
      kicker: 'OPEN IDEA · SPATIAL SIMULATION / URBAN PLANNING',
      title: 'Where else can “approved, not yet built” enter decisions',
      subtitle: 'Extending deterministic GIS alignment + on-demand LLM from permits to zoning revisions and urban renewal',
      hypothesis: 'ParcelBridge-CA showed that “approved, not yet built” signals in construction permits sharply raise urban CA accuracy. Many other municipal records—zoning adjustments, urban renewal approvals, and public-facility filings—precede physical construction yet suffer the same spatiotemporal mismatch.',
      design: [
        'Zero-hallucination ledger alignment: keep statutory-code fast paths and deterministic GIS projection, waking a compact LLM only for ambiguous prose with hard circuit breakers.',
        'Lag-window calibration: different approval categories carry distinct lead-time distributions from notice to groundbreaking.',
        'Infrastructure-housing sync audit: cross-check residential land approvals against school, transit, and utility filings to flag spatial-temporal mismatches early.'
      ],
      checks: [
        ['Deterministic GIS', 'Zero coordinate hallucination on parcel joins'],
        ['Fail-Closed Gate', 'Fallback to no-text baseline on any check failure'],
        ['Carrier Screening', 'Verify parcel-level vs. district-level granularity'],
        ['Equivalence Test', 'TOST verification against spurious correlation']
      ],
      risk: 'Public planning ledgers vary sharply in granularity across cities; as Lianyungang showed, once records collapse to district totals, text gains vanish—so carrier screening must come first.',
      related: [
        { type: 'paper', id: 'p1', label: 'Related Paper · 01 ParcelBridge-CA' },
        { type: 'system', id: 's1', label: 'Related System · ParcelBridge-CA Demo' },
        { type: 'lab', id: 'l1', label: 'Open Lab 01: Permit CA Sandbox ↗' }
      ],
      tags: ['Approved-Not-Built', 'Urban Renewal', 'Deterministic GIS', 'Temporal Audit']
    },
    i3: {
      num: '03',
      code: 'I-03',
      state: 'seed',
      stateLabel: 'SEED',
      kicker: 'OPEN IDEA · 3D GEOMETRY / OCCLUSION PRIOR',
      title: 'The unseen back as a general geometric prior',
      subtitle: 'Unifying Verso’s nested feasible distance field and AnisoShift’s viewing-ray asymmetry into one 3D prior',
      hypothesis: 'Single-view placement (Verso) and single-view push-to-place planning (AnisoShift) hit the exact same geometric wall: behind every occluder lies a blind zone with no pixels and zero depth gradient. Can we distill this directional visibility deficit into one reusable 3D prior?',
      design: [
        'Unified directional representation: encode visible front contours and ray-aligned rear support deficits into a single anisotropic signed feasible distance field.',
        'Solver-agnostic interface: feed the same geometric envelope into static placement scoring, active-set LP push planning, and arm collision checks.',
        'Shared benchmark suite: evaluate directional margins vs. isotropic inflation uniformly across YCB-Video, HOPE, and NOCS REAL275.'
      ],
      checks: [
        ['Ray Asymmetry', 'Rear support deficit up to 4.5x lateral width'],
        ['Zero Retraining', 'Analytic camera geometry + sEDT transfer'],
        ['Closed-Loop Eval', 'Joint static placement & rearrangement test'],
        ['Real-Time Budget', 'Stay within 5–50 ms CPU solve latency']
      ],
      risk: 'Over-generalizing the prior risks losing tightness for task-specific constraints like acyclic swept footprints; the boundary between shared geometry and task solver must stay crisp.',
      related: [
        { type: 'paper', id: 'p2', label: 'Related Paper · 02 Verso' },
        { type: 'paper', id: 'p3', label: 'Related Paper · 03 AnisoShift' },
        { type: 'lab', id: 'l2', label: 'Open Lab 02: Occlusion Sandbox ↗' }
      ],
      tags: ['Occlusion Geometry', 'Feasible Distance Field', 'Viewing Ray', 'Unified Benchmark']
    },
    i4: {
      num: '04',
      code: 'I-04',
      state: 'paused',
      stateLabel: 'PAUSED',
      kicker: 'OPEN IDEA · AGENT GOVERNANCE / AUDIT LAYER',
      title: 'An audit layer for agents',
      subtitle: 'Traceable claim ledgers, fail-closed circuit breakers, and automated raw-data reconciliation for real workflows',
      hypothesis: 'Most agent tooling focuses on orchestration and prompting, yet in research review and public-sector workflows, deployability hinges on whether every claim traces back to a primary record—and whether the system halts cleanly when evidence is missing.',
      design: [
        'Mandatory claim ledger: bind every quantitative statement to source file, section/line, and checksum; ungrounded assertions downgrade automatically.',
        'Fail-closed circuit breakers: adopt the ParcelBridge-CA & Yanxin principle—fall back to deterministic rules or offline baselines instead of fabricating answers.',
        'Automated raw-JSON reconciliation: diff prose tables against raw experiment JSON and database snapshots to block silent drift.'
      ],
      checks: [
        ['Sentence Provenance', 'Every claim bound to source docs & raw JSON'],
        ['Fail-Closed Gate', 'Halt or fallback on low confidence'],
        ['Offline Fallback', 'Deterministic rule engine with zero external API'],
        ['Workflow Extraction', 'Distilled from 6 paper audits & Yanxin']
      ],
      risk: 'Paused as a standalone paper until more cross-domain failure traces accumulate; components continue maturing inside the paper audit scripts and Yanxin platform.',
      related: [
        { type: 'system', id: 's4', label: 'Related System · Yanxin RAG' },
        { type: 'system', id: 's2', label: 'Related System · Spatiotemporal IoT' },
        { type: 'lab', id: 'l4', label: 'Open Lab 04: Protocol Audit ↗' }
      ],
      tags: ['Agent Audit', 'Claim Ledger', 'Fail-Closed', 'Auto-Reconciliation']
    }
  };

  const LANDMARK_DATA_ZH = {
    b1: {
      num: '01',
      kicker: '彩虹台阶 / 核心学术地标',
      title: '仙林图书馆',
      subtitle: '南京邮电大学仙林校区主馆 · 信息通信藏书与自习中枢',
      status: '南京邮电大学 · 仙林校区（文苑路 9 号）',
      img: 'assets/img/landmark-b1.webp?v=20261222r1',
      alt: '南京邮电大学仙林图书馆实景',
      caption: '仙林图书馆实景：玻璃幕墙立面、彩虹台阶与主入口。',
      overview: '南京邮电大学图书馆由仙林校区、三牌楼校区等分馆组成，馆藏以工科与信息通信学科为特色、多学科交融。仙林馆坐落于校园核心轴线之上，大面积通透玻璃幕墙与标志性的彩色台阶构成南邮人日常研读、备考与会合的精神坐标。',
      highlights: [
        '建筑体量开阔规整，玻璃幕墙随日光角度映出天空与绿荫，夜间暖色阅读灯光透出建筑立面。',
        '馆前「彩虹台阶」串联下沉空间与主入口，是仙林校区辨识度最高的校园打卡与留影地标之一。',
        '馆内覆盖纸电融合资源检索、研讨间与静谧阅览区，支撑信息通信、人工智能等多学科科研检索。',
        '开屏默认展示仙林南大门，悬停或切换至本条时，3D 点云平滑形变为图书馆立面与彩虹台阶。'
      ],
      tags: ['彩虹台阶', '玻璃幕墙', '工科与信息通信藏书', '校园中轴'],
      specs: [
        ['主馆', '仙林校区核心馆舍'],
        ['学科特色', '工科 · 信息通信'],
        ['标志景观', '彩虹台阶 · 幕墙'],
        ['点云角色', '01 / 06 地标']
      ],
      note: '仙林校区占地 2026 亩，图书馆与毗邻的鼎山、教学楼群共同构成日常研学动线；可点击上方大图放大查看，或按键盘 ← / → 浏览其余五处仙林地标。'
    },
    b2: {
      num: '02',
      kicker: '校史馆 · 通信展览馆 · 邮政馆',
      title: '仙林圆楼',
      subtitle: '湖畔环形展馆 · 承载南邮八秩红色通信文脉',
      status: '2007 年建成 · 2022 年八十周年焕新',
      img: 'assets/img/landmark-b2.webp?v=20261222r1',
      alt: '南京邮电大学仙林圆楼实景',
      caption: '仙林圆楼实景：滨湖环形展馆、浅水倒影与周边绿荫。',
      overview: '仙林校区圆楼依湖而建，是南京邮电大学校史馆、通信展览馆与邮政馆的所在地。建筑建成于 2007 年，展区面积约 2,200 平方米，2008 年底移交档案馆管理，并于 2022 年建校 80 周年之际完成全面焕新升级，是新生入学教育与校友返校必访的校史地标。',
      highlights: [
        '三馆合一：系统梳理学校自 1942 年山东抗日根据地战邮干训班起步的办学历程，以及通信技术与邮政文化演进。',
        '环形建筑轮廓舒展通透，临水一侧形成清晰倒影，在四季湖景与绿树掩映下极具建筑辨识度。',
        '2022 年八十周年焕新后引入更丰富的实物陈列与多媒体叙事，成为传承「信达天下，自强不息」南邮精神的重要窗口。'
      ],
      tags: ['2007 年建成', '2,200 ㎡ 展区', '校史 · 通信 · 邮政三馆', '滨湖倒影'],
      specs: [
        ['2007', '圆楼建成时间'],
        ['~2,200 ㎡', '展区总面积'],
        ['2022', '建校 80 周年焕新'],
        ['三馆合一', '校史 · 通信 · 邮政']
      ],
      note: '圆楼既是一座临水公共建筑，也是南邮从战邮烽火走向信息时代的历史档案馆。'
    },
    b3: {
      num: '03',
      kicker: '红色基因纪念广场 / 樱花步道',
      title: '战邮广场',
      subtitle: '三维通信战邮广场 · 红色校史记忆与春日樱花长廊',
      status: '八十华诞校友捐赠共建项目',
      img: 'assets/img/landmark-b3.webp?v=20261222r1',
      alt: '南京邮电大学战邮广场实景',
      caption: '战邮广场实景：战邮精神纪念碑、开阔广场与春日樱花。',
      overview: '仙林校区「三维通信战邮广场」为南京邮电大学建校八十华诞校友捐赠共建项目之一。广场以「战邮精神」红色基因纪念碑为视觉核心，将厚重的战时邮政通信历史与开阔的现代校园公共空间融为一体。',
      highlights: [
        '纪念碑与主题雕塑浓缩了南邮源自抗战时期战时邮务总局干训班的红色血脉与家国情怀。',
        '每逢春季，广场周边樱花盛放，与纪念景观、铺装广场交相辉映，是仙林校区人气最高的赏樱与漫步节点之一。',
        '平时承担校园升旗、主题团日、校史寻访与校友合影等集体仪式功能。'
      ],
      tags: ['三维通信战邮广场', '八十华诞校友共建', '战邮精神', '春日樱花'],
      specs: [
        ['80 周年', '校友捐赠共建节点'],
        ['红色记忆', '战邮精神纪念碑'],
        ['季节景观', '春日樱花大道'],
        ['点云角色', '03 / 06 地标']
      ],
      note: '战邮广场把「厚德、弘毅、求是、笃行」的校训记忆落在日常穿行的校园广场之中。'
    },
    b4: {
      num: '04',
      kicker: '综合体育场馆 / 典礼主会场',
      title: '仙林体育馆',
      subtitle: '双曲大跨屋面体育综合体 · 运动竞技与开学毕业典礼主场',
      status: '总建筑面积 17,321.63 ㎡ · 鼎山西路北侧',
      img: 'assets/img/landmark-b4.webp?v=20261222r1',
      alt: '南京邮电大学仙林体育馆鸟瞰',
      caption: '仙林体育馆全景：主馆、羽毛球馆与毗邻室外田径操场。',
      overview: '仙林体育馆坐落于青年教师公寓南侧、鼎山西路北侧，西北侧紧邻体育场主看台，东侧衔接风雨操场。建筑由南京大学建筑规划设计研究院有限公司设计，总建筑面积 17,321.63 平方米，是仙林校区体育教学、大型赛事与全校重要典礼的核心空间。',
      highlights: [
        '屋面紧密型金属系统总面积约 6,500 ㎡，其中体育馆主馆屋顶约 4,800 ㎡、羽毛球馆屋顶约 1,700 ㎡，流线轮廓舒展轻盈。',
        '西北侧与室外标准田径场主看台形成动静呼应，东侧衔接风雨操场，构成完整的校园体育片区。',
        '除日常球类与体测活动外，亦承担新生开学典礼、毕业典礼暨学位授予仪式等全校级大型集会。'
      ],
      tags: ['17,321.63 ㎡', '大跨弧形屋面', '田径场与风雨操场', '开学 / 毕业典礼'],
      specs: [
        ['17,321.63 ㎡', '总建筑面积'],
        ['~4,800 ㎡', '主馆屋顶面积'],
        ['~1,700 ㎡', '羽毛球馆屋顶'],
        ['南大设计院', '建筑规划设计']
      ],
      note: '场馆兼具日常运动活力与全校大型典礼记忆，是每位南邮学子入学与毕业的重要见证。'
    },
    b5: {
      num: '05',
      kicker: '校园演艺中心 / 沉浸式思政堂',
      title: '安恒青春剧场',
      subtitle: '校友捐赠冠名剧场 · 校园文艺展演、表彰与大思政课舞台',
      status: '八十华诞校友捐赠冠名项目',
      img: 'assets/img/landmark-b5.webp?v=20261222r1',
      alt: '南京邮电大学安恒青春剧场内景',
      caption: '安恒青春剧场实景：阶梯式观众席、木质声学墙面与专业舞台灯光。',
      overview: '安恒青春剧场是南京邮电大学建校八十华诞校友捐赠冠名项目之一，也是仙林校区最具代表性的室内演艺与文化礼堂。剧场配备专业舞台灯光、扩声系统与阶梯式观众席，常年上演校园文化与思政育人精品活动。',
      highlights: [
        '阶梯式座椅阵列与高挑舞台形成紧凑沉浸的观演视角，声学与灯光系统满足话剧、合唱、交响与报告会等多元需求。',
        '高频承办教师节表彰大会、沉浸式主题思政课、青少年高校科学营开营仪式、十佳歌手与迎新晚会等品牌活动。',
        '点云可视化保留了剧场标志性的阶梯座席、舞台灯光束与对称空间秩序。'
      ],
      tags: ['八十华诞冠名', '阶梯观众席', '沉浸式思政课', '文艺与表彰主舞台'],
      specs: [
        ['校友冠名', '八十华诞捐赠项目'],
        ['功能定位', '演艺 · 思政 · 表彰'],
        ['空间形态', '阶梯座席 + 专业舞台'],
        ['点云角色', '05 / 06 地标']
      ],
      note: '从迎新之夜到沉浸式红色校史剧，安恒青春剧场记录了一届又一届南邮学子的青春舞台。'
    },
    b6: {
      num: '06',
      kicker: '校园制高点 / 精神地标',
      title: '鼎山',
      subtitle: '仙林校区标志性山体景观 · 俯瞰教学楼群与校园四季',
      status: '南京邮电大学 · 仙林校区核心景观带',
      img: 'assets/img/landmark-b6.webp?v=20261222r1',
      alt: '南京邮电大学鼎山与校园航拍实景',
      caption: '鼎山与周边教学楼群航拍实景：层叠绿坡与仙林校园天际线。',
      overview: '鼎山是南京邮电大学仙林校区极具辨识度的自然山体与精神坐标，毗邻教学楼群区、图书馆彩虹台阶与行政楼。校内「鼎山研习营」「鼎山新秋」等育人品牌与文化意象皆因山得名，是连接自然山色与书院气息的校园制高点。',
      highlights: [
        '坐落于仙林校区核心区位，与周边教学楼、图书馆和道路网络自然融合，形成「山在校中、校在绿中」的校园格局。',
        '四季风貌各异：春有新绿繁花，秋有层林尽染，「鼎山新秋」成为南邮校园文化中高频出现的诗意符号。',
        '登高可望仙林校区建筑群轮廓，3D 点云以等高起伏与林木点阵勾勒出开阔的全景层次。'
      ],
      tags: ['鼎山研习营', '鼎山新秋', '校园自然山体', '全景天际线'],
      specs: [
        ['校园山体', '仙林核心自然地标'],
        ['毗邻区域', '教学楼 · 图书馆 · 行政楼'],
        ['文化意象', '鼎山研习营 · 鼎山新秋'],
        ['点云角色', '06 / 06 地标']
      ],
      note: '与开屏默认的仙林南大门遥相呼应，鼎山与五座建筑共同拼出仙林校区的立体空间记忆。'
    }
  };

  const LANDMARK_DATA_EN = {
    b1: {
      num: '01',
      kicker: 'Academic Core / Rainbow Steps',
      title: 'Xianlin Library',
      subtitle: 'Main Library of NJUPT Xianlin Campus · Engineering & ICT Collection Hub',
      status: 'NJUPT · Xianlin Campus (9 Wenyuan Rd)',
      img: 'assets/img/landmark-b1.webp?v=20261222r1',
      alt: 'NJUPT Xianlin Library and Rainbow Steps',
      caption: 'Xianlin Library: glass curtain walls, iconic Rainbow Steps, and main entrance.',
      overview: 'Part of the NJUPT Library system spanning Xianlin and Sanpailou campuses, the Xianlin Library centers on engineering and information-communications collections across an interdisciplinary catalog. Anchored on the main campus axis, its luminous glass facade and iconic rainbow steps form the daily academic heart of the university.',
      highlights: [
        'Clean, expansive architectural massing whose glass curtain walls mirror changing daylight and radiate warm study light after dusk.',
        'The signature "Rainbow Steps" connect the lower plaza to the main entrance, making it one of the most recognizable campus landmarks.',
        'Integrates print and digital holdings, seminar rooms, and quiet reading halls supporting ICT and AI research.',
        'While the South Gate opens the Hero canvas by default, hovering or selecting this entry morphs the 3D point cloud directly into the library.'
      ],
      tags: ['Rainbow Steps', 'Glass Curtain Wall', 'Engineering & ICT Holdings', 'Campus Axis'],
      specs: [
        ['Main Hall', 'Xianlin Academic Core'],
        ['Collection', 'Engineering & ICT Focus'],
        ['Signature', 'Rainbow Steps & Facade'],
        ['Cloud Slot', '01 / 06 Landmarks']
      ],
      note: 'Set within the 2,026-mu Xianlin Campus, the library anchors the daily study route alongside Dingshan Hill and the teaching blocks. Click the plate above to zoom, or use ← / → to browse all six landmarks.'
    },
    b2: {
      num: '02',
      kicker: 'University History · Telecom · Postal Museums',
      title: 'Xianlin Rotunda',
      subtitle: 'Lakeside Circular Pavilion · Preserving 80+ Years of NJUPT Telecom Heritage',
      status: 'Built 2007 · Renovated for 80th Anniversary (2022)',
      img: 'assets/img/landmark-b2.webp?v=20261222r1',
      alt: 'NJUPT Xianlin Rotunda by the campus lake',
      caption: 'Xianlin Rotunda: lakeside circular pavilion, water reflection, and surrounding greenery.',
      overview: 'Rising beside the campus lake, the Xianlin Rotunda houses the NJUPT University History Museum, Telecommunications Exhibition Hall, and Postal Museum. Completed in 2007 with roughly 2,200 m² of exhibition space, it was placed under the University Archives in late 2008 and comprehensively renewed in 2022 for NJUPT’s 80th anniversary.',
      highlights: [
        'Three museums under one roof, tracing NJUPT from its 1942 wartime postal training roots to modern information and communications engineering.',
        'Its circular drum geometry casts a crisp reflection across the lake, creating a distinct architectural silhouette year-round.',
        'The 2022 renewal added curated artifacts and multimedia storytelling, making it a cornerstone stop for incoming students and returning alumni.'
      ],
      tags: ['Built 2007', '~2,200 m² Exhibition', 'Three-in-One Museum', 'Lakeside Reflection'],
      specs: [
        ['2007', 'Completion Year'],
        ['~2,200 m²', 'Exhibition Floor Area'],
        ['2022', '80th Anniversary Renewal'],
        ['3 Museums', 'History · Telecom · Post']
      ],
      note: 'Both a serene lakeside pavilion and a living archive linking NJUPT’s wartime postal heritage to the information age.'
    },
    b3: {
      num: '03',
      kicker: 'Red-Heritage Plaza / Cherry Blossoms',
      title: 'Zhanyou Square',
      subtitle: 'Sunwave Zhanyou Square · Wartime Postal Memorial & Spring Blossom Promenade',
      status: '80th Anniversary Alumni-Donated Landmark',
      img: 'assets/img/landmark-b3.webp?v=20261222r1',
      alt: 'NJUPT Zhanyou Square with cherry blossoms',
      caption: 'Zhanyou Square: Wartime Postal memorial monument, open plaza, and spring cherry blossoms.',
      overview: 'Sunwave Zhanyou Square on the Xianlin Campus was co-built through alumni donations celebrating NJUPT’s 80th anniversary. Centered on the Wartime Postal Spirit memorial monument, the plaza weaves the university’s red historical memory into an open, welcoming civic space.',
      highlights: [
        'The central monument commemorates NJUPT’s origins in the wartime postal training corps and its enduring commitment to communications.',
        'Each spring, cherry blossoms frame the memorial plaza and walkways, making it one of the campus’s favorite seasonal gathering spots.',
        'Regularly hosts flag-raising ceremonies, heritage tours, and alumni commemorations.'
      ],
      tags: ['Sunwave Zhanyou Square', '80th Anniversary Gift', 'Wartime Postal Spirit', 'Cherry Blossoms'],
      specs: [
        ['80th Anniv.', 'Alumni Co-Built Project'],
        ['Memorial', 'Wartime Postal Monument'],
        ['Seasonality', 'Spring Cherry Blossoms'],
        ['Cloud Slot', '03 / 06 Landmarks']
      ],
      note: 'Zhanyou Square brings NJUPT’s founding spirit into the everyday rhythm of campus life.'
    },
    b4: {
      num: '04',
      kicker: 'Sports Complex / Commencement Arena',
      title: 'Xianlin Gymnasium',
      subtitle: 'Long-Span Curved-Roof Arena · Athletics Hub & University Ceremony Venue',
      status: '17,321.63 m² GFA · North of Dingshan West Rd',
      img: 'assets/img/landmark-b4.webp?v=20261222r1',
      alt: 'Aerial view of NJUPT Xianlin Gymnasium and track field',
      caption: 'Xianlin Gymnasium: main sports arena, badminton hall, and adjacent outdoor track field.',
      overview: 'Located south of the Young Faculty Apartments and north of Dingshan West Road—flanked by the main stadium grandstand to the northwest and the covered sports ground to the east—the Xianlin Gymnasium was designed by the Architectural Planning and Design Institute of Nanjing University with a total gross floor area of 17,321.63 m².',
      highlights: [
        'Its compact metal roofing system spans roughly 6,500 m² in total, including about 4,800 m² over the main arena and 1,700 m² over the badminton hall.',
        'Pairs with the outdoor track-and-field grandstand and adjacent covered sports ground to form a cohesive athletics precinct.',
        'Serves both daily athletics and university-wide milestones, including opening convocations and commencement ceremonies.'
      ],
      tags: ['17,321.63 m² GFA', 'Curved Long-Span Roof', 'Track & Covered Field', 'Commencement Venue'],
      specs: [
        ['17,321.63 m²', 'Total Gross Floor Area'],
        ['~4,800 m²', 'Main Arena Roof'],
        ['~1,700 m²', 'Badminton Hall Roof'],
        ['NJU Design', 'Architectural Institute']
      ],
      note: 'A venue shared by daily athletics and every student’s arrival convocation and graduation ceremony.'
    },
    b5: {
      num: '05',
      kicker: 'Performing Arts / Cultural Hall',
      title: 'Anheng Youth Theater',
      subtitle: 'Alumni-Named Auditorium · Stage for Arts, Honors & Immersive Lectures',
      status: '80th Anniversary Alumni-Named Project',
      img: 'assets/img/landmark-b5.webp?v=20261222r1',
      alt: 'Interior of NJUPT Anheng Youth Theater',
      caption: 'Anheng Youth Theater: tiered auditorium seating, warm acoustic paneling, and proscenium stage.',
      overview: 'Named through an alumni donation for NJUPT’s 80th anniversary, Anheng Youth Theater is the flagship indoor performance and cultural auditorium on the Xianlin Campus. Equipped with professional stage lighting, acoustics, and tiered seating, it hosts major campus productions and assemblies year-round.',
      highlights: [
        'Terraced seating rows and a high proscenium stage provide clear sightlines and warm acoustic presence for drama, choral, and lecture events.',
        'Hosts Teachers’ Day commendations, immersive civic-education stage courses, youth science-camp openings, and student galas.',
        'The 3D point cloud preserves the hall’s layered seating geometry, stage beams, and symmetrical spatial rhythm.'
      ],
      tags: ['80th Anniv. Naming', 'Tiered Auditorium', 'Immersive Stage', 'Campus Arts Hub'],
      specs: [
        ['Alumni Named', '80th Anniversary Project'],
        ['Role', 'Arts · Lectures · Honors'],
        ['Layout', 'Tiered Seating + Stage'],
        ['Cloud Slot', '05 / 06 Landmarks']
      ],
      note: 'From freshman welcome nights to campus theater productions, Anheng Youth Theater frames generations of student memories.'
    },
    b6: {
      num: '06',
      kicker: 'Campus Summit / Natural Landmark',
      title: 'Dingshan Hill',
      subtitle: 'Signature Wooded Hill of Xianlin Campus · Overlooking Teaching Blocks & Seasons',
      status: 'NJUPT · Xianlin Campus Core Landscape',
      img: 'assets/img/landmark-b6.webp?v=20261222r1',
      alt: 'Aerial view of Dingshan Hill and Xianlin Campus teaching blocks',
      caption: 'Dingshan Hill aerial view: wooded hillside framed by teaching blocks and the Xianlin Campus skyline.',
      overview: 'Dingshan Hill is the defining natural elevation and cultural symbol of NJUPT’s Xianlin Campus, nestled beside the teaching building clusters, the library’s rainbow steps, and the administration building. Campus traditions such as the "Dingshan Study Camp" and "Dingshan New Autumn" take their name from this hill.',
      highlights: [
        'Anchored at the heart of the campus, blending natural topography with academic buildings to create a green, hillside university landscape.',
        'Shifts dramatically through the seasons—lush foliage in spring and layered autumn colors celebrated across campus photography and writing.',
        'The 3D point cloud captures its gentle topographic contours and wooded crown overlooking the surrounding campus skyline.'
      ],
      tags: ['Dingshan Study Camp', 'Dingshan New Autumn', 'Natural Campus Hill', 'Campus Panorama'],
      specs: [
        ['Topography', 'Signature Campus Hill'],
        ['Neighbors', 'Teaching · Library · Admin'],
        ['Traditions', 'Study Camp · New Autumn'],
        ['Cloud Slot', '06 / 06 Landmarks']
      ],
      note: 'Echoing the South Gate on the opening canvas, Dingshan Hill and the five buildings complete the spatial portrait of Xianlin Campus.'
    }
  };

  window.ARCHIVE_DATA = {
    PAPER_DATA_ZH, PAPER_DATA_EN,
    SYSTEM_DATA_ZH, SYSTEM_DATA_EN,
    IDEA_DATA_ZH, IDEA_DATA_EN,
    LANDMARK_DATA_ZH, LANDMARK_DATA_EN
  };
})();
