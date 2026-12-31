// `npm run scenes [-- level …]`: the pictures of the loading screen, one per level, into icons/scenes/<level>.webp.
// They are frames of little films in the game itself (openIntro() in js/intro.js) at high quality, through Playwright.
// Look at them after a change to a level or to the graphics, and commit them. PW_CHROMIUM=/path/to/chrome as for the tests.
const path = require("path"), fs = require("fs"), { spawn } = require("child_process");
const { chromium } = require("@playwright/test");
const ROOT = path.join(__dirname, ".."), OUT = path.join(ROOT, "icons", "scenes"), PORT = 4196, JOBS = 3;
// Every picture is drawn DRAW times as large as the page and made smaller again, so its edges are smooth, and is written
// twice: <name>.webp in the size of the page and big/<name>.webp BIG times as large, for a big or sharp screen
// (scenePic() in js/loading.js). The ones in icons/rally/ only in that size: the game shows them before each stage of the neighbours' rally (trip.js).
const DRAW = 4.8, BIG = 2.4;
// in the page: the picture as it is drawn now, `size` times as large as the page
function scenePhoto(size, quality) {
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
// Neither town comes first: the car nearest the camera is from Göteborg on half of the pictures and from Trollhättan on the
// other half (swap: the two change places; cars, and the pair of a stage, are written Göteborg first).
// per level a shot as in INTRO_SHOTS, and the moment of it (when, a share of its length)
const SHOTS = {
  smaland: { at: 0.31, cam: "front", when: 0.45 },
  varmland: { at: "bridge", lead: 2.4, cam: "front", cars: ["Svan", "Björn"], when: 0.45 },
  jamtland: { at: 0.5, cam: "chase", cars: ["Bäver", "Järv"], when: 0.5, swap: true },
  dalarna: { at: "bridge", lead: 2.2, cam: "front", cars: ["Svan", "Björn"], when: 0.5 },
  abisko: { at: 0.1, cam: "front", cars: ["Falk", "Hermelin"], when: 0.45 },
  hogakusten: { at: "tunnel", lead: 3, cam: "portal", when: 0.45 },
  gotland: { at: 0.218, cam: "chase", cars: ["Älg", "Varg"], when: 0.5, swap: true },
  stekenjokk: { at: 0.774, cam: "chase", cars: ["Grönfink", "Rödhake"], when: 0.5 },
  trollhattan: { at: 0.0, cam: "side", camAt: 0.5, camOff: 7, cars: ["Hjort", "Mård"], when: 0.5 },
  goteborg: { at: 0.696, cam: "front", cars: ["Räv", "Uggla"], when: 0.5 },
  stockholm: { at: 0.004, cam: "chase", when: 0.4 },
  osterlen: { at: 0.0075, cam: "chase", when: 0.4, swap: true },
  tannforsen: { at: 0.192, cam: "chase", cars: ["Bäver", "Järv"], when: 0.6 },
  dalsland: { at: 0.234, cam: "chase", cars: ["Grävling", "Lodjur"], when: 0.6 },
  falun: { at: 0.551, cam: "chase", when: 0.6, swap: true },
  torsby: { at: 0.405, cam: "side", camAt: 0.4, camOff: -8, camUp: 2.6, cars: ["Gulsparv", "Säl"], when: 0.6 },
  bohuslan: { at: 0.384, cam: "side", camAt: 0.4, camOff: -7, camUp: 3, cars: ["Grävling", "Lodjur"], when: 0.6, wave: 1 },
  kiruna: { at: 0.2, cam: "side", camAt: 0.4, camOff: -8, camUp: 3.4, cars: ["Falk", "Hermelin"], when: 0.6 },
  oland: { at: 0.17, cam: "side", camAt: 0.45, camOff: 34, camUp: 2.5, cars: ["Älg", "Varg"], when: 0.72 },
  roslagen: { at: 0.012, cam: "chase", cars: ["Örn", "Svala"], when: 0.5, swap: true },
  gotakanal: { at: 0.533, cam: "chase", when: 0.5, boat: 59, swap: true },
  faro: { at: 0.553, cam: "chase", when: 0.5 },
  haparanda: { at: 0.424, cam: "chase", when: 0.5, ship: 232, swap: true },
  riksgransen: { at: 0.522, cam: "chase", when: 0.5 },
  granna: { at: 0.639, cam: "front", when: 0.5 },
  arjeplog: { at: 0.27, cam: "chase", when: 0.5 } // the ice road over the lake (from the side over a jump the kicker was out of sight and the car seemed to float)
};

// icons/rally/<level>.webp (`npm run scenes -- rally [level …]` makes only these): the two cars of every stage of the
// neighbours' rally side by side on the road, noses to the camera. at, lead: the place, as in a shot (what it gives the
// pack; ahead: metres further on), yaw: which way the camera looks (0 along the lap, 180 back, 90 to the left).
const RALLY = path.join(ROOT, "icons", "rally"), STAGES = {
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
// icons/caravan/<level>.webp (`npm run scenes -- caravan [level …]` makes only these): a moment of the caravan race on each
// of its tracks, for its story: the opponents come towards the camera and one caravan is going over (tip: whose, from the
// front; -1: nobody's). seed: which opponents; ahead, side, up: where the camera stands, metres from the first of them. at: how far round the lap they
// start.
const VANS = path.join(ROOT, "icons", "caravan"), VAN_SHOTS = {
  smaland: { seed: 33, secs: 6, ahead: 8, side: 3.9, up: 1.4, tip: 0, hit: 1, car: "Uggla" },
  granna: { at: 0.66, seed: 7, secs: 8, ahead: 10, side: 3.6, up: 1.6, tip: 1, hit: 1, car: "Varg" },
  gotland: { seed: 21, secs: 16, ahead: 10, side: -3.6, up: 1.5, tip: 0, hit: -1, car: "Lodjur" },
  dalarna: { at: 0.12, seed: 5, secs: 14, ahead: 10, side: 3.6, up: 1.5, tip: -1, hit: 1, car: "Älg" }
};
async function vans([lv, { at = 0, seed, secs, ahead, side, up, tip, hit, car }]) {
  let x = seed; const chance = Math.random; Math.random = () => ((x = (x * 16807) % 2147483647) - 1) / 2147483646;
  try {
    localStorage.removeItem("rallyt-garage"); setLevel(lv, true); setCar(CARS.findIndex((c) => c.name === car)); cupBegin("caravan"); cupNext = cupRead().run; await arrived(20000);
    beginRace(lv, ["me"], ""); countdown = 0; st.running = true; pollInput = () => {};
    if (at) RIVALS.forEach((r, k) => { r.s += at * rivalRoad().lap; r.y = null; rivalAt(r); r.px = r.x; r.py = r.y; r.pz = r.z; r.ph = r.h; clearVan(r); placeVan(r, k); }); // further round the lap
    run(Math.round(secs * 60));
    const order = [...RIVALS].sort((a, b) => b.s - a.s), f = order[0], m = order[1];
    if (tip >= 0) { const q = order[tip], v = q.van; let n = 0; pushVan(q, Math.cos(v.h) * hit, -Math.sin(v.h) * hit, v.m * 11, v.x, v.z, 0); while (Math.abs(v.roll) < 0.5 && n++ < 60) run(1); }
    finest(true); render(1, 1 / 60); render(1, 0);
    const i = f.i, s = S[(i + Math.round(ahead / Math.hypot(S[i + 1].x - S[i].x, S[i + 1].z - S[i].z))) % M], X = s.x + s.nx * side, Z = s.z + s.nz * side;
    camera.position.set(X, heightAt(X, Z, i) + up, Z); camera.fov = 36; camera.updateProjectionMatrix(); camera.lookAt((f.x + m.x) / 2, f.y + 1.2, (f.z + m.z) / 2); camera.updateMatrixWorld(true);
    sky.position.copy(camera.position); stepTreePics(); stepSight(); renderer.render(scene, camera); renderer.render(scene, camera);
    const urls = [scenePhoto(1, 0.72)]; finest(false); toMenu(); return urls;
  } finally { Math.random = chance; }
}
// in the page, once the shot stands still: the two cars and the camera in their places
function pose(shot) {
  const i0 = INTRO.plan.cars[0][0].i, i = ((Math.round(i0 + (shot.ahead || 0) / 2.5) % M) + M) % M, s = S[i], a = Math.atan2(s.tx, s.tz) + shot.yaw * Math.PI / 180;
  const f = [Math.sin(a), Math.cos(a)], at = (ahead, left) => { const x = s.x + f[0] * ahead + f[1] * left, z = s.z + f[1] * ahead - f[0] * left; return [x, heightAt(x, z, i), z]; };
  const off = shot.yaw % 180 ? -5 : 0; // looking across the road: then they stand in the middle of it
  INTRO.cars.forEach((c, k) => {
    const side = k ? -1 : 1, g = c.mesh.group, [x, y, z] = at(off + (k ? 5.6 : 4.8), side * 2.05); g.position.set(x, y, z); g.rotation.set(0, a + Math.PI + side * 0.6, 0); tiltCar(g, i, 1); // along the slope, as in a race
    c.mesh.body.rotation.set(0, 0, 0); c.mesh.wheels[0].rotation.y = c.mesh.wheels[1].rotation.y = side * -0.3; g.updateMatrixWorld(true);
  });
  const [x, y, z] = at(off - 4, 0), [u, , w] = at(20, 0); camera.position.set(x, y + 1.75, z); camera.fov = 36; camera.updateProjectionMatrix(); camera.lookAt(u, y + 1.9, w); camera.updateMatrixWorld(true);
  if (headLight.intensity) { const [hx, hy, hz] = at(3, 0), [tx, , tz] = at(-20, 0); headLight.position.set(hx, hy + 0.9, hz); headLight.target.position.set(tx, hy, tz); headLight.target.updateMatrixWorld(); }
  stepSight(); renderer.render(scene, camera); renderer.render(scene, camera);
}

// icons/scenes/feud.webp (`npm run scenes -- feud` makes only this one): the picture the game starts with, the two neighbours
// on the road in Småland, each before the car of his town. The place is laid out while the level is built, in the page.
const FEUD_PAGE = { width: 1440, height: 810 }, FEUD_U = 0.4, FEUD_CARS = ["Älg", "Varg"];
function feudBuild([u, cars]) {
  const own = placeFeud; let set = null;
  // a: metres along the road, to the right in the picture; p: towards the camera, the middle of the road at R
  placeFeud = (w, add) => {
    const at = feudRoom(w, u, 1, { a: 9, front: 5, back: -7, off: 8.4 }, 1.4, 2), { to, road } = at, R = 8.4 + W / 2;
    for (const p of [R + 5, R + 11, R + 17]) for (const a of [-9, 0, 9]) w.keep.push({ x: to(p, a)[0], z: to(p, a)[1], r: 6 }); // nothing before the camera
    const g = add(new THREE.Group()), [hx, hz] = to(0.2, 0.4), man = (k, a) => feudMan(...to(R, a), road + (k ? -1 : 1) * (Math.PI / 2 - 0.35), k ? "trollhattan" : "goteborg", k, false);
    house(hx, hz, road + Math.PI / 2, 1, groundY(hx, hz), 0, false); man(0, -0.72); man(1, 0.78);
    const still = (geo, m, p, a, y = 0, turn = 0) => { const [x, z] = to(p, a), o = new THREE.Mesh(geo, m); o.position.set(x, groundY(x, z) + y, z); o.rotation.y = road + turn; o.castShadow = o.receiveShadow = true; g.add(o); return o; };
    still(new THREE.CylinderGeometry(0.05, 0.08, 8, 12), mat(0xf4f4f0), 5.6, -5, 4); addFlag(g, ...(([x, z]) => [x, groundY(x, z) + 7.9, z])(to(5.6, -5)), 2.9, 1.85, 0); const flag = life.flags[life.flags.length - 1];
    still(new THREE.CylinderGeometry(0.04, 0.04, 2.8, 8), mat(0x9aa0a4), 6.6, 5.1, 1.4); still(new THREE.CircleGeometry(0.55, 40), mat(0xffffff, { map: feudSign(), roughness: 0.5 }), 6.65, 5.1, 2.6);
    for (const [p, a, turn] of [[3.6, 9, -1.15], [-3, 5.9, -0.7]]) { const [x, z] = to(p, a); elk(x, z, road + turn, groundY(x, z)); }
    // lupins along the wall
    const cols = [0x8a5cc9, 0xc768b8, 0x6f63d6, 0xf2eef8, 0xe88fc6], r = ownRnd(5), n = 46, spike = new THREE.InstancedMesh(crossGeo(0.36, 1.05, 2), leafMat("lupin", 0xffffff, {}), n), leaf = new THREE.InstancedMesh(crossGeo(1.05, 0.55, 3), leafMat("hands", 0xffffff, {}), n), c = new THREE.Color();
    for (let i = 0; i < n; i++) {
      const [x, z] = to(5 + r() * 1.5, -3.6 + r() * 11.5), k = 0.8 + r() * 0.5, y = groundY(x, z); dummy.rotation.set(0, r() * 6, 0); dummy.scale.setScalar(k);
      dummy.position.set(x, y + 0.38 * k, z); dummy.updateMatrix(); spike.setMatrixAt(i, dummy.matrix); spike.setColorAt(i, c.setHex(cols[Math.floor(r() * 5)])); dummy.position.y = y - 0.03; dummy.updateMatrix(); leaf.setMatrixAt(i, dummy.matrix);
    }
    g.add(spike, leaf); set = { to, road, R, i: at.i, g, flag };
  };
  const walls = LEVELS.smaland.walls; LEVELS.smaland.walls = []; // no fence in the way
  buildWorld("smaland"); LEVELS.smaland.walls = walls; placeFeud = own;
  const { to, road, R, i, g, flag } = set, floor = (p, a) => { const [x, z] = to(p, a); return [x, heightAt(x, z, i) + ROAD_UP, z]; };
  cars.forEach((name, k) => {
    const m = makeCar(CARS.find((d) => d.name === name)), e = k ? 1 : -1; m.group.position.set(...floor(R - 0.4, e * 3.9)); m.group.rotation.y = road - e * 1.02; m.wheels[0].rotation.y = m.wheels[1].rotation.y = e * 0.2; g.add(m.group);
  });
  const cat = catShape(0), fur = mat(0xffffff, { vertexColors: true }), puss = new THREE.Group(); // it has heard it all before
  for (const [k, y, z, turn] of [["body", 0, 0, 0], ["head", 0.32, 0.05, 0], ["tail", 0.06, -0.15, 1.35]]) { const o = new THREE.Mesh(cat[k], fur); o.position.set(0, y, z); o.rotation.x = turn; o.castShadow = true; puss.add(o); }
  puss.position.set(...floor(R + 1.1, 0.02)); puss.rotation.y = road; puss.scale.setScalar(1.7); g.add(puss);
  for (const p of life.feud.men) { p.y = floor(R, 0)[1]; p.go = () => { p.reach = 0; p.greet = false; }; }
  window.feudSet = { to, floor, R, u: i / M, flag, road };
}
function feudLook() {
  const { to, floor, R, flag, road } = feudSet, [x, y, z] = floor(R, 0), [cx, cz] = to(R + 15.5, 0.3), [lx, lz] = to(R - 5, 0);
  INTRO.cars.forEach((c) => (c.mesh.group.visible = false)); camera.position.set(cx, y + 2.1, cz); camera.fov = 34; camera.updateProjectionMatrix(); camera.lookAt(lx, y + 3.45, lz); camera.updateMatrixWorld(true);
  sun.position.add(new THREE.Vector3(x, y, z).sub(sun.target.position)); sun.target.position.set(x, y, z); sun.target.updateMatrixWorld(); sun.updateMatrixWorld();
  // the flag flies to the right, whatever the wind
  const e = flag.geo.attributes.position; flag.pivot.rotation.set(0, road, 0); for (let i = 0; i < e.count; i++) { const u = flag.base[i * 3]; e.setXYZ(i, u * 0.97, flag.base[i * 3 + 1] - 0.05 * u + 0.05 * Math.sin(u * 2.6), 0.16 * u * Math.sin(u * 2.6 + 0.5)); } e.needsUpdate = true; flag.geo.computeVertexNormals();
  life.people.grp.visible = true; posePeople(0, x, z); stepCrowd(); stepTreePics(); stepSight(); renderer.render(scene, camera); renderer.render(scene, camera);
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
    const keys = process.argv.slice(2).length ? process.argv.slice(2).filter((k) => k !== "film" && k !== "rally" && k !== "caravan") : [...Object.keys(SHOTS), "feud"];
    if (process.argv.includes("caravan")) { const some = keys.splice(0); keys.push(...(some.length ? some : Object.keys(VAN_SHOTS)).map((k) => "caravan/" + k)); }
    else if (process.argv.includes("rally")) { const some = keys.splice(0); keys.push(...(some.length ? some : Object.keys(STAGES)).map((k) => "rally/" + k)); }
    else if (!process.argv[2]) keys.push(...Object.keys(STAGES).map((k) => "rally/" + k), ...Object.keys(VAN_SHOTS).map((k) => "caravan/" + k));
    fs.mkdirSync(RALLY, { recursive: true });
    const film = !process.argv[2] || process.argv.includes("film"); let pics = null;
    await Promise.all(Array.from({ length: film ? JOBS : Math.min(JOBS, keys.length) }, async () => {
      const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"], ...(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {}) });
      const page = await browser.newPage({ viewport: { width: 1200, height: 600 }, serviceWorkers: "block" });
      for (let n = 0; ; n++) { try { await page.goto(`http://127.0.0.1:${PORT}/manifest.webmanifest`); break; } catch (e) { if (n > 50) throw e; await new Promise((r) => setTimeout(r, 100)); } }
      await page.evaluate(() => localStorage.setItem("rallyt-settings", JSON.stringify({ quality: "low", smooth: false })));
      await page.goto(`http://127.0.0.1:${PORT}/?lang=en`);
      await page.waitForFunction(() => mode === "menu" && figures && beasts, null, { timeout: 60000 });
      await page.evaluate(() => { requestAnimationFrame = () => 0; SETTINGS.quality = "high"; applyQuality(true); Object.keys(SURFACES).forEach(surface); });
      await page.evaluate(`DRAW = ${DRAW}; ${scenePhoto}; ${finest}`);
      for (let job; (job = keys.shift());) {
        if (job === "feud") {
          await page.setViewportSize(FEUD_PAGE); await page.evaluate(() => resize());
          await page.evaluate(`(${feudBuild})(${JSON.stringify([FEUD_U, FEUD_CARS])})`);
          const urls = await page.evaluate(async ([look, big]) => {
            openIntro(null, [{ lv: "smaland", at: feudSet.u, cam: "chase", secs: 4, cap: "intro1", cars: ["Älg", "Varg"] }]); introReady(); await arrived(20000); await new Promise((r) => setTimeout(r, 300));
            finest(true); render(0, 0); (0, eval)(look)(); const urls = [scenePhoto(1, 0.76), scenePhoto(big, 0.7)]; finest(false); endIntro(); worldOk = false; return urls;
          }, [`(${feudLook})`, 2]);
          console.log(job, write(OUT, job, urls)); await page.setViewportSize({ width: 1200, height: 600 }); await page.evaluate(() => resize()); continue;
        }
        if (job.startsWith("caravan/")) { const key = job.slice(8), shot = { ...VAN_SHOTS[key], ...JSON.parse(process.env.SHOT || "{}") }; console.log(job, write(VANS, key, await page.evaluate(`(${vans})(${JSON.stringify([key, shot])})`))); continue; }
        const rally = job.startsWith("rally/"), key = job.replace("rally/", "");
        const urls = await page.evaluate(async ([key, shot, pose, big]) => {
          if (!shot.cars) { const k = CUPS.duel.stages.indexOf(key === "trollhattan" ? "goteborg" : key); shot.cars = [DUEL.goteborg.cars[k], DUEL.trollhattan.cars[k]]; ["goteborg", "trollhattan"].forEach((town, n) => { CARS.find((c) => c.name === shot.cars[n]).plate = duelPlate(town, shot.cars[n]); }); }
          if (shot.swap) shot.cars.reverse();
          openIntro(null, [Object.assign({ lv: key, secs: 4, cap: "intro1" }, shot)]); introReady(); await arrived(20000); await new Promise((r) => setTimeout(r, 300));
          if (shot.wave) { const u = (shot.at + 0.012) * M, w = surfSpots.reduce((b, w) => (Math.abs(w.i - u) < Math.abs(b.i - u) ? w : b)); surfTime = () => shot.wave - w.ph; } // a wave ahead, so many seconds old
          if (shot.ship) chanTime = () => shot.ship; // the icebreaker beside the road
          if (shot.boat) canalTime = () => shot.boat; // the steamer up on the aqueduct
          stepTreePics(); // the pictures of the trees in the distance are taken once: not while nothing is drawn, or they stay empty
          const draw = renderer.render; renderer.render = () => {};
          for (let i = 0; i < shot.when * 240; i++) { stepIntro(); render(1, 1 / 60); }
          renderer.render = draw; finest(true); render(1, 1 / 60); render(1, 0); // twice: lamps that went on (pop-ups) show from the next frame
          if (pose) (0, eval)(pose)(shot);
          const urls = [scenePhoto(1, 0.72)]; if (!pose) urls.push(scenePhoto(big, 0.72)); finest(false); endIntro(); return urls;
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
            const urls = [scenePhoto(1, 0.66), scenePhoto(big, 0.66)]; finest(false); endIntro(); return urls;
          }, [shots[pic], BIG]);
          console.log("film", pic, write(FILM, pic, urls));
        }
      }
      await browser.close();
    }));
  } finally { server.kill(); }
})().catch((e) => { console.error(e); process.exit(1); });
