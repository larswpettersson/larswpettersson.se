import fs from "node:fs";
import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const data = JSON.parse(fs.readFileSync("src/_data/applications.json", "utf8"));
const URL = "/applikationer/";
const shown = data.apps.filter((a) => a.show === true);

test.beforeEach(async ({ page }, testInfo) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  testInfo.errors_ = errors;
});

test.afterEach(async ({}, testInfo) => {
  expect(testInfo.errors_, "inga fel i konsolen").toEqual([]);
});

test("menyn leder från startsidan till applikationerna och tillbaka", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Applikationer" }).click();
  await expect(page).toHaveURL(/\/applikationer\/$/);
  await expect(page.getByRole("link", { name: "Applikationer" })).toHaveAttribute("aria-current", "page");
  await expect(page.locator("h1")).toHaveText("Applikationer för Human Factors-analys");
  await page.getByRole("link", { name: "Publikationer" }).click();
  await expect(page).toHaveURL(/\/#publikationer$/);
  await expect(page.locator("#publikationer")).toBeVisible();
});

test("tre sätt att använda verktygen", async ({ page }) => {
  await page.goto(URL);
  await expect(page.locator(".way__title")).toHaveText(data.ways.map((w) => w.title));
});

test("varje verktyg har öppna, ladda ner och källkod", async ({ page }) => {
  await page.goto(URL);
  await expect(page.locator(".app")).toHaveCount(shown.length);
  for (const app of shown) {
    const card = page.locator(`#app-${app.id}`);
    await expect(card.locator(".app__name")).toContainText(app.name);
    await expect(card.getByRole("link", { name: `Öppna ${app.name}` })).toHaveAttribute("href", app.open);
    const download = card.getByRole("link", { name: `Ladda ner ${app.name} som en fil` });
    await expect(download).toHaveAttribute("href", app.download);
    await expect(download).toHaveAttribute("download", "");
    await expect(card.getByRole("link", { name: `Källkod för ${app.name}` })).toHaveAttribute("href", app.repo);
  }
});

test("bara verktyg med show: true visas", async ({ page }) => {
  await page.goto(URL);
  for (const app of data.apps) await expect(page.locator(`#app-${app.id}`)).toHaveCount(app.show === true ? 1 : 0);
});

test("länkarna i applications.json är https och nedladdningen är en HTML-fil", () => {
  for (const app of data.apps) {
    for (const key of ["open", "download", "repo"]) expect(app[key], `${app.id}.${key}`).toMatch(/^https:\/\//);
    expect(app.download, app.id).toMatch(/\.html$/);
  }
});

test("ingen horisontell scroll", async ({ page }) => {
  await page.goto(URL);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});

for (const scheme of ["light", "dark"]) {
  test(`tillgänglighet (axe, WCAG 2.2 AA) i ${scheme === "light" ? "ljust" : "mörkt"} tema`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme });
    await page.goto(URL);
    const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
    expect(results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(", ")}`)).toEqual([]);
  });
}
