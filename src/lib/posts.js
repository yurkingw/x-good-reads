import fs from "node:fs";
import path from "node:path";
import matter from "gray-matter";
import { baseUrl } from "../../site.config.js";

const STATUS_ID = /^\d{5,25}$/;
const HANDLE = /^[A-Za-z0-9_]{1,30}$/;

const SITE_MEDIA = /^\/media\/x\/(\d{5,25})\/([A-Za-z0-9][A-Za-z0-9._-]{0,120})$/;
const BLOCKED_MEDIA_HOST = /(^|\.)twimg\.com$/i;
const OG_RASTER = /\.(jpe?g|png|gif|webp)$/i;

export const DEFAULT_OG_IMAGE_PATH = "/media/site/og-default.jpg";

export function absoluteSiteUrl(sitePath, origin = baseUrl) {
  const base = String(origin || "").replace(/\/+$/, "");
  const rel = String(sitePath || "").replace(/^\/+/, "");
  if (!base || !rel) return "";
  return `${base}/${rel}`;
}

function siteImagePath(value, statusId) {
  const text = String(value ?? "").trim();
  const match = SITE_MEDIA.exec(text);
  if (!match || (statusId && match[1] !== statusId)) return "";
  if (!OG_RASTER.test(match[2])) return "";
  return text;
}

function gifStillPath(gifPath, statusId, knownImages, mediaRoot) {
  const name = gifPath.split("/").pop() || "";
  const match = /^gif-(\d+)\.gif$/i.exec(name);
  if (!match || !statusId) return "";
  const stillName = `gif-poster-${match[1]}.jpg`;
  const still = `/media/x/${statusId}/${stillName}`;
  if (knownImages.includes(still)) return still;
  const root = mediaRoot || path.join(process.cwd(), "media", "x");
  if (fs.existsSync(path.join(root, statusId, stillName))) return still;
  return "";
}

function posterOnDisk(statusId, mediaRoot) {
  if (!STATUS_ID.test(statusId)) return "";
  const root = mediaRoot || path.join(process.cwd(), "media", "x");
  if (fs.existsSync(path.join(root, statusId, "poster.jpg"))) {
    return `/media/x/${statusId}/poster.jpg`;
  }
  return "";
}

export function pickOgImagePath(post, options = {}) {
  const statusId = String(post?.status_id ?? "").trim();
  const images = (Array.isArray(post?.images) ? post.images : [])
    .map((item) => siteImagePath(item, statusId))
    .filter(Boolean);
  const videoPosters = new Set(
    (Array.isArray(post?.videos) ? post.videos : [])
      .map((video) => siteImagePath(video?.poster, statusId))
      .filter((href) => href && !/\/gif-poster-\d+\.jpe?g$/i.test(href))
  );
  const first = images.find((href) => !videoPosters.has(href)) || "";
  if (first) {
    if (/\.gif$/i.test(first)) {
      const still = gifStillPath(first, statusId, images, options.mediaRoot);
      if (still) return still;
    }
    return first;
  }
  const listedPoster = (Array.isArray(post?.videos) ? post.videos : [])
    .map((video) => siteImagePath(video?.poster, statusId))
    .find(Boolean);
  if (listedPoster) return listedPoster;
  if (Array.isArray(post?.videos) && post.videos.length) {
    const onDisk = posterOnDisk(statusId, options.mediaRoot);
    if (onDisk) return onDisk;
  }
  return DEFAULT_OG_IMAGE_PATH;
}

export function safeHttpUrl(value) {
  try {
    const url = new URL(String(value || "").trim());
    if (url.protocol !== "http:" && url.protocol !== "https:") return "";
    return url.href;
  } catch {
    return "";
  }
}

export function mediaReference(value, statusId) {
  const text = String(value ?? "").trim();
  if (!text) return "";
  if (text.startsWith("/")) {
    const match = SITE_MEDIA.exec(text);
    if (!match) {
      throw new Error(`media path ${text} must look like /media/x/<status_id>/<file>`);
    }
    if (statusId && match[1] !== statusId) {
      throw new Error(`media path ${text} does not match status_id ${statusId}`);
    }
    return text;
  }
  const href = safeHttpUrl(text);
  if (!href) return "";
  if (BLOCKED_MEDIA_HOST.test(new URL(href).hostname)) {
    throw new Error(`Refusing X CDN media URL ${href}. Save the file under media/x/<status_id>/ and reference that path.`);
  }
  return href;
}

export function normalizeTimestamp(value) {
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return value.toISOString();
  }
  const text = String(value ?? "").trim();
  if (!text) return "";
  const date = new Date(text);
  if (Number.isNaN(date.getTime())) return text;
  return date.toISOString();
}

export function formatUtc(value) {
  const text = normalizeTimestamp(value);
  if (!text) return "";
  const date = new Date(text);
  if (Number.isNaN(date.getTime())) return "";
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone: "UTC",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23"
    }).formatToParts(date)
      .filter((part) => part.type !== "literal")
      .map((part) => [part.type, part.value])
  );
  const hour = parts.hour === "24" ? "00" : parts.hour;
  return `${parts.year}-${parts.month}-${parts.day} ${hour}:${parts.minute} UTC`;
}

function cleanText(value) {
  if (typeof value !== "string") return "";
  return value.replace(/\r\n/g, "\n").trim();
}

function normalizeSources(value) {
  const list = Array.isArray(value) ? value : [];
  const sources = [];
  for (const item of list) {
    const url = safeHttpUrl(typeof item === "string" ? item : item?.url);
    if (!url) continue;
    const label = String((item && typeof item === "object" && item.label) || url).replace(/\s+/g, " ").trim();
    if (!label || sources.some((source) => source.url === url)) continue;
    const source = { label, url };
    if (item && typeof item === "object" && item.pill === true) source.pill = true;
    sources.push(source);
  }
  return sources;
}

function normalizeMultisource(input, statusId) {
  if (input.multisource !== true) return null;
  const ms = input.ms && typeof input.ms === "object" ? input.ms : {};
  const points = Array.isArray(ms.points)
    ? ms.points.map((item) => String(item ?? "").replace(/\s+/g, " ").trim()).filter(Boolean)
    : [];
  const image = (value) => {
    const href = mediaReference(value, statusId);
    if (!href.startsWith("/")) {
      throw new Error("multisource images must be site-hosted paths under /media/x/<status_id>/");
    }
    return href;
  };
  return {
    zh_title: String(ms.zh_title ?? "").replace(/\s+/g, " ").trim(),
    byline: String(ms.byline ?? "").replace(/\s+/g, " ").trim(),
    logicrw_heading: String(ms.logicrw_heading ?? "").trim(),
    logicrw_body: cleanText(ms.logicrw_body),
    v2ex_heading: String(ms.v2ex_heading ?? "").trim(),
    v2ex_body: cleanText(ms.v2ex_body),
    points_heading: String(ms.points_heading ?? "").trim(),
    points,
    v2ex_image: image(ms.v2ex_image),
    v2ex_alt: String(ms.v2ex_alt ?? "").trim(),
    v2ex_caption: String(ms.v2ex_caption ?? "").trim(),
    original_image: image(ms.original_image),
    original_alt: String(ms.original_alt ?? "").trim(),
    original_caption: String(ms.original_caption ?? "").trim()
  };
}

export function pickSummaries(input) {
  const source = input && typeof input === "object" ? input : {};
  return {
    summary_en: cleanText(source.summary_en) || cleanText(source.summary),
    summary_zh: cleanText(source.summary_zh)
  };
}

function normalizeImages(value, fullText, statusId) {
  const list = Array.isArray(value) ? value : [];
  const images = [];
  for (const item of list) {
    const href = mediaReference(typeof item === "string" ? item : item?.url, statusId);
    if (!href || fullText.includes(href) || images.includes(href)) continue;
    images.push(href);
  }
  return images;
}

function cleanMediaType(value) {
  const type = String(value ?? "").trim().toLowerCase();
  if (!/^(image|video)\/[a-z0-9.+-]+$/.test(type)) return "";
  return type;
}

const BROADCAST_HOST = /^(?:www\.)?(?:x|twitter)\.com$/i;

export function officialBroadcast(value) {
  const href = safeHttpUrl(value);
  if (!href) return null;
  const url = new URL(href);
  if (!BROADCAST_HOST.test(url.hostname)) return null;
  const match = url.pathname.match(/^\/i\/broadcasts\/([A-Za-z0-9]+)\/?$/);
  if (!match) return null;
  const broadcast_id = match[1];
  return {
    src: `https://x.com/i/broadcasts/${broadcast_id}`,
    embed: "x-broadcast",
    broadcast_id
  };
}

function assertNotPlaylist(href) {
  const host = new URL(href).hostname;
  if (/(^|\.)pscp\.tv$/i.test(host) || /\.m3u8(?:$|\?)/i.test(href)) {
    throw new Error(`Refusing playlist URL ${href}. An official replay uses https://x.com/i/broadcasts/<id>.`);
  }
}

function normalizeVideos(value, statusId) {
  const list = Array.isArray(value) ? value : [];
  const videos = [];
  for (const item of list) {
    const raw = typeof item === "string" ? item : item?.src || item?.url;
    const broadcast = officialBroadcast(raw);
    const poster = item && typeof item === "object" && item.poster
      ? mediaReference(item.poster, statusId)
      : "";
    if (broadcast) {
      if (videos.some((video) => video.src === broadcast.src)) continue;
      const video = { ...broadcast };
      if (poster) video.poster = poster;
      videos.push(video);
      continue;
    }
    const src = mediaReference(raw, statusId);
    if (!src) continue;
    if (!src.startsWith("/")) assertNotPlaylist(src);
    let type = cleanMediaType(item && typeof item === "object" ? item.type : "");
    if (!type && /\.mp4(?:$|\?)/i.test(src)) type = "video/mp4";
    if (videos.some((video) => video.src === src)) continue;
    const video = { src };
    if (poster) video.poster = poster;
    if (type) video.type = type;
    videos.push(video);
  }
  return videos;
}

export function buildStoredPost(input) {
  const status_id = String(input.status_id ?? "").trim();
  if (!STATUS_ID.test(status_id)) {
    throw new Error("status_id must be a 5- to 25-digit string");
  }
  const full_text = String(input.full_text ?? "").replace(/\r\n/g, "\n").trim();
  if (!full_text) throw new Error("full_text must not be empty");
  const sources = normalizeSources(input.sources);
  const multisource = normalizeMultisource(input, status_id);
  const share_description = cleanText(input.share_description).replace(/\s+/g, " ").trim();

  const author_handle = String(input.author_handle ?? "").trim().replace(/^@/, "");
  const author_name = String(input.author_name ?? "").trim();
  let title = String(input.title ?? "").replace(/\s+/g, " ").trim();
  if (!title) {
    const line = full_text.split("\n").map((item) => item.trim()).find(Boolean) || "";
    title = line.replace(/^#{1,6}\s*/, "").slice(0, 80) || `Post ${status_id}`;
  }

  let original_url = "";
  if (input.original_url) {
    original_url = safeHttpUrl(input.original_url);
    if (!original_url) throw new Error("original_url must be an http or https URL");
  } else if (HANDLE.test(author_handle)) {
    original_url = `https://x.com/${author_handle}/status/${status_id}`;
  } else {
    original_url = `https://x.com/i/status/${status_id}`;
  }

  return {
    status_id,
    title,
    author_name,
    author_handle,
    created_at: normalizeTimestamp(input.created_at),
    original_url,
    ...pickSummaries(input),
    images: normalizeImages(input.images, full_text, status_id),
    videos: normalizeVideos(input.videos, status_id),
    ...(sources.length ? { sources } : {}),
    ...(multisource ? { multisource: true, ms: multisource } : {}),
    ...(share_description ? { share_description } : {}),
    full_text
  };
}

function present(stored) {
  const videos = stored.videos || [];
  const posters = new Set(videos.map((video) => video.poster).filter(Boolean));
  return {
    ...stored,
    has_x_broadcast: videos.some((video) => video.embed === "x-broadcast"),
    display_images: (stored.images || []).filter((image) => !posters.has(image)),
    page_url: `/x/${stored.status_id}/`,
    created_at_display: formatUtc(stored.created_at),
    summary_plain: (stored.summary_en || stored.summary_zh).replace(/\s+/g, " ").trim().slice(0, 180),
    og_image: absoluteSiteUrl(pickOgImagePath(stored))
  };
}

function readSource(file) {
  const raw = fs.readFileSync(file, "utf8");
  if (file.endsWith(".json")) {
    const token = raw.match(/"status_id"\s*:\s*([^,\n}]+)/);
    if (token && !token[1].trim().startsWith('"')) {
      throw new Error(
        `${path.basename(file)}: status_id must be a JSON string, for example "2117512471930167377". This id is larger than Number.MAX_SAFE_INTEGER, so a JSON number would lose precision.`
      );
    }
    const data = JSON.parse(raw);
    return {
      status_id: data.status_id,
      title: data.title,
      author_name: data.author_name || data.author?.name || "",
      author_handle: data.author_handle || data.author?.username || data.author?.screen_name || "",
      created_at: data.created_at,
      original_url: data.original_url || data.url || "",
      summary: data.summary,
      summary_en: data.summary_en,
      summary_zh: data.summary_zh,
      images: data.images || data.media || [],
      videos: data.videos || [],
      sources: data.sources || [],
      multisource: data.multisource === true,
      ms: data.ms,
      share_description: data.share_description,
      full_text: data.full_text || ""
    };
  }

  const parsed = matter(raw);
  const data = parsed.data || {};
  return {
    status_id: data.status_id,
    title: data.title,
    author_name: data.author_name || data.author?.name || "",
    author_handle: data.author_handle || data.author?.username || "",
    created_at: data.created_at,
    original_url: data.original_url || data.url || "",
    summary: data.summary,
    summary_en: data.summary_en,
    summary_zh: data.summary_zh,
    images: data.images || [],
    videos: data.videos || [],
    sources: data.sources || [],
    multisource: data.multisource === true,
    ms: data.ms,
    share_description: data.share_description,
    full_text: parsed.content.trim() || data.full_text || ""
  };
}

export function loadPosts(dir = path.join(process.cwd(), "content", "x")) {
  if (!fs.existsSync(dir)) return [];
  const files = fs.readdirSync(dir)
    .filter((name) => name.endsWith(".json") || name.endsWith(".md"))
    .sort();
  const posts = [];
  const seen = new Map();
  for (const name of files) {
    const file = path.join(dir, name);
    const base = name.replace(/\.(json|md)$/, "");
    const stored = buildStoredPost(readSource(file));
    if (stored.status_id !== base) {
      throw new Error(`${name}: filename must match status_id (parsed as ${stored.status_id}). Quote long numbers.`);
    }
    if (seen.has(stored.status_id)) {
      throw new Error(`${name}: status_id ${stored.status_id} duplicates ${seen.get(stored.status_id)}`);
    }
    seen.set(stored.status_id, name);
    posts.push(present(stored));
  }
  return posts.sort((a, b) => {
    const byTime = String(b.created_at).localeCompare(String(a.created_at));
    if (byTime !== 0) return byTime;
    return String(b.status_id).localeCompare(String(a.status_id));
  });
}
