// @license magnet:?xt=urn:btih:1f739d935676111cfff4b4693e3816e664797050&dn=gpl-3.0.txt GPL-3.0
// Svenska Rallyt: Fårö in the mist, called from buildWorld() in world.js: banks of fog that come and go along the road (fogs in
// LEVELS), a field of limestone stacks that loom up beside it (stacks), an old fishing place of grey huts (huts), the
// island's thatched sheep houses (lambs), the yellow road ferry (roadFerry) and the foghorn at the lighthouse.
// Nothing here uses rnd() (ownRnd() from the seed), and no obstacle depends on a setting.
//
// fogs [[lap fraction, metres], …]: how far you can see at that place on the road, evened out between the places. It goes by the
// place alone, so everyone in a race has the same fog. T.fog must be the clearest of it: what is built goes by that.

const FOG_THICK = 125, FOG_THIN = 520;  // metres of sight: up to here all is grey; from here on the sky and the sun are free
const HORN_EVERY = 21, HORN_FAR = 3600; // the foghorn: seconds between two calls, and how far it carries
let fogFar = null; // metres of sight per road sample, or null: a level without fogs
const fogNow = { far: 0, haze: 0, call: -1, i: -1 };

function fogPlan() {
  const F = T.fogs; fogNow.i = -1; fogNow.haze = 0; fogFar = null; if (!F) return;
  fogFar = Float32Array.from({ length: M }, (_, i) => {
    const u = i / M; let k = 0; while (k < F.length - 2 && u > F[k + 1][0]) k++;
    const [a, x] = F[k], [b, y] = F[k + 1]; return x + (y - x) * smooth01((u - a) / (b - a));
  });
  // so many shares of the light: read by lightLook(), which runs before the first picture
  fogNow.far = fogFar[0]; fogNow.haze = hazeOf(fogFar[0]);
}
const hazeOf = (far) => 1 - smooth01((far - FOG_THICK) / (FOG_THIN - FOG_THICK));
// where the road runs into a thick bank, for the co-driver: [[first sample, last sample], …]
function fogBanks() {
  const out = []; if (!fogFar) return out;
  for (let i = 0; i < M; i++) if (fogFar[i] < 100) { const last = out[out.length - 1]; if (last && last[1] === i - 1) last[1] = i; else out.push([i, i]); }
  return out;
}
// every picture: the fog round the car at road sample i (it lifts a little for a camera high up), the light in it, its
// wisps, the cars' lamps in it and the horn
function stepFog(i, dt) {
  if (!fogFar) return;
  const n = fogNow, up = Math.max(0, camera.position.y - S[i].y - 24), want = fogFar[i] * (1 + up / 40);
  n.far = n.i < 0 || Math.abs(i - n.i) > 40 ? want : n.far + (want - n.far) * Math.min(1, dt * 1.5); n.i = i;
  if (Math.abs(n.far - scene.fog.far) > 0.06 * scene.fog.far) sight.dirty = true;
  const h = n.haze = hazeOf(n.far);
  scene.fog.far = n.far; scene.fog.near = n.far * (0.18 - 0.42 * h); // (below 0: a little of it hangs before your bonnet too)
  skyU.uHaze.value = h; skyU.uSunK.value = skySun(h);
  hemi.intensity *= 1 + 0.22 * h; sun.intensity *= 1 - 0.78 * h; // no hard shadows in it
  for (const m of sky.children) if (m.name !== "skyDome") { m.visible = h < 0.97; m.material.transparent = true; m.material.opacity = (1 - h) ** 1.5; }
  for (const c of life.clouds) { c.visible = h < 0.95; for (const m of c.children) m.material.opacity = 0.95 * (1 - h); }
  stepWisps(h); fogLamps(h);
  const L = life.horn; if (!L) return;
  const race = typeof raceSec === "function" ? raceSec() : null, call = Math.floor((race == null ? Date.now() / 1000 : race + 14) / HORN_EVERY);
  if (call !== n.call) {
    if (n.call >= 0 && (mode === "race" || mode === "watch" || mode === "intro") && typeof fogHorn === "function") fogHorn(0.12 + 0.88 * Math.max(0, 1 - Math.hypot(L.x - S[i].x, L.z - S[i].z) / HORN_FAR) ** 2);
    n.call = call;
  }
}
// veils that drift over the road round the camera
function stepWisps(h) {
  const t1 = performance.now() / 1000, c = camera.position, w = windNow(-1), B = 130, wrap = (v) => ((v % B) + B * 1.5) % B - B / 2;
  for (const q of life.wisps) {
    const dx = wrap(q.x + w.x * 0.45 * t1 - c.x), dz = wrap(q.z + w.z * 0.45 * t1 - c.z), d = Math.hypot(dx, dz), x = c.x + dx, z = c.z + dz;
    q.m.visible = h > 0.05 && d > 7; if (!q.m.visible) continue;
    q.m.position.set(x, groundY(x, z) + q.up, z);
    q.m.material.opacity = q.k * h * Math.min(1, (d - 7) / 16) * Math.max(0, 1 - d / 64);
  }
}
// In the fog a car's lamps show before the car does: red behind, white in front, for the opponents and the other players
function fogLamps(h) {
  const P = life.fogLamps, c = camera.position; let n = 0;
  const car = (g, def) => {
    if (!g.visible || n + 2 > P.length) return;
    const s = Math.sin(g.rotation.y), k = Math.cos(g.rotation.y), dx = c.x - g.position.x, dz = c.z - g.position.z, d = Math.hypot(dx, dz), front = dx * s + dz * k > 0;
    const o = Math.min(1, h * 1.4) * Math.max(0, 1 - d / (fogNow.far * 2.1)); if (o < 0.02) return;
    const len = (def.len || 4.4) / 2 + 0.12, z = front ? len : -len, y = def.shape && def.shape.ly || 0.7;
    for (const e of [-1, 1]) {
      const m = P[n++]; m.visible = true; m.material.opacity = o * 0.9; m.material.color.setHex(front ? 0xfff4d8 : 0xff2418); m.scale.setScalar((front ? 2 : 1.05) * (0.7 + d / 70));
      m.position.set(g.position.x + s * z + k * 0.62 * e, g.position.y + y, g.position.z + k * z - s * 0.62 * e);
    }
  };
  if (h > 0.05) { for (const r of RIVALS) car(r.mesh.group, r.def); for (const id in NET.peers) { const p = NET.peers[id]; if (p.mesh && p.mesh.group) car(p.mesh.group, CARS[p.car] || CARS[0]); } }
  for (; n < P.length; n++) P[n].visible = false;
}
function placeFog(add) {
  const r = ownRnd(T.seed + 17), n = { low: 7, mid: 14 }[SETTINGS.quality] || 20;
  life.wisps = Array.from({ length: n }, () => {
    const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: softDot(), color: T.mist, transparent: true, opacity: 0, depthWrite: false, fog: false }));
    m.scale.set(22 + r() * 26, 3.5 + r() * 4, 1); m.renderOrder = 4; m.visible = false; m.name = "wisp"; add(m);
    return { m, x: r() * 130, z: r() * 130, up: 0.8 + r() * 2.4, k: 0.2 + r() * 0.25 };
  });
  const map = softDot();
  life.fogLamps = Array.from({ length: 32 }, () => { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending })); m.visible = false; m.renderOrder = 5; m.name = "fogLamp"; add(m); return m; });
  life.horn = life.beacon ? { x: life.beacon.parent.position.x, z: life.beacon.parent.position.z } : null;
}

// ---------- the stacks (raukar) ----------
// One stack, 1 m high and some 1 m in radius: layers of limestone worn by the sea, waisted, with a broad head
function stackGeo(seed) {
  const r = ownRnd(seed * 77), R = 22, N = 22, pos = [], idx = [], ph = Array.from({ length: 6 }, () => r() * 6.28), waist = 0.18 + r() * 0.3, neck = 0.6 + r() * 0.2, lean = (r() - 0.5) * 0.9, w1 = 0.05 + r() * 0.24, w2 = r() * 0.24, head = r() * 0.24, taper = 0.3 + r() * 0.45;
  const body = (y) => 1.08 - taper * y - w1 * Math.exp(-(((y - waist) / 0.13) ** 2)) - w2 * Math.exp(-(((y - neck) / 0.09) ** 2)) + head * Math.exp(-(((y - 0.86) / 0.1) ** 2)) + 0.3 * Math.exp(-((y / 0.07) ** 2));
  for (let j = 0; j <= R; j++) {
    const y = j / R, ledge = 0.07 * (j % 3 === 0 ? 1 : j % 3 === 1 ? -0.6 : 0.1) * (0.5 + r());
    for (let i = 0; i < N; i++) {
      const a = i / N * Math.PI * 2, lump = 0.2 * Math.sin(a * 2 + ph[0] + y * 2.2) + 0.13 * Math.sin(a * 3 + ph[1] - y * 6) + 0.05 * Math.sin(a * 7 + ph[2] + y * 9), q = (body(y) + ledge) * (1 + lump) * (y > 0.93 ? Math.sqrt(Math.max(0, 1 - ((y - 0.93) / 0.08) ** 2)) : 1);
      pos.push(Math.cos(a) * q + lean * y * y, y + 0.015 * Math.sin(a * 5 + ph[3]) * (j ? 1 : 0), Math.sin(a) * q * 0.82);
    }
  }
  for (let j = 0; j < R; j++) for (let i = 0; i < N; i++) { const a = j * N + i, b = j * N + (i + 1) % N, c = a + N, d = b + N; idx.push(a, c, b, b, c, d); }
  const top = pos.length / 3; pos.push(lean, 1.0, 0); for (let i = 0; i < N; i++) idx.push(R * N + i, top, R * N + (i + 1) % N);
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
// stacks [[from, to], …]: on both sides of the road there, thick beside it and thinner further out, down into the shallow water
function* placeStacks(step, keep, wade, add) {
  const r = ownRnd(T.seed + 31), all = [];
  for (const [a, b] of T.stacks) for (let m = a * M * step; m < b * M * step; m += 2.1) {
    const s = S[Math.round(m / step)], k = r() < 0.5 ? -1 : 1, w = 1.1 + r() ** 1.6 * 2.3, h = w * (1.8 + r() * 1.7), o = W / 2 + 3.7 + w * 1.5 + r() ** 1.7 * 58, x = s.x + s.nx * o * k, z = s.z + s.nz * o * k;
    if (roadDist(x, z) < W / 2 + 3.5 + w * 1.5 || !wade(x, z) || edgeAt(x, z) > -8) continue;
    if (keep.some((q) => (q.x - x) ** 2 + (q.z - z) ** 2 < (q.r + w * 1.5) ** 2) || all.some((q) => (q.x - x) ** 2 + (q.z - z) ** 2 < ((q.w + w) * 1.35 + 0.6) ** 2)) continue;
    all.push({ x, z, w, h, a: r() * 6.28, f: 0.86 + r() * 0.14, n: Math.floor(r() * 8), d: 0.85 + r() * 0.35 });
  }
  yield;
  const c = new THREE.Color(), m = mat(0xffffff, { tex: "rock", tm: 2.6, tn: 1.9, round: true });
  for (let n = 0; n < 8; n++) {
    const mine = all.filter((q) => q.n === n), im = add(new THREE.InstancedMesh(stackGeo(n + 3), m, mine.length)); im.name = "stacks"; im.castShadow = im.receiveShadow = true;
    mine.forEach((q, i) => { dummy.position.set(q.x, groundY(q.x, q.z) - 0.5, q.z); dummy.rotation.set(0, q.a, 0); dummy.scale.set(q.w, q.h + 0.5, q.w * q.d); dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix); im.setColorAt(i, c.setRGB(0.6 * q.f, 0.575 * q.f, 0.52 * q.f)); });
    yield;
  }
  for (const q of all) { obstacles.push({ x: q.x, z: q.z, r: q.w * 1.22, kind: "rock" }); keep.push({ x: q.x, z: q.z, r: q.w * 1.5 }); }
}

// ---------- the fishing place, the sheep houses and the ferry ----------
const boxAt = (w, h, l, x, y, z, rx = 0, ry = 0, rz = 0) => { const g = new THREE.BoxGeometry(w, h, l); g.rotateZ(rz); g.rotateX(rx); g.rotateY(ry); g.translate(x, y, z); return g; };
const gableAt = (w, up, len, y) => { const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(0, up); s.lineTo(-w / 2, 0); const g = new THREE.ExtrudeGeometry(s, { depth: len, bevelEnabled: false }); g.translate(0, y, -len / 2); return g; };
// the same shape at many places [{ x, y, z, rot, k }, …]
function rowOf(list, parts, m, name, add) {
  const im = add(new THREE.InstancedMesh(mergeGeo(parts), m, list.length)); im.name = name; im.castShadow = im.receiveShadow = true;
  list.forEach((q, i) => { dummy.position.set(q.x, q.y, q.z); dummy.rotation.set(0, q.rot, 0); dummy.scale.setScalar(q.k || 1); dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix); });
  return im;
}
// huts [[from, to, side], …]: two rows of low huts of bare grey boards, gable to the sea (+z of each hut), boats drawn up before
// them, and nets hung to dry on poles
function placeHuts(step, keep, dry, add) {
  const r = ownRnd(T.seed + 41), huts = [], boats = [], racks = [], ok = (x, z, p) => roadDist(x, z) > W / 2 + 4.5 + p && dry(x, z) && !keep.some((q) => (q.x - x) ** 2 + (q.z - z) ** 2 < (q.r + p) ** 2);
  for (const [a, b, side] of T.huts) {
    const each = (d, gap, p, list, f) => { for (let m = a * M * step + r() * 4; m < b * M * step; m += gap + r() * 3) { const s = S[Math.round(m / step)], o = (d + r() * 2) * side, x = s.x + s.nx * o, z = s.z + s.nz * o; if (!ok(x, z, p)) continue; const q = { x, z, y: groundY(x, z), rot: Math.atan2(s.nx * side, s.nz * side) + (r() - 0.5) * 0.16, k: 0.92 + r() * 0.2 }; list.push(q); keep.push({ x, z, r: p }); f(q); } };
    const house = (q) => obstacles.push({ x: q.x, z: q.z, r: 3.6 * q.k, kind: "house", hx: 2 * q.k, hz: 2.8 * q.k, rot: q.rot });
    each(W / 2 + 9, 7.2, 3, huts, house); each(W / 2 + 19, 8.2, 3, huts, house);
    each(W / 2 + 27, 6.5, 2, boats, (q) => { q.k = 1; obstacles.push({ x: q.x, z: q.z, r: 2.4, kind: "rail", hx: 0.8, hz: 2.2, rot: q.rot }); });
    each(W / 2 + 13.8, 15, 1.4, racks, (q) => { q.rot += Math.PI / 2; q.k = 1; obstacles.push({ x: q.x, z: q.z, r: 3, kind: "rail", hx: 0.2, hz: 2.9, rot: q.rot }); });
  }
  const grey = 0x75736c, dark = 0x4c4a45, lite = 0x8e8b82, slope = Math.atan2(1.75, 2);
  rowOf(huts, [[boxAt(4, 2.2, 5.4, 0, 1.3, 0), grey], [gableAt(4, 1.75, 5.4, 2.4), grey], [boxAt(1.2, 1.8, 0.08, -0.3, 1.25, 2.73), dark], [boxAt(0.12, 1.9, 0.1, 0.4, 1.3, 2.75), lite], [boxAt(0.12, 1.9, 0.1, -1, 1.3, 2.75), lite], [boxAt(0.55, 0.5, 0.08, 1.2, 1.7, 2.73), 0x2c2f31], [boxAt(0.55, 0.5, 0.08, 0, 1.8, -2.73), 0x2c2f31]], mat(0xffffff, { vertexColors: true, tex: "boards" }), "huts", add);
  rowOf(huts, [-1, 1].map((k) => [boxAt(2.95, 0.12, 6, k * 1.08, 3.32, 0, 0, 0, -k * slope), 0x5b5852]).concat([[boxAt(0.3, 0.14, 6.05, 0, 4.24, 0), 0x625e55]]), mat(0xffffff, { vertexColors: true, tex: "boards" }), "hutRoofs", add);
  rowOf(huts, [[boxAt(4.3, 1.4, 5.7, 0, -0.45, 0), 0xb9b2a1], [boxAt(1.3, 0.3, 0.8, -0.3, 0.1, 3.1), 0xb9b2a1]], mat(0xffffff, { vertexColors: true, tex: "rock", tm: 1.6, round: true }), "hutFeet", add);
  boats.forEach((q, i) => {
    const g = new THREE.Group(), wood = mat([0x8f8a7d, 0x3e5a4c, 0xdcd6c6][i % 3], { tex: "wood", tn: 0.6, along: true, side: THREE.DoubleSide }), hull = new THREE.Mesh(hullGeo(1.6, 0.75, 4.6), wood); hull.position.y = 0.55; hull.rotation.z = 0.12; g.add(hull);
    for (const z of [-0.9, 0.7]) { const b = new THREE.Mesh(boxAt(1.3, 0.05, 0.26, 0, 0.72, z), wood); g.add(b); }
    for (const z of [-1.2, 1.2]) g.add(new THREE.Mesh(boxAt(2.4, 0.16, 0.18, 0, 0.12, z), mat(0x7b766b, { tex: "wood" })));
    g.position.set(q.x, q.y, q.z); g.rotation.y = q.rot; g.traverse((o) => { o.castShadow = true; }); g.name = "hutBoat"; add(g);
  });
  const net = []; for (let i = 0; i < 9; i++) for (const k of [-1, 1]) net.push([boxAt(0.02, 2.6, 0.02, 0, 1.15, -2.4 + i * 0.6, 0, 0, 0).rotateX(0.55 * k), 0x59605c]);
  if (racks.length) rowOf(racks, [...[-2.8, 0, 2.8].map((z) => [boxAt(0.14, 2.7, 0.14, 0, 1.1, z), dark]), [boxAt(0.1, 0.1, 6.2, 0, 2.35, 0), dark], ...net], mat(0xffffff, { vertexColors: true }), "netRacks", add);
}
// lambs [[lap fraction, side], …]: a sheep house: low limestone walls under a steep roof of sedge that comes down nearly to the grass
function placeLambs(keep, dry, add) {
  const list = [];
  for (const [u, side] of T.lambs) {
    const s = S[Math.round(u * M)], o = (W / 2 + 15) * side, x = s.x + s.nx * o, z = s.z + s.nz * o;
    if (!dry(x, z) || roadDist(x, z) < W / 2 + 12 || keep.some((q) => (q.x - x) ** 2 + (q.z - z) ** 2 < (q.r + 5) ** 2)) { console.error("No room for the sheep house at " + u); continue; }
    const rot = Math.atan2(s.tx, s.tz) + 0.25 * side; list.push({ x, y: groundY(x, z), z, rot });
    obstacles.push({ x, z, r: 5.8, kind: "house", hx: 3.3, hz: 4.7, rot }); keep.push({ x, z, r: 7 });
  }
  const slope = Math.atan2(5.2, 3.7), long = Math.hypot(5.2, 3.7) + 0.5;
  rowOf(list, [[boxAt(5.6, 2.6, 8.6, 0, 0.3, 0), 0xc6bfac], [gableAt(5.4, 3.9, 8.4, 1.6), 0xc6bfac]], mat(0xffffff, { vertexColors: true, tex: "rock", tm: 1.8, tn: 1.8, round: true }), "lambWalls", add);
  rowOf(list, [-1, 1].map((k) => [boxAt(long, 0.55, 9.6, k * 1.95, 3.35, 0, 0, 0, -k * slope), 0x8d7f62]).concat([[boxAt(0.9, 0.5, 9.7, 0, 5.95, 0), 0x75694f]]), mat(0xffffff, { vertexColors: true, tex: "fur", tm: 1.6, tn: 2.6 }), "lambRoofs", add);
  rowOf(list, [[boxAt(1.3, 1.7, 0.1, 0, 0.85, 4.32), 0x4a4238], ...Array.from({ length: 7 }, (_, i) => [boxAt(0.12, 1.5, 0.12, 0, 6.2, -4.2 + i * 1.4, 0, 0, i % 2 ? 0.7 : -0.7), 0x8a8478])], mat(0xffffff, { vertexColors: true, tex: "wood" }), "lambWood", add);
}
// roadFerry [lap fraction, side]: the yellow ferry that brought you here, at its ramp, and the lane down to it behind a closed boom
function placeRoadFerry(keep, seaY, add) {
  const [u, side] = T.roadFerry, s = S[Math.round(u * M)], at = (d, a = 0) => [s.x + s.nx * d * side + s.tx * a, s.z + s.nz * d * side + s.tz * a], rot = Math.atan2(s.nx * side, s.nz * side);
  let d1 = W / 2 + 10; while (d1 < 120 && groundY(...at(d1)) > seaY + 0.1) d1 += 0.5; // the waterline
  const y0 = s.y, yq = seaY + 1.1, d0 = W / 2 + 1, pos = [], idx = [], n = 26, L = d1 + 7 - d0;
  for (let i = 0; i <= n; i++) { const d = d0 + L * i / n, line = y0 - 0.12 + (yq - y0) * smooth01((d - d0 - 8) / (L - 14)); for (const a of [-1, 1]) { const [x, z] = at(d, a * 3.6), y = Math.max(line, groundY(x, z) + 0.05); pos.push(x, y, z); } if (i) { const a = i * 2 - 2; idx.push(...(side < 0 ? [a, a + 1, a + 2, a + 1, a + 3, a + 2] : [a, a + 2, a + 1, a + 1, a + 2, a + 3])); } } // facing up on either side of the road
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const lane = add(new THREE.Mesh(g, mat(0x7a7b7c, { tex: "asphalt", tm: 3 }))); lane.name = "ferryLane";
  const put = (list, m, x, y, z) => { const o = new THREE.Mesh(mergeGeo(list), m); o.castShadow = o.receiveShadow = true; o.position.set(x, y, z); o.rotation.y = rot; add(o); return o; };
  const [qx, qz] = at(d1 - 1); put([[boxAt(9, 4, 15, 0, -2.15, 0), 0xb0aca2]], mat(0xffffff, { vertexColors: true, tex: "asphalt", tm: 4 }), qx, yq, qz); // the quay
  obstacles.push({ x: qx, z: qz, r: 8.8, kind: "wall", hx: 4.5, hz: 7.5, rot });
  const [bx, bz] = at(W / 2 + 9), by = groundY(bx, bz); // the boom, and a sign with a ship
  put([[boxAt(0.5, 1.3, 0.5, -4.2, 0.6, 0), 0xe8b920], ...Array.from({ length: 8 }, (_, i) => [boxAt(1.05, 0.16, 0.1, -3.4 + i * 1.05, 1.05, 0), i % 2 ? 0xf4f1e8 : 0xc22a20]), [boxAt(0.16, 1.1, 0.16, 4.5, 0.5, 0), 0x8a8d90]], mat(0xffffff, { vertexColors: true }), bx, by, bz);
  obstacles.push({ x: bx, z: bz, r: 4.8, kind: "rail", hx: 4.6, hz: 0.25, rot });
  // the ferry: a flat car deck between high sides, a ramp up at each end, the bridge across the deck on four legs
  const [fx, fz] = at(d1 + 30), yel = 0xf0bd1c, white = 0xf2f0e8, dark = 0x2c3034, parts = [[boxAt(11, 2.4, 40, 0, 0.5, 0), yel], [boxAt(11.1, 0.5, 40.1, 0, -0.5, 0), 0x7c2620], [boxAt(10.2, 0.1, 39.6, 0, 1.74, 0), 0x55595c]];
  for (const k of [-1, 1]) {
    parts.push([boxAt(0.7, 2.1, 34, k * 5.1, 2.6, 0), yel], [boxAt(0.8, 0.12, 34, k * 5.1, 3.7, 0), white], [boxAt(7.6, 0.3, 7.5, 0, 3.6, k * 22.6, -k * 0.62), 0x8f9294], [boxAt(0.4, 5.4, 0.4, k * 4.4, 4.4, k * 18.6), white]);
    for (const z of [-3, 3]) parts.push([boxAt(0.5, 4.6, 0.8, k * 5, 5.4, z), white]);
    for (let i = 0; i < 6; i++) parts.push([boxAt(0.05, 0.5, 1.4, k * 5.47, 2.6, -13 + i * 5.2), dark]);
  }
  parts.push([boxAt(11.4, 0.4, 8, 0, 7.8, 0), white], [boxAt(4.6, 2.6, 5, 0, 9.3, 0), white], [boxAt(4.7, 1, 5.1, 0, 9.8, 0), dark], [boxAt(5.2, 0.25, 5.8, 0, 10.7, 0), yel], [boxAt(0.2, 3.4, 0.2, 0, 12.4, 0), white], [boxAt(2.4, 0.15, 0.2, 0, 12.8, 0), dark]);
  const f = put(parts, mat(0xffffff, { vertexColors: true, roughness: 0.55 }), fx, seaY + 0.1, fz); f.name = "roadFerry";
  const map = softDot(); for (const [x, y, z, c] of [[0, 14.2, 0, 0xfff2cc], [-5, 8.6, 0, 0xff3a28], [5, 8.6, 0, 0x4cff70], [-4.4, 7.3, -18.6, 0xfff2cc], [4.4, 7.3, -18.6, 0xfff2cc]]) { const l = new THREE.Sprite(new THREE.SpriteMaterial({ map, color: c, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); l.position.set(x, y, z); l.scale.setScalar(1.9); f.add(l); }
  for (let d = W / 2 + 12; d < d1 + 8; d += 7) { const [x, z] = at(d); keep.push({ x, z, r: 7 }); }
  keep.push({ x: fx, z: fz, r: 24 });
}
// @license-end
