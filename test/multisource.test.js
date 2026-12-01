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

test("multisource is an explicit opt-in and extra links do not upgrade a post", () => {
  const posts = loadPosts();
  const page = posts.find((post) => post.status_id === ID);
  assert.equal(page.multisource, true);
  assert.equal(page.ms.zh_title, "授权测试站和阿里云官方接口，都向 AI 回了同一类钓鱼提示词");
  assert.equal(posts.filter((post) => post.multisource === true).map((post) => post.status_id).join(), ID);

  const linked = buildStoredPost({
    status_id: "123456789012345",
    full_text: "A post with extra links",
    sources: [{ label: "Notes", url: "https://example.com/notes" }]
  });
  assert.equal(linked.multisource, undefined);

  const flagged = buildStoredPost({
    status_id: "123456789012345",
    full_text: "not a boolean",
    multisource: "true",
    sources: [{ label: "Notes", url: "https://example.com/notes" }]
  });
  assert.equal(flagged.multisource, undefined);

  assert.throws(() => buildStoredPost({
    status_id: "123456789012345",
    full_text: "remote figure",
    multisource: true,
    ms: {
      v2ex_image: "https://pbs.twimg.com/media/a.jpg",
      original_image: "/media/x/123456789012345/image-1.png"
    }
  }), /twimg|CDN|site-hosted/);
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

  const raw = fs.readFileSync(path.join(root, "content", "x", `${ID}.json`), "utf8");
  const data = JSON.parse(raw);
  assert.equal(data.multisource, true);
  assert.equal(data.title, "In-scope bug bounty site tries to pwn your hackbot");
  assert.equal(data.sources.length, 5);
  assert.deepEqual(data.sources.map((item) => item.label), [
    "@0xLogicrw write-up",
    "V2EX thread",
    "James Kettle · Open on X",
    "Author follow-up",
    "PortSwigger research note"
  ]);
  assert.equal(data.sources.filter((item) => item.pill === true).length, 1);
  assert.equal(data.sources[2].pill, true);
  assert.deepEqual(data.images, [
    `/media/x/${ID}/image-1.png`,
    `/media/x/${ID}/v2ex-thread.jpg`
  ]);
  assert.equal(data.ms.v2ex_image, `/media/x/${ID}/v2ex-thread.jpg`);
  assert.equal(data.ms.original_image, `/media/x/${ID}/image-1.png`);
  assert.equal(data.ms.v2ex_alt, "Screenshot of the V2EX thread, from @0xLogicrw's post.");
  assert.equal(data.ms.v2ex_caption, "V2EX 主题截图，来自 @0xLogicrw 原帖配图。");
  assert.equal(data.ms.original_alt, "Original image from James Kettle's post.");
  assert.equal(data.ms.original_caption, "James Kettle 原帖配图。");
  assert.equal(raw.includes("twimg.com"), false);
  assert.equal(raw.includes("redacted"), false);
  assert.equal(raw.includes("payload omitted"), false);
  assert.equal(raw.includes("已遮盖"), false);
  const page = loadPosts().find((post) => post.status_id === ID);
  assert.equal(
    page.og_image,
    "https://yurkingw.github.io/x-good-reads/media/x/2127427949158670768/image-1.png"
  );
  assert.equal(page.og_image.includes("twimg.com"), false);
  assert.equal(data.full_text.includes("hackbot  claiming"), true);
  assert.equal(data.full_text.includes("/photo/1"), false);
  assert.equal(data.share_description.includes("analysis proxy"), false);
  assert.equal(data.share_description.includes("client attestation"), false);

  for (const name of fs.readdirSync(path.join(root, "content", "x"))) {
    if (name === `${ID}.json`) continue;
    const other = JSON.parse(fs.readFileSync(path.join(root, "content", "x", name), "utf8"));
    assert.notEqual(other.multisource, true, name);
  }

  const css = fs.readFileSync(path.join(root, "src", "css", "site.css"), "utf8");
  const cut = css.indexOf("/* Opt-in multisource page");
  assert.ok(cut > 0);
  assert.doesNotMatch(css.slice(0, cut), /--ms-zh-lh|--ms-quote-bar/);
  assert.match(css, /body\.is-multisource\s*\{[^}]*--ms-zh-lh:\s*1\.7;/);
  assert.match(css, /body\.is-multisource\s*\{[^}]*--ms-quote-bar:\s*2px;/);
  assert.match(css, /body\.is-multisource \.ms-block:not\(\.is-quote\) h2\s*\{[^}]*font-size:\s*var\(--t2-size\);[^}]*text-transform:\s*none;/);
  assert.match(css, /body\.is-multisource #v2ex\.is-flush\s*\{[^}]*margin-top:\s*var\(--s-3\);[^}]*border-top:\s*0;/);
  assert.match(css, /body\.is-multisource #original\.is-quote\s*\{[^}]*border-left:\s*var\(--ms-quote-bar\) solid var\(--line-strong\);[^}]*background:\s*transparent;/);
  const scoped = css.slice(cut);
  for (const match of scoped.matchAll(/([^{}]+)\{/g)) {
    assert.match(match[1], /body\.is-multisource/, match[1]);
  }
  assert.equal(scoped.includes("twimg.com"), false);
});

test("the multisource page drops the archive chrome and sample posts keep it", { timeout: 120_000 }, () => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), "xgr-ms-"));
  execFileSync(path.join(root, "node_modules", ".bin", "eleventy"), ["--output", out], {
    cwd: root,
    stdio: "pipe"
  });

  const html = fs.readFileSync(path.join(out, "x", ID, "index.html"), "utf8");
  assert.match(html, /<body class="is-post is-multisource">/);
  assert.doesNotMatch(html, /id="meta"|id="summary"|class="lang-switch"|id="summary-en"|id="summary-zh"|<h2 id="meta-heading">Source<\/h2>/);
  assert.doesNotMatch(html, /<video\b|<iframe\b|twimg\.com|platform\.x\.com\/widgets\.js/);
  assert.match(html, /<h1 lang="zh-CN">授权测试站和阿里云官方接口，都向 AI 回了同一类钓鱼提示词<\/h1>/);
  assert.match(html, /<p class="ms-en-title" lang="en">In-scope bug bounty site tries to pwn your hackbot<\/p>/);
  assert.match(html, /<p class="ms-byline">@0xLogicrw · V2EX · James Kettle \(@albinowax\)<\/p>/);
  assert.match(html, /<title>In-scope bug bounty site tries to pwn your hackbot · X Good Reads<\/title>/);
  assert.match(html, /property="og:title" content="In-scope bug bounty site tries to pwn your hackbot"/);
  const description = html.match(/property="og:description" content="([^"]*)"/);
  assert.ok(description);
  assert.doesNotMatch(description[1], /analysis proxy|client attestation|system prompt/);
  assert.match(html, /name="twitter:description" content="[^"]+"/);
  assert.doesNotMatch(html.match(/name="twitter:description" content="([^"]*)"/)[1], /analysis proxy|client attestation/);
  assert.match(html, /property="og:image" content="https:\/\/yurkingw\.github\.io\/x-good-reads\/media\/x\/2127427949158670768\/image-1\.png"/);
  assert.match(html, /name="twitter:image" content="https:\/\/yurkingw\.github\.io\/x-good-reads\/media\/x\/2127427949158670768\/image-1\.png"/);

  const markers = [
    "logicrw-heading",
    "/x-good-reads/media/x/2127427949158670768/v2ex-thread.jpg",
    'id="v2ex"',
    "original-heading",
    "/x-good-reads/media/x/2127427949158670768/image-1.png",
    'id="sources"'
  ];
  let cursor = -1;
  for (const marker of markers) {
    const at = html.indexOf(marker, cursor + 1);
    assert.ok(at > cursor, marker);
    cursor = at;
  }
  assert.match(html, /alt="Screenshot of the V2EX thread, from @0xLogicrw&#39;s post\."/);
  assert.match(html, /alt="Original image from James Kettle&#39;s post\."/);
  assert.match(html, /V2EX 主题截图，来自 @0xLogicrw 原帖配图。/);
  assert.match(html, /<figcaption lang="zh-CN">James Kettle 原帖配图。<\/figcaption>/);
  assert.doesNotMatch(html, /payload omitted|已遮盖|original-redacted|v2ex-thread-redacted|Full photo: link in Sources/);
  assert.match(html, /hackbot {2}claiming/);
  assert.match(html, /James Kettle · @albinowax · <time datetime="2026-11-30T15:42:03\.000Z">2026-11-30 15:42 UTC<\/time>/);

  const items = [...html.matchAll(/<li><a([^>]*)>([^<]*)<\/a><\/li>/g)];
  assert.equal(items.length, 5);
  assert.deepEqual(items.map((item) => item[2]), [
    "@0xLogicrw write-up",
    "V2EX thread",
    "James Kettle · Open on X",
    "Author follow-up",
    "PortSwigger research note"
  ]);
  assert.deepEqual(items.map((item) => /\boriginal-url\b/.test(item[1])), [false, false, true, false, false]);
  assert.equal((html.match(/class="original-url"/g) || []).length, 1);
  assert.match(html, /href="https:\/\/portswigger\.net\/research\/the-bug-bounty-website-that-tried-to-hack-me"/);
  assert.match(html, /<h2 id="original-heading">Original<\/h2>/);
  assert.match(html, /<h2 id="sources-heading">Sources<\/h2>/);
  assert.match(html, /Original content belongs to its authors/);
  assert.doesNotMatch(html, /<html[^>]*lang="zh/);

  for (const id of samples) {
    const sample = fs.readFileSync(path.join(out, "x", id, "index.html"), "utf8");
    assert.match(sample, /<body class="is-post">/);
    assert.doesNotMatch(sample, /is-multisource|class="ms-head"|id="sources"/);
    const meta = sample.indexOf('id="meta"');
    const summary = sample.indexOf('id="summary"');
    const original = sample.indexOf('id="original"');
    assert.ok(meta >= 0 && summary > meta && original > summary, id);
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
  const skip = new Set(["node_modules", ".git"]);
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
