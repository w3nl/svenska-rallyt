// @ts-check
// Starting up (js/loading.js, startGame() in js/main.js), picking a track, the picture before a race, and the picture
// quality that suits the device.
const { test, expect } = require("@playwright/test");
const { seed, inMenu, trackBuilt, noErrors, settingsTo } = require("./helpers");

test("the picture of the two neighbours shows while the game starts, then the menu; the rest comes later, in quiet moments", async ({ page }) => {
  await seed(page);
  await page.evaluate(() => localStorage.setItem("rallyt-level", "dalarna"));
  const asked = []; page.on("request", (r) => asked.push(new URL(r.url()).pathname));
  await page.goto("/?lang=sv", { waitUntil: "commit" });
  await expect(page.locator("#loading")).toBeVisible();
  await expect(page.locator("#loadPic")).toHaveAttribute("src", "icons/scenes/feud.webp");
  await expect(page.locator("#loadTitle")).toHaveText("Svenska Rallyt");
  await inMenu(page);
  // it goes once the menu's first pictures are really drawn: without a graphics card that takes a busy computer half a minute
  await expect(page.locator("#loading")).toBeHidden({ timeout: 60_000 });
  expect(await page.evaluate(() => [level, T.key])).toEqual(["dalarna", "dalarna"]);
  // the picture comes before the big files, and the spectators only after the menu is there
  const at = (n) => asked.findIndex((u) => u.endsWith(n));
  expect(at("feud.webp")).toBeGreaterThanOrEqual(0);
  await expect.poll(() => at("people.bin")).toBeGreaterThan(at("feud.webp"));
  await expect.poll(() => at("roslagen.webp"), { timeout: 60_000 }).toBeGreaterThan(at("people.bin")); // the other tracks' pictures
  expect(at("asphalt.webp")).toBe(-1); // road grain is generated locally
  noErrors(page);
});

test("going through the tracks shows their pictures, and builds only the one you stop at", async ({ page }) => {
  await seed(page);
  const r = await page.evaluate(() => {
    window.built = []; const old = beginWorld; beginWorld = (k) => { window.built.push(k); old(k); };
    const out = []; for (let i = 0; i < 3; i++) { stepLevel(1); out.push([level, $("loadPic").getAttribute("src"), $("loading").className]); }
    return out;
  });
  expect(r.map((x) => x[0])).toEqual(["goteborg", "trollhattan", "bohuslan"]);
  expect(r[2]).toEqual(["bohuslan", "icons/scenes/bohuslan.webp", "scene"]);
  await expect(page.locator("#menu")).toBeVisible();
  await trackBuilt(page);
  expect(await page.evaluate(() => window.built)).toEqual(["bohuslan"]);
  await expect(page.locator("#loading")).toBeHidden();
  noErrors(page);
});

test("the buttons keep working while a track is built: another pick drops it, and the world is the same however it is built", async ({ page }) => {
  await seed(page);
  const r = await page.evaluate(async () => {
    const sum = () => obstacles.length + ":" + obstacles.reduce((a, o) => a + o.x * 3 + o.z, 0).toFixed(3) + ":" + groundY(120, 80).toFixed(4);
    requestAnimationFrame = () => 0; clearTimeout(pickT);
    buildWorld("goteborg"); const whole = sum();
    beginWorld("goteborg"); let pieces = 0; do { pieces++; seed = 5; } while (!workWorld(4)); const same = sum() === whole;
    // half a world, and then another pick: that one is built, with the car on its road
    level = "goteborg"; beginWorld("goteborg"); workWorld(1); const half = worldOk;
    const keys = Object.keys(LEVELS), next = keys[keys.indexOf("goteborg") + 1]; // whichever level comes after it
    stepLevel(1); const dropped = !BUILD && !worldOk; clearTimeout(pickT); pickT = 0;
    let n = 0; while (!worldReady(level) && n++ < 5000) layWorld();
    const shown = !$("loading").classList.contains("away"); // the photo is still there
    while (layWorld() && n++ < 9000) await new Promise((done) => setTimeout(done, 5)); // the graphics card answers between tasks
    return { pieces, same, half, dropped, picked: level === next, built: T.key === next, shown, away: $("loading").classList.contains("away"), off: roadDist(st.x, st.z) < W };
  });
  expect(r.pieces).toBeGreaterThan(20);
  expect(r).toMatchObject({ same: true, half: false, dropped: true, picked: true, built: true, shown: true, away: true, off: true });
  // whatever reads the track half way gets a whole one first
  expect(await page.evaluate(() => { beginWorld("smaland"); level = "smaland"; workWorld(1); run(1); render(1, 1 / 60); return worldReady("smaland"); })).toBe(true);
  noErrors(page);
});

test("a picked track's photo stays until the graphics card has done its work, and the page keeps answering meanwhile", async ({ page }) => {
  await seed(page);
  const r = await page.evaluate(async () => {
    const wait = (ms) => new Promise((done) => setTimeout(done, ms));
    const until = async (f, ms = 60_000) => { const end = performance.now() + ms; while (!f() && performance.now() < end) await wait(50); return f(); };
    const f = gpuMark(), fence = !renderer.capabilities.isWebGL2 || !!f; gpuDrop({ f }); // WebGL 2 makes a real fence
    let busy = true; const real = gpuBusy; gpuBusy = (g) => busy || real(g); // the card is still at work
    stepLevel(1);
    await until(() => worldReady(level) && !!gpuFence); // warmed up: waiting for the card
    await wait(300);
    const held = !$("loading").classList.contains("away") && !!gpuFence, answers = mode === "menu", since = Math.round(performance.now() - covered);
    busy = false;
    const gone = await until(() => $("loading").classList.contains("away"));
    gpuBusy = real;
    return { fence, held, answers, gone, left: gpuFence, since };
  });
  expect(r).toMatchObject({ fence: true, held: true, answers: true, gone: true, left: null });
  noErrors(page);
});

test("Start right after picking a track: its picture and name, and then the race on that track", async ({ page }) => {
  await seed(page);
  // noted at the start itself: on a slow machine the countdown can be over before the test gets to look
  await page.evaluate(() => { const start = startRace; window.startRace = (...a) => { const v = start(...a); window.began = [T.key, st.running]; return v; }; });
  await page.evaluate(() => { stepLevel(1); $("go").click(); });
  await expect(page.locator("#loadTitle")).toHaveText("Göteborg");
  await page.waitForFunction(() => mode === "race", null, { timeout: 30_000 });
  expect(await page.evaluate(() => window.began)).toEqual(["goteborg", false]);
  await expect(page.locator("#loading")).toBeHidden();
  noErrors(page);
});

test("how far a race is shows before its track is built, and is what the track turns out to be", async ({ page }) => {
  await seed(page);
  const r = await page.evaluate(() => ["dalarna", "goteborg"].map((k) => {
    level = k; const early = lenLine(LEVELS[k]); buildWorld(k); return [early, lenLine(LEVELS[k])];
  }));
  for (const [early, late] of r) { expect(early).not.toBe(""); expect(early).toBe(late); }
});

test("a race that starts by itself (a room) never waits for the picture", async ({ page }) => {
  await seed(page);
  expect(await page.evaluate(() => { stepLevel(1); startRace(true); return [mode, T.key, $("loading").classList.contains("away")]; })).toEqual(["race", "goteborg", true]);
});

test("a car or track seen before builds no shader again and sends no shared picture again; the next car is built ahead, as far as memory allows", async ({ page }) => {
  await seed(page);
  const r = await page.evaluate(() => {
    const gl = renderer.getContext(), link = gl.linkProgram, up = gl.texImage2D; window.links = 0; window.ups = 0;
    gl.linkProgram = function () { window.links++; return link.apply(this, arguments); };
    gl.texImage2D = function (...a) { if (a.some((x) => x && x.width >= 512)) window.ups++; return up.apply(this, a); }; // the large ones
    const draw = () => { while (warmLeft()) warmUp(50); render(1, 1 / 60); };
    const tour = () => { setCar(nextCar(1)); draw(); setCar(nextCar(-1)); draw(); for (const d of [1, -1]) { stepLevel(d); ensureWorld(); draw(); } };
    tour(); const first = [window.links, window.ups]; window.links = window.ups = 0;
    tour(); tour();
    // the car you had is the car you get back, and the next one is ready before you pick it
    const mine = me; setCar(nextCar(1)); setCar(nextCar(-1)); const same = me === mine;
    // built a piece at a time: the next car takes many small steps, none of them a whole car (aheadStep() in main.js)
    carsAhead(); let pieces = 0; while (aheadJob && pieces < 500) { aheadStep(0); pieces++; }
    while (CHORES.includes(carsAhead) || aheadJob) { if (aheadJob) aheadDone(); else { CHORES.splice(CHORES.indexOf(carsAhead), 1); carsAhead(); } }
    const ahead = carsKept.has(carKey(tunedFor(nextCar(1)), extraljus())) && carsKept.has(carKey(tunedFor(nextCar(-1)), extraljus()));
    // and when the page's memory fills up, what is kept goes and nothing more is built ahead
    const had = carsKept.size;
    Object.defineProperty(performance, "memory", { configurable: true, get: () => ({ jsHeapSizeLimit: 100, usedJSHeapSize: 90 }) });
    keepCar(Object.assign(raceCar(CARS[0]), { kept: "x" })); carsAhead(); const full = carsKept.size;
    freeMemory(); const freed = carsKept.size + SPARES.length;
    delete performance.memory;
    return { first, links: window.links, ups: window.ups, kept: renderer.info.programs.every((p) => p.usedTimes > 0), same, ahead, had, full, freed, car: CARS[carI].name, level, pieces };
  });
  expect(r.first[0]).toBeGreaterThan(0);
  expect(r.pieces).toBeGreaterThan(8);
  expect(r).toMatchObject({ links: 0, kept: true, same: true, ahead: true, full: 0, freed: 0, car: "Lodjur", level: "smaland" });
  expect(r.had).toBeGreaterThanOrEqual(2);
  // a round sends some 5 large pictures again (what a track makes anew: its own signs and banners), not some 15
  expect(r.ups / 2).toBeLessThan(r.first[1] * 0.6);
  noErrors(page);
});

test("Start does not build the opponents' cars: they are picked and built ahead in the menu, and dropped when they no longer fit", async ({ page }) => {
  await seed(page, { settings: { rivalCount: 3 } });
  const r = await page.evaluate(() => {
    const ahead = () => { buildRivalsAhead(); while (CHORES.includes(buildRivalsAhead) || aheadJob) { if (aheadJob) aheadDone(); else { CHORES.splice(CHORES.indexOf(buildRivalsAhead), 1); buildRivalsAhead(); } } };
    ahead(); const built = rivalNext.foes.map((f) => f.mesh);
    // another car: others that fit it
    setCar(nextCar(1)); ahead(); const other = rivalNext.foes.every((f, k) => f.mesh && f.mesh !== built[k]) && built.every((m) => !m.group.parent);
    const meshes = rivalNext.foes.map((f) => f.mesh), names = rivalNext.foes.map((f) => f.name);
    let made = 0; const make = raceCar; raceCar = (...a) => { made++; return make(...a); };
    startRace(true); raceCar = make;
    const used = RIVALS.length === 3 && RIVALS.every((q, k) => q.mesh === meshes[k] && q.name === names[k]) && rivalNext === null;
    toMenu(); ahead(); const again = !!rivalNext && rivalNext.foes.every((f) => f.mesh);
    // a full memory keeps none
    Object.defineProperty(performance, "memory", { configurable: true, get: () => ({ jsHeapSizeLimit: 100, usedJSHeapSize: 90 }) });
    freeMemory(); const freed = rivalNext; dropRivalsAhead(); buildRivalsAhead(); const none = rivalNext;
    delete performance.memory;
    return { other, made, used, again, freed, none };
  });
  expect(r).toEqual({ other: true, made: 0, used: true, again: true, freed: null, none: null });
  noErrors(page);
});

test("every level has its picture, small enough to be there at once", async ({ page, request }) => {
  await seed(page);
  for (const k of await page.evaluate(() => Object.keys(LEVELS))) {
    const res = await request.get(`/icons/scenes/${k}.webp`);
    expect(res.ok(), k).toBe(true); expect((await res.body()).length, k).toBeLessThan(150_000);
    const big = await request.get(`/icons/scenes/big/${k}.webp`);
    expect(big.ok(), k).toBe(true); expect((await big.body()).length, k).toBeLessThan(900_000);
  }
});

test("a sharp picture on a big screen, the small one on a small screen or with data saving", async ({ page }) => {
  await seed(page);
  await page.setViewportSize({ width: 1600, height: 900 }); await page.reload(); await inMenu(page);
  const r = await page.evaluate(async () => {
    const im = new Image(); im.src = scenePic("oland"); await im.decode();
    const out = { src: im.getAttribute("src"), size: [im.naturalWidth, im.naturalHeight], film: shotPic({ pic: "home" }), feud: scenePic("feud") };
    Object.defineProperty(navigator, "connection", { configurable: true, value: { saveData: true } }); out.saving = bigPics();
    Object.defineProperty(navigator, "connection", { configurable: true, value: { effectiveType: "3g" } }); out.slow = bigPics();
    Object.defineProperty(navigator, "connection", { configurable: true, value: undefined }); out.big = bigPics();
    innerWidth = 1000; innerHeight = 500; out.small = bigPics(); return out;
  });
  expect(r).toEqual({ src: "icons/scenes/big/oland.webp", size: [2880, 1440], film: "icons/film/big/home.webp", feud: "icons/scenes/big/feud.webp", saving: false, slow: false, big: true, small: false });
});

test("an iPhone or iPad starts at medium, however few cores it owns up to; a small Android phone at low", async ({ page }) => {
  await seed(page);
  const r = await page.evaluate(() => {
    NO_GPU.test = () => false; const set = (o) => { for (const [k, v] of Object.entries(o)) Object.defineProperty(navigator, k, { configurable: true, value: v }); return guessQuality(); };
    window.matchMedia = (q) => ({ matches: /coarse/.test(q) });
    return [
      set({ userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X)", platform: "iPhone", maxTouchPoints: 5, hardwareConcurrency: 2, deviceMemory: undefined }),
      set({ userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)", platform: "MacIntel", maxTouchPoints: 5, hardwareConcurrency: 4 }), // an iPad says it is a Mac
      set({ userAgent: "Mozilla/5.0 (Linux; Android 14)", platform: "Linux armv8l", hardwareConcurrency: 4, deviceMemory: 4 }),
      set({ hardwareConcurrency: 8, deviceMemory: 8 })
    ];
  });
  expect(r).toEqual(["mid", "mid", "low", "mid"]);
});

test("the quality suits the device by itself, and a choice of your own stays", async ({ page }) => {
  await seed(page);
  expect(await page.evaluate(() => [SETTINGS.quality, SETTINGS.autoQuality])).toEqual(["low", false]); // kept from before
  await page.evaluate(() => localStorage.removeItem("rallyt-settings"));
  await page.reload(); await inMenu(page);
  expect(await page.evaluate(() => [SETTINGS.quality, SETTINGS.autoQuality])).toEqual(["low", true]); // no graphics card here
  await page.click("#settingsBtn");
  await settingsTo(page, "picture");
  await expect(page.locator('#setQuality [data-q="auto"]')).toHaveClass(/on/);
  await page.click('#setQuality [data-q="mid"]');
  await expect(page.locator('#setQuality [data-q="mid"]')).toHaveClass(/on/);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("rallyt-settings")))).toMatchObject({ quality: "mid", autoQuality: false });
  noErrors(page);
});

test("too slow: fewer pixels; when that does not help, all of them back and a lower automatic quality in the menu", async ({ page }) => {
  await seed(page);
  const r = await page.evaluate(() => {
    requestAnimationFrame = () => 0; mode = "race"; setPace(1); SETTINGS.quality = "mid"; SETTINGS.autoQuality = true;
    const at = (fps, secs) => { for (let i = 0; i < fps * secs + 1; i++) paceFps(1 / fps); return +paceScale.toFixed(2); }, out = {};
    out.fine = at(60, 4); out.less1 = [at(50, 2.1), thrift]; out.less2 = [at(50, 2.1), thrift]; // first less to draw, as sharp as it was
    out.slow = at(40, 2.1); out.helped = at(60, 2.1);
    setPace(1); out.all = thrift; at(20, 2.1); out.at20 = [paceScale, thrift]; at(20, 2.1); out.less = paceScale; at(20, 2.2); out.back = paceScale; out.lower = pace.lower;
    setPace(1); at(30, 2.1); at(30, 2.1); at(30, 2.1); out.capped = [paceScale, pace.lower];
    pace.lower = true; mode = "menu"; paceMenu(); out.quality = SETTINGS.quality;
    SETTINGS.smooth = false; mode = "race"; out.off = at(10, 5); return out;
  });
  expect(r).toMatchObject({ less1: [1, 1], less2: [1, 2], all: 0, at20: [1, 2] });
  expect(r.fine).toBe(1); expect(r.slow).toBe(0.85); expect(r.helped).toBe(0.85);
  expect(r.less).toBeCloseTo(0.7); expect(r.back).toBe(1); expect(r.lower).toBe(true);
  expect(r.capped).toEqual([1, false]); // a screen that shows 30 a second is no slow game
  expect(r.quality).toBe("low"); expect(r.off).toBe(1);
});

test("under load in a race: it tries again after a rest, and stutters count even when the average looks fine", async ({ page }) => {
  await seed(page);
  const r = await page.evaluate(() => {
    requestAnimationFrame = () => 0; mode = "race"; SETTINGS.quality = "mid"; SETTINGS.autoQuality = false; setPace(1);
    const at = (fps, secs) => { for (let i = 0; i < fps * secs + 1; i++) paceFps(1 / fps); return +paceScale.toFixed(2); }, out = {};
    // fewer pixels did not help: all of them back, and a rest; not for good, as it was
    at(40, 2.1); at(40, 2.1); at(40, 2.1); out.gaveUp = [at(40, 2.1), pace.rest > 0]; out.resting = at(20, PACE_REST - 1);
    out.again = at(20, 3); // the rest is over: it tries again
    out.longer = (at(20, 2.2), pace.restFor > PACE_REST * 2 - 0.01); // and rests longer the next time
    // sixty a second on average, but now and then a picture far too late: less to draw, and no sharper picture
    setPace(1); const lumpy = (secs) => { for (let i = 0; i < secs * 60; i++) paceFps(i % 30 === 29 ? 0.08 : 1 / 62); };
    lumpy(2.1); out.lumpy = [paceScale, thrift]; lumpy(20); out.still = [paceScale <= 1, thrift];
    setPace(1); at(60, 20); out.even = thrift; // an even sixty: nothing changes
    return out;
  });
  expect(r).toMatchObject({ gaveUp: [1, true], resting: 1, longer: true, lumpy: [1, 1], still: [true, 2], even: 0 });
  expect(r.again).toBeLessThan(1);
  noErrors(page);
});

test("time to spare: sharper step by step, back when a step costs pictures, remembered, and a higher automatic quality", async ({ page }) => {
  await seed(page);
  const r = await page.evaluate(() => {
    requestAnimationFrame = () => 0; mode = "race"; Object.defineProperty(window, "devicePixelRatio", { configurable: true, value: 2.75 });
    autoTop = "mid"; SETTINGS.quality = "low"; SETTINGS.autoQuality = true; const held = () => Object.assign(SETTINGS, { lowered: GAME_VERSION, loweredAt: Date.now() }); held(); setPace(1); // (it went down just now)
    const at = (fps, secs) => { for (let i = 0; i < fps * secs + 1; i++) paceFps(1 / fps); return +paceScale.toFixed(2); }, out = {};
    out.first = at(90, 4.1); out.top = at(90, 40); out.pixels = pixelRatio(); out.kept = JSON.parse(localStorage["rallyt-settings"]).sharp; out.again = sharpKept();
    out.hot = at(50, 2.1); out.cooled = at(90, 30); out.keptHot = SETTINGS.sharp.low; // too much after all: it does not go to and fro
    delete SETTINGS.sharp; setPace(1); at(90, 4.1); out.dear = at(70, 2.1); out.stays = at(90, 30); // a step that costs pictures
    SETTINGS.smooth = false; out.off = sharpKept(); SETTINGS.smooth = true;
    applyQuality = () => {}; delete SETTINGS.lowered; delete SETTINGS.sharp; setPace(1); /* on its way up: no sharper than medium is */ out.climb = at(90, 70); out.higher = pace.higher; mode = "menu"; paceMenu(); out.up = SETTINGS.quality;
    pace.lower = true; paceMenu(); out.down = SETTINGS.quality; mode = "race"; at(90, 70); mode = "menu"; paceMenu(); out.once = SETTINGS.quality; // not to and fro
    SETTINGS.lowered = GAME_VERSION - 1; mode = "race"; setPace(1); at(90, 70); mode = "menu"; paceMenu(); out.later = SETTINGS.quality;
    SETTINGS.quality = "low"; held(); SETTINGS.loweredAt -= LOWERED_FOR + 1; mode = "race"; setPace(1); at(90, 70); mode = "menu"; paceMenu(); out.nextDay = SETTINGS.quality;
    Object.defineProperty(window, "devicePixelRatio", { configurable: true, value: 1 }); SETTINGS.quality = "low"; mode = "race"; setPace(1); out.plain = at(60, 40); return out;
  });
  expect(r).toMatchObject({ first: 1.25, top: 2, pixels: 2, kept: { low: 2 }, again: 2, hot: 1.7, cooled: 1.7, keptHot: 1.7, dear: 1, stays: 1, off: 1, climb: 1.5, higher: true, up: "mid", down: "low", once: "low", later: "mid", nextDay: "mid", plain: 1 });
});

test("the settings name the graphics card, say how smooth the last race was and what to do when the browser does not use it", async ({ page }) => {
  await seed(page);
  const r = await page.evaluate(() => {
    const gl = renderer.getContext(), real = gl.getParameter.bind(gl), out = {}; let name = "";
    gl.getParameter = (k) => (k === 0x9246 || k === gl.RENDERER ? name : real(k));
    const line = (n) => { name = n; const d = document.createElement("div"); d.innerHTML = gpuLine(); return [...d.children].map((p) => p.textContent); };
    out.none = line("ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)");
    out.intel = gpuName(line("ANGLE (Intel, Mesa Intel(R) Iris(R) Xe Graphics (RPL-P), OpenGL 4.6 (Core Profile) Mesa 25.2)")); out.hint = line(name).length;
    line("ANGLE (NVIDIA Corporation, NVIDIA GeForce RTX 4060 Laptop GPU/PCIe/SSE2, OpenGL 4.5.0)"); out.nvidia = gpuName(); out.fast = line(name).length;
    out.odd = line("<img src=x onerror=alert(1)>")[0];
    mode = "race"; for (let i = 0; i < 600; i++) paceFps(1 / 48); mode = "menu"; out.fps = line("Apple GPU")[0]; delete gl.getParameter; return out;
  });
  expect(r).toMatchObject({ intel: "Intel Iris Xe Graphics (RPL-P)", hint: 2, nvidia: "NVIDIA GeForce RTX 4060 Laptop GPU/PCIe/SSE2", fast: 1 });
  expect(r.none).toHaveLength(2); expect(r.odd).toContain("<img"); expect(r.fps).toMatch(/Apple GPU\D+48 /);
  await page.click("#settingsBtn"); await settingsTo(page, "picture"); await expect(page.locator("#gpuLine")).not.toBeEmpty(); await expect(page.locator("#gpuHint")).toBeVisible(); // (no graphics card here)
  noErrors(page);
});
