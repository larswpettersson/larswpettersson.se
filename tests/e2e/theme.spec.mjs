import { test, expect } from "@playwright/test";
import { SITE_URL } from "./helpers.mjs";
import { tokenValue } from "../unit/tokens-fixture.mjs";

const bg = (page) => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
const hexToRgb = (hex) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgb(${n >> 16}, ${(n >> 8) & 255}, ${n & 255})`;
};

test("följer systemets tema", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto(SITE_URL);
  expect(await bg(page)).toBe(hexToRgb(await tokenValue("mode/dark", "background.base")));
  await expect(page.locator(".theme-toggle")).toHaveAttribute("aria-pressed", "true");

  await page.emulateMedia({ colorScheme: "light" });
  expect(await bg(page)).toBe(hexToRgb(await tokenValue("mode/light", "background.base")));
  await expect(page.locator(".theme-toggle")).toHaveAttribute("aria-pressed", "false");
});

test("temaknappen växlar och minns valet", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto(SITE_URL);
  const toggle = page.locator(".theme-toggle");
  await expect(toggle).toBeVisible();

  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-pressed", "true");
  expect(await bg(page)).toBe(hexToRgb(await tokenValue("mode/dark", "background.base")));

  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  expect(await bg(page)).toBe(hexToRgb(await tokenValue("mode/dark", "background.base")));

  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-pressed", "false");
  expect(await bg(page)).toBe(hexToRgb(await tokenValue("mode/light", "background.base")));
});

test("utan JavaScript följer sidan systemet och knappen döljs", async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, colorScheme: "dark" });
  const page = await context.newPage();
  await page.goto(SITE_URL);
  await expect(page.locator(".theme-toggle")).toBeHidden();
  expect(await bg(page)).toBe(hexToRgb(await tokenValue("mode/dark", "background.base")));
  await context.close();
});
