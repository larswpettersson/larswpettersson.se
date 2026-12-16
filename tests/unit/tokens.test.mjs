import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { loadTokens, loadSiteTokens, loadBrand, mergeBrand, declarations, tokensCss } from "../../scripts/sync-tokens.mjs";

const fixture = {
  "mode/light": {
    "font.family.base": { $value: ["Open Sans", "Arial", "sans-serif"], $type: "fontFamilies" },
    "font.size.md": { $value: "16", $type: "fontSizes" },
    "background.base": { $value: "#FFFFFF", $type: "color" },
    "foreground.base": { $value: "#000000", $type: "color" },
    "roboto-base": { $value: ["{font.family.base}"], $type: "fontFamilies" },
    shared_tokens: { line_styles: { strong: { $value: "3", $type: "number" } } },
    strong: { $value: "{shared_tokens.line_styles.strong}", $type: "borderWidth" },
  },
  "mode/dark": {
    "font.family.base": { $value: ["Open Sans", "Arial", "sans-serif"], $type: "fontFamilies" },
    "font.size.md": { $value: "16", $type: "fontSizes" },
    "background.base": { $value: "#111111", $type: "color" },
    "foreground.base": { $value: "#000000", $type: "color" },
    shared_tokens: { line_styles: { strong: { $value: "2", $type: "number" } } },
    strong: { $value: "{shared_tokens.line_styles.strong}", $type: "borderWidth" },
  },
};

test("tokens blir CSS-variabler med enheter och upplösta alias", () => {
  const d = new Map(declarations(fixture["mode/light"]));
  assert.equal(d.get("--background-base"), "#FFFFFF");
  assert.equal(d.get("--font-size-md"), "16px");
  assert.equal(d.get("--font-family-base"), '"Open Sans", Arial, sans-serif');
  assert.equal(d.get("--border-width-strong"), "3px");
  assert.ok(!d.has("--roboto-base"), "legacy-alias tas inte med");
});

test("mörkt tema innehåller bara det som skiljer sig", () => {
  const css = tokensCss(fixture);
  const dark = css.slice(css.indexOf('[data-theme="dark"]'));
  assert.match(dark, /--background-base: #111111;/);
  assert.match(dark, /--border-width-strong: 2px;/);
  assert.doesNotMatch(dark, /--foreground-base/);
  assert.match(css, /@media \(prefers-color-scheme: dark\)/);
});

test("den genererade filen stämmer med HFA DS + brand-tokens.json", async () => {
  const { json } = await loadSiteTokens();
  const onDisk = fs.readFileSync("src/css/hfa-tokens.css", "utf8");
  assert.equal(onDisk, tokensCss(json), "kör `npm run tokens`");
});

test("varje färgtoken finns i CSS:en", async () => {
  const { json } = await loadSiteTokens();
  const css = tokensCss(json);
  for (const set of ["mode/light", "mode/dark"]) {
    for (const [name, value] of declarations(json[set])) {
      if (/^#/.test(value)) assert.ok(css.includes(`${name}: ${value};`), `${set} ${name}`);
    }
  }
});

test("sajtens palett skriver över HFA DS-färger men behåller typografin", async () => {
  const { json: hfa } = await loadTokens();
  const brand = loadBrand();
  const merged = mergeBrand(hfa, brand);
  for (const set of ["mode/light", "mode/dark"]) {
    assert.equal(merged[set]["brand.primary"].$value, brand[set]["brand.primary"].$value);
    assert.deepEqual(merged[set]["typography.body"], hfa[set]["typography.body"]);
    assert.deepEqual(merged[set]["font.family.base"], hfa[set]["font.family.base"]);
    // Varje färg i paletten finns även i HFA DS, eller är en ny sajt-token (accent).
    for (const [name, t] of Object.entries(brand[set])) {
      assert.equal(t.$type, "color", `${set} ${name}`);
      assert.match(t.$value, /^(#[0-9A-F]{6}|rgba\(\d+, \d+, \d+, (0|1|0?\.\d+)\))$/i, `${set} ${name}`);
    }
  }
});

// WCAG 2.x relativ luminans och kontrast.
const lum = (hex) => {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
const contrast = (a, b) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};

test("paletten klarar WCAG AA i båda temana", async () => {
  const { json } = await loadSiteTokens();
  const surfaces = ["background.base", "background.elevated", "background.sunken"];
  // [förgrund, bakgrunder, minsta kontrast]: 4.5 för text, 3 för ramar och dekor.
  const pairs = [
    ["foreground.base", surfaces, 4.5],
    ["foreground.muted", surfaces, 4.5],
    ["info", surfaces, 4.5],
    ["accent.text", surfaces, 4.5],
    ["foreground.base", ["background.warning"], 4.5],
    ["brand.on_primary", ["brand.primary"], 4.5],
    ["brand.primary", ["background.base", "background.elevated"], 3],
    ["accent", ["background.base", "background.elevated"], 3],
    ["foreground.subtle", ["background.base"], 3],
    ["hero.foreground", ["hero.background", "hero.background-deep"], 4.5],
    ["hero.muted", ["hero.background", "hero.background-deep"], 4.5],
    ["hero.accent", ["hero.background"], 3],
  ];
  for (const set of ["mode/light", "mode/dark"]) {
    const v = (name) => json[set][name].$value;
    for (const [fg, bgs, min] of pairs) {
      for (const bg of bgs) {
        const ratio = contrast(v(fg), v(bg));
        assert.ok(ratio >= min, `${set}: ${fg} på ${bg} ${ratio.toFixed(2)} < ${min}`);
      }
    }
  }
});
