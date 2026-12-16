// The menu: cars, seasons, languages, the settings screen, the controls screen and installing.
const { test, expect } = require("@playwright/test");
const { seed, noErrors } = require("./helpers");

test.beforeEach(async ({ page }) => { await seed(page); });
test.afterEach(async ({ page }) => { noErrors(page); });

test("← → choose a car and ↑ ↓ the season", async ({ page }) => {
  await expect(page.locator("#cName")).toHaveText("Lodjur");
  await page.keyboard.press("ArrowRight");
  await expect(page.locator("#cName")).toHaveText("Varg");
  await expect(page.locator("#spec")).toHaveText("220 km/h · 0-100 in 8.7 s");
  await page.keyboard.press("ArrowLeft");
  await expect(page.locator("#cName")).toHaveText("Lodjur");
  await page.keyboard.press("ArrowDown");
  expect(await page.evaluate(() => theme)).toBe("vinter");
  await expect(page.locator('#themes [data-th="vinter"]')).toHaveClass(/on/);
});

test("every car builds: a shaped body, four wheels on the ground, and its description in three languages", async ({ page }) => {
  const cars = await page.evaluate(() => CARS.map((def) => {
    const c = makeCar(def), box = new THREE.Box3().setFromObject(c.group), size = box.getSize(new THREE.Vector3());
    const wheelY = c.wheels.map((w) => w.getWorldPosition(new THREE.Vector3()).y);
    return { name: def.name, wheels: c.wheels.length, len: size.z, wid: size.x, low: Math.min(...wheelY),
      shape: !!(def.shape && def.shape.body.length > 3 && def.shape.cab.length > 2), desc: ["nl", "en", "sv"].every((l) => def.desc && def.desc[l]) };
  }));
  expect(cars.length).toBeGreaterThanOrEqual(9);
  expect(new Set(cars.map((c) => c.name)).size).toBe(cars.length);
  for (const c of cars) {
    expect(c.wheels, c.name).toBe(4);
    expect(c.shape, c.name).toBe(true);
    expect(c.desc, c.name).toBe(true);
    expect(c.len, c.name).toBeGreaterThan(3.4);
    expect(c.len, c.name).toBeLessThan(5.6);
    expect(c.wid, c.name).toBeLessThan(2.6);
    expect(c.low, c.name).toBeGreaterThan(0.2);
  }
});

for (const [lang, start, settings, spec] of [
  ["nl", "Start", "⚙ Instellingen", "145 km/u · 0-100 in 14,5 s"],
  ["en", "Start", "⚙ Settings", "145 km/h · 0-100 in 14.5 s"],
  ["sv", "Starta", "⚙ Inställningar", "145 km/h · 0–100 på 14,5 s"]
]) {
  test(`the menu in ${lang}`, async ({ page }) => {
    await seed(page, { lang });
    await expect(page.locator("#go")).toHaveText(start);
    await expect(page.locator("#settingsBtn")).toHaveText(settings);
    await expect(page.locator("#spec")).toHaveText(spec);
    expect(await page.evaluate(() => document.documentElement.lang)).toBe({ nl: "nl-NL", en: "en-GB", sv: "sv-SE" }[lang]);
  });
}

test("the settings: the FPS counter goes on and stays on after a reload", async ({ page }) => {
  await page.click("#settingsBtn");
  expect(await page.evaluate(() => mode)).toBe("settings");
  await expect(page.locator("#fps")).toBeHidden();
  await page.click("#setFps");
  await expect(page.locator("#setFps")).toHaveAttribute("aria-checked", "true");
  await expect(page.locator("#fps")).toBeVisible();
  await expect(page.locator("#fps")).toContainText("FPS");
  await page.reload();
  await expect.poll(() => page.evaluate(() => typeof mode !== "undefined" && mode)).toBe("menu");
  await expect(page.locator("#fps")).toBeVisible();
});

test("the settings: picture quality and sound are kept", async ({ page }) => {
  await page.click("#settingsBtn");
  await page.click('#setQuality [data-q="low"]');
  expect(await page.evaluate(() => [SETTINGS.quality, sun.castShadow])).toEqual(["low", false]);
  await page.click('#setQuality [data-q="high"]');
  expect(await page.evaluate(() => [SETTINGS.quality, sun.castShadow])).toEqual(["high", true]);
  await page.click("#setSound");
  await expect(page.locator("#setSound")).toHaveAttribute("aria-checked", "false");
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("rallyt-settings")).sound)).toBe(false);
});

test("the settings work with only the keyboard, and Escape goes back", async ({ page }) => {
  await page.click("#settingsBtn");
  await expect(page.locator("#setSound")).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(page.locator("#setVolume")).toBeFocused();
  await page.keyboard.press("Escape");
  expect(await page.evaluate(() => mode)).toBe("menu");
  await expect(page.locator("#choose")).toBeVisible();
});

test("the controls screen shows the device you used last first", async ({ page }) => {
  await page.keyboard.press("ArrowRight");
  await page.click("#helpBtn");
  expect(await page.evaluate(() => mode)).toBe("help");
  await expect(page.locator("#helpBody section").first()).toHaveAttribute("data-dev-help", "keys");
  await expect(page.locator("#helpBody section")).toHaveCount(3);
  await page.click("#helpBack");
  expect(await page.evaluate(() => mode)).toBe("menu");
});

test("installing explains how when the browser does not offer it", async ({ page }) => {
  await page.click("#settingsBtn");
  await page.click("#installBtn");
  await expect(page.locator("#installInfo")).toBeVisible();
  expect((await page.locator("#installInfo").textContent()).length).toBeGreaterThan(20);
});

test("the arrow keys change a focused slider", async ({ page }) => {
  await page.click("#settingsBtn");
  await page.focus("#setVolume");
  const v0 = await page.evaluate(() => SETTINGS.volume);
  await page.keyboard.press("ArrowLeft");
  expect(await page.evaluate(() => SETTINGS.volume)).toBe(v0 - 10);
  await page.keyboard.press("ArrowRight");
  expect(await page.evaluate(() => SETTINGS.volume)).toBe(v0);
});
