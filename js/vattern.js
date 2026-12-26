// @license magnet:?xt=urn:btih:1f739d935676111cfff4b4693e3816e664797050&dn=gpl-3.0.txt GPL-3.0
// Svenska Rallyt: a morning by the great lake Vättern (Gränna), called from buildWorld() in world.js: hot-air balloons that
// drift over the lake and stand in a meadow (balloons in LEVELS), the shell of a castle on the edge of the hill (hall),
// pear orchards (orchards), a town of candy canes (candy) and its harbour with a ferry to the long island (isle).
// Nothing here uses rnd() (ownRnd() from the seed), and no obstacle depends on a setting.

const BALLOON_H = 21, BALLOON_R = 8.6; // metres: how high the envelope of a balloon is, and its greatest radius
const BALLOON_REACH = 1150; // metres: how far past the road's ends a balloon drifts before it starts again on the other side (past the haze)
// the colours of an envelope at a gore g (0…23) and a height v (0 at the mouth, 1 at the top)
const BALLOON_LOOKS = [
  (g) => (g % 4 < 2 ? 0xd8262c : 0xfaf6ee),                              // the town's candy stripes
  (g, v) => (v > 0.42 && v < 0.62 ? 0xfecc02 : g % 6 === 0 ? 0xfecc02 : 0x0a62a8), // blue and yellow
  (g, v) => [0x7a3fa0, 0x2f6fc0, 0x2fa07a, 0xf2c230, 0xf08a2c, 0xd8343a][Math.min(5, Math.floor(v * 6))], // a rainbow
  (g, v) => ((g + Math.floor(v * 12)) % 6 < 3 ? 0xf08a2c : 0xffe3a0),    // a spiral
  (g, v) => ((Math.floor(g / 2) + Math.floor(v * 9)) % 2 ? 0x1f8a8a : 0xf4f1e4) // chequered
];
// an envelope: 24 gores that bulge a little between their tapes, its mouth at y = 0
function balloonGeo(look) {
  const N = 48, K = 22, g = new THREE.LatheGeometry(Array.from({ length: K + 1 }, (_, k) => {
    const v = k / K, a = Math.PI * (0.06 + 0.94 * v ** 0.92); // round on top, drawn in to a cone below
    return new THREE.Vector2(k === K ? 0.01 : BALLOON_R * Math.sin(a) ** 0.86 * (v < 0.42 ? 0.6 + 0.4 * smooth01(v / 0.42) : 1), BALLOON_H * v);
  }), N);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const f = 1 + 0.03 * Math.abs(Math.sin(Math.atan2(p.getZ(i), p.getX(i)) * 12)); p.setX(i, p.getX(i) * f); p.setZ(i, p.getZ(i) * f); }
  g.computeVertexNormals();
  const q = g.toNonIndexed(), P = q.attributes.position, col = [], c = new THREE.Color();
  for (let i = 0; i < P.count; i += 3) { // a colour per face, so the seams are sharp
    const x = (P.getX(i) + P.getX(i + 1) + P.getX(i + 2)) / 3, y = (P.getY(i) + P.getY(i + 1) + P.getY(i + 2)) / 3, z = (P.getZ(i) + P.getZ(i + 1) + P.getZ(i + 2)) / 3;
    c.setHex(look(Math.floor((Math.atan2(z, x) / (Math.PI * 2) + 1) * 24) % 24, y / BALLOON_H)); for (let k = 0; k < 3; k++) col.push(c.r, c.g, c.b);
  }
  q.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  return q;
}
// what hangs under it: the wicker basket on its ropes with the burner and two people, the basket's floor at y = 0, the mouth at 4.6
const BALLOON_MOUTH = 4.6;
function basketGeo() {
  const box = (w, h, l, x, y, z) => { const g = new THREE.BoxGeometry(w, h, l); g.translate(x, y, z); return g; }, list = [[box(1.7, 1.1, 1.3, 0, 0.55, 0), 0x9a6b3c], [box(1.84, 0.14, 1.44, 0, 1.13, 0), 0x5a3a22], [box(1.84, 0.12, 1.44, 0, 0.06, 0), 0x5a3a22]];
  const rope = (a, b, th, c) => { const d = new V3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), l = d.length(), g = new THREE.CylinderGeometry(th, th, l, 5); g.applyMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new V3(0, 1, 0), d.normalize()))); g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); return [g, c]; };
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    list.push(rope([x * 0.8, 1.1, z * 0.6], [x * 0.5, 2.75, z * 0.4], 0.035, 0x3a3a3c), rope([x * 0.5, 2.75, z * 0.4], [x * 1.15, BALLOON_MOUTH + 0.1, z * 1.15], 0.02, 0x6a6258), rope([x * 0.5, 2.75, z * 0.4], [x * 1.62, BALLOON_MOUTH + 0.1, z * 0.1], 0.02, 0x6a6258));
  }
  for (const z of [-0.4, 0.4]) list.push([box(1.06, 0.07, 0.07, 0, 2.75, z), 0x8a8d92]);
  for (const x of [-0.22, 0.22]) { const c = new THREE.CylinderGeometry(0.17, 0.13, 0.42, 12); c.translate(x, 2.9, 0); list.push([c, 0xb8bcc2]); }
  for (const [x, z, c] of [[-0.42, 0.1, 0xb3261e], [0.4, -0.12, 0x1f4f8a]]) { list.push([ball(0.24, 0.42, 0.18, x, 1.3, z, 12), c], [ball(0.12, 0.15, 0.13, x, 1.86, z, 12), 0xe8bd98], [ball(0.13, 0.08, 0.14, x, 1.96, z - 0.02, 12), 0x5a4030]); }
  return mergeGeo(list);
}
// Balloons: { meadow: [lap fraction, side], sky: how many }. In the meadow three stand at their ropes and a fourth is still
// being filled; the others drift with the level's wind, high over the land and lower over the lake, placed by the time of day,
// so they hang in the same place for every player. lakeX(z): the lake's shore; E: 1 with the lake in the east, -1 in the west.
function placeBalloons({ meadow, sky: many }, { lakeX, seaY, bz, keep, step, E }, add) {
  const r = ownRnd(T.seed + 90), geos = BALLOON_LOOKS.map(balloonGeo), basket = basketGeo(), wicker = mat(0xffffff, { vertexColors: true, tex: "boards", tm: 0.6 });
  const cloth = geos.map(() => mat(0xffffff, { vertexColors: true, side: THREE.DoubleSide, roughness: 0.72, emissive: 0x3a2a18, emissiveIntensity: 0.5 }));
  const fireG = new THREE.ConeGeometry(0.3, 2.4, 9); fireG.translate(0, 1.2, 0);
  const fireM = new THREE.MeshBasicMaterial({ color: 0xffb648, transparent: true, opacity: 0.9 });
  const make = (n, name) => {
    const g = new THREE.Group(), env = new THREE.Mesh(geos[n % geos.length], cloth[n % geos.length]), b = new THREE.Mesh(basket, wicker), fire = new THREE.Mesh(fireG, fireM);
    env.position.y = BALLOON_MOUTH; fire.position.y = 3; g.add(env, b, fire); g.name = name; g.rotation.y = r() * 6.28; add(g);
    return { g, env, fire, ph: r() * 40 };
  };
  life.balloons = [];
  const s = S[Math.round(meadow[0] * M)], k = meadow[1], at = (a, o) => [s.x + s.tx * a + s.nx * o * k, s.z + s.tz * a + s.nz * o * k], D = W / 2;
  const cord = [];
  for (const [n, a, o] of [[0, -34, D + 27], [1, -4, D + 40], [3, 27, D + 28]]) {
    const [x, z] = at(a, o), y = groundY(x, z) + 0.15, b = make(n, "balloonField");
    b.g.position.set(x, y, z); b.x = x; b.y = y; b.z = z; b.tied = true; b.g.traverse((m) => { m.castShadow = m !== b.fire; }); life.balloons.push(b);
    obstacles.push({ x, z, r: 1.3, kind: "straw", hx: 0.95, hz: 0.8, rot: b.g.rotation.y }); keep.push({ x, z, r: 15 });
    for (let q = 0; q < 3; q++) { const e = q * 2.094 + 0.4, px = x + Math.cos(e) * 6, pz = z + Math.sin(e) * 6; cord.push([x, y + 2.7, z], [px, groundY(px, pz), pz]); }
  }
  const lg = new THREE.BufferGeometry(); lg.setAttribute("position", new THREE.Float32BufferAttribute(cord.flat(), 3)); add(new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: 0x5a5248 })));
  { // the fourth lies on its side in the grass, half full, its basket tipped over
    const [x, z] = at(62, D + 30), g = new THREE.Group(), env = new THREE.Mesh(geos[4], cloth[4]), b = new THREE.Mesh(basket, wicker);
    env.rotation.x = Math.PI / 2; env.position.set(0, 3.3, BALLOON_MOUTH); env.scale.set(0.8, 0.9, 0.42); b.rotation.x = Math.PI / 2; b.position.y = 0.7; g.add(env, b);
    g.position.set(x, groundY(x, z) + 0.15, z); g.rotation.y = Math.atan2(s.tx, s.tz); g.name = "balloonLying"; g.traverse((m) => { m.castShadow = true; }); add(g);
    const mx = x + s.tx * 12, mz = z + s.tz * 12; obstacles.push({ x: mx, z: mz, r: 13, kind: "straw", hx: 6, hz: 11, rot: g.rotation.y }); keep.push({ x: mx, z: mz, r: 17 });
  }
  for (const a of [-50, -25, 0, 25, 50, 75]) { const [x, z] = at(a, D + 9); keep.push({ x, z, r: 11 }); } // open to the road
  // the way of those in the air: a line along the wind through (x, 0), that starts again past the haze
  const a = (T.wind || [0, 0])[0] * Math.PI / 180, ms = Math.max(0.6, (T.wind || [0, 0])[1]), L = 2 * (bz + BALLOON_REACH);
  for (let n = 0; n < many; n++) {
    const over = r() < 0.72, b = make(Math.floor(r() * geos.length), "balloon"); // most of them over the lake, the lower ones too
    b.x = over ? lakeX(0) - E * (90 + r() * 330) : lakeX(0) + E * (100 + r() * 900);
    b.y = over ? seaY + 26 + r() * r() * 130 : seaY + 165 + r() * 60;
    b.u = (n + r() * 0.7) / many * L; Object.assign(b, { L, ms, dx: Math.sin(a), dz: -Math.cos(a) });
    life.balloons.push(b);
  }
  stepBalloons(Date.now() / 1000);
}
// the balloons drift with the wind, rise and sink a little, and light their burners now and then (now: the time of day)
function stepBalloons(now) {
  for (const b of life.balloons) {
    if (b.tied) { b.g.rotation.x = Math.sin(now * 0.5 + b.ph) * 0.012; b.g.rotation.z = Math.sin(now * 0.37 + b.ph) * 0.014; }
    else { const w = (b.u + now * b.ms) % b.L - b.L / 2; b.g.position.set(b.x + b.dx * w, b.y + 5 * Math.sin(now * 0.05 + b.ph), b.dz * w); }
    const q = (now + b.ph) % 9; b.fire.visible = q < 2.2; b.fire.scale.set(1, SETTINGS.calm ? 0.95 : 0.85 + 0.2 * Math.sin(now * 31), 1);
  }
}

// The hall (hall [x, z, turn]): the shell of a small castle on the edge of the hill, two rows of empty windows with the lake
// behind them and no roof; its walls are 38 by 15 metres.
function placeHall(keep, add) {
  const [x, z, turn] = T.hall, L = 38, B = 15, H = 11, D = 1.3, g = new THREE.Group(), r = ownRnd(T.seed + 91), c = Math.cos(turn), s = Math.sin(turn), list = [];
  let y = 1e9; for (const a of [-0.5, 0.5]) for (const b of [-0.5, 0.5]) y = Math.min(y, groundY(x + a * L * c + b * B * s, z + b * B * c - a * L * s));
  for (const [len, out, a] of [[L, B / 2, 0], [L, B / 2, Math.PI], [B, L / 2, Math.PI / 2], [B, L / 2, -Math.PI / 2]]) { const w = ruinWall(r, D, len, H, 2); w.translate(0, 0, out - D); w.rotateY(a); list.push(w); }
  { const w = ruinWall(r, D, B, H - 3, 2); w.rotateY(Math.PI / 2); w.translate(-5, 0, 0); list.push(w); } // the wall between its two rooms
  const m = new THREE.Mesh(mergeGeo(list), mat(0xb9ab92, { tex: "rock", tm: 3, tn: 1.5, round: true, side: THREE.DoubleSide })); m.castShadow = m.receiveShadow = true; g.add(m);
  g.position.set(x, y, z); g.rotation.y = turn; g.name = "hall"; add(g);
  obstacles.push({ x, z, r: Math.hypot(L, B) / 2, kind: "house", hx: L / 2, hz: B / 2, rot: turn });
  for (const a of [-13, 0, 13]) keep.push({ x: x + a * c, z: z - a * s, r: 15 });
}

// Pear orchards (orchards [[from, to, side], …], side 0 both): rows of low trees; returns them for plantTrees()
function placeOrchards({ clear, keep, step }) {
  const r = ownRnd(T.seed + 92), trees = [], n = Math.round(8 / step);
  for (const [a, b, side] of T.orchards) for (let i = Math.round(a * M); i <= Math.round(b * M); i += n) for (const k of [-1, 1]) {
    if (side && k !== side) continue;
    for (let q = 0; q < 7; q++) {
      const s = S[i], o = (W / 2 + 11 + q * 7) * k, x = s.x + s.nx * o, z = s.z + s.nz * o;
      if (roadDist(x, z) < W / 2 + 10 || !clear(x, z, 1)) continue;
      trees.push([x, z, "pear", 0.95 + r() * 0.3, r() * 6]); keep.push({ x, z, r: 3.6 });
    }
  }
  return trees;
}

// a candy cane, red and white in a spiral: h metres to the top of its bow, the rod th thick, the bow (radius q) to +x
function caneGeo(h, q, th) {
  const pts = [new V3(0, -0.5, 0), new V3(0, (h - q) * 0.5, 0)]; for (let k = 0; k <= 8; k++) { const a = Math.PI * (1 - k / 8); pts.push(new V3(q + Math.cos(a) * q, h - q + Math.sin(a) * q, 0)); } pts.push(new V3(2 * q, h - q * 1.7, 0));
  const N = 72, R = 12, g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), N, th, R, false), col = [], c = new THREE.Color(), way = Math.round(h / th / 7), idx = g.index;
  const q2 = g.toNonIndexed(); for (let i = 0; i < idx.count; i += 6) { const j = Math.floor(i / 6 / R), k = (i / 6) % R; c.setHex((((j / N * way + k / R) % 1) + 1) % 1 < 0.42 ? 0xd3202a : 0xfaf7f0); for (let e = 0; e < 6; e++) col.push(c.r, c.g, c.b); }
  q2.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  return q2;
}
// The town of candy canes (candy [[from, to], …]): a gate of two big canes at both ends of the street, little ones along it,
// strings of pennants over it and stalls with a striped awning where the canes are sold. Before the houses, which keep clear.
function placeCandy(list, { step, keep, free }, add) {
  const sm = (m) => Math.max(1, Math.round(m / step)), big = [], small = [], stalls = [], lines = [], shiny = mat(0xffffff, { vertexColors: true, roughness: 0.3 });
  const post = (x, z, r) => { obstacles.push({ x, z, r, kind: "post" }); keep.push({ x, z, r: r + 1 }); };
  for (const [a, b] of list) {
    const i0 = Math.round(a * M), i1 = Math.round(b * M);
    for (const i of [i0, i1]) for (const k of [-1, 1]) { const s = S[i], o = (W / 2 + 2.4) * k, x = s.x + s.nx * o, z = s.z + s.nz * o; big.push([x, groundY(x, z), z, Math.atan2(s.nz * k, -s.nx * k)]); post(x, z, 0.4); }
    for (let i = i0 + sm(20), n = 0; i < i1 - sm(12); i += sm(22), n++) for (const k of [-1, 1]) {
      const s = S[i], o = (W / 2 + 4.4) * k, x = s.x + s.nx * o, z = s.z + s.nz * o, rot = Math.atan2(s.nz * k, -s.nx * k);
      if (n % 3 === 1) { if (k > 0) lines.push(i); continue; }
      small.push([x, groundY(x, z), z, rot]); post(x, z, 0.15);
    }
    for (let i = i0 + sm(32), k = 1; i < i1 - sm(20); i += sm(66), k = -k) { const s = S[i], o = (W / 2 + 7.6) * k, x = s.x + s.nx * o, z = s.z + s.nz * o; if (free(x, z, 2)) { stalls.push([x, groundY(x, z), z, Math.atan2(-s.nx * k, -s.nz * k)]); keep.push({ x, z, r: 4 }); } }
  }
  const place = (geo, m, at, name) => { const im = add(new THREE.InstancedMesh(geo, m, at.length)); im.name = name; im.castShadow = im.receiveShadow = true; at.forEach(([x, y, z, rot], i) => { dummy.position.set(x, y, z); dummy.rotation.set(0, rot, 0); dummy.scale.setScalar(1); dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix); }); };
  place(caneGeo(9.2, 2.1, 0.36), shiny, big, "candyGate"); place(caneGeo(3, 0.5, 0.11), shiny, small, "candyCanes");
  // a stall: a counter with jars of sweets, four posts and a striped awning that slopes down to the street (+z)
  const box = (w, h, l, x, y, z, rx = 0) => { const g = new THREE.BoxGeometry(w, h, l); if (rx) g.rotateX(rx); g.translate(x, y, z); return g; }, parts = [[box(3, 0.95, 0.8, 0, 0.47, 0.5), 0xf4efe2], [box(3.2, 0.08, 1, 0, 0.98, 0.5), 0x8a6a48], [box(3, 1.6, 0.1, 0, 1.5, -0.95), 0xd9c9a8]];
  for (const x of [-1.5, 1.5]) parts.push([box(0.09, 2.5, 0.09, x, 1.25, 1), 0xf6f4ee], [box(0.09, 2.9, 0.09, x, 1.45, -0.95), 0xf6f4ee]);
  for (let k = 0; k < 10; k++) parts.push([box(0.34, 0.05, 2.5, -1.53 + k * 0.34, 2.72, 0.12, 0.2), k % 2 ? 0xd3202a : 0xfaf7f0], [box(0.34, 0.26, 0.03, -1.53 + k * 0.34, 2.36, 1.34), k % 2 ? 0xd3202a : 0xfaf7f0]);
  for (let k = 0; k < 6; k++) { const j = new THREE.CylinderGeometry(0.15, 0.15, 0.36, 12); j.translate(-1.2 + k * 0.48, 1.2, 0.55); parts.push([j, [0xd3202a, 0xf6c33c, 0x3f9a5a, 0xe86fa8, 0x2f6fc0, 0xf08a2c][k]]); }
  place(mergeGeo(parts), mat(0xffffff, { vertexColors: true }), stalls, "candyStalls");
  for (const [x, , z, rot] of stalls) obstacles.push({ x, z, r: 2, kind: "house", hx: 1.6, hz: 1, rot });
  // the pennants over the street, on a slack line between two posts
  const flagG = new THREE.BufferGeometry(); flagG.setAttribute("position", new THREE.Float32BufferAttribute([-0.24, 0, 0, 0.24, 0, 0, 0, -0.62, 0], 3)); flagG.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, 1, 0, 0.5, 1], 2)); flagG.computeVertexNormals();
  const N = 22, pen = add(new THREE.InstancedMesh(flagG, mat(0xffffff, { side: THREE.DoubleSide }), lines.length * N)), c = new THREE.Color(), masts = [], cord = []; pen.name = "pennants";
  lines.forEach((i, n) => {
    const s = S[i], o = W / 2 + 4.4, A = [s.x + s.nx * o, s.z + s.nz * o], B = [s.x - s.nx * o, s.z - s.nz * o], hgt = (f) => s.y + 7.2 - 4.4 * f * (1 - f), P = (f) => [A[0] + (B[0] - A[0]) * f, hgt(f), A[1] + (B[1] - A[1]) * f];
    for (const [x, z] of [A, B]) { masts.push([x, groundY(x, z), z, 0]); post(x, z, 0.12); }
    for (let k = 0; k < N; k++) { const p = P((k + 0.5) / N); cord.push(P(k / N), P((k + 1) / N)); dummy.position.set(...p); dummy.rotation.set(0, Math.atan2(-s.nz, s.nx), 0); dummy.scale.setScalar(1); dummy.updateMatrix(); pen.setMatrixAt(n * N + k, dummy.matrix); pen.setColorAt(n * N + k, c.setHex([0xd3202a, 0xfaf7f0, 0x0a62a8, 0xfecc02][k % 4])); }
  });
  const mast = new THREE.CylinderGeometry(0.07, 0.09, 7.4, 8); mast.translate(0, 3.6, 0); place(mast, mat(0xf4f1ea), masts, "pennantMasts");
  const lg = new THREE.BufferGeometry(); lg.setAttribute("position", new THREE.Float32BufferAttribute(cord.flat(), 3)); add(new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: 0x4a4a4a })));
}

// The long island in the lake (isle { x, z, len, w }: its middle, its length from north to south and half its width), with
// fields, woods, a white church and the stump of a castle: far from the road, where no car comes. trees: plantTrees()'s list.
// And the harbour it is reached from: a stone pier at the road's end with a little light, and a ferry to and fro by the clock.
function placeIsle({ x: X, z: Z, len, w }, { lakeX, seaY, E }, trees, add) {
  const r = ownRnd(T.seed + 93), NX = 14, NZ = 90, pos = [], col = [], idx = [], c = new THREE.Color(), green = [0x7f9a4a, 0x94a650, 0xb9a95a, 0x6f8c46].map((h) => new THREE.Color(h)), stone = new THREE.Color(0xb0a890);
  const half = (z) => w * Math.sqrt(Math.max(0, 1 - (2 * (z - Z) / len) ** 4)) * (0.85 + 0.12 * Math.sin(z * 0.012) + 0.06 * Math.sin(z * 0.041)), hill = (x, z) => { const h = half(z), v = h > 1 ? Math.abs(x - X) / h : 9; return v >= 1 ? -2 : 1.4 + (11 + 3 * Math.sin(z * 0.009)) * (1 - v * v) ** 0.8 - 3.4 * smooth01((v - 0.86) / 0.14); };
  for (let j = 0; j <= NZ; j++) for (let i = 0; i <= NX; i++) {
    const z = Z + (j / NZ - 0.5) * len, v = i / NX * 2 - 1, x = X + v * Math.max(0.5, half(z)) * 1.02, y = hill(X + v * half(z) * 0.999, z);
    pos.push(x, seaY + y, z); c.copy(green[(Math.floor(j / 6) * 3 + Math.floor(i / 5)) % 4]); if (Math.abs(v) > 0.86 || j < 2 || j > NZ - 2) c.copy(stone); col.push(c.r, c.g, c.b);
    if (i && j) { const a = (j - 1) * (NX + 1) + i - 1, b = a + NX + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
  const land = add(new THREE.Mesh(g, mat(0xffffff, { vertexColors: true, tex: "grass", side: THREE.DoubleSide }))); land.name = "isle"; land.receiveShadow = true;
  for (let n = 0; n < 520; n++) { const z = Z + (r() - 0.5) * len * 0.96, x = X + (r() * 2 - 1) * half(z) * 0.84; if (Math.sin(z * 0.017 + 1) + Math.sin(x * 0.04) < 0.1) continue; trees.push({ x, z, y: seaY + hill(x, z) - 0.4, kind: r() < 0.6 ? "birch" : "spruce", s: 0.9 + r() * 0.6, r: r() * 6 }); }
  const box = (bw, h, l, x, y, z, a = 0) => { const q = new THREE.BoxGeometry(bw, h, l); q.rotateY(a); q.translate(x, y, z); return q; }, cone = (q, h, seg, x, y, z) => { const o = new THREE.ConeGeometry(q, h, seg); if (seg === 4) o.rotateY(Math.PI / 4); o.translate(x, y, z); return o; };
  const build = [], put = (z, off) => [X + off, seaY + hill(X + off, z), z];
  { const [x, y, z] = put(Z + len * 0.06, E * 20), roof = gableRoof(9.4, 5, 19, 7); roof.translate(x, y, z); build.push([box(9, 9, 18, x, y + 3.5, z), 0xf4f1e8], [roof, 0x8a4a38], [box(6, 20, 6, x, y + 9, z - 12), 0xf4f1e8], [cone(4.7, 9, 4, x, y + 23.4, z - 12), 0x3a3d40]); }
  { const [x, y, z] = put(Z - len * 0.36, E * 30); build.push([box(16, 13, 2.4, x, y + 5, z + 8), 0xb3a78e], [box(2.4, 9, 16, x - 7, y + 3, z), 0xb3a78e], [box(2.4, 16, 9, x + 7, y + 7, z + 3), 0xb3a78e]); }
  for (let n = 0; n < 12; n++) { const [x, y, z] = put(Z + (n / 12 - 0.46) * len, E * (30 + r() * 40)), a = r() * 3; const roof = gableRoof(7, 2.6, 10, 4); roof.rotateY(a); roof.translate(x, y, z); build.push([box(6.4, 5, 9.6, x, y + 1.8, z, a), n % 4 ? 0xa8322a : 0xf0ede4], [roof, 0x7c4636]); }
  const houses = add(new THREE.Mesh(mergeGeo(build), mat(0xffffff, { vertexColors: true, side: THREE.DoubleSide }))); houses.name = "isleHouses"; houses.castShadow = true;
  // the pier: out into the lake from the shore beside the finish
  const pz = S[T.fin].z, x0 = lakeX(pz) + E * 14, px = (d) => x0 - E * d, top = seaY + 1.6, pier = [];
  for (let d = 0; d < 78; d += 6) pier.push([box(6.06, 5, 6.4 + (r() - 0.5) * 0.3, px(d), top - 2.5, pz), 0x9a948a]);
  pier.push([box(12, 5, 12, px(80), top - 2.5, pz), 0x9a948a]);
  const pm = add(new THREE.Mesh(mergeGeo(pier), mat(0xffffff, { vertexColors: true, tex: "rock", tm: 2.6, round: true }))); pm.name = "pier"; pm.castShadow = pm.receiveShadow = true;
  const cyl = (a, b, h, y) => { const q = new THREE.CylinderGeometry(a, b, h, 20); q.translate(px(82), top + y, pz); return q; };
  const light = add(new THREE.Mesh(mergeGeo([[cyl(0.9, 1.2, 4.4, 2.2), 0xf4f1ea], [cyl(1.02, 1.1, 1.1, 2.4), 0xc22a22], [cyl(1.2, 1.2, 0.16, 4.45), 0x2a2a2c], [cyl(0.6, 0.6, 0.9, 4.95), 0xffe6a0], [cone(0.85, 0.7, 20, px(82), top + 5.75, pz), 0xc22a22]]), mat(0xffffff, { vertexColors: true }))); light.castShadow = true; light.name = "pierLight";
  for (const [d, o] of [[20, 13], [36, -13], [52, 14]]) sailBoat(px(d), seaY, pz + o, 1.4 + o * 0.02, 0, add);
  // the ferry, from the pier's far side to the island's shore and back (stepCity() in js/city.js)
  const ax = px(98), az = pz + 24, bz = Math.max(Z - len / 2 + 90, Math.min(Z + len / 2 - 90, pz)), bx = X + E * (half(bz) + 34), l = Math.hypot(bx - ax, bz - az), rx = (bx - ax) / l, rz = (bz - az) / l, ferry = ferryModel();
  add(ferry); life.ferry = { g: ferry, at: (t, side, off) => ({ x: ax + rx * t - rz * side * off, z: az + rz * t + rx * side * off, rx, rz }), t0: 0, t1: l, off: 8, y: seaY };
}
// @license-end
