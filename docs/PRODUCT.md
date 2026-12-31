# PRODUCT — x-good-reads

本文是人类与 agent 共用的产品事实来源。路径、脚本、URL、字段名与仓库现状一致；改产品边界前先改本文。

## 1. 一句话定位

把一条 X 帖子（或同一页上的多篇公开材料）收成可阅读、可转发的静态 HTML 页，再把该页 URL 发给别人。

目标用户：

- 仓库所有者：把选定的公开帖子写入 `content/x/`，经测试后发布到 GitHub Pages。
- 公开读者：打开 `https://yurkingw.github.io/x-good-reads/` 或单帖页 `https://yurkingw.github.io/x-good-reads/x/<status_id>/`，阅读标题、来源、AI 摘要和原文，并打开原帖。

相对直接丢 X 书签或外链，本站提供：固定阅读顺序（标题 → Source → AI summary → Original → 页脚声明）、英/中摘要切换、站内托管的图片/GIF/视频（避免只依赖 `twimg.com` 热链）、绝对 `https` 的 `og:image` / `twitter:image`，以及在 X CDN 失效后仍能打开的存档页。原文版权归原作者；页脚写明本站是可读存档，原帖为准。

当前 `main`（`46f6bf9`，2026-12-30）上有 12 条 `content/x/<status_id>.json`，没有同名 `.md`。站点标题是 `X Good Reads`，公开导语是 `One X post, one page. Share the link anywhere.`。

## 2. 核心主链路（Must-Have）

1. **写入结构化条目。** 每条内容是 `content/x/<status_id>.json`，或同名 `.md`（YAML front matter + 正文）。文件名必须等于 `status_id`。同一 id 不得同时存在 `.json` 与 `.md`。`status_id` 在 JSON 里必须是字符串（雪花 id 超出 `Number.MAX_SAFE_INTEGER`）。字段包括 `title`、`author_name`、`author_handle`、`created_at`、`original_url`、`summary_en`（或别名 `summary`）、`summary_zh`、`images`、`videos`、可选 `sources` / `share_description`、`full_text`。
2. **媒体落盘。** 图片、动图、视频放在 `media/x/<status_id>/`。JSON 里写根相对路径，例如 `/media/x/<status_id>/video.mp4`，不要带 `pathPrefix`。禁止把 `pbs.twimg.com`、`video.twimg.com` 或其他 `twimg.com` 主机当作唯一副本。官方回放页只接受 `https://x.com/i/broadcasts/<id>`；`pscp.tv` 与 `.m3u8` 播放列表会被拒绝。`src/lib/posts.js` 的 `mediaReference()` 仍接受非 `twimg.com` 的 `http(s)` 媒体 URL；当前 `content/x/2136741672444965151.json` 的两条视频 `src` 指向 `https://trinkle23897.github.io/beating-neural-nets/figures/`，海报仍是站内 `/media/x/2136741672444965151/` 路径。
3. **手工或 ingest。** 手工：直接提交内容文件。自动：`workflow_dispatch` 触发 `.github/workflows/ingest.yml`（`ref` 必须是 `main`），由 `scripts/ingest.js` 读取环境变量 `TWEET_URL`、`STATUS_ID`、`TITLE`、`AUTHOR_NAME`、`AUTHOR_HANDLE`、`CREATED_AT`、`FULL_TEXT`、`SUMMARY`、`SUMMARY_EN`、`SUMMARY_ZH`。CLI 还可读 `IMAGES`、`SOURCES`、`CONTENT_DIR`、`MEDIA_DIR`、`GITHUB_OUTPUT`。未给 `full_text` 时依次请求 `https://api.fxtwitter.com/status/<id>` 与 `https://api.vxtwitter.com/Twitter/status/<id>`；抓取失败或媒体下载失败则不写内容文件。本仓库的 Action 不调用摘要 API，摘要由调用方提供。
4. **校验与构建。** `src/lib/posts.js` 的 `loadPosts()` 读取 `content/x/`，校验 id、媒体路径、http(s) URL。`src/lib/render.js` 用 markdown-it（`html: false`）渲染摘要与原文。`npm run build`（`eleventy`）输出 `_site/`。`pathPrefix` 为 `/x-good-reads/`，`baseUrl` 为 `https://yurkingw.github.io/x-good-reads`。`eleventy.config.js` 用 `addPassthroughCopy` 发布 `media/`、`src/css`、字体与 `favicon.svg`。
5. **测试。** `npm test` 运行 `node --test test/*.js`。当前基线是 55 项全部通过。`test/build.test.js` 会先跑 Eleventy，再检查首页与每条帖子页的顺序、OG、主题控件，并在本机有 Chrome 时用 `playwright-core` 测 375 / 1280 视口。
6. **发布。** 推送到 `main` 触发 `.github/workflows/pages.yml`：`npm ci`、`npm test`、`actions/upload-pages-artifact@v5`（`path: _site`）、`actions/deploy-pages@v5`。`pages.yml` 本身不单独调用 `npm run build`；`_site/` 由 `test/build.test.js` 里的 Eleventy 写出。Pages 源必须选 GitHub Actions。`ingest` 在默认 `GITHUB_TOKEN` 推送后不会再次触发 `on: push`，因此成功后执行 `gh workflow run pages.yml --ref main`。本地预览：`npm ci`、`npm run dev`，打开 `http://localhost:8080/x-good-reads/`。

页面顺序固定：帖子标题，然后 Source（作者、handle、UTC 时间、Open on X，以及可选 Links），然后 AI summary（默认英文，可切中文），然后 Original（原文 Markdown、视频、图片），然后页脚。时间显示为 `YYYY-MM-DD HH:MM UTC`。

## 3. 项目与子系统可量化目标（/project-goals）

### 项目级指标

- `npm ci && npm test` 退出码 0；当前 `node --test test/*.js` 为 55 项全部通过、0 失败。通过标准与 reporter 无关：退出码 0 且失败数为 0（TAP 报 `# fail 0`，spec reporter 报 `fail 0`）。
- `npm run build` 后存在 `_site/index.html`、`_site/css/site.css`、`_site/favicon.svg`、`_site/media/site/og-default.jpg`，以及每条 `content/x/` 下 `.json` / `.md` 对应的 `_site/x/<status_id>/index.html`。当前为 1 个首页 + 12 个帖子页，共 13 个 `index.html`。期望 HTML 数按 `1 + content/x 下 json/md 文件数` 动态计算，不把 13 写成永久常量。
- 首页含样例链 `href="/x-good-reads/x/2117512471930167377/"`。样例页 DOM 顺序为 `id="meta"`、`id="summary"`、`id="original"`、`id="notice"`。
- 每页 `og:image` 与 `twitter:image` 为同一绝对 URL，前缀 `https://yurkingw.github.io/x-good-reads/media/`，`twitter:card` 为 `summary_large_image`。无图帖与首页使用 `https://yurkingw.github.io/x-good-reads/media/site/og-default.jpg`。视频帖 `2117762468177183064` 使用该帖 `poster.jpg`。
- 构建后的 HTML 不含 `twimg.com`。站内媒体路径匹配 `/media/x/<status_id>/<file>`，且磁盘文件存在。
- 摘要：英文 `summary_en`（或 `summary`）目标 120–180 词、硬上限 250 词，计数 `/\b[\w'-]+\b/g`；中文 `summary_zh` 目标 220–350 字、硬上限 500 字，计数为去掉全部空白后的长度。超限时 `scripts/ingest.js` 在写文件前失败。空摘要允许，页面显示尚无摘要。
- 媒体：单文件宜小于 25MB；超过 50MB 必须在 PR 中说明；禁止提交超过 95MB 的文件。当前已跟踪 5 个 `media/x/<status_id>/*.mp4`，最大托管文件是 `media/x/2117762468177183064/video.mp4`（9975410 字节）。分享图宜小于 300KB；`media/site/og-default.jpg` 为 23877 字节。
- `pages` 工作流在 `main` 上跑通后，`https://yurkingw.github.io/x-good-reads/` 与样例页 `https://yurkingw.github.io/x-good-reads/x/2117512471930167377/` 可打开。
- 公开 UI 文案保持英文；中文标题、作者名、摘要、原文用 `lang="zh-CN"` 标记。`test/copy.test.js` 禁止仓库文案出现指定聊天应用名与城市时钟字符串。
- 有 Chrome（`/usr/bin/google-chrome`、`/usr/bin/chromium` 或 `/usr/bin/chromium-browser`）时，`test/build.test.js` 打印 `EN_UI_RUNTIME {"status":"ran"...}`，且 1280×800 与 375×812 的 `maxOver <= 1`。
- 打开或更新 PR、或声称构建/入库/改动可用之前，跑完 `.claude/skills/verify/SKILL.md` 中的全部命令且退出码为 0。

### 子系统成功标准与 Eval 门禁

| 子系统 / 模块 | 可量化成功指标 | 自动验证 / Eval 入口 |
| --- | --- | --- |
| `src/lib/posts.js` | `loadPosts()` 要求文件名等于字符串 `status_id`；拒绝未加引号的雪花 id、重复 id、`twimg.com` 媒体 URL、`pscp.tv` / `.m3u8`；`safeHttpUrl()` 只保留 `http:` / `https:`；`og_image` 为站内绝对 `https` URL | `node --test test/posts.test.js` |
| `src/lib/render.js` | markdown-it `html: false`；原文 HTML 被转义；`http(s)` 外链带 `rel="noreferrer noopener"` | `node --test test/render.test.js` |
| `src/lib/content-lang.js` | 中文块标 `zh-CN`；残留汉字扫描忽略已标记中文块 | `node --test test/content-lang.test.js` |
| `scripts/ingest.js` | 摘要超限、抓取失败、媒体下载失败、HTML 载荷或超过 95MB 时不写内容文件；`mediaFile()` 拒绝媒体目录之外的路径 | `node --test test/ingest.test.js` |
| `eleventy.config.js` / `src/index.njk` / `src/post.njk` / `src/_includes/base.njk` | 首页 + 每条内容一页；样例 DOM 顺序 `meta` → `summary` → `original` → `notice`；无 `is-multisource`；有 Chrome 时 375 与 1280 的 `maxOver <= 1` | `node --test test/build.test.js`；`node --test test/standard-shell.test.js`；`node --test test/orchestrator-page.test.js`；`npm run build` |
| `src/css/site.css` | Flint Day/Night token、八级间距、阅读宽度锁定；禁止旧强调色、`--accent`、`Inter`、`backdrop-filter` | `node --test test/craft.test.js`；`node --test test/build.test.js` |
| `.github/workflows/pages.yml` 与 `.github/workflows/ingest.yml` | `pages` 是唯一发布路径；ingest 输入走环境变量；ingest 结束后 `gh workflow run pages.yml --ref main`；工作流不含其他静态托管名 | `node --test test/contract.test.js` |
| 公开文案 | 仓库文案不含指定聊天应用名与城市时钟字符串；公开导语无括号补充 | `node --test test/copy.test.js` |
| `.claude/skills/verify/SKILL.md` | 打开或更新 PR 前，技能内全部 bash 块退出码 0；HTML 数等于 `1 + content/x` 条目数；密钥扫描只报文件名 | 按该技能全文执行；汇总入口仍是 `npm test` 与 `npm run build` |

## 4. 明确不做（Non-Goals / Anti-Goals）

- 不做后端、登录、会话、数据库、评论或用户系统。站点是 GitHub Pages 上的只读静态页。
- 不把发布迁到 Vercel、Netlify、Cloudflare 或其他付费托管。`test/contract.test.js` 断言 `pages.yml` 是唯一发布路径，且工作流中不出现这些名字。
- 不把 X 文章页、第三方网页整页镜像进仓库；外链保持 `rel="noreferrer noopener"`。只托管图片、GIF、视频文件。
- 不把 `twimg.com` 热链当作媒体的唯一副本；不把 Periscope / `.m3u8` 播放列表写入 `videos`。
- 不把超过 95MB 的文件提交进 git；当前约 9.6MB 的样例视频不需要 Git LFS。
- 不回填历史上未托管媒体的旧帖；已指向 X CDN 的帖子必须改存到 `media/x/<status_id>/`。
- 内容入库（只改 `content/x/` 与 `media/x/`）不得顺带改壳层：不改 `src/css/site.css`、`src/_includes/base.njk`、主题控件、字体或阅读宽度。
- 不在内容 PR 里改 CI 权限模型、不删除 `ingest` 末尾的 `gh workflow run pages.yml --ref main`。
- 不把 `${{ inputs.full_text }}` 改成 shell 展开；ingest 输入只通过环境变量传给 `scripts/ingest.js`。
- 不由 agent 擅自合并 PR、force-push `main`、或在未获所有者确认时改 `site.config.js` 的 `pathPrefix` / `baseUrl`。
- 不新增标签页、搜索、RSS、站点地图或第二套多源页面壳。`#22` 曾把 hackbot 帖做成 multisource 页，`#25` 已恢复标准单帖壳；`test/build.test.js` 断言页面不含 `is-multisource`。
- 不把本仓库做成通用 CMS 或 X 全量备份。

## 5. 关键产品取舍记录

| 日期 | 决策 | 放弃的方案 | 原因 |
| --- | --- | --- | --- |
| 2026-11-05 | 用 Eleventy 从 `content/` 生成 GitHub Pages 项目站，路由 `/x/<status_id>/`（`#1`） | 自建后端或其它静态托管 | 一条帖子一页，把 URL 发给别人即可；`pages` 是唯一发布路径 |
| 2026-11-05 | 公开壳层与摘要默认英文，保留中文摘要切换（`#2`） | 整站中文 UI | 转发对象不限于中文读者；中文内容继续存放 |
| 2026-11-05 | 时间一律显示 UTC，昼夜主题（`#3`） | 按读者本地时区或城市时钟显示 | 存档时间与原帖时刻对齐，避免地区时钟文案 |
| 2026-11-05 | 把帖内图片/视频托管到 `media/x/<status_id>/`（`#6`） | 继续热链 `twimg.com` | CDN 热链会失效；`posts.js` 拒绝 X CDN 媒体 URL |
| 2026-11-05 | `og:image` / `twitter:image` 使用站内绝对 `https` URL（`#7`） | 根相对路径或 X CDN 图 | 分享卡片需要稳定的站内图；顺序为托管照片、视频海报、`media/site/og-default.jpg` |
| 2026-11-05 | 摘要硬上限：英文 250 词、中文去空白 500 字（`#8`） | 不限制摘要长度 | 摘要用于略读，不得复述全文；超限则 ingest 不写文件 |
| 2026-11-09 | UI chrome 译为英文，中文内容保留并加 `lang="zh-CN"`（`#15`） | 中英混合控件文案 | 公开界面统一英文；残留汉字扫描忽略已标记的中文块 |
| 2026-12-02 | 恢复标准单帖壳：Source、AI summary、Original（`#25`） | 为单帖保留 multisource 专用页（`#22`） | 全站共用一套阅读顺序，避免第二套页面结构 |
| 2026-12-06 | 共享壳层改为 Flint 冷石灰（`#27`） | 继续使用 day-blue / night-red 强调色（`#12`） | 阅读站用石灰中性色；`craft.test.js` 锁定 Day/Night token，并禁止旧强调色回到 CSS |
| 2026-12-06 | 两篇 Erwin 文章归档在同一 `status_id` 页（`2674044`） | 拆成两个 URL | 同一组公开材料共用一页，仍走标准壳 |
| 2026-11-29 | Galaxy 回放使用官方 `https://x.com/i/broadcasts/<id>` 嵌入（`#19`） | 下载整场直播或使用 `pscp.tv` / `.m3u8` | 官方广播页是文件播放器之外的唯一例外；播放列表被拒绝 |

## 6. 新需求实证调研门禁（/empirical-research）

1. **对照边界**：先核对 `docs/DESIGN.md` 第 5 节长期设计原则与本文档「子系统目标 / 明确不做」，冲突则先停下请人拍板。
2. **实证检验**：用真实构建产物、测试输出、现网/仓内数据或最小一次性原型验证假设，不凭空猜测。
3. **沉淀结论**：结论改变产品取舍时补录第 5 节；发现可复现缺陷模式时下沉为 `test/*.js` 回归测试或 `.claude/skills/verify/SKILL.md` 检查，不堆新散文。
