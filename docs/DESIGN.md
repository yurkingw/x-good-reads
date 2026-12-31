# DESIGN — x-good-reads

公开 UI 改动仍需美学 brief 与 CL-V 视觉复核。只入库内容（`content/x/`、`media/x/`）不触发整站壳层重设计。

外观以当前 `src/css/site.css` 为准：Flint 冷石灰（`#27`，2026-12-06）。Day 与 Night 共用同一套石灰中性色，没有独立 `--accent`。

## 1. 外观与设计系统

字体：

- 标题与 `time`：`--font-serif: "Cormorant Garamond", Georgia, "Times New Roman", serif`
- 正文与控件：`--font-sans: "Plus Jakarta Sans", "Noto Sans SC", "PingFang SC", ui-sans-serif, sans-serif`
- 字体文件由 `@fontsource-variable/cormorant-garamond` 与 `@fontsource-variable/plus-jakarta-sans` 经 `addPassthroughCopy` 发到 `_site/fonts/`。`html { font-size: 16px; }`。`body` 使用 `font-optical-sizing: auto` 与 `font-feature-settings: "ss01" on, "cv11" on`。

间距八级：`--s-1: 4px`、`--s-2: 8px`、`--s-3: 12px`、`--s-4: 16px`、`--s-5: 24px`、`--s-6: 32px`、`--s-7: 48px`、`--s-8: 64px`。默认 `--pad-x: var(--s-5)`，`--inset-row: var(--s-4)`，`--inset-card: var(--s-5)`。`max-width: 390px` 时 `--pad-x` 与 `--inset-card` 改为 `var(--s-4)`。

圆角：`--radius-sm: 10px`、`--radius-md: 16px`、`--radius-lg: 20px`、`--radius-pill: 999px`。

阅读宽度：帖子页 `--measure: 36rem`；首页 `--measure-index: 40rem`。`main` 与 `.notice` 浮在卡片上：`background: var(--card)`，`main` 使用 `border-radius: var(--radius-lg)` 与 `box-shadow: var(--shadow-card)`。

Day（`:root, [data-theme="day"]`）：

| Token | 值 |
| --- | --- |
| `--ground` | `#E8E6E5` |
| `--card` | `#F8F7F6` |
| `--card-hover` | `#F1EFEE` |
| `--ink` | `#242221` |
| `--body` | `#4A4846` |
| `--meta` | `#5C5A58` |
| `--line` | `#D3D1CF` |
| `--pill` | `#D3D1CF` |
| `--pill-hover` | `#C5C3C1` |
| `--cta` | `#242221` |
| `--cta-contrast` | `#F8F7F6` |
| `--shadow-card` | `0 1px 2px rgba(36, 34, 33, 0.04), 0 10px 28px rgba(36, 34, 33, 0.06)` |

Night（`[data-theme="night"]`，以及 Auto 且 `prefers-color-scheme: dark` 时的 `:root:not([data-theme="day"]):not([data-theme="night"])`）：

| Token | 值 |
| --- | --- |
| `--ground` | `#1E1C1B` |
| `--card` | `#2B2928` |
| `--card-hover` | `#242221` |
| `--ink` | `#E8E6E5` |
| `--body` | `#B8B6B4` |
| `--meta` | `#9C9A98` |
| `--line` | `rgba(232, 230, 229, 0.12)` |
| `--pill` | `#373533` |
| `--pill-hover` | `#444240` |
| `--cta` | `#E8E6E5` |
| `--cta-contrast` | `#1E1C1B` |
| `--shadow-card` | `0 0 0 1px rgba(232, 230, 229, 0.10), 0 16px 40px rgba(0, 0, 0, 0.40)` |

字号角色（窄屏 / `min-width: 640px`）：`--t1-size` 28px / 40px（帖子 `h1`），`--t2-size: 24px`（首页 `h1`），`--t3-size: 16px`（导语与原文），`--t4-size: 16px`（摘要），`--t5-size` 15px / 16px（品牌与元数据），`--t6-size: 13px`（标签、byline、分段控件），`--t-list-size` 17px / 20px（首页标题）。中文摘要 `.summary-body.is-zh` 行高 `1.7`。

顶栏 `.top` 高度 `var(--s-7)`（48px），底边 `1px solid var(--line)`，背景透明。左侧 `Home` 链到 `https://yurkingw.github.io/`，品牌链回站点根。右侧分段控件 `Auto` · `Day` · `Night`。选中项背景 `--cta`、文字 `--cta-contrast`。浅色外观下选中的 Auto 为 `rgb(36, 34, 33)` 底、`rgb(248, 247, 246)` 字（`#20`）。主题写入 `localStorage` 键 `ygh-theme`，并兼容旧键 `xgr-theme`。`Auto` 不设置 `data-theme`，跟随系统。

禁止重新引入 `test/craft.test.js` 与 `test/build.test.js` 已否定的旧色，例如 `#2f5f9e`、`#b54a4a`、`#efe6da`、`#f8f4ed`、`#1a1613`，以及 `--accent`、`backdrop-filter`、字体 `Inter`。

## 2. 信息架构与页面层级

真实路由只有两类，均带 `pathPrefix` `/x-good-reads/`：

- 首页 `/` → `_site/index.html`。`h1` 为站点标题，导语 `One X post, one page. Share the link anywhere.`。列表 `.index` 按 `created_at` 降序。每行：标题、最多两行摘要（`-webkit-line-clamp: 2`）、作者 · `@handle` · UTC 时间。最新一行另有实心 `Read`。无帖时显示 `No posts yet.`。
- 帖子页 `/x/<status_id>/`。顺序：`h1` 标题 → Source（Author、Handle、Published、Original / Open on X，可选 Links）→ AI summary → Original → 页脚。

没有标签页、搜索、RSS 或独立语言站点。摘要语言切换只出现在同时具备可切换摘要的帖子页：`English` / `Chinese`。仅一种摘要时不渲染该控件。文档 `lang="en"`；中文块标 `lang="zh-CN"`。

首屏密度：顶栏 + 卡片内标题与来源。首页列表从 `.index` 开始。帖子页摘要块 `.summary` 使用 `--card-hover` 与 `--radius-md`。原文在摘要之下，顶部分隔线。

断点与可读性：

- `min-width: 640px`：帖子 `h1` 升到 40px，列表标题 20px，来源 `dl` 两列。
- `max-width: 390px`：顶栏可换行，左右内边距收到 16px；回顶按钮改用 `--s-3` 边距；正文右侧为固定 `Top` 留出通道。
- `max-width: 375px`：首页最新行的 `Read` 叠到摘要下方。`#11` 要求 375px 仍完整显示 Auto · Day · Night。
- `min-width: 391px`：正文右内边距随列边距增大而收回，避免与 `Top` 重叠。
- 点击热区：主题/语言按钮、`Home`、品牌、`Open on X`、来源链接、`Read`、`Top` 均为 44px 量级。
- `html { overflow-x: clip; }`。`test/build.test.js` 在 1280×800 与 375×812、Day 与 Night 下测量溢出，`maxOver` 须 ≤ 1。

## 3. 交互与状态约定

本站是静态 HTML，交互只有页面内脚本：

- 主题：`Auto` / `Day` / `Night`。选择写入 `ygh-theme`。无 JS 时仍可读；未写 `data-theme` 时 CSS 跟随 `prefers-color-scheme`。
- 摘要语言：有 JS 时按钮切换 `.is-zh-on`。无 JS 且双语俱全时，`<noscript><a href="#summary-zh">Chinese</a></noscript>` 用 `:target` 显示中文。默认英文在上。
- 回顶：`.back-to-top` 初始 `hidden`，滚动超过一屏后显示，可见文字 `Top`，`aria-label` 与 `title` 为 `Back to top`。`prefers-reduced-motion: reduce` 时 `scrollTo` 使用 `auto`，否则 `smooth`。
- 空态：无帖 `No posts yet.`；无作者 `Unknown author` / `Unknown`；无时间 `Unknown`；无摘要 `No summary yet. Add a summary in the content file, then publish.`；缺一种语言时 `Chinese summary unavailable.` 或 `English summary unavailable.`。
- 媒体：站内图片 `loading="lazy"`，`alt="Post image"`。文件视频为 `<video controls playsinline preload="metadata">`。官方广播加载一次 `https://platform.x.com/widgets.js`。原文 HTML 被转义。外链 `rel="noreferrer noopener"`。
- 无全站筛选或搜索。坏链与第三方页 404 不由本站修复；本站只保证自己托管的 `media/` 路径在构建产物中存在。

## 4. 视觉与功能验收基线

验收步骤以 `.claude/skills/verify/SKILL.md` 为准。最低命令：

```bash
npm ci
npm test
npm run build
```

可测量基线（对照当前 `main` `46f6bf9`）：

- `npm test`：55 通过、0 失败。含 Flint token、八级间距、主题/语言分段控件、构建契约、Chrome 下 375 与 1280 的溢出矩阵。
- 构建产物：1 个首页 + 当前 12 条 `content/x/*.json` 对应帖子页。期望 `index.html` 数按 `1 + content/x 下 json/md 文件数` 计算。
- 零横向溢出：上述矩阵中 `maxOver <= 1`，分段按钮文字不被裁切，`Top` 热区 44。
- OG / 媒体：每页 `og:image` 与 `twitter:image` 为 `https://yurkingw.github.io/x-good-reads/media/...`；`_site/media/` 含对应文件；HTML 不含 `twimg.com`。
- URL 路由保持：`/` 与 `/x/<status_id>/`，本地与 Pages 均带 `/x-good-reads/` 前缀。自定义域名时才把 `site.config.js` 的 `pathPrefix` 改为 `"/"`。
- 内容入库不得改壳层文件。公开 UI 改动必须先有美学 brief 与 CL-V 视觉复核，并重跑 `test/craft.test.js` 与 `test/build.test.js`。

明确禁止：改回 day-blue / night-red 强调色；引入 `--accent`、`Inter`、`backdrop-filter`；把公开控件改回中文；为单帖另做一套页面壳；在 375px 裁掉 Auto · Day · Night；用 `overflow: hidden` 掩盖横向溢出；把 `og:image` 写成根相对路径或 `twimg.com`。

## 5. 长期设计原则（Durable Design Principles · /design-principles）

### 机械约束去向（Mechanical Constraints — Shift Left）

凡可由单测、构建或只读 verify 锁死的机械约束，按下表下沉，不靠临场目测：

| 机械约束 | 锁死入口 |
| --- | --- |
| Flint Day/Night token 锁定，并禁用旧强调色、`--accent`、`Inter`、`backdrop-filter` | `test/craft.test.js` |
| 样例页 DOM 顺序、每页 OG / Twitter 分享图、375 与 1280 溢出矩阵、`is-multisource` 缺席 | `test/build.test.js` |
| 公开 UI 英文、禁词（指定聊天应用名与城市时钟字符串）、导语无括号 | `test/copy.test.js` |
| Pages 单路径契约、ingest 环境变量输入、摘要计数规则写在工作流说明里 | `test/contract.test.js` |
| 原文 HTML 转义、markdown 链接与换行 | `test/render.test.js` |
| 中文块 `lang="zh-CN"` 与残留汉字扫描例外 | `test/content-lang.test.js` |
| 标准单帖壳与 hackbot 页媒体 | `test/standard-shell.test.js` |
| 同一 `status_id` 上的两篇 Erwin 材料 | `test/orchestrator-page.test.js` |
| 媒体扩展名与体积、OG / 站内媒体路径、三件套文档路径、密钥卫生、构建 HTML 属性 URL | `.claude/skills/verify/SKILL.md` |

### 判断原则（Tradeoff Rules）

只放无法静态检查的长期设计 / 架构判断。能被上表锁死的条目不再重复。

| 原则 | 取舍方向（优先 X 而非 Y） | 适用边界 / 例外 |
| --- | --- | --- |
| 阅读顺序 | 优先固定单帖壳（标题 → Source → AI summary → Original → 页脚），而非为单帖另做信息架构 | 同一 `status_id` 可合并多篇公开材料，仍走同一套壳 |
| 公开界面语言 | 优先英文控件与导语，而非中英混合 chrome | 中文标题、作者、摘要、原文保留，并标 `lang="zh-CN"` |
| 媒体副本 | 优先把图片 / GIF / 视频落到 `media/x/<status_id>/`，而非把第三方热链当唯一副本 | 官方回放只接受 `https://x.com/i/broadcasts/<id>`；`twimg.com` 一律拒绝。当前 `content/x/2136741672444965151.json` 仍有两条非 `twimg.com` 的 `https` 视频 `src`，海报在站内 |
| 分享图 | 优先站内绝对 `https` `og:image`，而非根相对路径或 X CDN 图 | 无图时用 `media/site/og-default.jpg` |
| 壳层稳定 | 优先内容入库不改 CSS / 模板 / 字体 / 阅读宽度，而非顺手重设计 | 公开 UI 改动必须先有美学 brief 与 CL-V 视觉复核 |
| 发布路径 | 优先 GitHub Pages + `pages.yml`，而非第二套托管 | 自定义域名时才改 `site.config.js` 的 `pathPrefix` / `baseUrl`，且须所有者确认 |
| 窄屏完整 | 优先 375px 仍完整显示 Auto · Day · Night 与可读正文，而非裁切控件或用 `overflow: hidden` 掩盖溢出 | `maxOver <= 1` 的亚像素容差以 `test/build.test.js` 为准 |
| 新需求 | 优先先对照本节与 `docs/PRODUCT.md` 的子系统目标 / 明确不做，再用构建、测试或仓内数据验证，而非先改壳层再补文档 | 冲突时停下请人拍板；可复现缺陷下沉为测试或 verify 检查 |
