import { pathPrefix } from "./site.config.js";
import { contentLang } from "./src/lib/content-lang.js";
import { renderText } from "./src/lib/render.js";

function siteMediaSrc(pathname) {
  const prefix = String(pathPrefix || "/").replace(/\/$/, "");
  if (!pathname.startsWith("/") || !prefix) return pathname;
  if (pathname === prefix || pathname.startsWith(`${prefix}/`)) return pathname;
  return `${prefix}${pathname}`;
}

export default function (eleventyConfig) {
  eleventyConfig.addFilter("renderText", (value) => renderText(value).replace(
    /(\ssrc=")(\/media\/[^"]+)(")/g,
    (_, open, src, close) => `${open}${siteMediaSrc(src)}${close}`
  ));
  eleventyConfig.addFilter("contentLang", (value) => contentLang(value));
  eleventyConfig.addPassthroughCopy({
    "src/css": "css",
    "src/favicon.svg": "favicon.svg",
    "node_modules/@fontsource-variable/cormorant-garamond/files/cormorant-garamond-latin-wght-normal.woff2": "fonts/cormorant-garamond-latin-wght-normal.woff2",
    "node_modules/@fontsource-variable/cormorant-garamond/files/cormorant-garamond-latin-ext-wght-normal.woff2": "fonts/cormorant-garamond-latin-ext-wght-normal.woff2",
    "node_modules/@fontsource-variable/plus-jakarta-sans/files/plus-jakarta-sans-latin-wght-normal.woff2": "fonts/plus-jakarta-sans-latin-wght-normal.woff2",
    "node_modules/@fontsource-variable/plus-jakarta-sans/files/plus-jakarta-sans-latin-ext-wght-normal.woff2": "fonts/plus-jakarta-sans-latin-ext-wght-normal.woff2",
    "media": "media"
  });
  eleventyConfig.addWatchTarget("./content/");
}

export const config = {
  pathPrefix,
  dir: {
    input: "src",
    includes: "_includes",
    data: "_data",
    output: "_site"
  }
};
