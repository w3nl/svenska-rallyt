// The sounds of driving: a gear change you can hear (and a turbo blowing off), the turbo's whistle, and the tyres on
// tarmac, gravel, snow and ice. Sound itself cannot be heard in a test, so these check what is played and how loud.
const { test, expect } = require("@playwright/test");
const { seed, noErrors, startAndGo } = require("./helpers");

const gameTest = test.extend({
  async page({ page }, use) {
    await seed(page);
    await use(page);
    noErrors(page);
  }
});

test("the tyres: a rumble on tarmac, gravel crunches and throws stones, snow crunches softer, a slide on tarmac squeals", async ({ page }) => {
  await page.addScriptTag({ path: require.resolve("../js/audio.js") });
  const r = await page.evaluate(() => ({
    still: tyreMix("gravel", 0, 0),
    road: tyreMix("road", 25, 0), slide: tyreMix("road", 25, 9), corner: tyreMix("road", 25, 4), spin: tyreMix("road", 25, 14),
    gravel: tyreMix("gravel", 25, 0), snow: tyreMix("snow", 25, 0), ice: tyreMix("ice", 25, 0),
    slow: tyreMix("gravel", 8, 0)
  }));
  expect(r.still.rumble + r.still.grain + r.still.squeal + r.still.stones).toBe(0);
  expect(r.road.grain).toBe(0);
  expect(r.road.squeal).toBe(0);
  expect(r.slide.squeal).toBeGreaterThan(0);
  expect(r.corner.squeal).toBe(0); // fast through a bend the tyres hold on and hiss, they do not squeal
  expect(r.spin.squeal).toBeGreaterThan(r.slide.squeal * 2); // a real slide squeals, more the further it goes
  expect(r.spin.squeal).toBeLessThan(0.06);
  expect(r.gravel.grain).toBeGreaterThan(0);
  expect(r.gravel.stones).toBeGreaterThan(0);
  expect(r.gravel.rumble).toBeGreaterThan(r.road.rumble);
  expect(r.snow.grain).toBeGreaterThan(0);
  expect(r.snow.gf).toBeLessThan(r.gravel.gf); // a softer, lower crunch
  expect(r.snow.stones).toBe(0);
  expect(r.ice.gf).toBeGreaterThan(r.gravel.gf); // a hiss
  expect(r.slow.grain).toBeLessThan(r.gravel.grain);
});

gameTest("what the tyres roll over follows the level and where the car is", async ({ page }) => {
  const r = await page.evaluate(() => {
    const on = (lv) => { if (lv !== level) setLevel(lv, true); return [0, 1, 2, 3].map(tyreSurface); };
    return { smaland: on("smaland"), jamtland: on("jamtland"), varmland: on("varmland") };
  });
  expect(r.smaland).toEqual(["road", "gravel", "gravel", "ice"]);
  expect(r.jamtland).toEqual(["gravel", "gravel", "gravel", "ice"]);
  expect(r.varmland).toEqual(["snow", "snow", "snow", "ice"]);
});

gameTest("in a race the tyres sound with the car's speed and slide, and fall silent in the menu", async ({ page }) => {
  await startAndGo(page);
  const r = await page.evaluate(() => {
    const calls = []; const real = tyreVoice;
    window.tyreVoice = (...a) => { calls.push(a); return real(...a); };
    st.surf = 1; st.vx = Math.sin(st.h) * 20 + Math.cos(st.h) * 5; st.vz = Math.cos(st.h) * 20 - Math.sin(st.h) * 5;
    render(1, 1 / 60);
    const race = calls[calls.length - 1];
    toMenu(); render(1, 1 / 60);
    const menu = calls[calls.length - 1];
    window.tyreVoice = real;
    return { race, menu };
  });
  expect(r.race[0]).toBe("gravel");
  expect(r.race[1]).toBeCloseTo(Math.hypot(20, 5), 3);
  expect(Math.abs(r.race[2])).toBeCloseTo(5, 3);
  expect(r.race[3]).toBe(1);
  expect(r.menu[3]).toBe(0);
});

gameTest("a gear change is heard: up and down, a turbo blows off its boost, and the whistle can be heard", async ({ page }) => {
  const r = await page.evaluate(() => {
    unlockAudio(); engineGraph();
    const heard = []; const real = shiftSound;
    window.shiftSound = (up, boost) => { heard.push([up, boost]); return real(up, boost); };
    const drive = (e, gears) => { heard.length = 0; EV && (EV.gear = 0, EV.boost = 0.8); gears.forEach((g) => engineVoice(e, 5000, 1, 1, g)); return heard.slice(); };
    const turbo = drive(ENGINES.i4t, [2, 2, 3, 3, 2]);
    const plain = drive(ENGINES.v4, [1, 2]);
    const menu = (() => { heard.length = 0; engineVoice(ENGINES.i4t, 900, 0, 0.45, 1); engineVoice(ENGINES.i4t, 900, 0, 0.45, 2); return heard.length; })();
    const old = (() => { heard.length = 0; engineVoice(ENGINES.i4t, 5000, 1, 1); engineVoice(ENGINES.i4t, 5000, 1, 1); return heard.length; })();
    window.shiftSound = real;
    const turbos = ["Varg", "Falk", "Grönfink"].map((n) => ENGINES[CARS.find((c) => c.name === n).engine].turbo);
    return { ok: !!AC, turbo, plain, menu, old, turbos, whistle: TURBO_WHISTLE };
  });
  expect(r.ok).toBe(true);
  expect(r.turbo.map((h) => h[0])).toEqual([true, false]); // up into third, back down into second
  expect(r.turbo[0][1]).toBeGreaterThan(0.25); // it had boost to blow off
  expect(r.turbo[1][1]).toBeLessThan(r.turbo[0][1]); // the blow-off dumped it
  expect(r.plain).toEqual([[true, 0]]); // no turbo, no blow-off
  expect(r.menu).toBe(0); // idling in the menu: no shifts heard
  expect(r.old).toBe(0); // no gear given (an older main.js): nothing heard
  expect(r.turbos).toEqual([true, true, false]); // the green three-door has the 2.4 five-cylinder without a turbo
  expect(r.whistle).toBeGreaterThan(0.02);
});

gameTest("a turbo as it left the factory is quiet, a performance or tuned one loud, and the V6 turbo deeper", async ({ page }) => {
  const r = await page.evaluate(() => {
    unlockAudio(); engineGraph();
    const car = (n) => CARS.find((c) => c.name === n);
    const spool = (c) => engineOf(c).spool;
    const heard = []; const real = shiftSound;
    window.shiftSound = (up, boost, sp) => { heard.push(sp); return real(up, boost, sp); };
    EV.gear = 0; EV.boost = 0.8; [2, 3].forEach((g) => engineVoice(engineOf(car("Varg")), 5000, 1, 1, g));
    window.shiftSound = real;
    const tuned = tunedCar(car("Varg"), { engine: 3, off: [] }, true, false);
    return {
      modern: spool(car("Säl")), classic: spool(car("Hjort")), stock: spool(car("Varg")), estate: spool(car("Järv")), rally: spool(car("Falk")), super: spool(car("Kungsfiskare")),
      tuned: spool(tuned), plain: engineOf(car("Grönfink")).spool, same: engineOf(car("Varg")) === engineOf(car("Varg")),
      deep: engineOf(car("Järv")).deep, gearing: gearing(car("Falk")).e.spool, heard
    };
  });
  expect(r.modern).toBeLessThan(r.stock); // a refined 2.0 turbo of about 2010 hardly lets you hear it
  expect(r.classic).toBeGreaterThan(r.stock); // the first turbo's whoosh was part of it
  expect(r.stock).toBeLessThan(0.4); // a whisper of a whistle, a soft whoosh between the gears
  expect(r.estate).toBeLessThan(0.4);
  expect(r.rally).toBeGreaterThan(0.6); // the works-tuned rally car and the supercar let you hear it
  expect(r.super).toBe(1);
  expect(r.tuned).toBeGreaterThan(0.8); // engine tuning from the garage makes it louder
  expect(r.plain).toBeUndefined(); // no turbo, nothing to hear
  expect(r.same).toBe(true); // made once per car, not every frame
  expect(r.deep).toBe(1); // the 2.8 V6 turbo
  expect(r.gearing).toBeGreaterThan(0.6); // the opponents and film cars sound the same way
  expect(r.heard).toEqual([r.stock]); // the gear change knows how loud this turbo is
});

gameTest("picking a car in the menu revs its engine once, then it idles again", async ({ page }) => {
  // on a clock of its own, picture by picture: a slow computer draws too few pictures to follow the revs in real time
  const r = await page.evaluate(() => {
    unlockAudio();
    const draw = renderer.render; let at = performance.now(); performance.now = () => at; renderer.render = () => {};
    const play = (sec) => { for (let k = 0; k < sec * 60; k++) { at += 1000 / 60; render(1, 1 / 60); } };
    const heard = []; const real = engineVoice;
    window.engineVoice = (e, rpm, load, level, gear) => { heard.push([rpm, load, level, gear]); return real(e, rpm, load, level, gear); };
    const before = revBlip(engineOf(C));
    $("next").click();
    play(0.9);
    const mid = heard.slice(-20);
    play(REV_LEN + 0.3);
    const after = heard[heard.length - 1];
    window.engineVoice = real; renderer.render = draw; delete performance.now;
    const e = engineOf(C);
    return { before, top: Math.max(...mid.map((h) => h[0])), level: mid[mid.length - 1][2], gears: mid.map((h) => h[3]), after, idle: e.idle, red: e.red };
  });
  expect(r.before).toBeNull(); // nothing before a pick
  expect(r.top).toBeGreaterThan(r.idle + 0.3 * (r.red - r.idle)); // it revs well up
  expect(r.top).toBeLessThan(r.red); // but not into the limiter
  expect(r.level).toBeGreaterThan(0.45); // louder than idling in the menu
  expect(r.gears.every((g) => g === 0)).toBe(true); // no gear changes heard
  expect(r.after[2]).toBeCloseTo(0.45, 2); // then idling again
  expect(r.after[0]).toBeLessThan(r.idle * 1.2);
});

gameTest("background music: a polska in the menu, a race tune only with Always, nothing when off", async ({ page }) => {
  const r = await page.evaluate(async () => {
    unlockAudio(); await AC.resume();
    const moods = (m) => ["menu", "garage", "result", "race", "watch", "pause", "intro"].map((x) => { SETTINGS.music = m; return musicMood(x); });
    const menuOnly = moods("menu"), always = moods("always"), off = moods("off");
    SETTINGS.music = "menu";
    MUSIC.mood = undefined; const n0 = MUSIC.notes; musicStep("menu"); // the menu's piece starts afresh and plans its bars at once, with no frame to wait for
    const menu = { mood: MUSIC.mood, notes: MUSIC.notes - n0 };
    musicBus(); const n1 = MUSIC.notes; musicBar(MUSIC_PIECES.drive, AC.currentTime + 0.1); const drive = MUSIC.notes - n1;
    SETTINGS.music = "off"; musicStep(mode); // as the game's own next frame does, without waiting for it (CI draws slowly)
    const quiet = MUSIC.mood, n2 = MUSIC.notes; await new Promise((ok) => setTimeout(ok, 400));
    const hz = [musicHz(0, 0), musicHz(7, 0), musicHz(6, 0), musicHz(6, 4)];
    return { menuOnly, always, off, menu, drive, quiet, after: MUSIC.notes - n2, hz, choices: MUSIC_CHOICES };
  });
  expect(r.menuOnly).toEqual(["polska", "polska", "polska", null, null, null, "saga"]); // the films have their own music
  expect(r.always).toEqual(["polska", "polska", "polska", "drive", "drive", "drive", "saga"]);
  expect(r.off).toEqual([null, null, null, null, null, null, null]);
  expect(r.menu.mood).toBe("polska");
  expect(r.menu.notes).toBeGreaterThan(0);
  expect(r.drive).toBeGreaterThan(20); // drums, bass and guitar in a bar
  expect(r.quiet).toBe(null);
  expect(r.after).toBe(0);
  expect(r.hz[0]).toBeCloseTo(220, 3);
  expect(r.hz[1]).toBeCloseTo(440, 3);
  expect(r.hz[3] / r.hz[2]).toBeCloseTo(Math.pow(2, 1 / 12), 5); // G sharp on the E chord
  expect(r.choices).toEqual(["off", "menu", "always"]);
});

gameTest("the films have music of their own: the intro and a lost rally a slow saga, a won rally the polska in major", async ({ page }) => {
  const r = await page.evaluate(() => {
    const cars = { goteborg: DUEL.goteborg.cars.at(-1), trollhattan: DUEL.trollhattan.cars.at(-1) };
    const won = outroShots("goteborg", "goteborg", cars).mood, lost = outroShots("goteborg", "trollhattan", cars).mood;
    openIntro(null, outroShots("trollhattan", "trollhattan", cars)); const playing = musicMood("intro"); endIntro();
    openIntro(null); const intro = musicMood("intro"); endIntro();
    const major = MUSIC_PIECES.home.scale, a = musicHz(2, 0, major) / musicHz(0, 0, major);
    return { won, lost, playing, intro, third: a };
  });
  expect(r).toMatchObject({ won: "home", lost: "saga", playing: "home", intro: "saga" });
  expect(r.third).toBeCloseTo(Math.pow(2, 4 / 12), 5); // C sharp: a major third
});

gameTest("the music is a choice in the settings, kept after a reload", async ({ page }) => {
  await page.evaluate(() => openSettings("choose"));
  await page.click('#setMusic [data-music="always"]');
  await expect(page.locator('#setMusic [data-music="always"]')).toHaveClass(/on/);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("rallyt-settings")).music)).toBe("always");
  await page.locator("#setMusicVol").fill("20");
  expect(await page.evaluate(() => SETTINGS.musicVol)).toBe(20);
});

test("sound comes on gently: silent first, then swelling, also when you switch it on or come back to the page", async ({ page }) => {
  // audio.js by itself, in a context whose sound can be read afterwards, with a loud note from the first moment
  await page.addScriptTag({ content: "var SETTINGS = { sound: true, engine: true, effects: true, volume: 100 };" });
  await page.addScriptTag({ path: require.resolve("../js/audio.js") });
  const r = await page.evaluate(async () => {
    const rate = 8000, off = new OfflineAudioContext(1, rate * 3, rate);
    window.AudioContext = function () { return off; }; unlockAudio();
    const o = off.createOscillator(); o.connect(fxBus); o.start();
    const d = (await off.startRendering()).getChannelData(0), peak = (a, b) => { let m = 0; for (let i = a * rate; i < b * rate; i++) m = Math.max(m, Math.abs(d[i | 0])); return m; };
    return { start: peak(0, 0.35), early: peak(0.4, 0.6), half: peak(1, 1.1), full: peak(2.2, 3) };
  });
  expect(r.start).toBe(0);
  expect(r.early).toBeLessThan(0.2);
  expect(r.half).toBeGreaterThan(r.early); expect(r.half).toBeLessThan(r.full * 0.7);
  expect(r.full).toBeGreaterThan(0.8);
  // hidden and back: the door is shut before the sound goes on again
  const back = await page.evaluate(async () => {
    const calls = [], g = { value: 1, cancelScheduledValues() {}, setValueAtTime: (v) => calls.push(["set", v]), linearRampToValueAtTime: (v) => calls.push(["ramp", v]) };
    AC = { currentTime: 0, suspend: () => Promise.resolve(), resume: () => { calls.push(["resume"]); return Promise.resolve(); } }; soundDoor = { gain: g };
    Object.defineProperty(document, "hidden", { value: true, configurable: true }); document.dispatchEvent(new Event("visibilitychange"));
    Object.defineProperty(document, "hidden", { value: false, configurable: true }); document.dispatchEvent(new Event("visibilitychange"));
    return calls;
  });
  expect(back).toEqual([["set", 1], ["ramp", 0], ["set", 0], ["set", 0], ["ramp", 1], ["resume"]]);
});
