// @license magnet:?xt=urn:btih:1f739d935676111cfff4b4693e3816e664797050&dn=gpl-3.0.txt GPL-3.0
// Svenska Rallyt: the great copper mine of Falun (pit in LEVELS), called from buildWorld() in world.js.
// The pit is an open hole of `deep` metres round (x, z): its rim lies `r` metres from the middle, its floor `floor`
// metres. pitDrop() (data.js) gives the road its height in it, so a road that winds inwards goes down like a mine's haul
// road; pitLand() is the land between: terraces with steep faces. Nothing here uses rnd() (ownRnd() from the seed).

const PIT_STEPS = 5; // terraces from the rim to the floor
// how much a point belongs to the pit: 1 in it and on its rim, 0 from 60 m outside
const pitK = (x, z) => { const P = T.pit; return P ? 1 - smooth01((Math.hypot(x - P.x, z - P.z) - P.r - 5) / 55) : 0; };
const inPit = (x, z) => !!T.pit && Math.hypot(x - T.pit.x, z - T.pit.z) < T.pit.r + 14;
// the height of the terraces at a point (0 at the rim); their edges wander, the road's own height does not
function pitLand(x, z) {
  const P = T.pit, a = Math.atan2(z - P.z, x - P.x), r = Math.hypot(x - P.x, z - P.z) + 6 * Math.sin(a * 5 + 1) + 3 * Math.sin(a * 13);
  const v = Math.max(0, Math.min(1, (P.r - r) / (P.r - P.floor))) * PIT_STEPS, k = Math.floor(v);
  return -P.deep * (k + smooth01((v - k - 0.74) / 0.25)) / PIT_STEPS;
}
// the rock of the pit in its colours: rust red, ochre, grey and the green of copper, in layers one below the other
const PIT_ROCK = [0x8d4a30, 0xa8743c, 0x74584a, 0x9a5836, 0x7a7a60, 0x96623e].map((c) => new THREE.Color(c));
const PIT_VERGE = new THREE.Color(0x8a5f45);
function pitColour(c, x, z, y, n) {
  const k = pitK(x, z);
  if (k <= 0) return;
  const v = Math.max(0, -y / 7 + n * 0.16 + 0.35 * Math.sin(x * 0.02 + z * 0.03)), i = Math.floor(v);
  c.lerp(cc2.copy(PIT_ROCK[i % 6]).lerp(PIT_ROCK[(i + 1) % 6], smooth01((v - i - 0.6) / 0.4)), k * 0.94);
}

// What stands in and round the mine: lamps down both spirals of the road, white guard stones along the drop, and on the
// yard at the rim the tall red headframe with its lit windows, the water wheel, the halls, ore wagons and roasting
// heaps that glow and smoke
function* placeMine(keep, sm, add) {
  const P = T.pit, r = ownRnd(T.seed + 5), lamps = [], stones = [], boulders = [];
  life.smoke = life.smoke || [];
  const box = (g, w, h, l, x, y, z, m) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, l), m); o.position.set(x, y, z); g.add(o); return o; };
  for (let i = 0; i < M; i++) {
    if (i % 200 === 0) yield;
    const s = S[i], dx = P.x - s.x, dz = P.z - s.z, d = Math.hypot(dx, dz);
    if (d > P.r + 40) continue;
    const k = s.nx * dx + s.nz * dz > 0 ? 1 : -1; // the side of the drop
    if (i % sm(34) === 0) {
      const o = (W / 2 + 4.2) * -k, x = s.x + s.nx * o, z = s.z + s.nz * o;
      if (roadDist(x, z) > W / 2 + 3.6) { lamps.push([x, groundY(x, z), z, Math.atan2(s.nx * k, s.nz * k), i]); obstacles.push({ x, z, r: 0.14, kind: "post" }); }
    }
    if (d > P.floor + 4 && d < P.r + 14 && i % sm(8) === 0) {
      const o = (W / 2 + 4.4) * k, x = s.x + s.nx * o, z = s.z + s.nz * o;
      stones.push([x, groundY(x, z) + 0.25, z, r() * 6]); obstacles.push({ x, z, r: 0.6, kind: "rock" });
    }
  }
  // and on the yard, between the start's road and the buildings
  for (const [x, z, a] of [[-104, -62, 0], [-64, -58, 0], [-26, -62, 0], [14, -58, 0], [54, -62, 0], [94, -58, 0], [-34, -4, 1.6], [34, -6, 2.6], [-80, 34, 3], [84, 30, 3]]) {
    const px = P.yard.x + x, pz = P.yard.z + z; lamps.push([px, groundY(px, pz), pz, a]); obstacles.push({ x: px, z: pz, r: 0.14, kind: "post" });
  }
  streetLamps(add, lamps.map((l) => l.slice(0, 4)), false);
  // the light of the lamps: a wide pool on the road and a halo you see from the other side of the pit
  {
    const N = 10, pos = [], uv = [], idx = []; // each pool follows the ground, or half of it would lie in a sloping road
    for (const [x, , z, a, near] of lamps) { // near: the road sample beside it, none on the yard
      yield;
      const sn = Math.sin(a), cs = Math.cos(a), b = pos.length / 3;
      for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) {
        const u = (i / N - 0.5) * 26, v = (j / N - 0.5) * 22 + 6, px = x + cs * u + sn * v, pz = z - sn * u + cs * v;
        pos.push(px, (near === undefined ? groundY(px, pz) : heightAt(px, pz, near)) + 0.2, pz); uv.push(i / N, j / N);
        if (i < N && j < N) { const q = b + i * (N + 1) + j; idx.push(q, q + 1, q + N + 1, q + 1, q + N + 2, q + N + 1); }
      }
    }
    const pool = new THREE.BufferGeometry(); pool.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); pool.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); pool.setIndex(idx);
    const pm = new THREE.MeshBasicMaterial({ map: softDot(), color: 0xffa656, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -20 });
    add(new THREE.Mesh(pool, pm)).renderOrder = 4;
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(lamps.flatMap(([x, y, z, a]) => [x + Math.sin(a) * 2.1, y + 7, z + Math.cos(a) * 2.1]), 3));
    const halo = add(new THREE.Points(g, new THREE.PointsMaterial({ map: softDot(), color: 0xffb060, size: 7, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false })));
    halo.name = "mineLamps"; halo.renderOrder = 5; halo.frustumCulled = false;
  }
  const kerb = boulderGeo(2, 5, 0.2); kerb.scale(0.62, 0.6, 0.62);
  crowdOf(add, kerb, mat(0xe9e5da, { tex: "rock", tm: 2, round: true }), stones).name = "guardStones";
  // fallen rock on the terraces
  for (let n = 0; n < 500 && boulders.length < 130; n++) {
    const a = r() * 6.283, d = P.floor + r() * (P.r - P.floor), x = P.x + Math.cos(a) * d, z = P.z + Math.sin(a) * d, s = 0.5 + r() * r() * 1.7;
    if (roadDist(x, z) < W / 2 + 9 + s) continue;
    boulders.push([x, z, s]); obstacles.push({ x, z, r: s * 0.9, kind: "rock" });
  }
  const bm = add(new THREE.InstancedMesh(boulderGeo(3, 8), mat(0x7d6554, { tex: "rock", tm: 2.2, round: true }), boulders.length));
  boulders.forEach(([x, z, s], i) => { dummy.position.set(x, groundY(x, z) + s * 0.25, z); dummy.rotation.set(i, i * 2, i * 3); dummy.scale.set(s, s * 0.75, s); dummy.updateMatrix(); bm.setMatrixAt(i, dummy.matrix); });
  bm.castShadow = bm.receiveShadow = true;

  yield;
  // the yard: everything at [x, z] metres from its middle, turned `rot`
  const Y = P.yard, red = mat(0x9b2a22, { tex: "boards" }), white = mat(0xf0ede5, { tex: "wood", tn: 0.5 }), roof = mat(0x3c3634, { tex: "tiles" }), stone = mat(0x8d877e, { tex: "rock", tm: 2.4, round: true });
  const pane = mat(0x2a2018, { roughness: 0.1, emissive: 0xffb85c, emissiveIntensity: 1 }), wood = mat(0x6a5040, { tex: "wood", along: true });
  const stand = (g, x, z, rot, hx, hz, name) => {
    fuse(g); g.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
    g.position.set(Y.x + x, groundY(Y.x + x, Y.z + z), Y.z + z); g.rotation.y = rot; g.name = name || "mineHall"; add(g);
    obstacles.push({ x: Y.x + x, z: Y.z + z, r: Math.hypot(hx, hz), kind: "house", hx, hz, rot }); keep.push({ x: Y.x + x, z: Y.z + z, r: Math.max(hx, hz) + 4 });
  };
  // a red hall, w × l with walls h high: white corners, rows of lit windows, a pitched roof
  const hall = (x, z, rot, w, l, h) => {
    const g = new THREE.Group(), rise = w * 0.36;
    box(g, w + 0.3, 1.6, l + 0.3, 0, 0, 0, stone); box(g, w, h, l, 0, h / 2, 0, red);
    for (const a of [-1, 1]) {
      for (const b of [-1, 1]) box(g, 0.4, h, 0.4, a * w / 2, h / 2, b * l / 2, white);
      for (let q = -l / 2 + 2.6; q < l / 2 - 1.5; q += 4) { box(g, 0.12, 2, 1.5, a * (w / 2 + 0.02), h * 0.58, q, white); box(g, 0.14, 1.6, 1.1, a * (w / 2 + 0.05), h * 0.58, q, pane); }
      const R = box(g, Math.hypot(w / 2, rise) + 0.7, 0.24, l + 1, a * w / 4 * 1.04, h + rise / 2, 0, roof); R.rotation.z = -a * Math.atan2(rise, w / 2);
      box(g, 3, 3.4, 0.14, 0, 1.9, a * (l / 2 + 0.03), mat(0x33463c, { tex: "boards" })); box(g, 1.3, 1.3, 0.14, 0, h * 0.95, a * (l / 2 + 0.03), pane);
    }
    const sh = new THREE.Shape(); sh.moveTo(-w / 2, 0); sh.lineTo(w / 2, 0); sh.lineTo(0, rise);
    const gable = new THREE.ExtrudeGeometry(sh, { depth: l, bevelEnabled: false }); gable.translate(0, h, -l / 2); g.add(new THREE.Mesh(gable, red));
    stand(g, x, z, rot, w / 2 + 0.2, l / 2 + 0.2);
  };
  hall(-62, 8, 0.25, 13, 34, 6.5); hall(66, 2, -0.3, 12, 40, 6); hall(100, -34, 1.35, 10, 24, 5);
  yield;
  // the headframe over the shaft: a red tower on a broad foot, a gallery with lamps under its tall roof
  {
    const g = new THREE.Group(), H = 25;
    box(g, 12.4, 2.4, 12.4, 0, 0.2, 0, stone); box(g, 12, 9, 12, 0, 4.5, 0, red); box(g, 8.4, H - 9, 8.4, 0, 9 + (H - 9) / 2, 0, red);
    for (const a of [-1, 1]) for (const b of [-1, 1]) { box(g, 0.45, 9, 0.45, a * 6, 4.5, b * 6, white); box(g, 0.4, H - 9, 0.4, a * 4.2, 9 + (H - 9) / 2, b * 4.2, white); }
    const skirt = new THREE.Mesh(new THREE.CylinderGeometry(6, 9.1, 2.4, 4, 1), roof); skirt.rotation.y = Math.PI / 4; skirt.position.y = 10; g.add(skirt);
    box(g, 10, 0.4, 10, 0, H, 0, white); box(g, 8, 3.2, 8, 0, H + 1.8, 0, red);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(7.8, 6.5, 4), roof); cap.rotation.y = Math.PI / 4; cap.position.y = H + 6.6; g.add(cap);
    for (const q of [0, 1, 2, 3]) {
      const c = Math.round(Math.cos(q * Math.PI / 2)), n = Math.round(Math.sin(q * Math.PI / 2));
      const win = (d, u, y, w, h) => { box(g, c ? 0.12 : w + 0.4, h + 0.4, c ? w + 0.4 : 0.12, c * d - n * u, y, n * d + c * u, white); box(g, c ? 0.2 : w, h, c ? w : 0.2, c * d - n * u, y, n * d + c * u, pane); };
      for (const u of [-3.4, 0, 3.4]) win(6.02, u, 5.4, 1.2, 1.8);
      for (const y of [13.5, 17.5, 21.5]) for (const u of [-1.7, 1.7]) win(4.22, u, y, 1, 1.6);
      for (const u of [-2.4, 0, 2.4]) win(4.02, u, H + 1.9, 1.5, 1.7);
    }
    stand(g, 4, 12, 0, 6.2, 6.2, "headframe");
    addFlag(g, 0, H + 13, 0, 3, 1.9, 0); box(g, 0.16, 4.4, 0.16, 0, H + 11.2, 0, white);
  }
  yield;
  // the great water wheel that drove the pumps, turning slowly in its frame (life.wheel), and the rods to the tower
  {
    const g = new THREE.Group(), w = new THREE.Group(), R = 7, wx = -30, wz = 16;
    for (const a of [-1, 1]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(R, 0.24, 8, 40), wood); ring.position.z = a * 0.9; w.add(ring);
      for (let k = 0; k < 6; k++) { const b = box(w, 0.26, R * 2, 0.22, 0, 0, a * 0.9, wood); b.rotation.z = k * Math.PI / 6; }
      for (const b of [-1, 1]) { const leg = box(g, 0.5, 9.6, 0.5, b * 2.3, 4.2, a * 1.9, wood); leg.rotation.z = b * 0.48; }
    }
    for (let k = 0; k < 28; k++) { const a = k / 28 * Math.PI * 2, b = box(w, 1, 0.1, 1.8, Math.cos(a) * R, Math.sin(a) * R, 0, wood); b.rotation.z = a; }
    const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 4.6, 12), wood); axle.rotation.x = Math.PI / 2; w.add(axle);
    stand(g, wx, wz, 0, 7.4, 2.4, "wheelFrame");
    // the turning wheel as one mesh (fuse() leaves slanting parts alone)
    const parts = w.children.slice().map((o) => { o.updateMatrix(); w.remove(o); return o.geometry.applyMatrix4(o.matrix); });
    const all = new THREE.Mesh(mergeGeo(parts), wood); all.castShadow = true; w.add(all);
    w.position.y = 8; g.add(w); life.wheel = w;
    for (const y of [8.4, 9.3]) box(g, 26, 0.2, 0.2, 14.5, y, -2.2, wood);
  }
  yield;
  // ore wagons on their rails between the halls
  {
    const g = new THREE.Group(), iron = mat(0x4a4744, { roughness: 0.6 }), ore = mat(0xa8683a, { tex: "rock", tm: 1.4, round: true });
    for (const a of [-0.45, 0.45]) box(g, 46, 0.14, 0.09, 0, 0.12, a, iron);
    for (let q = -22; q <= 22; q += 1.1) box(g, 0.24, 0.1, 1.7, q, 0.03, 0, wood);
    for (let k = 0; k < 5; k++) {
      const x = -9 + k * 3.1, heap = new THREE.Mesh(boulderGeo(2, 3 + k, 0.4), ore); heap.scale.set(1.15, 0.6, 0.7); heap.position.set(x, 1.45, 0); g.add(heap);
      box(g, 2.5, 1, 1.5, x, 0.95, 0, wood); for (const a of [-0.8, 0.8]) for (const b of [-0.5, 0.5]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.27, 0.12, 12), iron); c.rotation.x = Math.PI / 2; c.position.set(x + a, 0.4, b); g.add(c); }
    }
    stand(g, 20, -22, 0.12, 23, 0.9, "oreWagons");
  }
  yield;
  // the roasting heaps: ore that smoulders for weeks, a red glow under the smoke
  const soft = softDot(), coal = mat(0x2c2320, { tex: "rock", tm: 1.6, round: true, emissive: 0xff4a10, emissiveIntensity: 0.22 });
  for (const [x, z, s] of [[-96, -20, 1], [-108, -4, 0.8], [38, 30, 0.9], [104, 6, 1]]) {
    const px = Y.x + x, pz = Y.z + z, y = groundY(px, pz), h = add(new THREE.Mesh(boulderGeo(3, 9, 0.3), coal));
    h.position.set(px, y + 0.4, pz); h.scale.set(4.4 * s, 2.1 * s, 3.8 * s); h.castShadow = true; h.name = "roastHeap";
    obstacles.push({ x: px, z: pz, r: 4 * s, kind: "rock" }); keep.push({ x: px, z: pz, r: 8 });
    const glow = add(new THREE.Sprite(new THREE.SpriteMaterial({ map: soft, color: 0xff6a20, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false })));
    glow.position.set(px, y + 2, pz); glow.scale.set(17 * s, 10 * s, 1); glow.renderOrder = 5;
    for (let i = 0; i < 5; i++) {
      const m = add(new THREE.Sprite(new THREE.SpriteMaterial({ map: soft, color: 0x6a5a5c, transparent: true, opacity: 0, depthWrite: false })));
      life.smoke.push({ m, x: px, y: y + 2, z: pz, ph: i / 5 + x * 0.01 });
    }
  }
}
// @license-end
