---
name: verify
description: 在打开或更新 PR、或声称构建/入库/改动可用之前，按 x-good-reads 仓库的真实脚本做测试、构建、产物与安全卫生检查。
---

# verify — x-good-reads

在仓库根目录执行。Node 须满足 `package.json` 的 `"node": ">=22"`。任一步失败即停止，不得声称改动可用。

## 何时运行

- 打开或更新 pull request 之前
- 声称 `npm test`、静态构建、内容入库或页面改动已经可用之前
- 内容入库之后，确认 `_site/` 路由、OG 与 `media/` 路径仍然成立

本技能不授权合并 PR，也不授权改业务代码。

## 1. 单元测试与静态构建

依赖与 CI 一致，先安装再测。`npm test` 会执行 `node --test test/*.js`；其中 `test/build.test.js` 会再跑一遍 Eleventy。

```bash
npm ci
```

通过：退出码 0。

```bash
npm test
```

通过：退出码 0 且测试汇总为 0 失败（TAP 报 `# fail 0`，spec reporter 报 `fail 0`）。当前 `main` 基线为 55 项全部通过。若本机没有 `/usr/bin/google-chrome`、`/usr/bin/chromium` 或 `/usr/bin/chromium-browser`，`test/build.test.js` 会打印 `EN_UI_RUNTIME {"status":"skipped"...}`，其余断言仍须通过。有 Chrome 时须看到 `"status":"ran"`，且 1280×800 与 375×812 的 `maxOver <= 1`（与 `test/build.test.js` 的亚像素容差一致）。

```bash
npm run build
```

通过：退出码 0；Eleventy 写出 `_site/`。当前内容集会复制字体与媒体，并写出首页加 11 个帖子页。

## 2. 公开产物、路由、OG 与媒体

确认构建产物与关键路由存在：

```bash
test -f _site/index.html && test -f _site/css/site.css && test -f _site/favicon.svg && test -f _site/media/site/og-default.jpg && test -f _site/x/2117512471930167377/index.html && test "$(find _site -name 'index.html' | wc -l)" -eq 12
```

通过：退出码 0。首页加当前 11 条 `content/x/*.json` 对应帖子页，共 12 个 `index.html`。若内容条数变化，把末尾的 `12` 改成 `1 + content/x 下 json/md 文件数`。

确认每页 OG / Twitter 图是站内绝对 `https` URL，且首页与样例页含约定路径：

```bash
node --input-type=module -e '
import fs from "node:fs";
import path from "node:path";

function walk(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else if (entry.name.endsWith(".html")) out.push(full);
  }
  return out;
}

const files = walk("_site");
if (files.length < 12) {
  console.error("expected at least 12 html files, saw", files.length);
  process.exit(1);
}

const origin = "https://yurkingw.github.io/x-good-reads/media/";
for (const file of files) {
  const html = fs.readFileSync(file, "utf8");
  const og = [...html.matchAll(/property="og:image" content="([^"]+)"/g)].map((m) => m[1]);
  const tw = [...html.matchAll(/name="twitter:image" content="([^"]+)"/g)].map((m) => m[1]);
  if (og.length !== 1 || tw.length !== 1 || og[0] !== tw[0] || !og[0].startsWith(origin) || !og[0].startsWith("https://")) {
    console.error("bad share image", file, og, tw);
    process.exit(1);
  }
  if (!html.includes("twitter:card\" content=\"summary_large_image\"")) {
    console.error("missing twitter:card", file);
    process.exit(1);
  }
}

const index = fs.readFileSync("_site/index.html", "utf8");
if (!index.includes("href=\"/x-good-reads/css/site.css\"")) process.exit(1);
if (!index.includes("href=\"/x-good-reads/x/2117512471930167377/\"")) process.exit(1);
if (!index.includes("https://yurkingw.github.io/x-good-reads/media/site/og-default.jpg")) process.exit(1);

const sample = fs.readFileSync("_site/x/2117512471930167377/index.html", "utf8");
const markers = ["id=\"meta\"", "id=\"summary\"", "id=\"original\"", "id=\"notice\""];
const positions = markers.map((marker) => sample.indexOf(marker));
if (positions.some((n) => n < 0) || positions.join() !== [...positions].sort((a, b) => a - b).join()) {
  console.error("sample page order is wrong", positions);
  process.exit(1);
}
console.log("artifact routes and share images ok", files.length);
'
```

通过：退出码 0，并打印 `artifact routes and share images ok`。

确认 `.json` 与 `.md` 帖子里的站内媒体路径在磁盘与 `_site/media/` 中都存在。用 `loadPosts()` 读取 `images`、`videos[].src` / `videos[].poster`，并扫描 `full_text`、`summary_en`、`summary_zh` 中的 `/media/x/<status_id>/<file>`：

```bash
node --input-type=module <<'EOF'
import fs from "node:fs";
import path from "node:path";
import { loadPosts } from "./src/lib/posts.js";

const posts = loadPosts();
const missing = [];
const seen = new Set();
const embedded = /\/media\/x\/[0-9]+\/[^\s"')<>]+/g;

function check(sitePath) {
  const text = String(sitePath || "").trim();
  if (!text.startsWith("/media/")) return;
  if (seen.has(text)) return;
  seen.add(text);
  const rel = text.replace(/^\//, "");
  if (!fs.existsSync(rel)) missing.push(rel);
  const built = path.join("_site", rel);
  if (!fs.existsSync(built)) missing.push(built);
}

for (const post of posts) {
  for (const image of post.images || []) check(image);
  for (const video of post.videos || []) {
    if (typeof video === "string") check(video);
    else {
      if (video?.src) check(video.src);
      if (video?.poster) check(video.poster);
    }
  }
  for (const field of [post.full_text, post.summary_en, post.summary_zh, post.summary]) {
    for (const match of String(field || "").matchAll(embedded)) check(match[0]);
  }
}

if (missing.length) {
  console.error(missing.join("\n"));
  process.exit(1);
}
console.log("hosted media paths ok", posts.length, seen.size);
EOF
```

通过：退出码 0，并打印 `hosted media paths ok`。官方广播 URL（`https://x.com/i/broadcasts/<id>`）不是站内文件，本步跳过。

## 3. 安全与仓库卫生红线

仓库允许把托管视频与 GIF 存成 `media/x/<status_id>/*.mp4`。当前已跟踪 5 个此类文件，最大的是 `media/x/2117762468177183064/video.mp4`。禁止的是 `.mov` / `.webm`，以及落在 `media/x/` 之外的 `.mp4`。

```bash
node --input-type=module -e '
import { execFileSync } from "node:child_process";
import fs from "node:fs";

const tracked = execFileSync("git", ["ls-files", "-z"], { encoding: "utf8" }).split("\0").filter(Boolean);
const badVideo = tracked.filter((file) => /\.(mov|webm)$/i.test(file));
const strayMp4 = tracked.filter((file) => /\.mp4$/i.test(file) && !/^media\/x\/\d{5,25}\/[^/]+\.mp4$/.test(file));
if (badVideo.length || strayMp4.length) {
  console.error({ badVideo, strayMp4 });
  process.exit(1);
}

const over95 = [];
const over50 = [];
const over25 = [];
for (const file of tracked) {
  if (!fs.existsSync(file) || !fs.statSync(file).isFile()) continue;
  const size = fs.statSync(file).size;
  if (size > 95 * 1024 * 1024) over95.push([size, file]);
  else if (size > 50 * 1024 * 1024) over50.push([size, file]);
  else if (size > 25 * 1024 * 1024) over25.push([size, file]);
}
if (over95.length) {
  console.error("tracked file over 95MB", over95);
  process.exit(1);
}
if (over50.length) {
  console.error("tracked file over 50MB; call this out in the pull request", over50);
  process.exit(1);
}
console.log("media hygiene ok", { mp4: tracked.filter((f) => f.endsWith(".mp4")).length, over25MB: over25.length });
'
```

通过：退出码 0。超过 25MB 但未超过 50MB 只记录，不失败；超过 50MB 必须先在 PR 说明，本命令仍失败，直到体积回到阈值内或所有者明确接受并改此检查。超过 95MB 一律失败。

扫描已跟踪文本中的密钥形态（排除 `package-lock.json`）：

```bash
node --input-type=module -e '
import { execFileSync } from "node:child_process";

const patterns = [
  "ghp_[A-Za-z0-9]{20,}",
  "github_pat_[A-Za-z0-9_]{20,}",
  "AKIA[0-9A-Z]{16}",
  "BEGIN (RSA |OPENSSH |EC )?PRIVATE KEY",
  "xox[baprs]-"
];
let failed = false;
for (const pattern of patterns) {
  try {
    const out = execFileSync("git", ["grep", "-nE", pattern, "--", ":!package-lock.json"], { encoding: "utf8" });
    if (out.trim()) {
      console.error(out);
      failed = true;
    }
  } catch (error) {
    if (error.status !== 1) throw error;
  }
}
if (failed) process.exit(1);
console.log("secret pattern scan ok");
'
```

通过：退出码 0，并打印 `secret pattern scan ok`。`git grep` 无匹配时退出码为 1，上面的脚本把它当成通过。

检查构建 HTML 的 `href` / `src` / `action` / `poster` 属性不含 `javascript:` 或 `data:text/html` URL，也不含 `twimg.com`。正文里普通提到 `javascript:` 的存档文字不算失败：

```bash
node --input-type=module <<'EOF'
import fs from "node:fs";
import path from "node:path";

function walk(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else if (entry.name.endsWith(".html")) out.push(full);
  }
  return out;
}

const unsafeAttr = /(?:href|src|action|poster)\s*=\s*["']\s*(?:javascript:|data:text\/html)/i;
const hits = [];
for (const file of walk("_site")) {
  const html = fs.readFileSync(file, "utf8");
  if (unsafeAttr.test(html)) hits.push(file + " unsafe attribute URL");
  if (/twimg\.com/i.test(html)) hits.push(file + " twimg.com");
}
if (hits.length) {
  console.error(hits.join("\n"));
  process.exit(1);
}
console.log("built html hygiene ok");
EOF
```

通过：退出码 0，并打印 `built html hygiene ok`。

确认工作区没有把构建产物或临时证据目录当成待提交文件：

```bash
git status --porcelain
git diff --stat main
```

通过：

- `_site/`、`node_modules/`、`.cache/` 已被 `.gitignore` 忽略，不出现在 porcelain 中。
- 不出现 `_evidence/`、`*.log`、未跟踪的临时下载。
- 仓库里已有的 `evidence/en-xgr/` 是历史记录，不要把它当成新的 `_evidence` 目录去删。
- 若本次任务只新增文档与本技能，则相对工作区只应看到 `docs/PRODUCT.md`、`docs/DESIGN.md`、`docs/THREAT-MODEL.md`、`.claude/skills/verify/SKILL.md`；提交之后 porcelain 应为空。`git diff --stat main` 在提交后应只列出这 4 个新文件。

## 报告格式

```
verify: PASS | FAIL
npm ci: <exit>
npm test: <exit> tests=<n> fail=<n>
npm run build: <exit>
artifacts: <exit> html=<n>
media paths: <exit>
media hygiene: <exit>
secrets: <exit>
built html: <exit>
git status: <简述>
```

全部为 PASS 且各命令退出码为 0，才能声称本次构建、入库或改动可用。
