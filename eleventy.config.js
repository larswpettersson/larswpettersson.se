import fs from "node:fs";
import path from "node:path";

/** En DOI-länk räknas som saknad om den är tom eller en platshållare, t.ex. "https://doi.org/...". */
export function isRealLink(link) {
  if (!link) return false;
  try {
    const u = new URL(link);
    return u.protocol === "https:" && u.pathname.length > 1 && !/\.\.\.|…/.test(decodeURIComponent(u.pathname));
  } catch {
    return false;
  }
}

/** Nyast först; samma år sorteras på titel. */
export function byYearDesc(items) {
  return [...items].sort((a, b) => Number(b.year) - Number(a.year) || a.title.localeCompare(b.title));
}

/** Verktyg som ska visas på sidan Applikationer (show: true). */
export function shown(apps) {
  return apps.filter((a) => a.show === true);
}

export default function (eleventyConfig) {
  eleventyConfig.addPassthroughCopy({ "src/css": "css", "src/js": "js", "src/images": "images", "src/media": "media", "src/favicon.svg": "favicon.svg", "src/CNAME": "CNAME" });
  eleventyConfig.addFilter("isRealLink", isRealLink);
  eleventyConfig.addFilter("byYearDesc", byYearDesc);
  eleventyConfig.addFilter("shown", shown);
  // Bilden visas bara om filen finns, så att en saknad bild inte ger en trasig ikon.
  eleventyConfig.addFilter("imageExists", (src) => !!src && fs.existsSync(path.join("src", src.replace(/^\//, ""))));
  eleventyConfig.addFilter("relative", (src) => String(src).replace(/^\//, ""));
}

export const config = {
  dir: { input: "src", output: "_site" },
  htmlTemplateEngine: "njk",
  markdownTemplateEngine: "njk",
};
