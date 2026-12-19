import fs from "node:fs";
import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { SITE_URL } from "./helpers.mjs";

const publications = JSON.parse(fs.readFileSync("src/_data/publications.json", "utf8"));
const competencies = JSON.parse(fs.readFileSync("src/_data/competencies.json", "utf8"));
const isPlaceholder = (link) => !link || /\.\.\.|…/.test(link);

test.beforeEach(async ({ page }, testInfo) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  testInfo.errors_ = errors;
});

test.afterEach(async ({}, testInfo) => {
  expect(testInfo.errors_, "inga fel i konsolen").toEqual([]);
});

test("sidan laddar med rubriker och texter från specen", async ({ page }) => {
  await page.goto(SITE_URL);
  await expect(page).toHaveTitle(/UX och Human Factors Engineering/);
  await expect(page.locator("h1")).toHaveText("UX och Human Factors Engineering för säkerhetskritiska system");
  await expect(page.locator(".hero__lead")).toContainText("Broar mellan komplex teknik och mänsklig förmåga");
  await expect(page.locator("h1")).toHaveCount(1);
});

test("tre kompetensområden", async ({ page }) => {
  await page.goto(SITE_URL);
  const titles = page.locator("#kompetenser .card__title");
  await expect(titles).toHaveText(competencies.areas.map((a) => a.title));
  await expect(page.locator("#kompetenser")).toContainText("CENELEC EN 50126");
});

test("publikationer: alla visas, nyast först", async ({ page }) => {
  await page.goto(SITE_URL);
  const years = await page.locator(".pub__year").allInnerTexts();
  expect(years).toHaveLength(publications.length);
  const nums = years.map(Number);
  expect(nums).toEqual([...nums].sort((a, b) => b - a));
});

test("publikationer: platshållar-DOI markeras som saknad, riktiga länkar fungerar", async ({ page }) => {
  await page.goto(SITE_URL);
  for (const p of publications) {
    const item = page.locator(`#pub-${p.id}`);
    await expect(item.locator(".pub__title")).toHaveText(p.title);
    if (isPlaceholder(p.link)) {
      await expect(item.locator("[data-missing-link]")).toHaveText("DOI-länk saknas");
      await expect(item.locator("a")).toHaveCount(0);
    } else {
      await expect(item.locator("a.pub__link")).toHaveAttribute("href", p.link);
      await expect(item.locator("[data-missing-link]")).toHaveCount(0);
    }
  }
});

test("publikationer med media har en ruta som länkar till bilder och video", async ({ page }) => {
  await page.goto(SITE_URL);
  for (const p of publications) {
    const box = page.locator(`#pub-${p.id} .pub__media`);
    if (p.media?.video) continue; // testas i videotestet nedan
    if (p.media?.url) {
      const link = box.locator("a.pub__media-link");
      await expect(link).toHaveAttribute("href", p.media.url);
      await expect(link).toContainText(p.media.label || "Bilder och video");
      await expect(link).toBeVisible();
    } else {
      await expect(box.locator("a")).toHaveCount(0);
    }
  }
});

test("länk till Google Scholar sist i publikationerna", async ({ page }) => {
  const site = JSON.parse(fs.readFileSync("src/_data/site.json", "utf8"));
  await page.goto(SITE_URL);
  const link = page.locator("#publikationer .pub-more a");
  await expect(link).toHaveAttribute("href", site.scholarUrl);
  await expect(link).toContainText("Google Scholar");
  expect(site.scholarUrl).toMatch(/^https:\/\/scholar\.google\.com\//);
});

test("kontaktuppgifter i sidfoten med klickbar e-post", async ({ page }) => {
  const { contact } = JSON.parse(fs.readFileSync("src/_data/site.json", "utf8"));
  const addr = `${contact.emailUser}@${contact.emailDomain}`;
  for (const url of [SITE_URL, "/applikationer/"]) {
    await page.goto(url);
    const box = page.locator("footer address");
    await expect(box).toContainText(contact.street);
    await expect(box).toContainText(contact.postal);
    await expect(box.getByRole("link", { name: addr })).toHaveAttribute("href", `mailto:${addr}`);
  }
  // Adressen står inte färdig i HTML-koden.
  const html = fs.readFileSync("_site/index.html", "utf8");
  expect(html).not.toContain(addr);
});

test("utan JavaScript visas e-posten som text", async ({ browser }) => {
  const { contact } = JSON.parse(fs.readFileSync("src/_data/site.json", "utf8"));
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto(SITE_URL);
  await expect(page.locator("footer .contact__email")).toHaveText(`${contact.emailUser} <at> ${contact.emailDomain}`);
  await context.close();
});

test("video vid publikationen: laddas inte förrän den spelas, har poster och går att spela", async ({ page }) => {
  await page.goto(SITE_URL);
  for (const p of publications.filter((x) => x.media?.video)) {
    const v = page.locator(`#pub-${p.id} video`);
    await expect(v).toHaveAttribute("preload", "none");
    await expect(v).toHaveAttribute("controls", "");
    await expect(v.locator("source")).toHaveCount(2);
    const poster = await v.getAttribute("poster");
    expect((await page.request.get(poster)).ok()).toBe(true);
    // Videon spelas upp utan fel i webbläsaren.
    await v.scrollIntoViewIfNeeded();
    const ok = await v.evaluate(async (el) => {
      el.muted = true;
      await el.play();
      await new Promise((r) => setTimeout(r, 400));
      const t = el.currentTime;
      el.pause();
      return t > 0 && !el.error;
    });
    expect(ok).toBe(true);
    if (p.media.url) await expect(page.locator(`#pub-${p.id} figcaption a`)).toHaveAttribute("href", p.media.url);
  }
});

test("bilder som saknas på disk ger ingen trasig bild", async ({ page }) => {
  await page.goto(SITE_URL);
  const broken = await page.locator("img").evaluateAll((imgs) => imgs.filter((i) => !i.complete || i.naturalWidth === 0).map((i) => i.src));
  expect(broken).toEqual([]);
});

test("ingen horisontell scroll", async ({ page }) => {
  await page.goto(SITE_URL);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});

for (const scheme of ["light", "dark"]) {
  test(`tillgänglighet (axe, WCAG 2.2 AA) i ${scheme === "light" ? "ljust" : "mörkt"} tema`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme });
    await page.goto(SITE_URL);
    const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
    expect(results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(", ")}`)).toEqual([]);
  });
}
