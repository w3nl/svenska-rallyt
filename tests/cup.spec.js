// The championship (js/cup.js): stages in a row against the same opponents, points per place, damage that stays, the service.
const { test, expect } = require("@playwright/test");
const { seed, noErrors, inMenu } = require("./helpers");

test.afterEach(async ({ page }) => noErrors(page));

const open = (page) => page.evaluate(() => {
  // drive a stage at once: `ahead` opponents are in before you, the rest are still on the way
  window.stage = (ahead, hit) => {
    const run = cupRead().run, key = run.stages[run.done.length]; if (run.town) duelCar(run);
    level = key; ensureWorld(); cupNext = run; beginRace(key, ["me"], "");
    const start = JSON.stringify([st.dmg, RIVALS.map((r) => [r.name, r.def.name, r.edge])]);
    countdown = 0; st.running = true; run2(1);
    if (hit) { st.dmg.f = Math.min(1, st.dmg.f + hit); st.cupDents.push({ lx: 0, lz: 2, nx: 0, nz: -1, d: 0.3, zone: "f" }); }
    RIVALS.forEach((r, k) => { if (k < ahead) Object.assign(r, { done: true, place: k, total: 50 + k, laps: [50 + k] }); });
    st.laps = [100]; finish(); return JSON.parse(start);
  };
  window.run2 = (n) => run(n);
});

test("a few stages: the same opponents, points per place, damage that goes along and the service, the prize once", async ({ page }) => {
  test.setTimeout(240_000); // it builds five levels
  await seed(page);
  await page.locator("#cupBtn").click();
  await expect(page.locator("#cupPanel [data-cup]")).toHaveCount(6); // the neighbours' rally has a button for each of them
  await page.locator('[data-cup="winter"]').click();
  await expect(page.locator("#cupGo")).toHaveText("Stage 1: Stockholm");
  await open(page);

  const one = await page.evaluate(() => {
    const before = garage().points, s = stage(1, 0.4), line = $("resultBody").textContent, paid = st.points;
    return { s, line, dmg: paid.dmg, earned: garage().points - before, rivals: RIVALS.length, medal: $("resultTitle").textContent, stored: cupRead().run.done.length };
  });
  expect(one).toMatchObject({ rivals: 5, stored: 1, medal: "🥈 Place 2 of 6" });
  expect(one.s[0].f).toBe(0);
  expect(one.line).toContain("stage 1 of 5: +8 points");
  expect(one.dmg).toBeGreaterThan(0);

  await page.locator("#back").click();
  await expect(page.locator("#cupPanel .standings li")).toHaveCount(6);
  await expect(page.locator("#cupPanel .standings li.me")).toContainText("8 pts");
  await expect(page.locator("#cupGo")).toHaveText("Stage 2: Torsby");

  // the damage of the first stage is there at the start of the second, and costs no points a second time
  const two = await page.evaluate(() => { const s = stage(0); return { s, dmg: st.points.dmg, line: $("resultBody").textContent }; });
  expect(two.s[0].f).toBeCloseTo(0.4, 5);
  expect(two.s[1]).toEqual(one.s[1]);
  expect(two.dmg).toBe(0);
  expect(two.line).toContain("stage 2 of 5: +10 points");
  await page.locator("#back").click();

  // the service: not without points, else it repairs and is paid
  await page.evaluate(() => { changeGarage((g) => { g.points = 0; }); refreshCup(); });
  await expect(page.locator('[data-fix="front"]')).toBeDisabled();
  await page.evaluate(() => { changeGarage((g) => { g.points = 1000; }); refreshCup(); });
  await page.locator('[data-fix="front"]').click();
  await expect(page.locator("#cupPanel")).toContainText("Your car is in one piece.");
  expect(await page.evaluate(() => [garage().points, cupRead().run.dmg.f, cupRead().run.dents.length, st.dmg.f])).toEqual([880, 0, 0, 0]);

  // the last stage: the prize for the winner, once, also when the screen is opened again
  const three = await page.evaluate(() => { while (cupRead().run.done.length < 4) { stage(0); toMenu(); } stage(0); const p = garage().points; toMenu(); const q = garage().points; closeCup(); openCup(); return { won: q - p, again: garage().points - q, best: cupRead().best }; });
  expect(three).toEqual({ won: 1500, again: 0, best: { winter: 1 } });
  await expect(page.locator("#cupPanel")).toContainText("🥇 Place 1 of 6");
  await page.locator("#cupNew").click();
  await expect(page.locator("#cupPanel")).toContainText("Best place: 1");
});

test("the buttons drive it: a stage you leave does not count, the run is kept after a reload, giving up asks twice", async ({ page }) => {
  await seed(page, { settings: { difficulty: "hard" } });
  await page.evaluate(() => { SETTINGS.difficulty = "hard"; });
  await page.locator("#cupBtn").click();
  await page.locator('[data-cup="coast"]').click();
  await page.locator("#cupGo").click();
  await page.waitForFunction(() => mode === "race", null, { timeout: 90000 });
  expect(await page.evaluate(() => [level, RIVALS.length, st.cup.key])).toEqual(["goteborg", 5, "coast"]);
  // the difficulty stays the one it was begun with
  const how = await page.evaluate(() => { SETTINGS.difficulty = "easy"; const same = hardness() === DIFFICULTY.hard; pause(); openSettings("pauseCard"); const off = [...document.querySelectorAll("#setDiff button")].every((b) => b.disabled); closeSettings(); return [same, off]; });
  expect(how).toEqual([true, true]);
  await expect(page.locator("#quit")).toHaveText("Stop (this stage will not count)");
  await page.locator("#quit").click();
  await expect(page.locator("#cupGo")).toHaveText("Stage 1: Göteborg");
  expect(await page.evaluate(() => [mode, st.cup, RIVALS.length])).toEqual(["cup", null, 0]);

  await page.evaluate(() => { uiAction("back", "pad"); });
  await expect(page.locator("#choose")).toBeVisible();
  const foes = await page.evaluate(() => JSON.stringify(cupRead().run.foes));
  await page.reload(); await page.waitForFunction(() => mode === "menu", null, { timeout: 60000 });
  expect(await page.evaluate(() => JSON.stringify(cupRead().run.foes))).toBe(foes);
  // an ordinary race is no part of it
  expect(await page.evaluate(() => { SETTINGS.rivalCount = 0; beginRace(level, ["me"], ""); const r = [st.cup, RIVALS.length]; toMenu(); return r.concat(mode); })).toEqual([null, 0, "menu"]);

  await page.locator("#cupBtn").click();
  await page.locator("#cupStop").click();
  await expect(page.locator("#cupStop")).toHaveText("Are you sure? Press again");
  await page.locator("#cupStop").click();
  await expect(page.locator("#cupPanel [data-cup]")).toHaveCount(6);
});

test("broken storage starts without a run, full storage still lets you drive one, and every stage exists", async ({ page }) => {
  await seed(page);
  const r = await page.evaluate(() => {
    const out = {};
    cupBegin("winter"); const good = cupRead().run;
    const bad = [null, 5, { ...good, key: "constructor" }, { ...good, foes: [] }, { ...good, car: "x" }, { ...good, done: [["me"]] }, { ...good, diff: "toString" }, { ...good, key: "duel" }, { ...good, town: "goteborg" }, { ...good, stages: ["torsby"] }];
    out.bad = bad.map((run) => { localStorage.setItem("rallyt-garage", JSON.stringify({ points: 5, cars: {}, cup: { run, best: { winter: -1 } } })); const o = cupRead(); return [o.run, Object.keys(o.best).length]; });
    localStorage.setItem("rallyt-garage", "{oops"); out.oops = cupRead().run;
    const set = Storage.prototype.setItem; Storage.prototype.setItem = () => { throw new Error("full"); };
    cupBegin("mountain"); out.full = cupRead().run.key; Storage.prototype.setItem = set;
    saveGarage(); out.later = garageTodo.length === 0 && JSON.parse(localStorage["rallyt-garage"]).cup.run.key; // stored as soon as it can be
    out.stages = Object.values(CUPS).flatMap((c) => c.stages).filter((s) => !Object.prototype.hasOwnProperty.call(LEVELS, s));
    // a run of a release from before the stages went the way of the journey keeps its own order
    const { stages, ...before } = good; localStorage.setItem("rallyt-garage", JSON.stringify({ points: 5, cars: {}, cup: { run: before, best: {} } })); out.before = cupRead().run.stages.join();
    out.tour = Object.values(CUPS).every((c) => c.stages.every((s, i) => !i || TOUR.indexOf(c.stages[i - 1]) < TOUR.indexOf(s)));
    out.pts = CUP_PTS.length === CUP_FOES + 1;
    return out;
  });
  expect(r.bad.every((x) => x[0] === null && x[1] === 0)).toBe(true);
  expect(r).toMatchObject({ oops: null, full: "mountain", later: "mountain", stages: [], pts: true, before: "torsby,kiruna,arjeplog", tour: true });
});

test("the championship fits on a phone and speaks three languages", async ({ page }) => {
  await page.setViewportSize({ width: 740, height: 360 });
  for (const [lang, word] of [["nl", "Meedoen"], ["sv", "Delta"]]) {
    await seed(page, { lang });
    await page.locator("#cupBtn").click();
    await expect(page.locator('[data-cup="winter"]')).toHaveText(word);
    await page.locator('[data-cup="winter"]').click();
    expect(await page.evaluate(() => $("cupPanel").scrollWidth <= $("cupPanel").clientWidth)).toBe(true);
    await expect(page.locator("#cupBack")).toBeAttached();
    // the many stages of the neighbours' rally: the one that comes and its button are in view without scrolling down
    const seen = await page.evaluate(() => {
      cupChange(cupRead().run.id, (_, g) => { g.cup.run = null; }); cupBegin("duel", "goteborg"); cupChange(cupRead().run.id, (r) => { r.done = Array(8).fill(cupIds()); }); refreshCup();
      const p = $("cupPanel").getBoundingClientRect(), li = document.querySelector("#cupStages .on").getBoundingClientRect(), go = $("cupGo").getBoundingClientRect();
      return [li.left >= p.left && li.right <= p.right, go.bottom <= p.bottom, $("cupPanel").scrollWidth <= $("cupPanel").clientWidth];
    });
    expect(seen).toEqual([true, true, true]);
  }
});

test("the order of a stage is final when you finish, however soon you leave, and they drive on in the picture", async ({ page }) => {
  await seed(page);
  await page.locator("#cupBtn").click(); await page.locator('[data-cup="winter"]').click();
  await open(page);
  const r = await page.evaluate(() => {
    const at = performance.now(); stage(1); const ms = performance.now() - at;
    const rows = st.cupRows, order = cupRead().run.done[0].join(), driving = RIVALS.filter((x) => !x.done).length;
    run(5 * 60); showResult(); const later = cupRead().run.done[0].join();
    return { ms, all: rows.length === 6 && rows.every((x) => !x.driving && x.total > 0), sorted: rows.every((x, i) => !i || rows[i - 1].total <= x.total), me: rows.findIndex((x) => x.me),
      ids: order === rows.map((x) => (x.me ? "me" : x.id)).join(), driving, same: later === order, shown: document.querySelectorAll("#result .standings li.driving").length };
  });
  console.log("the rest driven to the finish in", Math.round(r.ms), "ms (with the world)");
  expect(r).toMatchObject({ all: true, sorted: true, me: 1, ids: true, driving: 4, same: true, shown: 0 });
});

test("another tab that finished the stage first keeps its result; the prize and a repair are stored with the points or not at all", async ({ page }) => {
  await seed(page);
  await page.locator("#cupBtn").click(); await page.locator('[data-cup="winter"]').click();
  await open(page);
  const r = await page.evaluate(() => {
    const out = {}, set = Storage.prototype.setItem, kept = () => JSON.parse(localStorage["rallyt-garage"]), id = cupRead().run.id;
    // the other tab wins this stage while you drive it
    const first = ["me", "rival4", "rival3", "rival2", "rival1", "rival0"], fin = finish;
    finish = () => { cupChange(id, (x) => { if (!x.done.length) x.done.push(first.slice()); }); fin(); };
    stage(3); showResult(); finish = fin;
    out.kept = cupRead().run.done.map((d) => d.join()).join("|") === first.join(); out.line = $("resultBody").textContent.includes("stage 1");
    toMenu();
    // full storage: neither the repair nor its price is stored; both are as soon as it can be
    cupChange(id, (x, g) => { x.dmg.f = 0.5; g.points = 400; });
    Storage.prototype.setItem = () => { throw new Error("full"); };
    cupRepair("front"); out.seen = [garage().points, cupRead().run.dmg.f]; out.old = [kept().points, kept().cup.run.dmg.f];
    Storage.prototype.setItem = set; saveGarage(); out.now = [kept().points, kept().cup.run.dmg.f];
    // a repair that waits to be stored does not repair the damage of a stage that another tab drove meanwhile
    cupChange(id, (x) => { x.dmg.f = 0.5; });
    Storage.prototype.setItem = () => { throw new Error("full"); }; cupRepair("front"); Storage.prototype.setItem = set;
    const other = kept(); other.cup.run.done.push(first); other.cup.run.dmg.f = 0.2; localStorage["rallyt-garage"] = JSON.stringify(other); saveGarage();
    out.late = [kept().points, kept().cup.run.dmg.f];
    // a tab of the release before writes the record without the championship
    const { points, cars } = kept(); localStorage["rallyt-garage"] = JSON.stringify({ points, cars });
    out.back = [cupRead().run.id === id, cupRead().run.done.length];
    // no older copy stands beside newer points at any moment, and it comes back when the points could not be stored
    const copy = localStorage["rallyt-cup"]; let during;
    Storage.prototype.setItem = function (k, v) { if (k === "rallyt-garage") { during = localStorage.getItem("rallyt-cup"); throw new Error("full"); } set.call(this, k, v); };
    earnPoints({ got: 0 }); changeGarage(() => {}); Storage.prototype.setItem = set; out.copy = [during, !!copy && localStorage["rallyt-cup"] === copy]; saveGarage();
    // the same for the prize
    cupChange(id, (x) => { while (x.done.length < x.stages.length) x.done.push(first.slice()); });
    Storage.prototype.setItem = () => { throw new Error("full"); };
    cupSettle(); out.unpaid = [kept().points, kept().cup.run.paid]; Storage.prototype.setItem = set; saveGarage(); cupSettle();
    out.paid = [kept().points, kept().cup.run.paid, kept().cup.best.winter];
    return out;
  });
  expect(r).toEqual({ kept: true, line: false, seen: [250, 0], old: [400, 0.5], now: [250, 0], late: [250, 0.2], back: [true, 2], copy: [null, true], unpaid: [250, false], paid: [1750, true, 1] });
});

test("the intro before the very first race still leads into the stage, and a page from before the championship still works", async ({ page }) => {
  await seed(page);
  await page.evaluate(() => { localStorage.removeItem("rallyt-intro"); });
  await page.locator("#cupBtn").click(); await page.locator('[data-cup="winter"]').click();
  await page.locator("#cupGo").click();
  await page.waitForFunction(() => mode === "intro", null, { timeout: 60000 });
  await page.waitForTimeout(600);
  await page.evaluate(() => skipIntro());
  await page.waitForFunction(() => mode === "race", null, { timeout: 90000 });
  expect(await page.evaluate(() => [st.cup && st.cup.key, level, RIVALS.length])).toEqual(["winter", "stockholm", 5]);
  expect(await page.evaluate(() => { toMenu(); closeCup(); $("cupPanel").remove(); showPanel("settings"); showPanel("choose"); return $("choose").hidden; })).toBe(false);
});

test("everyone gets a finish: a moose on the road does not hold up the end of a stage, nor does an opponent who never comes", async ({ page }) => {
  await seed(page);
  await page.locator("#cupBtn").click(); await page.locator('[data-cup="winter"]').click();
  await open(page);
  const r = await page.evaluate(() => {
    const out = {}, fin = finish, animals = life.animals, look = () => [st.cupRows.length, st.cupRows.every((x) => !x.driving && x.total >= 100), new Set(cupRead().run.done.at(-1)).size];
    finish = () => { // a herd right across the road, further on
      const i = 400, s = S[i]; life.animals = [-4, -2, 0, 2, 4].map((d) => ({ cross: true, roadS: S, roadI: i, o: { x: s.x + s.nx * d, z: s.z + s.nz * d } }));
      fin(); life.animals = animals; out.time = Math.max(...st.cupRows.map((x) => x.total));
    };
    stage(0); out.herd = look(); toMenu();
    const drive = stepRivals; finish = () => { stepRivals = () => {}; fin(); stepRivals = drive; };
    stage(0); out.stuck = look(); finish = fin; return out;
  });
  expect(r).toMatchObject({ herd: [6, true, 6], stuck: [6, true, 6] });
  expect(r.time).toBeLessThan(800);
});

test("the neighbours' rally: you pick a neighbour, both have a newer car on every stage, and at the end one of them is right", async ({ page }) => {
  test.setTimeout(240_000);
  await seed(page);
  const plan = await page.evaluate(() => Object.keys(DUEL).map((town) => {
    cupBegin("duel", town); const run = cupRead().run, out = { stages: run.stages.join(), foe: run.foes[0].name, names: new Set(run.foes.map((f) => f.name)).size, neighbours: run.foes.filter((f) => ["Rune", "Ove"].includes(f.name)).length, ok: true };
    let was = 0;
    run.stages.forEach((_, k) => {
      const r = { ...run, done: run.done.concat(Array(k).fill(cupIds())) }, mine = cupCar(r), foes = cupFoes(r), year = CARS.find((c) => c.name === mine).year;
      if (townOf(mine) !== town || townOf(foes[0].car) !== duelOther(town) || year <= was || new Set(foes.map((f) => f.car).concat(mine)).size !== 6 || !foes.every((f) => CARS.some((c) => c.name === f.car))) out.ok = false;
      was = year;
    });
    changeGarage((g) => { g.cup.run = null; });
    return out;
  }));
  expect(plan).toEqual([
    { stages: "smaland,goteborg,gotakanal,granna,osterlen,faro,stockholm,falun,hogakusten,arjeplog,haparanda,riksgransen", foe: "Ove", names: 5, neighbours: 1, ok: true },
    { stages: "smaland,trollhattan,gotakanal,granna,osterlen,faro,stockholm,falun,hogakusten,arjeplog,haparanda,riksgransen", foe: "Rune", names: 5, neighbours: 1, ok: true }
  ]);

  // every car of the two has a plate of its own, no longer than a personal one in Sweden
  const all = await page.evaluate(() => Object.keys(DUEL).map((town) => DUEL[town].cars.map((c) => duelPlate(town, c))));
  expect(all.map((l) => [l[0], l[9], l[11], new Set(l).size, l.every((p) => p.length === 7)])).toEqual([["RUNE001", "RUNE010", "RUNE012", 12, true], ["OVE 001", "OVE 010", "OVE 012", 12, true]]);
  const plates = () => page.evaluate(() => [me, RIVALS[0] && RIVALS[0].mesh, RIVALS[1] && RIVALS[1].mesh].map((c) => c && c.body.children.find((m) => m.name === "plate").material.map.name));
  await page.evaluate(() => setPlate("MIN BIL"));

  await page.locator("#cupBtn").click();
  await page.locator('[data-town="trollhattan"]').click();
  await expect(page.locator("#cupTale")).toContainText("Rune swears by Göteborg, you by Trollhättan");
  await expect(page.locator("#cupGo")).toHaveText("Stage 1: Småland");
  // the story's car stands behind the screen; your own is the one that stays stored
  expect(await page.evaluate(() => [C.name, localStorage["rallyt-car"]])).toEqual(["Groda", "Lodjur"]);
  await open(page);
  const one = await page.evaluate(() => { stage(0, 0.4); return [RIVALS[0].name, RIVALS[0].def.name, C.name, $("resultBody").textContent.includes("You kept Rune behind you!")]; });
  expect(one).toEqual(["Rune", "Igelkott", "Groda", true]); const on = await plates();
  expect(on.slice(0, 2)).toEqual(["OVE 001", "RUNE001"]); expect(on[2]).toBe(await page.evaluate(() => plateText(RIVALS[1].name)));
  await page.locator("#back").click();
  await expect(page.locator("#cupTale")).toContainText("Rune has a new car: a Uggla.");
  await expect(page.locator("#cupTale")).toContainText("you 1 – 0 Rune");
  await expect(page.locator("#cupGo")).toHaveText("Stage 2: Trollhättan");
  // another car, so a whole one: nothing to repair
  expect(await page.evaluate(() => [C.name, st.dmg.f, cupRead().run.dmg.f, document.querySelectorAll("[data-fix]").length])).toEqual(["Lodjur", 0, 0, 0]);
  const two = await page.evaluate(() => { stage(1); return [RIVALS[0].def.name, C.name, $("resultBody").textContent.includes("Rune finished ahead of you")]; });
  expect(two).toEqual(["Uggla", "Lodjur", true]); expect((await plates()).slice(0, 2)).toEqual(["OVE 002", "RUNE002"]); // also in the car you chose yourself
  await page.locator("#back").click();

  // the end, both ways; the medal is kept and your own car comes back
  for (const [mine, head] of [[true, "You were right!"], [false, "The other one was right"]]) {
    await page.evaluate((mine) => {
      const id = cupRead().run.id, order = mine ? cupIds() : ["rival0", "me", "rival1", "rival2", "rival3", "rival4"];
      cupChange(id, (r) => { r.done = r.stages.map(() => order.slice()); r.paid = false; r.film = true; }); openCup();
    }, mine);
    await expect(page.locator("#cupTale")).toContainText(head);
    expect(await page.evaluate(() => cupRead().best.duel)).toBe(1);
  }
  await page.locator("#cupNew").click();
  await expect(page.locator('[data-cup="duel"]')).toHaveCount(2);
  expect(await page.evaluate(() => [C.name, localStorage["rallyt-car"]])).toEqual(["Lodjur", "Lodjur"]);
  expect((await plates())[0]).toBe("MIN BIL"); // and so does your own plate
  await page.locator('[data-town="goteborg"]').click();
  await page.locator("#cupBack").click();
  expect(await page.evaluate(() => [C.name, localStorage["rallyt-car"], cupRead().run.town])).toEqual(["Lodjur", "Lodjur", "goteborg"]);
});

test("a longer championship: a run that began with the old stages goes on with those, and a long lap is driven twice, with a ghost of its own", async ({ page }) => {
  test.setTimeout(240_000); // it builds two long levels
  await seed(page);
  const old = await page.evaluate(() => {
    cupBegin("duel", "trollhattan"); const good = cupRead().run, six = ["smaland", "trollhattan", "osterlen", "hogakusten", "arjeplog", "riksgransen"];
    const put = (run) => { localStorage.setItem("rallyt-garage", JSON.stringify({ points: 5, cars: {}, cup: { run, best: {} } })); return cupRead().run; };
    const years = [], tales = [];
    for (let k = 0; k < 6; k++) { const run = put({ ...good, stages: six, done: Array(k).fill(cupIds()) }); years.push(CARS.find((c) => c.name === cupCar(run)).year); tales.push(duelStory(run)); }
    const last = put({ ...good, stages: six, done: Array(5).fill(cupIds()) }), over = put({ ...good, stages: six, done: Array(6).fill(cupIds()) });
    // the ten stages of the release after that
    const ten = CUPS.duel.old[1].map((x, i) => (i === 1 ? "trollhattan" : x)), mid = put({ ...good, stages: ten, done: Array(5).fill(cupIds()) }), mine = duelStory(mid); if (ten.length !== 10 || ten[5] !== "falun" || !mine.includes("copper mine") || cupCar(mid) !== "Svala") tales[2] = "";
    // a rally from when the neighbours were called otherwise
    const named = put({ ...good, foes: good.foes.map((f, i) => (i ? f : { ...f, name: "Gustav" })) }), before = put({ ...good, town: "goteborg", stages: cupRoad("duel", "goteborg"), foes: good.foes.map((f, i) => (i ? f : { ...f, name: "Arvid" })) });
    // an opponent called Arvid is somebody else today: only the neighbour himself gets his new name
    const others = put({ ...good, foes: good.foes.map((f, i) => (i === 1 ? { ...f, name: "Arvid" } : f)) }), { town, ...plain } = good;
    const cup = put({ ...plain, key: Object.keys(CUPS).find((k) => k !== "duel"), stages: undefined, foes: good.foes.map((f, i) => (i > 1 ? f : { ...f, name: ["Arvid", "Gustav"][i] })) });
    return { who: [others, cup].map((x) => x && x.foes.slice(0, 2).map((f) => f.name)), first: good.foes[0].name, up: years.every((y, i) => !i || y > years[i - 1]), rape: tales[2].includes("Coffee among the rapeseed"), end: tales[5].includes("One last time"), cars: [cupCar(last), cupFoes(last)[0].car], over: cupOver(over), names: [named && named.foes[0].name, before && before.foes[0].name],
      odd: [put({ ...good, stages: six.slice(1) }), put({ ...good, stages: six, done: Array(7).fill(cupIds()) }), put({ ...good, stages: five(six) })] };
    function five(s) { return s.map((x) => (x === "osterlen" ? "gotland" : x)); }
  });
  expect(old).toEqual({ who: [["Rune", "Arvid"], ["Arvid", "Rune"]], first: "Rune", up: true, rape: true, end: true, cars: ["Duvhök", "Vessla"], over: true, names: ["Rune", "Ove"], odd: [null, null, null] });

  await open(page);
  const laps = await page.evaluate(() => {
    changeGarage((g) => { g.cup.run = null; }); cupBegin("duel", "goteborg"); const out = {};
    cupChange(cupRead().run.id, (r) => { r.done = [cupIds(), cupIds()]; });
    stage(0); out.canal = [T.key, raceLaps(), lapText(1, 0), RIVALS.every((r) => r.laps.length <= 2), st.cupRows.every((r) => r.me || r.total > 0), ghostKey()];
    toMenu(); closeCup(); beginRace("gotakanal", ["me"], ""); out.alone = [raceLaps(), lapText(1, 0), ghostKey()]; toMenu();
    openCup(); cupChange(cupRead().run.id, (r) => { r.done = [cupIds()]; }); stage(0); out.town = raceLaps(); return out;
  });
  expect(laps).toEqual({ canal: ["gotakanal", 2, "1 / 2", true, true, "gotakanal-2"], alone: [3, "1 / 3", "gotakanal"], town: 1 });
});

test("once you have finished the neighbours' rally, the menu has the outro for good, as it really ended", async ({ page }) => {
  await seed(page);
  await expect(page.locator("#outroBtn")).toBeHidden();
  const r = await page.evaluate(() => {
    const out = {}, seen = () => !$("outroBtn").hidden, order = ["rival0", "me", "rival1", "rival2", "rival3", "rival4"];
    cupBegin("duel", "trollhattan"); const id = cupRead().run.id;
    cupChange(id, (x) => { x.done = x.stages.slice(1).map(() => order.slice()); }); out.before = seen(); // one stage to go
    cupChange(id, (x) => { x.done.push(order.slice()); x.film = true; }); out.over = [seen(), cupRead().outro];
    cupChange(id, (_, g) => { g.cup.run = null; }); out.gone = [seen(), cupRead().outro];
    // another championship leaves it, odd values do not
    cupBegin("winter"); out.next = cupRead().outro;
    const put = (cup) => { localStorage.setItem("rallyt-garage", JSON.stringify({ points: 5, cars: {}, cup })); walletInfo(); return [seen(), cupRead().outro]; };
    out.odd = put({ run: null, best: {}, outro: { won: "constructor", town: "goteborg" } }); out.old = put({ run: null, best: { duel: 2 } });
    put({ run: null, best: { duel: 2 }, outro: out.over[1] }); return out;
  });
  const end = { won: "goteborg", town: "trollhattan" };
  expect(r).toEqual({ before: false, over: [true, end], gone: [true, end], next: end, odd: [false, undefined], old: [true, { won: "trollhattan", town: "trollhattan" }] });
  await page.reload(); await inMenu(page);
  await page.locator("#outroBtn").click();
  const film = await page.evaluate(() => { const o = [mode, INTRO.shots.length, INTRO.shots[0].pic, INTRO.shots[0].cars.join(), INTRO.shots[2].cap]; INTRO.at -= 1000; skipIntro(); return [o, mode, $("choose").hidden, document.activeElement.id]; });
  expect(film).toEqual([["intro", 6, "end-goteborg", "Vessla,Duvhök", "outro3you"], "menu", false, "outroBtn"]);
});

test("the outro after the neighbours' rally: once by itself, as it really ended, again with its button, and it leaves the neighbours as they were", async ({ page }) => {
  test.setTimeout(240_000); // it builds three levels
  await seed(page);
  const r = await page.evaluate(() => {
    requestAnimationFrame = () => 0;
    const out = { shots: [] };
    cupBegin("duel", "trollhattan"); const order = ["rival0", "me", "rival1", "rival2", "rival3", "rival4"]; // Göteborg was right
    cupChange(cupRead().run.id, (x) => { x.done = x.stages.map(() => order.slice()); });
    localStorage.removeItem("rallyt-intro");
    openCup(); out.plays = [mode, cupRead().run.film, INTRO.shots.length];
    const spot = () => ({ y: life.feud.flags.map((f) => f.position.y), men: life.feud.men.map((m) => [m.x, m.z]), cars: life.feud.far.length, seen: life.feud.flags.every((f) => f.visible), after: !!life.feud.after });
    for (let k = 0; mode === "intro" && k < 5000; k++) {
      introReady(); const sh = INTRO.shots[INTRO.i];
      run(Math.max(1, Math.round(INTRO.plan.steps * 0.9) - INTRO.n)); if (mode !== "intro") break;
      render(1, 1 / 60);
      const e = { lv: T.key, cap: $("introCap").textContent, cars: INTRO.cars.map((c) => c.def.name) };
      if (sh.after) { const f = life.feud; e.act = sh.after.act; e.down = f.flags.map((g) => Math.round(g.position.y - f.flags[0].position.y)); e.flags = f.flags.map((g) => g.visible); e.arms = f.men.map((m) => (m.arms > 2 ? "up" : m.greet ? "waves" : m.reach > 0 ? "hands" : "")); }
      out.shots.push(e); run(INTRO.plan.steps - INTRO.n);
    }
    out.end = [mode, level, localStorage["rallyt-intro"] === undefined, $("cupTale").textContent.includes("The other one was right"), !!INTRO];
    out.left = spot(); beginWorld("smaland"); workWorld(Infinity); out.fresh = spot();
    openCup(); out.again = mode; $("cupFilm").click(); out.button = mode; INTRO.at -= 1000; skipIntro(); out.skipped = mode;
    localStorage["rallyt-intro"] = "1"; return out;
  });
  expect(r.plays).toEqual(["intro", true, 6]);
  expect(r.shots.map((s) => s.lv)).toEqual(["riksgransen", "hogakusten", "smaland", "smaland", "smaland", "smaland"]);
  expect(r.shots[0]).toMatchObject({ cap: "The end of the road, and Göteborg has won", cars: ["Vessla", "Duvhök"] });
  expect(r.shots[2]).toMatchObject({ act: "flag", cap: "You take your flag down in silence. Rune enjoys it", flags: [true, true], arms: ["up", "hands"] });
  expect(r.shots[2].down[1]).toBeLessThan(-5);
  for (const s of r.shots.slice(3, 5)) expect(s).toMatchObject({ act: "new", flags: [true, false], arms: ["hands", "waves"] });
  expect(r.shots[5].cars[0]).toBe("Kungsfiskare");
  expect(r.end).toEqual(["cup", "smaland", true, true, false]);
  expect(r.left).toEqual(r.fresh); // the flags, the men and the cars as in a world that was just built
  expect([r.again, r.button, r.skipped]).toEqual(["cup", "intro", "cup"]);
});

test("the journey of the neighbours' rally: before each stage a map of Sweden, where it goes, both cars, read aloud", async ({ page }) => {
  test.setTimeout(120_000);
  await seed(page);
  expect(await page.evaluate(() => TOUR.filter((k) => !PLACES[k]))).toEqual([]); // every level lies somewhere in Sweden
  await page.evaluate(() => { window.said = []; SETTINGS.narrator = true; window.realSpeak = coSpeak; coSpeak = (text) => { said.push(text); return true; }; });
  await page.locator("#cupBtn").click();
  await page.locator('[data-town="goteborg"]').click();
  await page.locator("#cupGo").click();
  // the first stage: where it starts and who drives what, nothing drawn yet
  await expect(page.locator("#tripCard h2")).toHaveText("Småland");
  await expect(page.locator(".tripStage")).toHaveText(/^stage 1 of 12 · 3 laps · \d+\.\d\u00a0km$/); // how far it is (a short lap: three times)
  await expect(page.locator(".tripWhere")).toHaveText("This is where the rally starts.");
  await expect(page.locator("#tripMap circle.next")).toHaveCount(1);
  await expect(page.locator("#tripMap circle.stop")).toHaveCount(11);
  await expect(page.locator("#tripMap .leg")).toHaveCount(0);
  await expect(page.locator(".tripCar.me b")).toHaveText("Igelkott");
  expect(await page.locator(".tripCars img").evaluate((i) => i.decode().then(() => [i.naturalWidth > 0, i.hidden]))).toEqual([true, false]); // both cars on the road
  await expect(page.locator(".tripCar:not(.me)")).toContainText("Ove · Trollhättan");
  await expect(page.locator(".tripCar:not(.me)")).toContainText("Swedish for frog");
  expect(await page.evaluate(() => said[0].slice(0, 2))).toEqual(["Stage 1 of 12: Småland. This is where the rally starts.", "Now it is Göteborg's Igelkott against Trollhättan's Groda."]);
  expect(await page.evaluate(() => $("cupPanel").scrollWidth <= $("cupPanel").clientWidth)).toBe(true);
  // and really says it, in the game's own voice, while the card is there (the co-driver hushes everything else outside a race)
  await page.keyboard.press("Shift"); // sound may start after a key
  await page.waitForFunction(() => voiceBook && AC);
  await page.evaluate(() => { coSpeak = window.realSpeak; SETTINGS.volume = 1; tripSay(cupRead().run); });
  await page.waitForTimeout(1000);
  expect(await page.evaluate(() => [!!coTalk, !!(coTalk && coTalk.own && coTalk.own.length)])).toEqual([true, true]);
  // Esc (or Back) goes back to the overview, and hushes the narrator
  await page.evaluate(() => { window.hushed = 0; const h = coHush; coHush = () => { hushed++; h(); }; });
  await page.keyboard.press("Escape");
  expect(await page.evaluate(() => hushed)).toBeGreaterThan(0);
  await expect(page.locator("#cupGo")).toBeVisible();
  await expect(page.locator("#cupPanel")).not.toHaveClass(/trip/);
  // later on: the way from the last stage, how far and which way
  await page.evaluate(() => { cupChange(cupRead().run.id, (r) => { r.done = Array(2).fill(cupIds()); }); refreshCup("cupGo"); });
  await page.locator("#cupGo").click();
  await expect(page.locator(".tripWhere")).toHaveText(/^From Göteborg we go \d+ kilometres (north-)?east\.$/);
  await expect(page.locator("#tripMap .leg")).toHaveCount(1);
  await expect(page.locator("#tripMap circle.past")).toHaveCount(2);
  await expect(page.locator(".tripCar.me b")).toHaveText("Räv");
  expect(await page.evaluate(() => [$("cupStages") === null, document.querySelector(".tripStage").textContent.includes(num(roadLen("gotakanal") * (roadLen("gotakanal") > CUP_LONG ? 2 : 3) / 1000, 1))])).toEqual([true, true]);
  // in Dutch and Swedish too
  for (const [lang, word] of [["nl", "Van Göteborg gaat het"], ["sv", "Från Göteborg bär det av"]]) {
    await page.evaluate((l) => { setLang(l); refreshCup("tripGo"); }, lang);
    await expect(page.locator(".tripWhere")).toContainText(word);
  }
  await page.evaluate(() => setLang("en"));
  // the narrator's lines are among those recorded
  expect(await page.evaluate(() => { const v = voiceLines().trip; return v.length > 20 && tripVoice().every((l) => v.includes(l.trim())); })).toBe(true);
  // and Drive! starts the stage
  await page.locator("#tripGo").click();
  await page.waitForFunction(() => mode === "race", null, { timeout: 90000 });
  expect(await page.evaluate(() => [st.cup && st.cup.town, level, C.name])).toEqual(["goteborg", "gotakanal", "Räv"]);
});

test("the caravan race tells a story too: a card before each stage, and an end that goes by who gets the place", async ({ page }) => {
  await seed(page);
  await page.evaluate(() => { window.said = []; SETTINGS.narrator = true; coSpeak = (text) => { said.push(text); return true; }; });
  await page.locator("#cupBtn").click(); await page.locator('[data-cup="caravan"]').click();
  await expect(page.locator("#cupTale p")).toContainText("Agda, a hen from Småland");
  await page.locator("#cupGo").click();
  await expect(page.locator("#tripCard h2")).toHaveText("Småland"); await expect(page.locator(".tripStage")).toHaveText(/^stage 1 of 4 · 2 laps · /);
  await expect(page.locator(".tripTale")).toContainText("there is one place left"); await expect(page.locator(".tripCar")).toHaveCount(1); await expect(page.locator(".tripCar.me small")).toHaveText(/^★+☆*$/);
  expect(await page.locator(".tripCars img").evaluate((i) => i.decode().then(() => [i.naturalWidth > 0, i.hidden]))).toEqual([true, false]);
  expect(await page.evaluate(() => [said[0].length, said[0][1] === document.querySelector(".tripTale").textContent])).toEqual([2, true]);
  await page.keyboard.press("Escape"); await expect(page.locator("#cupGo")).toBeVisible();
  // later on: from Gränna to Gotland, with whoever leads beside you; in three languages it fits
  await page.evaluate(() => { cupChange(cupRead().run.id, (r) => { const o = cupIds(); r.done = [0, 1].map(() => [...o.filter((x) => x !== "me"), "me"]); }); refreshCup("cupGo"); });
  await page.locator("#cupGo").click();
  await expect(page.locator(".tripWhere")).toHaveText(/^From Gränna we go \d+ kilometres (south-)?east\.$/); await expect(page.locator(".tripCar:not(.me)")).toContainText("In the lead");
  for (const lang of ["nl", "sv", "en"]) expect(await page.evaluate((l) => { setLang(l); refreshCup("tripGo"); const p = $("cupPanel"); return [p.scrollWidth <= p.clientWidth, document.querySelector(".tripTale").textContent.includes("Agda")]; }, lang)).toEqual([true, true]);
  await page.locator("#tripGo").click(); await page.waitForFunction(() => mode === "race", null, { timeout: 90000 });
  expect(await page.evaluate(() => [st.cup && st.cup.key, level, !!rig])).toEqual(["caravan", "gotland", true]);
  // the end: first gets the place by the lake, anybody else stands somewhere less pretty
  const ends = await page.evaluate(() => { toMenu(); return [true, false].map((won) => {
    cupChange(cupRead().run.id, (r) => { const o = cupIds().filter((x) => x !== "me"); r.done = r.stages.map(() => (won ? ["me", ...o] : [...o, "me"])); }); refreshCup("cupNew");
    const run = cupRead().run, first = run.foes[0].name; return [document.querySelector("#cupTale b").textContent, document.querySelector("#cupTale p").textContent.includes(first), !!document.getElementById("cupFilm")];
  }); });
  expect(ends).toEqual([["🥚 The place by the lake is yours!", true, false], ["⛺ The place is taken…", true, false]]);
  expect(await page.evaluate(() => CUPS.caravan.stages.filter((k) => !STR["van_" + k]))).toEqual([]);
});
