#!/usr/bin/env node
/**
 * Genererar src/css/hfa-tokens.css – CSS-variabler från HFA DS tokens.json
 * (ljust och mörkt tema). Körs automatiskt före varje bygge (npm run build).
 *
 * Färgerna skrivs över av sajtens egen palett i brand-tokens.json; typografi,
 * storlekar och radier kommer från HFA DS.
 *
 * Källa för tokens.json (första som finns):
 *   HFA_DS_TOKENS=/sökväg/till/tokens.json
 *   HFA_DS_DIR=/sökväg/till/hfa-ds          (läser tokens.json där)
 *   ../hfa-ds/tokens.json                   (syskon-klon)
 *   https://raw.githubusercontent.com/larswpettersson/hfa-ds/${HFA_DS_REF:-main}/tokens.json
 *
 * Flaggor:
 *   --check   skriv inget, avsluta med fel om filen inte är aktuell
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = new Set(process.argv.slice(2));
const CHECK = args.has("--check");

let stale = [];
function write(rel, content) {
  const file = path.join(ROOT, rel);
  const old = fs.existsSync(file) ? fs.readFileSync(file, "utf8") : null;
  if (old === content) return;
  if (CHECK) { stale.push(rel); return; }
  fs.writeFileSync(file, content);
  console.log("Skrev", rel);
}

/** Lägger sajtens palett (brand-tokens.json) ovanpå HFA DS, set för set. */
export function mergeBrand(hfa, brand) {
  const out = { ...hfa };
  for (const set of ["mode/light", "mode/dark"]) out[set] = { ...hfa[set], ...(brand?.[set] ?? {}) };
  return out;
}

export function loadBrand() {
  return JSON.parse(fs.readFileSync(path.join(ROOT, "brand-tokens.json"), "utf8"));
}

/** HFA DS med sajtens palett ovanpå – det som sajten faktiskt använder. */
export async function loadSiteTokens() {
  const { json, source } = await loadTokens();
  return { json: mergeBrand(json, loadBrand()), source };
}

export async function loadTokens() {
  const env = process.env;
  const candidates = [
    env.HFA_DS_TOKENS,
    env.HFA_DS_DIR && path.join(env.HFA_DS_DIR, "tokens.json"),
    path.join(ROOT, "..", "hfa-ds", "tokens.json"),
  ].filter(Boolean);
  for (const p of candidates) {
    if (fs.existsSync(p)) return { json: JSON.parse(fs.readFileSync(p, "utf8")), source: p };
  }
  const ref = env.HFA_DS_REF || "main";
  const url = `https://raw.githubusercontent.com/larswpettersson/hfa-ds/${ref}/tokens.json`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Kunde inte hämta ${url}: ${res.status}`);
  return { json: await res.json(), source: `hfa-ds@${ref}/tokens.json` };
}

function flatten(node, prefix = "", out = new Map()) {
  for (const [key, val] of Object.entries(node)) {
    if (key.startsWith("$")) continue;
    const name = prefix ? `${prefix}.${key}` : key;
    if (val && typeof val === "object" && "$value" in val) out.set(name, { type: val.$type, value: val.$value });
    else if (val && typeof val === "object") flatten(val, name, out);
  }
  return out;
}

function resolve(value, all, depth = 0) {
  if (depth > 8) return value;
  if (Array.isArray(value)) return value.flatMap((v) => [resolve(v, all, depth + 1)]).flat();
  if (typeof value !== "string") return value;
  const m = value.match(/^\{([^}]+)\}$/);
  if (!m || !all.has(m[1])) return value;
  return resolve(all.get(m[1]).value, all, depth + 1);
}

const varName = (name) => "--" + name.replace(/[._]/g, "-");
const quoteFont = (f) => (/^[\w-]+$/.test(f) ? f : `"${f}"`);

/** Token → CSS-deklarationer. Bara de typer sajten använder. */
export function declarations(set) {
  const all = flatten(set);
  const out = [];
  for (const [name, t] of all) {
    if (name === "roboto-base" || name === "size.normal") continue; // legacy-alias
    const v = resolve(t.value, all);
    switch (t.type) {
      case "color":
        out.push([varName(name), v]); break;
      case "fontFamilies":
        out.push([varName(name), [].concat(v).map(quoteFont).join(", ")]); break;
      case "fontSizes":
      case "borderRadius":
        out.push([varName(name), `${v}px`]); break;
      case "fontWeights":
        out.push([varName(name), v]); break;
      case "borderWidth":
        out.push([varName("border-width." + name), `${v}px`]); break;
      case "typography":
        out.push([varName(name) + "-line-height", resolve(v.lineHeight, all)]); break;
    }
  }
  return out;
}

export function tokensCss(json) {
  const light = declarations(json["mode/light"]);
  const dark = declarations(json["mode/dark"]);
  const lightMap = new Map(light);
  // Mörkt tema: bara det som skiljer sig från ljust.
  const darkDiff = dark.filter(([k, v]) => lightMap.get(k) !== v);
  const block = (sel, decls) => `${sel} {\n${decls.map(([k, v]) => `  ${k}: ${v};`).join("\n")}\n}\n`;
  return [
    `/* GENERERAD FIL – ändra inte för hand.`,
    ` * Källa: larswpettersson/hfa-ds tokens.json, med färger från brand-tokens.json.`,
    ` * Uppdatera med: npm run tokens */`,
    ``,
    block(":root", [["color-scheme", "light"], ...light]),
    `/* Mörkt tema: följer systemet, om inte besökaren valt tema själv. */`,
    `@media (prefers-color-scheme: dark) {`,
    block(':root:not([data-theme="light"])', [["color-scheme", "dark"], ...darkDiff]).replace(/^/gm, "  ").trimEnd(),
    `}`,
    ``,
    block(':root[data-theme="dark"]', [["color-scheme", "dark"], ...darkDiff]),
  ].join("\n");
}

/* ---------- Kör ---------- */

async function main() {
  const OUT = "src/css/hfa-tokens.css";
  try {
    const { json, source } = await loadSiteTokens();
    console.log("Tokens från", source);
    write(OUT, tokensCss(json));
  } catch (err) {
    // Utan nätverk: bygg vidare med den incheckade filen.
    if (CHECK || !fs.existsSync(path.join(ROOT, OUT))) throw err;
    console.warn(`Varning: ${err.message}. Använder befintlig ${OUT}.`);
  }

  if (CHECK && stale.length) {
    console.error("Inaktuella genererade filer:", stale.join(", "), "\nKör: npm run tokens");
    process.exit(1);
  }
}

// Kör bara när filen startas direkt, inte när testerna importerar den.
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
