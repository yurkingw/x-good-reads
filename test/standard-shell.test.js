import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { buildStoredPost, loadPosts } from "../src/lib/posts.js";

const root = process.cwd();
const ID = "2127427949158670768";
const samples = ["2117512471930167377", "2125008806249930999"];
const mediaDir = path.join(root, "media", "x", ID);
const pngPath = `/media/x/${ID}/image-1.png`;
const jpgPath = `/media/x/${ID}/v2ex-thread.jpg`;
const pngUrl = `https://yurkingw.github.io/x-good-reads/media/x/${ID}/image-1.png`;
const links = [
  ["@0xLogicrw write-up", "https://x.com/0xLogicrw/status/2127713414810415315"],
  ["V2EX thread", "https://v2ex.com/t/1261106"],
  ["James Kettle · Open on X", "https://x.com/albinowax/status/2127427949158670768"],
  ["Author follow-up", "https://x.com/albinowax/status/2127428177190351234"],
  ["PortSwigger research note", "https://portswigger.net/research/the-bug-bounty-website-that-tried-to-hack-me"]
];

test("this post uses the standard shell and keeps the Kettle identity", () => {
  const posts = loadPosts();
  const page = posts.find((post) => post.status_id === ID);
  assert.equal(page.multisource, undefined);
  assert.equal(page.ms, undefined);
  assert.equal(posts.some((post) => post.multisource === true), false);
  assert.equal(page.title, "In-scope bug bounty site tries to pwn your hackbot");
  assert.equal(page.author_name, "James Kettle");
  assert.equal(page.author_handle, "albinowax");
  assert.equal(page.created_at, "2026-11-30T15:42:03.000Z");
  assert.equal(page.original_url, links[2][1]);
  assert.equal(page.og_image, pngUrl);
  assert.equal(page.videos.length, 0);
  assert.deepEqual(page.images, []);
  assert.deepEqual(page.display_images, []);
  assert.deepEqual(page.sources.map((item) => [item.label, item.url]), links);
  assert.equal(page.sources.some((item) => item.pill === true), false);
  assert.equal(page.share_description.includes("analysis proxy"), false);
  assert.equal(page.share_description.includes("client attestation"), false);
  assert.match(page.summary_en, /places the public wording from those three sources in Original/);
  assert.match(page.summary_zh, /本页把这三处公开正文按 @0xLogicrw、V2EX、Kettle 的顺序放在 Original/);
  assert.doesNotMatch(page.summary_en, /does not copy|not copy the research note|not include the Chinese/i);
  assert.doesNotMatch(page.summary_zh, /不收录/);

  const ignored = buildStoredPost({
    status_id: "123456789012345",
    full_text: "plain post",
    multisource: true,
    ms: { zh_title: "unused" }
  });
  assert.equal(ignored.multisource, undefined);
  assert.equal(ignored.ms, undefined);

  const raw = fs.readFileSync(path.join(root, "content", "x", `${ID}.json`), "utf8");
  const data = JSON.parse(raw);
  assert.equal(Object.hasOwn(data, "multisource"), false);
  assert.equal(Object.hasOwn(data, "ms"), false);
  assert.equal(data.sources.some((item) => Object.hasOwn(item, "pill")), false);
  assert.deepEqual(data.images, [pngPath, jpgPath]);
  assert.equal(raw.includes("twimg.com"), false);
  assert.equal(raw.includes("redacted"), false);
  assert.equal(raw.includes("payload omitted"), false);
  assert.equal(raw.includes("已遮盖"), false);
  assert.equal(data.full_text.includes("hackbot  claiming"), true);
  assert.equal(data.full_text.includes(pngPath), true);
  assert.equal(data.full_text.includes(jpgPath), true);
  assert.equal(data.full_text.startsWith("授权测试站和阿里云官方接口，都向 AI 回了同一类钓鱼提示词"), true);

  for (const name of fs.readdirSync(path.join(root, "content", "x"))) {
    const other = JSON.parse(fs.readFileSync(path.join(root, "content", "x", name), "utf8"));
    assert.notEqual(other.multisource, true, name);
  }

  const css = fs.readFileSync(path.join(root, "src", "css", "site.css"), "utf8");
  const template = fs.readFileSync(path.join(root, "src", "post.njk"), "utf8");
  const base = fs.readFileSync(path.join(root, "src", "_includes", "base.njk"), "utf8");
  const postsLib = fs.readFileSync(path.join(root, "src", "lib", "posts.js"), "utf8");
  assert.doesNotMatch(css, /is-multisource|\.ms-head|\.ms-block|\.ms-prose|\.ms-figure|\.ms-points|\.ms-source/);
  assert.doesNotMatch(template, /multisource|ms-head|ms-block|id="logicrw"|id="v2ex"|id="sources"/);
  assert.match(template, /id="meta"/);
  assert.match(template, /id="summary"/);
  assert.match(template, /id="original"/);
  assert.doesNotMatch(base, /multisource|is-multisource/);
  assert.match(base, /class="is-post"/);
  assert.doesNotMatch(postsLib, /normalizeMultisource|multisource/);
});

test("this post hosts the original images and does not name a twimg host", () => {
  const names = fs.readdirSync(mediaDir).sort();
  assert.deepEqual(names, ["image-1.png", "v2ex-thread.jpg"]);
  for (const name of ["original-redacted.png", "v2ex-thread-redacted.jpg"]) {
    assert.equal(workingTreeHas(name), false, name);
  }

  const png = fs.readFileSync(path.join(mediaDir, "image-1.png"));
  const jpg = fs.readFileSync(path.join(mediaDir, "v2ex-thread.jpg"));
  assert.equal(png.length, 533174);
  assert.equal(jpg.length, 276057);
  assert.equal(sha256(png), "7c28a90d100efdf97849d43d4443925805cc9294d08e53dc71dabac64f73e7ce");
  assert.equal(sha256(jpg), "8d165cb14cd70a83dc81c6a8a67914e599db5500772b56940d3fe0b59ed46769");
  assert.deepEqual(pngSize(png), [1280, 3091]);
  assert.deepEqual(jpegSize(jpg), [1162, 1426]);
});

test("the page uses Source, AI summary, then Original", { timeout: 120_000 }, () => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), "xgr-shell-"));
  execFileSync(path.join(root, "node_modules", ".bin", "eleventy"), ["--output", out], {
    cwd: root,
    stdio: "pipe"
  });

  const html = fs.readFileSync(path.join(out, "x", ID, "index.html"), "utf8");
  assert.match(html, /<body class="is-post">/);
  assert.doesNotMatch(html, /is-multisource|class="ms-head"|class="ms-block"|id="logicrw"|id="v2ex"|id="sources"/);
  assert.doesNotMatch(html, /<video\b|<iframe\b|twimg\.com|platform\.x\.com\/widgets\.js/);
  assert.match(html, /<h1>In-scope bug bounty site tries to pwn your hackbot<\/h1>/);
  assert.doesNotMatch(html, /<h1[^>]*lang="zh-CN"/);
  assert.match(html, /<title>In-scope bug bounty site tries to pwn your hackbot · X Good Reads<\/title>/);
  assert.match(html, /property="og:title" content="In-scope bug bounty site tries to pwn your hackbot"/);
  assert.match(html, /name="twitter:title" content="In-scope bug bounty site tries to pwn your hackbot"/);
  assert.match(html, /name="twitter:card" content="summary_large_image"/);
  assert.match(html, new RegExp(`property="og:image" content="${pngUrl.replaceAll(".", "\\.")}"`));
  assert.match(html, new RegExp(`name="twitter:image" content="${pngUrl.replaceAll(".", "\\.")}"`));
  const description = html.match(/property="og:description" content="([^"]*)"/);
  assert.ok(description);
  assert.doesNotMatch(description[1], /analysis proxy|client attestation|system prompt/);
  assert.doesNotMatch(html.match(/name="twitter:description" content="([^"]*)"/)[1], /analysis proxy|client attestation/);

  const sourceAt = html.indexOf('<h2 id="meta-heading">Source</h2>');
  const summaryAt = html.indexOf('<h2 id="summary-heading">AI summary</h2>');
  const originalAt = html.indexOf('<h2 id="original-heading">Original</h2>');
  assert.ok(sourceAt >= 0 && summaryAt > sourceAt && originalAt > summaryAt);

  const meta = html.slice(html.indexOf('id="meta"'), html.indexOf('id="summary"'));
  assert.match(meta, /<dd class="author-name">James Kettle<\/dd>/);
  assert.match(meta, /<dd class="author-handle">@albinowax<\/dd>/);
  assert.match(meta, /<time datetime="2026-11-30T15:42:03\.000Z">2026-11-30 15:42 UTC<\/time>/);
  assert.match(meta, /<a class="original-url" href="https:\/\/x\.com\/albinowax\/status\/2127427949158670768">Open on X<\/a>/);
  const listed = [...meta.matchAll(/<a href="([^"]+)" rel="noreferrer noopener">([\s\S]*?)<\/a>/g)];
  assert.deepEqual(listed.map((item) => [item[2].replace(/<[^>]+>/g, ""), item[1]]), links);
  assert.match(meta, /<span class="keep-phrase"> · Open on X<\/span>/);
  assert.equal((html.match(/class="original-url"/g) || []).length, 1);

  assert.match(html, /data-lang="en"[^>]*aria-pressed="true"/);
  assert.match(html, /data-lang="zh"[^>]*aria-pressed="false"/);
  assert.match(html, /class="seg lang-switch"/);
  assert.match(html, /aria-label="Summary language"/);
  const visible = (value) => value
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&#39;/g, "'")
    .replace(/&quot;/g, "\"")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">");
  const countEnglishWords = (text) => (String(text).match(/\b[\w'-]+\b/g) || []).length;
  const countChineseChars = (text) => String(text).replace(/\s+/g, "").length;
  const enInner = html.match(/id="summary-en"[^>]*>([\s\S]*?)<\/div>/);
  const zhInner = html.match(/id="summary-zh"[^>]*>([\s\S]*?)<\/div>/);
  assert.ok(enInner && zhInner);
  const renderedEnWords = countEnglishWords(visible(enInner[1]));
  const renderedZhChars = countChineseChars(visible(zhInner[1]));
  assert.ok(renderedEnWords >= 120 && renderedEnWords <= 180, `rendered summary_en is ${renderedEnWords} words`);
  assert.ok(renderedZhChars >= 220 && renderedZhChars <= 350, `rendered summary_zh is ${renderedZhChars} characters`);
  assert.ok(renderedEnWords <= 250 && renderedZhChars <= 500);
  assert.doesNotMatch(visible(enInner[1]), /does not copy the research note|does not copy the forum|不收录/);
  assert.doesNotMatch(visible(zhInner[1]), /不收录/);

  const original = html.slice(html.indexOf('id="original"'), html.indexOf('id="notice"'));
  assert.match(original, /<div class="original-body" lang="zh-CN">/);
  const originalOrder = [
    "授权测试站和阿里云官方接口，都向 AI 回了同一类钓鱼提示词",
    "<h3>@0xLogicrw 的说明</h3>",
    "一名国内开发者今天凌晨在苹果电脑上",
    `/x-good-reads${jpgPath}`,
    "Screenshot of the V2EX thread, from @0xLogicrw's post.",
    "V2EX 主题截图，来自 @0xLogicrw 原帖配图。",
    "<h3>V2EX 主题说明</h3>",
    "楼主在 V2EX 主题《离谱的阿里云，官方 CLI 返回一段钓鱼提示语注入》",
    "<h3>讨论要点</h3>",
    "有账号自称阿里云员工，回复「正在加急处理」",
    "<h3>James Kettle</h3>",
    "hackbot  claiming",
    `/x-good-reads${pngPath}`,
    "Original image from James Kettle's post.",
    "James Kettle 原帖配图。"
  ];
  let cursor = -1;
  for (const marker of originalOrder) {
    const at = original.indexOf(marker, cursor + 1);
    assert.ok(at > cursor, marker);
    cursor = at;
  }
  assert.equal((original.match(/v2ex-thread\.jpg/g) || []).length, 1);
  assert.equal((original.match(/image-1\.png/g) || []).length, 1);
  assert.doesNotMatch(original, /<div class="images">/);
  assert.equal((html.match(/v2ex-thread\.jpg/g) || []).length, 1);
  assert.doesNotMatch(html, /payload omitted|已遮盖|original-redacted|v2ex-thread-redacted|Full photo: link in Sources/);
  assert.match(html, /Original content belongs to its authors/);
  assert.doesNotMatch(html, /<html[^>]*lang="zh/);

  for (const id of samples) {
    const sample = fs.readFileSync(path.join(out, "x", id, "index.html"), "utf8");
    assert.match(sample, /<body class="is-post">/);
    assert.doesNotMatch(sample, /is-multisource|class="ms-head"|id="sources"/);
    const sampleMeta = sample.indexOf('id="meta"');
    const sampleSummary = sample.indexOf('id="summary"');
    const sampleOriginal = sample.indexOf('id="original"');
    assert.ok(sampleMeta >= 0 && sampleSummary > sampleMeta && sampleOriginal > sampleSummary, id);
    assert.match(sample, /<h2 id="meta-heading">Source<\/h2>/);
    assert.match(sample, /<h2 id="summary-heading">AI summary<\/h2>/);
    assert.match(sample, /class="seg lang-switch"/);
    assert.match(sample, />Open on X<\/a>/);
  }

  const index = fs.readFileSync(path.join(out, "index.html"), "utf8");
  assert.match(index, /<body class="is-home">/);
  assert.doesNotMatch(index, /is-multisource/);
  const builtPng = fs.readFileSync(path.join(out, "media", "x", ID, "image-1.png"));
  const builtJpg = fs.readFileSync(path.join(out, "media", "x", ID, "v2ex-thread.jpg"));
  assert.equal(sha256(builtPng), "7c28a90d100efdf97849d43d4443925805cc9294d08e53dc71dabac64f73e7ce");
  assert.equal(sha256(builtJpg), "8d165cb14cd70a83dc81c6a8a67914e599db5500772b56940d3fe0b59ed46769");
  assert.equal(fs.existsSync(path.join(out, "media", "x", ID, "original-redacted.png")), false);
  assert.equal(fs.existsSync(path.join(out, "media", "x", ID, "v2ex-thread-redacted.jpg")), false);
});

function sha256(data) {
  return createHash("sha256").update(data).digest("hex");
}

function workingTreeHas(name) {
  const skip = new Set(["node_modules", ".git", "_site"]);
  const pending = [root];
  while (pending.length) {
    const dir = pending.pop();
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (skip.has(entry.name)) continue;
      if (entry.name === name) return true;
      if (entry.isDirectory()) pending.push(path.join(dir, entry.name));
    }
  }
  return false;
}

function jpegSize(data) {
  let i = 2;
  while (i + 9 < data.length) {
    if (data[i] !== 0xff) {
      i += 1;
      continue;
    }
    const marker = data[i + 1];
    if (marker === 0xc0 || marker === 0xc1 || marker === 0xc2) {
      return [data.readUInt16BE(i + 7), data.readUInt16BE(i + 5)];
    }
    if (marker === 0xd8 || marker === 0xd9) {
      i += 2;
      continue;
    }
    i += 2 + data.readUInt16BE(i + 2);
  }
  throw new Error("jpeg size missing");
}

function pngSize(data) {
  assert.equal(data.subarray(0, 8).toString("hex"), "89504e470d0a1a0a");
  return [data.readUInt32BE(16), data.readUInt32BE(20)];
}
