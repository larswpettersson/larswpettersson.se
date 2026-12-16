import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { loadTokens, declarations, tokensCss } from "../../scripts/sync-tokens.mjs";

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

test("den genererade filen stämmer med HFA DS tokens.json", async () => {
  const { json } = await loadTokens();
  const onDisk = fs.readFileSync("src/css/hfa-tokens.css", "utf8");
  assert.equal(onDisk, tokensCss(json), "kör `npm run tokens`");
});

test("varje färgtoken i HFA DS finns i CSS:en", async () => {
  const { json } = await loadTokens();
  const css = tokensCss(json);
  for (const set of ["mode/light", "mode/dark"]) {
    for (const [name, value] of declarations(json[set])) {
      if (/^#/.test(value)) assert.ok(css.includes(`${name}: ${value};`), `${set} ${name}`);
    }
  }
});
