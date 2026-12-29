// The intro (js/intro.js): a short film in the game's own world, played the first time Start is pressed on your
// own and again with 🎬 Intro; any key, tap or button skips it; it never leaves anything behind.
const { test, expect } = require("@playwright/test");
const { seed, installFrameStepper, noErrors } = require("./helpers");

// seed() marks the intro as seen; these tests take that away again
async function fresh(page, lang = "en") {
  await seed(page, { lang });
  await page.evaluate(() => localStorage.removeItem("rallyt-intro"));
}

test.afterEach(async ({ page }) => noErrors(page));

test("the first Start plays the intro, a key skips it and the race starts", async ({ page }) => {
  await fresh(page);
  await page.click("#go");
  expect(await page.evaluate(() => [mode, INTRO.i, document.getElementById("intro").hidden, document.body.classList.contains("inintro")]))
    .toEqual(["intro", 0, false, true]);
  await expect(page.locator("#menu")).toBeHidden();
  await expect(page.locator("#hud")).toBeHidden();
  // the press that started it does not skip it; a later one does
  expect(await page.evaluate(() => { INTRO.at = performance.now(); uiAction("ok", "pad"); return mode; })).toBe("intro");
  const after = await page.evaluate(() => {
    run(30); INTRO.at -= 1000;
    window.dispatchEvent(new KeyboardEvent("keydown", { code: "Escape" }));
    return [!!INTRO, localStorage.getItem("rallyt-intro")];
  });
  expect(after).toEqual([false, "1"]);
  await page.waitForFunction(() => mode === "race" && countdown > 0, null, { timeout: 40_000 }); // your own track first, under its photo
  await expect(page.locator("#intro")).toBeHidden();
  // seen once: the next Start races straight away
  await page.evaluate(() => { toMenu(); document.getElementById("go").click(); });
  await page.waitForFunction(() => mode === "race"); // after the loading screen
});

test("the intro plays all its shots by itself and gives back the track and car you had", async ({ page }) => {
  test.setTimeout(150000); // it builds a level for every shot, the big stages too, and CI draws in software
  await seed(page);
  await page.evaluate(() => { setLevel("jamtland", true); setCar(CARS.findIndex((c) => c.name === "Örn")); });
  await page.evaluate(installFrameStepper);
  await page.click("#introBtn");
  const seen = await page.evaluate(() => {
    const shots = [], views = [];
    for (let n = 0; n < INTRO_LEN + 5 && mode === "intro"; n++) {
      if (!shots.includes(INTRO.i)) shots.push(INTRO.i);
      run(1);
      if (n % 40 === 0 && mode === "intro") {
        frames(1);
        // the cars are on the road (or beside it in their lane), the camera is not under the ground
        const c = INTRO.cars[0].mesh.group.position, i = nearest(c.x, c.z, 0, M / 2), s = S[i];
        views.push({ off: Math.hypot(c.x - s.x, c.z - s.z), cam: camera.position.y - groundY(camera.position.x, camera.position.z), lv: T.key });
      }
    }
    render(1, 1 / 60);
    return { shots, views, mode, level, car: CARS[carI].name, hidden: document.getElementById("intro").hidden, vis: me.group.visible };
  });
  const film = await page.evaluate(() => INTRO_SHOTS.map((x) => x.lv));
  expect(seen.shots).toEqual(film.map((_, i) => i));
  expect(seen.mode).toBe("menu"); // the 🎬 button goes back to the menu, not into a race
  expect([seen.level, seen.car, seen.hidden, seen.vis]).toEqual(["jamtland", "Örn", true, true]);
  await page.waitForFunction(() => worldReady("jamtland"), null, { timeout: 40_000 }); // built under its photo, in the menu
  expect(new Set(seen.views.map((f) => f.lv)).size).toBe(new Set(film).size); // every level the film visits
  for (const f of seen.views) {
    expect(f.off).toBeLessThan(6);
    expect(f.cam).toBeGreaterThan(-0.5);
  }
  await expect(page.locator("#menu")).toBeVisible();
});

test("in Trollhättan and Göteborg drive only the cars of that town: in the intro, the videos and the loading pictures", async ({ page }) => {
  await seed(page);
  const { home, away, cars, shots } = await page.evaluate(() => ({ home: HOME_CARS, away: AWAY_CARS, cars: CARS.map((c) => c.name), shots: INTRO_SHOTS }));
  expect(Object.values(home).flat().concat(away).sort()).toEqual([...cars].sort()); // every car has its town, once, or comes from elsewhere
  const read = (f) => require("fs").readFileSync(require("path").join(__dirname, "..", "tools", f), "utf8").split("\n");
  const lines = [...shots.map((s) => JSON.stringify(s)), ...read("promo-video.js"), ...read("scenes.js")];
  for (const town of Object.keys(home)) {
    const here = lines.filter((l) => new RegExp(`"${town}"|^\\s*${town}: \\{`).test(l) && /cars?"?: ?["[]/.test(l));
    expect(here.length, town).toBeGreaterThanOrEqual(3);
    for (const l of here) for (const c of cars) if (l.includes(`"${c}"`)) expect(home[town], l).toContain(c);
  }
});

test("between two levels their photo is there while the next one is built, never a black picture", async ({ page }) => {
  await seed(page);
  const r = await page.evaluate(() => {
    requestAnimationFrame = () => 0;
    const at = () => ({ pic: $("introPic").getAttribute("src"), k: +$("introPic").style.opacity, black: +$("introFade").style.opacity, cap: +$("introCap").style.opacity });
    openIntro(null); introShot(2); introReady(); const out = {}; // the last shot in Småland
    run(120); render(1, 1 / 60); out.film = at();
    run(INTRO.plan.steps - INTRO.n - 1); render(1, 1 / 60); out.end = at();
    run(1); out.wait = [INTRO.i, !!INTRO.plan, at()];
    let n = 0; const from = performance.now();
    while (introLoads() && performance.now() - from < 20000) n++;
    out.pieces = n; out.lv = T.key; out.loaded = at();
    run(1); render(1, 1 / 60); out.start = at();
    INTRO.at -= 1000; skipIntro(); out.mode = [mode, !!INTRO];
    return out;
  });
  const pic = "icons/film/goteborg.webp";
  expect(r.film).toMatchObject({ pic, k: 0, black: 0, cap: 1 });
  expect(r.end.pic).toBe(pic); expect(r.end.k).toBeGreaterThan(0.9); expect(r.end.black).toBe(0);
  expect(r.wait).toMatchObject([3, false, { pic, k: 1 }]);
  expect(r.pieces).toBeGreaterThan(10); expect(r.lv).toBe("goteborg");
  expect(r.loaded).toMatchObject({ pic, k: 1, black: 0, cap: 1 });
  expect(r.start.k).toBeGreaterThan(0.9); expect(r.start.black).toBe(0);
  expect(r.mode).toEqual(["menu", false]);
});

test("the film runs smoothly: the camera glides, and no level, car or whole plan is made while it runs", async ({ page }) => {
  test.setTimeout(240_000); // it builds three levels
  await seed(page);
  const r = await page.evaluate(() => {
    requestAnimationFrame = () => 0; const out = { jolt: [], made: 0 };
    openIntro(null); introShot(2);
    // the game's own loop at 25 pictures a second, so that several steps go in one: the next level is not built in one go
    const build = workWorld, car = makeCar; let ts = performance.now() + 100, whole = 0, film = false;
    workWorld = (ms) => { if (ms > 1000) whole++; return build(ms); };
    makeCar = (...a) => { if (film) out.made++; return car(...a); };
    const until = (ok) => { const from = performance.now(); while (!ok() && performance.now() - from < 60000) { film = !introWaits(); last = ts; tick(ts += 40); } };
    until(() => INTRO.i === 3 && !introWaits()); out.whole = whole; out.lv = [T.key, INTRO.i];
    const cut = () => { until(() => !introWaits()); INTRO.n = INTRO.plan.steps - 2; };
    introClear(); introShot(7); cut(); until(() => INTRO.i === 8); out.cut = [introWaits(), INTRO.cars.map((c) => c.def.name).join(), Object.values(INTRO.pool).filter((c) => c.mesh.group.visible).length];
    workWorld = build; makeCar = car;
    // how much the camera's speed changes from one picture to the next, in metres (it was 0.2 when it went from sample to sample)
    for (const i of [3, 4]) { introClear(); introShot(i); introReady(); const c = INTRO.plan.cam; let m = 0; for (let q = 4; q < c.length; q++) m = Math.max(m, Math.hypot(...["x", "y", "z"].map((k) => c[q][k] - 2 * c[q - 1][k] + c[q - 2][k]))); out.jolt.push(m); }
    INTRO.at -= 1000; skipIntro(); return out;
  });
  expect(r).toMatchObject({ whole: 0, made: 0, lv: ["goteborg", 3], cut: [false, "Grönfink", 0] });
  for (const m of r.jolt) expect(m).toBeLessThan(0.08);
});

test("before every shot on a new level, in the intro and the outro, stands a photo of that very shot", async ({ page }) => {
  await seed(page);
  const made = JSON.parse(require("fs").readFileSync(require("path").join(__dirname, "..", "icons", "film", "shots.json"), "utf8"));
  const r = await page.evaluate(async () => {
    const last = { goteborg: DUEL.goteborg.cars.at(-1), trollhattan: DUEL.trollhattan.cars.at(-1) }, pics = {}, without = [], size = {};
    for (const film of [INTRO_SHOTS, outroShots("goteborg", "goteborg", last), outroShots("trollhattan", "trollhattan", last)])
      film.forEach((s, i) => { if (s.pic) pics[s.pic] = JSON.parse(JSON.stringify(s)); if (!s.pic !== !!(i && film[i - 1].lv === s.lv)) without.push(s.cap); });
    for (const p in pics) { const im = new Image(); im.src = shotPic(pics[p]); await im.decode(); size[p] = im.naturalWidth / im.naturalHeight; }
    // the zoom is right from the first picture on, whatever the shot before it had
    openIntro(null, [INTRO_SHOTS[2]]); introReady(); camera.fov = 70; render(0, 0); const fov = [camera.fov, INTRO.plan.cam[0].fov];
    endIntro(); return { pics, without, size, fov };
  });
  expect(r.without).toEqual([]);
  // (made from other shots: run `npm run scenes -- film`, and look at the pictures)
  const same = (o) => Object.fromEntries(Object.entries(o).map(([k, s]) => { const c = { ...s }; delete c.cap; delete c.vars; return [k, c]; }));
  expect(same(made)).toEqual(same(r.pics));
  for (const k in r.size) expect(r.size[k]).toBeCloseTo(2.4, 2);
  expect(r.fov[0]).toBe(r.fov[1]);
});

test("the film tells of the two neighbours: at home, over coffee and with a tow rope, the camera on them and no car in the way", async ({ page }) => {
  test.setTimeout(120_000);
  await seed(page);
  const r = await page.evaluate(() => {
    requestAnimationFrame = () => 0;
    return INTRO_SHOTS.filter((s) => s.cam === "still").map((sh) => {
      openIntro(null, [sh]); introReady(); const f = life.feud, out = { lv: sh.lv, there: !!f, told: STR[sh.cap] && Object.keys(STR[sh.cap]).length, at: [] };
      for (const u of [0.1, 0.5, 0.9]) {
        while (INTRO.n < INTRO.plan.steps * u) run(1);
        render(1, 1 / 60); const v = new THREE.Vector3(f.x, groundY(f.x, f.z) + 1, f.z).project(camera);
        out.at.push(Math.abs(v.x) < 0.5 && Math.abs(v.y) < 0.8 && v.z < 1 && !obstacles.some((o) => o.kind === "tree" && Math.hypot(o.x - camera.position.x, o.z - camera.position.z) < 2) && !INTRO.cars.some((c) => c.mesh.group.visible));
      }
      INTRO.at -= 1000; skipIntro(); return out;
    });
  });
  expect(r.map((x) => x.lv)).toEqual(["smaland", "smaland", "osterlen", "arjeplog"]);
  for (const x of r) expect(x).toMatchObject({ there: true, told: 3, at: [true, true, true] });
});

test("a tap skips the intro; the skip button and captions speak the player's language", async ({ page }) => {
  await seed(page);
  await page.evaluate(installFrameStepper);
  const texts = await page.evaluate(() => {
    openIntro(null);
    return ["nl", "sv", "en"].map((lang) => {
      setLang(lang);
      introShot(0);
      run(60); frames(1);
      return { skip: $("introSkip").textContent, cap: $("introCap").textContent, opacity: +$("introCap").style.opacity };
    });
  });
  for (const [i, [skip, cap]] of [["Overslaan", "In Småland wonen twee buren"], ["Hoppa över", "I Småland bor två grannar"], ["Skip", "In Småland, two neighbours"]].entries()) {
    expect(texts[i].skip).toContain(skip);
    expect(texts[i].cap).toContain(cap);
    expect(texts[i].opacity).toBeGreaterThan(0.5);
  }
  await page.evaluate(() => (INTRO.at -= 1000));
  // a tap anywhere skips (also on the button: the press itself, before the click)
  const box = await page.locator("#introSkip").boundingBox();
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  expect(await page.evaluate(() => [mode, !!INTRO])).toEqual(["menu", false]);
});

test("with an older cached intro.js, Start just races", async ({ page }) => {
  await fresh(page);
  // without the intro's file (an older cached release) Start still works
  await page.evaluate(() => { window.wantIntro = undefined; });
  await page.evaluate(() => goRace());
  expect(await page.evaluate(() => mode)).toBe("race");
});

// The films recorded beforehand (npm run film): vendor/film/, played by filmVideo() instead of making them live
test("the recorded intro plays as a video, with the captions, title and narrator by its clock, and a skip ends it", async ({ page }) => {
  test.setTimeout(120_000);
  await seed(page, { films: true });
  await page.waitForFunction(() => filmBook && filmBook.films.intro);
  await page.keyboard.press("Shift"); // (sound may start after a key)
  await page.evaluate(() => openIntro(null));
  expect(await page.evaluate(() => [!!INTRO.video, introWaits(), !!document.getElementById("introVideo")])).toEqual([true, true, true]);
  await page.waitForFunction(() => INTRO && INTRO.playing && INTRO.video.currentTime > 1.2, null, { timeout: 60_000 });
  const first = await page.evaluate(() => ({ cap: $("introCap").textContent, want: t("story1"), plan: !!INTRO.plan, shots: INTRO.from.length, len: INTRO.video.duration, secs: INTRO_SHOTS.reduce((k, s) => k + s.secs, 0) }));
  expect(first.cap).toBe(first.want);
  expect(first.plan).toBe(false); // nothing built for it
  expect(first.shots).toBe(10);
  expect(Math.abs(first.len - first.secs)).toBeLessThan(0.5);
  await page.evaluate(() => { const v = INTRO.video; v.currentTime = INTRO.from[INTRO.from.length - 1] + 2.4; });
  await page.waitForFunction(() => INTRO && INTRO.i === INTRO.shots.length - 1 && +$("introTitle").style.opacity > 0.3, null, { timeout: 30_000 });
  expect(await page.evaluate(() => [$("introCap").textContent === t("story10"), $("introTitle").hidden])).toEqual([true, false]);
  await page.waitForTimeout(500);
  await page.evaluate(() => skipIntro());
  expect(await page.evaluate(() => [mode, !!INTRO, !!document.getElementById("introVideo")])).toEqual(["menu", false, false]);
});

test("a recorded film that does not fit its shots or does not come gives way to the film made live", async ({ page }) => {
  test.setTimeout(120_000);
  await page.route("**/vendor/film/outro-*", (r) => r.fulfill({ status: 404, body: "" }));
  await seed(page, { films: true });
  await page.waitForFunction(() => filmBook && filmBook.films.intro);
  const r = await page.evaluate(() => {
    const out = {}, last = { goteborg: DUEL.goteborg.cars.at(-1), trollhattan: DUEL.trollhattan.cars.at(-1) };
    const changed = INTRO_SHOTS.map((s) => Object.assign({}, s)); changed.film = "intro"; changed[2].secs += 0.5; // a shot that changed since
    openIntro(null, changed); out.changed = !INTRO.video; endIntro();
    openIntro(null, outroShots("goteborg", "trollhattan", last)); out.outro = [!!INTRO.video, INTRO.shots.film, !!filmBook.films["outro-goteborg"]];
    return out;
  });
  expect(r.changed).toBe(true);
  expect(r.outro).toEqual([true, "outro-goteborg", true]);
  // its video is not there (offline in a browser): the film is made live, from its first shot
  await page.waitForFunction(() => INTRO && !INTRO.video && INTRO.i === 0, null, { timeout: 30_000 });
  page.errors = page.errors.filter((e) => !/404/.test(e)); // (the video that did not come)
  await page.evaluate(() => endIntro());
});
