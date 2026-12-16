import { defineConfig, devices } from "@playwright/test";

// Testerna körs mot den byggda sajten (_site) via en liten lokal server.
// Kör `npm run build` först; `npm test` gör det automatiskt.
export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["github"], ["list"]] : "list",
  webServer: {
    command: "node tests/serve.mjs",
    url: "http://127.0.0.1:8089/",
    reuseExistingServer: !process.env.CI,
  },
  use: {
    baseURL: "http://127.0.0.1:8089",
    trace: "off",
    // Valfritt: peka på en redan installerad Chromium (t.ex. i en devcontainer).
    launchOptions: process.env.PW_CHROMIUM_PATH ? { executablePath: process.env.PW_CHROMIUM_PATH } : {},
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "mobil", use: { ...devices["Pixel 7"] } },
  ],
});
