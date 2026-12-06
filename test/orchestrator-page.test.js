import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { pathPrefix } from "../site.config.js";
import { renderText } from "../src/lib/render.js";
import { loadPosts } from "../src/lib/posts.js";

const root = process.cwd();
const ID = "2127418399672463751";
const PART2 = "2128133510900883789";
const mediaDir = path.join(root, "media", "x", ID);
const cover = `/media/x/${ID}/3_2126732631110991872.jpg`;
const og = `https://yurkingw.github.io/x-good-reads/media/x/${ID}/3_2126732631110991872.jpg`;

const files = [
  ["3_2126732631110991872.jpg", 138270, "b21af272ae67c54ff3f578f2093eb38d8711e29416028d9a63f075eed8d22891", 2000, 800],
  ["3_2126739661070757888.jpg", 343338, "5897d70cee46470a80fcf5660085cbf9582545642d315765840570df506c7f14", 1376, 768],
  ["3_2126739742977138688.jpg", 402505, "4badf315fbc4d32b775e15c942be6c2260a5f32808f7b523ddd6b41baaffb55a", 1376, 768],
  ["3_2126902337403035648.jpg", 303381, "949ca4fe23554fa924e4e19036af548858365140ad500233077c4d491091cd84", 1376, 768],
  ["3_2126902253097492480.jpg", 344932, "6f7cd0f86a6978d6c5ad1fa71c15b8e37534a7b1caecbb4dc517481c2a9111e8", 1376, 768],
  ["3_2126740037283012608.jpg", 370132, "68ad9bbd01e4abbe8d24f5f30310618f420c753dcfac215f5405b9392bba391b", 1376, 768],
  ["3_2126740105570516992.jpg", 461438, "48008b041862bfef88d1992fb1ffd78e4a59d656abb2bdb15eb5aaff18b4b7d3", 1376, 768],
  ["3_2127797087861714944.jpg", 138326, "7de0ac5ed1e3f7897849ff0876604bcceb93dd873d900d1a67b838346644d58b", 1920, 768],
  ["3_2127797233835966464.jpg", 334387, "43f752e5cf7c8c69e8736d28616c9c00b3e92472eb3ab17cfe939440bc0222d8", 1376, 768],
  ["3_2127797400458977280.jpg", 222987, "b90e2caab47e288d74f6572472e7b114196c2370a1a3ddb768dedbfa121015f3", 1376, 768],
  ["3_2127797616989896704.jpg", 377594, "4b99bb76d0ee6d9bd567e31debf3892342d8dbde2d62e82dd5643a2d12b12935", 1376, 768],
  ["3_2127809068144492544.jpg", 288173, "4cc7f54990af04e122f4c050181d80f599a7cd51f8ce456d580b847b001105ac", 1672, 941],
  ["3_2127798323897946112.jpg", 393269, "c7a9822de920348dd1a8b1ac6c618df975a82a00b37e7d62bc3c9b8bebf271df", 1376, 768],
  ["3_2127802886780493824.jpg", 398879, "93e7f32590c56952a6098235873cefb14092f3d1f108e21f9fa80229e25902d6", 1376, 768]
];

test("both Erwin articles share one page and keep the original images", () => {
  const posts = loadPosts();
  const page = posts.find((post) => post.status_id === ID);
  assert.ok(page);
  assert.equal(posts.filter((post) => post.status_id === ID || post.status_id === PART2).length, 1);
  assert.equal(page.title, "How to Build a Multi-Agent Orchestrator from Scratch");
  assert.equal(page.author_name, "Erwin");
  assert.equal(page.author_handle, "ErwinWu000");
  assert.equal(page.created_at, "2026-11-30T15:04:06.000Z");
  assert.equal(page.original_url, `https://x.com/ErwinWu000/status/${ID}`);
  assert.equal(page.page_url, `/x/${ID}/`);
  assert.equal(page.videos.length, 0);
  assert.deepEqual(page.images, []);
  assert.deepEqual(page.display_images, []);
  assert.equal(page.og_image, og);
  assert.deepEqual(page.sources.map((item) => item.url), [
    `https://x.com/ErwinWu000/status/${ID}`,
    `https://x.com/ErwinWu000/status/${PART2}`
  ]);

  const raw = JSON.parse(fs.readFileSync(path.join(root, "content", "x", `${ID}.json`), "utf8"));
  assert.deepEqual(raw.images, files.map(([name]) => `/media/x/${ID}/${name}`));
  assert.equal(raw.images[0], cover);
  assert.deepEqual(raw.videos, []);
  assert.equal(JSON.stringify(raw).includes("twimg.com"), false);
  const enWords = (raw.summary_en.match(/\b[\w'-]+\b/g) || []).length;
  const zhChars = raw.summary_zh.replace(/\s+/g, "").length;
  assert.ok(enWords >= 120 && enWords <= 180, `summary_en is ${enWords} words`);
  assert.ok(zhChars >= 220 && zhChars <= 350, `summary_zh is ${zhChars} characters`);
  assert.match(raw.summary_en, /Part 1/);
  assert.match(raw.summary_en, /Part 2/);
  assert.match(raw.summary_en, /MCP/);
  assert.match(raw.summary_en, /ACP/);
  assert.match(raw.summary_zh, /第一部分/);
  assert.match(raw.summary_zh, /第二部分/);
  assert.match(raw.summary_zh, /MCP/);
  assert.match(raw.summary_zh, /ACP/);
  assert.equal((raw.summary_en.match(/^\s*-\s+\S/gm) || []).length <= 5, true);
  assert.equal((raw.summary_zh.match(/^\s*-\s+\S/gm) || []).length <= 5, true);

  const order = [
    "### How to Build a Multi-Agent Orchestrator from Scratch\n",
    "Maybe you find T3, Orca, and Paseo useful",
    "teach you build your own productivity from scratch",
    cover,
    "CLI + Skill (e.g., Orca)",
    "| **Call Reliability** | High  | Medium  |",
    "| **Workflow Composition** | Weak  | Strong  |",
    "### How to Build a Multi-Agent Orchestrator from Scratch (Part 2)",
    "Part 1 just crossed 500K views!",
    "REAL PRODUCTION",
    `/media/x/${ID}/3_2127797087861714944.jpg`,
    "⚠️Architectural trade-offs still have to be thought by humans"
  ];
  let cursor = -1;
  for (const marker of order) {
    const at = raw.full_text.indexOf(marker, cursor + 1);
    assert.ok(at > cursor, marker);
    cursor = at;
  }
  for (const [name] of files) {
    assert.equal(raw.full_text.split(`/media/x/${ID}/${name}`).length - 1, 1, name);
  }

  const prefix = String(pathPrefix).replace(/\/$/, "");
  const html = renderText(raw.full_text).replace(
    /(\ssrc=")(\/media\/[^"]+)(")/g,
    (_, open, src, close) => `${open}${prefix}${src}${close}`
  );
  assert.match(html, /<table>/);
  assert.equal((html.match(/<h1[\s>]/g) || []).length, 0);
  assert.equal((html.match(/<h2[\s>]/g) || []).length, 0);
  assert.equal((html.match(/<h3[\s>]/g) || []).length, 14);
  assert.match(html, /Call Reliability/);
  assert.match(html, /CLI \+ Skill \(e\.g\., Orca\)/);
  assert.equal((html.match(/<img /g) || []).length, 14);
  for (const [name] of files) {
    assert.match(html, new RegExp(`${prefix}/media/x/${ID}/${name}`));
  }
  assert.doesNotMatch(html, /twimg\.com/);

  const names = fs.readdirSync(mediaDir).sort();
  assert.deepEqual(names, files.map(([name]) => name).sort());
  for (const [name, bytes, sha, width, height] of files) {
    const data = fs.readFileSync(path.join(mediaDir, name));
    assert.equal(data.length, bytes, name);
    assert.equal(createHash("sha256").update(data).digest("hex"), sha, name);
    assert.equal(data[0], 0xff);
    assert.equal(data[1], 0xd8);
    assert.deepEqual(jpegSize(data), [width, height], name);
  }
  assert.equal(names.some((name) => /\.(mp4|webm|m3u8|mov)$/i.test(name)), false);
});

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
