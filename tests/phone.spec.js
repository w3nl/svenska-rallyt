// On a phone held sideways: the touch buttons and the menu.
const { test, expect } = require("@playwright/test");
const { seed, noErrors } = require("./helpers");

test.beforeEach(async ({ page }) => { await seed(page); });
test.afterEach(async ({ page }) => { noErrors(page); });

test("the menu fits, and Start is in reach", async ({ page }) => {
  await expect(page.locator("#go")).toBeInViewport();
  await expect(page.locator(".pad").first()).toBeHidden();
});

test("the touch buttons show in a race, and GAS drives", async ({ page }) => {
  await page.locator("#go").tap();
  await page.evaluate(() => { run(4 * 60); });
  await expect(page.locator("#gas")).toBeVisible();
  const b = await page.locator("#gas").boundingBox();
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await page.mouse.down();
  // the button is read as gas; then a second of fixed steps (real frames are too few on a slow CI machine)
  await expect.poll(() => page.evaluate(() => input.gas), { timeout: 15000 }).toBe(1);
  expect(await page.evaluate(() => { run(60); return st.vf; })).toBeGreaterThan(2);
  await page.mouse.up();
});
