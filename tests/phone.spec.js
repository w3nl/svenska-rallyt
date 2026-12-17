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
  // the button holds the gas down, and reading the input (as every frame does) gives full gas; read here and not
  // waited for, since a slow CI machine draws few frames. Then a second of fixed steps
  await expect.poll(() => page.evaluate(() => touch.gas)).toBeTruthy();
  expect(await page.evaluate(() => { pollInput(); return input.gas; })).toBe(1);
  expect(await page.evaluate(() => { run(60); return st.vf; })).toBeGreaterThan(2);
  await page.mouse.up();
});
