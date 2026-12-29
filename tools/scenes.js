// `npm run scenes [-- level …]`: the pictures of the loading screen, one per level, into icons/scenes/<level>.webp.
// They are frames of little films in the game itself (openIntro() in js/intro.js) at high quality, through Playwright.
// Look at them after a change to a level or to the graphics, and commit them. PW_CHROMIUM=/path/to/chrome as for the tests.
const path = require("path"), fs = require("fs"), { spawn } = require("child_process");
const { chromium } = require("@playwright/test");
const ROOT = path.join(__dirname, ".."), OUT = path.join(ROOT, "icons", "scenes"), PORT = 4196, JOBS = 3;
// Every picture is drawn DRAW times as large as the page and made smaller again, so its edges are smooth, and is written
// twice: <name>.webp in the size of the page and big/<name>.webp BIG times as large, for a big or sharp screen
// (scenePic() in js/loading.js). The ones in docs/rally/ only in the size of the page.
const DRAW = 4.8, BIG = 2.4;
// in the page: the picture as it is drawn now, `size` times as large as the page
function photo(size, quality) {
  const from = renderer.domElement, to = document.createElement("canvas"), x = to.getContext("2d");
  to.width = Math.round(innerWidth * size); to.height = Math.round(innerHeight * size);
  x.imageSmoothingQuality = "high"; x.drawImage(from, 0, 0, to.width, to.height); return to.toDataURL("image/webp", quality);
}
// from here on large pictures; back to small ones once it is taken, because the film before it needs none that large
function finest(on) {
  renderer.setPixelRatio(on ? DRAW : 1); const gl = renderer.getContext(), wide = Math.round(innerWidth * DRAW);
  if (on && Math.abs(gl.drawingBufferWidth - wide) > 1) throw new Error(`the browser draws ${gl.drawingBufferWidth} pixels wide, not ${wide}`);
}
function write(dir, name, [small, big]) {
  const out = [[dir, small]]; if (big) out.push([path.join(dir, "big"), big]);
  for (const [d, url] of out) { fs.mkdirSync(d, { recursive: true }); fs.writeFileSync(path.join(d, name + ".webp"), Buffer.from(url.split(",")[1], "base64")); }
  return out.map(([, url]) => Math.round(url.length * 0.75 / 1024) + " KB").join(" + ");
}
// On a stage of the neighbours' rally the two cars are those of that stage (DUEL in js/cup.js), so the picture goes with the
// story and with docs/neighbours-rally.md. In the two towns only cars of that town drive on the loading picture: that is why
// they have no part in it here.
// (the other cars get newer along TOUR, js/data.js)
// per level a shot as in INTRO_SHOTS, and the moment of it (when, a share of its length)
const SHOTS = {
  smaland: { at: 0.31, cam: "front", when: 0.45 },
  varmland: { at: "bridge", lead: 2.4, cam: "front", cars: ["Svan", "Björn"], when: 0.45 },
  jamtland: { at: 0.5, cam: "chase", cars: ["Bäver", "Järv"], when: 0.5 },
  dalarna: { at: "bridge", lead: 2.2, cam: "front", cars: ["Svan", "Björn"], when: 0.5 },
  abisko: { at: 0.1, cam: "front", cars: ["Falk", "Hermelin"], when: 0.45 },
  hogakusten: { at: "tunnel", lead: 3, cam: "portal", when: 0.45 },
  gotland: { at: 0.218, cam: "chase", cars: ["Älg", "Varg"], when: 0.5 },
  stekenjokk: { at: 0.774, cam: "chase", cars: ["Grönfink", "Rödhake"], when: 0.5 },
  trollhattan: { at: 0.0, cam: "side", camAt: 0.5, camOff: 7, cars: ["Hjort", "Mård"], when: 0.5 },
  goteborg: { at: 0.696, cam: "front", cars: ["Räv", "Uggla"], when: 0.5 },
  stockholm: { at: 0.004, cam: "chase", when: 0.4 },
  osterlen: { at: 0.0075, cam: "chase", when: 0.4 },
  tannforsen: { at: 0.192, cam: "chase", cars: ["Bäver", "Järv"], when: 0.6 },
  dalsland: { at: 0.234, cam: "chase", cars: ["Grävling", "Lodjur"], when: 0.6 },
  falun: { at: 0.551, cam: "chase", when: 0.6 },
  torsby: { at: 0.405, cam: "side", camAt: 0.4, camOff: -8, camUp: 2.6, cars: ["Gulsparv", "Säl"], when: 0.6 },
  bohuslan: { at: 0.384, cam: "side", camAt: 0.4, camOff: -7, camUp: 3, cars: ["Grävling", "Lodjur"], when: 0.6, wave: 1 },
  kiruna: { at: 0.2, cam: "side", camAt: 0.4, camOff: -8, camUp: 3.4, cars: ["Falk", "Hermelin"], when: 0.6 },
  oland: { at: 0.17, cam: "side", camAt: 0.45, camOff: 34, camUp: 2.5, cars: ["Älg", "Varg"], when: 0.72 },
  roslagen: { at: 0.012, cam: "chase", cars: ["Örn", "Svala"], when: 0.5 },
  gotakanal: { at: 0.533, cam: "chase", when: 0.5, boat: 59 },
  faro: { at: 0.553, cam: "chase", when: 0.5 },
  haparanda: { at: 0.424, cam: "chase", when: 0.5, ship: 232 },
  riksgransen: { at: 0.522, cam: "chase", when: 0.5 },
  granna: { at: 0.639, cam: "front", when: 0.5 },
  arjeplog: { at: "jump", lead: 2.4, cam: "side", camAt: 0.62, camOff: 13.5, camUp: 2.6, when: 0.6 }
};

// docs/rally/<level>.webp (`npm run scenes -- rally [level …]` makes only these): the two cars of every stage of the
// neighbours' rally side by side on the road, noses to the camera. at, lead: the place, as in a shot (what it gives the
// pack; ahead: metres further on), yaw: which way the camera looks (0 along the lap, 180 back, 90 to the left).
const RALLY = path.join(ROOT, "docs", "rally"), STAGES = {
  smaland: { at: 0.31, yaw: 180 },
  goteborg: { at: 0.696, yaw: 180 },
  trollhattan: { at: 0.0, yaw: 90, ahead: 50 },
  gotakanal: { at: 0.533, yaw: 0, ahead: 25, boat: 59 },
  granna: { at: 0.639, yaw: 180, ahead: 85 },
  osterlen: { at: 0.0075, yaw: 0, ahead: 60 },
  faro: { at: 0.553, yaw: 0, ahead: 20 },
  stockholm: { at: 0.004, yaw: 0 },
  falun: { at: 0.551, yaw: 0 },
  hogakusten: { at: "tunnel", lead: 3, yaw: 0 },
  arjeplog: { at: "jump", lead: 2.4, yaw: 0 },
  haparanda: { at: 0.424, yaw: 0, ahead: 20, ship: 232 },
  riksgransen: { at: 0.522, yaw: 0, ahead: 20 }
};
// in the page, once the shot stands still: the two cars and the camera in their places
function pose(shot) {
  const i0 = INTRO.plan.cars[0][0].i, i = ((Math.round(i0 + (shot.ahead || 0) / 2.5) % M) + M) % M, s = S[i], a = Math.atan2(s.tx, s.tz) + shot.yaw * Math.PI / 180;
  const f = [Math.sin(a), Math.cos(a)], at = (ahead, left) => { const x = s.x + f[0] * ahead + f[1] * left, z = s.z + f[1] * ahead - f[0] * left; return [x, heightAt(x, z, i), z]; };
  const off = shot.yaw % 180 ? -5 : 0; // looking across the road: then they stand in the middle of it
  INTRO.cars.forEach((c, k) => {
    const side = k ? -1 : 1, g = c.mesh.group, [x, y, z] = at(off + (k ? 5.6 : 4.8), side * 2.05); g.position.set(x, y + ROAD_UP, z); g.rotation.set(0, a + Math.PI + side * 0.6, 0);
    c.mesh.body.rotation.set(0, 0, 0); c.mesh.wheels[0].rotation.y = c.mesh.wheels[1].rotation.y = side * -0.3; g.updateMatrixWorld(true);
  });
  const [x, y, z] = at(off - 4, 0), [u, , w] = at(20, 0); camera.position.set(x, y + 1.75, z); camera.fov = 36; camera.updateProjectionMatrix(); camera.lookAt(u, y + 1.9, w); camera.updateMatrixWorld(true);
  if (headLight.intensity) { const [hx, hy, hz] = at(3, 0), [tx, , tz] = at(-20, 0); headLight.position.set(hx, hy + 0.9, hz); headLight.target.position.set(tx, hy, tz); headLight.target.updateMatrixWorld(); }
  stepSight(); renderer.render(scene, camera); renderer.render(scene, camera);
}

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
    const keys = process.argv.slice(2).length ? process.argv.slice(2).filter((k) => k !== "film" && k !== "rally") : Object.keys(SHOTS);
    if (process.argv.includes("rally")) { const some = keys.splice(0); keys.push(...(some.length ? some : Object.keys(STAGES)).map((k) => "rally/" + k)); }
    else if (!process.argv[2]) keys.push(...Object.keys(STAGES).map((k) => "rally/" + k));
    fs.mkdirSync(RALLY, { recursive: true });
    const film = !process.argv[2] || process.argv.includes("film"); let pics = null;
    await Promise.all(Array.from({ length: film ? JOBS : Math.min(JOBS, keys.length) }, async () => {
      const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"], ...(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {}) });
      const page = await browser.newPage({ viewport: { width: 1200, height: 600 }, serviceWorkers: "block" });
      for (let n = 0; ; n++) { try { await page.goto(`http://127.0.0.1:${PORT}/manifest.webmanifest`); break; } catch (e) { if (n > 50) throw e; await new Promise((r) => setTimeout(r, 100)); } }
      await page.evaluate(() => localStorage.setItem("rallyt-settings", JSON.stringify({ quality: "low", smooth: false })));
      await page.goto(`http://127.0.0.1:${PORT}/?lang=en`);
      await page.waitForFunction(() => mode === "menu" && figures && beasts, null, { timeout: 60000 });
      await page.evaluate(async () => { requestAnimationFrame = () => 0; SETTINGS.quality = "high"; applyQuality(true); PHOTOS.forEach(surface); await arrived(20000); });
      await page.evaluate(`DRAW = ${DRAW}; ${photo}; ${finest}`);
      for (let job; (job = keys.shift());) {
        const rally = job.startsWith("rally/"), key = job.replace("rally/", "");
        const urls = await page.evaluate(async ([key, shot, pose, big]) => {
          if (!shot.cars) { const k = CUPS.duel.stages.indexOf(key === "trollhattan" ? "goteborg" : key); shot.cars = [DUEL.goteborg.cars[k], DUEL.trollhattan.cars[k]]; }
          openIntro(null, [Object.assign({ lv: key, secs: 4, cap: "intro1" }, shot)]); introReady(); await arrived(20000); await new Promise((r) => setTimeout(r, 300));
          if (shot.wave) { const u = (shot.at + 0.012) * M, w = surfSpots.reduce((b, w) => (Math.abs(w.i - u) < Math.abs(b.i - u) ? w : b)); surfTime = () => shot.wave - w.ph; } // a wave ahead, so many seconds old
          if (shot.ship) chanTime = () => shot.ship; // the icebreaker beside the road
          if (shot.boat) canalTime = () => shot.boat; // the steamer up on the aqueduct
          const draw = renderer.render; renderer.render = () => {};
          for (let i = 0; i < shot.when * 240; i++) { stepIntro(); render(1, 1 / 60); }
          renderer.render = draw; finest(true); render(1, 1 / 60); render(1, 0); // twice: lamps that went on (pop-ups) show from the next frame
          if (pose) (0, eval)(pose)(shot);
          const urls = [photo(1, 0.72)]; if (!pose) urls.push(photo(big, 0.72)); finest(false); endIntro(); return urls;
        }, [key, rally ? { cam: "chase", when: 0.02, ...STAGES[key] } : SHOTS[key], rally ? `(${pose})` : "", BIG]);
        console.log(job, write(rally ? RALLY : OUT, key, urls));
      }
      if (film) {
        const shots = await page.evaluate(`(${filmShots})()`);
        if (!pics) { pics = Object.keys(shots); fs.mkdirSync(FILM, { recursive: true }); fs.writeFileSync(path.join(FILM, "shots.json"), JSON.stringify(shots, null, 1) + "\n"); }
        await page.setViewportSize(WIDE); await page.evaluate(() => resize());
        for (let pic; (pic = pics.shift());) {
          const urls = await page.evaluate(async ([shot, big]) => {
            openIntro(null, [shot]); introReady(); await arrived(20000); await new Promise((r) => setTimeout(r, 300));
            finest(true); render(0, 0); render(0, 0);
            const urls = [photo(1, 0.66), photo(big, 0.66)]; finest(false); endIntro(); return urls;
          }, [shots[pic], BIG]);
          console.log("film", pic, write(FILM, pic, urls));
        }
      }
      await browser.close();
    }));
  } finally { server.kill(); }
})().catch((e) => { console.error(e); process.exit(1); });
