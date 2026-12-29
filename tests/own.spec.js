// Your own tracks and cars from a file (js/own.js): the instructions for an AI and their examples, what is refused, the
// screen, sending on, starting again, and that they stay out of rooms and out of the game's own lists.
const { test, expect } = require("@playwright/test");
const fs = require("fs"), path = require("path");
const { seed, inMenu, trackBuilt, startAndGo, noErrors } = require("./helpers");
const { load } = require("../tools/own.js");

const GUIDE = fs.readFileSync(path.join(__dirname, "..", "js", "own-files.md"), "utf8");
const EX = [...GUIDE.matchAll(/```json\n([\s\S]*?)```/g)].map((m) => JSON.parse(m[1])), [LAP, STAGE, MOUSE, BOX] = EX;
const copy = (o, f) => { const c = JSON.parse(JSON.stringify(o)); f(c); return c; };
const file = (o, name = "x.rallyt.json") => ({ name, mimeType: "application/json", buffer: Buffer.from(JSON.stringify(o)) });

test("the examples in the instructions are right, and every word the game knows is in them", () => {
  const { ownRead, CARS } = load();
  expect(EX.length).toBe(4);
  for (const e of EX) expect(ownRead(JSON.stringify(e)).errors, e.id).toBeUndefined();
  const src = fs.readFileSync(path.join(__dirname, "..", "js", "own.js"), "utf8");
  for (const c of CARS) expect(GUIDE).toContain(`${c.name} (${c.year}, ${c.kmh})`);
  const part = (a, b) => src.slice(src.indexOf(a), src.indexOf(b));
  const fields = [...part("const OWN_LEVEL", "const ownPoints").matchAll(/(?:^  |, )(\w+): own/gm)].map((m) => m[1]);
  expect(fields.length).toBeGreaterThan(70);
  for (const k of fields) expect(GUIDE.includes("`" + k + "`") || GUIDE.includes('"' + k + '"') || GUIDE.includes("`" + k + "`:"), k).toBe(true);
  for (const m of part("const OWN_SHAPE", "const OWN_FILE").matchAll(/"(\w+)"/g)) expect(GUIDE, m[1]).toMatch(new RegExp("[`\"]" + m[1] + "[`\"]"));
});

test("the game's own tracks pass the same measuring", () => {
  const { ownRoad, LEVELS } = load();
  for (const k in LEVELS) if (k !== "haparanda") expect(ownRoad(LEVELS[k]).map(String), k).toEqual([]); // (its ice road goes over islands)
});

test("a wrong file is refused, with words that say what to change", () => {
  const { ownRead } = load(), errs = (o) => (ownRead(typeof o === "string" ? o : JSON.stringify(o)).errors || []).join("\n");
  expect(errs("hello")).toContain("no JSON");
  expect(errs('{ "format": ')).toContain("no JSON");
  expect(errs('{ "format": }')).toContain("no valid JSON");
  expect(errs({ ...LAP, v: 9 })).toContain("format 9");
  expect(errs({ ...LAP, car: MOUSE.car })).toContain("one level or one car");
  expect(errs({ format: "svenska-rallyt", v: 1, kind: "level", id: "x" })).toContain("level: is missing");
  const lap = (f) => errs(copy(LAP, (c) => f(c.level))), car = (f, o = MOUSE) => errs(copy(o, (c) => f(c.car)));
  expect(lap((l) => (l.name = "<img src=x>"))).toContain("level.name");
  expect(lap((l) => (l.name = "constructor"))).toContain("level.name");
  expect(lap((l) => (l.harbour = {}))).toContain("level.harbour: is not a field");
  expect(lap((l) => (l.sky = 123))).toContain("level.sky: must be a colour");
  expect(lap((l) => delete l.route)).toContain("level.route: is missing");
  expect(lap((l) => (l.route[3][2] = 300))).toContain("do not fit on the straight");
  expect(lap((l) => l.route.splice(6, 1, [-90, -430, 20]))).toMatch(/itself|do not fit/);
  expect(lap((l) => (l.rise[2] = [0.13, 60]))).toContain("at most 14%");
  expect(lap((l) => (l.jumps = [0.5]))).toContain("the road bends there");
  expect(lap((l) => (l.tunnels = [[0.9, 0.99]]))).toContain("150 m or more from the start");
  expect(lap((l) => (l.lake = { from: 0.4, to: 0.7, w: 200, col: "#336699" }))).toContain("must be flat");
  expect(lap((l) => (l.torches = [[0.1, 0.2]]))).toContain("only with season vinter");
  expect(lap((l) => (l.beach = true))).toContain("needs sea");
  expect(car((c) => (c.base = "Tesla"))).toContain("car.base: must be one of Igelkott");
  expect(car((c) => (c.name = "Lodjur"))).toContain("has this name");
  expect(car((c) => delete c.base)).toContain("either base");
  expect(car((c) => (c.kmh = 1e9))).toContain("car.kmh");
  expect(car((c) => delete c.gears, BOX)).toContain("car.gears: is missing");
  expect(car((c) => (c.shape.cab = c.shape.cab.reverse()), BOX)).toContain("car.shape.cab");
  // words round it, as from a chat, do no harm
  expect(ownRead("Here it is:\n```json\n" + JSON.stringify(LAP) + "\n```\nHave fun!").errors).toBeUndefined();
});

test.describe("in the game", () => {
  test.beforeEach(async ({ page }) => { await seed(page); });
  test.afterEach(async ({ page }) => { noErrors(page); });
  const add = (page, o) => page.evaluate((s) => ownImport(s), JSON.stringify(o));

  test("the lists of words are the game's", async ({ page }) => {
    const r = await page.evaluate(() => [[OWN_WILD, Object.keys(WILD)], [OWN_HOUSES, Object.keys(HOUSES)], [OWN_ENGINES, Object.keys(ENGINES)], [OWN_FARM, [...Object.keys(FARM), "sheep"]]].map((p) => p.map((l) => [...new Set(l)].sort())));
    for (const [own, game] of r) expect(own).toEqual(game);
  });

  test("open a track from a file, race on it, send it on, change it and remove it", async ({ page }) => {
    await page.click("#ownBtn");
    await expect(page.locator("#ownPanel")).toBeVisible();
    await page.setInputFiles("#ownInput", file(LAP));
    await expect(page.locator("#ownSay")).toContainText("Blåbärsrundan has been added", { timeout: 60000 });
    const key = await page.evaluate(() => level);
    expect(key).toMatch(/^own-blabarsrundan-\w+$/);
    // sent on: the same file comes out
    const [d] = await Promise.all([page.waitForEvent("download"), page.click("[data-share]")]);
    expect(d.suggestedFilename()).toBe("blabarsrundan.rallyt.json");
    expect(JSON.parse(fs.readFileSync(await d.path(), "utf8"))).toEqual(LAP);
    await page.click("[data-pick]");
    await expect(page.locator("#lName")).toHaveText("Blåbärsrundan");
    await expect(page.locator("#lDesc")).toContainText("📦 by Svenska Rallyt · A forest lap");
    await trackBuilt(page); await startAndGo(page);
    const r = await page.evaluate(() => { // along the road for three seconds; the rivals come only from the game's cars
      const s0 = st.idx; run(180, () => { input.gas = 1; }); store.set(BEST + level, 99);
      return { on: st.idx > s0 + 5, key: T.key, dare: dareLink(), flat: S.every((s) => Number.isFinite(s.y)), high: Math.max(...S.map((s) => s.y)), bridges: S.filter((s, i) => bridgeK[i] && !bridgeK[i - 1]).length };
    });
    expect([r.on, r.key, r.dare, r.flat, r.bridges]).toEqual([true, key, "", true, 2]);
    expect(r.high).toBeGreaterThan(13); expect(r.high).toBeLessThan(17);
    // a new version with another road replaces it and starts with new times
    await page.evaluate(() => { toMenu(); openOwn(); });
    expect(await add(page, copy(LAP, (c) => { c.level.rise[2][1] = 8; }))).toBe(true);
    const n = await page.evaluate((k) => [ownFiles.length, k in LEVELS, level !== k, st.best, localStorage.getItem("rallyt-lap-" + k)], key);
    expect(n).toEqual([1, false, true, null, null]);
    await page.click("[data-gone]"); await page.click("[data-gone]");
    expect(await page.evaluate(() => [level, ownFiles.length, localStorage.getItem("rallyt-own"), Object.keys(LEVELS).some((k) => k.startsWith("own-"))])).toEqual(["smaland", 0, "[]", false]);
  });

  test("a stage over the ice, and the errors of a wrong file with everything as it was", async ({ page }) => {
    expect(await add(page, STAGE)).toBe(true);
    expect(await page.evaluate(() => [T.stage, [...iceK].some(Boolean), [...tunnelK].some(Boolean), T.winter, obstacles.length > 100])).toEqual([true, true, true, true, true]);
    await page.click("#ownBtn");
    // the file is right by itself, but the river runs along the road: only the game sees that
    await page.click("#ownPaste summary");
    await page.fill("#ownText", JSON.stringify(copy(LAP, (c) => { c.level.river = { a: 0, off: -340, w: 8, col: "#3f7fa6", bridge: "wood", bend: 0 }; })));
    await page.click("#ownAdd");
    await expect(page.locator(".ownBad pre")).toContainText("level.river", { timeout: 60000 });
    expect(await add(page, copy(LAP, (c) => { c.level.falls = { bridge: 2, up: 70, h: 15 }; }))).toBe(false);
    expect(await page.evaluate(() => ownSay.errors)).toEqual(["level.falls.bridge: the road has 2 bridges, counted from 0 along the road: at most 1"]);
    expect(await page.evaluate(() => [LEVELS[level].name, T.key === level, ownFiles.length, localStorage.getItem("rallyt-own-try")])).toEqual(["Isvägen", true, 1, null]);
  });

  test("cars from a file: drive them, start again, and one that breaks the start is left out", async ({ page }) => {
    const errors = await page.evaluate(async (files) => { const out = []; for (const f of files) { if (!(await ownImport(JSON.stringify(f)))) out.push(ownSay); } return out; }, [MOUSE, BOX]);
    expect(errors).toEqual([]);
    expect(await page.evaluate(() => [CARS.length - STOCK_CARS, C.name, C.awd])).toEqual([2, "Lämmel", true]);
    await startAndGo(page);
    expect(await page.evaluate(() => { run(600, () => { input.gas = 1; }); return st.vf > 15; })).toBe(true);
    const lists = await page.evaluate(() => ({ // never an opponent, nor parked at a cottage
      rivals: Array.from({ length: 30 }, () => pickRivals(7)).flat().some((r) => r.def.own), homes: homeKinds().some((d) => d.own)
    }));
    expect(lists).toEqual({ rivals: false, homes: false });
    await page.reload(); await inMenu(page);
    expect(await page.evaluate(() => [C.name, ownFiles.length])).toEqual(["Lämmel", 2]);
    await page.evaluate(() => localStorage.setItem("rallyt-own-try", "1"));
    await page.reload(); await inMenu(page);
    expect(await page.evaluate(() => [CARS[carI].own, ownFiles.length])).toEqual([undefined, 2]);
    // broken storage does no harm
    await page.evaluate(() => localStorage.setItem("rallyt-own", '[1, {"kind":"car","id":"old"}, null]'));
    await page.reload(); await inMenu(page);
    await page.click("#ownBtn");
    await expect(page.locator("#ownBody .part")).toContainText("Does not fit this version");
  });

  test("every car as a base, and every word for a body of its own", async ({ page }) => {
    const bad = await page.evaluate(([mouse, box]) => {
      const out = [], one = (f, what) => {
        const r = ownCheck(f); if (r.errors) return out.push(what + ": " + r.errors[0]);
        try { const car = raceCar(r.def); dentCar(car, [], null, true); car.group.traverse((o) => { const p = o.geometry && o.geometry.attributes.position; if (p && !Number.isFinite(p.array.reduce((a, b) => a + b, 0))) throw new Error("NaN"); }); disposeTree(car.group); }
        catch (e) { out.push(what + ": " + e.message); }
      };
      const words = OWN_EXTRA.filter((w) => w !== "roofbox");
      CARS.slice(0, STOCK_CARS).forEach((c, i) => one({ ...mouse, car: { ...mouse.car, base: c.name, extra: words.slice(i % 8, i % 8 + 8) } }, c.name));
      const W = { lamps: ["round", "rect", "wide"], grille: ["wide", "slats", "box", "oval", "slim", "modern", "chrome"], tail: ["round", "tall", "fin", "blocks", "band"], bumper: ["chrome", "big", "black"], rim: ["cap", "aero", "slots", "twist", "star", "deep", "mesh", "six", "ball", "seven", "blade", "turbine", "pair"], side: ["rub", "sweep"], round: [1], clad: [1], lift: [0.2], doors: [2] };
      for (const k in W) for (const v of W[k]) one({ ...box, car: { ...box.car, shape: { ...box.car.shape, [k]: v } } }, k + " " + v);
      return out;
    }, [MOUSE, BOX]);
    expect(bad).toEqual([]);
  });

  // the game's own tracks and cars as files (examples/, made by npm run examples), opened as a player would
  const dir = path.join(__dirname, "..", "examples"), read = (d) => fs.readdirSync(path.join(dir, d)).filter((f) => f.endsWith(".json")).map((f) => fs.readFileSync(path.join(dir, d, f), "utf8"));
  for (let part = 0; part < 3; part++) test(`every example track opens in the game (part ${part + 1} of 3)`, async ({ page }) => {
    test.setTimeout(240000);
    const mine = read("levels/").filter((_, i) => i % 3 === part), bad = [];
    for (const f of mine) if (!(await page.evaluate((s) => ownImport(s), f))) bad.push(await page.evaluate(() => ownSay.errors.join("; ")));
    expect(bad).toEqual([]);
    expect(await page.evaluate(() => ownFiles.length)).toBe(mine.length);
  });

  test("every example car is the game's car again", async ({ page }) => {
    const r = await page.evaluate((files) => files.map((s) => {
      const r = ownRead(s); if (r.errors) return r.errors.join("; ");
      const base = CARS.find((c) => c.name === r.file.car.base), { name, own, id, by, ...def } = r.def, { name: _, ...as } = base, sort = (o) => JSON.stringify(Object.entries(o).sort((a, b) => (a[0] < b[0] ? -1 : 1)));
      return sort(def) === sort(as) ? "" : `${base.name} differs`;
    }), read("cars/"));
    expect(r.length).toBeGreaterThan(20); expect(r.filter(Boolean)).toEqual([]);
  });

  test("not in a room: the menu goes back to the game's own, and others cannot name them", async ({ page }) => {
    expect(await add(page, STAGE)).toBe(true); expect(await add(page, MOUSE)).toBe(true);
    const own = await page.evaluate(() => level);
    await page.click("#togetherBtn");
    const r = await page.evaluate((own) => {
      const out = [level, !!CARS[carI].own, isLevel(own), pickLevels().includes(own)];
      setCar(-1); out.push(!!CARS[carI].own); stepLevel(-1); out.push(!!LEVELS[level].own);
      return out;
    }, own);
    expect(r).toEqual(["smaland", false, false, false, false, false]);
    await page.click("#mpBack");
    expect(await page.evaluate((own) => pickLevels().includes(own), own)).toBe(true);
  });

  test("the instructions for the AI are copied whole, in three languages all texts are there", async ({ page, context }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.click("#ownBtn"); await page.click("#ownGuide");
    await expect(page.locator("#ownGuide")).toHaveText("Copied ✓");
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(GUIDE);
    for (const [l, s, join] of [["nl", "Bestand openen", "Zo doe je mee"], ["sv", "Öppna en fil", "Så är du med"]]) {
      await page.evaluate((l) => setLang(l), l); await expect(page.locator("#ownOpen")).toContainText(s); await expect(page.locator("#ownJoin")).toHaveText(join);
    }
    // free software: how to join in is a page of the repository, linked here and in the settings
    const file = (await page.getAttribute("#ownJoin", "href")).split("/blob/main/")[1];
    expect(fs.existsSync(path.join(__dirname, "..", file))).toBe(true);
    await page.keyboard.press("Escape");
    await expect(page.locator("#choose")).toBeVisible();
    await page.click("#settingsBtn"); await expect(page.locator("#joinIn")).toHaveAttribute("href", new RegExp(file + "$"));
  });
});
