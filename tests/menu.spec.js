// The menu: cars, seasons, languages, the settings screen, the controls screen and installing.
const { test, expect } = require("@playwright/test");
const { seed, inMenu, startAndGo, installFrameStepper, noErrors, settingsTo } = require("./helpers");

test.beforeEach(async ({ page }) => { await seed(page); });
test.afterEach(async ({ page }) => { noErrors(page); });

test("← → choose a car and ↑ ↓ the level", async ({ page }) => {
  await page.evaluate(() => setCar(CARS.findIndex((c) => c.name === "Örn"))); // 1988: the next by year is from 1990
  await page.keyboard.press("ArrowRight");
  await expect(page.locator("#cName")).toHaveText("Varg");
  await expect(page.locator("#spec")).toHaveText("1990 · 220 km/h · 0-100 in 8.7 s · four-cylinder turbo · 5-speed · Trollhättan");
  await page.keyboard.press("ArrowLeft");
  await expect(page.locator("#cName")).toHaveText("Örn");
  await page.keyboard.press("ArrowDown");
  expect(await page.evaluate(() => level)).toBe("goteborg");
  await expect(page.locator("#lName")).toHaveText("Göteborg");
});

test("◀ ▶ go through the cars by the year they were built, oldest first, and round again", async ({ page }) => {
  const years = await page.evaluate(() => {
    const oldest = CARS.reduce((o, c, i) => (c.year < CARS[o].year ? i : o), 0); setCar(oldest);
    const out = []; for (let i = 0; i < CARS.length; i++) { out.push(CARS[carI].year); $("next").click(); }
    return { out, back: carI === oldest };
  });
  expect(years.out).toEqual([...years.out].sort((a, b) => a - b)); // every year in order
  expect(years.back).toBe(true); // after the newest the oldest again
});

// ◀ ▶ stay under your thumb: no text moves them, and none is cut off, however long it is in one of the languages
for (const [name, width, height] of [["a computer", 1280, 720], ["a phone held sideways", 667, 375]]) test(`the buttons stay in place through every track and car, with every text whole, on ${name}`, async ({ page }) => {
  await page.setViewportSize({ width, height });
  const r = await page.evaluate(() => {
    const at = {}, cut = [], put = (k, ids) => { (at[k] = at[k] || new Set()).add(ids.map((id) => Math.round($(id).getBoundingClientRect().top)).join()); };
    const whole = (who, ids) => { for (const id of ids) { const e = $(id); if (e.scrollHeight > e.clientHeight + 2 || e.scrollWidth > e.clientWidth + 1) cut.push(`${LANG} ${who} ${id}: ${e.textContent}`); } };
    const car = carI, lv = level;
    for (const l of Object.keys(LANGS)) {
      setLang(l);
      CARS.forEach((c, i) => { carI = i; carInfo(); put("car", ["prev", "next", "spec", "go"]); whole(c.name, ["cName", "cDesc", "spec"]); });
      for (const k of Object.keys(LEVELS)) { level = k; levelInfo(); put("level", ["lPrev", "lNext", "carPick", "go"]); whole(k, ["lDesc", "lLen", "lWind"]); }
    }
    carI = car; level = lv; carInfo(); levelInfo();
    return { car: [...at.car], level: [...at.level], cut };
  });
  expect(r.cut).toEqual([]);
  expect(r.car).toHaveLength(1); expect(r.level).toHaveLength(1);
});

test("the order tells the neighbours' story: from home in Småland to the far north, the two towns' cars by turns and ever newer", async ({ page }) => {
  await page.evaluate(() => localStorage.removeItem("rallyt-car")); await page.reload(); await inMenu(page);
  // a new player starts where the story does, in the oldest car of either town by chance, and keeps it: the game takes no side
  expect(await page.evaluate(() => [firstCar(0.49), firstCar(0.5)].map((i) => [CARS[i].name, townOf(CARS[i].name)]))).toEqual([["Igelkott", "goteborg"], ["Groda", "trollhattan"]]);
  const mine = await page.locator("#cName").textContent(); expect(["Igelkott", "Groda"]).toContain(mine); await page.reload(); await inMenu(page); await expect(page.locator("#cName")).toHaveText(mine);
  const r = await page.evaluate(() => {
    const by = (town) => CARS.filter((c) => townOf(c.name) === town), keys = Object.keys(LEVELS), at = keys.map((k) => (LEVELS[k].feud ? LEVELS[k].feud.slice(2) : (LEVELS[k].tale || []).slice(3))).filter((l) => l.length);
    const shown = (town) => at.map((l) => CARS.find((c) => l.includes(c.name) && townOf(c.name) === town).year), film = INTRO_SHOTS.flatMap((x) => (x.cam === "still" ? [] : [Math.max(...x.cars.map((n) => CARS.find((c) => c.name === n).year))]));
    return { tour: TOUR.length === keys.length && TOUR.every((k, i) => k === keys[i]), ends: [keys[0], keys[keys.length - 1]], turns: CARS.map((c) => townOf(c.name)), rising: [...Object.keys(FEUD_TOWNS).flatMap((t) => [by(t).map((c) => c.year), shown(t)]), film] };
  });
  expect(r.tour).toBe(true); expect(r.ends).toEqual(["smaland", "riksgransen"]);
  r.turns.slice(0, 24).forEach((t, i) => expect(t).toBe(i % 2 ? "trollhattan" : "goteborg"));
  for (const l of r.rising) expect(l).toEqual([...l].sort((a, b) => a - b));
});

test("every car builds: a shaped body, four wheels on the ground, and its description in three languages", async ({ page }) => {
  const cars = await page.evaluate(() => CARS.map((def) => {
    const c = makeCar(def); c.group.remove(c.group.getObjectByName("under")); // the shadow on the road is no part of the car
    const box = new THREE.Box3().setFromObject(c.group), size = box.getSize(new THREE.Vector3());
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

test("the two tall estates stand higher over their wheels, and the menu says they have four-wheel drive", async ({ page }) => {
  const r = await page.evaluate(() => ["Bäver", "Hermelin", "Säl"].map((n) => { const i = CARS.findIndex((c) => c.name === n), m = makeCar(CARS[i]); setCar(i); return { up: m.body.position.y, wheel: m.wheels[0].position.y === CARS[i].shape.r, spec: $("spec").textContent }; }));
  expect(r[0].up).toBeGreaterThan(0.04); expect(r[1].up).toBeGreaterThan(0.04); expect(r[2].up).toBe(0);
  expect(r.every((c) => c.wheel)).toBe(true);
  expect(r.map((c) => c.spec.includes("four-wheel drive"))).toEqual([true, true, false]);
});

for (const [lang, start, settings, spec] of [
  ["nl", "Start", "⚙ Instellingen", "1967 · 145 km/u · 0-100 in 14,5 s · V4 · 4-bak · Trollhättan"],
  ["en", "Start", "⚙ Settings", "1967 · 145 km/h · 0-100 in 14.5 s · V4 · 4-speed · Trollhättan"],
  ["sv", "Starta", "⚙ Inställningar", "1967 · 145 km/h · 0–100 på 14,5 s · V4 · 4-växlad · Trollhättan"]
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
  await settingsTo(page, "picture");
  await page.click("#setFps");
  await expect(page.locator("#setFps")).toHaveAttribute("aria-checked", "true");
  await expect(page.locator("#fps")).toBeVisible();
  await expect(page.locator("#fps")).toContainText("FPS");
  await page.reload();
  await inMenu(page);
  await expect(page.locator("#fps")).toBeVisible();
});

test("the settings say quietly who would like to support the game, with the links of .github/FUNDING.yml, in three languages", async ({ page }) => {
  const fs = require("fs"), path = require("path");
  const funding = fs.readFileSync(path.join(__dirname, "..", ".github", "FUNDING.yml"), "utf8");
  const sponsor = /^github:\s*\[(\w+)\]/m.exec(funding)[1], patreon = /^patreon:\s*(\w+)/m.exec(funding)[1];
  const pkg = require("../package.json").funding.map((f) => f.url);
  await page.click("#settingsBtn");
  await settingsTo(page, "general");
  const links = page.locator("#fundIt a");
  await expect(links).toHaveCount(2);
  const hrefs = await links.evaluateAll((as) => as.map((a) => [a.href, a.target, a.rel]));
  expect(hrefs.map((h) => h[0])).toEqual([`https://github.com/sponsors/${sponsor}`, `https://www.patreon.com/${patreon}`]);
  expect(hrefs.map((h) => h[0])).toEqual(pkg);
  for (const [, target, rel] of hrefs) { expect(target).toBe("_blank"); expect(rel).toBe("noopener"); }
  for (const [l, word] of [["nl", "steunen"], ["sv", "stödja"], ["en", "support"]]) {
    await page.click(`#setLangs [data-setlang="${l}"]`);
    await expect(page.locator("#fundIt")).toContainText(word);
  }
});

test("a computer without a motion sensor does not offer steering by moving", async ({ page }) => {
  await page.click("#settingsBtn");
  await expect(page.locator("#setTilt")).toHaveCount(0);
  await page.click("#settingsBack");
  await page.click("#helpBtn");
  await expect(page.locator("#setTilt")).toHaveCount(0);
  await expect(page.locator("#set-tiltRest")).toHaveCount(0);
});

test("the settings: picture quality and sound are kept", async ({ page }) => {
  await page.click("#settingsBtn");
  await settingsTo(page, "picture");
  await page.click('#setQuality [data-q="low"]');
  expect(await page.evaluate(() => [SETTINGS.quality, sun.castShadow])).toEqual(["low", false]);
  await page.click('#setQuality [data-q="high"]');
  expect(await page.evaluate(() => [SETTINGS.quality, sun.castShadow])).toEqual(["high", true]);
  await settingsTo(page, "sound");
  await page.click("#setSound");
  await expect(page.locator("#setSound")).toHaveAttribute("aria-checked", "false");
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("rallyt-settings")).sound)).toBe(false);
});

test("building a car twice gives the same car, and each extra is a whole word", async ({ page }) => {
  const r = await page.evaluate(() => {
    const size = (def) => { const c = makeCar(def), b = new THREE.Box3().setFromObject(c.group); return [b.max.y, c.group]; };
    const lamps = (def) => { let n = 0; makeCar(def).group.traverse((o) => { if (o.isMesh && o.geometry.type === "CylinderGeometry" && o.material.emissive && o.material.emissive.getHex() === 0xffe9a0) n++; }); return n; };
    const def = CARS.find((d) => d.name === "Grönfink"), before = JSON.stringify(def.shape);
    const a = size(def)[0], b = size(def)[0], c = size(def)[0];
    return { same: a === b && b === c, untouched: JSON.stringify(def.shape) === before,
      two: lamps(def), four: lamps(CARS.find((d) => d.name === "Falk")) };
  });
  expect(r).toEqual({ same: true, untouched: true, two: 2, four: 4 });
});

test("the chosen car is kept by its name; a number saved before the new cars still names the same car", async ({ page }) => {
  await page.evaluate(() => localStorage.setItem("rallyt-car", "6")); // Örn, in the old list of eight
  await page.reload();
  await inMenu(page);
  await expect(page.locator("#cName")).toHaveText("Örn");
  await page.keyboard.press("ArrowRight");
  expect(await page.evaluate(() => localStorage.getItem("rallyt-car"))).toBe(await page.evaluate(() => CARS[carI].name));
  await page.reload();
  await inMenu(page);
  expect(await page.evaluate(() => CARS[carI].name)).toBe(await page.evaluate(() => localStorage.getItem("rallyt-car")));
});

test("a new player starts with the camera behind the car and no wind in the HUD; a choice made before is kept", async ({ page }) => {
  await startAndGo(page);
  expect(await page.evaluate(() => { render(1, 1 / 60); return SETTINGS.camera; })).toBe("chase");
  await expect(page.locator("#wind")).toBeHidden();
  await seed(page, { settings: { quality: "low", camera: "high", wind: true } });
  await startAndGo(page);
  expect(await page.evaluate(() => { render(1, 1 / 60); return SETTINGS.camera; })).toBe("high");
  await expect(page.locator("#wind")).toBeVisible();
});

test("the camera: chosen in the settings, kept, and C switches it in a race", async ({ page }) => {
  await page.click("#settingsBtn");
  await settingsTo(page, "picture");
  await page.click('#setCamera [data-cam="low"]');
  await expect(page.locator('#setCamera [data-cam="low"]')).toHaveClass(/on/);
  await page.keyboard.press("Escape");
  await page.reload();
  await inMenu(page);
  // frames with a long step: the camera eases all the way
  await page.evaluate(installFrameStepper);
  const height = () => page.evaluate(() => { run(1); frames(8, 0.1); return camera.position.y - st.y; });
  await page.evaluate(() => { startRace(true); run(4 * 60); });
  expect(await page.evaluate(() => SETTINGS.camera)).toBe("low");
  const low = await height();
  await page.keyboard.press("KeyC");
  expect(await page.evaluate(() => SETTINGS.camera)).toBe("high");
  const high = await height();
  expect(low).toBeLessThan(4);
  expect(high).toBeGreaterThan(9);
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
  await settingsTo(page, "general");
  await page.click("#installBtn");
  await expect(page.locator("#installInfo")).toBeVisible();
  expect((await page.locator("#installInfo").textContent()).length).toBeGreaterThan(20);
});

test("the settings offer the web app and, where there is one, the app from a store", async ({ page }) => {
  const UA = {
    linux: "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36",
    firefox: "Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:140.0) Gecko/20100101 Firefox/140.0",
    android: "Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Mobile Safari/537.36",
    chromebook: "Mozilla/5.0 (X11; CrOS x86_64 14541.0.0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36",
    windows: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36",
    iphone: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1"
  };
  const where = await page.evaluate((ua) => {
    const o = {}; for (const k in ua) o[k] = (storeHere(ua[k]) || {}).key || null;
    o.here = (storeHere() || {}).key || null; return o;
  }, UA);
  expect(where).toMatchObject({ linux: "snap", firefox: "snap", android: "play", chromebook: "play", windows: null, iphone: null });
  await page.click("#settingsBtn");
  await settingsTo(page, "general");
  await expect(page.locator("#installBtn")).toBeVisible(); // the web app, always
  const btn = page.locator("#storeBtn");
  await expect(btn).toHaveCount(where.here ? 1 : 0);
  // build the row as it would be on each system, in each language
  for (const key of ["snap", "play"]) {
    await page.evaluate((k) => { // as it is on that system
      const keep = storeHere;
      storeHere = () => ({ key: k, url: k === "snap" ? SNAP_URL : PLAY_URL });
      refreshSettings(); storeHere = keep;
    }, key);
    await expect(page.locator("#storeBtn")).toHaveAttribute("data-store", key);
    await expect(page.locator("#storeBtn")).toHaveAttribute("href", key === "snap" ? "https://snapcraft.io/svenska-rallyt" : "https://play.google.com/store/apps/details?id=nl.w3nl.svenskarallyt");
    await expect(page.locator("#installBtn")).toContainText(/web ?app/i);
    await expect(page.locator("#webLine")).toBeVisible();
  }
  await page.evaluate(() => setLang("sv")); // the texts follow the language (built again for this system)
  await expect(page.locator("#installBtn")).toContainText(where.here ? "webbapp" : "app");
});

test("Windows and Apple get the web app with clear steps; where the browser offers none they show at once", async ({ page }) => {
  const UA = {
    iphone: ["Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1", true],
    iphoneChrome: ["Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/140.0 Mobile/15E148 Safari/604.1", true],
    ipad: ["Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15", true],
    macSafari: ["Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15", false],
    macChrome: ["Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36", false],
    winChrome: ["Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36", false],
    winEdge: ["Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36 Edg/140.0", false],
    winFirefox: ["Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:140.0) Gecko/20100101 Firefox/140.0", false]
  };
  const got = await page.evaluate((ua) => {
    const o = {};
    for (const k in ua) o[k] = [installHow(...ua[k]), installByHand(...ua[k]), (storeHere(ua[k][0]) || {}).key || null];
    return o;
  }, UA);
  expect(got).toEqual({
    iphone: ["installIos", true, null], iphoneChrome: ["installIosOther", true, null], ipad: ["installIos", true, null],
    macSafari: ["installMacSafari", true, null], macChrome: ["installDesktop", false, null],
    winChrome: ["installWindows", false, null], winEdge: ["installEdge", false, null], winFirefox: ["installFirefox", true, null]
  });
  // every one of those texts is there in three languages
  for (const lang of ["nl", "en", "sv"]) {
    const texts = await page.evaluate((l) => ["installIos", "installIosOther", "installMacSafari", "installDesktop", "installWindows", "installEdge", "installFirefox", "appWhy"].map((k) => STR[k][l]), lang);
    for (const s of texts) expect(s.length).toBeGreaterThan(20);
  }
  // as on an iPhone: the steps under the button at once, and why an app
  await page.evaluate(() => { installByHand = () => true; installHow = () => "installIos"; storeHere = () => null; });
  await page.click("#settingsBtn");
  await settingsTo(page, "general");
  await expect(page.locator("#installInfo")).toBeVisible();
  await expect(page.locator("#installInfo")).toContainText("Safari");
  await expect(page.locator("#webLine")).toBeVisible();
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

test("Race together is a menu of its own: host with a track, or join; in the room only the car changes", async ({ page }) => {
  await expect(page.locator("#mp")).toBeHidden();
  await expect(page.locator("#go")).toBeVisible();
  await page.locator("#togetherBtn").click();
  // before a room: name, Host a room with the track picker, Join; no car, no Start
  await expect(page.locator("#hostLevel #levels")).toBeVisible();
  for (const id of ["#carPick", "#go", "#setRow", "#togetherBtn"]) await expect(page.locator(id)).toBeHidden();
  await expect(page.locator("#newCode")).toBeVisible();
  await expect(page.locator("#join")).toBeVisible();
  const next = await page.evaluate(() => { const k = Object.keys(LEVELS); return k[(k.indexOf(level) + 1) % k.length]; });
  await page.keyboard.press("ArrowDown"); // ↓ still picks the track to host
  expect(await page.evaluate(() => level)).toBe(next);
  await page.keyboard.press("Escape");
  await expect(page.locator("#mp")).toBeHidden();
  await expect(page.locator("#choose > #levels")).toBeVisible();
  // in a room: the track to see (no arrows), your car, the room; Back and Race together are gone
  const r = await page.evaluate(() => {
    Object.assign(NET, { room: { leave() {} }, code: "ABCDE", selfId: "me", joinedAt: -1e9, peerAt: -1e9, host: true });
    NET.send = { hello() {}, start() {}, pos() {}, done() {} };
    onNetChange(); const before = level; stepLevel(1); setCar(carI + 1);
    return [level === before, $("choose").dataset.view];
  });
  expect(r).toEqual([true, "room"]);
  await expect(page.locator("#lNext")).toBeHidden();
  await expect(page.locator("#carPick")).toBeVisible();
  await expect(page.locator("#mpOn")).toBeVisible();
  await expect(page.locator("#mpBack")).toBeHidden();
  await expect(page.locator("#togetherBtn")).toBeHidden();
});

test("big spotlights on the bumper are a prize for finishing a race, then switched on and off for every car", async ({ page }) => {
  const lamps = () => page.evaluate(() => { let n = 0; me.group.traverse((o) => { if (o.name === "extraljus") n++; }); return n; });
  const looks = async () => { await page.locator("#garageBtn").click(); await page.locator('[data-tab="look"]').click(); };
  await expect(page.locator("#lampsBtn")).toBeHidden(); // the menu keeps to the race; the lamps are in the garage
  await looks();
  await expect(page.locator("#lampsBtn")).toHaveText("🔒 Spotlights on the bumper: finish a race to win them");
  await page.locator("#lampsBtn").click(); // locked: nothing happens
  expect(await lamps()).toBe(0);
  await page.evaluate(() => { startRace(true); run(240); st.laps = [70, 71, 72]; finish(); });
  await expect(page.locator("#result .prize")).toContainText("Prize");
  expect(await lamps()).toBe(1);
  expect(await page.evaluate(() => myHello().xl)).toBe(true); // the others in a room see them too
  await page.evaluate(() => toMenu()); await looks();
  await expect(page.locator("#lampsBtn")).toHaveText("💡 Spotlights on the bumper: on");
  await page.locator("#lampsBtn").click();
  await expect(page.locator("#lampsBtn")).toHaveText("💡 Spotlights on the bumper: off");
  expect(await lamps()).toBe(0);
  await page.locator("#lampsBtn").click();
  await page.evaluate(() => setCar(carI + 1)); // another car has them too
  expect(await lamps()).toBe(1);
  // a second race brings no new prize
  await page.evaluate(() => { startRace(true); run(240); st.laps = [70, 71, 72]; finish(); });
  await expect(page.locator("#result .prize")).toHaveCount(0);
  // another player's car with them, from their hello
  expect(await page.evaluate(() => { const p = { car: 0, name: "Ann", xl: true }; ghostMesh(p); let n = 0; p.mesh.group.traverse((o) => { if (o.name === "extraljus") n++; }); return n; })).toBe(1);
});

test("the FPS counter names the quality that automatic chose, and follows it; a quality of your own is not named", async ({ page }) => {
  await seed(page, { settings: { quality: "low", autoQuality: true, fps: true }, lang: "nl" }); await inMenu(page);
  const shown = (quality, autoQuality) => page.evaluate(([q, auto]) => { SETTINGS.quality = q; SETTINGS.autoQuality = auto; setLang("nl"); countFps(1); const s = $("fps").textContent; SETTINGS.quality = "low"; return s; }, [quality, autoQuality]);
  await expect(page.locator("#fps")).toBeVisible();
  expect(await shown("high", true)).toMatch(/^\d+ FPS · Hoog$/);
  expect(await shown("mid", true)).toMatch(/^\d+ FPS · Midden$/);
  expect(await shown("high", false)).toMatch(/^\d+ FPS$/);
});

test("the settings have four tabs with a few choices each: no scrolling on a big screen, and the tabs stay where they are", async ({ page }) => {
  await seed(page); await page.evaluate(() => openSettings("choose"));
  for (const [width, height, cols] of [[1920, 1000, 2], [915, 412, 1]]) {
    await page.setViewportSize({ width, height });
    await page.waitForFunction(([w, h]) => innerWidth === w && innerHeight === h, [width, height]);
    const tops = [];
    for (const [tab, id] of [["race", "setDiff"], ["picture", "setQuality"], ["general", "setLangs"], ["sound", "setSound"]]) {
      await settingsTo(page, tab); await expect(page.locator("#" + id)).toBeVisible();
      const r = await page.evaluate(() => {
        const box = $("settings"), kids = [...document.querySelectorAll(".setgroup:not([hidden]) > *")].filter((e) => e.offsetHeight), seen = box.getBoundingClientRect();
        return { tabs: document.querySelectorAll(".setgroup:not([hidden])").length, on: document.activeElement.dataset.tab, cols: new Set(kids.map((e) => Math.round(e.getBoundingClientRect().left))).size,
          cut: kids.filter((e) => e.getBoundingClientRect().right > seen.right || e.scrollWidth > e.clientWidth + 2).length, scrolls: box.scrollHeight > box.clientHeight + 1, top: $("settingsTabs").getBoundingClientRect().top };
      });
      expect(r, tab).toMatchObject({ tabs: 1, on: tab, cols, cut: 0 }); if (cols === 2) expect(r.scrolls, tab).toBe(false); tops.push(r.top);
    }
    expect(Math.max(...tops) - Math.min(...tops)).toBeLessThan(1);
  }
  await settingsTo(page, "picture"); await page.click("#settingsBack"); await page.click("#settingsBtn"); // the tab you were on is open again
  await expect(page.locator("#setQuality")).toBeVisible();
});
