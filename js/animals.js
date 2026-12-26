// @license magnet:?xt=urn:btih:1f739d935676111cfff4b4693e3816e664797050&dn=gpl-3.0.txt GPL-3.0
// Svenska Rallyt: more animals than the moose, the reindeer (world.js) and the sheep (island.js), called from
// buildWorld(). None of it uses rnd(). In LEVELS: wild { kind: how many groups, … } (WILD below: they wander beside the
// road and run from a car, as every walker() does), pasture [[lap fraction, side, kind, how many], …] (cows, horses, goats
// or sheep in a field with a fence round it, and a farmer), swans and seals (how many families on open water, how many
// rocks along the sea). Gulls fly wherever there is a sea and daylight. All shapes are made in code.

const SHAPES = {}; // kind: { body, head, legs: [front, back] }, made once
const MUZZLE = 0x1c1614, HOOF = 0x241d18;
// a smooth trunk: rings [z, height, half width, half height] from the tail to the chest, closed at both ends
function trunk(rings, across = 18) {
  const c = rings.map((q) => new THREE.Vector4(...q)), N = (c.length - 1) * 4, pos = [], idx = [];
  const at = (u, k) => { const i = Math.min(c.length - 2, Math.floor(u)), f = u - i, q = [-1, 0, 1, 2].map((j) => c[Math.max(0, Math.min(c.length - 1, i + j))].getComponent(k)); return 0.5 * (2 * q[1] + (q[2] - q[0]) * f + (2 * q[0] - 5 * q[1] + 4 * q[2] - q[3]) * f * f + (3 * q[1] - q[0] - 3 * q[2] + q[3]) * f ** 3); };
  for (let i = 0; i <= N; i++) { const u = i / 4, [z, y, w, h] = [0, 1, 2, 3].map((k) => at(u, k)); for (let j = 0; j < across; j++) { const a = j / across * Math.PI * 2; pos.push(Math.cos(a) * Math.max(0, w), y + Math.sin(a) * Math.max(0, h), z); } }
  for (let i = 0; i < N; i++) for (let j = 0; j < across; j++) { const a = i * across + j, b = i * across + (j + 1) % across; idx.push(a, b, a + across, b, b + across, a + across); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
// a dog-like animal: c coat, l belly and cheeks, d legs, t the tail's tip; bushy the tail, snout how long, ear how tall
function canine(c, l, d, t, bushy, snout, ear) {
  const tail = ball(0.075 * bushy, 0.08 * bushy, 0.27); tail.rotateX(-0.45); tail.translate(0, 0.44, -0.6);
  const tip = ball(0.055 * bushy, 0.06 * bushy, 0.11); tip.rotateX(-0.45); tip.translate(0, 0.33, -0.81);
  const head = [[limb(0.09, 0.12, 0.34).rotateX(0.8).translate(0, 0.02, 0.02), c], [ball(0.115, 0.11, 0.13, 0, 0.16, 0.17), c], [ball(0.085, 0.06, 0.1, 0, 0.1, 0.22), l], [limb(0.03, 0.06, snout).rotateX(1.62).translate(0, 0.125, 0.24 + snout * 0.42), l], [ball(0.024, 0.022, 0.024, 0, 0.13, 0.25 + snout * 0.88, 8), MUZZLE]];
  for (const k of [-1, 1]) head.push([new THREE.ConeGeometry(0.05, ear, 5).rotateZ(-k * 0.2).translate(k * 0.075, 0.25 + ear * 0.3, 0.13), d], [ball(0.016, 0.018, 0.014, k * 0.06, 0.185, 0.275, 6), 0x120d08]);
  const leg = (back) => mergeGeo([[limb(back ? 0.08 : 0.06, 0.035, 0.3, 0, -0.08, 0), back ? c : d], [limb(0.032, 0.025, 0.26, 0, -0.3, back ? -0.03 : 0), d], [ball(0.035, 0.025, 0.055, 0, -0.42, back ? -0.01 : 0.02, 7), d]]);
  return {
    body: [[trunk([[-0.49, 0.55, 0, 0], [-0.44, 0.55, 0.09, 0.11], [-0.3, 0.55, 0.125, 0.15], [-0.05, 0.57, 0.115, 0.135], [0.2, 0.555, 0.14, 0.18], [0.37, 0.57, 0.11, 0.15], [0.46, 0.59, 0, 0]]), c], [ball(0.1, 0.1, 0.25, 0, 0.465, 0.15), l], [ball(0.09, 0.12, 0.09, 0, 0.55, 0.38), l], [tail, c], [tip, t]],
    head, at: [0, 0.66, 0.36], leg: [leg(0), leg(1)], legs: [[-0.08, 0.44, 0.27], [0.08, 0.44, 0.27], [-0.08, 0.44, -0.32], [0.08, 0.44, -0.32]]
  };
}
// a dog: the same animal with the curled tail of a spitz, a part of its own so that it can wag
function hound(c, l, d, t) {
  const q = canine(c, l, d, t, 1, 0.13, 0.11); q.body = q.body.slice(0, 3);
  q.tail = [[new THREE.TorusGeometry(0.1, 0.045, 7, 12, 4.4).rotateZ(-1.1).rotateY(Math.PI / 2).translate(0, 0.09, 0.02), c], [ball(0.05, 0.05, 0.05, 0, 0.1, 0.1, 8), t]];
  return q;
}
// Dogs among the spectators and beside the farmers (life.dogs), one with every ninth who has room for it: always on the
// same side of the fence as its people, so no car can reach one. It wags its tail, looks at a car that comes by and bounces.
const DOG_FAR = 140;
function crowdDogs(list, add) {
  life.dogs = [];
  list.forEach((p, i) => {
    if (p.go || (p.o ? !p.dogs : i % 9 !== 4)) return; // (those on the market have their own: marketFolk())
    const c = Math.cos(p.face), s = Math.sin(p.face), n = life.dogs.length;
    for (const k of [1, -1]) {
      const x = p.x + c * 0.62 * k + s * 0.15, z = p.z - s * 0.62 * k + c * 0.15;
      if (list.some((q) => q !== p && Math.hypot(q.x - x, q.z - z) < 0.75) || life.dogs.some((d) => Math.hypot(d.x - x, d.z - z) < 0.9)) continue;
      const d = beastGroup("dog" + n % DOGS.length, DOGS[n % DOGS.length], 0, 0, 0.85 + (i * 7 % 5) * 0.06), y = groundY(x, z);
      d.g.name = "dog"; d.g.position.set(x, y, z); d.g.rotation.y = p.face + ((i % 5) - 2) * 0.25; add(d.g);
      life.dogs.push(Object.assign(d, { x, y, z, ph: i * 2.399, p })); return;
    }
  });
}
function stepDogs(t, cx, cz) {
  for (const d of life.dogs) {
    d.g.visible = Math.hypot(d.x - camera.position.x, d.z - camera.position.z) < DOG_FAR; if (!d.g.visible) continue;
    const glad = Math.max(0, Math.min(1, (45 - Math.hypot(d.x - cx, d.z - cz)) / 20)), to = Math.atan2(cx - d.x, cz - d.z) - d.g.rotation.y, idle = 0.5 * Math.sin(t * 0.5 + d.ph);
    d.tail.rotation.z = Math.sin(t * (7 + 7 * glad) + d.ph) * (0.25 + 0.3 * glad);
    d.head.rotation.y = idle + (Math.max(-1.1, Math.min(1.1, Math.atan2(Math.sin(to), Math.cos(to)))) - idle) * glad;
    const up = glad * Math.max(0, Math.sin(t * 10 + d.ph)); d.g.position.y = d.y + up * 0.1; d.g.rotation.x = -up * 0.16;
  }
}
// a hare or a rabbit: c its coat, l its belly, ear how long its ears are
function hare(c, l, ear) {
  const e = 0x2c241e, head = [[ball(0.062, 0.068, 0.09, 0, 0.04, 0.05, 10), c], [ball(0.04, 0.038, 0.04, 0, 0.02, 0.125, 8), l]];
  for (const k of [-1, 1]) head.push([ball(0.024, 0.13 * ear, 0.034, 0, 0.13 * ear, 0, 8).rotateX(-0.3).rotateZ(-k * 0.16).translate(k * 0.03, 0.07, 0.02), c], [ball(0.018, 0.03 * ear, 0.026, 0, 0.245 * ear, 0, 6).rotateX(-0.3).rotateZ(-k * 0.16).translate(k * 0.03, 0.07, 0.02), e], [ball(0.013, 0.015, 0.013, k * 0.052, 0.055, 0.075, 6), 0x120d08]);
  return {
    body: [[trunk([[-0.27, 0.22, 0, 0], [-0.23, 0.22, 0.08, 0.1], [-0.1, 0.24, 0.125, 0.155], [0.06, 0.23, 0.1, 0.12], [0.18, 0.25, 0.07, 0.09], [0.23, 0.27, 0, 0]], 12), c], [ball(0.07, 0.06, 0.16, 0, 0.16, 0, 10), l], [ball(0.05, 0.055, 0.05, 0, 0.25, -0.26, 8), l]], head, at: [0, 0.31, 0.19],
    leg: [mergeGeo([[limb(0.032, 0.02, 0.2, 0, -0.08, 0), c], [ball(0.022, 0.016, 0.045, 0, -0.17, 0.02, 6), l]]), mergeGeo([[ball(0.05, 0.085, 0.09, 0, -0.03, 0, 8), c], [ball(0.028, 0.02, 0.1, 0, -0.17, 0.04, 6), l]])], legs: [[-0.045, 0.19, 0.15], [0.045, 0.19, 0.15], [-0.07, 0.19, -0.13], [0.07, 0.19, -0.13]]
  };
}
// a deer: c its coat, l its muzzle, rump the light patch behind, antler "roe", "fallow", "red" or none, spots on its back
function deer(c, l, rump, antler, spots) {
  const horn = 0x6d5238, head = [[limb(0.065, 0.1, 0.46).rotateX(0.55).translate(0, 0.14, 0.08), c], [ball(0.07, 0.075, 0.12, 0, 0.36, 0.26, 10), c], [ball(0.045, 0.045, 0.08, 0, 0.33, 0.37, 8), l], [ball(0.026, 0.022, 0.02, 0, 0.34, 0.445, 6), MUZZLE]];
  // a point of an antler from a to b (k: its side)
  const tine = (k, a, b, w) => { const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), g = limb(w * 0.55, w, d.length()); g.applyMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(d.x * k, d.y, d.z).normalize()))); g.translate((a[0] + b[0]) / 2 * k, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); head.push([g, horn]); };
  for (const k of [-1, 1]) {
    head.push([ball(0.03, 0.1, 0.045, 0, 0.08, 0, 8).rotateZ(-k * 0.75).translate(k * 0.05, 0.4, 0.2), c], [ball(0.015, 0.018, 0.015, k * 0.06, 0.38, 0.3, 6), 0x120d08]);
    if (antler === "roe") { tine(k, [0.035, 0.42, 0.23], [0.06, 0.62, 0.23], 0.014); tine(k, [0.05, 0.53, 0.23], [0.055, 0.58, 0.29], 0.009); }
    if (antler) { if (antler !== "roe") { tine(k, [0.03, 0.41, 0.22], [0.13, 0.6, 0.1], 0.018); tine(k, [0.04, 0.44, 0.21], [0.07, 0.49, 0.36], 0.011); } }
    if (antler === "red") { tine(k, [0.13, 0.6, 0.1], [0.16, 0.86, 0.06], 0.016); tine(k, [0.12, 0.58, 0.11], [0.17, 0.65, 0.25], 0.011); tine(k, [0.155, 0.8, 0.07], [0.22, 0.93, 0.13], 0.011); tine(k, [0.15, 0.78, 0.07], [0.12, 0.93, -0.04], 0.011); }
    if (antler === "fallow") { tine(k, [0.13, 0.6, 0.1], [0.17, 0.72, 0.04], 0.017); head.push([ball(0.022, 0.15, 0.075, 0, 0, 0, 9).rotateX(-0.45).rotateZ(-k * 0.2).translate(k * 0.19, 0.8, 0.0), horn]); for (const q of [0, 1, 2]) tine(k, [0.19, 0.76 + q * 0.06, -0.06 - q * 0.02], [0.2, 0.8 + q * 0.09, -0.14 - q * 0.015], 0.009); }
  }
  const leg = (b) => mergeGeo([[limb(b ? 0.085 : 0.06, 0.03, 0.32, 0, -0.08, 0), c], [limb(0.025, 0.018, 0.36, 0, -0.36, b ? -0.02 : 0), c], [ball(0.025, 0.025, 0.035, 0, -0.545, b ? -0.01 : 0.01, 6), HOOF]]);
  return {
    body: [[trunk([[-0.51, 0.74, 0, 0], [-0.46, 0.74, 0.1, 0.12], [-0.3, 0.73, 0.145, 0.17], [-0.05, 0.72, 0.145, 0.165], [0.2, 0.71, 0.145, 0.185], [0.38, 0.75, 0.1, 0.14], [0.46, 0.78, 0, 0]], spots ? 30 : 18), c], [ball(0.1, 0.12, 0.06, 0, 0.75, -0.465, 10), rump], ...(antler === "roe" ? [] : [[ball(0.022, 0.09, 0.02, 0, 0.72, -0.53, 7), 0x3a2c22]])],
    paint: spots && ((x, y, z) => (z > -0.42 && y < 0.64 ? 0xe8d8bc : z > -0.42 && z < 0.36 && y > 0.7 && Math.sin(z * 58 + (Math.round(y * 14) % 2) * 3) * Math.sin(y * 62) > 0.35 ? 0xf6efe0 : null)),
    head, at: [0, 0.82, 0.36], leg: [leg(0), leg(1)], legs: [[-0.08, 0.56, 0.27], [0.08, 0.56, 0.27], [-0.08, 0.57, -0.33], [0.08, 0.57, -0.33]]
  };
}
// a lynx: long legs, higher behind, a stump of a tail with a black end, a round face with whiskers and black ear tufts
function lynx() {
  const c = T.winter ? 0xa69c8c : 0xa5804f, l = 0xf0e8da, d = 0x1e1916, head = [[limb(0.08, 0.11, 0.24).rotateX(0.9).translate(0, 0.0, 0.0), c], [ball(0.115, 0.11, 0.115, 0, 0.12, 0.14), c], [ball(0.06, 0.045, 0.05, 0, 0.08, 0.235, 9), l], [ball(0.02, 0.016, 0.016, 0, 0.105, 0.283, 6), 0x6a3a30]];
  for (const k of [-1, 1]) head.push([new THREE.ConeGeometry(0.05, 0.12, 6).rotateX(Math.PI).rotateZ(-k * 0.45).translate(k * 0.092, 0.05, 0.12), T.winter ? 0xc4bcae : 0xcdb48e], [new THREE.ConeGeometry(0.042, 0.1, 6).rotateZ(-k * 0.25).translate(k * 0.075, 0.245, 0.11), c], [new THREE.ConeGeometry(0.01, 0.075, 5).rotateZ(-k * 0.25).translate(k * 0.094, 0.32, 0.11), d], [ball(0.017, 0.016, 0.012, k * 0.05, 0.14, 0.243, 6), 0xd8b040], [ball(0.008, 0.013, 0.008, k * 0.05, 0.14, 0.253, 6), 0x0c0a08]);
  const leg = (b) => mergeGeo([[limb(b ? 0.095 : 0.065, 0.045, 0.32, 0, -0.08, 0), c], [limb(0.042, 0.036, 0.26, 0, -0.32, b ? -0.03 : 0), c], [ball(0.052, 0.032, 0.075, 0, -0.45, b ? -0.01 : 0.02, 8), l]]);
  return {
    body: [[trunk([[-0.47, 0.6, 0, 0], [-0.42, 0.6, 0.09, 0.11], [-0.28, 0.6, 0.125, 0.15], [-0.03, 0.57, 0.115, 0.13], [0.2, 0.56, 0.125, 0.155], [0.35, 0.58, 0.1, 0.13], [0.44, 0.6, 0, 0]], 30), c], [ball(0.045, 0.045, 0.09, 0, 0.62, -0.49, 8), c], [ball(0.043, 0.043, 0.045, 0, 0.61, -0.565, 8), d]],
    paint: (x, y, z) => (y < 0.47 ? l : Math.sin(z * 47 + y * 9) * Math.sin(y * 41 + z * 7) > 0.55 ? 0x4e3a28 : null),
    head, at: [0, 0.68, 0.36], leg: [leg(0), leg(1)], legs: [[-0.08, 0.47, 0.25], [0.08, 0.47, 0.25], [-0.08, 0.47, -0.3], [0.08, 0.47, -0.3]]
  };
}
// r: how wide it is to a car, m: its weight (kg), R: how far it wanders, off: how far from the road's edge it stands,
// small: drawn up to so many metres, herd: [fewest, most], dip: how deep its head goes to the ground, hop: it bounds
// Only where the animal really lives: see docs/wildlife.md, which a test compares with LEVELS.
const WILD = {
  fox: { r: 0.35, m: 8, R: 14, off: [9, 18], small: 190, herd: [1, 1], speed: 1.6, dip: 0.8, size: 0.8, make: () => canine(0xc8622a, 0xf2e9dc, 0x33231c, 0xf6f1e8, 1.5, 0.15, 0.13) },
  arcticfox: { r: 0.35, m: 6, R: 14, off: [9, 18], small: 190, herd: [1, 2], speed: 1.6, dip: 0.8, size: 0.72, make: () => canine(0xeef1f4, 0xfafbfc, 0xe2e6ea, 0xf4f6f8, 1.7, 0.1, 0.08) },
  wolf: { r: 0.5, m: 42, R: 16, off: [13, 26], small: 260, herd: [3, 4], speed: 1.8, dip: 0.6, size: 1.4, make: () => canine(0x7d766c, 0xcfc6b6, 0x8f8674, 0x34302c, 1.05, 0.17, 0.1) },
  // the mountain hare, white in winter; the brown hare of the south stays brown; the rabbit has short ears
  hare: { r: 0.25, m: 4, R: 10, off: [8, 15], small: 130, herd: [1, 2], speed: 1.5, dip: 0.35, hop: 0.22, size: 1, make: () => (T.winter ? hare(0xf0f3f6, 0xffffff, 1) : hare(0x94785a, 0xd8c8b0, 1)) },
  brownhare: { r: 0.25, m: 4, R: 10, off: [8, 15], small: 130, herd: [1, 2], speed: 1.5, dip: 0.35, hop: 0.22, size: 1.05, make: () => hare(0xa07a4c, 0xe6d8c0, 1.1) },
  rabbit: { r: 0.2, m: 2, R: 8, off: [8, 15], small: 110, herd: [3, 5], speed: 1.2, dip: 0.3, hop: 0.16, size: 0.78, make: () => hare(0x8a7a66, 0xd6ccbc, 0.62) },
  roe: { r: 0.45, m: 25, R: 14, off: [10, 24], small: 240, herd: [2, 3], speed: 1.5, dip: 1.25, size: 1, make: () => deer(T.autumn || T.winter ? 0x86705a : 0xb06a3a, 0xe2cfb4, 0xf8f4ea, "roe") },
  // one in three has antlers: the fallow buck broad ones, the red stag tall ones with many points
  fallow: { r: 0.5, m: 60, R: 14, off: [11, 24], small: 280, herd: [4, 6], speed: 1.4, dip: 1.25, size: 1.2, kinds: 3, make: (n) => deer(T.autumn || T.winter ? 0x7a6450 : 0xb8733c, 0xe8d8bc, 0xf8f4ea, n ? "" : "fallow", !(T.autumn || T.winter)) },
  red: { r: 0.65, m: 130, R: 15, off: [13, 26], small: 320, herd: [3, 5], speed: 1.4, dip: 1.25, size: 1.6, kinds: 3, make: (n) => deer(T.autumn || T.winter ? 0x6e503a : 0x94512c, 0xb89a78, 0xd8b888, n ? "" : "red") },
  lynx: { r: 0.4, m: 20, R: 13, off: [12, 22], small: 220, herd: [1, 2], young: 0.6, speed: 1.4, dip: 0.35, size: 1.15, make: () => lynx() },
  boar: { // a wild boar: high in front, a wedge of a head; the young ones that follow her are smaller
    r: 0.6, m: 90, R: 12, off: [11, 24], small: 220, herd: [3, 5], young: 0.42, speed: 1.2, dip: 0.55, size: 1.05, make: () => {
      const c = 0x4a3f36, d = 0x2d2621, head = [[ball(0.17, 0.2, 0.22, 0, 0, 0.04), c], [limb(0.055, 0.15, 0.48).rotateX(1.75).translate(0, -0.05, 0.3), c], [ball(0.058, 0.055, 0.025, 0, -0.095, 0.53, 9), 0x7a5a50]];
      for (const k of [-1, 1]) head.push([new THREE.ConeGeometry(0.06, 0.16, 5).rotateZ(-k * 0.45).translate(k * 0.12, 0.2, 0.05), d], [new THREE.ConeGeometry(0.012, 0.08, 5).rotateZ(-k * 0.5).translate(k * 0.07, -0.06, 0.42), 0xf0e8d8], [ball(0.016, 0.018, 0.016, k * 0.1, 0.05, 0.22, 6), 0x0c0a08]);
      const leg = mergeGeo([[limb(0.085, 0.045, 0.3, 0, -0.08, 0), c], [limb(0.038, 0.03, 0.2, 0, -0.27, 0), d], [ball(0.035, 0.03, 0.045, 0, -0.355, 0.01, 6), HOOF]]);
      return { body: [[trunk([[-0.65, 0.54, 0, 0], [-0.59, 0.54, 0.11, 0.13], [-0.4, 0.55, 0.18, 0.2], [-0.1, 0.55, 0.21, 0.25], [0.22, 0.59, 0.22, 0.31], [0.45, 0.6, 0.18, 0.24], [0.56, 0.6, 0, 0]]), c], [ball(0.05, 0.1, 0.42, 0, 0.82, 0.1), d], [limb(0.014, 0.018, 0.24, 0, 0.48, -0.65), d]], head, at: [0, 0.6, 0.5], leg: [leg, leg], legs: [[-0.12, 0.38, 0.28], [0.12, 0.38, 0.28], [-0.12, 0.38, -0.4], [0.12, 0.38, -0.4]] };
    }
  },
  bear: {
    r: 0.95, m: 190, R: 16, off: [15, 28], small: 320, herd: [1, 2], young: 0.5, speed: 1.1, dip: 0.7, size: 1.15, make: () => {
      const c = 0x5a3c26, l = 0x8a6644, d = 0x3c2719, head = [[limb(0.2, 0.28, 0.5).rotateX(1.1).translate(0, -0.02, 0.05), c], [ball(0.2, 0.19, 0.22, 0, 0.08, 0.3), c], [limb(0.075, 0.12, 0.28).rotateX(1.65).translate(0, 0.02, 0.5), l], [ball(0.045, 0.035, 0.03, 0, 0.055, 0.63, 8), MUZZLE]];
      for (const k of [-1, 1]) head.push([ball(0.065, 0.07, 0.035, k * 0.155, 0.25, 0.24, 10), d], [ball(0.018, 0.02, 0.016, k * 0.085, 0.13, 0.485, 6), 0x0c0a08]);
      const leg = (b) => mergeGeo([[limb(0.17, 0.115, 0.52, 0, -0.14, 0), b ? c : d], [limb(0.12, 0.1, 0.26, 0, -0.4, 0), d], [ball(0.115, 0.06, 0.17, 0, -0.5, 0.05, 10), d]]);
      return { body: [[trunk([[-0.86, 0.82, 0, 0], [-0.78, 0.83, 0.23, 0.26], [-0.5, 0.84, 0.35, 0.38], [-0.1, 0.84, 0.385, 0.4], [0.22, 0.92, 0.37, 0.44], [0.44, 0.96, 0.32, 0.4], [0.68, 0.96, 0.2, 0.25], [0.78, 0.96, 0, 0]]), c], [ball(0.07, 0.08, 0.06, 0, 0.95, -0.85, 8), c]], head, at: [0, 0.98, 0.66], leg: [leg(0), leg(1)], legs: [[-0.21, 0.56, 0.42], [0.21, 0.56, 0.42], [-0.21, 0.56, -0.5], [0.21, 0.56, -0.5]] };
    }
  },
  crane: { // a crane on its long legs: grey, a black and white neck, a red crown and a bustle of dark feathers
    r: 0.3, m: 6, R: 12, off: [12, 30], small: 240, herd: [2, 4], speed: 0.9, dip: 2.1, size: 1, make: () => {
      const c = 0x9aa2a8, d = 0x2b2d31, w = 0xf2f2ee, leg = mergeGeo([[limb(0.03, 0.013, 0.36, 0, -0.1, 0), c], [limb(0.013, 0.011, 0.42, 0, -0.42, 0), d], [ball(0.03, 0.01, 0.06, 0, -0.62, 0.03, 6), d]]);
      const head = [[limb(0.032, 0.05, 0.34, 0, 0.13, 0.03), d], [limb(0.028, 0.032, 0.24, 0, 0.38, 0.03), w], [ball(0.036, 0.038, 0.06, 0, 0.51, 0.06, 9), d], [ball(0.026, 0.014, 0.034, 0, 0.545, 0.05, 7), 0xc8281e], [new THREE.ConeGeometry(0.016, 0.15, 6).rotateX(1.65).translate(0, 0.5, 0.18), 0xa89a70]];
      return { body: [[trunk([[-0.42, 0.74, 0, 0], [-0.36, 0.75, 0.05, 0.05], [-0.18, 0.8, 0.11, 0.115], [0.04, 0.82, 0.135, 0.14], [0.2, 0.86, 0.09, 0.1], [0.3, 0.92, 0, 0]], 14), c], [ball(0.09, 0.14, 0.1, 0, 0.7, -0.35), d], [ball(0.06, 0.1, 0.07, 0, 0.9, 0.23), c]], head, at: [0, 0.92, 0.25], leg: [leg, leg], legs: [[-0.05, 0.64, 0], [0.05, 0.64, 0]] };
    }
  }
};
// what a farmer keeps in a field
const FARM = {
  goat: { // horns that bend back, a beard and a short tail that stands up
    r: 0.5, m: 55, R: 8, small: 300, speed: 0.9, dip: 0.95, size: 1, kinds: 3, make: (n) => {
      const c = [0xf0ebe0, 0x8a5a38, 0x5e5850][n], l = [0xf0ebe0, 0x2c221c, 0xeee6d8][n], horn = 0x5c4c3c;
      const head = [[limb(0.075, 0.12, 0.36).rotateX(0.6).translate(0, 0.08, 0.04), c], [ball(0.075, 0.085, 0.11, 0, 0.25, 0.19, 11), c], [limb(0.042, 0.068, 0.2).rotateX(2.05).translate(0, 0.2, 0.3), l], [ball(0.043, 0.036, 0.036, 0, 0.155, 0.385, 8), l], [new THREE.ConeGeometry(0.028, 0.14, 6).rotateX(Math.PI).translate(0, 0.07, 0.33), l]];
      for (const k of [-1, 1]) { head.push([ball(0.075, 0.022, 0.035, 0, 0, 0, 8).rotateZ(-k * 0.15).translate(k * 0.12, 0.27, 0.15), c], [ball(0.014, 0.016, 0.014, k * 0.066, 0.27, 0.24, 6), 0x0c0a08]); for (let j = 0; j < 4; j++) head.push([limb(0.017 - j * 0.0035, 0.021 - j * 0.0035, 0.1).rotateX(-0.25 - j * 0.38).translate(k * (0.032 + j * 0.012), 0.36 + [0, 0.085, 0.145, 0.175][j], 0.165 - [0, 0.04, 0.11, 0.195][j]), horn]); }
      const leg = (b) => mergeGeo([[limb(b ? 0.085 : 0.065, 0.034, 0.28, 0, -0.07, 0), c], [limb(0.032, 0.026, 0.26, 0, -0.29, b ? -0.02 : 0), l], [ball(0.034, 0.03, 0.045, 0, -0.425, b ? -0.01 : 0.01, 7), HOOF]]);
      return { body: [[trunk([[-0.5, 0.62, 0, 0], [-0.45, 0.63, 0.11, 0.13], [-0.28, 0.62, 0.17, 0.19], [0, 0.59, 0.19, 0.2], [0.22, 0.6, 0.16, 0.19], [0.37, 0.64, 0.1, 0.14], [0.44, 0.67, 0, 0]]), c], [ball(0.03, 0.08, 0.03, 0, 0.77, -0.47, 7).rotateX(0), c]], head, at: [0, 0.7, 0.34], leg: [leg(0), leg(1)], legs: [[-0.1, 0.45, 0.25], [0.1, 0.45, 0.25], [-0.1, 0.45, -0.32], [0.1, 0.45, -0.32]] };
    }
  },
  cow: {
    r: 0.95, m: 550, R: 9, small: 420, speed: 0.7, dip: 1.15, size: 1.05, kinds: 3, make: (n) => {
      const c = [0x9c4a26, 0x26221f, 0xeee9df][n], w = [0xf6f1e6, 0xf6f1e6, 0x3a302a][n], pink = 0xd9a08c;
      const head = [[limb(0.17, 0.25, 0.6).rotateX(1.05).translate(0, 0, 0.1), c], [ball(0.14, 0.17, 0.2, 0, 0.13, 0.42), c], [limb(0.095, 0.13, 0.36).rotateX(2.1).translate(0, 0.02, 0.58), c], [ball(0.06, 0.13, 0.05, 0, 0.13, 0.605, 10).rotateX(0), w], [ball(0.105, 0.085, 0.09, 0, -0.075, 0.71, 12), pink]];
      for (const k of [-1, 1]) head.push([ball(0.12, 0.045, 0.065, 0, 0, 0, 9).rotateZ(k * -0.2).translate(k * 0.24, 0.17, 0.36), c], [limb(0.014, 0.03, 0.17).rotateZ(-k * 0.75).translate(k * 0.14, 0.33, 0.4), 0xe4dac4], [ball(0.022, 0.026, 0.022, k * 0.125, 0.15, 0.53, 7), 0x0c0a08]);
      const leg = (b) => mergeGeo([[limb(b ? 0.16 : 0.12, 0.065, 0.46, 0, -0.1, 0), c], [limb(0.06, 0.05, 0.42, 0, -0.44, b ? -0.03 : 0), w], [ball(0.065, 0.05, 0.085, 0, -0.665, b ? -0.01 : 0.02, 8), HOOF]]);
      return {
        body: [[trunk([[-1.12, 1.08, 0, 0], [-1.06, 1.08, 0.24, 0.25], [-0.76, 1.07, 0.35, 0.37], [-0.3, 1.0, 0.41, 0.43], [0.15, 1.0, 0.4, 0.42], [0.55, 1.03, 0.33, 0.42], [0.86, 1.1, 0.24, 0.32], [1.0, 1.14, 0, 0]], 28), c],
          [ball(0.15, 0.12, 0.18, 0, 0.66, -0.58, 10), pink], [limb(0.022, 0.03, 0.85, 0, 0.92, -1.12), c], [ball(0.05, 0.12, 0.05, 0, 0.5, -1.12, 8), w]],
        // the patches: painted on by a pattern of the place on its body, white below
        paint: (x, y, z) => (y < 0.74 && y > 0.6 || Math.sin(x * 5.1 + z * 4.3 + 1) + Math.sin(z * 6.7 - y * 5 + n * 2) + 0.6 * Math.sin(y * 9 + x * 8) > 1.05 ? w : null),
        head, at: [0, 1.16, 0.92], leg: [leg(0), leg(1)], legs: [[-0.2, 0.71, 0.62], [0.2, 0.71, 0.62], [-0.2, 0.71, -0.75], [0.2, 0.71, -0.75]]
      };
    }
  },
  horse: {
    r: 0.8, m: 420, R: 10, small: 420, speed: 1, dip: 1.5, size: 1, kinds: 3, make: (n) => {
      const c = [0x8a4526, 0xc19a62, 0x4a2f20][n], h = [0xd9b98a, 0x3a2a1e, 0x1f1713][n], w = 0xf0e8da;
      const head = [[limb(0.12, 0.22, 0.82).rotateX(0.62).translate(0, 0.26, 0.16), c], [ball(0.1, 0.14, 0.17, 0, 0.62, 0.43), c], [limb(0.07, 0.11, 0.44).rotateX(2.3).translate(0, 0.5, 0.6), c], [ball(0.072, 0.065, 0.07, 0, 0.37, 0.75, 10), h], [ball(0.028, 0.11, 0.03, 0, 0.6, 0.615, 8).rotateX(0), w]];
      for (let i = 0; i < 7; i++) head.push([ball(0.045, 0.12, 0.085, i % 2 ? 0.03 : -0.02, 0.13 + i * 0.1, -0.07 + i * 0.072, 8), h]);
      for (const k of [-1, 1]) head.push([new THREE.ConeGeometry(0.035, 0.14, 6).rotateZ(-k * 0.12).translate(k * 0.065, 0.81, 0.38), c], [ball(0.02, 0.025, 0.02, k * 0.092, 0.65, 0.52, 7), 0x0c0a08]);
      const leg = (b) => mergeGeo([[limb(b ? 0.15 : 0.11, 0.06, 0.46, 0, -0.08, 0), c], [limb(0.055, 0.042, 0.42, 0, -0.45, b ? -0.03 : 0), n ? h : c], [ball(0.055, 0.05, 0.075, 0, -0.69, b ? -0.01 : 0.02, 8), HOOF]]);
      const tail = limb(0.1, 0.05, 0.8).rotateX(0.16).translate(0, 0.86, -0.98);
      return { body: [[trunk([[-0.95, 1.1, 0, 0], [-0.89, 1.1, 0.19, 0.22], [-0.6, 1.09, 0.29, 0.34], [-0.15, 1.03, 0.29, 0.32], [0.3, 1.04, 0.28, 0.34], [0.62, 1.1, 0.21, 0.3], [0.78, 1.14, 0, 0]], 22), c], [tail, h]], head, at: [0, 1.2, 0.66], leg: [leg(0), leg(1)], legs: [[-0.14, 0.74, 0.52], [0.14, 0.74, 0.52], [-0.15, 0.74, -0.6], [0.15, 0.74, -0.6]] };
    }
  }
};
// the shapes of a kind, as { body, head, legs, at, geo } with one geometry each; key: a white hare is not a brown one
function beastShape(kind, d, n) {
  const key = kind + n + (T.winter ? "w" : T.autumn ? "a" : "");
  if (!SHAPES[key]) { const q = d.make(n); const first = q.body[0][0].index.count, body = mergeGeo(q.body);
    if (q.paint) { const p = body.attributes.position, c = body.attributes.color, k = new THREE.Color(); for (let i = 0; i < first; i++) { const w = q.paint(p.getX(i), p.getY(i), p.getZ(i)); if (w != null) { k.setHex(w); c.setXYZ(i, k.r, k.g, k.b); } } } // (the trunk only: it comes first)
    SHAPES[key] = { body, head: mergeGeo(q.head), leg: q.leg, legs: q.legs, at: q.at, tail: q.tail && mergeGeo(q.tail) }; }
  return SHAPES[key];
}
// an animal as a group with a body, a head that turns and legs that walk, not yet in the world; shade makes no two alike
function beastGroup(kind, d, n, shade, size) {
  const q = beastShape(kind, d, n), g = new THREE.Group(), head = new THREE.Group(), legs = [], coat = mat([0xffffff, 0xebe2d6, 0xf6efe4, 0xd9cfc2][shade % 4], { vertexColors: true, tex: "fur", tm: 0.45, tn: 0.45, round: true });
  const put = (geo, to) => { const o = new THREE.Mesh(geo, coat); o.castShadow = true; to.add(o); };
  put(q.body, g); head.position.set(...q.at); g.add(head); put(q.head, head);
  q.legs.forEach((p, i) => { const l = new THREE.Group(); l.position.set(...p); g.add(l); legs.push(l); put(q.leg[i > 1 ? 1 : 0], l); });
  let tail = null; if (q.tail) { tail = new THREE.Group(); tail.position.set(0, 0.6, -0.44); g.add(tail); put(q.tail, tail); } // a tail that wags
  g.scale.setScalar(d.size * size); g.name = kind;
  return { g, head, legs, tail };
}
function placeBeast(kind, d, x, z, turn, n, size = 1) {
  const a = beastGroup(kind, d, d.kinds ? n % d.kinds : 0, n, size), o = { x, z, r: d.r * size, kind: "elk", m: d.m * size };
  a.g.position.set(x, groundY(x, z), z); a.g.rotation.y = turn; world.add(a.g); obstacles.push(o);
  return Object.assign(a, { o, small: d.small, dip: d.dip, hop: d.hop });
}

// The wild ones, along the whole road (T.wild). Placed last of all, so nothing else changes its place for them.
function* placeWild(env) {
  const r = ownRnd(8100 + T.seed), { sm, wet, corr, dam, free } = env; let n = 0;
  // apart from what stands there (the crowds, houses and rocks), and not under a spruce where you would not see it
  const open = (x, z, gap) => obstacles.every((o) => (o.x - x) ** 2 + (o.z - z) ** 2 > ((o.kind === "tree" ? gap : 3) + (o.hx ? Math.max(o.hx, o.hz) : Math.min(o.r, 6))) ** 2);
  for (const kind in T.wild) {
    const d = WILD[kind], [a, b] = d.off;
    for (let c = 0, tries = 0; c < T.wild[kind] && tries < 60 * T.wild[kind] + 200; tries++) {
      if (tries % 8 === 0) yield;
      // spread over the road: each group has a stretch of its own to look for a place in, and when that is full the whole road
      const i = Math.floor((tries < 60 * T.wild[kind] ? (c + r()) / T.wild[kind] : r()) * M) % M, s = S[i], side = r() < 0.5 ? -1 : 1, off = (W / 2 + a + r() * (b - a)) * side, x = s.x + s.nx * off, z = s.z + s.nz * off;
      if (wet[i] || corr[i] || cityK[i] || iceK[i] || dam[i] || T.stage && i > T.fin + sm(10)) continue;
      if (roadDist(x, z) < W / 2 + a || !free(x, z, 2) || inPit(x, z) || !open(x, z, tries < 40 * T.wild[kind] ? 2.6 : 1)) continue;
      const many = d.herd[0] + Math.floor(r() * (d.herd[1] - d.herd[0] + 1));
      const trees = obstacles.filter((o) => o.kind === "tree" && Math.hypot(o.x - x, o.z - z) < d.R + 9);
      for (let j = 0; j < many; j++) {
        const q = j * 2.4 + r(), R = j ? 1.2 + d.r * 1.5 * Math.sqrt(j) : 0, px = x + Math.cos(q) * R, pz = z + Math.sin(q) * R;
        if (j && !animalOk(px, pz, W / 2 + a - 1)) continue;
        walker(Object.assign(placeBeast(kind, d, px, pz, r() * 6, n++, j && d.young ? d.young * (0.9 + r() * 0.2) : 0.92 + r() * 0.16), { trees }), d.R, W / 2 + a - 1, d.speed);
      }
      c++;
    }
  }
}

// A field with a fence round it (T.pasture [[lap fraction, side, kind, how many], …]): cows, horses, goats or sheep that stay
// in it (a.pen), a trough, a bale of hay, and the farmer by the fence. Behind where a crowd could stand, so a car meets
// the fence. The lap fraction is where to look first: it goes to the first place further on where the field fits.
const PEN_X = 15, PEN_Z = 10;
const inPen = (p, x, z) => { const dx = x - p.x, dz = z - p.z; return p.r ? dx * dx + dz * dz < p.r * p.r : Math.abs(dx * p.c - dz * p.s) < p.hx && Math.abs(dx * p.s + dz * p.c) < p.hz; };
// the nearest place inside a pen, for an animal whose walk and flight add up to one beyond the fence (stepAnimals())
function intoPen(p, x, z) {
  const dx = x - p.x, dz = z - p.z;
  if (p.r) { const d = Math.hypot(dx, dz), k = d > p.r * 0.999 ? p.r * 0.999 / d : 1; return [p.x + dx * k, p.z + dz * k]; }
  const a = Math.max(-p.hx * 0.999, Math.min(p.hx * 0.999, dx * p.c - dz * p.s)), b = Math.max(-p.hz * 0.999, Math.min(p.hz * 0.999, dx * p.s + dz * p.c));
  return [p.x + a * p.c + b * p.s, p.z - a * p.s + b * p.c];
}
function* placePastures(env, add) {
  const { clear, keep, sm, wet, corr, dam } = env, rails = [], posts = []; let n = 0;
  for (const [u, side, kind, many] of T.pasture) {
    yield;
    const r = ownRnd(4000 + T.seed + Math.round(u * 1000));
    let at = null;
    for (let k = 0; k < 24 && !at; k++) {
      const i = Math.round(u * M) + k * sm(8), s = S[i % M]; if (T.stage && i > T.fin - sm(70)) break;
      const off = (W / 2 + 12.5 + PEN_Z) * side, x = s.x + s.nx * off, z = s.z + s.nz * off, rot = Math.atan2(-s.nx * side, -s.nz * side), c = Math.cos(rot), q = Math.sin(rot);
      const to = (a, b) => [x + a * c + b * q, z - a * q + b * c]; // +b towards the road
      if ([-3, 0, 3].some((j) => { const e = (i + sm(j * 8) + M) % M; return wet[e] || corr[e] || cityK[e] || iceK[e] || dam[e]; })) continue;
      if (![[-9, 0], [0, 0], [9, 0]].every(([a, b]) => clear(...to(a, b), 10.5))) continue;
      let lo = 1e9, hi = -1e9, near = 1e9;
      for (let a = -1; a <= 1; a += 0.5) for (const b of [-1, 0, 1]) { const p = to(a * PEN_X, b * PEN_Z), y = groundY(...p); lo = Math.min(lo, y); hi = Math.max(hi, y); near = Math.min(near, roadDist(...p)); }
      if (near < W / 2 + 11.5 || hi - lo > 6) continue;
      at = { x, z, rot, c, q, to }; life.pastures.push({ x, z, rot, i: i % M, side });
    }
    if (!at) { console.error("No room for a pasture at " + u); continue; }
    const { x, z, rot, c, q, to } = at, pen = { x, z, c, s: q, hx: PEN_X - 1.2, hz: PEN_Z - 1.2 };
    for (const a of [-9, 0, 9]) keep.push({ x: to(a, 0)[0], z: to(a, 0)[1], r: 11.5 });
    keep.push({ x: to(0, 14)[0], z: to(0, 14)[1], r: 9 }); // and a view of it from the road
    const side4 = [[-PEN_X, -PEN_Z, PEN_X, -PEN_Z], [PEN_X, -PEN_Z, PEN_X, PEN_Z], [PEN_X, PEN_Z, -PEN_X, PEN_Z], [-PEN_X, PEN_Z, -PEN_X, -PEN_Z]];
    for (const [a0, b0, a1, b1] of side4) {
      const N = Math.round(Math.hypot(a1 - a0, b1 - b0) / 2.5);
      for (let j = 0; j < N; j++) {
        const p = to(a0 + (a1 - a0) * j / N, b0 + (b1 - b0) * j / N), e = to(a0 + (a1 - a0) * (j + 1) / N, b0 + (b1 - b0) * (j + 1) / N), py = groundY(...p), ey = groundY(...e), L = Math.hypot(e[0] - p[0], e[1] - p[1]), h = Math.atan2(e[0] - p[0], e[1] - p[1]), mx = (p[0] + e[0]) / 2, mz = (p[1] + e[1]) / 2;
        posts.push([p[0], py, p[1]]);
        for (const up of [0.5, 0.85, 1.2]) rails.push([mx, (py + ey) / 2 + up, mz, h, Math.atan2(py - ey, L), Math.hypot(L, py - ey)]);
        obstacles.push({ x: mx, z: mz, r: L / 2 + 0.4, kind: "rail", hx: 0.15, hz: L / 2 + 0.1, rot: h });
      }
    }
    { // the trough and a round bale to eat from
      const g = new THREE.Group(), wood = mat(0x7a6a56, { tex: "wood", along: true }), put = (geo, m, a, b, y) => { const p = to(a, b), o = new THREE.Mesh(geo, m); o.position.set(p[0], groundY(...p) + y, p[1]); o.rotation.y = rot; o.castShadow = o.receiveShadow = true; g.add(o); };
      put(new THREE.BoxGeometry(2.4, 0.5, 0.7), wood, -10, 7.6, 0.35); put(new THREE.BoxGeometry(2.2, 0.04, 0.5), mat(0x4a7088, { roughness: 0.15 }), -10, 7.6, 0.6);
      const bale = new THREE.CylinderGeometry(0.75, 0.75, 1.2, 20); bale.rotateZ(Math.PI / 2); put(bale, mat(0xcbb068, { tex: "straw", tn: 1.2 }), 11, -7, 0.7);
      g.name = "pasture"; add(g);
    }
    for (let j = 0; j < many; j++) {
      yield;
      const p = to(-9 + 18 * (j + 0.5) / many + r() * 2 - 1, (j % 3 - 1) * 4.5 + r() - 0.5);
      const a = kind === "sheep" ? sheep(...p, r() * 6, n++) : placeBeast(kind, FARM[kind], ...p, r() * 6, n++, many > 3 && j === many - 1 ? 0.6 : 0.95 + r() * 0.1); // (a calf or a foal)
      a.pen = pen; walker(a, FARM[kind] ? FARM[kind].R : 7, 0, FARM[kind] ? FARM[kind].speed : 0.7);
    }
    const f = to(5, PEN_Z - 1), p = { x: f[0], z: f[1], y: groundY(...f), face: rot + (r() - 0.5) * 0.6, flag: false, h: 1, calm: true, dogs: true };
    life.folk.push(p);
  }
  const wood = mat(0x8a7a66, { tex: "wood", along: true }), rm = add(new THREE.InstancedMesh(new THREE.BoxGeometry(0.07, 0.11, 1), wood, rails.length)), pm = add(new THREE.InstancedMesh(new THREE.BoxGeometry(0.13, 1.6, 0.13), wood, posts.length));
  rails.forEach(([x, y, z, h, tip, L], i) => { dummy.position.set(x, y, z); dummy.rotation.set(tip, h, 0, "YXZ"); dummy.scale.set(1, 1, L + 0.08); dummy.updateMatrix(); rm.setMatrixAt(i, dummy.matrix); });
  posts.forEach(([x, y, z], i) => { dummy.position.set(x, y + 0.6, z); dummy.rotation.set(0, 0, 0, "XYZ"); dummy.scale.set(1, 1, 1); dummy.updateMatrix(); pm.setMatrixAt(i, dummy.matrix); });
  dummy.rotation.order = "XYZ"; rm.castShadow = pm.castShadow = true; rm.name = "pastureFence";
}

// ---------- on the water ----------
let swimGeo = null;
function swimShapes() {
  const w = 0xfbfbf8, up = (g, a) => g.rotateX(a);
  const bird = (c, wing, neckC, headC, beak, s, tip = beak) => mergeGeo([[ball(0.3, 0.2, 0.52, 0, 0.12, 0), c], [up(ball(0.24, 0.14, 0.36), 0.35).translate(0, 0.27, -0.2), wing], [up(new THREE.ConeGeometry(0.1, 0.3, 7), -1.25).translate(0, 0.28, -0.58), wing],
    [up(limb(0.05, 0.085, 0.42), -0.3 * s).translate(0, 0.36, 0.42), neckC], [up(limb(0.045, 0.05, 0.36 * s), 0.12).translate(0, 0.52 + 0.12 * s, 0.4), neckC], [ball(0.06, 0.065, 0.1, 0, 0.56 + 0.27 * s, 0.47, 10), headC], [up(new THREE.ConeGeometry(0.034, 0.17, 7), 1.75).translate(0, 0.54 + 0.27 * s, 0.62), beak], [ball(0.02, 0.018, 0.03, 0, 0.535 + 0.27 * s, 0.665, 6), tip]]);
  const seal = (c, l) => mergeGeo([[ball(0.27, 0.25, 0.62, 0, 0.24, 0), c], [ball(0.2, 0.14, 0.5, 0, 0.13, 0.05), l], [up(ball(0.14, 0.13, 0.42), 0.12).translate(0, 0.18, -0.66), c], [up(ball(0.2, 0.2, 0.32), -0.7).translate(0, 0.38, 0.48), c],
    [ball(0.14, 0.13, 0.16, 0, 0.55, 0.68), c], [ball(0.085, 0.07, 0.07, 0, 0.52, 0.81, 10), l], [ball(0.022, 0.018, 0.018, 0, 0.555, 0.875, 6), MUZZLE], ...[-1, 1].flatMap((k) => [[ball(0.02, 0.024, 0.018, k * 0.075, 0.6, 0.8, 6), 0x0a0808], [ball(0.17, 0.03, 0.09).rotateY(k * 0.5).translate(k * 0.28, 0.1, 0.3), c], [ball(0.07, 0.03, 0.17).rotateY(-k * 0.35).translate(k * 0.09, 0.14, -1.08), c]])]);
  return { swan: bird(w, 0xffffff, w, w, 0xe07a28, 1), whooper: bird(w, 0xffffff, w, w, 0xf0c828, 1.15, 0x14110e), cygnet: bird(0x9c958c, 0x8d867c, 0xa49d94, 0xa49d94, 0x5a5550, 0.7), duck: bird(0x8a6c4c, 0x6f5640, 0x8a6c4c, 0x7a5e42, 0xc08a3a, 0.1), drake: bird(0xb4b4ae, 0x6a5a4a, 0xf0f0ea, 0x1f6a4a, 0xd8b83a, 0.1), seals: [seal(0x7c7a76, 0xaaa79f), seal(0x54504a, 0x8c877d), seal(0xa49a88, 0xc8bfae)] };
}
// swans (a pair with their grey young; T.whooper: the whooper swans of the north, with a yellow and black beak) and ducks by turns, swimming slow rounds one behind the other by the time of
// day; on open water you see from the road. And seals, that lie on a low rock off the coast and lift their heads.
function* placeSwimmers(add) {
  const r = ownRnd(6200 + T.seed), geo = (swimGeo = swimGeo || swimShapes()), plume = mat(0xffffff, { vertexColors: true }), skin = mat(0xffffff, { vertexColors: true, roughness: 0.55 });
  const wet = (x, z, R) => { const y = waterAt(x, z); if (y == null) return null; for (let k = 0; k < 8; k++) if (waterAt(x + Math.cos(k * 0.785) * R, z + Math.sin(k * 0.785) * R) == null) return null; return y; };
  // a round of R metres on the water, some way out from the road; far: how far to look
  const spot = (R, c, of, far) => {
    for (let t = 0; t < 90; t++) {
      const i = Math.floor((c + (t < 45 ? r() : r() * of)) / of * M) % M, s = S[i], side = r() < 0.5 ? -1 : 1, off = (W / 2 + 9 + R + r() * far) * side, x = s.x + s.nx * off, z = s.z + s.nz * off;
      if (roadDist(x, z) < W / 2 + 6 + R) continue;
      const y = wet(x, z, R + 1.5); if (y == null || obstacles.some((o) => (o.x - x) ** 2 + (o.z - z) ** 2 < (R + o.r + 1) ** 2) || life.swim.some((q) => Math.hypot(q.x - x, q.z - z) < q.R + R + 3)) continue;
      return [x, y, z];
    }
    // a lake somewhat further from the road
    if (!T.winter) for (const l of lakes) if (l.r > R + 3 && !life.swim.some((q) => Math.hypot(q.x - l.x, q.z - l.z) < q.R + R + 3)) return [l.x, l.y + 0.08, l.z];
    return null;
  };
  for (let c = 0; c < (T.swans || 0); c++) {
    yield;
    const R = 5 + r() * 3, at = spot(R, c, T.swans, 45); if (!at) continue;
    const duck = c % 2, young = T.winter || T.autumn ? 0 : 3 + Math.floor(r() * 3), dir = r() < 0.5 ? -1 : 1, off = r() * 6.28;
    for (let j = 0; j < 2 + young; j++) {
      const m = new THREE.Mesh(duck ? (j === 1 ? geo.drake : geo.duck) : j < 2 ? (T.whooper ? geo.whooper : geo.swan) : geo.cygnet, plume), size = (duck ? 0.62 : 1.2) * (j < 2 ? 1 : duck ? 0.45 : 0.6);
      m.scale.setScalar(size); m.castShadow = true; m.name = duck ? "duck" : "swan"; add(m);
      life.swim.push({ m, x: at[0], y: at[1] - 0.03, z: at[2], R, w: dir * (duck ? 0.4 : 0.5) / R, a: off - dir * (j ? (j === 1 ? (young ? young * 0.85 + 1.6 : 1.6) : (j - 1) * 0.85 + 0.6) : 0) / R, ph: r() * 6 });
    }
  }
  for (let c = 0; c < (T.seals || 0); c++) {
    yield;
    const at = FAIRWAY ? chanSeal(c, T.seals) : spot(3.4, c, T.seals, 60); if (!at) continue;
    const g = new THREE.Group(), rock = new THREE.Mesh(boulderGeo(4, 5 + c, 0.22), mat(FAIRWAY ? 0xe6eef6 : 0x9a8a84, { tex: FAIRWAY ? "snow" : "rock", tm: 3, round: true })), turn = r() * 6; rock.scale.set(3.3, 0.8, 2.4); rock.receiveShadow = true; g.add(rock);
    for (let j = 0, k = 2 + Math.floor(r() * 3); j < k; j++) {
      const m = new THREE.Mesh(geo.seals[Math.floor(r() * 3)], skin), sx = (j - (k - 1) / 2) * 1.05, sz = (r() - 0.5) * 0.7; m.castShadow = true; m.name = "seal"; m.rotation.order = "YXZ";
      m.position.set(sx, 0.8 * Math.sqrt(Math.max(0, 1 - (sx / 3.3) ** 2 - (sz / 2.4) ** 2)) - 0.06, sz); m.rotation.y = (r() - 0.5) * 1.1; m.scale.setScalar(1.15 + r() * 0.35); g.add(m);
      life.seals.push({ m, ph: r() * 6 });
    }
    g.position.set(at[0], at[1] - 0.05, at[2]); g.rotation.y = turn; g.name = "sealRock"; add(g);
    obstacles.push({ x: at[0], z: at[2], r: 2.6, kind: "rock" });
    life.swim.push({ x: at[0], z: at[2], R: 4 }); // (its place on the water is taken)
  }
}
const SWIM_FAR = 320;
function stepSwimmers(now) {
  const cx = camera.position.x, cz = camera.position.z;
  for (const s of life.swim) {
    if (!s.m || !(s.m.visible = Math.hypot(s.x - cx, s.z - cz) < SWIM_FAR)) continue;
    const a = (now * s.w + s.a) % (Math.PI * 2), k = Math.sign(s.w);
    s.m.position.set(s.x + Math.cos(a) * s.R, s.y + Math.sin(now * 1.4 + s.ph) * 0.025, s.z + Math.sin(a) * s.R);
    s.m.rotation.y = Math.atan2(-Math.sin(a) * k, Math.cos(a) * k); s.m.rotation.x = Math.sin(now * 0.8 + s.ph) * 0.04;
  }
  for (const s of life.seals) s.m.rotation.x = -0.22 * Math.max(0, Math.sin(now * 0.35 + s.ph)) ** 3;
}
// a gull for the flocks of buildBirdsAndClouds(): a white body and grey wings, with black tips, from the shoulder out
function gullShapes() {
  const wing = (k) => { const g = new THREE.BufferGeometry(), p = [[0, 0, 0.13], [0, 0, -0.12], [0.42, 0.05, 0.16], [0.42, 0.05, -0.08], [0.85, 0.01, -0.16]], c = [0xb8c0c8, 0xb8c0c8, 0xb8c0c8, 0xb8c0c8, 0x1c1c20].map((q) => new THREE.Color(q)); g.setAttribute("position", new THREE.Float32BufferAttribute([0, 1, 2, 2, 1, 3, 2, 3, 4].flatMap((i) => [p[i][0] * k, p[i][1], p[i][2]]), 3)); g.setAttribute("color", new THREE.Float32BufferAttribute([0, 1, 2, 2, 1, 3, 2, 3, 4].flatMap((i) => c[i].toArray()), 3)); g.computeVertexNormals(); return g; };
  return { body: mergeGeo([[ball(0.085, 0.085, 0.26, 0, 0, 0, 8), 0xffffff], [ball(0.055, 0.055, 0.07, 0, 0.03, 0.27, 7), 0xffffff], [new THREE.ConeGeometry(0.02, 0.1, 5).rotateX(1.6).translate(0, 0.02, 0.37), 0xe8b030], [new THREE.BoxGeometry(0.12, 0.015, 0.18).translate(0, 0, -0.3), 0xffffff]]), l: wing(-1), r: wing(1) };
}
// @license-end
