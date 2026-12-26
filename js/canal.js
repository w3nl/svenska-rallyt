// @license magnet:?xt=urn:btih:1f739d935676111cfff4b4693e3816e664797050&dn=gpl-3.0.txt GPL-3.0
// Svenska Rallyt: the Göta canal, called from buildWorld() in world.js (canal in LEVELS): water in pools at levels of their own,
// a staircase of locks between two of them, an aqueduct that carries it over the road, and lifting bridges that open for the
// boats (not in a race: nobody waits there). Nothing here uses rnd() (ownRnd() from the seed), and no obstacle depends on a setting.
//
// canal { line, top, low, locks: [x, length], n, open: [crossing numbers] }: `line` is a route as the road's (routePath()), from
// its high end to the lake, always eastward (−x); `top` and `low` the water of its two pools; the `n` locks begin at x and
// are `length` metres each. Where the road crosses the line it goes under the water if it lies well below it, else over it: on a
// lifting bridge at the crossings named in `open` (0 the first along the road), on a fixed one at the others.
// The boats go by the race clock in a race, else by the time of day, so everyone sees the same.

const CANAL_W = 8, CANAL_NARROW = 5, LOCK_W = 4.2, CANAL_BANK = 1.1; // half the canal's width, at a crossing and in a lock; how high its banks stand over the water
const BOAT_MS = 5, BOAT_TURN = 9, AQUA = 27, LOCK_STAGE = 12, LIFT_DOWN = 11; // the boats' speed; seconds to turn round; how far the aqueduct reaches from the road's middle; seconds per lock; when in a race the open bridge is ready to drive over
let CANAL = null; // { pts: [{ x, z, tx, tz, s }, …], len, y…, cross: [{ i, s, kind }, …], gap, lifts, boats }, or null
let canalS = 0;   // the place along it that canalD() found

// the line, once the road is known, and where the road crosses it
function canalLay(step) {
  const C = T.canal, r = routePath(C.line, 2, true), n = Math.round(r.len / 4), way = routePath(C.line, n, true).pts;
  const at = (x) => way.reduce((b, p, i) => (Math.abs(p.x - x) < Math.abs(way[b].x - x) ? i : b), 0) * r.len / (n - 1);
  CANAL = { len: r.len, step: r.len / (n - 1), pts: way.map((p, i) => ({ x: p.x, z: p.z, tx: p.tx, tz: p.tz, s: i * r.len / (n - 1) })), top: C.top, low: C.low, n: C.n, L: C.locks[1], s0: at(C.locks[0]), drop: (C.top - C.low) / C.n, cross: [], gap: new Uint8Array(M), lifts: [], boats: [] };
  CANAL.s1 = CANAL.s0 + CANAL.L * CANAL.n;
  let was = 0;
  for (let i = 0; i <= M; i++) {
    const s = S[i % M], d = canalD(s.x, s.z), p = canalPos(canalS), k = Math.sign((s.x - p.x) * -p.tz + (s.z - p.z) * p.tx);
    if (was && k !== was && d < 20) {
      const y = canalLevel(canalS);
      CANAL.cross.push({ i: i % M, s: canalS, y, kind: S[i % M].y < y - 3 ? "under" : C.open.includes(CANAL.cross.length) ? "lift" : "over" });
    }
    was = k;
  }
  for (const c of CANAL.cross) if (c.kind === "lift") {
    const m = Math.ceil((CANAL_NARROW + 1.4) / step); c.i0 = c.i - m; c.i1 = c.i + m; c.a = c.i0 - Math.round(8 / step); c.b = c.i1 + Math.round(8 / step);
    for (let i = c.i0; i <= c.i1; i++) CANAL.gap[i] = 1;
    c.far = c.i * step > 600; CANAL.lifts.push(c);
  }
}
// the distance to its middle; canalS is then the place along it. (It always runs eastward, so x tells where to look.)
function canalD(x, z) {
  const P = CANAL.pts; let lo = 0, hi = P.length - 1;
  while (lo < hi) { const m = (lo + hi) >> 1; if (P[m].x > x) lo = m + 1; else hi = m; }
  let b = 1e18, n = lo;
  for (let i = Math.max(0, lo - 9), e = Math.min(P.length - 1, lo + 9); i <= e; i++) { const d = (P[i].x - x) ** 2 + (P[i].z - z) ** 2; if (d < b) { b = d; n = i; } }
  const p = P[n], along = (x - p.x) * p.tx + (z - p.z) * p.tz; canalS = p.s + Math.max(-4, Math.min(4, along));
  return Math.abs((x - p.x) * p.tz - (z - p.z) * p.tx) + Math.max(0, Math.abs(along) - 4);
}
function canalPos(s) {
  const P = CANAL.pts, f = Math.max(0, Math.min(P.length - 1.001, s / CANAL.step)), i = Math.floor(f), p = P[i], q = P[i + 1], k = f - i;
  return { x: p.x + (q.x - p.x) * k, z: p.z + (q.z - p.z) * k, tx: p.tx + (q.tx - p.tx) * k, tz: p.tz + (q.tz - p.tz) * k };
}
const canalNear = (x, z, d) => !!CANAL && canalD(x, z) < d;
const inLocks = (s) => s > CANAL.s0 && s < CANAL.s1;
// the water at s (in a lock as it lies at rest), the bank beside it (an even slope along the locks) and half the water's width
function canalLevel(s) { return s <= CANAL.s0 ? CANAL.top : s >= CANAL.s1 ? CANAL.low : CANAL.top - CANAL.drop * Math.floor((s - CANAL.s0) / CANAL.L); }
function canalBank(s) { return CANAL.top + CANAL_BANK - CANAL.drop * Math.max(0, Math.min(CANAL.n, (s - CANAL.s0) / CANAL.L - 0.5)); }
function canalHalf(s) {
  const out = Math.max(CANAL.s0 - s, s - CANAL.s1); let w = LOCK_W + (CANAL_W - LOCK_W) * smooth01((out - 3) / 16);
  for (const c of CANAL.cross) w = Math.min(w, CANAL_NARROW + (CANAL_W - CANAL_NARROW) * smooth01((Math.abs(s - c.s) - (c.kind === "under" ? 32 : 12)) / 14));
  return w;
}
const aquaOut = (s) => CANAL.cross.reduce((m, c) => (c.kind === "under" ? Math.min(m, Math.abs(s - c.s)) : m), 1e9);

// the land along it: level banks, which run out into a slope or a dyke; none under the aqueduct. d: the distance to the road, near
// sample i. (mesh: the land's coarse mesh lies lower near the water, under the sheets that placeCanal() lays.)
function canalLand(x, z, h, mesh, d, i) {
  const dc = canalD(x, z); if (dc > 150) return h;
  const s = canalS, k = smooth01((aquaOut(s) - AQUA) / 7); if (k <= 0) return h;
  const w = canalHalf(s), b = canalBank(s), g = Math.max(0, dc - w - 9) * 0.5 + Math.max(0, dc - 70) ** 2 * 0.02;
  let v = Math.max(b - g, Math.min(b + g, h));
  if (!bridgeK[i]) v = h + (v - h) * smooth01((d - W / 2 - 3.5) / 9); // beside the road its own height
  if (mesh) v -= dc < w + 2.5 ? 4.5 : 0.9 * (1 - smooth01((dc - w - 13) / 5));
  else if (dc < w + 0.3) v += (canalLevel(s) - 2.8 - v) * (1 - smooth01((dc - w + 0.5) / 0.8));
  return h + (v - h) * k;
}
// its water at a point, or null (up in the aqueduct no car can get)
function canalWater(x, z) {
  const d = canalD(x, z), s = canalS;
  return d < canalHalf(s) - 0.2 && aquaOut(s) > AQUA + 4 ? canalLevel(s) : null;
}

// ---------- by the clock ----------
function canalTime() { return raceSec() ?? (Date.now() / 1000) % 86400; }
// Whether the lifting bridges stay down: in the menu they open for the boats, but nobody waits for a boat in a race, also in
// one you watch and in a film. The boats then keep to one side of each bridge.
const canalShut = () => raceSec() != null || mode === "watch" || mode === "intro";
// where a boat is: up and down its water, turning round at both ends
function boatAt(b, sec, shut) {
  const from = shut ? b.way[0] : b.from, to = shut ? b.way[1] : b.to, run = (to - from) / BOAT_MS, P = 2 * (run + BOAT_TURN), p = (((sec + b.ph * P) % P) + P) % P;
  if (p < run) return { s: from + p * BOAT_MS, dir: 1, turn: 0 };
  if (p < run + BOAT_TURN) return { s: to, dir: 1, turn: (p - run) / BOAT_TURN };
  if (p < 2 * run + BOAT_TURN) return { s: to - (p - run - BOAT_TURN) * BOAT_MS, dir: -1, turn: 0 };
  return { s: from, dir: -1, turn: (p - 2 * run - BOAT_TURN) / BOAT_TURN };
}
// a lifting bridge at the clock: its lamps blink (warn), its booms are down (boom), how far its leaf stands up (up, 0 … 1).
// In a race one far enough past the start stands open on the grid and comes down before the first car can be there.
function liftAt(c, sec, shut) {
  let warn = false, boom = 0, up = 0;
  if (shut) return c.far && raceSec() != null && sec < LIFT_DOWN ? { warn: true, boom: Math.min(1, (LIFT_DOWN - sec) / 2), up: 1 - smooth01((sec - 2) / 7) } : { warn, boom, up };
  for (const b of CANAL.boats) {
    if (c.s < b.from || c.s > b.to) continue;
    const q = boatAt(b, sec); if (q.turn) continue;
    const ds = (c.s - q.s) * q.dir, pre = ds - b.half, post = -ds - b.half;
    if (pre > 62 || post > 29) continue;
    warn = true; boom = Math.max(boom, Math.min(1, Math.max(0, (50 - pre) / 6), Math.max(0, (29 - post) / 4)));
    up = Math.max(up, Math.min(smooth01((34 - pre) / 16), 1 - smooth01((post - 9) / 15)));
  }
  return { warn, boom, up };
}
// everything that moves on the canal, at sec; only to look at
function stepCanal(sec) {
  if (!CANAL.set || sec === CANAL.now) return;
  CANAL.now = sec; const shut = canalShut();
  for (const c of CANAL.lifts) {
    const q = liftAt(c, sec, shut);
    c.leaf.rotation.x = 1.28 * q.up;
    for (const a of c.arms) a.rotation.z = a.userData.way * 1.4 * (1 - q.boom);
    c.lamp.color.setHex(q.warn ? (SETTINGS.calm || sec % 1 < 0.5 ? 0xff2a18 : 0x5a120c) : 0x2c3a2e);
  }
  const put = (g, s, side, y, turn, now) => { const p = canalPos(s); g.position.set(p.x + p.tz * side, y + 0.05 * Math.sin(now * 1.2 + s), p.z - p.tx * side); g.rotation.y = g.userData.flag.yaw = Math.atan2(p.tx, p.tz) + turn; };
  for (const b of CANAL.boats) { const q = boatAt(b, sec, shut), a = q.turn * Math.PI + (q.dir < 0 ? Math.PI : 0); put(b.g, q.s, -2.2 * Math.cos(a), canalLevel(q.s), a, sec); b.at = q.s; }
  // the boat in the staircase: up lock by lock, a turn in the basin above, and down again the same way
  const { n, L, s0, s1, low, drop } = CANAL, U = LOCK_STAGE * (n + 1), p = ((sec % (2 * U)) + 2 * U) % (2 * U), up = p < U, tt = up ? p : 2 * U - p, k = Math.floor(tt / LOCK_STAGE) + 1, f = tt % LOCK_STAGE;
  const mid = (j) => (j === 0 ? s1 + 15 : j > n ? s0 - 18 : s1 - L * (j - 0.5)), lev = (j) => low + drop * Math.min(n, j);
  let s, y, turn = 0;
  CANAL.rooms.forEach((r, j) => (r.position.y = lev(j + 1)));
  if (k <= n) {
    const now = f < 3 ? lev(k) - drop * f / 3 : f < 7 ? lev(k - 1) : lev(k - 1) + drop * (f - 7) / 5;
    CANAL.rooms[k - 1].position.y = now;
    s = mid(k - 1) + (mid(k) - mid(k - 1)) * smooth01((f - 3) / 4); y = f < 7 ? lev(k - 1) : now;
    if (k === 1) turn = -Math.PI / 2 * (1 - smooth01(f / 3));
  } else { s = mid(n) + (mid(n + 1) - mid(n)) * smooth01(f / 4); y = lev(n); turn = Math.PI / 2 * smooth01((f - 4) / 8); }
  put(CANAL.climber, s, 0, y, Math.PI + (up ? turn : Math.PI - turn), sec);
  CANAL.climb = { s, y, k };
  CANAL.gates.forEach(([a, b], j) => { // gate j lets it into lock j + 1 (the last one: into the basin above)
    const o = j + 1 !== k ? 0 : k <= n ? Math.min(smooth01((f - 2.7) / 1), 1 - smooth01((f - 6.2) / 0.9)) : 1 - smooth01((f - 3.6) / 1);
    a.rotation.y = 0.36 + 1.1 * o; b.rotation.y = -0.36 - 1.1 * o;
  });
}

// ---------- building it ----------
// the boats: a white passenger steamer, sailing yachts with their sails down, and motor cruisers; forward is +z, the water at y 0
function canalBoat(kind, col) {
  const g = new THREE.Group(), white = mat(0xf4f3ee, { roughness: 0.4 }), wood = mat(0x9a6b3e, { tex: "wood" }), glass = mat(0x2a3a44, { roughness: 0.15, shine: true }), hullM = mat(col, { roughness: 0.4, side: THREE.DoubleSide }), brass = mat(0xc99a3e, { roughness: 0.4 }), dark = mat(0x2c2f34);
  const b = (w, h, l, x, y, z, m) => { const o = new THREE.Mesh(roundBox(w, h, l, Math.min(0.08, h / 3)), m); o.position.set(x, y, z); g.add(o); return o; };
  const rod = (r, h, x, y, z, m, rx = 0) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 8), m); o.position.set(x, y, z); o.rotation.x = rx; g.add(o); return o; };
  const hull = (w, h, l) => { const o = new THREE.Mesh(hullGeo(w, h, l), hullM); o.position.y = h * 0.35; g.add(o); };
  const aboard = [], crew = (x, y, z, c) => aboard.push([limb(0.15, 0.19, 0.95, x, y + 0.45, z), c], [ball(0.12, 0.14, 0.12, x, y + 1.08, z, 8), 0xe3b18e]);
  if (kind === "steamer") {
    hull(5, 2.1, 25); b(4.1, 0.12, 21, 0, 1.75, -0.6, wood);
    b(3.5, 1.9, 15.5, 0, 2.7, -1.4, white); b(3.56, 0.7, 14.6, 0, 2.95, -1.4, glass); b(4.3, 0.14, 18, 0, 3.72, -1, white);
    b(2.7, 1.8, 6.5, 0, 4.65, 0.6, white); b(2.76, 0.7, 5.8, 0, 4.9, 0.6, glass); b(3.2, 0.12, 8, 0, 5.6, 0.4, white);
    const f = rod(0.5, 2.4, 0, 6.3, -2.4, mat(0xe9b53a)); f.scale.z = 1.3; rod(0.53, 0.5, 0, 7.3, -2.4, dark).scale.z = 1.3;
    for (const x of [-2.05, 2.05]) { b(0.06, 0.06, 17.6, x, 4.6, -1, white); for (let z = -9.6; z < 8; z += 2.2) b(0.05, 0.9, 0.05, x, 4.2, z, white); }
    rod(0.07, 5, 0, 5.4, 7.6, wood); rod(0.05, 2, 0, 3, -12, wood, -0.4);
    for (let q = 0; q < 9; q++) crew((q % 2 ? 1 : -1) * 1.6, 3.8, -9 + q * 0.65 + (q > 4 ? 9.5 : 0), [0xc0392b, 0x2f6db0, 0xe9c33c, 0xf2f2ee, 0x3f8f58][q % 5]);
    addFlag(g, 0, 3.9, -12.4, 1.5, 0.95, 0);
  } else if (kind === "yacht") {
    hull(3, 1.3, 10); b(2.3, 0.08, 7.6, 0, 1.05, -0.4, wood); b(1.8, 0.65, 3.6, 0, 1.4, 0.6, white); b(1.84, 0.22, 3, 0, 1.45, 0.6, glass);
    rod(0.075, 12, 0, 7.3, 1.5, white); rod(0.06, 4.4, 0, 2.6, -0.8, white, Math.PI / 2); const sail = rod(0.19, 4, 0, 2.8, -0.8, mat(0x2c4f86), Math.PI / 2); sail.scale.z = 1.2;
    for (const [z0, z1] of [[1.5, 4.7], [1.5, -4.2]]) { const l = Math.hypot(z1 - z0, 11.7), o = rod(0.018, l, 0, 7.1, (z0 + z1) / 2, dark); o.rotation.x = Math.atan2(z0 - z1, 11.7); }
    crew(0.5, 1.1, -2.9, 0xc0392b); crew(-0.5, 1.1, -2.2, 0x2f6db0); addFlag(g, 0, 2.2, -4.5, 0.9, 0.55, 0);
  } else {
    hull(2.9, 1.3, 8.4); b(2.2, 0.08, 6.2, 0, 1.05, -0.5, wood); b(1.9, 1.15, 3.2, 0, 1.65, 0.5, white); b(1.94, 0.45, 2.8, 0, 1.85, 0.5, glass); b(2.1, 0.1, 3.8, 0, 2.27, 0.3, wood); rod(0.03, 1.1, 0, 2.8, 1.2, brass);
    crew(0.4, 1.1, -2, 0xe9c33c); crew(-0.5, 1.1, -2.7, 0x3f8f58); addFlag(g, 0, 1.9, -3.8, 0.8, 0.5, 0);
  }
  g.add(new THREE.Mesh(mergeGeo(aboard), mat(0xffffff, { vertexColors: true })));
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  fuse(g); g.name = "canalBoat"; g.userData.flag = life.flags[life.flags.length - 1]; return g;
}

// the trees along the towpaths: two rows of old broad-leaved ones, with room at the crossings and open to the locks
function canalTrees({ keep, crowdAt }) {
  const r = ownRnd(T.seed + 71), list = [];
  // no trees between the locks and the road, so you see them all the way up (but for a crowd's pen)
  for (let s = CANAL.s0 - 30; s < CANAL.s1 + 30; s += 11) for (const k of [-1, 1]) for (const d of [15, 24]) { const p = canalPos(s), x = p.x + p.tz * d * k, z = p.z - p.tx * d * k; const i = nearest(x, z, 0, M / 2), side = (x - S[i].x) * S[i].nx + (z - S[i].z) * S[i].nz > 0 ? 1 : -1; if (roadDist(x, z) < 34 && roadDist(x, z) > W / 2 + 6 && !(d > 20 && [-4, 0, 4].some((q) => crowdAt((i + q + M) % M, side)))) keep.push({ x, z, r: 7 }); }
  for (let s = 30; s < CANAL.len; s += 15) for (const k of [-1, 1]) {
    if (s > CANAL.s0 - 45 && s < CANAL.s1 + 45) continue;
    const p = canalPos(s + r() * 3), o = (canalHalf(s) + 7.5) * k, x = p.x + p.tz * o, z = p.z - p.tx * o;
    if (CANAL.cross.some((c) => Math.abs(c.s - s) < 48) || roadDist(x, z) < W / 2 + 9 || canalSea(x, z) > -30 || r() < 0.1) continue;
    list.push([x, z, "beech", 0.85 + r() * 0.35, r() * 6]); keep.push({ x, z, r: 3 });
  }
  return list;
}
let canalSea = () => -1e9; // metres out into the lake

function* placeCanal({ keep, sm, step, landCol, offshore, wet }, add) {
  const { pts: P, L, s0, s1, n, drop, top, low } = CANAL, r = ownRnd(T.seed + 73); canalSea = offshore;
  const stone = mat(0xb5aea2, { tex: "rock", tm: 2.6, round: true }), coping = mat(0xcfc9bc, { tex: "rock", tm: 3, tn: 0.4, round: true }), white = mat(0xf4f3ee, { roughness: 0.5 }), dark = mat(0x33383a, { tex: "wood" });
  const sheet = (rows, m, name, shadow = true) => { // rows: lists of [x, y, z, colour] of the same length; null breaks it
    const pos = [], col = [], idx = [], c = new THREE.Color(); let run = 0;
    for (const R of rows) {
      if (!R) { run = 0; continue; }
      const q = R.length; for (const [x, y, z, k] of R) { pos.push(x, y, z); c.set(k); col.push(c.r, c.g, c.b); }
      if (run++) { const B = pos.length / 3 - q, A = B - q; for (let j = 0; j < q - 1; j++) idx.push(A + j, B + j, A + j + 1, A + j + 1, B + j, B + j + 1); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
    const nn = g.attributes.normal; let up = 0; for (let i = 0; i < nn.count; i++) up += nn.getY(i);
    if (up < 0) { for (let i = 0; i < idx.length; i += 3) { const q = idx[i]; idx[i] = idx[i + 1]; idx[i + 1] = q; } g.setIndex(idx); g.computeVertexNormals(); } // (its front is what you see from above)
    const o = add(new THREE.Mesh(g, m)); o.name = name; o.receiveShadow = shadow; return o;
  };
  // the banks: a wall of stones, its coping, the towpath, and grass out to where the land's own mesh takes over
  const gravelM = mat(0xffffff, { vertexColors: true, tex: "gravel", side: THREE.DoubleSide }), wallM = mat(0xffffff, { vertexColors: true, tex: "rock", tm: 2, side: THREE.DoubleSide, round: true });
  const grassM = mat(0xffffff, { vertexColors: true, tex: "grass", side: THREE.DoubleSide, def: ["LK_GROUND"], look: { uRockT: { value: surface("rock") }, uRock: { value: new THREE.Color(0x7f7a70) } } }), c = new THREE.Color();
  for (const k of [-1, 1]) {
    const wall = [], path = [], grass = [];
    for (const p of P) {
      const w = canalHalf(p.s), at = (d) => [p.x + p.tz * d * k, p.z - p.tx * d * k], [ex, ez] = at(w + 4);
      if (aquaOut(p.s) < AQUA + 0.5 || offshore(ex, ez) > -4) { wall.push(null); path.push(null); grass.push(null); continue; }
      const lock = p.s > s0 - 3 && p.s < s1 + 3, f = lock ? w + 2.2 : w, b = canalBank(p.s);
      const on = (d, up, col) => { const [x, z] = at(d), rd = roadDist(x, z); return [x, groundY(x, z) + (rd < W / 2 + 4.5 ? -0.25 : up), z, col]; };
      const stripe = (d, y, col) => { const [x, z] = at(d); return [x, roadDist(x, z) < W / 2 + 4 ? Math.min(y, S[nearest(x, z, 0, M / 2)].y - 0.3) : y, z, col]; };
      wall.push(lock ? null : [stripe(w, canalLevel(p.s) - 2.5, 0x8d877b), stripe(w, b + 0.06, 0xb5aea2), stripe(w + 0.9, b + 0.08, 0xd2ccbf), stripe(w + 0.95, b - 0.15, 0xb5aea2)]);
      path.push([on(f + 0.9, 0.05, 0xb9a98c), on(f + 2.4, 0.07, 0xcdbd9e), on(f + 3.9, 0.05, 0xb9a98c)]);
      grass.push([3.8, 6, 9, 13, 18, 23, 25].map((d, j) => { const e = Math.sin(p.x * 0.05 + d) * 0.02; c.copy(landCol).offsetHSL(0, 0, e); return on(f + d, j === 6 ? -0.9 : 0.05, c.getHex()); }));
    }
    sheet(wall, wallM, "canalWall"); sheet(path, gravelM, "towpath"); sheet(grass, grassM, "canalGrass"); yield;
  }
  // the water of the two pools, the upper one also through the aqueduct
  const water = waterMat(new THREE.Color(0x3d6b72).multiplyScalar(0.8)), strip = (a, b, y) => sheet(P.filter((p) => p.s >= a && p.s <= b).concat([{ ...canalPos(b), s: b }]).map((p) => { const w = canalHalf(p.s) + 0.15; return offshore(p.x, p.z) > 50 ? null : [[p.x + p.tz * w, y, p.z - p.tx * w, 0xffffff], [p.x - p.tz * w, y, p.z + p.tx * w, 0xffffff]]; }), water, "canalWater");
  strip(0, s0, top); strip(s1, CANAL.len, low + 0.04);

  // the staircase: walls that step down with the locks, water in each, and mitre gates with long white beams
  const box = new THREE.BoxGeometry(1, 1, 1), rot = (s) => { const p = canalPos(s); return Math.atan2(p.tx, p.tz); };
  const block = (w, h, l, s, side, y, m, name, along = 0) => { const p = canalPos(s), o = new THREE.Mesh(box, m); o.scale.set(w, h, l); o.position.set(p.x + p.tz * side + p.tx * along, y, p.z - p.tx * side + p.tz * along); o.rotation.y = rot(s); o.castShadow = o.receiveShadow = true; if (name) o.name = name; add(o); return o; };
  CANAL.rooms = []; CANAL.gates = [];
  for (let j = 1; j <= n; j++) { // lock j from below
    const s = s1 - L * (j - 0.5), y = low + drop * j, foot = y - drop - 3, head = y + CANAL_BANK + 0.12;
    for (const k of [-1, 1]) { block(2.3, head - foot, L + 0.02, s, k * (LOCK_W + 1.15), (head + foot) / 2, stone, "lockWall"); block(2.5, 0.28, L + 0.02, s, k * (LOCK_W + 1.15), head + 0.14, coping); }
    const q = new THREE.Mesh(new THREE.PlaneGeometry(LOCK_W * 2 + 0.1, L), water), p = canalPos(s); q.rotation.order = "YXZ"; q.rotation.set(-Math.PI / 2, rot(s), 0); q.position.set(p.x, y, p.z); q.receiveShadow = true; q.name = "lockWater"; add(q); CANAL.rooms.push(q);
  }
  for (let j = 1; j <= n + 1; j++) { // the gate into lock j; the last one opens to the basin above
    const s = s1 - L * (j - 1), hi = low + drop * Math.min(n, j), lo = low + drop * (j - 1) - 2, p = canalPos(s), pair = [];
    if (j <= n) block(LOCK_W * 2, lo - (lo - 1.4) + 0.6, 1.2, s, 0, lo - 0.6, stone, "lockSill");
    for (const k of [-1, 1]) {
      const g = new THREE.Group(), b = (w, h, l, x, y, z, m) => { const o = new THREE.Mesh(box, m); o.scale.set(w, h, l); o.position.set(x, y, z); o.castShadow = true; g.add(o); }, H = hi + 0.5 - lo;
      b(LOCK_W + 0.35, H, 0.3, -k * (LOCK_W / 2 + 0.1), lo + H / 2, 0, dark); b(LOCK_W + 0.3, 0.14, 0.62, -k * (LOCK_W / 2 + 0.1), hi + 0.56, 0, mat(0x9c8a70, { tex: "boards" })); b(LOCK_W * 2 + 1.2, 0.34, 0.36, k * 0.9, hi + 1.5, 0, white); b(0.3, 1.1, 0.3, 0, hi + 0.95, 0, white); b(0.06, 0.06, 0.06, -k * LOCK_W, hi + 1.4, 0, white);
      const h = new THREE.Group(); h.add(g); h.position.set(p.x + p.tz * k * LOCK_W, 0, p.z - p.tx * k * LOCK_W); h.rotation.y = rot(s); h.name = "lockGate"; add(h); pair.push(g);
    }
    CANAL.gates.push([pair[1], pair[0]]);
  }
  // the keeper's yellow house beside the staircase, on the side away from the road, and flowers and benches by the locks
  yield;
  {
    const p = canalPos((s0 + s1) / 2), away = roadDist(p.x + p.tz * 26, p.z - p.tx * 26) > roadDist(p.x - p.tz * 26, p.z + p.tx * 26) ? 1 : -1, g = new THREE.Group(), yellow = mat(0xe9c46a, { tex: "boards" }), roof = mat(0x8e4632, { tex: "tiles" });
    const b = (w, h, l, x, y, z, m, rz = 0) => { const o = new THREE.Mesh(box, m); o.scale.set(w, h, l); o.position.set(x, y, z); o.rotation.z = rz; g.add(o); };
    b(8.4, 1.4, 14.4, 0, 0, 0, stone); b(8, 5.4, 14, 0, 3.3, 0, yellow); for (const k of [-1, 1]) { b(5.6, 0.25, 15, k * 2.25, 7.3, 0, roof, -k * 0.62); for (const z of [-5.2, -2.6, 2.6, 5.2]) for (const y of [2, 4.6]) { b(0.1, 1.5, 1.1, k * 4.02, y, z, white); b(0.12, 1.25, 0.85, k * 4.03, y, z, mat(0x35505e, { roughness: 0.2, shine: true })); } b(0.12, 2.3, 1.2, k * 4.03, 1.8, 0, mat(0x2f6b57)); for (const z of [-7, 7]) b(0.3, 5.4, 0.3, k * 3.95, 3.3, z, white); }
    const sh = new THREE.Shape(); sh.moveTo(-4, 0); sh.lineTo(4, 0); sh.lineTo(0, 2.85); sh.lineTo(-4, 0); const gg = new THREE.ExtrudeGeometry(sh, { depth: 13.9, bevelEnabled: false }); gg.translate(0, 0, -6.95); const gm = new THREE.Mesh(gg, yellow); gm.position.y = 5.95; g.add(gm); b(0.9, 2, 0.9, 0, 9, 2.6, mat(0x9b5a45, { tex: "rock" }));
    g.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
    const x = p.x + p.tz * 24 * away, z = p.z - p.tx * 24 * away, a = rot((s0 + s1) / 2); g.position.set(x, groundY(x, z), z); g.rotation.y = a; g.name = "lockHouse"; fuse(g); add(g);
    obstacles.push({ x, z, r: 8.2, kind: "house", hx: 4.2, hz: 7.2, rot: a }); keep.push({ x, z, r: 13 });
  }

  // the aqueduct: a trough of concrete on two rows of piers, between the ends of the banks
  for (const x of CANAL.cross) if (x.kind === "under") {
    const conc = mat(0xb9b4a9, { tex: "asphalt", tm: 3, round: true }), w = CANAL_NARROW, road = S[x.i].y, len = AQUA * 2 + 5;
    block(w * 2 + 1.6, 0.5, len, x.s, 0, top - 1.75, conc, "aqueduct");
    for (const k of [-1, 1]) {
      block(0.7, 2.9, len, x.s, k * (w + 0.45), top - 0.55, conc, "aqueductSide"); block(1.1, 0.25, len, x.s, k * (w + 0.45), top + 1, coping);
      for (const up of [1.65, 2.15]) block(0.08, 0.08, len, x.s, k * (w + 0.7), top + up, white);
      for (let a = -len / 2 + 1; a < len / 2; a += 3) block(0.09, 1.1, 0.09, x.s, k * (w + 0.7), top + 1.6, white, "", a);
      const e = W / 2 + 5.2; // the piers beside the road, and the bank's end walls
      for (const o of [-1, 1]) {
        const p = canalPos(x.s), px = p.x + p.tz * o * 3.6 + p.tx * k * e, pz = p.z - p.tx * o * 3.6 + p.tz * k * e, y = groundY(px, pz) - 1;
        block(1.5, top - 2 - y, 1.2, x.s, o * 3.6, (top - 2 + y) / 2, conc, "aqueductPier", k * e); obstacles.push({ x: px, z: pz, r: 1, kind: "house", hx: 0.75, hz: 0.6, rot: rot(x.s) });
      }
      const p = canalPos(x.s), a = k * (AQUA + 2), y = road - 2; block(w * 2 + 13, top + CANAL_BANK - y, 1.6, x.s, 0, (top + CANAL_BANK + y) / 2 - 0.05, stone, "aqueductEnd", a);
      obstacles.push({ x: p.x + p.tx * a, z: p.z + p.tz * a, r: w + 7, kind: "wall", hx: w + 6.5, hz: 0.8, rot: rot(x.s) });
    }
    for (const a of [-20, 0, 20]) { const p = canalPos(x.s + a); keep.push({ x: p.x, z: p.z, r: 16 }); }
  }
  yield;

  // the lifting bridges: a deck of planks that swings up round its far end, booms and red lamps on both sides, a keeper's cabin
  for (const x of CANAL.lifts) {
    const a = S[x.i0], b = S[x.i1], len = Math.hypot(b.x - a.x, b.z - a.z), h = Math.atan2(a.tx, a.tz), leaf = new THREE.Group(), plank = mat(0xa9865c, { tex: "boards", tm: 1.6 }), steel = mat(0xf0efe9, { roughness: 0.5 });
    const put = (g, w, hh, l, px, py, pz, m) => { const o = new THREE.Mesh(box, m); o.scale.set(w, hh, l); o.position.set(px, py, pz); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
    put(leaf, W + 7.4, 0.24, len, 0, ROAD_UP - 0.12, -len / 2, plank); for (const q of [-4.6, -1.6, 1.6, 4.6]) put(leaf, 0.4, 0.8, len - 0.4, q, -0.5, -len / 2, dark);
    for (const k of [-1, 1]) { put(leaf, 0.35, 0.9, len, k * (W / 2 + 3.6), 0.3, -len / 2, steel); put(leaf, 0.12, 0.12, len, k * (W / 2 + 3.6), 1.25, -len / 2, steel); for (let q = 0.4; q < len; q += 1.8) put(leaf, 0.1, 0.6, 0.1, k * (W / 2 + 3.6), 0.95, -q, steel); put(leaf, 0.14, 0.03, len, k * (W / 2 - 0.5), ROAD_UP + 0.012, -len / 2, steel); }
    fuse(leaf); leaf.position.set(b.x, b.y, b.z); leaf.rotation.order = "YXZ"; leaf.rotation.y = h; leaf.name = "liftBridge"; add(leaf); x.leaf = leaf;
    // the stone ends it lies on, and railings along it that a car cannot pass
    for (const [s, o] of [[a, -1], [b, 1]]) { const m = new THREE.Mesh(box, stone); m.scale.set(W + 9, 4, 1.4); m.position.set(s.x + s.tx * o * 0.75, s.y - 2.1, s.z + s.tz * o * 0.75); m.rotation.y = h; m.receiveShadow = true; m.name = "bridgeEnd"; add(m); }
    for (const k of [-1, 1]) {
      const m = S[x.i], o = (W / 2 + 3.6) * k; obstacles.push({ x: m.x + m.nx * o, z: m.z + m.nz * o, r: len / 2 + 5, kind: "post", hx: 0.25, hz: len / 2 + 4, rot: h });
      for (const e of [a, b]) { const u = e === a ? -1 : 1, g = new THREE.Group(); for (const q of [0.2, 2, 3.8]) put(g, 0.16, 1.3, 0.16, 0, 0.6, q * u, steel); put(g, 0.12, 0.12, 4, 0, 1.2, 2 * u, steel); put(g, 0.1, 0.1, 4, 0, 0.7, 2 * u, steel); g.position.set(e.x + e.nx * o, e.y, e.z + e.nz * o); g.rotation.y = h; add(g); }
    }
    // the booms: two arms from the sides, striped red and white, a lamp on each post
    x.lamp = new THREE.MeshBasicMaterial({ color: 0x2c3a2e }); x.arms = [];
    const red = mat(0xd0281e), half = W / 2 + 2.6, arm = mergeGeo(Array.from({ length: 8 }, (_, q) => [new THREE.BoxGeometry(half / 8, 0.2, 0.1).translate(-half / 8 * (q + 0.5), 0, 0), q % 2 ? 0xf6f4ee : 0xd0281e]));
    for (const i of [x.a, x.b]) {
      const s = S[i], rt = Math.atan2(s.tx, s.tz), face = i === x.a ? -1 : 1;
      for (const k of [-1, 1]) {
        const g = new THREE.Group(); put(g, 0.36, 1.5, 0.36, 0, 0.7, 0, steel); put(g, 0.1, 2.2, 0.1, 0, 2.4, 0, steel); put(g, 0.9, 0.5, 0.1, 0, 3.3, 0, dark); put(g, 0.24, 0.24, 0.24, 0, 1.6, 0, red);
        for (const q of [-0.24, 0.24]) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 8), x.lamp); l.position.set(q, 3.3, face * 0.09); g.add(l); }
        const m = new THREE.Mesh(arm, mat(0xffffff, { vertexColors: true })); m.position.set(0, 1.1, 0); m.castShadow = true; m.userData.way = -k; if (k < 0) m.scale.x = -1; g.add(m); x.arms.push(m);
        const o = half * k; g.position.set(s.x + s.nx * -o, s.y, s.z + s.nz * -o); g.rotation.y = rt; g.name = "bridgeBoom"; add(g); // (the group's own +x is the road's left)
        obstacles.push({ x: g.position.x, z: g.position.z, r: 0.25, kind: "post" });
      }
    }
    const s = S[x.a], o = W / 2 + 7.2, cx = s.x + s.nx * o, cz = s.z + s.nz * o, g = new THREE.Group(), y0 = groundY(cx, cz);
    put(g, 3.4, 2.6, 3.4, 0, 1.4, 0, mat(0xe9c46a, { tex: "boards" })); put(g, 3.46, 0.9, 2.4, 0, 1.8, 0, mat(0x35505e, { roughness: 0.2, shine: true })); put(g, 2.4, 0.9, 3.46, 0, 1.8, 0, mat(0x35505e, { roughness: 0.2, shine: true })); put(g, 4.2, 0.25, 4.2, 0, 2.85, 0, mat(0x8e4632, { tex: "tiles" }));
    g.position.set(cx, y0, cz); g.rotation.y = h; g.name = "bridgeCabin"; fuse(g); add(g); obstacles.push({ x: cx, z: cz, r: 2.4, kind: "house", hx: 1.7, hz: 1.7, rot: h }); keep.push({ x: cx, z: cz, r: 5 });
  }
  if (CANAL.cross.some((x) => x.kind === "over")) bridges(Uint8Array.from(wet, (v, i) => (v && !CANAL.gap[i] ? 1 : 0)), true, groundY);
  yield;

  // the boats: up and down each pool, never through the locks; one small one climbs the staircase
  const over = CANAL.cross.find((x) => x.kind === "over"), fleet = (from, to, ways, kinds) => kinds.forEach(([kind, col], q) => { const g = canalBoat(kind, col); add(g); CANAL.boats.push({ g, from, to, ph: (q + 0.35 * r()) / kinds.length, way: ways[q % ways.length], half: kind === "steamer" ? 12.5 : kind === "yacht" ? 5 : 4.2, kind }); });
  const D = CANAL.lifts[CANAL.lifts.length - 1].s, A = CANAL.lifts[0].s, end = (over ? over.s : s0) - 42;
  fleet(70, end, [[D + 30, end], [D + 30, end], [70, D - 30]], [["steamer", 0xf4f3ee], ["yacht", 0x274a7a], ["cruiser", 0x8c3a2c], ["yacht", 0xf4f3ee]]);
  const mouth = P.findIndex((p) => offshore(p.x, p.z) > 0); // out onto the lake, till the fog has them
  const out = Math.min(CANAL.len - 30, P[mouth < 0 ? P.length - 1 : mouth].s + 520);
  fleet(s1 + 48, out, [[s1 + 48, A - 30], [A + 34, out]], [["yacht", 0xf4f3ee], ["steamer", 0xf4f3ee], ["cruiser", 0x2f6b57]]);
  CANAL.climber = canalBoat("cruiser", 0x274a7a); add(CANAL.climber);
  CANAL.set = true; CANAL.now = null; stepCanal(0);
}
// @license-end
