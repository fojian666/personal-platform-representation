# 个人网站·高端作品集调研笔记

调研时间：2026-12-19
目的：给「单页个人主页 / 作品集」定一个有依据的设计方向，而不是凭空想象。

## 一、看了哪些标杆

| 站点 / 来源 | 类型 | 关键做法 |
|---|---|---|
| Arc's Portfolio（Awwwards SOTD，2026-11） | 设计师个人站 | VHS 复古主题、实验性滚动画廊、3D 滤镜、404 页面也做了设计、页面转场；技术栈 React + Three.js |
| Artem Shcherban Portfolio（Awwwards SOTD，2026-04） | 设计师个人站 | 纯黑白两色（#FFFFFF / #0F0F0F）、清晰的栏目架构（作品/关于/博客/CV）、Showreel 主视频、作品筛选、GSAP + Webflow、Bento 式信息块 |
| Léo Parpeix Portfolio 2026（Awwwards SOTD，2026-09） | 艺术指导/交互设计 | 大字号排版（Typography 作为主体）、3D/WebGL、微交互、页面转场；After Effects + Blender 做素材 |
| Bruno Simon（bruno-simon.com） | 创意开发 | 整站做成可驾驶的 3D 小车去探索作品集，Three.js 天花板案例；2026 年补充键盘导航等无障碍替代 |
| Lynn Fisher（lynnandtonic.com） | 设计师 | 响应式本身就是作品：标题插画在每个断点变形，不是重排而是重构 |
| Cassie Evans（cassie.codes） | SVG 创意开发 | SVG 标题随鼠标位置带延迟跟随；博客代码示例可直接编辑运行；Astro 构建、性能极好 |
| Jhey Tompkins（jhey.dev） | CSS 实验 | 主题切换、导航、悬停都做成小型 CSS 艺术品，功能元素而非纯演示 |
| Keita Yamada（p5aholic.me） | 生成艺术 | p5.js 生成式背景每次访问都不同；毛玻璃卡片叠在作品上 |
| Yuto Takahashi（yutotakahashi.com） | 作品集 | 极少文字、巨大缩略图、翻画册式转场；光标移向屏幕右缘滚动加速 |
| Derek Sivers（sivers.org） | 写作型个人站 | 几乎无图，纯文本 + 超链接要点，毫秒级加载，内容质量即品牌 |
| 2026 趋势综述（uixdraft / lookoutspace / netwexus / anglia） | 行业观察 | Bento Grid、超大字号与可变字体、单色 + 一个强调色、暗色默认、微交互、滚动揭示、3D/WebGL 仅在有明确目的时用 |

## 二、「高大上」的共性是六件事

1. **排版即视觉**：首屏核心是一句超大标题（常见 `clamp(2.5rem, 8vw, 7rem)`），加载字号而非堆图；字体只选 1–2 个，可变字体让同一文件做字重动效。
2. **克制的配色**：近黑/近白打底 + 一个高饱和强调色做全部强调；暗色常作为默认主题。
3. **留白与秩序**：12 列网格、非对称构图、Bento 卡片分区，信息少而有层次，不塞满。
4. **有节制的动效**：滚动入场（IntersectionObserver 加 class）、滚动视差、页面/首屏加载转场、150–250ms 微交互、光标跟随/光晕；每个动效都要有目的（引导注意力或反馈操作），不堆砌。
5. **内容叙事**：只精选 3–5 个项目，每个讲「背景 → 我做了什么 → 结果（数字）」，用真实截图/实拍而不是图库图；CV 式关键信息（身份、方向、联系方式）前移到首屏和页脚 CTA。
6. **工程兜底**：LCP < 2.5s、INP < 200ms、CLS < 0.1；尊重 `prefers-reduced-motion`；对比度 ≥ 4.5:1、可键盘聚焦。获奖站的「高级感」很大程度来自快和稳。

## 三、技术栈的分布

- 纯静态 HTML + CSS + 原生 JS 完全够用（IntersectionObserver、CSS 变量、transform/transition）；不需要框架。
- 想加动效协调：GSAP（免费版够用，但多一个库约 50–70KB）。
- 3D / 生成艺术：Three.js、p5.js —— 视觉冲击最强，但开发量大、低端手机会卡，且加重流量。
- 构建工具：Astro（零 JS 默认、性能好）或纯手写；个人单页没必要上 React/Next。
- 内容更新：Markdown/数据文件驱动（项目、经历写成 JSON 即可增删）。

## 四、我们这台服务器的约束 → 取舍

| 约束 | 数值 | 设计决策 |
|---|---|---|
| 内存 | 1.7 GiB | 纯静态 + nginx，无数据库无框架进程，压力为零 |
| 流量 | 20 GB / 月（内地） | 单页总重控制在 1 MB 内；图片 WebP 压缩 + 懒加载；**不放自动播放视频**；3D 只做轻量（CSS/canvas 粒子）或不做 |
| 备案 | 试用期按量付费不可备案 | 先用 IP 访问；域名与备案等换包年实例后补 |
| 字体 | 中文字体文件大 | 标题用系统/开源拉丁字体子集或系统字体栈（PingFang SC / Noto Sans SC），避免整包中文字体 5MB+ |
| 可维护 | 非设计专业 | 一个 index.html + 一个 styles.css + 少量 JS，改文字/换项目都是改一段内容 |

## 五、三个可落地方向（按投入从小到大）

### 方向 A：极简编辑风（Editorial Minimal）
- 近白底、墨黑字、一个强调色（如国际橙 / 钴蓝）；衬线大标题 + 无衬线正文；细网格线与编号（01 / 02 / 03）。
- 动效：首屏文字逐行上浮、滚动揭示、链接下划线生长；无 3D。
- 优点：最耐看、加载最轻、不需要大图素材；缺点：需要内容本身有点分量。
- 参考：Artem Shcherban、Derek Sivers。

### 方向 B：暗色科技感（Developer Terminal）
- 近黑底（#0a0a0f）、等宽小标签、超大标题、微噪点纹理、单色霓虹强调（青绿或蓝紫）；光标跟随的柔光、数字/坐标角标。
- 动效：打字机式引言、滚动揭示、按钮磁吸微交互、可选轻量 canvas 粒子背景（40–50KB 内）。
- 优点：适合计算机/工程背景，容易做出「很贵」的第一印象；缺点：暗色设计要更抠对比度与可读性。
- 参考：Keita Yamada、Léo Parpeix（去掉重 3D）。

### 方向 C：Bento 卡片式作品集
- 顶部一句定位 + 头像/名字，下面大小不一的卡片拼图：项目、技能、经历、联系方式各占一块；圆角、微弱边框、hover 抬起。
- 动效：卡片滚入交错出现、hover 预览、点击展开项目详情。
- 优点：信息效率高、天然移动端友好；缺点：容易像模板，需要好图/好项目撑场。
- 参考：bentofolio、SaaS 官网及 Apple 产品页。

## 六、建议

先做 **方向 A 或 B 的纯静态版本**（单页、无 3D、图片压缩），1 MB 以内，滚动入场 + 微交互做精，比堆 3D 更容易显得高级且不花流量。等有素材/作品图后，再往 Bento 或加入轻量 canvas 效果迭代。方向 B 若选，默认暗色 + 亮色切换即可。

## 七、参考链接

- Awwwards 案例：https://www.awwwards.com/sites/arcs-portfolio ；https://awwwards.com/sites/artem-shcherban-portfolio ；https://awwwards.com/sites/leo-parpeix-portfolio-2026
- 趋势综述：https://www.uixdraft.com/blog/web-design-trends-2026 ；https://www.netwexus.com/web-design-trends/ ；https://www.anglia.com.hk/zh-hans/article/web-design-trends
- 案例盘点：https://socialanimal.dev/zh/blog/best-designed-websites-2026-examples ；https://colorlib.com/wp?p=348011
- 模板生态：https://adminlte.cn/blog/tailwind-portfolio-templates

## 八、别人网站上一般放什么、怎么运营（2026-12-19 补充调研）

来源：USC《From Academic Identity to GitHub Pages》、Baylor LibGuides《Your academic website》、Gribble Lab《How to design your academic website》(2025)、Portfolio Architecture 参考、DodaTech 2026 作品集建议、DEV 2026 开发者作品集指南。

**四类身份的内容标配**

| 类型 | 必备板块 | 加分项 | 不放 |
|---|---|---|---|
| 学术型（学生/研究者） | 身份句（姓名·院系·方向）、Bio、Research、Publications（按 已发表 / 在投 under review / 撰写中 working paper 标注）、CV PDF、邮箱 | Talks/Poster、Software 链接、ORCID/Google Scholar、News 小栏 | 空页面、未标注状态的“论文” |
| 工程师型 | Hero（你是谁+做什么+是否可联系）、3–5 个案例（Problem/Approach/挑战/Results/会怎么改进）、诚实的技能表、GitHub、联系方式 | Writing/Blog、/now 页、/uses 页、RSS | 教程克隆项目（todo、weather、Netflix clone）、25 项“精通”技能 |
| 设计/创意型 | 作品网格、About、过程/方法、认可、联系 | 实验性交互、过程稿 | 只堆图不写思路 |
| 写作/思想型 | 文章列表 + RSS、About、订阅 | /now、书单 | 重装饰、自动播放 |

**共性规律**
1. 10 秒测试：不滚动就能看出 姓名 / 身份 / 方向 / 邮箱 / CV 入口；一句具体的话——“I study [problem] using [method] in [context]”，不写“对 AI、数据、设计都感兴趣”。
2. 主张必须有可点开的证据：论文 PDF/DOI、GitHub 仓库、图、demo；诚实标注状态（under review / in progress）。
3. 分层：完整记录在 CV；Research 列表可全列（论文天然是清单型）；Projects 只精选 3–5 个案例；更多作品收进 "More on GitHub"。
4. 每块一个任务：Home 身份+亮点；Research 问与证；Work 能力证明；Writing 表达；CV 完整记录；Contact 触达。
5. News / Now 小栏（带日期）：最近在投、实习、录用的动态，比长简介更鲜活。
6. 图用真实结果图（论文图、系统截图），不用图库图、无自动播放视频。

**运营方式**
- 节奏：事件驱动更新（论文投出/录用、新项目上线、实习开始）+ 每学期初 30 分钟体检（链接、CV 日期、Now 栏）。
- 维护成本：内容写成 JSON/Markdown，改文字不改结构；CV 用独立 PDF 并标注更新日期；每个论文/项目留稳定锚点便于简历链接。
- 分发：GitHub 主页 README、简历抬头、邮件签名、Google Scholar/ORCID 都指回主页；投实习把主页放在 GitHub 旁边。
- 观测：可选轻量统计（查看哪篇被点最多）；没有统计也能用服务器 nginx 日志粗看。
- 忌讳：空页 “coming soon”、过期状态（“在找实习”挂了一年）、把未发表说成已发表、手机号明文放首页。

**对本站的落地**：混合型——Research 为第一板块（6 篇，状态如实：在投 / 候选稿 / 撰写中），Work 精选 3–4 个系统案例，Writing 暂缓，CV 用现有 PDF 链接，News 栏 3 条，Contact 只放邮箱 + GitHub +（可选）微信/小红书不发。
