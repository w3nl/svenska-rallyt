// @license magnet:?xt=urn:btih:1f739d935676111cfff4b4693e3816e664797050&dn=gpl-3.0.txt GPL-3.0
// Svenska Rallyt: the intro, a short film made in the game's own world (mode "intro"). It tells the story of the two
// neighbours (js/feud.js), one for the cars of Göteborg and one for those of Trollhättan, who settle their quarrel in a
// rally through Sweden, each time in a newer car than the other's; you meet them again in the levels. A handful of shots with their cars driving, filmed by a camera of its own kind (from a drone,
// from beside the road, from in front, from behind, rising up at the end), with a caption, and then the name of the
// game. The film cars are no physics: before a shot starts their whole way is worked out (filmPlan()), at the game's
// fixed step, so every frame can be drawn again exactly (the promo video, tools/promo-video.js, films them too).
// It plays the first time Start is pressed on your own (wantIntro(), localStorage 'rallyt-intro'), and again with
// 🎬 Intro in the menu. Any key, tap, click or controller button skips it (skipIntro()).

// A shot: the level, where on the lap the cars are (lap fraction `at`, or "bridge"/"tunnel"/"ice"/"jump": the first
// bridge, tunnel, stretch of ice road or jump past a fifth of the lap, which the leading car reaches `lead` seconds
// into the shot; or "feud": the two neighbours, with the camera `still`, which goes from `from` to `to` and looks at `eye`,
// each [metres towards the road, metres along it, height] seen from where they stand; no car drives there), how long, the camera (see introCam(); for the side camera `camAt` the share of the shot where the
// leader passes it, `camOff` how far beside the road and `camUp` how high it stands), the
// cars (names in CARS, the first leads), the caption (a key in STR) and `title` for the last shot, under which the
// game's name appears. Shots on the same level follow each other, so it is built once (the big stages take a while).
// In Trollhättan and Göteborg only cars in the spirit of those built in that town drive (HOME_CARS), in the videos too.
// Between two levels the next one's photo (scenePic()) fades in over the end of the shot, the level is built under it a
// few milliseconds per picture (introLoads()), and the photo fades into the film again: it never stands still on black.
const HOME_CARS = {
  trollhattan: ["Lodjur", "Mård", "Hjort", "Varg", "Tjäder", "Svala", "Järv", "Björn", "Säl", "Rödhake", "Hermelin", "Groda"],
  goteborg: ["Uggla", "Räv", "Älg", "Örn", "Svan", "Gulsparv", "Falk", "Grönfink", "Bäver", "Igelkott", "Grävling", "Vildsvin"]
};
const AWAY_CARS = ["Kungsfiskare", "Hare"]; // built in a town that is no level, or abroad: never filmed in the two above
const INTRO_SHOTS = [
  { lv: "smaland", at: "feud", secs: 4.8, cam: "still", from: [19, 5, 4.6], to: [12, 1.5, 2.6], eye: [-2, 0, 1.6], cars: ["Igelkott"], cap: "story1" },
  { lv: "smaland", at: "feud", secs: 4.6, cam: "still", from: [7.6, -0.7, 2.1], to: [6, 0.35, 1.75], eye: [1.4, 0, 1.15], cars: ["Igelkott"], cap: "story2" },
  { lv: "smaland", at: 0.31, secs: 4.2, cam: "front", cars: ["Igelkott", "Groda"], cap: "story3" },
  { lv: "goteborg", at: 0.688, secs: 4, cam: "front", cars: ["Räv", "Uggla"], cap: "story4" },
  { lv: "trollhattan", at: 0.005, secs: 3.8, cam: "front", cars: ["Hjort", "Mård"], cap: "story5" },
  { lv: "osterlen", at: "feud", secs: 4.4, cam: "still", from: [12, -5, 2.6], to: [9, 2, 1.9], eye: [0, 0, 1.1], cars: ["Vildsvin"], cap: "story7" },
  { lv: "hogakusten", at: "tunnel", lead: 3, secs: 4.2, cam: "portal", cars: ["Svan", "Björn"], cap: "story6" },
  { lv: "arjeplog", at: "jump", lead: 2.4, secs: 4.4, cam: "side", camAt: 0.62, camOff: 13.5, camUp: 2.6, cars: ["Bäver", "Järv"], cap: "story8" },
  { lv: "arjeplog", at: "feud", secs: 4.8, cam: "still", from: [9, -5, 1.7], to: [11, 3, 2.6], eye: [0, 0, 1], cars: ["Falk"], cap: "story9" },
  { lv: "riksgransen", at: 0.522, secs: 6, cam: "crane", cars: ["Hermelin", "Falk"], cap: "story10", title: true }
];
// The outro, after the neighbours' rally (cup.js), as it really ended: `won` is the town that was right, `you` the one you
// drove for, `cars` the last cars by town. Together home from the end of the road, a flag that comes down, and the next
// morning a new car from neither town. `after` (feudAfter() in feud.js) changes what is to be seen at the houses.
const OUTRO_NEW = "Kungsfiskare"; // in AWAY_CARS
function outroShots(won, you, cars) {
  const lost = won === "goteborg" ? "trollhattan" : "goteborg", w = won === "goteborg" ? 0 : 1, e = w ? -1 : 1; // e: the loser's side of the fence
  const pair = [cars[won], cars[lost]], last = [cars.goteborg, cars.trollhattan], then = last.slice(); then[1 - w] = OUTRO_NEW;
  const vars = { town: FEUD_TOWNS[won], other: FEUD_TOWNS[lost], foe: DUEL[duelOther(you)].name }, flag = { won: w, cars: last, act: "flag" }, fresh = { won: w, cars: then, act: "new" };
  return [
    { lv: "riksgransen", at: 0.969, secs: 4.8, cam: "front", cars: pair, cap: "outro1", vars },
    { lv: "hogakusten", at: 0.75, secs: 4.8, cam: "drone", cars: pair, cap: "outro2" },
    { lv: "smaland", at: "feud", secs: 6, cam: "still", from: [15, e * 4, 3.4], to: [10, e * 2.5, 2.2], eye: [-3, e * 1.2, 2.4], cars: [cars[won]], cap: won === you ? "outro3" : "outro3you", vars, after: flag },
    { lv: "smaland", at: "feud", secs: 4.6, cam: "still", from: [8, e * 9.5, 1.6], to: [7.5, e * 6.5, 1.5], eye: [0, e * 4, 0.8], cars: [cars[won]], cap: "outro4", after: fresh },
    { lv: "smaland", at: "feud", secs: 5, cam: "still", from: [9, -e * 1, 2.2], to: [14, e * 1, 3.2], eye: [-0.5, e * 1.5, 1.2], cars: [cars[won]], cap: "outro5", vars, after: fresh },
    { lv: "smaland", at: 0.31, secs: 6, cam: "crane", cars: [OUTRO_NEW, cars[won]], cap: "outro6", title: true }
  ];
}
const INTRO_FADE = 0.4;  // seconds of fading from and to black at the edges of a shot
const INTRO_MELT = 0.6;  // seconds in which the photo of a level gives way to the film, and the other way round
const INTRO_HOLD = 900;  // ms the photo stays at least, so it never flashes by
const INTRO_WARM = 2000; // ms of warming up (warmUp() in main.js) at most
const INTRO_GAP = 13;    // metres between the cars of the pack
const INTRO_LEN = INTRO_SHOTS.reduce((n, s) => n + Math.round(s.secs * 60), 0); // the whole film, in steps

// the film: which shot, the step in it, the cars (mesh and planned way) and what to do afterwards
let INTRO = null;

function wantIntro() {
  if (typeof netOn === "function" && netOn()) return false;
  try { return !localStorage.getItem("rallyt-intro"); } catch (_) { return false; }
}

// shots: another list of shots to play (the promo video films its own); INTRO_SHOTS by default
function openIntro(then, shots) {
  if (INTRO || (typeof netOn === "function" && netOn())) return;
  INTRO = { i: -1, n: 0, at: performance.now(), then: then || null, back: level, cars: [], cam: null, shots: shots || INTRO_SHOTS };
  clearTimeout(pickT); pickT = covered = 0; hideLoading();
  mode = "intro";
  document.body.classList.add("inmenu", "inintro");
  showPanel(null);
  opt("intro", (el) => (el.hidden = false));
  introShot(0);
}

// the next shot: its level, its cars and their whole way
function introShot(i) {
  introClear();
  INTRO.i = i; INTRO.n = 0; INTRO.cam = null; INTRO.camSet = false; INTRO.plan = null;
  const sh = INTRO.shots[i], prev = INTRO.shots[i - 1];
  // a level of its own: its photo is there (the shot before faded it in), and stays until the level is
  INTRO.photo = !prev || prev.lv !== sh.lv; INTRO.wait = performance.now();
  if (INTRO.photo) introPhoto(sh.lv, 1);
  opt("introCap", (el) => { el.textContent = sh.cap ? t(sh.cap, sh.vars) : ""; el.style.opacity = "0"; });
  opt("introTitle", (el) => { el.hidden = !sh.title; el.style.opacity = "0"; });
  if (!worldReady(sh.lv)) beginWorld(sh.lv); else if (!INTRO.photo) introStage();
}
function introPhoto(lv, k) {
  opt("introPic", (el) => {
    if (lv && el.getAttribute("src") !== scenePic(lv)) { el.setAttribute("src", scenePic(lv)); el.style.animation = "none"; void el.offsetWidth; el.style.animation = ""; }
    el.style.opacity = String(Math.max(0, Math.min(1, k)));
  });
}
// while the photo is there: a piece of the level, then the cars, then the materials; true as long as it takes (tick())
function introLoads() {
  if (!INTRO || (INTRO.plan && !INTRO.wait)) return false;
  const ms = performance.now() - INTRO.wait;
  if (typeof engineVoice === "function") engineVoice(ENGINES.i4, ENGINES.i4.idle, 0, 0);
  opt("introFade", (el) => (el.style.opacity = "0"));
  opt("introCap", (el) => (el.style.opacity = String(el.textContent ? Math.min(1, ms / 350) : 0)));
  if (!INTRO.plan) { if (ms > 60 && workWorld(LAY_MS)) { introStage(); INTRO.warm = performance.now(); } return true; }
  if (warmLeft() && performance.now() - INTRO.warm < INTRO_WARM) { warmSome(); return true; }
  if (ms < INTRO_HOLD) return true;
  INTRO.wait = 0;
  render(0, 0); // the first whole picture takes longest: under the photo still
  return true;
}
// the same all at once, for whoever cannot wait (the tests and the video step the film themselves)
function introReady() {
  if (!INTRO) return;
  workWorld(Infinity);
  if (!INTRO.plan) introStage();
  INTRO.wait = 0;
}
// the level is there: the cars and their whole way
function introStage() {
  const sh = INTRO.shots[INTRO.i];
  if (typeof resetDebris === "function") resetDebris();
  INTRO.plan = filmPlan(sh);
  if (sh.after) INTRO.undo = feudAfter(sh.after);
  INTRO.cars = sh.cars.map((name) => {
    const def = CARS.find((c) => c.name === name) || CARS[0], mesh = makeCar(def);
    mesh.group.visible = sh.cam !== "still"; scene.add(mesh.group);
    return { def, mesh, gr: gearing(def), rpm: 0, gear: 1 };
  });
  if (!INTRO.photo) INTRO.wait = 0;
  if (typeof last !== "undefined") last = performance.now(); // a long build is not caught up with a jump in the film
}
function introClear() {
  if (!INTRO) return;
  for (const c of INTRO.cars) { scene.remove(c.mesh.group); disposeTree(c.mesh.group); }
  INTRO.cars = [];
  if (INTRO.undo) INTRO.undo(); INTRO.undo = null;
}

// The road of the level that is built, for driving it: the length up to every sample (len, and the lap), the
// curvature at each (kap, smoothed; positive bends left) and the speed each allows (vb, m/s), from the season's grip
// and braking in time before a bend. The promo video's autopilot reads it too.
function filmRoad() {
  const n = S.length, len = new Float64Array(n + 1);
  for (let i = 0; i < n; i++) len[i + 1] = len[i] + Math.hypot(S[(i + 1) % n].x - S[i].x, S[(i + 1) % n].z - S[i].z);
  const lap = len[n], ang = S.map((s) => Math.atan2(s.tx, s.tz)), raw = new Float64Array(n), kap = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    let d = ang[(i + 1) % n] - ang[(i - 1 + n) % n]; d = Math.atan2(Math.sin(d), Math.cos(d));
    raw[i] = d / Math.max(0.5, len[i + 1] - len[i] + len[(i - 1 + n) % n + 1] - len[(i - 1 + n) % n]);
  }
  for (let i = 0; i < n; i++) { let s = 0; for (let k = -4; k <= 4; k++) s += raw[(i + k + n) % n]; kap[i] = s / 9; }
  // the fastest each sample allows, then braking in time (twice round, so the bend after the line counts too)
  const lat = T.grip[0] * (T.winter ? 2.2 : 1.45), dec = T.winter ? 5 : 8, vb = new Float64Array(n);
  for (let i = 0; i < n; i++) vb[i] = Math.min(70, Math.sqrt(lat / Math.max(1e-4, Math.abs(kap[i]))));
  for (let r = 0; r < 2; r++) for (let i = n - 1; i >= 0; i--) {
    const j = (i + 1) % n; vb[i] = Math.min(vb[i], Math.sqrt(vb[j] * vb[j] + 2 * dec * (len[i + 1] - len[i])));
  }
  return { n, len, lap, ang, kap, vb };
}
// Where the pack drives during a shot, step by step: every car follows the road at the speed its curves allow
// (from the curvature and the grip of the season, braking in time before a bend), all at the pace of the slowest
// car's engine, so the gaps stay; each in a lane of its own, drifting through the corners with the nose turned in.
function filmPlan(sh) {
  const { n, len, lap, ang, kap, vb } = filmRoad();
  const defs = sh.cars.map((nm) => CARS.find((c) => c.name === nm) || CARS[0]);
  const slow = defs.reduce((a, c) => (c.kmh < a.kmh ? c : a)), eng = carEngine(slow), top = slow.kmh / 3.6 * 0.95;
  const idxAt = (s) => { s = ((s % lap) + lap) % lap; let lo = 0, hi = n - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (len[m] <= s) lo = m; else hi = m - 1; } return lo; };
  const speedAt = (s) => Math.min(top, vb[idxAt(s)] * 0.92);
  const steps = Math.round(sh.secs * 60), dt = 1 / 60;
  // drive the lead car from s0 for k steps; returns where it gets to
  const lead = (s0, k) => { let s = s0, v = speedAt(s0); for (let q = 0; q < k; q++) { v = Math.min(speedAt(s), v + (eng.a - eng.b * v) * dt); s += v * dt; } return s; };
  let s0 = typeof sh.at === "number" ? len[Math.round(sh.at * n) % n] : 0; // (a stage's `lap` also counts the gap back to its start)
  if (sh.at === "feud") s0 = life.feud ? len[life.feud.i] : 0;
  else if (typeof sh.at === "string") { // the first bridge, tunnel, ice road or jump past a fifth of the lap, reached `lead` seconds in
    let K = null;
    if (sh.at === "bridge" && typeof bridgeK !== "undefined") K = bridgeK;
    else if (sh.at === "tunnel" && typeof tunnelK !== "undefined") K = tunnelK;
    else if (sh.at === "ice" && typeof iceK !== "undefined") K = iceK;
    else if (sh.at === "jump" && T.jumps) { K = new Uint8Array(n); for (const u of T.jumps) K[Math.round(u * n) % n] = 1; }
    let goal = -1;
    if (K) for (let i = Math.floor(n * 0.2); i < n * 1.2 && goal < 0; i++) if (K[i % n] >= 1) goal = i % n;
    const target = goal < 0 ? 0.3 * lap : len[goal], k = Math.round((sh.lead || 2) * 60);
    s0 = target - 30 * (sh.lead || 2);
    for (let r = 0; r < 4; r++) { let e = target - lead(s0, k); e -= Math.round(e / lap) * lap; s0 += e; }
  }
  const lanes = defs.length === 1 ? [0] : defs.map((_, c) => (c % 2 ? 1 : -1) * (defs.length === 2 ? 1.6 : c ? 1.8 : 0.6));
  // over a jump the film cars fly as the real one does (stepCar() in main.js): plain gravity once the road drops
  // away faster than they can follow, the nose along the flight
  const jumps = !!(T.jumps && T.jumps.length), fall = typeof JUMP_FALL !== "undefined" ? JUMP_FALL : 14;
  const cars = defs.map((def, c) => {
    const way = [];
    let s = s0 - c * INTRO_GAP, v = speedAt(s), drift = 0, i = idxAt(s), cy = null, vy = 0, gy0 = null;
    for (let q = 0; q <= steps; q++) {
      i = idxAt(s);
      const a = S[i], b = S[(i + 1) % n], f = Math.max(0, Math.min(1, (((s % lap) + lap) % lap - len[i]) / Math.max(0.01, len[i + 1] - len[i])));
      const k = kap[i], off = lanes[c] + Math.sin(q * 0.011 + c * 2.1) * 0.5 - Math.max(-1.4, Math.min(1.4, k * 60)); // a little towards the inside of a bend
      const nx = a.nx + (b.nx - a.nx) * f, nz = a.nz + (b.nz - a.nz) * f;
      const x = a.x + (b.x - a.x) * f + nx * off, z = a.z + (b.z - a.z) * f + nz * off;
      let road = ang[i] + Math.atan2(Math.sin(ang[(i + 1) % n] - ang[i]), Math.cos(ang[(i + 1) % n] - ang[i])) * f;
      const want = Math.max(-0.5, Math.min(0.5, k * v * v * (T.winter || T.gravel ? 0.03 : 0.018)));
      drift += (want - drift) * Math.min(1, dt * 4);
      const gy = heightAt(x, z, i);
      let y = gy, pitch = 0;
      if (jumps) {
        const vg = gy0 == null ? 0 : (gy - gy0) / dt; gy0 = gy;
        if (cy == null) { cy = gy; vy = vg; }
        vy -= fall * dt; cy += vy * dt;
        if (cy <= gy) { cy = gy; vy = vg; } else pitch = -Math.atan2(vy, Math.max(5, v)) * 0.7;
        y = cy;
      }
      way.push({ x, z, y, pitch, h: road + drift, steer: Math.max(-0.8, Math.min(0.8, -drift * 1.3 + k * 8)), roll: Math.max(-0.07, Math.min(0.07, k * v * v * 0.004)), v, i, gas: 0 });
      const nv = Math.min(speedAt(s), v + (eng.a - eng.b * v) * dt);
      way[way.length - 1].gas = nv >= v ? 1 : 0;
      v = nv; s += v * dt;
    }
    return way;
  });
  return { cars, steps, kap };
}

// the film's fixed step (from step() in main.js): count, puff dust behind the cars, change shots, and end
function stepIntro(dt) {
  if (!INTRO) return;
  if (!INTRO.plan || INTRO.wait) introReady();
  INTRO.n++;
  const sh = INTRO.shots[INTRO.i], plan = INTRO.plan, q = Math.min(INTRO.n, plan.steps);
  INTRO.cars.forEach((c, k) => {
    const p = plan.cars[k][q];
    const dusty = sh.cam !== "still" && (T.gravel || T.winter || Math.abs(p.h - Math.atan2(S[p.i].tx, S[p.i].tz)) > 0.18);
    if (dusty && p.v > 8) {
      const fx = Math.sin(p.h), fz = Math.cos(p.h), rx = Math.cos(p.h), rz = -Math.sin(p.h);
      for (const side of [-1, 1]) if (Math.random() < 0.3) puff(p.x - fx * 1.7 + rx * side * 0.9, p.z - fz * 1.7 + rz * side * 0.9, T.winter || T.gravel ? 1 : 0.7, undefined, p.y);
    }
  });
  if (INTRO.n >= plan.steps) {
    if (INTRO.i + 1 < INTRO.shots.length) introShot(INTRO.i + 1); else endIntro();
  }
  return sh;
}

// what render() needs: the cars placed between two steps, the camera set, and where it looks (for the sun, the
// spectators, the headlights and the snow); null when no film plays
function introFrame(dt, alpha) {
  if (!INTRO) return null;
  if (!INTRO.plan) introReady();
  const sh = INTRO.shots[INTRO.i], plan = INTRO.plan;
  const q1 = Math.min(INTRO.n, plan.steps), q0 = Math.max(0, q1 - 1), a = INTRO.n >= plan.steps ? 1 : alpha;
  const lerp = (u, v) => u + (v - u) * a;
  const pose = plan.cars.map((way) => {
    const p = way[q0], r = way[q1]; let dh = r.h - p.h; dh = Math.atan2(Math.sin(dh), Math.cos(dh));
    return { x: lerp(p.x, r.x), y: lerp(p.y, r.y), z: lerp(p.z, r.z), h: p.h + dh * a, pitch: lerp(p.pitch || 0, r.pitch || 0), steer: r.steer, roll: r.roll, v: r.v, i: r.i, gas: r.gas };
  });
  INTRO.cars.forEach((c, k) => {
    const p = pose[k], g = c.mesh.group;
    g.position.set(p.x, p.y, p.z); g.rotation.y = p.h; tiltCar(g, p.i, 1);
    c.mesh.body.rotation.z = p.roll; c.mesh.body.rotation.x = p.pitch;
    c.mesh.wheels[0].rotation.y = c.mesh.wheels[1].rotation.y = p.steer * 0.45;
    c.mesh.wheels.forEach((w) => { w.children[0].rotation.x += p.v * dt / (c.def.shape.r || 0.42); });
  });
  const time = (INTRO.n - 1 + a) / 60, u = Math.max(0, Math.min(1, time / sh.secs));
  const cam = introCam(sh, pose, u, dt);
  if (sh.after && life.feud && life.feud.after) life.feud.after.frame(u);
  // fades, the caption and the title, all from the shot's own time, so a recorded frame looks the same
  // a photo at an edge where the level changes (after the last shot: the menu's own track), black at the others
  const next = INTRO.shots[INTRO.i + 1], to = next ? next.lv : INTRO.back, melt = to !== sh.lv, left = sh.secs - time;
  const into = INTRO.photo ? 1 - time / INTRO_MELT : 0, out = melt ? 1 - left / INTRO_MELT : 0;
  introPhoto(time > INTRO_MELT ? (melt ? to : "") : INTRO.photo ? sh.lv : "", Math.max(into, out)); // (the next photo is fetched early)
  const edge = Math.min(INTRO.photo ? 9 : time, melt ? 9 : left);
  opt("introFade", (el) => (el.style.opacity = String(Math.max(0, 1 - edge / INTRO_FADE))));
  const capOn = Math.max(0, Math.min(1, INTRO.photo ? 1 : (time - 0.5) / 0.4, (sh.secs - 0.6 - time) / 0.4));
  opt("introCap", (el) => { el.style.opacity = String(sh.cap ? capOn : 0); });
  if (sh.title) opt("introTitle", (el) => (el.style.opacity = String(Math.max(0, Math.min(1, (time - 1.4) / 0.8, (sh.secs - 0.3 - time) / 0.3)))));
  // the engine you hear: the car nearest the camera, with its revs (gear picked like a driver would) and Doppler
  let near = 0, best = Infinity;
  pose.forEach((p, k) => { const d = Math.hypot(p.x - camera.position.x, p.y - camera.position.y, p.z - camera.position.z); if (d < best) { best = d; near = k; } });
  const c = INTRO.cars[near], p = pose[near], e = c.gr.e;
  const toCam = { x: camera.position.x - p.x, z: camera.position.z - p.z }, dl = Math.hypot(toCam.x, toCam.z) || 1;
  const vr = (Math.sin(p.h) * toCam.x + Math.cos(p.h) * toCam.z) / dl * p.v; // towards the camera: higher
  const rpm = roadRevs(c.gr, p.v) * 340 / (340 - Math.max(-60, Math.min(60, vr)));
  const level = sh.cam === "still" ? 0 : Math.max(sh.cam === "drone" || sh.cam === "crane" ? 0.3 : 0.12, Math.min(1, 1.4 - best / 40));
  return { x: cam.fx, y: cam.fy, z: cam.fz, fov: cam.fov, lead: INTRO.cars[0].mesh.group, idx: pose[0].i, eng: e, rpm, load: p.gas ? 0.9 : 0.15, level };
}

// The cameras. still: at the neighbours, slowly from one place to another. drone: high in front of the pack, sweeping round behind it while coming down. side: standing beside
// the road where the cars pass, on the outside of the bend, turning to follow them. front: low on the road ahead of
// the leader, the pack driving at it. portal: standing on the road where the cars come by, looking ahead to where
// the leader is at the shot's `lead` (a tunnel's mouth): they rush past and drive into it. chase: low behind the last car. crane: behind the pack, rising high above it
// while the cars drive off into the landscape.
function introCam(sh, pose, u, dt) {
  const L = pose[0], tail = pose[pose.length - 1], kind = sh.cam;
  const road = (p) => Math.atan2(S[p.i].tx, S[p.i].tz);
  const mid = { x: (L.x + tail.x) / 2, y: (L.y + tail.y) / 2, z: (L.z + tail.z) / 2 };
  let pos, look, fov = CAM_FOV, ease = 0;
  if (kind === "still") {
    const f = life.feud, k = u * u * (3 - 2 * u), at = (e) => { if (!f) return { x: L.x, y: L.y + 9, z: L.z }; const [x, z] = f.to(e[0], e[1]); return { x, y: groundY(f.x, f.z) + e[2], z }; };
    const e = sh.from.map((v, n) => v + (sh.to[n] - v) * k); pos = at(e); look = at(sh.eye); fov = 44; pos.y = Math.max(pos.y, heightAt(pos.x, pos.z, f ? f.i : 0) + 1);
  } else if (kind === "side") {
    if (!INTRO.cam) { // where the leader is a little past the middle of the shot, on the outside of the bend
      const q = Math.round(INTRO.plan.steps * (sh.camAt || 0.5)), w = INTRO.plan.cars[0][q], s = S[w.i], k = INTRO.plan.kap[w.i];
      const side = k > 0 ? -1 : 1;
      let off = W / 2 + (sh.camOff || 9), x, z; // nearer the road when it would stand among a tree's branches
      for (; ; off -= 0.7) { x = s.x + s.nx * side * off; z = s.z + s.nz * side * off; if (off < W / 2 + 2.5 || !obstacles.some((o) => o.kind === "tree" && Math.hypot(o.x - x, o.z - z) < 4.5)) break; }
      INTRO.cam = { x, z, y: Math.max(s.y, groundY(x, z)) + (sh.camUp || 3) };
    }
    pos = INTRO.cam; look = { x: L.x, y: L.y + 0.9, z: L.z }; fov = 42;
  } else if (kind === "front") {
    const plan = INTRO.plan.cars[0], ahead = Math.min(plan.length - 1, Math.round((INTRO.n || 0) + 60 * (0.62 - 0.22 * u)));
    const s = S[plan[ahead].i], cx = s.x, cz = s.z;
    pos = { x: cx, y: s.y + 1.1, z: cz }; look = { x: mid.x, y: L.y + 0.8, z: mid.z }; fov = 46; ease = 5;
  } else if (kind === "portal") {
    if (!INTRO.cam) {
      const way = INTRO.plan.cars[0], a = way[Math.round(way.length * 0.12)], b = way[Math.min(way.length - 1, Math.round((sh.lead || 2) * 60))];
      const s = S[a.i], side = INTRO.plan.kap[a.i] > 0 ? -1 : 1;
      INTRO.cam = { x: s.x + s.nx * side * 3.2, z: s.z + s.nz * side * 3.2, y: s.y + 2.2, look: { x: b.x, y: b.y + 1.5, z: b.z } };
    }
    pos = INTRO.cam; look = INTRO.cam.look; fov = 48;
  } else if (kind === "chase") {
    const h = road(tail);
    pos = { x: tail.x - Math.sin(h) * 7.5, y: tail.y + 2.3, z: tail.z - Math.cos(h) * 7.5 };
    look = { x: mid.x + Math.sin(road(L)) * 8, y: L.y + 1, z: mid.z + Math.cos(road(L)) * 8 }; fov = 56; ease = 5;
  } else if (kind === "crane") {
    const h = road(tail), k = u * u * (3 - 2 * u), D = 12 + 23 * k, H = 3.6 + 42 * k;
    pos = { x: tail.x - Math.sin(h) * D, y: tail.y + H, z: tail.z - Math.cos(h) * D };
    look = { x: L.x + Math.sin(road(L)) * (6 + 40 * k), y: L.y + 1, z: L.z + Math.cos(road(L)) * (6 + 40 * k) }; ease = 3;
  } else { // drone
    const h = road(L), phi = h + 2.3 + 0.8 * u, D = 58 - 32 * u, H = 46 - 30 * u;
    pos = { x: L.x + Math.sin(phi) * D, y: L.y + H, z: L.z + Math.cos(phi) * D }; look = mid; ease = 3;
  }
  if (kind !== "front" && kind !== "side" && kind !== "portal" && kind !== "still") pos.y = Math.max(pos.y, groundY(pos.x, pos.z) + 1.5);
  const target = new THREE.Vector3(pos.x, pos.y, pos.z);
  if (!INTRO.camSet || !ease) { camera.position.copy(target); INTRO.camSet = true; INTRO.look = { ...look }; }
  else {
    camera.position.lerp(target, Math.min(1, dt * ease));
    for (const k of ["x", "y", "z"]) INTRO.look[k] += (look[k] - INTRO.look[k]) * Math.min(1, dt * ease * 1.5);
  }
  if (INTRO.n <= 1) { camera.position.copy(target); INTRO.look = { ...look }; }
  const lk = ease ? INTRO.look : look;
  camera.lookAt(lk.x, lk.y, lk.z);
  return { fx: lk.x, fy: lk.y, fz: lk.z, fov };
}

function skipIntro() {
  if (!INTRO || performance.now() - INTRO.at < 400) return; // the press that started it is not the one that skips it
  endIntro();
}
function endIntro() {
  if (!INTRO) return;
  const then = INTRO.then, back = INTRO.back, own = INTRO.shots !== INTRO_SHOTS;
  introClear();
  INTRO = null;
  if (!own) try { localStorage.setItem("rallyt-intro", "1"); } catch (_) { /* no storage */ }
  opt("intro", (el) => (el.hidden = true));
  document.body.classList.remove("inintro");
  mode = "menu";
  level = back; BUILD = null;
  if (!worldReady(back)) { // built under its photo (layWorld()), which is there at once: the film ended on it
    showLoading("scene", back); opt("loading", (el) => el.classList.add("now")); covered = performance.now();
  }
  toMenu();
  if (worldReady(back)) levelBuilt();
  if (then) then();
}

// a tap or click anywhere skips it too (keys and the controller come through uiAction() in main.js)
addEventListener("pointerdown", () => { if (mode === "intro") skipIntro(); }, { capture: true });
{ const b = document.getElementById("introSkip"); if (b) b.onclick = skipIntro; } // and the button itself, with Enter or Space too
// @license-end
