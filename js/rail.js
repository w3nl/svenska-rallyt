// @license magnet:?xt=urn:btih:1f739d935676111cfff4b4693e3816e664797050&dn=gpl-3.0.txt GPL-3.0
// Svenska Rallyt: the iron town of Kiruna, called from buildWorld() in world.js: the railway with its long ore train
// (rail in LEVELS), the terraced iron mountain (ore) and the red wooden church (chapel). Nothing here uses rnd().
//
// rail { from, to, off, start }: a single track that runs `off` metres beside the road from lap fraction `from` to
// `to` and straight on at both ends, until it goes into the rock some RAIL_END metres from the road. It lies level, so
// keep rise(u) flat from `from` to `to`; where the road crosses it further on, it does so on a bridge (its samples
// are bridgeK), which needs the road some 7 m higher there. In a race the train goes by the race clock (its head
// leaves the first tunnel `start` seconds into the race), so everyone who races sees it in the same place, and it runs
// beside you; anywhere else it goes by the time of day.

const RAIL_END = 122, RAIL_FLAT = 14, RAIL_SPAN = 27; // metres: the road's distance at its ends, the level bed's half width, how near a bridge starts
const TRAIN_MS = 24, TRAIN_PERIOD = 180, WAGONS = 40, WAGON_LEN = 10.6, LOCO_LEN = 21;
let RAIL = null; // { pts: [{ x, z, tx, tz, s }, …], len, y, cross: { s, i } }, or null

// the track's line, once the road is known; gap(x, z) is the distance to the road
function railLay(gap) {
  const R = T.rail, a = Math.round(R.from * M), b = Math.round(R.to * M), pts = [], STEP = 8;
  let last = null;
  const push = (x, z) => { if (!last || Math.hypot(x - last[0], z - last[1]) >= STEP) pts.push((last = [x, z])); };
  for (let i = a; i <= b; i++) push(S[i].x + S[i].nx * R.off, S[i].z + S[i].nz * R.off);
  const on = (s, k, add) => { // straight on from an end, over the road if it comes in the way, until the road is far
    let [x, z] = k < 0 ? pts[0] : pts[pts.length - 1];
    let over = k < 0; // (at the far end it first crosses the road)
    for (let n = 0; n < 150; n++) { x += s.tx * k * STEP; z += s.tz * k * STEP; add([x, z]); const d = gap(x, z); if (d < STEP) over = true; if (n > 6 && over && d > RAIL_END) break; }
  };
  on(S[a], -1, (p) => pts.unshift(p)); on(S[b], 1, (p) => pts.push(p));
  let len = 0;
  RAIL = { y: S[a].y - 0.45, cross: null, pts: pts.map(([x, z], i) => {
    const p = pts[Math.max(0, i - 1)], n = pts[Math.min(pts.length - 1, i + 1)], l = Math.hypot(n[0] - p[0], n[1] - p[1]);
    if (i) len += Math.hypot(x - pts[i - 1][0], z - pts[i - 1][1]);
    return { x, z, tx: (n[0] - p[0]) / l, tz: (n[1] - p[1]) / l, s: len };
  }) };
  RAIL.len = len;
  RAIL.box = [Math.min(...pts.map((p) => p[0])), Math.max(...pts.map((p) => p[0])), Math.min(...pts.map((p) => p[1])), Math.max(...pts.map((p) => p[1]))];
  let best = 6;
  for (let i = b + 1; i < M; i++) { const d = railD(S[i].x, S[i].z); if (d < best) { best = d; RAIL.cross = { i, s: railS }; } }
}
// the distance to the track (far away only roughly); railS is then the place along it
let railS = 0;
function railD(x, z) {
  const B = RAIL.box, out = Math.max(B[0] - x, x - B[1], B[2] - z, z - B[3]);
  if (out > 175) return out; // (further than railLand() reaches: else the land would step where this begins)
  const P = RAIL.pts, d2 = (i) => (P[i].x - x) ** 2 + (P[i].z - z) ** 2;
  let n = 0, bd = Infinity;
  for (let i = 0; i < P.length; i += 8) { const d = d2(i); if (d < bd) { bd = d; n = i; } }
  const c = n; bd = Infinity;
  for (let i = Math.max(0, c - 8); i <= Math.min(P.length - 1, c + 8); i++) { const d = d2(i); if (d < bd) { bd = d; n = i; } }
  const p = P[n], along = (x - p.x) * p.tx + (z - p.z) * p.tz, k = Math.max(-5, Math.min(5, along)); // (a point past an end is off the track)
  railS = p.s + along;
  return Math.hypot(x - p.x - p.tx * k, z - p.z - p.tz * k);
}
const railNear = (x, z, d) => !!RAIL && railD(x, z) < d;
// the land along the track: a level bed, a cutting through high ground and a bank over low ground; a hill over each end
function railLand(x, z, h, mesh) {
  const d = railD(x, z);
  if (d > 170) return h;
  const lo = RAIL.y - (mesh ? 0.75 : 0.6), g = Math.max(0, d - RAIL_FLAT) * 0.7 + Math.max(0, d - 60) ** 2 * 0.02; // (further away the land soon has its own height)
  h = Math.max(lo - g, Math.min(lo + g, h));
  const P = RAIL.pts;
  for (const [p, k] of [[P[0], -1], [P[P.length - 1], 1]]) {
    const a = ((x - p.x) * p.tx + (z - p.z) * p.tz) * k, b = Math.abs((x - p.x) * p.tz - (z - p.z) * p.tx);
    if (a > 0) h += 15 * smooth01((a - 6) / 16) * (1 - smooth01((b - 16) / 40)) * (1 - smooth01((a - 60) / 60));
  }
  return h;
}
function railPos(s) {
  const P = RAIL.pts, i = Math.max(0, Math.min(P.length - 2, Math.floor(s / RAIL.len * (P.length - 1)))), p = P[i], q = P[i + 1];
  const k = (s - p.s) / (q.s - p.s), f = Math.max(0, Math.min(1, k));
  const tx = p.tx + (q.tx - p.tx) * f, tz = p.tz + (q.tz - p.tz) * f;
  return { x: p.x + (q.x - p.x) * k, z: p.z + (q.z - p.z) * k, tx, tz };
}

// the iron mountain: ore { x, z, r, h }: terraces of ORE_STEPS steps up to a level top, dug away for a hundred years
const ORE_STEPS = 6, oreR = (x, z) => {
  const P = T.ore, a = Math.atan2(z - P.z, x - P.x);
  return Math.hypot(x - P.x, z - P.z) + 9 * Math.sin(a * 3 + 1) + 5 * Math.sin(a * 7);
};
const oreStep = (x, z) => Math.max(0, Math.min(1, (T.ore.r - oreR(x, z)) / (T.ore.r - 52))) * ORE_STEPS;
function oreLand(x, z, h, base) {
  const P = T.ore, d = Math.hypot(x - P.x, z - P.z);
  if (d > P.r + 170) return h;
  const v = oreStep(x, z), k = Math.floor(v), q = 1 - smooth01((d - P.r - 10) / 160); // (it stands alone: the hills sink away towards it)
  return h + (base - h) * q + P.h * (k + smooth01((v - k - 0.5) / 0.48)) / ORE_STEPS;
}
const ORE_ROCK = new THREE.Color(0x5b4c46), ORE_DARK = new THREE.Color(0x3d3a3c);
function oreColour(c, x, z, n) {
  const v = oreStep(x, z), f = v - Math.floor(v);
  if (v <= 0 || v >= ORE_STEPS) return;
  c.lerp(cc2.copy(ORE_ROCK).lerp(ORE_DARK, 0.5 + 0.5 * n), smooth01((f - 0.42) / 0.14) * 0.92);
}

const boxGeo = (w, h, l, x, y, z) => { const b = new THREE.BoxGeometry(w, h, l); b.translate(x, y, z); return b; };
const paintMesh = (add, list, name, o = {}) => { const m = add(new THREE.Mesh(mergeGeo(list), mat(0xffffff, { vertexColors: true, ...o }))); m.castShadow = m.receiveShadow = true; m.name = name; return m; };

function* placeRail(add) {
  const P = RAIL.pts, y = RAIL.y, side = Math.sign(T.rail.off);
  // the bed of stones under a dusting of snow, the sleepers, and the two rails polished by the ore
  const strip = (us, m, name) => { // us: [offset, height] across the track
    const pos = [], uv = [], idx = [];
    P.forEach((p, i) => us.forEach(([o, h], j) => {
      pos.push(p.x - p.tz * o, y + h, p.z + p.tx * o); uv.push(o / 3, p.s / 3);
      if (i && j) { const n = us.length, q = i * n + j; idx.push(q, q - 1, q - n, q - 1, q - n - 1, q - n); }
    }));
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    const o = add(new THREE.Mesh(g, m)); o.receiveShadow = true; o.name = name; return o;
  };
  strip([[-3.6, -0.75], [-2.1, -0.16], [2.1, -0.16], [3.6, -0.75]], mat(0xb9bcc2, { tex: "gravel", tm: 3, side: THREE.DoubleSide }), "railBed");
  const steel = mat(0x77716c, { roughness: 0.3, metalness: 0.4, side: THREE.DoubleSide });
  for (const o of [-0.72, 0.72]) strip([[o - 0.05, -0.1], [o - 0.05, 0.1], [o + 0.05, 0.1], [o + 0.05, -0.1]], steel, "rails");
  yield;
  const sleepers = [], masts = [], wire = [], piers = [];
  for (let s = 0; s < RAIL.len; s += 0.8) { const q = railPos(s); sleepers.push([q.x, y - 0.12, q.z, Math.atan2(q.tx, q.tz)]); }
  crowdOf(add, new THREE.BoxGeometry(2.5, 0.16, 0.26), mat(0x8d8a86, { roughness: 0.9 }), sleepers, false).name = "sleepers";
  yield;
  // the masts with the wire for the locomotives, on the side away from the road
  let prev = null;
  for (let s = 24; s < RAIL.len - 10; s += 46) {
    const q = railPos(s), x = q.x - q.tz * 3.4 * side, z = q.z + q.tx * 3.4 * side, by = Math.abs(s - (RAIL.cross ? RAIL.cross.s : -1e9)) < 24;
    if (!by) { masts.push([x, y - 0.6, z, Math.atan2(q.tx, q.tz)]); obstacles.push({ x, z, r: 0.2, kind: "post" }); }
    if (prev) for (const h of [5.5, 6.6]) wire.push(prev.x, y + h, prev.z, q.x, y + (by || prev.by ? Math.min(h, 5.7) : h), q.z);
    prev = { x: q.x, z: q.z, by };
  }
  // (the arm reaches back over the track)
  crowdOf(add, mergeGeo([boxGeo(0.24, 8, 0.24, 0, 4, 0), boxGeo(3.5, 0.1, 0.1, 1.75 * side, 7.2, 0), boxGeo(3.5, 0.07, 0.07, 1.75 * side, 6.2, 0)]), mat(0x8b9298, { roughness: 0.5 }), masts).name = "railMasts";
  const wg = new THREE.BufferGeometry(); wg.setAttribute("position", new THREE.Float32BufferAttribute(wire, 3));
  const wl = add(new THREE.LineSegments(wg, new THREE.LineBasicMaterial({ color: 0x4a4f55 }))); wl.name = "railWire";
  // the portals: a frame of concrete in the hill at each end, dark inside
  const gates = [];
  for (const [p, k] of [[P[0], -1], [P[P.length - 1], 1]]) {
    const rot = Math.atan2(p.tx * k, p.tz * k), list = [[boxGeo(12, 9, 26, 0, 3.9, 13), 0xa9a7a2], [boxGeo(12.8, 0.8, 1, 0, 8.7, 0.2), 0xf2f5f8], [boxGeo(5.6, 6.9, 0.2, 0, 2.9, -0.05), 0x0c0d10]];
    for (const [g] of list) { g.rotateY(rot); g.translate(p.x, y, p.z); } gates.push(...list);
    obstacles.push({ x: p.x + p.tx * k * 13, z: p.z + p.tz * k * 13, r: 15, kind: "house", hx: 6, hz: 13, rot });
  }
  paintMesh(add, gates, "railPortals", { tex: "rock", tm: 4, tn: 0.3 });
  // the piers of the road's bridge over the track
  if (RAIL.cross) for (let i = RAIL.cross.i - 60; i < RAIL.cross.i + 60; i++) {
    const s = S[i]; if (!bridgeK[i] || i % 4) continue;
    const d = railD(s.x, s.z), g = groundY(s.x, s.z);
    if (d < 6.5 || g > s.y - 2) continue;
    const b = boxGeo(W + 5, s.y - 0.8 - g + 5, 0.9, 0, (s.y - 0.8 + g - 5) / 2, 0); b.rotateY(Math.atan2(s.tx, s.tz)); b.translate(s.x, 0, s.z); piers.push([b, 0xa9a7a2]);
  }
  if (piers.length) paintMesh(add, piers, "railPiers", { tex: "rock", tm: 4, tn: 0.3 });
  yield;
  // the train: two locomotives and a long row of wagons heaped with ore
  const loco = (m) => { // forward is +z
    const L = 10.2, body = 0x2f5d50, dark = 0x23272b, yel = 0xf2c230;
    const list = [[boxGeo(2.9, 2.5, L * 2 - 1.6, 0, 2.45, -0.4), body], [boxGeo(2.94, 0.35, L * 2 - 1.5, 0, 1.35, -0.4), yel], [boxGeo(2.6, 0.7, L * 2 - 1, 0, 0.85, 0), dark], [boxGeo(2.2, 0.5, 13, 0, 3.9, -2), dark]];
    const nose = new THREE.BoxGeometry(2.9, 2.5, 1.6), a = nose.attributes.position; for (let i = 0; i < a.count; i++) if (a.getZ(i) > 0 && a.getY(i) > 0) a.setZ(i, a.getZ(i) - 0.9); nose.translate(0, 2.45, L - 0.4); nose.computeVertexNormals();
    const glass = boxGeo(2.4, 0.85, 0.1, 0, 0, 0); glass.rotateX(-0.36); glass.translate(0, 3.05, L - 0.02);
    list.push([nose, yel], [glass, 0x11181f], [boxGeo(2.98, 0.6, 0.9, 0, 3, L - 2.2), 0x11181f]);
    for (const x of [-0.95, 0.95]) list.push([boxGeo(0.4, 0.26, 0.12, x, 1.75, L + 0.42), 0xfff6d8]);
    for (const z of [-7.5, -5.2, 5.2, 7.5]) for (const x of [-0.75, 0.75]) { const w = new THREE.CylinderGeometry(0.6, 0.6, 0.2, 14); w.rotateZ(Math.PI / 2); w.translate(x, 0.6, z); list.push([w, 0x3b3835]); }
    if (m) list.push([boxGeo(1.7, 0.08, 0.3, 0, 5.4, -3), dark], [boxGeo(0.1, 1.5, 0.1, 0, 4.7, -3), dark]);
    return mergeGeo(list);
  };
  const wagon = () => {
    const c = 0x4c4644, list = [[boxGeo(2.5, 0.3, 9.6, 0, 1.05, 0), 0x2a2a2c]];
    const tub = new THREE.BoxGeometry(3.1, 2.2, 9.7), a = tub.attributes.position; for (let i = 0; i < a.count; i++) if (a.getY(i) < 0) { a.setX(i, a.getX(i) * 0.7); a.setZ(i, a.getZ(i) * 0.86); } tub.translate(0, 2.3, 0); tub.computeVertexNormals();
    list.push([tub, c], [boxGeo(3.24, 0.16, 9.8, 0, 3.38, 0), 0x6a625e]);
    for (let k = -3; k <= 3; k++) for (const x of [-1, 1]) { const r = boxGeo(0.1, 2.1, 0.12, 0, 0, 0); r.rotateZ(-x * 0.21); r.translate(x * 1.36, 2.3, k * 1.35); list.push([r, 0x6a625e]); }
    for (const z of [-2.4, 2.4]) { const h = new THREE.SphereGeometry(1, 10, 6, 0, 6.2832, 0, Math.PI / 2); h.scale(1.4, 0.75, 2.4); h.translate(0, 3.4, z); list.push([h, 0x4a3a36]); }
    for (const z of [-4, -2.6, 2.6, 4]) for (const x of [-0.75, 0.75]) { const w = new THREE.CylinderGeometry(0.46, 0.46, 0.16, 12); w.rotateZ(Math.PI / 2); w.translate(x, 0.46, z); list.push([w, 0x3b3835]); }
    return mergeGeo(list);
  };
  const tm = mat(0xffffff, { vertexColors: true, roughness: 0.7 }), cars = [];
  const rolling = (geo, n, name) => { const im = add(new THREE.InstancedMesh(geo, tm, n)); im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.castShadow = im.receiveShadow = true; im.frustumCulled = false; im.name = name; return im; };
  const L = rolling(loco(true), 2, "locos"), G = rolling(wagon(), WAGONS, "wagons");
  for (let i = 0; i < 2; i++) cars.push({ im: L, i, back: LOCO_LEN * (i + 0.5), half: LOCO_LEN / 2, turn: i ? Math.PI : 0 });
  for (let i = 0; i < WAGONS; i++) cars.push({ im: G, i, back: LOCO_LEN * 2 + WAGON_LEN * (i + 0.5), half: WAGON_LEN / 2, turn: 0 });
  for (const c of cars) { c.o = { x: 1e6, z: 1e6, r: Math.hypot(1.6, c.half), kind: "train", hx: 1.6, hz: c.half, rot: 0, vx: 0, vz: 0 }; obstacles.push(c.o); }
  life.train = { cars, near: 0, horn: false, len: LOCO_LEN * 2 + WAGON_LEN * WAGONS };
  stepTrain(0);
}
// which second of its timetable the train is at: the race clock in a race, else the time of day; below 0: not there yet
// in a film (the intro, the loading picture) its locomotives keep up with the car at (x, z)
function trainTime(x, z) {
  if (typeof mode === "string" && mode === "intro" && !replaying() && RAIL && railD(x, z) < 60) return (railS + 26) / TRAIN_MS;
  const race = typeof raceSec === "function" ? raceSec() : null;
  if (race != null) { const v = race - (T.rail.start || 0); return v < 0 ? v : v % TRAIN_PERIOD; }
  return (Date.now() / 1000) % TRAIN_PERIOD;
}
// puts the train where it is at that second, and its obstacles with it (not under the road's bridge: a car up there is
// not in its way)
const trainM = new THREE.Matrix4();
// the train's obstacles at that moment: in a race step() puts them there before every fixed step
function trainBoxes(sec) {
  for (const c of life.train.cars) {
    const s = sec * TRAIN_MS - c.back, o = c.o;
    if (s < -12 || s > RAIL.len + 12) { o.x = o.z = 1e6; o.vx = o.vz = 0; continue; }
    const q = railPos(s), rot = Math.atan2(q.tx, q.tz);
    const under = RAIL.cross && Math.abs(s - RAIL.cross.s) < W / 2 + 6 + c.half;
    o.x = under ? 1e6 : q.x; o.z = under ? 1e6 : q.z; o.rot = rot; o.vx = q.tx * TRAIN_MS; o.vz = q.tz * TRAIN_MS;
  }
}
function stepTrain(sec) {
  const Z = life.train; if (!Z || !RAIL) return;
  trainBoxes(sec);
  const head = sec * TRAIN_MS, cx = camera.position.x, cz = camera.position.z;
  let near = 1e9;
  for (const c of Z.cars) {
    const s = head - c.back;
    if (s < -12 || s > RAIL.len + 12) { trainM.makeScale(0, 0, 0); c.im.setMatrixAt(c.i, trainM); continue; }
    const q = railPos(s), rot = Math.atan2(q.tx, q.tz);
    trainM.makeRotationY(rot + c.turn); trainM.setPosition(q.x, RAIL.y + 0.1, q.z); c.im.setMatrixAt(c.i, trainM);
    near = Math.min(near, Math.hypot(q.x - cx, q.z - cz));
  }
  for (const c of Z.cars) if (!c.i) c.im.instanceMatrix.needsUpdate = true;
  Z.near = Math.max(0, 1 - near / 170) ** 1.6;
  // it whistles before the bridge, once a run
  const to = RAIL.cross ? RAIL.cross.s - head : -1;
  Z.blow = to > 0 && to < 150 && !Z.horn && Z.near > 0; if (to < 0 || to > 200) Z.horn = false; else if (Z.blow) Z.horn = true;
}

// the iron mountain's top: the hoist tower, the halls and the belt down to the works
function placeOre(keep, add) {
  const P = T.ore, list = [], solid = (x, z, hx, hz) => obstacles.push({ x: P.x + x, z: P.z + z, r: Math.hypot(hx, hz), kind: "house", hx, hz, rot: 0 });
  const y = groundY(P.x, P.z), W1 = 0xc9c4bb, W2 = 0x8c4a3a, SN = 0xf4f7fa, GL = 0xffdf9a;
  const bld = (x, z, w, h, l, c) => { list.push([boxGeo(w, h + 6, l, x, h / 2 - 3, z), c], [boxGeo(w + 0.6, 0.7, l + 0.6, x, h + 0.3, z), SN]); solid(x, z, w / 2, l / 2); };
  bld(0, 0, 15, 46, 15, W1); bld(-20, 4, 24, 13, 18, W2); bld(20, -6, 22, 9, 28, W1);
  for (let i = 0; i < 9; i++) for (const k of [-1, 1]) { list.push([boxGeo(10, 1.1, 0.2, 0, 6 + i * 4.4, 7.55 * k), GL], [boxGeo(0.2, 1.1, 10, 7.55 * k, 6 + i * 4.4, 0), GL]); }
  for (let i = 0; i < 5; i++) for (const k of [-1, 1]) list.push([boxGeo(2.6, 2, 0.2, -28 + i * 4, 6, 4 + 9.1 * k), GL]);
  const belt = boxGeo(3.6, 3.4, 66, 0, 0, 0); belt.rotateX(0.42); belt.translate(0, 31 - 13, 38); list.push([belt, W2]);
  for (const [g] of list) g.translate(P.x, y, P.z);
  paintMesh(add, list, "oreWorks", { tex: "boards", tm: 4, tn: 0.3 });
}

// the church (chapel [lap fraction, side, metres from the road]): red wood, a roof that falls steeply on all sides like
// a kåta, a gable with windows in each, a lantern on top, and its bell tower beside it
function placeChapel(keep, add) {
  const [u, side, off] = T.chapel, s = S[Math.round(u * M)], x = s.x + s.nx * off * side, z = s.z + s.nz * off * side, y = groundY(x, z), rot = Math.atan2(-s.nx * side, -s.nz * side);
  const red = 0x9c3527, white = 0xf5f7fa, roof = 0x6e2c22, gold = 0xe0b040, pane = 0x26343f, L = [];
  const pyr = (w, h, py, c, top = 0.02) => { const g = new THREE.CylinderGeometry(top * 0.7071, w * 0.7071, h, 4); g.rotateY(Math.PI / 4); const f = g.toNonIndexed(); f.computeVertexNormals(); f.translate(0, py + h / 2, 0); L.push([f, c]); };
  L.push([boxGeo(23, 1.4, 23, 0, -0.1, 0), 0x8d8a86], [boxGeo(22, 5, 22, 0, 3, 0), red]);
  pyr(25.5, 17, 5.2, roof, 6); pyr(20.4, 9.2, 10.6, white, 8.6); // snow on the upper half of the slopes
  L.push([boxGeo(5.4, 4.2, 5.4, 0, 23.6, 0), red]); pyr(7, 6, 25.6, roof); L.push([boxGeo(0.25, 2.6, 0.25, 0, 32.4, 0), gold], [boxGeo(1.3, 0.25, 0.25, 0, 32.8, 0), gold]);
  for (let k = 0; k < 4; k++) {
    const a = k * Math.PI / 2, turn = (g, c) => { g.rotateY(a); L.push([g, c]); };
    for (const [w, h, l, c] of [[8.2, 5.4, 6.2, white], [7.2, 4.6, 6.6, red]]) { // the gable and the snow on its roof
      const g = new THREE.BoxGeometry(w, h, l), p = g.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) p.setX(i, p.getX(i) * 0.02);
      const f = g.toNonIndexed(); f.computeVertexNormals(); f.translate(0, 6.7 + h / 2, 8.3 + (c === red ? 0.1 : 0)); turn(f, c);
    }
    turn(boxGeo(7.2, 6.5, 6, 0, 3.6, 8.6), red);
    turn(boxGeo(4.6, 3.4, 0.2, 0, 5, 11.65), white); turn(boxGeo(4, 2.9, 0.24, 0, 5, 11.68), pane);
    for (const q of [-1, 0, 1]) turn(boxGeo(0.14, 2.9, 0.3, q, 5, 11.7), white);
    for (const q of [-8.6, 8.6]) { turn(boxGeo(1.9, 2.5, 0.2, q, 3.4, 11.02), white); turn(boxGeo(1.5, 2.1, 0.24, q, 3.4, 11.04), pane); }
    for (const q of [-1.3, 0, 1.3]) turn(boxGeo(0.7, 1.9, 0.1, q, 23.8, 2.72), pane);
  }
  L.push([boxGeo(2.4, 3, 0.3, 0, 2, 11.8), 0x5a2018]);
  // the bell tower: posts that lean together under a roof
  const l0 = L.length;
  L.push([boxGeo(5, 5, 5, 0, 2.5, 0), red], [boxGeo(3.6, 6, 3.6, 0, 8, 0), red], [boxGeo(2.6, 1.6, 3.8, 0, 9.4, 0), pane], [boxGeo(3.8, 1.6, 2.6, 0, 9.4, 0), pane]);
  for (const a of [-1, 1]) for (const b of [-1, 1]) { const p = boxGeo(0.5, 11, 0.5, 0, 0, 0); p.rotateZ(a * 0.17); p.rotateX(-b * 0.17); p.translate(a * 3, 5, b * 3); L.push([p, 0x6e2c22]); }
  pyr(6.4, 5, 11, white); L.push([boxGeo(0.2, 1.6, 0.2, 0, 16.4, 0), gold]);
  for (let i = l0; i < L.length; i++) L[i][0].translate(24, 0, 5);
  for (const [g] of L) { g.rotateY(rot); g.translate(x, y, z); }
  paintMesh(add, L, "chapel", { tex: "boards", tm: 2, tn: 0.4 });
  const bx = x + Math.cos(rot) * 24 + Math.sin(rot) * 5, bz = z - Math.sin(rot) * 24 + Math.cos(rot) * 5;
  obstacles.push({ x, z, r: 16.5, kind: "house", hx: 11.7, hz: 11.7, rot }, { x: bx, z: bz, r: 5, kind: "house", hx: 3.5, hz: 3.5, rot });
}
const chapelKeep = () => { const [u, side, off] = T.chapel, s = S[Math.round(u * M)], x = s.x + s.nx * off * side, z = s.z + s.nz * off * side, rot = Math.atan2(-s.nx * side, -s.nz * side); return [{ x, z, r: 20 }, { x: x + Math.cos(rot) * 24, z: z - Math.sin(rot) * 24, r: 9 }]; };

// the railway on the route map (drawMap() in main.js): its line, [[x, z], …], or null
const railMap = () => (RAIL ? RAIL.pts.map((p) => [p.x, p.z]) : null);
// @license-end
