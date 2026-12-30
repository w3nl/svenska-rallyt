// `npm run store`: makes the Google Play artwork from the game itself, in English, Dutch and Swedish:
//   docs/store-assets/play/<lang>/screenshot-<n>-<scene>.jpg   1920×1080 screenshots (phone, tablet and Chromebook)
//   docs/store-assets/play/<lang>/feature-graphic.jpg           1024×500 feature graphic
//   docs/store-assets/snap/                                       the Snap Store's: banner.jpg (1920×640), icon.png and five of the English screenshots
// It starts the game on its own server, plays it with Playwright (the same Chromium as `npm test`) and drives the
// car along the road with a little autopilot, so the pictures follow the game when the game changes. Run it again
// after a visible change; SCENE=menu,feature tries only those. PW_CHROMIUM=/path/to/chrome uses a Chromium that is already installed.
// See docs/store-listings.md for what goes where in Play Console.
const fs = require("fs"), path = require("path"), { spawn } = require("child_process");
const { chromium } = require("@playwright/test");

const ROOT = path.join(__dirname, ".."), OUT = path.join(ROOT, "docs", "store-assets", process.env.SCENE ? "try" : "play");
const SNAP = path.join(ROOT, "docs", "store-assets", process.env.SCENE ? "try/snap" : "snap"); // the Snap Store has one listing, in English (docs/snap-store.md)
const SNAP_SHOTS = ["menu", "neighbours", "opponents", "abisko", "riksgransen"]; // it takes at most five screenshots
const PORT = 4193, BASE = `http://127.0.0.1:${PORT}/`;
const LANGS = ["en", "nl", "sv"];
const ONLY = process.env.SCENE ? process.env.SCENE.split(",") : null; // to try: only these scenes (or "feature", "banner"), in English, in docs/store-assets/try/
const TAGLINE = {
  en: "Two neighbours, two car towns, one rally through Sweden",
  nl: "Twee buren, twee autosteden, één rally door Zweden",
  sv: "Två grannar, två bilstäder, ett rally genom Sverige"
};
const font = (w) => `@font-face{font-family:Rubik;font-weight:${w};src:url(data:font/woff2;base64,${fs.readFileSync(path.join(ROOT, "vendor", "fonts", `rubik-${w}.woff2`)).toString("base64")}) format("woff2")}`;
const FONTS = font(500) + font(800);
const ICON = "data:image/png;base64," + fs.readFileSync(path.join(ROOT, "icons", "icon-512.png")).toString("base64");

// the scenes: a level (a key of LEVELS), a car (by name), the camera (a key of CAMS, high by default), how many seconds to drive (0: stay in the menu)
// from the grid or, with `at`, from a flying start there on the lap, how many opponents, where the menu's camera stands (`turn`, round the car, 0 is
// before its nose), the Göta canal's clock (`boat`), and what to show (the garage, or the
// journey card of the neighbours' rally after so many stages: `journey`). Google Play takes at most eight screenshots.
const SCENES = [
  { name: "menu", level: "granna", car: "Räv", drive: 0, turn: 0.75 },
  { name: "neighbours", level: "smaland", car: "Varg", drive: 0.6, at: 0.3895, camera: "chase", map: false },
  { name: "opponents", level: "smaland", car: "Varg", drive: 7, camera: "chase", rivals: 5 },
  { name: "journey", level: "hogakusten", car: "Älg", drive: 0, journey: 8 },
  { name: "gotakanal", level: "gotakanal", car: "Grävling", drive: 1, at: 0.543, camera: "chase", boat: 57 },
  { name: "abisko", level: "abisko", car: "Järv", drive: 14, camera: "chase" },
  { name: "riksgransen", level: "riksgransen", car: "Falk", drive: 2, at: 0.514, camera: "chase" },
  { name: "garage", level: "varmland", car: "Lodjur", drive: 0, garage: true, turn: 0.75 }
];

// In the page: start a race, play the countdown, drive `secs` seconds along the road, then let the camera settle.
function play({ level, car, drive, garage: shop, journey, rivals = 0, camera = "high", at, turn, boat, map = true }) {
  SETTINGS.rivalCount = drive ? rivals : 3; difficultyInfo();
  SETTINGS.camera = camera; SETTINGS.map = map;
  setLevel(level, true); setCar(Math.max(0, CARS.findIndex((c) => c.name === car)));
  // the camera settles in small pictures, which are quick without a graphics card; the last one is full size
  const settle = () => { if (turn !== undefined) { const ms = (st.h + turn + 2 * Math.PI) * 4000; performance.now = () => ms; } // the menu's camera goes round by the clock
    const ratio = renderer.getPixelRatio(); renderer.setPixelRatio(0.1); for (let i = 0; i < 40; i++) render(1, 0.05); renderer.setPixelRatio(ratio); render(1, 0.05);
    delete performance.now; };
  if (shop) openGarage();
  if (journey) { // you won some stages and your neighbour the others; the map with the leg already drawn
    document.body.classList.add("calm"); SETTINGS.calm = true; SETTINGS.narrator = false;
    cupBegin("duel", "goteborg"); const run = cupRead().run, all = ["me", ...run.foes.map((_, k) => "rival" + k)];
    cupChange(run.id, (r) => { r.done = Array.from({ length: journey }, (_, k) => (k % 2 ? ["rival0", "me", ...all.slice(2)] : all)); });
    openCup(); openTrip();
  }
  if (!drive) { settle(); return; }
  window.canalClock = window.canalClock || canalTime; canalTime = boat ? () => boat : window.canalClock;
  startRace(true); run(4 * 60);
  if (at !== undefined) { const i = Math.floor(at * M); place(i); st.vx = Math.sin(st.h) * 26; st.vz = Math.cos(st.h) * 26; st.vf = 26; st.lapStart = now - at * T.len / 28; camH = st.h; }
  run(Math.round(drive * 60), () => {
    // aim at the road a little ahead; ease off at speed so the car stays on the road
    const i = nearest(st.x, st.z, st.idx || 0, 40), s = S[(i + 14) % M];
    let d = Math.atan2(s.x - st.x, s.z - st.z) - st.h; d = Math.atan2(Math.sin(d), Math.cos(d));
    input.steer = Math.max(-1, Math.min(1, d * 2.5)); input.gas = st.vf > 22 ? 0.4 : 1; input.brake = 0; input.hand = false;
  });
  settle();
}

// The scene in the page at width × height, under the icon, the name and a line of text: a JPEG of width × height × scale pixels
async function card(page, browser, width, height, scale, line, file) {
  await page.setViewportSize({ width, height });
  await page.evaluate(() => { dispatchEvent(new Event("resize")); for (let i = 0; i < 10; i++) render(1, 0.05); });
  const shot = "data:image/png;base64," + (await page.screenshot({ type: "png" })).toString("base64");
  const k = height / 500; // the feature graphic's sizes, for a lower picture smaller
  const px = (n) => Math.round(n * k) + "px";
  const sheet = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: scale });
  sheet.setDefaultTimeout(300_000);
  await sheet.setContent(`<!doctype html><meta charset="utf-8">
    <style>${FONTS}html,body{margin:0;width:${width}px;height:${height}px;overflow:hidden;font-family:Rubik,system-ui,sans-serif;color:#fff}
    .bg{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
    .shade{position:absolute;inset:0;background:linear-gradient(0deg,#0b1d33f5 24%,#0b1d3300 46%)}
    .brand{position:absolute;left:0;right:0;bottom:${px(22)};display:flex;align-items:center;justify-content:center;gap:${px(26)}}
    .icon{width:${px(124)};height:${px(124)};border-radius:${px(26)};box-shadow:0 ${px(8)} ${px(30)} #0006}
    h1{margin:0;font-weight:800;font-size:${px(64)};line-height:1;border-left:${px(10)} solid #fecc02;padding-left:${px(16)}}
    p{margin:${px(12)} 0 0 ${px(26)};font-weight:500;font-size:${px(26)};color:#fecc02;white-space:nowrap;line-height:1.2}</style>
    <img class="bg" src="${shot}"><div class="shade"></div>
    <div class="brand"><img class="icon" src="${ICON}"><div><h1>Svenska Rallyt</h1><p>${line}</p></div></div>`);
  await sheet.evaluate(() => document.fonts.ready);
  await sheet.screenshot({ path: file, type: "jpeg", quality: 92 });
  await sheet.close();
}

async function main() {
  const server = spawn(process.execPath, [path.join(__dirname, "serve.js"), String(PORT)], { stdio: "ignore" });
  const args = ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"];
  let browser = null;
  try {
    browser = await chromium.launch({ args, ...(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {}) });
    for (let k = 0; k < 50; k++) { try { await fetch(BASE); break; } catch (_) { await new Promise((ok) => setTimeout(ok, 100)); } }
    // the languages side by side: drawing at this size without a graphics card takes seconds a frame
    await Promise.all(LANGS.slice(0, ONLY ? 1 : 3).map(async (lang) => {
      const dir = path.join(OUT, lang);
      fs.rmSync(dir, { recursive: true, force: true });
      fs.mkdirSync(dir, { recursive: true });
      // 960×540 at twice the pixels: 1920×1080, with the HUD and menus at the size a phone shows them
      const page = await browser.newPage({ viewport: { width: 960, height: 540 }, deviceScaleFactor: 2 });
      page.setDefaultTimeout(300_000);
      page.on("pageerror", (e) => console.error(lang, e.message));
      await page.goto(BASE + "?lang=" + lang);
      await page.evaluate((lang) => {
        localStorage.clear(); localStorage.setItem("rallyt-lang", lang); localStorage.setItem("rallyt-extraljus", "off"); // the prize was won before
        localStorage.setItem("rallyt-garage", JSON.stringify({ points: 4200, cars: { Lodjur: { engine: 1, tyres: 2, spoiler: 1 } } }));
        localStorage.setItem("rallyt-settings", JSON.stringify({ quality: "high", autoQuality: false, smooth: false, fps: false, rivalCount: 0 }));
      }, lang);
      await page.reload();
      await page.waitForFunction(() => typeof mode !== "undefined" && mode === "menu" && figures && beasts);
      await page.evaluate(async () => { PHOTOS.forEach(surface); await arrived(60000); }); // the photo textures of every season
      await page.evaluate(() => document.fonts.ready);
      await page.evaluate(() => { const raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = (fn) => (fn === tick ? 0 : raf(fn)); }); // the game stands still between the scenes
      for (const [n, scene] of SCENES.entries()) {
        if (ONLY && !ONLY.includes(scene.name)) continue;
        await page.evaluate(() => { if (mode === "cup") { document.body.classList.remove("calm"); SETTINGS.calm = false; closeCup(); changeGarage((g) => { g.cup.run = null; }); } else if (mode !== "menu") toMenu(); });
        await page.evaluate(play, scene);
        await page.screenshot({ path: path.join(dir, `screenshot-${n + 1}-${scene.name}.jpg`), type: "jpeg", quality: 88 });
      }

      if (ONLY && !ONLY.includes("feature") && !ONLY.includes("banner")) return;
      // the feature graphic: the two neighbours of the intro (js/feud.js) above the icon, the name and a line of text
      await page.evaluate(() => toMenu());
      await page.evaluate(() => { setLevel("smaland", true); const sh = { ...INTRO_SHOTS[0], cap: "" }; sh.from = sh.to = [12.4, 1, 2.6]; sh.eye = [-2, 0, -0.1]; openIntro(null, [sh]); introReady(); const draw = renderer.render; renderer.render = () => {}; run(150, () => render(1, 1 / 60)); renderer.render = draw; });
      await page.addStyleTag({ content: "#hud, #tools, #map, #menu, #intro, .pad, #fps { display: none !important; }" });
      if (!ONLY || ONLY.includes("feature")) await card(page, browser, 1024, 500, 1, TAGLINE[lang], path.join(dir, "feature-graphic.jpg"));
      if (lang === "en" && (!ONLY || ONLY.includes("banner"))) {
        // the Snap Store's banner (3:1), drawn at half its size and twice the pixels, and what goes with it
        fs.mkdirSync(SNAP, { recursive: true });
        await card(page, browser, 960, 320, 2, TAGLINE.en, path.join(SNAP, "banner.jpg"));
        fs.copyFileSync(path.join(ROOT, "icons", "icon-512.png"), path.join(SNAP, "icon.png"));
        SCENES.forEach((scene, n) => {
          const from = path.join(dir, `screenshot-${n + 1}-${scene.name}.jpg`), k = SNAP_SHOTS.indexOf(scene.name);
          if (k >= 0 && fs.existsSync(from)) fs.copyFileSync(from, path.join(SNAP, `screenshot-${k + 1}-${scene.name}.jpg`));
        });
        console.log("Snap Store artwork in " + path.relative(ROOT, SNAP) + "/");
      }
      await page.close();
      console.log("store artwork in " + path.relative(ROOT, dir) + "/");
    }));
  } finally {
    if (browser) await browser.close();
    server.kill(); // also when the browser did not start, so the port is free again
  }
}

main().catch((e) => { console.error(e); process.exitCode = 1; });
