// @license magnet:?xt=urn:btih:1f739d935676111cfff4b4693e3816e664797050&dn=gpl-3.0.txt GPL-3.0
// Svenska Rallyt: the ghost car. On your own a see-through car drives your quickest race on this track again, from Go to
// the finish, and the HUD says how far you are ahead of it or behind (#gap). While you drive, your place is written down
// GHOST_HZ times a second by the race clock (raceSec()); a race quicker than the one kept takes its place. Places, not
// the keys you pressed: moose, the train, the waves and the opponents are not the same twice. It touches nothing.
// Kept per track in localStorage["rallyt-ghost-<level>"] (a race of fewer laps, in a championship, in "<level>-<laps>"): { v, road, car, up, total, at: [x, z, y], way }, on this device only.

const GHOST_HZ = 6, GHOST_MAX = 40 * 60 * GHOST_HZ; // places a second, and at most 40 minutes of them
const GHOST_COL = 0x3fb4ff; // blue: it shows on tarmac, on grass and on snow
let ghostWay = [];      // this race so far: x, z, y, h after each other
let ghostCar = null;    // { run, group, mats }: the ghost on the road now
const ghostKept = {};   // runs that could not be stored: they last as long as the page
const GHOST_ABC = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
const GHOST_OFF = 1 << 23; // so that a place in full is never below 0 (some 80 km)
const GHOST_V = 2; // how a run is written down: raise it when that changes, or after another change to a road
const ghostRoad = () => M + ":" + Math.round(T.len); // a road that a later release made longer or shorter has no ghost any more (one that only went up or down keeps it)

// ---------- small enough to keep ----------
// Two letters a number: centimetres from the place before (at most some 20 m), and the heading in 4096 parts of a circle.
// Further than that (you were put back on the road) is a jump: its first letters are "__", then the new place in full,
// three times four letters
function ghostPack(way) {
  const two = (n) => GHOST_ABC[n >> 6] + GHOST_ABC[n & 63], at = way.slice(0, 3).map((v) => Math.round(v * 100)), now0 = at.slice();
  let s = "";
  for (let i = 0; i < way.length; i += 4) {
    const to = [0, 1, 2].map((k) => Math.round(way[i + k] * 100)), far = to.some((v, k) => Math.abs(v - now0[k]) > 2040);
    s += far ? "__" + to.map((v) => two(v + GHOST_OFF >> 12) + two(v + GHOST_OFF & 4095)).join("") : to.map((v, k) => two(v - now0[k] + 2048)).join("");
    to.forEach((v, k) => (now0[k] = v));
    s += two(Math.round(way[i + 3] / (2 * Math.PI) * 4096) & 4095);
  }
  return { at, way: s };
}
function ghostUnpack(at, s) {
  if (!Array.isArray(at) || at.length !== 3 || !at.every((v) => Number.isInteger(v) && Math.abs(v) < 1e7)) return null;
  if (typeof s !== "string" || s.length < 16 || s.length > GHOST_MAX * 16 || /[^\w-]/.test(s)) return null;
  const c = at.slice(), way = [], two = (i) => GHOST_ABC.indexOf(s[i]) * 64 + GHOST_ABC.indexOf(s[i + 1]);
  for (let i = 0; i < s.length;) {
    const far = s.startsWith("__", i), len = far ? 16 : 8; if (i + len > s.length) return null; // cut off halfway
    for (let k = 0; k < 3; k++) { c[k] = far ? two(i + 2 + k * 4) * 4096 + two(i + 4 + k * 4) - GHOST_OFF : c[k] + two(i + k * 2) - 2048; way.push(c[k] / 100); }
    way.push(two(i + len - 2) / 4096 * 2 * Math.PI); i += len;
  }
  return way.length < GHOST_MAX * 4 ? way : null; // as many as ghostFinish() keeps
}

// ---------- the quickest race kept ----------
// { car, up, total, way } for the track that is built, or null; anything odd in the storage counts as none
function ghostKey() { return T.key + (T.stage || raceLaps() === LAPS ? "" : "-" + raceLaps()); }
function ghostRead() {
  let o = null; try { o = JSON.parse(store.get("ghost-" + ghostKey(), "null")); } catch (_) { /* odd: none */ }
  // one that could not be stored counts as long as it is the quickest: another tab may have stored a better one since
  const a = ghostSound(o), b = ghostSound(ghostKept[ghostKey()]);
  return a && b ? (b.total < a.total ? b : a) : a || b;
}
function ghostSound(o) {
  if (!o || typeof o !== "object" || o.v !== GHOST_V || o.road !== ghostRoad() || !(typeof o.total === "number" && o.total > 0 && o.total < 1e5)) return null;
  const def = CARS.find((c) => c.name === o.car), way = ghostUnpack(o.at, o.way);
  // a run whose places stop long before its finish, or go on long after it, is not whole
  return def && way && Math.abs(way.length / 4 / GHOST_HZ - o.total) < 1 ? { def, up: cleanParts(def, o.up), total: o.total, way } : null;
}
// from finish(): kept when it is the quickest. Says how much quicker (below 0) or slower than the one kept, or null.
function ghostFinish(total) {
  st.ghostBy = null; if (netOn() || ghostWay.length < 8 || ghostWay.length >= GHOST_MAX * 4) return;
  const old = ghostRead(), key = "ghost-" + ghostKey(); if (old) st.ghostBy = total - old.total;
  if (old && old.total <= total) { // not quicker, but the quickest may still wait to be stored
    const o = ghostKept[ghostKey()]; if (o && (o.total !== old.total || store.set(key, JSON.stringify(o)))) delete ghostKept[ghostKey()];
    return;
  }
  const o = { v: GHOST_V, road: ghostRoad(), car: CARS[carI].name, up: myLooks(), total, ...ghostPack(ghostWay) };
  if (store.set(key, JSON.stringify(o))) delete ghostKept[ghostKey()]; else ghostKept[ghostKey()] = o;
}
// the line on the result screen
function ghostLine() {
  if (st.ghostBy == null) return "";
  return `<p>👻 ${t(st.ghostBy < 0 ? "ghostWon" : "ghostLost", { s: num(Math.abs(st.ghostBy), 2) })}</p>`;
}

// ---------- on the road ----------
function clearGhost() {
  if (ghostCar) { scene.remove(ghostCar.group); ghostCar.group.children.forEach((m) => { m.geometry.dispose(); m.material.dispose(); }); }
  ghostCar = null; opt("gap", (el) => (el.hidden = true));
}
// from beginRace(), when the car stands on the grid
function placeGhost() {
  clearGhost(); ghostWay = []; st.ghostBy = null; if (typeof replayStart === "function") replayStart();
  const dare = typeof dareRun === "function" ? dareRun() : null; // a friend's race instead of your own (dare.js)
  const run = dare || (netOn() || !SETTINGS.ghost ? null : ghostRead()); if (!run) return;
  // the whole car as one shape in one pale colour. It is drawn twice: first only how near it is, so that you see its
  // outside and not every part behind it
  const car = makeCar(tunedCar(run.def, run.up, false, false)), parts = [];
  car.group.updateMatrixWorld(true);
  car.group.traverse((o) => { if (o.isMesh && !o.isInstancedMesh && !(o.parent && o.parent.isMesh) && !o.material.alphaTest && o.geometry.attributes.normal) parts.push(o.geometry.clone().applyMatrix4(o.matrixWorld)); });
  const geo = mergeGeo(parts), group = new THREE.Group(); parts.forEach((g) => g.dispose()); disposeTree(car.group);
  const look = { transparent: true, opacity: 0, side: THREE.DoubleSide, emissive: 0x1577c0, emissiveIntensity: 0.6, roughness: 0.6 };
  [{ colorWrite: false }, { depthWrite: false }].forEach((o, k) => { const m = new THREE.Mesh(geo, mat(GHOST_COL, Object.assign({}, look, o))); m.renderOrder = 6 + k; group.add(m); });
  group.name = "ghost"; scene.add(group);
  // how far along the race each place is, to compare yours with
  const way = run.way, far = []; let i = nearest(way[0], way[1], st.idx, 60), sum = i > M / 2 && !T.stage ? i - M : i;
  for (let k = 0; k < way.length; k += 4) {
    const j = nearest(way[k], way[k + 1], i, 40); let d = j - i; if (!T.stage) d = d > M / 2 ? d - M : d < -M / 2 ? d + M : d;
    if (dare) { const y = heightAt(way[k], way[k + 1], j); if (Math.abs(way[k + 2] - y) < 0.4) way[k + 2] = y; } // its heights are rounded in the link: on the ground, unless it flies
    sum += d; i = j; far.push(Math.max(far.length ? far[far.length - 1] : -M, sum + roadPart(way[k], way[k + 1], j)));
  }
  ghostCar = { run, group, far, idx: st.idx, dare: !!dare };
  drawGhost(0, 1);
}
// how far a place lies past road sample i, in samples
function roadPart(x, z, i) { const s = S[i], n = S[Math.min(i + 1, M - 1)], l = Math.hypot(n.x - s.x, n.z - s.z) || 2.5; return Math.max(-0.5, Math.min(0.5, ((x - s.x) * s.tx + (z - s.z) * s.tz) / l)); }

// from step(), after the car: write down where it is
function stepGhost() {
  if (netOn() || !st.running || st.finished) return;
  const sec = raceSec(); if (sec == null) return;
  while (ghostWay.length / 4 <= sec * GHOST_HZ && ghostWay.length < GHOST_MAX * 4) {
    const k = Math.min(1, (sec - ghostWay.length / 4 / GHOST_HZ) / STEP), back = (a, b) => a - (a - b) * k; // that moment lay a part of a step back
    ghostWay.push(back(st.x, st.px), back(st.z, st.pz), back(st.y, st.py), back(st.h, st.ph)); if (typeof replayNote === "function") replayNote(k); // (and the opponents, to look back at the race)
  }
}
// where the ghost is at sec seconds into the race: a smooth line through the places; past its finish it rolls on for a moment
function ghostAt(way, sec) {
  const n = way.length / 4, f = Math.max(0, sec * GHOST_HZ), i = Math.min(n - 2, Math.floor(f)), k = f - i, q = (j, c) => way[Math.max(0, Math.min(n - 1, j)) * 4 + c];
  const jump = Math.hypot(q(i + 1, 0) - q(i, 0), q(i + 1, 1) - q(i, 1)) > 20, wide = (j) => Math.hypot(q(j + 1, 0) - q(j, 0), q(j + 1, 1) - q(j, 1)) > 20;
  if (jump || wide(i - 1) || wide(i + 1)) { const e = jump ? (k < 1 ? 0 : 1) : k, at = (c) => q(i, c) + (q(i + 1, c) - q(i, c)) * e, dh = q(i + 1, 3) - q(i, 3); return { x: at(0), z: at(1), y: at(2), h: q(i, 3) + Math.atan2(Math.sin(dh), Math.cos(dh)) * Math.min(1, e), past: Math.max(0, f - (n - 1)) / GHOST_HZ }; }
  const at = (c) => { const a = q(i - 1, c), b = q(i, c), d = q(i + 1, c), e = q(i + 2, c); return k > 1 ? b + (d - b) * k : b + 0.5 * k * (d - a + k * (2 * a - 5 * b + 4 * d - e + k * (3 * (b - d) + e - a))); };
  const h = q(i, 3), dh = q(i + 1, 3) - h;
  return { x: at(0), z: at(1), y: at(2), h: h + Math.atan2(Math.sin(dh), Math.cos(dh)) * Math.min(1, k), past: Math.max(0, f - (n - 1)) / GHOST_HZ };
}
// seconds you are behind the ghost (below 0: ahead of it): the race clock less when it was where you are now
function ghostGap(sec) {
  const { far } = ghostCar, me0 = progress(st.lap, st.idx, false) + roadPart(st.x, st.z, st.idx);
  if (me0 <= far[0] || me0 > far[far.length - 1]) return null;
  let a = 0, b = far.length - 1; while (b - a > 1) { const c = (a + b) >> 1; if (far[c] < me0) a = c; else b = c; }
  return sec - (a + (me0 - far[a]) / Math.max(1e-6, far[b] - far[a])) / GHOST_HZ;
}
// from render(), between two steps
function drawGhost(alpha, dt) {
  if (!ghostCar) return;
  const now0 = raceSec(), g = ghostCar.group, on = now0 != null && mode !== "intro" && (SETTINGS.ghost || ghostCar.dare); g.visible = on;
  let gap = null;
  if (on) {
    const p = ghostAt(ghostCar.run.way, now0 - (st.running ? (1 - alpha) * STEP : 0));
    ghostCar.idx = nearest(p.x, p.z, ghostCar.idx, 60);
    g.position.set(p.x, p.y, p.z); g.rotation.y = p.h; tiltCar(g, ghostCar.idx, Math.min(1, dt * 14));
    // it fades where it would stand in your car, and past the finish. It stays in the picture all the same, so its
    // shader is made on the grid and not halfway through the race
    const near = Math.hypot(p.x - me.group.position.x, p.z - me.group.position.z);
    g.children[1].material.opacity = 0.55 * smooth01((near - 2) / 5) * Math.max(0, 1 - p.past / 1.2);
    ghostCar.x = p.x; ghostCar.z = p.z; ghostCar.gone = p.past > 1.2;
    if (mode === "race" && st.running && now0 > 3) gap = ghostGap(now0);
  }
  opt("gap", (el) => {
    el.hidden = gap == null; if (gap == null) return;
    const r = Math.round(gap * 10) / 10, txt = "👻 " + (r > 0 ? "+" : r < 0 ? "−" : "±") + num(Math.abs(r), 1);
    if (el.textContent !== txt) { el.textContent = txt; el.classList.toggle("ahead", r < 0); el.classList.toggle("late", r > 0); }
  });
}
// @license-end
