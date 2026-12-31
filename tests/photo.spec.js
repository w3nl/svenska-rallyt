// Photo mode (js/photo.js): the race stands still, the camera flies, and the picture goes to your own device.
const { test, expect } = require("@playwright/test");
const fs = require("fs");
const { seed, startAndGo, noErrors } = require("./helpers");

test.afterEach(async ({ page }) => { noErrors(page); });
const drive = (page) => page.evaluate(() => { run(300, () => { input.gas = 1; }); input.gas = 0; pause(); });
// the width and height of a JPEG
const size = (b) => { for (let i = 2; i < b.length;) { const m = b[i + 1], n = b.readUInt16BE(i + 2); if (m >= 0xc0 && m <= 0xc3) return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)]; i += 2 + n; } };

test("from the pause card: everything stands still, the camera flies, and the photo is large and without buttons", async ({ page }) => {
  await seed(page); await startAndGo(page); await drive(page);
  const a = await page.evaluate(() => {
    const was = [st.x, st.z, now, raceSec()]; $("photoBtn").click(); const bar = $("photoBar").hidden, hud = getComputedStyle($("hud")).display;
    const from = { ...freeCam }; input.gas = 1; input.steer = 0.5; clock(1); run(30); for (let i = 0; i < 30; i++) render(1, 1 / 60); input.gas = input.steer = 0;
    freeCam.y = -50; render(1, 1 / 60); const low = freeCam.y - heightAt(freeCam.x, freeCam.z, st.idx);
    $("photoZoom").value = 100; $("photoZoom").oninput(); render(1, 1 / 60);
    return { bar, hud, mode, flew: Math.hypot(freeCam.x - from.x, freeCam.z - from.z), turned: freeCam.yaw !== from.yaw, low, fov: camera.fov, still: was.every((v, k) => v === [st.x, st.z, now, raceSec()][k]), ratio: renderer.getPixelRatio() };
  });
  expect(a).toMatchObject({ bar: false, hud: "none", mode: "photo", turned: true, fov: 18, still: true });
  expect(a.flew).toBeGreaterThan(1); expect(a.flew).toBeLessThan(10); expect(a.low).toBeGreaterThan(0.2);
  const [file] = await Promise.all([page.waitForEvent("download"), page.locator("#photoTake").click()]);
  expect(file.suggestedFilename()).toMatch(/^svenska-rallyt-[a-z]+-\d{8}-\d{6}\.jpg$/);
  const jpeg = fs.readFileSync(await file.path()); expect(Math.max(...size(jpeg))).toBeGreaterThanOrEqual(2550); expect(jpeg.length).toBeGreaterThan(50000);
  await expect(page.locator("#photoNote")).toHaveText(/✓/);
  const b = await page.evaluate(() => { const ratio = renderer.getPixelRatio(); uiAction("back", "keys"); const back = [mode, $("pauseCard").hidden, $("photoBar").hidden, freeCam]; resume(); run(60, () => { input.gas = 1; }); return { ratio, back, mode, on: st.vf > 1 }; });
  expect(b).toEqual({ ratio: a.ratio, back: ["pause", false, true, null], mode: "race", on: true });
});

test("from the replay: at that moment of the race, and back into the film; not in a room", async ({ page }) => {
  await seed(page); await startAndGo(page);
  const a = await page.evaluate(() => {
    run(1200, () => { input.gas = 0.5; }); input.gas = 0; st.laps = [raceSec()]; st.running = false; finish(); const total = st.total;
    openReplay(); introReady(); INTRO.n = 120; render(1, 1 / 60); const p = me.group.position.clone(), sec = raceSec();
    $("replayPhoto").click(); const cam = camera.position.clone(); render(1, 1 / 60); run(30); render(1, 1 / 60);
    const there = [mode, me.group.visible, p.distanceTo(me.group.position) < 0.01, raceSec() === sec, cam.distanceTo(camera.position) < 0.5, INTRO.n];
    uiAction("pause", "keys"); render(1, 1 / 60); const back = [mode, INTRO.n, st.total === total]; INTRO.at = 0; skipIntro(); toMenu();
    startRace(true); const on = netOn; netOn = () => true; pause(); const room = $("photoBtn").hidden; netOn = on; resume(); pause(); return { there, back, room, alone: $("photoBtn").hidden };
  });
  expect(a).toEqual({ there: ["photo", true, true, true, true, 120], back: ["intro", 120, true], room: true, alone: false });
});

test("the Android app keeps it among the device's pictures, a phone's browser shares it, and a refusal is said", async ({ page }) => {
  await seed(page); await startAndGo(page); await drive(page);
  const a = await page.evaluate(async () => {
    $("photoBtn").click(); const said = []; let ok = true, got = null;
    window.RallytApp = { photo: (n, d) => { got = [/^[a-z0-9-]{1,80}\.jpg$/.test(n), atob(d).slice(0, 2) === "\xff\xd8"]; return ok; } };
    await takePhoto(); said.push($("photoNote").textContent === t("photoSaved")); ok = false; await takePhoto(); said.push($("photoNote").textContent === t("photoFail")); delete window.RallytApp;
    const mm = window.matchMedia; let shared = null; window.matchMedia = (q) => (/coarse/.test(q) ? { matches: true } : mm(q));
    navigator.canShare = () => true; navigator.share = async (d) => { shared = [d.files.length, d.files[0].type, Object.keys(d).join()]; };
    await takePhoto(); window.matchMedia = mm; return { got, said, shared, busy: photo.busy };
  });
  expect(a).toEqual({ got: [true, true], said: [true, true], shared: [1, "image/jpeg", "files"], busy: false });
});

test("steering by moving the phone does not fly the camera: the buttons are there for that", async ({ page }) => {
  await seed(page); await startAndGo(page); await drive(page);
  const a = await page.evaluate(() => {
    SETTINGS.tilt = true; tilt.seen = performance.now(); tilt.gas = 1; tilt.steer = 1; document.body.classList.add("tilt"); setDevice("touch"); pollInput(); const race = [input.gas, input.steer];
    $("photoBtn").click(); tilt.seen = performance.now(); pollInput(); const shown = ["padL", "gas"].map((id) => $(id).offsetParent !== null || getComputedStyle($(id)).display !== "none"); SETTINGS.tilt = false; return { race, photo: [input.gas, input.steer], shown };
  });
  expect(a).toEqual({ race: [1, 1], photo: [0, 0], shown: [true, true] });
});
