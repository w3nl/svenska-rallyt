// @license magnet:?xt=urn:btih:1f739d935676111cfff4b4693e3816e664797050&dn=gpl-3.0.txt GPL-3.0
// Svenska Rallyt: the island of Öland, called from buildWorld() in world.js: the long, high bridge over the sound (sound in
// LEVELS), and on the island the bare limestone heath (alvar) with its slabs and creeping junipers, flocks of grazing
// sheep (sheep), the ruin of a great castle (ruin) and the tall white lighthouse on the southern tip (lighthouse: "tall").
// Nothing here uses rnd() (ownRnd() from the seed), and no obstacle depends on a setting.

const SOUND_GUST = 0.6; // how much harder it blows up on the bridge over the sound
// the shore on one side of the sound (side 1: the island's, 2: the mainland's) at z: read between the rows of
// sound [[z, island's shore x, mainland's shore x], …] (from north to south), wandering a little
function soundShore(side, z) {
  const R = T.sound, n = R.length;
  let i = 0; while (i < n - 2 && z < R[i + 1][0]) i++;
  const k = Math.max(0, Math.min(1, (R[i][0] - z) / (R[i][0] - R[i + 1][0])));
  return R[i][side] + (R[i + 1][side] - R[i][side]) * k + 12 * Math.sin(z * 0.011 + side * 2) + 5 * Math.sin(z * 0.037 + side);
}
// metres out into the sound from the nearer shore (below 0: on land)
const inSound = (x, z) => Math.min(x - soundShore(1, z), soundShore(2, z) - x);

// Under the deck that bridges() lays from sample i0 to i1: a concrete box girder, deeper over the piers, and tall slender
// piers with a wide head, out of the water where there is water.
function soundBridge(i0, i1, gy, seaY, add) {
  const step = Math.hypot(S[i0 + 1].x - S[i0].x, S[i0 + 1].z - S[i0].z), n = Math.max(6, Math.round(44 / step)), conc = mat(0xb4b1a8, { tex: "asphalt", tm: 5, tn: 0.7, side: THREE.DoubleSide });
  const deep = (i) => { const c = Math.abs(((i - i0) % n) / n - 0.5) * 2; return 1.7 + 2.3 * c ** 3 * smooth01((S[i].y - 9) / 8); }; // c: 1 at a pier
  const pos = [], idx = [], A = [[-4.6, 1], [-3, 0], [3, 0], [4.6, 1]]; // [metres beside the middle, 1 at the deck, 0 at the girder's bottom]
  for (let i = i0, k = 0; i <= i1; i++, k++) {
    const s = S[i], d = deep(i);
    for (const [o, up] of A) pos.push(s.x + s.nx * o, s.y - 0.7 - (up ? 0 : d), s.z + s.nz * o);
    if (k) for (let j = 0; j < 3; j++) { const a = (k - 1) * 4 + j, b = k * 4 + j; idx.push(a, a + 1, b, a + 1, b + 1, b); }
  }
  let g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g = g.toNonIndexed(); g.computeVertexNormals();
  const girder = add(new THREE.Mesh(g, conc)); girder.name = "soundGirder"; girder.castShadow = girder.receiveShadow = true;
  const parts = [];
  for (let i = i0 + n; i < i1 - 2; i += n) {
    const s = S[i], low = gy(s.x, s.z); if (low > s.y - 3) continue;
    const top = s.y - 0.7 - deep(i), foot = Math.min(low, seaY) - 1, turn = Math.atan2(s.nx, s.nz) - Math.PI / 2, put = (q) => { q.rotateY(turn); q.translate(s.x, 0, s.z); parts.push(q); };
    // the shaft (narrower halfway up), the head under the girder and, in the water, the footing it stands on
    const shaft = new THREE.CylinderGeometry(1, 1.25, 1, 8, 1); shaft.rotateY(Math.PI / 8); shaft.scale(3, top - foot, 1.2); shaft.translate(0, (top + foot) / 2, 0); put(shaft);
    const head = new THREE.CylinderGeometry(1.35, 0.98, 1.6, 8, 1); head.rotateY(Math.PI / 8); head.scale(3, 1, 1.25); head.translate(0, top - 0.75, 0); put(head);
    if (low < seaY) { const f = new THREE.CylinderGeometry(4.6, 4.9, 2.4, 20); f.scale(1.25, 1, 0.8); f.translate(0, seaY - 0.2, 0); put(f); }
  }
  const piers = add(new THREE.Mesh(mergeGeo(parts), conc)); piers.name = "soundPiers"; piers.castShadow = piers.receiveShadow = true;
}

// white sails out on the sound and the sea, on slow rounds
function placeSails(offshore, seaY, bx, bz, add) {
  const r = ownRnd(720 + T.seed), at = [];
  for (let n = 0; n < 3000 && at.length < 16; n++) {
    const x = (r() * 2 - 1) * (bx + 200), z = (r() * 2 - 1) * bz, R = 30 + r() * 50, ph = r() * 6;
    if ([0, 1.57, 3.14, 4.71].some((a) => offshore(x + Math.cos(a) * (R + 25), z + Math.sin(a) * (R + 25)) < 45) || roadDist(x, z) < R + 30 || roadDist(x, z) > 420 || at.some((b) => Math.hypot(b[0] - x, b[1] - z) < 170)) continue;
    at.push([x, z]); sailBoat(x, seaY, z, ph, R, add);
  }
}

// the sound on the route map: a grid of points on it, as far as the road reaches
function soundMap() {
  const pts = [], C = 30, xs = S.map((s) => s.x), zs = S.map((s) => s.z), x1 = Math.max(...xs), z1 = Math.max(...zs);
  for (let x = Math.min(...xs); x <= x1; x += C) for (let z = Math.min(...zs); z <= z1; z += C) if (inSound(x, z) > 0) pts.push([x, z]);
  return { pts, cell: C, open: true };
}

// how bare the heath is at a place: 1 where the limestone lies open, 0 where grass grows
const alvarK = (x, z) => smooth01((Math.sin(x * 0.021 + T.seed) * Math.sin(z * 0.017 + 1) + 0.6 * Math.sin((x + z) * 0.043) * Math.sin((x - z) * 0.031) - 0.05) * 2.2);

// the heath: slabs of pale limestone in the bare patches and low creeping junipers (flat things: a car drives over them)
// (also the granite and junipers on an open coast, seaview "wide": their own colour, and fewer)
function* placeAlvar(ok, add, stone = 0xa9a393, most = 5200, shrubs = 900) {
  const r = ownRnd(500 + T.seed), slabs = [], bushes = [];
  for (let n = 0; n < 90000 && (slabs.length < most || bushes.length < shrubs); n++) {
    if (n % 300 === 0) yield;
    const j = Math.floor(r() * M), s = S[j], u = r(), o = (W / 2 + 5 + u * u * 95) * (r() < 0.5 ? -1 : 1), x = s.x + s.nx * o, z = s.z + s.nz * o, k = alvarK(x, z), bush = r() < 0.3;
    if (bush ? k > 0.4 || bushes.length >= shrubs : k < 0.35 || slabs.length >= most) continue;
    if (!ok(x, z, j) || roadDist(x, z) < W / 2 + 4.6) continue;
    (bush ? bushes : slabs).push([x, groundY(x, z), z, (bush ? 0.6 : 0.8) + r() * 1.5, r() * 6]);
  }
  const slab = add(new THREE.InstancedMesh(boulderGeo(2, 6, 0.35), mat(stone, { tex: "rock", tm: 1.8, tn: 1.6, round: true }), slabs.length)); slab.name = "limestone"; slab.receiveShadow = true;
  slabs.forEach(([x, y, z, q, a], i) => { dummy.position.set(x, y + 0.01, z); dummy.rotation.set(0, a, 0); dummy.scale.set(q * 1.4, 0.13 + (i % 5) * 0.03, q * 0.9); dummy.updateMatrix(); slab.setMatrixAt(i, dummy.matrix); });
  yield;
  const bush = add(new THREE.InstancedMesh(crownGeo([[0, 0.12, 0, 0.75, 0.34, 9, 1.1], [0.5, 0.1, 0.3, 0.5, 0.25, 5, 0.9]], 14), leafMat("pine", 0xffffff, { sway: 0.02 }), bushes.length)); bush.name = "junipers"; bush.castShadow = bush.receiveShadow = true;
  const c = new THREE.Color();
  bushes.forEach(([x, y, z, q, a], i) => { dummy.position.set(x, y, z); dummy.rotation.set(0, a, 0); dummy.scale.set(q * 0.9, 0.5 + q * 0.4, q * 0.9); dummy.updateMatrix(); bush.setMatrixAt(i, dummy.matrix); bush.setColorAt(i, c.setHex([0xe8f0d8, 0xf4f4e0, 0xffffff][i % 3])); });
}

// a sheep of the island: a ball of wool on four thin legs, now and then a black one or a lamb
let sheepGeo = null;
function sheep(x, z, turn, n) {
  if (!sheepGeo) {
    const coat = 0xffffff, face = 0x4a4038, dark = 0x2c2622;
    const body = mergeGeo([[ball(0.33, 0.33, 0.5, 0, 0.74, 0, 14), coat], [ball(0.29, 0.28, 0.27, 0, 0.8, 0.34, 12), coat], [ball(0.3, 0.29, 0.28, 0, 0.77, -0.32, 12), coat], [ball(0.09, 0.12, 0.09, 0, 0.72, -0.6, 8), coat]]);
    const parts = [[ball(0.17, 0.19, 0.19, 0, 0.02, 0.02, 10), coat], [ball(0.1, 0.12, 0.19, 0, 0.03, 0.24, 10), face], [ball(0.06, 0.06, 0.06, 0, -0.01, 0.41, 8), dark]];
    for (const k of [-1, 1]) { const e = ball(0.1, 0.03, 0.05, 0, 0, 0, 8); e.rotateZ(-k * 0.3); e.translate(k * 0.16, 0.08, 0.14); parts.push([e, face]); }
    const leg = mergeGeo([[limb(0.05, 0.035, 0.5, 0, -0.25, 0), face], [ball(0.045, 0.04, 0.06, 0, -0.49, 0.01, 6), dark]]);
    sheepGeo = { body, head: mergeGeo(parts), leg };
  }
  const g = new THREE.Group(), head = new THREE.Group(), legs = [], coat = mat(n % 9 === 4 ? 0x4a423c : [0xf1eadb, 0xe6dcc8, 0xf6f1e6][n % 3], { vertexColors: true, tex: "fur", tn: 2.4 });
  const put = (geo, to) => { const o = new THREE.Mesh(geo, coat); o.castShadow = true; to.add(o); };
  put(sheepGeo.body, g);
  for (const [lx, lz] of [[-0.14, 0.27], [0.14, 0.27], [-0.14, -0.3], [0.14, -0.3]]) { const l = new THREE.Group(); l.position.set(lx, 0.52, lz); g.add(l); legs.push(l); put(sheepGeo.leg, l); }
  head.position.set(0, 0.95, 0.56); g.add(head); put(sheepGeo.head, head);
  g.scale.setScalar(n % 4 === 3 ? 0.62 : 1.05); g.position.set(x, groundY(x, z), z); g.rotation.y = turn; g.name = "sheep"; world.add(g);
  const o = { x, z, r: 0.6, kind: "elk", m: 60 }; obstacles.push(o);
  return { g, o, legs, head, small: 280 }; // small: not drawn from further away than this (metres)
}
// the flocks: sheep [[lap fraction, side, how many], …], grazing beside the road and running off when a car comes near
function* placeSheep(clear, keep) {
  const r = ownRnd(610 + T.seed); let n = 0;
  for (const [u, side, many] of T.sheep) {
    const s = S[Math.round(u * M)], o = (W / 2 + 27) * side, x = s.x + s.nx * o, z = s.z + s.nz * o;
    if (!clear(x, z, 10)) { console.error("No room for the sheep at " + u); continue; }
    for (let j = 0; j < many; j++) { const a = j * 2.4, q = 1.6 + 1.9 * Math.sqrt(j); yield; walker(sheep(x + Math.cos(a) * q, z + Math.sin(a) * q, r() * 6, n++), 9, W / 2 + 12, 0.7); }
    keep.push({ x, z, r: 11 });
  }
}

// a ruin's wall, len metres long and D thick, with rows of windows (some broken out to the top) and a crumbled top edge (r: its random)
function ruinWall(r, D, len, high, rows) {
  const sh = new THREE.Shape(), n = Math.round(len / 5.6), w = len / n;
  sh.moveTo(-len / 2, -2); sh.lineTo(len / 2, -2);
  for (let i = n * 2; i >= 0; i--) sh.lineTo(-len / 2 + i * w / 2, high - (i === 0 || i === n * 2 ? 0 : r() * 1.5));
  for (let f = 0; f < rows; f++) for (let i = 0; i < n; i++) {
    const wx = -len / 2 + (i + 0.5) * w, wy = 2.4 + f * 4.6, ww = 0.85, wh = f ? 2.7 : 2;
    const h = new THREE.Path(); h.moveTo(wx - ww, wy); h.lineTo(wx - ww, wy + wh); h.absarc(wx, wy + wh, ww, Math.PI, 0, true); h.lineTo(wx + ww, wy); h.closePath(); sh.holes.push(h);
  }
  return new THREE.ExtrudeGeometry(sh, { depth: D, bevelEnabled: false, curveSegments: 5 });
}

// The ruin of the island's great castle (ruin [x, z, turn]): four tall wings of grey limestone round a courtyard, a round
// tower at every corner, no roof, and the sky in its empty windows. Walls from outside to outside L metres.
function placeRuin(keep, add) {
  const [x, z, turn] = T.ruin, L = 46, H = 17, D = 2, g = new THREE.Group(), r = ownRnd(33), c = Math.cos(turn), s = Math.sin(turn);
  let y = 1e9; for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) y = Math.min(y, groundY(x + (a * c + b * s) * L / 2, z + (b * c - a * s) * L / 2));
  const wall = (len, high, rows) => ruinWall(r, D, len, high, rows);
  const list = [], R = L / 2;
  for (let k = 0; k < 4; k++) {
    const a = k * Math.PI / 2, out = wall(L, H, 3); out.translate(0, 0, R - D); out.rotateY(a); list.push(out);
    const inn = wall(L - 18, H - 3.5, 2); inn.translate(0, 0, R - 9 - D); inn.rotateY(a); list.push(inn); // the wing's wall on the courtyard
    const px = Math.cos(a + 0.785) * R * 1.414, pz = Math.sin(a + 0.785) * R * 1.414, hi = [H + 3, H + 1, H + 4, H - 1][k];
    const t1 = new THREE.CylinderGeometry(6.2, 6.8, hi + 2, 36, 1, true); t1.translate(px, hi / 2 - 1, pz); list.push(t1);
    const t2 = new THREE.CylinderGeometry(4.6, 4.6, hi + 2, 30, 1, true); t2.translate(px, hi / 2 - 1, pz); list.push(t2);
    const rim = new THREE.RingGeometry(4.6, 6.2, 36); rim.rotateX(-Math.PI / 2); rim.translate(px, hi, pz); list.push(rim);
  }
  const m = new THREE.Mesh(mergeGeo(list), mat(0xc4bba6, { tex: "rock", tm: 3.4, tn: 1.5, round: true, side: THREE.DoubleSide })); m.castShadow = m.receiveShadow = true; g.add(m);
  // the towers' own dark window slits, and rubble at the foot of the walls
  const holes = []; for (let k = 0; k < 4; k++) for (let j = 0; j < 8; j++) for (const f of [0, 1]) { const a = k * Math.PI / 2 + 0.785, b = j * 0.785 + 0.4, q = new THREE.BoxGeometry(0.8, 2, 0.5); q.translate(0, 5 + f * 6, 6.42); q.rotateY(b); q.translate(Math.cos(a) * R * 1.414, 0, Math.sin(a) * R * 1.414); holes.push(q); }
  g.add(new THREE.Mesh(mergeGeo(holes), mat(0x3a352d)));
  const rub = new THREE.InstancedMesh(boulderGeo(2, 5, 0.4), mat(0xbdb4a0, { tex: "rock", tm: 2, round: true }), 60);
  for (let i = 0; i < 60; i++) { const a = r() * 6.28, q = R + 2.5 + r() * 5, k = Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))); dummy.position.set(Math.cos(a) * q / k, 0.1, Math.sin(a) * q / k); dummy.rotation.set(r(), r() * 6, r()); dummy.scale.setScalar(0.4 + r() * 0.8); dummy.updateMatrix(); rub.setMatrixAt(i, dummy.matrix); }
  rub.castShadow = true; g.add(rub);
  g.position.set(x, y, z); g.rotation.y = turn; g.name = "ruin"; add(g);
  obstacles.push({ x, z, r: R * 1.42, kind: "house", hx: R, hz: R, rot: turn });
  for (const a of [-1, 1]) for (const b of [-1, 1]) obstacles.push({ x: x + (a * c + b * s) * R, z: z + (b * c - a * s) * R, r: 6.8, kind: "house" });
  keep.push({ x, z, r: R * 1.42 + 9 });
}

// The tall lighthouse at the end of the island's road: a white tower of 42 metres with a black band and a black lantern
// house, straight ahead of you behind the finish, and the keepers' low white houses at its foot.
function placeTallLight(keep, add) {
  const e = S[M - 1], at = (a, b) => [e.x + e.tx * a + e.nx * b, e.z + e.tz * a + e.nz * b], [x, z] = at(52, 0), y = groundY(x, z), g = new THREE.Group();
  const white = mat(0xf4f2ec, { tex: "asphalt", tm: 3, tn: 0.5 }), black = mat(0x23262a, { roughness: 0.6 }), pane = mat(0x1f2a33, { roughness: 0.2 });
  const ring = (r0, r1, h, py, seg = 48) => { const c = new THREE.CylinderGeometry(r0, r1, h, seg); c.translate(0, py + h / 2, 0); return c; };
  const mesh = (list, m) => { const o = new THREE.Mesh(mergeGeo(list), m); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
  mesh([ring(5.3, 5.7, 5, -1.5), ring(4.05, 4.9, 20.5, 3.5), ring(3.45, 3.78, 8.5, 28), ring(3.9, 3.5, 0.8, 36.5)], white);
  const rail = new THREE.TorusGeometry(4.1, 0.05, 6, 48); rail.rotateX(Math.PI / 2); rail.translate(0, 38.3, 0);
  const cap = new THREE.SphereGeometry(2.3, 28, 10, 0, 6.2832, 0, Math.PI / 2); cap.scale(1, 0.75, 1); cap.translate(0, 41.2, 0);
  const bars = []; for (let i = 0; i < 24; i++) { const b = new THREE.BoxGeometry(0.05, 1.1, 0.05); b.translate(Math.cos(i / 24 * 6.2832) * 4.1, 37.8, Math.sin(i / 24 * 6.2832) * 4.1); bars.push(b); }
  mesh([ring(3.79, 4.06, 4, 24), ring(4.25, 4.25, 0.16, 37.3), ring(2.3, 2.3, 1.1, 37.4), ring(0.12, 0.2, 2, 42.6, 8), rail, cap, ...bars], black);
  const lantern = mesh([ring(2.1, 2.1, 2.8, 38.5)], mat(0xfff1c0, { emissive: 0xffd77a, emissiveIntensity: 0.5, roughness: 0.2, shine: true })); lantern.name = "lantern";
  const slits = []; for (let i = 0; i < 5; i++) for (const k of [0, Math.PI]) { const b = new THREE.BoxGeometry(0.8, 1.4, 0.5); b.translate(0, 7 + i * 5.6 + (i > 2 ? 1.5 : 0), 4.55 - i * 0.2); b.rotateY(k + 0.35); slits.push(b); } mesh(slits, pane);
  g.position.set(x, y, z); g.name = "tallLight"; g.rotation.y = Math.atan2(-e.tx, -e.tz); add(g);
  const beam = new THREE.Group(); beam.position.set(x, y + 39.9, z); add(beam); // its beam is pale by day
  const bm = new THREE.MeshBasicMaterial({ color: 0xfff3c8, transparent: true, opacity: 0.07, depthWrite: false, side: THREE.DoubleSide });
  for (const k of [-1, 1]) { const c = new THREE.Mesh(new THREE.ConeGeometry(4, 60, 12, 1, true), bm); c.rotation.z = k * Math.PI / 2; c.position.x = k * 30; beam.add(c); }
  life.beacon = beam;
  obstacles.push({ x, z, r: 5.7, kind: "house" }); keep.push({ x, z, r: 14 });
  const walls = [], roofs = [], panes = [];
  for (const [a, b, len] of [[40, 19, 15], [44, -20, 18], [66, 21, 11]]) {
    const [hx, hz] = at(a, b), hy = groundY(hx, hz), q = Math.atan2(e.nx * -Math.sign(b), e.nz * -Math.sign(b)); // its front looks at the road
    const w = new THREE.BoxGeometry(len, 4.4, 6.4); w.translate(0, 1.4, 0); const roof = gableRoof(7.2, 2.6, len + 0.6, 3.4), chim = new THREE.BoxGeometry(0.8, 1.6, 0.8); chim.translate(len / 4, 6.2, 0);
    const win = []; for (let i = 0; i < Math.floor(len / 3); i++) { const p = new THREE.BoxGeometry(i === 1 ? 1.1 : 0.95, i === 1 ? 2.2 : 1.2, 0.1); p.translate(-len / 2 + 1.7 + i * 3, i === 1 ? 1.2 : 1.8, 3.2); win.push(p); }
    for (const [list, geos] of [[walls, [w, chim]], [roofs, [roof]], [panes, win]]) for (const o of geos) { o.rotateY(q); o.translate(hx, hy, hz); list.push(o); }
    obstacles.push({ x: hx, z: hz, r: Math.hypot(len / 2, 3.2), kind: "house", hx: len / 2, hz: 3.2, rot: q }); keep.push({ x: hx, z: hz, r: len / 2 + 3 });
  }
  for (const [list, m] of [[walls, white], [roofs, mat(0xa2492f, { tex: "tiles", round: true })], [panes, pane]]) { const o = add(new THREE.Mesh(mergeGeo(list), m)); o.castShadow = o.receiveShadow = true; }
}
// @license-end
