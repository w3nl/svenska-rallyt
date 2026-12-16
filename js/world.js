// @license magnet:?xt=urn:btih:1f739d935676111cfff4b4693e3816e664797050&dn=gpl-3.0.txt GPL-3.0
// Svenska Rallyt: the 3D scene, the track and its surroundings, the cars, dust and snow.

const V3 = THREE.Vector3;
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, Q().ratio));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.prepend(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color();
scene.fog = new THREE.Fog(0, 100, 300);
const camera = new THREE.PerspectiveCamera(50, 1, 1, 900);
const hemi = new THREE.HemisphereLight();
scene.add(hemi);
const sun = new THREE.DirectionalLight();
sun.shadow.mapSize.setScalar(Q().shadow || 1024);
sun.castShadow = Q().shadow > 0;
Object.assign(sun.shadow.camera, { left: -45, right: 45, top: 45, bottom: -45, near: 1, far: 200 });
scene.add(sun, sun.target);

const mat = (c, o = {}) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: 1, flatShading: true }, o));
const dummy = new THREE.Object3D();
let seed = 1;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

function flagTex() {
  const c = document.createElement("canvas");
  c.width = 160; c.height = 100;
  const x = c.getContext("2d");
  x.fillStyle = "#006aa7"; x.fillRect(0, 0, 160, 100);
  x.fillStyle = "#fecc02"; x.fillRect(50, 0, 20, 100); x.fillRect(0, 40, 160, 20);
  return new THREE.CanvasTexture(c);
}

function disposeTree(o) {
  o.traverse((n) => {
    if (n.geometry) n.geometry.dispose();
    if (n.material) [].concat(n.material).forEach((m) => { if (m.map) m.map.dispose(); m.dispose(); });
  });
}

// ---------- the world ----------
let T, world, S = [], obstacles = [], lakes = [];
let groundY = () => 0; // the terrain's height at (x, z); set by buildWorld()

function buildWorld(key) {
  if (world) { scene.remove(world); disposeTree(world); }
  T = THEMES[key]; T.key = key;
  world = new THREE.Group(); scene.add(world);
  scene.background.setHex(T.sky); scene.fog.color.setHex(T.sky);
  [scene.fog.near, scene.fog.far] = T.fog;
  hemi.color.setHex(T.hemi[0]); hemi.groundColor.setHex(T.hemi[1]); hemi.intensity = T.hemi[2];
  sun.color.setHex(T.sun[0]); sun.intensity = T.sun[1];
  seed = T.seed; obstacles = []; lakes = [];
  const add = (o) => { world.add(o); return o; };

  // the track: a closed spline, sampled M times
  const ctrl = [];
  for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2, r = T.track(a); ctrl.push(new V3(Math.cos(a) * r * 1.35, 0, Math.sin(a) * r)); }
  const curve = new THREE.CatmullRomCurve3(ctrl, true, "centripetal");
  S = [];
  for (let i = 0; i < M; i++) {
    const p = curve.getPointAt(i / M), t = curve.getTangentAt(i / M);
    S.push({ x: p.x, z: p.z, tx: t.x, tz: t.z, nx: -t.z, nz: t.x });
  }
  const ribbon = (a, b, y, color) => {
    const pos = [], idx = [];
    S.forEach((s) => pos.push(s.x + s.nx * a, y, s.z + s.nz * a, s.x + s.nx * b, y, s.z + s.nz * b));
    for (let i = 0; i < M; i++) { const j = (i + 1) % M, A = i * 2, C = j * 2; idx.push(A, C, A + 1, A + 1, C, C + 1); }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    add(new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color, roughness: 1, side: THREE.DoubleSide }))).receiveShadow = true;
  };
  ribbon(-W / 2 - 3.5, W / 2 + 3.5, 0.06, T.berm);
  ribbon(-W / 2, W / 2, 0.14, T.road);
  if (T.winter) { ribbon(-3.4, -2.4, 0.2, T.mark); ribbon(2.4, 3.4, 0.2, T.mark); }
  else { ribbon(W / 2 - 0.9, W / 2 - 0.5, 0.2, T.mark); ribbon(-W / 2 + 0.5, -W / 2 + 0.9, 0.2, T.mark); }

  const trackDist = (x, z) => { let b = 1e9; for (let i = 0; i < M; i += 4) { const s = S[i], d = (s.x - x) ** 2 + (s.z - z) ** 2; if (d < b) b = d; } return Math.sqrt(b); };
  const keep = []; // places kept free (lakes, houses, the start)
  const free = (x, z, pad) => keep.every((k) => (k.x - x) ** 2 + (k.z - z) ** 2 > (k.r + pad) ** 2);

  // finish line and arch
  {
    const s = S[0], h = Math.atan2(s.tx, s.tz);
    const cv = document.createElement("canvas"); cv.width = 64; cv.height = 8;
    const c = cv.getContext("2d");
    for (let x = 0; x < 16; x++) for (let y = 0; y < 2; y++) { c.fillStyle = (x + y) % 2 ? "#222" : "#fff"; c.fillRect(x * 4, y * 4, 4, 4); }
    const tex = new THREE.CanvasTexture(cv); tex.magFilter = THREE.NearestFilter;
    const line = add(new THREE.Mesh(new THREE.PlaneGeometry(W, 1.8), new THREE.MeshStandardMaterial({ map: tex, roughness: 1 })));
    line.rotation.order = "YXZ"; line.rotation.set(-Math.PI / 2, h, 0); line.position.set(s.x, 0.22, s.z);
    const arch = new THREE.Group();
    [-1, 1].forEach((k) => {
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.6, 9, 0.6), mat(0xffffff)); p.position.set(k * (W / 2 + 1.5), 4.5, 0); p.castShadow = true; arch.add(p);
      const f = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.5), new THREE.MeshStandardMaterial({ map: flagTex(), side: THREE.DoubleSide, roughness: 1 }));
      f.position.set(k * (W / 2 + 2.7), 8.2, 0); arch.add(f);
    });
    const top = new THREE.Mesh(new THREE.BoxGeometry(W + 4, 1.4, 0.5), mat(0x006aa7)); top.position.y = 6.6; top.castShadow = true; arch.add(top);
    const yl = new THREE.Mesh(new THREE.BoxGeometry(W + 4.1, 0.35, 0.55), mat(0xfecc02)); yl.position.y = 6.6; arch.add(yl);
    arch.position.set(s.x, 0, s.z); arch.rotation.y = h; add(arch);
    keep.push({ x: s.x, z: s.z, r: W });
  }

  // lakes: water you cannot drive into in summer, ice to drift on in winter
  for (let n = 0; n < 400 && lakes.length < 5; n++) {
    const r = 16 + rnd() * 16, x = (rnd() - 0.5) * 700, z = (rnd() - 0.5) * 560;
    if (trackDist(x, z) < r + W / 2 + 8 || !free(x, z, r + 6)) continue;
    const shore = add(new THREE.Mesh(new THREE.CircleGeometry(r + 2.5, 22), mat(T.winter ? 0xffffff : 0xd9c79a)));
    shore.rotation.x = -Math.PI / 2; shore.position.set(x, 0.03, z);
    const water = add(new THREE.Mesh(new THREE.CircleGeometry(r, 22), new THREE.MeshStandardMaterial({ color: T.winter ? 0xbfdbea : 0x3d84b8, roughness: T.winter ? 0.25 : 0.35, metalness: 0.1 })));
    water.rotation.x = -Math.PI / 2; water.position.set(x, 0.08, z); water.receiveShadow = true;
    lakes.push({ x, z, r }); keep.push({ x, z, r: r + 3 });
    if (!T.winter) obstacles.push({ x, z, r: r - 1, kind: "water" });
  }

  // terrain: flat along the road and round the lakes, rolling hills further away
  const smooth = (a, b, v) => { const k = Math.max(0, Math.min(1, (v - a) / (b - a))); return k * k * (3 - 2 * k); };
  const hill = (x, z) => 0.5 + 0.5 * (Math.sin(x * 0.011 + 1.3) * Math.cos(z * 0.013 - 0.7) * 0.6 + Math.sin(x * 0.023 + z * 0.019 + T.seed) * 0.3 + Math.cos(x * 0.047 - z * 0.041 + 2) * 0.1);
  groundY = (x, z) => {
    let f = smooth(W / 2 + 22, W / 2 + 95, trackDist(x, z));
    if (f <= 0) return 0;
    for (const l of lakes) f = Math.min(f, smooth(l.r + 4, l.r + 30, Math.hypot(x - l.x, z - l.z)));
    return f * hill(x, z) * 20;
  };
  {
    const N = 160, g = new THREE.PlaneGeometry(1600, 1600, N, N);
    g.rotateX(-Math.PI / 2);
    const p = g.attributes.position, col = [], base = new THREE.Color(T.ground), c = new THREE.Color();
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i), y = groundY(x, z);
      p.setY(i, y);
      const n = Math.sin(x * 0.05 + z * 0.03) * Math.cos(z * 0.06 - x * 0.02) + (rnd() - 0.5) * 0.6;
      if (T.winter) c.copy(base).offsetHSL(0, 0, n * 0.012 - y * 0.0015);
      else c.copy(base).offsetHSL(n * 0.015, n * 0.05, n * 0.035 - y * 0.003);
      col.push(c.r, c.g, c.b);
    }
    g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
    g.computeVertexNormals();
    const ground = add(new THREE.Mesh(g, mat(0xffffff, { vertexColors: true })));
    ground.receiveShadow = true;
  }

  // falu-red cottages
  [60, 190, 330, 470, 560, 700, 760].forEach((k, n) => {
    const s = S[k], side = n % 2 ? 1 : -1, off = W / 2 + 13, x = s.x + s.nx * off * side, z = s.z + s.nz * off * side;
    if (!free(x, z, 5)) return;
    const rot = Math.atan2(s.tx, s.tz);
    house(x, z, rot, n);
    // a house is a box (8 × 6 m with its trim), a wall the car scrapes along
    keep.push({ x, z, r: 7 }); obstacles.push({ x, z, r: 5.3, kind: "house", hx: 4.2, hz: 3.2, rot });
  });

  // a midsummer pole in summer, a snowman in winter
  {
    const s = S[22], x = s.x + s.nx * (W / 2 + 9), z = s.z + s.nz * (W / 2 + 9), g = new THREE.Group();
    if (!T.winter) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 10, 6), mat(0x3f7a3a)); p.position.y = 5; g.add(p);
      const bar = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.3, 0.3), mat(0x3f7a3a)); bar.position.y = 8; g.add(bar);
      [-2, 2].forEach((dx) => { const r = new THREE.Mesh(new THREE.TorusGeometry(0.9, 0.18, 6, 12), mat(0x4d8f3e)); r.position.set(dx, 6.9, 0); g.add(r); });
      [0xfecc02, 0xe86fa8, 0xffffff].forEach((c, i) => { const f = new THREE.Mesh(new THREE.IcosahedronGeometry(0.3, 0), mat(c)); f.position.set(Math.sin(i * 2) * 0.4, 9.6 - i * 0.6, Math.cos(i * 2) * 0.4); g.add(f); });
    } else {
      [[1.3, 1.2], [1, 3], [0.7, 4.4]].forEach(([r, y]) => { const b = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), mat(0xffffff)); b.position.y = y; g.add(b); });
      const n = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.8, 6), mat(0xf08a3c)); n.rotation.x = Math.PI / 2; n.position.set(0, 4.4, 0.9); g.add(n);
      const hat = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.55, 0.7, 8), mat(0x006aa7)); hat.position.y = 5.2; g.add(hat);
    }
    g.traverse((o) => { o.castShadow = true; });
    g.position.set(x, 0, z); g.rotation.y = Math.atan2(s.tx, s.tz); add(g);
    // the midsummer pole stands firm; the snowman is knocked over
    if (T.winter) obstacles.push(movable({ x, z, r: 1.2, kind: "snowman" }, g)); else obstacles.push({ x, z, r: 0.4, kind: "post" });
    keep.push({ x, z, r: 4 });
  }

  // gärdsgård: the diagonal wooden fence
  {
    const sticks = [];
    [[90, 150, 1], [400, 450, -1], [610, 670, 1]].forEach(([a, b, side]) => {
      for (let i = a; i < b; i++) { const s = S[i], off = (W / 2 + 6) * side; sticks.push([s.x + s.nx * off, s.z + s.nz * off, Math.atan2(s.tx, s.tz)]); }
    });
    const fm = add(new THREE.InstancedMesh(new THREE.BoxGeometry(0.14, 0.14, 2.8), mat(T.winter ? 0x6e5b4b : 0x8a7058), sticks.length * 2));
    sticks.forEach(([x, z, h], i) => {
      dummy.position.set(x, 0.9, z); dummy.rotation.set(0, h, 0); dummy.rotateX(-0.55); dummy.scale.set(1, 1, 1); dummy.updateMatrix(); fm.setMatrixAt(i * 2, dummy.matrix);
      dummy.position.set(x, 1.1, z); dummy.rotation.set(0, h + Math.PI / 2, 0); dummy.rotateX(-1.2); dummy.scale.set(1, 1, 0.45); dummy.updateMatrix(); fm.setMatrixAt(i * 2 + 1, dummy.matrix);
      if (i % 3 === 0) obstacles.push({ x, z, r: 0.2, kind: "post" });
      keep.push({ x, z, r: 1.5 });
    });
    fm.castShadow = true;
  }

  // pines and birches
  const pines = [], birches = [];
  for (let n = 0; n < 1200 && pines.length + birches.length < 560; n++) {
    const x = (rnd() - 0.5) * 760, z = (rnd() - 0.5) * 600, d = trackDist(x, z);
    if (d < W / 2 + 5 || d > 130 || !free(x, z, 2)) continue;
    (rnd() < 0.58 ? pines : birches).push({ x, z, y: groundY(x, z) - 0.3, s: 0.8 + rnd() * 0.7, r: rnd() * 6 });
    obstacles.push({ x, z, r: 0.45, kind: "tree" }); // the trunk: branches and needles give way
  }
  const pTrunk = add(new THREE.InstancedMesh(new THREE.CylinderGeometry(0.35, 0.5, 3, 5), mat(0x6b4a3a), pines.length));
  const pLow = add(new THREE.InstancedMesh(new THREE.ConeGeometry(2.3, 5.5, 7), mat(T.winter ? 0x2f5a44 : 0x2f6b3e), pines.length));
  const pTop = add(new THREE.InstancedMesh(new THREE.ConeGeometry(1.6, 4, 7), mat(T.winter ? 0xffffff : 0x3a7d48), pines.length));
  pines.forEach((t, i) => {
    dummy.rotation.set(0, t.r, 0); dummy.scale.setScalar(t.s);
    dummy.position.set(t.x, t.y + 1.5 * t.s, t.z); dummy.updateMatrix(); pTrunk.setMatrixAt(i, dummy.matrix);
    dummy.position.y = t.y + 4.6 * t.s; dummy.updateMatrix(); pLow.setMatrixAt(i, dummy.matrix);
    dummy.position.y = t.y + 7.2 * t.s; dummy.updateMatrix(); pTop.setMatrixAt(i, dummy.matrix);
  });
  const bTrunk = add(new THREE.InstancedMesh(new THREE.CylinderGeometry(0.22, 0.3, 7, 5), mat(0xf1ede4), birches.length));
  const bLeaf = T.winter ? null : add(new THREE.InstancedMesh(new THREE.IcosahedronGeometry(2, 0), mat(0xffffff), birches.length));
  const leafCols = [0x9ccc5a, 0x86bd4c, 0xb4d66a, 0x7fb04a].map((c) => new THREE.Color(c));
  birches.forEach((t, i) => {
    dummy.rotation.set(0, t.r, 0); dummy.scale.setScalar(t.s); dummy.position.set(t.x, t.y + 3.5 * t.s, t.z); dummy.updateMatrix(); bTrunk.setMatrixAt(i, dummy.matrix);
    if (bLeaf) {
      dummy.position.y = t.y + 7.4 * t.s; dummy.rotation.set(t.r, t.r * 2, 0); dummy.scale.set(t.s, t.s * 1.35, t.s); dummy.updateMatrix();
      bLeaf.setMatrixAt(i, dummy.matrix); bLeaf.setColorAt(i, leafCols[Math.floor(t.r * 10) % 4]);
    }
  });
  [pTrunk, pLow, pTop, bTrunk, bLeaf].forEach((m) => { if (m) m.castShadow = true; });

  // rocks in summer, snow heaps in winter
  {
    const list = [];
    for (let n = 0; n < 400 && list.length < 90; n++) {
      const x = (rnd() - 0.5) * 700, z = (rnd() - 0.5) * 560, d = trackDist(x, z);
      if (d > W / 2 + 4 && d < W / 2 + 18 && free(x, z, 1)) list.push([x, z, 0.5 + rnd() * 1.2]);
    }
    const rm = add(new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), mat(T.winter ? 0xf7f9fc : 0x9a948c), list.length));
    list.forEach(([x, z, s], i) => {
      dummy.position.set(x, s * 0.3, z); dummy.rotation.set(rnd(), rnd() * 6, rnd()); dummy.scale.set(s, s * 0.7, s); dummy.updateMatrix();
      rm.setMatrixAt(i, dummy.matrix); obstacles.push({ x, z, r: s * 0.9, kind: T.winter ? "snowbank" : "rock" });
    });
    rm.castShadow = true;
  }

  // moose near the road
  for (let n = 0, c = 0; n < 300 && c < 6; n++) {
    const x = (rnd() - 0.5) * 700, z = (rnd() - 0.5) * 560, d = trackDist(x, z);
    if (d < W / 2 + 9 || d > 40 || !free(x, z, 3)) continue;
    elk(x, z, rnd() * 6, groundY(x, z)); c++; keep.push({ x, z, r: 3 });
  }

  // road posts in summer (white with a black band), red snow poles in winter
  {
    const list = [];
    for (let i = 0; i < M; i += 14) for (const k of [-1, 1]) { const s = S[i], o = (W / 2 + 1.2) * k; list.push([s.x + s.nx * o, s.z + s.nz * o]); }
    const h = T.winter ? 1.9 : 1;
    const post = add(new THREE.InstancedMesh(new THREE.BoxGeometry(0.14, h, 0.14), mat(T.winter ? 0xd8322b : 0xf4f1ea), list.length));
    const band = add(new THREE.InstancedMesh(new THREE.BoxGeometry(0.16, T.winter ? 0.25 : 0.22, 0.16), mat(T.winter ? 0xffffff : 0x1d1d22), list.length));
    dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(1);
    list.forEach(([x, z], i) => {
      dummy.position.set(x, h / 2, z); dummy.updateMatrix(); post.setMatrixAt(i, dummy.matrix);
      dummy.position.y = h - 0.2; dummy.updateMatrix(); band.setMatrixAt(i, dummy.matrix);
    });
    post.castShadow = true;
  }

  // lupins along the verge and tufts of grass (summer)
  if (!T.winter && Q().lupins) {
    const lup = [], grass = [], grassMax = Math.round(1500 * Q().grass);
    const lupCols = [0x8a5cc9, 0xc768b8, 0x6f63d6, 0xf2eef8, 0xe88fc6];
    for (let n = 0; n < 70; n++) {
      const i = Math.floor(rnd() * M), k = rnd() < 0.5 ? -1 : 1, col = lupCols[Math.floor(rnd() * lupCols.length)];
      for (let j = 0; j < 10; j++) {
        const si = S[(i + Math.floor(rnd() * 8)) % M], o = (W / 2 + 4 + rnd() * 5) * k;
        const x = si.x + si.nx * o + (rnd() - 0.5), z = si.z + si.nz * o + (rnd() - 0.5);
        if (free(x, z, 0)) lup.push([x, z, col, 0.7 + rnd() * 0.6]);
      }
    }
    for (let n = 0; n < 2600 && grass.length < grassMax; n++) {
      const x = (rnd() - 0.5) * 700, z = (rnd() - 0.5) * 560, d = trackDist(x, z);
      if (d > W / 2 + 3.6 && d < 90 && free(x, z, 0)) grass.push([x, z, 0.6 + rnd() * 0.8, groundY(x, z)]);
    }
    const spike = add(new THREE.InstancedMesh(new THREE.ConeGeometry(0.17, 1, 5), mat(0xffffff), lup.length));
    const leaf = add(new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.35, 0), mat(0x4f8a3c), lup.length));
    const cc = new THREE.Color();
    lup.forEach(([x, z, col, sc], i) => {
      dummy.rotation.set(0, rnd() * 6, 0); dummy.scale.setScalar(sc);
      dummy.position.set(x, 0.85 * sc, z); dummy.updateMatrix(); spike.setMatrixAt(i, dummy.matrix); spike.setColorAt(i, cc.setHex(col));
      dummy.position.y = 0.2 * sc; dummy.scale.set(sc, sc * 0.6, sc); dummy.updateMatrix(); leaf.setMatrixAt(i, dummy.matrix);
    });
    const gm = add(new THREE.InstancedMesh(new THREE.ConeGeometry(0.28, 0.8, 4), mat(0xffffff), grass.length));
    const gCols = [0x5e9a3f, 0x6faa48, 0x4f8a36, 0x85b856].map((c) => new THREE.Color(c));
    grass.forEach(([x, z, sc, y], i) => {
      dummy.rotation.set((rnd() - 0.5) * 0.3, rnd() * 6, (rnd() - 0.5) * 0.3); dummy.scale.set(sc, sc * (0.7 + rnd() * 0.6), sc);
      dummy.position.set(x, y + 0.3 * sc, z); dummy.updateMatrix(); gm.setMatrixAt(i, dummy.matrix); gm.setColorAt(i, gCols[i % 4]);
    });
  }

  // white-wrapped hay bales in the meadows (summer)
  if (!T.winter) {
    const bm = mat(0xf3f3ef, { roughness: 0.5 });
    const bg = new THREE.CylinderGeometry(0.75, 0.75, 1.2, 10);
    for (let n = 0, c = 0; n < 200 && c < 7; n++) {
      const x = (rnd() - 0.5) * 600, z = (rnd() - 0.5) * 480, d = trackDist(x, z);
      if (d < W / 2 + 14 || d > 45 || !free(x, z, 4)) continue;
      c++; keep.push({ x, z, r: 4 });
      const cnt = 2 + Math.floor(rnd() * 3), a = rnd() * 6;
      for (let j = 0; j < cnt; j++) {
        const bx = x + Math.cos(a) * j * 1.7, bz = z + Math.sin(a) * j * 1.7;
        const b = add(new THREE.Mesh(bg, bm));
        b.rotation.set(0, a + rnd() * 0.4, Math.PI / 2); b.position.set(bx, groundY(bx, bz) + 0.75, bz); b.castShadow = b.receiveShadow = true;
        obstacles.push(movable({ x: bx, z: bz, r: 0.8, kind: "hay" }, b));
      }
    }
  }

  // spectators behind a tape at the start and at three corners
  {
    const people = [];
    const jackets = [0xd8322b, 0x006aa7, 0xfecc02, 0x2f6b3e, 0xf08a3c, 0x7a4fa8, 0x222428, 0xf4f1ea].map((c) => new THREE.Color(c));
    const skins = [0xf1c9a5, 0xe0ac87, 0xc58c64, 0x8d5a3b].map((c) => new THREE.Color(c));
    const tape = [];
    for (const at of [M - 20, 200, 420, 610]) {
      for (const k of [-1, 1]) {
        if (at > 400 && k === 1) continue;
        for (let j = 0; j < 22; j += 1) {
          const s = S[(at + j) % M], o1 = (W / 2 + 4.6) * k;
          tape.push([s.x + s.nx * o1, s.z + s.nz * o1, Math.atan2(s.tx, s.tz)]);
          if (rnd() < 0.5) continue;
          const o = (W / 2 + 6 + rnd() * 2.5) * k, x = s.x + s.nx * o + (rnd() - 0.5), z = s.z + s.nz * o + (rnd() - 0.5);
          if (!free(x, z, 0)) continue;
          people.push({ x, z, face: Math.atan2(-s.nx * k, -s.nz * k), flag: rnd() < 0.18, h: 0.9 + rnd() * 0.2 });
          obstacles.push({ x, z, r: 0.4, kind: "person" });
        }
      }
    }
    const legs = add(new THREE.InstancedMesh(new THREE.BoxGeometry(0.42, 0.85, 0.26), mat(0x2b3242), people.length));
    const torso = add(new THREE.InstancedMesh(new THREE.BoxGeometry(0.52, 0.7, 0.32), mat(0xffffff), people.length));
    const heads = add(new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.2, 1), mat(0xffffff), people.length));
    const hats = add(new THREE.InstancedMesh(new THREE.ConeGeometry(0.2, 0.3, 6), mat(0xffffff), people.length));
    const flags = [];
    people.forEach((p, i) => {
      dummy.rotation.set(0, p.face, 0); dummy.scale.set(1, p.h, 1);
      dummy.position.set(p.x, 0.42 * p.h, p.z); dummy.updateMatrix(); legs.setMatrixAt(i, dummy.matrix);
      dummy.position.y = 1.2 * p.h; dummy.updateMatrix(); torso.setMatrixAt(i, dummy.matrix); torso.setColorAt(i, jackets[i % jackets.length]);
      dummy.scale.setScalar(1); dummy.position.y = 1.2 * p.h + 0.58; dummy.updateMatrix(); heads.setMatrixAt(i, dummy.matrix); heads.setColorAt(i, skins[(i * 7) % skins.length]);
      dummy.position.y = 1.2 * p.h + 0.78; dummy.scale.setScalar(T.winter || i % 3 === 0 ? 1 : 0.001); dummy.updateMatrix(); hats.setMatrixAt(i, dummy.matrix); hats.setColorAt(i, jackets[(i + 3) % jackets.length]);
      if (p.flag) flags.push(p);
    });
    [legs, torso, heads].forEach((m) => { m.castShadow = true; });
    const ft = flagTex(), fm = new THREE.MeshStandardMaterial({ map: ft, side: THREE.DoubleSide, roughness: 1 });
    flags.forEach((p) => {
      const g = new THREE.Group();
      const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.4, 4), mat(0x8a7058)); stick.position.set(0.3, 1.9 * p.h, 0); g.add(stick);
      const f = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.5), fm); f.position.set(0.7, 2.4 * p.h, 0); f.rotation.y = 0.3; g.add(f);
      g.position.set(p.x, 0, p.z); g.rotation.y = p.face; add(g);
    });
    // red and white tape on little posts
    const tp = add(new THREE.InstancedMesh(new THREE.BoxGeometry(0.05, 0.08, 1.9), mat(0xffffff), tape.length));
    const tpost = add(new THREE.InstancedMesh(new THREE.CylinderGeometry(0.04, 0.04, 1, 4), mat(0x8a7058), Math.ceil(tape.length / 3)));
    tape.forEach(([x, z, h], i) => {
      dummy.rotation.set(0, h, 0); dummy.scale.setScalar(1); dummy.position.set(x, 0.85, z); dummy.updateMatrix();
      tp.setMatrixAt(i, dummy.matrix); tp.setColorAt(i, cc2.setHex(i % 2 ? 0xffffff : 0xd8322b));
      if (i % 3 === 0) { dummy.position.y = 0.5; dummy.updateMatrix(); tpost.setMatrixAt(i / 3, dummy.matrix); }
    });
  }

  // a jetty with a rowing boat in summer, an ice-fishing hut in winter
  lakes.forEach((l) => {
    const a = rnd() * 6, dx = Math.cos(a), dz = Math.sin(a), g = new THREE.Group();
    if (!T.winter) {
      const wood = mat(0x8a6a4c);
      const deck = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.15, 9), wood); deck.position.set(0, 0.45, 0); g.add(deck);
      for (const zz of [-4, -1.5, 1, 3.5]) for (const xx of [-0.8, 0.8]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 1, 5), wood); p.position.set(xx, 0.1, zz); g.add(p); }
      const hull = new THREE.Mesh(taperBox(1.3, 0.5, 3.6, -0.25, -0.15, 1.1), mat(0xb3261e)); hull.position.set(1.9, 0.3, 2.2); hull.rotation.y = 0.15; g.add(hull);
      const seat = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.08, 0.35), mat(0xf4f1ea)); seat.position.set(1.9, 0.5, 2.2); seat.rotation.y = 0.15; g.add(seat);
      g.position.set(l.x + dx * (l.r - 3.5), 0, l.z + dz * (l.r - 3.5)); g.rotation.y = Math.atan2(dx, dz);
    } else {
      const hut = new THREE.Mesh(new THREE.BoxGeometry(2, 1.9, 2.4), mat(0xb3261e)); hut.position.y = 0.95; g.add(hut);
      const roof = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.2, 2.7), mat(0xffffff)); roof.position.y = 2; g.add(roof);
      const door = new THREE.Mesh(new THREE.BoxGeometry(0.7, 1.3, 0.05), mat(0xf4f1ea)); door.position.set(0, 0.75, 1.22); g.add(door);
      const hole = new THREE.Mesh(new THREE.CircleGeometry(0.45, 12), mat(0x1d3a52)); hole.rotation.x = -Math.PI / 2; hole.position.set(1.8, 0.1, 1.4); g.add(hole);
      const px = l.x + dx * l.r * 0.45, pz = l.z + dz * l.r * 0.45;
      g.position.set(px, 0, pz); g.rotation.y = a;
      obstacles.push({ x: px, z: pz, r: 1.6, kind: "house", hx: 1.05, hz: 1.25, rot: a }); // the ice-fishing hut
    }
    g.traverse((o) => { o.castShadow = true; o.receiveShadow = true; });
    add(g);
  });

  dust.forEach((d) => d.m.material.color.setHex(T.dust));
  snow.visible = T.winter;
}

function house(x, z, rot, n) {
  const g = new THREE.Group(), red = mat(0x9b2a22), white = mat(0xf4f1ea);
  const b = (w, h, l, px, py, pz, m) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, l), m); o.position.set(px, py, pz); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
  b(8, 4.5, 6, 0, 2.25, 0, red);
  [[-4, -3], [4, -3], [-4, 3], [4, 3]].forEach(([cx, cz]) => b(0.35, 4.6, 0.35, cx, 2.3, cz, white));
  [-2.2, 2.2].forEach((wx) => [-3.02, 3.02].forEach((wz) => { b(1.4, 1.4, 0.1, wx, 2.6, wz, white); b(1, 1, 0.14, wx, 2.6, wz, mat(0x2a3140)); }));
  b(1.2, 2.4, 0.12, 0, 1.2, 3.02, white);
  const sh = new THREE.Shape(); sh.moveTo(-3.3, 0); sh.lineTo(3.3, 0); sh.lineTo(0, 2.4); sh.lineTo(-3.3, 0);
  const gg = new THREE.ExtrudeGeometry(sh, { depth: 8, bevelEnabled: false }); gg.translate(0, 0, -4);
  const gable = new THREE.Mesh(gg, red); gable.rotation.y = Math.PI / 2; gable.position.y = 4.5; gable.castShadow = true; g.add(gable);
  const roofM = mat(T.winter ? 0xffffff : 0x2e2a2a), ang = Math.atan2(2.4, 3.3);
  [-1, 1].forEach((k) => { const r = new THREE.Mesh(new THREE.BoxGeometry(8.8, 0.3, 4.4), roofM); r.position.set(0, 5.75, k * 1.65); r.rotation.x = k * ang; r.castShadow = true; g.add(r); });
  b(0.7, 1.6, 0.7, 2.2, 6.6, -0.8, red);
  if (n % 2 === 0) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 9, 6), white); p.position.set(6, 4.5, 3); p.castShadow = true; g.add(p);
    const f = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.5), new THREE.MeshStandardMaterial({ map: flagTex(), side: THREE.DoubleSide, roughness: 1 })); f.position.set(7.2, 8.2, 3); g.add(f);
  }
  g.position.set(x, 0, z); g.rotation.y = rot; world.add(g);
}

const cc2 = new THREE.Color();
function elk(x, z, r, y = 0) {
  const g = new THREE.Group(), m = mat(0x5b3f2c), d = mat(0x3a281c);
  const b = (w, h, l, px, py, pz, mm = m) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, l), mm); o.position.set(px, py, pz); o.castShadow = true; g.add(o); };
  b(1.1, 1.3, 2.6, 0, 2.2, 0);
  [[-0.35, 0.9], [0.35, 0.9], [-0.35, -0.9], [0.35, -0.9]].forEach(([lx, lz]) => b(0.25, 1.7, 0.25, lx, 0.85, lz, d));
  b(0.55, 0.9, 0.55, 0, 2.9, 1.4); b(0.45, 0.5, 1.1, 0, 3.25, 1.95);
  b(1.8, 0.12, 0.6, 0, 3.7, 1.6, mat(0xd9c7a0));
  g.position.set(x, y, z); g.rotation.y = r; world.add(g); obstacles.push({ x, z, r: 1.4, kind: "elk" });
}

// ---------- cars ----------
function taperBox(w, h, L, ft, rt, pinch = 0.9) {
  const g = new THREE.BoxGeometry(w, h, L), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    if (p.getY(i) > 0) { p.setZ(i, p.getZ(i) > 0 ? p.getZ(i) - ft : p.getZ(i) + rt); p.setX(i, p.getX(i) * pinch); }
  }
  g.computeVertexNormals();
  return g;
}

function textSprite(text) {
  const c = document.createElement("canvas"); c.width = 256; c.height = 64;
  const x = c.getContext("2d");
  x.font = "800 34px Rubik, sans-serif";
  const w = Math.min(250, x.measureText(text).width + 28);
  x.fillStyle = "#0b1d33cc"; x.beginPath(); x.roundRect ? x.roundRect(128 - w / 2, 8, w, 48, 14) : x.rect(128 - w / 2, 8, w, 48); x.fill();
  x.fillStyle = "#fff"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(text, 128, 33);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthTest: false }));
  s.scale.set(6, 1.5, 1); s.position.y = 4;
  return s;
}

// Builds a car; returns { group, body, wheels }. Forward is +z.
function makeCar(def, label) {
  const group = new THREE.Group(), body = new THREE.Group(), wheels = [];
  group.add(body);
  const paint = mat(def.col, { roughness: 0.55 }), glass = mat(0x2a3a4c, { roughness: 0.15, transparent: true, opacity: 0.62 });
  const chrome = mat(0xd9dde2, { roughness: 0.25, metalness: 0.6 }), black = mat(0x18191c);
  const add = (geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; body.add(o); return o; };
  const { len: L, wid: Wd, bh, cab } = def, y0 = 0.42;
  add(taperBox(Wd, bh, L, def.ft, def.rt, def.round ? 0.92 : 0.98), paint, 0, y0 + bh / 2, 0);
  add(new THREE.BoxGeometry(Wd + 0.02, 0.16, L - 0.3), mat(def.stripe), 0, y0 + bh * 0.35, 0);
  const cy = y0 + bh + cab.h / 2;
  add(taperBox(Wd * 0.9, cab.h, cab.L, cab.ft, cab.rt, def.round ? 0.85 : 0.94), glass, 0, cy, cab.z);
  const rl = cab.L - cab.ft - cab.rt, rz = cab.z + (cab.rt - cab.ft) / 2;
  add(new THREE.BoxGeometry(Wd * 0.9 * (def.round ? 0.85 : 0.94) + 0.02, 0.1, rl + 0.05), mat(def.roof, { roughness: 0.6 }), 0, cy + cab.h / 2, rz);
  [L / 2, -L / 2].forEach((z) => add(new THREE.BoxGeometry(Wd + 0.05, 0.16, 0.18), mat(0xc9ccd1, { roughness: 0.4 }), 0, y0 + 0.08, z));
  const lampG = def.round ? new THREE.CylinderGeometry(0.17, 0.17, 0.08, 10) : new THREE.BoxGeometry(0.4, 0.2, 0.08);
  [-1, 1].forEach((k) => {
    const l = add(lampG, mat(0xfff3b0, { emissive: 0xffe08a, emissiveIntensity: 0.8 }), k * Wd * 0.32, y0 + bh * 0.6, L / 2 - def.ft * 0.4 + 0.02);
    if (def.round) l.rotation.x = Math.PI / 2;
  });
  [-1, 1].forEach((k) => add(new THREE.BoxGeometry(0.32, 0.16, 0.06), mat(0xff3030, { emissive: 0xaa0000 }), k * Wd * 0.35, y0 + bh * 0.6, -L / 2 + def.rt * 0.4 - 0.02));
  // details: flared wheel arches, grille, number plates, mirrors, exhaust, chrome belt line, a driver and co-driver
  const wzA = L / 2 - 0.85;
  for (const z of [wzA, -wzA]) add(new THREE.BoxGeometry(Wd + 0.14, 0.13, 1.1), paint, 0, 0.84, z);
  add(new THREE.BoxGeometry(Wd * 0.52, bh * 0.32, 0.06), black, 0, y0 + bh * 0.45, L / 2 - def.ft * 0.45 + 0.03);
  add(new THREE.BoxGeometry(Wd * 0.52, 0.04, 0.07), chrome, 0, y0 + bh * 0.45, L / 2 - def.ft * 0.45 + 0.04);
  for (const k of [1, -1]) {
    add(new THREE.BoxGeometry(0.52, 0.12, 0.03), mat(0xf6f6f2), 0, y0 + 0.24, k * (L / 2 + 0.1));
    add(new THREE.BoxGeometry(0.06, 0.12, 0.035), mat(0x1f4fa3), -0.23, y0 + 0.24, k * (L / 2 + 0.1));
    add(new THREE.BoxGeometry(0.16, 0.11, 0.08), paint, k * (Wd * 0.45 + 0.08), y0 + bh + 0.1, cab.z + cab.L / 2 - cab.ft * 0.6);
  }
  const ex = add(new THREE.CylinderGeometry(0.06, 0.06, 0.3, 8), chrome, Wd * 0.3, y0 + 0.04, -L / 2 - 0.08); ex.rotation.x = Math.PI / 2;
  add(new THREE.BoxGeometry(Wd * 0.9 + 0.03, 0.04, cab.L - 0.05), chrome, 0, y0 + bh + 0.02, cab.z);
  [[-0.36, 0xf4f1ea], [0.36, 0xfecc02]].forEach(([x, c]) => {
    add(new THREE.IcosahedronGeometry(0.19, 1), mat(c, { roughness: 0.4 }), x, y0 + bh + cab.h * 0.45, cab.z + 0.15);
    add(new THREE.BoxGeometry(0.4, 0.35, 0.3), mat(0x2b3242), x, y0 + bh + 0.1, cab.z + 0.05);
  });
  // start number on the doors
  const cv = document.createElement("canvas"); cv.width = cv.height = 64;
  const c = cv.getContext("2d");
  c.fillStyle = "#fff"; c.beginPath(); c.arc(32, 32, 30, 0, 7); c.fill();
  c.fillStyle = "#111"; c.font = "800 34px Rubik, sans-serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(def.num, 32, 34);
  const nm = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), transparent: true });
  [-1, 1].forEach((k) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.62), nm); p.position.set(k * (Wd / 2 + 0.02), y0 + bh * 0.55, 0.1); p.rotation.y = k * Math.PI / 2; body.add(p); });
  if (def.extra.includes("lights")) [-0.6, -0.2, 0.2, 0.6].forEach((x) => { const l = add(new THREE.CylinderGeometry(0.15, 0.15, 0.12, 10), mat(0xfff7cc, { emissive: 0xffe9a0, emissiveIntensity: 0.6 }), x, y0 + bh + 0.05, L / 2 + 0.1); l.rotation.x = Math.PI / 2; });
  if (def.extra.includes("rack")) { add(new THREE.BoxGeometry(Wd * 0.75, 0.08, rl * 0.9), mat(0x2a2a2a), 0, cy + cab.h / 2 + 0.22, rz); add(new THREE.BoxGeometry(0.6, 0.35, 1.1), mat(0x2f6b3e), 0, cy + cab.h / 2 + 0.42, rz - 0.2); }
  if (def.extra.includes("flaps")) [-1, 1].forEach((k) => add(new THREE.BoxGeometry(0.4, 0.4, 0.04), mat(0xc8102e), k * (Wd / 2 - 0.25), 0.35, -L / 2 * 0.62 - 0.45));
  if (def.extra.includes("spoiler")) add(new THREE.BoxGeometry(Wd * 0.8, 0.08, 0.45), mat(def.col, { roughness: 0.6 }), 0, cy - cab.h * 0.2, cab.z - cab.L / 2 + 0.1);
  if (def.extra.includes("turbo")) add(new THREE.BoxGeometry(0.5, 0.06, 0.7), mat(0x2a2a2e), 0, y0 + bh + 0.03, L / 2 - 0.9);
  if (def.extra.includes("glasstail")) add(new THREE.BoxGeometry(Wd * 0.78, bh * 0.55, 0.06), glass, 0, y0 + bh * 0.62, -L / 2 + def.rt * 0.3 - 0.02);
  const wz = L / 2 - 0.85;
  [[-1, wz], [1, wz], [-1, -wz], [1, -wz]].forEach(([k, z]) => {
    const piv = new THREE.Group(); piv.position.set(k * (Wd / 2 - 0.05), 0.42, z);
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.32, 10), mat(0x1d1d22)); w.rotation.z = Math.PI / 2; w.castShadow = true;
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.34, 8), mat(def.hub || 0xd8d8d8)); hub.rotation.z = Math.PI / 2;
    const spin = new THREE.Group(); spin.add(w, hub); piv.add(spin); group.add(piv); wheels.push(piv);
  });
  if (label) group.add(textSprite(label));
  return { group, body, wheels };
}

// ---------- dust and snow ----------
const dust = [];
for (let i = 0; i < 70; i++) {
  const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.6, 0), new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0, roughness: 1, flatShading: true, depthWrite: false }));
  m.visible = false; scene.add(m); dust.push({ m, life: 0, max: 1 });
}
let dustI = 0;
function puff(x, z, amt, colour) {
  const d = dust[dustI++ % dust.length];
  d.m.material.color.setHex(colour != null ? colour : T.dust);
  d.m.position.set(x + (Math.random() - 0.5), 0.5, z + (Math.random() - 0.5));
  d.m.visible = true; d.life = 1; d.max = amt; d.m.scale.setScalar(0.6);
}
function stepDust(dt) {
  for (const d of dust) {
    if (d.life <= 0) continue;
    d.life -= dt * 0.9; d.m.position.y += dt * 0.8; d.m.scale.multiplyScalar(1 + dt * 1.4);
    d.m.material.opacity = Math.max(0, d.life) * 0.55 * d.max;
    if (d.life <= 0) d.m.visible = false;
  }
}

const SN = 1400, snowPos = new Float32Array(SN * 3);
for (let i = 0; i < SN; i++) { snowPos[i * 3] = (Math.random() - 0.5) * 140; snowPos[i * 3 + 1] = Math.random() * 45; snowPos[i * 3 + 2] = (Math.random() - 0.5) * 140; }
const snowG = new THREE.BufferGeometry();
snowG.setAttribute("position", new THREE.BufferAttribute(snowPos, 3));
const snow = new THREE.Points(snowG, new THREE.PointsMaterial({ color: 0xffffff, size: 0.35, transparent: true, opacity: 0.9, depthWrite: false }));
snow.frustumCulled = false; scene.add(snow);
function stepSnow(dt, t, cx, cz) {
  if (!snow.visible) return;
  const p = snowPos;
  for (let i = 0; i < SN; i++) {
    let y = p[i * 3 + 1] - 7 * dt; if (y < 0) y += 45; p[i * 3 + 1] = y;
    p[i * 3] += Math.sin(t + i) * dt * 0.8;
    if (p[i * 3] - cx > 70) p[i * 3] -= 140; else if (cx - p[i * 3] > 70) p[i * 3] += 140;
    if (p[i * 3 + 2] - cz > 70) p[i * 3 + 2] -= 140; else if (cz - p[i * 3 + 2] > 70) p[i * 3 + 2] += 140;
  }
  snowG.attributes.position.needsUpdate = true;
}

function nearest(x, z, hint, range) {
  let b = 1e9, bi = hint;
  for (let k = -range; k <= range; k++) { const i = ((hint + k) % M + M) % M, s = S[i], d = (s.x - x) ** 2 + (s.z - z) ** 2; if (d < b) { b = d; bi = i; } }
  return bi;
}
// @license-end
