// Little helpers to play the game in the tests.
const { expect } = require("@playwright/test");

/**
 * Start with a clean browser in the given language (English by default) at low picture quality, optionally with settings.
 * Collects page errors and console errors in page.errors, so every test can check there were none.
 * In the page, run(n, fn) plays n fixed steps of 1/60 s (calling fn(i) before each), so the tests never depend on
 * the computer's speed; set input.gas, input.steer and so on in fn. The animals that cross the road stay in the forest
 * unless wildlife is true.
 */
async function seed(page, { lang = "en", settings = null, wildlife = false, films = false } = {}) {
  // the intro and outro are made live in the game, as the tests expect, unless a test wants the recorded films (filmVideo())
  if (!films && !page.filmsOff) { page.filmsOff = true; await page.route("**/vendor/film/films.json", (r) => r.fulfill({ status: 200, contentType: "application/json", body: '{"fps":30,"films":{}}' })); }
  if (!page.errors) {
    page.errors = [];
    page.on("pageerror", (e) => page.errors.push(e.message));
    page.on("console", (m) => {
      if (m.type() !== "error" || /fonts\.(googleapis|gstatic)/.test(m.text())) return;
      if (/manifest\.webmanifest$|favicon\.ico$/.test(page.url()) || /favicon\.ico/.test((m.location() || {}).url || "")) return; // the light page seed() starts on
      page.errors.push(m.text());
    });
  }
  // the storage is set on a light page of the same site (the web app's manifest), so the game itself loads only once
  await page.goto("/manifest.webmanifest");
  await page.evaluate(([lang, settings]) => {
    localStorage.clear();
    localStorage.setItem("rallyt-lang", lang);
    localStorage.setItem("rallyt-car", "Lodjur"); // the car the tests drive (a new player starts in one of the first two of CARS, by chance)
    localStorage.setItem("rallyt-intro", "1"); // the intro was seen: the first Start races (tests/intro.spec.js plays it)
    // no opponents (tests/rivals.spec.js asks for them), and
    // low picture quality unless a test asks for another: CI draws in software, and shadows and grass on every frame
    // slowed the whole suite down several times over (tests about the quality set it themselves)
    localStorage.setItem("rallyt-settings", JSON.stringify(Object.assign({ quality: "low", rivalCount: 0 }, settings)));
  }, [lang, settings]);
  await page.goto("/?lang=" + lang);
  await inMenu(page);
  // the moose and reindeer that cross the road (crosser() in world.js) go by the clock, so a test would meet one
  // only now and then: they wait in the forest unless a test asks for them (wildlife)
  if (!wildlife) await page.evaluate(() => { wildCrossing = false; });
  // a quarter of the pixels, as the game itself does when it runs slowly: the tests look at the game, not at the picture
  if (!settings) await page.evaluate(() => setPace(0.5));
}

/** Wait until the game has started and shows the menu: the first drawing puts the shaders together, slow in software. */
async function inMenu(page) {
  await page.waitForFunction(() => typeof mode !== "undefined" && mode === "menu", null, { timeout: 80_000 });
}

/** Wait until the track you picked in the menu is built (a moment after you stop picking). */
async function trackBuilt(page) {
  await page.waitForFunction(() => worldReady(level) && !pickT, null, { timeout: 40_000 });
}

/** Start a race and play the countdown, so the car can drive. */
async function startAndGo(page) {
  await page.evaluate(() => { startRace(true); run(4 * 60); });
  expect(await page.evaluate(() => st.running)).toBe(true);
}

// Install with page.evaluate(): step the frame logic without drawing a burst of software WebGL frames.
function installFrameStepper(defaultDt = 1 / 60) {
  window.frames = (n, dt = defaultDt, beforeFrame) => {
    const draw = renderer.render;
    renderer.render = () => {};
    try { for (let i = 0; i < n; i++) { beforeFrame?.(); render(1, dt); } }
    finally { renderer.render = draw; }
  };
}

/** Go to a tab of the settings screen that is open: sound, race, picture or general. */
async function settingsTo(page, tab) { await page.click(`#settingsTabs [data-tab="${tab}"]`); }

/** No errors in the page or the console. */
function noErrors(page) { expect(page.errors, page.errors.join("\n")).toEqual([]); }

module.exports = { seed, inMenu, trackBuilt, startAndGo, installFrameStepper, settingsTo, noErrors };
