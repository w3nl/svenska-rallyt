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
  figures = head.parts.map((p) => Object.assign(p, { geo: p.lods.map(head.shape) }));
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
// the crowd as instances, one mesh for each figure; list: the people of life.people, in the order they were placed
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
      const p = list[i], s = 0.97 + (p.h - 1) * 0.6; p.fig = { m, j, size: s, top: f.top };
      dummy.position.set(p.x, p.y, p.z); dummy.rotation.set(0, p.face, 0); dummy.scale.setScalar(s); dummy.updateMatrix(); m.setMatrixAt(j, dummy.matrix);
      pose.setW(j, (i * 0.618) % 1);
    });
    m.name = "figure"; m.castShadow = true; m.receiveShadow = true; add(m); meshes.push(m);
  });
  return meshes;
}
// @license-end
