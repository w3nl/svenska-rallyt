// @license magnet:?xt=urn:btih:1f739d935676111cfff4b4693e3816e664797050&dn=gpl-3.0.txt GPL-3.0
// Svenska Rallyt: a car drawn in one go (speed only, no game rules). makeCar() (world.js) builds a car from some 125
// loose parts, and each of them was a draw call of its own, for every car on the road, near or far, and again for the
// shadows. raceCar() keeps those parts, but puts them out of the camera's sight and draws the same car as a handful of
// meshes, one per kind of material, that share one set of points: colour, roughness, metal and shine go with the
// points. What happens to a part (a dent, a broken lamp, a repair) still happens to the part itself; wholeFresh(), at the end of
// dentCar(), copies what changed. From CAR_NEAR metres on, a coarser net over the same points does (coarseNet()), so
// the dents stay in it. A part that comes and goes by itself (pop-up headlights) stays loose.

const PART_LAYER = 9; // where the parts are: no camera looks at it
const CAR_NEAR = { low: 14, mid: 24, high: 34, ultra: 60 }, CAR_CELL = 0.07; // metres; the widest mesh of the coarse net

// the one material for most of a car: what differs from part to part is in the points (aFin: roughness, metal, how
// much of the sky it mirrors or, at low quality, whether it has a highlight)
function finShader(sh) {
  THREE.MeshStandardMaterial.prototype.onBeforeCompile.call(this, sh);
  sh.vertexShader = "attribute vec3 aFin; varying vec3 vFin;\n" + sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n vFin = aFin;");
  sh.fragmentShader = "varying vec3 vFin;\n" + sh.fragmentShader
    .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\n roughnessFactor *= vFin.x;").replace("#include <metalnessmap_fragment>", "#include <metalnessmap_fragment>\n metalnessFactor *= vFin.y;")
    .replace("0.3 * uEnvK", "0.3 * uEnvK * step( 0.001, vFin.z )").replace("envMapIntensity * uEnvK", "envMapIntensity * uEnvK * vFin.z").replace("uGloss > 0.5", "vFin.z > 0.5");
}
function finMat(m) {
  const def = ["LK_DEEP", "LK_CABIN"].filter((d) => d in m.defines);
  const n = mat(0xffffff, { def: def.length ? def : undefined, vertexColors: true, roughness: 1, metalness: 1, shine: true, side: m.side, map: m.map || null, emissive: m.emissive.getHex(), emissiveIntensity: m.emissiveIntensity, physical: !!m.isMeshPhysicalMaterial, ...(m.isMeshPhysicalMaterial ? { clearcoat: m.clearcoat, clearcoatRoughness: m.clearcoatRoughness } : {}) });
  n.onBeforeCompile = finShader;
  return n;
}
// which mesh a part goes in: a material that changes in the race, is see-through or has a shader of its own (keep) has
// one to itself, the others go together
function finKey(m, keep) {
  const own = keep.includes(m) || m.transparent || !m.isMeshStandardMaterial || m.onBeforeCompile !== THREE.MeshStandardMaterial.prototype.onBeforeCompile || "LK_PAINT" in m.defines || m.defines.LK_TEX != null && !("LK_LOW" in m.defines) || m.userData.look && m.userData.look.uAlong && m.userData.look.uAlong.value;
  return own ? m.uuid : [m.side, "LK_DEEP" in m.defines, "LK_CABIN" in m.defines, m.map ? m.map.uuid : "", m.emissive.getHex(), m.emissive.getHex() && m.emissiveIntensity, m.isMeshPhysicalMaterial ? m.clearcoat + ":" + m.clearcoatRoughness : ""].join();
}

// Many meshes as a few, as they lie in the group `root`: { geo (the points they share), parts, sets: Map(key → { m,
// index }) }
function gatherParts(list, root, keep) {
  const inv = new THREE.Matrix4(), parts = [], sets = new Map(); let n = 0;
  root.updateMatrixWorld(true); inv.copy(root.matrixWorld).invert();
  for (const o of list) { const c = o.geometry.attributes.position.count; parts.push({ o, m: o.material, at: n, n: c, mat: new THREE.Matrix4(), seen: -1, off: false }); n += c; }
  const P = new Float32Array(n * 3), N = new Float32Array(n * 3), U = new Float32Array(n * 2), K = new Float32Array(n * 3), F = new Float32Array(n * 3), geo = new THREE.BufferGeometry();
  for (const q of parts) {
    const { o, m, at } = q, g = o.geometry, u = g.attributes.uv, vc = m.vertexColors && g.attributes.color, key = finKey(m, keep), own = key === m.uuid;
    let s = sets.get(key); if (!s) sets.set(key, (s = { m: own ? m : finMat(m), index: [], order: o.renderOrder })); q.set = s;
    q.mat.multiplyMatrices(inv, o.matrixWorld); layPart(q, P, N);
    const k = own ? { r: 1, g: 1, b: 1 } : m.color, z = m.defines && "LK_LOW" in m.defines ? (m.userData.look.uGloss.value) : SHINY.has(m) ? m.envMapIntensity : 0;
    for (let i = 0; i < q.n; i++) {
      const j = (at + i) * 3; if (u) { U[(at + i) * 2] = u.getX(i); U[(at + i) * 2 + 1] = u.getY(i); }
      K[j] = k.r * (vc ? vc.getX(i) : 1); K[j + 1] = k.g * (vc ? vc.getY(i) : 1); K[j + 2] = k.b * (vc ? vc.getZ(i) : 1);
      F[j] = m.roughness; F[j + 1] = m.metalness; F[j + 2] = z;
    }
    // (a part that is mirrored has its triangles the other way round)
    const x = g.index, c = x ? x.count : q.n, flip = q.mat.determinant() < 0; q.index = [];
    for (let i = 0; i + 2 < c; i += 3) for (const e of flip ? [0, 2, 1] : [0, 1, 2]) q.index.push(at + (x ? x.getX(i + e) : i + e));
    for (const i of q.index) s.index.push(i);
  }
  for (const [name, a, size] of [["position", P, 3], ["normal", N, 3], ["uv", U, 2], ["color", K, 3], ["aFin", F, 3]]) geo.setAttribute(name, new THREE.BufferAttribute(a, size));
  geo.computeBoundingSphere(); geo.boundingSphere.radius += DENT_MAX;
  return { geo, parts, sets };
}
// a part's points and normals where it is now
function layPart(q, P, N) {
  const g = q.o.geometry, p = g.attributes.position, n = g.attributes.normal, v = new V3(), nm = new THREE.Matrix3().getNormalMatrix(q.mat);
  for (let i = 0, j = q.at * 3; i < q.n; i++, j += 3) {
    v.fromBufferAttribute(p, i).applyMatrix4(q.mat).toArray(P, j);
    if (n) v.fromBufferAttribute(n, i).applyNormalMatrix(nm).toArray(N, j);
  }
  q.seen = p.version;
}
// The same triangles over fewer points: all points of a part in a little cube (the smaller the part, the smaller the
// cube) that face the same way and look the same become the first of them, and a triangle that is left without a
// surface goes. They stay points of the car, so this net bends along. Gives for every point the one it becomes.
function coarsePoints(geo, parts) {
  const p = geo.attributes.position.array, n = geo.attributes.normal.array, c = geo.attributes.color.array, to = new Uint32Array(p.length / 3), first = new Map(), side = (v) => (v > 0.45 ? 2 : v < -0.45 ? 0 : 1);
  for (const q of parts) {
    if (!q.o.geometry.boundingSphere) q.o.geometry.computeBoundingSphere();
    const cell = Math.max(0.012, Math.min(CAR_CELL, q.o.geometry.boundingSphere.radius * q.mat.getMaxScaleOnAxis() * 0.16)); first.clear();
    for (let i = q.at; i < q.at + q.n; i++) {
      const j = i * 3, a = Math.round(p[j] / cell) + 512, b = Math.round(p[j + 1] / cell) + 512, d = Math.round(p[j + 2] / cell) + 512, look = (side(n[j]) * 9 + side(n[j + 1]) * 3 + side(n[j + 2])) * 512 + Math.round(c[j] * 7) * 64 + Math.round(c[j + 1] * 7) * 8 + Math.round(c[j + 2] * 7);
      const key = ((a * 1024 + b) * 1024 + d) * 16384 + look, r = first.get(key); if (r == null) first.set(key, i); to[i] = r == null ? i : r;
    }
  }
  return to;
}
function coarseNet(index, to) {
  const out = [];
  for (let i = 0; i < index.length; i += 3) { const a = to[index[i]], b = to[index[i + 1]], d = to[index[i + 2]]; if (a !== b && b !== d && a !== d) out.push(a, b, d); }
  return out;
}
// one mesh over the shared points, with its near and its far triangles
function netMesh(geo, m, near, far) {
  const net = (list) => { const g = new THREE.BufferGeometry(); Object.assign(g.attributes, geo.attributes); g.setIndex(geo.attributes.position.count > 65535 ? new THREE.Uint32BufferAttribute(list, 1) : new THREE.Uint16BufferAttribute(list, 1)); g.boundingSphere = geo.boundingSphere; return g; };
  const o = new THREE.Mesh(net(near), m); o.userData.nets = [o.geometry, net(far)];
  return o;
}
// Far away the little parts with a picture on them (grille, number plates, trim) are some points large. There they go
// in with the biggest mesh, each in the middle colour of its picture, instead of a draw call each. `whole`: the set they
// go into; gives the sets that go, and the points' colours for the far net.
const midColour = (() => { const known = new WeakMap(); return (im) => {
  if (known.has(im)) return known.get(im);
  let d = im.data; // (a texture made of numbers has them right there)
  if (!d) { const c = document.createElement("canvas"); c.width = c.height = 8; const x = c.getContext("2d"); x.drawImage(im, 0, 0, 8, 8); d = x.getImageData(0, 0, 8, 8).data; }
  const sum = [0, 0, 0]; let all = 0;
  for (let i = 0; i < d.length; i += 4) { all += d[i + 3]; for (let k = 0; k < 3; k++) sum[k] += d[i + k] * d[i + 3]; }
  const mid = sum.map((v) => (all ? v / all / 255 : 1)); known.set(im, mid); return mid;
}; })();
function farSets(geo, parts, sets) {
  const plain = (s) => s.m.onBeforeCompile === finShader && !s.m.side && !s.m.isMeshPhysicalMaterial && !s.order && !("LK_DEEP" in s.m.defines) && !s.m.emissive.getHex();
  const all = [...sets.values()].filter(plain), whole = all.find((s) => !s.m.map), gone = new Set(whole ? all.filter((s) => s.m.map && s.m.map.image && s.m.map.image.width) : []);
  if (!gone.size) return { whole: null, gone };
  const c = geo.attributes.color.array.slice();
  for (const q of parts) if (gone.has(q.set)) { const mid = midColour(q.set.m.map.image); for (let i = q.at * 3; i < (q.at + q.n) * 3; i++) c[i] *= mid[i % 3]; }
  return { whole, gone, colour: new THREE.BufferAttribute(c, 3) };
}

// A car for the road: makeCar()'s, drawn as a few meshes (car.whole)
function raceCar(def, label, extraljus) { return allSteps(raceSteps(def, label, extraljus)); }
// the same a piece at a time (carSteps() in world.js): the menu builds the next car over several pictures
function* raceSteps(def, label, extraljus) {
  const car = yield* carSteps(def, label, extraljus), { body, group } = car, free = new Set(), list = [], loose = [], none = THREE.Object3D.prototype.onBeforeRender;
  body.traverse((o) => {
    if (!o.isMesh || car.grime.includes(o)) return;
    if ((!o.visible || o.onBeforeRender !== none) && o !== car.shell[0] || !o.geometry.attributes.normal) loose.push(o); else list.push(o);
  });
  yield;
  const { geo, parts, sets } = gatherParts(list, body, [car.lampM, car.tailM, car.stopM, car.backM, car.rallyM, car.glassM]), whole = new THREE.Group(), nets = [];
  yield;
  const to = coarsePoints(geo, parts);
  yield;
  const put = (m, index, at) => { const o = netMesh(geo, m, index, coarseNet(index, to)); o.name = at; whole.add(o); nets.push(o); return o; };
  const away = farSets(geo, parts, sets);
  for (const s of sets.values()) {
    const o = put(s.m, s.index, "carWhole"); o.renderOrder = s.order;
    if (away.gone.has(s)) o.userData.nearOnly = true;
    if (s === away.whole) { const g = o.userData.nets[1]; g.setAttribute("color", away.colour); g.setIndex(coarseNet([s, ...away.gone].flatMap((q) => q.index), to)); }
    if (s.m === car.shell[0].material) o.onBeforeRender = car.shell[0].onBeforeRender;
  }
  // the dirt lies over the body; the big parts' shadow is drawn once for all of them, and is not there in the picture itself
  const some = (f) => { const l = []; for (const q of parts) if (f(q.o)) for (const i of q.index) l.push(i); return l; };
  put(car.grime[0].material, some((o) => car.shell.includes(o)), "carDirt").renderOrder = 1;
  const shade = put([...sets.values()].find((s) => s.m.onBeforeCompile === finShader).m, some((o) => o.castShadow), "carShade"); shade.castShadow = true;
  shade.onBeforeRender = () => shade.geometry.setDrawRange(0, 0); shade.onAfterRender = () => shade.geometry.setDrawRange(0, Infinity);
  // the wheels: tyre and rim together
  const rubber = finMat(car.wheels[0].children[0].children[1].material), turn = car.wheels.map((w) => {
    const spin = w.children[0], own = spin.children.slice(), g = gatherParts(own, spin, []), index = [...g.sets.values()].flatMap((s) => s.index), o = netMesh(g.geo, rubber, index, coarseNet(index, coarsePoints(g.geo, g.parts)));
    for (const s of g.sets.values()) s.m.dispose();
    o.castShadow = true; o.name = "carWheel"; spin.add(o); own.forEach((q) => q.layers.set(PART_LAYER)); nets.push(o); return o;
  });
  for (const o of list) o.layers.set(PART_LAYER); for (const o of car.grime) o.layers.set(PART_LAYER);
  body.add(whole); car.whole = { group: whole, geo, parts, loose, nets, turn, far: false };
  // only what is drawn has to know where it is; and how near it is says which net
  body.updateMatrixWorld = function (force) {
    if (this.matrixAutoUpdate) this.updateMatrix();
    if (this.matrixWorldNeedsUpdate || force) { this.matrixWorld.multiplyMatrices(this.parent.matrixWorld, this.matrix); this.matrixWorldNeedsUpdate = false; force = true; }
    whole.updateMatrixWorld(force); for (const o of loose) o.updateWorldMatrix(true, false);
    carNet(car);
  };
  return car;
}
// near or far, with some room between them so that it does not go back and forth
function carNet(car) {
  const w = car.whole, e = car.body.matrixWorld.elements, p = camera.position, d = Math.hypot(e[12] - p.x, e[13] - p.y, e[14] - p.z), at = CAR_NEAR[SETTINGS.quality] || 24;
  const far = (car !== me || mode === "watch") && d > (w.far ? at - 2 : at);
  if (far === w.far) return;
  w.far = far; for (const o of w.nets) { o.geometry = o.userData.nets[far ? 1 : 0]; if (o.userData.nearOnly) o.visible = !far; }
}
// after dentCar(): what moved, bent, broke or was repaired
function wholeFresh(car) {
  const w = car.whole; if (!w) return;
  const pos = w.geo.attributes.position, nor = w.geo.attributes.normal, inv = new THREE.Matrix4(), now = new THREE.Matrix4(); let from = 1e9, to = 0;
  for (const q of w.parts) {
    now.identity(); for (let o = q.o; o !== car.body; o = o.parent) { o.updateMatrix(); now.premultiply(o.matrix); }
    const off = q.o.material !== q.m; // broken: another material, so it is drawn by itself
    if (off === q.off && now.equals(q.mat) && q.seen === q.o.geometry.attributes.position.version) continue;
    q.mat.copy(now); layPart(q, pos.array, nor.array);
    if (off) for (let i = 1; i < q.n; i++) for (let k = 0; k < 3; k++) pos.array[(q.at + i) * 3 + k] = pos.array[q.at * 3 + k];
    if (off !== q.off) { q.off = off; q.o.layers.set(off ? 0 : PART_LAYER); if (off) w.loose.push(q.o); else w.loose.splice(w.loose.indexOf(q.o), 1); }
    from = Math.min(from, q.at); to = Math.max(to, q.at + q.n);
  }
  if (to) for (const a of [pos, nor]) {
    const r = a.updateRange, b = r.count < 0 ? to * 3 : Math.max(to * 3, r.offset + r.count); r.offset = r.count < 0 ? from * 3 : Math.min(from * 3, r.offset); r.count = b - r.offset; a.needsUpdate = true;
  }
}
// @license-end
