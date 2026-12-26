// @license magnet:?xt=urn:btih:1f739d935676111cfff4b4693e3816e664797050&dn=gpl-3.0.txt GPL-3.0
// Svenska Rallyt: the night stage in the winter forest of Värmland, called from buildWorld() in world.js: high ploughed
// snowbanks along the road that a car can lean on (banks in LEVELS), a bonfire behind every crowd (fires), torches along the ice
// road (torches) and stacks of timber (timber). Nothing here uses rnd() (ownRnd() from the seed), and no obstacle depends on a setting.

// The snowbanks: on both sides wherever `open[i]` is not set (a bridge, a crowd, a village, the ice road with banks of its own).
function* placeBanks(open, step, add) {
  const prof = [[W / 2 + 2.9, -0.2], [W / 2 + 3.6, 0.8], [W / 2 + 4.6, 1.4], [W / 2 + 5.8, 1.3], [W / 2 + 7.2, 0.45], [W / 2 + 8.4, -0.5]], n = prof.length, r = ownRnd(T.seed + 81);
  const m = mat(0xffffff, { vertexColors: true, side: THREE.DoubleSide, tex: "snow", tm: 3, tn: 1.6, round: true });
  for (const k of [-1, 1]) {
    const pos = [], col = [], idx = []; let row = 0;
    for (let i = 1; i < M - 1; i++) {
      if (i % 300 === 0) yield; // (a piece at a time, so the menu keeps moving)
      if (open[i]) { row = 0; continue; }
      const s = S[i], ends = Math.min(1, [1, 2, 3, 4, 5].findIndex((d) => open[i - d] || open[i + d] || i - d < 1 || i + d > M - 2) / 5), h = ends < 0 ? 1 : ends; // it runs down at both ends
      const wob = 0.16 * Math.sin(i * 0.31 + k * 2) + 0.1 * Math.sin(i * 0.83 + k);
      prof.forEach(([d, y], j) => {
        const o = d * k, x = s.x + s.nx * o, z = s.z + s.nz * o, g = j < 3 ? s.y : Math.min(s.y + 0.5, groundY(x, z)), top = j > 0 && j < n - 1 ? (y + wob + (r() - 0.5) * 0.14) * (0.15 + 0.85 * h) : y;
        pos.push(x, g + top, z); const f = 0.9 + r() * 0.1; col.push(0.955 * f, 0.97 * f, f);
      });
      if (row++) { const B = pos.length / 3 - n, A = B - n; for (let j = 0; j < n - 1; j++) idx.push(A + j, B + j, A + j + 1, A + j + 1, B + j, B + j + 1); }
      if (row > 1 && i % 3 === 0 && !open[i + 2]) obstacles.push({ x: s.x + s.nx * (W / 2 + 4.9) * k, z: s.z + s.nz * (W / 2 + 4.9) * k, r: step * 1.65 + 1.3, kind: "snowbank", hx: 1.2, hz: step * 1.65, rot: Math.atan2(s.tx, s.tz) });
    }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
    const b = add(new THREE.Mesh(g, m)); b.name = "banks"; b.castShadow = b.receiveShadow = true;
    yield;
  }
}

// a soft round glow, orange in the middle
function glowTex() {
  const cv = document.createElement("canvas"); cv.width = cv.height = 64;
  const c = cv.getContext("2d"), g = c.createRadialGradient(32, 32, 1, 32, 32, 32);
  g.addColorStop(0, "rgba(255,214,140,1)"); g.addColorStop(0.25, "rgba(255,150,60,0.55)"); g.addColorStop(1, "rgba(255,90,20,0)"); c.fillStyle = g; c.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(cv);
}
// A bonfire behind each crowd: at [[sample, side], …] `off` metres from the road, on the first spot along the crowd that is
// clear of the trees: crossed logs, flames, its light on the snow, sparks and smoke
function placeFires(spots, off, len, add) {
  const map = glowTex(), glow = new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, opacity: 0.8 });
  const disc = new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.55, polygonOffset: true, polygonOffsetFactor: -4 });
  const wood = mat(0x4a3426, { tex: "bark" }), outer = new THREE.MeshBasicMaterial({ color: 0xff7a1e, transparent: true, opacity: 0.85 }), inner = new THREE.MeshBasicMaterial({ color: 0xffe08a });
  const smoke = new THREE.SpriteMaterial({ map: softSpot(), color: 0x8a8088, transparent: true, opacity: 0, depthWrite: false });
  life.fires = []; life.smoke = life.smoke || [];
  for (const [i, k] of spots) {
    let at = null;
    for (let j = Math.round(len * 0.25); j < len * 0.9 && !at; j++) { const s = S[Math.min(M - 1, i + j)], x = s.x + s.nx * off * k, z = s.z + s.nz * off * k; if (roadDist(x, z) > off - 2 && waterAt(x, z) == null && !obstacles.some((o) => Math.hypot(o.x - x, o.z - z) < (o.kind === "rail" ? 1.4 : o.r + 1.6))) at = { x, z }; }
    if (!at) continue;
    const { x, z } = at, y = groundY(x, z), g = new THREE.Group();
    for (let n = 0; n < 7; n++) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.13, 1.9, 7), wood); l.position.set(Math.cos(n * 0.9) * 0.42, 0.62, Math.sin(n * 0.9) * 0.42); l.rotation.set(Math.sin(n * 0.9) * -0.55, 0, Math.cos(n * 0.9) * 0.55); g.add(l); }
    fuse(g);
    const flames = [[0.62, 2.3, outer, 0, 0], [0.4, 1.7, outer, 0.35, 0.2], [0.38, 1.5, outer, -0.3, -0.25], [0.32, 1.3, inner, 0, 0.05]].map(([r, h, m, dx, dz]) => { const c = new THREE.ConeGeometry(r, h, 9, 3); c.translate(0, h / 2, 0); const f = new THREE.Mesh(c, m); f.position.set(dx, 0.35, dz); g.add(f); return f; });
    const halo = new THREE.Sprite(glow); halo.position.y = 1.6; halo.scale.setScalar(9); g.add(halo);
    const d = new THREE.Mesh(new THREE.CircleGeometry(7, 28), disc); d.rotation.x = -Math.PI / 2; d.position.y = 0.3; g.add(d);
    g.name = "bonfire"; g.position.set(x, y, z); add(g);
    obstacles.push({ x, z, r: 0.9, kind: "rock" });
    life.fires.push({ g, flames, halo, ph: i * 1.7 + k });
    for (let q = 0; q < 4; q++) { const m = new THREE.Sprite(smoke.clone()); add(m); life.smoke.push({ m, x, y: y + 2.4, z, ph: q / 4 + i * 0.13 }); }
  }
}
// the flames flicker; the halo with them (calm: slowly, and the halo is steady)
function stepFires(sec) {
  if (SETTINGS.calm) sec *= 0.15;
  for (const f of life.fires) {
    f.flames.forEach((m, i) => { const w = Math.sin(sec * (9 + i * 2.3) + f.ph + i) * 0.5 + Math.sin(sec * (15 - i) + f.ph * 2) * 0.5; m.scale.set(1 - w * 0.12, 1 + w * 0.2, 1 - w * 0.12); m.rotation.z = Math.sin(sec * 5 + i * 2 + f.ph) * 0.12; });
    f.halo.scale.setScalar(SETTINGS.calm ? 9 : 9 + Math.sin(sec * 11 + f.ph) * 0.5 + Math.sin(sec * 7.3) * 0.4);
  }
}
// Torches (marschaller) along [[from, to], …] on both sides, stuck in the snowbank every 14 m: a little flame and its halo
function placeTorches(list, step, add) {
  const at = [];
  for (const [a, b] of list) for (let i = Math.round(a * M); i <= b * M; i += Math.round(14 / step)) for (const k of [-1, 1]) { const s = S[i], o = (W / 2 + 5) * k; at.push([s.x + s.nx * o, s.y + 0.75, s.z + s.nz * o]); }
  const can = add(new THREE.InstancedMesh(new THREE.CylinderGeometry(0.13, 0.11, 0.3, 9), mat(0x6a5a4c), at.length)), g = new THREE.ConeGeometry(0.11, 0.42, 7); g.translate(0, 0.34, 0);
  const fl = add(new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ color: 0xffc45a }), at.length)); fl.name = "torches";
  at.forEach(([x, y, z], i) => { dummy.position.set(x, y, z); dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(1); dummy.updateMatrix(); can.setMatrixAt(i, dummy.matrix); fl.setMatrixAt(i, dummy.matrix); });
  const pg = new THREE.BufferGeometry(); pg.setAttribute("position", new THREE.Float32BufferAttribute(at.flatMap(([x, y, z]) => [x, y + 0.4, z]), 3));
  const halo = add(new THREE.Points(pg, new THREE.PointsMaterial({ map: glowTex(), size: 3.4, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }))); halo.name = "torchGlow";
}
// Timber (timber [[lap fraction, side], …]): a stack of logs beside the road waiting for the lorry, snow on top
function placeTimber(list, free, keep, add) {
  const r = ownRnd(T.seed + 83), logs = [], caps = [];
  for (const [u, k] of list) {
    const s = S[Math.round(u * M)], o = (W / 2 + 12.5) * k, x = s.x + s.nx * o, z = s.z + s.nz * o, rot = Math.atan2(s.tx, s.tz), y = groundY(x, z);
    if (!free(x, z, 6)) continue;
    for (let j = 0; j < 6; j++) for (let q = 0; q < 9 - j; q++) logs.push([x, y + 0.2 + j * 0.42, z, rot, (q - (8 - j) / 2) * 0.49, 0.9 + r() * 0.2, (r() - 0.5) * 0.5]);
    caps.push([x, y + 2.75, z, rot]);
    obstacles.push({ x, z, r: 6.6, kind: "house", hx: 2.3, hz: 5.6, rot }); keep.push({ x, z, r: 8 });
  }
  const im = add(new THREE.InstancedMesh(mergeGeo([[new THREE.CylinderGeometry(0.25, 0.25, 11, 10, 1, true).rotateX(Math.PI / 2), 0x7a5a44], ...[-1, 1].map((e) => [new THREE.CircleGeometry(0.25, 10).rotateY(e < 0 ? Math.PI : 0).translate(0, 0, 5.5 * e), 0xd9b483])]), mat(0xffffff, { vertexColors: true, tex: "bark" }), logs.length)); im.name = "timber";
  logs.forEach(([x, y, z, rot, off, q, shift], i) => { dummy.position.set(x + Math.cos(rot) * off + Math.sin(rot) * shift, y, z - Math.sin(rot) * off + Math.cos(rot) * shift); dummy.rotation.set(0, rot, 0); dummy.scale.set(q, q, 1); dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix); });
  im.castShadow = im.receiveShadow = true;
  const cap = add(new THREE.InstancedMesh(roundBox(2.6, 0.4, 11.2, 0.18), mat(0xf4f7fb, { tex: "snow", tm: 3 }), caps.length));
  caps.forEach(([x, y, z, rot], i) => { dummy.position.set(x, y, z); dummy.rotation.set(0, rot, 0); dummy.scale.setScalar(1); dummy.updateMatrix(); cap.setMatrixAt(i, dummy.matrix); });
}
// @license-end
