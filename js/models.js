// @license magnet:?xt=urn:btih:1f739d935676111cfff4b4693e3816e664797050&dn=gpl-3.0.txt GPL-3.0
// The 3D models that are not worked out in code: the animals and the spectators (vendor/models/, made by
// tools/models.py from the Microsoft Rocketbox avatars, MIT). They load on their own time: until they are there, or when they cannot be loaded,
// the simple figures of world.js stand in their place, and nothing in the race depends on them.
const PEOPLE_BIN = "vendor/models/people.bin";
let figures = null; // the loaded figures: [{ name, shoulder, height, top, geo: [detailed, simple] }]
// a file of models: a JSON header that says where each shape's arrays stand, and the arrays (see tools/models.py)
async function readModels(url) {
  const res = await fetch(url); if (!res.ok) throw new Error(url);
  const buf = await res.arrayBuffer(), n = new DataView(buf).getUint32(0, true), at = 4 + n;
  const head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), arr = (T, o, len) => new T(buf, at + o, len);
  head.shape = (l) => {
    const g = new THREE.BufferGeometry(), to = (T, o, len, k) => Float32Array.from(arr(T, o, len), (v) => v * k);
    g.setAttribute("position", new THREE.BufferAttribute(to(Int16Array, l.position, l.n * 3, head.scale), 3));
    g.setAttribute("normal", new THREE.BufferAttribute(to(Int8Array, l.normal, l.n * 3, 1 / 127), 3));
    if ("uv" in l) g.setAttribute("uv", new THREE.BufferAttribute(arr(Uint16Array, l.uv, l.n * 2), 2, true));
    if ("arm" in l) g.setAttribute("arm", new THREE.BufferAttribute(to(Int8Array, l.arm, l.n, 1 / 127), 1));
    if ("color" in l) g.setAttribute("color", new THREE.BufferAttribute(arr(Uint8Array, l.color, l.n * 3), 3, true));
    g.setIndex(new THREE.BufferAttribute(arr(Uint16Array, l.index, l.tris * 3), 1));
    return g;
  };
  return head;
}
async function loadModels() {
  await Promise.all([loadFigures(), loadAnimals()].map((p) => p.catch(() => {}))); // without them the simple ones stay
}
async function loadFigures() {
  const head = await readModels(PEOPLE_BIN);
  // a figure whose picture has not come in would be invisible: the simple ones stay until all of them are there
  await Promise.all(head.parts.map(async (p) => { const tx = await new THREE.TextureLoader().loadAsync(`vendor/models/${p.name}.webp`); tx.flipY = false; figureTex[p.name] = tx; }));
  figures = head.parts.map((p) => Object.assign(p, { geo: p.lods.map(head.shape) })).map((f) => Object.assign(f, { hat: hatFit(f.geo[0], f.height) }));
  // the crowd that already stands along the road
  if (life.people) { drawCrowd(life.people); posePeople(0, 1e9, 1e9); }
}
// The moose and the reindeer (vendor/models/animals.bin, our own, made by tools/animals.py): a body, legs and a head
// that take the place of the simple shapes in the groups that stepAnimals() moves.
let beasts = null; // { elk: { body, front, back, head }, reindeer: { … } }
async function loadAnimals() {
  const head = await readModels("vendor/models/animals.bin"), out = {};
  for (const k in head.animals) { out[k] = {}; for (const part in head.animals[k]) out[k][part] = head.shape(head.animals[k][part]); }
  beasts = out;
  for (const a of life.animals) dressAnimal(a.g);
}
function dressAnimal(g) {
  const b = g.userData.beast; if (!b || !beasts) return;
  const B = beasts[b.kind], coat = mat(b.tint, { vertexColors: true, tex: "fur", tn: 0.7, round: true });
  const put = (to, geo) => {
    for (const o of to.children.filter((c) => c.isMesh)) { to.remove(o); if (o.name !== "beast") o.geometry.dispose(); }
    const m = new THREE.Mesh(geo, coat); m.name = "beast"; m.castShadow = true; to.add(m);
  };
  put(g, B.body); put(b.head, B.head); b.legs.forEach((l, i) => put(l, i > 1 ? B.back : B.front));
}
const figureTex = {};
function figurePicture(name) {
  return sharp(figureTex[name]); // loadFigures() brought it in
}
// Where a beanie (PEOPLE.hat() in world.js) sits on a figure's head: measured on the head itself, a band from 6 to 12 cm
// below its top, and not on its highest point, which may be a bun or a tuft at the back. Gives the hat's middle [x, y, z]
// and its scale across, up and along, so that it fits the head round, ends above the eyes and does not hide the face.
function hatFit(g, H) {
  const P = g.attributes.position.array, A = g.attributes.arm.array, n = A.length;
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9, top = 0;
  for (let i = 0; i < n; i++) {
    const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2]; if (A[i] || y < H - 0.12 || y > H - 0.06) continue;
    x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z);
  }
  const rx = (x1 - x0) / 2, xc = (x0 + x1) / 2, rz = Math.min((z1 - z0) / 2, 1.3 * rx), zc = z1 - rz; // from the forehead back: a bun makes no head longer
  for (let i = 0; i < n; i++) { const x = P[i * 3] - xc, z = P[i * 3 + 2] - zc; if (!A[i] && x * x + z * z < 0.56 * rx * rx) top = Math.max(top, P[i * 3 + 1]); }
  const up = 0.72; // the hat's brim (0.18 below its middle) 10 cm below the top of the head, above the eyebrows
  return [xc, top - 0.1 + 0.18 * up, zc, (rx + 0.016) / 0.13, up, (rz + 0.016) / 0.13];
}
// Each instance has its pose in `iPose`: how far its left and its right arm are lifted (radians from hanging down,
// + sideways and up), how high it hops, and a number that gives its clothes a shade of their own; and in `iStep` how far
// its legs are apart as it walks (radians, + the left one in front; the arms swing against them); in `iReach` how far both
// arms reach forward (radians), for who pushes or holds something (js/people.js).
const POSE_HEAD = "attribute float arm; attribute vec4 iPose; attribute float iStep; attribute float iReach; uniform vec2 uShoulder;\nfloat poseA() { return arm > 0.0 ? arm * iPose.y : arm * iPose.x; }\n";
const POSE_NORMAL = "\n{ float a = poseA(), c = cos( a ), s = sin( a ); objectNormal.xy = mat2( c, s, -s, c ) * objectNormal.xy; }\n";
const POSE_POINT = "\n{ float a = poseA(), c = cos( a ), s = sin( a ); vec2 q = vec2( arm < 0.0 ? -uShoulder.x : uShoulder.x, uShoulder.y ); transformed.xy = q + mat2( c, s, -s, c ) * ( transformed.xy - q );\n  if ( iStep != 0.0 && ( arm == 0.0 || iReach == 0.0 ) ) { float hip = uShoulder.y * 0.62, k = arm != 0.0 ? - 0.7 * sign( arm ) : clamp( position.x * 16.0, -1.0, 1.0 ) * smoothstep( hip + 0.03, hip - 0.16, position.y ), b = iStep * k, top = arm != 0.0 ? uShoulder.y : hip, cb = cos( b ), sb = sin( b ); vec2 l = vec2( transformed.y - top, transformed.z ); transformed.yz = vec2( top + l.x * cb + l.y * sb, l.y * cb - l.x * sb ); }\n  if ( iReach != 0.0 && arm != 0.0 ) { float b = iReach * abs( arm ), cb = cos( b ), sb = sin( b ); vec2 l = vec2( transformed.y - uShoulder.y, transformed.z ); transformed.yz = vec2( uShoulder.y + l.x * cb + l.y * sb, l.y * cb - l.x * sb ); }\n  transformed.y += iPose.z; }\n";
function posed(m, shoulder, picture) {
  const own = m.onBeforeCompile;
  m.onBeforeCompile = function (sh) {
    if (picture) own.call(this, sh);
    sh.uniforms.uShoulder = { value: new THREE.Vector2(...shoulder) };
    sh.vertexShader = POSE_HEAD + (picture ? "varying vec3 vShade;\n" : "") + sh.vertexShader.replace("#include <beginnormal_vertex>", "#include <beginnormal_vertex>" + (picture ? POSE_NORMAL : ""))
      .replace("#include <begin_vertex>", "#include <begin_vertex>" + POSE_POINT + (picture ? "vShade = 1.0 + 0.17 * cos( 6.283 * ( iPose.w + vec3( 0.0, 0.33, 0.67 ) ) );\n" : ""));
    // the picture's left two thirds are the clothes, the rest the head and the hair
    if (picture) sh.fragmentShader = "varying vec3 vShade;\n" + sh.fragmentShader.replace("#include <map_fragment>", "#include <map_fragment>\nif ( vUv.x < 0.666 ) diffuseColor.rgb *= vShade;");
  };
  m.customProgramCacheKey = () => (picture ? "figure" : "figureShadow"); return m;
}
// the crowd as instances, one mesh for each figure; list: the people of life.people, in the order they were placed. That
// mesh keeps everyone and is not drawn itself: stepCrowd() hands those in the picture to what is (userData.show): in
// full near by, simpler further away, and simple ones that only throw a shadow.
const CROWD_NEAR = 30, CROWD_SHADE = 48; // metres
function figureCrowd(list, add) {
  const lod = fine() ? 0 : 1, meshes = [];
  figures.forEach((f, k) => {
    const who = list.map((p, i) => i).filter((i) => (list[i].who ? list[i].who === f.name : (i * 5 + (i >> 3)) % figures.length === k)); if (!who.length) return;
    const g = new THREE.InstancedBufferGeometry(); for (const a in f.geo[lod].attributes) g.setAttribute(a, f.geo[lod].attributes[a]); g.setIndex(f.geo[lod].index);
    const pose = new THREE.InstancedBufferAttribute(new Float32Array(who.length * 4), 4); pose.setUsage(THREE.DynamicDrawUsage); g.setAttribute("iPose", pose);
    const walk = new THREE.InstancedBufferAttribute(new Float32Array(who.length), 1); walk.setUsage(THREE.DynamicDrawUsage); g.setAttribute("iStep", walk);
    const reach = new THREE.InstancedBufferAttribute(new Float32Array(who.length), 1); reach.setUsage(THREE.DynamicDrawUsage); g.setAttribute("iReach", reach);
    const m = new THREE.InstancedMesh(g, posed(mat(0xffffff, { map: figurePicture(f.name), alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.9 }), f.shoulder, true), who.length);
    m.customDepthMaterial = posed(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), f.shoulder, false);
    who.forEach((i, j) => {
      const p = list[i], s = 0.97 + (p.h - 1) * 0.6; p.fig = { m, j, size: s, hat: f.hat };
      dummy.position.set(p.x, p.y, p.z); dummy.rotation.set(0, p.face, 0); dummy.scale.setScalar(s); dummy.updateMatrix(); m.setMatrixAt(j, dummy.matrix);
      pose.setW(j, (i * 0.618) % 1);
    });
    m.name = "figure"; meshes.push(m);
    const part = (l) => {
      const h = new THREE.InstancedBufferGeometry(), put = (n) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(who.length * n), n); a.setUsage(THREE.DynamicDrawUsage); return a; };
      for (const a in f.geo[l].attributes) h.setAttribute(a, f.geo[l].attributes[a]);
      h.setIndex(f.geo[l].index); h.setAttribute("iPose", put(4)); h.setAttribute("iStep", put(1)); h.setAttribute("iReach", put(1));
      const o = new THREE.InstancedMesh(h, m.material, who.length); o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); o.frustumCulled = false; o.count = 0; o.name = "figure"; add(o); return o;
    };
    const full = lod ? null : part(0), far = part(1), dark = shadeOnly(part(1)); far.receiveShadow = true; if (full) full.receiveShadow = true; dark.customDepthMaterial = m.customDepthMaterial;
    m.userData.show = { full, far, dark };
  });
  return meshes;
}
// before every picture, when the camera is where it will be
const crowdFr = new THREE.Frustum(), crowdM = new THREE.Matrix4();
function stepCrowd() {
  const L = life.people; if (!L || L.legs || !L.figures || !L.grp.visible) return;
  camera.updateMatrixWorld(); const P = crowdFr.setFromProjectionMatrix(crowdM.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)).planes, c = camera.position, s = sun.target.position, spare = thriftK();
  const near = CROWD_NEAR * spare, shade = sun.castShadow ? CROWD_SHADE * spare : 0;
  for (const m of L.figures) {
    const { full, far, dark } = m.userData.show, M4 = m.instanceMatrix.array, A = m.geometry.attributes;
    for (const o of [full, far, dark]) if (o) o.count = 0;
    const put = (o, j) => {
      const n = o.count++, B = o.geometry.attributes, to = o.instanceMatrix.array;
      for (let e = 0; e < 16; e++) to[n * 16 + e] = M4[j * 16 + e];
      for (let e = 0; e < 4; e++) B.iPose.array[n * 4 + e] = A.iPose.array[j * 4 + e];
      B.iStep.array[n] = A.iStep.array[j]; B.iReach.array[n] = A.iReach.array[j];
    };
    for (let j = 0; j < m.count; j++) {
      const x = M4[j * 16 + 12], y = M4[j * 16 + 13] + 1, z = M4[j * 16 + 14], d = Math.hypot(x - c.x, y - c.y, z - c.z);
      if (Math.hypot(x - s.x, z - s.z) < shade) put(dark, j);
      if (d > PEOPLE_FAR) continue;
      let out = false; for (let a = 0; a < 4 && !out; a++) out = P[a].normal.x * x + P[a].normal.y * y + P[a].normal.z * z + P[a].constant < -1.8;
      if (!out) put(full && d < near ? full : far, j);
    }
    for (const o of [full, far, dark]) if (o) {
      o.visible = o.count > 0; if (!o.count) continue;
      const B = o.geometry.attributes; for (const [a, k] of [[o.instanceMatrix, 16], [B.iPose, 4], [B.iStep, 1], [B.iReach, 1]]) { a.updateRange.offset = 0; a.updateRange.count = o.count * k; a.needsUpdate = true; }
    }
  }
}
// @license-end
