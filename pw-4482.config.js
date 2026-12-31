// @ts-check
// The automatic tests: Playwright plays the game in Chromium (npm test). See tests/ and AGENTS.md.
const { defineConfig, devices } = require("@playwright/test");

// software WebGL, so the 3D also runs on machines without a GPU (such as CI)
const args = ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"];

module.exports = defineConfig({
  testDir: "./tests",
  // One limit for every test, far above what the slowest needs: the CI machines differ a lot, and the same tests have taken
  // two to four times as long. With tight limits of their own, tests failed on a slow machine with nothing wrong.
  timeout: 300_000,
  expect: { timeout: 20_000 },
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: "http://127.0.0.1:4482",
    trace: "on-first-retry", // recording every test costs a good part of the time; a test that fails is recorded on its retry
    screenshot: "only-on-failure",
    // PW_CHROMIUM: use a Chromium that is already installed instead of Playwright's own (handy without internet)
    launchOptions: { args, ...(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {}) }
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 960, height: 540 } }, testIgnore: /phone\.spec/ },
    { name: "phone", use: { ...devices["Pixel 7"], viewport: { width: 915, height: 412 } }, testMatch: /phone\.spec/ }
  ],
  webServer: {
    command: "node tools/serve.js 4482",
    url: "http://127.0.0.1:4482",
    reuseExistingServer: !process.env.CI
  }
});
