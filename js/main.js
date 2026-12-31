// @license magnet:?xt=urn:btih:1f739d935676111cfff4b4693e3816e664797050&dn=gpl-3.0.txt GPL-3.0
// Svenska Rallyt: the race, the car's physics, the camera, the menus and the game loop.

const $ = (id) => document.getElementById(id);
const store = {
  get(k, d) { try { const v = localStorage.getItem("rallyt-" + k); return v === null ? d : v; } catch (_) { return d; } },
  set(k, v) { try { localStorage.setItem("rallyt-" + k, v); return true; } catch (_) { return false; } } // whether it was stored
};
const fmt = (v) => { if (v == null || !isFinite(v)) return "–"; const m = Math.floor(v / 60), s = v % 60; return m + ":" + (s < 10 ? "0" : "") + num(s, 2); };

// mode: "menu" (car turns round), "race", "pause", "result"
let mode = "load", level = store.get("level", OLD_LEVEL[store.get("theme", "")] || "smaland"), carI = 0;
// a new player starts in the oldest car of one of the two towns, by chance: the game takes no side, the player does
function firstCar(chance = Math.random()) { return chance < 0.5 ? 0 : 1; }
// the car is saved by its name, so new cars in the list never change a saved choice; a number is from before
{ const c = store.get("car", ""), name = /^\d+$/.test(c) ? OLD_CARS[+c] : c; carI = Math.max(0, CARS.findIndex((d) => d.name === name)); if (!c) { carI = firstCar(); store.set("car", CARS[carI].name); } }
if (!Object.prototype.hasOwnProperty.call(LEVELS, level)) level = "smaland";
// Best laps are stored as "lap-" + the level. The roads became twice as long (routes in data.js), so a best lap from
// before ("best-" + the level or an old season) is of another road and could never be beaten: those go.
const BEST = "lap-";
try { for (const k of Object.keys(localStorage)) if (k.startsWith("rallyt-best-")) localStorage.removeItem(k); } catch (_) { /* no storage */ }
if (!CARS[carI]) carI = 0;
const st = { x: 0, z: 0, y: 0, h: 0, vx: 0, vz: 0, w: 0, steer: 0, idx: 0, half: false, lap: 1, lapStart: 0, laps: [], best: null, running: false, finished: false, startIdx: 10 };
// the point the menu camera circles (menuFrame()); set: false makes it jump there, as on a new track
const menuView = { x: 0, y: 0, z: 0, r: 0, set: false };
let C = CARS[carI], me = null, countdown = 0, now = 0, camH = 0, sendTimer = 0;

function playerName() { return ($("name").value || "").trim().slice(0, 16) || t("player"); }

// ---------- the car ----------
function buildMyCar() {
  if (me) { scene.remove(me.group); keepCar(me); }
  C = myTunedCar(); me = takeCar(C, extraljus()); scene.add(me.group); settle();
  repairCar();
  carInfo();
  chore(carsAhead, true); // (chores wait while driving)
}
// Building a car takes a moment (some 125 parts): picking the next one made the picture stand still. So a car that was
// built stays built (CARS_KEPT of them besides your own), and in quiet moments the next and the previous one in the
// list are built ahead: ◀ ▶ then only swap one for another. repairCar() makes a kept car as good as new.
// CARS_KEPT(): as many as the memory allows (a car is some 5 to 10 MB): 4 with 8 GB or more, 2 below that or at low
// quality (the next and previous), none under 4 GB or when the page's memory fills up (memTight() in world.js)
const carsKept = new Map();
function CARS_KEPT() {
  const gb = navigator.deviceMemory || 8;
  return gb < 4 || memTight() ? 0 : gb < 8 || SETTINGS.quality === "low" ? 2 : 4;
}
function dropCars() { for (const c of carsKept.values()) disposeTree(c.group); carsKept.clear(); }
const carKey = (def, xl) => SETTINGS.quality + (xl ? "+" : "-") + JSON.stringify(def);
function takeCar(def, xl) {
  aheadDone(carKey(def, xl)); // (half built ahead: the rest at once)
  const k = carKey(def, xl), car = carsKept.get(k) || raceCar(def, undefined, xl);
  carsKept.delete(k); car.kept = k; return car;
}
function keepCar(car) {
  if (!car.kept) { disposeTree(car.group); return; }
  carsKept.delete(car.kept); carsKept.set(car.kept, car);
  const most = CARS_KEPT();
  for (const [k, c] of carsKept) { if (carsKept.size <= most) break; carsKept.delete(k); disposeTree(c.group); }
}
// the car the list would give you for car number i, as myTunedCar() makes yours
function tunedFor(i) { const was = carI; carI = i; try { return myTunedCar(); } finally { carI = was; } }
// A car built ahead (the next and previous in the list, the next race's opponents) is built a piece at a time
// (raceSteps() in carmesh.js), a share of each picture in the menu (aheadStep() from tick()): a whole car at once
// made the picture stand still a moment right after you had picked a car or a track. aheadDone(key) finishes it at once
// when it is needed now.
let aheadJob = null; // { key, it, done(car) }
function aheadCar(key, it, done) { aheadJob = { key, it, done }; }
function aheadStep(ms) {
  const j = aheadJob, end = performance.now() + ms;
  do { const n = j.it.next(); if (n.done) { aheadJob = null; j.done(n.value); return; } } while (performance.now() < end);
}
function aheadDone(key) { const j = aheadJob; if (!j || key && j.key !== key) return; aheadJob = null; j.done(allSteps(j.it)); }
function carsAhead() {
  if (!me || !CARS_KEPT() || aheadJob) return;
  const xl = extraljus();
  for (const d of [1, -1]) {
    const def = tunedFor(nextCar(d)), k = carKey(def, xl);
    if (k === me.kept || carsKept.has(k)) continue;
    aheadCar(k, raceSteps(def, undefined, xl), (car) => { car.kept = k; keepCar(car); chore(carsAhead, true); }); return; // one car at a time
  }
  if (typeof buildRivalsAhead === "function") chore(buildRivalsAhead, true); // then the opponents of the next race
}
// a car as good as new: no damage (st.dmg, collide.js), no dents, lamps on; on every race start and back in the menu
function repairCar() {
  st.dmg = newDamage(); st.dents = []; st.wrongT = 0; st.hpSeen = 1; st.hpAt = 0;
  st.dirt = 0; // and clean: no mud or snow (grimeCar())
  if (typeof dentCar === "function") dentCar(me, [], null, true);
  if (typeof freshCaravan === "function") freshCaravan(); // and its caravan whole behind it again
}
// how whole the car still is, 1 to 0 (the HUD's damage bar): the front counts most, it holds the engine
// mud and snow (grimeMat() in world.js): how fast st.dirt (0 clean … 1 caked) grows per second at 25 m/s, on dry
// tarmac, a gravel road, wet or snowy tarmac (and ice), the verge and the open land
const DIRT_ROAD = 0.002, DIRT_GRAVEL = 0.025, DIRT_SNOW = 0.015, DIRT_VERGE = 0.06, DIRT_OFF = 0.09;
// draws st.dirt on a car: mud in the colour of the level's dust, darker and wetter off a gravel road, or in winter
// snow, which also lies on the roof and bonnet
function grimeCar(car, d) {
  const col = T.winter ? T.dust : new THREE.Color(T.dust).lerp(new THREE.Color(0x3a2a1a), T.gravel ? 0.35 : 0.6).getHex();
  for (const g of car.grime) {
    const m = g.material, u = m.userData.u;
    m.visible = d > 0.01; u.uAmt.value = d; u.uSnow.value = T.winter ? 1 : 0;
    if (m.color.getHex() !== col) m.color.setHex(col);
  }
}
// how a car sags onto its flat tyres (its body's rotation); yours (stepCar()) and another player's (wearGhost())
function tyreSag(dmg) {
  const [a, b, c, d] = ((dmg && dmg.tyre) || [0, 0, 0, 0]).map((v) => (v > TYRE_FLAT ? 1 : 0));
  return { x: 0.035 * ((a || b) - (c || d)), z: 0.045 * (a + c - b - d) };
}
// What a damaged car throws up, `dt` seconds of it, for yours and the other players' (nearer than WEAR_FAR metres): a
// wheel on its rim sparks at speed; from under a bent bonnet comes a wisp of white steam, thicker and greyer the worse
// it gets, black from a wrecked engine (it still runs: a Swedish car always gets home)
const WEAR_FAR = 150;
function wearPuffs(p, h, def, dmg, v, dt) {
  const fx = Math.sin(h), fz = Math.cos(h), flat = (dmg.tyre || []).map((k) => k > TYRE_FLAT), flats = flat.filter(Boolean).length, n = dt * 60;
  if (flats && Math.abs(v) > 12 && Math.random() < 0.25 * flats * n) {
    const w = flat.findIndex(Boolean), wz = w < 2 ? def.shape.wf : def.shape.wr, wx = (w % 2 ? 1 : -1) * (def.wid / 2 - 0.1);
    puff(p.x + fx * wz + fz * wx, p.z + fz * wz - fx * wx, 0.25, 0xffb347, p.y - 0.2);
  }
  if (dmg.f > 0.25 && Math.random() < (0.03 + (dmg.f - 0.25) * 0.18) * n) {
    const bz = (def.shape.wf + def.len / 2) / 2 - 0.2, grey = Math.round(0xee - Math.min(1, Math.max(0, (dmg.f - 0.4) / 0.6)) * 0xc0);
    puff(p.x + fx * bz, p.z + fz * bz, 0.25 + dmg.f * 0.45, grey * 0x10101, p.y + 0.4);
  }
}
// The blue smoke of a two-stroke, which burns its oil, for yours, the opponents' and the other players' cars: a wisp when
// it idles, puffs when it pulls (gas 0…1)
function oilSmoke(p, h, def, gas, dt) {
  const e = ENGINES[def.engine]; if (!e || !e.two || Math.random() > (0.05 + 0.2 * gas) * dt * 60) return;
  const z = -def.len / 2, x = -def.wid * 0.27; // (+x is the car's left)
  puff(p.x + Math.sin(h) * z + Math.cos(h) * x, p.z + Math.cos(h) * z - Math.sin(h) * x, 0.22 + 0.3 * gas, 0x9fb2d6, p.y - 0.25);
}
// the share of a car's lamps of one kind that still work (none at all gives `none`)
function beamShare(list, none) { return list.length ? list.filter((m) => !m.userData.m0).length / list.length : none; }
function carHealth() {
  const d = st.dmg; if (!d) return 1;
  const flats = (d.tyre || []).filter((v) => v > TYRE_FLAT).length;
  return Math.max(0, 1 - (d.f * 0.6 + d.r * 0.4 + (d.l + d.rt) * 0.4 + Math.min(1, d.glass || 0) * 0.1 + flats * 0.1));
}
function carInfo() {
  C = myTunedCar(); // with what you bought for it in the garage (garage.js), unless you are in a room
  if (typeof caravanLost === "function") C = caravanLost(C); // (its caravan lost on the way in this race)
  $("cName").textContent = C.name; $("cDesc").textContent = ownMark(C) + tx(C.desc);
  const pct = (v) => Math.round(Math.max(8, Math.min(100, v * 100)));
  $("spec").textContent = (C.year ? C.year + " · " : "") + t("spec", { kmh: Math.round(C.kmh), t: num(C.t100, 1) }) + (C.engine && STR["eng_" + C.engine] ? " · " + t("eng_" + C.engine) + " · " + (C.cvt ? t("cvt") : t("gearsN", { n: C.gears.length })) : "") + (C.awd ? " · " + t("awd") : "") + (townOf(C.name) ? " · " + FEUD_TOWNS[townOf(C.name)] : "");
  lampsInfo(); walletInfo(); difficultyInfo(); if (typeof medalInfo === "function") medalInfo();
  $("stats").innerHTML = [[t("statAcc"), (20 - C.t100) / 12], [t("statTop"), (C.kmh - 100) / 130], [t("statGrip"), C.grip / 1.25], [t("statSteer"), C.steer / 1.25]]
    .map(([l, v]) => `<span>${l}</span><i style="--w:${pct(v)}%"></i>`).join("");
}
// Extraljus: two big lamps on the front bumper, a prize for finishing your first race; then switched on or off with
// #lampsBtn in the garage (Looks), for every car (store "extraljus": "" not won yet, "on", "off"), and shown to the
// others in a room (xl in hello)
function extraljus() { return store.get("extraljus", "") === "on"; }
function lampsInfo() {
  opt("lampsBtn", (b) => {
    const won = store.get("extraljus", "") !== "";
    b.textContent = won ? t(extraljus() ? "lampsOn" : "lampsOff") : t("lampsLocked");
    b.setAttribute("aria-pressed", String(extraljus())); b.classList.toggle("locked", !won);
  });
}
function toggleLamps() {
  if (store.get("extraljus", "") === "") return;
  store.set("extraljus", extraljus() ? "off" : "on");
  buildMyCar(); netSend("hello", myHello());
}
// the prize: on finishing a race for the first time; true when it was won just now
function winLamps() {
  if (store.get("extraljus", "") !== "") return false;
  store.set("extraljus", "on"); buildMyCar();
  return true;
}
function place(i, side = 0) {
  needWorld();
  const s = S[i];
  st.x = s.x + s.nx * side; st.z = s.z + s.nz * side; st.h = Math.atan2(s.tx, s.tz);
  st.vx = st.vz = st.steer = st.vf = st.w = 0; st.gear = 1; st.shiftT = 0; st.y = heightAt(st.x, st.z, i); st.vy = 0; st.gy = st.y; st.idx = i; st.air = false; st.landT = 0;
  st.sunk = 0; st.wt = 0; $("splash").hidden = true;
  st.px = st.x; st.pz = st.z; st.py = st.y; st.ph = st.h;
  if (typeof straightCaravan === "function") straightCaravan();
}
// The starting grid: two cars wide and staggered. Number 1 stands front left, 2 on the right half a car gap behind,
// 3 behind 1, 4 behind 2, and so on: every car GRID_GAP behind the one before, so each column has a car every two
// gaps. The front of the grid moves forward only when a long grid would reach back over the start line.
const GRID_GAP = 4.5, GRID_SIDE = 2.6;
function gridBack(from, metres) {
  let i = from, d = 0;
  while (d < metres && i > 1) { d += Math.hypot(S[i].x - S[i - 1].x, S[i].z - S[i - 1].z); i--; }
  return i;
}
function gridSlot(n, total) {
  if (total < 2) return { i: 10, side: 0 };
  let front = 10; const tow = towRace(), gap = tow ? TOW_GAP : GRID_GAP, tail = (C.tow || tow) && !netOn() ? TOW_LONG : 0; // (room for your caravan behind you)
  while (gridBack(front, (total - 1) * gap + tail) <= 1 && front < M / 4) front++;
  return { i: gridBack(front, n * gap), side: n % 2 ? -GRID_SIDE : GRID_SIDE };
}
const SUNK_TIME = 2.5; // seconds in the water before you are put back on the road
function resetCar() { place(nearest(st.x, st.z, 0, M / 2)); }

// ---------- menus ----------
function setLevel(k, quiet) {
  level = k; store.set("level", k);
  buildWorld(k); levelBuilt();
  if (!quiet) netSend("hello", myHello());
  if (netOn() && NET.code) showRoomLink(); // the invitation link in the address bar follows the track
}
// what follows once the track is there
function levelBuilt() {
  levelInfo(); menuPlace(true); camH = st.h; menuView.set = false; stageLabels(); warmAhead();
  st.best = +store.get(BEST + level, 0) || null;
  $("best").textContent = fmt(st.best);
}
// ◀ ▶ go through the cars by the year they were built (the game's own first, then yours), the oldest first. CARS keeps
// its own order: a car's number in it is sent to the others in a room.
function nextCar(d) {
  const n = menuMode() === "solo" ? CARS.length : STOCK_CARS, list = [...Array(n).keys()].sort((a, b) => (a >= STOCK_CARS) - (b >= STOCK_CARS) || (CARS[a].year || 0) - (CARS[b].year || 0) || a - b);
  const at = list.indexOf(carI);
  return list[((at < 0 ? 0 : at + d) % n + n) % n];
}
function setCar(i) {
  const n = menuMode() === "solo" ? CARS.length : STOCK_CARS; // your own cars (own.js) not in a room
  carI = (i + n) % n; store.set("car", CARS[carI].name);
  buildMyCar(); netSend("hello", myHello());
}
// the level picker: name, season and a line about the landscape; ◀ ▶ (or ↑ ↓ in the menu) go round all levels
function levelInfo() {
  const L = LEVELS[level], ks = pickLevels();
  $("lName").textContent = L.name;
  const tm = L.time && L.time !== "dag" ? " · " + TIMES[L.time].icon + " " + t(L.time) : "";
  $("lDesc").textContent = SEASONS[L.season].icon + " " + t(L.season) + tm + " · " + ownMark(L) + tx(L.desc);
  $("lNum").textContent = (ks.indexOf(level) + 1) + "/" + ks.length;
  opt("lWind", (el) => (el.textContent = windLine(L))); // opt(): an older cached index.html has no wind line
  opt("lLen", (el) => (el.textContent = lenLine(L)));
  if (typeof medalInfo === "function") medalInfo();
  if (typeof dareInfo === "function") dareInfo();
}
// the tracks to pick from: your own (own.js) only for a race on your own
function pickLevels() { return Object.keys(LEVELS).filter((k) => menuMode() === "solo" || !LEVELS[k].own); }
const ownMark = (o) => (o.own ? "📦 " + (o.by ? t("ownBy", { name: o.by }) + " · " : "") : "");
// how far the race is: a stage's distance from start to finish, or the laps times a lap's length
const ROAD_LEN = {}; // per level, the T.len buildWorld() found
// a lap's or a stage's metres on this level, from the world when it is built, else as buildWorld() will find them
function roadLen(key) {
  const L = LEVELS[key];
  if (T && T.key === key) ROAD_LEN[key] = T.len;
  if (!ROAD_LEN[key] && L && L.route) {
    const n = samplesOf(L), p = routePath(L.route, n, L.stage).pts; let d = 0;
    for (let i = L.stage ? 1 : 0; i < n; i++) { const q = p[(i || n) - 1]; d += Math.hypot(p[i].x - q.x, p[i].z - q.z); }
    ROAD_LEN[key] = L.stage ? d - STAGE_RUNOUT : d;
  }
  return ROAD_LEN[key] || 0;
}
function lenLine(L) {
  const len = roadLen(level);
  if (!len) return "";
  const km = (x) => num(x / 1000, 1);
  return L.stage ? t("lenStage", { km: km(len) }) : t("lenLaps", { n: LAPS, km: km(len), tot: km(len * LAPS) });
}
function stepLevel(d) {
  if (netOn()) return; // a room keeps the track its host picked when hosting
  const k = pickLevels(), i = k.indexOf(level); spareDir = d; pickLevel(k[(i + d + k.length) % k.length]);
}
// Going through the tracks: the name and a picture straight away, and the track itself once you stop for a moment. It
// is built a few milliseconds per picture (layWorld(), from tick()), so the buttons keep working, and another pick just
// drops it. Only when the track is there and its materials are warmed up does the photo fade into the moving picture.
let pickT = 0, covered = 0; // covered: since when the photo is over the menu's track
// The page hands its drawing to the graphics card and goes on: what the card still has to do (a new track's shaders and
// pictures, warmed up under the photo) came after the photo had gone, as a picture that stood still for a second or
// more. So the photo stays until the card says it is done (a fence of WebGL 2; without one there is nothing to wait
// for), asked without waiting, at most GPU_WAIT ms more: the page keeps answering clicks meanwhile.
let gpuFence = null; // { at: the covered it belongs to, f: the fence, drawn: the first whole picture is in it }
const GPU_WAIT = 2500;
function gpuMark() {
  const gl = renderer.getContext();
  if (!renderer.capabilities.isWebGL2 || !gl.fenceSync) return null;
  const f = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); return f;
}
function gpuBusy(g) { const gl = renderer.getContext(); return !!(g && g.f) && gl.getSyncParameter(g.f, gl.SYNC_STATUS) !== gl.SIGNALED; }
function gpuDrop(g) { if (g && g.f) renderer.getContext().deleteSync(g.f); return null; }
async function gpuSettled(ms = GPU_WAIT) { // the same while a loading screen waits: asked once a picture
  const g = { f: gpuMark() }, end = performance.now() + ms;
  while (gpuBusy(g) && performance.now() < end) await painted();
  gpuDrop(g);
}
const LAY_MS = 22, COVER_MAX = 2500; // ms of building per picture; ms of warming up at most, a slow device does the rest later
function pickLevel(k) {
  level = k; store.set("level", k); levelInfo();
  st.best = +store.get(BEST + k, 0) || null; $("best").textContent = fmt(st.best);
  clearTimeout(pickT); pickT = 0; BUILD = null;
  if (worldReady(k)) { ensureWorld(); return; } // back where we were
  if (spareReady(k)) { // built already, beside the last one (spareStep())
    beginWorld(k); levelBuilt();
    if (mode === "menu" && warmLeft()) { showLoading("scene", k); covered = performance.now(); } else { covered = 0; hideLoading(); }
    return;
  }
  showLoading("scene", k); covered = performance.now();
  const from = covered, wait = () => { // until the photo has faded in (or takes too long to come)
    const pic = $("loadPic");
    pickT = pic && !pic.classList.contains("in") && performance.now() - from < 1500 ? setTimeout(wait, 100) : 0;
  };
  pickT = setTimeout(wait, 280);
}
// what a picture is for while there is no whole track to draw, or its photo is still over it: true when it was used
function layWorld() {
  document.body.classList.toggle("laying", !worldReady(level) && mode !== "intro"); // the route map is the old track's
  if (mode === "intro") return typeof introLoads === "function" && introLoads();
  if (starting) return !worldOk; // goRace() does it itself
  if (!pickT && (!worldOk || (covered && T.key !== level))) {
    if (!BUILD || BUILD.key !== level) beginWorld(level);
    if (workWorld(LAY_MS)) { levelBuilt(); covered = performance.now(); }
    return true;
  }
  if (!worldOk) return true;
  if (covered && !pickT) {
    if (mode === "menu" && warmLeft() && performance.now() - covered < COVER_MAX) { warmSome(); return true; }
    // first the card finishes warming up, then the first whole picture (it takes longest) under the photo still, and that too
    // (GPU_WAIT from when it began to wait for the card: on a slow computer warming up alone can take longer than that)
    if (!gpuFence || gpuFence.at !== covered) { gpuDrop(gpuFence); gpuFence = { at: covered, f: gpuMark(), drawn: mode !== "menu", t: performance.now() }; }
    if (gpuBusy(gpuFence) && performance.now() - gpuFence.t < GPU_WAIT) return true;
    if (!gpuFence.drawn) { gpuDrop(gpuFence); render(1, 0); gpuFence = { at: covered, f: gpuMark(), drawn: true, t: gpuFence.t }; return true; }
    covered = 0; gpuFence = gpuDrop(gpuFence);
    hideLoading(); settle(); return true;
  }
  return false;
}
// whatever reads the track while it is being built: the rest of it at once
function needWorld() {
  if (worldOk || !T) return;
  if (mode === "intro") introReady(); else ensureWorld();
}
// the track you see is the one you picked (whatever needs T, S or a race calls this first)
function ensureWorld() {
  clearTimeout(pickT); pickT = 0; covered = 0;
  if (BUILD && BUILD.key === level) { workWorld(Infinity); levelBuilt(); }
  else if (!worldReady(level)) setLevel(level, true);
  if (mode === "menu") hideLoading();
}
// Whatever a track shows for the first time makes the picture stand still for a moment: its shader is put together and
// its textures go to the graphics card. warmUp() gives that work in small pieces: one thing of every material, a few at
// a time, drawn into a tiny picture nobody sees. In the menu it is done ahead (chores); Start does what is left.
let warmed = null, warmList = null, warmWorld = null;
const warmRT = new THREE.WebGLRenderTarget(8, 8), warmCam = new THREE.PerspectiveCamera(60, 1, 0.1, 2000);
warmCam.layers.set(7);
function warmLeft() {
  if (!worldOk) return 1;
  if (warmed === world) return 0;
  if (warmWorld !== world) {
    warmWorld = world; warmList = []; const seen = new Set();
    scene.traverse((o) => {
      if (!o.material || Array.isArray(o.material) || o.layers.mask && !o.layers.test(camera.layers)) return; // (0: too small to draw from here, stepTiny())
      const k = o.material.uuid + !!o.isInstancedMesh + !!o.instanceColor + !!o.receiveShadow; if (!seen.has(k)) { seen.add(k); warmList.push(o); }
    });
  }
  return warmList.length;
}
function warmUp(n) {
  if (!warmLeft()) { warmed = world; return; }
  const some = warmList.splice(0, n).filter((o) => { for (let p = o.isInstancedMesh ? o.parent : o; p; p = p.parent) { if (p === scene) return p; if (!p.visible) return false; } return false; });
  const lights = []; scene.traverse((o) => { if (o.isLight) lights.push(o); });
  const old = some.map((o) => [o.frustumCulled, o.visible]), auto = renderer.shadowMap.autoUpdate, rt = renderer.getRenderTarget();
  try {
    some.forEach((o) => { o.layers.enable(7); o.frustumCulled = false; o.visible = true; }); lights.forEach((o) => o.layers.enable(7));
    renderer.shadowMap.autoUpdate = false; renderer.setRenderTarget(warmRT); warmCam.position.copy(camera.position);
    renderer.render(scene, warmCam);
  } finally {
    some.forEach((o, i) => { o.layers.disable(7); [o.frustumCulled, o.visible] = old[i]; }); lights.forEach((o) => o.layers.disable(7));
    renderer.shadowMap.autoUpdate = auto; renderer.setRenderTarget(rt);
  }
  if (!warmList.length) warmed = world;
}
const WARM_N = 8;
function warmSome() { const end = performance.now() + LAY_MS; do warmUp(2); while (warmLeft() && performance.now() < end); } // a picture's worth
function warmAhead() { // one chore for each piece, as long as this track is there
  const w = world;
  chore(function piece() { if (w === world && worldOk && warmLeft()) { warmUp(WARM_N); if (warmLeft()) chore(piece); } });
}
// in a room's menu: take the track the race starter picked
function followLeader() {
  const L = netOn() && leader();
  if (L && L.level && L.level !== level && mode === "menu") setLevel(L.level);
}
// in the menu your car stands in its grid slot when there are others in the room, else in the middle of the road
let menuSlot = "";
function menuPlace(force) {
  if (!worldOk) return; // levelBuilt() does it
  const order = netOn() ? lobbyOrder() : [], n = order.indexOf(NET.selfId);
  const slot = n >= 0 && order.length > 1 ? gridSlot(n, order.length) : { i: 10, side: 0 }, key = level + ":" + slot.i + ":" + slot.side;
  if (!force && key === menuSlot) return;
  menuSlot = key; place(slot.i, slot.side);
}
$("lPrev").onclick = () => stepLevel(-1);
$("lNext").onclick = () => stepLevel(1);
$("prev").onclick = () => { setCar(nextCar(-1)); revShow(); };
$("next").onclick = () => { setCar(nextCar(1)); revShow(); };
// the first Start on your own plays the intro first (intro.js; an older cached intro.js may be missing)
let starting = false;
async function goRace() {
  if (starting) return;
  if (typeof wantIntro === "function" && wantIntro() && canStart()) { clearTimeout(pickT); pickT = covered = 0; const cup = cupNext; openIntro(() => { cupNext = cup; goRace(); }); return; } // (the intro ends in the menu, which clears cupNext)
  if (canStart() && (!worldReady(level) || warmLeft())) { // something is still to be done: a picture of the track meanwhile
    starting = true;
    const from = performance.now();
    try {
      showLoading("all", level, LEVELS[level].name, [$("lDesc").textContent, CARS[carI].name].join(" · ")); await painted();
      while (!worldReady(level)) { // in pieces, so the bar moves
        if (!BUILD || BUILD.key !== level) beginWorld(level);
        if (workWorld(40)) levelBuilt(); else { loadBar(0.35 * BUILD.done); await painted(); }
        if (mode !== "menu") return;
      }
      loadBar(0.35); await arrived(1500);
      const all = warmLeft();
      while (warmLeft() && performance.now() - from < 4500) { // a slow device does the rest on the way
        warmUp(WARM_N); loadBar(0.4 + 0.6 * (1 - warmLeft() / all)); await painted();
      }
      await gpuSettled(); // what was warmed up is done before the race shows
      if (performance.now() - from < 700) await new Promise((r) => setTimeout(r, 700 - (performance.now() - from))); // no flash
    } finally { starting = false; hideLoading(); }
    if (mode !== "menu") return; // someone else's start came in meanwhile
  }
  startRace(true);
}
$("go").onclick = goRace;
opt("lampsBtn", (b) => (b.onclick = toggleLamps));
$("diffBtn").onclick = nextDifficulty;
$("fillBtn").onclick = nextFill;
opt("introBtn", (b) => (b.onclick = () => { if (typeof openIntro === "function") openIntro(null); }));
$("name").value = store.get("name", "");
$("name").addEventListener("change", () => { store.set("name", playerName()); netSend("hello", myHello()); });
// Two ways in: Host makes a room of your own (you pick the track and start the races), Join takes a code and
// rides along on the host's track (you choose only your car and name)
$("join").onclick = () => {
  const c = $("code").value.trim();
  if (!c) { netStatus(t("needCode")); $("code").focus(); return; }
  hideMismatch(); netJoin(c, false);
};
$("newCode").onclick = () => { hideMismatch(); $("code").value = newRoomCode(); netJoin($("code").value, true); };
// Elements new in this release are looked up with opt(): the service worker can answer the page from an older
// cached release while the scripts come fresh, and the game must still start then (see AGENTS.md)
function opt(id, fn) { const el = $(id); if (el) fn(el); }
// the version of the room a link came from, while its mismatch is shown (redrawn in a new language)
let mismatchV = 0;
opt("reload", (el) => (el.onclick = () => location.reload()));
opt("updateBtn", (el) => (el.onclick = () => location.reload()));

// The invitation link: the room, the host's track (a joiner loads it before connecting) and the game's version
// (a joiner on another version is told so instead of joining; see the invite handling at the end of this file).
// A guest's link carries the host's track too, also while the guest still looks at a result on the old one.
function roomLink(publicLink = false) {
  const L = netOn() && leader(), lv = L && L.level ? L.level : level;
  const base = publicLink && typeof IN_APP !== "undefined" && IN_APP ? SITE_URL : location.origin + location.pathname;
  return base + "?room=" + NET.code + "&level=" + encodeURIComponent(lv) + "&v=" + GAME_VERSION;
}
// the address bar shows the invitation link while in a room, so a link copied from there is right as well
function showRoomLink() {
  const want = roomLink().slice(location.origin.length);
  if (location.pathname + location.search !== want) { try { history.replaceState(null, "", want); } catch (_) {} }
}
// players in the room on another version of the game (from their hello), so the room can warn about it
function otherVersions() { return Object.values(NET.peers).filter((p) => p.hello && p.v !== GAME_VERSION); }
$("leave").onclick = () => netLeave();
$("copy").onclick = async () => {
  const url = roomLink(true);
  try { await navigator.clipboard.writeText(url); $("copy").textContent = t("copied"); }
  catch (_) { $("copy").textContent = url; }
  setTimeout(() => ($("copy").textContent = t("copyLink")), 2500);
};
$("resume").onclick = () => resume();
// In a room a race is not left for the menu: you finish it, or you leave the room (and so the race). To pick another
// car or track mid-race, leave the room; the pause card only offers settings and controls.
$("quit").onclick = () => { if (netOn()) netLeave(); toMenu(); };
$("pauseBtn").onclick = () => pause();
$("settingsBtn").onclick = () => openSettings("choose");
$("watchBtn").onclick = () => startWatch();
$("watchBack").onclick = () => stopWatch();
opt("resultWatch", (b) => (b.onclick = () => startWatch())); // finished: watch who still drives
$("asRacer").onclick = () => setRole("race");
$("asWatcher").onclick = () => { NET.late = false; setRole("watch"); }; // chosen yourself: stay a spectator
// while in a room, check now and then whether a race started or ended (the Start and Watch buttons follow)
// (and in the result, who is still driving and on which lap)
setInterval(() => { if (netOn() && (mode === "menu" || mode === "result")) onNetChange(); }, 1000);
$("helpBtn").onclick = () => openHelp("choose");
$("pSettings").onclick = () => openSettings("pauseCard");
$("pHelp").onclick = () => openHelp("pauseCard");
$("settingsBack").onclick = () => closeSettings();
$("helpBack").onclick = () => closeHelp();
opt("garageBtn", (b) => (b.onclick = () => openGarage()));
opt("garageBack", (b) => (b.onclick = () => closeGarage()));
opt("cupBtn", (b) => (b.onclick = () => openCup()));
opt("cupBack", (b) => (b.onclick = () => (typeof cupTrip !== "undefined" && cupTrip ? closeTrip() : closeCup())));
$("statsBtn").onclick = () => openStats();
$("statsBack").onclick = () => closeStats();
opt("ownBtn", (b) => (b.onclick = () => openOwn()));
opt("ownBack", (b) => (b.onclick = () => closeOwn()));
$("reset").onclick = () => resetCar();
opt("mapBtn", (b) => (b.onclick = () => { toggleMap(); b.blur(); }));

// The menu has three views (#choose[data-view]): "solo" (track, car, Start, and Race together), "together" (before
// a room: your name, Host a room with its track picker, or Join with a code) and "room" (in a room: the track to see,
// your car until the race starts, the room). The track picker moves into the host part in "together".
let togetherOpen = false;
function menuMode() { return netOn() ? "room" : togetherOpen ? "together" : "solo"; }
function showView() {
  const c = $("choose"), v = menuMode(), slot = document.getElementById("hostLevel");
  if (c.dataset.view === v) return;
  c.dataset.view = v;
  if (!slot || !document.getElementById("carPick")) return; // a page from the release before
  if (v === "together") slot.appendChild($("levels")); else c.insertBefore($("levels"), $("carPick"));
}
function openTogether() { togetherOpen = true; ownOff(); levelInfo(); showView(); opt("newCode", (b) => b.focus({ preventScroll: true })); }
// (back while a room is still being joined calls that off too, or it would pull you in later)
function closeTogether() { if (NET.code && !NET.room) netLeave(); togetherOpen = false; hideMismatch(); levelInfo(); showView(); opt("togetherBtn", (b) => b.focus({ preventScroll: true })); }
opt("togetherBtn", (b) => (b.onclick = openTogether));
opt("mpBack", (b) => (b.onclick = closeTogether));

function onNetChange() {
  const on = netOn();
  showView(); if (typeof dareInfo === "function") dareInfo();
  $("mpOff").hidden = on; $("mpOn").hidden = !on;
  $("roomCode").textContent = NET.code;
  $("netStatus").textContent = NET.status || (on ? searchNote() : "");
  const L = on ? leader() : null, busy = on && !!roomRace(), watcher = spectator();
  // the three steps of a room: open (waiting for the start), a race on, the result of the last race
  const rows = resultRows(), phase = busy ? 2 : rows.length && NET.res ? 3 : 1;
  $("phases").querySelectorAll("li").forEach((li, i) => li.classList.toggle("on", i + 1 === phase));
  // who comes in while a race is on watches it: they can race from the next race on (lateJoin())
  if (on && lateJoin(busy)) return; // setRole() drew the room again (or started watching)
  if (!busy && NET.late && on) { NET.late = false; setRole("race"); return; } // that race is over: you race the next one
  $("asRacer").disabled = busy && watcher;
  opt("lateNote", (el) => (el.hidden = !(busy && watcher && NET.late)));
  $("asRacer").setAttribute("aria-pressed", String(!watcher)); $("asWatcher").setAttribute("aria-pressed", String(watcher));
  $("peers").innerHTML = on ? peerList(L) : "";
  $("lastRace").hidden = phase !== 3;
  if (phase === 3) $("lastRace").innerHTML = `<b>${t("lastRace")}</b>` + resultList(rows);
  const odd = on ? otherVersions() : [];
  opt("versionNote", (el) => (el.textContent = odd.length ? t("versionWarn", { names: odd.map((p) => p.name || t("player")).join(", "), v: GAME_VERSION }) : ""));
  if (on && NET.code) showRoomLink();
  $("hostNote").textContent = !on ? "" : L ? t("hostNote", { name: L.name || t("player") }) : peerCount() ? t("youStart") : "";
  fillInfo(L);
  const ready = canStart();
  $("go").disabled = !ready;
  $("go").textContent = busy ? t("raceBusy") : L ? t("waitHost", { name: L.name || t("player") })
    : on && !racerOrder().length ? t("noRacers") : !ready ? t("connecting") : on && peerCount() ? t("startAll") : t("start");
  $("lPrev").disabled = $("lNext").disabled = !!L;
  if (mode === "menu") {
    // a start that came while a spectator had settings or controls open: watch it now, if it is still the newest
    const pend = NET.pend; NET.pend = null;
    if (pend && on && spectator() && pend.id === NET.top) { watchRace(pend.id, pend.lv, pend.order, pend.bots); return; }
    followLeader(); menuPlace();
  }
  $("watchBtn").hidden = !busy;
  if (mode === "result") showResult();
}
// Someone who joins while the room races can only watch that race (a started race is never joined halfway): the
// first time others are heard after joining (NET.fresh, set in netJoin), a race on makes you a spectator (NET.late).
// Kept in main.js, its only caller, so a main.js next to an older cached net.js still works.
// Once that race is over you are a racer again (onNetChange() in main.js), unless you pressed Watch yourself.
function lateJoin(busy) {
  if (!NET.fresh || !Object.values(NET.peers).some((p) => p.hello)) return false;
  NET.fresh = false;
  if (!busy || NET.role === "watch") return false;
  NET.late = true; setRole("watch"); return true;
}
// While nobody else is in the room: how the search goes, so a room that stays empty says why
// Every step says what is going on: the servers and how long the search has taken, a player found and being connected,
// a connection that failed and is being tried again, someone who left (NET.note, set in net.js, for a few seconds).
function searchNote() {
  if (mode !== "menu") return "";
  const now = performance.now(), note = NET.note && now < NET.note.until ? t(NET.note.key, { name: NET.note.name || t("player") }) : "";
  const found = Object.values(NET.peers).some((p) => !p.hello);
  if (peerCount()) return found ? t("peerFound") : note;
  const rc = typeof relayCount === "function" ? relayCount() : null;
  if (rc && !rc[0]) return now - NET.joinedAt > 8000 ? t("noRelays") : t("connectServers");
  const base = rc ? t("relays", { n: rc[0], all: rc[1] }) + " · " : "";
  const s = Math.floor((now - (NET.aloneAt || NET.joinedAt)) / 1000);
  return (note ? note + " · " : "") + base + t(s > 20 ? "nobodyYet" : "searching", { code: NET.code, s });
}
// Everyone in the room: racers first, with their number (the grid order), then the spectators; each with what they
// are (host: starts the races; guest: races; spectator: watches) and their car
function peerList(L) {
  const all = [{ id: NET.selfId, name: playerName(), car: carI, role: NET.role, me: true, lead: !L }]
    .concat(Object.values(NET.peers).filter((p) => p.hello).map((p) => ({ id: p.id, name: p.name, car: p.car, role: p.role, racing: !!p.racing, lead: L === p, v: p.v })));
  for (const p of all) p.num = p.role === "watch" ? 0 : racerNumber(p.id);
  all.sort((a, b) => (a.num || 99) - (b.num || 99) || (a.id < b.id ? -1 : 1));
  return all.map((p) => {
    // alone in a room you joined, you are a guest (you only lead once others are there to start for)
    const lead = p.lead && !(p.me && !NET.host && !peerCount());
    const tag = lead ? "host" : p.role === "watch" ? "watcher" : "guest";
    const tags = `<i class="tag ${tag}">${t("tag_" + tag)}</i>` + (lead && p.role === "watch" ? ` <i class="tag watcher">${t("tag_watcher")}</i>` : "");
    const car = p.role === "watch" ? "" : " · " + esc(CARS[p.car] ? CARS[p.car].name : "");
    const ver = !p.me && p.v !== GAME_VERSION ? ` <i class="tag warn">⚠ ${p.v ? t("versionTag", { v: p.v }) : "?"}</i>` : "";
    return `<li${p.me ? ' class="me"' : ""}><span class="num">${p.num || "👀"}</span><b>${esc(p.name || "…")}</b>${p.me ? " (" + t("you") + ")" : ""} ${tags}${ver}${car}${p.racing ? " · " + t("onTrack") : ""}</li>`;
  }).join("");
}
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

const PANELS = ["choose", "pauseCard", "result", "settings", "help", "statsPanel", "garagePanel", "cupPanel", "ownPanel"];
let cupNext = null; // the championship whose next stage starts now (cup.js)
function showPanel(id) { PANELS.forEach((p) => opt(p, (el) => (el.hidden = p !== id))); $("menu").hidden = !id; }

// Which race the room is in. Every race has a key "epoch:starter": an epoch (a counter) and the id of the player
// who started it. A new start takes an epoch one higher than any this player has seen (in start, hello or pos), so
// it outranks every race so far. Every player remembers the highest race seen anywhere (NET.top) and joins a start
// only when it is that race and they are on its grid (order). So two Starts pressed at once settle on the higher
// key, and a late start never pulls anyone back, whatever order messages arrive in and whatever the clocks say.
// Start for everyone works only while nobody in the room is racing, after every hello has arrived (canStart() in
// net.js); a player who joins during a race can only watch it (mode "watch"). One parser checks every race id,
// wherever it comes from; epochs stay below EPOCH_MAX.
const EPOCH_MAX = 999999999;
function raceKey(id) {
  const m = /^(\d{1,9}):([A-Za-z0-9_-]{1,40})$/.exec(String(id || ""));
  return m ? { e: +m[1], who: m[2] } : null;
}
function raceAfter(a, b) {
  const A = raceKey(a), B = raceKey(b);
  if (!A) return false; if (!B) return true;
  return A.e !== B.e ? A.e > B.e : A.who > B.who;
}
// NET.top: the highest race this player has seen anywhere, joined or not
function seeRace(id) {
  const k = raceKey(id); if (!k) return;
  if (k.e > NET.epoch) NET.epoch = Math.min(k.e, EPOCH_MAX);
  if (raceAfter(id, NET.top)) NET.top = id;
}
function racingNow() { return !!NET.race && !st.finished && mode !== "menu" && mode !== "result" && mode !== "watch"; }
function startRace(broadcast) {
  ensureWorld();
  if (!canStart()) return;
  // only the racers stand on the grid; spectators (the starter too, if they watch) follow the race from the side
  // (in front of them the opponents that fill up the room: fill.js)
  const racers = netOn() ? racerOrder() : ["me"], bots = netOn() ? makeBots(racers) : null, order = bots ? botIds(bots).concat(racers) : racers;
  const id = Math.min(NET.epoch + 1, EPOCH_MAX) + ":" + (NET.selfId || "me");
  seeRace(id);
  if (broadcast && netOn()) netSend("start", bots ? { level, order, id, bots } : { level, order, id });
  if (spectator()) watchRace(id, level, order, bots); else beginRace(level, order, id, 0, bots);
}
function remoteStart(lv, order, id, bots = null) {
  seeRace(id);
  if (id !== NET.top || id === NET.race || id === NET.watch) return; // not the newest race we know of, or already in it
  // a spectator watches every race the room starts (from the menu, the last result, or still watching the race
  // before it); someone watching who is not on the new grid follows the new race too
  const off = spectator() || !order.includes(NET.selfId);
  if (off && mode === "watch") { watchRace(id, lv, order, bots); return; }
  if (spectator()) {
    if (mode === "menu" || mode === "result") watchRace(id, lv, order, bots);
    else { // settings or controls open: keep its results now, and watch it once back in the menu (onNetChange)
      NET.pend = { id, lv, order, bots }; NET.res = id; NET.mine = null; NET.results = {}; NET.order = order;
    }
    return;
  }
  if (!order.includes(NET.selfId)) return;       // not on its grid (joined just after it started): watch it instead
  beginRace(lv, order, id, 0, bots);
}
// Race `id` started `ago` seconds ago with you on its grid, but its start never reached you (the connection was gone
// just then): get in after all, with the clock running as for everyone. Only once per race, so nobody who left the
// race is pulled back into it.
function missedStart(lv, order, id, ago, bots = null) {
  if (id !== NET.top || id === NET.began || mode === "watch" || spectator() || !order.includes(NET.selfId)) return;
  beginRace(lv, order, id, ago, bots);
}

// ---------- watching a race you are not in ----------
let watchI = 0;
// the cars worth following: still racing the watched race, not finished, heard from lately
function watchable() {
  const now = performance.now();
  return Object.values(NET.peers).filter((p) => p.mesh && p.racing === NET.watch && p.cur && p.cur.r === NET.watch && !p.cur.f && now - p.cur.t < 3000);
}
function startWatch() {
  const r = roomRace(); if (!r) return;
  // the racers' level, as they send it with every position of this race, so their cars drive on the right road
  const racers = Object.values(NET.peers).filter((p) => p.racing === r);
  const racer = racers.find((p) => p.cur && p.cur.r === r && p.cur.lv);
  watchRace(r, racer ? racer.cur.lv : level, racers.map((p) => p.id).sort(), (racers.find((p) => p.bots) || {}).bots);
}
// watch race `id` on level `lv`; order: its grid (the racers), so the countdown shows them in their slots
function watchRace(id, lv, order, bots = null) {
  if (lv !== level) setLevel(lv, true); else ensureWorld();
  // the same race again (a finished racer, or a spectator back to watching): keep its grid and the results so far
  const same = NET.res === id;
  if (!same || !NET.bots) setBots(bots);
  // Straight from your own result (a finished racer): your race goes on behind it as it does on the result screen
  // (NET.race stays: your car at the finish, the race clock, the opponents you drive), and Back returns to the result.
  const mine = same && NET.race === id && st.finished;
  NET.watch = id; if (!mine) NET.race = "";
  if (!same || !NET.order.length) NET.order = order;
  if (!same) { NET.res = id; NET.mine = null; NET.results = {}; resetDebris(); } // a new race: what was knocked over stands again
  for (const k in NET.peers) if (NET.peers[k].cur && NET.peers[k].cur.r !== id) { NET.peers[k].cur = null; NET.peers[k].shown = false; }
  if (!mine) placeRivals(); // the opponents that fill up the room
  watchI = 0; watchLost = 0; mode = "watch"; st.running = false; countdown = 0; $("big").textContent = "";
  document.body.classList.remove("inmenu"); document.body.classList.add("watching"); showPanel(null);
}
function stopWatch() { if (NET.race) { endWatch(); return; } NET.watch = ""; document.body.classList.remove("watching"); toMenu(); }
// the watched race is over: show its result, with the positions, as the racers see it
function endWatch() {
  NET.watch = ""; document.body.classList.remove("watching");
  if (!resultRows().length) { toMenu(); return; }
  mode = "result"; document.body.classList.add("inmenu"); showResult();
}
function watchInfo() {
  const list = watchable(); if (!list.length) return null;
  const p = list[((watchI % list.length) + list.length) % list.length];
  return { p, n: list.length };
}
function beginRace(lv, order, id, ago = 0, bots = null) {
  NET.race = NET.began = id || ""; NET.startAt = performance.now() - ago * 1000; NET.order = order; NET.watch = ""; document.body.classList.remove("watching"); // a spectator who joins the next race
  if (lv !== level) setLevel(lv, true); else ensureWorld();
  st.cup = netOn() ? null : cupNext; cupNext = null; st.cupDents = []; st.cupRows = st.cupGot = null; // a stage of the championship (cup.js)
  setBots(bots, ago);
  placeRivals(); // the opponents (rivals.js), with you behind them on the grid; in a room those that fill it up (fill.js)
  const slot = RIVALS.length && !netOn() ? rivalGrid() : gridSlot(Math.max(0, order.indexOf(NET.selfId || "me")), order.length);
  place(slot.i, slot.side); st.startIdx = slot.i; camH = st.h;
  Object.assign(st, { lap: 1, laps: [], half: false, running: false, finished: false, diff: "" });
  C = myTunedCar(); // on your own with what you bought for it, in a room as it comes
  if (towRace()) buildMyCar(); // with a tow bar, whatever you bought (js/towrace.js)
  resetDebris(); // snowmen and hay bales back where they stood
  repairCar(); if (st.cup) cupDress(st.cup);
  if (typeof placeGhost === "function") placeGhost(); // your best race on this track (ghost.js)
  if (typeof placeCodriver === "function") placeCodriver(); // the pace notes (codriver.js)
  st.hp0 = carHealth(); // the damage you started with costs no points again
  NET.results = {}; NET.res = id || ""; NET.mine = null; NET.wear = null;
  for (const id in NET.peers) { NET.peers[id].cur = null; NET.peers[id].shown = false; NET.peers[id].kick = null; }
  hideLoading();
  mode = "race"; document.body.classList.remove("inmenu"); showPanel(null);
  countdown = 3.99 - ago; lastCount = 4;
  if (countdown <= 0) { st.running = true; st.lapStart = now - (1 - countdown); countdown = 0; $("big").textContent = ""; } // in late
}
function pause() {
  if (mode !== "race") return;
  mode = "pause"; showPanel("pauseCard");
  pauseInfo();
  $("pauseNote").hidden = !netOn(); opt("photoBtn", (b) => (b.hidden = !(typeof photoCan === "function" && photoCan())));
  $("quit").textContent = t(netOn() ? "leave" : st.cup ? "cupLeave" : "toMenu");
  $("resume").focus();
}
// on the pause card: which track this is, and how far you are
function pauseInfo() { opt("pauseLevel", (el) => { el.innerHTML = `<b>${esc(LEVELS[level].name)}</b> · ${T.stage ? "" : esc(t("lap")) + " "}${esc(lapText(st.lap, st.idx))}`; }); }
function resume() { if (mode === "pause") { mode = "race"; showPanel(null); } }
// a race on your own pauses when the page is hidden (another tab, another app on the phone)
document.addEventListener("visibilitychange", () => { if (document.hidden && mode === "race" && !netOn()) pause(); });
function toMenu() {
  statSave(); saveGarage();
  if (typeof updateReady !== "undefined" && updateReady && !netOn()) { location.reload(); return; } // a new release came in during the race: load it now
  const wasRacing = racingNow() || mode === "result", cup = st.cup, lent = towRace();
  chore(carsAhead, true); // and then the opponents of the next race (buildRivalsAhead() in rivals.js)
  st.cup = cupNext = st.cupRows = null;
  mode = "menu"; st.running = false; countdown = 0; $("big").textContent = ""; clearRivals(); if (typeof clearGhost === "function") clearGhost();
  document.body.classList.remove("watching"); NET.watch = "";
  NET.race = ""; // back in the menu you are out of that race (NET.top keeps the order of races)
  if (wasRacing) netSend("hello", myHello()); // tell the room we stopped racing
  if (lent) buildMyCar(); else repairCar(); // (the caravan race's caravan stays behind)
  document.body.classList.add("inmenu"); showPanel("choose"); menuPlace(true); onNetChange();
  if (typeof paceMenu === "function") paceMenu();
  if (cup) openCup(); // on to the table and the service
}
function finish() {
  st.running = false; st.finished = true;
  const total = st.laps.reduce((a, b) => a + b, 0), best = Math.min(...st.laps);
  st.towed = typeof rig !== "undefined" && rig ? (rig.off ? "lost" : "home") : "";
  netSend("done", { total, best, r: NET.race });
  sfx("finish"); statRace();
  st.endDirt = st.dirt; // the others go on seeing the car as it came in, also when winLamps() builds yours again, clean
  st.total = total; NET.mine = { total, best };
  // before winLamps(), which builds the car again, whole and clean
  const beaten = RIVALS.length && !netOn() ? RIVALS.length - resultRows().findIndex((r) => r.me) : 0;
  st.points = racePoints(T.len * raceLaps() / 1000, total, 1 - (st.hp0 - carHealth()), beaten, netOn() ? "normal" : st.diff || myDifficulty()); earnPoints(st.points);
  if (typeof medalFinish === "function") medalFinish(best);
  if (typeof ghostFinish === "function") ghostFinish(total);
  if (typeof dareFinish === "function") dareFinish(total);
  st.feud = feudRace();
  if (st.cup) cupFinish();
  st.prize = winLamps();
  mode = "result"; document.body.classList.add("inmenu"); showResult();
}
// Someone finished while you still drive (or watch): a line in view for a few seconds with their place and time;
// you drive on and finish the race yourself
let toastTimer = 0;
function onPeerDone(id) {
  const r = NET.results[id];
  if (r) doneToast(r.name || t("player"), r.total, (row) => row === r);
}
function doneToast(name, total, mine) { // mine(row): their own row, for two who finish in the same moment
  const el = document.getElementById("toast");
  if (!el || !(racingNow() || mode === "watch")) return;
  const n = resultRows().findIndex(mine) + 1;
  el.innerHTML = esc(t("doneToast", { name, n, time: fmt(total) })).replace(/^(🏁 )(.*?)(:)/, "$1<b>$2</b>$3");
  el.hidden = false;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => (el.hidden = true), 4000);
}
// The result of the last race you drove or watched: everyone who finished, fastest first (their position)
function resultRows() {
  const rows = NET.mine ? [{ name: playerName() + " (" + t("you") + ")", total: NET.mine.total, best: NET.mine.best, me: true, ...(towRace() && st.towed === "lost" ? { lost: true } : {}) }] : [];
  return rows.concat(Object.values(NET.results), rivalRows()).sort((a, b) => !!a.lost - !!b.lost || a.total - b.total); // (lost: its caravan, in the caravan race)
}
// The result screen: everyone who finished, then the racers of this race still on the track (in the room, no
// result yet), furthest first, with their lap; it is drawn again whenever a result or a position comes in
function standings() {
  if (st.cupRows) return st.cupRows; // a stage of the championship: everyone's result is known (cupRest() in cup.js)
  const driving = (NET.order || []).filter((id) => NET.peers[id] && !NET.results[id]).map((id) => {
    const p = NET.peers[id], c = p.cur && p.cur.r === NET.res ? p.cur : null;
    return { name: p.name || t("player"), driving: true, lap: c ? Math.min(c.l, LAPS) : 1, i: c ? c.i : 0, prog: c ? progress(c.l, c.i, false) : 0 };
  }).concat(rivalsDriving()).sort((a, b) => b.prog - a.prog);
  return resultRows().concat(driving);
}
function resultList(rows) {
  return `<ol class="standings">${rows.map((r, i) => r.driving
    ? `<li class="driving"><span class="num">${i + 1}</span><b>${esc(r.name)}</b> <small>${T.stage ? t("stillStage", { km: lapText(1, r.i) }) : t("stillDriving", { lap: r.lap + " / " + raceLaps() })}</small></li>`
    : `<li${r.me ? ' class="me"' : ""}><span class="num">${i + 1}</span><b>${esc(r.name)}</b>${r.car ? ` <small>${esc([r.car, driverLine(r.name)].filter(Boolean).join(" · "))}</small>` : ""} ${fmt(r.total)}${r.lost ? ` <small>${t("vanLost")}</small>` : ""}${T.stage ? "" : ` <small>${t("bestLapSmall", { t: fmt(r.best) })}</small>`}</li>`).join("")}</ol>`;
}
function showResult() {
  showPanel("result");
  const mine = !!NET.mine, place = mine && RIVALS.length && !netOn() ? resultRows().findIndex((r) => r.me) + 1 : 0;
  $("resultTitle").textContent = place ? t("placeOf", { medal: ["🥇", "🥈", "🥉"][place - 1] || "🏁", n: place, of: RIVALS.length + 1 }) : mine ? t("finish") : t("phase3");
  $("resultBody").innerHTML =
    (mine && st.cup ? cupLine() : "") + `<p>${mine ? esc(C.name) + " · " : ""}${esc(LEVELS[level].name)}</p>` + resultList(standings()) +
    (mine ? (T.stage ? "" : `<p>${t("yourLaps", { laps: st.laps.map(fmt).join(" · ") })}</p>`) + `<p>${t(T.stage ? "bestStage" : "bestEver")} <b>${fmt(st.best)}</b></p>` + (typeof medalLine === "function" ? medalLine() : "") + (typeof dareResult === "function" ? dareResult() : "") + (typeof ghostLine === "function" ? ghostLine() : "") + (typeof caravanLine === "function" ? caravanLine() : "") +
      (st.points ? pointsLines(st.points) : "") + feudLine(st.feud) + (st.prize ? `<p class="prize">${t("lampsWon")}</p>` : "") : "");
  opt("resultWatch", (b) => (b.hidden = !(netOn() && roomRace()))); // others still drive: watch them, as a spectator does
  if (typeof dareButton === "function") dareButton();
  opt("replayBtn", (b) => (b.hidden = !(mine && typeof replayCan === "function" && replayCan())));
}
$("back").onclick = () => toMenu();
if (typeof openPhoto === "function") { // photo mode (photo.js): from the pause card and from the replay
  for (const [id, f] of [["photoBtn", openPhoto], ["replayPhoto", openPhoto], ["photoTake", takePhoto], ["photoClose", closePhoto]]) opt(id, (b) => (b.onclick = () => { b.blur(); f(); }));
  opt("photoZoom", (el) => { el.oninput = () => { if (photo) photo.fov = PHOTO_FOV[1] - el.value / 100 * (PHOTO_FOV[1] - PHOTO_FOV[0]); }; el.onchange = () => el.blur(); });
}
if (typeof openReplay === "function") { // looking back at the race (replay.js)
  opt("replayBtn", (b) => (b.onclick = openReplay)); opt("replayPrev", (b) => (b.onclick = () => replayGo(-1))); opt("replayNext", (b) => (b.onclick = () => replayGo(1)));
}
if (typeof dareShare === "function") { // a friend's challenge, and yours to a friend (dare.js)
  opt("dareGo", (b) => (b.onclick = dareGo)); opt("dareDrop", (b) => (b.onclick = dareDrop)); opt("dareBtn", (b) => (b.onclick = dareShare));
}

// Menu actions from the keyboard and the controller (input.js). In the settings, controls, pause and result
// screens ↑ ↓ move the focus, ← → change a slider or move along a row, OK presses, back closes.
function focusables() {
  const panel = PANELS.map($).find((p) => !p.hidden);
  return panel ? [...panel.querySelectorAll("button, input, summary, a[href]")].filter((e) => e.offsetParent !== null && !e.disabled) : [];
}
function moveFocus(d) {
  const list = focusables(); if (!list.length) return;
  const i = list.indexOf(document.activeElement);
  const next = list[i < 0 ? 0 : (i + d + list.length) % list.length];
  next.focus(); if (next.scrollIntoView) next.scrollIntoView({ block: "nearest" });
  sfx("tick");
}
function panelAction(a, from) {
  const el = document.activeElement;
  if (a === "up") moveFocus(-1);
  else if (a === "down") moveFocus(1);
  else if (a === "left" || a === "right") {
    if (el && el.type === "range") {
      el.value = +el.value + (a === "right" ? 1 : -1) * (+el.step || 1) * 2; el.dispatchEvent(new Event("input"));
    } else moveFocus(a === "right" ? 1 : -1);
  } else if (a === "ok" && from !== "keys" && el && el.click) el.click();
  else return false;
  return true;
}
function uiAction(a, from) {
  // while "Turn your screen" covers the game, keys and a controller do nothing behind it (no start, no resume):
  // turn the screen, or tap one of its buttons
  if (rotateShown()) return;
  if (mode === "photo") { // flying is with the same keys (flyCam())
    if (a === "back" || a === "pause") closePhoto(); else if ((a === "ok" && from === "keys" && !(document.activeElement && document.activeElement.closest("#photoBar"))) || a === "reset" || a === "camera") takePhoto();
    return;
  }
  if (typeof replaying === "function" && replaying() && a !== "back" && a !== "pause" && a !== "ok") { if (a === "left" || a === "right") replayGo(a === "left" ? -1 : 1); return; } // looking back at your race: ← → another shot
  if (mode === "intro" && a === "ok" && from === "keys" && document.activeElement && document.activeElement.closest("#replayBar")) return; // Enter or Space on a button of its bar is that button's
  if (mode === "intro") { if (typeof skipIntro === "function") skipIntro(); return; } // any key or button skips the intro
  if (mode === "menu") {
    const f = document.activeElement;
    if (f && (f.tagName === "TEXTAREA" || (f.tagName === "INPUT" && !/^(range|checkbox|radio|button)$/.test(f.type)))) return; // typing a name or code
    if (menuMode() === "together" && (a === "back" || a === "pause")) closeTogether();
    else if (a === "pause" && from !== "keys") openSettings("choose");
    else if (a === "select") openHelp("choose");
    else if (from === "stick" || from === "pad" || from === "keys") {
      if (menuMode() === "together") { if (a === "up" || a === "down") stepLevel(a === "down" ? 1 : -1); }
      else if (a === "left") { setCar(nextCar(-1)); revShow(); }
      else if (a === "right") { setCar(nextCar(1)); revShow(); }
      else if (a === "up" || a === "down") stepLevel(a === "down" ? 1 : -1);
      else if (a === "ok" && from !== "keys" && menuMode() !== "together") goRace();
    }
  } else if (mode === "watch") {
    if (freeCam && (a === "left" || a === "right")) {} // they turn the free camera (flyCam())
    else if (a === "left") watchI--; else if (a === "right") watchI++;
    else if (a === "camera" || a === "reset") toggleFreeCam(); // C, or Y on a controller
    else if (a === "map" || a === "select") toggleMap();
    else if (a === "back" || a === "pause") stopWatch();
  } else if (mode === "race") {
    if (a === "pause") pause();
    else if (a === "reset") resetCar();
    else if (a === "camera") nextCamera();
    else if (a === "map" || a === "select") toggleMap();
  } else if (mode === "settings") {
    if (a === "back" || a === "pause") closeSettings(); else panelAction(a, from);
  } else if (mode === "help") {
    if (a === "back" || a === "pause" || a === "select") closeHelp(); else panelAction(a, from);
  } else if (mode === "stats") {
    if (a === "back" || a === "pause") closeStats(); else panelAction(a, from);
  } else if (mode === "own") {
    if (a === "back" || a === "pause") closeOwn(); else panelAction(a, from);
  } else if (mode === "garage") {
    if (a === "back" || a === "pause") closeGarage(); else panelAction(a, from);
  } else if (mode === "cup") {
    if (a === "back" || a === "pause") { if (typeof cupTrip !== "undefined" && cupTrip) closeTrip(); else closeCup(); } else panelAction(a, from);
  } else if (mode === "pause") {
    if (a === "pause" || a === "back") resume(); else panelAction(a, from);
  } else if (mode === "result") {
    if (a === "back" || a === "pause") toMenu(); else panelAction(a, from);
  }
}

// The field of view at rest, and how much wider it gets at full speed (about 200 km/h). Kept here, beside render(),
// its only user: an old cached world.js next to this main.js (the service worker falls back file by file) still works.
// Not FOV: the first build of this change declared that in world.js, and two declarations of one name stop the page.
const CAM_FOV = 52, CAM_FOV_FAST = 16;
// the rally lamps' beam: further and narrower than the headlights (headLight in world.js); here, beside render(),
// because an older cached world.js would not have it
const RALLY_BEAM = 3.2, rallyLight = new THREE.SpotLight(0xfff6dd, 0, 150, 0.32, 0.4, 1);
scene.add(rallyLight, rallyLight.target);

// ---------- the spectator's free camera ----------
// While watching, 🎥 (C, or Y on a controller) lets the camera loose: it flies where you look, turned with the
// steering (← →, ◀ ▶, the left stick), dragging or the right stick, forward and back with gas and brake, up and down
// with Q and E, the mouse wheel or HAND. It goes faster the higher it is, stays over the ground (FREE_MIN above it)
// and no further than FREE_OUT from the track. Back to following: the same button. Nothing of it is sent.
const FREE_SPEED = 28, FREE_TURN = 1.5, FREE_RISE = 14, FREE_LOOK = 0.005, FREE_MIN = 1.5, FREE_TOP = 400, FREE_OUT = 600;
let freeCam = null, freeDrag = null; // freeCam: { x, y, z, yaw, pitch, look, lookP, rise } while flying; null: following a car
function toggleFreeCam(on = !freeCam) {
  if (on && (mode === "watch" || mode === "photo")) {
    const d = new V3(); camera.getWorldDirection(d);
    freeCam = { x: camera.position.x, y: camera.position.y, z: camera.position.z, yaw: Math.atan2(d.x, d.z), pitch: Math.asin(Math.max(-1, Math.min(1, d.y))), look: 0, lookP: 0, rise: 0 };
  } else freeCam = null;
  freeDrag = null;
  document.body.classList.toggle("freecam", !!freeCam);
  opt("freeCam", (el) => { el.textContent = t(freeCam ? "followBtn" : "freeCamBtn"); el.setAttribute("aria-pressed", String(!!freeCam)); });
}
function flyCam(dt) {
  const f = freeCam, pad = typeof getPad === "function" ? getPad() : null, k = typeof keys === "object" ? keys : {};
  let rx = 0, ry = 0; // the right stick: look round
  if (pad && pad.axes) { const a2 = pad.axes[2] || 0, a3 = pad.axes[3] || 0; rx = Math.abs(a2) > 0.15 ? a2 : 0; ry = Math.abs(a3) > 0.15 ? a3 : 0; }
  const near = photo ? camera.fov / CAM_FOV : 1, slow = photo ? PHOTO_PACE : 1; // (photo mode: slower, and turning less the nearer it is zoomed in)
  f.yaw += ((input.steer - rx) * FREE_TURN * dt + f.look) * near;
  f.pitch = Math.max(-1.35, Math.min(photo ? 1.2 : 0.6, f.pitch + (f.lookP - ry * FREE_TURN * dt) * near));
  f.look = f.lookP = 0;
  const ground = groundY(f.x, f.z), sp = FREE_SPEED * slow * (1 + Math.max(0, f.y - ground) / 40);
  const go = (input.gas - input.brake) * sp * dt, up = (input.hand || k.rise ? 1 : 0) - (k.sink ? 1 : 0);
  f.x += Math.sin(f.yaw) * Math.cos(f.pitch) * go; f.z += Math.cos(f.yaw) * Math.cos(f.pitch) * go;
  f.y += Math.sin(f.pitch) * go + up * FREE_RISE * slow * dt * (1 + Math.max(0, f.y - ground) / 60) + f.rise * slow; f.rise = 0;
  // within reach of the track, over the ground and under the clouds
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const s of S) { if (s.x < x0) x0 = s.x; if (s.x > x1) x1 = s.x; if (s.z < z0) z0 = s.z; if (s.z > z1) z1 = s.z; }
  f.x = Math.max(x0 - FREE_OUT, Math.min(x1 + FREE_OUT, f.x)); f.z = Math.max(z0 - FREE_OUT, Math.min(z1 + FREE_OUT, f.z));
  const floor = photo ? heightAt(f.x, f.z, nearest(f.x, f.z, st.idx, Math.ceil(M / 2))) + PHOTO_LOW : groundY(f.x, f.z) + FREE_MIN;
  f.y = Math.max(floor, Math.min(floor + FREE_TOP, f.y));
  camera.position.set(f.x, f.y, f.z);
  camera.lookAt(f.x + Math.sin(f.yaw) * Math.cos(f.pitch), f.y + Math.sin(f.pitch), f.z + Math.cos(f.yaw) * Math.cos(f.pitch));
}
opt("freeCam", (el) => (el.onclick = () => { toggleFreeCam(); el.blur(); }));
// look round by dragging (a mouse, a finger on the screen), up and down with the mouse wheel
renderer.domElement.addEventListener("pointerdown", (e) => { if (freeCam) freeDrag = { id: e.pointerId, x: e.clientX, y: e.clientY }; });
addEventListener("pointermove", (e) => {
  if (!freeCam || !freeDrag || e.pointerId !== freeDrag.id) return;
  freeCam.look -= (e.clientX - freeDrag.x) * FREE_LOOK; freeCam.lookP -= (e.clientY - freeDrag.y) * FREE_LOOK;
  freeDrag.x = e.clientX; freeDrag.y = e.clientY;
});
["pointerup", "pointercancel"].forEach((n) => addEventListener(n, (e) => { if (freeDrag && e.pointerId === freeDrag.id) freeDrag = null; }));
renderer.domElement.addEventListener("wheel", (e) => { if (freeCam) { freeCam.rise -= e.deltaY * 0.05; e.preventDefault(); } }, { passive: false });

// ---------- the wind ----------
// The level's wind (T.wind: [from, m/s], from in compass degrees, north +z, east −x) with gusts that come and go
// over the wind clock st.wt (the fixed steps since the car was last placed, so the same inputs drive the same
// way). Returns where it blows to (x, z, in m/s) and how hard (ms). i: a road sample, whose shelter (a tunnel keeps
// it all off, a rock cutting part of it) is taken into account; −1 for the open air (the flags).
function windNow(i) {
  const w = T.wind || [0, 0], a = w[0] * Math.PI / 180, g = st.wt || 0, gust = 1 + 0.16 * Math.sin(g * 0.47) + 0.09 * Math.sin(g * 1.31 + 2);
  const sh = i >= 0 && typeof shelterK !== "undefined" ? shelterK[i] || 0 : 0, ms = w[1] * gust * (1 - sh);
  return { x: Math.sin(a) * ms, z: -Math.cos(a) * ms, ms };
}
// the wind in words (Beaufort, roughly): calm, light, moderate, fresh, strong, gale; and from which of 8 directions
function windWord(ms) { return t("wind" + [1.6, 5.5, 8, 10.8, 17.2, 1e9].findIndex((v) => ms < v)); }
function windFrom(deg) { return t("dir" + Math.round(((deg % 360) + 360) % 360 / 45) % 8); }
function windLine(L) {
  const w = L.wind || [0, 0];
  return "🌬 " + windWord(w[1]) + (w[1] >= 1.6 ? " " + t("windFrom", { dir: windFrom(w[0]) }) : "") + " · " + num(w[1], w[1] % 1 ? 1 : 0) + "\u00a0m/s";
}

// ---------- physics ----------
// The engine: dv/dt = a·gas − b·v on tarmac. Full gas settles at the top speed (a/b), and from standstill
// v(t) = top·(1 − e^(−b·t)), so b follows from the 0-100 time and a from the top speed.
function carEngine(c) {
  const top = c.kmh / 3.6, b = -Math.log(1 - (100 / 3.6) / top) / c.t100;
  return { a: b * top, b };
}
// what rolling costs on each surface (road, verge, terrain, ice), beside the engine's share there (T.max): on grass a
// car gets to about a third of its top speed, on the verge to nearly two thirds. Slower than the road, but you get back.
const OFF_DRAG = [0, 0.03, 0.07, 0];
// four-wheel drive (awd in CARS): the share it wins back of the drive a loose surface costs, and how much better it holds
// its line under full gas where there is hardly any grip (nothing extra on dry tarmac, whose grip is AWD_DRY)
// (slide in CARS is the opposite: a strong rear-wheel drive that loses this share of its grip at full gas and full lock)
const AWD_PULL = 0.4, AWD_GRIP = 0.3, AWD_DRY = 7;
const SURF_PUSH = 26; // how hard a breaking wave pushes, m/s²
function stepCar(dt) {
  st.px = st.x; st.pz = st.z; st.py = st.y; st.ph = st.h; // for drawing between two steps
  st.wt = (st.wt || 0) + dt; // the wind's clock (its gusts)
  const ctl = st.running && mode === "race" && !st.sunk;
  if (st.running && st.diff !== myDifficulty()) st.diff = st.diff ? easier(st.diff, myDifficulty()) : myDifficulty(); // the easiest you drove on, from Go
  const fx = Math.sin(st.h), fz = Math.cos(st.h), rx = Math.cos(st.h), rz = -Math.sin(st.h);
  let vf = st.vx * fx + st.vz * fz, vl = st.vx * rx + st.vz * rz;

  // surface: 0 road, 1 verge, 2 terrain, 3 ice
  const was = st.idx; st.idx = roadUnder(st.x, st.z, st.y, was);
  if (T.stage && Math.abs(st.idx - was) > 80 && st.idx > M * 0.55) st.half = true; // cut past the middle of a stage: it can still be finished
  const s = S[st.idx], lat = Math.abs((st.x - s.x) * s.nx + (st.z - s.z) * s.nz);
  let surf = lat < W / 2 + 0.3 ? 0 : lat < W / 2 + 3.5 ? (bridgeK[st.idx] ? 0 : 1) : 2; // (a bridge has no verge: planks or slabs up to the railing)
  if (T.winter && lakes.some((l) => (l.x - st.x) ** 2 + (l.z - st.z) ** 2 < l.r * l.r)) surf = 3;
  // the frozen big lake: ice everywhere, the ice road over it too (ploughed clear, so a little better than bare ice)
  st.ice = surf < 2 && typeof iceK !== "undefined" && iceK[st.idx] === 1;
  if (st.ice || (surf === 2 && typeof iceAt === "function" && iceAt(st.x, st.z))) surf = 3;
  st.surf = surf;
  // damage (collide.js): a bent front costs power, a bent side grip, and pulls the steering towards it
  // a flat tyre (wheels 0 front right, 1 front left, 2 rear right, 3 rear left) drags, costs grip and pulls to its
  // side, the front ones most
  const dm = st.dmg || { f: 0, r: 0, l: 0, rt: 0 }, slow = hardness().slow, power = 1 - (DMG_POWER * dm.f + 0.1 * dm.r) * slow;
  const flat = (dm.tyre || [0, 0, 0, 0]).map((v) => v > TYRE_FLAT), flats = flat.filter(Boolean).length;
  const eng = carEngine(C), gripBase = T.grip[surf] * C.grip * (1 + (C.wing || 0) * Math.min(1, (st.vf / 45) ** 2)) * (1 - 0.15 * Math.max(dm.l, dm.rt)) * (1 - 0.12 * flats) * (st.ice ? ICE_ROAD_GRIP : 1);
  const pullK = C.awd ? T.max[surf] + (1 - T.max[surf]) * AWD_PULL : T.max[surf];
  // in the air (over a jump) the wheels have nothing to push on, grip or steer with
  const air = !!st.air;
  eng.a *= Math.max(0.5, power * (1 - 0.1 * flats * slow)); // never below half: a Swedish car always gets home
  eng.b *= 1 + 0.1 * flats * slow; // a tyre on its rim drags
  const pull = 0.14 * (dm.l - dm.rt) + 0.16 * ((flat[1] ? 1 : 0) - (flat[0] ? 1 : 0)) + 0.07 * ((flat[3] ? 1 : 0) - (flat[2] ? 1 : 0));

  const target = ctl ? Math.max(-1, Math.min(1, input.steer + pull * Math.min(1, Math.abs(vf) / 10))) : 0;
  st.steer += (target - st.steer) * Math.min(1, dt * (Math.abs(target) > 0.05 ? 6 : 9));
  if (C.tow && !air) eng.a = towPull(eng.a * pullK, (heightAt(st.x + fx * 2, st.z + fz * 2, st.idx) - heightAt(st.x, st.z, st.idx)) / 2, vf, surf) / pullK;
  const gas = ctl ? input.gas : 0, brk = ctl ? input.brake : 0, hand = ctl && input.hand;
  if (gas && !air) vf += vf < -0.5 ? 38 * gas * dt : eng.a * pullK * gas * dt; // gas while rolling backwards brakes first
  if (brk && !air) vf -= vf > 1 ? 38 * (C.brake || 1) * brk * dt : C.cvt ? eng.a * pullK * brk * dt : 12 * brk * dt * (vf > -10 ? 1 : 0); // (a belt drive just turns round: it pulls backwards as it does forwards)
  if (hand && !air) vf -= vf * 0.9 * dt;
  vf -= vf * (eng.b + (air ? 0 : OFF_DRAG[surf])) * dt; // air and rolling drag, more on gravel and grass
  if (!gas && !brk && !air) vf -= Math.sign(vf) * Math.min(Math.abs(vf), 2 * dt);
  // hills, on the road and off it: uphill slows you down, downhill speeds you up
  const gy = heightAt(st.x, st.z, st.idx);
  const slope = (heightAt(st.x + fx * 2, st.z + fz * 2, st.idx) - gy) / 2;
  if (!air) vf -= 9.8 * Math.sin(Math.atan(slope)) * dt;
  // the wind: the drag works on the speed through the air, so a tailwind adds to the top speed and a headwind
  // takes from it; a crosswind pushes the car sideways and the tyres' grip holds it (less so on ice, and a light
  // car is pushed more). Only once rolling: a car standing still is not blown away.
  const wn = windNow(st.idx), roll = Math.min(1, Math.abs(vf) / 8);
  if (roll > 0) {
    vf += eng.b * 0.5 * (wn.x * fx + wn.z * fz) * roll * dt;
    vl += 0.3 * (wn.x * rx + wn.z * rz) * roll * Math.min(1.4, Math.max(0.7, 1100 / (C.kg || 1100))) * dt;
  }

  // a wave that breaks over the road (surf, js/coast.js) shoves the car away from the sea and slows it
  const wave = T.surf && !air && !st.sunk && typeof surfAt === "function" ? surfAt(st.x, st.z, st.idx) : null;
  if (wave) {
    vf -= vf * 0.9 * wave.k * dt; vl += SURF_PUSH * wave.k * (wave.nx * rx + wave.nz * rz) * roll * dt;
    if (!(st.waveT > 0) && roll > 0.5) { hitSound("splash", 0.9); rumble(0.5, 220); }
    st.waveT = 1; st.dirt = Math.max(0, (st.dirt || 0) - dt * 0.8); // (it washes the car)
  } else st.waveT = Math.max(0, (st.waveT || 0) - dt);

  // meltwater over the road (melt, js/midnight.js): it drags at the wheels and takes half their grip
  const ford = T.melt && !air && !st.sunk && typeof meltAt === "function" && meltAt(st.x, st.z, st.idx);
  if (ford) {
    vf -= vf * 0.8 * dt;
    if (!(st.fordT > 0) && Math.abs(vf) > 5) { hitSound("splash", Math.min(1, Math.abs(vf) / 30)); rumble(0.35, 160); }
    st.fordT = 0.6; st.dirt = Math.max(0, (st.dirt || 0) - dt * 0.8);
    if (Math.abs(vf) > 8) for (const k of [-1, 1]) puff(st.x + rx * k * 1.2, st.z + rz * k * 1.2, 1.2, 0xe4f1f8, st.y + 0.2);
  } else st.fordT = Math.max(0, (st.fordT || 0) - dt);

  // Steering turns the car, not its momentum: the velocity stays where it was in the world, so after a turn
  // part of it points sideways (slip). The tyres' grip then wears that sideways part down; on tarmac most of it
  // is turned into forward speed, on snow, ice or with the handbrake much less is, so the car slides.
  st.vx = fx * vf + rx * vl; st.vz = fz * vf + rz * vl;
  const steerTurn = st.steer * 2.3 * C.steer * Math.max(-1, Math.min(1, vf / 6)) / (1 + Math.abs(vf) / 45) * (hand ? 1.6 : 1) * (air ? 0.12 : 1) * dt;
  st.h += steerTurn;
  // a car steers with its front wheels, so it turns round its rear axle: the nose swings into the bend and the tail
  // follows, rather than the car spinning round its middle (with the handbrake the rear lets go, so less so)
  const pivot = air ? 0 : -(C.shape && C.shape.wr || -C.len * 0.32) * (hand ? 0.3 : 1);
  st.x += (Math.sin(st.h) - fx) * pivot; st.z += (Math.cos(st.h) - fz) * pivot;
  // spin from a hit (st.w, rad/s) turns the car too, and the tyres slow it down: quickly on tarmac, slowly on ice
  st.h += st.w * dt;
  st.w *= Math.exp(-(1 + gripBase * 0.5) * dt);
  const fx2 = Math.sin(st.h), fz2 = Math.cos(st.h), rx2 = Math.cos(st.h), rz2 = -Math.sin(st.h);
  vf = st.vx * fx2 + st.vz * fz2; vl = st.vx * rx2 + st.vz * rz2;
  const grip = air ? 0 : hand ? gripBase * 0.18 : gripBase * (ford ? 0.5 : 1) * (C.awd ? 1 + AWD_GRIP * gas * Math.max(0, 1 - T.grip[surf] / AWD_DRY) : 1) * (1 - (C.slide || 0) * gas * Math.abs(st.steer)), before = Math.hypot(vf, vl);
  vl *= Math.exp(-grip * dt);
  // of the speed the sideways damping took away, give back a share as forward speed (never more than before)
  const after = Math.hypot(vf, vl), keep = after + (before - after) * Math.min(0.85, grip / 8);
  if (Math.abs(vf) > 0.5) vf = Math.sign(vf) * Math.sqrt(Math.max(0, keep * keep - vl * vl));
  st.vx = fx2 * vf + rx2 * vl; st.vz = fz2 * vf + rz2 * vl;
  st.x += st.vx * dt; st.z += st.vz * dt;

  // bumping into trees, rocks, houses, moose, snowmen, hay bales and the other cars (collide.js)
  const hit = collideStep(dt);
  if (hit) hitEffects(hit, carBody(C).m);
  if (st.dents && st.dents.length) { dentCar(me, st.dents, st.dmg); if (st.cup) st.cupDents.push(...st.dents); shareWear(st.dents, st.dmg); st.dents = []; }
  if (typeof stepCaravan === "function") stepCaravan(dt); // it tugs at the car (caravan.js)
  vl = st.vx * rx2 + st.vz * rz2; vf = st.vx * fx2 + st.vz * fz2;

  // laps: half way round, then over the line; a stage (T.stage): half way along, then over its finish line (T.fin)
  const prev = st.idx, ni = nearest(st.x, st.z, st.idx, 40);
  if (ni > M * 0.45 && ni < M * 0.55) st.half = true;
  if (T.stage ? prev < T.fin && ni >= T.fin && st.half && st.running : prev > M * 0.8 && ni < M * 0.2 && st.half && st.running) {
    const lt = now - st.lapStart; st.laps.push(lt); st.lapStart = now; st.half = false; statLap(lt);
    if (st.best == null || lt < st.best) { st.best = lt; store.set(BEST + T.key, lt); }
    $("best").textContent = fmt(st.best);
    if (st.lap >= raceLaps()) finish(); else { st.lap++; sfx("lap"); }
  }
  if (!T.stage && prev < M * 0.2 && ni > M * 0.8) st.half = false;
  st.idx = ni;
  // the wrong way: driving against the lap's direction (the road's tangent) for a moment shows #wrongWay
  const along = st.vx * S[ni].tx + st.vz * S[ni].tz;
  if (st.running && along < -WRONG_SPEED) st.wrongT = (st.wrongT || 0) + dt;
  else if (!st.running || along > 1) st.wrongT = 0;

  // dust or snow spray, and steam from a badly bent front
  const speed = Math.hypot(st.vx, st.vz);
  if (st.running) statDrive(dt, speed);
  // mud (or snow in winter) builds up on the car as it drives (grimeCar() draws it): fast off the road, slowly on a
  // gravel road, wet or snowy tarmac, hardly at all on dry tarmac; sliding throws up more
  if (speed > 3 && !st.sunk) {
    const rate = [T.gravel ? DIRT_GRAVEL : T.winter ? DIRT_SNOW : T.rain ? DIRT_SNOW : DIRT_ROAD, DIRT_VERGE, DIRT_OFF, DIRT_SNOW][surf];
    st.dirt = Math.min(1, (st.dirt || 0) + rate * Math.min(1.5, speed / 25) * (1 + Math.min(1, Math.abs(vl) / 6)) * dt);
  }
  wearPuffs(st, st.h, C, dm, vf, dt); if (!st.sunk) oilSmoke(st, st.h, C, gas, dt);
  if ((Math.abs(vl) > 3.5 && speed > 6) || (surf > 0 && speed > 8) || (T.winter && speed > 14)) {
    const petals = surf === 2 && cropAt(st.x, st.z) === "rape" ? 0xf6dc2c : undefined; // through a field of rape: petals instead of dust
    for (const k of [-1, 1]) if (Math.random() < 0.7) puff(st.x - fx2 * 1.6 + rx2 * k * 0.9, st.z - fz2 * 1.6 + rz2 * k * 0.9, surf || T.winter ? 1.3 : 0.8, petals, st.y + (petals ? 0.8 : 0));
  }

  // into the water (off the road): a splash, a message, the car sinks and stops, and after SUNK_TIME seconds it is
  // put back on the road where it went in (the race clock keeps running: that is the penalty)
  const water = surf === 2 && mode === "race" && !st.finished ? waterAt(st.x, st.z) : null;
  if (water !== null && !st.sunk) {
    st.sunk = SUNK_TIME; st.sunkY = water; $("splash").hidden = false;
    hitSound("splash", 1); rumble(0.6, 300);
    for (let i = 0; i < 10; i++) puff(st.x + (Math.random() - 0.5) * 3, st.z + (Math.random() - 0.5) * 3, 1.4, 0xd6ecf7, water);
  }
  if (st.sunk) {
    const k = Math.exp(-3 * dt); st.vx *= k; st.vz *= k; st.w = 0;
    st.y += (st.sunkY - 1.1 - st.y) * Math.min(1, dt * 3);
    st.sunk = Math.max(0, st.sunk - dt);
    st.vf = (st.vf || 0) * k; st.gas = 0;
    if (!st.sunk) resetCar();
    return;
  }

  // the height: the car rides on the surface, uphill and downhill, never in it and never floating above it. It
  // has a vertical speed of its own: where the ground falls away faster than the car can follow (a sharp crest at
  // speed) it leaves the road for a moment and comes down under firm gravity (springs and weight), at most a hand
  // high; otherwise it moves with the ground. (An eased height lagged half a metre under the road uphill at speed,
  // and as much above it downhill.)
  const gyNow = heightAt(st.x, st.z, st.idx); // where the car is now, after this step's move (gy was before it)
  const vyGround = Math.max(-20, Math.min(20, (gyNow - (st.gy == null ? gyNow : st.gy)) / dt)); st.gy = gyNow; // capped: a car put somewhere else does not jump
  // A level with jumps lets the car really fly: under plain gravity (springs do not pull it down in the air), as
  // high as the jump throws it, and it lands with a thump.
  const jumps = !!(T.jumps && T.jumps.length);
  st.vy = (st.vy || 0) - (jumps ? JUMP_FALL : CAR_FALL) * dt; st.y += st.vy * dt;
  if (st.y <= gyNow) {
    const impact = vyGround - st.vy; // how hard it comes down (m/s)
    if (st.air && impact > LAND_HARD) {
      const k = Math.min(1, (impact - LAND_HARD) / 6);
      hitSound("snow", 0.3 + 0.7 * k); rumble(0.3 + 0.5 * k, 140);
      for (const side of [-1, 1]) puff(st.x + rx2 * side * 0.9, st.z + rz2 * side * 0.9, 1 + k, undefined, gyNow);
      st.landT = 0.35; st.landK = k;
    }
    st.y = gyNow; st.vy = vyGround; st.air = false; // on the ground: it moves with it
  } else {
    if (st.y > gyNow + (jumps ? JUMP_AIR : CAR_AIR)) { st.y = gyNow + (jumps ? JUMP_AIR : CAR_AIR); st.vy = Math.min(st.vy, vyGround); }
    st.air = st.air || st.y > gyNow + 0.2; // flying until it touches down again (not a hand high over a crest)
  }
  st.landT = Math.max(0, (st.landT || 0) - dt);
  // the body leans in corners (less on a car with a taut chassis: roll in CARS) and pitches under braking and gas (the whole car follows the slope: tiltCar() in world.js)
  // and it sags onto a flat tyre's corner (+z rotation lifts the car's left, +x lowers the nose)
  const sag = tyreSag(dm), sagZ = sag.z, sagX = sag.x;
  me.body.rotation.z += ((-vl * 0.012 * (C.roll || 1) + sagZ) - me.body.rotation.z) * Math.min(1, dt * 8);
  // in the air the nose follows the way it flies (+x lowers the nose); after a hard landing it dips and bounces
  const pitch = st.air ? -Math.atan2(st.vy, Math.max(5, Math.abs(vf))) * 0.7 : (brk ? 0.03 : 0) - (gas ? 0.025 : 0) + sagX;
  me.body.rotation.x += (pitch + (st.landT ? 0.06 * st.landK * Math.sin(st.landT / 0.35 * Math.PI) : 0) - me.body.rotation.x) * Math.min(1, dt * (st.air ? 3 : 6));
  st.vf = vf; st.gas = gas;
}

// The engines (a car's `engine`), for the sound: cyl cylinders (the firing note is rpm / 60 · cyl / 2), lope how
// much an uneven beat at half engine order comes through (a narrow-angle V4 throbs, a five warbles, a six is smooth),
// smooth the second harmonic, turbo (whistle and a hiss when you lift off), idle and red line in rpm. Kept in main.js
// beside render(), which needs it (a main.js next to an older cached data.js still works: a car without `engine` is an i4).
const ENGINES = {
  i2s: { cyl: 2, two: true, lope: 0.7, smooth: 0.9, turbo: false, idle: 900, red: 4600 }, // a two-stroke: every cylinder fires every turn
  v4: { cyl: 4, lope: 0.9, smooth: 0.3, turbo: false, idle: 850, red: 5500 },
  i4: { cyl: 4, lope: 0.15, smooth: 0.6, turbo: false, idle: 800, red: 6000 },
  i4t: { cyl: 4, lope: 0.15, smooth: 0.6, turbo: true, idle: 850, red: 6200 },
  i5: { cyl: 5, lope: 0.55, smooth: 0.5, turbo: false, idle: 750, red: 6500 },
  i5t: { cyl: 5, lope: 0.55, smooth: 0.5, turbo: true, idle: 750, red: 6500 },
  i6: { cyl: 6, lope: 0.1, smooth: 0.9, turbo: false, idle: 700, red: 6000 }, // a straight six
  i6t: { cyl: 6, lope: 0.1, smooth: 0.9, turbo: true, idle: 700, red: 6500 },
  v6t: { cyl: 6, lope: 0.25, smooth: 0.8, turbo: true, deep: 1, idle: 750, red: 6500 }, // the 2.8 V6 turbo: a deeper, darker voice
  v8t: { cyl: 8, lope: 0.5, smooth: 0.8, turbo: true, idle: 850, red: 7500 }
};
// How much of its turbo a car lets you hear (`spool`, 0…1, read by engineTune() and shiftSound() in audio.js). A car
// as it left the factory keeps it quiet: a faint whistle, and on a gear change the boost goes back into the intake with
// a soft whoosh (a recirculating valve). `boost` in CARS sets it per car: lower for the refined 2.0 turbos of about
// 2010 and the light-pressure turbos, a little higher for the classic turbos of the seventies to nineties, whose whoosh
// was part of them, and high for a performance car. Tuning bought in the garage (`engineUp`, garage.js) makes it
// louder: a clear whistle, and the flutter of boost blown off between the gears.
const TURBO_STOCK = 0.3, TURBO_TUNE = 0.2;
const engineVoices = new WeakMap();
function engineOf(c) {
  const e = ENGINES[c.engine] || ENGINES.i4;
  if (!e.turbo) return e;
  const spool = Math.min(1, (c.boost || TURBO_STOCK) + TURBO_TUNE * (c.engineUp || 0));
  let v = engineVoices.get(c);
  if (!v || v.base !== e || v.spool !== spool) engineVoices.set(c, (v = Object.assign({}, e, { base: e, spool })));
  return v;
}
// The gearbox and the revs, for the sound and the HUD (the car's speed comes from carEngine(); the gears do not change
// it). Each car has its own manual gearbox (`gears` in CARS) and engine (ENGINES); the final drive is chosen so the
// red line comes at the top speed in top gear. Shifting is done for you: up near the red line under gas (earlier when
// you cruise), down when the revs drop low, with a short pause while the clutch is out. Pulling away, the clutch slips:
// the revs stay up until the wheels catch up. Before the start you can rev the engine.
function gearing(c) {
  const e = engineOf(c), g = c.gears || [3.5, 2.1, 1.4, 1.0, 0.8], r = c.shape.r || 0.4;
  const final = (e.red * 0.97 / 60) * 2 * Math.PI * r / ((c.kmh / 3.6) * g[g.length - 1]);
  return { e, g, r, final, belt: c.cvt ? c.kmh / 3.6 : 0 };
}
// a belt drive (cvt) has no gears: under gas the revs go straight to where the engine pulls and stay there while the belt
// catches up, and without gas they follow the speed
function beltRevs(gr, v, gas) {
  const k = Math.min(1, Math.abs(v) / gr.belt), red = gr.e.red, low = Math.max(gr.e.idle, red * 0.6 * k);
  return low + (red * (0.74 + 0.23 * k) - low) * gas;
}
function gearRpm(gr, gear, v) { return Math.abs(v) / (2 * Math.PI * gr.r) * 60 * gr.g[gear - 1] * gr.final; }
// the revs of a car seen from outside (an opponent, another player, the intro's film cars), in the gear a driver would pick
function roadRevs(gr, v) {
  if (gr.belt) return beltRevs(gr, v, Math.abs(v) > 0.5 ? 0.85 : 0);
  let gear = 1; while (gear < gr.g.length && gearRpm(gr, gear, v) > gr.e.red * 0.9) gear++;
  return Math.max(gr.e.idle, gearRpm(gr, gear, v));
}
function driveTrain(dt) {
  const gr = gearing(C), e = gr.e, top = gr.g.length, v = st.vf || 0;
  const live = mode === "race" && st.running && !st.sunk && !st.finished;
  const gas = live ? st.gas || 0 : mode === "race" && !st.running && !st.finished ? input.gas : 0;
  st.gear = Math.min(top, Math.max(1, st.gear || 1));
  st.shiftT = Math.max(0, (st.shiftT || 0) - dt);
  let target;
  if (!live) {
    st.gear = 1;
    target = e.idle + gas * (e.red * 0.8 - e.idle); // standing still: free revs
  } else if (gr.belt) {
    st.gear = 1; st.shiftT = 0;
    target = beltRevs(gr, v, st.air && gas > 0.3 ? 1 : Math.max(gas, v < 0.5 ? input.brake : 0)); // (the brake drives it backwards)
  } else {
    const at = gearRpm(gr, st.gear, v), up = gas > 0.3 ? e.red * 0.93 : e.red * 0.6;
    if (st.shiftT <= 0 && st.gear < top && at > up) { st.gear++; st.shiftT = 0.18; }
    else if (st.shiftT <= 0 && st.gear > 1 && at < e.red * (gas > 0.3 ? 0.42 : 0.3)) { st.gear--; st.shiftT = 0.14; }
    target = Math.max(gearRpm(gr, st.gear, v), st.gear === 1 ? e.idle + gas * (e.red * 0.45 - e.idle) : e.idle);
    if (st.shiftT > 0) target = Math.max(e.idle, target * (gas > 0.3 ? 0.97 : 1)); // clutch out: the revs fall to the new gear
    if (st.air && gas > 0.3) target = Math.max(target, e.red * 0.96); // in the air the wheels spin free
  }
  target = Math.min(e.red * 1.02, target);
  st.rpm = (st.rpm || e.idle) + (target - (st.rpm || e.idle)) * Math.min(1, dt * (st.shiftT > 0 ? 18 : live ? 14 : 6));
  st.load = st.shiftT > 0 ? 0 : gas; // what the engine is asked for: the sound's voice under load
}

// your brake lights: the brake pressed in a race while not backing up (then the brake drives it backwards)
function myReverse() { return mode === "race" && !st.sunk && !st.air && (st.vf || 0) < -0.5 ? 1 : 0; } // the reversing lights
function myBrake() { return mode === "race" && !st.sunk && !st.finished && input.brake > 0.05 && (st.vf || 0) > -0.5 ? 1 : 0; }

// Picking a car in the menu or the garage lets you hear it: a short blip of the throttle, then once up to most of the
// red line and let go (revShow() from the ◀ ▶ buttons, revBlip() in render()). Over REV_LEN seconds, at REV_LEVEL.
const REV_LEN = 1.8, REV_LEVEL = 0.8;
let revAt = -1, revRpm = 0, revT = 0;
function revShow() { revAt = performance.now() / 1000; revRpm = 0; }
function revBlip(e) {
  const now = performance.now() / 1000, s = now - revAt, dt = Math.min(0.1, Math.max(0, now - revT)); revT = now;
  if (revAt < 0 || s > REV_LEN) return null;
  const gas = s < 0.12 ? 1 : s < 0.4 ? 0 : s < 0.95 ? 1 : 0; // blip, let go, a long pull, let go
  const target = e.idle + gas * ((s < 0.4 ? 0.45 : 0.78) * e.red - e.idle);
  if (!revRpm) revRpm = e.idle;
  revRpm += (target - revRpm) * Math.min(1, dt * (gas ? 5 : 3)); // the revs rise quicker than they fall
  return { rpm: revRpm, load: gas };
}

// what the tyres roll over, for their sound: st.surf (0 road, 1 verge, 2 terrain, 3 ice) and the level's road. A winter
// road is packed snow; a summer verge and the land beside it are gravel and grit.
function tyreSurface(surf) {
  if (surf === 3) return "ice";
  if (T.winter) return "snow";
  return surf || T.gravel ? "gravel" : "road";
}

// where everyone is in the race: laps done plus the way round this lap
function progress(lap, idx, finished) { return finished ? 1e9 : (lap - 1) * M + idx; }
// A point-to-point stage (T.stage) is driven once, from its start to its finish; a lap level LAPS times. Instead of
// the lap the HUD shows how far along the stage you are (stageKm()), and the best time is the stage's.
// (In a championship a long lap only twice, so that no stage takes twice as long as the others.)
function raceLaps() { return T && T.stage ? 1 : st.cup && (T.len > CUP_LONG || towRace()) ? 2 : LAPS; }
function stageKm(i) { return num(Math.max(0, Math.min(i, T.fin)) / T.fin * T.len / 1000, 1); }
// On a lap level the HUD also shows the km driven of the whole race, small under the lap (#lapKm): behind the line on
// the grid (past the far half without having been half way round) counts as nothing of this lap yet
function raceKm(lap, i, half) {
  const n = raceLaps(), done = Math.min(n, lap - 1 + (!half && i > M * 0.55 ? 0 : i / M));
  return num(Math.max(0, done) * T.len / 1000, 1) + " / " + num(n * T.len / 1000, 1) + " km";
}
function lapText(lap, i) { return T && T.stage ? stageKm(i) + " / " + num(T.len / 1000, 1) + " km" : Math.min(lap, raceLaps()) + " / " + raceLaps(); }
// the HUD's labels follow the level: Lap and Best lap, or Stage and Best time
function stageLabels() {
  const set = (el, key) => { if (el && el.dataset.i18n !== key) { el.dataset.i18n = key; el.textContent = t(key); } };
  set($("lap").previousElementSibling, T.stage ? "stage" : "lap");
  set($("best").previousElementSibling, T.stage ? "bestTime" : "bestLap");
}

// ---------- loop ----------
function resize() { renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }
addEventListener("resize", resize);

// A fixed time step: the race is worked out 60 times a second, whatever the screen does, so the car drives the
// same on every device and a test can play exact steps (run()). Drawing happens in between and only reads.
// The race clock and the countdown follow real time, also after the tab was in the background.
const STEP = 1 / 60;
// how hard the car is pulled down onto the road after a crest (m/s², gravity with the springs), and how high it may leave it
const CAR_FALL = 25, CAR_AIR = 0.12;
// on a level with jumps: gravity in the air, how high over the ground the car may fly, and how hard (m/s) a landing
// must be to thump
const JUMP_FALL = 14, JUMP_AIR = 3.5, LAND_HARD = 3;
// the ice road over a frozen lake: ice ploughed clear grips this much more than the bare ice beside it
const ICE_ROAD_GRIP = 1.5;
// the wrong way: moving backwards along the lap faster than this (m/s) for WRONG_TIME seconds
const WRONG_SPEED = 3, WRONG_TIME = 1;
// how long the damage bar stays in view after a new hit (SETTINGS.damage "hit")
const DMG_SHOW_TIME = 4;
let last = performance.now(), acc = 0, lastCount = 0, watchLost = 0, tunDark = 0, windKey = "";
const inTunnel = (i) => typeof tunnelK !== "undefined" && tunnelK[i] === 1;
// A camera high above the car would end up in the tunnel's roof: from TUN_CAM_AHEAD metres before a tunnel until
// TUN_CAM_AFTER metres past it the race camera glides down to the low camera (tunCam 0 … 1), and back up to the
// camera you chose once out. tunEcho (0 … 1) is how much the car's sound echoes off the tunnel's walls (audio.js).
const TUN_CAM_AHEAD = 45, TUN_CAM_AFTER = 20;
let tunCam = 0, tunEcho = 0;
function tunnelNear(i) {
  if (typeof tunnelK === "undefined" || !T || !(T.tunnels || T.galleries || T.canal)) return false;
  const m = T.len / M, a = Math.round(TUN_CAM_AFTER / m), b = Math.round(TUN_CAM_AHEAD / m);
  for (let k = -a; k <= b; k++) { const j = i + k; if ((T.stage ? j >= 0 && j < M : true) && (tunnelK[(j + M) % M] || (T.canal && CANAL.cross.some((c) => c.kind === "under" && c.i === (j + M) % M)))) return true; } // (also under the canal)
  return false;
}

// a race on your own stands still while paused, also in the settings or controls opened from the pause card;
// a shared race keeps going
function frozen() {
  const paused = mode === "pause" || mode === "photo" || (mode === "settings" && settingsFrom === "pauseCard") || (mode === "help" && helpFrom === "pauseCard");
  return paused && !netOn();
}

function clock(real) {
  if (frozen() || (typeof replaying === "function" && replaying())) return; // (the race waits while you look back at it)
  now += real;
  if (countdown > 0) {
    countdown -= real;
    const n = Math.floor(countdown);
    $("big").textContent = n > 0 ? n : t("go");
    if (n !== lastCount && countdown > 0) { lastCount = n; sfx(n > 0 ? "count" : "go"); }
    // the race starts at the moment the countdown passed 1, also when a long frame jumped over it
    if (countdown <= 1 && !st.running) { st.running = true; st.lapStart = now - (1 - countdown); }
    if (countdown <= 0) $("big").textContent = "";
  }
}

// Seconds since the start of the race you are in, for what moves by the race clock (the train); null when you are in none.
// It goes on after the finish, holds still while your own race is paused (now does) and runs on in a shared one, also with
// the settings or the controls open from the pause card. During a step that catches up it is that step's own moment (behind).
let raceT0 = 0, behind = 0;
function raceSec() {
  if (typeof replaying === "function" && replaying()) return replaySec(); // looking back: the race's clock runs again
  const from = mode === "settings" ? settingsFrom : mode === "help" ? helpFrom : "";
  if (mode !== "race" && mode !== "pause" && mode !== "photo" && mode !== "result" && from !== "pauseCard" && !(mode === "watch" && NET.race)) return null; // (watching after your own finish: it runs on)
  if (st.running && !st.laps.length) raceT0 = st.lapStart;
  return st.running || st.laps.length ? now - raceT0 - behind : 0;
}
function step() {
  needWorld();
  if (frozen()) return;
  if (mode === "intro") { // the intro film (intro.js): its cars are planned ahead, the dust and snow drift as in a race
    const f = typeof stepIntro === "function" ? stepIntro(STEP) : null, wn = windNow(-1);
    stepDust(STEP, wn.x, wn.z);
    stepSnow(STEP, wn.x, wn.z);
    if (!f && mode === "intro") mode = "menu";
    return;
  }
  if (life.train && raceSec() != null) trainBoxes(trainTime()); // the train where it is at this very step, so it hits what it runs into
  if (life.tram && raceSec() != null) stepTram();
  if (life.work.length && raceSec() != null) stepWork();
  stepRivals(STEP);
  stepCar(STEP); stepVans(STEP); if (typeof stepGhost === "function") stepGhost();
  driveTrain(STEP);
  const wn = windNow(-1);
  stepDust(STEP, wn.x, wn.z);
  stepSnow(STEP, wn.x, wn.z);
  // send our position to the others
  if (netOn() && NET.race && mode !== "menu") { // (a spectator has no NET.race; who watches after finishing does)
    sendTimer -= STEP;
    if (sendTimer <= 0) {
      sendTimer = 1 / 15;
      const r = (n) => Math.round(n * 100) / 100;
      shareBots();
      sendPos({ x: r(st.x), z: r(st.z), h: r(st.h), v: r(st.vf || 0), s: r(st.steer), l: st.lap, i: st.idx, f: st.finished, r: NET.race, lv: T.key, d: Math.round(((st.finished ? st.endDirt : st.dirt) || 0) * 100), b: myBrake() });
    }
  }
}

// for the tests: play n steps (with the clock), calling fn(i) before each one
function run(n, fn) { for (let i = 0; i < n; i++) { if (fn) fn(i); clock(STEP); step(); } }

// a text in the HUD: only touched when it changes, or the browser lays out the page again for every picture
function say(id, txt) { const el = $(id); if (el.textContent !== txt) el.textContent = txt; }
// The beam over the start or finish is away while the race camera hangs right behind it, as high as it is, with your car
// already past it (a caravan's camera on the grid): else you see nothing but the beam.
function clearArch(on, cx, cz) {
  for (const a of life.arches || []) {
    const along = (x, z) => (x - a.x) * a.tx + (z - a.z) * a.tz, back = -along(camera.position.x, camera.position.z);
    const hide = on && back > -0.5 && back < 10 && along(cx, cz) > 0 && along(cx, cz) < 60 && camera.position.y - a.y > 4.9 && Math.hypot(camera.position.x - a.x, camera.position.z - a.z) < 20;
    for (const b of a.beams) b.visible = !hide;
  }
}
function render(alpha, real) {
  needWorld();
  const dt = Math.min(0.1, real);
  // the car, between the last two steps
  const lerp = (a, b) => a + (b - a) * alpha;
  let dh = st.h - st.ph; dh = Math.atan2(Math.sin(dh), Math.cos(dh));
  const cx = lerp(st.px, st.x), cz = lerp(st.pz, st.z), cy = lerp(st.py, st.y), ch = st.ph + dh * alpha;
  me.group.position.set(cx, cy, cz); me.group.rotation.y = ch; tiltCar(me.group, st.idx, mode === "race" ? Math.min(1, dt * 14) : 1);
  // the intro (intro.js) places its own cars and camera and says where it looks; your car is not in it
  const snap = mode === "photo", film = (mode === "intro" || (snap && photo.from === "intro")) && typeof introFrame === "function" ? introFrame(snap ? 0 : dt, alpha) : null;
  me.group.visible = film ? !!INTRO.replay : !(mode === "watch" ? !NET.race : mode === "menu" && spectator()); // a spectator has no car on the track; who finished and watches has
  me.wheels[0].rotation.y = me.wheels[1].rotation.y = st.steer * 0.45;
  me.wheels.forEach((w) => { w.children[0].rotation.x += (st.vf || 0) * dt / (C.shape.r || 0.42); });
  if (typeof drawCaravan === "function") drawCaravan(alpha, dt);
  const back = typeof caravanCam === "function" ? caravanCam(dt) : 0; // the camera stands further off to see over it
  stepGhosts(dt); drawRivals(alpha, dt); if (typeof drawGhost === "function") drawGhost(alpha, dt);
  if (typeof stepLife === "function") stepLife(dt, performance.now() / 1000, film ? film.x : cx, film ? film.z : cz); // flags, spectators, animals, birds, clouds, rain

  // camera
  if (freeCam && mode !== "watch" && !snap) toggleFreeCam(false); // watching ended (a result, the menu, a race of your own)
  const port = innerHeight > innerWidth;
  const w = mode === "watch" ? watchInfo() : null;
  if (snap) flyCam(dt); // photo mode (photo.js)
  else if (film) {
    // the camera was set by introFrame()
  } else if (mode === "watch") {
    // the world follows the level of the car you watch, also when its first position arrives after Watch was pressed
    if (w && w.p.cur.lv && w.p.cur.lv !== level) { setLevel(w.p.cur.lv, true); placeRivals(); }
    if (w) watchLost = 0;
    if (freeCam) {
      flyCam(dt);
      $("watchBar").textContent = t("freeCam") + "  ·  " + t("freeHint_" + (document.body.dataset.dev || "keys"));
      if (!w && (watchLost += dt) > 4 && !roomRace()) endWatch(); // the race is over
    } else if (w) {
      const g = w.p.mesh.group, gh = g.rotation.y;
      let d2 = gh - camH; d2 = Math.atan2(Math.sin(d2), Math.cos(d2)); camH += d2 * Math.min(1, dt * 2.2);
      // high above the car, but in a tunnel low behind it, under the roof and between the walls
      const wi = nearest(g.position.x, g.position.z, w.p.cur.i || 0, 60), low = inTunnel(wi);
      const D = low ? 8 : port ? 24 : 17, H = low ? 4 : port ? 30 : 19;
      const want = new V3(g.position.x - Math.sin(camH) * D, g.position.y + H, g.position.z - Math.cos(camH) * D);
      if (low) {
        const cs = S[nearest(want.x, want.z, wi, 30)], lat = (want.x - cs.x) * cs.nx + (want.z - cs.z) * cs.nz, keep = Math.max(-5, Math.min(5, lat)) - lat;
        want.x += cs.nx * keep; want.z += cs.nz * keep; want.y = Math.min(want.y, Math.max(cs.y, g.position.y) + 5.6);
      }
      camera.position.lerp(want, Math.min(1, dt * (low ? 6 : 4)));
      camera.lookAt(g.position.x, g.position.y + (low ? 1.2 : 0), g.position.z);
      $("watchBar").textContent = t(T.stage ? "watchingStage" : "watching", { name: w.p.name || t("player"), lap: lapText(w.p.cur.l, w.p.cur.i) }) + (w.n > 1 ? "  ·  ◀ ▶" : "");
    } else if ((watchLost += dt) > 4 && !roomRace()) endWatch(); // the race is over
  } else if (mode === "menu" || (mode !== "race" && !st.running && countdown <= 0)) {
    // in a room's menu the camera circles the whole grid, so everyone who joined is in view at once
    const f = menuFrame(cx, cy, cz, dt), a = performance.now() / 4000, D = (port ? 11 : 9) + f.r * 1.4, H = (port ? 5.5 : 4) + f.r * 0.6 + back * 0.6;
    camera.position.set(f.x + Math.sin(a) * D, f.y + H, f.z + Math.cos(a) * D);
    camera.lookAt(port ? f.x : f.x - Math.cos(a) * 2.2, f.y + (port ? 1.8 : 1.2), port ? f.z : f.z + Math.sin(a) * 2.2);
  } else {
    let d2 = ch - camH; d2 = Math.atan2(Math.sin(d2), Math.cos(d2)); camH += d2 * Math.min(1, dt * 2.2);
    // near a tunnel a camera higher than the low one glides down to it, and back up after (tunCam)
    tunCam += ((mode === "race" || mode === "pause") && tunnelNear(st.idx) ? 1 : -1) * dt / 1.2; tunCam = Math.max(0, Math.min(1, tunCam));
    const cv0 = CAMS[SETTINGS.camera], lo = CAMS.low, k = cv0.H > lo.H ? smooth01(tunCam) : 0, mix = (a, b) => a + (b - a) * k;
    const cv = { ahead: mix(cv0.ahead, lo.ahead), up: mix(cv0.up, lo.up) };
    const D = mix(port ? cv0.port[0] : cv0.D, port ? lo.port[0] : lo.D) + 7.5 * back, H = mix(port ? cv0.port[1] : cv0.H, port ? lo.port[1] : lo.H) + mix(2.7, 1.6) * back;
    const want = new V3(cx - Math.sin(camH) * D, cy + H, cz - Math.cos(camH) * D);
    want.y = Math.max(want.y, groundY(want.x, want.z) + 1.2); // a low camera never dips into a hill behind the car
    // in a tunnel (the car's or the camera's sample) the camera stays under the roof and between the walls
    const ci = nearest(want.x, want.z, st.idx, 30), cs = S[ci];
    if (inTunnel(ci) || inTunnel(st.idx)) {
      want.y = Math.min(want.y, Math.max(cs.y, cy) + 5.6);
      const lat = (want.x - cs.x) * cs.nx + (want.z - cs.z) * cs.nz, keep = Math.max(-5, Math.min(5, lat)) - lat;
      want.x += cs.nx * keep; want.z += cs.nz * keep;
    }
    camera.position.lerp(want, Math.min(1, dt * 6));
    // speed you can feel: a little shake, more on gravel and grass, and a wider view the faster you go
    const v = mode === "race" ? Math.abs(st.vf || 0) : 0, shake = SETTINGS.calm ? 0 : Math.min(1, v / 50) * (st.surf === 1 || st.surf === 2 ? 0.09 : T.gravel || T.winter ? 0.05 : 0.025);
    camera.lookAt(cx + Math.sin(ch) * cv.ahead + (Math.random() - 0.5) * shake, cy + cv.up + (Math.random() - 0.5) * shake, cz + Math.cos(ch) * cv.ahead);
  }
  clearArch(!film && !snap && mode !== "menu" && mode !== "watch", cx, cz);
  const fov = snap ? photo.fov : film ? film.fov : CAM_FOV + (SETTINGS.calm ? 0 : CAM_FOV_FAST) * Math.min(1, (mode === "race" || mode === "pause" ? Math.abs(st.vf || 0) : 0) / 55) ** 1.3;
  if (Math.abs(camera.fov - fov) > 0.05) { camera.fov += (fov - camera.fov) * (snap ? 1 : Math.min(1, dt * 3)); camera.updateProjectionMatrix(); }
  const sa = T.sunAt || [-40, 70, -30];
  const fx = film ? film.x : cx, fy = film ? film.y : cy, fz = film ? film.z : cz;
  sun.position.set(fx + sa[0], fy + sa[1], fz + sa[2]); sun.target.position.set(fx, fy, fz);
  // headlights in the dusk and at night, on the car you drive or watch
  const lit = film ? film.lead : mode === "watch" ? w && w.p.mesh && w.p.mesh.group : me.group;
  // in a tunnel the daylight fades (darkK of the followed car's sample) and the headlights come on
  const li = film ? film.idx : mode === "watch" ? (lit ? nearest(lit.position.x, lit.position.z, w.p.cur.i || 0, 60) : 0) : st.idx;
  tunDark += ((typeof darkK !== "undefined" ? darkK[li] || 0 : 0) - tunDark) * Math.min(1, dt * 3);
  // and the sound echoes off its walls: it swells in quickly past the portal and fades out behind it
  tunEcho += ((inTunnel(li) ? 1 : 0) - tunEcho) * Math.min(1, dt * 4);
  if (typeof tunnelEcho === "function") tunnelEcho(mode === "race" || mode === "pause" || mode === "watch" || film ? tunEcho : 0);
  hemi.intensity = T.hemi[2] * LIGHT.hemi * (1 - 0.5 * tunDark); sun.intensity = T.sun[1] * LIGHT.sun * (1 - 0.85 * tunDark);
  // the headlights and, on a car that has them, the rally lamps (a longer, narrower beam), each dimmer for every
  // lamp of its kind that is broken (dentCar() in world.js)
  const lampsOn = lit ? Math.max(T.lamps || 0, 0.8 * tunDark) : 0, beams = (lit && lit.userData.beams) || null;
  headLight.intensity = lampsOn ? 2.6 * lampsOn * (beams ? beamShare(beams.head, 1) : 1) : 0;
  rallyLight.intensity = lampsOn && beams ? RALLY_BEAM * lampsOn * beamShare(beams.rally, 0) : 0;
  if (lit) {
    const h = lit.rotation.y, p = lit.position, sx = Math.sin(h), cz2 = Math.cos(h);
    headLight.position.set(p.x + sx * 1.6, p.y + 0.9, p.z + cz2 * 1.6);
    headLight.target.position.set(p.x + sx * 24, p.y - 0.5, p.z + cz2 * 24);
    rallyLight.position.set(p.x + sx * 2, p.y + 0.8, p.z + cz2 * 2);
    rallyLight.target.position.set(p.x + sx * 60, p.y - 0.5, p.z + cz2 * 60);
  }
  if (typeof signLight === "function") signLight(); // road signs throw it back (look.js)
  // at night the lamps themselves glow brighter on the car you follow
  if (me && me.lampM) for (const m of [me.lampM, me.rallyM]) if (m) m.emissiveIntensity = lit === me.group && lampsOn ? 1 + 2.2 * lampsOn : 0.12;
  if (me && me.grime) grimeCar(me, st.dirt || 0);
  brakeLights(me, myBrake()); if (typeof reverseLights === "function") reverseLights(me, myReverse());
  if (typeof stepFog === "function") stepFog(li, dt); // (after the light was set above: js/faro.js)
  stepSky(performance.now() / 1000);
  stepLook(performance.now() / 1000, T.wind ? T.wind[1] : 3, tunDark);
  // the HUD shows the wind you feel, as an arrow (up: it blows the way you drive, a tailwind) and its strength
  // (the flags fly with the open air's wind in stepLife())
  const feel = windNow(st.idx), along = feel.x * Math.sin(ch) + feel.z * Math.cos(ch), left = feel.x * Math.cos(ch) - feel.z * Math.sin(ch);
  const wkey = Math.round(feel.ms) + ":" + Math.round(Math.atan2(-left, along) * 180 / Math.PI / 5) * 5;
  opt("wind", (el) => (el.hidden = !SETTINGS.wind)); // the wind in the HUD can be switched off in the settings
  if (wkey !== windKey) {
    windKey = wkey; const [ms, deg] = wkey.split(":");
    opt("windArrow", (el) => { el.style.transform = "rotate(" + deg + "deg)"; el.style.opacity = +ms ? 1 : 0.3; });
    opt("windSpd", (el) => (el.textContent = ms + "\u00a0m/s"));
  }

  // HUD and engine
  const kmh = Math.round(Math.abs(st.vf || 0) * 3.6);
  const eng = engineOf(C || CARS[carI]), rev = st.rpm || eng.idle, g = st.gear || 1;
  const rpm = Math.max(0, Math.min(1, (rev - eng.idle) / (eng.red - eng.idle))), dots = Math.round(rpm * 7);
  say("spd", kmh + " " + t("kmh"));
  say("gear", (C.cvt ? (st.vf < -0.5 ? "R" : "D") : g) + " " + "●".repeat(dots) + "○".repeat(7 - dots));
  // the wrong way, and how bent the car is (both looked up with opt(): new in this release)
  opt("wrongWay", (el) => (el.hidden = !(mode === "race" && st.running && st.wrongT > WRONG_TIME)));
  if (typeof drawCodriver === "function") drawCodriver();
  const hp = carHealth();
  // shown as the settings say: a few seconds after each new hit (DMG_SHOW_TIME), always while damaged, or never
  if (hp < (st.hpSeen == null ? 1 : st.hpSeen) - 0.005) st.hpAt = performance.now();
  st.hpSeen = hp;
  const show = SETTINGS.damage === "always" || (SETTINGS.damage !== "off" && performance.now() - (st.hpAt || -1e9) < DMG_SHOW_TIME * 1000);
  opt("dmgBox", (el) => (el.hidden = !(mode === "race" || mode === "pause") || hp > 0.995 || !show));
  opt("dmgBar", (el) => { el.style.width = Math.round((1 - hp) * 100) + "%"; el.classList.toggle("bad", hp < 0.5); });
  opt("dmgNote", (el) => {
    const d = st.dmg || {}, flats = (d.tyre || []).filter((v) => v > TYRE_FLAT).length;
    const txt = [flats ? t(flats > 1 ? "flats" : "flat", { n: flats }) : "", d.glass > GLASS_BREAK ? t("glassBroken") : d.glass > GLASS_CRACK ? t("glassCracked") : ""].filter(Boolean).join(" · ");
    if (el.textContent !== txt) el.textContent = txt;
    el.hidden = !txt;
  });
  say("lap", lapText(st.lap, st.idx));
  opt("lapKm", (el) => { el.hidden = !!T.stage; const txt = T.stage ? "" : st.finished ? raceKm(raceLaps() + 1, 0, true) : raceKm(st.lap, st.idx, st.half); if (el.textContent !== txt) el.textContent = txt; });
  say("time", fmt(st.running ? now - st.lapStart : 0));
  const racers = netOn() ? Object.values(NET.peers).filter((p) => p.cur && p.cur.r === NET.race) : [];
  $("posBox").hidden = mode === "watch" || (!racers.length && !RIVALS.length);
  if (racers.length || RIVALS.length) {
    const mine = progress(st.lap, st.idx, st.finished);
    const ahead = racers.filter((p) => progress(p.cur.l, p.cur.i, p.cur.f) > mine).length + rivalsAhead(mine);
    say("pos", ahead + 1 + " / " + (racers.length + RIVALS.length + 1));
  }
  drawMap(cx, cz, w);
  if (film && !snap && typeof engineVoice === "function") engineVoice(film.eng, film.rpm, film.load, film.level);
  else if (typeof engineVoice === "function") {
    const blip = (mode === "menu" || mode === "garage") && revBlip(eng); // a car just picked revs once
    if (blip) engineVoice(eng, blip.rpm, blip.load, REV_LEVEL, 0);
    else engineVoice(eng, rev, st.load || 0, mode === "race" ? 1 : mode === "menu" ? 0.45 : 0, mode === "race" ? g : 0);
  }
  nearEngines(mode === "race" || mode === "watch", w && w.p); // the cars beside you (rivals.js)
  // the tyres on what they roll over (tyreVoice() in audio.js, new in this release: an older cached audio.js has none)
  if (typeof tyreVoice === "function") {
    const sp = Math.hypot(st.vx || 0, st.vz || 0), slip = (st.vx || 0) * Math.cos(st.h) - (st.vz || 0) * Math.sin(st.h);
    tyreVoice(tyreSurface(st.surf), sp, slip, mode === "race" && !st.sunk && !st.air && !film ? 1 : 0);
  }
  else engineSound(rpm, g, st.gas, mode === "race" && st.running);
  // a waterfall roars when the camera comes near (new in this release: guarded for an older cached file)
  if (typeof fallsVoice === "function" && typeof fallsNear === "function") fallsVoice(mode === "race" || mode === "watch" || film ? fallsNear(camera.position.x, camera.position.z) : 0);
  if (typeof trainVoice === "function" && typeof life !== "undefined") {
    const Z = life.train, on = Z && (mode === "race" || mode === "watch" || film);
    trainVoice(on ? Z.near : 0); if (on && Z.blow) sfx("horn");
  }
  if (typeof shipVoice === "function" && typeof FAIRWAY !== "undefined") {
    const on = FAIRWAY && (mode === "race" || mode === "watch" || film);
    shipVoice(on ? FAIRWAY.near : 0); if (on && FAIRWAY.blow) sfx("horn");
  }
  if (typeof stormVoice === "function" && typeof life !== "undefined") stormVoice(T.storm && (mode === "race" || mode === "watch" || film) ? 1 : 0, life.surfNear || 0);
  countFps(real);
  if (typeof stepCrowd === "function") stepCrowd();
  if (typeof stepTreePics === "function") stepTreePics();
  if (typeof stepShadows === "function") stepShadows();
  if (typeof stepSight === "function") stepSight();
  if (typeof drawNames === "function") drawNames();
  if (typeof stepTyreSpray === "function") stepTyreSpray(dt);
  if (typeof mistShadows === "function") mistShadows();
  if (typeof stepMirror === "function") stepMirror();
  if (typeof drawRoadLook === "function") drawRoadLook(real, lit);
  else renderer.render(scene, camera);
}

// The route map: see-through, the road from above with north up (as you drive away from the camera at the start),
// the river and the lakes, bridges brown, tunnels dashed, a stripe at the start line and a dot for every car, yours (or the one you watch) bigger with a white ring.
// M, the 🗺 button or a controller's Select turns it on and off (SETTINGS.map). The road is drawn once per level.
const mapView = { key: "", road: null, w: 0, h: 0, f: null, S: null };
function mapSize() { return innerHeight <= 500 ? 110 : 150; } // the longest side in CSS pixels: smaller on a phone held sideways
function toggleMap() { SETTINGS.map = !SETTINGS.map; saveSettings(); }
function mapFit(cv) {
  const css = mapSize(), dpr = Math.min(2, devicePixelRatio || 1);
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const s of S) { x0 = Math.min(x0, s.x); x1 = Math.max(x1, s.x); z0 = Math.min(z0, s.z); z1 = Math.max(z1, s.z); }
  const pad = 10, k = Math.min((css - 2 * pad) / (x1 - x0 || 1), (css - 2 * pad) / (z1 - z0 || 1));
  const w = Math.round(((x1 - x0) * k + 2 * pad)), h = Math.round(((z1 - z0) * k + 2 * pad));
  cv.width = w * dpr; cv.height = h * dpr; cv.style.height = h + "px"; cv.style.width = w + "px";
  // seen from above with +z up the screen, +x lies to the left (the camera behind a car looking along +z sees it so)
  mapView.f = (x, z) => [(x1 - x) * k * dpr + pad * dpr, (z1 - z) * k * dpr + pad * dpr];
  const road = new Path2D();
  S.forEach((s, i) => { const [a, b] = mapView.f(s.x, s.z); i ? road.lineTo(a, b) : road.moveTo(a, b); });
  if (!T.stage) road.closePath(); // a stage's road has two ends
  // the tunnels: the road under the mountain, drawn dashed as on a real map
  const tun = new Path2D();
  if (typeof tunnelK !== "undefined") S.forEach((s, i) => {
    if (!tunnelK[i] || (T.stage && i === M - 1)) return;
    const [a, b] = mapView.f(s.x, s.z), n = S[(i + 1) % M], [c, e] = mapView.f(n.x, n.z);
    tun.moveTo(a, b); tun.lineTo(c, e);
  });
  // the water under the road: the river (its line, as wide as it is) and the lakes; and the bridges over it
  const water = new Path2D(), lakeP = new Path2D(), brid = new Path2D();
  if (typeof riverLine !== "undefined" && (riverLine || T.canal || T.channel)) (riverLine || CANAL || FAIRWAY).pts.forEach((p, i) => { const [a, b] = mapView.f(p.x, p.z); i ? water.lineTo(a, b) : water.moveTo(a, b); });
  if (!T.winter) for (const l of lakes) { const [a, b] = mapView.f(l.x, l.z); lakeP.moveTo(a + l.r * k * dpr, b); lakeP.arc(a, b, l.r * k * dpr, 0, Math.PI * 2); }
  if (typeof bridgeK !== "undefined") S.forEach((s, i) => {
    if (!bridgeK[i] || !bridgeK[(i + 1) % M]) return;
    const [a, b] = mapView.f(s.x, s.z), n = S[(i + 1) % M], [c, e] = mapView.f(n.x, n.z);
    brid.moveTo(a, b); brid.lineTo(c, e);
  });
  const riverW = typeof riverLine !== "undefined" && riverLine ? Math.max(1.5, riverLine.w * 2 * k) : T.canal ? 2 : 0;
  // a frozen big lake (icelake): pale ice, one little square per point of its grid
  const iceP = new Path2D();
  if (typeof iceMap !== "undefined" && iceMap) { const c = iceMap.cell * k * dpr; for (const [x, z] of iceMap.pts) { const [a, b] = mapView.f(x, z); iceP.rect(a - c / 2, b - c / 2, c + 0.5, c + 0.5); } }
  // the railway: a thin dark line with its sleepers
  const line = typeof railMap === "function" ? railMap() : null, rail = line ? new Path2D() : null;
  if (rail) line.forEach(([x, z], i) => { const [a, b] = mapView.f(x, z); i ? rail.lineTo(a, b) : rail.moveTo(a, b); });
  Object.assign(mapView, { rail, road, tun, water, lakeP, brid, riverW, iceP, ice: typeof iceMap !== "undefined" && iceMap ? (iceMap.open ? "open" : "ice") : "", w: cv.width, h: cv.height, dpr, S, key: level + ":" + css });
}
function drawMap(cx, cz, w) {
  const cv = document.getElementById("map");
  if (!cv) return;
  // in a race or watching as set (M, the 🗺 button); in the menu always, so you see how the chosen route runs
  const show = (mode === "menu" || (!!SETTINGS.map && (mode === "race" || mode === "watch"))) && S.length > 1;
  if (cv.hidden === show) cv.hidden = !show;
  const b = document.getElementById("mapBtn");
  if (b && b.getAttribute("aria-pressed") !== String(!!SETTINGS.map)) b.setAttribute("aria-pressed", String(!!SETTINGS.map));
  if (!show) return;
  if (mapView.key !== level + ":" + mapSize() || mapView.S !== S) { mapFit(cv); mapBase(); mapView.dots = null; }
  const d = mapView.dpr, f = mapView.f, dots = [];
  const dot = (x, z, col, big) => dots.push([...f(x, z).map((v) => Math.round(v * 2) / 2), col, big]);
  const hex = (c) => "#" + (c >>> 0).toString(16).padStart(6, "0");
  const follow = mode === "watch" && w && w.p ? w.p : null;
  let mine = null;
  if (netOn()) for (const p of Object.values(NET.peers)) {
    const m = p.mesh && p.mesh.group;
    if (!m || !m.visible) continue;
    if (p === follow) { mine = [m.position.x, m.position.z, CARS[p.car] ? hex(p.col) : "#fff"]; continue; }
    dot(m.position.x, m.position.z, CARS[p.car] ? hex(p.col) : "#ccc", false);
  }
  if (typeof ghostCar !== "undefined" && ghostCar && ghostCar.group.visible && !ghostCar.gone) dot(ghostCar.x, ghostCar.z, "#3fb4ff", false);
  for (const r of RIVALS) dot(r.x, r.z, hex(r.def.col), false);
  if (mode === "race" || (mode === "menu" && !spectator())) mine = [cx, cz, hex(C.col)]; // in the menu: your car on the grid
  if (mine) dot(mine[0], mine[1], mine[2], true); // last, so it is never hidden under another
  // what stands still is drawn once (mapBase()), and nothing at all while no dot has moved
  const key = dots.join(); if (key === mapView.dots) return;
  mapView.dots = key;
  const g = cv.getContext("2d");
  g.clearRect(0, 0, mapView.w, mapView.h); g.drawImage(mapView.base, 0, 0);
  for (const [a, b, col, big] of dots) {
    g.beginPath(); g.arc(a, b, (big ? 5 : 3.6) * d, 0, Math.PI * 2);
    g.fillStyle = col; g.fill(); g.lineWidth = (big ? 2 : 1.2) * d; g.strokeStyle = big ? "#fff" : "rgba(0,0,0,0.7)"; g.stroke();
  }
}
// the map without the cars, on a canvas of its own
function mapBase() {
  const cv = (mapView.base = document.createElement("canvas")); cv.width = mapView.w; cv.height = mapView.h;
  const g = cv.getContext("2d"), d = mapView.dpr, f = mapView.f;
  g.lineJoin = g.lineCap = "round";
  if (mapView.ice) { g.fillStyle = mapView.ice === "open" ? "rgba(90,170,230,0.7)" : "rgba(205,228,245,0.75)"; g.fill(mapView.iceP); }
  if (mapView.water) {
    g.fillStyle = g.strokeStyle = "rgba(90,170,230,0.7)";
    if (mapView.riverW) { g.lineWidth = mapView.riverW * d; g.stroke(mapView.water); }
    g.fill(mapView.lakeP);
  }
  if (mapView.rail) {
    g.strokeStyle = "rgba(30,30,34,0.85)"; g.lineWidth = 1.2 * d; g.stroke(mapView.rail);
    g.lineCap = "butt"; g.lineWidth = 3.6 * d; g.setLineDash([1 * d, 3 * d]); g.stroke(mapView.rail); g.setLineDash([]); g.lineCap = "round";
  }
  g.strokeStyle = "rgba(0,0,0,0.45)"; g.lineWidth = 7 * d; g.stroke(mapView.road);
  g.strokeStyle = "rgba(255,255,255,0.85)"; g.lineWidth = 3 * d; g.stroke(mapView.road);
  if (mapView.brid) { g.strokeStyle = "#b98a52"; g.lineWidth = 3 * d; g.lineCap = "butt"; g.stroke(mapView.brid); g.lineCap = "round"; } // bridges in wood brown
  if (mapView.tun) { g.strokeStyle = "#3a3a3a"; g.lineWidth = 3.4 * d; g.setLineDash([3 * d, 3 * d]); g.lineCap = "butt"; g.stroke(mapView.tun); g.setLineDash([]); g.lineCap = "round"; }
  // the start and finish line, across the road (a stage: its start in yellow, its finish in white)
  for (const [i, col] of T.stage ? [[0, "#ffd23f"], [T.fin, "#ffffff"]] : [[0, "#ffd23f"]]) {
    const s0 = S[i], [a1, b1] = f(s0.x + s0.nx * 9, s0.z + s0.nz * 9), [a2, b2] = f(s0.x - s0.nx * 9, s0.z - s0.nz * 9);
    g.strokeStyle = col; g.lineWidth = 3 * d; g.beginPath(); g.moveTo(a1, b1); g.lineTo(a2, b2); g.stroke();
  }
}
// What the menu camera circles: your car, or in a room the middle of every car on the grid (r: how far they spread;
// a spectator has no car of their own), eased so the view glides when someone joins or leaves
function menuFrame(cx, cy, cz, dt) {
  const pts = spectator() ? [] : [[cx, cy, cz]];
  if (netOn() && mode === "menu") for (const p of Object.values(NET.peers)) if (p.mesh && p.mesh.group.visible) { const g = p.mesh.group.position; pts.push([g.x, g.y, g.z]); }
  if (!pts.length) pts.push([cx, cy, cz]);
  if (typeof towing === "function" && towing()) pts.push([cx - Math.sin(st.h) * rig.L * 1.5, cy, cz - Math.cos(st.h) * rig.L * 1.5]); // and your caravan
  const n = pts.length, x = pts.reduce((a, p) => a + p[0], 0) / n, y = pts.reduce((a, p) => a + p[1], 0) / n, z = pts.reduce((a, p) => a + p[2], 0) / n;
  const r = Math.max(...pts.map((p) => Math.hypot(p[0] - x, p[2] - z)));
  const k = menuView.set ? Math.min(1, dt * 3) : 1;
  menuView.x += (x - menuView.x) * k; menuView.y += (y - menuView.y) * k; menuView.z += (z - menuView.z) * k; menuView.r += (r - menuView.r) * k; menuView.set = true;
  return menuView;
}
// On a phone that shows 120 pictures a second every second one is left out (SETTINGS.cap60): 60 even ones look calmer
// than 80 uneven ones, and the phone stays cool, so it does not slow itself down after a few minutes. A screen of up
// to 100 a second is left alone: half of that would be too few.
const CAP_MS = 9.5;
const filmWaits = () => mode === "intro" && typeof introWaits === "function" && introWaits();
function playSteps() {
  while (acc >= STEP && !filmWaits()) { behind = acc - STEP; step(); acc -= STEP; }
  behind = 0;
}
function tick(ts) {
  if (SETTINGS.cap60 && ts - last >= 0 && ts - last < CAP_MS) { requestAnimationFrame(tick); return; }
  const real = Math.max(0, (ts - last) / 1000); last = ts;
  pollInput();
  clock(real);
  if (typeof musicStep === "function") musicStep(mode); // the background music (audio.js), also while a track or the film's next level is built
  if (layWorld()) { acc = 0; requestAnimationFrame(tick); return; } // the track is on its way, under a photo
  // after a long pause, do not try to catch up more than a quarter second; while the race stands still (paused on
  // your own) the time between steps stands still too, or the car would be drawn sliding back and forth between them
  // (nor in the intro a tenth: a film that jumps looks worse than one that waits a moment)
  if (!frozen()) acc = Math.min(acc + real, mode === "intro" ? 0.1 : 0.25);
  playSteps();
  if (filmWaits()) { acc = 0; requestAnimationFrame(tick); return; } // the intro's next level is on its way, under a photo
  render(acc / STEP, real);
  paceFps(real);
  if (aheadJob && aheadOk()) aheadStep(aheadMs(real)); else spareStep(real); // (a car the menu may need first)
  requestAnimationFrame(tick);
}
// The levels that will most likely come next are built beside this one in quiet moments (SPARES in world.js), so that
// they are there at once: in the menu the track the way you last went through them and then the one on the other side
// (back and forth is quick both ways), in a film the next shot's level (or the one the film goes back to), in a
// championship the next stage, a share of each picture (aheadMs()), and a car the menu may need first (aheadJob).
let spareDir = 1, spareKeys = [], spareAt = 0;
const SPARE_MS = 8;
function spareNext() {
  if (mode === "menu" && menuMode() === "solo" && !covered && !pickT && !starting) {
    const k = pickLevels(), i = k.indexOf(level), at = (d) => k[(i + d + k.length) % k.length];
    return [...new Set([at(spareDir), at(-spareDir)])].filter((q) => q !== level);
  }
  const one = mode === "intro" ? (typeof introNext === "function" ? introNext() : null) : mode === "cup" || (mode === "result" && st.cup) ? (typeof cupSpare === "function" ? cupSpare() : null) : null;
  return one ? [one] : [];
}
function spareStep(real) {
  if (typeof spareWork !== "function") return; // (an older cached world.js)
  const now0 = performance.now();
  if (now0 - spareAt > 500) { spareAt = now0; spareKeys = spareNext().slice(0, spareMax()); } // (asked now and then: a championship's is read from storage)
  const key = spareKeys.find((k) => k !== T.key && !spareReady(k)); // the first that is not there yet
  if (key && worldOk && !BUILD && performance.now() - settled > SETTLE_MS) spareWork(key, aheadMs(real), spareKeys);
}
// Work ahead (a spare world, a car) takes a share of each picture: SPARE_MS at most, and no more than a third of the
// time between two pictures, so that a fast screen (120 or 144 a second) keeps its pace too. And none at all for
// SETTLE_MS after something new has come into view (settle(): a track, a car), whose first moments must be smooth.
const SETTLE_MS = 1500;
let settled = 0;
function settle() { settled = performance.now(); }
function aheadMs(real) { return Math.max(1, Math.min(SPARE_MS, real * 1000 / 3)); }
const aheadOk = () => !["race", "watch", "intro", "load"].includes(mode) && worldOk && !BUILD && !covered && !pickT && !starting && performance.now() - settled > SETTLE_MS;

// ---------- the Android app's Back button ----------
// One step back, like B on a controller: a race pauses, a screen closes, watching stops. In the main menu it returns
// false, and the app closes.
window.appBack = () => {
  if (mode === "menu" && menuMode() === "together") { closeTogether(); return true; }
  if (mode === "menu") return false;
  if (mode === "intro") { if (typeof skipIntro === "function") skipIntro(); return true; }
  uiAction(mode === "race" ? "pause" : "back", "app");
  return true;
};

// ---------- landscape ----------
// The game is made to be played with the screen sideways. The Android app and the installed web app are locked to
// landscape (AndroidManifest.xml, manifest.webmanifest). In a browser a page cannot turn the screen, so a phone or
// tablet held upright shows #rotate: turn your screen, or press the button for full screen in landscape (where the
// browser can lock the orientation, such as Chrome on Android). A race on your own pauses meanwhile. "Play upright
// anyway" hides the notice until the page is loaded again.
let portraitOk = false;
const canLock = () => !!(screen.orientation && screen.orientation.lock);
function lockLandscape() {
  if (!canLock()) return Promise.resolve(false);
  return screen.orientation.lock("landscape").then(() => true, () => false);
}
async function goLandscape() {
  const el = document.documentElement;
  try { if (!document.fullscreenElement && el.requestFullscreen) await el.requestFullscreen({ navigationUI: "hide" }); } catch (_) {}
  await lockLandscape();
  checkPortrait();
}
// A page from an older release (the service worker's cached index.html, with this newer script from the network)
// has no #rotate: then there is simply no notice, and the game still starts.
const rotateShown = () => !!$("rotate") && !$("rotate").hidden;
function checkPortrait() {
  if (!$("rotate")) return;
  const upright = matchMedia("(pointer: coarse)").matches && innerHeight > innerWidth * 1.05;
  const show = upright && !portraitOk;
  document.body.classList.toggle("portrait", show);
  $("rotate").hidden = !show;
  $("rotateFull").hidden = !(canLock() && document.documentElement.requestFullscreen);
  // everything behind the notice is inert, so Enter or Space on a focused button (Resume, Start) cannot reach it
  for (const el of document.body.children) if (el.id !== "rotate") el.inert = show;
  if (show && mode === "race" && !netOn()) pause();
  if (show && !$("rotate").contains(document.activeElement)) $("rotateSkip").focus({ preventScroll: true });
}
if ($("rotate")) {
  $("rotateFull").onclick = () => goLandscape();
  $("rotateSkip").onclick = () => { portraitOk = true; checkPortrait(); };
}
addEventListener("resize", checkPortrait);
addEventListener("orientationchange", checkPortrait);
if (STANDALONE) lockLandscape(); // the installed web app: already landscape by its manifest on most systems

// ---------- start ----------
document.querySelectorAll("#langs button").forEach((b) => (b.onclick = () => setLang(b.dataset.lang)));
function onLangChange() {
  carInfo(); levelInfo(); onNetChange(); pauseInfo();
  if (typeof buildNetOpts === "function") buildNetOpts();
  if (mismatchV) versionMismatch(mismatchV);
  if (mode === "help") buildHelp();
  if (mode === "stats") buildStats();
  if (mode === "own") buildOwn();
  if (mode === "garage") buildGarage();
  if (mode === "cup") buildCup();
  $("best").textContent = fmt(st.best);
  if (mode === "result") showResult();
}
applyLang();
// An invitation link: ?room=CODE&level=KEY&v=VERSION. On another version of the game you are told so and do not
// join (an older game reloads to update; a newer one asks the host to); otherwise the host's track loads.
const params = new URLSearchParams(location.search), invite = params.get("room") || params.get("kamer");
const inviteV = +params.get("v") || 0, inviteLevel = params.get("level");
// The start, in steps with the loading screen in between: first what the menu shows (your car, the track and the
// generated tiles it uses), and once you are in the menu the rest, in quiet moments: the spectators and animals, what
// the race will show, the other seasons' textures, the pictures of the other tracks and the copy for offline play.
async function startGame() {
  if (invite && !(inviteV && inviteV !== GAME_VERSION) && isLevel(inviteLevel)) level = inviteLevel;
  else if (typeof dareOpen === "function") { const lv = dareOpen(); if (lv) level = lv; } // a friend's challenge (dare.js)
  if (ownNow()) ownGuard(true); // should the game not get past it, the next start is without your own track or car
  showLoading("all", "feud"); await painted();
  applyQuality(false); applyFps(); buildMyCar(); loadBar(0.2); await painted();
  setLevel(level, true); st.px = st.x; st.pz = st.z; st.py = st.y; st.ph = st.h; loadBar(0.55); await painted();
  await arrived(2500); loadBar(0.75); await painted();
  ownGuard(false);
  // every drawn picture of needles, leaves and grass, now under the loading picture: made later, the first of a season
  // cost a whole moment in the middle of building a track (a photo replaces most of them once it has come in)
  let made = performance.now();
  for (const [k, a] of FOLIAGE_ALL) { foliage(k, a); if (performance.now() - made > 60) { await painted(); made = performance.now(); } } // (the bar keeps moving)
  await gpuSettled(); // what the card still has to do for the track, before anything runs
  mode = "menu"; showPanel("choose"); onNetChange(); checkPortrait();
  if (invite) {
    $("code").value = invite; togetherOpen = true; showView();
    if (inviteV && inviteV !== GAME_VERSION) versionMismatch(inviteV); else netJoin(invite);
  }
  last = performance.now(); render(0, 0); loadBar(1);
  requestAnimationFrame(tick);
  await gpuSettled(); // the menu's first pictures are done on the card before they show (the game runs meanwhile)
  if (mode !== "intro" && !starting && !covered && !pickT) hideLoading(); // unless a click meanwhile has its own picture up
  if (typeof loadModels === "function") loadModels();
  chore(() => dispatchEvent(new Event("rallytready"))); // the copy for offline play (settings.js)
  // the other tracks' pictures and the film's, some at a time: asking for one is no work, and a slow device gets round to
  // about one chore a second, so one by one the last came only after a minute
  const pics = Object.keys(LEVELS).filter((k) => !LEVELS[k].own).map((k) => scenePic(k));
  if (typeof shotPic === "function") for (const s of INTRO_SHOTS) if (s.pic) pics.push(shotPic(s));
  for (let i = 0; i < pics.length; i += 6) chore(() => { for (const p of pics.slice(i, i + 6)) new Image().src = p; });
  for (const k of Object.keys(SURFACES)) chore(() => surface(k));
  if (updateReady) newVersionReady(); // a new release came in while this one was starting
}
function versionMismatch(theirs) {
  mismatchV = theirs;
  opt("versionBox", (el) => (el.hidden = false));
  opt("versionMsg", (el) => (el.textContent = t(theirs > GAME_VERSION ? "versionOld" : "versionNew", { room: theirs, mine: GAME_VERSION })));
  opt("reload", (el) => (el.hidden = !(theirs > GAME_VERSION)));
}
function hideMismatch() { mismatchV = 0; opt("versionBox", (el) => (el.hidden = true)); }
startGame();
// @license-end
