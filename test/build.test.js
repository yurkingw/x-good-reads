import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import test from "node:test";
import { footerNotice } from "../site.config.js";
import { loadPosts } from "../src/lib/posts.js";
import { residualHan } from "./lib/ui-scan.js";

const root = process.cwd();
const sampleId = "2117512471930167377";

test("static build matches the archive page contract", { timeout: 180_000 }, async () => {
  execFileSync(path.join(root, "node_modules", ".bin", "eleventy"), [], {
    cwd: root,
    stdio: "inherit"
  });

  const index = fs.readFileSync(path.join(root, "_site", "index.html"), "utf8");
  assert.match(index, /href="\/x-good-reads\/css\/site\.css"/);
  assert.match(index, new RegExp(`href="/x-good-reads/x/${sampleId}/"`));
  assert.match(index, /Critical thinking when agents do the work/);
  assert.match(index, /X Good Reads/);
  assert.match(index, /One X post, one page\. Share the link anywhere\./);
  assert.doesNotMatch(index, /Share the link anywhere \(/);
  assert.match(index, /2026-11-03 07:01 UTC/);
  assert.match(index, /<a class="root-link" href="https:\/\/yurkingw\.github\.io\/">Home<\/a>/);
  assert.match(index, /<a class="brand" href="\/x-good-reads\/">X Good Reads<\/a>/);
  assert.match(index, /aria-label="Color theme"/);
  assert.match(index, /<button type="button" class="back-to-top" aria-label="Back to top" title="Back to top" hidden[^>]*>Top<\/button>/);
  assert.match(index, /data-theme-set="system"[^>]*aria-pressed="true"[^>]*>Auto<\/button>/);
  assert.match(index, /data-theme-set="day"[^>]*>Day<\/button>/);
  assert.match(index, /data-theme-set="night"[^>]*>Night<\/button>/);
  assert.match(index, /localStorage\.getItem\("ygh-theme"\)/);
  assert.match(index, /localStorage\.getItem\("xgr-theme"\)/);
  assert.match(index, /<html lang="en">/);
  assert.doesNotMatch(index, /<html[^>]*\sdata-theme=/);
  const defaultOg = "https://yurkingw.github.io/x-good-reads/media/site/og-default.jpg";
  assert.match(index, new RegExp(`<meta property="og:image" content="${defaultOg}">`));
  assert.match(index, /<meta name="twitter:card" content="summary_large_image">/);
  assert.match(index, new RegExp(`<meta name="twitter:image" content="${defaultOg}">`));
  assert.match(index, /<meta name="twitter:title" content="X Good Reads">/);
  assert.doesNotMatch(index, /twimg\.com/);
  assert.equal(fs.existsSync(path.join(root, "_site", "media", "site", "og-default.jpg")), true);
  assert.match(index, /Original content belongs to its authors/);
  const indexChrome = index
    .replace(/<ul class="index">[\s\S]*?<\/ul>/, "")
    .replace(/<button type="button" class="back-to-top"[\s\S]*?<\/button>/, "");
  assert.doesNotMatch(indexChrome, /[\u4e00-\u9fff]/);

  for (const post of loadPosts()) {
    const file = path.join(root, "_site", "x", post.status_id, "index.html");
    assert.equal(fs.existsSync(file), true, file);
    const html = fs.readFileSync(file, "utf8");
    const markers = ['id="meta"', 'id="summary"', 'id="original"', 'id="notice"'];
    const positions = markers.map((marker) => {
      const index = html.indexOf(marker);
      assert.ok(index >= 0, marker);
      return index;
    });
    assert.deepEqual(positions, [...positions].sort((a, b) => a - b));
    assert.match(html, /<h2 id="summary-heading">AI summary<\/h2>/);
    assert.match(html, /AI-generated for skimming\. Not a substitute for the original\./);
    assert.match(html, /<h2 id="meta-heading">Source<\/h2>/);
    assert.match(html, /<h2 id="original-heading">Original<\/h2>/);
    assert.match(html, /<dt>Author<\/dt>/);
    assert.match(html, /<dt>Handle<\/dt>/);
    assert.match(html, /<dt>Published<\/dt>/);
    assert.match(html, /<dt>Original<\/dt>/);
    assert.match(html, />Open on X<\/a>/);
    assert.match(html, /<body class="is-post">/);
    assert.doesNotMatch(html, /is-multisource|id="sources"|class="ms-head"/);
    assert.ok(html.includes(footerNotice));
    assert.ok(html.includes(`href="${post.original_url}"`));
    assert.match(html, /<a class="root-link" href="https:\/\/yurkingw\.github\.io\/">Home<\/a>/);
    assert.match(html, /<a class="brand" href="\/x-good-reads\/">X Good Reads<\/a>/);
    assert.match(html, /href="\/x-good-reads\/css\/site\.css"/);
    const escaped = (value) => value
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#39;");
    if (post.author_name) assert.ok(html.includes(escaped(post.author_name)));
    if (post.author_handle) assert.ok(html.includes(`@${escaped(post.author_handle)}`));
    if (post.created_at) assert.ok(html.includes(post.created_at));
  }

  const sample = fs.readFileSync(path.join(root, "_site", "x", sampleId, "index.html"), "utf8");
  const summary = sample.slice(sample.indexOf('id="summary"'), sample.indexOf('id="original"'));
  const original = sample.slice(sample.indexOf('id="original"'), sample.indexOf('id="notice"'));
  const englishSummary = summary.slice(summary.indexOf('class="summary-body is-en"'), summary.indexOf('lang="zh-CN"'));
  const chineseSummary = summary.slice(summary.indexOf('lang="zh-CN"'));
  assert.match(summary, /<p>/);
  assert.match(englishSummary, /cognitive surrender/);
  assert.match(chineseSummary, /认知投降/);
  const visible = (html) => html
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&#39;/g, "'")
    .replace(/&quot;/g, "\"")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">");
  const countEnglishWords = (text) => (String(text).match(/\b[\w'-]+\b/g) || []).length;
  const countChineseChars = (text) => String(text).replace(/\s+/g, "").length;
  const enInner = sample.match(/id="summary-en"[^>]*>([\s\S]*?)<\/div>/);
  const zhInner = sample.match(/id="summary-zh"[^>]*>([\s\S]*?)<\/div>/);
  assert.ok(enInner && zhInner);
  const renderedEnWords = countEnglishWords(visible(enInner[1]));
  const renderedZhChars = countChineseChars(visible(zhInner[1]));
  assert.ok(renderedEnWords >= 120 && renderedEnWords <= 180, `rendered summary_en is ${renderedEnWords} words`);
  assert.ok(renderedZhChars >= 220 && renderedZhChars <= 350, `rendered summary_zh is ${renderedZhChars} characters`);
  assert.ok(renderedEnWords <= 250 && renderedZhChars <= 500);
  const sourceAt = sample.indexOf('<h2 id="meta-heading">Source</h2>');
  const summaryAt = sample.indexOf('<h2 id="summary-heading">AI summary</h2>');
  const originalAt = sample.indexOf('<h2 id="original-heading">Original</h2>');
  assert.ok(sourceAt >= 0 && summaryAt >= 0 && originalAt >= 0);
  assert.ok(sourceAt < summaryAt && summaryAt < originalAt, "DOM order is Source, then Summary, then Original");
  assert.match(sample, /data-lang="en"[^>]*aria-pressed="true"/);
  assert.match(sample, /data-lang="en"[^>]*>English<\/button>/);
  assert.match(sample, /data-lang="zh"[^>]*aria-pressed="false"[^>]*>Chinese<\/button>/);
  assert.match(sample, /<noscript><a href="#summary-zh">Chinese<\/a><\/noscript>/);
  assert.doesNotMatch(sample, />EN<\/button>|>中文<|>回顶</);
  assert.match(sample, /aria-label="Summary language"/);
  assert.ok(sample.indexOf('class="summary-body is-en"') < sample.indexOf('id="summary-zh"'));
  assert.doesNotMatch(englishSummary, /认知投降/);
  assert.match(sample, /<time datetime="2026-11-03T07:01:29\.000Z">2026-11-03 07:01 UTC<\/time>/);
  assert.doesNotMatch(sample, />2026-11-03T07:01:29\.000Z</);
  assert.match(sample, /aria-label="Color theme"/);
  assert.match(sample, /<button type="button" class="back-to-top" aria-label="Back to top" title="Back to top" hidden[^>]*>Top<\/button>/);
  assert.equal((sample.match(/class="back-to-top"/g) || []).length, 1);
  assert.match(sample, /data-theme-set="system"[^>]*aria-pressed="true"/);
  assert.match(sample, /lang="en"/);
  assert.doesNotMatch(original, /[\u4e00-\u9fff]/);
  assert.match(sample, /href="https:\/\/x\.com\/addyosmani\/status\/2117512471930167377"/);
  assert.match(original, /<h3>Offloading, deferral and surrender<\/h3>/);
  assert.match(original, /Back in the day, critical thinking/);
  assert.match(original, /Think independently/);
  assert.doesNotMatch(sample, /<video\b/);
  assert.doesNotMatch(sample, /<script\b[^>]*\bsrc=/i);

  const videoId = "2117762468177183064";
  const videoPage = fs.readFileSync(path.join(root, "_site", "x", videoId, "index.html"), "utf8");
  const videoOriginal = videoPage.slice(videoPage.indexOf('id="original"'), videoPage.indexOf('id="notice"'));
  assert.match(videoOriginal, /<video\b[^>]*\bcontrols\b[^>]*\bplaysinline\b[^>]*\bpreload="metadata"/);
  assert.match(videoOriginal, /poster="\/x-good-reads\/media\/x\/2117762468177183064\/poster\.jpg"/);
  assert.match(videoOriginal, /<source\b[^>]*\bsrc="\/x-good-reads\/media\/x\/2117762468177183064\/video\.mp4"/);
  assert.match(videoOriginal, /type="video\/mp4"/);
  assert.match(videoPage, /USD 6\.34 billion/);
  assert.match(videoPage, /63\.4 亿美元/);
  assert.match(sample, /<div class="original-body" lang="en">/);
  assert.doesNotMatch(original, /lang="zh-CN"/);
  assert.match(videoOriginal, /<div class="original-body" lang="zh-CN">/);
  assert.doesNotMatch(videoOriginal, /lang="en"/);
  assert.match(videoPage, /<dd class="author-name" lang="zh-CN">杀破狼 WolfyXBT<\/dd>/);
  assert.match(index, /<span lang="zh-CN">杀破狼 WolfyXBT<\/span>/);
  assertNoResidualUi(path.join(root, "_site"));
  assert.doesNotMatch(videoPage, /pbs\.twimg\.com|video\.twimg\.com|twimg\.com/);
  assert.doesNotMatch(videoPage, /twitter-broadcast|platform\.x\.com\/widgets\.js/);
  const galaxyId = "2102835770784694385";
  const galaxyPage = fs.readFileSync(path.join(root, "_site", "x", galaxyId, "index.html"), "utf8");
  const galaxyOriginal = galaxyPage.slice(galaxyPage.indexOf('id="original"'), galaxyPage.indexOf('id="notice"'));
  const broadcasts = [
    "1AxRnZbVpjaxl",
    "1PKqrNyvmYwGb",
    "1YGNrbXEeazGw"
  ];
  assert.equal((galaxyOriginal.match(/class="twitter-broadcast"/g) || []).length, 3);
  assert.equal((galaxyPage.match(/platform\.x\.com\/widgets\.js/g) || []).length, 1);
  assert.doesNotMatch(galaxyOriginal, /<video\b/);
  assert.doesNotMatch(galaxyPage, /pscp\.tv|\.m3u8|video\.twimg\.com|pbs\.twimg\.com/);
  assert.doesNotMatch(galaxyPage, /\/media\/x\/2102835770784694385\/video\.mp4/);
  for (const broadcastId of broadcasts) {
    assert.match(galaxyOriginal, new RegExp(`data-broadcast-id="${broadcastId}"`));
    assert.match(galaxyOriginal, new RegExp(`href="https://x\\.com/i/broadcasts/${broadcastId}"`));
  }
  assert.match(galaxyPage, /<meta property="og:image" content="https:\/\/yurkingw\.github\.io\/x-good-reads\/media\/x\/2102835770784694385\/cover\.png">/);
  assert.match(galaxyPage, /<meta name="twitter:image" content="https:\/\/yurkingw\.github\.io\/x-good-reads\/media\/x\/2102835770784694385\/cover\.png">/);
  const videoOg = "https://yurkingw.github.io/x-good-reads/media/x/2117762468177183064/poster.jpg";
  assert.match(videoPage, new RegExp(`<meta property="og:image" content="${videoOg}">`));
  assert.match(videoPage, /<meta name="twitter:card" content="summary_large_image">/);
  assert.match(videoPage, new RegExp(`<meta name="twitter:image" content="${videoOg}">`));
  assert.match(videoPage, /<meta name="twitter:title" content="Binance 10\/29 incident/);
  assert.doesNotMatch(videoPage, /property="og:image" content="(?!https:\/\/)/);
  const sampleOg = "https://yurkingw.github.io/x-good-reads/media/site/og-default.jpg";
  assert.match(sample, new RegExp(`<meta property="og:image" content="${sampleOg}">`));
  assert.match(sample, /<meta name="twitter:card" content="summary_large_image">/);
  assert.match(sample, new RegExp(`<meta name="twitter:image" content="${sampleOg}">`));
  const mp4Out = path.join(root, "_site", "media", "x", videoId, "video.mp4");
  const posterOut = path.join(root, "_site", "media", "x", videoId, "poster.jpg");
  const mp4SourcePath = path.join(root, "media", "x", videoId, "video.mp4");
  const posterSourcePath = path.join(root, "media", "x", videoId, "poster.jpg");
  assert.equal(fs.existsSync(mp4SourcePath), true, mp4SourcePath);
  assert.equal(fs.existsSync(posterSourcePath), true, posterSourcePath);
  assert.equal(fs.existsSync(mp4Out), true, mp4Out);
  assert.equal(fs.existsSync(posterOut), true, posterOut);
  const mp4Source = fs.readFileSync(mp4SourcePath);
  const posterSource = fs.readFileSync(posterSourcePath);
  assert.equal(createHash("sha256").update(mp4Source).digest("hex"), "42045bddb13607baa6e5d4c37b6f07cb39a09f51b9c1fd00f7c40d50bfb15b51");
  assert.ok(fs.readFileSync(mp4Out).equals(mp4Source));
  assert.ok(fs.readFileSync(posterOut).equals(posterSource));
  assert.equal(fs.existsSync(path.join(root, "_site", "css", "site.css")), true);
  assert.match(sample, /href="\/x-good-reads\/favicon\.svg"/);
  assert.equal(fs.existsSync(path.join(root, "_site", "favicon.svg")), true);

  const indexTemplate = fs.readFileSync(path.join(root, "src", "index.njk"), "utf8");
  assert.match(indexTemplate, /No posts yet/);
  assert.match(indexTemplate, /Unknown author/);
  const postTemplate = fs.readFileSync(path.join(root, "src", "post.njk"), "utf8");
  assert.match(postTemplate, /No summary yet\. Add a summary in the content file, then publish\./);
  assert.match(postTemplate, /English summary unavailable\./);
  assert.match(postTemplate, /Chinese summary unavailable\./);
  assert.match(postTemplate, /post\.summary_en and post\.summary_zh/);
  assert.match(postTemplate, /Unknown/);
  assert.match(postTemplate, /Post image/);

  const css = fs.readFileSync(path.join(root, "src", "css", "site.css"), "utf8");
  assert.match(css, /--ground:\s*#E8E6E5/);
  assert.match(css, /--card:\s*#F8F7F6/);
  assert.match(css, /--card-hover:\s*#F1EFEE/);
  assert.match(css, /--ink:\s*#242221/);
  assert.match(css, /--body:\s*#4A4846/);
  assert.match(css, /--meta:\s*#5C5A58/);
  assert.match(css, /--line:\s*#D3D1CF/);
  assert.match(css, /--pill:\s*#D3D1CF/);
  assert.match(css, /--pill-hover:\s*#C5C3C1/);
  assert.match(css, /--cta:\s*#242221/);
  assert.match(css, /--cta-contrast:\s*#F8F7F6/);
  assert.doesNotMatch(css, /--accent\s*:/);
  assert.match(css, /--ground:\s*#1E1C1B/);
  assert.match(css, /--card:\s*#2B2928/);
  assert.match(css, /--card-hover:\s*#242221/);
  assert.match(css, /--ink:\s*#E8E6E5/);
  assert.match(css, /--body:\s*#B8B6B4/);
  assert.match(css, /--meta:\s*#9C9A98/);
  assert.match(css, /--line:\s*rgba\(232, 230, 229, 0\.12\)/);
  assert.match(css, /--pill:\s*#373533/);
  assert.match(css, /--pill-hover:\s*#444240/);
  assert.match(css, /--cta:\s*#E8E6E5/);
  assert.match(css, /--cta-contrast:\s*#1E1C1B/);
  assert.match(css, /\[data-theme="night"\]/);
  assert.match(css, /prefers-color-scheme:\s*dark/);
  assert.match(css, /:root:not\(\[data-theme="day"\]\):not\(\[data-theme="night"\]\)/);
  assert.match(css, /--radius-sm:\s*10px/);
  assert.match(css, /--radius-md:\s*16px/);
  assert.match(css, /--radius-lg:\s*20px/);
  assert.match(css, /--radius-pill:\s*999px/);
  assert.match(css, /--shadow-card:\s*0 1px 2px rgba\(36, 34, 33, 0\.04\), 0 10px 28px rgba\(36, 34, 33, 0\.06\)/);
  assert.match(css, /--shadow-card:\s*0 0 0 1px rgba\(232, 230, 229, 0\.10\), 0 16px 40px rgba\(0, 0, 0, 0\.40\)/);
  assert.doesNotMatch(css, /--shadow-card:\s*none/);
  assert.doesNotMatch(css, /--shadow:\s*none/);
  assert.match(css, /--measure:\s*36rem/);
  assert.match(css, /--measure-index:\s*40rem/);
  assert.match(css, /--t3-lh:\s*1\.5/);
  assert.match(css, /--t4-lh:\s*1\.5/);
  assert.match(css, /--t1-track:\s*-0\.02em/);
  assert.match(css, /--pad-x:\s*var\(--s-5\)/);
  assert.match(css, /--inset-row:\s*var\(--s-4\)/);
  assert.doesNotMatch(css, /--pad-x:\s*var\(--s-3\)/);
  assert.match(css, /--font-serif:\s*"Cormorant Garamond", Georgia, "Times New Roman", serif/);
  assert.match(css, /--font-sans:\s*"Plus Jakarta Sans", "Noto Sans SC", "PingFang SC", ui-sans-serif, sans-serif/);
  assert.match(css, /font-family:\s*"Cormorant Garamond"/);
  assert.match(css, /font-family:\s*"Plus Jakarta Sans"/);
  assert.doesNotMatch(css, /font-family:\s*"Inter"/);
  assert.doesNotMatch(css, /#f4f1ea|#fbfaf7|#0c5c3a|#e8f2ec|#1a1714/);
  assert.doesNotMatch(css, /#2f5f9e|#b54a4a|#efe6da|#f8f4ed|#1a1613|#82807e|#8c8a88|#b2b0af|#6b6967/i);
  assert.doesNotMatch(css, /backdrop-filter/);
  assert.doesNotMatch(css, /--font-en-serif|Iowan Old Style|Palatino/);
  assert.doesNotMatch(css, /(?<![\w-])border-radius:\s*1[2-9]px/);
  assert.match(css, /\.seg button \{[^}]*border-radius:\s*var\(--radius-pill\)/);
  assert.doesNotMatch(css, /\.seg button \{[^}]*border-radius:\s*0/);
  assert.doesNotMatch(indexTemplate, /display:\s*grid/);
  assert.match(css, /\.summary:has\(\.is-en\):has\(\.is-zh\):not\(\.is-zh-on\)/);
  assert.match(css, /\.summary\.is-zh-on \.is-en,\s*\.summary:has\(#summary-zh:target\) \.is-en \{ display: none; \}/);
  assert.match(css, /\.summary\.is-zh-on \.is-zh,\s*\.summary:has\(#summary-zh:target\) \.is-zh \{ display: block; \}/);
  assert.deepEqual(summaryVisibility(false), { en: "block", zh: "none" });
  assert.deepEqual(summaryVisibility(true), { en: "none", zh: "block" });

  await assertToggleInChrome(sampleId);
});

function walkHtml(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkHtml(full, out);
    else if (entry.name.endsWith(".html")) out.push(full);
  }
  return out;
}

function assertNoResidualUi(siteDir) {
  const files = walkHtml(siteDir);
  assert.ok(files.length >= 3, `expected built pages, saw ${files.length}`);
  for (const file of files) {
    const html = fs.readFileSync(file, "utf8");
    const han = residualHan(html);
    assert.equal(han, "", `${file} residual UI: ${han}`);
    assert.equal((html.match(/class="back-to-top"/g) || []).length, 1, file);
    assert.match(html, /<button type="button" class="back-to-top" aria-label="Back to top" title="Back to top" hidden[^>]*>Top<\/button>/);
    assert.doesNotMatch(html, />Back to top<|>回顶<|>EN<\/button>|>中文<\/button>/);
  }
}

function bodyBackground(page) {
  return page.evaluate(() => getComputedStyle(document.body).backgroundColor);
}

async function expectBackground(page, color) {
  await page.waitForFunction((expected) => getComputedStyle(document.body).backgroundColor === expected, color);
  assert.equal(await bodyBackground(page), color);
}

function themeTokens(page) {
  return page.evaluate(() => {
    const style = getComputedStyle(document.documentElement);
    return Object.fromEntries(
      ["--ground", "--card", "--body", "--meta", "--line", "--cta", "--ink"].map((key) => [key, style.getPropertyValue(key).trim()])
    );
  });
}

function assertThemeFit(fit) {
  assert.deepEqual(fit.labels, ["Auto", "Day", "Night"]);
  assert.ok(fit.scrollWidth <= fit.clientWidth + 1, JSON.stringify(fit));
  for (const key of fit.keys) {
    assert.ok(key.left >= -0.5, JSON.stringify(key));
    assert.ok(key.right <= fit.clientWidth + 0.5, JSON.stringify(key));
    assert.equal(key.hit, 44, JSON.stringify(key));
  }
  assert.equal(fit.linkHit, 44);
  assert.equal(fit.border, "1px");
  if (!fit.lang.length) return;
  for (const key of fit.lang) {
    assert.ok(key.left >= -0.5 && key.right <= fit.clientWidth + 0.5, JSON.stringify(key));
    assert.equal(key.hit, 44, JSON.stringify(key));
  }
  const themeBottom = Math.max(...fit.keys.map((key) => key.bottom));
  const langTop = Math.min(...fit.lang.map((key) => key.top));
  assert.ok(langTop >= themeBottom - 1, JSON.stringify(fit));
}

function readThemeFit(page) {
  return page.evaluate(() => {
    const box = (el) => {
      const rect = el.getBoundingClientRect();
      return {
        label: el.textContent.trim(),
        left: rect.left,
        right: rect.right,
        top: rect.top,
        bottom: rect.bottom,
        hit: parseFloat(getComputedStyle(el, "::before").height)
      };
    };
    const keys = [...document.querySelectorAll(".theme-switch button")].map(box);
    const lang = [...document.querySelectorAll(".lang-switch button")].map(box);
    const top = document.querySelector(".top");
    return {
      labels: keys.map((key) => key.label),
      keys,
      lang,
      linkHit: parseFloat(getComputedStyle(document.querySelector(".root-link"), "::before").height),
      border: getComputedStyle(top).borderBottomWidth,
      top: top.getBoundingClientRect().height,
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth
    };
  });
}

async function assertCraftOptics(page, homeUrl, postUrl) {
  await page.evaluate(() => document.fonts.ready);
  const read = () => page.evaluate(() => {
    const cs = (sel) => getComputedStyle(document.querySelector(sel));
    const contentLeft = (sel) => {
      const el = document.querySelector(sel);
      const rect = el.getBoundingClientRect();
      return rect.left + parseFloat(cs(sel).paddingLeft);
    };
    const contentRight = (sel) => {
      const el = document.querySelector(sel);
      const rect = el.getBoundingClientRect();
      return rect.right - parseFloat(getComputedStyle(el).paddingRight);
    };
    const summary = cs(".summary-body");
    const original = cs(".original-body");
    const pressed = document.querySelector('.theme-switch button[aria-pressed="true"]');
    const pressedStyle = getComputedStyle(pressed);
    return {
      root: parseFloat(getComputedStyle(document.documentElement).fontSize),
      summary: parseFloat(summary.fontSize),
      original: parseFloat(original.fontSize),
      summaryWeight: summary.fontWeight,
      originalWeight: original.fontWeight,
      summaryLh: summary.lineHeight,
      originalLh: original.lineHeight,
      h1: parseFloat(cs("h1").fontSize),
      top: document.querySelector(".top").getBoundingClientRect().height,
      segHeight: pressedStyle.height,
      segBg: pressedStyle.backgroundColor,
      segRadius: pressedStyle.borderRadius,
      segWeight: pressedStyle.fontWeight,
      segBorder: pressedStyle.borderBottomWidth,
      segColor: pressedStyle.color,
      segFont: pressedStyle.fontSize,
      hit: getComputedStyle(pressed, "::before").height,
      left: {
        top: contentLeft(".top-inner"),
        h1: contentLeft("h1"),
        summary: contentLeft(".summary-body"),
        original: contentLeft(".original-body")
      },
      right: {
        top: contentRight(".top-inner"),
        h1: contentRight("h1"),
        summary: contentRight(".summary-body"),
        original: contentRight(".original-body")
      },
      metaTop: parseFloat(cs(".meta").marginTop),
      summaryPad: parseFloat(cs(".summary").paddingTop),
      originalGap: parseFloat(cs(".original").marginTop),
      width: document.documentElement.clientWidth,
      noticePad: parseFloat(cs(".notice").paddingLeft)
    };
  });

  const narrow = await read();
  assert.equal(narrow.root, 16);
  assert.equal(narrow.summary, 16);
  assert.equal(narrow.original, 16);
  assert.equal(narrow.summaryWeight, "400");
  assert.equal(narrow.originalWeight, "400");
  assert.equal(narrow.summaryLh, "24px");
  assert.equal(narrow.originalLh, "24px");
  assert.equal(narrow.h1, 28);
  assert.ok(narrow.h1 - narrow.original >= 10);
  assert.ok(Math.abs(narrow.top - 48) <= 1, `top ${narrow.top}`);
  assertThemeFit(await readThemeFit(page));
  const forced = await page.evaluate(() => {
    const lock = document.querySelector(".brand-lockup");
    lock.style.minWidth = "280px";
    const keys = [...document.querySelectorAll(".theme-switch button")].map((el) => {
      const rect = el.getBoundingClientRect();
      return {
        label: el.textContent.trim(),
        left: rect.left,
        right: rect.right,
        top: rect.top,
        bottom: rect.bottom,
        hit: parseFloat(getComputedStyle(el, "::before").height)
      };
    });
    const lang = [...document.querySelectorAll(".lang-switch button")].map((el) => {
      const rect = el.getBoundingClientRect();
      return {
        label: el.textContent.trim(),
        left: rect.left,
        right: rect.right,
        top: rect.top,
        bottom: rect.bottom,
        hit: parseFloat(getComputedStyle(el, "::before").height)
      };
    });
    const night = document.querySelector('[data-theme-set="night"]').getBoundingClientRect();
    const lockRect = lock.getBoundingClientRect();
    const top = document.querySelector(".top");
    const fit = {
      labels: keys.map((key) => key.label),
      keys,
      lang,
      linkHit: parseFloat(getComputedStyle(document.querySelector(".root-link"), "::before").height),
      border: getComputedStyle(top).borderBottomWidth,
      top: top.getBoundingClientRect().height,
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth
    };
    lock.style.minWidth = "";
    return { fit, wrapped: night.top >= lockRect.bottom - 1 };
  });
  assert.equal(forced.wrapped, true, JSON.stringify(forced));
  assert.ok(forced.fit.top > 48 && forced.fit.top <= 96, `wrapped top ${forced.fit.top}`);
  assertThemeFit(forced.fit);
  assert.equal(narrow.segHeight, "28px");
  // Default pressed pill is Auto. Light appearance uses the day CTA pair.
  assert.equal(narrow.segBg, "rgb(36, 34, 33)");
  assert.equal(narrow.segColor, "rgb(248, 247, 246)");
  assert.equal(narrow.segRadius, "999px");
  assert.equal(narrow.segWeight, "600");
  assert.equal(narrow.segBorder, "0px");
  assert.equal(narrow.segFont, "13px");
  assert.equal(narrow.hit, "44px");
  assert.equal(narrow.metaTop, 12);
  assert.equal(narrow.summaryPad, 24);
  assert.equal(narrow.originalGap, 32);
  assert.ok(Math.abs(narrow.left.top - narrow.left.h1) <= 1, JSON.stringify(narrow.left));
  const lane = narrow.right.top - narrow.right.h1;
  assert.ok(Math.abs(lane - 52) <= 1, `375 text lane ${lane}`);
  for (const edge of [narrow.left, narrow.right]) {
    const summaryInset = Math.abs(edge.summary - edge.h1);
    assert.ok(summaryInset >= 15.5 && summaryInset <= 17.5, JSON.stringify(edge));
    assert.ok(Math.abs(edge.original - edge.h1) <= 1, JSON.stringify(edge));
  }
  assert.ok(narrow.left.h1 >= 16 - 0.5, `h1 left ${narrow.left.h1}`);
  assert.ok(narrow.width - narrow.right.h1 >= 16 - 0.5, `h1 right ${narrow.width - narrow.right.h1}`);
  assert.ok(narrow.left.summary >= 16 - 0.5, `summary left ${narrow.left.summary}`);
  assert.ok(narrow.width - narrow.right.summary >= 16 - 0.5, `summary right ${narrow.width - narrow.right.summary}`);
  assert.ok(narrow.noticePad >= 16, `notice pad ${narrow.noticePad}`);

  await page.setViewportSize({ width: 390, height: 812 });
  assertThemeFit(await readThemeFit(page));
  await page.setViewportSize({ width: 1280, height: 900 });
  const wide = await read();
  assert.equal(wide.root, 16);
  assert.equal(wide.summary, 16);
  assert.equal(wide.original, 16);
  assert.equal(wide.h1, 40);
  assert.ok(wide.h1 - wide.original >= 10);
  assert.ok(Math.abs(wide.top - 48) <= 1, `wide top ${wide.top}`);
  const wideRow = await page.evaluate(() => {
    const brand = document.querySelector(".brand").getBoundingClientRect();
    const night = document.querySelector('[data-theme-set="night"]').getBoundingClientRect();
    return Math.abs((brand.top + brand.bottom) / 2 - (night.top + night.bottom) / 2);
  });
  assert.ok(wideRow < 8, `theme left the brand row by ${wideRow}px`);
  for (const edge of [wide.left, wide.right]) {
    assert.ok(Math.abs(edge.top - edge.h1) <= 1, JSON.stringify(edge));
    const summaryInset = Math.abs(edge.summary - edge.h1);
    assert.ok(summaryInset >= 15.5 && summaryInset <= 17.5, JSON.stringify(edge));
    assert.ok(Math.abs(edge.original - edge.h1) <= 1, JSON.stringify(edge));
  }

  await page.goto(homeUrl);
  await page.waitForSelector(".index");
  const home = await page.evaluate(() => {
    const h1 = getComputedStyle(document.querySelector("h1"));
    const title = getComputedStyle(document.querySelector(".index-title"));
    const byline = getComputedStyle(document.querySelector(".byline"));
    const left = (sel) => {
      const el = document.querySelector(sel);
      return el.getBoundingClientRect().left + parseFloat(getComputedStyle(el).paddingLeft);
    };
    return {
      h1: parseFloat(h1.fontSize),
      title: parseFloat(title.fontSize),
      titleWeight: title.fontWeight,
      byline: parseFloat(byline.fontSize),
      bylineColor: byline.color,
      titleColor: title.color,
      list: getComputedStyle(document.querySelector(".index")).listStyleType,
      pad: parseFloat(getComputedStyle(document.querySelector(".index a")).paddingTop),
      padInline: parseFloat(getComputedStyle(document.querySelector(".index a")).paddingLeft),
      edges: { top: left(".top-inner"), h1: left("h1"), title: left(".index-title") }
    };
  });
  assert.equal(home.h1, 24);
  assert.equal(home.title, 20);
  assert.equal(home.titleWeight, "500");
  assert.equal(home.byline, 13);
  assert.notEqual(home.bylineColor, home.titleColor);
  assert.equal(home.list, "none");
  assert.equal(home.pad, 16);
  assert.equal(home.padInline, 16);
  assert.ok(Math.abs(home.edges.top - home.edges.h1) <= 1, JSON.stringify(home.edges));
  assert.ok(Math.abs(home.edges.title - home.edges.h1 - 16) <= 1, JSON.stringify(home.edges));
  const indexLink = page.locator(".index a").first();
  await indexLink.hover();
  await page.waitForFunction(() => {
    const node = document.querySelector(".index a");
    return getComputedStyle(node).backgroundColor === "rgb(241, 239, 238)";
  });
  const hover = await indexLink.evaluate((node) => getComputedStyle(node).backgroundColor);
  assert.equal(hover, "rgb(241, 239, 238)");

  await page.setViewportSize({ width: 375, height: 812 });
  const homeNarrow = await readThemeFit(page);
  assertThemeFit(homeNarrow);
  assert.ok(Math.abs(homeNarrow.top - 48) <= 1, `home top ${homeNarrow.top}`);
  await page.goto(postUrl);
}

function summaryVisibility(zhChecked) {
  if (zhChecked) return { en: "none", zh: "block" };
  return { en: "block", zh: "none" };
}

function chromePath() {
  return ["/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser"]
    .find((candidate) => fs.existsSync(candidate));
}

function startSite(siteDir) {
  const root = path.resolve(siteDir);
  const server = http.createServer((req, res) => {
    const raw = decodeURIComponent((req.url || "/").split("?")[0]);
    let rel = raw.replace(/^\/x-good-reads(?=\/|$)/, "") || "/";
    if (rel.endsWith("/")) rel += "index.html";
    const file = path.resolve(root, `.${rel}`);
    if (!file.startsWith(`${root}${path.sep}`)) {
      res.writeHead(403);
      res.end();
      return;
    }
    fs.readFile(file, (error, data) => {
      if (error) {
        res.writeHead(404);
        res.end();
        return;
      }
      const type = file.endsWith(".css") ? "text/css; charset=utf-8" : "text/html; charset=utf-8";
      res.writeHead(200, { "content-type": type });
      res.end(data);
    });
  });
  return new Promise((resolve) => {
    server.listen(0, "127.0.0.1", () => resolve(server));
  });
}

async function readOverflow(page) {
  return page.evaluate(() => {
    const vw = document.documentElement.clientWidth;
    let maxOver = 0;
    const offenders = [];
    for (const el of document.body.querySelectorAll("*")) {
      const style = getComputedStyle(el);
      if (style.display === "none" || style.visibility === "hidden") continue;
      const rect = el.getBoundingClientRect();
      if (rect.width < 1 && rect.height < 1) continue;
      const over = Math.max(rect.right - vw, -rect.left);
      if (over > maxOver) maxOver = over;
      if (over > 1 && offenders.length < 8) {
        offenders.push({
          tag: el.tagName,
          id: el.id,
          className: String(el.className).slice(0, 80),
          over: Math.round(over * 100) / 100
        });
      }
    }
    const pills = [...document.querySelectorAll(".seg button")].map((el) => {
      const range = document.createRange();
      range.selectNodeContents(el);
      const text = range.getBoundingClientRect();
      const box = el.getBoundingClientRect();
      return {
        label: el.textContent.trim(),
        cut: text.width > 0 && (text.right > box.right + 1 || text.left < box.left - 1)
      };
    });
    const button = document.querySelector(".back-to-top");
    const box = button.getBoundingClientRect();
    return {
      maxOver: Math.round(maxOver * 100) / 100,
      clientWidth: vw,
      scrollWidth: document.documentElement.scrollWidth,
      offenders,
      pills,
      top: {
        text: button.textContent,
        aria: button.getAttribute("aria-label"),
        title: button.getAttribute("title"),
        hidden: button.hidden,
        count: document.querySelectorAll(".back-to-top").length,
        hit: Math.round(parseFloat(getComputedStyle(button, "::before").width)),
        box: Math.round(Math.max(box.width, box.height))
      }
    };
  });
}

async function setTheme(page, mode) {
  await page.locator(`[data-theme-set="${mode}"]`).click();
  if (mode === "system") {
    assert.equal(await page.locator("html").getAttribute("data-theme"), null);
    return;
  }
  assert.equal(await page.locator("html").getAttribute("data-theme"), mode);
}

async function assertTopControl(page) {
  await page.evaluate(() => {
    window.__scrollOpts = [];
    const orig = window.scrollTo.bind(window);
    window.scrollTo = (opts) => {
      window.__scrollOpts.push(opts && typeof opts === "object" ? { top: opts.top, behavior: opts.behavior } : opts);
      return orig(opts);
    };
  });
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "auto" }));
  await page.evaluate(() => { window.__scrollOpts = []; });
  const atRest = await page.locator(".back-to-top").evaluate((button) => ({
    hidden: button.hidden,
    text: button.textContent,
    aria: button.getAttribute("aria-label"),
    title: button.getAttribute("title")
  }));
  assert.equal(atRest.hidden, true);
  assert.equal(atRest.text, "Top");
  assert.equal(atRest.aria, "Back to top");
  assert.equal(atRest.title, "Back to top");

  await page.evaluate(() => window.scrollTo({ top: window.innerHeight + 40, behavior: "auto" }));
  await page.waitForFunction(() => {
    const button = document.querySelector(".back-to-top");
    return button && button.hidden === false && button.classList.contains("is-visible") && button.getAttribute("aria-hidden") === "false";
  });

  const reached = await page.evaluate(() => {
    const nodes = [...document.querySelectorAll("a, button")].filter((el) => !el.disabled && !el.hidden && el.getAttribute("aria-hidden") !== "true");
    const button = document.querySelector(".back-to-top");
    const index = nodes.indexOf(button);
    if (index <= 0) return { index };
    nodes[index - 1].focus({ preventScroll: true });
    return { index };
  });
  assert.ok(reached.index > 0, JSON.stringify(reached));
  await page.keyboard.press("Tab");
  assert.equal(await page.evaluate(() => document.activeElement.classList.contains("back-to-top")), true);
  const ring = await page.evaluate(() => getComputedStyle(document.activeElement).outlineStyle);
  assert.equal(ring, "solid");

  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.evaluate(() => { window.__scrollOpts = []; });
  const beforeEnter = await page.evaluate(() => ({
    y: window.scrollY,
    ih: window.innerHeight,
    onButton: document.activeElement.classList.contains("back-to-top")
  }));
  assert.ok(beforeEnter.onButton && beforeEnter.y >= beforeEnter.ih, JSON.stringify(beforeEnter));
  await page.keyboard.press("Enter");
  await page.waitForFunction(() => window.scrollY < 2);
  const reduced = await page.evaluate(() => window.__scrollOpts);
  assert.ok(reduced.some((item) => item && item.top === 0 && item.behavior === "auto"), JSON.stringify(reduced));

  await page.evaluate(() => window.scrollTo({ top: window.innerHeight + 40, behavior: "auto" }));
  await page.waitForFunction(() => document.querySelector(".back-to-top")?.classList.contains("is-visible"));
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.locator(".back-to-top").focus();
  await page.evaluate(() => { window.__scrollOpts = []; });
  const beforeSpace = await page.evaluate(() => ({
    y: window.scrollY,
    ih: window.innerHeight,
    onButton: document.activeElement.classList.contains("back-to-top")
  }));
  assert.ok(beforeSpace.onButton && beforeSpace.y >= beforeSpace.ih, JSON.stringify(beforeSpace));
  await page.keyboard.press("Space");
  await page.waitForFunction(() => window.scrollY < 2);
  const smooth = await page.evaluate(() => window.__scrollOpts);
  assert.ok(smooth.some((item) => item && item.top === 0 && item.behavior === "smooth"), JSON.stringify(smooth));
}

async function assertEnViewportMatrix(page, homeUrl, postUrl) {
  const rows = [];
  const expectedPressed = {
    day: { background: "rgb(36, 34, 33)", color: "rgb(248, 247, 246)" },
    night: { background: "rgb(232, 230, 229)", color: "rgb(30, 28, 27)" }
  };
  for (const target of [
    { name: "post", url: postUrl },
    { name: "index", url: homeUrl }
  ]) {
    for (const viewport of [
      { width: 1280, height: 800 },
      { width: 375, height: 812 }
    ]) {
      for (const theme of ["day", "night"]) {
        await page.setViewportSize(viewport);
        await page.goto(target.url);
        await page.emulateMedia({ colorScheme: theme === "night" ? "dark" : "light", reducedMotion: "no-preference" });
        await setTheme(page, theme);
        await page.evaluate(() => document.fonts.ready);
        await page.evaluate(() => window.scrollTo({ top: 0, behavior: "auto" }));
        const fit = await readOverflow(page);
        assert.ok(fit.maxOver <= 1, JSON.stringify({ target: target.name, viewport, theme, fit }));
        assert.ok(fit.pills.every((pill) => pill.cut === false), JSON.stringify(fit.pills));
        assert.equal(fit.top.text, "Top");
        assert.equal(fit.top.aria, "Back to top");
        assert.equal(fit.top.title, "Back to top");
        assert.equal(fit.top.count, 1);
        assert.ok(fit.top.hit >= 44, JSON.stringify(fit.top));
        const labels = fit.pills.map((pill) => pill.label);
        if (target.name === "post") {
          assert.deepEqual(labels, ["Auto", "Day", "Night", "English", "Chinese"]);
        } else {
          assert.deepEqual(labels, ["Auto", "Day", "Night"]);
        }
        await page.waitForFunction((mode) => {
          const expected = mode === "day"
            ? ["rgb(36, 34, 33)", "rgb(248, 247, 246)"]
            : ["rgb(232, 230, 229)", "rgb(30, 28, 27)"];
          const style = getComputedStyle(document.querySelector(`[data-theme-set="${mode}"]`));
          return style.backgroundColor === expected[0] && style.color === expected[1];
        }, theme);
        const pressed = await page.locator(`[data-theme-set="${theme}"]`).evaluate((node) => {
          const style = getComputedStyle(node);
          return { background: style.backgroundColor, color: style.color };
        });
        assert.deepEqual(pressed, expectedPressed[theme]);
        rows.push({
          route: target.name,
          viewport: `${viewport.width}x${viewport.height}`,
          theme,
          maxOver: fit.maxOver,
          scrollWidth: fit.scrollWidth,
          clientWidth: fit.clientWidth,
          hit: fit.top.hit,
          pressed
        });
      }
    }
  }
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto(postUrl);
  await setTheme(page, "day");
  await assertTopControl(page);
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto(postUrl);
  await setTheme(page, "night");
  await assertTopControl(page);
  console.log(`EN_UI_RUNTIME ${JSON.stringify({ status: "ran", rows })}`);
}

async function assertToggleInChrome(sampleId) {
  const executablePath = chromePath();
  if (!executablePath) {
    console.log("EN_UI_RUNTIME " + JSON.stringify({ status: "skipped", reason: "chrome executable not found" }));
    return;
  }
  const { chromium } = await import("playwright-core");
  const server = await startSite(path.join(root, "_site"));
  const browser = await chromium.launch({
    executablePath,
    args: ["--no-sandbox", "--disable-dev-shm-usage"]
  });
  try {
    const page = await browser.newPage({ viewport: { width: 375, height: 812 } });
    const { port } = server.address();
    const postUrl = `http://127.0.0.1:${port}/x-good-reads/x/${sampleId}/`;
    const homeUrl = `http://127.0.0.1:${port}/x-good-reads/`;
    await page.goto(postUrl);
    await page.emulateMedia({ colorScheme: "light" });
    await assertCraftOptics(page, homeUrl, postUrl);
    const display = (selector) => page.locator(selector).evaluate((node) => getComputedStyle(node).display);
    assert.equal(await display(".is-en"), "block");
    assert.equal(await display(".is-zh"), "none");
    assert.equal(await page.locator('button[data-lang="en"]').getAttribute("aria-pressed"), "true");
    assert.match(await page.locator(".is-en").innerText(), /cognitive surrender/);
    await page.locator('button[data-lang="zh"]').click();
    assert.equal(await page.locator('button[data-lang="zh"]').getAttribute("aria-pressed"), "true");
    assert.equal(await page.locator('button[data-lang="en"]').getAttribute("aria-pressed"), "false");
    assert.equal(await display(".is-en"), "none");
    assert.equal(await display(".is-zh"), "block");
    assert.match(await page.locator(".is-zh").innerText(), /认知投降/);
    const zhType = await page.evaluate(() => {
      const summary = getComputedStyle(document.querySelector(".summary-body.is-zh"));
      const original = getComputedStyle(document.querySelector(".original-body"));
      return {
        summary: parseFloat(summary.fontSize),
        original: parseFloat(original.fontSize),
        summaryWeight: summary.fontWeight,
        originalWeight: original.fontWeight
      };
    });
    assert.equal(zhType.summary, 16);
    assert.equal(zhType.original, 16);
    assert.equal(zhType.summaryWeight, zhType.originalWeight);
    await page.locator('button[data-lang="en"]').click();
    assert.equal(await page.locator('button[data-lang="en"]').getAttribute("aria-pressed"), "true");
    assert.equal(await display(".is-en"), "block");
    assert.equal(await display(".is-zh"), "none");

    await page.evaluate(() => {
      localStorage.removeItem("xgr-theme");
      localStorage.removeItem("ygh-theme");
    });
    await page.reload();
    await page.emulateMedia({ colorScheme: "dark" });
    assert.equal(await page.locator("html").getAttribute("data-theme"), null);
    assert.equal(await page.locator('[data-theme-set="system"]').getAttribute("aria-pressed"), "true");
    assert.equal(await page.locator('[data-theme-set="day"]').getAttribute("aria-pressed"), "false");
    assert.equal(await page.locator('[data-theme-set="night"]').getAttribute("aria-pressed"), "false");
    await expectBackground(page, "rgb(30, 28, 27)");

    await page.locator('[data-theme-set="day"]').click();
    assert.equal(await page.locator("html").getAttribute("data-theme"), "day");
    assert.equal(await page.locator('[data-theme-set="day"]').getAttribute("aria-pressed"), "true");
    assert.equal(await page.evaluate(() => localStorage.getItem("ygh-theme")), "day");
    await page.waitForFunction(() => {
      const style = getComputedStyle(document.querySelector('[data-theme-set="day"]'));
      return style.backgroundColor === "rgb(36, 34, 33)" && style.color === "rgb(248, 247, 246)";
    });
    const dayPressed = await page.locator('[data-theme-set="day"]').evaluate((node) => {
      const style = getComputedStyle(node);
      return { background: style.backgroundColor, color: style.color, radius: style.borderRadius };
    });
    assert.deepEqual(dayPressed, {
      background: "rgb(36, 34, 33)",
      color: "rgb(248, 247, 246)",
      radius: "999px"
    });
    await expectBackground(page, "rgb(232, 230, 229)");
    assert.deepEqual(await themeTokens(page), {
      "--ground": "#E8E6E5",
      "--card": "#F8F7F6",
      "--body": "#4A4846",
      "--meta": "#5C5A58",
      "--line": "#D3D1CF",
      "--cta": "#242221",
      "--ink": "#242221"
    });
    await page.reload();
    assert.equal(await page.locator("html").getAttribute("data-theme"), "day");
    assert.equal(await page.locator('[data-theme-set="day"]').getAttribute("aria-pressed"), "true");
    await expectBackground(page, "rgb(232, 230, 229)");

    await page.locator('[data-theme-set="night"]').click();
    assert.equal(await page.locator("html").getAttribute("data-theme"), "night");
    assert.equal(await page.evaluate(() => localStorage.getItem("ygh-theme")), "night");
    await page.waitForFunction(() => {
      const style = getComputedStyle(document.querySelector('[data-theme-set="night"]'));
      return style.backgroundColor === "rgb(232, 230, 229)" && style.color === "rgb(30, 28, 27)";
    });
    const nightPressed = await page.locator('[data-theme-set="night"]').evaluate((node) => {
      const style = getComputedStyle(node);
      return { background: style.backgroundColor, color: style.color, radius: style.borderRadius };
    });
    assert.deepEqual(nightPressed, {
      background: "rgb(232, 230, 229)",
      color: "rgb(30, 28, 27)",
      radius: "999px"
    });
    await expectBackground(page, "rgb(30, 28, 27)");
    assert.deepEqual(await themeTokens(page), {
      "--ground": "#1E1C1B",
      "--card": "#2B2928",
      "--body": "#B8B6B4",
      "--meta": "#9C9A98",
      "--line": "rgba(232, 230, 229, 0.12)",
      "--cta": "#E8E6E5",
      "--ink": "#E8E6E5"
    });
    await page.reload();
    assert.equal(await page.locator("html").getAttribute("data-theme"), "night");
    assert.equal(await page.locator('[data-theme-set="night"]').getAttribute("aria-pressed"), "true");

    await page.locator('[data-theme-set="system"]').click();
    assert.equal(await page.locator("html").getAttribute("data-theme"), null);
    assert.equal(await page.evaluate(() => localStorage.getItem("ygh-theme")), "system");
    assert.equal(await page.locator('[data-theme-set="system"]').getAttribute("aria-pressed"), "true");
    await page.emulateMedia({ colorScheme: "light" });
    await expectBackground(page, "rgb(232, 230, 229)");

    await page.evaluate(() => {
      localStorage.removeItem("ygh-theme");
      localStorage.setItem("xgr-theme", "night");
    });
    await page.reload();
    assert.equal(await page.locator("html").getAttribute("data-theme"), "night");
    assert.equal(await page.evaluate(() => localStorage.getItem("ygh-theme")), "night");
    assert.equal(await page.locator('[data-theme-set="night"]').getAttribute("aria-pressed"), "true");

    await assertEnViewportMatrix(page, homeUrl, postUrl);
  } finally {
    await browser.close();
    await new Promise((resolve) => server.close(resolve));
  }
}
