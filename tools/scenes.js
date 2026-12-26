// `npm run scenes [-- level …]`: the pictures of the loading screen, one per level, into icons/scenes/<level>.webp.
// They are frames of little films in the game itself (openIntro() in js/intro.js) at high quality, through Playwright.
// Look at them after a change to a level or to the graphics, and commit them. PW_CHROMIUM=/path/to/chrome as for the tests.
const path = require("path"), fs = require("fs"), { spawn } = require("child_process");
const { chromium } = require("@playwright/test");
const ROOT = path.join(__dirname, ".."), OUT = path.join(ROOT, "icons", "scenes"), PORT = 4196, JOBS = 3;
// (the neighbours' cars get newer along TOUR, js/data.js)
// per level a shot as in INTRO_SHOTS, and the moment of it (when, a share of its length)
const SHOTS = {
  smaland: { at: 0.31, cam: "front", cars: ["Igelkott", "Groda"], when: 0.45 },
  varmland: { at: "bridge", lead: 2.4, cam: "front", cars: ["Svan", "Björn"], when: 0.45 },
  jamtland: { at: 0.5, cam: "chase", cars: ["Bäver", "Järv"], when: 0.5 },
  dalarna: { at: "bridge", lead: 2.2, cam: "front", cars: ["Svan", "Björn"], when: 0.5 },
  abisko: { at: 0.1, cam: "front", cars: ["Falk", "Hermelin"], when: 0.45 },
  hogakusten: { at: "tunnel", lead: 3, cam: "portal", cars: ["Gulsparv", "Säl"], when: 0.45 },
  gotland: { at: 0.218, cam: "chase", cars: ["Älg", "Varg"], when: 0.5 },
  stekenjokk: { at: 0.774, cam: "chase", cars: ["Grönfink", "Rödhake"], when: 0.5 },
  trollhattan: { at: 0.0, cam: "side", camAt: 0.5, camOff: 7, cars: ["Hjort", "Mård"], when: 0.5 },
  goteborg: { at: 0.696, cam: "front", cars: ["Räv", "Uggla"], when: 0.5 },
  stockholm: { at: 0.004, cam: "chase", cars: ["Örn", "Svala"], when: 0.4 },
  osterlen: { at: 0.0075, cam: "chase", cars: ["Vildsvin", "Tjäder"], when: 0.4 },
  tannforsen: { at: 0.192, cam: "chase", cars: ["Bäver", "Järv"], when: 0.6 },
  dalsland: { at: 0.234, cam: "chase", cars: ["Grävling", "Lodjur"], when: 0.6 },
  falun: { at: 0.551, cam: "chase", cars: ["Svan", "Björn"], when: 0.6 },
  torsby: { at: 0.405, cam: "side", camAt: 0.4, camOff: -8, camUp: 2.6, cars: ["Gulsparv", "Säl"], when: 0.6 },
  bohuslan: { at: 0.384, cam: "side", camAt: 0.4, camOff: -7, camUp: 3, cars: ["Grävling", "Lodjur"], when: 0.6, wave: 1 },
  kiruna: { at: 0.2, cam: "side", camAt: 0.4, camOff: -8, camUp: 3.4, cars: ["Falk", "Hermelin"], when: 0.6 },
  oland: { at: 0.17, cam: "side", camAt: 0.45, camOff: 34, camUp: 2.5, cars: ["Älg", "Varg"], when: 0.72 },
  roslagen: { at: 0.012, cam: "chase", cars: ["Örn", "Svala"], when: 0.5 },
  gotakanal: { at: 0.533, cam: "chase", cars: ["Uggla", "Mård"], when: 0.5, boat: 59 },
  faro: { at: 0.553, cam: "chase", cars: ["Örn", "Svala"], when: 0.5 },
  haparanda: { at: 0.424, cam: "chase", cars: ["Falk", "Hermelin"], when: 0.5, ship: 232 },
  riksgransen: { at: 0.522, cam: "chase", cars: ["Falk", "Hermelin"], when: 0.5 },
  granna: { at: 0.639, cam: "front", cars: ["Räv", "Hjort"], when: 0.5 },
  arjeplog: { at: "jump", lead: 2.4, cam: "side", camAt: 0.62, camOff: 13.5, camUp: 2.6, cars: ["Falk", "Hermelin"], when: 0.6 }
};

// The photos between two levels in the intro and the outro, icons/film/<pic>.webp: the first picture of every shot with a `pic`
// (`npm run scenes -- film` makes only these). As wide as the widest screen: the sides are cut off on others, so photo and
// film are equally large everywhere. The shots they were made from are kept in shots.json, which a test compares.
const FILM = path.join(ROOT, "icons", "film"), WIDE = { width: 1440, height: 600 };
const filmShots = () => {
  const out = {}, last = { goteborg: DUEL.goteborg.cars.at(-1), trollhattan: DUEL.trollhattan.cars.at(-1) };
  for (const s of [INTRO_SHOTS, outroShots("goteborg", "goteborg", last), outroShots("trollhattan", "trollhattan", last)].flat()) if (s.pic) out[s.pic] = s;
  return out;
};

(async () => {
  const server = spawn(process.execPath, [path.join(__dirname, "serve.js"), String(PORT)], { stdio: "ignore" });
  try {
    fs.mkdirSync(OUT, { recursive: true });
    const keys = process.argv.slice(2).length ? process.argv.slice(2).filter((k) => k !== "film") : Object.keys(SHOTS);
    const film = !process.argv[2] || process.argv.includes("film"); let pics = null;
    await Promise.all(Array.from({ length: film ? JOBS : Math.min(JOBS, keys.length) }, async () => {
      const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"], ...(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {}) });
      const page = await browser.newPage({ viewport: { width: 1200, height: 600 }, serviceWorkers: "block" });
      for (let n = 0; ; n++) { try { await page.goto(`http://127.0.0.1:${PORT}/manifest.webmanifest`); break; } catch (e) { if (n > 50) throw e; await new Promise((r) => setTimeout(r, 100)); } }
      await page.evaluate(() => localStorage.setItem("rallyt-settings", JSON.stringify({ quality: "low", smooth: false })));
      await page.goto(`http://127.0.0.1:${PORT}/?lang=en`);
      await page.waitForFunction(() => mode === "menu" && figures && beasts, null, { timeout: 60000 });
      await page.evaluate(async () => { requestAnimationFrame = () => 0; SETTINGS.quality = "high"; applyQuality(true); PHOTOS.forEach(surface); await arrived(20000); });
      for (let key; (key = keys.shift());) {
        const url = await page.evaluate(async ([key, shot]) => {
          openIntro(null, [Object.assign({ lv: key, secs: 4, cap: "intro1" }, shot)]); introReady(); await arrived(20000); await new Promise((r) => setTimeout(r, 300));
          if (shot.wave) { const u = (shot.at + 0.012) * M, w = surfSpots.reduce((b, w) => (Math.abs(w.i - u) < Math.abs(b.i - u) ? w : b)); surfTime = () => shot.wave - w.ph; } // a wave ahead, so many seconds old
          if (shot.ship) chanTime = () => shot.ship; // the icebreaker beside the road
          if (shot.boat) canalTime = () => shot.boat; // the steamer up on the aqueduct
          const draw = renderer.render; renderer.render = () => {};
          for (let i = 0; i < shot.when * 240; i++) { stepIntro(); render(1, 1 / 60); }
          renderer.render = draw; render(1, 1 / 60); render(1, 0); // twice: lamps that went on (pop-ups) show from the next frame
          const url = renderer.domElement.toDataURL("image/webp", 0.72); endIntro(); return url;
        }, [key, SHOTS[key]]);
        fs.writeFileSync(path.join(OUT, key + ".webp"), Buffer.from(url.split(",")[1], "base64"));
        console.log(key, Math.round(url.length * 0.75 / 1024) + " KB");
      }
      if (film) {
        const shots = await page.evaluate(`(${filmShots})()`);
        if (!pics) { pics = Object.keys(shots); fs.mkdirSync(FILM, { recursive: true }); fs.writeFileSync(path.join(FILM, "shots.json"), JSON.stringify(shots, null, 1) + "\n"); }
        await page.setViewportSize(WIDE); await page.evaluate(() => resize());
        for (let pic; (pic = pics.shift());) {
          const url = await page.evaluate(async (shot) => {
            openIntro(null, [shot]); introReady(); await arrived(20000); await new Promise((r) => setTimeout(r, 300));
            render(0, 0); render(0, 0);
            const url = renderer.domElement.toDataURL("image/webp", 0.66); endIntro(); return url;
          }, shots[pic]);
          fs.writeFileSync(path.join(FILM, pic + ".webp"), Buffer.from(url.split(",")[1], "base64"));
          console.log("film", pic, Math.round(url.length * 0.75 / 1024) + " KB");
        }
      }
      await browser.close();
    }));
  } finally { server.kill(); }
})().catch((e) => { console.error(e); process.exit(1); });
