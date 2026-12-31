// @license magnet:?xt=urn:btih:1f739d935676111cfff4b4693e3816e664797050&dn=gpl-3.0.txt GPL-3.0
// Svenska Rallyt: the 3D scene, the track and its surroundings, the cars, dust and snow.

const V3 = THREE.Vector3;
const renderer = new THREE.WebGLRenderer({ antialias: SETTINGS.quality !== "low" || sharpKept() > 1, powerPreference: "high-performance" });
// how soft the edge of a shadow is read: 16 places per pixel, or at middle quality 9 (LK_SHADOW in look.js)
function shadowKind() { renderer.shadowMap.type = fine() ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap; }
renderer.setPixelRatio(screenRatio());
renderer.shadowMap.enabled = true;
shadowKind();
document.body.prepend(renderer.domElement);
// Three.js throws a shader program away as soon as no material uses it any more, and builds it again the next time one
// does: every other car in the menu made 7 programs again, every other track some 25, each the same as a moment
// before, and building one is what makes a picture stand still. So every program is kept once it is made (all levels
// together need some 45): only what was never drawn before is built. `usedTimes` is how three.js counts its users.
const KEEP_MAX = 240, keptProgs = new WeakSet();
let keptN = 0;
function keepPrograms() {
  for (const p of renderer.info.programs || []) if (keptN < KEEP_MAX && !keptProgs.has(p)) { keptProgs.add(p); p.usedTimes++; keptN++; }
}
{ const draw = renderer.render.bind(renderer); renderer.render = (s, c) => { draw(s, c); keepPrograms(); }; }

const scene = new THREE.Scene();
scene.background = new THREE.Color();
scene.fog = new THREE.Fog(0, 100, 300);
const camera = new THREE.PerspectiveCamera(52, 1, 1, 900); // render() in main.js widens it with speed (CAM_FOV, CAM_FOV_FAST)
const hemi = new THREE.HemisphereLight();
scene.add(hemi);
const sun = new THREE.DirectionalLight();
sun.shadow.mapSize.setScalar(Q().shadow || 1024);
sun.castShadow = Q().shadow > 0;
Object.assign(sun.shadow.camera, { left: -50, right: 50, top: 50, bottom: -50, near: 1, far: 220 });
sun.shadow.normalBias = 0.05; sun.shadow.bias = -0.0004;
scene.add(sun, sun.target);
// The second light supplies only a shadow map. LK_CASCADE blends both maps for the actual sun.
const SUN_WIDE = 170, valleySun = new THREE.DirectionalLight(0xffffff, 0);
valleySun.castShadow = true; valleySun.shadow.autoUpdate = false;
valleySun.shadow.mapSize.setScalar(1024);
Object.assign(valleySun.shadow.camera, { left: -SUN_WIDE, right: SUN_WIDE, top: SUN_WIDE, bottom: -SUN_WIDE, near: 1, far: 550 });
valleySun.shadow.normalBias = 0.22; valleySun.shadow.bias = -0.00065;
const shadowDir = new V3(), shadowX = new V3(), shadowY = new V3(), shadowAt = new V3(), shadowOffset = new V3(), shadowForward = new V3();
let shadowWorld = null;
function stepShadows() {
  // Changing the light count recompiles every lit material. Pause the map, not the light, during a race.
  const wide = sun.castShadow && fine() && !SMALL_SCENERY && renderer.capabilities.isWebGL2;
  if (wide !== !!valleySun.parent) {
    if (wide) scene.add(valleySun, valleySun.target);
    else {
      scene.remove(valleySun, valleySun.target);
      if (valleySun.shadow.map) { valleySun.shadow.map.dispose(); valleySun.shadow.map = null; }
    }
    shadowWorld = null; sight.dirty = true;
  }
  LOOK.uWide.value = wide && thrift === 0 && !T.stars;
  if (!LOOK.uWide.value) { shadowWorld = null; valleySun.shadow.needsUpdate = false; }
  if (!sun.castShadow) return;
  shadowDir.subVectors(sun.position, sun.target.position).normalize();
  shadowX.set(shadowDir.z, 0, -shadowDir.x).normalize(); shadowY.crossVectors(shadowDir, shadowX);
  const snap = (p, step) => {
    const x = shadowX.dot(p), y = shadowY.dot(p);
    return shadowOffset.copy(shadowX).multiplyScalar(Math.round(x / step) * step - x)
      .addScaledVector(shadowY, Math.round(y / step) * step - y);
  };
  const near = snap(sun.target.position, 2 * sun.shadow.camera.right / sun.shadow.mapSize.x);
  sun.target.position.add(near); sun.position.add(near);
  if (!LOOK.uWide.value) return;
  camera.getWorldDirection(shadowForward); shadowForward.y = 0; shadowForward.normalize();
  shadowAt.copy(sun.target.position).addScaledVector(shadowForward, 36);
  if (shadowWorld !== world || shadowAt.distanceToSquared(valleySun.target.position) > 18 ** 2) {
    shadowAt.add(snap(shadowAt, 2 * SUN_WIDE / valleySun.shadow.mapSize.x));
    valleySun.target.position.copy(shadowAt); valleySun.position.copy(shadowAt).addScaledVector(shadowDir, 240);
    valleySun.shadow.needsUpdate = true; shadowWorld = world; sight.dirty = true;
  }
}

const mirrorCam = new THREE.PerspectiveCamera(), mirrorVP = new THREE.Matrix4(), mirrorView = new V3(), mirrorUp = new V3();
const mirrorFrustum = new THREE.Frustum(), mirrorFlat = new THREE.Box3(), mirrorPlane = new THREE.Plane(), mirrorQ = new THREE.Vector4();
const mirrorEye = new V3(), mirrorRot = new THREE.Quaternion(), mirrorCheck = new THREE.Matrix4();
let mirrorTarget, mirrorAge = 0, mirrorLast = null;
function mirrorWater(mesh, y, line) {
  if (!fine() || SMALL_SCENERY || !renderer.capabilities.isWebGL2) return mesh;
  const u = { uMirrorT: { value: null }, uMirrorVP: { value: mirrorVP }, uMirrorY: { value: y }, uMirrorK: { value: 0 } };
  mesh.material.defines.LK_PLANAR = "";
  Object.assign(mesh.material.userData.look, u);
  (world.userData.mirrors ??= []).push({ mesh, u, y, line, box: null });
  return mesh;
}
// What the water does not show is not drawn in it either: whatever lies outside the mirrored view (three.js cannot tell,
// because the slanting near plane spoils its test) or is no more than a few points large in that small picture: animals and
// garden things far away. They were most of its work. mirrorKeep() gives them back.
const MIRROR_SMALL = 0.02, mirrorSphere = new THREE.Sphere(), mirrorLeft = [];
function mirrorCull() {
  mirrorFrustum.setFromProjectionMatrix(mirrorVP);
  scene.traverseVisible((o) => {
    if (!o.isMesh || o.isInstancedMesh || !o.frustumCulled || !o.layers.test(mirrorCam.layers)) return;
    if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
    mirrorSphere.copy(o.geometry.boundingSphere).applyMatrix4(o.matrixWorld);
    if (mirrorFrustum.intersectsSphere(mirrorSphere) && mirrorSphere.radius > MIRROR_SMALL * mirrorSphere.center.distanceTo(mirrorCam.position)) return;
    mirrorLeft.push(o, o.layers.mask); o.layers.mask = 0;
  });
}
function mirrorKeep() { for (let i = 0; i < mirrorLeft.length; i += 2) mirrorLeft[i].layers.mask = mirrorLeft[i + 1]; mirrorLeft.length = 0; }
function stepMirror() {
  const mirrors = world.userData.mirrors;
  if (!mirrors) return;
  for (const m of mirrors) m.u.uMirrorK.value = 0;
  if (thrift > 0 || !fine() || tunDark > 0.4 || (mode !== "race" && mode !== "watch")) return;
  camera.updateMatrixWorld();
  mirrorFrustum.setFromProjectionMatrix(mirrorCheck.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  const eye = camera.position;
  let best = null, height, distance = 150;
  for (const m of mirrors) {
    if (!m.mesh.visible) continue;
    m.box ??= new THREE.Box3().setFromObject(m.mesh);
    if (!mirrorFrustum.intersectsBox(m.box)) continue;
    let d = m.box.distanceToPoint(eye), y = m.y;
    if (m.line) {
      d = Infinity;
      for (const p of m.line) {
        const n = Math.hypot(p.x - eye.x, p.z - eye.z);
        if (n < d) { d = n; y = p.y; }
      }
    }
    if (d >= distance || eye.y < y + 0.3) continue;
    mirrorFlat.copy(m.box); mirrorFlat.min.y = y - 0.35; mirrorFlat.max.y = y + 0.35;
    if (mirrorFrustum.intersectsBox(mirrorFlat)) { best = m; height = y; distance = d; }
  }
  if (!best) return;
  const w = Math.min(384, Math.max(160, Math.round(renderer.domElement.width * 0.38))), h = Math.round(w / camera.aspect);
  mirrorTarget ??= new THREE.WebGLRenderTarget(w, h);
  // Reproject the last shore for up to two frames. Ripples still move every frame.
  if (best.u === mirrorLast && mirrorAge < 2 && mirrorTarget.width === w && mirrorTarget.height === h &&
      Math.abs(best.u.uMirrorY.value - height) < 0.04 && eye.distanceToSquared(mirrorEye) < 2.5 ** 2 && camera.quaternion.angleTo(mirrorRot) < 0.055) {
    mirrorAge++; best.u.uMirrorK.value = 1; return;
  }
  if (mirrorTarget.width !== w || mirrorTarget.height !== h) mirrorTarget.setSize(w, h);
  camera.getWorldDirection(mirrorView); mirrorView.y *= -1;
  mirrorCam.position.copy(eye); mirrorCam.position.y = 2 * height - eye.y;
  mirrorUp.setFromMatrixColumn(camera.matrixWorld, 1); mirrorUp.y *= -1;
  mirrorCam.up.copy(mirrorUp);
  mirrorCam.lookAt(mirrorView.add(mirrorCam.position)); mirrorCam.updateMatrixWorld();
  mirrorCam.projectionMatrix.copy(camera.projectionMatrix);
  mirrorVP.multiplyMatrices(mirrorCam.projectionMatrix, mirrorCam.matrixWorldInverse);
  // Oblique near plane: the mirrored camera sees the shore above the water, not the lake bed.
  mirrorPlane.setComponents(0, 1, 0, -height + 0.04).applyMatrix4(mirrorCam.matrixWorldInverse);
  const n = mirrorPlane.normal, p = mirrorCam.projectionMatrix.elements;
  mirrorQ.set((Math.sign(n.x) + p[8]) / p[0], (Math.sign(n.y) + p[9]) / p[5], -1, (1 + p[10]) / p[14]);
  const k = 2 / (n.x * mirrorQ.x + n.y * mirrorQ.y + n.z * mirrorQ.z + mirrorPlane.constant * mirrorQ.w);
  p[2] = n.x * k; p[6] = n.y * k; p[10] = n.z * k + 1; p[14] = mirrorPlane.constant * k;
  mirrorCam.projectionMatrixInverse.copy(mirrorCam.projectionMatrix).invert();
  const target = renderer.getRenderTarget(), auto = renderer.shadowMap.autoUpdate, update = renderer.shadowMap.needsUpdate;
  if (sky) sky.position.copy(mirrorCam.position);
  best.mesh.visible = false;
  renderer.shadowMap.autoUpdate = renderer.shadowMap.needsUpdate = false;
  try { mirrorCull(); renderer.setRenderTarget(mirrorTarget); renderer.render(scene, mirrorCam); }
  finally {
    mirrorKeep();
    renderer.setRenderTarget(target); renderer.shadowMap.autoUpdate = auto; renderer.shadowMap.needsUpdate = update;
    best.mesh.visible = true; if (sky) sky.position.copy(eye);
  }
  best.u.uMirrorY.value = height; best.u.uMirrorT.value = mirrorTarget.texture; best.u.uMirrorK.value = 1;
  mirrorAge = 0; mirrorLast = best.u; mirrorEye.copy(eye); mirrorRot.copy(camera.quaternion);
}
// the car's headlights, on in the dusk and at night (render() puts them in front of the car you follow)
const headLight = new THREE.SpotLight(0xfff0cc, 0, 80, 0.6, 0.55, 1);
scene.add(headLight, headLight.target);

// mat() (a lit material), waterMat(), leafMat() and the rounded shapes are in look.js
const dummy = new THREE.Object3D();
let seed = 1;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

function flagTex() {
  if (flagTex.tex) return flagTex.tex; // one texture for every flag (disposeTree() drops it with the world)
  const c = document.createElement("canvas");
  c.width = 160; c.height = 100;
  const x = c.getContext("2d");
  x.fillStyle = "#006aa7"; x.fillRect(0, 0, 160, 100);
  x.fillStyle = "#fecc02"; x.fillRect(50, 0, 20, 100); x.fillRect(0, 40, 160, 20);
  return (flagTex.tex = new THREE.CanvasTexture(c));
}

// Flags fly with the wind (stepFlags(), from stepLife(), turns and waves them; windNow() in main.js gives the wind).
// Each is a pivot at the top of its pole with a cloth hanging from it along +x, kept in life.flags; yaw is the pole's
// parent's turn, so the cloth can point downwind.
function addFlag(parent, x, y, z, w, h, yaw) {
  const g = new THREE.PlaneGeometry(w, h, 8, 2); g.translate(w / 2, -h / 2, 0);
  if (!flagTex.mat) flagTex.mat = mat(0xffffff, { map: flagTex(), side: THREE.DoubleSide });
  const pivot = new THREE.Group(); pivot.position.set(x, y, z);
  pivot.add(new THREE.Mesh(g, flagTex.mat)); parent.add(pivot);
  life.flags.push({ pivot, geo: g, base: Float32Array.from(g.attributes.position.array), w, yaw, ph: life.flags.length * 1.7 });
}
// (wx, wz): where the wind blows to, ms: how hard. Calm: the flags hang down; a breeze lifts them, a gale holds them
// out straight and makes them flap fast. A flag far from the camera is turned but not waved: no one sees it.
function stepFlags(t, wx, wz, ms) {
  const down = Math.atan2(-wz, wx), droop = 0.06 + 1.45 * Math.pow(1 - Math.min(1, ms / 10), 1.6);
  const amp = 0.03 + Math.min(1, ms / 12) * 0.13, sp = 3 + ms * 0.6, camX = camera.position.x, camZ = camera.position.z;
  for (const f of life.flags) {
    f.pivot.rotation.set(0, down - f.yaw, -droop);
    const e = f.pivot.matrixWorld.elements;
    if ((e[12] - camX) ** 2 + (e[14] - camZ) ** 2 > 180 * 180 && e[15]) continue;
    const p = f.geo.attributes.position, b = f.base;
    for (let i = 0; i < p.count; i++) { const u = b[i * 3] / f.w; p.setZ(i, Math.sin(u * 5 - t * sp + f.ph) * amp * f.w * u); }
    p.needsUpdate = true;
  }
}

// Looking things up by place while a level is built: whatever has a place and a reach goes into cells of CELL metres
// (the very large and the odd ones into a list that is always looked at). cellsOf(list, reach) gives (x, z, pad) =>
// everything whose reach comes within pad of the point, in no particular order; things pushed onto the list later are
// taken in at the next look. keepGrid(keep) is keep.every(…) of the places kept free, without going through all of them.
const CELL = 32;
function cellsOf(list, reach) {
  const cells = new Map(), always = []; let done = 0;
  const key = (i, j) => i * 65536 + j;
  return (x, z, pad) => {
    for (; done < list.length; done++) {
      const k = list[done], r = reach(k);
      if (!(r <= CELL * 2) || !isFinite(k.x) || !isFinite(k.z)) { always.push(k); continue; }
      for (let i = Math.floor((k.x - r) / CELL); i <= Math.floor((k.x + r) / CELL); i++)
        for (let j = Math.floor((k.z - r) / CELL); j <= Math.floor((k.z + r) / CELL); j++) { const c = cells.get(key(i, j)); if (c) c.push(k); else cells.set(key(i, j), [k]); }
    }
    const out = new Set(always); pad = Math.max(0, pad);
    for (let i = Math.floor((x - pad) / CELL); i <= Math.floor((x + pad) / CELL); i++)
      for (let j = Math.floor((z - pad) / CELL); j <= Math.floor((z + pad) / CELL); j++) for (const k of cells.get(key(i, j)) || []) out.add(k);
    return out;
  };
}
function keepGrid(keep) {
  const near = cellsOf(keep, (k) => k.r);
  return (x, z, pad) => { for (const k of near(x, z, pad)) if (!((k.x - x) ** 2 + (k.z - z) ** 2 > (k.r + pad) ** 2)) return false; return true; };
}
function disposeTree(o) {
  if (o.userData.groundAO) o.userData.groundAO.dispose();
  o.traverse((n) => {
    if (n.geometry) n.geometry.dispose();
    if (n.userData.nets) n.userData.nets.forEach((g) => g.dispose()); // (a car's, near and far: carmesh.js)
    if (n.material) [].concat(n.material).forEach((m) => { if (m.map) TEX_LATER.add(m.map); m.dispose(); });
  });
  if (TEX_LATER.size && typeof chore === "function") chore(texLater);
}
// Many pictures are shared: the spectators', the leaves', the plates', a sign's, kept by the code that made them. Given
// back to the graphics card with a world or a car, each was sent to it again a moment later (some 25 at every track,
// the spectators' eight large ones among them). So what disposeTree() gives up waits here until a whole world stands
// again, and only what nothing uses then is given back (dropUnused(): the world in use, the spares, every car).
// The same for the parked cars' shapes (homeCarGeo in homes.js), which a level built beside another let go of while
// the one in use still showed them.
const TEX_LATER = new Set(), GEO_LATER = new Set();
function texLater() { if (worldOk && !BUILD) dropUnused(); else if (TEX_LATER.size || GEO_LATER.size) chore(texLater); }
function dropUnused() {
  if (!TEX_LATER.size && !GEO_LATER.size) return;
  const used = new Set(), look = (o) => o && o.traverse((n) => { if (n.geometry) used.add(n.geometry); if (n.material) for (const m of [].concat(n.material)) if (m.map) used.add(m.map); });
  look(scene); look(world); for (const sp of SPARES) look(sp.vars.world);
  for (const x of TEX_LATER) if (!used.has(x)) x.dispose();
  for (const x of GEO_LATER) if (!used.has(x)) x.dispose();
  TEX_LATER.clear(); GEO_LATER.clear();
}

// ---------- the world ----------
let T, world, sky = null, S = [], obstacles = [], lakes = [];
// what moves in the world (stepLife()): waving flags, the spectators, the animals, birds and clouds; roadDist(x, z)
// is the distance to the road, kept from buildWorld() so animals can keep away from it
let life = { flags: [], people: null, animals: [], birds: [], clouds: [] }, roadDist = () => 1e9;
// the edge of the world (see edgeOf() in buildWorld()): metres past it, below 0 where you can drive; edgeRock(x, z)
// is how high the rock stands there (low: a fence)
let edgeAt = () => -1e9, edgeRock = () => 0;
// per road sample: tunnelK 1 inside a tunnel (0 outside), darkK how dark it is there (light fades in past the
// portal), shelterK how much of the wind is kept off (1 in a tunnel, part of it in a rock cutting)
let tunnelK = new Uint8Array(M), darkK = new Float32Array(M), shelterK = new Float32Array(M);
let bridgeK = new Uint8Array(M); // 1 on a bridge over the river
let cityK = new Uint8Array(M); // 1 where the road runs through a town (city)
let iceK = new Uint8Array(M); // 1 on the ice road over a frozen lake (icelake)
// a level with more road samples (samplesOf()) gets per-sample arrays of its own length
function sampleArrays(n) {
  M = n; // (always new ones: the old ones may belong to the spare world, worldSave())
  cityK = new Uint8Array(n);
  tunnelK = new Uint8Array(n); darkK = new Float32Array(n); shelterK = new Float32Array(n); bridgeK = new Uint8Array(n); iceK = new Uint8Array(n);
}
let riverLine = null; // the river's middle line { pts: [{ x, z, y }, …], w half-width } for the route map, or null
let groundY = () => 0; // the terrain's height at (x, z); set by buildWorld()
let waterAt = () => null; // the water level at (x, z) if there is open water there (a lake in summer, the river), else null
let iceAt = () => false; // whether (x, z) lies on the frozen big lake (icelake): the car slides on its ice
let iceMap = null; // the frozen big lake for the route map: { pts: [[x, z], …] on a grid of `cell` metres }, or null
// a jump (jumps in LEVELS): how high its lip stands over the road, the metres of ramp up to it and of drop after it
const DAM_UP = 1.9; // metres the causeway over an open lake (lake) lies above the water
const JUMP_H = 2.4, JUMP_UP = 26, JUMP_DOWN = 30;

// buildWorld(key): the level LEVELS[key]; T is its season, then its time of day, then the level itself (later wins)
// Building takes from half a second to several on a phone, too long to stand still for. So it is a generator that
// stops at every `yield`: buildWorld() does all of it at once; beginWorld() and workWorld(ms) do it in pieces, a few
// milliseconds per picture, under a photo of the track (js/main.js in the menu, js/intro.js between two shots).
// worldOk is false while there is only half a world: nothing may read S, T or groundY() then (needWorld(), main.js).
// Between two pieces rnd()'s seed is kept, so the world is the same however it is built.
let BUILD = null, worldOk = false;
function buildWorld(key) { beginWorld(key); workWorld(Infinity); }
function beginWorld(key) {
  if (spareTake(key)) return; // built already beside this one
  worldAside();
  BUILD = { key, it: worldSteps(key), seed: 1, done: 0 };
}
// some ms of building; true when nothing is left to do
function workWorld(ms) {
  const b = BUILD, end = performance.now() + ms; if (!b) return true;
  const other = seed; seed = b.seed;
  try {
    do {
      const n = b.it.next(); if (n.done) { BUILD = null; return true; }
      if (n.value) b.done = n.value; // the share that is done, for the loading bar
    } while (performance.now() < end);
    b.seed = seed; seed = other; return false;
  } catch (e) { BUILD = null; throw e; }
}
const worldReady = (key) => worldOk && !BUILD && T.key === key;
// the level's sky, light and fog in the scene, which every level shares: at the start of its building, or once it is
// taken from beside the other (spareTake())
function worldLook() {
  skyColours();
  if (sky) { world.remove(sky); disposeTree(sky); }
  sky = buildSky(); if (sky) world.add(sky);
  scene.background.setHex(T.sky); scene.fog.color.setHex(T.sky);
  [scene.fog.near, scene.fog.far] = T.fog;
  lightLook(); hemi.intensity = T.hemi[2] * LIGHT.hemi; sun.intensity = T.sun[1] * LIGHT.sun;
}
function worldWeather() {
  dust.forEach((d) => d.m.material.color.setHex(T.dust));
  snow.visible = T.winter && !T.fair;
  rain.visible = !!T.rain;
}

// ---------- the spare worlds ----------
// One or two more levels can stand ready beside the one in use (SPARES): in the menu the tracks on both sides of this
// one, in a film the next shot's level, in a championship the next stage. Each is built in pieces in quiet moments
// (spareWork()), and beginWorld() then takes it at once instead of building (spareTake()), the world it leaves becoming
// a spare in its turn, so that going back and forth is as quick. Every level's own state lives in globals of world.js
// and the files after it; worldSave() takes all of them and worldPut() puts them back, so a spare is built with its own
// and the one in use keeps its own: a global that a level sets and is not in these two lists mixes the worlds (the
// test "preload" finds it). What the scene shares (its fog, light and sky, the weather) is set only when a world is
// taken (worldLook()). A spare is built exactly as it would be at once (its own rnd() seed), so in a room everyone
// still has the same world. Each costs memory (some 100 MB more, and as much on the graphics card), so only where
// there is room (spareOk()), and two only with 8 GB or more (spareMax()).
let SPARES = []; // { key, q: the picture quality it was built at, vars: worldSave(), it: its building or null when whole, seed, done, fresh }
function worldSave() {
  return { T, world, sky, S, M, obstacles, lakes, life, roadDist, edgeAt, edgeRock, tunnelK, darkK, shelterK, bridgeK, cityK, iceK,
    riverLine, groundY, waterAt, iceAt, iceMap, worldOk, FAIRWAY, chanS, CANAL, canalS, canalSea, surfSpots, cropAt, fogFar,
    snowCut, meltSpots, RAIL, railS, FIELDS, TREE_PICS, flag: [flagTex.tex, flagTex.mat], fogNow: Object.assign({}, fogNow), homeM: Object.assign({}, homeM) };
}
function worldPut(v) {
  ({ T, world, sky, S, M, obstacles, lakes, life, roadDist, edgeAt, edgeRock, tunnelK, darkK, shelterK, bridgeK, cityK, iceK,
    riverLine, groundY, waterAt, iceAt, iceMap, worldOk, FAIRWAY, chanS, CANAL, canalS, canalSea, surfSpots, cropAt, fogFar,
    snowCut, meltSpots, RAIL, railS, FIELDS, TREE_PICS } = v);
  [flagTex.tex, flagTex.mat] = v.flag;
  Object.assign(fogNow, v.fogNow);
  for (const k in homeM) delete homeM[k]; Object.assign(homeM, v.homeM);
}
// a fresh, empty set of a level's globals, for a spare to begin with
function worldBlank() {
  return { T: null, world: null, sky: null, S: [], M, obstacles: [], lakes: [], life: { flags: [], people: null, animals: [], birds: [], clouds: [] }, roadDist: () => 1e9,
    edgeAt: () => -1e9, edgeRock: () => 0, tunnelK, darkK, shelterK, bridgeK, cityK, iceK, riverLine: null, groundY: () => 0, waterAt: () => null,
    iceAt: () => false, iceMap: null, worldOk: false, FAIRWAY: null, chanS: 0, CANAL: null, canalS: 0, canalSea: () => -1e9, surfSpots: [], cropAt: () => null,
    fogFar: null, snowCut: [null, null], meltSpots: [], RAIL: null, railS: 0, FIELDS: [], TREE_PICS: [], flag: [null, null], fogNow: { far: 0, haze: 0, call: -1, i: -1 }, homeM: {} };
}
// whether this device has room for a second world: not at low quality (the devices that need it), nor with less than
// 4 GB of memory where the browser says so, nor in a room (whose track is the host's to pick)
function spareOk() {
  if (SETTINGS.quality === "low" || (navigator.deviceMemory && navigator.deviceMemory < 4)) return false;
  return !(typeof netOn === "function" && netOn());
}
const spareMax = () => (memTight() ? 0 : (navigator.deviceMemory || 8) >= 8 ? 2 : 1);
// How much is kept for later (spare worlds, built cars) goes by the device's memory: navigator.deviceMemory where the
// browser says it (rounded GB), and where it also says how full the page's own memory is (performance.memory), less
// as that fills. memTight() is when nothing more should be kept: then freeMemory() lets go of what was.
function memTight() {
  const m = performance.memory;
  return !!(m && m.jsHeapSizeLimit && m.usedJSHeapSize > MEM_FULL * m.jsHeapSizeLimit);
}
const MEM_FULL = 0.6;
function freeMemory() {
  spareDrop();
  if (typeof dropCars === "function") dropCars();
  if (typeof dropRivalsAhead === "function") dropRivalsAhead();
}
const spareOf = (key) => SPARES.find((sp) => sp.key === key && sp.q === SETTINGS.quality);
// put a spare away for good (all of them without one)
function spareDrop(sp) {
  if (!sp) { while (SPARES.length) spareDrop(SPARES[0]); return; }
  SPARES = SPARES.filter((o) => o !== sp);
  const v = sp.vars; if (v.world) disposeTree(v.world);
  for (const p of v.TREE_PICS) { p.rt.dispose(); p.mesh.material.dispose(); }
}
// room for one more spare, keeping those of `keep` (the keys wanted now) as long as it can, else the newest
function spareRoom(keep = []) {
  for (const sp of SPARES.slice()) if (sp.q !== SETTINGS.quality) spareDrop(sp);
  while (SPARES.length >= spareMax()) spareDrop(SPARES.find((sp) => !keep.includes(sp.key)) || SPARES[0]);
}
// the world in use is put aside before another is built or taken: as a spare when it is whole and there is room
function worldAside() {
  if (!world) return;
  scene.remove(world);
  if (worldOk && !BUILD && spareOk()) { const sp = spareOf(T.key); if (sp) spareDrop(sp); spareRoom(); SPARES.push({ key: T.key, q: SETTINGS.quality, vars: worldSave(), it: null, seed: 1, done: 1 }); TREE_PICS = []; } // (its pictures of trees go along: else plantTrees() would empty them for the next level)
  else { disposeTree(world); clearTreePics(); if (!spareOk()) spareDrop(); }
  world = null;
}
// beginWorld(key): the spare of that level (built at this quality); the rest of its building, if any, goes on as an
// ordinary BUILD
function spareTake(key) {
  const sp = spareOf(key);
  if (!sp || sp.fresh) return false;
  SPARES = SPARES.filter((o) => o !== sp);
  worldAside();
  worldPut(sp.vars);
  scene.add(world); worldLook(); worldWeather(); sight.dirty = true;
  if (typeof figures !== "undefined" && figures && life.people && !life.people.figures) { drawCrowd(life.people); posePeople(0, 1e9, 1e9); } // the models came meanwhile
  if (typeof beasts !== "undefined" && beasts) for (const a of life.animals) if (!a.g.getObjectByName("beast")) dressAnimal(a.g);
  BUILD = sp.it ? { key, it: sp.it, seed: sp.seed, done: sp.done } : null;
  return true;
}
// some ms of building the spare world `key` beside the one in use (from tick(), in quiet moments); true when it is
// whole. keep: the other levels wanted as spares now, which it does not push out to make room
function spareWork(key, ms, keep = []) {
  if (!key || !LEVELS[key] || !spareOk() || BUILD || !worldOk) return false; // (never beside a world still being built)
  if (memTight()) { freeMemory(); return false; }
  if (key === T.key) return true;
  let sp = spareOf(key);
  if (!sp) { spareRoom(keep); sp = { key, q: SETTINGS.quality, vars: worldBlank(), it: null, seed: 1, done: 0, fresh: true }; SPARES.push(sp); }
  if (!sp.it && !sp.fresh) return true;
  const mine = worldSave(), other = seed, end = performance.now() + ms;
  worldPut(sp.vars); seed = sp.seed;
  if (sp.fresh) { sp.fresh = false; sp.it = worldSteps(key, true); }
  try {
    do {
      const n = sp.it.next(); if (n.done) { sp.it = null; break; }
      if (n.value) sp.done = n.value;
    } while (performance.now() < end);
  } catch (e) { sp.it = null; sp.vars = worldSave(); worldPut(mine); seed = other; spareDrop(sp); throw e; }
  sp.seed = seed; sp.vars = worldSave();
  worldPut(mine); seed = other;
  return !sp.it;
}
const spareReady = (key) => { const sp = spareOf(key); return !!sp && !sp.it && !sp.fresh; };
// side: built beside the world in use (spareWork()), which keeps the scene, its light and its sky until spareTake()
function* worldSteps(key, side) {
  worldOk = false;
  flagTex.tex = flagTex.mat = null; // a new texture with the new world (the old one goes with disposeTree())
  const L = LEVELS[key]; T = Object.assign({ lamps: 0 }, SEASONS[L.season], TIMES[L.time || "dag"], L, { key });
  sampleArrays(samplesOf(L));
  world = new THREE.Group(); sky = null; if (!side) scene.add(world); stillWorld(world);
  fogPlan(); if (!side) worldLook();
  seed = T.seed; obstacles = []; lakes = [];
  const snowWalls = []; // round the ice fishers
  clearSight();
  life = { wheel: null, flags: [], people: null, animals: [], birds: [], clouds: [], mills: [], falls: null, boats: [], beacon: null, smoke: [], ferry: null, tram: null, mist: [], train: null, folk: [], swim: [], seals: [], dogs: [], homes: [], fronts: [], huts: [], farms: [], pastures: [], lived: [], work: [], far: [], props: {}, nets: [], rally: [] };
  RAIL = null; surfSpots = []; meltSpots = []; CANAL = null; FAIRWAY = null;
  const add = (o) => { world.add(o); return o; };

  // the track: a closed spline through CTRL points of track(a) (the distance from the middle in every direction,
  // drawn 1.35 times as wide as deep), sampled M times evenly along its length; y is the road's height (flat unless
  // the level has rise(u))
  // (or, with a route, its pace notes: routePath() in data.js)
  S = [];
  if (T.route) for (const p of routePath(T.route, M, T.stage).pts) S.push({ x: p.x, z: p.z, tx: p.tx, tz: p.tz, nx: -p.tz, nz: p.tx, y: 0 });
  else {
    const ctrl = [];
    for (let i = 0; i < CTRL; i++) { const a = i / CTRL * Math.PI * 2, r = T.track(a); ctrl.push(new V3(Math.cos(a) * r * 1.35, 0, Math.sin(a) * r)); }
    const curve = new THREE.CatmullRomCurve3(ctrl, true, "centripetal");
    for (let i = 0; i < M; i++) { const p = curve.getPointAt(i / M), t = curve.getTangentAt(i / M); S.push({ x: p.x, z: p.z, tx: t.x, tz: t.z, nx: -t.z, nz: t.x, y: 0 }); }
  }
  if (T.rise) S.forEach((s, i) => (s.y = T.rise(i / M)));
  if (T.pit) { // down into the pit by the distance from its middle, evened out over some 60 m (js/mine.js)
    const y = S.map((s) => pitDrop(T.pit, s.x, s.z)), n = Math.round(30 / Math.hypot(S[1].x - S[0].x, S[1].z - S[0].z));
    S.forEach((s, i) => { let sum = 0; for (let k = -n; k <= n; k++) sum += y[(i + k + M) % M]; s.y += sum / (2 * n + 1); });
  }
  const hilly = !!T.rise || !!T.jumps;
  // the road over the sound (sound, js/island.js) lies on a bridge from i0 to i1; landY is the height the land takes from the
  // road: the road's own, but under that bridge a straight line from one shore to the other
  let over = null, landY = S.map((s) => s.y);
  if (T.sound) {
    const on = S.map((s) => [-1, 0, 1].some((k) => inSound(s.x + s.nx * (W / 2 + 3.5) * k, s.z + s.nz * (W / 2 + 3.5) * k) > -32));
    over = [on.indexOf(true), on.lastIndexOf(true)];
    for (let i = over[0]; i <= over[1]; i++) landY[i] = S[over[0]].y + (S[over[1]].y - S[over[0]].y) * (i - over[0]) / (over[1] - over[0]);
  }
  // the lap's length, the metres between two samples, and n metres as a number of samples (a stage: its road from
  // the first sample to the last, nothing joins its ends)
  const lapLen = S.reduce((sum, s, i) => sum + (T.stage && i === M - 1 ? 0 : Math.hypot(S[(i + 1) % M].x - s.x, S[(i + 1) % M].z - s.z)), 0);
  const step = lapLen / (T.stage ? M - 1 : M), sm = (m) => Math.max(1, Math.round(m / step));
  // where the race ends: a lap ends where it started (sample 0); a stage at its finish, STAGE_RUNOUT metres before
  // the road's end, so there is room to stop after the line
  T.fin = T.stage ? M - 1 - sm(STAGE_RUNOUT) : 0;
  T.len = T.stage ? T.fin * step : lapLen;
  // jumps: a kicker on the road at each lap fraction, JUMP_H metres high: a ramp that steepens up to its lip, so the
  // car leaves it going up, and a long drop after it to land on (stepCar() in main.js lets the car fly there)
  yield;
  for (const u of T.jumps || []) {
    const c = Math.round(u * M);
    for (let i = c - sm(JUMP_UP); i <= c + sm(JUMP_DOWN); i++) {
      const d = (i - c) * step, j = (i + M) % M;
      S[j].y += d <= 0 ? JUMP_H * Math.max(0, 1 + d / JUMP_UP) ** 1.6 : JUMP_H * (1 - smooth01(d / JUMP_DOWN));
      if (!over || j < over[0] || j > over[1]) landY[j] = S[j].y; // the land beside a jump comes up with it
    }
  }
  // how far the land reaches: the track's box plus a margin, and the terrain round it (HALF metres each way, so that
  // its edge stays hidden in the fog); decor is scattered over the box, more of it on a longer lap
  const bx = Math.max(...S.map((s) => Math.abs(s.x))), bz = Math.max(...S.map((s) => Math.abs(s.z)));
  const aoLook = SETTINGS.quality !== "low" && { uGroundAO: { value: null }, uGroundBounds: { value: new THREE.Vector4() } };
  const HALF = Math.max(800, Math.ceil((Math.max(bx, bz) + 760) / 50) * 50), fill = lapLen / 1400;
  const spot = (m = 0) => [(rnd() - 0.5) * 2 * (bx + 40 + m), (rnd() - 0.5) * 2 * (bz + 100 + m)];

  // distance to the road; nb is then the land's base height there: the road's height carried out into the land
  // (weighted by distance), so the land follows the road up and down. This runs for every point of the land, so it
  // looks things up: the samples sorted into cells of G metres (the nearest one is found ring by ring round the
  // point), and the far base height (from every twelfth sample) worked out once on a grid and read between its points
  let nb = 0, ni = 0; // ni: the nearest sample
  const NEAR = 70; // where the land takes the road's height sample by sample
  const G = 20, RMAX = 6, gx0 = -bx - 100, gz0 = -bz - 100, GW = Math.ceil((2 * bx + 200) / G) + 1, GH = Math.ceil((2 * bz + 200) / G) + 1;
  const cells = Array.from({ length: GW * GH }, () => []);
  S.forEach((s, i) => cells[Math.floor((s.z - gz0) / G) * GW + Math.floor((s.x - gx0) / G)].push(i));
  const farY = (x, z) => { // the far base height straight from every twelfth sample
    let sw = 0, sy = 0;
    for (let i = 0; i < M; i += 12) { const s = S[i], d = (s.x - x) ** 2 + (s.z - z) ** 2, w = 1 / ((d + 16) * (d + 16)); sw += w; sy += w * landY[i]; }
    return sy / sw;
  };
  // on the far grid also the distance to the road and the nearest sample, for points far from it (every sixth sample,
  // then round the nearest of those)
  const FG = 32, FN = Math.ceil(HALF * 2 / FG) + 1, far = hilly ? new Float32Array(FN * FN) : null;
  const farD = new Float32Array(FN * FN), farI = new Uint16Array(FN * FN);
  yield;
  for (let j = 0; j < FN; j++) for (let i = 0; i < FN; i++) {
    if (!i) yield 0.05;
    const x = -HALF + i * FG, z = -HALF + j * FG, k = j * FN + i;
    if (hilly) far[k] = farY(x, z);
    let b = 1e18, c = 0;
    for (let n = 0; n < M; n += 6) { const s = S[n], d = (s.x - x) ** 2 + (s.z - z) ** 2; if (d < b) { b = d; c = n; } }
    for (let q = -5, c0 = c; q <= 5; q++) { const n = (c0 + q + M) % M, s = S[n], d = (s.x - x) ** 2 + (s.z - z) ** 2; if (d < b) { b = d; c = n; } }
    farD[k] = Math.sqrt(b); farI[k] = c;
  }
  const farAt = (x, z) => {
    const u = Math.max(0, Math.min(FN - 1.001, (x + HALF) / FG)), v = Math.max(0, Math.min(FN - 1.001, (z + HALF) / FG));
    const i = Math.floor(u), j = Math.floor(v), a = u - i, c = v - j, k = j * FN + i;
    return (far[k] * (1 - a) + far[k + 1] * a) * (1 - c) + (far[k + FN] * (1 - a) + far[k + FN + 1] * a) * c;
  };
  const trackDist = (x, z) => {
    let b = 1e9;
    const cx = Math.floor((x - gx0) / G), cz = Math.floor((z - gz0) / G);
    const out = Math.max(gx0 - x, x - gx0 - GW * G, gz0 - z, z - gz0 - GH * G); // how far outside the grid
    if (out < RMAX * G) for (let r = 0; r <= RMAX; r++) {
      for (let j = cz - r; j <= cz + r; j++) {
        if (j < 0 || j >= GH) continue;
        const edge = j === cz - r || j === cz + r;
        for (let i = cx - r; i <= cx + r; i += edge ? 1 : 2 * r || 1) {
          if (i < 0 || i >= GW) continue;
          for (const n of cells[j * GW + i]) { const s = S[n], d = (s.x - x) ** 2 + (s.z - z) ** 2; if (d < b) { b = d; ni = n; } }
        }
      }
      if (b <= (r * G) ** 2) break; // every cell further out is at least r·G away
    }
    let dist;
    if (b > (RMAX * G) ** 2) { // far from the road, where a metre does not matter: read between the far grid's points
      const u = Math.max(0, Math.min(FN - 1.001, (x + HALF) / FG)), v = Math.max(0, Math.min(FN - 1.001, (z + HALF) / FG));
      const i = Math.floor(u), j = Math.floor(v), a = u - i, c = v - j, k = j * FN + i;
      dist = (farD[k] * (1 - a) + farD[k + 1] * a) * (1 - c) + (farD[k + FN] * (1 - a) + farD[k + FN + 1] * a) * c;
      ni = farI[(j + (c > 0.5)) * FN + i + (a > 0.5)];
    } else dist = Math.sqrt(b);
    nb = hilly ? farAt(x, z) : 0;
    if (hilly && dist < NEAR) {
      // near the road every sample within R counts (fading out towards R), so the land meets the road's own height
      // on a steep stretch and between the legs of a hairpin, where every twelfth sample is far too coarse
      const R = dist + 60, rc = Math.ceil(R / G);
      let fw = 0, fy = 0;
      for (let j = Math.max(0, cz - rc); j <= Math.min(GH - 1, cz + rc); j++) for (let i = Math.max(0, cx - rc); i <= Math.min(GW - 1, cx + rc); i++) {
        for (const n of cells[j * GW + i]) {
          const s = S[n], d = (s.x - x) ** 2 + (s.z - z) ** 2;
          if (d >= R * R) continue;
          const w = (1 - smooth01((Math.sqrt(d) - R + 20) / 20)) / ((d + 4) * (d + 4)); fw += w; fy += w * landY[n];
        }
      }
      if (fw > 0) nb += (fy / fw - nb) * (1 - smooth01((dist - NEAR + 30) / 30));
      // and right beside the road exactly its height (inside a bend the samples round it would pull it off)
      nb += (landY[ni] - nb) * (1 - smooth01((dist - W / 2 - 2) / 10));
    }
    return dist;
  };
  trackDist.at = () => ni; // the nearest sample to the point roadDist() was last asked about (near the road: the very nearest)
  roadDist = trackDist;
  const keep = []; // places kept free (lakes, houses, the start)

  // Tunnels: corr[i] is how deep the road lies in the mountain at sample i: 1 in the tunnel, falling to 0 along the
  // rock cutting before and after it (CUT samples, some 45 m). The mountain over it rises TH metres above the road.
  const corr = new Float32Array(M), CUT = sm(45), TH = 15;
  tunnelK.fill(0); darkK.fill(0); shelterK.fill(0); bridgeK.fill(0);
  yield;
  for (const [a, b] of T.tunnels || []) {
    const i0 = Math.round(a * M), i1 = Math.round(b * M);
    for (let i = i0 - CUT; i <= i1 + CUT; i++) {
      const j = (i + M) % M, out = i < i0 ? i0 - i : i > i1 ? i - i1 : 0, k = 1 - out / CUT;
      corr[j] = Math.max(corr[j], k * k * (3 - 2 * k));
      if (!out) { tunnelK[j] = 1; darkK[j] = Math.min(1, Math.min(i - i0, i1 - i) * step / 18 + 0.25); }
      shelterK[j] = out ? 0.6 * corr[j] : 1;
    }
  }
  const tunnels = corr.some((v) => v > 0);
  // the ridge each tunnel goes through: high over the tunnel, running across the road some 170 m each way, and down
  // to the road's level where the cutting ends (along: metres along the road from the tunnel's middle)
  const ridges = (T.tunnels || []).map(([a, b]) => {
    const i0 = Math.round(a * M), i1 = Math.round(b * M), c = S[Math.round((i0 + i1) / 2) % M];
    return { x: c.x, z: c.z, tx: c.tx, tz: c.tz, half: (i1 - i0) * step / 2 + CUT * step };
  });
  const ridgeY = (x, z) => {
    let h = 0;
    for (const r of ridges) {
      const along = Math.abs((x - r.x) * r.tx + (z - r.z) * r.tz), across = Math.abs((x - r.x) * r.tz - (z - r.z) * r.tx);
      h = Math.max(h, TH * 1.6 * smooth01(1 - along / r.half) * (1 - smooth(90, 170, across)));
    }
    return h;
  };
  for (let i = 0; i < M; i += sm(9)) if (corr[i] > 0.05) keep.push({ x: S[i].x, z: S[i].z, r: 30 });
  // the snow the road is cut through, the galleries and the meltwater (js/midnight.js); shut: no fence, crowd, tree or home there,
  // nor in a tunnel's cutting
  const shut = corr.slice(), snowy = !!T.cuts;
  // (nor at Fårö's stacks, huts and ferry: js/faro.js)
  for (const [a, b] of [...(T.stacks || []), ...(T.huts || [])]) for (let i = Math.round(a * M); i <= b * M; i++) shut[i] = 1;
  if (T.roadFerry) for (let i = -sm(16); i <= sm(16); i++) shut[Math.round(T.roadFerry[0] * M) + i] = 1;
  if (snowy) {
    cutsPlan(sm);
    for (let i = 0; i < M; i++) {
      const k = Math.min(1, Math.max(snowCut[0][i], snowCut[1][i]) / 3);
      if (k > 0.02) { shut[i] = Math.max(shut[i], k); shelterK[i] = Math.max(shelterK[i], 0.5 * k); if (i % sm(12) === 0) keep.push({ x: S[i].x, z: S[i].z, r: W / 2 + 27 }); }
    }
    for (const m of meltSpots) for (let i = m.i - sm(9); i <= m.i + sm(9); i++) shut[i] = 1;
    for (const m of meltSpots) for (let o = -MELT_REACH; o <= MELT_REACH; o += 6) keep.push({ x: S[m.i].x + S[m.i].nx * o, z: S[m.i].z + S[m.i].nz * o, r: 5 });
    if (T.lift) { const L = liftLine(); for (let a = -6; a < L.len + 8; a += 10) keep.push({ x: L.x + L.dx * a, z: L.z + L.dz * a, r: 12 }); }
  }
  // sea: "west" puts all of it on the west side (+x) instead; everything below works with E·x, which grows inland
  const E = T.sea === "west" ? -1 : 1;
  // the sea on the east side (−x): its coast wanders a little, the land beyond drops into the water
  const minX = Math.min(...S.map((s) => E * s.x)), seaY = T.river && T.river.quay ? 0 : T.canal ? T.canal.low : Math.min(...S.map((s) => s.y)) - 4; // (a harbour's river lies at the sea's level)
  // (coast: how far past the road's easternmost point the water begins, 120 m unless the level says)
  // shore: the coast follows the road instead of a straight line, so that bays reach in wherever the road turns
  // inland (the road's easternmost point within 160 m north or south, eased, never closer to the road than before)
  let shoreX = null;
  yield;
  if (T.sea && T.shore) {
    const z0 = -bz - 400, n = Math.ceil((2 * bz + 800) / 10) + 1, m = new Float32Array(n).fill(1e9);
    for (const s of S) for (let k = Math.max(0, Math.floor((s.z - 160 - z0) / 10)); k <= Math.min(n - 1, Math.ceil((s.z + 160 - z0) / 10)); k++) m[k] = Math.min(m[k], E * s.x);
    for (let k = 0; k < n; k++) if (m[k] > 1e8) m[k] = minX;
    const e = Array.from(m, (v, k) => { let sum = 0, c = 0; for (let j = Math.max(0, k - 8); j <= Math.min(n - 1, k + 8); j++) { sum += m[j]; c++; } return Math.min(v, sum / c); });
    shoreX = (z) => { const u = Math.max(0, Math.min(n - 1.001, (z - z0) / 10)), k = Math.floor(u); return e[k] + (e[k + 1] - e[k]) * (u - k); };
  }
  const coastE = shoreX ? (z) => shoreX(z) - T.coast + 12 * Math.sin(z * 0.009 + 1) + 6 * Math.sin(z * 0.031)
    : (z) => minX - (T.coast || 120) + 30 * Math.sin(z * 0.009 + 1) + 12 * Math.sin(z * 0.031);
  const coastX = (z) => E * coastE(z), offshore = T.sound ? (x, z) => Math.max(coastE(z) - x, inSound(x, z)) : (x, z) => coastE(z) - E * x; // metres out to sea from the coast (below 0: inland); the sound is part of the sea

  // the frozen big lake (icelake { from, to, w }): it lies round the road over the ice, less some way at both ends,
  // so its shore crosses the road near `from` and `to`, and it reaches some w metres out each way, its shore
  // wandering, with a couple of islands. lakeK(x, z) is 1 on the lake, 0 on land, between on the shore; iceY is the
  // ice (the road over it lies on top). Land near the rest of the road stays land.
  // An open lake (lake { from, to, w, isles }) has the same shape, but lies there as water DAM_UP m below the road, which
  // runs through it on a stone causeway: openK(x, z) is the lake without the causeway, lakeK() leaves the causeway out,
  // iceY is the water, and dam[i] is 1 where road sample i has the lake beside it.
  let lakeK = null, iceY = 0, lakeOut = () => 1e9; // lakeOut: metres outside the lake's shore
  const lakeIsles = [], bigLake = T.icelake || T.lake, open = !T.icelake && !!T.lake, dam = new Uint8Array(M);
  let openK = null;
  iceK.fill(0); iceMap = null;
  yield;
  if (bigLake) {
    const L = bigLake, i0 = Math.round(L.from * M), i1 = Math.round(L.to * M), mi = sm(L.w * 0.6), spine = [];
    for (let i = i0 + mi; i <= i1 - mi; i += 3) spine.push(S[i]);
    iceY = S[Math.round((L.level ?? (L.from + L.to) / 2) * M)].y - (open ? DAM_UP : 0.02);
    const ss = (a, b, v) => smooth01((v - a) / (b - a)), R0 = L.w * 1.35;
    // islands: off the road, on either side of the lake's middle
    for (const [f, side] of L.isles || [[0.3, 1], [0.7, -1]]) {
      const s = spine[Math.round(f * (spine.length - 1))], o = (L.w * 0.45 + rnd() * L.w * 0.15) * side;
      lakeIsles.push({ x: s.x + s.nx * o, z: s.z + s.nz * o, r: 16 + rnd() * 12 });
    }
    const lands = (L.lands || []).map(([x, z, r]) => ({ x, z, r })); // islands the road runs over
    if (T.channel) { chanLay(iceY); spine.push(...FAIRWAY.pts); } // the lake (here a frozen sea) reaches out along the icebreaker's channel (js/bothnia.js)
    const box = (k, f, d) => f(...spine.map((s) => s[k])) + d;
    const x0 = box("x", Math.min, -R0), x1 = box("x", Math.max, R0), z0 = box("z", Math.min, -R0), z1 = box("z", Math.max, R0);
    lakeOut = (x, z) => {
      if (x < x0 || x > x1 || z < z0 || z > z1) return 1e9;
      let b = 1e18;
      for (const s of spine) { const d = (s.x - x) ** 2 + (s.z - z) ** 2; if (d < b) b = d; }
      return Math.sqrt(b) - L.w * (0.8 + 0.18 * Math.sin(x * 0.007 + z * 0.005 + T.seed) + 0.1 * Math.sin(x * 0.019 - z * 0.023 + 1) + 0.04 * Math.sin(x * 0.05 + z * 0.043));
    };
    lakeK = (x, z) => {
      let k = 1 - ss(-45, 0, lakeOut(x, z));
      if (k <= 0) return 0;
      for (const is of lakeIsles) k *= ss(is.r * 0.5, is.r + 22, Math.hypot(x - is.x, z - is.z));
      for (const is of lands) k *= ss(is.r - 28, is.r + 10, Math.hypot(x - is.x, z - is.z) + 7 * Math.sin(x * 0.05) * Math.cos(z * 0.043));
      const d = trackDist(x, z); // beside the road before and after the lake, the land stays
      if (ni < i0 - sm(20) || ni > i1 + sm(20)) k *= ss(35, 90, d);
      return k;
    };
    if (open) {
      openK = lakeK;
      lakeK = (x, z) => { const k = openK(x, z); return k > 0 ? k * ss(W / 2 + 4, W / 2 + 11, trackDist(x, z)) : 0; };
      for (let i = i0 - sm(60); i <= i1 + sm(60); i++) { const s = S[i], o = W / 2 + 10; if (openK(s.x + s.nx * o, s.z + s.nz * o) > 0.01 || openK(s.x - s.nx * o, s.z - s.nz * o) > 0.01) dam[i] = 1; }
    } else for (let i = i0 - sm(60); i <= i1 + sm(60); i++) if (lakeK(S[i].x, S[i].z) > 0.6) iceK[i] = 1;
  }

  // the river: a meandering line right across the land, its water a few metres below the land
  let river = null, rd = 1e9, ry = 0;
  yield;
  if (T.river) {
    const R = T.river, dx = Math.cos(R.a), dz = Math.sin(R.a), pts = [];
    for (let t = -HALF - 100; t <= HALF + 100; t += 10) {
      const off = R.off + (Math.sin(t * 0.008 + R.a * 3) * 46 + Math.sin(t * 0.023 + 1) * 14) * (R.bend ?? 1);
      const x = dx * t - dz * off, z = dz * t + dx * off;
      if (Math.abs(x) > HALF - 10 || Math.abs(z) > HALF - 10) continue;
      if (T.sea && offshore(x, z) > 40) continue; // it ends in the sea, not floating over it
      trackDist(x, z); pts.push({ x, z, t, y: nb - 3.2 });
    }
    for (let pass = 0; pass < 6; pass++) {
      const ys = pts.map((q) => q.y);
      pts.forEach((q, i) => { let sum = 0, n = 0; for (let k = -3; k <= 3; k++) if (ys[i + k] !== undefined) { sum += ys[i + k]; n++; } q.y = sum / n; });
    }
    pts.forEach((q) => { trackDist(q.x, q.z); q.y = Math.min(q.y, nb - 2.8); });
    // water flows downhill: from the higher end on, the river never climbs again
    if (pts.length) {
      const order = pts[0].y >= pts[pts.length - 1].y ? pts : pts.slice().reverse();
      for (let i = 1; i < order.length; i++) order[i].y = Math.min(order[i].y, order[i - 1].y);
    }
    if (R.quay) pts.forEach((q) => (q.y = 0)); // a harbour lies at the sea's level all along
    river = { pts, w: R.w, dx, dz, off: R.off };
  }
  riverLine = river && { pts: river.pts, w: river.w };
  // distance to the middle of the river (also in rd) and the water level there (ry); the river runs along (dx, dz),
  // so only its points within some 160 m along that line can be the nearest (further than that: far from the water)
  const riverAt = (x, z) => {
    rd = 1e9; if (!river) return rd;
    // the river stays within 60 m of its line (R.off across it): further than its valley from that band, a bound will do
    const lb = Math.abs(z * river.dx - x * river.dz - river.off) - 60;
    if (lb > river.w + 270) return (rd = lb);
    const P = river.pts, tq = x * river.dx + z * river.dz;
    let lo = 0, hi = P.length - 1;
    while (lo < hi) { const mid = (lo + hi) >> 1; if (P[mid].t < tq) lo = mid + 1; else hi = mid; }
    for (let i = Math.max(0, lo - 16), e = Math.min(P.length - 1, lo + 16); i < e; i++) {
      const a = P[i], b = P[i + 1], ex = b.x - a.x, ez = b.z - a.z;
      let k = ((x - a.x) * ex + (z - a.z) * ez) / (ex * ex + ez * ez); k = k < 0 ? 0 : k > 1 ? 1 : k;
      const qx = a.x + ex * k - x, qz = a.z + ez * k - z, d = qx * qx + qz * qz;
      if (d < rd) { rd = d; ry = a.y + (b.y - a.y) * k; }
    }
    return (rd = Math.sqrt(rd));
  };
  // the night stage's clearings: no forest close to the crowds at the start, the jumps and the finish and at the timber
  const glades = T.fires ? [[sm(3), sm(38)], [T.fin - sm(32), sm(38)], ...(T.jumps || []).map((u) => [Math.round(u * M) - sm(6), sm(38)]), ...(T.timber || []).map(([u]) => [Math.round(u * M) - sm(9), sm(18)])] : [];
  const glade = (i) => glades.some(([a, n]) => i > a - sm(7) && i < a + n + sm(5));
  const quay = !!(river && T.river.quay), bankW = quay ? QUAY_WIDE + 1 : 5; // stone quays (js/city.js); how much of the bank stays free
  // a town along these stretches of the road (city): no forest, fences or cottages there
  cityK.fill(0);
  yield;
  for (const [a, b] of [...(T.city || []), ...(T.village || []), ...(T.huts || []), ...(T.stacks || [])]) for (let i = Math.round(a * M); i <= Math.round(b * M); i++) cityK[(i + M) % M] = 1;
  // the car factory (factory [lap fraction, side], js/city.js): a level yard beside the road, at the road's height
  const yard = T.factory ? factoryYard(T.factory, sm) : null;
  yield;
  if (yard) {
    for (const k of [-36, -12, 12, 36]) keep.push({ x: yard.x + yard.cos * k, z: yard.z - yard.sin * k, r: 27 });
    for (let i = -sm(62); i <= sm(62); i++) cityK[(yard.i + i + M) % M] = 1;
  }
  if (T.pit) keep.push({ x: T.pit.x, z: T.pit.z, r: T.pit.r + 16 }, { x: T.pit.yard.x, z: T.pit.yard.z, r: T.pit.yard.r + 60 });
  let crop = null; // the fields (country, js/country.js), once what stands in the open land has its place
  const keepOut = keepGrid(keep); // (every place kept free, looked up by cells: a town has thousands)
  const clear = (x, z, pad) => keepOut(x, z, pad) && (!river || riverAt(x, z) > river.w + bankW + pad) &&
    (!T.sea || offshore(x, z) < -25 - pad) && (!lakeK || lakeK(x, z) < 0.02) && !railNear(x, z, 9 + pad) && !canalNear(x, z, CANAL_W + 9 + pad);
  const free = (x, z, pad) => clear(x, z, pad) && !(crop && crop.at(x, z));
  if (T.rail) railLay(trackDist); // the railway (js/rail.js)
  if (T.canal) { canalLay(step); for (const c of CANAL.cross) for (let i = -sm(34); i <= sm(34); i++) shut[(c.i + i + M) % M] = 1; } // the canal (js/canal.js)
  if (T.ore) keep.push({ x: T.ore.x, z: T.ore.z, r: T.ore.r + 8 });
  if (T.chapel) keep.push(...chapelKeep());
  // groves [[from, to], …]: the forest only along these stretches of the road; inGrove(i) for road sample i
  const inGrove = (i) => !T.groves || T.groves.some(([a, b]) => i >= a * M && i <= b * M);

  // road samples on a bridge: where the road or its verges come near the river
  const wet = bridgeK;
  yield;
  if (river) {
    for (let i = 0; i < M; i++) { const s = S[i]; for (const k of [-1, 0, 1]) if (riverAt(s.x + s.nx * (W / 2 + 3.5) * k, s.z + s.nz * (W / 2 + 3.5) * k) < river.w + 8 || (quay && rd < river.w + 70 && S[i].y > quayBank(rd, river.w, ry) - 0.4)) wet[i] = 1; } // (from a quay the bridge goes on until the bank has come up to the road)
    const w0 = wet.slice();
    for (let i = 0; i < M; i++) if (w0[i]) for (let k = -2; k <= 2; k++) wet[(i + k + M) % M] = 1;
  }
  if (RAIL && RAIL.cross) for (let i = RAIL.cross.i - sm(60); i <= RAIL.cross.i + sm(60); i++) { // the road's bridge over the railway
    const s = S[i]; if ([-1, 0, 1].some((k) => railD(s.x + s.nx * (W / 2 + 3.5) * k, s.z + s.nz * (W / 2 + 3.5) * k) < RAIL_SPAN)) wet[i] = 1;
  }
  if (CANAL) for (const c of CANAL.cross) { // its bridges
    if (c.kind === "lift") for (let i = c.i0; i <= c.i1; i++) wet[i] = 1;
    if (c.kind === "over") for (let i = c.i - sm(CANAL_NARROW + 5); i <= c.i + sm(CANAL_NARROW + 5); i++) wet[i] = 1;
  }
  if (over) for (let i = over[0]; i <= over[1]; i++) { wet[i] = 1; shelterK[i] = -SOUND_GUST; } // high over the water it blows harder

  // a great waterfall (falls.great): the river itself drops over a cliff that runs across its valley
  let cliff = null;
  if (river && T.falls && T.falls.great) {
    cliff = riverCliff(T.falls, river, wet);
    // open views: no trees or lakes between the bridge and the fall, nor along the cliff
    if (cliff) {
      for (let a = -(T.falls.up || 60); a < 20; a += 14) keep.push({ x: cliff.x + cliff.ux * a, z: cliff.z + cliff.uz * a, r: river.w + 30 });
      // and a clearing from the road that comes up to the bridge, so that you see the fall before you cross
      const b = cliff.bridge;
      for (let i = b - sm(230); i < b - sm(20); i += sm(24)) {
        const s = S[(i + M) % M], dx = cliff.x - s.x, dz = cliff.z - s.z, d = Math.hypot(dx, dz);
        for (let a = 26; a < d; a += 18) keep.push({ x: s.x + dx / d * a, z: s.z + dz / d * a, r: 15 });
      }
      for (const l of [-60, -40, 40, 60]) keep.push({ x: cliff.x - cliff.uz * l, z: cliff.z + cliff.ux * l, r: 20 });
    }
  }

  // a strip along the road from a to b metres beside it, y metres above the road (yb at b, if given)
  // (kind: "berm" the verge, which stops at a bridge (bridges() lays its own sides), "road" or "line": how look.js draws it; dash:
  // [on, every] samples, for a dashed line). strip: per point the metres beside and along the road, and 1 on a bridge
  const loose = !!(T.winter || T.gravel), landCol = new THREE.Color(T.ground);
  if (!T.winter) landCol.offsetHSL(0.008, -0.14, -0.1); // the levels' green is a paint's, grass is duller
  const ribbon = (kind, a, b, y, color, yb = y, dash) => {
    const pos = [], idx = [], col = [], st3 = [], c1 = new THREE.Color(color);
    S.forEach((s, i) => {
      pos.push(s.x + s.nx * a, s.y + y, s.z + s.nz * a, s.x + s.nx * b, s.y + yb, s.z + s.nz * b);
      const mine = kind === "berm" && inPit(s.x, s.z), c = mine ? PIT_VERGE : c1, bare = mine ? 1 : wet[i]; // (no grass on a bridge or in the mine)
      col.push(c.r, c.g, c.b, c.r, c.g, c.b); st3.push(a, i * step, bare, b, i * step, bare);
    });
    for (let i = 0; i < M; i++) { if ((dash && i % dash[1] >= dash[0]) || (T.stage && i === M - 1)) continue; const j = (i + 1) % M, A = i * 2, C = j * 2; if ((kind === "berm" && wet[i] && wet[j]) || (CANAL && CANAL.gap[i] && CANAL.gap[j])) continue; idx.push(A, C, A + 1, A + 1, C, C + 1); }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    if (T.fair && yb < y) { const n = g.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, Math.sign(n.getY(i)), 0); } // in full sun the snow beside the verge would show its slope as a grey stripe
    g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); g.setAttribute("strip", new THREE.Float32BufferAttribute(st3, 3));
    const wetK = T.winter || T.gravel ? 0 : T.rain ? 1 : T.autumn ? 0.35 : 0, road = kind === "road";
    const def = ["LK_STRIP"]; if (road) def.push("LK_ROAD"); if (road && loose) def.push("LK_LOOSE"); if (kind === "line") def.push("LK_LINE"); if (T.winter) def.push("LK_SNOW");
    const m = add(new THREE.Mesh(g, mat(0xffffff, { vertexColors: true, roughness: road && !loose ? 0.88 : 1, side: THREE.DoubleSide, tex: T.winter ? "snow" : road && !T.gravel || kind === "line" ? "asphalt" : "gravel", shine: road && wetK > 0, def,
      polygonOffset: kind === "line", polygonOffsetFactor: -2, polygonOffsetUnits: -4,
      look: { uTrack: { value: loose ? new THREE.Color(T.mark) : c1.clone().multiplyScalar(0.7) }, uGroundC: { value: landCol }, uWet: { value: wetK }, uGrassT: { value: surface(T.winter ? "snow" : "grass") }, uHalf: { value: W / 2 }, uLoose: { value: loose ? 1 : 0 } } })));
    m.receiveShadow = true; m.renderOrder = kind === "line" ? 1 : road ? 1.2 : 1.4; // from the top down, so that little is drawn twice
  };
  ribbon("berm", -W / 2 - 3.5, W / 2 + 3.5, VERGE_UP, T.berm);
  ribbon("road", -W / 2, W / 2, ROAD_UP, loose ? T.road : new THREE.Color(T.road).multiplyScalar(0.78));
  yield;
  if (!loose) {
    ribbon("line", W / 2 - 0.6, W / 2 - 0.42, 0.1, T.mark); ribbon("line", -W / 2 + 0.42, -W / 2 + 0.6, 0.1, T.mark);
    ribbon("line", -0.08, 0.08, 0.1, T.mark, 0.1, [sm(3), sm(12)]); // the dashed centre line: 3 m of line, 9 m gap
  }
  // on a road that goes up and down, a skirt from the verge down into the land hides any gap
  if (hilly) for (const k of [-1, 1]) ribbon("berm", k * (W / 2 + 3.5), k * (W / 2 + 5.5), over ? -0.1 : 0.06, landCol, -1);

  // the start and finish line with an arch over the road: one on a lap; on a stage the start at sample 0 (a plain
  // white line) and the finish at T.fin (chequered), each with its own arch
  const gate = (i, chequer) => {
    const s = S[i], h = Math.atan2(s.tx, s.tz);
    const cv = document.createElement("canvas"); cv.width = 64; cv.height = 8;
    const c = cv.getContext("2d");
    for (let x = 0; x < 16; x++) for (let y = 0; y < 2; y++) { c.fillStyle = chequer && (x + y) % 2 ? "#222" : "#fff"; c.fillRect(x * 4, y * 4, 4, 4); }
    const tex = new THREE.CanvasTexture(cv); tex.magFilter = THREE.NearestFilter;
    const line = add(new THREE.Mesh(new THREE.PlaneGeometry(W, chequer ? 1.8 : 0.6), mat(0xffffff, { map: tex })));
    line.rotation.order = "YXZ"; line.rotation.set(-Math.PI / 2, h, 0); line.position.set(s.x, s.y + 0.11, s.z);
    const arch = new THREE.Group();
    [-1, 1].forEach((k) => {
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.6, 9, 0.6), mat(0xffffff)); p.position.set(k * (W / 2 + 1.5), 4.5, 0); p.castShadow = true; arch.add(p);
      addFlag(arch, k * (W / 2 + 1.5), 8.95, 0, 2.4, 1.5, h);
    });
    const top = new THREE.Mesh(new THREE.BoxGeometry(W + 4, 1.4, 0.5), mat(chequer ? 0x006aa7 : 0xfecc02)); top.position.y = 6.6; top.castShadow = true; arch.add(top);
    const yl = new THREE.Mesh(new THREE.BoxGeometry(W + 4.1, 0.35, 0.55), mat(chequer ? 0xfecc02 : 0x006aa7)); yl.position.y = 6.6; arch.add(yl); (life.arches = life.arches || []).push({ x: s.x, y: s.y, z: s.z, tx: s.tx, tz: s.tz, beams: [top, yl] });
    arch.position.set(s.x, s.y, s.z); arch.rotation.y = h; add(arch);
    keep.push({ x: s.x, z: s.z, r: W });
  };
  yield;
  if (T.stage) {
    gate(0, false); gate(T.fin, true);
    // the road's two ends: a row of straw bales across it just behind the start and at the end of the run-out
    for (const [i, dir] of [[0, -1], [M - 1, 1]]) {
      const s = S[i], h = Math.atan2(s.nx, s.nz), x = s.x + s.tx * dir * 4, z = s.z + s.tz * dir * 4, L = W + 7;
      const n = Math.round(L / 1.3), len = L / n, g = add(new THREE.InstancedMesh(baleGeo(0.8, 0.6, 1.3), baleMat(), n * 2 - 1)); let c = 0;
      // two layers, the upper bales over the joints of the lower ones
      for (let k = 0; k < 2; k++) for (let j = 0; j < n - k; j++) {
        const f = (j + 0.5 + k / 2) * len - L / 2;
        dummy.position.set(x + Math.sin(h) * f, s.y + 0.3 + k * 0.6, z + Math.cos(h) * f); dummy.rotation.set(0, h + (((j * 5 + k) % 3) - 1) * 0.03, 0); dummy.scale.set(1, 1, len / 1.3); dummy.updateMatrix(); g.setMatrixAt(c, dummy.matrix); baleTint(g, c++);
      }
      g.name = "endBales"; g.castShadow = g.receiveShadow = true;
      obstacles.push({ x, z, r: L / 2 + 0.6, kind: "straw", hx: 0.45, hz: L / 2, rot: h });
      keep.push({ x, z, r: W });
    }
  } else gate(0, true);

  const hill = (x, z) => 0.5 + 0.5 * (Math.sin(x * 0.011 + 1.3) * Math.cos(z * 0.013 - 0.7) * 0.6 + Math.sin(x * 0.023 + z * 0.019 + T.seed) * 0.3 + Math.cos(x * 0.047 - z * 0.041 + 2) * 0.1);
  const ridge = (x, z) => {
    const a = 1 - Math.abs(Math.sin(x * 0.0061 + z * 0.0023 + T.seed)), b = 1 - Math.abs(Math.sin(z * 0.0074 - x * 0.0031 + 1.7));
    return a * a * 0.55 + b * b * 0.35 + (0.5 + 0.5 * Math.sin(x * 0.017 + z * 0.013)) * 0.1;
  };
  const crags = T.peaks ? [24, 48, 96].map((n) => wrapNoise(n, T.seed + n)) : null;
  // lakes: water you cannot drive into in summer, ice to drift on in winter; they lie where the land is low (where
  // the hills dip, not up in the mountains), so they never sit in a pit on a slope
  yield;
  const lake = (x, z, r, y, col, edge) => {
    if (T.floes) col = T.lake.col;
    const shore = add(new THREE.Mesh(new THREE.CircleGeometry(r + 2.5, 64), mat(edge, { tex: T.winter ? "snow" : "gravel" })));
    shore.rotation.x = -Math.PI / 2; shore.position.set(x, y + 0.03, z);
    const water = add(new THREE.Mesh(new THREE.CircleGeometry(r, 64), T.winter ? mat(0xb4d0e0, { map: iceMapFor(r), roughness: 0.22, shine: true }) : waterMat(col, { side: THREE.FrontSide })));
    water.rotation.x = -Math.PI / 2; water.position.set(x, y + 0.08, z); water.receiveShadow = true;
    lakes.push({ x, z, r, y }); keep.push({ x, z, r: r + 3 });
  };
  if (T.pit) for (const [x, z, r, col] of T.pit.pools) lake(T.pit.x + x, T.pit.z + z, r, -T.pit.deep, col, 0x9a6a44);
  for (let n = 0; n < 500 * fill && lakes.length < Math.round(5 * Math.min(fill, 1.4)); n++) {
    const r = 16 + rnd() * 16, [x, z] = spot(), d = trackDist(x, z);
    if (d < r + W / 2 + 8 || (T.peaks && d > 120) || hill(x, z) > 0.4 || !free(x, z, r + 6) || (river && riverAt(x, z) < r + river.w + 25)) continue;
    lake(x, z, r, nb, 0x24556f, T.winter ? 0xf4f7fb : 0xa9966c);
  }

  // open water: drive into it and you are put back on the road (main.js); the railings keep you off it on a bridge
  waterAt = (x, z) => {
    if (!T.winter) for (const l of lakes) if ((l.x - x) ** 2 + (l.z - z) ** 2 < (l.r - 0.8) ** 2) return l.y + 0.08;
    if (T.sea && offshore(x, z) > 0 && groundY(x, z) < seaY - 0.3) return seaY;
    if (open && lakeK(x, z) > 0 && groundY(x, z) < iceY - 0.3) return iceY;
    if (river && riverAt(x, z) < river.w + 0.5) return ry;
    if (FAIRWAY) return chanOpen(x, z) ? FAIRWAY.y : null;
    if (CANAL) return canalWater(x, z);
    return null;
  };

  // terrain: flat along the road and round the lakes, rolling hills further away, mountains far away (peaks),
  // and the river's bed cut into it
  const smooth = (a, b, v) => { const k = Math.max(0, Math.min(1, (v - a) / (b - a))); return k * k * (3 - 2 * k); };
  // the rock beside a tunnel's road (d metres from it, c how deep in the mountain): a steep face from the verge
  // up to 0.7 of the mountain, then up to its full height at 28 m; over a tunnel the mountain covers the road
  const rockY = (d, c, inside) => inside ? TH : d < W / 2 + 4.3 ? -0.3 + (d - W / 2 - 3.5) / 0.8 * (0.7 * TH * c + 0.3) : 0.7 * TH * c + (d - W / 2 - 4.3) / (23.7 - W / 2) * 0.3 * TH * c;
  // The edge of the world: some 130 to 190 m from the road the land you can drive on ends, at a rock face with forest on
  // top, in between at a game fence with dense forest behind it, or at the water. edgeOf() is the distance past that
  // line (below 0: before it), d the distance to the road; a lake that lies across it stays whole, with the edge
  // round it. The rock (edgeRock(), metres) sinks to nothing in the river and the sea, where the water stops you.
  // placeEdge() draws it along the same line, and collide.js stops the car there. None of it uses rnd().
  const rim = (x, z) => 160 + 20 * Math.sin(x * 0.013 + T.seed) * Math.cos(z * 0.011) + 10 * Math.sin((x + z) * 0.031);
  const rimLakes = lakes.filter((l) => trackDist(l.x, l.z) < rim(l.x, l.z) + l.r + 12);
  const edgeOf = (x, z, d) => {
    let f = Math.min(d - rim(x, z), lakeOut(x, z) + 5);
    if (f > 0) for (const l of rimLakes) f = Math.min(f, Math.hypot(x - l.x, z - l.z) - l.r - 14);
    if (T.ore && f > 0) f = Math.min(f, Math.hypot(x - T.ore.x, z - T.ore.z) - T.ore.r - 14); // (the iron mountain stands inside it, js/rail.js)
    return f;
  };
  const EDGE_BACK = Math.max(16, HALF / 210 * 3); // how far behind the face the land itself has come up (its mesh is coarse)
  edgeAt = (x, z) => edgeOf(x, z, trackDist(x, z));
  edgeRock = (x, z) => {
    const n = Math.sin(x * 0.0083 + T.seed) + Math.sin(z * 0.0097 - T.seed * 0.6) + 0.5 * Math.sin((x - z) * 0.021);
    let h = (T.stonewall ? 9 : 14 + 4 * Math.sin(x * 0.017 - z * 0.014)) * (T.treeline ? 1 : smooth(-0.75, -0.2, n));
    if (T.country) h = 4.5 * smooth(0.3, 0.8, n); // the open south: mostly a fence, now and then a low bank of rock
    if (river) h *= smooth(river.w + 20, river.w + 130, riverAt(x, z)); // the river's valley stays open
    if (CANAL) h *= smooth(CANAL_W + 22, CANAL_W + 110, canalD(x, z)); // and the canal's
    if (T.sea) h *= 1 - smooth(-75, -20, offshore(x, z)); // down before the beach, where the boathouses stand
    return h;
  };
  let lastBase = 0; // the base height of the last groundY() call, for the colours
  // mesh: the terrain's own mesh, with a flat trench along a tunnel's road that the rock faces and the tunnel hide;
  // otherwise the height to stand on, where the rock beside a tunnel's road is solid
  // A river runs in a valley: the hills and mountains fall away towards it (vy) over a couple of hundred metres.
  const wide = T.seaview === "wide", slope = wide ? Math.max(40, Math.min(66, (T.coast ?? 120) - 14)) : 40; // low hills only between the road and the sea, and the land slopes down to it from further back
  const VIEW = T.view || 90; // metres inland from the shore: how far the land stays low and open towards the water
  const clump = (x, z) => Math.sin(x * 0.045 + T.seed) + Math.sin(z * 0.052 - T.seed * 0.6) + 0.6 * Math.sin((x + z) * 0.021 + T.seed * 1.7) > 0.7; // there the trees stand in groups, with a view between them
  const terrainY = (x, z, mesh) => {
    const d = trackDist(x, z), f = smooth(W / 2 + 22, W / 2 + 95, d), c = tunnels ? corr[ni] : 0;
    const vy = river ? 0.12 + 0.88 * smooth(river.w + 10, river.w + 260, riverAt(x, z)) : 1;
    // the mountain over a tunnel and beside its cuttings: near the road from how deep it lies (corr), further out the ridge
    const m = tunnels ? Math.max(smooth(20, 28, d) * c * TH * (1 - smooth(45, 70, d)), smooth(20, 60, d) * ridgeY(x, z)) : 0;
    let h = lastBase = nb;
    if (f > 0 || m > 0) {
      let kl = wide ? 1 - (T.view ? 0.92 : 0.75) * smooth(-VIEW - 120, -VIEW, offshore(x, z)) : 1;
      for (const l of lakes) kl = Math.min(kl, smooth(l.r + 4, l.r + 30, Math.hypot(x - l.x, z - l.z)));
      h += Math.min(f, kl) * hill(x, z) * (T.hills || 20) * vy + m * kl;
      if (T.peaks) {
        h += smooth(140, 380, d) * (0.2 + ridge(x, z)) * T.peaks * kl * vy;
        // Distant relief only: leave ground heights, crossings and scenery placement unchanged.
        if (mesh && d > 240) {
          let detail = 0;
          for (let k = 0; k < crags.length; k++) {
            const a = (1 << k) / 170, r = 1 - Math.abs(2 * crags[k](x * a, z * a) - 1);
            detail += (r * r - 0.4) / (1 << k);
          }
          h += smooth(240, 430, d) * detail * 0.14 * T.peaks * kl * vy;
        }
      }
      if (hilly) for (const l of lakes) h = l.y + (h - l.y) * smooth(l.r + 4, l.r + 30, Math.hypot(x - l.x, z - l.z));
    } else if (!river && !hilly && !T.sea) return 0;
    // upstream of a great waterfall the valley floor lies as high as the river above it (vy read rd above); the mesh
    // comes up some metres further back, behind the rock face that greatFalls() draws
    if (cliff && rd < 150) {
      const lift = cliff.lift(x, z, mesh ? 9 : 0) * (1 - smooth(50, 150, rd)) * smooth(W / 2 + 22, W / 2 + 70, d);
      if (lift > 0) h += Math.max(0, cliff.top + 2.6 - h) * lift;
    }
    if (yard) { const k = yard.out(x, z); if (k < 30) h += (yard.y - h) * (1 - smooth(0, 30, k)) * smooth(W / 2 + 3.5, W / 2 + 11, d); }
    if (T.pit) { // the mine: its yard is level, its terraces go down from the rim; beside the road the road's height stays
      const Y = T.pit.yard, q = 1 - smooth(Y.r, Y.r + 60, Math.hypot(x - Y.x, z - Y.z)), k = Math.max(q, pitK(x, z));
      if (k > 0) h += (pitLand(x, z) - h) * k * smooth(W / 2 + 7, W / 2 + 24, d);
    }
    if (T.ore) h = oreLand(x, z, h, nb);
    if (snowy) h += cutLand(x, z, d, ni, mesh);
    if (RAIL) h = railLand(x, z, h, mesh);
    if (CANAL) h = canalLand(x, z, h, mesh, d, ni);
    if (quay) { if (rd < river.w + 260) h = rd < river.w + (mesh ? 12 : 0.5) ? ry - 2.5 : Math.min(h, quayBank(rd, river.w, ry) - (mesh ? 0.12 : 0)); }
    else if (river && rd < river.w + 80) h = Math.min(h, ry - 1.6 + Math.max(0, rd - river.w * 0.6) * 0.42);
    if (T.sea) h += (seaY - 7 - h) * smooth(-slope, 40, offshore(x, z));
    // the frozen big lake: the land falls to a bed under its ice, from a low bank round it (not beside the road); to
    // stand on (not the mesh), the ice itself
    if (open) {
      const k = lakeK(x, z), k0 = d < W / 2 + 26 ? openK(x, z) : 0;
      if (k > 0) { const hl = Math.max(h, iceY + 1.3 * smooth(W / 2 + 6, W / 2 + 40, d)); h = hl + (iceY - 3 - hl) * k; }
      if (mesh && k0 > 0) h -= 1.4 * k0 * (1 - smooth(W / 2 + 12, W / 2 + 26, d)); // under the causeway's stones (causeway())
    } else if (lakeK) {
      const k = lakeK(x, z);
      if (k > 0) {
        const hl = Math.max(h, iceY + 2.2 * smooth(W / 2 + 6, W / 2 + 40, d));
        h = hl + (iceY - 0.6 - hl) * k;
        if (!mesh) h = Math.max(h, chanOpen(x, z) ? iceY - 2.6 : iceY + (T.ridges ? rampFlank(x, z, sm) : 0)); // (js/bothnia.js)
      }
    }
    if (d > 120) { const e = edgeOf(x, z, d); if (e > 0) h += edgeRock(x, z) * smooth(0, EDGE_BACK, e); }
    if (hilly && d < W / 2 + 3.5) h -= 0.35 * (1 - smooth(W / 2 + 1, W / 2 + 3.5, d)); // just under the road
    if (!mesh && c > 0.05 && d > W / 2 + 3.5 && d < 28) h = Math.max(h, nb + rockY(d, c, tunnelK[ni] && d > W / 2 + 2));
    return h;
  };
  groundY = (x, z) => terrainY(x, z, false);
  // patches of forest and clearings, the same for every player (from the place, not from a setting)
  const woods = (x, z) => 0.62 + 0.5 * Math.sin(x * 0.011 + T.seed) * Math.sin(z * 0.013 - T.seed * 0.7) + 0.25 * Math.sin((x - z) * 0.029 + T.seed);
  {
    const N = Math.round(HALF * 2 / Math.max(river || T.peaks ? 8 : 10, HALF / 210)), g = new THREE.PlaneGeometry(HALF * 2, HALF * 2, N, N);
    g.rotateX(-Math.PI / 2);
    const p = g.attributes.position, col = [], base = landCol.clone(), c = new THREE.Color();
    const rock = new THREE.Color(0x8a857c), white = new THREE.Color(0xf4f6f8), bed = new THREE.Color(0x9a8f78), leaf = new THREE.Color(0xc9782e);
    const heath = new THREE.Color(T.autumn ? 0xa65a32 : 0x8c8a4e), granite = new THREE.Color(0x9c8986), sand = new THREE.Color(0xf0e4c4), limestone = new THREE.Color(0xb3ad9b), litter = new THREE.Color(T.autumn ? 0x7d5f34 : 0x5c6334), paving = new THREE.Color(0x7c7a74);
    const high = T.peaks || S.some((s) => s.y > 60); // a road up on a high plateau: darker by the height over it, or the grass there would be black
    for (let i = 0; i < p.count; i++) {
      if (i % 200 === 0) yield 0.1 + 0.3 * i / p.count;
      const x = p.getX(i), z = p.getZ(i), y = terrainY(x, z, true), roadGap = T.forest ? trackDist(x, z) : 0;
      p.setY(i, y);
      const n = Math.sin(x * 0.05 + z * 0.03) * Math.cos(z * 0.06 - x * 0.02) + (rnd() - 0.5) * 0.6;
      if (T.winter) { c.copy(base).offsetHSL(0, 0, n * 0.012 - y * 0.0015); if (T.ore) oreColour(c, x, z, n); }
      else {
        const above = y - lastBase;
        c.copy(base).offsetHSL(n * 0.015, n * 0.05, n * 0.035 - (high ? Math.min(above, 30) : y) * 0.003);
        if (T.autumn) c.lerp(leaf, Math.max(0, n) * 0.3);
        // above the tree line the fell's heath: dwarf birch and blueberry bushes, red and brown in the autumn
        // under the trees moss and old needles instead of grass
        if (T.forest && inGrove(ni)) c.lerp(litter, Math.max(0, Math.min(1, woods(x, z) * 1.5)) * smooth(W / 2 + 7, W / 2 + 15, roadGap) * 0.72 * Math.min(1, T.forest));
        if (T.treeline) c.lerp(heath, smooth(T.treeline - 4, T.treeline + 14, y) * (0.55 + 0.25 * n));
        if (T.peaks) c.lerp(rock, smooth(26, 50, above + n * 5) * 0.85).lerp(white, smooth(78, 100, above + n * 8));
        if (snowy) c.lerp(white, Math.max(oldSnow(x, z, y - T.treeline), smooth(40, 70, above), smooth(0.3, 1.2, cutLand(x, z, trackDist(x, z), ni, true)))); // snow that has not melted yet
        if (river && rd < river.w + 4) c.lerp(bed, 0.7);
        if (quay && riverAt(x, z) < river.w + 46) c.lerp(paving, 1 - smooth(river.w + 27, river.w + 46, rd)); // gravel along the quays' paving
        if (T.pit) { pitColour(c, x, z, y, n); c.lerp(PIT_VERGE, 0.75 * (1 - smooth(T.pit.yard.r - 20, T.pit.yard.r + 20, Math.hypot(x - T.pit.yard.x, z - T.pit.yard.z)))); }
        if (yard) c.lerp(paving, 1 - smooth(0, 6, yard.out(x, z)));
        if (T.city && cityK[ni]) c.lerp(paving, 0.5 * (1 - smooth(60, 130, trackDist(x, z))));
        if (T.alvar && !inGrove(ni)) c.lerp(limestone, alvarK(x, z) * 0.8 * smooth(4, 30, -offshore(x, z)) * smooth(W / 2 + 7, W / 2 + 18, trackDist(x, z))); // bare limestone (js/island.js)
        if (T.stacks && T.stacks.some(([a, b]) => ni > a * M && ni < b * M)) c.lerp(limestone, (0.62 + 0.3 * n) * smooth(W / 2 + 4, W / 2 + 12, trackDist(x, z))); // gravel among the stacks (js/faro.js)
        if (T.beach) c.lerp(sand, smooth(-42, -24, offshore(x, z) + n * 4)); // a white beach
        // the archipelago's bare pink granite: smooth slabs along the shore and on the tops of the hills
        if (T.skerries) c.lerp(granite, Math.max(1 - smooth(4, 45, -offshore(x, z)), smooth(7, 14, above + n * 4)) * (0.75 + 0.2 * n));
      }
      col.push(c.r, c.g, c.b);
    }
    g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
    yield;
    g.computeVertexNormals();
    yield;
    const landM = mat(0xffffff, { vertexColors: true, tex: T.winter ? "snow" : "grass", def: T.winter ? ["LK_GROUND", "LK_SNOW"] : ["LK_GROUND"],
      look: { ...aoLook, uRockT: { value: surface("rock") }, uRock: { value: new THREE.Color(T.pit ? 0x8a6450 : T.skerries ? 0x9c8986 : T.winter ? 0x8b8d92 : 0x7f7a70) } } });
    if (aoLook) landM.defines.LK_GROUND_AO = "";
    for (const q of landPieces(g, N, 10)) {
      const ground = add(new THREE.Mesh(q, landM));
      const { center, radius } = q.boundingSphere;
      // Only off-road hills cast into the mist, not the terrain immediately below the road.
      ground.castShadow = !!T.mist && fine() && !SMALL_SCENERY && trackDistNear(center.x, center.z) > radius + 42;
      ground.name = "land"; ground.receiveShadow = true; ground.renderOrder = 2;
    }
  }

  // the frozen big lake's ice: one sheet over the lake (its edge runs under the bank), polished blue-grey where the wind
  // swept it bare, white where the snow drifted, with cracks; the car slides on it (iceAt(), stepCar() in main.js)
  yield;
  if (open) {
    iceAt = () => false;
    iceMap = yield* openLake({ dam, lakeK, openK, iceY, w: T.lake.w, isles: lakeIsles, keep }, add);
  } else if (lakeK) {
    iceAt = (x, z) => lakeK(x, z) > 0 && terrainY(x, z, true) < iceY && !chanOpen(x, z);
    const G2 = FAIRWAY ? 14 : 8, xs = [], zs = [];
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (let i = 0; i < M; i += 6) { const s = S[i]; if (lakeK(s.x, s.z) > 0 || iceK[i]) { x0 = Math.min(x0, s.x); x1 = Math.max(x1, s.x); z0 = Math.min(z0, s.z); z1 = Math.max(z1, s.z); } }
    if (FAIRWAY) for (const s of FAIRWAY.pts) { x0 = Math.min(x0, s.x); x1 = Math.max(x1, s.x); z0 = Math.min(z0, s.z); z1 = Math.max(z1, s.z); }
    x0 -= T.icelake.w * 1.4; x1 += T.icelake.w * 1.4; z0 -= T.icelake.w * 1.4; z1 += T.icelake.w * 1.4;
    for (let x = x0; x <= x1; x += G2) xs.push(x);
    for (let z = z0; z <= z1; z += G2) zs.push(z);
    const nx = xs.length, k = new Float32Array(nx * zs.length), pos = [], col = [], uv = [], idx = [], c = new THREE.Color();
    const wa = (T.wind ? T.wind[0] : 0) * Math.PI / 180, ca = Math.cos(wa), sa = Math.sin(wa);
    const bare = new THREE.Color(0xb4cde0), drift = new THREE.Color(0xf6f8fc);
    zs.forEach((z, j) => xs.forEach((x, i) => {
      k[j * nx + i] = lakeK(x, z);
      pos.push(x, iceY, z);
      // drifts lie along the wind (wa: where it comes from), the bare ice between them
      const along = x * sa + z * ca, across = x * ca - z * sa;
      const n = 0.5 + 0.35 * Math.sin(across * 0.045 + Math.sin(along * 0.012) * 2) + 0.25 * Math.sin(x * 0.021 - z * 0.017 + 1.3);
      c.copy(bare).lerp(drift, Math.max(0, Math.min(1, n))); col.push(c.r, c.g, c.b);
      uv.push(along / 60, across / 60);
    }));
    for (let j = 0; j < zs.length - 1; j++) for (let i = 0; i < nx - 1; i++) {
      const a = j * nx + i;
      if (Math.max(k[a], k[a + 1], k[a + nx], k[a + nx + 1]) > 0.25) idx.push(a, a + nx, a + 1, a + 1, a + nx, a + nx + 1);
    }
    const ig = new THREE.BufferGeometry();
    ig.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); ig.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
    ig.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); ig.setIndex(idx); ig.computeVertexNormals();
    const ice = add(new THREE.Mesh(ig, mat(0xffffff, { map: iceTex(), vertexColors: true, roughness: 0.2, shine: true })));
    ice.name = "lakeIce"; ice.receiveShadow = true;
    // the map's lake: points on a grid where there is ice
    const pts = [];
    for (let z = z0; z <= z1; z += 12) for (let x = x0; x <= x1; x += 12) if (iceAt(x, z)) pts.push([x, z]);
    iceMap = { pts, cell: 12 };
    if (FAIRWAY) { for (const p of FAIRWAY.pts) keep.push({ x: p.x, z: p.z, r: CHAN_HALF + 5 }); yield* placeChannel(add); }
  } else iceAt = () => false;

  // a waterfall (T.falls { bridge, up, h }): beside the river, `up` metres upstream of the level's bridge number
  // `bridge` (0 the first along the road), a rock face h metres high on the bank where the land rises most, with a
  // stream pouring over its edge into a foaming pool in the river; seen from that bridge
  if (cliff) greatFalls(cliff, river.w, add);
  else if (river && T.falls && !T.falls.great) placeFalls(T.falls, river, wet, keep, add);

  // the river's water, and bridges where the road crosses it
  yield;
  if (river) {
    const P = river.pts, pos = [], idx = [], ww = river.w + 1.6;
    P.forEach((q, i) => {
      const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], l = Math.hypot(b.x - a.x, b.z - a.z), nx = -(b.z - a.z) / l, nz = (b.x - a.x) / l;
      pos.push(q.x + nx * ww, q.y, q.z + nz * ww, q.x - nx * ww, q.y, q.z - nz * ww);
      if (i) { const A = (i - 1) * 2, C = i * 2; idx.push(A, C, A + 1, A + 1, C, C + 1); }
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    mirrorWater(add(new THREE.Mesh(g, waterMat(new THREE.Color(T.river.col).multiplyScalar(0.62)))), P[0].y, P).receiveShadow = true;
    // in winter a shelf of ice along both banks, the dark water running open between them
    if (T.winter && !T.river.quay) for (const k of [-1, 1]) {
      const sp = [], si = [];
      P.forEach((q, i) => {
        const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], l = Math.hypot(b.x - a.x, b.z - a.z), nx = -(b.z - a.z) / l * k, nz = (b.x - a.x) / l * k;
        const inner = river.w * (0.55 + 0.25 * Math.sin(i * 0.9 + k) * Math.sin(i * 0.31));
        sp.push(q.x + nx * inner, q.y + 0.05, q.z + nz * inner, q.x + nx * (river.w + 2.4), q.y + 0.05, q.z + nz * (river.w + 2.4));
        if (i) { const A = (i - 1) * 2, C = i * 2; si.push(A, C, A + 1, A + 1, C, C + 1); }
      });
      const sg = new THREE.BufferGeometry(); sg.setAttribute("position", new THREE.Float32BufferAttribute(sp, 3)); sg.setIndex(si); sg.computeVertexNormals();
      add(new THREE.Mesh(sg, mat(0xdfeaf3, { roughness: 0.4, side: THREE.DoubleSide, tex: "snow" }))).receiveShadow = true;
    }
    bridges(wet, T.river.bridge === "arch", groundY, T.river.cable ?? -1, riverAt);
    if (quay) placeQuays(river, add, (x, z) => !T.sea || offshore(x, z) < 30);
    if (T.locks) placeCanalLock(T.locks, river, wet, add);
  }

  // the sea: one sheet of water off the coast, with white crests driven by the wind
  yield;
  if (T.sea) {
    let x1 = minX - 60; // as far east as the water reaches (into the bays on a shore level)
    if (shoreX) for (let z = -HALF; z <= HALF; z += 10) x1 = Math.max(x1, coastE(z) + 50);
    if (T.sound) x1 = HALF; // one sheet for the sea and the sound, under the land between them
    const wsea = x1 + HALF;
    const sea = add(new THREE.Mesh(new THREE.PlaneGeometry(wsea, HALF * 2), waterMat(new THREE.Color(T.seaCol || 0x356a8e).multiplyScalar(0.6), { side: THREE.FrontSide })));
    sea.rotation.x = -Math.PI / 2; sea.position.set(E * (x1 - wsea / 2), seaY, 0); sea.receiveShadow = true;
    mirrorWater(sea, seaY);
    if (shoreX) {
      // the shallows: a band of lighter, greener water along the shore, fading out to sea
      const pos = [], col = [], idx = [], deep = new THREE.Color(T.seaCol || 0x356a8e), lite = new THREE.Color(0x6fb3b8);
      const band = (shoreAt, out) => { // out: which way the water lies (-1 or 1, along E·x)
        const n0 = pos.length / 3;
        for (let z = -HALF, k = 0; z <= HALF; z += 10, k++) {
          const c = shoreAt(z);
          [[c - 30 * out, 1], [c + 6 * out, 1], [c + 40 * out, 0]].forEach(([x, f]) => { pos.push(E * x, seaY + 0.03, z); const m = deep.clone().lerp(lite, f * 0.75); col.push(m.r, m.g, m.b); });
          if (k) for (const j of [0, 1]) { const a = n0 + (k - 1) * 3 + j, b = n0 + k * 3 + j; if (out < 0) idx.push(a, a + 1, b, a + 1, b + 1, b); else idx.push(a, b, a + 1, a + 1, b, b + 1); }
        }
      };
      band(coastE, -1);
      if (T.sound) { band((z) => soundShore(1, z), 1); band((z) => soundShore(2, z), -1); }
      const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
      const sh = add(new THREE.Mesh(g, waterMat(0xa8a8a8, { vertexColors: true })));
      sh.receiveShadow = true;
    }
    const crest = [];
    for (let n = 0; n < 600 * fill && crest.length < 160 * fill; n++) {
      const x = -HALF + rnd() * (x1 + HALF), z = (rnd() - 0.5) * (HALF * 2 - 100);
      if (T.sound ? offshore(x, z) > 25 : x < coastE(z) - 25) crest.push([E * x, z, 2 + rnd() * 5]);
    }
    const cm = add(new THREE.InstancedMesh(new THREE.CylinderGeometry(0.5, 0.5, 0.05, 10), mat(0xf4f8fb, { transparent: true, opacity: 0.55 }), crest.length));
    const a = T.wind ? T.wind[0] * Math.PI / 180 : 0; // the crests lie across the wind
    crest.forEach(([x, z, l], i) => { dummy.position.set(x, seaY + 0.05, z); dummy.rotation.set(0, -a, 0); dummy.scale.set(l, 1, 0.5); dummy.updateMatrix(); cm.setMatrixAt(i, dummy.matrix); });
  }

  if (over) { iceMap = soundMap(); bridges(wet, true, groundY, -2); soundBridge(over[0], over[1], groundY, seaY, add); }

  // tunnels: the tube (walls and a vaulted roof with lamps), the mountain's rock over it, the rock faces of the
  // cuttings before and after, a portal at each end, and walls the car bumps into
  yield;
  if (tunnels) {
    const runs = []; // [first, last] sample of each tunnel and of each part of a cutting
    const spans = (pick) => { const out = []; for (let i = 0; i < M; i++) if (pick(i) && !pick((i + M - 1) % M)) { let n = 0; while (pick((i + n) % M) && n < M) n++; out.push([i, i + n - 1]); } return out; };
    const tun = spans((i) => tunnelK[i] === 1), cut = spans((i) => corr[i] > 0.02 && (!tunnelK[i] || !tunnelK[(i + M - 1) % M] || !tunnelK[(i + 1) % M]));
    runs.push(...cut);
    const hash = (i) => { const v = Math.sin(i * 91.7 + 13.1) * 43758.5453; return v - Math.floor(v); };
    // a skin along the road from sample i0 to i1: prof(i) gives the cross-section as [d (along the normal), y]
    const strip = (i0, i1, prof, col, rough) => {
      const pos = [], cols = [], idx = [], c0 = new THREE.Color(col), c = new THREE.Color();
      let n = 0;
      for (let j = i0; j <= i1; j++) {
        const s = S[(j + M) % M], P = prof((j + M) % M); n = P.length;
        P.forEach(([d, y], k) => {
          pos.push(s.x + s.nx * d, s.y + y, s.z + s.nz * d);
          c.copy(c0).multiplyScalar(1 + (hash(j * 31 + k) - 0.5) * rough); cols.push(c.r, c.g, c.b);
        });
        if (j > i0) for (let k = 0; k < n - 1; k++) { const A = (j - i0 - 1) * n + k, B = A + n; idx.push(A, B, A + 1, A + 1, B, B + 1); }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(cols, 3));
      g.setIndex(idx); g.computeVertexNormals();
      const m = add(new THREE.Mesh(g, mat(0xffffff, { vertexColors: true, side: THREE.DoubleSide, tex: rough < 0.1 ? "asphalt" : rough > 0.2 ? "rock" : T.winter ? "snow" : "grass", tm: rough < 0.1 ? 3 : rough > 0.2 ? 6 : 0, round: true, tn: rough > 0.2 ? 1.5 : 1 })));
      m.castShadow = m.receiveShadow = true;
    };
    const WALL = W / 2 + 2, arch = [[-WALL, -0.4], [-WALL, 4.4]];
    for (let k = 1; k < 10; k++) { const a = Math.PI * k / 10; arch.push([-WALL * Math.cos(a), 4.4 + 3.2 * Math.sin(a)]); }
    arch.push([WALL, 4.4], [WALL, -0.4]);
    const face = (k) => (i) => { const c = corr[i], e = W / 2 + 3.5; return [[e, -0.4], [e + 0.8, 0.7 * TH * c], [28, TH * c], [34, TH * c - 1]].map(([d, y]) => [d * k, y]).sort((p, q) => q[0] - p[0]); }; // from left to right, so its front looks up
    for (const [a, b] of runs) for (const k of [-1, 1]) strip(a, b, face(k), 0x7d776e, 0.35);
    const lamps = [];
    for (const [a, b] of tun) {
      strip(a, b, () => arch, 0xa8a49b, 0.08);
      // the mountain over it: grass on a rounded back, a little uneven
      const back = [[-34, -1], [-22, 0.4], [-13, 1.1], [-WALL - 0.3, 1.5], [0, 1.8], [WALL + 0.3, 1.5], [13, 1.1], [22, 0.4], [34, -1]];
      const top = (i) => back.map(([d, y], k) => [d, TH + y + (k % 8 ? Math.sin(i * 0.13 + k * 1.7) * 0.8 : 0)]).reverse();
      strip(a, b, top, landCol, 0.1);
      for (let j = a + 3; j < b; j += sm(12)) { const s = S[j % M]; lamps.push([s.x, s.y + 7.45, s.z, Math.atan2(s.tx, s.tz)]); }
      // the portals: rock round a concrete arch
      for (const [j, dir] of [[a, -1], [b, 1]]) {
        const s = S[(j + M) % M], e = W / 2 + 3.5, out = [[-e, -0.4], ...arch, [e, -0.4], [e + 0.8, 0.7 * TH], [28, TH], ...top(j).filter(([d]) => Math.abs(d) < 26), [-28, TH], [-e - 0.8, 0.7 * TH]];
        const ring = arch.map(([d, y]) => [d * 1.16, y < 0 ? -0.4 : y * 1.12]).concat(arch.slice().reverse());
        for (const [pts, col, off] of [[out, 0x7d776e, 0], [ring, 0xc9c4ba, 0.35]]) {
          const tri = THREE.ShapeUtils.triangulateShape(pts.map(([d, y]) => new THREE.Vector2(d, y)), []), pos = [];
          pts.forEach(([d, y]) => pos.push(s.x + s.nx * d + s.tx * off * dir, s.y + y, s.z + s.nz * d + s.tz * off * dir));
          const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
          g.setIndex(tri.flat()); g.computeVertexNormals();
          add(new THREE.Mesh(g, mat(col, { side: THREE.DoubleSide, tex: off ? "asphalt" : "rock", tm: off ? 3 : 6, round: true }))).castShadow = true;
        }
      }
    }
    const lm = add(new THREE.InstancedMesh(new THREE.BoxGeometry(1.6, 0.12, 0.5), new THREE.MeshBasicMaterial({ color: 0xffd58a }), lamps.length));
    lamps.forEach(([x, y, z, h], i) => { dummy.position.set(x, y, z); dummy.rotation.set(0, h, 0); dummy.scale.setScalar(1); dummy.updateMatrix(); lm.setMatrixAt(i, dummy.matrix); });
    // the walls to bump into: the tunnel's walls, and the cuttings' rock faces where they stand up high
    for (let i = 0; i < M; i += 2) {
      if (!corr[i]) continue;
      const inside = tunnelK[i], d = inside ? WALL + 0.6 : W / 2 + 4.1;
      if (!inside && 0.7 * TH * corr[i] < 1.2) continue;
      const s = S[i], hz = Math.hypot(S[(i + 2) % M].x - s.x, S[(i + 2) % M].z - s.z) * 0.6, rot = Math.atan2(s.tx, s.tz);
      for (const k of [-1, 1]) obstacles.push({ x: s.x + s.nx * d * k, z: s.z + s.nz * d * k, r: hz + 0.8, kind: "wall", hx: 0.6, hz, rot });
    }
  }

  // the midsummer pole's place in the town, then its streets and harbour (js/city.js)
  yield;
  if (T.city) {
    const s = S[sm(38)]; keep.push({ x: s.x + s.nx * (W / 2 + 9), z: s.z + s.nz * (W / 2 + 9), r: 5 });
    yield* placeCity({ river, riverAt, free, keep, sm, wet, cityK, yard, bankW: quay ? QUAY_WIDE + 2 : 10 }, add);
  }

  // the midnight sun's snow and water (js/midnight.js)
  if (snowy) {
    yield* placeCuts(step, add);
    if (T.galleries) yield* placeGalleries(step, add);
    placeMelt(step, add);
    if (T.floes) { const q = [1e9, -1e9, 1e9, -1e9]; S.forEach((s, i) => { if (dam[i]) { q[0] = Math.min(q[0], s.x); q[1] = Math.max(q[1], s.x); q[2] = Math.min(q[2], s.z); q[3] = Math.max(q[3], s.z); } }); placeFloes(lakes, open && { x0: q[0] - T.lake.w, x1: q[1] + T.lake.w, z0: q[2] - T.lake.w, z1: q[3] + T.lake.w, k: lakeK, y: iceY + 0.02 }, add); }
    if (T.lift) placeLift(keep, add);
    if (T.cairn) placeCairn(keep, add);
  }
  if (CANAL) yield* placeCanal({ keep, sm, step, landCol, offshore, wet }, add); // the canal (js/canal.js)
  if (T.pit) yield* placeMine(keep, sm, add); // the copper mine (js/mine.js)
  if (RAIL) { if (RAIL.cross) bridges(wet, true, groundY, -2); yield* placeRail(add); } // the railway and its ore train (js/rail.js)
  if (T.ore) placeOre(keep, add);
  if (T.chapel) placeChapel(keep, add);
  // the storm on the coast (js/coast.js): the drawbridge, the villages and the breaking waves
  if (T.bascule) placeBascule(Math.round(T.bascule * M), step, keep, add);
  // the morning by the lake (js/vattern.js): the castle's shell, the balloons' meadow and the town's canes and stalls
  const lakeSide = { lakeX: coastX, seaY, bz, keep, step, free, clear, E };
  if (T.hall) placeHall(keep, add);
  if (T.balloons) placeBalloons(T.balloons, lakeSide, add);
  if (T.candy) placeCandy(T.candy, lakeSide, add);
  if (T.village) placeVillages(T.village, step, free, keep, add);
  if (T.roadFerry) placeRoadFerry(keep, seaY, add); // Fårö in the mist (js/faro.js)
  if (T.huts) placeHuts(step, keep, (x, z) => groundY(x, z) > seaY + 0.7, add);
  if (T.stacks) yield* placeStacks(step, keep, (x, z) => groundY(x, z) > seaY - 1.2, add);
  if (T.lambs) placeLambs(keep, (x, z) => groundY(x, z) > seaY + 1, add);
  if (T.surf) placeSurf(T.surf, step, add);
  if (T.timber) placeTimber(T.timber, free, keep, add); // (js/winter.js)

  // where the spectators stand: at the start (both sides), at every jump and on the outside of the three sharpest corners
  // (on land, apart); they are put there further on
  const span = sm(38), bend = (i) => { const a = S[(i - sm(15) + M) % M], b = S[(i + sm(15)) % M]; return Math.atan2(a.tx * b.tz - a.tz * b.tx, a.tx * b.tx + a.tz * b.tz); };
  const spots = T.stage ? [[sm(3), 0], [T.fin - sm(32), 0]] : [[M - sm(35), 0]], taken = (i) => spots.some(([a]) => Math.min(Math.abs(a - i), M - Math.abs(a - i)) < M * 0.12);
  // a crowd on both sides of every jump, along where the cars fly past and land
  for (const u of T.jumps || []) if (!dam[Math.round(u * M)] && !iceK[Math.round(u * M)]) spots.push([Math.round(u * M) - sm(6), 0]); // (nobody stands on a causeway or between the ice road's snowbanks)
  for (let n = 0; n < 3; n++) {
    let best = -1, bv = 0;
    for (let i = Math.round(M * 0.06); i < M * 0.9; i++) {
      const c = i + (span >> 1);
      if (taken(c) || railNear(S[i].x, S[i].z, 110) || inPit(S[i].x, S[i].z) || inPit(S[(i + span) % M].x, S[(i + span) % M].z) || wet[i] || wet[(i + span) % M] || shut[i] || shut[(i + span) % M] || iceK[i] || iceK[(i + span) % M] || dam[i] || dam[(i + span) % M]) continue;
      const v = Math.abs(bend(c)); if (v > bv) { bv = v; best = i; }
    }
    if (best >= 0) spots.push([best, bend(best + (span >> 1)) > 0 ? -1 : 1]); // bend > 0 turns right: the outside is on the left (−n)
  }
  for (const [u, side] of T.crowds || []) spots.push([Math.round(u * M), side]); // onlookers in the streets
  const crowdAt = (i, side) => spots.some(([at, k]) => (!k || k === side) && (i - at + 5 + M) % M <= span + 10);

  // falu-red cottages, each a home with a drive, a garden and who lives there (js/homes.js)
  const homes = [];
  for (const [n, u] of [0.075, 0.24, 0.41, 0.59, 0.7, 0.875, 0.95].concat(fill > 1.5 ? [0.16, 0.33, 0.5, 0.79] : []).entries()) {
    yield; // (a house at a time)
    const s = S[Math.round(u * M)], side = n % 2 ? 1 : -1, off = W / 2 + 13, x = s.x + s.nx * off * side, z = s.z + s.nz * off * side;
    if (T.country || dam[Math.round(u * M) % M] || !free(x, z, 5) || cityK[Math.round(u * M) % M]) continue;
    const rot = Math.atan2(s.tx, s.tz);
    const built = house(x, z, rot, n, groundY(x, z), side), home = planHome(x, z, rot, side, n, Math.round(u * M), { free, sm, wet, corr: shut, crowdAt });
    home.house = built; homes.push(home);
    // a house is a box (8 × 6 m with its trim), a wall the car scrapes along
    keep.push({ x, z, r: 7 }); obstacles.push({ x, z, r: 5.3, kind: "house", hx: 4.2, hz: 3.2, rot });
    for (const [a, b, hx, hz] of built.boxes) obstacles.push({ x: x + a * Math.cos(rot) + b * Math.sin(rot), z: z - a * Math.sin(rot) + b * Math.cos(rot), r: Math.hypot(hx, hz), kind: "house", hx, hz, rot }); // its glass porch, its extension
  }

  yield;
  const yards = yield* placeHomes(homes, keep, add);

  let party = null;
  // a midsummer pole in summer, a snowman in winter, a moose-hunting tower in autumn (none on the southern levels, where it is May)
  if (T.party) party = placeParty(T.party, keep, add);
  else if (!T.country && !T.alvar) {
    const s = S[sm(38)], x = s.x + s.nx * (W / 2 + 9), z = s.z + s.nz * (W / 2 + 9), g = new THREE.Group();
    if (T.autumn) {
      const wood = mat(0x7a6048, { tex: "wood" });
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => { const l = new THREE.Mesh(new THREE.BoxGeometry(0.22, 6.4, 0.22), wood); l.position.set(a * 1.1, 3.1, b * 1.1); l.rotation.set(-b * 0.06, 0, a * 0.06); g.add(l); });
      const fl = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.2, 2.4), wood); fl.position.y = 6.1; g.add(fl);
      const box = new THREE.Mesh(new THREE.BoxGeometry(2, 1, 2), mat(0x5e4a36, { tex: "boards" })); box.position.y = 6.7; g.add(box);
      const roof = new THREE.Mesh(new THREE.ConeGeometry(1.7, 0.9, 4), mat(0x3a3330)); roof.position.y = 7.9; roof.rotation.y = Math.PI / 4; g.add(roof);
      for (let k = 0; k < 6; k++) { const r = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.1, 0.1), wood); r.position.set(0, 0.6 + k * 0.95, 1.45 + k * 0.08); g.add(r); }
    } else if (!T.winter) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.26, 10, 14), mat(0x3f7a3a, { tex: "grass", tm: 1.4, tn: 1.6 })); p.position.y = 5; g.add(p);
      const bar = new THREE.Mesh(roundBox(4.4, 0.34, 0.34, 0.14), mat(0x3f7a3a, { tex: "grass", tm: 1.4, tn: 1.6 })); bar.position.y = 8; g.add(bar);
      [-2, 2].forEach((dx) => { const r = new THREE.Mesh(new THREE.TorusGeometry(0.9, 0.18, 12, 32), mat(0x4d8f3e, { tex: "grass", tm: 1.4, tn: 1.6 })); r.position.set(dx, 6.9, 0); g.add(r); });
      [0xfecc02, 0xe86fa8, 0xffffff].forEach((c, i) => { const f = new THREE.Mesh(new THREE.IcosahedronGeometry(0.3, 2), mat(c)); f.position.set(Math.sin(i * 2) * 0.4, 9.6 - i * 0.6, Math.cos(i * 2) * 0.4); g.add(f); });
    } else {
      [[1.3, 1.2], [1, 3], [0.7, 4.4]].forEach(([r, y]) => { const b = new THREE.Mesh(new THREE.SphereGeometry(r, 28, 20), mat(0xf6f9fd, { tex: "snow", tm: 2, tn: 1.4, round: true })); b.position.y = y; g.add(b); });
      for (const [ex, ey, ez] of [[-0.25, 4.62, 0.62], [0.25, 4.62, 0.62], [0, 3.6, 0.87], [0, 3.1, 1], [0, 2.6, 0.95]]) { const c = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), mat(0x1a1a1c)); c.position.set(ex, ey, ez); g.add(c); }
      const n = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.8, 14), mat(0xf08a3c)); n.rotation.x = Math.PI / 2; n.position.set(0, 4.4, 0.9); g.add(n);
      const hat = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.55, 0.7, 24), mat(0x006aa7, { tex: "fur" })); hat.position.y = 5.2; g.add(hat);
    }
    g.traverse((o) => { o.castShadow = true; });
    g.position.set(x, groundY(x, z), z); g.rotation.y = Math.atan2(s.tx, s.tz); add(g);
    // the midsummer pole stands firm; the snowman is knocked over
    if (T.winter) obstacles.push(movable({ x, z, r: 1.2, kind: "snowman" }, g)); else if (T.autumn) obstacles.push({ x, z, r: 1.7, kind: "house", hx: 1.25, hz: 1.25, rot: Math.atan2(s.tx, s.tz) }); // the tower's legs
    else obstacles.push({ x, z, r: 0.4, kind: "post" });
    keep.push({ x, z, r: 4 });
  }

  // the open farmland of the south (js/country.js): what is built there first, then the fields round it
  yield;
  let planted = [];
  if (T.country) {
    planted = placeCountry({ clear, keep, sm, crowdAt, wet }, add);
    const groveOut = () => { let d = 1e9; for (const [a, b] of T.groves || []) d = Math.min(d, Math.max(a * M - ni, ni - b * M) * step - 6); return d; };
    crop = cropPlan({ keep, offshore, riverAt, river, groveOut });
  }
  cropAt = crop ? crop.at : () => null;
  if (T.orchards) planted = planted.concat(placeOrchards(lakeSide));
  if (CANAL) planted = planted.concat(canalTrees({ keep, crowdAt }));
  planted = planted.concat(yards.trees);

  if (T.pasture) yield* placePastures({ clear, keep, sm, wet, corr: shut, dam }, add); // cows and horses behind a fence (js/animals.js)
  yield* placeLived({ clear, keep, sm, crowdAt, wet }, add); // what makes towns, villages and farms lived in (js/village.js)
  if (T.work) placeWork({ clear, keep, sm, crowdAt, wet, corr: shut, dam }, add); // a tractor that ploughs (js/people.js)
  if ((T.feud || T.tale) && SETTINGS.quality !== "low") for (const name of T.feud ? T.feud.slice(2, 4) : T.tale.slice(3, 5)) yield* parkedSteps(name); // their cars a piece at a time, before feudCar() wants them
  if (T.feud || T.tale) (T.feud ? placeFeud : placeTale)({ clear, keep, sm, crowdAt, wet, corr: shut, dam }, add); // the two neighbours, at home or on their rally (js/feud.js)
  yield* placeRallyDay({ clear, keep, sm, step, crowdAt, wet, corr: shut, dam, pen: 11.2, inPen: (i, side) => spots.some(([at, k]) => (!k || k === side) && (i - at + 2 + M) % M <= span + 3) }, add); // the service teams at the start and the finish (js/rallyday.js)
  if (T.ruin) placeRuin(keep, add);
  if (T.lighthouse === "tall") placeTallLight(keep, add);

  // gärdsgård: the diagonal wooden fence. Every piece of it (one per road sample) is a box the car cannot slip
  // through: a stone wall stands firm, a wooden piece breaks out of the fence (kind "fence") and falls, like a road
  // post: its rails leave the instances (lift(true)) for a little mesh of their own, and a new race puts them back
  {
    const sticks = [];
    (T.walls || [[0.11, 0.19, 1], [0.5, 0.56, -1], [0.76, 0.84, 1]]).forEach(([a, b, side]) => {
      for (let i = Math.round(a * M); i < Math.round(b * M); i++) {
        const s = S[i], off = (W / 2 + 6) * side, x = s.x + s.nx * off, z = s.z + s.nz * off;
        if ((!river || riverAt(x, z) > river.w + 6) && !shut[i] && !cityK[i] && !dam[i] && !inPit(x, z) && !(over && wet[i]) && !homes.some((h) => inYard(h, x, z)) && !life.farms.some((f) => Math.hypot(x - S[f.i].x, z - S[f.i].z) < 12) && !life.lived.some((o) => Math.hypot(x - o.x, z - o.z) < o.r + 1.8) && !(life.feud && Math.hypot(x - life.feud.box.x, z - life.feud.box.z) < life.feud.box.r + 1.8) && !life.rally.some((y) => Math.hypot(x - y.box.x, z - y.box.z) < y.box.r + 1.8)) sticks.push([x, z, Math.atan2(s.tx, s.tz), groundY(x, z)]);
      }
    });
    // on Gotland (stonewall) a low wall of grey limestone instead: the same places, so the same pieces to hit
    const railG = beamBox(0.14, 0.14, 2.8, 0.05), railM = mat(T.winter ? 0x6e5b4b : 0x8a7a66, { tex: "wood", along: true });
    const fm = T.stonewall ? add(new THREE.InstancedMesh(wallGeo(step * 1.15), mat(0xffffff, { vertexColors: true, tex: "rock", tm: 2.2, round: true }), sticks.length))
      : add(new THREE.InstancedMesh(railG, railM, sticks.length * 2));
    // the two rails of a piece, relative to its foot (x, y, z) and turned h
    const rails = (x, y, z, h, i, put) => {
      dummy.position.set(x, y + 0.9, z); dummy.rotation.set(0, h, 0); dummy.rotateX(-0.55); dummy.scale.set(1, 1, 1); dummy.updateMatrix(); put(i * 2, dummy.matrix);
      dummy.position.set(x, y + 1.1, z); dummy.rotation.set(0, h + Math.PI / 2, 0); dummy.rotateX(-1.2); dummy.scale.set(1, 1, 0.45); dummy.updateMatrix(); put(i * 2 + 1, dummy.matrix);
    };
    const gone = new THREE.Matrix4().makeScale(0, 0, 0), setM = (k, m) => fm.setMatrixAt(k, m);
    sticks.forEach(([x, z, h, y], i) => {
      if (T.stonewall) {
        dummy.position.set(x, y + 0.3 + (i % 3) * 0.04, z); dummy.rotation.set((i % 5 - 2) * 0.02, h, (i % 4 - 1.5) * 0.03); dummy.scale.set(1, 0.9 + (i * 7 % 5) * 0.05, 1); dummy.updateMatrix(); fm.setMatrixAt(i, dummy.matrix);
        obstacles.push({ x, z, r: step * 0.6 + 0.4, kind: "rock", hx: 0.4, hz: step * 0.58, rot: h });
      } else {
        rails(x, y, z, h, i, setM);
        const o = { x, z, r: step * 0.6 + 0.3, kind: "fence", hx: 0.25, hz: step * 0.55, rot: h };
        o.lift = (on) => {
          if (on) {
            const g = add(new THREE.Group());
            rails(0, 0, 0, 0, 0, (k, m) => { const r = new THREE.Mesh(railG, railM); r.applyMatrix4(m); r.castShadow = true; g.add(r); });
            g.position.set(x, y, z); g.rotation.y = h;
            fm.setMatrixAt(i * 2, gone); fm.setMatrixAt(i * 2 + 1, gone);
            movable(o, g);
          } else {
            if (o.mesh) { world.remove(o.mesh); o.mesh = null; }
            o.base = null; o.x = x; o.z = z;
            rails(x, y, z, h, i, setM);
          }
          fm.instanceMatrix.needsUpdate = true;
        };
        obstacles.push(o);
      }
      keep.push({ x, z, r: 1.5 });
    });
    fm.castShadow = true;
  }

  // where moose (reindeer where the level has them) cross the road: each crossing has an animal waiting in the forest
  // on one side, now and then it walks over the road to the other side and later back (crosser(), by the clock like
  // every animal), and a warning sign before it on the right, a crossing every few hundred metres of road
  {
    const want = T.elk === false ? 0 : Math.round((T.crossing ?? 1) * 1.5 * fill), face = signMat(animalSign(!!T.reindeer), { transparent: true, alphaTest: 0.5, side: THREE.DoubleSide });
    for (let n = 0, c = 0; n < want * 30 && c < want; n++) {
      const i = Math.floor(((c + 0.2 + rnd() * 0.6) / want) * M), s = S[i];
      if (i < sm(120) || i > M - sm(120) || (T.stage && i > T.fin - sm(60))) continue;
      let ok = true;
      for (let j = i - sm(30); j <= i + sm(30); j++) { const q = (j + M) % M; if (wet[q] || shut[q] || iceK[q] || cityK[q] || dam[q]) ok = false; }
      for (const u of T.jumps || []) if (Math.abs(i - u * M) < sm(160)) ok = false;
      const side = rnd() < 0.5 ? -1 : 1, D = W / 2 + 13;
      const ax = s.x + s.nx * D * side, az = s.z + s.nz * D * side, bx = s.x - s.nx * D * side, bz = s.z - s.nz * D * side;
      if (!ok || trackDist(ax, az) < D - 2 || trackDist(bx, bz) < D - 2 || !free(ax, az, 2) || !free(bx, bz, 2)) continue;
      (T.crossAt = T.crossAt || []).push(i); // for the co-driver's notes (codriver.js)
      const herd = T.reindeer ? 2 + Math.floor(rnd() * 2) : 1;
      for (let k = 0; k < herd; k++) {
        const ox = (k - (herd - 1) / 2) * 2.4 * s.tx, oz = (k - (herd - 1) / 2) * 2.4 * s.tz;
        const a = T.reindeer ? reindeer(ax + ox, az + oz, 0, groundY(ax + ox, az + oz), k) : elk(ax + ox, az + oz, 0, groundY(ax + ox, az + oz));
        crosser(a, ax + ox, az + oz, bx + ox, bz + oz, T.reindeer ? 2.2 : 1.7, k * 1.3);
      }
      for (let f = 0; f <= 1; f += 0.1) keep.push({ x: ax + (bx - ax) * f, z: az + (bz - az) * f, r: 5 }); // a lane through the trees
      c++;
      // the sign, some 150 m before the crossing on the right, and on a lap also before it from the other way
      const sg = S[(i - sm(150) + M) % M], o = -(W / 2 + 2.2), sx = sg.x + sg.nx * o, sz = sg.z + sg.nz * o, g = new THREE.Group();
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.6, 6), mat(0x9aa0a6)); post.position.y = 1.3; g.add(post);
      const p = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.3), face); p.position.set(0, 2.45, 0.06); g.add(p);
      g.traverse((m) => (m.castShadow = true)); g.name = "crossingSign";
      g.position.set(sx, groundY(sx, sz), sz); g.rotation.y = Math.atan2(-sg.tx, -sg.tz); add(g);
      obstacles.push({ x: sx, z: sz, r: 0.1, kind: "post" });
    }
  }

  // the trees: spruces (gran), tall pines (tall) and birches. Scattered over the land, and where the level has forest
  // (forest, 0 open … 1 deep woods) the road runs through it: a wall of trees from just past the ditch, thinning
  // further out, with clearings where the forest gives way. Every trunk is an obstacle; branches and needles give way.
  const trees = [];
  // the long buildings of a town reach past the circle that free() keeps clear: no tree in their corners
  const walls = obstacles.filter((o) => o.kind === "house" && o.hx);
  const inWall = (x, z, h) => {
    const dx = x - h.x, dz = z - h.z, c = Math.cos(h.rot || 0), n = Math.sin(h.rot || 0);
    return Math.abs(dx * c - dz * n) < h.hx + 0.5 && Math.abs(dx * n + dz * c) < h.hz + 0.5;
  };
  const wallCells = cellsOf(walls, (h) => Math.hypot(h.hx, h.hz) + 0.5);
  const indoors = (x, z) => { const c = wallCells(x, z, 0); let first = null; for (const h of c) if ((!first || walls.indexOf(h) < walls.indexOf(first)) && inWall(x, z, h)) first = h; return first; };
  const treeAt = (x, z, big) => {
    // above the tree line (treeline, metres) the fell is bare; just below it only low mountain birches grow
    const ty = groundY(x, z), up = T.treeline ? (ty - T.treeline) / 12 + 0.5 * Math.sin(x * 0.07 + z * 0.05) : -9;
    if (up > 0) return false;
    const conifer = rnd() < (T.pines || 0.58) * Math.min(1, -up), tall = rnd() < 0.4;
    const kind = T.beech ? (conifer || !tall ? "beech" : "birch") : !conifer || up > -1 ? "birch" : tall && !T.winter ? "pine" : "spruce";
    const tree = { x, z, y: ty - 0.3, kind, s: (big ? 1.15 + rnd() * 0.8 : 0.8 + rnd() * 0.7) * (up > -1 ? 0.75 : 1), r: rnd() * 6 };
    // no tree there, but its number stays taken, by a core in the middle of the building: a knock is shared by the
    // obstacle's number, also with a player on the version before. (After rnd() and counted: nothing else moves.)
    const wall = indoors(x, z);
    if (wall) { obstacles.push({ x: wall.x, z: wall.z, r: 0.45, kind: "house" }); return true; }
    trees.push(tree);
    obstacles.push({ x, z, r: 0.45, kind: "tree" });
    return true;
  };
  for (const [x, z, kind, s, r] of planted) { trees.push({ x, z, y: groundY(x, z) - 0.2, kind, s, r }); obstacles.push({ x, z, r: kind === "apple" || kind === "pear" || kind === "fruit" ? 0.25 : 0.5, kind: "tree" }); }
  yield;
  for (let n = 0, c = 0; n < 1200 * fill && c < 560 * fill; n++) {
    const [x, z] = spot(30), d = trackDist(x, z);
    if (d < W / 2 + 5 || d > 130 || !free(x, z, 2)) continue;
    if (wide && c % 6 && offshore(x, z) > -VIEW - 70 && E * (S[ni].x - x) > 0 && !clump(x, z)) { c++; continue; } // towards the sea groups of trees, and a lone one here and there
    if (cityK[ni] && (d < W / 2 + 12 || c % 4)) { c++; continue; } // few trees in a town, none in its streets
    if ((T.country || T.alvar) && !inGrove(ni) && c % 6) { c++; continue; } // a tree here and there in the open land
    if (treeAt(x, z, false)) c++;
  }
  yield;
  if (T.forest) {
    const bands = [[6, 14, 1], [14, 40, 1.6], [40, 110, 0.7]]; // metres past the road's edge, and trees per 3 m of road
    for (let i = 0; i < M; i += sm(3)) {
      if (shut[i] || wet[i] || iceK[i] || cityK[i] || !inGrove(i)) continue;
      for (const k of [-1, 1]) for (const [a, b, n] of bands) for (let j = 0; j < 2; j++) {
        if (rnd() >= n / 2 * T.forest * Math.min(1, Math.max(0, woods(S[i].x, S[i].z)))) continue;
        const s = S[(i + Math.floor(rnd() * sm(3))) % M], o = (W / 2 + a + rnd() * (b - a)) * k, x = s.x + s.nx * o, z = s.z + s.nz * o;
        if (trackDist(x, z) < W / 2 + 6 || (T.fires && glade(ni) && trackDist(x, z) < W / 2 + 24) || !free(x, z, 1.5) || cityK[ni] || (T.seaview && offshore(x, z) > -VIEW - 35 && E * (S[ni].x - x) > 0 && !(wide && clump(x, z)))) continue; // (seaview: open land between the road and the sea)
        treeAt(x, z, true);
      }
    }
  }
  yield 0.55;
  yield* placeEdge(trees, bx, bz, EDGE_BACK, landCol, (x, z) => (T.sea && offshore(x, z) > -16) || (quay && riverAt(x, z) < river.w + QUAY_WIDE + 4), add);
  if (T.isle) placeIsle(T.isle, { lakeX: coastX, seaY, E }, trees, add);
  yield 0.7;
  plantTrees(trees, add);

  // rocks in summer, snow heaps in winter
  {
    const list = [];
    for (let n = 0; n < 400 * fill && list.length < 90 * fill; n++) {
      const [x, z] = spot(), d = trackDist(x, z);
      if (d > W / 2 + 4 && d < W / 2 + 18 && free(x, z, 1) && !cityK[ni]) list.push([x, z, 0.5 + rnd() * 1.2, groundY(x, z)]);
    }
    const rm = add(new THREE.InstancedMesh(T.winter ? ball(1, 1, 1, 0, 0, 0, 22) : boulderGeo(3, 5), mat(T.winter ? 0xf4f7fc : 0x8f8a82, { tex: T.winter ? "snow" : "rock", tm: T.winter ? 3 : 2.2, round: true }), list.length));
    list.forEach(([x, z, s, y], i) => {
      dummy.position.set(x, y + s * 0.3, z); dummy.rotation.set(rnd(), rnd() * 6, rnd()); dummy.scale.set(s, s * 0.7, s); dummy.updateMatrix();
      rm.setMatrixAt(i, dummy.matrix); obstacles.push({ x, z, r: s * 0.9, kind: T.winter ? "snowbank" : "rock" });
    });
    rm.castShadow = rm.receiveShadow = true;
  }

  // moose near the road
  yield;
  if (T.elk !== false) for (let n = 0, c = 0; n < 300 * fill && c < Math.round(6 * fill); n++) {
    const [x, z] = spot(), d = trackDist(x, z);
    if (d < W / 2 + 9 || d > 40 || !free(x, z, 3) || cityK[ni]) continue;
    if (T.alvar && !inGrove(ni)) { c++; continue; } // the heath is the sheep's
    yield 0.75;
    walker(elk(x, z, rnd() * 6, groundY(x, z)), 14, W / 2 + 9, 1.1); c++; keep.push({ x, z, r: 3 });
  }

  // herds of reindeer in the mountains
  yield;
  if (T.reindeer) for (let n = 0, c = 0; n < 300 * fill && c < Math.round(5 * fill); n++) {
    const [x, z] = spot(), d = trackDist(x, z);
    if (d < W / 2 + 19 || d > 66 || !free(x, z, 6)) continue; // the herd spreads up to 6.4 m round its centre
    c++; keep.push({ x, z, r: 7 });
    for (let j = 0, k = 3 + Math.floor(rnd() * 4); j < k; j++) {
      const rx = x + (rnd() - 0.5) * 9, rz = z + (rnd() - 0.5) * 9;
      if (waterAt(rx, rz) != null) continue;
      yield 0.8;
      walker(reindeer(rx, rz, rnd() * 6, groundY(rx, rz), j), 10, W / 2 + 12, 1.4);
    }
  }

  // fly agarics in the autumn forest (small: you drive over them)
  yield;
  if (T.autumn) {
    const list = [];
    for (let n = 0; n < 600 * fill && list.length < 160 * fill; n++) {
      const [x, z] = spot(), d = trackDist(x, z);
      if (d < W / 2 + 5 || d > 70 || !free(x, z, 0)) continue;
      for (let j = 0; j < 3; j++) { const mx = x + (rnd() - 0.5) * 1.6, mz = z + (rnd() - 0.5) * 1.6; list.push([mx, mz, 0.6 + rnd() * 0.7, groundY(mx, mz)]); }
    }
    const stem = add(new THREE.InstancedMesh(new THREE.CylinderGeometry(0.07, 0.11, 0.45, 12), mat(0xf4efe2), list.length));
    const cap = add(new THREE.InstancedMesh(new THREE.SphereGeometry(0.28, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), mat(0xc8231c, { roughness: 0.35 }), list.length));
    const dots = add(new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.045, 1), mat(0xffffff), list.length * 3));
    list.forEach(([x, z, sc, y], i) => {
      dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(sc);
      dummy.position.set(x, y + 0.22 * sc, z); dummy.updateMatrix(); stem.setMatrixAt(i, dummy.matrix);
      dummy.position.y = y + 0.42 * sc; dummy.scale.set(sc, sc * 0.8, sc); dummy.updateMatrix(); cap.setMatrixAt(i, dummy.matrix);
      for (let k = 0; k < 3; k++) {
        const a = k * 2.1 + i, r = 0.16 * sc;
        dummy.position.set(x + Math.cos(a) * r, y + (0.42 + 0.17) * sc, z + Math.sin(a) * r); dummy.scale.setScalar(sc); dummy.updateMatrix(); dots.setMatrixAt(i * 3 + k, dummy.matrix);
      }
    });
  }

  // road posts in summer (white with a black band), red snow poles in winter. They are knocked over (kind "pole"):
  // standing they are instances of one mesh per part; the one you hit leaves them (lift()) for a little mesh of its
  // own that falls, and a new race puts it back (lift(false)). parts: [geometry, material, height of its middle]
  const poleRow = (list, parts, r) => {
    const inst = parts.map(([g, m]) => add(new THREE.InstancedMesh(g, m, list.length)));
    const stand = (i, x, z, y, rot) => parts.forEach(([, , py], n) => {
      dummy.rotation.set(0, rot, 0); dummy.scale.setScalar(1); dummy.position.set(x, y + py, z); dummy.updateMatrix(); inst[n].setMatrixAt(i, dummy.matrix);
    });
    const gone = new THREE.Matrix4().makeScale(0, 0, 0);
    list.forEach(([x, z, y, rot = 0], i) => {
      stand(i, x, z, y, rot);
      const o = { x, z, r, kind: "pole" };
      o.lift = (on) => {
        if (on) {
          const g = add(new THREE.Group());
          parts.forEach(([pg, pm, py]) => { const p = new THREE.Mesh(pg, pm); p.position.y = py; p.castShadow = true; g.add(p); });
          g.position.set(x, y, z); g.rotation.y = rot;
          inst.forEach((m) => m.setMatrixAt(i, gone));
          movable(o, g);
        } else {
          if (o.mesh) { world.remove(o.mesh); o.mesh = null; }
          o.base = null; o.x = x; o.z = z;
          stand(i, x, z, y, rot);
        }
        inst.forEach((m) => (m.instanceMatrix.needsUpdate = true));
      };
      obstacles.push(o);
    });
    inst.forEach((m) => (m.castShadow = true));
  };
  {
    const list = [];
    for (let i = 0; i < M; i += sm(17)) for (const k of [-1, 1]) { const s = S[i], o = (W / 2 + 1.2) * k; if (!wet[i] && !shut[i] && !iceK[i] && !homes.some((h) => h.drive && h.r === k && Math.abs(i - h.i) * step < 4.5)) list.push([s.x + s.nx * o, s.z + s.nz * o, s.y]); }
    const h = T.winter ? 1.9 : 1, bandH = T.winter ? 0.25 : 0.22;
    poleRow(list, [[T.winter ? new THREE.CylinderGeometry(0.06, 0.06, h, 10) : beamBox(0.13, h, 0.11, 0.05), mat(T.winter ? 0xd8322b : 0xeeece6, { roughness: 0.6 }), h / 2],
      [T.winter ? new THREE.CylinderGeometry(0.068, 0.068, bandH, 10) : beamBox(0.145, bandH, 0.125, 0.05), mat(T.winter ? 0xffffff : 0x1d1d22, { roughness: 0.6 }), h - 0.2]], 0.14);
    // the letterboxes of the homes: a post with a green box, knocked over in the same way
    if (yards.boxes.length) poleRow(yards.boxes, [[new THREE.BoxGeometry(0.09, 1.1, 0.09), mat(0x7a6650), 0.55], [new THREE.BoxGeometry(0.32, 0.3, 0.42), mat(0x2f6b4a, { roughness: 0.5 }), 1.2], [new THREE.BoxGeometry(0.38, 0.04, 0.48), mat(T.winter ? 0xf4f7fb : 0x24503a), 1.37]], 0.14);
  }

  // the ice road over the frozen lake: the snow ploughed off it lies in a low bank on either side (kind "snowbank": it
  // swallows a car's speed, the way a rally car leans on it), with little spruces stuck in it to mark the way
  // (granruskor, knocked over like the snow poles)
  yield;
  if (iceK.some((v) => v)) {
    const runs = [];
    for (let i = 0; i < M; i++) if (iceK[i] && !iceK[i - 1]) { let n = 0; while (iceK[i + n]) n++; runs.push([i, i + n - 1]); }
    const bankC = new THREE.Color(0xf4f7fc), prof = [[W / 2 + 3, -0.1], [W / 2 + 3.9, 0.45], [W / 2 + 5, 0.75], [W / 2 + 6.4, 0.5], [W / 2 + 7.6, -0.3]];
    const twigs = [];
    // the road itself is the lake's ice, ploughed clear: blue-grey and polished where the wheels run, a dusting of
    // snow along its edges and in the middle, fading in and out over its first and last metres
    {
      const cols = [[-W / 2 - 3.6, 0xe9eff7], [-W / 2, 0xc3d6e6], [-3.2, 0x9bb9d0], [-2.2, 0x9bb9d0], [-0.6, 0xc8d9e8], [0.6, 0xc8d9e8],
        [2.2, 0x9bb9d0], [3.2, 0x9bb9d0], [W / 2, 0xc3d6e6], [W / 2 + 3.6, 0xe9eff7]].map(([d, c]) => [d, new THREE.Color(c)]);
      const pos = [], col = [], uv = [], idx = [], n = cols.length, c = new THREE.Color(), snowy = new THREE.Color(0xeef2f8), ramp = sm(14);
      let base = 0;
      for (const [a, b] of runs) {
        for (let i = a; i <= b; i++) {
          const s = S[i], k = Math.min(1, (i - a) / ramp, (b - i) / ramp), f = 0.93 + 0.07 * Math.sin(i * 0.37) * Math.sin(i * 0.11);
          cols.forEach(([d, cc]) => {
            const x = s.x + s.nx * d, z = s.z + s.nz * d;
            pos.push(x, s.y + 0.12, z); uv.push(x / 60, z / 60);
            c.copy(snowy).lerp(cc, k).multiplyScalar(f); col.push(c.r, c.g, c.b);
          });
          if (i > a) for (let m = 0; m < n - 1; m++) { const A = base + (i - a - 1) * n + m, B = A + n; idx.push(A, B, A + 1, A + 1, B, B + 1); }
        }
        base += (b - a + 1) * n;
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
      g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
      const road = add(new THREE.Mesh(g, mat(0xffffff, { map: iceTex(), vertexColors: true, roughness: 0.16, shine: true, side: THREE.DoubleSide })));
      road.name = "iceRoad"; road.receiveShadow = true;
    }
    for (const [a, b] of runs) for (const k of [-1, 1]) {
      const pos = [], col = [], idx = [], n = prof.length;
      for (let i = a; i <= b; i++) {
        const s = S[i], wob = 0.12 * Math.sin(i * 0.7 + k) + 0.1 * Math.sin(i * 0.23);
        prof.forEach(([d, y], m) => { pos.push(s.x + s.nx * d * k, s.y + y + (m > 0 && m < n - 1 ? wob : 0), s.z + s.nz * d * k); const f = 0.94 + 0.06 * Math.sin(i * 1.3 + m); col.push(bankC.r * f, bankC.g * f, bankC.b); });
        if (i > a) for (let m = 0; m < n - 1; m++) { const A = (i - a - 1) * n + m, B = A + n; idx.push(A, B, A + 1, A + 1, B, B + 1); }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
      g.setIndex(idx); g.computeVertexNormals();
      const bank = add(new THREE.Mesh(g, mat(0xffffff, { vertexColors: true, side: THREE.DoubleSide, tex: "snow", tm: 3, tn: 1.6, round: true })));
      bank.castShadow = bank.receiveShadow = true;
      for (let i = a; i < b; i += 2) {
        const s = S[i], o = (W / 2 + 4.9) * k, hz = step * 1.15;
        obstacles.push({ x: s.x + s.nx * o, z: s.z + s.nz * o, r: hz + 1.3, kind: "snowbank", hx: 1.2, hz, rot: Math.atan2(s.tx, s.tz) });
      }
      for (let i = a + sm(8); i < b; i += sm(22)) { const s = S[i], o = (W / 2 + 4) * k; twigs.push([s.x + s.nx * o, s.z + s.nz * o, s.y + 0.4, i * 1.7]); }
    }
    poleRow(twigs, [[new THREE.CylinderGeometry(0.04, 0.05, 1.7, 4), mat(0x5a4030), 0.85], [spruceGeo(-0.55, 0.75, 0.46, 5, 7, 12), leafMat("spruce", 0xffffff, { sway: 0 }), 1.05]], 0.3);
  }

  if (T.ridges) yield* placeRidges(sm, add); // (js/bothnia.js)

  // lupins along the verge and tufts of grass (summer); how many depends on the quality setting, so they draw from
  // rnd() and then put its seed back: everything placed after them (hay bales, spectators, …) stands in the same
  // place for every player, whatever their quality, and the obstacles are numbered the same for knocks shared in a room
  const seedBefore = seed;
  yield;
  if (!T.winter && Q().lupins) {
    const gy = (x, z) => (hilly ? groundY(x, z) : 0);
    const lup = [], grass = [], grassMax = Math.round(1500 * Q().grass * fill);
    const lupCols = T.alvar ? [0x9a3fb0, 0xb04aa8, 0xf0e070, 0x7d3aa6, 0xe8d860] : [0x8a5cc9, 0xc768b8, 0x6f63d6, 0xf2eef8, 0xe88fc6];
    for (let n = 0; n < 70 * fill; n++) {
      if (n % 30 === 0) yield;
      const i = Math.floor(rnd() * M), k = rnd() < 0.5 ? -1 : 1, col = lupCols[Math.floor(rnd() * lupCols.length)];
      for (let j = 0; j < 14; j++) {
        const si = S[(i + Math.floor(rnd() * 8)) % M], o = (W / 2 + 4 + rnd() * 5) * k;
        const x = si.x + si.nx * o + (rnd() - 0.5), z = si.z + si.nz * o + (rnd() - 0.5);
        if (free(x, z, 0) && !T.autumn && !cityK[i] && !(snowy && gy(x, z) > T.treeline)) lup.push([x, z, col, (0.7 + rnd() * 0.6) * (T.alvar ? 0.5 : 1), gy(x, z)]); // (on the alvar small orchids and cowslips)
      }
    }
    for (let n = 0; n < 2600 * fill && grass.length < grassMax; n++) {
      if (n % 400 === 0) yield;
      const [x, z] = spot(), d = trackDist(x, z);
      if (d > W / 2 + 3.6 && d < 90 && free(x, z, 0) && !cityK[ni] && !(snowy && oldSnow(x, z, groundY(x, z) - T.treeline) > 0.2)) grass.push([x, z, 0.6 + rnd() * 0.8, groundY(x, z)]);
    }
    const spike = add(new THREE.InstancedMesh(crossGeo(0.36, 1.05, 2), leafMat("lupin", 0xffffff, { sway: 0.25, near: 150 }), lup.length));
    const leaf = add(new THREE.InstancedMesh(crossGeo(1.05, 0.55, 3), leafMat("hands", 0xffffff, { sway: 0.15, near: 150 }), lup.length));
    const cc = new THREE.Color();
    lup.forEach(([x, z, col, sc, y], i) => {
      dummy.rotation.set(0, rnd() * 6, 0); dummy.scale.setScalar(sc);
      dummy.position.set(x, y + 0.38 * sc, z); dummy.updateMatrix(); spike.setMatrixAt(i, dummy.matrix); spike.setColorAt(i, cc.setHex(col));
      dummy.position.y = y - 0.03; dummy.updateMatrix(); leaf.setMatrixAt(i, dummy.matrix);
    });
    yield 0.88;
    yield* plantGrass(grass, add, yard ? (x, z, pad) => yard.out(x, z) > 2 && free(x, z, pad) && !(T.city && pavedAt(x, z)) : T.alvar ? (x, z, pad) => alvarK(x, z) < 0.45 && free(x, z, pad) : T.city ? (x, z, pad) => free(x, z, pad) && !pavedAt(x, z) : snowy ? (x, z, pad) => free(x, z, pad) && oldSnow(x, z, groundY(x, z) - T.treeline) < 0.2 : free, hilly);
  }
  seed = seedBefore;

  // white-wrapped hay bales in the meadows (summer)
  yield;
  if (!T.winter && !snowy) {
    const bm = mat(0xf0f0ec, { roughness: 0.32, tex: "snow", tm: 1.2, tn: 1.4, shine: true });
    const bg = new THREE.CylinderGeometry(0.75, 0.75, 1.2, 32);
    for (let n = 0, c = 0; n < 200 && c < 7; n++) {
      const x = (rnd() - 0.5) * 600, z = (rnd() - 0.5) * 480, d = trackDist(x, z);
      if (d < W / 2 + 14 || d > 45 || !free(x, z, 4) || cityK[ni]) continue;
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

  // spectators behind a tape at the start (both sides) and on the outside of the three sharpest corners (on land, apart)
  {
    const people = [];
    // Every crowd stands in a pen nobody can drive into: a row of small square straw bales along the road (kind
    // "straw": it swallows a car's speed), a row of bales across at both ends and a wooden rail fence at the back
    // (kind "rail"), with the red and white tape on little posts just behind the front row. Where the river comes
    // near, that piece of the pen and the people at it are left out (the water is the barrier there).
    const tape = [], bales = [], rails = [], PEN0 = W / 2 + 4.6, PEN1 = W / 2 + 11.2;
    const dry = (x, z) => !river || riverAt(x, z) > river.w + 5;
    const row = (ax, az, bx, bz, kind, list) => { // a straight piece from a to b: drawn, and one box to bump into
      const L = Math.hypot(bx - ax, bz - az), h = Math.atan2(bx - ax, bz - az), x = (ax + bx) / 2, z = (az + bz) / 2;
      if (!dry(x, z) || L < 0.1) return false;
      list.push([x, z, h, L, hilly ? groundY(x, z) : 0]);
      obstacles.push(kind === "straw" ? { x, z, r: L / 2 + 0.6, kind, hx: 0.35, hz: L / 2 + 0.15, rot: h } : { x, z, r: L / 2 + 0.4, kind, hx: 0.15, hz: L / 2 + 0.1, rot: h });
      return true;
    };
    const at2 = (i, o) => { const s = S[(i + M) % M]; return [s.x + s.nx * o, s.z + s.nz * o]; };
    for (const [at, side] of spots) {
      for (const k of [-1, 1]) {
        if (side && k !== side) continue;
        // the ends of the pen, one sample beyond the first and last spectator
        for (const e of [at - 1, at + span]) row(...at2(e, PEN0 * k), ...at2(e, PEN1 * k), "straw", bales);
        for (let j = -1; j < span; j += 1) {
          const i = at + j, front = row(...at2(i, PEN0 * k), ...at2(i + 1, PEN0 * k), "straw", bales);
          row(...at2(i, PEN1 * k), ...at2(i + 1, PEN1 * k), "rail", rails);
          const s = S[(i + M) % M], o1 = (PEN0 + 0.7) * k, tx1 = s.x + s.nx * o1, tz1 = s.z + s.nz * o1;
          if (j < 0) continue;
          if (dry(tx1, tz1)) tape.push([tx1, tz1, Math.atan2(s.tx, s.tz), hilly ? groundY(tx1, tz1) : 0]);
          if (rnd() < 0.5) continue;
          const o = (W / 2 + 6 + rnd() * 2.5) * k, x = s.x + s.nx * o + (rnd() - 0.5), z = s.z + s.nz * o + (rnd() - 0.5);
          if (!front || !free(x, z, 0)) continue;
          people.push({ x, z, face: Math.atan2(-s.nx * k, -s.nz * k), flag: rnd() < 0.18, h: 0.9 + rnd() * 0.2, y: hilly ? groundY(x, z) : 0 });
          obstacles.push({ x, z, r: 0.4, kind: "person" });
        }
      }
    }
    // the dancers round the midsummer pole, in a pen of their own (placeParty()); the farmers, and the people on the Christmas market
    // and the ice rink (life.folk), behind fences of their own
    for (const p of [...(party || []), ...life.folk]) { people.push(p); obstacles.push(p.o = { x: p.x, z: p.z, r: 0.4, kind: "person" }); }
    placeOnlookers(people, T.stage ? [sm(3), T.fin - sm(32)] : [M - sm(35)], span, at2, (x, z) => dry(x, z) && free(x, z, 0) && waterAt(x, z) == null); // busier at the start and the finish (js/rallyday.js)
    // the straw bales: small square ones, end to end along each piece, a little uneven
    {
      const n = bales.reduce((c, b) => c + Math.max(1, Math.round(b[3] / 1.05)), 0);
      const bm = add(new THREE.InstancedMesh(baleGeo(0.5, 0.42, 1.05), baleMat(), n));
      let c = 0;
      bales.forEach(([x, z, h, L, y], q) => {
        const m = Math.max(1, Math.round(L / 1.05)), fx = Math.sin(h), fz = Math.cos(h);
        for (let j = 0; j < m; j++) {
          const f = (j + 0.5) / m - 0.5, bx = x + fx * f * L, bz = z + fz * f * L;
          dummy.position.set(bx, (hilly ? groundY(bx, bz) : y) + 0.21, bz); dummy.rotation.set(0, h + ((q + j) % 3 - 1) * 0.04, 0);
          dummy.scale.set(1, 1, L / m / 1.05); dummy.updateMatrix(); bm.setMatrixAt(c, dummy.matrix); baleTint(bm, c++);
        }
      });
      bm.castShadow = bm.receiveShadow = true;
      // the rail fence at the back: posts and two rails
      const rm = add(new THREE.InstancedMesh(new THREE.BoxGeometry(0.08, 0.1, 1), mat(0x8a7a66, { tex: "wood", along: true }), rails.length * 2));
      const pm = add(new THREE.InstancedMesh(new THREE.BoxGeometry(0.12, 1.2, 0.12), mat(0x6e5b4b, { tex: "wood" }), rails.length));
      rails.forEach(([x, z, h, L, y], q) => {
        for (const [k, up] of [[0, 0.55], [1, 1.0]]) { dummy.position.set(x, y + up, z); dummy.rotation.set(0, h, 0); dummy.scale.set(1, 1, L + 0.1); dummy.updateMatrix(); rm.setMatrixAt(q * 2 + k, dummy.matrix); }
        dummy.position.set(x - Math.sin(h) * L / 2, y + 0.6, z - Math.cos(h) * L / 2); dummy.scale.set(1, 1, 1); dummy.updateMatrix(); pm.setMatrixAt(q, dummy.matrix);
      });
    }
    // the night stage in the winter forest (js/winter.js): snowbanks along the road, but not where a crowd stands, a fire behind
    // every crowd, and torches along the ice road
    if (T.banks) {
      const open = Uint8Array.from(S, (_, i) => wet[i] || shut[i] || iceK[i] || cityK[i] ? 1 : 0);
      for (const [at] of spots) for (let j = -4; j <= span + 4; j++) if (S[at + j]) open[at + j] = 1;
      for (const h of homes) if (h.drive) for (let j = -sm(6); j <= sm(6); j++) open[(h.i + j + M) % M] = 1; // the drives
      yield* placeBanks(open, step, add);
    }
    if (T.fires) placeFires(spots.flatMap(([at, side]) => (side ? [[at, side]] : [[at, 1], [at, -1]])), PEN1 + 4, span, add);
    if (T.torches) placeTorches(T.torches, step, add);
    const flags = people.filter((p) => p.flag);
    people.forEach((p, i) => { p.wave = i % 3 !== 0; p.ph = (i * 2.399) % 6.283; if (p.go) moveFolk(p, 0); });
    life.people = { list: people, grp: null };
    drawCrowd(life.people); posePeople(0, 1e9, 1e9);
    crowdDogs(people, add); // some have their dog with them (js/animals.js)
    flags.forEach((p) => {
      const g = new THREE.Group();
      const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.4, 4), mat(0x8a7058)); stick.position.set(0.46, 1.9 * p.h, 0); g.add(stick);
      addFlag(g, 0.46, 1.9 * p.h + 0.68, 0, 0.8, 0.5, p.face);
      g.position.set(p.x, p.y, p.z); g.rotation.y = p.face; add(g); p.g = g;
    });
    // red and white tape on little posts
    const tp = add(new THREE.InstancedMesh(new THREE.BoxGeometry(0.05, 0.08, 1.9), mat(0xffffff), tape.length));
    const tpost = add(new THREE.InstancedMesh(new THREE.CylinderGeometry(0.04, 0.04, 1, 4), mat(0x8a7058), Math.ceil(tape.length / 3)));
    tape.forEach(([x, z, h, y], i) => {
      dummy.rotation.set(0, h, 0); dummy.scale.setScalar(1); dummy.position.set(x, y + 0.85, z); dummy.updateMatrix();
      tp.setMatrixAt(i, dummy.matrix); tp.setColorAt(i, cc2.setHex(i % 2 ? 0xffffff : 0xd8322b));
      if (i % 3 === 0) { dummy.position.y = y + 0.5; dummy.updateMatrix(); tpost.setMatrixAt(i / 3, dummy.matrix); }
    });
  }

  // a warning sign before every jump, on the right: a red-rimmed yellow triangle with a crest on it
  yield;
  if (T.jumps) {
    const face = signMat(crestSign(), { transparent: true, alphaTest: 0.5, side: THREE.DoubleSide });
    for (const u of T.jumps) {
      const i = Math.round(u * M) - sm(110), s = S[(i + M) % M], o = -(W / 2 + 2.2), x = s.x + s.nx * o, z = s.z + s.nz * o, y = groundY(x, z);
      const g = new THREE.Group();
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.6, 6), mat(0x9aa0a6)); post.position.y = 1.3; g.add(post);
      const p = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.3), face); p.position.set(0, 2.45, 0.06); g.add(p);
      g.traverse((m) => (m.castShadow = true));
      g.position.set(x, y, z); g.rotation.y = Math.atan2(-s.tx, -s.tz); add(g); // its face to the cars coming
      obstacles.push({ x, z, r: 0.1, kind: "post" });
    }
  }

  // a jetty with a rowing boat in summer, an ice-fishing hut in winter
  lakes.forEach((l) => {
    if (inPit(l.x, l.z)) return; // the mine's pools
    const a = rnd() * 6, dx = Math.cos(a), dz = Math.sin(a), g = new THREE.Group();
    if (!T.winter) {
      const wood = mat(0x8a7a68, { tex: "wood", along: true });
      const deck = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.15, 9), wood); deck.position.set(0, 0.45, 0); g.add(deck);
      for (const zz of [-4, -1.5, 1, 3.5]) for (const xx of [-0.8, 0.8]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 1, 5), wood); p.position.set(xx, 0.1, zz); g.add(p); }
      const hull = new THREE.Mesh(taperBox(1.3, 0.5, 3.6, -0.25, -0.15, 1.1), mat(0xb3261e)); hull.position.set(1.9, 0.3, 2.2); hull.rotation.y = 0.15; g.add(hull);
      const seat = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.08, 0.35), mat(0xf4f1ea)); seat.position.set(1.9, 0.5, 2.2); seat.rotation.y = 0.15; g.add(seat);
      g.position.set(l.x + dx * (l.r - 3.5), l.y, l.z + dz * (l.r - 3.5)); g.rotation.y = Math.atan2(dx, dz);
    } else {
      const hut = new THREE.Mesh(new THREE.BoxGeometry(2, 1.9, 2.4), mat(0xb3261e, { tex: "boards" })); hut.position.y = 0.95; g.add(hut);
      const roof = new THREE.Mesh(roundBox(2.3, 0.26, 2.7, 0.12), mat(0xf4f7fb, { tex: "snow", tm: 3 })); roof.position.y = 2; g.add(roof);
      const door = new THREE.Mesh(new THREE.BoxGeometry(0.7, 1.3, 0.05), mat(0xf4f1ea)); door.position.set(0, 0.75, 1.22); g.add(door);
      const hole = new THREE.Mesh(new THREE.CircleGeometry(0.45, 12), mat(0x1d3a52)); hole.rotation.x = -Math.PI / 2; hole.position.set(1.8, 0.1, 1.4); g.add(hole);
      const px = l.x + dx * l.r * 0.45, pz = l.z + dz * l.r * 0.45;
      g.position.set(px, l.y, pz); g.rotation.y = a;
      obstacles.push({ x: px, z: pz, r: 1.6, kind: "house", hx: 1.05, hz: 1.25, rot: a }); // the ice-fishing hut
    }
    g.traverse((o) => { o.castShadow = true; o.receiveShadow = true; });
    add(g);
  });

  // on the frozen big lake: pines on its islands, and the ice fishers' camps: a hut, a fisher on a box by the hole
  // with a short rod, and a kick-sled (spark) to come out on
  yield;
  if (open) placeIsles(lakeIsles, add);
  else if (lakeK) {
    const tr = [];
    for (const is of lakeIsles) for (let j = 0; j < 9; j++) {
      const a = rnd() * 6.28, r = rnd() * is.r * 0.6, x = is.x + Math.cos(a) * r, z = is.z + Math.sin(a) * r;
      if (!iceAt(x, z)) { tr.push([x, z, groundY(x, z), 0.7 + rnd() * 0.5]); obstacles.push({ x, z, r: 0.45, kind: "tree" }); }
    }
    const tt = add(new THREE.InstancedMesh(new THREE.CylinderGeometry(0.22, 0.34, 3, 9), mat(0x6b4a3a, { tex: "bark" }), tr.length));
    const tl = add(new THREE.InstancedMesh(branchesGeo(-3.2, 4.1, 2, 9, 9, 31), leafMat("spruce", 0xffffff, { arg: "snow", sway: 0.02 }), tr.length));
    tr.forEach(([x, z, y, k], i) => {
      dummy.rotation.set(0, i, 0); dummy.scale.setScalar(k);
      dummy.position.set(x, y + 1.5 * k, z); dummy.updateMatrix(); tt.setMatrixAt(i, dummy.matrix);
      dummy.position.y = y + 4.8 * k; dummy.updateMatrix(); tl.setMatrixAt(i, dummy.matrix);
    });
    [tt, tl].forEach((m) => (m.castShadow = true)); tl.customDepthMaterial = leafShadow("spruce", "snow");
    const wood = mat(0x7a6048), coat = [0x1f4f8a, 0xb3261e, 0x2f5a3a, 0x5a3a7a];
    for (let n = 0, c = 0; n < 200 && c < 5; n++) {
      const s = S[Math.floor(rnd() * M)], o = (40 + rnd() * 110) * (rnd() < 0.5 ? -1 : 1), x = s.x + s.nx * o, z = s.z + s.nz * o;
      if (!iceAt(x, z) || lakeK(x, z) < 0.98 || roadDist(x, z) < 30 || !keep.every((q) => (q.x - x) ** 2 + (q.z - z) ** 2 > (q.r + 12) ** 2)) continue;
      const g = new THREE.Group(), a = rnd() * 6.28;
      const hut = new THREE.Mesh(new THREE.BoxGeometry(2, 1.9, 2.4), mat(c % 2 ? 0x1f4f8a : 0xb3261e, { tex: "boards" })); hut.position.y = 0.95; g.add(hut);
      const roof = new THREE.Mesh(roundBox(2.3, 0.26, 2.7, 0.12), mat(0xf4f7fb, { tex: "snow", tm: 3 })); roof.position.y = 2; g.add(roof);
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.8, 5), mat(0x333333)); pipe.position.set(0.6, 2.4, -0.6); g.add(pipe);
      // the fisher on a box, bent over the hole, a rod in the hand
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.45, 0.4), mat(0x3a5f8a)); box.position.set(2.6, 0.22, 0.6); g.add(box);
      const body = new THREE.Mesh(PEOPLE.torso(), mat(coat[c % 4], { tex: "fur" })); body.name = "iceFisher"; body.position.set(2.6, 0.85, 0.75); body.rotation.x = 0.35; g.add(body);
      const head = new THREE.Mesh(PEOPLE.head(), mat(0xe0ac87, { vertexColors: true })); head.position.set(2.6, 1.32, 0.95); g.add(head);
      const hat = new THREE.Mesh(PEOPLE.hat(), mat(0xd8322b, { tex: "fur" })); hat.position.set(2.6, 1.52, 0.95); g.add(hat);
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.7, 4), mat(0x222222)); rod.position.set(2.6, 0.75, 1.35); rod.rotation.x = 1.1; g.add(rod);
      const hole = new THREE.Mesh(new THREE.CircleGeometry(0.22, 10), mat(0x14283a)); hole.rotation.x = -Math.PI / 2; hole.position.set(2.6, 0.03, 1.75); g.add(hole);
      // a low wall of snow against the wind, right round the fisher, which also keeps the cars out
      const wall = new THREE.Mesh(new THREE.TorusGeometry(1.2, 0.34, 7, 26), mat(0xf4f7fb, { tex: "snow", tm: 3 })); wall.rotation.x = -Math.PI / 2; wall.scale.z = 1.5; wall.position.set(2.75, 0.12, 1.1); g.add(wall);
      snowWalls.push({ x: x + 2.75 * Math.cos(a) + 1.1 * Math.sin(a), z: z - 2.75 * Math.sin(a) + 1.1 * Math.cos(a), r: 1.5, kind: "snowbank" });
      // the kick-sled: a chair on two long runners
      const sled = new THREE.Group(); sled.position.set(-2.2, 0, 1.2); sled.rotation.y = 0.4; g.add(sled);
      for (const k of [-0.25, 0.25]) { const run = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 2.6), mat(0x9aa0a6)); run.position.set(k, 0.04, 0); sled.add(run); const st2 = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.1, 0.05), wood); st2.position.set(k, 0.55, -0.5); st2.rotation.x = -0.2; sled.add(st2); }
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.06, 0.45), wood); seat.position.set(0, 0.55, 0.2); sled.add(seat);
      const back = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.4, 0.05), wood); back.position.set(0, 0.8, -0.05); sled.add(back);
      g.traverse((m) => { m.castShadow = true; m.receiveShadow = true; });
      g.position.set(x, iceY, z); g.rotation.y = a; add(g);
      obstacles.push({ x, z, r: 1.6, kind: "house", hx: 1.05, hz: 1.25, rot: a });
      keep.push({ x, z, r: 8 }); c++;
    }
  }

  if (T.mist) placeMist(river, open ? { iceY, lakeK, openK } : null, add);

  // raukar: limestone sea stacks along the coast, most standing in the shallow water, a few on the shore; worn
  // pillars of stacked blocks, some wider at the top (they draw from rnd() only on a level that has them)
  yield;
  if (T.sea && T.raukar) {
    const parts = [];
    for (let z = -bz - 260; z < bz + 260; z += 10 + rnd() * 30) {
      const x = coastX(z) + E * (12 - rnd() * 70), base = Math.max(groundY(x, z), seaY) - 1, hgt = 6 + rnd() * 9, wd = 2 + rnd() * 2.2;
      const k = 3 + Math.floor(rnd() * 3), cap = rnd() < 0.45;
      for (let j = 0; j < k; j++) {
        const f = j / (k - 1), w = wd * (cap && j === k - 1 ? 1.35 : 1 - f * 0.35 + (rnd() - 0.5) * 0.25);
        parts.push([x + (rnd() - 0.5) * 0.6, base + f * hgt + 1, z + (rnd() - 0.5) * 0.6, w, hgt / k * 1.3, rnd() * 6]);
      }
      if (offshore(x, z) < 0) obstacles.push({ x, z, r: wd, kind: "rock" });
    }
    const rk = add(new THREE.InstancedMesh(boulderGeo(5, 9, 0.5), mat(0xcfc7b4, { tex: "rock", tm: 4, tn: 1.6, round: true }), parts.length));
    parts.forEach(([x, y, z, w, h, r], i) => { dummy.position.set(x, y, z); dummy.rotation.set(0, r, 0); dummy.scale.set(w, h, w * 0.85); dummy.updateMatrix(); rk.setMatrixAt(i, dummy.matrix); });
    rk.castShadow = true; rk.receiveShadow = true;
  }

  // old wooden post mills (mills): the whole house turns on its post into the wind, and the sails turn with it
  // (stepLife(); faster in a stronger wind)
  yield;
  if (T.mills) {
    const a = (T.wind || [0, 0])[0] * Math.PI / 180, yaw = Math.atan2(-Math.sin(a), Math.cos(a)); // facing where the wind comes from
    // mills: true puts four round the level; a list [[lap fraction, side, how many], …] rows of them along the road
    const rows = T.mills === true ? [0.14, 0.36, 0.62, 0.86].map((u, n) => [Math.round(u * M), n % 2 ? -1 : 1])
      : T.mills.flatMap(([u, side, many]) => Array.from({ length: many }, (_, k) => [Math.round(u * M) + sm(24) * k, side]));
    rows.forEach(([at, side], n) => {
      const s = S[at];
      for (const off of [W / 2 + 24, W / 2 + 34, W / 2 + 46]) {
        const x = s.x + s.nx * off * side, z = s.z + s.nz * off * side;
        if (!clear(x, z, 6) || waterAt(x, z) != null) continue;
        const g = new THREE.Group(), wood = mat(0x6e5d4a, { tex: "boards" }), dark = mat(0x4a3d31, { tex: "wood" }), y = groundY(x, z);
        const box = (w, h, l, px, py, pz, m, to = g) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, l), m); o.position.set(px, py, pz); to.add(o); return o; };
        // the trestle with its post, the house on top with a gabled roof, the tail pole down to the ground behind
        [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([p, q]) => { const l = box(0.25, 2.6, 0.25, p * 0.9, 1.1, q * 0.9, dark); l.rotation.set(q * 0.32, 0, -p * 0.32); });
        box(0.5, 3.4, 0.5, 0, 1.7, 0, dark);
        box(3.2, 4.2, 3.8, 0, 5.4, 0, wood);
        const sh = new THREE.Shape(); sh.moveTo(-1.8, 0); sh.lineTo(1.8, 0); sh.lineTo(0, 1.6); sh.lineTo(-1.8, 0);
        const rg = new THREE.ExtrudeGeometry(sh, { depth: 4.2, bevelEnabled: false }); rg.translate(0, 0, -2.1);
        const roof = new THREE.Mesh(rg, dark); roof.position.y = 7.5; g.add(roof);
        const tail = box(0.22, 0.22, 7.5, 0, 3.4, -4.6, dark); tail.rotation.x = -0.62;
        box(0.9, 1.6, 0.08, 0, 4.4, -1.92, dark); // the door at the back
        // the sails: four arms with a lattice, on the shaft at the front
        const sails = new THREE.Group(), cloth = mat(0xe9e2d2); sails.position.set(0, 6.6, 2.3); g.add(sails);
        box(0.35, 0.35, 0.9, 0, 0, -0.3, dark, sails);
        for (let k = 0; k < 4; k++) {
          const arm = new THREE.Group(); arm.rotation.z = k * Math.PI / 2; sails.add(arm);
          box(0.2, 7.2, 0.14, 0, 3.7, 0, wood, arm);
          box(1.3, 5.6, 0.05, 0.75, 4.3, 0.02, cloth, arm);
        }
        if (T.mills !== true) { g.remove(sails); fuse(g); fuse(sails); g.add(sails); } // many mills: each in a few pieces
        sails.rotation.z = n * 0.7;
        g.traverse((o) => { o.castShadow = true; });
        g.position.set(x, y, z); g.rotation.y = yaw; add(g);
        life.mills.push(sails);
        obstacles.push({ x, z, r: 1.6, kind: "house", hx: 1.3, hz: 1.3, rot: yaw }); // the trestle
        keep.push({ x, z, r: 8 });
        break;
      }
    });
  }

  if (T.sea && T.skerries) placeSkerries(coastX, seaY, fill, bz, add);
  if (T.sami) placeSamiCamp(free, keep, add);
  if (T.sea && T.boathouses) { placeBoathouses(coastX, seaY, free, keep, bz, add); placeFishing(add); } // with nets and pots beside them
  if (T.sound || T.isle) placeSails(offshore, seaY, bx, bz, add);
  if (T.sheep) yield* placeSheep(clear, keep);
  if (T.alvar) yield* placeAlvar((x, z, i) => !inGrove(i) && free(x, z, 0.5), add);
  if (wide) yield* placeAlvar((x, z, i) => offshore(x, z) > -150 && offshore(x, z) < -8 && E * (S[i].x - x) > 0 && free(x, z, 0.5), add, 0xa08c89, 1500, 420);
  if (T.stacks) yield* placeAlvar((x, z, i) => T.stacks.some(([a, b]) => i > a * M && i < b * M) && offshore(x, z) < -12 && keep.every((k) => (k.x - x) ** 2 + (k.z - z) ** 2 > k.r ** 2), add, 0x9a9484, 1300, 90);
  if (T.sea && T.lighthouse && T.lighthouse !== "tall") placeLighthouse(coastX, seaY, keep, add);
  if (T.fogs) placeFog(add);
  if (crop) yield* placeFields(crop, keep, add); // last: round everything that stands

  if (!side) worldWeather();
  buildBirdsAndClouds(add);
  yield 0.95;
  obstacles.push(...snowWalls); // after all others, so theirs keep the numbers they had (a knock is shared by number)
  if (T.swans || T.seals) yield* placeSwimmers(add);
  if (T.wild) yield* placeWild({ sm, wet, corr: shut, dam, free });
  const bare = (i, k) => wet[i] || shut[i] || iceK[i] || tunnelK[i] || cityK[i] || crowdAt(i, k) || (T.stage && i < sm(60)) || // the boards and rails of sharp bends (js/bends.js)
    (T.crossAt || []).some((c) => Math.abs(c - i) < sm(9)) || (T.jumps || []).some((u) => Math.abs(u * M - i) < sm(25)) ||
    homes.some((h) => h.drive && h.r === k && Math.abs(i - h.i) < sm(7)) || life.farms.some((f) => Math.hypot(S[i].x - S[f.i].x, S[i].z - S[f.i].z) < 14);
  yield* placeBends({ poleRow, skip: bare }, add);
  yield* placeRoadside(bare, movable, add); // kilometre posts, direction signs and bus shelters (js/roadside.js)
  if (FAIRWAY) { FAIRWAY.set = true; stepChannel(chanTime(), 1e9, 1e9); } // from here on only what the ship has cut is water
  if (aoLook) yield* groundAO(aoLook, bx + EDGE_BACK + 16, bz + EDGE_BACK + 16, trees);
  thinWorld(); // last: sight.js takes over the instances
  worldOk = true;
  dropUnused(); // the pictures the last world shared with this one stay on the graphics card
}

// Bake soft skylight occlusion into one bounded texture, without drawing a second scene or changing the obstacles.
function* groundAO(look, bx, bz, trees) {
  const w = Math.min(1024, Math.ceil(2 * bx / 2.4)), h = Math.min(1024, Math.ceil(2 * bz / 2.4));
  const dx = 2 * bx / w, dz = 2 * bz / h, px = new Uint8Array(w * h * 4);
  const stamp = (x, z, hx, hz, angle, reach, opacity) => {
    const r = Math.hypot(hx, hz) + reach, c = Math.cos(angle), s = Math.sin(angle), rr = reach * reach;
    for (let j = Math.max(0, Math.floor((z + bz - r) / dz)); j < Math.min(h, (z + bz + r) / dz); j++)
      for (let i = Math.max(0, Math.floor((x + bx - r) / dx)); i < Math.min(w, (x + bx + r) / dx); i++) {
        const a = (i + 0.5) * dx - bx - x, b = (j + 0.5) * dz - bz - z;
        const d2 = Math.max(0, Math.abs(a * c - b * s) - hx) ** 2 + Math.max(0, Math.abs(a * s + b * c) - hz) ** 2;
        const off = opacity * Math.max(0, 1 - d2 / rr) ** 2, p = (j * w + i) * 4;
        px[p] = Math.min(130, Math.round(px[p] + off * (255 - px[p])));
      }
  };
  for (let i = 0; i < trees.length; i++) {
    const { x, z, s, kind } = trees[i];
    stamp(x, z, 0, 0, 0, Math.max(2.8, 4.1 * s), kind === "birch" && T.winter ? 0.12 : 0.3);
    if (i % 256 === 255) yield;
  }
  for (const o of obstacles) if (o.kind === "house" && o.hx && o.hz) stamp(o.x, o.z, o.hx, o.hz, o.rot || 0, 3.2, 0.42);
  const tex = new THREE.DataTexture(px, w, h);
  tex.magFilter = tex.minFilter = THREE.LinearFilter; tex.needsUpdate = true;
  world.userData.groundAO = look.uGroundAO.value = tex;
  look.uGroundBounds.value.set(-bx, -bz, 1 / (2 * bx), 1 / (2 * bz));
}

// What stands along the edge of the world (edgeAt() = 0, see buildWorld()): the line is found on a grid, walked in steps
// of some 5 m, and gets a rock face with boulders at its foot where edgeRock() is high, a game fence of wire on wooden
// posts where it is low, forest behind both and now and then a red cottage behind the fence. Nothing here is an
// obstacle (the line itself stops the car) and nothing uses rnd(), so every player's world stays the same.
function* placeEdge(trees, bx, bz, back, landCol, beach, add) {
  const G = 12, x0 = -bx - 260, z0 = -bz - 260, nx = Math.ceil(-2 * x0 / G) + 1, nz = Math.ceil(-2 * z0 / G) + 1, F = new Float32Array(nx * nz);
  for (let j = 0; j < nz; j++) { yield; for (let i = 0; i < nx; i++) F[j * nx + i] = edgeAt(x0 + i * G, z0 + j * G); }
  // where the line crosses each cell; a crossing is named by the grid edge it lies on, so the pieces join up
  const at = new Map(), next = new Map(), cross = (a, b) => {
    const key = a * 2 + (b - a === 1 ? 0 : 1), k = F[a] / (F[a] - F[b]);
    if (!at.has(key)) at.set(key, [x0 + (a % nx + (b - a === 1 ? k : 0)) * G, z0 + (Math.floor(a / nx) + (b - a === 1 ? 0 : k)) * G]);
    return key;
  };
  const join = (p, q) => { for (const [u, v] of [[p, q], [q, p]]) { if (!next.has(u)) next.set(u, []); next.get(u).push(v); } };
  for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1, hit = [];
    for (const [p, q] of [[a, b], [b, d], [c, d], [a, c]]) if (F[p] > 0 !== F[q] > 0) hit.push(cross(p, q));
    for (let k = 0; k + 1 < hit.length; k += 2) join(hit[k], hit[k + 1]);
  }
  // a line that runs off the grid (out over a frozen sea along its channel) is open: it is walked from one of its ends and
  // never closed, or a rock face would run straight back across the world from its last point to its first
  const lines = [], seen = new Set(), ends = [...at.keys()].filter((k) => (next.get(k) || []).length < 2);
  for (const start of [...ends, ...at.keys()]) {
    if (seen.has(start)) continue;
    const line = []; let k = start;
    while (k !== undefined) { seen.add(k); line.push(at.get(k)); k = (next.get(k) || []).find((q) => !seen.has(q)); }
    const open = ends.includes(start);
    if (line.length > 3) { line.open = open; lines.push(open ? line : line.concat([line[0]])); }
  }
  const own = ownRnd(T.seed + 77), quality = SETTINGS.quality;
  const face = new THREE.Color(T.stonewall ? 0xcfc7b4 : T.skerries ? 0xa08c89 : 0x7d776e), top = T.winter ? new THREE.Color(0xf4f7fc) : landCol.clone(), c = new THREE.Color();
  const rockM = mat(0xffffff, { vertexColors: true, side: THREE.DoubleSide, tex: "rock", tm: 7, tn: 1.6, round: true });
  const stones = [], panels = [], homes = [];
  const plant = (x, z, s) => {
    const y = groundY(x, z);
    if (beach(x, z) || waterAt(x, z) != null || edgeAt(x, z) < 3 || (T.treeline && y > T.treeline - 6) || homes.some((h) => Math.hypot(h[0] - x, h[1] - z) < 11)) return;
    const kind = T.beech ? (own() < 0.8 ? "beech" : "birch") : own() < Math.max(0.5, T.pines || 0.7) ? (own() < 0.35 && !T.winter ? "pine" : "spruce") : "birch";
    trees.push({ x, z, y: y - 0.4, kind, s, r: own() * 6, edge: true });
  };
  yield;
  for (const line of lines) {
    // even steps along the line, each point put exactly on it, with n the way out of the world
    const pts = [];
    let len = 0; for (let i = 1; i < line.length; i++) len += Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]);
    const n = Math.max(8, Math.round(len / 5)), step = len / n, closed = !line.open;
    let i = 1, done = 0;
    for (let k = 0; k < (closed ? n : n + 1); k++) {
      if (k % 30 === 0) yield;
      let l; while ((l = Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1])) + done < k * step && i < line.length - 1) { done += l; i++; }
      const u = l ? Math.min(1, (k * step - done) / l) : 0;
      let x = line[i - 1][0] + (line[i][0] - line[i - 1][0]) * u, z = line[i - 1][1] + (line[i][1] - line[i - 1][1]) * u, g = null;
      for (let q = 0; q < 2; q++) { g = edgeWay(x, z); const f = Math.max(-6, Math.min(6, edgeAt(x, z))); x -= g[0] * f; z -= g[1] * f; }
      pts.push({ x, z, nx: g[0], nz: g[1], h: edgeRock(x, z), y: groundY(x - g[0] * 0.5, z - g[1] * 0.5), wet: waterAt(x, z) != null });
    }
    // now and then a cottage behind the fence
    const N = pts.length; // n points round a closed line, n + 1 along an open one
    for (let k = 20, last = -99; k < n; k++) {
      const p = pts[k];
      if (k - last < 60 || p.wet || pts[k - 4].h + pts[closed ? (k + 4) % n : Math.min(k + 4, N - 1)].h + p.h > 0.5) continue;
      const x = p.x + p.nx * 15, z = p.z + p.nz * 15;
      if (edgeAt(x, z) < 9 || waterAt(x, z) != null || (T.harbour && beach(x, z))) continue;
      if (T.country) continue;
      house(x, z, Math.atan2(-p.nx, -p.nz), k, groundY(x, z)); homes.push([x, z]); last = k; yield; // (a house at a time)
    }
    for (let a = 0; a < n; a += 24) {
      yield;
      const pos = [], col = [], idx = [];
      for (let k = a; k <= Math.min(n, a + 24); k++) {
        const p = pts[k % N], r = ownRnd(T.seed * 1000 + (k % n) * 7 + n), crag = p.h * (0.86 + 0.16 * Math.sin((k % n) * 0.9) + 0.22 * r());
        const w = p.h > 0.8 && !p.wet;
        // blocks of rock some 10 to 15 m wide: each stands out or lies back, with ledges at heights of its own
        const b = ownRnd(T.seed * 31 + Math.floor((k % n) / 2.6) * 13 + n), out = b() * 2.6, l1 = 0.14 + b() * 0.36, l2 = 0.56 + b() * 0.32, hi = crag * (0.82 + b() * 0.4), w1 = Math.max(0, b() * 1.8 - 0.8), w2 = Math.max(0, b() * 2 - 0.8);
        const rows = [[-0.4, -3], [0.1 + out * 0.4 + r() * 0.4, hi * l1], [0.6 + out * 0.4 + w1 + r() * 0.3, hi * (l1 + 0.07)], [0.9 + out + w1 + r() * 0.6, hi * l2], [1.2 + out + w1 + w2 + r() * 0.3, hi * (l2 + 0.06)], [1.7 + out + w1 + w2 + r() * 0.9, hi], [8 + r() * 2, hi * 0.97]];
        rows.forEach(([d, y], q) => {
          pos.push(p.x + p.nx * d, p.y + y, p.z + p.nz * d);
          c.copy(face).multiplyScalar(1.05 + 0.45 * r()); if (q > 4) c.lerp(top, q > 5 ? 1 : 0.5); else if (q === 2 || q === 4) c.lerp(top, Math.min(1, (q === 2 ? w1 : w2) * 1.2)); // snow or grass on the ledges
          col.push(c.r, c.g, c.b);
        });
        const bx1 = p.x + p.nx * (back + 3), bz1 = p.z + p.nz * (back + 3);
        pos.push(bx1, Math.min(groundY(bx1, bz1), p.y + crag) - 1.5, bz1); col.push(top.r, top.g, top.b);
        const R = 8;
        if (k > a && (w || (pts[k - 1].h > 0.8 && !pts[k - 1].wet))) for (let q = 0; q < R - 1; q++) { const A = (k - a - 1) * R + q, B = A + R; idx.push(A, B, A + 1, A + 1, B, B + 1); }
      }
      if (!idx.length) continue;
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx);
      const m = add(new THREE.Mesh(creaseNormals(g.toNonIndexed(), 48), rockM)); m.name = "edge"; // sharp ledges, so that the photo of rock is not drawn out over them m.castShadow = m.receiveShadow = true;
    }
    pts.forEach((p, k) => {
      if (p.wet) return;
      const q = closed ? pts[(k + 1) % n] : pts[k + 1], o = own() * 4;
      if (p.h < 2.5) { if (q && !q.wet) panels.push([p, q]); } else for (let j = 0; j < 2; j++) if (own() < 0.6) { const s = 0.5 + own() * own() * 2.4, d = Math.max(0, s - 0.8), a = (own() - 0.5) * 5; stones.push([p.x + p.nx * d - p.nz * a, p.y + s * 0.25, p.z + p.nz * d + p.nx * a, s, own() * 6]); }
      // the forest: close rows behind the fence, a thinner one on top of the rock
      const tx = -p.nz, tz = p.nx;
      for (const d of p.h < 2.5 ? [6, 11, 17, 24] : k % 2 ? [8] : [14, 24]) plant(p.x + p.nx * (d + own() * 4) + tx * (o - 2), p.z + p.nz * (d + own() * 4) + tz * (o - 2), 0.9 + own() * 0.7);
    });
  }
  yield;
  const rm = add(new THREE.InstancedMesh(boulderGeo(quality === "low" ? 2 : 3, 8), mat(T.stonewall ? 0xcfc7b4 : T.skerries ? 0xa08c89 : 0x8a847b, { tex: "rock", tm: 2.6, round: true }), stones.length));
  stones.forEach(([x, y, z, s, r], k) => { dummy.position.set(x, y, z); dummy.rotation.set(0, r, 0); dummy.scale.set(s, s * 0.75, s); dummy.updateMatrix(); rm.setMatrixAt(k, dummy.matrix); });
  rm.castShadow = rm.receiveShadow = true;
  // a piece of fence: a post and six wires to the next one
  const post = new THREE.CylinderGeometry(0.07, 0.09, 2.6, 6); post.translate(0, 0.95, 0);
  const wires = [0.15, 0.5, 0.85, 1.25, 1.65, 2.1].map((y) => { const g = new THREE.BoxGeometry(0.025, 0.025, 1); g.translate(0, y, 0.5); return g; });
  const pm = add(new THREE.InstancedMesh(post, mat(0x8a7660, { tex: "wood" }), panels.length)), wm = add(new THREE.InstancedMesh(mergeGeo(wires), mat(0x9aa0a2, { roughness: 0.5 }), panels.length));
  panels.forEach(([p, q], k) => {
    const l = Math.hypot(q.x - p.x, q.z - p.z);
    dummy.position.set(p.x, p.y, p.z); dummy.rotation.set(0, Math.atan2(q.x - p.x, q.z - p.z), 0); dummy.scale.set(1, 1, 1); dummy.updateMatrix(); pm.setMatrixAt(k, dummy.matrix);
    dummy.rotateX(-Math.atan2(q.y - p.y, l)); dummy.scale.set(1, 1, Math.hypot(l, q.y - p.y)); dummy.updateMatrix(); wm.setMatrixAt(k, dummy.matrix);
  });
  pm.name = "edgeFence"; pm.castShadow = true;
}
// the way out of the world at (x, z): the direction in which edgeAt() grows
function edgeWay(x, z) {
  const gx = edgeAt(x + 1.5, z) - edgeAt(x - 1.5, z), gz = edgeAt(x, z + 1.5) - edgeAt(x, z - 1.5), l = Math.hypot(gx, gz);
  return l > 1e-6 ? [gx / l, gz / l] : [1, 0];
}

// The trees, drawn as instances: sight.js picks those in the picture, up to the fog (or TREE_FAR at lower picture
// quality), and which are near enough (TREE_NEAR) to be drawn in full; those further away have fewer leaves. Of every
// kind a trunk with bark, and needles or leaves painted on skirts and cards (look.js): a spruce with snow on its
// branches in winter, a tall red-brown pine with its crown at the top, a birch (bare in winter).
const TREE_FAR = { low: 380, mid: 600 }, TREE_NEAR = { low: 0, mid: 65, high: 105, ultra: 190 };
function plantTrees(list, add) {
  const leafCols = (T.autumn ? [0xe0a92c, 0xcf7a26, 0xe8c244, 0xc4702a] : [0x92b04e, 0x7ea044, 0xa5bd5c, 0x769640]).map((c) => new THREE.Color(c));
  const needleCols = [0xffffff, 0xe6f0d8, 0xd2dccb, 0xf4eed2].map((c) => new THREE.Color(c)), wood = [0xffffff, 0xdcd6d0].map((c) => new THREE.Color(c));
  const trunk = (r0, r1, h, seg) => { const g = new THREE.CylinderGeometry(r0, r1, h, seg, seg > 5 ? 3 : 1, true); g.translate(0, h / 2, 0); return g; };
  // a trunk with its big boughs, [height, direction, how far out, how far up] each, thick th at the trunk
  const boughs = (g, th, list) => mergeGeo([g, ...list.map(([y, a, out, up]) => { const l = Math.hypot(out, up), b = new THREE.CylinderGeometry(th * 0.3, th, l, 5, 1, true); b.translate(0, l / 2, 0); b.rotateX(Math.atan2(out, up)); b.rotateY(a); b.translate(0, y, 0); return b; })]);
  const snow = T.winter ? "snow" : undefined;
  // per kind: how the tree stands (the height its shape is stretched by), then its parts: [full, simple] shape,
  // material, colours, the shadow's material
  const low = SETTINGS.quality === "low"; // solid skirts for the spruces: hardly a pixel is drawn twice
  const KINDS = {
    spruce: { sy: 1.12, parts: [[[trunk(0.06, 0.36, 12, 9), trunk(0.06, 0.36, 12, 5)], mat(0x6a5040, { tex: "bark" }), wood],
      [[branchesGeo(1.9, 12.0, 2.5, 13, 10, 5), low ? spruceGeo(1.5, 12.2, 2.3, 5, 6, 6, true) : branchesGeo(2.2, 12.3, 2.5, 10, 6, 6, true)], leafMat("spruce", 0xffffff, { arg: snow, sway: 0.02 }), needleCols, leafShadow("spruce", snow)]] },
    pine: { sy: 1, parts: [[[boughs(trunk(0.1, 0.34, 11, 10), 0.09, [[7.6, 0.6, 1.5, 1.4], [8.1, 4.2, 1.5, 0.7], [9, 2.4, 1.6, 1.6], [9.6, 5.6, 1.7, 1.3], [10, 3.3, 1.6, 1], [6.2, 2, 0.7, 0.1], [5.4, 5, 0.5, 0]]), trunk(0.12, 0.34, 10.5, 5)], mat(0x93664a, { tex: "bark" }), wood],
      [[crownGeo([[0, 11.2, 0, 2.3, 1.6, 44, 1.75], [1.1, 9.3, 0.6, 1.5, 0.8, 14, 1.5], [-1.2, 8.7, -0.7, 1.3, 0.7, 12, 1.5]], 3), crownGeo([[0, 11.3, 0, 1.9, 1.2, 9, 2.5], [1.1, 9.4, 0.5, 1.3, 0.7, 4, 2], [-1.2, 8.8, -0.6, 1.2, 0.6, 3, 1.9]], 4)], leafMat("pine", 0xffffff, { sway: 0.025 }), needleCols, leafShadow("pine")]] },
    birch: { sy: 1, parts: [[[boughs(trunk(0.07, 0.25, 9, 10), 0.06, [[4.4, 0.4, 1.1, 1.9], [5, 2.6, 1.2, 2], [5.6, 4.6, 1.2, 1.9], [6.3, 1.4, 1.1, 1.7], [7, 3.6, 1, 1.4]]), trunk(0.1, 0.25, 8, 5)], mat(0xe9e5dc, { tex: "birch" }), wood],
      T.winter ? [[crownGeo([[0, 6.6, 0, 1.2, 2.2, 12, 3.2]], 8), crownGeo([[0, 6.6, 0, 1, 1.8, 5, 4]], 8)], leafMat("twigs", 0xffffff, { sway: 0.03 }), needleCols, leafShadow("twigs")]
        : [[crownGeo([[0, 8.4, 0, 1.25, 2.4, 24, 1.5], [0.9, 6.6, 0.5, 1.25, 1.5, 16, 1.4], [-0.8, 6.2, -0.6, 1.2, 1.4, 15, 1.4], [-0.3, 7.2, 1, 1, 1.4, 11, 1.4], [0.3, 5.1, -0.9, 1, 1, 8, 1.3]], 7), crownGeo([[0, 8.3, 0, 1.2, 2.2, 7, 2.2], [0.8, 6.4, 0.4, 1.1, 1.3, 4, 2.1], [-0.8, 5.9, -0.5, 1.1, 1.2, 4, 2]], 8)], leafMat("birch", 0xffffff, { sway: 0.035 }), leafCols, leafShadow("birch")]] }
  };
  if (T.country || T.beech || T.canal) { // the south's trees: beeches with a wide crown in their first green, pollard willows, and apple trees in blossom
    const fresh = [0xa9cf4e, 0x98c244, 0xb9d862, 0x8db83e].map((c) => new THREE.Color(c)), silver = [0xb2c878, 0xa3bb6c, 0xc0d088].map((c) => new THREE.Color(c)), bloom = [0xffffff, 0xfff0f4, 0xffe4ec].map((c) => new THREE.Color(c));
    KINDS.beech = { sy: 1, parts: [[[boughs(trunk(0.14, 0.42, 9, 11), 0.13, [[3.6, 0.5, 2, 2.2], [4.2, 2.7, 2.1, 2.3], [4.8, 4.7, 2, 2.3], [5.8, 1.5, 1.7, 2.1], [6.6, 3.7, 1.5, 1.9]]), trunk(0.16, 0.42, 8.5, 5)], mat(0xa8a49a, { tex: "bark", tn: 0.35 }), wood],
      [[crownGeo([[0, 9.2, 0, 2.6, 2.7, 34, 2.1], [2, 6.8, 0.8, 1.9, 1.7, 17, 1.9], [-1.8, 6.6, -1.2, 1.9, 1.7, 17, 1.9], [-0.7, 7, 2, 1.8, 1.7, 15, 1.9], [0.7, 6.4, -2, 1.7, 1.5, 13, 1.8]], 17), crownGeo([[0, 9.1, 0, 2.4, 2.5, 9, 3.2], [1.9, 6.7, 0.7, 1.8, 1.5, 4, 3], [-1.7, 6.5, -1.1, 1.8, 1.5, 4, 3], [-0.6, 6.8, 1.8, 1.7, 1.5, 4, 2.9]], 18)], leafMat("birch", 0xffffff, { sway: 0.025 }), fresh, leafShadow("birch")]] };
    KINDS.willow = { sy: 1, parts: [[[mergeGeo([trunk(0.42, 0.48, 2.9, 10), ball(0.62, 0.45, 0.62, 0, 2.95, 0, 10)]), trunk(0.45, 0.48, 3.1, 6)], mat(0x7d7262, { tex: "bark", tn: 1.6 }), wood],
      [[crownGeo([[0, 4.7, 0, 1.6, 1.75, 34, 1.5]], 23), crownGeo([[0, 4.7, 0, 1.5, 1.6, 10, 2.2]], 24)], leafMat("birch", 0xffffff, { sway: 0.05 }), silver, leafShadow("birch")]] };
    KINDS.apple = { sy: 1, parts: [[[boughs(trunk(0.08, 0.16, 2.4, 8), 0.06, [[1.2, 0.5, 0.9, 0.8], [1.3, 2.6, 0.9, 0.8], [1.4, 4.6, 0.9, 0.9]]), trunk(0.1, 0.16, 2.2, 5)], mat(0x6d5c4c, { tex: "bark" }), wood],
      [[crownGeo([[0, 2.9, 0, 1.65, 1.15, 30, 1.15]], 27), crownGeo([[0, 2.9, 0, 1.5, 1.05, 9, 1.8]], 28)], leafMat("blossom", 0xffffff, { sway: 0.03 }), bloom, leafShadow("blossom")]] };
  }
  if (list.some((t) => t.kind === "fruit")) { // the old apple trees in the gardens (js/homes.js): green, with red apples in autumn, bare in winter
    const r = ownRnd(37), red = [];
    for (let i = 0; i < 26; i++) { const a = r() * 6.28, y = r() * 2 - 1, q = Math.sqrt(1 - y * y); red.push([ball(0.09, 0.09, 0.09, Math.cos(a) * q * 1.7, 2.8 + y * 1.05, Math.sin(a) * q * 1.7, 6), r() < 0.7 ? 0xc23a2c : 0xd9b23a]); }
    KINDS.fruit = { sy: 1, parts: [[[boughs(trunk(0.08, 0.17, 2.4, 8), 0.06, [[1.2, 0.5, 0.9, 0.8], [1.3, 2.6, 0.9, 0.8], [1.4, 4.6, 0.9, 0.9]]), trunk(0.1, 0.16, 2.2, 5)], mat(0x6d5c4c, { tex: "bark" }), wood],
      [[crownGeo([[0, 2.9, 0, 1.6, 1.15, T.winter ? 12 : 28, 1.15]], 27), crownGeo([[0, 2.9, 0, 1.5, 1.05, 9, 1.8]], 28)], leafMat(T.winter ? "twigs" : "birch", 0xffffff, { sway: 0.03 }), T.winter ? needleCols : leafCols, leafShadow(T.winter ? "twigs" : "birch")]] };
    if (T.autumn) KINDS.fruit.parts.push([[mergeGeo(red), mergeGeo(red.filter((_, i) => i % 3 === 0))], mat(0xffffff, { vertexColors: true, roughness: 0.6 }), wood]);
  }
  if (T.orchards) { // pear trees in late summer, full of yellow and red pears
    const r = ownRnd(29), pears = [];
    for (let i = 0; i < 34; i++) { const a = r() * 6.28, y = r() * 2 - 1, q = Math.sqrt(1 - y * y); pears.push([ball(0.1, 0.14, 0.1, Math.cos(a) * q * 1.75, 2.75 + y * 1.1, Math.sin(a) * q * 1.75, 6), r() < 0.3 ? 0xd2553a : 0xe0c23e]); }
    const few = pears.filter((_, i) => i % 3 === 0);
    KINDS.pear = { sy: 1, parts: [[[boughs(trunk(0.08, 0.16, 2.4, 8), 0.06, [[1.2, 0.5, 0.9, 0.8], [1.3, 2.6, 0.9, 0.8], [1.4, 4.6, 0.9, 0.9]]), trunk(0.1, 0.16, 2.2, 5)], mat(0x6d5c4c, { tex: "bark" }), wood],
      [[crownGeo([[0, 2.9, 0, 1.6, 1.25, 30, 1.1]], 27), crownGeo([[0, 2.9, 0, 1.5, 1.15, 9, 1.8]], 28)], leafMat("birch", 0xffffff, { sway: 0.03 }), leafCols, leafShadow("birch")],
      [[mergeGeo(pears), mergeGeo(few)], mat(0xffffff, { vertexColors: true, roughness: 0.6 }), wood]] };
  }
  // the places of every kind, and its meshes for the zones of sight.js: near by in full, further away the simple
  // shape, apart for those whose shadow falls in the picture; the parts of a tree share their places
  life.trees = []; clearTreePics(); const pics = treePicsOn();
  for (const kind in KINDS) {
    const ts = list.filter((o) => o.kind === kind), K = KINDS[kind], n = ts.length;
    if (!n) continue;
    for (const [shapes, m] of K.parts) if (shapes.every((g) => g.hasAttribute("occluded"))) m.defines.LK_CROWN = "";
    // (with pictures further away, treepics.js, a tree is one of four, so that it is the very tree of its picture)
    const mats = new Float32Array(n * 16), pick = ts.map((o) => Math.floor(o.r * 10) % (pics ? PIC_KINDS : 1e9)), near = pics ? treePicNear() : TREE_NEAR[SETTINGS.quality], all = Math.min(T.fog[1], TREE_FAR[SETTINGS.quality] || 1e9);
    ts.forEach((o, i) => { dummy.rotation.set(0, pics ? PIC_TURNS[pick[i]] : o.r, 0); dummy.scale.set(o.s, o.s * K.sy, o.s); dummy.position.set(o.x, o.y, o.z); dummy.updateMatrix(); dummy.matrix.toArray(mats, i * 16); });
    const draws = [], pic = pics ? add(treePics(K.parts, K.sy, n)) : null;
    K.parts.forEach(([shapes, m, cols, shade], q) => {
      const col = new Float32Array(n * 3); pick.forEach((q, i) => cols[q % cols.length].toArray(col, i * 3));
      const mine = [], ball = new THREE.Sphere(new V3(0, 6.5, 0), 7.5);
      if (pics) { // near by the full shape, whose shadow the simple one throws, and further away the picture
        const im = add(sightMesh(shapes[0], m, n, true)), dark = add(shadeOnly(sightMesh(shapes[1], m, n, true))); im.receiveShadow = true; im.name = dark.name = "trees"; if (shade) dark.customDepthMaterial = shade;
        mine.push({ zone: 1, ims: [im] }, { zone: 3, ims: [dark] }); draws.push(mine);
        if (!q) mine.push({ zone: 6, ims: [pic], cols: Float32Array.from({ length: n * 3 }, (_, i) => pick[Math.floor(i / 3)]) });
        addField(n, mats, col, ball, mine, near, q ? Math.min(all, Math.max(near, 95)) : all).full = near; // (95: as far as a shadow falls in the picture)
        return;
      }
      for (const zone of near ? [1, 2, 4] : [6]) {
        const im = add(sightMesh(shapes[zone === 1 ? 0 : 1], m, n, true));
        im.castShadow = zone !== 4; im.receiveShadow = true; im.name = "trees"; if (shade) im.customDepthMaterial = shade;
        mine.push({ zone, ims: [im] });
      }
      draws.push(mine);
      addField(n, mats, col, ball, mine, near, all);
    });
    life.trees.push(pics ? { kind, n, near: draws.map((l) => l[0].ims[0]), far: [pic] } : { kind, n, near: draws.map((l) => l.find((o) => o.zone === 1)).filter(Boolean).map((o) => o.ims[0]), far: draws.flatMap((l) => l.filter((o) => o.zone !== 1).map((o) => o.ims[0])) });
  }
}
// only the grass near the camera
function stepGrass(cx, cz) {
  const spare = thriftK(); if (life.grassNear) life.grassNear.value = GRASS_FAR[SETTINGS.quality] * spare;
  for (const c of life.grass || []) { const on = (c.x - cx) ** 2 + (c.z - cz) ** 2 < (c.far - GRASS_FAR[SETTINGS.quality] * (1 - spare)) ** 2; if (c.on !== on) { c.on = on; c.meshes.forEach((m) => (m.visible = on)); } }
}

// Grass: tufts of blades where the land was sown (list, [x, z, size, y]), and thick along both sides of the road, with
// wild flowers in the summer; in cells like the trees, only near the camera. Its own numbers, not rnd(): how much
// there is depends on the picture quality and changes nothing in the race.
const GRASS_CELL = 45, GRASS_FAR = { low: 60, mid: 85, high: 120, ultra: 170 };
function* plantGrass(list, add, free, hilly) {
  const r = ownRnd(2024 + T.seed), far = GRASS_FAR[SETTINGS.quality], tufts = list.map(([x, z, s, y]) => [x, z, s, y, 0]), per = 8 * Q().grass;
  const step = Math.hypot(S[1].x - S[0].x, S[1].z - S[0].z);
  for (let i = 0; i < M; i++) {
    if (i % 100 === 0) yield;
    if (bridgeK[i] || tunnelK[i] || iceK[i] || shelterK[i] || inPit(S[i].x, S[i].z)) continue;
    const s = S[i];
    for (const k of [-1, 1]) for (let j = r() + per * step * 0.5; j >= 1; j--) {
      const u = r(), o = (W / 2 + 2.6 + u * u * 15) * k, f = (r() - 0.5) * step, x = s.x + s.nx * o + s.tx * f, z = s.z + s.nz * o + s.tz * f;
      if (u > 0.3 && !free(x, z, 0.5)) continue;
      if (roadDist(x, z) < W / 2 + 2.3) continue;
      tufts.push([x, z, (0.5 + r() * 0.75) * (0.55 + 0.45 * Math.min(1, u * 3)), hilly || u > 0.8 ? groundY(x, z) : 0, r() < (T.autumn || T.treeline ? 0 : 0.09) ? 1 : 0]);
    }
  }
  const cells = new Map();
  for (const t of tufts) { const a = Math.floor(t[0] / GRASS_CELL), b = Math.floor(t[1] / GRASS_CELL), key = a + "," + b; if (!cells.has(key)) cells.set(key, { x: (a + 0.5) * GRASS_CELL, z: (b + 0.5) * GRASS_CELL, y: t[3], far: far + GRASS_CELL * 0.75, on: null, meshes: [], t: [[], []] }); cells.get(key).t[t[4]].push(t); }
  const cols = (T.autumn ? [0xa39a4c, 0xb8a052, 0x87883e, 0xc7aa60] : [0x7f9c4c, 0x8ea955, 0x708c40, 0xa0b060]).map((c) => new THREE.Color(c).lerp(new THREE.Color(T.ground), T.autumn ? 0.45 : 0.25)), white = new THREE.Color(0xffffff);
  const short = (life.grassNear = { value: far }); // how far it reaches now (stepGrass())
  const kinds = [[crossGeo(1.3, 0.62, 3), leafMat("grass", 0xffffff, { sway: 0.3, near: short })], [crossGeo(1.1, 0.62, 2), leafMat("flowers", 0xffffff, { sway: 0.3, near: short })]];
  life.grass = [];
  yield;
  let made = 0;
  for (const c of cells.values()) {
    if (made++ % 40 === 0) yield;
    kinds.forEach(([geo, m], k) => {
      if (!c.t[k].length) return;
      const g = new THREE.BufferGeometry(); Object.assign(g.attributes, geo.attributes); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(c.x, c.y, c.z), GRASS_CELL * 0.75 + 12);
      const im = add(new THREE.InstancedMesh(g, m, c.t[k].length));
      c.t[k].forEach(([x, z, s, y], i) => { dummy.position.set(x, y - 0.05, z); dummy.rotation.set(0, i * 2.4, 0); dummy.scale.set(s, s, s); dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix); im.setColorAt(i, k ? white : cols[(i * 7) % 4]); });
      im.frustumCulled = true; im.receiveShadow = true; im.visible = false; im.name = "grass"; c.meshes.push(im);
    });
    c.t = null; life.grass.push(c);
  }
}


// the Swedish warning sign for wild animals: a yellow triangle with a red rim and a black moose (or reindeer) walking
function animalSign(deer) {
  const cv = document.createElement("canvas"); cv.width = cv.height = 256;
  const g = cv.getContext("2d"); g.scale(2, 2); // (drawn in 128 by 128)
  const tri = (inset) => { g.beginPath(); g.moveTo(64, 8 + inset * 1.6); g.lineTo(122 - inset * 1.4, 112 - inset * 0.8); g.lineTo(6 + inset * 1.4, 112 - inset * 0.8); g.closePath(); };
  g.lineJoin = "round"; g.fillStyle = "#d8322b"; tri(0); g.fill(); g.fillStyle = "#fecc02"; tri(12); g.fill();
  g.fillStyle = g.strokeStyle = "#1d1d22"; g.lineCap = "round";
  // body, legs, neck and head, walking to the left; small enough to stand inside the yellow, antlers and all
  g.translate((deer ? 64 : 67) - 58 * 0.66, 97 - 97 * 0.66); g.scale(0.66, 0.66);
  g.beginPath(); g.ellipse(68, 70, 19, deer ? 9.5 : 10, 0, 0, Math.PI * 2); g.fill();
  g.lineWidth = 4.5;
  for (const [x0, x1] of [[56, 50], [60, 62], [76, 72], [80, 84]]) { g.beginPath(); g.moveTo(x0, 74); g.lineTo(x1, 97); g.stroke(); }
  g.lineWidth = deer ? 8.5 : 8; g.beginPath(); g.moveTo(54, 66); g.lineTo(44, 54); g.stroke();
  g.beginPath(); g.ellipse(40, 56, deer ? 8.5 : 9, 4.8, 0.4, 0, Math.PI * 2); g.fill();
  g.lineWidth = deer ? 3 : 2.5; g.beginPath();
  // the reindeer's two antlers sweep back and up, with tines, and a short tail
  if (deer) for (const x of [0, 8]) { g.moveTo(41 + x * 0.6, 52); g.quadraticCurveTo(50 + x, 48, 47 + x, 33); g.moveTo(48 + x * 0.95, 43); g.lineTo(41 + x, 37); g.moveTo(48 + x, 38); g.lineTo(53 + x, 33); }
  else { g.moveTo(42, 50); g.lineTo(36, 43); g.lineTo(32, 46); g.moveTo(37, 44); g.lineTo(40, 38); g.moveTo(44, 50); g.lineTo(52, 44); g.lineTo(56, 47); g.moveTo(51, 45); g.lineTo(50, 39); }
  if (deer) { g.moveTo(86, 66); g.lineTo(90, 63); }
  g.stroke();
  if (!deer) { g.beginPath(); g.moveTo(42, 60); g.lineTo(44, 68); g.stroke(); } // the moose's bell under its chin
  return new THREE.CanvasTexture(cv);
}

// the warning sign for a jump: a yellow triangle with a red rim and a black crest with a car flying over it
function crestSign() {
  const cv = document.createElement("canvas"); cv.width = cv.height = 128;
  const g = cv.getContext("2d");
  const tri = (inset) => { g.beginPath(); g.moveTo(64, 8 + inset * 1.6); g.lineTo(122 - inset * 1.4, 112 - inset * 0.8); g.lineTo(6 + inset * 1.4, 112 - inset * 0.8); g.closePath(); };
  g.lineJoin = "round"; g.fillStyle = "#d8322b"; tri(0); g.fill(); g.fillStyle = "#fecc02"; tri(12); g.fill();
  g.fillStyle = "#1d1d22"; g.beginPath(); g.moveTo(34, 92); g.quadraticCurveTo(64, 52, 94, 92); g.closePath(); g.fill();
  g.fillRect(52, 50, 26, 9); g.fillRect(57, 43, 15, 8); g.beginPath(); g.arc(57, 61, 4, 0, 7); g.arc(74, 61, 4, 0, 7); g.fill();
  return new THREE.CanvasTexture(cv);
}

// the frozen lake's ice (a tile of 60 m): grey-blue with darker clear patches, white streaks of drifting snow and
// fine cracks; its own random numbers, so rnd() stays the world's
function iceTex() {
  const cv = document.createElement("canvas"); cv.width = cv.height = 512;
  const g = cv.getContext("2d");
  let q = 9173; const r = () => ((q = (q * 16807) % 2147483647) / 2147483647);
  g.fillStyle = "#dfe9f2"; g.fillRect(0, 0, 512, 512);
  // the tile wraps, so everything is drawn again one tile over where it crosses an edge
  const wrap = (fn) => { for (const ox of [-512, 0, 512]) for (const oy of [-512, 0, 512]) { g.save(); g.translate(ox, oy); fn(); g.restore(); } };
  for (let i = 0; i < 26; i++) {
    const x = r() * 512, y = r() * 512, rad = 30 + r() * 90, a = 0.08 + r() * 0.16;
    wrap(() => { const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, `rgba(80,120,150,${a})`); gr.addColorStop(1, "rgba(80,120,150,0)"); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); });
  }
  for (let i = 0; i < 70; i++) {
    const x = r() * 512, y = r() * 512, l = 40 + r() * 160, w = 2 + r() * 7, a = 0.25 + r() * 0.4;
    wrap(() => { g.fillStyle = `rgba(255,255,255,${a})`; g.beginPath(); g.ellipse(x, y, l, w, 0, 0, Math.PI * 2); g.fill(); });
  }
  for (let i = 0; i < 16; i++) {
    let x = r() * 512, y = r() * 512, a = r() * Math.PI * 2;
    const path = [[x, y]];
    for (let j = 0; j < 7; j++) { a += (r() - 0.5) * 1.2; x += Math.cos(a) * (14 + r() * 30); y += Math.sin(a) * (14 + r() * 30); path.push([x, y]); }
    wrap(() => {
      for (const [col, wdt, dy] of [["rgba(40,60,80,0.35)", 2, 1], ["rgba(255,255,255,0.8)", 1, 0]]) {
        g.strokeStyle = col; g.lineWidth = wdt; g.beginPath(); path.forEach(([px, py], n) => (n ? g.lineTo(px, py + dy) : g.moveTo(px, py + dy))); g.stroke();
      }
    });
  }
  const tex = new THREE.CanvasTexture(cv); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.anisotropy = 4;
  return tex;
}

// a Sami camp (sami) in a clearing by the road: two kåtor (goahti: a six-sided cone of poles under a cover, the poles
// sticking out at the top) with the glow of the fire in the door and smoke rising from the top (life.smoke,
// stepLife()), a wood pile and a sled, and a round reindeer fence (rengärde) with a few reindeer inside
function placeSamiCamp(free, keep, add) {
  let at = null;
  for (let u = 0.47; u < 0.57 && !at; u += 0.004) for (const k of [1, -1]) {
    const s = S[Math.round(u * M)], o = (W / 2 + 46) * k, x = s.x + s.nx * o, z = s.z + s.nz * o;
    if (!at && free(x, z, 30) && roadDist(x, z) > W / 2 + 40) at = { x, z, s, k };
  }
  if (!at) return;
  const { x, z, s, k } = at, face = Math.atan2(-s.nx * k, -s.nz * k); // the doors to the road
  life.smoke = life.smoke || [];
  const pole = mat(0x6e5440, { tex: "bark" }), cover = [mat(0x6f6253, { tex: "fur", tm: 2.4, tn: 2 }), mat(0x7d6a52, { tex: "fur", tm: 2.4, tn: 2 })], glow = new THREE.MeshBasicMaterial({ color: 0xffa040 });
  const soft = document.createElement("canvas"); soft.width = soft.height = 64;
  const g3 = soft.getContext("2d"), grad = g3.createRadialGradient(32, 32, 2, 32, 32, 32);
  grad.addColorStop(0, "rgba(255,255,255,0.8)"); grad.addColorStop(1, "rgba(255,255,255,0)"); g3.fillStyle = grad; g3.fillRect(0, 0, 64, 64);
  const smokeT = new THREE.CanvasTexture(soft);
  [[-9, 0], [7, -5]].forEach(([dx, dz], n) => {
    const cx = x + Math.cos(face) * dx + Math.sin(face) * dz, cz = z - Math.sin(face) * dx + Math.cos(face) * dz, y = groundY(cx, cz);
    const g = new THREE.Group(), R = 2.9 + n * 0.4, H = 4.6 + n * 0.4;
    const kc = new THREE.Mesh(new THREE.ConeGeometry(R, H, 6, 1, true), cover[n]); kc.position.y = H / 2; g.add(kc);
    const snowcap = new THREE.Mesh(new THREE.ConeGeometry(R * 0.55, H * 0.4, 6, 1, true), mat(0xf4f7fb)); snowcap.position.y = H * 0.62; snowcap.scale.set(1.02, 1, 1.02); g.add(snowcap);
    for (let p = 0; p < 6; p++) { // the poles, crossing at the top and sticking out
      const a = p / 6 * Math.PI * 2 + 0.3, b = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, H * 1.35, 4), pole);
      b.position.set(Math.cos(a) * R * 0.28, H * 0.68, Math.sin(a) * R * 0.28); b.rotation.set(Math.sin(a) * 0.55, 0, -Math.cos(a) * 0.55); g.add(b);
    }
    const door = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 1.5), glow); door.position.set(0, 0.75, R * 0.88); door.rotation.x = -0.25; g.add(door);
    g.traverse((m) => { m.castShadow = true; });
    g.position.set(cx, y, cz); g.rotation.y = face; add(g);
    obstacles.push({ x: cx, z: cz, r: R, kind: "house" }); keep.push({ x: cx, z: cz, r: R + 3 });
    for (let i = 0; i < 6; i++) {
      const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeT, color: 0xc8c4c8, transparent: true, opacity: 0, depthWrite: false }));
      add(m); life.smoke.push({ m, x: cx, y: y + H + 0.4, z: cz, ph: i / 6 + n * 0.37 });
    }
  });
  // the wood pile and a sled (ahkio, a boat-shaped sled) by the kåtor
  {
    const wx = x + Math.cos(face) * -1, wz = z - Math.sin(face) * -1, y = groundY(wx, wz), g = new THREE.Group();
    for (let i = 0; i < 12; i++) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 1.6, 6), mat(0x8a6a4c)); l.rotation.z = Math.PI / 2; l.position.set(0, 0.13 + Math.floor(i / 4) * 0.23, (i % 4) * 0.26 - 0.4 + (Math.floor(i / 4) % 2) * 0.13); g.add(l); }
    const ah = new THREE.Mesh(taperBox(0.9, 0.45, 2.6, -0.2, -0.05, 1), mat(0x5a3a28)); ah.position.set(2.2, 0.23, 1.2); ah.rotation.y = 0.5; g.add(ah);
    g.position.set(wx, y, wz); g.rotation.y = face; add(g);
  }
  // the reindeer fence: a ring of rails on posts behind the kåtor, a few reindeer inside
  const fx = x - Math.sin(face) * 26, fz = z - Math.cos(face) * 26, FR = 15, nRail = 28;
  if (!free(fx, fz, FR + 2)) return;
  const rm = add(new THREE.InstancedMesh(new THREE.BoxGeometry(0.08, 0.1, 1), mat(0x7a6048), nRail * 2));
  const pm = add(new THREE.InstancedMesh(new THREE.CylinderGeometry(0.07, 0.08, 1.5, 5), mat(0x5e4a36), nRail));
  for (let i = 0; i < nRail; i++) {
    const a0 = i / nRail * Math.PI * 2, a1 = (i + 1) / nRail * Math.PI * 2;
    const ax = fx + Math.cos(a0) * FR, az = fz + Math.sin(a0) * FR, bx2 = fx + Math.cos(a1) * FR, bz2 = fz + Math.sin(a1) * FR;
    const L = Math.hypot(bx2 - ax, bz2 - az), h = Math.atan2(bx2 - ax, bz2 - az), mx = (ax + bx2) / 2, mz = (az + bz2) / 2, y = groundY(mx, mz);
    for (const [j, up] of [[0, 0.6], [1, 1.15]]) { dummy.position.set(mx, y + up, mz); dummy.rotation.set(0, h, 0); dummy.scale.set(1, 1, L + 0.1); dummy.updateMatrix(); rm.setMatrixAt(i * 2 + j, dummy.matrix); }
    dummy.position.set(ax, groundY(ax, az) + 0.7, az); dummy.scale.set(1, 1, 1); dummy.updateMatrix(); pm.setMatrixAt(i, dummy.matrix);
    obstacles.push({ x: mx, z: mz, r: L / 2 + 0.4, kind: "rail", hx: 0.15, hz: L / 2 + 0.1, rot: h });
  }
  keep.push({ x: fx, z: fz, r: FR + 3 });
  for (let j = 0; j < 4; j++) {
    const a = j * 1.6, rx = fx + Math.cos(a) * 4, rz = fz + Math.sin(a) * 4;
    walker(Object.assign(reindeer(rx, rz, a, groundY(rx, rz), j), { pen: { x: fx, z: fz, r: FR - 1 } }), 6, 0, 1.2);
  }
}
// the smoke from the kåtor: soft puffs that rise, drift with the wind, swell and fade (stepLife())
function stepSmoke(t, wx, wz) {
  for (const p of life.smoke || []) {
    const k = (t * 0.09 + p.ph) % 1, q = p.size || 1; // (size: a chimney's thinner smoke; far: up to how far away it is drawn)
    if (p.far && !(p.m.visible = Math.hypot(p.x - camera.position.x, p.z - camera.position.z) < p.far)) continue;
    p.m.position.set(p.x + wx * k * 4, p.y + k * 14 * q, p.z + wz * k * 4);
    p.m.scale.setScalar((1.5 + k * 7) * q); p.m.material.opacity = 0.5 * Math.sin(k * Math.PI) * (1 - k * 0.4);
  }
}

// the archipelago (skerries): rounded humps of pink granite in the sea, most low and bare, some with a lone pine or
// two bent by the wind; and a few sailing boats out on the water (life.boats, moved in stepLife())
// (they draw from rnd() only on a level that has them)
function placeSkerries(coastX, seaY, fill, bz, add) {
  const E = T.sea === "west" ? -1 : 1;
  const rocks = [], pines = [];
  for (let n = 0; n < 900 && rocks.length < 90 * fill; n++) {
    const z = (rnd() - 0.5) * 2 * (bz + 300), x = coastX(z) - E * (30 + rnd() * rnd() * 520);
    if (T.harbour && Math.abs(z) < 75) continue; // the fairway into the harbour
    const w = 3 + rnd() * rnd() * 22, h = 1.2 + rnd() * (1.5 + w * 0.2);
    if (rocks.some((r) => Math.hypot(r[0] - x, r[2] - z) < r[3] + w)) continue;
    rocks.push([x, seaY - 0.4, z, w, h, rnd() * 6, 0.55 + rnd() * 0.4]);
    if (w > 7 && rnd() < 0.55) for (let k = 0; k < 1 + Math.floor(rnd() * 2); k++) pines.push([x + (rnd() - 0.5) * w * 0.6, seaY - 0.4 + h * 0.8, z + (rnd() - 0.5) * w * 0.5, 0.6 + rnd() * 0.5]);
  }
  const rm = add(new THREE.InstancedMesh(boulderGeo(SETTINGS.quality === "low" ? 2 : 5, 2, 0.3), mat(0xa08c89, { roughness: T.rain ? 0.5 : 0.88, shine: !!T.rain, tex: "rock", tm: 7, tn: 1.6, round: true }), rocks.length));
  rocks.forEach(([x, y, z, w, h, r, d], i) => { dummy.position.set(x, y, z); dummy.rotation.set(0, r, 0); dummy.scale.set(w, h, w * d); dummy.updateMatrix(); rm.setMatrixAt(i, dummy.matrix); });
  rm.castShadow = true; rm.receiveShadow = true;
  const trunk = add(new THREE.InstancedMesh(new THREE.CylinderGeometry(0.14, 0.24, 4, 9), mat(0x7a5038, { tex: "bark" }), pines.length));
  const crown = add(new THREE.InstancedMesh(crownGeo([[0, 0.1, 0, 1.9, 1.5, 14, 2.2]], 9), leafMat("pine", 0xffffff, { sway: 0.03 }), pines.length));
  pines.forEach(([x, y, z, k], i) => {
    dummy.position.set(x, y + 2 * k, z); dummy.rotation.set(0, 0, 0.12); dummy.scale.setScalar(k); dummy.updateMatrix(); trunk.setMatrixAt(i, dummy.matrix);
    dummy.position.set(x - 0.3 * k, y + 4.6 * k, z); dummy.updateMatrix(); crown.setMatrixAt(i, dummy.matrix);
  });
  trunk.castShadow = crown.castShadow = true; crown.customDepthMaterial = leafShadow("pine");
  // the boats: a white hull, a mast and a sail, out where the water is open
  for (let n = 0; n < (T.storm ? 0 : 7); n++) { // (in a storm they stay in the harbour)
    const z = (rnd() - 0.5) * 2 * bz, x = coastX(z) - E * (160 + rnd() * 380);
    if (rocks.some((r) => Math.hypot(r[0] - x, r[2] - z) < r[3] + 25)) continue;
    sailBoat(x, seaY, z, rnd() * 6, 30 + rnd() * 50, add);
  }
  // on an open coast (seaview "wide") more of them, each with room to sail its round (ownRnd(): nothing else moves)
  const r = ownRnd(T.seed + 91), many = T.seaview === "wide" ? Math.round(6 + 2 * fill) : 0;
  for (let n = 0; n < 400 && life.boats.length < many; n++) {
    const z = (r() - 0.5) * 2 * bz, x = coastX(z) - E * (120 + r() * 300), R = 25 + r() * 25;
    if (rocks.some((q) => Math.hypot(q[0] - x, q[2] - z) < q[3] + R + 6) || life.boats.some((b) => Math.hypot(b.x - x, b.z - z) < b.r + R + 12)) continue;
    if ([0, 1, 2, 3, 4, 5].some((k) => E * (coastX(z + R * Math.sin(k)) - (x + R * Math.cos(k))) < 30)) continue;
    sailBoat(x, seaY, z, r() * 6, R, add);
  }
}
// a sailing boat that sails slow rounds of radius r about (x, z), by the clock (stepLife())
function sailBoat(x, seaY, z, ph, r, add) {
  const g = new THREE.Group(), heel = new THREE.Group(), sail = new THREE.Group();
  g.add(heel);
  const hull = new THREE.Mesh(hullGeo(2.3, 1.1, 10.5), mat(0xf4f4f0, { roughness: 0.4, shine: true, side: THREE.DoubleSide })); hull.position.y = 0.3; heel.add(hull);
  const deck = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.1, 6), mat(0x9a7a56, { tex: "wood", along: true })); deck.position.y = 0.82; heel.add(deck);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 11, 5), mat(0xd8d8d4)); mast.position.set(0, 6, 1.2); heel.add(mast);
  sail.position.set(0, 1.5, 1.2); heel.add(sail);
  const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.lineTo(0, 9.5); sh.lineTo(-4.2, 0); sh.lineTo(0, 0);
  const main = new THREE.Mesh(new THREE.ShapeGeometry(sh), mat(0xfbfaf4, { side: THREE.DoubleSide })); main.rotation.y = Math.PI / 2; sail.add(main);
  g.traverse((o) => { o.castShadow = true; });
  g.position.set(x, seaY, z); add(g);
  life.boats.push({ g, heel, sail, x, z, y: seaY, ph, r });
}

// red boathouses (sjöbodar) on the shore, each with a short pier out into the water, their doors to the sea
function placeBoathouses(coastX, seaY, free, keep, bz, add) {
  const E = T.sea === "west" ? -1 : 1;
  const red = mat(0x9b2a22, { tex: "boards" }), white = mat(0xf2efe6, { tex: "wood", tn: 0.5 }), wood = mat(0x8a7c6a, { tex: "wood" }), dark = mat(0x3a3434, { tex: "tiles" });
  let n = 0;
  for (let z = -bz; z < bz && n < 14; z += 110 + rnd() * 170) {
    // the first dry spot on the shore, its back on land
    const x = [3, 8, 14].map((d) => coastX(z) + E * d).find((x) => waterAt(x + E * 8, z) == null) ?? coastX(z) + E * 3;
    if (roadDist(x, z) < W / 2 + 25 || !keep.every((k) => (k.x - x) ** 2 + (k.z - z) ** 2 > (k.r + 8) ** 2) || waterAt(x + E * 8, z) != null || (riverLine && T.river.quay && Math.abs(z) < riverLine.w + 60)) continue;
    const y = Math.max(groundY(x, z), seaY + 0.4), g = new THREE.Group();
    const b = (w, h, l, px, py, pz, m) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, l), m); o.position.set(px, py, pz); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
    // the house on its stone foot, a gabled roof, white corners and a double door to the water (−x)
    b(5, 1.2, 6, 0, y - 0.4, 0, mat(0x8d847a, { tex: "rock", tm: 2.5 }));
    b(4.6, 3.2, 5.6, 0, y + 1.8, 0, red);
    [[-2.3, -2.8], [2.3, -2.8], [-2.3, 2.8], [2.3, 2.8]].forEach(([cx, cz]) => b(0.22, 3.2, 0.22, cx, y + 1.8, cz, white));
    b(0.12, 2.2, 2.4, -2.33, y + 1.3, 0, white); b(0.14, 2, 2.1, -2.36, y + 1.25, 0, mat(0x6b1a16));
    const ang = 0.62;
    [-1, 1].forEach((k) => { const r = b(5.6, 0.22, 3.6, 0, y + 4.1, k * 1.45, dark); r.rotation.x = k * ang; });
    const sh = new THREE.Shape(); sh.moveTo(-2.8, 0); sh.lineTo(2.8, 0); sh.lineTo(0, 2.0); sh.lineTo(-2.8, 0);
    const gg = new THREE.ExtrudeGeometry(sh, { depth: 4.6, bevelEnabled: false }); gg.translate(0, 0, -2.3); gg.rotateY(Math.PI / 2);
    const gable = new THREE.Mesh(gg, red); gable.position.y = y + 3.4; gable.castShadow = true; g.add(gable);
    // the pier: planks on posts out over the water, with a rowing boat beside it
    const pl = 12 + rnd() * 8;
    b(pl, 0.16, 2, -2.5 - pl / 2, seaY + 0.9, 0, wood);
    for (let p = 0; p <= pl; p += 3) [-0.9, 0.9].forEach((q) => b(0.22, 2.6, 0.22, -2.5 - p, seaY - 0.3, q, wood));
    const boat = b(1, 1, 1, -6 - rnd() * (pl - 6), seaY + 0.15, 1.9, mat(rnd() < 0.5 ? 0x2f5b8a : 0xf0ede5, { tex: "wood", tn: 0.6, along: true, side: THREE.DoubleSide }));
    boat.geometry = hullGeo(1.4, 0.6, 3.8); boat.rotation.y = Math.PI / 2 + (rnd() - 0.5) * 0.3;
    for (const k of [-0.6, 0.5]) { const q = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.05, 0.24), wood); q.position.set(0, 0.14, k); boat.add(q); }
    { const q = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.04, 2.7), wood); q.position.set(0, -0.06, -0.25); boat.add(q); } // and its floor // the thwarts
    fuse(g);
    g.position.set(x, 0, z); g.rotation.y = (rnd() - 0.5) * 0.25 + (E < 0 ? Math.PI : 0); add(g);
    obstacles.push({ x, z, r: 3.6, kind: "house", hx: 2.5, hz: 3, rot: g.rotation.y });
    keep.push({ x, z, r: 9 }); life.huts.push({ x, z, rot: g.rotation.y });
    n++;
  }
}

// a lighthouse on the granite shore beyond the stage's finish: a white tower with a red band, its gallery and a
// lantern whose beam turns round (life.beacon, stepLife())
function placeLighthouse(coastX, seaY, keep, add) {
  const f = S[T.stage ? Math.min(M - 1, T.fin + Math.round(M * 0.006)) : 0], z = f.z, x = coastX(z) + (T.sea === "west" ? -10 : 10);
  const y = Math.max(groundY(x, z), seaY + 0.5), g = new THREE.Group(), white = mat(0xf2f0ea, { tex: "asphalt", tm: 3, tn: 0.6 }), red = mat(0xb3261e, { roughness: 0.6 });
  const cyl = (r0, r1, h, py, m, seg = 40) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, seg), m); o.position.y = py; o.castShadow = o.receiveShadow = true; g.add(o); return o; };
  cyl(5.5, 6.5, 2.5, y - 0.5, mat(0xa89080, { tex: "rock", round: true }), 14); // the granite it stands on
  cyl(2.2, 2.8, 15, y + 8.2, white);
  cyl(2.25, 2.4, 3, y + 11, T.fogs ? white : red); // (Fårö's is white all over)
  cyl(2.9, 2.9, 0.3, y + 15.85, mat(0x2a2a2a)); // the gallery
  const lantern = cyl(1.4, 1.4, 2.2, y + 17.1, mat(0xfff1c0, { emissive: 0xffd77a, roughness: 0.2, shine: true }), 24);
  lantern.name = "lantern";
  cyl(0.1, 1.7, 1.4, y + 18.9, red, 10);
  // the beam: two long, pale cones from the lamp, turning
  const beam = new THREE.Group(); beam.position.y = y + 17.1; g.add(beam);
  const bm = new THREE.MeshBasicMaterial({ color: 0xfff3c8, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide });
  for (const k of [-1, 1]) { const c = new THREE.Mesh(new THREE.ConeGeometry(4, 60, 12, 1, true), bm); c.rotation.z = k * Math.PI / 2; c.position.x = k * 30; beam.add(c); }
  if (T.storm) beam.scale.set(4.5, 2.6, 2.6); // the beam reaches far through the rain
  g.position.set(x, 0, z); g.name = "lighthouse"; add(g);
  obstacles.push({ x, z, r: 3, kind: "house" });
  keep.push({ x, z, r: 10 });
  life.beacon = beam;
}

// the spectators' and fishers' shapes, each about its own middle (the crowd is drawn as instances: posePeople())
const PEOPLE = {
  legs: () => mergeGeo([[limb(0.115, 0.075, 0.82, -0.105, 0.03, 0), 0x3a4660], [limb(0.115, 0.075, 0.82, 0.105, 0.03, 0), 0x3a4660], [ball(0.075, 0.06, 0.15, -0.105, -0.37, 0.05, 10), 0x2a2420], [ball(0.075, 0.06, 0.15, 0.105, -0.37, 0.05, 10), 0x2a2420]]),
  torso: () => { const g = new THREE.LatheGeometry([[0.001, -0.36], [0.17, -0.36], [0.2, -0.28], [0.19, -0.1], [0.215, 0.1], [0.225, 0.22], [0.19, 0.31], [0.09, 0.36], [0.075, 0.42]].map(([x, y]) => new THREE.Vector2(x, y)), 16); g.scale(1.12, 1, 0.76); return g; },
  head: () => mergeGeo([[ball(0.115, 0.145, 0.13, 0, 0, 0.01), 0xffffff], [ball(0.022, 0.03, 0.035, 0, -0.01, 0.14, 8), 0xf0d8c8], [ball(0.125, 0.12, 0.13, 0, 0.055, -0.03), 0x6a4c34], [limb(0.055, 0.06, 0.16, 0, -0.17, 0), 0xf0e0d4]]),
  hat: () => { const g = mergeGeo([new THREE.LatheGeometry([[0.11, -0.05], [0.128, -0.045], [0.132, 0], [0.122, 0.02], [0.13, 0.04], [0.118, 0.09], [0.085, 0.132], [0.04, 0.152], [0.001, 0.156]].map(([x, y]) => new THREE.Vector2(x, y)), 16), ball(0.045, 0.045, 0.045, 0, 0.185, 0, 8)]); g.translate(0, -0.13, 0); return g; },
  arm: () => { const g = limb(0.075, 0.05, 0.62, 0, -0.26, 0); return g; }
};
// a boat's hull, w wide, h high and l long: pointed at the bow (+z), rounded under the water
function hullGeo(w, h, l) {
  const pos = [], idx = [], N = 16, K = 8;
  for (let i = 0; i <= N; i++) { const u = i / N, b = (u < 0.55 ? 0.82 + 0.18 * Math.sin(u / 0.55 * Math.PI / 2) : Math.cos((u - 0.55) / 0.45 * Math.PI / 2) ** 0.8) * w / 2; for (let k = 0; k <= K; k++) { const a = k / K * Math.PI; pos.push(-Math.cos(a) * b, h * (0.5 + 0.12 * u * u) - Math.sin(a) ** 0.7 * h, (u - 0.45) * l); } }
  for (let i = 0; i < N; i++) for (let k = 0; k < K; k++) { const A = i * (K + 1) + k, B = A + K + 1; idx.push(A, B, A + 1, A + 1, B, B + 1); }
  for (let k = 1; k < K; k++) idx.push(0, k, k + 1); // the flat stern
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
// a piece of Gotland's dry-stone wall, `len` along z: courses of rounded stones, within the box the car bumps into
function wallGeo(len) {
  const r = ownRnd(77), list = [];
  for (let y = 0; y < 3; y++) for (let z = -len / 2; z < len / 2;) { const l = 0.3 + r() * 0.4, g = boulderGeo(1, 1 + Math.floor(r() * 9), 0.3), f = 0.75 + r() * 0.4; g.scale(0.44 - y * 0.05, 0.2, l * 0.62); g.translate((r() - 0.5) * 0.06, -0.3 + y * 0.3, z + l / 2); list.push([g, new THREE.Color(0xb4ad9e).multiplyScalar(f)]); z += l; }
  return mergeGeo(list);
}
// the ice of a small lake: the big lake's drawing, a piece as wide as this one
function iceMapFor(r) { const t = iceTex(); t.repeat.set(r / 25, r / 25); return t; }

// the many small beams of fences, posts and bales: plain boxes at low quality
const beamBox = (w, h, d, r) => (SETTINGS.quality === "low" ? new THREE.BoxGeometry(w, h, d) : roundBox(w, h, d, r));
const cc2 = new THREE.Color();
// A square straw bale, l metres along z: its sides bulge a little between the two strings that hold it, with rime or
// snow on top in winter. (one shape for all of them, drawn as instances; a plain box with strings at low quality)
function baleGeo(w, h, l) {
  const low = SETTINGS.quality === "low", b = low ? new THREE.BoxGeometry(w, h, l) : roundBox(w, h, l, 0.05), p = b.attributes.position, at = l * 0.24, list = [[b, 0xffffff]];
  if (!low) for (let i = 0; i < p.count; i++) { const k = 1 + 0.03 * Math.cos(p.getZ(i) / l * Math.PI); p.setX(i, p.getX(i) * k); }
  for (const z of [-at, at]) { const s = new THREE.BoxGeometry(w + (low ? 0.012 : 0.05), h + 0.012, 0.018); s.translate(0, 0, z); list.push([s, 0x8a5a34]); }
  const g = mergeGeo(list), P = g.attributes.position, N = g.attributes.normal, C = g.attributes.color;
  if (T.winter) for (let i = 0; i < b.index.count; i++) if (N.getY(i) > 0.7 && P.getY(i) > 0) C.setXYZ(i, 1.12, 1.24, 1.62); // (against the straw's own yellow)
  return g;
}
const baleMat = () => mat(T.winter ? 0xe0c078 : 0xdfc277, { tex: "straw", tn: 1.1, vertexColors: true });
const baleTint = (im, i) => { const k = Math.sin(i * 12.9898) * 43758.5, f = k - Math.floor(k); im.setColorAt(i, cc2.setRGB(0.86 + f * 0.2, 0.86 + f * 0.18, 0.84 + f * 0.14)); }; // no two quite the same
// an animal's groups, for the models that take the simple shapes' place as soon as they have loaded (models.js)
function beast(g, kind, legs, head, tint) { g.userData.beast = { kind, legs, head, tint }; if (typeof dressAnimal === "function") dressAnimal(g); }
function elk(x, z, r, y = 0) {
  const g = new THREE.Group(), head = new THREE.Group(), legs = [], coat = mat(0xffffff, { vertexColors: true, tex: "fur", tn: 1.5 });
  const put = (geo, to) => { const o = new THREE.Mesh(geo, coat); o.castShadow = true; to.add(o); return o; };
  const br = 0x55392a, dk = 0x3a271c, lt = 0x8d7763, horn = 0xb79f78;
  // a deep chest with the hump over the shoulders, a slimmer hind part and a short tail
  put(mergeGeo([[ball(0.52, 0.66, 0.85, 0, 2.2, 0.5, 20), br], [ball(0.47, 0.56, 1, 0, 2.18, -0.35, 20), br], [ball(0.45, 0.52, 0.52, 0, 2.22, -0.92, 18), br], [ball(0.24, 0.32, 0.6, 0, 2.72, 0.62, 14), dk], [ball(0.08, 0.17, 0.08, 0, 2.2, -1.42, 8), dk]]), g);
  [[-0.29, 0.8], [0.29, 0.8], [-0.28, -0.95], [0.28, -0.95]].forEach(([lx, lz], i) => {
    const l = new THREE.Group(), back = i > 1 ? -0.07 : 0; l.position.set(lx, 1.8, lz); g.add(l); legs.push(l);
    put(mergeGeo([[limb(0.22, 0.12, 1, 0, -0.32, 0), br], [limb(0.1, 0.07, 0.95, 0, -1.2, back), lt], [ball(0.09, 0.08, 0.13, 0, -1.73, back + 0.05, 8), 0x1e1712]]), l);
  });
  // the neck, head and antlers turn round the top of the shoulders, down to graze
  head.position.set(0, 2.6, 1.2); g.add(head);
  const neck = limb(0.27, 0.36, 1.1); neck.rotateX(0.85); neck.translate(0, 0.18, 0.12);
  const parts = [[neck, br], [ball(0.21, 0.24, 0.36, 0, 0.62, 0.62), br], [ball(0.16, 0.19, 0.42, 0, 0.5, 0.98), br], [ball(0.17, 0.17, 0.2, 0, 0.42, 1.3), lt], [ball(0.05, 0.24, 0.07, 0, 0.12, 0.72, 8), dk]];
  for (const k of [-1, 1]) {
    const ear = ball(0.06, 0.2, 0.09, 0, 0, 0, 10); ear.rotateZ(-k * 0.9); ear.translate(k * 0.3, 0.84, 0.45); parts.push([ear, br], [ball(0.035, 0.035, 0.035, k * 0.18, 0.7, 0.8, 8), 0x0c0a08]);
    // a broad antler: a palm with fingers along its edge
    const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.lineTo(0.28, -0.06);
    for (let i = 0; i <= 5; i++) { const a = -0.5 + i * 0.38, R = 0.66 + (i === 0 ? 0.1 : 0); sh.lineTo(0.3 + Math.cos(a) * R * 0.62, Math.sin(a) * R * 0.62); sh.lineTo(0.3 + Math.cos(a + 0.12) * R, Math.sin(a + 0.12) * R); sh.lineTo(0.3 + Math.cos(a + 0.24) * R * 0.62, Math.sin(a + 0.24) * R * 0.62); }
    sh.lineTo(0.2, 0.1); sh.lineTo(0, 0);
    const an = new THREE.ExtrudeGeometry(sh, { depth: 0.05, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 2 }); an.rotateX(-1.15); if (k < 0) an.rotateY(Math.PI).rotateX(0); an.rotateZ(k * 0.35); an.translate(k * 0.12, 0.88, 0.5); parts.push([an, horn]);
  }
  put(mergeGeo(parts), head);
  g.position.set(x, y, z); g.rotation.y = r; world.add(g);
  g.scale.setScalar(0.78); beast(g, "elk", legs, head, 0xffffff);
  const o = { x, z, r: 1.4, kind: "elk" }; obstacles.push(o);
  return { g, o, legs, head };
}

function reindeer(x, z, r, y, n) {
  const g = new THREE.Group(), head = new THREE.Group(), legs = [], coat = mat(0xffffff, { vertexColors: true, tex: "fur", tn: 1.5 });
  const put = (geo, to) => { const o = new THREE.Mesh(geo, coat); o.castShadow = true; to.add(o); return o; };
  const m = n % 3 ? 0x7d6b58 : 0x9a8c7a, light = 0xe0d9cc, d = 0x3a2e24, horn = 0xbca67e;
  put(mergeGeo([[ball(0.31, 0.37, 0.55, 0, 1.24, 0.3, 18), m], [ball(0.3, 0.34, 0.6, 0, 1.24, -0.28, 18), m], [ball(0.27, 0.25, 0.62, 0, 1.06, 0, 16), light], [ball(0.08, 0.13, 0.07, 0, 1.3, -0.88, 8), light]]), g);
  [[-0.18, 0.5], [0.18, 0.5], [-0.18, -0.55], [0.18, -0.55]].forEach(([lx, lz]) => {
    const l = new THREE.Group(); l.position.set(lx, 1.05, lz); g.add(l); legs.push(l);
    put(mergeGeo([[limb(0.13, 0.065, 0.62, 0, -0.2, 0), m], [limb(0.055, 0.04, 0.52, 0, -0.72, 0), d], [ball(0.065, 0.045, 0.09, 0, -1.0, 0.03, 8), 0x1a1512]]), l);
  });
  head.position.set(0, 1.5, 0.75); g.add(head);
  const neck = limb(0.14, 0.2, 0.72); neck.rotateX(0.7); neck.translate(0, 0.12, 0.03);
  const parts = [[neck, light], [ball(0.12, 0.14, 0.22, 0, 0.42, 0.34), m], [ball(0.085, 0.095, 0.2, 0, 0.36, 0.56), m], [ball(0.07, 0.07, 0.07, 0, 0.34, 0.72, 8), light]];
  // antlers: two curved branches with a few tines
  const rod = (ax, ay, az, bx, by, bz, w) => { const v = new V3(bx - ax, by - ay, bz - az), q = new THREE.CylinderGeometry(w * 0.7, w, v.length(), 7); q.applyMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new V3(0, 1, 0), v.normalize()))); q.translate((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2); parts.push([q, horn]); };
  for (const k of [-1, 1]) {
    const e = ball(0.03, 0.1, 0.05, 0, 0, 0, 8); e.rotateZ(-k); e.translate(k * 0.17, 0.5, 0.22); parts.push([e, m], [ball(0.022, 0.022, 0.022, k * 0.1, 0.46, 0.46, 6), 0x0c0a08]);
    const P = [[0.06, 0.54, 0.28], [0.18, 0.82, 0.1], [0.3, 1.12, -0.02], [0.33, 1.42, 0.08], [0.25, 1.66, 0.26]];
    for (let i = 0; i < 4; i++) rod(k * P[i][0], P[i][1], P[i][2], k * P[i + 1][0], P[i + 1][1], P[i + 1][2], 0.03 - i * 0.004);
    rod(k * 0.08, 0.6, 0.26, k * 0.1, 0.72, 0.56, 0.02); rod(k * 0.3, 1.12, -0.02, k * 0.36, 1.28, -0.22, 0.018); rod(k * 0.33, 1.42, 0.08, k * 0.42, 1.62, 0.02, 0.016); rod(k * 0.3, 1.55, 0.18, k * 0.36, 1.74, 0.24, 0.014);
  }
  put(mergeGeo(parts), head);
  g.position.set(x, y, z); g.rotation.y = r; world.add(g);
  beast(g, "reindeer", legs, head, [0xffffff, 0xe6ddd2, 0xd2c4b6, 0xfff8ee][n % 4]);
  const o = { x, z, r: 0.9, kind: "elk", m: 120 }; obstacles.push(o); // a reindeer weighs a quarter of a moose
  return { g, o, legs, head };
}

function riverByBridge(bridge, up, river, wet) {
  const spans = [];
  for (let i = 0; i < M; i++) if (wet[i] && !wet[(i + M - 1) % M]) { let n = 0; while (wet[(i + n) % M] && n < M) n++; spans.push(i + (n >> 1)); }
  const at = spans[bridge];
  if (at === undefined) { console[T.own ? "warn" : "error"]("No bridge " + bridge + " on " + T.key); return null; }
  const P = river.pts, s = S[at % M];
  let j = 0, b = 1e18;
  P.forEach((q, k) => { const d = (q.x - s.x) ** 2 + (q.z - s.z) ** 2; if (d < b) { b = d; j = k; } });
  // upstream is where the water comes from: the higher end
  const dir = P[0].y >= P[P.length - 1].y ? -1 : 1, k = Math.max(1, Math.min(P.length - 2, j + dir * Math.round(up / 10)));
  const q = P[k], a = P[k - 1], c = P[k + 1], l = Math.hypot(c.x - a.x, c.z - a.z), rx = (c.x - a.x) / l, rz = (c.z - a.z) / l;
  return { s, q, rx, rz };
}

function placeCanalLock(L, river, wet, add) {
  const at = riverByBridge(L.bridge, L.up, river, wet);
  if (!at) return;
  const { q, rx, rz } = at;
  const lock = add(new THREE.Group());
  lock.name = "canalLock";
  lock.position.set(q.x, q.y, q.z); lock.rotation.y = Math.atan2(rx, rz);
  const stone = mat(0x6c6e72, { tex: "rock", tm: 3 }), coping = mat(0x989185, { tex: "asphalt" }), iron = mat(0x273b3b, { roughness: 0.5 }), timber = mat(0x4f3d30, { tex: "wood" }), red = mat(0x8e3832);
  const amber = mat(0xffc15c, { emissive: 0xff982e, emissiveIntensity: 1.4 });
  const box = new THREE.BoxGeometry(1, 1, 1);
  const block = (w, h, len, x, y, z, material) => {
    const m = new THREE.Mesh(box, material);
    m.scale.set(w, h, len); m.position.set(x, y, z); lock.add(m);
    return m;
  };
  // The chamber and its two mitre gates sit in the existing water, away from the driving surface.
  for (const k of [-1, 1]) {
    block(2.4, 5, 44, k * 6.4, 0.25, 0, stone);
    block(2.7, 0.35, 44, k * 6.4, 2.8, 0, coping);
    for (const z of [-18, 18]) {
      block(5.65, 4, 0.5, k * 2.6, 0.35, z + 0.85, timber).rotation.y = k * 0.315;
      block(5.65, 0.22, 0.68, k * 2.6, 2.38, z + 0.85, red).rotation.y = k * 0.315;
      block(0.5, 1.35, 0.5, k * 6.4, 3.55, z, iron);
      block(0.46, 0.35, 0.46, k * 6.4, 4.35, z, amber);
    }
  }
}

// the waterfall: where it stands (life.falls { x, z, y, h, ... } for its animation and roar) and its meshes
const FALLS_ROAR = 190; // metres: how far away the waterfall is heard
function placeFalls(F, river, wet, keep, add) {
  const at = riverByBridge(F.bridge || 0, F.up || 60, river, wet);
  if (!at) return;
  const { s, q, rx, rz } = at;
  // the bank where the land rises most
  const land = (sd) => { let y = 0; for (const d of [40, 70, 100]) y += groundY(q.x - rz * sd * d, q.z + rx * sd * d); return y; };
  const side = land(1) >= land(-1) ? 1 : -1, nx = -rz * side, nz = rx * side; // (nx, nz): from the river to the rock
  const h = F.h || 24, wy = q.y, wd = river.w;
  const bank = wd + (F.bank ?? 3); // a negative offset lets the face spill straight into the river
  const x0 = q.x + nx * bank, z0 = q.z + nz * bank;
  // the face looks at the bridge, so you see the water fall as you cross; the rock reaches back away from it
  const face = Math.atan2(s.x - x0, s.z - z0), bx = -Math.sin(face), bz = -Math.cos(face), RW = 34, RL = 80;
  for (const d of [12, 34, 58]) keep.push({ x: x0 + bx * d, z: z0 + bz * d, r: 22 });
  for (const d of [6, 16, 28]) obstacles.push({ x: x0 + bx * d, z: z0 + bz * d, r: 10, kind: "rock" });

  const grp = add(new THREE.Group()); grp.position.set(x0, wy, z0); grp.rotation.y = face; // local +z: towards the bridge
  // the rock: a ledge h metres high at its face that slopes back down into the land, its sides falling away, and
  // a channel down its middle where the stream runs to the edge
  const n3 = (x, y, z) => Math.sin(x * 1.7 + y * 0.9) * Math.cos(z * 1.3 - y * 0.6) + 0.5 * Math.sin(x * 3.1 - z * 2.3 + y * 1.9);
  const topY = (x, z) => { // z from 0 (the edge) back to −RL
    const back = Math.min(1, -z / RL), side = Math.min(1, Math.abs(x) / (RW / 2));
    return h * (1 - back ** 1.4) * (1 - side ** 5) - 1.3 * Math.exp(-((x / 2.6) ** 2)) * (1 - back) + 0.9 * n3(x * 0.2, 0, z * 0.2) * side;
  };
  const I = 14, J = 16, pos = [], col = [], idx = [], dark = new THREE.Color(T.winter ? 0x6a6872 : 0x4d4a46), mid = new THREE.Color(T.winter ? 0xa9a8b4 : 0x77726a);
  const heath = new THREE.Color(T.winter ? 0xeef2f8 : T.autumn ? 0x8a5a34 : 0x6b7040), moss = new THREE.Color(T.winter ? 0xd8e0ea : 0x5d6b3a), wetC = new THREE.Color(F.frozen ? 0x9fc4dc : 0x2e3033);
  const vtx = (x, y, z, c) => { pos.push(x, y, z); col.push(c.r, c.g, c.b); return pos.length / 3 - 1; };
  // the top: a grid; then the face and the sides as skirts from its rim down into the ground
  const top = [];
  for (let j = 0; j <= J; j++) for (let i = 0; i <= I; i++) {
    const x = (i / I - 0.5) * RW * (1 + 0.15 * (j / J)), z = -((j / J) ** 1.2) * RL, y = Math.max(0, topY(x, z));
    top.push(vtx(x, y, z, (y < 3 ? heath : j < 2 ? moss : n3(x, 1, z) > 0.2 ? moss : heath).clone().multiplyScalar(0.9 + 0.1 * n3(x, 2, z))));
  }
  for (let j = 0; j < J; j++) for (let i = 0; i < I; i++) { const A = j * (I + 1) + i; idx.push(top[A], top[A + 1], top[A + I + 1], top[A + 1], top[A + I + 2], top[A + I + 1]); }
  const rim = []; // the rim, round from the face's left corner along the face, up the right side and back down the left
  for (let i = 0; i <= I; i++) rim.push(top[i]);
  for (let j = 1; j <= J; j++) rim.push(top[j * (I + 1) + I]);
  for (let j = J - 1; j >= 1; j--) rim.push(top[j * (I + 1)]);
  const P3 = (k) => [pos[k * 3], pos[k * 3 + 1], pos[k * 3 + 2]];
  const skirt = rim.map((k, n) => {
    const [x, y, z] = P3(k), onFace = n <= I, rows = [];
    // a face of rock in rows down to the foot, rough and leaning back a little
    for (let r = 1; r <= 4; r++) {
      const f = r / 4, yy = y * (1 - f) - 3 * f, out = onFace ? 0.6 * n3(x * 0.5, yy * 0.4, 0) - 0.15 * (y - yy) * 0.1 : 0;
      const c = onFace && Math.abs(x) < 4.5 ? wetC : n3(x, yy * 0.7, z) > 0.25 ? dark : mid;
      rows.push(vtx(x + (onFace ? 0 : Math.sign(x) * 0.6 * f), yy, z + out + (onFace ? 0.4 * f : 0), c.clone()));
    }
    return [k, ...rows];
  });
  for (let n = 0; n < skirt.length - 1; n++) for (let r = 0; r < 4; r++) {
    const a1 = skirt[n][r], b1 = skirt[n + 1][r], a2 = skirt[n][r + 1], b2 = skirt[n + 1][r + 1];
    idx.push(a1, a2, b1, b1, a2, b2);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(idx); geo.computeVertexNormals();
  const rock = new THREE.Mesh(geo, mat(0xffffff, { vertexColors: true, side: THREE.DoubleSide, tex: "rock", tm: 6, tn: 1.8, round: true, roughness: 0.48, shine: true })); rock.castShadow = rock.receiveShadow = true; grp.add(rock);
  const edge = topY(0, 0);
  if (F.frozen) { frozenFalls(F, grp, edge, wy, x0, z0, topY, RL); life.falls = { x: x0, z: z0, y: wy, h: edge, grp, sheets: [], foam: [], mist: [], side, frozen: true }; return; }

  // the water: a sheet that leaves the edge and curves out as it falls, a texture of streaks running down it
  let r0 = 4242; const rr = () => ((r0 = (r0 * 16807) % 2147483647) / 2147483647); // its own numbers: rnd() stays the world's
  const cv = streaks(rr);
  const sheets = [];
  for (const [wdt, out, op, sp] of [[6.5, 0.2, 0.85, 1], [8, 0.9, 0.45, 1.45]]) {
    const tex = new THREE.CanvasTexture(cv); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(1, edge / 14);
    const sg = new THREE.PlaneGeometry(wdt, edge + 1.5, 4, 24), sp2 = sg.attributes.position;
    for (let i = 0; i < sp2.count; i++) {
      const y = sp2.getY(i) + (edge + 1.5) / 2, fall = Math.max(0, (edge - y) / edge); // 0 at the edge, 1 at the pool
      const x = sp2.getX(i) * (1 + 0.35 * fall);
      sp2.setXYZ(i, x, y - 0.9, out + 0.3 + 3.4 * Math.sqrt(fall) - 0.6 * fall);
    }
    sg.computeVertexNormals();
    const m = new THREE.Mesh(sg, mat(0xffffff, { map: tex, emissive: 0x6f8a98, roughness: 0.25, transparent: true, opacity: op, side: THREE.DoubleSide, depthWrite: false }));
    grp.add(m); sheets.push({ tex, sp });
  }
  // the stream on top, running down its channel to the edge (its texture runs too)
  const sg2 = new THREE.PlaneGeometry(4.2, RL * 0.8, 1, 16), q2 = sg2.attributes.position;
  for (let i = 0; i < q2.count; i++) { const x = q2.getX(i), z = -(q2.getY(i) + RL * 0.4); q2.setXYZ(i, x, Math.max(0.3, topY(x * 0.3, z)) + 0.12, z); }
  sg2.computeVertexNormals();
  const tex2 = new THREE.CanvasTexture(cv); tex2.wrapS = tex2.wrapT = THREE.RepeatWrapping; tex2.repeat.set(1, 3);
  grp.add(new THREE.Mesh(sg2, mat(0x9cc8dc, { map: tex2, roughness: 0.15, shine: true, side: THREE.DoubleSide })));
  sheets.push({ tex: tex2, sp: -0.35 });
  // the pool: foam that swells and fades, and mist rising out of it
  const softT = softDot(), foam = [];
  // the plunge pool at the foot, running into the river
  const pool = new THREE.Mesh(new THREE.CircleGeometry(8, 24), waterMat(new THREE.Color(T.river.col).multiplyScalar(0.7), { side: THREE.FrontSide }));
  pool.rotation.x = -Math.PI / 2; pool.scale.set(1, 0.75, 1); pool.position.set(0, Math.max(0, groundY(x0, z0) - wy) + 0.08, 4); grp.add(pool);
  for (let i = 0; i < 3; i++) {
    const f = new THREE.Mesh(new THREE.CircleGeometry(1, 20), new THREE.MeshBasicMaterial({ map: foamDot(), transparent: true, opacity: 0.8, depthWrite: false }));
    f.rotation.x = -Math.PI / 2; f.position.set(0, pool.position.y + 0.05 + i * 0.02, 4.2); grp.add(f); foam.push(f);
  }
  const mist = [];
  for (let i = 0; i < 9; i++) {
    const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: softT, transparent: true, opacity: 0, depthWrite: false }));
    grp.add(m); mist.push({ m, ph: i / 9, dx: (rr() - 0.5) * 5 });
  }
  life.falls = { x: x0, z: z0, y: wy, h: edge, grp, sheets, foam, mist, side };
}
// falling water: white and blue streaks running down (r: the caller's own random numbers)
function streaks(r) {
  const cv = document.createElement("canvas"); cv.width = 64; cv.height = 256;
  const g = cv.getContext("2d"); g.fillStyle = "#cfe6f0"; g.fillRect(0, 0, 64, 256);
  for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(${r() < 0.5 ? "255,255,255" : "120,170,195"},${0.25 + r() * 0.6})`; g.fillRect(r() * 64, r() * 256, 1 + r() * 3, 20 + r() * 90); }
  return cv;
}
let foamT;
function foamDot() {
  if (foamT) return foamT;
  const size = 64, patches = cloudNoise(size, 6, 4, 137), cells = cloudNoise(size, 18, 3, 83), data = new Uint8Array(size * size * 4);
  const ramp = THREE.MathUtils.smoothstep;
  for (let i = 0; i < patches.length; i++) {
    const r = Math.hypot(i % size - 31.5, Math.floor(i / size) - 31.5) / 32;
    const edge = 1 - ramp(r + (patches[i] - 0.5) * 0.26, 0.25, 1);
    data.set([249, 253, 255, 255 * edge * ramp(patches[i] * 0.68 + cells[i] * 0.32, 0.27, 0.68)], 4 * i);
  }
  return (foamT = dataTex(data, size, size));
}
// a soft white dot for mist
function softDot() {
  const cv = document.createElement("canvas"); cv.width = cv.height = 64;
  const g = cv.getContext("2d"), k = g.createRadialGradient(32, 32, 2, 32, 32, 32);
  k.addColorStop(0, "rgba(255,255,255,0.9)"); k.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = k; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(cv);
}
// ---------- an open lake, a midsummer party and mist (Dalsland) ----------
// The open big lake (lake in LEVELS): its water, the causeway the road runs on (its stone sides, drawn at the very height
// the car stands on, groundY(); the land's own coarse mesh lies under them), reeds and water lilies where it is
// shallow, and canoes. Returns the map's lake. It uses ownRnd(), so nothing else moves.
function* openLake({ dam, lakeK, openK, iceY, w, isles, keep }, add) {
  const r = ownRnd(T.seed + 5), low = SETTINGS.quality === "low";
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
  S.forEach((s, i) => { if (dam[i]) { x0 = Math.min(x0, s.x); x1 = Math.max(x1, s.x); z0 = Math.min(z0, s.z); z1 = Math.max(z1, s.z); } });
  x0 -= w * 1.3; x1 += w * 1.3; z0 -= w * 1.3; z1 += w * 1.3;
  // the water: a sheet a little larger than the lake, its edge under the bank
  const C = 16, nx = Math.ceil((x1 - x0) / C) + 1, nz = Math.ceil((z1 - z0) / C) + 1, k = new Float32Array(nx * nz), pos = [], idx = [];
  for (let j = 0; j < nz; j++, yield) for (let i = 0; i < nx; i++) { const x = x0 + i * C, z = z0 + j * C; pos.push(x, iceY, z); k[j * nx + i] = openK(x, z); }
  for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j * nx + i; if (Math.max(k[a], k[a + 1], k[a + nx], k[a + nx + 1]) > 0) idx.push(a, a + nx, a + 1, a + 1, a + nx, a + nx + 1); }
  const wg = new THREE.BufferGeometry(); wg.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); wg.setIndex(idx); wg.computeVertexNormals();
  const water = mirrorWater(add(new THREE.Mesh(wg, waterMat(T.lake.col || 0x24465c))), iceY); water.name = "openLake"; water.receiveShadow = true;
  // the causeway: from the verge's edge down into the water, grass at the top and then stones
  const D = [3.3, 4.6, 6, 7.6, 9.4, 11.5, 14], grass = new THREE.Color(T.berm), stone = new THREE.Color(0x8b867d), dark = new THREE.Color(0x4a4a48), c = new THREE.Color();
  for (const side of [-1, 1]) {
    const p = [], col = [], ix = [], n = D.length; let row = 0;
    for (let i = 1; i < M - 1; i++) {
      if (!dam[i] && !dam[i - 1] && !dam[i + 1]) { row = 0; continue; }
      if (i % 20 === 0) yield;
      const s = S[i];
      D.forEach((d, j) => {
        const o = (W / 2 + d) * side, x = s.x + s.nx * o, z = s.z + s.nz * o, end = 1 - Math.min(1, openK(x, z) * 4); // (where the shore begins it sinks into the land)
        const y = j ? groundY(x, z) + 0.05 - (j === n - 1 ? 1.5 : 1.2 * end) : s.y - 0.02;
        p.push(x, y, z);
        c.copy(grass).lerp(stone, Math.min(1, j * 0.55)).lerp(dark, Math.max(0, Math.min(1, (iceY + 0.35 - y) * 1.6))).multiplyScalar(0.9 + r() * 0.2); col.push(c.r, c.g, c.b);
      });
      if (row++) { const B = p.length / 3 - n, A = B - n; for (let j = 0; j < n - 1; j++) ix.push(A + j, B + j, A + j + 1, A + j + 1, B + j, B + j + 1); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); g.setIndex(ix); g.computeVertexNormals();
    const m = add(new THREE.Mesh(g, mat(0xffffff, { vertexColors: true, tex: "rock", tm: 2.6, tn: 1.6, round: true, side: THREE.DoubleSide }))); m.name = "causeway"; m.receiveShadow = true;
  }
  // big stones along the waterline of the causeway (small things in the water: nothing to bump into)
  const on = []; for (let i = 0; i < M; i++) if (dam[i]) on.push(i);
  const rocks = [], reeds = [], pads = [];
  yield;
  for (const i of on) for (const side of [-1, 1]) for (let q = 0; q < 2; q++) {
    const s = S[i], o = (W / 2 + 7.4 + r() * 2.6) * side, x = s.x + s.nx * o + (r() - 0.5) * 2, z = s.z + s.nz * o + (r() - 0.5) * 2, y = groundY(x, z);
    if (y < iceY + 0.4 && y > iceY - 1.6) rocks.push([x, y, z, 0.35 + r() * 0.6]);
  }
  const rm = add(new THREE.InstancedMesh(boulderGeo(low ? 1 : 2, 4), mat(0x827d75, { tex: "rock", tm: 2, round: true }), rocks.length)); rm.name = "causewayStones";
  rocks.forEach(([x, y, z, q], i) => { dummy.position.set(x, y + q * 0.25, z); dummy.rotation.set(r(), r() * 6, r()); dummy.scale.set(q * 1.2, q * 0.8, q); dummy.updateMatrix(); rm.setMatrixAt(i, dummy.matrix); });
  rm.receiveShadow = true;
  // reeds and lilies grow in beds: where a slow pattern of the place is high, in the shallows
  for (let q = 0; q < (T.storm || T.floes ? 0 : low ? 8000 : 24000); q++) { // (none on a stormy fjord)
    if (q % 500 === 0) yield;
    const i = on[Math.floor(r() * on.length)], s = S[i], o = (q % 3 ? w * (0.65 + r() * 0.5) : W / 2 + 9 + r() * 5) * (r() < 0.5 ? -1 : 1), x = s.x + s.nx * o + (r() - 0.5) * 3, z = s.z + s.nz * o + (r() - 0.5) * 3, bed = Math.sin(x * 0.041 + 1) + Math.sin(z * 0.037 - x * 0.013);
    if (Math.abs(bed) < 0.7 || !(lakeK(x, z) > 0)) continue;
    const y = groundY(x, z);
    if (bed > 0 ? y < iceY - 0.2 && y > iceY - 1.5 && reeds.length < 2600 : y < iceY - 0.7 && y > iceY - 2.7 && pads.length < 1800) (bed > 0 ? reeds : pads).push([x, z, 0.7 + r() * 0.6, r() * 6]);
  }
  const blades = []; for (let q = 0; q < 6; q++) { const g = new THREE.ConeGeometry(0.035, 2.1, 3, 1, true); g.translate(0, 0.85, 0); g.rotateZ((r() - 0.5) * 0.22); g.rotateY(r() * 6); g.translate((r() - 0.5) * 0.9, 0, (r() - 0.5) * 0.9); blades.push(g); }
  const reed = add(new THREE.InstancedMesh(mergeGeo(blades), mat(0x7d8a45, { side: THREE.DoubleSide }), reeds.length)); reed.name = "reeds";
  reeds.forEach(([x, z, q, a], i) => { dummy.position.set(x, iceY - 0.3, z); dummy.rotation.set(0, a, 0); dummy.scale.set(1, q, 1); dummy.updateMatrix(); reed.setMatrixAt(i, dummy.matrix); });
  const pg = new THREE.CircleGeometry(0.3, 12, 0.25, 5.9); pg.rotateX(-Math.PI / 2);
  const pad = add(new THREE.InstancedMesh(pg, mat(0x3f7040, { roughness: 0.55 }), pads.length)); pad.name = "lilies";
  const flower = add(new THREE.InstancedMesh(new THREE.ConeGeometry(0.13, 0.16, 7, 1, true).rotateX(Math.PI), mat(0xffffff, { side: THREE.DoubleSide }), Math.ceil(pads.length / 5)));
  pads.forEach(([x, z, q, a], i) => {
    dummy.position.set(x, iceY + 0.03, z); dummy.rotation.set(0, a, 0); dummy.scale.setScalar(q); dummy.updateMatrix(); pad.setMatrixAt(i, dummy.matrix);
    if (i % 5 === 0) { dummy.position.y = iceY + 0.13; dummy.scale.setScalar(1); dummy.updateMatrix(); flower.setMatrixAt(i / 5, dummy.matrix); }
  });
  // canoes on slow rounds, two people paddling in each (life.boats: placed by the clock, the same for every player)
  yield;
  const wood = mat(0x9a7a56, { tex: "wood" }), coat = [0xd8322b, 0x1f4f8a, 0xe0b23c, 0x2f5a3a];
  for (let q = 0, n = 0; !T.storm && !T.floes && q < 400 && n < 5; q++) {
    const s = S[on[Math.floor((0.12 + 0.76 * r()) * on.length)]], R = 14 + r() * 14, o = (R + 20 + r() * w * 0.2) * (n % 2 ? 1 : -1), x = s.x + s.nx * o, z = s.z + s.nz * o;
    let ok = !life.boats.some((b) => Math.hypot(b.x - x, b.z - z) < 90);
    for (let a = 0; ok && a < 6.28; a += 0.5) if (lakeK(x + Math.cos(a) * (R + 5), z + Math.sin(a) * (R + 5)) < 0.75) ok = false;
    if (!ok) continue;
    const g = new THREE.Group(), heel = new THREE.Group(); g.add(heel);
    const hull = new THREE.Mesh(canoeGeo(), mat([0xb3261e, 0x2f6a4a, 0xd9b23c][n % 3], { roughness: 0.45, shine: true, side: THREE.DoubleSide })); hull.position.y = 0.32; heel.add(hull);
    [-1.2, 1.3].forEach((pz, j) => {
      const body = new THREE.Mesh(PEOPLE.torso(), mat(coat[(n + j * 2) % 4], { tex: "fur" })); body.position.set(0, 0.66, pz); heel.add(body);
      const head = new THREE.Mesh(PEOPLE.head(), mat(0xe0ac87, { vertexColors: true })); head.position.set(0, 1.2, pz + 0.02); heel.add(head);
      const pd = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.5, 5), wood); pd.position.set(j ? 0.42 : -0.42, 0.62, pz + 0.35); pd.rotation.z = j ? 0.35 : -0.35; heel.add(pd);
      const bl = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.4, 0.17), wood); bl.position.set(j ? 0.7 : -0.7, -0.05, pz + 0.35); bl.rotation.z = j ? 0.35 : -0.35; heel.add(bl);
    });
    g.traverse((m) => { m.castShadow = true; }); g.name = "canoe"; g.position.set(x, iceY, z); add(g);
    life.boats.push({ g, heel, sail: new THREE.Group(), x, z, y: iceY, ph: r() * 6, r: R, canoe: true }); n++;
  }
  const pts = [];
  for (let z = z0; z <= z1; z += 12, yield) for (let x = x0; x <= x1; x += 12) if (waterAt(x, z) === iceY) pts.push([x, z]);
  return { pts, cell: 12, open: true };
}
// a canoe's hull, 5 m long: pointed and swept up at both ends
function canoeGeo() {
  const pos = [], idx = [], N = 18, K = 8;
  for (let i = 0; i <= N; i++) {
    const u = i / N * 2 - 1, b = 0.44 * Math.max(0.02, 1 - Math.abs(u) ** 2.6), up = 0.26 * Math.abs(u) ** 4;
    for (let k = 0; k <= K; k++) { const a = k / K * Math.PI; pos.push(-Math.cos(a) * b, up * (1 - Math.sin(a) * 0.6) - Math.sin(a) ** 0.7 * 0.4, u * 2.5); }
  }
  for (let i = 0; i < N; i++) for (let k = 0; k < K; k++) { const A = i * (K + 1) + k, B = A + K + 1; idx.push(A, B, A + 1, A + 1, B, B + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
// the lake's islands: a rim of rock and a clump of pines and spruces (out in the water, where no car comes)
function placeIsles(isles, add) {
  const r = ownRnd(T.seed + 9), tr = [], rk = [];
  for (const is of isles) {
    for (let j = 0; j < 22; j++) { const a = r() * 6.28, d = Math.sqrt(r()) * (is.r + 6), x = is.x + Math.cos(a) * d, z = is.z + Math.sin(a) * d; if (waterAt(x, z) == null) tr.push([x, groundY(x, z), z, 0.6 + r() * 0.7, r() * 6, r() < 0.6]); }
    for (let j = 0; j < 26; j++) { const a = r() * 6.28, d = is.r * 0.75 + r() * 12, x = is.x + Math.cos(a) * d, z = is.z + Math.sin(a) * d; rk.push([x, groundY(x, z), z, 0.8 + r() * 2]); }
  }
  const pine = tr.filter((q) => q[5]), fir = tr.filter((q) => !q[5]), low = SETTINGS.quality === "low";
  const bark = mat(0x7a5038, { tex: "bark" }), trunk = add(new THREE.InstancedMesh(new THREE.CylinderGeometry(0.16, 0.28, 7, 9), bark, tr.length));
  tr.forEach(([x, y, z, k, a], i) => { dummy.position.set(x, y + 3.2 * k, z); dummy.rotation.set(0, a, 0); dummy.scale.setScalar(k); dummy.updateMatrix(); trunk.setMatrixAt(i, dummy.matrix); });
  const crown = add(new THREE.InstancedMesh(crownGeo([[0, 0.1, 0, 2.1, 1.6, 14, 2.2], [0.7, -1.4, 0.3, 1.3, 0.9, 7, 1.8]], 9), leafMat("pine", 0xffffff, { sway: 0.03 }), pine.length));
  pine.forEach(([x, y, z, k, a], i) => { dummy.position.set(x, y + 7 * k, z); dummy.rotation.set(0, a, 0); dummy.scale.setScalar(k); dummy.updateMatrix(); crown.setMatrixAt(i, dummy.matrix); });
  const firs = add(new THREE.InstancedMesh(branchesGeo(-3.2, 4.6, 2.1, low ? 7 : 11, low ? 7 : 10, 31), leafMat("spruce", 0xffffff, { sway: 0.02 }), fir.length));
  fir.forEach(([x, y, z, k, a], i) => { dummy.position.set(x, y + 4.4 * k, z); dummy.rotation.set(0, a, 0); dummy.scale.setScalar(k); dummy.updateMatrix(); firs.setMatrixAt(i, dummy.matrix); });
  trunk.castShadow = crown.castShadow = firs.castShadow = true; crown.customDepthMaterial = leafShadow("pine"); firs.customDepthMaterial = leafShadow("spruce");
  const rm = add(new THREE.InstancedMesh(boulderGeo(low ? 2 : 3, 7), mat(0x8f8a82, { tex: "rock", tm: 2.4, round: true }), rk.length)); rm.castShadow = rm.receiveShadow = true;
  rk.forEach(([x, y, z, k], i) => { dummy.position.set(x, y + k * 0.15, z); dummy.rotation.set(0, r() * 6, 0); dummy.scale.set(k, k * 0.6, k); dummy.updateMatrix(); rm.setMatrixAt(i, dummy.matrix); });
}
// A midsummer party in a meadow beside the road (party [u, side]): the pole dressed in leaves and flowers, a ring of
// people round it, a long table, and strings of lights on posts, all in a pen of rails that keeps the cars out.
// Returns the dancers, which join the spectators (they wave, and cheer when a car comes by).
const PARTY_R = 10;
function placeParty([u, side], keep, add) {
  const s = S[Math.round(u * M)], o = (W / 2 + PARTY_R + 7) * side, x = s.x + s.nx * o, z = s.z + s.nz * o, y = groundY(x, z), r = ownRnd(T.seed + 3), rot = Math.atan2(s.tx, s.tz);
  const g = new THREE.Group(); g.name = "party"; g.position.set(x, y, z); g.rotation.y = rot;
  const put = (geo, m, px, py, pz) => { const q = new THREE.Mesh(geo, m); q.position.set(px, py, pz); g.add(q); return q; };
  const leaf = mat(0x6fbf52, { tex: "grass", tm: 1.4, tn: 1.6 }), wood = mat(0x8a7a66, { tex: "wood", along: true }), cloth = mat(0xf6f4ee), flowers = [0xfecc02, 0xe86fa8, 0xffffff, 0x5a7fd0].map((c) => mat(c));
  put(new THREE.CylinderGeometry(0.17, 0.25, 11, 14), leaf, 0, 5.5, 0);
  put(roundBox(5, 0.34, 0.34, 0.14), leaf, 0, 8.6, 0);
  for (const k of [-1, 1]) { put(new THREE.TorusGeometry(0.95, 0.17, 12, 32), leaf, k * 2.2, 7.4, 0); for (let j = 0; j < 8; j++) put(new THREE.IcosahedronGeometry(0.12, 1), flowers[j % 4], k * 2.2 + Math.cos(j * 0.785) * 0.95, 7.4 + Math.sin(j * 0.785) * 0.95, 0.14); }
  for (let j = 0; j < 40; j++) put(new THREE.IcosahedronGeometry(0.17, 1), flowers[j % 4], Math.sin(j * 1.9) * 0.24, 1.4 + j * 0.23, Math.cos(j * 1.9) * 0.24);
  put(new THREE.IcosahedronGeometry(0.4, 2), flowers[0], 0, 11.1, 0);
  // the table, laid for the feast, with its benches
  put(new THREE.BoxGeometry(1, 0.08, 6), cloth, side * 8, 0.78, 0); for (const k of [-1, 1]) { put(new THREE.BoxGeometry(0.9, 0.74, 0.1), wood, side * 8, 0.37, k * 2.6); put(new THREE.BoxGeometry(0.32, 0.07, 6), wood, side * 8 + k * 0.85, 0.46, 0); for (const e of [-1, 1]) put(new THREE.BoxGeometry(0.28, 0.44, 0.08), wood, side * 8 + k * 0.85, 0.22, e * 2.6); }
  for (let j = 0; j < 9; j++) put(new THREE.CylinderGeometry(0.1, 0.08, 0.16, 10), flowers[j % 4], side * 8 + (r() - 0.5) * 0.6, 0.9, -2.6 + j * 0.65);
  fuse(g); g.traverse((m) => { m.castShadow = true; m.receiveShadow = true; }); add(g);
  obstacles.push({ x, z, r: 0.4, kind: "post" }); keep.push({ x, z, r: PARTY_R + 7 });
  for (const k of [-16, 0, 16]) keep.push({ x: s.x + s.nx * (W / 2 + 6) * side + s.tx * k, z: s.z + s.nz * (W / 2 + 6) * side + s.tz * k, r: 9 }); // open to the road
  // the pen, and the lights on its posts: a warm bulb every half metre, hanging in a bow from post to post
  const N = 16, P = (i) => { const a = i / N * Math.PI * 2, px = x + Math.cos(a) * PARTY_R, pz = z + Math.sin(a) * PARTY_R; return [px, groundY(px, pz), pz]; };
  const rail = add(new THREE.InstancedMesh(new THREE.BoxGeometry(0.08, 0.1, 1), wood, N * 2)), post = add(new THREE.InstancedMesh(new THREE.CylinderGeometry(0.06, 0.07, 3.6, 8), wood, N));
  const bulbs = add(new THREE.InstancedMesh(new THREE.SphereGeometry(0.075, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffd58a }), N * 7)); bulbs.name = "partyLights";
  for (let i = 0; i < N; i++) {
    const a = P(i), b = P(i + 1), L = Math.hypot(b[0] - a[0], b[2] - a[2]), h = Math.atan2(b[0] - a[0], b[2] - a[2]), mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, mz = (a[2] + b[2]) / 2;
    [0.55, 1].forEach((up, j) => { dummy.position.set(mx, my + up, mz); dummy.rotation.set(0, h, 0); dummy.scale.set(1, 1, L + 0.1); dummy.updateMatrix(); rail.setMatrixAt(i * 2 + j, dummy.matrix); });
    dummy.scale.set(1, 1, 1); dummy.position.set(a[0], a[1] + 1.8, a[2]); dummy.updateMatrix(); post.setMatrixAt(i, dummy.matrix);
    for (let j = 0; j < 7; j++) { const f = j / 7; dummy.position.set(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f + 3.5 - 2.4 * f * (1 - f), a[2] + (b[2] - a[2]) * f); dummy.updateMatrix(); bulbs.setMatrixAt(i * 7 + j, dummy.matrix); }
    obstacles.push({ x: mx, z: mz, r: L / 2 + 0.4, kind: "rail", hx: 0.15, hz: L / 2 + 0.1, rot: h });
  }
  post.castShadow = rail.castShadow = true;
  const list = [];
  for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2 + 0.2, px = x + Math.cos(a) * 4.6, pz = z + Math.sin(a) * 4.6; list.push({ x: px, z: pz, face: Math.atan2(x - px, z - pz), flag: false, h: 0.9 + r() * 0.2, y: groundY(px, pz), arms: 0.95, go: ringWalk(x, z, 4.6, 0.55, a, { faceIn: true, hop: 0.07 }) }); } // they dance round it, hand in hand
  return list;
}
// Evening mist (mist in LEVELS): long soft veils that lie low over the big lake, the small lakes and the river and
// creep along with the wind (stepMist(), only to look at). A veil fades as the camera comes into it.
function placeMist(river, big, add) {
  const r = ownRnd(T.seed + 7), at = [], low = SETTINGS.quality === "low";
  if (big) for (let q = 0, n = 0; q < 600 && n < 22; q++) {
    const s = S[Math.floor((T.lake.from + (T.lake.to - T.lake.from) * r()) * M)], o = (34 + r() * T.lake.w * 0.75) * (r() < 0.5 ? -1 : 1), x = s.x + s.nx * o, z = s.z + s.nz * o;
    if (big.lakeK(x, z) > 0.6 && !at.some((m) => Math.hypot(m[0] - x, m[2] - z) < 45)) { at.push([x, big.iceY, z, 46 + r() * 40]); n++; }
  }
  for (const l of lakes) at.push([l.x, l.y, l.z, l.r * 2.2]);
  if (river) river.pts.forEach((q, i) => { if (i % 14 === 5 && trackDistNear(q.x, q.z) < 160) at.push([q.x, q.y, q.z, 34 + r() * 16]); });
  const tex = softDot();
  at.forEach(([x, y, z, w], i) => {
    if (low && i % 2) return;
    const m = new THREE.Sprite(mistMaterial(tex)), h = 9 + r() * 6;
    m.scale.set(w, h, 1); m.renderOrder = 4; m.name = "mist"; add(m);
    life.mist.push({ m, x, y: y + h * 0.4, z, w, ph: r() * 6, k: 0.55 + r() * 0.25 });
  });
  stepMist(0, 0, 0);
}
function mistShadows() {
  const near = sun.shadow, wide = valleySun.shadow;
  const k = T.mist && LOOK.uWide.value && near.map && wide.map && !T.overcast ? Math.min(1, sun.intensity * 1.4) : 0;
  MIST_LIGHT.uMistSun.value = k;
  if (!k) { MIST_LIGHT.uMistNear.value = MIST_LIGHT.uMistWide.value = null; return; }
  MIST_LIGHT.uMistNear.value = near.map.texture; MIST_LIGHT.uMistNearVP.value = near.matrix;
  MIST_LIGHT.uMistWide.value = wide.map.texture; MIST_LIGHT.uMistWideVP.value = wide.matrix;
}
const trackDistNear = (x, z) => { let b = 1e18; for (let i = 0; i < M; i += 12) { const d = (S[i].x - x) ** 2 + (S[i].z - z) ** 2; if (d < b) b = d; } return Math.sqrt(b); };
function stepMist(t, wx, wz) {
  const l = Math.hypot(wx, wz) || 1, cx = camera.position.x, cz = camera.position.z;
  for (const q of life.mist) {
    const a = Math.sin(t * 0.03 + q.ph) * 12, x = q.x + wx / l * a, z = q.z + wz / l * a, d = Math.hypot(x - cx, z - cz);
    q.m.position.set(x, q.y, z);
    q.m.material.opacity = q.k * Math.max(0, Math.min(1, (d - q.w * 0.25) / 40)) * (0.85 + 0.15 * Math.sin(t * 0.11 + q.ph * 2));
    q.m.visible = q.m.material.opacity > 0.01;
  }
}
// A great waterfall (falls { great, bridge, up, h }): the whole river falls h metres over a cliff across its valley.
// riverCliff() puts the step in the river's line, before the land is made: (x, z) the middle of the lip, (ux, uz)
// upstream, y the water below and top the water above. lift(x, z, back) is how much the land there belongs to the
// upper level (0…1): a sheer step by the river that eases into a slope further along the cliff.
function riverCliff(F, river, wet) {
  const at = riverByBridge(F.bridge || 0, F.up || 60, river, wet);
  if (!at) return null;
  const P = river.pts, { q } = at, k = P.indexOf(q), dir = P[0].y >= P[P.length - 1].y ? -1 : 1; // dir: upstream along P
  const ux = at.rx * dir, uz = at.rz * dir, y = q.y, top = y + (F.h || 30);
  for (let i = k + dir, d = 0; P[i]; i += dir) { d += 10; P[i].y = Math.max(P[i].y, top + d * 0.003); }
  const foot = { x: q.x - ux * 0.3, z: q.z - uz * 0.3, t: q.t - 0.3 * dir, y }, lip = { x: q.x + ux * 0.3, z: q.z + uz * 0.3, t: q.t + 0.3 * dir, y: top };
  P.splice(k, 1, ...(dir > 0 ? [foot, lip] : [lip, foot]));
  const lift = (x, z, back) => {
    const dx = x - q.x, dz = z - q.z, a = dx * ux + dz * uz - back, l = Math.abs(dz * ux - dx * uz), g = 0.5 + 0.4 * Math.max(0, l - river.w - 14);
    return smooth01((a + g) / (2 * g));
  };
  return { x: q.x, z: q.z, ux, uz, y, top, lift, bridge: S.indexOf(at.s) };
}
// its rock face, the water in broad veils between dark outcrops, foam and mist below, and a rainbow in the mist
function greatFalls(C, w, add) {
  const h = C.top - C.y, turn = Math.atan2(-C.ux, -C.uz), cos = Math.cos(turn), sin = Math.sin(turn); // local +z: downstream
  const grp = add(new THREE.Group()); grp.position.set(C.x, C.y, C.z); grp.rotation.y = turn; grp.name = "greatFalls";
  const rr = ownRnd(4243), land = (x, z) => groundY(C.x + x * cos + z * sin, C.z - x * sin + z * cos) - C.y;
  const n3 = (x, y, z) => Math.sin(x * 1.7 + y * 0.9) * Math.cos(z * 1.3 - y * 0.6) + 0.5 * Math.sin(x * 3.1 - z * 2.3 + y * 1.9);
  // the outcrops: rock that parts the water, [middle, half-width] as shares of the river's half-width
  const crops = [[-0.4, 0.075], [0.33, 0.06], [-0.75, 0.025], [0.02, 0.02], [0.7, 0.03]], crop = (x) => Math.max(...crops.map(([m, b]) => Math.max(0, 1 - Math.abs(x / w - m) / (b * 1.6))));
  // the face from its top (f 0) to its foot (f 1): ledges, leaning out a little further down
  const faceZ = (x, f) => 2.4 * f + 0.9 * Math.floor(f * 4 + 0.3 * Math.sin(x * 0.4)) / 4 + 0.7 * n3(x * 0.23, f * 5, 0) + 3.2 * crop(x) * (0.35 + f);
  const REACH = w + 58, I = Math.round(REACH / 1.3), ROWS = 9, BACK = [0, -3, -8, -14, -22], pos = [], col = [], idx = [];
  const dark = new THREE.Color(T.winter ? 0x6a6872 : 0x34353a), mid = new THREE.Color(T.winter ? 0xa9a8b4 : 0x62626a), wetC = new THREE.Color(0x2b2d30), moss = new THREE.Color(T.winter ? 0xd8e0ea : 0x5d6b3a);
  const heath = new THREE.Color(T.winter ? 0xeef2f8 : T.autumn ? 0x9a5f34 : 0x6b7040), c = new THREE.Color();
  for (let i = 0; i <= I; i++) {
    const x = (i / I * 2 - 1) * REACH, inW = 1 - smooth01((Math.abs(x) - w) / 5), end = smooth01((REACH - Math.abs(x)) / 14);
    const bed = h - 0.7 + 2.4 * crop(x), foot = Math.abs(x) < w + 4 ? -2.5 : land(x, 7) - 1.5;
    const topAt = (z) => { const g = land(x, Math.min(z, -4)) + 0.35 + 0.5 * n3(x * 0.2, 0, z * 0.2); return g + (bed - g) * inW - (1 - end) * 2; };
    BACK.slice().reverse().forEach((z, j) => {
      pos.push(x, topAt(z) - (j ? 0 : 3), z + (z ? 0 : faceZ(x, 0)));
      c.copy(n3(x * 0.4, 1, z * 0.3) > 0.1 ? moss : heath).lerp(j === BACK.length - 1 ? mid : c, 0.6).lerp(wetC, inW); col.push(c.r, c.g, c.b);
    });
    const y0 = topAt(0);
    for (let r = 1; r <= ROWS; r++) {
      const f = r / ROWS, y = y0 + (Math.min(foot, y0) - y0) * f;
      pos.push(x + 0.4 * n3(x, f * 7, 2), y, faceZ(x, f));
      c.copy(n3(x * 0.5, y * 0.35, 1) > 0.2 ? dark : mid).lerp(wetC, 0.85 * inW); if (r < 3 && !inW) c.lerp(moss, 0.3); col.push(c.r, c.g, c.b);
    }
  }
  const R = BACK.length + ROWS;
  for (let i = 0; i < I; i++) for (let j = 0; j < R - 1; j++) { const a = i * R + j; idx.push(a, a + 1, a + R, a + R, a + 1, a + R + 1); }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); geo.setIndex(idx); geo.computeVertexNormals();
  const rock = new THREE.Mesh(geo, mat(0xffffff, { vertexColors: true, side: THREE.DoubleSide, tex: "rock", tm: 6, tn: 1.8, round: true, roughness: 0.48, shine: true })); rock.castShadow = rock.receiveShadow = true; grp.add(rock);
  // solid all along the cliff
  for (const x of [-0.75, -0.25, 0.25, 0.75]) obstacles.push({ x: C.x + x * REACH * cos - 1.5 * sin, z: C.z - x * REACH * sin - 1.5 * cos, r: REACH / 4 + 1, kind: "rock", hx: REACH / 4 + 0.5, hz: 3, rot: turn });

  // the water: [from, to] across the river (shares of its half-width), how far out it leaps, opacity, speed
  const cv = document.createElement("canvas"), g2 = cv.getContext("2d"), sheets = []; cv.width = 256; cv.height = 512;
  g2.fillStyle = "#8fa9b5"; g2.fillRect(0, 0, 256, 512);
  for (let i = 0; i < 900; i++) { // streaks that begin and end softly, and run on over the picture's lower edge
    const x = rr() * 256, y = rr() * 512, l = 40 + rr() * 190, wd = 0.6 + rr() * 3.4, tone = rr();
    for (const o of [0, -512]) {
      const k = g2.createLinearGradient(0, y + o, 0, y + o + l), rgb = tone < 0.62 ? "255,255,255" : tone < 0.85 ? "92,124,138" : "62,86,98";
      k.addColorStop(0, `rgba(${rgb},0)`); k.addColorStop(0.3, `rgba(${rgb},${0.25 + 0.4 * rr()})`); k.addColorStop(1, `rgba(${rgb},0)`); g2.fillStyle = k; g2.fillRect(x, y + o, wd, l);
    }
  }
  for (const [a, b, out, op, sp] of [[-1.02, -0.44, 0, 0.95, 1], [-0.36, 0.29, 0, 0.95, 1.1], [0.37, 1.02, 0, 0.95, 0.95], [-0.9, -0.62, 1.1, 0.5, 1.5], [-0.2, 0.18, 1.5, 0.55, 1.6], [0.5, 0.86, 1.1, 0.5, 1.4]]) {
    const x0 = a * w, x1 = b * w, tex = new THREE.CanvasTexture(cv); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set((x1 - x0) / 15, h / 34); tex.offset.x = rr();
    const NX = Math.ceil((x1 - x0) / 1.2), g = new THREE.PlaneGeometry(1, 1, NX, 16), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i) + 0.5, f = 0.5 - p.getY(i), x = x0 + (x1 - x0) * u;
      p.setXYZ(i, x + (u - 0.5) * 1.6 * f, h + 0.12 - (h + 1) * f, -0.8 + 2.2 * Math.min(1, f * 12) + out * Math.min(1, f * 4) + 4.6 * Math.sqrt(f) + (0.7 * Math.sin(x * 1.3 + f * 2) + 0.4 * Math.sin(x * 3.1 - f * 4)) * Math.min(1, f * 5) + 1.3 * smooth01((f - 0.62) / 0.06)); // and once more over a ledge
    }
    g.computeVertexNormals();
    grp.add(new THREE.Mesh(g, mat(0xffffff, { map: tex, emissive: 0x2c3a42, roughness: 0.45, transparent: true, opacity: op, side: THREE.DoubleSide, depthWrite: false })));
    sheets.push({ tex, sp });
  }
  // the river below, white near the fall and calming down on its way to the bridge
  const ac = document.createElement("canvas"); ac.width = 128; ac.height = 128;
  const ag = ac.getContext("2d");
  const base = ag.createLinearGradient(0, 0, 0, 128); base.addColorStop(0, "rgba(255,255,255,0.95)"); base.addColorStop(0.35, "rgba(255,255,255,0.35)"); base.addColorStop(1, "rgba(255,255,255,0)");
  ag.fillStyle = base; ag.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 700; i++) { const y = rr() ** 1.5 * 128, k = 1 - y / 128; ag.fillStyle = `rgba(255,255,255,${0.35 * k})`; ag.fillRect(4 + rr() * 120, y, 0.5 + rr() * 1.4, 3 + rr() * 14); }
  const sides = ag.createLinearGradient(0, 0, 128, 0); for (const [k, o] of [[0, 0], [0.16, 1], [0.84, 1], [1, 0]]) sides.addColorStop(k, `rgba(0,0,0,${o})`); // soft towards the banks
  ag.globalCompositeOperation = "destination-in"; ag.fillStyle = sides; ag.fillRect(0, 0, 128, 128);
  const apron = new THREE.Mesh(new THREE.PlaneGeometry(w * 1.8, 48), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(ac), transparent: true, opacity: 0.85, depthWrite: false, color: 0xe8eef2 }));
  apron.rotation.x = -Math.PI / 2; apron.position.set(0, 0.12, 27); grp.add(apron);
  const softT = softDot(), foam = [], mist = [];
  for (let i = 0; i < 9; i++) {
    const f = new THREE.Mesh(new THREE.CircleGeometry(1, 20), new THREE.MeshBasicMaterial({ map: foamDot(), transparent: true, opacity: 0.8, depthWrite: false }));
    f.rotation.x = -Math.PI / 2; f.position.set((i / 8 * 2 - 1) * w * 0.85, 0.16 + i * 0.01, 8 + rr() * 3); grp.add(f); foam.push(f);
  }
  for (let i = 0; i < 22; i++) {
    const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: softT, transparent: true, opacity: 0, depthWrite: false }));
    grp.add(m); mist.push({ m, ph: i / 22, dx: (rr() * 2 - 1) * w * 0.85 });
  }
  // the rainbow in the mist: seen with the sun behind you (stepFalls()), its colours fading towards both ends
  const bow = new THREE.RingGeometry(w * 1.15, w * 1.15 + 4.2, 72, 12, 0, Math.PI), bp = bow.attributes.position, bc = [], hue = new THREE.Color();
  for (let i = 0; i < bp.count; i++) {
    const x = bp.getX(i), y = bp.getY(i), k = (Math.hypot(x, y) - w * 1.15) / 4.2, e = Math.sin(Math.PI * k) * smooth01(Math.atan2(y, Math.abs(x)) / 0.7);
    hue.setHSL(0.76 * (1 - k), 0.9, 0.5); bc.push(hue.r * e, hue.g * e, hue.b * e); // violet inside, red outside
  }
  bow.setAttribute("color", new THREE.Float32BufferAttribute(bc, 3));
  const rainbow = new THREE.Mesh(bow, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide }));
  rainbow.position.set(0, 1, 16); rainbow.name = "rainbow"; grp.add(rainbow);
  life.falls = { x: C.x, z: C.z, y: C.y, h, grp, sheets, foam, mist, great: true, big: 1.7, roar: 330, rainbow, dx: -C.ux, dz: -C.uz };
}
// a waterfall frozen in the winter (falls.frozen): the water stopped as it fell, a curtain of pale blue ice down the
// face, long icicles from the edge, a frozen pool at its foot under snow, and the stream on top a white channel
function frozenFalls(F, grp, edge, wy, x0, z0, topY, RL) {
  let q = 5151; const r = () => ((q = (q * 16807) % 2147483647) / 2147483647);
  const ice = mat(0xbfe0f2, { emissive: 0x4a7a9a, emissiveIntensity: 0.4, roughness: 0.1, shine: true, transparent: true, opacity: 0.86 });
  const deep = mat(0x8fc0dc, { emissive: 0x2a5a7a, emissiveIntensity: 0.4, roughness: 0.14, shine: true, tex: "snow", tm: 2, tn: 3, round: true });
  // the curtain: a bulging sheet of ice that hugs the face, wider at the foot where it piled up
  const cg = new THREE.PlaneGeometry(7, edge + 1.5, 10, 18), cp = cg.attributes.position;
  for (let i = 0; i < cp.count; i++) {
    const y = cp.getY(i) + (edge + 1.5) / 2, fall = Math.max(0, (edge - y) / edge), x = cp.getX(i) * (1 + 0.6 * fall);
    cp.setXYZ(i, x, y - 0.9, 0.6 + 1.4 * Math.sqrt(fall) + 0.5 * Math.sin(x * 2.1 + y * 0.9) * (1 - Math.abs(cp.getX(i)) / 4));
  }
  cg.computeVertexNormals();
  grp.add(new THREE.Mesh(cg, deep));
  // icicles: long cones hanging from the edge and from ledges down the face, in front of the curtain
  const cone = new THREE.ConeGeometry(1, 1, 12, 4), ic = [];
  for (let i = 0; i < 46; i++) {
    const x = (r() - 0.5) * 11, top = edge * (0.55 + r() * 0.5), len = 1.5 + r() * r() * edge * 0.8, w = 0.12 + r() * 0.35;
    ic.push([x, Math.min(edge + 0.3, top), 1 + r() * 2.2 + (edge - top) * 0.12, w, Math.min(len, top + 0.6)]);
  }
  const im = new THREE.InstancedMesh(cone, ice, ic.length);
  ic.forEach(([x, y, z, w, l], i) => { dummy.position.set(x, y - l / 2, z); dummy.rotation.set(Math.PI, i, 0); dummy.scale.set(w, l, w); dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix); });
  im.castShadow = true; grp.add(im);
  // the frozen pool, with snow on it, and a mound of ice where the curtain meets it
  const pool = new THREE.Mesh(new THREE.CircleGeometry(8, 24), mat(0xd6e8f4, { roughness: 0.3, shine: true }));
  pool.rotation.x = -Math.PI / 2; pool.scale.set(1, 0.75, 1); pool.position.set(0, Math.max(0, groundY(x0, z0) - wy) + 0.1, 4); grp.add(pool);
  const mound = new THREE.Mesh(boulderGeo(5, 4), deep); mound.scale.set(4.5, 1.6, 2.4); mound.position.set(0, pool.position.y, 3); grp.add(mound);
  // the stream on top: a white channel of snow over ice
  const sg = new THREE.PlaneGeometry(4.2, RL * 0.8, 1, 16), sp = sg.attributes.position;
  for (let i = 0; i < sp.count; i++) { const x = sp.getX(i), z = -(sp.getY(i) + RL * 0.4); sp.setXYZ(i, x, Math.max(0.3, topY(x * 0.3, z)) + 0.12, z); }
  sg.computeVertexNormals();
  grp.add(new THREE.Mesh(sg, mat(0xe4eef6, { roughness: 0.35, side: THREE.DoubleSide, tex: "snow" })));
  grp.name = "frozenFalls";
}
// the waterfall's water runs down, the foam swells, the mist rises (stepLife())
function stepFalls(t) {
  const F = life.falls; if (!F) return;
  for (const s of F.sheets) s.tex.offset.y = (t * 1.3 * s.sp) % 1;
  F.foam.forEach((f, i) => { const k = (t * 0.7 + i / 3) % 1; f.scale.setScalar(3 + 5 * k); f.material.opacity = 0.75 * (1 - k); });
  for (const m of F.mist) {
    const k = (t * 0.12 + m.ph) % 1;
    const b = F.big || 1; // a great fall throws its mist higher and further
    m.m.position.set(m.dx * (F.great ? 1 + 0.2 * k : 1 + k), 0.8 + k * F.h * 0.45, (4.5 + k * 3.5) * b); m.m.scale.setScalar((4 + k * 9) * b); m.m.material.opacity = 0.45 / Math.sqrt(b) * Math.sin(k * Math.PI);
  }
  // the rainbow shows only from downstream, and fades when you come too near or see it from the side
  if (F.rainbow) {
    const x = camera.position.x - F.x, z = camera.position.z - F.z, d = Math.hypot(x, z) || 1;
    F.rainbow.material.opacity = 0.26 * smooth01(((x * F.dx + z * F.dz) / d - 0.35) / 0.4) * smooth01((d - 25) / 30) * (1 - smooth01((d - 260) / 120));
    F.rainbow.visible = F.rainbow.material.opacity > 0.01;
  }
}
// how loud the waterfall is where the camera stands, 0…1
function fallsNear(cx, cz) {
  const F = life.falls; if (!F || F.frozen) return 0; // a frozen fall is silent
  const d = Math.hypot(cx - F.x, cz - F.z);
  return Math.max(0, 1 - d / (F.roar || FALLS_ROAR)) ** 2;
}

// A deck and railings over the water, beside the road planks (a wooden bridge) or paving slabs, with a kerb, pillars in the river bed and, in the arch style, steel arches with hangers.
// cable: the number of the bridge along the road (from 0) that hangs from pylons instead (cableBridge() in city.js).
function bridges(wet, arch, gy, cable = -1, riverAt = null) { // cable -2: only the decks and railings (soundBridge() in js/island.js does the rest)
  const span = new Map(); // per sample: its bridge's number and length
  for (let i = 0, k = 0; i < M; i++) if (wet[i] && !wet[(i + M - 1) % M]) { let n = 0; while (wet[(i + n) % M] && n < M) n++; for (let j = 0; j < n; j++) span.set((i + j) % M, { k, n, j }); k++; }
  const parts = {}, box = new THREE.BoxGeometry(1, 1, 1);
  const put = (kind) => (parts[kind] = parts[kind] || []).push(dummy.matrix.clone());
  const beam = (kind, ax, ay, az, bx, by, bz, w, h) => {
    const len = Math.hypot(bx - ax, by - ay, bz - az);
    dummy.position.set((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2); dummy.scale.set(1, 1, 1); dummy.rotation.set(0, 0, 0);
    dummy.lookAt(bx, by, bz); dummy.scale.set(w, h, len); dummy.updateMatrix(); put(kind);
  };
  const pole = (kind, x, z, y0, y1, w) => {
    dummy.rotation.set(0, 0, 0); dummy.position.set(x, (y0 + y1) / 2, z); dummy.scale.set(w, y1 - y0, w); dummy.updateMatrix(); put(kind);
  };
  const side = (s, o, up = 0) => [s.x + s.nx * o, s.y + up, s.z + s.nz * o];
  const R = W / 2 + 3.4;
  const own = ownRnd(T.seed + 57), tints = [], piece = arch ? 1.6 : 0.36, base = new THREE.Color(arch ? 0xaaa79f : 0x9a7854), snow = new THREE.Color(0xf2f5fa), X = new V3(), Y = new V3(), Z = new V3(), V = new V3();
  for (let i = 0; i < M; i++) {
    if (!wet[i]) continue;
    const s = S[i], j = (i + 1) % M, t = S[j], last = !wet[j];
    if (!last) {
      // the deck, a little longer than the step so the pieces meet
      const ex = (t.x - s.x) * 0.06, ez = (t.z - s.z) * 0.06;
      beam("deck", s.x - ex, s.y - 0.44, s.z - ez, t.x + ex, t.y - 0.44, t.z + ez, W + 7.6, 0.8);
      for (const k of [-1, 1]) for (const up of [0.55, 1.05]) beam("rail", ...side(s, R * k, up), ...side(t, R * k, up), 0.12, 0.14);
      // the sides: no verge on a bridge, but planks or slabs laid across, each a little different, and a kerb along the road
      for (const k of [-1, 1]) {
        beam("kerb", ...side(s, (W / 2 + 0.12) * k, 0.03), ...side(t, (W / 2 + 0.12) * k, 0.03), 0.24, 0.2);
        const gap = Math.hypot(t.x - s.x, t.z - s.z), n = Math.max(1, Math.round(gap / piece));
        for (let q = 0; q < n; q++) {
          const f = (q + 0.5) / n, at = (o) => { const a = side(s, o * k), b = side(t, o * k); return a.map((v, e) => v + (b[e] - v) * f); }, a = at(W / 2 + 0.24), b = at(W / 2 + 3.55), up = VERGE_UP - 0.05 - own() * 0.012;
          // lying on the road's slope, or a steep bridge would get steps
          X.set(t.x - s.x, t.y - s.y, t.z - s.z).normalize(); Z.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); const len = Z.length(); Z.divideScalar(len); Y.crossVectors(Z, X).normalize(); if (Y.y < 0) { Y.negate(); Z.negate(); }
          dummy.matrix.makeBasis(X, Y, Z).scale(V.set(gap / n * (arch ? 0.985 : 0.9), 0.1, len)).setPosition((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + up, (a[2] + b[2]) / 2); put("side");
          tints.push(base.clone().multiplyScalar(arch ? 0.86 + own() * 0.24 : 0.74 + own() * 0.4).lerp(snow, T.winter ? 0.55 + own() * 0.3 : 0));
        }
      }
    }
    for (const k of [-1, 1]) {
      const [x, y, z] = side(s, R * k);
      if (i % 2 === 0 || last) pole("rail", x, z, y - 0.1, y + 1.15, 0.18);
      // the railing: a post, and a box along the rail to the next sample, so no gap is left to slip through
      if (last) obstacles.push({ x, z, r: 0.3, kind: "post" });
      else {
        const [x2, , z2] = side(t, R * k), L = Math.hypot(x2 - x, z2 - z);
        obstacles.push({ x: (x + x2) / 2, z: (z + z2) / 2, r: L / 2 + 0.5, kind: "post", hx: 0.2, hz: L / 2 + 0.1, rot: Math.atan2(x2 - x, z2 - z) });
      }
    }
    // pillars where the land is well below the deck
    const [cx, , cz] = side(s, 0), low = gy(cx, cz);
    const sp = span.get(i), every = sp.n > 36 ? 7 : 3; // a long bridge stands on fewer
    if ((sp.n > 36 ? sp.j : i) % every === 0 && cable !== -2 && low < s.y - 1.5 && !(sp.k === cable && riverAt(cx, cz) < riverLine.w + 8)) for (const o of arch ? [-1, 1] : [-W / 2 - 2.5, -2.5, 2.5, W / 2 + 2.5]) {
      const [x, y, z] = side(s, arch ? o * (W / 2 + 1) : o);
      pole("pillar", x, z, Math.min(low, gy(x, z)) - 0.6, y - 0.8, arch ? 1.4 : 0.4);
    }
  }
  // the arches, one pair over every bridge
  if (arch && cable !== -2) for (let i = 0; i < M; i++) {
    if (!wet[i] || wet[(i - 1 + M) % M]) continue;
    const { n, k: num } = span.get(i);
    if (num === cable) { cableBridge(i, n, riverAt, riverLine.w, gy); continue; }
    const top = Math.min(n > 36 ? 13 : 8, 3 + n * 0.25), at = (j) => S[(i + j) % M], hgt = (j) => 0.6 + top * Math.sin(Math.PI * j / (n - 1));
    for (let j = 0; j < n - 1; j++) for (const k of [-1, 1]) {
      const a = side(at(j), (R + 0.25) * k, hgt(j)), b = side(at(j + 1), (R + 0.25) * k, hgt(j + 1));
      beam("arch", ...a, ...b, 0.45, 0.6);
      if (j % 2 === 0 && hgt(j) > 1.6) pole("arch", a[0], a[2], a[1] - hgt(j) + 1.1, a[1], 0.12);
    }
    for (let j = 2; j < n - 2; j += 3) if (hgt(j) > top * 0.8) beam("arch", ...side(at(j), -R - 0.25, hgt(j)), ...side(at(j), R + 0.25, hgt(j)), 0.3, 0.3);
  }
  const mats = cable === -2 ? { deck: 0xb4b1a8, rail: 0xc3ccd2, kerb: 0xc2bfb6 } : arch ? { deck: 0x8f8b84, rail: 0x55705f, pillar: 0x8a857d, arch: 0x55705f, kerb: 0xbcb8ae } : { deck: 0x6b5038, rail: 0x7a5a3c, pillar: 0x4d3a28, kerb: 0x6b5038 };
  mats.side = 0xffffff;
  for (const k in parts) {
    const im = new THREE.InstancedMesh(k === "rail" || (k === "arch") ? roundBox(1, 1, 1, 0.12) : box, mat(mats[k], arch ? { tex: k === "arch" || k === "rail" ? undefined : "asphalt", tm: 3, roughness: k === "arch" || k === "rail" ? 0.55 : 1 } : { tex: k === "side" ? "plank" : "wood", along: true }), parts[k].length);
    parts[k].forEach((m, i) => { im.setMatrixAt(i, m); if (k === "side") im.setColorAt(i, tints[i]); });
    if (k === "side") im.name = "bridgeSides";
    im.castShadow = k !== "side" && k !== "kerb"; im.receiveShadow = true; world.add(im);
  }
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

// ---- car shapes: a side profile extruded across the car's width ----
// where a horizontal line at height y crosses the outline (front: the largest z, else the smallest)
function profileZ(pts, y, front) {
  let best = front ? -1e9 : 1e9;
  for (let i = 0; i < pts.length - 1; i++) {
    const [z1, y1] = pts[i], [z2, y2] = pts[i + 1];
    if ((y1 - y) * (y2 - y) > 0 || y1 === y2) continue;
    const z = z1 + (z2 - z1) * (y - y1) / (y2 - y1);
    best = front ? Math.max(best, z) : Math.min(best, z);
  }
  return best;
}
// the outline's top at z
function profileTop(pts, z) {
  let best = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const [z1, y1] = pts[i], [z2, y2] = pts[i + 1];
    if ((z1 - z) * (z2 - z) > 0 || z1 === z2) continue;
    best = Math.max(best, y1 + (y2 - y1) * (z - z1) / (z2 - z1));
  }
  return best;
}
// a honeycomb grille mesh, drawn once
/** The inside of a modern car's lamp, drawn once: reflectors, a projector and a turn signal behind clear glass; for the
 * rear of an estate clear ribs above a red foot. */
const lampTex = {};
function lampPicture(kind) {
  if (lampTex[kind]) return lampTex[kind];
  const c = document.createElement("canvas"); c.width = 256; c.height = 128; const x = c.getContext("2d"), g = x.createLinearGradient(0, 0, 0, 128);
  if (kind === "ice") {
    g.addColorStop(0, "#c9d0d6"); g.addColorStop(0.35, "#7f8890"); g.addColorStop(0.62, "#59616a"); g.addColorStop(0.64, "#5a1618"); g.addColorStop(1, "#c3262a"); x.fillStyle = g; x.fillRect(0, 0, 256, 128);
    x.strokeStyle = "#e6ebef99"; x.lineWidth = 2; for (let y = 6; y < 80; y += 9) { x.beginPath(); x.moveTo(0, y); x.lineTo(256, y); x.stroke(); }
  } else if (kind === "fluted") {
    // a lamp of the nineties: clear ribbed glass over a square reflector for each beam, and a clear turn signal outside
    g.addColorStop(0, "#f7fafc"); g.addColorStop(0.5, "#c3ccd3"); g.addColorStop(1, "#eef3f6"); x.fillStyle = g; x.fillRect(0, 0, 256, 128);
    for (const [u, w] of [[10, 74], [92, 84]]) { const q = x.createRadialGradient(u + w / 2, 62, 4, u + w / 2, 62, 62); q.addColorStop(0, "#ffffff"); q.addColorStop(0.28, "#78838c"); q.addColorStop(0.5, "#c8d1d8"); q.addColorStop(1, "#525b63"); x.fillStyle = q; x.fillRect(u, 12, w, 104); }
    x.strokeStyle = "#ffffff66"; x.lineWidth = 1.5; for (let u = 14; u < 176; u += 6) { x.beginPath(); x.moveTo(u, 14); x.lineTo(u, 114); x.stroke(); }
    x.fillStyle = "#e9dcc4"; x.fillRect(186, 12, 60, 104); x.strokeStyle = "#b9ad98"; for (let v = 18; v < 114; v += 7) { x.beginPath(); x.moveTo(186, v); x.lineTo(246, v); x.stroke(); }
    x.strokeStyle = "#2a2d31"; x.lineWidth = 5; x.beginPath(); x.moveTo(181, 8); x.lineTo(181, 120); x.stroke(); x.lineWidth = 7; x.strokeRect(0, 0, 256, 128);
  } else if (kind === "square") { // one upright lamp behind ribbed glass
    g.addColorStop(0, "#eef3f6"); g.addColorStop(0.5, "#b9c3ca"); g.addColorStop(1, "#e6ecf0"); x.fillStyle = g; x.fillRect(0, 0, 256, 128);
    const q = x.createRadialGradient(128, 64, 6, 128, 64, 130); q.addColorStop(0, "#ffffff"); q.addColorStop(0.3, "#8e99a2"); q.addColorStop(0.6, "#d3dbe0"); q.addColorStop(1, "#5d676f"); x.fillStyle = q; x.fillRect(10, 8, 236, 112);
    x.strokeStyle = "#ffffff70"; x.lineWidth = 2; for (let u = 16; u < 244; u += 9) { x.beginPath(); x.moveTo(u, 10); x.lineTo(u, 118); x.stroke(); }
  } else if (kind === "glassy") { // a broad clear lamp: bright steps round its reflectors, which are parts of their own
    g.addColorStop(0, "#dfe5e9"); g.addColorStop(0.45, "#a3adb5"); g.addColorStop(0.8, "#7d878f"); g.addColorStop(1, "#d3dade"); x.fillStyle = g; x.fillRect(0, 0, 256, 128);
    x.strokeStyle = "#f4f7f9"; x.lineWidth = 2; for (let v = 12; v < 128; v += 26) { x.beginPath(); x.moveTo(0, v); x.lineTo(256, v - 8); x.stroke(); }
    x.strokeStyle = "#5f6971"; x.lineWidth = 3; x.beginPath(); x.moveTo(98, 0); x.lineTo(104, 128); x.stroke();
  } else if (kind === "slats") { // level slats in a grille
    x.fillStyle = "#3a3d42"; x.fillRect(0, 0, 256, 128); x.fillStyle = "#c4c9ce"; for (let v = 8; v < 128; v += 24) x.fillRect(0, v, 256, 6);
  } else if (kind === "rungs") { // thin level chrome bars, a broader one across the middle
    x.fillStyle = "#121316"; x.fillRect(0, 0, 256, 128); for (let v = 7; v < 126; v += 13) { const mid = v === 59 ? 4 : 0; x.fillStyle = "#777d83"; x.fillRect(0, v - mid / 2, 256, 5 + mid); x.fillStyle = "#e4e8eb"; x.fillRect(0, v - mid / 2, 256, 3 + mid); }
  } else if (kind === "ribs") { // the ribs in a tail light's glass (its colour is the material's)
    x.fillStyle = "#ffffff"; x.fillRect(0, 0, 256, 128); x.fillStyle = "#b4a8a8"; for (let v = 0; v < 128; v += 8) x.fillRect(0, v, 256, 3);
  } else if (kind === "grid") { // a grille of squares: thin bright bars both ways
    x.fillStyle = "#141518"; x.fillRect(0, 0, 256, 128); x.fillStyle = "#aeb4b9"; for (let u = 14; u < 256; u += 25) x.fillRect(u, 0, 4, 128); for (let v = 20; v < 128; v += 22) x.fillRect(0, v, 256, 3);
  } else if (kind === "louvre") { // a deep grille: black, with dark slats that catch some light on their upper edge
    x.fillStyle = "#0b0c0e"; x.fillRect(0, 0, 256, 128);
    for (let v = 12; v < 124; v += 23) { const q = x.createLinearGradient(0, v, 0, v + 13); q.addColorStop(0, "#8b9197"); q.addColorStop(0.3, "#3d4147"); q.addColorStop(1, "#15171a"); x.fillStyle = q; x.fillRect(0, v, 256, 13); }
  } else if (kind === "bright") { // a chrome lamp house with a dark foot and a ribbed turn signal outside; its lamps are parts of their own
    g.addColorStop(0, "#d5dbe0"); g.addColorStop(0.35, "#8b949b"); g.addColorStop(0.7, "#454c53"); g.addColorStop(1, "#a5adb4"); x.fillStyle = g; x.fillRect(0, 0, 256, 128);
    x.fillStyle = "#eef2f4"; x.beginPath(); x.moveTo(178, 0); x.lineTo(256, 0); x.lineTo(256, 90); x.lineTo(196, 96); x.fill();
    x.strokeStyle = "#a3abb2"; x.lineWidth = 1.5; for (let u = 186; u < 256; u += 8) { x.beginPath(); x.moveTo(u, 0); x.lineTo(u + 12, 94); x.stroke(); }
  } else if (kind === "smoke") { // a dark lamp house with a stepped reflector and, outside, a clear turn signal; its projectors are parts of their own
    g.addColorStop(0, "#8d959c"); g.addColorStop(0.3, "#4a5057"); g.addColorStop(0.75, "#24282c"); g.addColorStop(1, "#6b7279"); x.fillStyle = g; x.fillRect(0, 0, 256, 128);
    x.fillStyle = "#dfe5e9"; x.beginPath(); x.moveTo(164, 0); x.lineTo(256, 0); x.lineTo(256, 70); x.lineTo(186, 78); x.fill();
    x.strokeStyle = "#a3abb2"; x.lineWidth = 1.5; for (let u = 172; u < 256; u += 8) { x.beginPath(); x.moveTo(u, 0); x.lineTo(u + 14, 78); x.stroke(); }
    x.strokeStyle = "#c5ccd2"; x.lineWidth = 2; x.beginPath(); x.moveTo(0, 116); x.lineTo(150, 118); x.lineTo(216, 90); x.stroke();
  } else if (kind === "dusk") { // a dark lamp house, a little lighter at its lower edge; what shines in it are parts of their own
    g.addColorStop(0, "#3b4147"); g.addColorStop(0.4, "#1b1e21"); g.addColorStop(0.8, "#2b3035"); g.addColorStop(1, "#6d757c"); x.fillStyle = g; x.fillRect(0, 0, 256, 128);
    x.strokeStyle = "#8b949b"; x.lineWidth = 2; x.beginPath(); x.moveTo(60, 116); x.lineTo(180, 108); x.lineTo(250, 60); x.stroke();
  } else if (kind === "clear") { // the clear upper part of an estate's tail light: bright glass, stepped
    g.addColorStop(0, "#f2f6f8"); g.addColorStop(0.6, "#c3ccd3"); g.addColorStop(1, "#8f99a1"); x.fillStyle = g; x.fillRect(0, 0, 256, 128);
    for (let v = 10; v < 128; v += 13) { x.fillStyle = "#7c868e"; x.fillRect(0, v, 256, 2); x.fillStyle = "#ffffff"; x.fillRect(0, v + 2, 256, 2); }
  } else if (kind === "bars") { // a grille of thin upright chrome bars
    x.fillStyle = "#141518"; x.fillRect(0, 0, 256, 128); for (let u = 4; u < 256; u += 9) { x.fillStyle = "#6d7379"; x.fillRect(u, 0, 4, 128); x.fillStyle = "#d9dee2"; x.fillRect(u, 0, 2, 128); }
  } else {
    const dark = kind === "dark";
    g.addColorStop(0, dark ? "#6d747b" : "#eef2f5"); g.addColorStop(0.5, dark ? "#2c3035" : "#aab2b9"); g.addColorStop(1, dark ? "#4b5157" : "#dfe5ea"); x.fillStyle = g; x.fillRect(0, 0, 256, 128);
    const bowl = (u, v, r, a, b) => { const q = x.createRadialGradient(u - r * 0.3, v - r * 0.3, r * 0.1, u, v, r); q.addColorStop(0, a); q.addColorStop(1, b); x.fillStyle = q; x.beginPath(); x.ellipse(u, v, r, r * 1.05, 0, 0, 7); x.fill(); x.strokeStyle = "#e8edf1"; x.lineWidth = 2.5; x.stroke(); };
    bowl(66, 76, 30, "#ffffff", "#7b848c"); bowl(126, 66, 34, "#8fa2b4", "#15181c"); // the main beam's reflector, and the projector
    x.fillStyle = dark ? "#d9dfe4" : "#ffffff"; x.beginPath(); x.moveTo(172, 96); x.lineTo(178, 34); x.lineTo(238, 24); x.lineTo(232, 74); x.fill(); // the turn signal
    x.strokeStyle = "#9aa3ab"; x.lineWidth = 1.5; for (let u = 182; u < 236; u += 7) { x.beginPath(); x.moveTo(u, 30); x.lineTo(u - 4, 92); x.stroke(); }
    x.strokeStyle = "#1b1d20"; x.lineWidth = 7; x.strokeRect(0, 0, 256, 128);
  }
  const T1 = (lampTex[kind] = new THREE.CanvasTexture(c)); T1.anisotropy = 4; return T1;
}
// What stands on a number plate: a name (its letters and digits, at most PLATE_MAX), or else the number every car of
// this kind has from itself, always the same: three letters and three digits, as in Sweden, where the last one
// can be a letter since 2019 (ABC 12D): so it is for a car from then on
const PLATE_MAX = 10, PLATE_OWN = 7; // PLATE_OWN: for the text of your own, as long as on a real one
const plateText = (v, max = PLATE_MAX) => Array.from(String(v == null ? "" : v).toUpperCase().replace(/[^\p{L}\p{N} -]/gu, "").replace(/\s+/g, " ").trim()).slice(0, max).join("").trim();
function regNo(name) {
  const r = ownRnd(Array.from(name).reduce((h, c) => (h * 31 + c.codePointAt(0)) % 99991, 7)), A = "ABCDEFGHJKLMNPRSTUWXYZ"; let s = "";
  for (let i = 0; i < 3; i++) s += A[Math.floor(r() * A.length)];
  s += " "; for (let i = 0; i < 3; i++) s += Math.floor(r() * 10);
  if ((CARS.find((c) => c.name === name) || {}).year >= 2019) s = s.slice(0, -1) + A[Math.floor(r() * A.length)];
  return s;
}
const plateTexs = new Map(); // drawn once per text
function plateTex(text) {
  if (plateTexs.has(text)) return plateTexs.get(text);
  if (plateTexs.size > 60) { const [k, v] = plateTexs.entries().next().value; v.dispose(); plateTexs.delete(k); }
  const c = document.createElement("canvas"); c.width = 512; c.height = 128; const x = c.getContext("2d");
  x.fillStyle = "#f7f7f3"; x.fillRect(0, 0, 512, 128); x.fillStyle = "#1f4fa3"; x.fillRect(0, 0, 46, 128);
  x.fillStyle = "#f2c230"; for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; x.beginPath(); x.arc(23 + Math.cos(a) * 14, 38 + Math.sin(a) * 17, 2.6, 0, 7); x.fill(); }
  x.fillStyle = "#ffffff"; x.textAlign = "center"; x.textBaseline = "alphabetic"; x.font = "700 40px Rubik, Arial, sans-serif"; x.fillText("S", 23, 112);
  x.fillStyle = "#16181b"; x.font = "500 112px Rubik, Arial, sans-serif"; const w = x.measureText(text).width, k = Math.min(0.88, 424 / w);
  x.save(); x.translate(279, 104); x.scale(k, 1); x.fillText(text, 0, 0); x.restore();
  const q = new THREE.CanvasTexture(c); q.anisotropy = 4; q.name = text; plateTexs.set(text, q); return q;
}
// The glow round the lamps that burn, as you see it in the dusk: soft light over the picture, white in front of the car
// and red behind it. One set of points for a car, of which only the side you look at is drawn.
let haloT = null;
function haloTex() {
  if (haloT) return haloT;
  const S = 64, px = new Uint8Array(S * S * 4);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const d = Math.min(1, Math.hypot(x - 31.5, y - 31.5) / 31.5), v = 255 * ((1 - d) ** 2 * 0.75 + Math.exp(-d * d * 60) * 0.25); px.set([v, v, v, 255], (y * S + x) * 4); }
  return (haloT = dataTex(px, S, S));
}
const GLOW_HEAD = new THREE.Color(0xfff0c8), GLOW_TAIL = new THREE.Color(0xff2a1c);
// a glow stands a little towards the camera, or half of it would lie inside the car
const nearer = (sh) => { sh.vertexShader = sh.vertexShader.replace("#include <project_vertex>", "#include <project_vertex>\n mvPosition.xyz *= 1.0 - min( 0.5, 0.35 / length( mvPosition.xyz ) ); gl_Position = projectionMatrix * mvPosition;"); };
// The brake lights: k 0 (off) … 1 (braking). The tail lights burn brighter (tailM, BRAKE_GLOW times as bright), glow at
// night as by day (lampGlow()), and a tail light of clear glass that burns red only with the lights on burns red too.
const BRAKE_GLOW = 3;
function brakeLights(car, k) {
  if (!car || !car.tailM || car.tailM.userData.brake === k) return;
  car.tailM.userData.brake = k; car.tailM.emissiveIntensity = 1 + BRAKE_GLOW * k;
  if (car.stopM) car.stopM.emissiveIntensity = 2.5 * k; // the third brake light is dark until then
}
// The reversing lights: the clear pieces in the tail lights (backM) burn white while the car rolls backwards.
function reverseLights(car, k) {
  if (!car || !car.backM || car.backM.userData.on === k) return;
  car.backM.userData.on = k; car.backM.emissiveIntensity = 2.2 * k;
}
function lampGlow(body, head, tail, lampM, tailM) {
  const at = [];
  for (const l of [head, tail]) for (const k of [-1, 1]) {
    const own = l.filter((m) => m.position.x * k > 0.3), y = Math.max(...own.map((m) => m.position.y)), up = own.filter((m) => m.position.y > y - 0.12);
    at.push(...(up.length ? up.reduce((s, m) => [s[0] + m.position.x / up.length, s[1] + m.position.y / up.length, s[2] + m.position.z / up.length], [0, 0, 0]) : [k * 0.6, 0.65, l === head ? 2 : -2]));
  }
  const g = new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(at, 3)), m = new THREE.PointsMaterial({ map: haloTex(), size: 1, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }), o = new THREE.Points(g, m), v = new V3();
  m.onBeforeCompile = nearer;
  o.name = "glow"; o.position.y = body.position.y; o.renderOrder = 4;
  o.onBeforeRender = (r, s, cam) => {
    const e = o.matrixWorld.elements, d = v.set(cam.matrixWorld.elements[12] - e[12], 0, cam.matrixWorld.elements[14] - e[14]).length(), f = (v.x * e[8] + v.z * e[10]) / (d || 1), front = f > 0;
    const lit = Math.min(1, Math.max(0, (lampM.emissiveIntensity - 0.12) / 2)), on = front ? lit : Math.max(lit, (tailM && tailM.userData.brake) || 0), far = s.fog && s.fog.far ? 1 - smooth01((d - s.fog.near) / (s.fog.far - s.fog.near)) : 1, k = on * far * smooth01((Math.abs(f) - 0.1) / 0.6) * (front ? beamShare(head, 1) * 0.65 : beamShare(tail, 1) * 0.55);
    g.setDrawRange(front ? 0 : 2, k > 0.01 ? 2 : 0); m.color.copy(front ? GLOW_HEAD : GLOW_TAIL).multiplyScalar(k); m.size = front ? 4 : 2.4; // (as three.js counts it: about half as many metres across)
  };
  return o;
}
// the patches of each car, kept, so that building the car again costs nothing (their shape never changes)
const carParts = new Map();
function honeycomb() {
  const c = document.createElement("canvas"); c.width = 64; c.height = 32;
  const x = c.getContext("2d");
  x.fillStyle = "#121315"; x.fillRect(0, 0, 64, 32); x.strokeStyle = "#4a4d52"; x.lineWidth = 1.5;
  for (let r = 0; r < 5; r++) for (let q = 0; q < 9; q++) {
    const cx = q * 8 + (r % 2) * 4, cy = r * 7 + 2; x.beginPath();
    for (let k = 0; k < 6; k++) { const a = Math.PI / 6 + k * Math.PI / 3; x.lineTo(cx + Math.cos(a) * 3.6, cy + Math.sin(a) * 3.6); }
    x.closePath(); x.stroke();
  }
  return new THREE.CanvasTexture(c);
}

// Damage you can see on a car, yours (st.dmg and st.dents from collide.js) or another player's (wearGhost() in net.js): every dent pushes the body and roof in
// round the point that was hit, along the hit, deepest in the middle and never more than DENT_MAX in all; badly bent,
// a lamp the dents come near breaks (LAMP_BREAK), the windows crack and break (st.dmg.glass, collide.js) and a flat tyre
// (st.dmg.tyre) sinks onto its rim. repair: true puts the car back as it was built.
const DENT_MAX = 0.32, LAMP_BREAK = 0.12;
// broken glass: cracks radiating from a few points, drawn once
let crackTex = null;
function cracks() {
  if (crackTex) return crackTex;
  const c = document.createElement("canvas"); c.width = c.height = 256;
  const x = c.getContext("2d");
  x.strokeStyle = "#e9f1f5"; x.lineWidth = 1.6; x.globalAlpha = 0.9;
  let q = 7; const r = () => (q = (q * 16807) % 2147483647) / 2147483647;
  for (let n = 0; n < 4; n++) {
    const cx = 40 + r() * 176, cy = 40 + r() * 176;
    for (let k = 0; k < 9; k++) {
      let a = k * 0.7 + r(), px = cx, py = cy; x.beginPath(); x.moveTo(px, py);
      for (let s = 0; s < 6; s++) { a += (r() - 0.5) * 0.6; px += Math.cos(a) * 16; py += Math.sin(a) * 16; x.lineTo(px, py); }
      x.stroke();
    }
    for (const rr of [14, 30]) { x.beginPath(); x.arc(cx, cy, rr, 0, 6.3); x.stroke(); }
  }
  crackTex = new THREE.CanvasTexture(c); crackTex.wrapS = crackTex.wrapT = THREE.RepeatWrapping;
  return crackTex;
}
function dentCar(car, dents, dmg, repair) {
  if (!car || !car.shell) return;
  for (const m of car.shell) {
    const p = m.geometry.attributes.position;
    if (!m.userData.orig) { if (repair) continue; m.userData.orig = p.array.slice(); }
    const o = m.userData.orig;
    if (repair) { p.array.set(o); p.needsUpdate = true; creaseNormals(m.geometry, 38); continue; }
    for (const d of dents) {
      const R = 0.55 + d.d * 1.2, depth = Math.min(0.22, d.d * 0.45);
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), y = p.getY(i), z = p.getZ(i), r = Math.hypot(x - d.lx, z - d.lz);
        if (r > R) continue;
        const k = depth * (1 + Math.cos(Math.PI * r / R)) / 2 * (y > 0.25 ? 1 : 0.4);
        let nx = x + d.nx * k, nz = z + d.nz * k, ny = y - k * 0.3;
        // never further than DENT_MAX from where it was built
        const ex = nx - o[i * 3], ey = ny - o[i * 3 + 1], ez = nz - o[i * 3 + 2], e = Math.hypot(ex, ey, ez);
        if (e > DENT_MAX) { const f = DENT_MAX / e; nx = o[i * 3] + ex * f; ny = o[i * 3 + 1] + ey * f; nz = o[i * 3 + 2] + ez * f; }
        p.setXYZ(i, nx, ny, nz);
      }
    }
    p.needsUpdate = true; creaseNormals(m.geometry, 38);
  }
  // the loose parts (bumpers, grille, lamps, mirrors, …) move with the dent where they sit
  for (const c of car.body.children) {
    if (car.shell.includes(c) || car.whole && c === car.whole.group) continue;
    if (!c.userData.p0) { if (repair) continue; c.userData.p0 = c.position.clone(); }
    const o = c.userData.p0;
    if (repair) { c.position.copy(o); continue; }
    for (const d of dents) {
      const R = 0.55 + d.d * 1.2, r = Math.hypot(o.x - d.lx, o.z - d.lz);
      if (r > R) continue;
      const k = Math.min(0.22, d.d * 0.45) * (1 + Math.cos(Math.PI * r / R)) / 2;
      c.position.x += d.nx * k; c.position.z += d.nz * k; c.position.y -= k * 0.3;
      if (c.position.distanceTo(o) > DENT_MAX) c.position.sub(o).setLength(DENT_MAX).add(o);
    }
  }
  // the lamps, one by one: a dent that comes near one hurts it, and past LAMP_BREAK it is broken (dark, no light)
  const lit = car.lamps || [];
  for (const c of car.body.children) {
    if (!lit.includes(c.userData.m0 || c.material)) continue;
    if (repair) { if (c.userData.m0) { c.material = c.userData.m0; c.userData.m0 = null; } c.userData.hurt = 0; continue; }
    const o = c.userData.p0 || c.position;
    for (const d of dents) {
      const R = 0.55 + d.d * 1.2, r = Math.hypot(o.x - d.lx, o.z - d.lz);
      if (r < R) c.userData.hurt = (c.userData.hurt || 0) + d.d * (1 - r / R);
    }
    if (c.userData.hurt > LAMP_BREAK && !c.userData.m0) { c.userData.m0 = c.material; c.material = car.brokenM; }
  }
  // the windows: whole, cracked, or broken (mostly gone)
  if (car.glassM) {
    const g = repair ? 0 : (dmg && dmg.glass) || 0, gm = car.glassM, stage = g > GLASS_BREAK ? 2 : g > GLASS_CRACK ? 1 : 0;
    if (gm.userData.stage !== stage) {
      gm.userData.stage = stage;
      gm.map = stage ? cracks() : null; gm.color.setHex(stage ? 0x8fa3b0 : 0x24323f);
      gm.opacity = stage === 2 ? 0.28 : stage ? 0.75 : 0.6; gm.needsUpdate = true;
    }
  }
  // flat tyres: the wheel sinks onto its rim (and the body leans that way: stepCar() in main.js)
  car.wheels.forEach((w, i) => {
    if (w.userData.y0 == null) w.userData.y0 = w.position.y;
    const flat = !repair && dmg && dmg.tyre && dmg.tyre[i] > TYRE_FLAT;
    w.position.y = w.userData.y0 * (flat ? 0.72 : 1);
  });
  wholeFresh(car); // what is drawn of it (carmesh.js)
}

// Mud or snow on a car: a see-through layer over the body, thickest low down and rising up the doors as uAmt (0…1)
// grows, in speckles (a noise of the car's own coordinates), and with uSnow on the top surfaces too (snow on the
// roof and bonnet). The amount and colour are set by grimeCar() in main.js; at 0 it draws nothing.
function grimeMat() {
  const m = mat(0x5a4630, { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }), look = m.onBeforeCompile;
  const u = (m.userData.u = { uAmt: { value: 0 }, uSnow: { value: 0 } });
  m.visible = false;
  m.onBeforeCompile = (sh) => {
    look.call(m, sh);
    Object.assign(sh.uniforms, u);
    sh.vertexShader = "varying vec3 vGP; varying vec3 vGN;\n" + sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n vGP = position; vGN = normal;");
    sh.fragmentShader = `uniform float uAmt; uniform float uSnow; varying vec3 vGP; varying vec3 vGN;
float gHash(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
float gNoise(vec3 p) {
  vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(gHash(i), gHash(i + vec3(1, 0, 0)), f.x), mix(gHash(i + vec3(0, 1, 0)), gHash(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(gHash(i + vec3(0, 0, 1)), gHash(i + vec3(1, 0, 1)), f.x), mix(gHash(i + vec3(0, 1, 1)), gHash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
` + sh.fragmentShader.replace("#include <color_fragment>", `#include <color_fragment>
  float gLine = 0.3 + 0.8 * uAmt;
  float gLow = smoothstep(gLine, gLine - 0.4, vGP.y) * (0.6 + uAmt);
  float gTop = uSnow * smoothstep(0.55, 0.9, normalize(vGN).y) * uAmt * 1.6;
  float gN = gNoise(vGP * 7.0) * 0.6 + gNoise(vGP * 21.0) * 0.4;
  float gM = max(gLow, gTop) - gN * 0.8;
  if (gM < 0.04) discard;
  diffuseColor.a *= clamp(gM * 2.5, 0.0, 0.92);`);
  };
  return m;
}

/** Set a car on the slope it stands on, wheels and all: the height under its nose and tail and under both sides. k eases
 * it there (1 at once); a car in the air is let go. The road and its verge are drawn a little above the ground
 * (ROAD_UP, VERGE_UP), so the car is lifted by as much. Only how it is drawn: the physics has its own slope. */
const ROAD_UP = 0.085, VERGE_UP = 0.06;
function tiltCar(g, idx, k) {
  const sn = Math.sin(g.rotation.y), cs = Math.cos(g.rotation.y), p = g.position, at = (f, l) => heightAt(p.x + sn * f + cs * l, p.z + cs * f - sn * l, idx);
  const on = Math.max(0, 1 - Math.max(0, p.y - heightAt(p.x, p.z, idx)) / 0.3), cap = (a) => Math.max(-0.5, Math.min(0.5, a)) * on;
  g.rotation.order = "YXZ"; // first the slope, then the way it points
  g.rotation.x += (cap(Math.atan2(at(-1.3, 0) - at(1.3, 0), 2.6)) - g.rotation.x) * k;
  g.rotation.z += (cap(Math.atan2(at(0, 0.75) - at(0, -0.75), 1.5)) - g.rotation.z) * k;
  p.y += roadLift(p.x, p.z, idx);
}
// how much higher the road's and the verge's surface is drawn than heightAt() says
function roadLift(x, z, idx) {
  const s = S[nearest(x, z, idx, 40)], side = Math.abs((x - s.x) * s.nx + (z - s.z) * s.nz);
  return (VERGE_UP + (ROAD_UP - VERGE_UP) * smooth01((W / 2 + 0.6 - side) / 0.6)) * smooth01((W / 2 + 3.9 - side) / 0.8);
}

// what every kit uses: `own` adds a mesh, `nose` and `tail` are ways round the car's ends from wheel arch to wheel arch and
// `along` one along a side (S0 to S1: between the arches), for a `strip` with a cross-section drawn along it
function kitTools({ P, Wd, R, bev, body, shell, shape, fz, rz }) {
  const own = (geo, m) => { const o = new THREE.Mesh(geo, m); o.castShadow = true; body.add(o); return o; };

  // ways along the body for a strip: round the nose or the tail from wheel arch to wheel arch, or along one side
  const X = Wd / 2, normals = (L) => L.map(([x, z], i) => { const a = L[Math.max(0, i - 1)], b = L[Math.min(L.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; let nx = (b[1] - a[1]) / l, nz = -(b[0] - a[0]) / l; if (nx * x + nz * z < 0) { nx = -nx; nz = -nz; } return [x, z, nx, nz]; });
  const round = (dir, from, y = 0.5) => {
    const E = Math.abs(dir > 0 ? fz(y) : rz(y)), H = []; for (let i = 0; i <= 10; i++) H.push([(X - bev) * i / 10, E]);
    for (let i = 1; i < 6; i++) { const a = i * Math.PI / 12; H.push([X - bev + bev * Math.sin(a), E - bev + bev * Math.cos(a)]); }
    const end = Math.min(from, E - bev - 0.03); // (a wheel arch that reaches into the corner must not make it run back)
    for (let i = 0; i <= 6; i++) H.push([X, E - bev + (end - E + bev) * i / 6]);
    return normals(H.slice(1).reverse().map(([x, z]) => [-x, z]).concat(H).map(([x, z]) => { const v = shape(x, y, dir * z); return [v[0], v[2]]; }));
  };
  const along = (k, a, b, y) => { const L = []; for (let i = 0; i <= 8; i++) { const v = shape(k * X, y, a + (b - a) * i / 8); L.push([v[0], v[2]]); } return normals(L); };
  const strip = (path, sec, m) => { const o = own(sweepGeo(path, sec), m); shell.push(o); return o; };
  const AG = archRoom(P) + 0.01, F = P.wf + R + Math.max(0.09, AG), B = -(P.wr - R - Math.max(0.09, AG)), S1 = P.wf - R - AG, S0 = P.wr + R + AG, nose = round(1, F), tail = round(-1, B);
  return { own, X, round, along, strip, nose, tail, F, B, S0, S1 };
}
function* kitCabin({ def, P, cab, belt, shell, shape, topAt, gx, seatZ }, own, open) {
  // the cabin: an opening in the body, and what you see in it as one mesh with a colour for each thing
  const zF = cab[0][0] - 0.14, zB = open ? -1.12 : P.trunk || cab[cab.length - 1][0] + 0.14, wide = P.old || def.wid < 1.6 ? gx(belt) - 0.05 : 9, wF = Math.min(wide, open ? 0.6 : 0.68), wB = Math.min(wide, open ? 0.64 : 0.7), cut = 0.13;
  const rim = [[wF - cut, zF], [wF, zF - cut], [wB, zB + cut], [wB - cut, zB]], hole = rim.concat(rim.slice().reverse().map(([x, z]) => [-x, z]));
  yield; shell[0].geometry = holeGeo(shell[0].geometry, hole, belt - 0.2);
  const deck = (x, z) => shape(x, topAt(z), z)[1], floorY = open ? 0.36 : 0.4, seatC = def.seat != null ? def.seat : 0x34363c, seam = def.seam != null ? def.seam : 0x494c53, inside = [], put = (g, c) => inside.push([g, c]);
  const slab = (w, h, l, c, x, y, z, tip = 0) => { const g = roundBox(w, h, l, 0.035); if (tip) g.rotateX(tip); g.translate(x, y, z); put(g, c); };
  { const pos = [], quad = (a, b, c, d) => pos.push(...a, ...b, ...c, ...a, ...c, ...d); hole.forEach(([x, z], i) => { const [u, v] = hole[(i + 1) % hole.length]; quad([x, deck(x, z), z], [u, deck(u, v), v], [u * 0.97, floorY, v], [x * 0.97, floorY, z]); pos.push(x * 0.97, floorY, z, u * 0.97, floorY, v, 0, floorY, (zF + zB) / 2); });
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); put(creaseNormals(g, 30), def.seat != null ? new THREE.Color(def.seat).multiplyScalar(0.55).getHex() : 0x222327); }
  slab(wF * 2 + 0.06, 0.2, 0.4, 0x26272b, 0, belt - 0.045, zF - 0.1); slab(0.42, 0.07, 0.2, 0x1c1d20, 0.34, belt + 0.06, zF - 0.17); slab(0.26, 0.3, 0.9, 0x2a2b2f, 0, 0.5, seatZ + 0.25); // dashboard, hood over the dials, tunnel
  for (const x of [-0.34, 0.34]) {
    slab(0.48, 0.16, 0.5, seatC, x, 0.52, seatZ + 0.12); slab(0.48, 0.62, 0.13, seatC, x, 0.83, seatZ - 0.23, -0.2); slab(0.27, 0.56, 0.05, seam, x, 0.84, seatZ - 0.165, -0.2);
    slab(0.27, 0.15, 0.085, seatC, x, belt + 0.255, seatZ - 0.32, -0.1); slab(0.03, 0.12, 0.03, 0x8d9197, x, belt + 0.17, seatZ - 0.3);
    if (def.parked) continue; // nobody in it
    const suit = x > 0 ? 0x2c4a86 : 0x9a2b2b; put(ball(0.2, 0.27, 0.14, x, belt - 0.08, seatZ - 0.08), suit); put(ball(0.24, 0.085, 0.11, x, belt + 0.09, seatZ - 0.08), suit); // shoulders
    for (const k of [-1, 1]) { const from = new THREE.Vector3(x + k * 0.2, belt + 0.07, seatZ - 0.06), to = x > 0 ? new THREE.Vector3(x + k * 0.13, belt - 0.02, seatZ + 0.36) : new THREE.Vector3(x + k * 0.1, belt - 0.22, seatZ + 0.22), d = to.clone().sub(from), g = limb(0.055, 0.042, d.length() + 0.08), turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, -1, 0), d.normalize()); g.applyMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(turn)); g.translate((from.x + to.x) / 2, (from.y + to.y) / 2, (from.z + to.z) / 2); put(g, suit); put(ball(0.05, 0.05, 0.05, to.x, to.y, to.z, 8), 0x1b1c1f); }
    const belts = roundBox(0.05, 0.44, 0.02, 0.008); for (const k of [-1, 1]) { const g = belts.clone(); g.rotateX(-0.06); g.translate(x + k * 0.09, belt - 0.05, seatZ + 0.065); put(g, 0xd23a2e); }
  }
  { const g = new THREE.TorusGeometry(0.175, 0.017, 8, 28); g.rotateX(-0.4); g.translate(0.34, belt - 0.01, seatZ + 0.4); put(g, 0x1a1b1e); const h = roundBox(0.32, 0.06, 0.03, 0.012); h.rotateX(-0.4); h.translate(0.34, belt - 0.01, seatZ + 0.405); put(h, 0x1a1b1e); }
  if (P.kit !== "mid") { const rz2 = open ? -0.93 : -1.02; const wide2 = P.prow ? 2 * gx(belt) - 0.16 : 1.25; slab(wide2, 0.16, 0.44, seatC, 0, 0.55, rz2 + 0.2); slab(wide2, 0.56, 0.13, seatC, 0, belt - 0.16, rz2 - 0.06, -0.2); // the rear seats
  for (const x of [-0.32, 0.32]) { slab(0.4, 0.44, 0.05, seam, x, belt - 0.16, rz2 + 0.005, -0.2); if (Math.max(...cab.map((c) => c[1])) > 1.3 && !["hump", "frog"].includes(P.kit)) slab(0.25, 0.13, 0.08, seatC, x, belt + 0.17, rz2 - 0.13, -0.1); }
  if (!open) slab(1.32, 0.03, rz2 - 0.1 - zB, 0x2b2d31, 0, belt - 0.06, (rz2 - 0.1 + zB) / 2); } // the cover over the boot (a mid-engined car has two seats, and its engine there)
  yield; own(mergeGeo(inside), mat(0xffffff, { vertexColors: true, roughness: 0.78, side: THREE.DoubleSide, def: open ? undefined : ["LK_CABIN"] }));
  return { hole, deck, zB };
}

// The classics (shape.old), drawn the same way: "brick" (a square estate of the eighties with a loaded roof rack),
// "long" (a square saloon of the eighties with an upright rear window), "hatch" and "sport" (two turbos with a sloping tailgate, of the eighties and the seventies), "wedge" (a pointed coupé with a glass tailgate), "grand" (a stately saloon of the seventies), "liner" (a big five-door of the nineties), "lynx" (a small round fastback), "owl" (a round two-door of
// the early sixties), "fox" (a sports coupé of the sixties), "hump" and "van" (the round two-door of the forties and the estate made of it, with free wings: shape.prow) and "frog" (the first little one, a drop with half covered wheels: shape.spats). Called by makeCar(), whose tools it gets.
function* oldKit(q) {
  const { plate, lamps, stopM, shell, def, kit, P, Wd, R, cab, belt, cabW, body, shape, add, box, beam, part, N, disc, bend, mirrored, swell, lacquer, paint, black, chrome, amber, lampM, tailM, lampHouse, fz, rz, topAt, gx, halfAt, doorR, doorE } = q;
  const { own, X, round, along, strip, nose, tail, F, B, S0, S1 } = kitTools(q); yield* kitCabin(q, own, false);
  const brick = kit === "brick", long = kit === "long", small = kit === "small", hatch = kit === "hatch", sport = kit === "sport", owl = kit === "owl", lynx = kit === "lynx", wedge = kit === "wedge", van = kit === "van", bulb = van || kit === "hump", frog = kit === "frog", early = bulb || frog || owl || lynx || kit === "fox", grand = kit === "grand", liner = kit === "liner", shiny = early || grand;
  yield; const coat = lacquer(def.col), rib = mat(0x25272b, { roughness: 0.62, shine: true }), alu = mat(0xb9bec3, { roughness: 0.3, metalness: 0.75, shine: true }), bright = mat(0xd3d7db, { roughness: 0.16, metalness: 0.9, shine: true }), ribs = lampPicture("ribs");
  const orange = mat(0xf07a10, { map: ribs, roughness: 0.12, shine: true }), clear = mat(0xeef2f4, { map: ribs, roughness: 0.12, shine: true }); tailM.map = ribs; lamps.push(orange); // breaks like the other lamps
  // points on the tail as [x, y], as N() has them for the nose
  const T = (P0) => P0.map(([x, y]) => { const z = rz(y); x *= Wd / 1.8; return [x, z + bend(x, z), y]; }), o = { both: true, neat: 1 };
  const oval = (x, y, rx, ry, at) => Array.from({ length: 16 }, (_, i) => { const a = i * Math.PI / 8; return at([[x + Math.cos(a) * rx, y + Math.sin(a) * ry]])[0]; });
  // a tailgate from y1 to y2, laid on the slope of the glasshouse: painted, with a window (its foot and top at y1 + foot and
  // yw) in a black or bright rubber; front: the windscreen in the same way
  const back = kit === "hump" ? cab.concat([[-1.66, 0.97]]) : kit === "frog" ? cab.concat([[-1.71, 0.74]]) : cab; // a curved back runs on under its foot, into the body
  const gate = (y1, y2, foot, yw, m2 = black, front = false, side = 0.065) => { // side: how far the window stays from the corners
    const ring = (y, h, d) => roundCorners([[-(gx(y) - d), y], [gx(y) - d, y], [gx(h) - d, h], [-(gx(h) - d), h]], d > 0.02 ? 0.1 : 0.01, 2), path = (Z, sh) => { Z.forEach(([x, y], i) => (i ? sh.lineTo(x, y) : sh.moveTo(x, y))); return sh; };
    const lay = (out, hole, off, m) => { const sh = path(out, new THREE.Shape()); sh.holes.push(path(hole, new THREE.Path())); const g = fineGeo(new THREE.ShapeGeometry(sh), 0.1), v = g.attributes.position; for (let i = 0; i < v.count; i++) { const y = v.getY(i); v.setXYZ(i, front ? v.getX(i) : -v.getX(i), y + off * 0.6, profileZ(back, y, front) + (front ? off : -off)); } own(creaseNormals(g, 40), m); };
    const seal = ring(y1 + foot, yw, side); lay(ring(y1, y2, 0.005), seal, 0.006, coat); lay(ring(y1 + foot - 0.014, yw + 0.012, side - 0.013), ring(y1 + foot + 0.014, yw - 0.014, side + 0.02), 0.01, m2);
  };

  yield; if (bulb) {
    // round bumpers with two uprights, a headlight at the end of each free wing, a mouth of level bars under the bow of the
    // bonnet and a bright line over its middle, a windscreen in two halves
    const y0 = 0.4, sec = [[0, y0 + 0.06], [0.05, y0 + 0.058], [0.08, y0 + 0.035], [0.09, y0], [0.08, y0 - 0.035], [0.05, y0 - 0.058], [0, y0 - 0.06]], line = (L, r) => own(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(L.map((v) => new THREE.Vector3(...v))), 40, r, 8), bright);
    yield; strip(round(1, F + 0.12), sec, chrome); yield; strip(round(-1, B + 0.12), sec, chrome);
    for (const k of [-1, 1]) for (const [z, d] of [[fz(y0), 1], [rz(y0), -1]]) add(ball(0.036, 0.115, 0.045, 0, 0, 0, 18), chrome, k * Wd * 0.2, y0 + 0.02, z + d * 0.08);
    const lx = Wd * 0.375, ly = P.ly - 0.045, r = 0.105, lz = fz(ly) + bend(lx, 2) + 0.005;
    for (const k of [-1, 1]) {
      const pod = new THREE.SphereGeometry(1, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), lens = pod.clone(); pod.rotateX(-Math.PI / 2); lens.rotateX(Math.PI / 2); pod.scale(r * 1.22, r * 1.22, 0.62); lens.scale(r * 0.95, r * 0.95, 0.04);
      for (const [g, m, z] of [[pod, paint, 0], [lens, lampM, 0.01], [new THREE.TorusGeometry(r * 1.05, 0.017, 10, 36), chrome, 0.006]]) own(g, m).position.set(k * lx, ly, lz + z);
    }
    const G = N(van ? [[0.36, 0.7], [0.4, 0.66], [0.4, 0.55], [0.36, 0.515]] : [[0.12, 0.79], [0.3, 0.725], [0.41, 0.64], [0.4, 0.55], [0.32, 0.505]]), F0 = N(van ? [[0.375, 0.722], [0.424, 0.67], [0.424, 0.54], [0.375, 0.493]] : [[0.125, 0.815], [0.315, 0.745], [0.435, 0.65], [0.424, 0.538], [0.33, 0.482]]);
    yield; part("frame", 0, mirrored(F0), bright, { neat: 1, lift: 0.014, round: 0.12 }); yield; part("grille", 0, mirrored(G), mat(0xffffff, { map: lampPicture(van ? "grid" : "rungs"), roughness: 0.3, metalness: 0.4, shine: true }), { neat: 1, lift: 0.022, round: 0.12 });
    { const L = []; for (let i = 0; i <= 10; i++) { const z = 0.86 + 1.12 * i / 10; L.push([0, shape(0, topAt(z), z)[1] + 0.004, z]); } line(L, 0.011); } // over the bonnet
    yield; gate(1.09, 1.46, 0.05, 1.41, bright, true); { const p = (y) => [0, y, profileZ(cab, y, true) + 0.012]; beam(bright, ...p(1.13), ...p(1.41), 0.028); } // the post down the middle of the windscreen
    for (const k of [-1, 1]) { const y = 1.3; box(0.03, 0.12, 0.045, bright, k * (gx(y) + 0.012), y, -0.21); box(0.032, 0.085, 0.03, orange, k * (gx(y) + 0.018), y, -0.21); } // turn signals high on the middle posts
    yield; for (const k of [-1, 1]) { const y = 0.99; line([0.72, 0.2, -0.4, -1.0, -1.35].map((z) => [shape(k * X, y, z)[0] + k * 0.003, y, z]), 0.009); yield; strip(along(k, S0, S1, 0.33), [[-0.01, 0.32], [0.012, 0.31], [0.014, 0.28], [-0.03, 0.27]], bright); }
    yield; part("tail0", 2.8, oval(0.72, 0.665, 0.05, 0.075, T), bright, { ...o, lift: 0.012 }); yield; part("tail", 2.8, oval(0.72, 0.665, 0.038, 0.063, T), tailM, { ...o, lift: 0.024 });
    plate(0.29, fz(0.32) + 0.07, 1);
    yield; if (van) {
      // two doors side by side over the whole back, each with a window, on hinges you can see
      yield; gate(1.1, 1.52, 0.05, 1.45, black, false, 0.075); const at = (y) => (y > 1.1 ? profileZ(cab, y, false) : rz(y)) - 0.012;
      beam(coat, 0, 1.13, at(1.13) + 0.026, 0, 1.42, at(1.42) + 0.03, 0.05); beam(black, 0, 1.12, at(1.12) - 0.014, 0, 1.49, at(1.49) - 0.004, 0.008); beam(black, 0, 0.56, at(0.7) + 0.008, 0, 1.0, at(0.95) + 0.008, 0.009);
      for (const k of [-1, 1]) for (const y of [0.83, 1.0]) box(0.09, 0.026, 0.02, coat, k * 0.6, y, rz(y) - 0.004); // (box() follows the bend by itself)
      box(0.02, 0.14, 0.03, bright, 0.05, 0.86, rz(0.86) - 0.02); plate(0.66, rz(0.66) - 0.014, -1);
    } else {
      // a small rear window high in the curved back, and the boot lid under it with its bright handle
      yield; gate(0.98, 1.47, 0.24, 1.385, bright, false, 0.26);
      yield; part("grip", Math.PI, mirrored(T([[0.1, 0.8], [0.1, 0.775]])), bright, { neat: 1, lift: 0.022, round: 0.2 }); plate(0.62, rz(0.6) - 0.02, -1);
      yield; part("lid", Math.PI, mirrored(T([[0.46, 0.94], [0.52, 0.8], [0.5, 0.53]])), black, { neat: 1, lift: 0.004, round: 0.12, hole: mirrored(T([[0.452, 0.932], [0.512, 0.8], [0.492, 0.538]])) });
    }
  } else if (frog) {
    // one thin bumper at each end, round headlights sunk in the rounded front, a low mouth of level bars with a bright
    // moustache over it, a windscreen in two halves, a rear window like a letterbox and, as on the first ones, no boot lid
    const y0 = 0.36, sec = [[0, y0 + 0.045], [0.05, y0 + 0.043], [0.07, y0 + 0.028], [0.08, y0], [0.07, y0 - 0.028], [0.05, y0 - 0.043], [0, y0 - 0.045]], line = (L, r) => own(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(L.map((v) => new THREE.Vector3(...v))), 40, r, 8), bright);
    yield; strip(round(1, F + 0.05), sec, chrome); yield; strip(round(-1, B + 0.05), sec, chrome);
    for (const k of [-1, 1]) for (const [z, d] of [[fz(y0), 1], [rz(y0), -1]]) add(ball(0.03, 0.08, 0.04, 0, 0, 0, 18), chrome, k * Wd * 0.22, y0 + 0.015, z + d * 0.07);
    const lx = Wd * 0.36, ly = P.ly, r = 0.092, lz = fz(ly) + bend(lx, 2) + 0.012;
    for (const k of [-1, 1]) {
      const pod = new THREE.SphereGeometry(1, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), lens = pod.clone(); pod.rotateX(-Math.PI / 2); lens.rotateX(Math.PI / 2); pod.scale(r * 1.25, r * 1.25, 0.5); lens.scale(r * 0.95, r * 0.95, 0.04);
      for (const [g, m, z] of [[pod, paint, 0], [lens, lampM, 0.01], [new THREE.TorusGeometry(r * 1.05, 0.015, 10, 36), chrome, 0.006]]) own(g, m).position.set(k * lx, ly, lz + z);
    }
    const G = N([[0.12, 0.605], [0.36, 0.575], [0.43, 0.525], [0.4, 0.475], [0.12, 0.465]]); yield; part("frame", 0, mirrored(N([[0.12, 0.628], [0.37, 0.597], [0.458, 0.53], [0.415, 0.453], [0.12, 0.443]])), bright, { neat: 1, lift: 0.012, round: 0.12 });
    yield; part("grille", 0, mirrored(G), mat(0xffffff, { map: lampPicture("rungs"), roughness: 0.3, metalness: 0.4, shine: true }), { neat: 1, lift: 0.02, round: 0.12 });
    { const L = []; for (let i = 0; i <= 12; i++) { const z = 0.72 + 1.0 * i / 12; L.push([0, shape(0, topAt(z), z)[1] + 0.004, z]); } line(L, 0.01); } // over the bonnet
    yield; gate(1.03, 1.36, 0.05, 1.32, bright, true); { const p = (y) => [0, y, profileZ(cab, y, true) + 0.012]; beam(bright, ...p(1.06), ...p(1.32), 0.026); } // the post down the middle of the windscreen
    yield; gate(0.76, 1.36, 0.41, 1.295, bright, false, 0.29);
    yield; for (const k of [-1, 1]) { const y = 1.2; box(0.03, 0.11, 0.042, bright, k * (gx(y) + 0.012), y, -0.35); box(0.032, 0.08, 0.028, orange, k * (gx(y) + 0.018), y, -0.35); // turn signals on the middle posts
      yield; strip(along(k, S0, S1, 0.33), [[-0.01, 0.31], [0.01, 0.3], [0.012, 0.275], [-0.03, 0.265]], bright); }
    yield; part("tail0", 2.8, oval(0.62, 0.6, 0.042, 0.062, T), bright, { ...o, lift: 0.012 }); yield; part("tail", 2.8, oval(0.62, 0.6, 0.031, 0.051, T), tailM, { ...o, lift: 0.024 });
    plate(0.27, fz(0.3) + 0.05, 1); plate(0.58, rz(0.56) - 0.02, -1);
  } else if (early) {
    // slender chrome bumpers with two uprights, a round headlight at the end of each front wing and tall oval tail lights
    const y0 = owl ? 0.405 : 0.37, sec = [[0, y0 + 0.055], [0.06, y0 + 0.055], [0.085, y0 + 0.04], [0.1, y0], [0.085, y0 - 0.04], [0.06, y0 - 0.055], [0, y0 - 0.055]];
    yield; strip(round(1, F + (owl || lynx ? 0.05 : 0.16)), sec, chrome); yield; strip(round(-1, B + (owl ? 0.3 : lynx ? 0.05 : 0.16)), sec, chrome);
    for (const k of [-1, 1]) for (const [z, d] of [[fz(y0), 1], [rz(y0), -1]]) add(ball(owl ? 0.042 : 0.036, owl ? 0.125 : 0.095, owl ? 0.055 : 0.045, 0, 0, 0, 18), chrome, k * Wd * 0.2, y0 + 0.02, z + d * 0.085);
    const lx = Wd * (owl ? 0.365 : 0.35), ly = P.ly, lz = fz(ly) + bend(lx, 2) + (owl ? 0.05 : 0.045), r = owl ? 0.104 : 0.1;
    if (!lynx) for (const k of [-1, 1]) {
      const wing = new THREE.SphereGeometry(1, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), lens = new THREE.SphereGeometry(1, 28, 10, 0, Math.PI * 2, 0, Math.PI / 2); for (const g of [wing, lens]) g.rotateX(g === wing ? -Math.PI / 2 : Math.PI / 2);
      wing.scale(r * 1.24, r * 1.24, 0.6); lens.scale(r * 0.95, r * 0.95, 0.035);
      for (const [g, m, z] of [[wing, paint, 0], [lens, lampM, 0.012], [new THREE.TorusGeometry(r * 1.06, 0.017, 10, 36), chrome, 0.008]]) own(g, m).position.set(k * lx, ly, lz + z);
    }
    yield; if (owl) {
      // two mouths side by side, wide and low, in bright frames with level bars; a keel runs down the bonnet between them.
      // Oblong turn signals round the corners
      const G = N([[0.05, 0.728], [0.3, 0.722], [0.4, 0.69], [0.455, 0.62], [0.445, 0.56], [0.39, 0.532], [0.05, 0.522]]), A = N([[0.6, 0.572], [0.795, 0.572], [0.795, 0.522], [0.6, 0.522]]);
      yield; part("frame", 0, swell(G, 0.017), bright, { ...o, lift: 0.014, round: 0.08 }); yield; part("grille", 0, G, mat(0xffffff, { map: lampPicture("rungs"), roughness: 0.3, metalness: 0.4, shine: true }), { ...o, lift: 0.02, round: 0.08 });
      yield; part("turn0", 0.6, swell(A, 0.012), bright, { ...o, lift: 0.01, round: 0.12 }); yield; part("turn", 0.6, A, orange, { ...o, lift: 0.018, round: 0.12 });
      const id = def.name + "|keel"; let g = carParts.get(id);
      if (!g) {
        const ray = new THREE.Raycaster(), rows = [], up = 34, wide = 10, pos = []; // laid on the body: shot at from all round a point inside the nose
        for (let i = 0; i <= up; i++) {
          const a = -0.06 + i / up * 1.86, w = 0.055 + 0.075 * Math.min(1, i / up * 1.5), h = 0.042 * Math.min(1, (up - i) / (up * 0.55)), row = []; rows.push(row);
          for (let j = 0; j <= wide; j++) { const u = j / wide * 2 - 1, d = new THREE.Vector3(0, Math.sin(a), Math.cos(a)); ray.set(new THREE.Vector3(u * w, 0.55, 1.45).addScaledVector(d, 3), d.clone().negate()); const hit = ray.intersectObject(q.shell[0], false)[0]; row.push(hit ? hit.point.clone().addScaledVector(d, h * (1 - Math.abs(u)) ** 1.4 + (Math.abs(u) === 1 ? -0.004 : 0.001)) : null); }
        }
        for (let i = 0; i < up; i++) for (let j = 0; j < wide; j++) { const [p1, p2, p3, p4] = [rows[i][j], rows[i][j + 1], rows[i + 1][j + 1], rows[i + 1][j]]; if (p1 && p2 && p3 && p4) for (const v of [p1, p2, p3, p1, p3, p4]) pos.push(v.x, v.y, v.z); }
        g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g = creaseNormals(g, 40); carParts.set(id, g);
      }
      shell.push(own(g.clone(), coat)); // dents with the bonnet: a copy, as the kept one is shared
      yield; gate(0.99, 1.325, 0.05, 1.3, bright); yield; gate(0.99, 1.325, 0.05, 1.305, bright, true); // painted corners round the rear window and the windscreen
      for (const k of [-1, 1]) beam(bright, k * (gx(1.05) + 0.004), 1.05, 0.27, k * (gx(1.31) + 0.004), 1.31, 0.25, 0.016); // the little vent window's post
    } else if (lynx) { // its lamps and oval grille come from makeCar(): bright rubbers round the windscreen and the rear window, turn signals under the lamps
      yield; gate(1.0, 1.35, 0.05, 1.32, bright); yield; gate(1.0, 1.35, 0.05, 1.325, bright, true);
      const A = N([[0.6, 0.545], [0.76, 0.545], [0.76, 0.5], [0.6, 0.5]]); yield; part("turn0", 0.5, swell(A, 0.01), bright, { ...o, lift: 0.01, round: 0.1 }); yield; part("turn", 0.5, A, orange, { ...o, lift: 0.018, round: 0.1 });
    } else { // one low, wide mouth with rounded ends
      const G = N([[0.33, 0.655], [0.4, 0.61], [0.4, 0.55], [0.33, 0.5]]);
      yield; part("turn0", 0.4, disc(0.7, 0.5, 0.04), bright, { ...o, lift: 0.01 }); yield; part("turn", 0.4, disc(0.7, 0.5, 0.03), orange, { ...o, lift: 0.018 });
      yield; part("frame", 0, mirrored(N([[0.345, 0.678], [0.424, 0.622], [0.424, 0.54], [0.345, 0.478]])), bright, { neat: 1, lift: 0.014, round: 0.16 }); yield; part("grille", 0, mirrored(G), mat(0xffffff, { map: lampPicture("grid"), roughness: 0.3, metalness: 0.4, shine: true }), { neat: 1, lift: 0.022, round: 0.16 });
    }
    yield; if (owl) { // upright lights at the end of the rear wings, red with an amber middle, and a round reflector below each
      const L = [[0.635, 0.665], [0.635, 0.82], [0.655, 0.868], [0.695, 0.885], [0.735, 0.868], [0.755, 0.82], [0.755, 0.665]];
      yield; part("tail0", 2.8, swell(T(L), 0.013), bright, { ...o, lift: 0.014, round: 0.08 }); yield; part("tail", 2.8, T(L), tailM, { ...o, lift: 0.024, round: 0.08 });
      yield; part("tailA", 2.8, T([[0.64, 0.735], [0.64, 0.805], [0.75, 0.805], [0.75, 0.735]]), orange, { ...o, lift: 0.031, round: 0.04 }); yield; part("reflector", 2.8, oval(0.695, 0.6, 0.032, 0.032, T), tailM, { ...o, lift: 0.016 });
    } else if (lynx) { // upright rounded lights at the end of the rear wings: amber on top, red below
      const L = [[0.575, 0.6], [0.575, 0.76], [0.6, 0.79], [0.69, 0.79], [0.715, 0.76], [0.715, 0.6], [0.69, 0.575], [0.6, 0.575]];
      yield; part("tail0", 2.8, swell(T(L), 0.012), bright, { ...o, lift: 0.012, round: 0.05 }); yield; part("tail", 2.8, T(L), tailM, { ...o, lift: 0.022, round: 0.05 }); yield; part("tailA", 2.8, T([[0.583, 0.705], [0.583, 0.76], [0.605, 0.782], [0.685, 0.782], [0.707, 0.76], [0.707, 0.705]]), orange, { ...o, lift: 0.029, round: 0.04 });
    } else { yield; part("tail0", 2.8, oval(0.68, 0.76, 0.063, 0.109, T), bright, { ...o, lift: 0.012 }); yield; part("tail", 2.8, oval(0.68, 0.76, 0.05, 0.095, T), tailM, { ...o, lift: 0.024 }); }
    yield; part("lid", Math.PI, mirrored(T([[0.5, owl ? 0.62 : 0.575], [0.5, owl ? 0.615 : 0.57]])), black, { lift: 0.004, round: 0.02 });
    yield; part("grip", Math.PI, mirrored(T([[0.13, 0.79], [0.13, 0.765]])), bright, { neat: 1, lift: 0.022, round: 0.2 });
    plate(owl ? 0.315 : 0.29, fz(0.32) + 0.075, 1); plate(owl ? 0.69 : lynx ? 0.65 : 0.67, rz(lynx ? 0.65 : 0.68) - 0.014, -1);
    yield; if (owl) for (const k of [-1, 1]) strip(along(k, -1.93, 1.9, 0.82), [[0, 0.831], [0.01, 0.828], [0.012, 0.814], [0, 0.809]], bright); // the bright line along the waist
    yield; for (const k of [-1, 1]) strip(along(k, S0, S1, 0.35), [[-0.01, 0.315], [0.01, 0.305], [0.012, 0.275], [-0.03, 0.265]], bright);
    if (P.side === "sweep") for (const k of [-1, 1]) { // a chrome line along the side that swings up into the tail fin
      const L = [[0.98, 0.705], [0.5, 0.7], [0, 0.7], [-0.45, 0.715], [-0.8, 0.765], [-1.1, 0.85], [-1.4, 0.87], [-1.75, 0.88]].map(([z, y]) => { const v = shape(k * X, y, z); return new THREE.Vector3(v[0] + k * (z < -1 ? 0.01 : 0.002), y, z); }); own(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(L), 60, 0.011, 8), bright);
    }
  } else if (grand) {
    // bright bumpers with a black band, a tall upright grille of thin bars standing out of the nose, a big round lamp on
    // each side with a little round grille beside it, and a bright line along the waist
    const y0 = 0.44, sec = [[0, y0 + 0.07], [0.07, y0 + 0.066], [0.095, y0 + 0.045], [0.095, y0 - 0.045], [0.07, y0 - 0.066], [0, y0 - 0.07]]; yield; for (const p of [nose, tail]) { yield; strip(p, sec, chrome); yield; strip(p, [[0.09, y0 + 0.036], [0.108, y0 + 0.03], [0.108, y0 - 0.03], [0.09, y0 - 0.036]], rib); }
    yield; const gy = 0.683, gz = fz(gy), bars = mat(0xffffff, { map: lampPicture("bars"), roughness: 0.3, metalness: 0.4, shine: true });
    own(roundBox(0.7, 0.315, 0.16, 0.035), chrome).position.set(0, gy, gz - 0.015); own(new THREE.PlaneGeometry(0.635, 0.255), bars).position.set(0, gy, gz + 0.067);
    { const L = [], H = []; for (let i = 0; i <= 8; i++) { const z = 2.12 - 1.1 * i / 8, w = 0.33 - 0.05 * i / 8; for (const x of [-w, w]) (x < 0 ? L : H).push(new THREE.Vector3(x, shape(x, topAt(z), z)[1] - 0.004, z)); } for (const q2 of [L, H]) own(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(q2), 24, 0.013, 8), paint); } // the raised middle of the bonnet
    yield; for (const k of [-1, 1]) {
      const lx = Wd * 0.392, ly = 0.725, r = 0.108, lz = fz(ly) + bend(lx, 2) + 0.004, sx = Wd * 0.272, sy = 0.655, sz = fz(sy) + bend(sx, 2) + 0.012;
      const lens = new THREE.SphereGeometry(1, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2); lens.rotateX(Math.PI / 2); lens.scale(r * 0.93, r * 0.93, 0.035); own(lens, lampM).position.set(k * lx, ly, lz + 0.012);
      const rim = new THREE.CylinderGeometry(r * 1.06, r * 1.1, 0.12, 32); rim.rotateX(Math.PI / 2); own(rim, paint).position.set(k * lx, ly, lz - 0.055); own(new THREE.TorusGeometry(r, 0.014, 10, 36), chrome).position.set(k * lx, ly, lz + 0.008);
      const little = new THREE.CircleGeometry(0.062, 24); own(little, bars).position.set(k * sx, sy, sz + 0.01); own(new THREE.TorusGeometry(0.064, 0.009, 8, 28), chrome).position.set(k * sx, sy, sz + 0.008);
      yield; strip(along(k, -2.12, 2.0, 0.815), [[0, 0.826], [0.01, 0.823], [0.012, 0.809], [0, 0.804]], bright); yield; strip(along(k, S0, S1, 0.35), [[-0.01, 0.325], [0.01, 0.315], [0.012, 0.285], [-0.03, 0.275]], bright);
    }
    const c = X * 0.96, e = fz(0.55), E = rz(0.7), A = N([[0.64, 0.578], [0.64, 0.528]]).concat([[c, e - 0.17, 0.53], [c, e - 0.17, 0.576]]);
    yield; part("turn0", 0.6, swell(A, 0.008), bright, { ...o, lift: 0.008, round: 0.06 }); yield; part("turn", 0.6, A, orange, { ...o, lift: 0.018, round: 0.06 });
    // upright tail lights at the corners: amber, a slim clear one and red; between them the plate under a bright grip
    yield; const T0 = T([[0.7, 0.565], [0.7, 0.845]]).concat([[c, E + 0.09, 0.845], [c, E + 0.09, 0.565]]), row = (n, y1, y2, m) => part(n, 2.75, T([[0.712, y1], [0.712, y2]]).concat([[c, E + 0.08, y2], [c, E + 0.08, y1]]), m, { ...o, lift: 0.024, round: 0.04 });
    yield; part("tail0", 2.75, swell(T0, 0.01), bright, { ...o, lift: 0.012, round: 0.05 }); row("tail", 0.575, 0.69, tailM); row("tailW", 0.697, 0.735, clear); row("tailA", 0.742, 0.835, orange);
    yield; part("lid", Math.PI, mirrored(T([[0.66, 0.9], [0.66, 0.56]])), black, { neat: 1, lift: 0.004, round: 0.03, hole: mirrored(T([[0.653, 0.894], [0.653, 0.567]])) });
    yield; part("grip", Math.PI, mirrored(T([[0.24, 0.79], [0.24, 0.765]])), bright, { neat: 1, lift: 0.022, round: 0.1 }); plate(0.68, rz(0.68) - 0.018, -1); plate(0.43, fz(0.44) + 0.108, 1);
    yield; gate(0.97, 1.375, 0.035, 1.335, bright, false, 0.08);
  } else if (liner) {
    // bumpers and skirts in the body colour with a black strip round the whole car, a low bright grille of three openings
    // with broad lamps beside it, one low band of lamps across the tail and a wing at the foot of the big tailgate
    const sec = [[0, 0.56], [0.05, 0.555], [0.07, 0.535], [0.075, 0.42], [0.06, 0.3], [0.03, 0.255], [-0.03, 0.245]], y = 0.515;
    yield; for (const p of [nose, tail]) { yield; strip(p, sec, coat); yield; strip(p, [[0.068, y + 0.03], [0.086, y + 0.026], [0.09, y], [0.086, y - 0.026], [0.068, y - 0.03]], rib); }
    yield; for (const k of [-1, 1]) { yield; for (const [a, b] of [[S0, S1], [F, fz(y) - 0.2], [rz(y) + 0.2, -B]]) if (b - a > 0.1) strip(along(k, a, b, y), [[0, y + 0.03], [0.016, y + 0.026], [0.022, y + 0.01], [0.022, y - 0.01], [0.016, y - 0.026], [0, y - 0.03]], rib); yield; strip(along(k, S0, S1, 0.35), [[-0.01, 0.36], [0.012, 0.34], [0.024, 0.27], [-0.04, 0.235]], coat); }
    yield; const c = X * 0.96, e = fz(0.65), E = rz(0.8), lo = 0.598, hi = 0.712, slats = mat(0x8d9298, { map: lampPicture("louvre"), roughness: 0.5, shine: true });
    const L = N([[0.375, hi], [0.735, hi - 0.004], [0.735, lo], [0.35, lo]]), A = N([[0.75, hi - 0.004], [0.75, lo]]).concat([[c, e - 0.24, lo + 0.014], [c, e - 0.24, hi - 0.008]]);
    yield; part("lampRim", 0.3, swell(L, 0.01), black, { ...o, lift: 0.008, round: 0.05 }); yield; part("lamp", 0.3, L, lampHouse("fluted"), { ...o, lift: 0.016, round: 0.05 }); yield; part("beam", 0.3, N([[0.4, hi - 0.02], [0.55, hi - 0.02], [0.55, lo + 0.018], [0.385, lo + 0.018]]), lampM, { ...o, lift: 0.022, round: 0.12 });
    yield; part("turn0", 0.75, swell(A, 0.008), black, { ...o, lift: 0.007, round: 0.05 }); yield; part("turn", 0.75, A, orange, { ...o, lift: 0.015, round: 0.05 });
    yield; part("mid0", 0, mirrored(N([[0.362, 0.73], [0.33, 0.594]])), bright, { neat: 1, lift: 0.02, round: 0.06 }); yield; part("mid", 0, mirrored(N([[0.262, 0.715], [0.24, 0.609]])), slats, { neat: 1, lift: 0.028, round: 0.06 });
    yield; part("side", 0, N([[0.282, 0.714], [0.345, 0.714], [0.319, 0.61], [0.26, 0.61]]), slats, { ...o, lift: 0.028, round: 0.1 });
    yield; { const W = N([[0.6, 0.4], [0.74, 0.4], [0.74, 0.335], [0.6, 0.335]]); yield; part("fog0", 0.2, swell(W, 0.01), black, { ...o, lift: 0.088, round: 0.1 }); yield; part("fog", 0.2, W, lampHouse("clear"), { ...o, lift: 0.095, round: 0.1 }); }
    yield; const y1 = 0.7, ym = 0.785, y2 = 0.875, smoke = mat(0x2c1114, { roughness: 0.1, shine: true }), T0 = T([[0.5, y1], [0.5, y2]]).concat([[c, E + 0.17, y2 - 0.01], [c, E + 0.17, y1]]), row = (n, u, v, m) => part(n, 2.62, T([[0.51, u], [0.51, v]]).concat([[c, E + 0.155, v], [c, E + 0.155, u]]), m, { ...o, lift: 0.024, round: 0.04 });
    yield; part("tail0", 2.62, swell(T0, 0.01), black, { ...o, lift: 0.01, round: 0.05 }); row("tail", y1 + 0.008, ym, tailM); row("tailA", ym + 0.005, y2 - 0.014, smoke);
    yield; part("panel", Math.PI, mirrored(T([[0.49, y2 + 0.004], [0.49, y1 - 0.004]])), black, { neat: 1, lift: 0.01, round: 0.03 }); yield; if (!def.camper) part("band", Math.PI, mirrored(T([[0.482, ym], [0.482, y1 + 0.008]])), tailM, { neat: 1, lift: 0.02, round: 0.03 });
    plate(0.625, rz(0.62) - 0.02, -1); plate(0.44, fz(0.44) + 0.085, 1);
    yield; part("lidS", Math.PI, T([[0.495, 0.57], [0.503, 0.57], [0.503, 0.69], [0.495, 0.69]]), black, { ...o, lift: 0.004, round: 0.02 });
    yield; gate(1.03, 1.375, 0.03, 1.34, black, false, 0.075);
    if (!def.camper) { const y3 = profileTop(cab, -1.12) - 0.012, g = box(0.3, 0.03, 0.05, stopM, 0, y3 - 0.012, -1.27); g.rotation.x = -0.35; } // the third brake light over the window
    yield; if (!def.camper) { const zs = -1.98, yw = topAt(-2.05) + 0.03, W2 = 1.42, wing = panelGeo([[zs + 0.04, yw - 0.02], [zs - 0.02, yw + 0.035], [zs - 0.2, yw + 0.06], [zs - 0.32, yw + 0.075], [zs - 0.33, yw + 0.055], [zs - 0.2, yw + 0.025], [zs - 0.04, yw - 0.03]], W2, 0.01, 2, (x, yy, z) => { const u = Math.abs(x) / (W2 / 2); return [x, yy - 0.075 * u ** 6, z + 0.09 * u ** 4]; }, 0.12); own(wing, coat); }
  } else {
    // heavy bumpers: a bright one with a black band in it on the estate, black rubber on the other two, over a dark chin
    const sec = brick ? [[0, 0.565], [0.085, 0.56], [0.105, 0.54], [0.105, 0.43], [0.085, 0.41], [0, 0.405]] : [[0, 0.555], [0.06, 0.55], [0.085, 0.53], [0.09, 0.43], [0.07, 0.395], [0, 0.385]];
    yield; for (const p of [nose, tail]) { yield; strip(p, sec, brick ? alu : rib); yield; if (brick) strip(p, [[0.1, 0.52], [0.118, 0.515], [0.118, 0.455], [0.1, 0.45]], rib); else strip(p, [[0.086, 0.51], [0.093, 0.506], [0.094, 0.494], [0.088, 0.49]], sport || long ? bright : black); }
    yield; if (!brick) strip(nose, [[0, 0.4], [0.01, 0.335], [0.014, 0.26], [0.03, 0.205], [0.025, 0.185], [-0.02, 0.18]], rib); // the air dam
    yield; for (const k of [-1, 1]) {
      yield; if (sport) for (const [y, h] of [[0.52, 0.032], [0.468, 0.012]]) strip(along(k, S0, S1, y), [[0, y + h / 2], [0.005, y + h / 2], [0.005, y - h / 2], [0, y - h / 2]], mat(def.stripe, { roughness: 0.3, metalness: 0.4, shine: true })); // silver stripes
      else { const y = 0.52; yield; for (const [a, b] of [[S0, S1], [F, fz(y) - 0.2], [rz(y) + 0.2, -B]]) if (b - a > 0.1) strip(along(k, a, b, y), [[0, y + 0.03], [0.014, y + 0.027], [0.02, y + 0.012], [0.02, y - 0.012], [0.014, y - 0.027], [0, y - 0.03]], rib); }
      yield; strip(along(k, S0, S1, 0.35), [[-0.01, 0.34], [0.006, 0.33], [0.014, 0.25], [-0.04, 0.2]], brick || long ? coat : rib);
    }
    const c = X * (hatch ? 0.965 : 0.96);
    if (small) lampM.color.set(0xffd21f); // yellow glass
    yield; if (!wedge) { // (the wedge has pop-up lights, from makeCar())
    // the lamps: big and upright, an amber turn signal round the corner
    const lo = brick ? 0.605 : long ? 0.6 : 0.588, hi = brick ? 0.785 : long ? 0.765 : small ? 0.74 : 0.722, a = brick ? 0.42 : 0.4, e = fz(0.65);
    const L = N([[a, hi], [0.725, hi], [0.725, lo], [a, lo]]), A = N([[0.745, hi], [0.745, lo]]).concat([[c, e - 0.2, lo + 0.012], [c, e - 0.2, hi - 0.006]]);
    yield; part("lampRim", 0.3, swell(L, 0.012), brick ? bright : black, { ...o, lift: 0.008, round: 0.05 }); yield; part("lamp", 0.3, L, small ? lampM : lampHouse("square"), { ...o, lift: 0.016, round: 0.05 });
    yield; part("beam", 0.3, N([[a + 0.02, hi - 0.018], [0.705, hi - 0.018], [0.705, lo + 0.018], [a + 0.02, lo + 0.018]]), lampM, { ...o, lift: 0.022, round: 0.1 });
    yield; part("turn0", 0.72, swell(A, 0.01), black, { ...o, lift: 0.007, round: 0.05 }); yield; part("turn", 0.72, A, orange, { ...o, lift: 0.015, round: 0.05 });
    }
    yield; if (brick) { // a tall square grille in a chrome frame
      yield; part("frame", 0, mirrored(N([[0.385, 0.8], [0.385, 0.592]])), bright, { neat: 1, lift: 0.024, round: 0.03 }); yield; part("grille", 0, mirrored(N([[0.362, 0.78], [0.362, 0.612]])), mat(0xffffff, { map: lampPicture("grid"), roughness: 0.3, metalness: 0.4, shine: true }), { neat: 1, lift: 0.032, round: 0.02 });
    } else if (long) { // a wide, flat one of black squares in a chrome frame, up to the lamps; two oblong fog lamps in the air dam
      yield; part("frame", 0, mirrored(N([[0.38, 0.81], [0.38, 0.588]])), bright, { neat: 1, lift: 0.024, round: 0.03 }); yield; part("grille", 0, mirrored(N([[0.364, 0.795], [0.364, 0.603]])), mat(0x74797e, { map: lampPicture("grid"), roughness: 0.5, shine: true }), { neat: 1, lift: 0.032, round: 0.02 });
      const G = N([[0.46, 0.335], [0.66, 0.335], [0.66, 0.255], [0.46, 0.255]]); yield; part("fog0", 0.2, swell(G, 0.012), black, { ...o, lift: 0.034, round: 0.08 }); yield; part("fog", 0.2, G, lampHouse("clear"), { ...o, lift: 0.042, round: 0.08 });
    } else if (small) { // a wide black one of level slats from lamp to lamp, rows of slits in the bonnet, and two stripes along the waist and up the rear pillar
      yield; part("frame", 0, mirrored(N([[0.385, 0.752], [0.385, 0.583]])), rib, { neat: 1, lift: 0.02, round: 0.03 }); yield; part("grille", 0, mirrored(N([[0.37, 0.74], [0.37, 0.597]])), mat(0x8d9298, { map: lampPicture("louvre"), roughness: 0.5, shine: true }), { neat: 1, lift: 0.028, round: 0.02 });
      const slit = (x, z) => { const p = shape(x, topAt(z), z), g = box(0.17, 0.014, 0.035, rib, p[0], p[1] + 0.006, z); g.rotation.x = 0.35; };
      for (const x of [-0.5, -0.19, 0.19, 0.5]) for (let i = 0; i < 6; i++) slit(x, 1.62 - i * 0.075);
      const blue = mat(0x1f6fc4, { roughness: 0.35, shine: true }), yellow = mat(def.stripe, { roughness: 0.35, shine: true });
      yield; for (const [n, m, d] of [["Y", yellow, 0], ["B", blue, 0.034]]) {
        const L = [[1.9, 0.735], [0.9, 0.85], [0, 0.88], [-1.5, 0.915], [-1.95, 0.905]], up = L.map(([z, y]) => [X, z, y - d]), low = L.map(([z, y]) => [X, z, y - d - 0.03]).reverse();
        yield; part("stripe" + n, Math.PI / 2, up.concat(low), m, { ...o, lift: 0.006, round: 0.01 });
        for (const k of [-1, 1]) { const at = (z, y) => [k * (gx(y) + 0.012), y, z]; beam(m, ...at(-1.3 - d * 1.3, 0.985), ...at(-0.87 - d * 1.3, 1.33), 0.03); }
      }
      for (const k of [-1, 1]) { // behind the stripes the pillar is black, as the tailgate
        const Q = [[-1.33, 0.98], [-0.9, 1.325], [-0.98, 1.325], [-1.9, 0.98]].map(([z, y]) => [k * (gx(y) + 0.007), y, z]), I = k > 0 ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3], g = new THREE.BufferGeometry();
        g.setAttribute("position", new THREE.Float32BufferAttribute(I.flatMap((i) => Q[i]), 3)); g.computeVertexNormals(); own(g, coat);
        const at = (y) => [k * (gx(y) + 0.004), y + 0.006, profileZ(cab, y, false) - 0.006]; beam(coat, ...at(0.985), ...at(1.335), 0.05);
      }
    } else if (wedge) { // only a low slot under the edge of the bonnet, with a turn signal running round each corner
      const e2 = fz(0.6);
      yield; part("slot", 0, mirrored(N([[0.44, 0.632], [0.44, 0.578]])), black, { neat: 1, lift: 0.008, round: 0.03 }); yield; part("slotS", 0, mirrored(N([[0.425, 0.624], [0.425, 0.586]])), mat(0xffffff, { map: lampPicture("louvre"), roughness: 0.4 }), { neat: 1, lift: 0.014, round: 0.03 });
      const A2 = N([[0.53, 0.63], [0.74, 0.63], [0.74, 0.588], [0.53, 0.588]]).concat(); A2.splice(2, 0, [X * 0.965, e2 - 0.2, 0.63], [X * 0.965, e2 - 0.2, 0.588]);
      yield; part("turn0", 0.62, swell(A2, 0.01), black, { ...o, lift: 0.007, round: 0.04 }); yield; part("turn", 0.62, A2, orange, { ...o, lift: 0.015, round: 0.04 });
    } else { // three parts between the lamps: a tall one in a frame in the middle, a low one on each side
      yield; const slats = mat(0xffffff, { map: lampPicture("louvre"), roughness: 0.4 }), fr = sport ? bright : mat(0x4a4e53, { roughness: 0.4, metalness: 0.5, shine: true });
      yield; part("mid0", 0, mirrored(N([[0.2, 0.742], [0.165, 0.572]])), fr, { neat: 1, lift: 0.022, round: 0.05 }); yield; part("mid", 0, mirrored(N([[0.186, 0.73], [0.153, 0.584]])), slats, { neat: 1, lift: 0.03, round: 0.05 });
      yield; part("side0", 0, N([[0.212, 0.712], [0.385, 0.712], [0.385, 0.6], [0.189, 0.6]]), fr, { ...o, lift: 0.01, round: 0.05 }); yield; part("side", 0, N([[0.223, 0.702], [0.376, 0.702], [0.376, 0.61], [0.204, 0.61]]), slats, { ...o, lift: 0.018, round: 0.05 });
    }
    plate(brick ? 0.485 : 0.475, fz(0.48) + (brick ? 0.12 : 0.095), 1);
    const E = rz(0.75);
    yield; if (brick) {
      // upright tail lights round the corners from the bumper to the window: amber, red, clear and red
      yield; const T0 = T([[0.7, 0.6], [0.7, 0.93]]).concat([[c, E + 0.2, 0.93], [c, E + 0.2, 0.6]]), row = (n, y1, y2, m) => part(n, 2.5, T([[0.712, y1], [0.712, y2]]).concat([[c, E + 0.19, y2], [c, E + 0.19, y1]]), m, { ...o, lift: 0.024, round: 0.04 });
      yield; part("tail0", 2.5, swell(T0, 0.01), black, { ...o, lift: 0.008, round: 0.04 }); yield; part("tail", 2.5, T0, tailM, { ...o, lift: 0.016, round: 0.04 }); row("tailA", 0.845, 0.915, orange); row("tailW", 0.69, 0.75, clear);
      yield; gate(0.975, 1.4, 0.075, 1.345);
      yield; part("grip", Math.PI, mirrored(T([[0.3, 0.845], [0.3, 0.825]])), bright, { neat: 1, lift: 0.02, round: 0.1 }); plate(0.725, rz(0.72) - 0.016, -1);
      beam(black, 0.02, 1.0, rz(0.9) - 0.03, 0.42, 1.045, rz(0.9) - 0.012, 0.014); // the rear wiper
    } else if (long) {
      // big square tail lights round the corners: red above, below it amber outside and clear inside; the plate between
      // them in the boot lid, whose edges you see, and over it a rear window that stands nearly upright
      yield; const y1 = 0.59, y2 = 0.835, ym = 0.71, a2 = 0.43, T0 = T([[a2, y1], [a2, y2]]).concat([[c, E + 0.2, y2], [c, E + 0.2, y1]]), row = (n, x1, x2, u, v, m) => part(n, 2.62, x2 ? T([[x1, u], [x1, v], [x2, v], [x2, u]]) : T([[x1, u], [x1, v]]).concat([[c, E + 0.185, v], [c, E + 0.185, u]]), m, { ...o, lift: 0.022, round: 0.04 });
      yield; part("tail0", 2.62, swell(T0, 0.012), black, { ...o, lift: 0.01, round: 0.04 });
      row("tail", a2 + 0.012, 0, ym + 0.006, y2 - 0.008, tailM); row("tailA", 0.64, 0, y1 + 0.008, ym - 0.006, orange); row("tailW", a2 + 0.012, 0.625, y1 + 0.008, ym - 0.006, clear);
      yield; part("lid", Math.PI, mirrored(T([[0.415, 0.935], [0.415, 0.6]])), black, { neat: 1, lift: 0.004, round: 0.03, hole: mirrored(T([[0.408, 0.93], [0.408, 0.607]])) });
      yield; part("grip", Math.PI, mirrored(T([[0.3, 0.8], [0.3, 0.782]])), bright, { neat: 1, lift: 0.02, round: 0.1 }); plate(0.69, rz(0.69) - 0.018, -1);
      yield; gate(0.965, 1.375, 0.035, 1.335, black, false, 0.08);
    } else {
      // wide tail lights in a dark panel round the corners: red below, amber and clear above it
      yield; const y1 = 0.6, y2 = sport ? 0.75 : wedge ? 0.755 : 0.785, ym = y1 + (y2 - y1) * 0.5, a2 = sport ? 0.42 : wedge ? 0.34 : 0.38, T0 = T([[a2, y1], [a2, y2]]).concat([[c, E + 0.17, y2], [c, E + 0.17, y1]]), row = (n, x1, x2, u, v, m) => part(n, 2.62, x2 ? T([[x1, u], [x1, v], [x2, v], [x2, u]]) : T([[x1, u], [x1, v]]).concat([[c, E + 0.155, v], [c, E + 0.155, u]]), m, { ...o, lift: 0.022, round: 0.05 });
      yield; part("tail0", 2.62, swell(T0, 0.012), black, { ...o, lift: 0.01, round: 0.04 });
      if (small) { row("tail", 0.475, 0.655, y1 + 0.008, y2 - 0.008, tailM); row("tailA", 0.665, 0, y1 + 0.008, y2 - 0.008, orange); row("tailW", a2 + 0.012, 0.465, y1 + 0.008, y2 - 0.008, clear); } // side by side: clear, red, amber round the corner
      else { row("tail", a2 + 0.012, 0, y1 + 0.008, ym - 0.006, tailM); row("tailA", 0.6, 0, ym + 0.006, y2 - 0.008, orange); row("tailW", a2 + 0.012, 0.585, ym + 0.006, y2 - 0.008, clear); }
      yield; part("panel", Math.PI, mirrored(T([[a2 - 0.02, y2], [a2 - 0.02, y1]])), hatch || wedge ? black : coat, { neat: 1, lift: 0.006, round: 0.03 }); plate((y1 + y2) / 2, rz(0.7) - 0.018, -1);
      // the tailgate: painted round its window, with a spoiler at the window's foot
      yield; if (wedge) gate(0.93, 1.23, 0.03, 1.21); else if (small) gate(0.985, 1.345, 0.05, 1.3, black, false, 0.085); else gate(1.02, 1.325, 0.08, 1.3);
      yield; if (!wedge && !small && !def.camper) { // (a camper top stands where the tailgate was)
      const zs = hatch ? -1.62 : -1.86, y = profileTop(cab, zs) + 0.02, W2 = hatch ? 1.36 : 1.24, len = hatch ? 0.36 : 0.24;
      yield; const wing = panelGeo([[zs + 0.1, y - 0.005], [zs, y + 0.03], [zs - len * 0.7, y + 0.05], [zs - len, y + 0.075], [zs - len - 0.012, y + 0.055], [zs - len * 0.7, y + 0.005], [zs, y - 0.03]], W2, 0.01, 2, (x, yy, z) => { const u = Math.abs(x) / (W2 / 2); return [x, yy - 0.05 * u ** 5, z + (hatch ? 0.2 : 0.09) * u ** 4]; }, 0.12); own(wing, hatch ? rib : coat);
      }
    }
  }

  // wipers, exhaust, mirrors, door handles
  { const [z1, y1] = cab[0], [z2, y2] = cab[1], n = Math.hypot(z1 - z2, y2 - y1), at = (x, v) => [x, y1 + (y2 - y1) * v + 0.03 * (z1 - z2) / n, z1 + (z2 - z1) * v + 0.03 * (y2 - y1) / n], m = shiny ? bright : black; for (const x of [-0.5, 0.08]) { beam(m, ...at(x + 0.48, 0.09), ...at(x, 0.2), 0.013); beam(m, ...at(x + 0.46, -0.02), ...at(x + 0.24, 0.145), 0.015); } }
  { const ey = 0.215, x = Wd * 0.27, ex = add(new THREE.CylinderGeometry(0.034, 0.034, 0.3, 20, 1, true), mat(0xc9cdd1, { roughness: 0.2, metalness: 0.9, shine: true, side: THREE.DoubleSide }), x, ey, rz(0.4) + 0.05), i = add(new THREE.CircleGeometry(0.032, 16), black, x, ey, rz(0.4) - 0.07); ex.rotation.x = Math.PI / 2; i.rotation.y = Math.PI; }
  const hy = belt - (owl ? 0.075 : 0.12);
  for (const k of [-1, 1]) {
    const mz = cab[0][0] - (shiny ? 0.2 : 0.3), mx = halfAt(belt) + (shiny ? 0.06 : 0.09), my = belt + 0.11, cap = shiny ? add(ball(0.07, 0.055, 0.035, 0, 0, 0, 20), chrome, k * mx, my, mz) : add(roundBox(0.19, 0.115, 0.09, 0.03), rib, k * mx, my, mz); cap.rotation.y = k * -0.2;
    if (shiny) beam(chrome, k * (mx - 0.08), belt + 0.02, mz + 0.02, k * mx, my - 0.03, mz, 0.014); else { box(0.12, 0.04, 0.07, black, k * (mx - 0.07), my - 0.06, mz); const gl = box(0.16, 0.085, 0.01, mat(0x9fb0bb, { roughness: 0.04, metalness: 0.9, shine: true }), k * (mx - 0.01), my, mz - 0.045); gl.rotation.y = k * -0.2; }
    for (const z of P.doors === 4 ? [doorR, doorE + 0.13] : [doorR]) { const hx = shape(X, hy, z + 0.15)[0]; if (!shiny) box(0.012, 0.045, 0.17, black, k * (hx + 0.002), hy, z + 0.15); box(0.024, 0.02, 0.14, shiny || brick ? chrome : rib, k * (hx + 0.014), hy + 0.004, z + 0.15); }
  }

  if (van) { // a roof rack with a ladder and three milk churns
    const y = profileTop(cab, -1) + 0.13, w = gx(1.45) - 0.05, steel = mat(0xb4bbc0, { roughness: 0.35, metalness: 0.6, shine: true }), wood = mat(0xb98a4e, { roughness: 0.8 }), load = new THREE.Group(), put = (g, m, x, yy, z) => { const e = new THREE.Mesh(g, m); e.position.set(x, yy, z); e.castShadow = true; load.add(e); return e; };
    for (const k of [-1, 1]) { put(roundBox(0.03, 0.03, 1.72, 0.01), rib, k * w, y, -0.98); for (const z of [-0.2, -1.0, -1.76]) put(roundBox(0.035, 0.14, 0.05, 0.01), rib, k * w, y - 0.06, z); }
    for (let i = 0; i < 6; i++) put(roundBox(w * 2, 0.02, 0.05, 0.008), rib, 0, y, -0.2 - i * 0.312);
    for (const x of [-0.42, -0.1]) put(roundBox(0.03, 0.06, 2.3, 0.01), wood, x, y + 0.045, -0.95); for (let i = 0; i < 8; i++) put(roundBox(0.32, 0.025, 0.03, 0.008), wood, -0.26, y + 0.045, 0.06 - i * 0.29);
    for (const z of [-0.6, -0.92, -1.24]) { put(new THREE.LatheGeometry([[0.001, 0], [0.13, 0], [0.135, 0.03], [0.135, 0.28], [0.08, 0.36], [0.08, 0.41], [0.1, 0.42], [0.1, 0.45], [0.001, 0.47]].map((v) => new THREE.Vector2(...v)), 20), steel, 0.3, y + 0.012, z); }
    fuse(load); body.add(load); for (const e of load.children.slice()) body.add(e); body.remove(load); // a mesh per material
  }

  if (brick) {
    const before = body.children.length;
    // the roof rack: two rails on feet with slats between them, and on it a trunk and two suitcases under straps, and skis
    const y = (z) => profileTop(cab, z) + 0.03, w = gx(1.4) - 0.06, zf = -0.1, zr = -1.86, top = y(-1) + 0.1, luggage = (ww, h, l, c, x, z, m = {}) => { const b = own(roundBox(ww, h, l, 0.035), mat(c, { roughness: 0.75, ...m })); b.position.set(x, top + 0.02 + h / 2, z); for (const d of [-0.28, 0.28]) { const s = own(roundBox(ww + 0.016, h + 0.012, 0.035, 0.006), mat(0x3a2517, { roughness: 0.6 })); s.position.set(x, top + 0.022 + h / 2, z + d * l); } };
    for (const k of [-1, 1]) { beam(rib, k * w, top, zf, k * w, top, zr, 0.028); beam(rib, k * w, top + 0.09, zf, k * w, top + 0.09, zr, 0.02); for (const z of [zf, -0.7, -1.28, zr]) { beam(rib, k * w, top, z, k * w, top + 0.09, z, 0.018); box(0.04, top - y(z) + 0.03, 0.06, rib, k * w, (top + y(z)) / 2 - 0.01, z); } }
    for (let i = 0; i < 8; i++) box(w * 2, 0.018, 0.05, rib, 0, top, zf + (zr - zf) * i / 7); for (const z of [zf, zr]) beam(rib, -w, top + 0.09, z, w, top + 0.09, z, 0.02);
    luggage(0.62, 0.24, 0.74, 0x7a4a26, 0.22, -1.38); luggage(0.44, 0.17, 0.6, 0x2f5a3c, 0.3, -0.62); luggage(0.4, 0.2, 0.66, 0xa3302a, -0.17 - 0.08, -0.72);
    for (const [x, c] of [[-0.42, 0xf2c12e], [-0.51, 0xf2c12e]]) { const L = [[0.22, 0.12], [0.12, 0.07], [-0.1, 0.05], [-1.7, 0.05]].map(([z, h]) => new THREE.Vector3(x, top + h, z)), s = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(L), 24, 0.02, 6); own(s, mat(c, { roughness: 0.4, shine: true })); }
    const load = new THREE.Group(); body.children.slice(before).forEach((o) => load.add(o)); body.add(load); fuse(load); for (const o of load.children.slice()) body.add(o); body.remove(load); // a mesh per colour
  }
}

// The mid-engined supercar (shape.kit "mid"): low and wide, the driver far forward behind a windscreen like a visor, a big
// air intake behind each door, the engine under slats at the tail, round lamps and two exhausts in black mesh. Called by
// makeCar(), whose tools it gets. def.trim is the colour of the thin line along its foot.
function* midKit(q) {
  const { plate, def, P, Wd, R, cab, belt, shape, add, box, beam, part, N, disc, bend, mirrored, swell, lacquer, black, lampM, tailM, lampHouse, fz, rz, gx, halfAt, doorR } = q;
  const { own, X, round, along, strip, F, B, S0, S1 } = kitTools(q), nose = round(1, F, 0.3), tail = round(-1, B, 0.36); yield* kitCabin(q, own, false); // round its ends low down, where they reach furthest
  const carbon = mat(0x141518, { roughness: 0.32, shine: true }), line = lacquer(def.trim), steel = mat(0xc9cdd1, { roughness: 0.2, metalness: 0.9, shine: true, side: THREE.DoubleSide }), bright = mat(0xe6eaed, { roughness: 0.12, metalness: 0.7, shine: true });
  const T = (P0) => P0.map(([x, y]) => { const z = rz(y); x *= Wd / 1.8; return [x, z + bend(x, z), y]; }), o = { both: true, neat: 1 };
  const mesh = (n, m) => { const t = honeycomb(); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(n, m); return mat(0xffffff, { map: t, roughness: 0.5 }); };
  // the foot all the way round: a splitter, sills and a diffuser in carbon, with a thin coloured line on top
  yield; strip(nose, [[-0.09, 0.275], [0, 0.25], [0.045, 0.215], [0.045, 0.19], [-0.02, 0.12], [-0.12, 0.095]], carbon); yield; strip(nose, [[0.038, 0.222], [0.05, 0.214], [0.05, 0.2], [0.038, 0.196]], line);
  yield; strip(tail, [[-0.03, 0.375], [0.04, 0.362], [0.062, 0.325], [0.045, 0.24], [-0.05, 0.12], [-0.14, 0.095]], carbon);
  yield; for (const k of [-1, 1]) { yield; strip(along(k, S0, S1, 0.35), [[-0.01, 0.33], [0.02, 0.3], [0.05, 0.25], [0.05, 0.225], [-0.01, 0.12], [-0.1, 0.095]], carbon); yield; strip(along(k, S0 + 0.02, S1 - 0.02, 0.35), [[0.044, 0.262], [0.056, 0.254], [0.056, 0.24], [0.044, 0.236]], line); }
  for (const x of [-0.45, -0.27, -0.09, 0.09, 0.27, 0.45]) box(0.014, 0.15, 0.26, carbon, x, 0.185, rz(0.3) + 0.1); // the diffuser's fins
  // the nose: a wide low mouth, an intake at each corner, and lamps that sweep back over the front wings
  yield; part("mouth0", 0, mirrored(N([[0.34, 0.425], [0.41, 0.4], [0.33, 0.29], [0.26, 0.275]])), carbon, { neat: 1, lift: 0.008, round: 0.14 }); yield; part("mouth", 0, mirrored(N([[0.33, 0.41], [0.385, 0.39], [0.315, 0.3], [0.26, 0.288]])), mesh(3, 0.7), { neat: 1, lift: 0.014, round: 0.14 });
  const C0 = N([[0.5, 0.29], [0.56, 0.4], [0.8, 0.43], [0.83, 0.37], [0.78, 0.29]]);
  yield; part("corner0", 0.5, swell(C0, 0.012), carbon, { ...o, lift: 0.008, round: 0.12 }); yield; part("corner", 0.5, C0, mesh(1.3, 0.9), { ...o, lift: 0.014, round: 0.12 });
  const L = [[0.58, 1.95, 0.55], [0.61, 1.8, 0.625], [0.7, 1.6, 0.7], [0.8, 1.42, 0.752], [0.86, 1.5, 0.7], [0.88, 1.7, 0.61], [0.83, 1.88, 0.545], [0.7, 1.95, 0.525]].map(([x, z, y]) => [x * Wd / 1.95, z, y]);
  yield; part("lampRim", 0.45, swell(L, 0.01), black, { ...o, lift: 0.006, round: 0.14 }); yield; part("lamp", 0.45, L, lampHouse("smoke"), { ...o, lift: 0.012, round: 0.14 });
  const eye = (x, z, y, r) => Array.from({ length: 16 }, (_, i) => { const a = i * Math.PI / 8; return [x + Math.cos(a) * r, z - Math.cos(a) * r * 0.4, y + Math.sin(a) * r * 0.85]; });
  yield; for (const [i, x, z, y, r] of [[0, 0.7, 1.86, 0.578, 0.042], [1, 0.785, 1.72, 0.633, 0.036]]) { yield; part("ring" + i, 0.45, eye(x, z, y, r), bright, { ...o, lift: 0.018 }); yield; part("beam" + i, 0.45, eye(x, z, y, r - 0.009), lampM, { ...o, lift: 0.024 }); }
  // behind each door a big intake that leans back, a carbon blade along its front edge
  const side = (Z) => Z.map(([z, y]) => [X, z, y]), I = [[-0.4, 0.74], [-0.33, 0.6], [-0.42, 0.4], [-0.72, 0.4], [-0.8, 0.52], [-0.82, 0.7]];
  yield; part("intake0", Math.PI / 2, swell(side(I), 0.016), carbon, { ...o, lift: 0.006, round: 0.1 }); yield; part("intake", Math.PI / 2, side(I), mesh(1.2, 1.2), { ...o, lift: 0.012, round: 0.1 });
  yield; part("blade", Math.PI / 2, side([[-0.3, 0.6], [-0.41, 0.38], [-0.48, 0.38], [-0.4, 0.6], [-0.46, 0.75], [-0.39, 0.75]]), line, { ...o, lift: 0.022, round: 0.04 });
  // the engine under slats over the slope behind the roof
  { // a dark cover on the glass, from the end of the roof to the tail
    const L = cab.filter(([z]) => z < -0.4), pos = [];
    for (let i = 0; i < L.length - 1; i++) { const [a, b, c, d] = [[L[i], 1], [L[i], -1], [L[i + 1], -1], [L[i + 1], 1]].map(([[z, y], k]) => [k * (gx(y) - 0.012), y + 0.006, z]); pos.push(...a, ...c, ...b, ...a, ...d, ...c); }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); own(creaseNormals(g, 40), carbon);
  }
  { const z1 = -0.62, z2 = cab[cab.length - 1][0] + 0.1, at = (z) => profileTop(cab, z) + 0.012, lean = Math.atan2(at(z1) - at(z2), z1 - z2); for (let i = 0; i < 7; i++) { const z = z1 + (z2 - z1) * i / 6; box(1.12 - i * 0.05, 0.022, 0.085, carbon, 0, at(z) + 0.012, z).rotation.x = 0.12 - lean; } }
  // the tail: a black mesh panel from side to side with two round lamps on each side, the plate, and two exhausts in the middle
  yield; part("panel0", Math.PI, mirrored(T([[0.74, 0.76], [0.79, 0.7], [0.74, 0.55], [0.36, 0.52]])), carbon, { neat: 1, lift: 0.008, round: 0.1 }); yield; part("panel", Math.PI, mirrored(T([[0.72, 0.745], [0.765, 0.695], [0.72, 0.565], [0.36, 0.535]])), mesh(5, 1), { neat: 1, lift: 0.014, round: 0.1 });
  const ring = (x, y, r) => Array.from({ length: 18 }, (_, i) => { const a = i * Math.PI / 9; return T([[x + Math.cos(a) * r, y + Math.sin(a) * r]])[0]; });
  yield; for (const [i, x, r] of [[0, 0.63, 0.068], [1, 0.47, 0.058]]) { yield; part("tailR" + i, Math.PI, ring(x, 0.655, r + 0.011), bright, { ...o, lift: 0.022 }); yield; part("tail" + i, Math.PI, ring(x, 0.655, r), tailM, { ...o, lift: 0.03 }); yield; part("tailB" + i, Math.PI, ring(x, 0.655, r * 0.4), lampHouse("square"), { ...o, lift: 0.036 }); }
  plate(0.65, rz(0.65) - 0.03, -1); plate(0.345, fz(0.345) + 0.035, 1);
  for (const k of [-1, 1]) { const z = rz(0.44) - 0.02, e = add(new THREE.CylinderGeometry(0.066, 0.066, 0.2, 24, 1, true), steel, k * 0.085, 0.44, z), i = add(new THREE.CircleGeometry(0.062, 20), black, k * 0.085, 0.44, z - 0.06); e.rotation.x = Math.PI / 2; i.rotation.y = Math.PI; }
  // one wiper, a mirror on a thin arm, and no handle but a slot in the door
  { const [z1, y1] = cab[0], [z2, y2] = cab[1], at = (x, v) => [x, y1 + (y2 - y1) * v + 0.03, z1 + (z2 - z1) * v + 0.015]; beam(black, ...at(0.1, 0.08), ...at(-0.42, 0.3), 0.014); }
  for (const k of [-1, 1]) {
    const mz = cab[0][0] - 0.28, mx = halfAt(belt) + 0.12, my = belt + 0.13, c = add(ball(0.11, 0.055, 0.075, 0, 0, 0, 20), carbon, k * mx, my, mz); c.rotation.y = k * -0.15;
    beam(carbon, k * (mx - 0.16), belt + 0.01, mz + 0.05, k * (mx - 0.04), my - 0.03, mz, 0.022); box(0.17, 0.08, 0.01, mat(0x9fb0bb, { roughness: 0.04, metalness: 0.9, shine: true }), k * mx, my, mz - 0.07);
    box(0.012, 0.03, 0.16, black, k * (shape(X, 0.7, doorR + 0.2)[0] + 0.002), 0.7, doorR + 0.2);
  }
}

// The cars drawn after photos (shape.kit: "estate" and "wagon", two boxy turbo estates of the nineties, "cross", the first
// one standing tall in grey plastic, and three convertibles: "open"
// of the late nineties, "classic" of the eighties with its grey cladding, "newer" of the years after 2008):
// bumpers that stand out from the body and run round its corners, a black strip all the way round, lamps and grille set
// in the skin, a real cabin (the body cut open: floor, dashboard, seats, two people strapped in) and, on the open car,
// a curved windscreen and the hood folded under its cover. Called by makeCar(), whose tools it gets.
function* carKit(q) {
  const { plate, stopM, def, P, Wd, R, cab, belt, body, shape, add, box, beam, part, mirrored, swell, lacquer, black, chrome, amber, glass, lampM, tailM, lampHouse, fz, rz, topAt, gx, halfAt, doorR, doorE } = q;
  const wagon = q.kit === "wagon", cross = q.kit === "cross", open = q.kit !== "estate" && !wagon && !cross, classic = q.kit === "classic", newer = q.kit === "newer", grey = mat(0x303338, { roughness: 0.5, shine: true }), coat = lacquer(def.col), tough = mat(0x474c51, { roughness: 0.68, shine: true }), rib = mat(0x25272b, { roughness: 0.62, shine: true }), roofY = Math.max(...cab.map((c) => c[1]));
  const { own, X, along, strip, nose, tail, S0, S1 } = kitTools(q);
  yield; if (classic) {
    // heavy grey bumpers with a bright line in them and a chin below, grey along the foot of the doors and round the wheels
    const line = [[0.05, 0.478], [0.075, 0.476], [0.075, 0.46], [0.05, 0.458]];
    yield; for (const p of [nose, tail]) { yield; strip(p, [[0, 0.605], [0.045, 0.6], [0.066, 0.575], [0.07, 0.45], [0.055, 0.385], [0.02, 0.37], [0.016, 0.3], [p === nose ? 0.055 : 0.03, 0.235], [p === nose ? 0.055 : 0.02, 0.205], [-0.03, 0.195]], grey); yield; strip(p, line, chrome); }
    yield; for (const k of [-1, 1]) {
      yield; strip(along(k, S0, S1, 0.4), [[-0.004, 0.482], [0.012, 0.476], [0.018, 0.46], [0.018, 0.25], [0.005, 0.2], [-0.05, 0.19]], grey);
      yield; strip(along(k, S0 - 0.02, S1 + 0.02, 0.7), [[0, 0.716], [0.005, 0.714], [0.005, 0.706], [0, 0.704]], black); // the thin line along the waist
      for (const wz of [P.wf, P.wr]) { const ar = R + archRoom(P) + 0.005, L = []; for (let i = 0; i <= 18; i++) { const a = -0.12 + (Math.PI + 0.24) * i / 18, y = R + Math.sin(a) * ar, z = wz + Math.cos(a) * ar; L.push(new THREE.Vector3(shape(k * X, y, z)[0] + k * 0.004, y, z)); } own(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(L), 30, 0.027, 8), grey); }
    }
  } else if (newer) {
    // bumpers that are one with the body, a body-coloured strip on the doors, sills, and a dark foot under the tail
    const low = [[-0.012, 0.47], [0.006, 0.44], [0.014, 0.36], [0.026, 0.25], [0.02, 0.2], [-0.03, 0.185]];
    yield; strip(nose, low, coat); yield; strip(tail, low, coat); yield; strip(tail, [[0, 0.4], [0.024, 0.395], [0.034, 0.37], [0.038, 0.25], [0.03, 0.195], [-0.03, 0.18]], rib);
    yield; for (const k of [-1, 1]) { yield; strip(along(k, S0 + 0.06, S1 - 0.06, 0.52), [[0, 0.555], [0.01, 0.55], [0.015, 0.535], [0.012, 0.51], [0, 0.505]], coat); yield; strip(along(k, S0, S1, 0.4), [[-0.01, 0.35], [0.006, 0.33], [0.024, 0.25], [0.012, 0.205], [-0.05, 0.19]], coat); }
  } else if (open) {
    // smooth bumpers in the body colour with a black strip along their top, a rubbing strip and flared sills
    const low = [[-0.01, 0.555], [0.022, 0.552], [0.034, 0.535], [0.04, 0.44], [0.036, 0.32], [0.044, 0.25], [0.034, 0.195], [-0.03, 0.18]];
    yield; strip(nose, low, coat); yield; strip(tail, low, coat); yield; strip(tail, [[0.03, 0.29], [0.046, 0.282], [0.052, 0.24], [0.038, 0.185], [-0.03, 0.17]], rib);
    yield; for (const p of [nose, tail]) strip(p, [[0, 0.592], [0.022, 0.588], [0.03, 0.575], [0.028, 0.553], [0, 0.55]], black);
    yield; for (const k of [-1, 1]) { yield; strip(along(k, S0 + 0.02, S1 - 0.04, 0.57), [[0, 0.605], [0.013, 0.6], [0.018, 0.585], [0.018, 0.565], [0.013, 0.553], [0, 0.548]], black); yield; strip(along(k, S0, S1, 0.4), [[-0.01, 0.35], [0.004, 0.335], [0.018, 0.25], [0.008, 0.205], [-0.05, 0.19]], coat); }
  } else if (cross) {
    // sturdy bumpers: in front a thick grey bar over the body colour, two uprights and a grey foot; the rear one grey all
    // over with a step on top; a broad grey strip along the doors and deep grey sills
    yield; strip(nose, [[0, 0.645], [0.045, 0.64], [0.066, 0.62], [0.07, 0.55], [0.055, 0.52], [0, 0.515]], tough);
    yield; strip(nose, [[0, 0.52], [0.036, 0.515], [0.045, 0.49], [0.042, 0.33], [0, 0.3]], coat); yield; strip(nose, [[0.02, 0.325], [0.056, 0.31], [0.07, 0.265], [0.06, 0.205], [-0.03, 0.19]], tough);
    yield; strip(tail, [[0, 0.65], [0.06, 0.642], [0.075, 0.62], [0.078, 0.52], [0.056, 0.49], [0.052, 0.36], [0.02, 0.33]], tough); yield; strip(tail, [[0.03, 0.345], [0.034, 0.32], [0.026, 0.225], [-0.03, 0.2]], rib);
    yield; for (const k of [-1, 1]) {
      box(0.11, 0.38, 0.09, tough, k * 0.37, 0.445, fz(0.45) + 0.03);
      yield; strip(along(k, S0, S1, 0.57), [[0, 0.64], [0.014, 0.635], [0.026, 0.615], [0.026, 0.54], [0.014, 0.52], [0, 0.515]], tough); yield; strip(along(k, S0, S1, 0.4), [[-0.01, 0.375], [0.012, 0.36], [0.03, 0.3], [0.024, 0.205], [-0.05, 0.18]], tough);
    }
  } else {
    // square bumpers: a broad black band on top that goes on along the doors, the body colour below it, a lip at its foot
    const band = [[0, 0.63], [0.036, 0.628], [0.05, 0.612], [0.052, 0.54], [0.04, 0.522], [0, 0.52]];
    yield; strip(nose, band, rib); yield; strip(tail, band, rib);
    yield; strip(nose, [[0, 0.523], [0.036, 0.52], [0.045, 0.5], [0.042, 0.36], [0.046, 0.29], [0.075, 0.25], [0.082, 0.225], [0.07, 0.205], [-0.02, 0.195]], coat); yield; strip(tail, [[0, 0.523], [0.036, 0.52], [0.045, 0.5], [0.042, 0.3], [0.03, 0.22], [-0.02, 0.205]], coat);
    yield; for (const k of [-1, 1]) { yield; strip(along(k, S0, S1, 0.57), [[0, 0.62], [0.012, 0.615], [0.02, 0.6], [0.02, 0.545], [0.012, 0.53], [0, 0.525]], rib); yield; strip(along(k, S0, S1, 0.4), [[-0.01, 0.32], [0.008, 0.305], [0.016, 0.25], [0.008, 0.205], [-0.05, 0.19]], coat); }
  }

  const { hole, deck, zB } = yield* kitCabin(q, own, open);

  const wipe = (at) => { for (const x of [-0.5, 0.12]) { const a = at(x + 0.52, 0.09), b = at(x, 0.2); beam(black, ...a, ...b, 0.014); beam(black, ...at(x + 0.5, -0.02), ...at(x + 0.24, 0.145), 0.016); } };
  yield; if (open) {
    // the windscreen, curved as seen from above, in a black frame; a black seal round the opening; the folded hood
    const [z1, y1] = cab[0], [z2, y2] = cab[1], w1 = halfAt(belt) - 0.1, w2 = w1 - 0.15, bow = 0.13, at = (u, v, o = 0) => [u * (w1 + (w2 - w1) * v), y1 + (y2 - y1) * v + 0.05 * v * (1 - v) + o * 0.87, z1 + (z2 - z1) * v - bow * (1 - 0.3 * v) * u * u + o * 0.5 + 0.03];
    const g = new THREE.PlaneGeometry(1, 1, 14, 6), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setXYZ(i, ...at(p.getX(i) * 2, p.getY(i) + 0.5)); g.computeVertexNormals(); own(g, glass).material.side = THREE.DoubleSide;
    const line = (P0, r, m, shut = false) => own(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P0.map((v) => new THREE.Vector3(...v)), shut, "centripetal"), P0.length * 5, r, 8, shut), m);
    const U = [-1, -0.75, -0.5, -0.25, 0, 0.25, 0.5, 0.75, 1]; line([at(-1, -0.08), at(-1, 0.3), at(-1, 0.7), at(-0.995, 0.93), at(-0.93, 1), ...U.slice(1, -1).map((u) => at(u, 1)), at(0.93, 1), at(0.995, 0.93), at(1, 0.7), at(1, 0.3), at(1, -0.08)], 0.027, newer ? coat : black);
    line(U.map((u) => at(u, 0)), 0.014, black); wipe((x, v) => at(x / w1, v, 0.02));
    box(0.24, 0.06, 0.025, black, 0, y2 - 0.075, z2 + 0.03); // the mirror inside
    line(roundCorners(hole, 0.2, 1).map(([x, z]) => [x, deck(x, z) + 0.004, z]), 0.017, black, true);
    yield; const d = (z) => topAt(z) + 0.02, zE = classic ? -1.52 : -1.7, cover = panelGeo([[zB + 0.03, d(zB) - 0.03], [zB + 0.02, d(zB) + 0.045], [zB - 0.1, d(zB) + 0.07], [(zB + zE) / 2 - 0.03, d((zB + zE) / 2) + 0.06], [zE + 0.06, d(zE) + 0.035], [zE, d(zE) - 0.02]], 1.4, 0.03, 3, (x, y, z) => { const u = Math.abs(x) / 0.7; return [x * (1 - 0.14 * Math.max(0, (zB - z) / 0.6) ** 2), y - 0.045 * u ** 4, z + 0.16 * u ** 3 * Math.max(0, (zB - z) / 0.6)]; }, 0.14);
    own(cover, mat(0x1d1e21, { roughness: 0.92 }));
    yield; if (classic) { // a black lip round the back of the cabin, turned up to the rear
      yield; const y = topAt(-1.5) + 0.02, w = panelGeo([[-1.3, y + 0.02], [-1.42, y + 0.05], [-1.62, y + 0.115], [-1.635, y + 0.1], [-1.5, y + 0.01], [-1.3, y - 0.02]], 1.46, 0.01, 2, (x, yy, z) => { const u = Math.abs(x) / 0.73; return [x, yy - 0.05 * u ** 5, z + 0.24 * u ** 4]; }, 0.12); own(w, rib);
    } else if (newer) { // a lip on the end of the boot lid
      yield; const y = topAt(-2.0), w = panelGeo([[-1.9, y + 0.012], [-2.02, y + 0.045], [-2.2, y + 0.062], [-2.215, y + 0.048], [-2.06, y - 0.01]], Wd * 0.78, 0.008, 2, (x, yy, z) => { const u = Math.abs(x) / (Wd * 0.39); return [x, yy - 0.045 * u ** 4, z + 0.13 * u * u]; }, 0.12); own(w, coat); box(0.3, 0.014, 0.014, stopM, 0, y + 0.05, -2.216);
      own(new THREE.CylinderGeometry(0.003, 0.004, 0.42, 5), black).position.set(0.5, topAt(-1.6) + 0.2, -1.62);
    } else { yield; const y = topAt(-1.98), w = panelGeo([[-1.86, y + 0.075], [-1.95, y + 0.1], [-2.17, y + 0.105], [-2.19, y + 0.09], [-2.1, y + 0.075]], Wd * 0.8, 0.008, 2, (x, yy, z) => { const u = Math.abs(x) / (Wd * 0.4); return [x, yy - 0.05 * u ** 6, z + 0.1 * u * u]; }, 0.12); own(w, coat); for (const k of [-1, 1]) box(0.05, 0.1, 0.13, coat, k * Wd * 0.27, y + 0.045, -2.0); box(0.34, 0.018, 0.015, stopM, 0, y + 0.092, -2.196); } // the wing on the boot lid
  } else {
    const [z1, y1] = cab[0], [z2, y2] = cab[1], n = Math.hypot(z1 - z2, y2 - y1); wipe((x, v) => [x, y1 + (y2 - y1) * v + 0.03 * (z1 - z2) / n, z1 + (z2 - z1) * v + 0.03 * (y2 - y1) / n]);
    const words = def.extra.split(" "), up = cross ? 0.035 : 0, dz = wagon ? -0.12 : 0, w = gx(1.39) - 0.02, roof = (z) => profileTop(cab, z) + 0.03;
    if (words.includes("rails")) for (const k of [-1, 1]) { const L = [[0.02, 0.01], [-0.08, 0.05], [-0.55, 0.055], [-1.1, 0.055], [-1.75, 0.05], [-1.86, 0.005]].map(([z, h]) => new THREE.Vector3(k * (w - 0.035), roof(z + dz) + h + (h > 0.02 ? up : 0), z + dz)); own(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(L, false, "centripetal"), 30, 0.016, 8), rib); for (const z of [-0.62 + dz, -1.2 + dz]) box(0.035, 0.05 + up, 0.09, rib, k * (w - 0.035), roof(z) + 0.022 + up / 2, z); } // rails along the roof
    if (cross) for (const z of [-0.5, -1.35]) box(w * 2 - 0.04, 0.028, 0.06, rib, 0, roof(z) + 0.105, z); // and two bars across them
    if (words.includes("sunroof")) { box(0.88, 0.014, 0.52, black, 0, roof(-0.42) + 0.027, -0.42).rotation.x = -0.012; box(0.83, 0.014, 0.47, mat(0x15191e, { roughness: 0.05, shine: true }), 0, roof(-0.42) + 0.031, -0.42).rotation.x = -0.012; }
    yield; { yield; const y = roof(-1.95 + dz), g = panelGeo([[-1.84, y - 0.01], [-1.95, y + (wagon ? 0.004 : 0.025)], [wagon ? -2.13 : -2.2, y + (wagon ? -0.012 : 0.02)], [wagon ? -2.14 : -2.215, y + (wagon ? -0.026 : 0.003)], [-1.95, y - 0.02]], w * 2 - 0.02, 0.008, 2, (x, yy, z) => { const u = Math.abs(x) / w; return [x, yy + 0.028 * (1 - u * u), z + dz + 0.05 * u * u]; }, 0.14); own(g, cross ? rib : coat); if (!wagon) box(0.4, 0.018, 0.015, stopM, 0, y + 0.034, -2.218); } // the spoiler over the tailgate
  }

  // lamps, grille and openings, laid onto the skin
  yield; const picture = lampHouse("fluted"), mesh = mat(0x141518, { roughness: 0.6 }), bright = mat(0xd3d7db, { roughness: 0.16, metalness: 0.9, shine: true });
  yield; tailM.map = lampPicture("ribs");
  yield; if (classic) {
    // upright lamps with an amber turn signal round the corner, and between them the grille: a bright frame with a wide
    // middle part cut in two and a slim slot leaning on each side of it
    const L = [[0.36, 2.25, 0.615], [0.36, 2.22, 0.765], [0.62, 2.18, 0.765], [0.62, 2.2, 0.615]], A = [[0.632, 2.19, 0.615], [0.632, 2.17, 0.765], [0.76, 2.08, 0.768], [0.8, 1.93, 0.768], [0.81, 1.93, 0.63], [0.76, 2.1, 0.615]];
    yield; part("rimL", 0.5, swell(L, 0.009), black, { both: true, lift: 0.005, round: 0.04 }); yield; part("lamp", 0.5, L, lampHouse("square"), { both: true, lift: 0.012, round: 0.04 });
    yield; part("beam", 0.5, [[0.42, 2.24, 0.64], [0.42, 2.21, 0.742], [0.56, 2.19, 0.742], [0.56, 2.21, 0.64]], lampM, { both: true, lift: 0.018, round: 0.1 });
    yield; part("rimA", 0.62, swell(A, 0.008), black, { both: true, lift: 0.005, round: 0.05 }); yield; part("amber", 0.62, A, mat(0xf07a10, { map: lampPicture("ribs"), roughness: 0.12, shine: true }), { both: true, lift: 0.012, round: 0.05 });
    yield; part("amberW", 0.62, [[0.645, 2.19, 0.625], [0.645, 2.19, 0.665], [0.79, 1.95, 0.668], [0.795, 1.95, 0.638]], mat(0xeef2f4, { map: lampPicture("ribs"), roughness: 0.12, shine: true }), { both: true, lift: 0.018, round: 0.06 });
    yield; part("back", 0, mirrored([[0.345, 2.2, 0.77], [0.345, 2.2, 0.625]]), black, { lift: 0.006, round: 0.04 });
    yield; part("frame", 0, mirrored([[0.255, 2.2, 0.775], [0.27, 2.2, 0.762], [0.215, 2.2, 0.628], [0.2, 2.2, 0.62]]), bright, { lift: 0.022, round: 0.06 });
    yield; for (const [i, y, w] of [[0, 0.71, 0.222], [1, 0.638, 0.194]]) part("mid" + i, 0, mirrored([[w + 0.018, 2.2, y + 0.05], [w, 2.2, y]]), mat(0x1c1e21, { map: lampPicture("slats"), roughness: 0.5 }), { lift: 0.032, round: 0.06 });
    yield; part("side", 0, [[0.292, 2.2, 0.765], [0.305, 2.2, 0.765], [0.25, 2.2, 0.63], [0.237, 2.2, 0.63]], bright, { both: true, lift: 0.016, round: 0.04 });
    yield; part("intake", 0, mirrored([[0.36, 2.2, 0.355], [0.36, 2.2, 0.315]]), mesh, { lift: 0.006, round: 0.05 }); yield; part("slot", 0.3, [[0.44, 2.2, 0.315], [0.44, 2.2, 0.355], [0.7, 2.1, 0.355], [0.68, 2.1, 0.315]], mesh, { both: true, lift: 0.006, round: 0.06 });
    // tail lights: amber above red, clear at the inner end, wrapping round the corner; the panel between them dark
    const T0 = [[0.37, -2.25, 0.625], [0.37, -2.25, 0.79], [0.74, -2.18, 0.79], [0.805, -1.98, 0.7], [0.81, -1.96, 0.635], [0.76, -2.16, 0.625]], row = { both: true, lift: 0.02, round: 0.04 };
    yield; part("tail0", 2.62, swell(T0, 0.009), black, { both: true, lift: 0.006, round: 0.06 }); yield; part("tail", 2.62, [[0.375, -2.25, 0.632], [0.375, -2.25, 0.705], [0.79, -2.02, 0.705], [0.805, -1.97, 0.638]], tailM, row);
    yield; part("tailA", 2.62, [[0.515, -2.25, 0.716], [0.515, -2.25, 0.782], [0.735, -2.18, 0.782], [0.785, -2.04, 0.716]], mat(0xf07a10, { map: lampPicture("ribs"), roughness: 0.12, shine: true }), row); yield; part("tailW", 2.62, [[0.378, -2.25, 0.716], [0.378, -2.25, 0.782], [0.505, -2.25, 0.782], [0.505, -2.25, 0.716]], mat(0xeef2f4, { map: lampPicture("ribs"), roughness: 0.12, shine: true }), row);
    yield; part("panel", Math.PI, mirrored([[0.355, -2.2, 0.79], [0.355, -2.2, 0.625]]), black, { lift: 0.006, round: 0.03 });
  } else if (newer) {
    // (its lamps and the grille in three parts are "trio", in makeCar()) below them a wide mesh intake and, in a bright
    // bracket at each corner, a round fog lamp
    yield; { const h = honeycomb(); h.wrapS = h.wrapT = THREE.RepeatWrapping; h.repeat.set(4, 1.6); yield; part("intake", 0, mirrored([[0.5, 2.2, 0.385], [0.525, 2.2, 0.365], [0.46, 2.2, 0.265]]), mat(0xffffff, { map: h, roughness: 0.5 }), { lift: 0.008, round: 0.12 }); }
    const F = [[0.545, 2.14, 0.375], [0.64, 2.11, 0.41], [0.76, 2.0, 0.42], [0.77, 1.99, 0.29], [0.69, 2.1, 0.262], [0.6, 2.13, 0.275]];
    yield; part("fogF", 0.62, swell(F, 0.018), bright, { both: true, lift: 0.006, round: 0.1 }); yield; part("fogB", 0.62, F, black, { both: true, lift: 0.014, round: 0.1 });
    yield; part("fog", 0.62, Array.from({ length: 8 }, (_, i) => [0.665 + Math.cos(i * Math.PI / 4) * 0.045, 2.08 - Math.cos(i * Math.PI / 4) * 0.03, 0.34 + Math.sin(i * Math.PI / 4) * 0.045]), lampHouse("clear"), { both: true, lift: 0.021 });
    // smoked tail lights with the red behind them, joined by a bright bar over the plate
    const T0 = [[0.45, -2.25, 0.77], [0.44, -2.25, 0.93], [0.68, -2.12, 0.965], [0.8, -1.95, 0.945], [0.855, -1.68, 0.86], [0.85, -1.78, 0.81], [0.78, -2.1, 0.775]];
    yield; part("tail0", 2.55, swell(T0, 0.009), black, { both: true, lift: 0.005, round: 0.08 }); yield; part("smoke", 2.55, T0, mat(0xaeb4b8, { map: lampPicture("dark"), roughness: 0.08, shine: true }), { both: true, lift: 0.012, round: 0.08 });
    yield; part("tail", 2.55, [[0.48, -2.25, 0.79], [0.48, -2.25, 0.865], [0.76, -2.05, 0.885], [0.81, -1.9, 0.86], [0.78, -2.05, 0.8]], tailM, { both: true, lift: 0.018, round: 0.12 });
    yield; part("barR", Math.PI, mirrored([[0.44, -2.2, 0.915], [0.44, -2.2, 0.872]]), bright, { lift: 0.014, round: 0.05 });
  } else if (open) {
    const L = [[0.36, 2.25, 0.612], [0.35, 2.22, 0.725], [0.55, 2.12, 0.755], [0.72, 1.95, 0.775], [0.79, 1.78, 0.765], [0.82, 1.78, 0.665], [0.79, 1.98, 0.618]];
    yield; part("lampRim", 0.62, swell(L, 0.01), black, { both: true, lift: 0.004, round: 0.1 }); yield; part("lamp", 0.62, L, picture, { both: true, lift: 0.016, round: 0.1 });
    yield; part("beam", 0.62, [[0.42, 2.2, 0.635], [0.42, 2.2, 0.715], [0.54, 2.14, 0.725], [0.55, 2.14, 0.635]], lampM, { both: true, lift: 0.022, round: 0.18 });
    // the grille: one bright frame, a wide middle part with two bars, and on each side a small one leaning towards it
    yield; part("frame", 0, mirrored([[0.315, 2.2, 0.725], [0.335, 2.2, 0.705], [0.285, 2.2, 0.615], [0.265, 2.2, 0.607]]), bright, { lift: 0.018, round: 0.1 });
    yield; part("mid", 0, mirrored([[0.185, 2.2, 0.708], [0.15, 2.2, 0.624]]), mesh, { lift: 0.03, round: 0.1 });
    yield; for (const y of [0.652, 0.68]) part("bar" + y, 0, mirrored([[0.16 + (y - 0.624) * 0.4, 2.2, y + 0.006], [0.155 + (y - 0.624) * 0.4, 2.2, y - 0.006]]), bright, { lift: 0.04, round: 0.05 });
    yield; part("side", 0, [[0.212, 2.2, 0.706], [0.3, 2.2, 0.704], [0.258, 2.2, 0.624], [0.18, 2.2, 0.624]], mesh, { both: true, lift: 0.03, round: 0.14 });
    yield; part("intake", 0, mirrored([[0.5, 2.2, 0.375], [0.52, 2.2, 0.35], [0.42, 2.2, 0.27]]), mesh, { lift: 0.006, round: 0.14 });
    yield; part("fog0", 0.5, [[0.58, 2.1, 0.31], [0.57, 2.1, 0.38], [0.74, 2.0, 0.38], [0.74, 2.0, 0.32]], black, { both: true, lift: 0.005, round: 0.14 }); yield; part("fog", 0.5, [[0.592, 2.1, 0.32], [0.584, 2.1, 0.37], [0.728, 2.0, 0.37], [0.728, 2.0, 0.33]], lampHouse("clear"), { both: true, lift: 0.01, round: 0.14 });
    // tail lights round the corners, a lighter strip along their foot, a dark seam between them where the lid opens
    const T0 = [[0.44, -2.25, 0.735], [0.43, -2.25, 0.905], [0.66, -2.1, 0.925], [0.8, -1.95, 0.925], [0.82, -1.86, 0.9], [0.83, -1.92, 0.76], [0.78, -2.1, 0.735]];
    yield; part("tail0", 2.55, swell(T0, 0.01), black, { both: true, lift: 0.006, round: 0.1 }); yield; part("tail", 2.55, T0, tailM, { both: true, lift: 0.013, round: 0.1 });
    yield; part("tailC", 2.55, [[0.455, -2.25, 0.745], [0.455, -2.25, 0.795], [0.81, -1.95, 0.81], [0.81, -1.95, 0.765]], mat(0xe9dfe0, { map: lampPicture("ribs"), roughness: 0.12, shine: true }), { both: true, lift: 0.019, round: 0.06 });
    yield; part("lid", Math.PI, mirrored([[0.41, -2.2, 0.722], [0.41, -2.2, 0.716]]), black, { lift: 0.004, round: 0.02 });
  } else if (wagon) {
    // big upright lamps with a clear turn signal round the corner, and a tall grille of squares in a chrome frame
    const L = [[0.3, 2.37, 0.652], [0.3, 2.36, 0.792], [0.74, 2.33, 0.79], [0.84, 2.18, 0.784], [0.85, 2.18, 0.662], [0.78, 2.32, 0.65]];
    yield; part("lampRim", 0.5, swell(L, 0.009), black, { both: true, lift: 0.006, round: 0.04 }); yield; part("lamp", 0.5, L, picture, { both: true, lift: 0.014, round: 0.04 });
    yield; part("beam", 0.5, [[0.35, 2.37, 0.67], [0.35, 2.36, 0.772], [0.54, 2.35, 0.772], [0.54, 2.36, 0.67]], lampM, { both: true, lift: 0.019, round: 0.08 });
    yield; part("frame", 0, mirrored([[0.268, 2.4, 0.806], [0.258, 2.4, 0.642]]), bright, { lift: 0.022, round: 0.03 }); yield; part("grille", 0, mirrored([[0.252, 2.4, 0.79], [0.242, 2.4, 0.657]]), mat(0xffffff, { map: lampPicture("grid"), roughness: 0.3, metalness: 0.4, shine: true }), { lift: 0.028, round: 0.02 });
    yield; part("intake", 0, mirrored([[0.44, 2.4, 0.4], [0.36, 2.4, 0.3]]), mesh, { lift: 0.005, round: 0.05 });
    // upright tail lights round the corners, from the bumper to the foot of the window: red, amber, clear and red
    yield; const T0 = [[0.665, -2.4, 0.69], [0.665, -2.4, 0.975], [0.79, -2.36, 0.975], [0.86, -2.2, 0.93], [0.86, -2.2, 0.69]], o = { both: true, over: 0.05, round: 0.05 }, row = (n, a, b, m) => part(n, 2.5, [[0.675, -2.4, a], [0.675, -2.4, b], [0.85, -2.21, b], [0.85, -2.21, a]], m, { ...o, lift: 0.024 });
    yield; part("post", 2.62, [[0.52, -2.2, 1.36], [0.65, -2.2, 1.36], [0.76, -2.3, 1.0], [0.8, -2.36, 0.94], [0.62, -2.38, 0.9], [0.6, -2.38, 1.0]], coat, { ...o, lift: 0.004 }); // the painted corner posts, and their outer edge
    for (const k of [-1, 1]) for (const i of [0.022, 0.075]) beam(coat, k * (gx(1.36) - i), 1.36, -2.172, k * (gx(0.95) - i), 0.95, -2.355, 0.075);
    yield; part("tail0", 2.5, swell(T0, 0.01), black, { ...o, lift: 0.01 }); yield; part("tail", 2.5, T0, tailM, { ...o, lift: 0.018 });
    row("tailA", 0.825, 0.885, amber); yield; row("tailW", 0.755, 0.815, mat(0xeef2f4, { map: lampPicture("ribs"), roughness: 0.12, shine: true }));
    yield; part("glassEdge", Math.PI, mirrored([[0.61, -2.2, 1.35], [0.7, -2.35, 1.03], [0.7, -2.35, 0.985]]), black, { lift: 0.007, round: 0.06, hole: mirrored([[0.54, -2.2, 1.305], [0.61, -2.35, 1.03]]) });
    yield; part("plate0", Math.PI, mirrored([[0.36, -2.4, 0.85], [0.36, -2.4, 0.7]]), black, { lift: 0.008, round: 0.04 });
    { const y0 = 1.02, a = [0.02, y0, -2.4], b = [0.42, y0 + 0.03, -2.38]; beam(black, ...a, ...b, 0.016); box(0.07, 0.05, 0.04, black, 0.02, y0 - 0.01, -2.4); } // the rear wiper
  } else {
    const L = [[0.3, 2.25, 0.642], [0.3, 2.22, 0.772], [0.6, 2.18, 0.776], [0.77, 2.08, 0.772], [0.84, 1.93, 0.762], [0.85, 1.93, 0.652], [0.79, 2.15, 0.64]];
    yield; part("lampRim", 0.55, swell(L, 0.009), black, { both: true, lift: 0.006, round: 0.05 }); yield; part("lamp", 0.55, L, picture, { both: true, lift: 0.014, round: 0.05 });
    yield; part("beam", 0.55, [[0.35, 2.24, 0.66], [0.35, 2.22, 0.755], [0.54, 2.2, 0.758], [0.54, 2.22, 0.66]], lampM, { both: true, lift: 0.019, round: 0.08 });
    yield; if (cross) {
      // a wide grille of black squares in a chrome frame; between the bumper's uprights a wide slot, outside them one with a square fog lamp
      yield; part("frame", 0, mirrored([[0.292, 2.2, 0.795], [0.262, 2.2, 0.655]]), bright, { lift: 0.022, round: 0.07 }); yield; part("grille", 0, mirrored([[0.274, 2.2, 0.778], [0.248, 2.2, 0.671]]), mat(0x6a6e73, { map: lampPicture("grid"), roughness: 0.5 }), { lift: 0.028, round: 0.06 });
      yield; part("intake", 0, mirrored([[0.3, 2.2, 0.445], [0.3, 2.2, 0.345]]), mesh, { lift: 0.005, round: 0.06 }); yield; part("slot", 0.3, [[0.44, 2.2, 0.345], [0.44, 2.2, 0.445], [0.74, 2.1, 0.445], [0.72, 2.1, 0.345]], mesh, { both: true, lift: 0.005, round: 0.08 });
      yield; part("fog", 0.3, [[0.59, 2.15, 0.358], [0.59, 2.15, 0.432], [0.71, 2.1, 0.432], [0.7, 2.1, 0.358]], lampHouse("clear"), { both: true, lift: 0.012, round: 0.1 });
    } else {
    // the grille: thin upright bars in a chrome frame that stands a little proud
    yield; part("frame", 0, mirrored([[0.275, 2.2, 0.79], [0.255, 2.2, 0.648]]), bright, { lift: 0.022, round: 0.05 }); yield; part("grille", 0, mirrored([[0.255, 2.2, 0.773], [0.238, 2.2, 0.663]]), mat(0xffffff, { map: lampPicture("bars"), roughness: 0.3, metalness: 0.4, shine: true }), { lift: 0.028, round: 0.04 });
    // in the bumper: a wide slot under the plate, one on each side of it, and round fog lamps outside them
    yield; part("intake", 0, mirrored([[0.3, 2.2, 0.39], [0.3, 2.2, 0.31]]), mesh, { lift: 0.005, round: 0.08 }); yield; part("slot", 0.15, [[0.36, 2.2, 0.31], [0.36, 2.2, 0.39], [0.58, 2.2, 0.39], [0.56, 2.2, 0.31]], mesh, { both: true, lift: 0.005, round: 0.12 });
    const ring = (r) => Array.from({ length: 8 }, (_, i) => [0.68 + Math.cos(i * Math.PI / 4) * r, 2.15, 0.35 + Math.sin(i * Math.PI / 4) * r]);
    yield; part("fog0", 0.4, ring(0.052), black, { both: true, lift: 0.005 }); yield; part("fog", 0.4, ring(0.041), lampHouse("clear"), { both: true, lift: 0.011 });
    }
    yield; if (!cross) {
      // straight tail lights that are the car's rear corners themselves, from the bumper to the roof: red, amber beside the
      // window, clear at its foot and red again; the window's black edge runs right up to them
      const T0 = [[0.665, -2.1, 1.325], [0.752, -2.06, 1.325], [0.825, -2.215, 0.92], [0.845, -2.22, 0.685], [0.725, -2.27, 0.685], [0.735, -2.27, 0.92]], o = { both: true, over: 0.05, round: 0.04 };
      const side = (y, k) => { const [a, b, c] = k ? [T0[1], T0[2], T0[3]] : [T0[0], T0[5], T0[4]], [p, q] = y > 0.92 ? [a, b] : [b, c], f = (p[2] - y) / (p[2] - q[2]); return [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f, y]; }; // on the inner or outer edge at this height
      yield; const row = (n, y0, y1, from, m) => { const C = (y) => { const a = side(y, 0), b = side(y, 1), at = (f) => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, y]; return [at(from), at(0.93)]; }, [a, b] = C(y0), [c, d] = C(y1); part(n, 2.62, [a, c, d, b], m, { ...o, lift: 0.024 }); };
      yield; part("glassEdge", Math.PI, mirrored([[0.675, -2.1, 1.335], [0.752, -2.25, 0.96], [0.76, -2.25, 0.893]]), black, { lift: 0.007, round: 0.03, hole: mirrored([[0.6, -2.1, 1.29], [0.665, -2.25, 1.0]]) });
      yield; part("tail0", 2.62, swell(T0, 0.008), black, { ...o, lift: 0.01 }); yield; part("tail", 2.62, T0, tailM, { ...o, lift: 0.018 });
      yield; row("tailA", 1.03, 1.17, 0.07, mat(0xe2571a, { map: lampPicture("ribs"), emissive: 0x6a1c00, roughness: 0.12, shine: true })); yield; row("tailW", 0.835, 0.925, 0.07, mat(0xe6d9d8, { map: lampPicture("ribs"), roughness: 0.12, shine: true }));
      // the square fuel flap, on the car's right
      own(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(roundCorners([[-1.62, 0.69], [-1.62, 0.83], [-1.78, 0.83], [-1.78, 0.69]], 0.12, 2).map(([z, y]) => new THREE.Vector3(shape(-X, y, z)[0], y, z)), true), 48, 0.0025, 4, true), black);
    } else {
    // tall tail lights from the bumper up the rear corners to the roof, amber and clear in the lower part
    const T0 = [[0.585, -2.1, 1.31], [0.65, -2.1, 1.305], [0.735, -2.2, 1.0], [0.84, -2.2, 0.93], [0.845, -2.2, 0.695], [0.66, -2.28, 0.69], [0.66, -2.28, 0.98]], o = { both: true, over: 0.05, round: 0.07 };
    yield; part("post", 2.62, [[0.52, -2.1, 1.345], [0.7, -2.1, 1.345], [0.79, -2.2, 1.0], [0.85, -2.2, 0.93], [0.62, -2.28, 0.9], [0.6, -2.28, 1.0]], coat, { ...o, lift: 0.004 }); // the painted corner posts they stand in
    yield; part("tail0", 2.62, swell(T0, 0.01), black, { ...o, lift: 0.01 }); yield; part("tail", 2.62, T0, tailM, { ...o, lift: 0.018 });
    yield; part("tailA", 2.62, [[0.672, -2.28, 0.805], [0.672, -2.28, 0.865], [0.835, -2.2, 0.865], [0.835, -2.2, 0.805]], amber, { ...o, lift: 0.024 }); yield; part("tailW", 2.62, [[0.672, -2.28, 0.735], [0.672, -2.28, 0.795], [0.835, -2.2, 0.795], [0.835, -2.2, 0.735]], mat(0xeef2f4, { map: lampPicture("ribs"), roughness: 0.12, shine: true }), { ...o, lift: 0.024 });
    yield; part("glassEdge", Math.PI, mirrored([[0.6, -2.1, 1.335], [0.7, -2.25, 1.0], [0.7, -2.25, 0.9]]), black, { lift: 0.007, round: 0.06, hole: mirrored([[0.515, -2.1, 1.285], [0.575, -2.25, 1.0]]) });
    }
    yield; part("plate0", Math.PI, mirrored([[0.36, -2.3, 0.83], [0.36, -2.3, 0.69]]), coat, { lift: 0.012, round: 0.05 }); yield; part("grip", Math.PI, mirrored([[0.34, -2.3, 0.84], [0.34, -2.3, 0.822]]), black, { lift: 0.02, round: 0.05 });
    { const y0 = 0.99, a = [0.02, y0, -2.3], b = [0.4, y0 + 0.03, -2.275]; beam(black, ...a, ...b, 0.016); box(0.07, 0.05, 0.04, black, 0.02, y0 - 0.01, -2.295); } // the rear wiper
  }

  yield; if (!classic && !newer) { // the rear bumper: a seam along it and red reflectors
    const y = cross ? 0.44 : 0.4, z = cab[cab.length - 1][0]; yield; part("bumperS", Math.PI, mirrored([[0.6, z, y + 0.05], [0.6, z, y + 0.044]]), black, { lift: 0.003, round: 0.02 });
    yield; if (cross || wagon || open) part("reflector", 2.8, [[0.5, -2.3, y - 0.02], [0.5, -2.3, y + 0.015], [0.72, -2.3, y + 0.015], [0.72, -2.3, y - 0.02]], tailM, { both: true, lift: 0.005, round: 0.06 });
  }
  if (open) { const y = classic ? 0.8 : 0.86, g = new THREE.TorusGeometry(classic ? 0.06 : 0.075, 0.003, 4, 28); g.rotateY(Math.PI / 2); own(g, black).position.set(-shape(X, y, -1.62)[0], y, -1.62); } // the round fuel flap

  // number plates, exhaust, mirrors, door handles, the small lamps on the front wings
  plate(cross ? 0.545 : classic || wagon ? 0.5 : newer ? 0.468 : open ? 0.455 : 0.46, fz(0.46) + (cross ? 0.085 : classic ? 0.075 : newer ? 0.014 : 0.05), 1); if (classic) plate(0.705, rz(0.7) - 0.012, -1); else if (newer) plate(0.795, rz(0.79) - 0.012, -1); else if (open) plate(0.815, rz(0.8) - 0.012, -1); else plate(wagon ? 0.775 : 0.755, rz(0.75) - 0.02, -1);
  for (const k of newer ? [-1, 1] : [1]) { const er = newer ? 0.052 : 0.042, ex = add(new THREE.CylinderGeometry(er, er, classic ? 0.2 : 0.3, 20, 1, true), mat(0xc9cdd1, { roughness: 0.2, metalness: 0.9, shine: true, side: THREE.DoubleSide }), k * Wd * (newer ? 0.33 : 0.27), classic ? 0.155 : 0.225, rz(0.4) + (classic ? 0.01 : 0.06)), i = add(new THREE.CircleGeometry(er - 0.002, 16), black, k * Wd * (newer ? 0.33 : 0.27), classic ? 0.155 : 0.225, rz(0.4) - 0.07); ex.rotation.x = Math.PI / 2; i.rotation.y = Math.PI; }
  for (const k of [-1, 1]) {
    const mz = cab[0][0] - 0.3, mx = halfAt(belt) + (open ? 0.1 : 0.12), my = belt + 0.1, cap = add(roundBox(0.21, 0.125, 0.12, classic ? 0.03 : 0.05), classic ? rib : coat, k * mx, my, mz); cap.rotation.y = k * -0.22; box(0.12, 0.04, 0.07, black, k * (mx - 0.09), my - 0.065, mz); const gl = box(0.17, 0.09, 0.01, mat(0x9fb0bb, { roughness: 0.04, metalness: 0.9, shine: true }), k * (mx - 0.012), my, mz - 0.06); gl.rotation.y = k * -0.22;
    for (const z of open ? [doorR] : [doorR, doorE + 0.13]) { const hy = open ? 0.865 : 0.85, hx = shape(X, hy, z)[0]; if (open) { const e = add(ball(0.012, 0.03, 0.085, 0, 0, 0, 16), newer ? coat : black, k * (hx + 0.002), hy, z + 0.17); e.rotation.z = k * 0.1; } else { box(0.014, 0.05, 0.16, black, k * (hx + 0.002), hy, z + 0.15); box(0.026, 0.026, 0.15, cross ? coat : rib, k * (hx + 0.012), hy + 0.008, z + 0.15); } }
    box(0.012, 0.035, 0.06, amber, k * (shape(X, 0.69, P.wf - R - 0.17)[0] + 0.003), 0.69, P.wf - R - 0.17 + (open ? 0.05 : 0.02));
  }
}

// Builds a car; returns { group, body, wheels, shell (the meshes a dent bends), lamps (the lamps' materials), brokenM
// (a broken lamp), glassM (the windows' material), lampM, tailM }. Forward is +z.
// A roof box (the extra word "roofbox", from the garage), as families strap on for the winter holiday: a long shell with a
// low nose that rises to the back, a dark floor under its seam, on two bars across the roof, a bit to the kerb's side.
// roof(z): the roof's height; half: half its width; zs: [front, rear] of the box; up: how far the bars stand over the roof
function roofBox({ add, box, black, roof, half, zs, feet, up }) {
  const [zf, zr] = zs, L = zf - zr, V = (...a) => new THREE.Vector3(...a), hw = Math.min(0.39, half - 0.1), x0 = -Math.min(0.12, half - hw - 0.02);
  const y0 = Math.max(...feet.map(roof)) + up;
  // from nose to tail: [how far along, half width, height of the lid, depth of the floor], as shares of the biggest
  const line = (k) => new THREE.CatmullRomCurve3([[0, 0.6, 0.12, 0.2], [0.012, 0.74, 0.3, 0.42], [0.05, 0.85, 0.41, 0.6], [0.13, 0.92, 0.52, 0.8], [0.3, 0.97, 0.71, 1], [0.5, 1, 0.87, 1], [0.7, 1, 0.97, 1], [0.86, 0.99, 1, 1], [0.95, 0.95, 0.96, 0.85], [0.988, 0.88, 0.8, 0.6], [1, 0.78, 0.55, 0.35]].map((q) => V(q[0], q[1], q[k])), false, "centripetal").getPoints(40);
  // a skin over one cross-section after another ([x, y] shares, from one side to the other), closed at both ends
  const skin = (k, sec, h, wide = 0) => {
    const at = line(k).map((p) => sec.map(([x, y]) => [x * (hw * p.y + wide), y * (wide ? h : h * p.z), zf - L * p.x + (1 - 2 * p.x) * wide])), out = [], n = at.length - 1;
    for (let i = 0; i < n; i++) for (let j = 0; j < sec.length - 1; j++) out.push(at[i][j], at[i + 1][j], at[i + 1][j + 1], at[i][j], at[i + 1][j + 1], at[i][j + 1]);
    for (let j = 1; j < sec.length - 1; j++) out.push(at[0][0], at[0][j], at[0][j + 1], at[n][0], at[n][j + 1], at[n][j]);
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(out.flat(), 3)); return creaseNormals(g, 38);
  };
  const D = 0.085, yS = y0 + D + 0.012, both = (l) => l.concat(l.slice().reverse().filter(([x]) => x).map(([x, y]) => [-x, y])), shell = mat(0xa3a9b0, { roughness: 0.36, shine: true });
  const lid = add(skin(2, both([[1, 0], [0.995, 0.3], [0.96, 0.58], [0.88, 0.76], [0.74, 0.9], [0.6, 0.975], [0.3, 0.995], [0, 1]]), 0.29), shell, x0, yS, 0); lid.name = "roofbox";
  add(skin(3, both([[1, 0], [0.97, -0.55], [0.86, -0.92], [0.7, -1], [0, -1]]).reverse(), D), mat(0x4a4e54, { roughness: 0.7 }), x0, yS, 0);
  // the seam: the edges of lid and floor, a finger wider all round
  add(skin(2, [[1, 0], [1, 1], [-1, 1], [-1, 0], [1, 0]], 0.03, 0.012), shell, x0, yS - 0.012, 0);
  for (const s of [0.26, 0.74]) box(0.012, 0.022, 0.07, black, x0 - hw - 0.014, yS + 0.004, zf - L * s); // the locks
  for (const z of feet) { // the bars, and their feet by the edges of the roof
    box(half * 2 - 0.02, 0.026, 0.075, black, 0, y0 - 0.012, z);
    for (const k of [-1, 1]) box(0.05, y0 - roof(z) + 0.04, 0.09, black, k * (half - 0.07), (y0 + roof(z)) / 2 - 0.03, z);
  }
}

// A Christmas tree strapped to the roof (the extra word "tree", from the garage), the foot of its trunk to the front so
// that the wind lays its branches back: branches with the needles of the forest's spruces round a dark core, two straps,
// a string of coloured lights and a gold star on its top, which you see from behind. Its lights glow when the headlights
// burn. zs: [front, rear]; low: how high over the roof its lowest branches lie. at: in an open car it leans out over the
// tail instead, from the floor before the rear seats: [y, z] of its foot and how steep. Gives the lights' glow, for the car's group
function roofTree({ add: put0, roof, half, zs, low, at: lean0 }) {
  const [zf, zr] = zs, L = zf - zr, R = Math.min(0.42, half - 0.06), FLAT = lean0 ? 1 : 0.72, r = ownRnd(24), foot = L * 0.09, tip = zr + 0.1;
  const rad = (z) => R * Math.min(1, Math.max(0.04, (z - tip) / (zf - foot - tip)) ** 0.8), y0 = Math.max(roof(zf - foot), roof((zf + zr) / 2)) + low, axis = (z) => y0 + 0.05 + rad(z) * FLAT * 0.86;
  const turnTo = new THREE.Matrix4(); if (lean0) turnTo.makeRotationX(lean0[2]).setPosition(0, lean0[0], lean0[1]);
  const add = (g, m) => put0(g.applyMatrix4(turnTo), m, 0, 0, 0);
  const pos = [], nor = [], uv = [];
  for (let k = 0, n = Math.round(L * 9); k < n; k++) {
    const z0 = zf - foot + (tip - zf + foot) * (k / (n - 1)) ** 0.95, l = rad(z0) + 0.07, per = Math.round(6 + 7 * rad(z0) / R), turn = r() * 6.28, lean = Math.min(1, 0.1 + k * 0.3); // (the lowest stand straight out, over the end of the core)
    for (let i = 0; i < per; i++) {
      const a = turn + (i + (r() - 0.5) * 0.5) / per * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), len = l * (0.85 + r() * 0.28), w = len * 0.34 + 0.05, h = i % 2 ? 0.5 : 0, z1 = z0 + (r() - 0.5) * 0.08;
      const put = (f, side) => { const o = len * f, q = side * w; pos.push(c * o - s * q, axis(z1) + (s * o + c * q) * FLAT, z1 - len * (0.35 * f + 0.4 * f * f) * lean); const m = Math.hypot(1, 0.45 * side, 0.3); nor.push((c - s * side * 0.45) / m, (s + c * side * 0.45) / m, 0.3 / m); uv.push(h + 0.25 + side * 0.245, 1 - f); };
      for (const [f0, f1] of [[0, 0.5], [0.5, 1]]) for (const e of [-1, 1]) { put(f0, 0); put(f1, 0); put(f1, e); put(f0, 0); put(f1, e); put(f0, e); }
    }
  }
  const g = new THREE.BufferGeometry(); for (const [n, a, q] of [["position", pos, 3], ["normal", nor, 3], ["uv", uv, 2]]) g.setAttribute(n, new THREE.Float32BufferAttribute(a, q));
  const green = add(g, leafMat("spruce", 0xd8ffd0, { sway: 0 })); green.name = "roofTree"; green.customDepthMaterial = leafShadow("spruce"); green.onBeforeRender = () => {}; // (so that raceCar() draws it by itself)
  // the core: what you would see through the needles, and the sawn-off trunk
  const zc = zf - foot - 0.2, core = new THREE.ConeGeometry(R * 0.6, zc - tip, 12); core.rotateX(-Math.PI / 2); core.scale(1, FLAT, 1);
  core.rotateX(-Math.atan2(axis(zf - foot) - axis(tip), zf - foot - tip)); core.translate(0, axis((zc + tip) / 2) - 0.02, (zc + tip) / 2); add(core, mat(0x16301d, { roughness: 1 }));
  const stem = new THREE.CylinderGeometry(0.04, 0.045, foot + 0.2, 12); stem.rotateX(Math.PI / 2); stem.translate(0, axis(zf - foot), zf - (foot + 0.2) / 2); add(stem, mat(0x8a6a45));
  if (!lean0) for (const f of [0.24, 0.62]) { // the straps, over the tree and down to the edges of the roof
    const z = zf - L * f, w = rad(z) * 0.86, y = axis(z), e = half - 0.03, V = (a, b) => new THREE.Vector3(a, b, z);
    const over = [V(-e, roof(z)), ...[-1, -0.7, 0, 0.7, 1].map((x) => V(x * w, y + Math.sqrt(1 - x * x * 0.98) * w * FLAT)), V(e, roof(z))], band = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(over, false, "centripetal"), 36, 0.014, 6);
    add(band, mat(0xc8541c, { roughness: 0.7 }));
  }
  // the lights, in a spiral, and the star: colours of their own that need no lamp
  const COL = [0xffe2a0, 0xff4a36, 0xffc233, 0x4fa8ff, 0x5fe07a], list = [], at = [], col = [], n = Math.round(L * 30);
  for (let i = 0; i < n; i++) {
    const f = (i + 0.5) / n, z = zf - foot - 0.1 + (tip + 0.12 - zf + foot) * f, a = f * L * 26, w = rad(z) * 1.02 + 0.015; if (Math.sin(a) < -0.45) continue;
    const p = [Math.cos(a) * w, axis(z) + Math.sin(a) * w * FLAT, z - w * 0.5], c = new THREE.Color(COL[i % 5]), b = new THREE.IcosahedronGeometry(0.024, 1); b.translate(...p); list.push([b, COL[i % 5]]); at.push(...p); col.push(c.r, c.g, c.b);
  }
  const balls = []; // glass balls between them
  for (let i = 0, k = Math.round(L * 15); i < k; i++) {
    const f = (i + 0.4) / k, z = zf - foot - 0.12 + (tip + 0.2 - zf + foot) * f, a = i * 2.4, w = rad(z) + 0.02; if (Math.sin(a) < -0.5) continue;
    const b = new THREE.SphereGeometry(0.034 + 0.012 * (1 - f), 12, 8); b.translate(Math.cos(a) * w, axis(z) + Math.sin(a) * w * FLAT, z - w * 0.55); balls.push([b, [0xc4161c, 0xe0a92e, 0xc4161c, 0xd9dde2][i % 4]]);
  }
  add(mergeGeo(balls), mat(0xffffff, { vertexColors: true, roughness: 0.18, metalness: 0.35, shine: true }));
  const sh = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? 0.055 : 0.13; sh[i ? "lineTo" : "moveTo"](Math.cos(a) * q, Math.sin(a) * q); }
  const star = new THREE.ExtrudeGeometry(sh, { depth: 0.02, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 1 }), ys = lean0 ? axis(tip) : Math.max(axis(tip), roof(zr) + 0.17); if (lean0) star.rotateX(-lean0[2]); star.translate(0, ys, zr - 0.02); list.push([star, 0xffcf3f]); at.push(0, ys, zr); col.push(1, 0.75, 0.3);
  add(mergeGeo(list), new THREE.MeshBasicMaterial({ vertexColors: true })).name = "treeLights";
  const pg = new THREE.BufferGeometry(); pg.setAttribute("position", new THREE.Float32BufferAttribute(at, 3)); pg.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  return pg.applyMatrix4(turnTo);
}
function treeGlow(body, geo, lampM) {
  const m = new THREE.PointsMaterial({ map: haloTex(), size: 0.7, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }), o = new THREE.Points(geo, m), v = new V3();
  m.onBeforeCompile = nearer; o.name = "treeGlow"; o.position.y = body.position.y; o.renderOrder = 4; const n = geo.attributes.position.count;
  o.onBeforeRender = (r, s, cam) => {
    const d = v.setFromMatrixPosition(o.matrixWorld).distanceTo(cam.position), far = s.fog && s.fog.far ? 1 - smooth01((d - s.fog.near) / (s.fog.far - s.fog.near)) : 1, k = Math.min(1, Math.max(0, (lampM.emissiveIntensity - 0.12) / 2)) * far;
    geo.setDrawRange(0, k > 0.01 ? n : 0); m.color.setScalar(k * 0.85);
  };
  return o;
}

const THIRD_STOP = 1986; // the year from which a car has a third brake light (makeCar())
// how much room the wheel arch leaves round the tyre: a round body's bevel takes some 0.09 of it, so a car of today has more (`arch` sets it)
// where the front door's rear shut line runs, from the side windows: in the gap between the first two windows, or at the
// first post (a two-door's door ends at its rear edge, a four-door's front door just in front of its middle)
const doorAt = (P, four) => {
  if (P.wins && P.wins.length > 1) return (Math.min(...P.wins[0].map((p) => p[0])) + Math.max(...P.wins[1].map((p) => p[0]))) / 2;
  if (P.win && P.posts && P.posts.length) return four ? P.posts[0][0] + 0.04 : P.posts[0][0] - P.posts[0][1] / 2;
  return null;
};
const ARCH_UP = 0.045; // metres of room between the top of a tyre and its wheel arch
const archRoom = (P) => P.arch ?? 0.08;
// a car built at once; carSteps() builds it a piece at a time, so the menu can build the next one over several pictures
// (`yield* carSteps(…)` gives the car)
function makeCar(def, label, extraljus = false) { return allSteps(carSteps(def, label, extraljus)); }
function allSteps(it) { for (;;) { const n = it.next(); if (n.done) return n.value; } }
function* carSteps(def, label, extraljus = false) {
  const group = new THREE.Group(), body = new THREE.Group(), wheels = [];
  group.add(body); body.position.y = def.shape.lift || 0; // a tall car: its body stands higher over the wheels
  const glass = mat(0x24323f, { roughness: 0.06, shine: true, transparent: true, opacity: 0.6 });
  const chrome = mat(0xe4e7ea, { roughness: 0.14, metalness: 0.95, shine: true }), black = mat(0x18191c, { roughness: 0.55, shine: true }), rubber = mat(0x2a2b2e, { roughness: 0.8 });
  // the third brake light: dark red glass that burns only when braking (brakeLights())
  const stopM = mat(0x4a0c10, { emissive: 0xff1414, emissiveIntensity: 0, roughness: 0.12, shine: true });
  const lampM = mat(0xf4f1e2, { map: lensTex(), emissive: 0xffe08a, emissiveIntensity: 0.12, roughness: 0.1, shine: true, def: deepLamp() }), tailM = mat(0xd21c1c, { emissive: 0xaa0000, roughness: 0.12, shine: true }), amber = def.shape.grille === "slot" || def.shape.lamps === "broad" ? mat(0xe8650f, { emissive: 0xc24a00, emissiveIntensity: 0.5, roughness: 0.15, shine: true }) : mat(0xffa531, { emissive: 0x884400, roughness: 0.12, shine: true });
  const P = def.shape, Wd = def.wid, R = P.r || 0.42, round = !!P.round;
  const kit = P.kit, now = (round || !!kit) && P.bumper === "none", neat = now || !!P.win || !!P.wins; // now: a car of today, its lamps and openings set in its skin; neat: its side windows cut out of one panel (win)
  // its roofline has no corners: every point cut off once, the ends kept
  const cab = neat ? P.cab.flatMap((q, i, A) => (i && i < A.length - 1 ? [[-1], [1]].map(([d]) => q.map((v, j) => v + (A[i + d][j] - v) * 0.25)) : [q])) : P.cab;
  const belt = cab[0][1], roofY = Math.max(...cab.map((q) => q[1]));
  const smooth = (v) => Math.max(0, Math.min(1, v));
  // seen from above the nose and tail are rounded: bend(x, z) is how far a point at x lies back from the middle's end
  const half = Math.max(...P.body.map((q) => Math.abs(q[0]))), nose = round ? 0.15 : 0.085;
  const bend = (x, z) => -Math.sign(z) * nose * Math.min(1.2, Math.abs(x) / (def.wid / 2)) ** 2.6 * smooth((Math.abs(z) / half - 0.62) / 0.38) * (z < 0 && (!round || kit === "van") ? 0.45 : 1);
  const add = (geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z + bend(x, z)); o.castShadow = true; body.add(o); return o; };
  // small parts have rounded edges; a wide one at the nose or the tail (a bumper, a grille) follows the bend
  const box = (w, h, l, m, x, y, z) => {
    const g = roundBox(w, h, l, Math.min(w, h, l) * 0.3);
    if (w > 0.45 && x === 0 && Math.abs(z) > half * 0.8) {
      const f = fineGeo(g, 0.24), p = f.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) + bend(p.getX(i), z));
      return add(creaseNormals(f, 50), m, x, y, z);
    }
    return add(g, m, x, y, z);
  };
  // the paint, with the shut lines of the doors, bonnet and boot drawn in it (LK_PAINT in look.js)
  const cabF = P.cab[0][0], cabR = P.cab[P.cab.length - 1][0], doorF = P.door ? P.door[0] : Math.min(cabF - 0.12, P.wf - R - 0.18), four = P.doors === 4, doorR = P.door ? P.door[1] : doorAt(P, four) ?? (four ? doorF - 1.0 : Math.max(doorF - 1.25, P.wr + R + 0.16)), doorE = P.wr + R * 0.45;
  const lacquer = (c, lines) => mat(c, { roughness: 0.34, shine: true, envMapIntensity: 1.05, physical: fine(), ...(fine() ? { clearcoat: 1, clearcoatRoughness: 0.08 } : { roughness: 0.22 }), def: lines ? ["LK_PAINT"] : undefined,
    look: { uDoor: { value: new THREE.Vector4(doorF, doorR, 0.36, P.cab[0][1] - (P.prow ? 0.08 : 0.22)) }, uDoor2: { value: four ? new THREE.Vector2(doorR, doorE) : new THREE.Vector2(99, 99) }, uLids: { value: new THREE.Vector2(cabF + 0.1, P.open || cabR - 0.12 > -half + 0.25 ? cabR - 0.1 : 99) }, uClam: { value: P.clam ? new THREE.Vector4(cabF - 0.02, P.clam[0], half - 0.12, P.clam[1]) : new THREE.Vector4(99, 0, 99, 0) } } });
  const paint = lacquer(def.col, true), roofM = lacquer(def.roof);

  // the body: the profile, with the floor and the wheel arches added underneath
  const out = softOutline(P.body, round ? 0.16 : 0.07), yb = P.body[P.body.length - 1][1], rear = out.pop();
  const floor = [rear];
  for (const wz of [P.wr, P.wf]) {
    const ar = R + archRoom(P), ah = P.spats || Math.max(0.15, Math.min(R + ARCH_UP, profileTop(P.body, wz) - R - 0.1)); // long, but low over the tyre
    floor.push([wz - ar, yb], [wz - ar, R]);
    for (let k = 1; k < 14; k++) { const a = Math.PI - k * Math.PI / 14; floor.push([wz + Math.cos(a) * ar, R + Math.sin(a) * ah]); }
    floor.push([wz + ar, R], [wz + ar, yb]);
  }
  const bodyPts = out.concat(floor);
  const darkAt = (y, z) => y <= yb + 0.03 || [P.wf, P.wr].some((wz) => { const ar = R + archRoom(P) + 0.004, ah = P.spats || Math.max(0.15, Math.min(R + ARCH_UP + 0.004, profileTop(P.body, wz) - R - 0.096)); return Math.abs(z - wz) <= ar && (y <= R || ((z - wz) / ar) ** 2 + ((y - R) / ah) ** 2 <= 1); });
  const bodyTop = Math.max(...P.body.map((q) => q[1]));
  const bodyPinch = (y) => (round ? 0.1 : 0.045) * smooth((y - 0.6) / (bodyTop - 0.6)) ** 2 + (round ? 0.07 : 0.05) * smooth((0.56 - y) / 0.3) ** 1.6;
  const bev = round ? 0.09 : P.sharp ? 0.022 : 0.05; // the rounded edge stands this far outside the profile
  const shape = (x, y, z) => {
    const u = Math.min(1, Math.abs(x) / (Wd / 2)), end = smooth((Math.abs(z) / half - 0.6) / 0.4);
    // narrower towards the nose and tail, drawn in above and below the waist, and a bonnet with a little crown
    if (P.wings) { // wings of their own, as cars had until the sixties: swelling over each wheel, the front ones a ridge beside the bonnet that ends in the headlight
      const hump = (v, w) => Math.exp(-((v / w) ** 2)), side = Math.abs(x) / Wd;
      x *= 1 + 0.05 * (hump(z - P.wf, 0.55) + hump(z - P.wr, 0.6)) * smooth((1.0 - y) / 0.2);
      y += smooth((y - 0.6) / 0.15) * (0.055 * hump(side - 0.36, 0.09) - 0.02 * hump(side - 0.21, 0.07)) * smooth((z - 0.55) / 0.5);
    }
    if (P.prow) { // wings that stand free, as until the fifties: up to their back (over) the body is as wide as the car, above it narrow: a bonnet like a ship's bow, doors a little further in than the wings
      const hill = (w, up, front, rear) => { const d = z - w; return 0.3 + (up - 0.3) * Math.max(0, 1 - (Math.abs(d) / (d > 0 ? front : rear)) ** 2.6) ** 1.6; };
      const over = Math.max(hill(P.wf, 0.86, 1.4, 1.12), hill(P.wr, 0.84, 0.95, 1.4)), f = smooth((z - 0.7) / 1.35), b = smooth((-0.85 - z) / 1.2), in2 = 0.93 - 0.5 * f - (0.93 - P.prow) * b, k = smooth((y - over) / 0.17);
      x *= 1 + (in2 - 1) * k * k * (3 - 2 * k);
    }
    if (P.fins) y += P.fins * Math.exp(-(((Math.abs(x) / Wd - 0.43) / 0.1) ** 2)) * smooth((y - 0.72) / 0.12) * smooth((-0.9 - z) / 1.1); // tail fins: the rear wings rise towards their end
    return [x * (1 - bodyPinch(y)) * (1 - (round ? 0.09 : z < 0 ? 0.015 : 0.045) * end ** 2), y + (y > 0.6 ? 0.025 * (1 - u * u) * smooth((y - 0.6) / 0.2) : 0), z + bend(x, z) * (now ? 1 : smooth((y - 0.2) / 0.15))];
  };
  yield; // (a piece of the car: carSteps())
  yield; const foot2 = P.clad === 2, dim = [], bodyM = foot2 ? lacquer(def.col, true) : paint, bodyG = panelGeo(bodyPts, Wd, bev, round ? 5 : 3, (x, y, z) => { if (foot2) dim.push(darkAt(y, z)); return shape(x, y, z); }, P.fins ? 0.21 : undefined, P.prow ? 0.075 : 0);
  if (foot2) { // its wheel arches' insides and its floor in the bumpers' dark plastic (three points at a time: a triangle)
    const c = new Float32Array(dim.length * 3); for (let i = 0; i < dim.length; i++) { const t0 = i - i % 3, v = dim[t0] && dim[t0 + 1] && dim[t0 + 2] ? 0.022 : 1; c[i * 3] = c[i * 3 + 1] = c[i * 3 + 2] = v; }
    bodyG.setAttribute("color", new THREE.Float32BufferAttribute(c, 3)); bodyM.vertexColors = true;
  }
  const shell = [add(bodyG, bodyM, 0, 0, 0)]; // dented by dentCar()
  const halfAt = (y) => Wd / 2 * (1 - bodyPinch(y));
  yield; // (a piece of the car: carSteps())

  // the glasshouse, the roof on top and the pillars round the windows
  // (flush: [how much narrower than the body, how far drawn in towards the roof], for a car with straight sides and no shoulders)
  const cabW = halfAt(belt) * 2 - (P.flush ? P.flush[0] : 0.12), cabPinch = P.flush ? P.flush[1] : round ? 0.22 : 0.12;
  const cp = (y) => cabPinch * smooth((y - belt) / (roofY - belt));
  // an open car (shape open: a convertible with its hood down) has only its windscreen; cab still gives the
  // outline the seats, mirrors and extras are placed by
  const open = !!P.open;
  // a glass tailgate is the glasshouse going on down the tail (its last point below the belt), so it is see-through
  const cabBase = Math.min(belt, cab[cab.length - 1][1]) - 0.06;
  let cabMesh = null;
  yield; // (a piece of the car: carSteps())
  yield; if (!open) cabMesh = add(panelGeo(softOutline(cab, 0.06).concat([[cab[cab.length - 1][0], cabBase], [cab[0][0], cabBase]]), cabW, 0, 0, (x, y, z) => [x * (1 - cp(y)), y, z], 0.6), glass, 0, 0, 0);
  // new points: the car's own profile (shared by every build of this car) must stay as it is
  const top = cab.filter((q) => q[1] > roofY - 0.14), roofUp = neat ? 0.008 : 0.03, roofPts = top.map(([z, y]) => [z, y + roofUp]).concat(top.slice().reverse().map(([z, y]) => [z, y - 0.05]));
  yield; if (!open) { const rw = cabW * (1 - cabPinch) + (neat ? 0.03 : 0.05); yield; shell.push(add(panelGeo(roofPts, rw, neat ? 0.012 : 0.025, 3, (x, y, z) => [neat ? x * (1 - cp(y)) / (1 - cabPinch) : x, y + 0.03 * (1 - (x / rw * 2) ** 2), z]), roofM, 0, 0, 0)); }
  const beam = (m, ax, ay, az, bx, by, bz, w) => {
    const o = add(roundBox(w, w, Math.hypot(bx - ax, by - ay, bz - az) + w, w * 0.4), m, (ax + bx) / 2, (ay + by) / 2, (az + bz) / 2);
    o.lookAt(body.localToWorld(new V3(bx, by, bz))); return o;
  };
  const gx = (y) => cabW / 2 * (1 - cp(y)) + 0.01, sides = !open && !!(P.win || P.wins);
  // pillar: the colour of the window pillars (black on some cars); trim: mirror caps and grille frame (otherwise chrome)
  const dark = !!P.bp, lineM = dark && !P.line ? black : chrome; // line: a bright line round the side windows all the same
  // bp: black middle pillars and window trim, as on cars since the seventies
  const pillarM = def.pillar != null ? mat(def.pillar, { roughness: 0.2, shine: true }) : roofM, trimM = def.trim != null ? mat(def.trim, { roughness: 0.25, metalness: 0.8, shine: true }) : chrome;
  // a car with `win` has its sides pressed in one piece: a panel from the windscreen to the tail with the windows cut out
  // of it (in a black or chrome frame), instead of a bar for every pillar. win: how far the last window stays from the tail
  const panels = [];
  if (sides) {
    const zr = cab[cab.length - 1][0], out = roundCorners(cab.concat([[zr, cabBase], [cab[0][0], cabBase]]), 0.06, 1), frames = [], panes = [];
    const lay = (P1, holes, m, off) => { // P1: outlines, holes: what is cut out of them (one each, or all out of a single outline)
      const path = (Z, s) => { Z.forEach(([z, y], i) => (i ? s.lineTo(z, y) : s.moveTo(z, y))); return s; }, sh = P1.map((Z, i) => { const o = path(Z, new THREE.Shape()); for (const H of P1.length > 1 ? [holes[i]] : holes) o.holes.push(path(H, new THREE.Path())); return o; });
      const g = fineGeo(new THREE.ShapeGeometry(sh, 6), 0.25), p = g.attributes.position;
      for (const k of [-1, 1]) {
        const h = g.clone(), q = h.attributes.position;
        for (let i = 0; i < p.count; i++) q.setXYZ(i, k * (gx(p.getY(i)) + off), p.getY(i), p.getX(i));
        for (let i = 0; i < q.count; i += 3) if (k > 0) { const a = [q.getX(i), q.getY(i), q.getZ(i)]; q.setXYZ(i, q.getX(i + 1), q.getY(i + 1), q.getZ(i + 1)); q.setXYZ(i + 1, ...a); }
        panels.push(add(creaseNormals(h, 38), m, 0, 0, 0));
      }
    };
    for (const W0 of P.wins || [P.win]) { // wins: every side window an outline of its own, with the paint of the door frames between them
      const win = roundCorners(W0, P.wins ? 0.08 : 0.12), c = win.reduce((a, q) => [a[0] + q[0] / win.length, a[1] + q[1] / win.length], [0, 0]);
      panes.push(win); frames.push(win.map(([z, y], i) => {
        if (!P.line) return [z + Math.sign(z - c[0]) * 0.022, y + (y > c[1] ? 0.02 : -0.022)];
        const a = win[(i + win.length - 1) % win.length], b = win[(i + 1) % win.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, turn = win.reduce((q, v, j) => { const w = win[(j + 1) % win.length]; return q + v[0] * w[1] - w[0] * v[1]; }, 0) > 0 ? 1 : -1;
        return [z + (b[1] - a[1]) / l * 0.016 * turn, y - (b[0] - a[0]) / l * 0.016 * turn]; // a slim line of one width all round
      }));
    }
    if (P.quarter) { // an estate's window behind the rear doors, in black: beyond a broad pillar in the car's colour, on to the glass of the tailgate
      const q = roundCorners(P.quarter, 0.08), c = q.reduce((a, v) => [a[0] + v[0] / q.length, a[1] + v[1] / q.length], [0, 0]), f = q.map(([z, y]) => [z + Math.sign(z - c[0]) * 0.02, y + (y > c[1] ? 0.016 : -0.016)]);
      lay([out], frames.concat([f]), roofM, 0.004); lay([f], [q], black, 0.008);
      if (P.tint) { // the pillar behind it is black glass too, up to the tailgate's glass
        const up = P.tint === 2, zb = up ? Math.min(...f.filter((v) => v[1] > c[1]).map((v) => v[0])) + 0.01 : Math.min(...f.map((v) => v[0])) + 0.14, back = f.filter((v) => v[0] < zb).sort((a, b) => b[1] - a[1]), lo = up ? cab[cab.length - 1][1] + 0.02 : back[back.length - 1][1], hi = up ? profileTop(cab, back[0][0]) - 0.015 : back[0][1]; // 2: from the roof down to the tail lights
        const zc = (y) => { for (let i = 0; i < cab.length - 1; i++) { const [z1, y1] = cab[i], [z2, y2] = cab[i + 1]; if (z1 < -1 && (y - y1) * (y - y2) <= 0 && y1 !== y2) return z1 + (z2 - z1) * (y - y1) / (y2 - y1) + 0.012; } return back[0][0]; };
        const edge = []; for (let k = 0; k <= 8; k++) { const y = lo + (hi - lo) * k / 8; edge.push([zc(y), y]); }
        lay([back.concat(edge)], [], black, 0.008);
      }
    } else lay([out], frames, roofM, 0.004);
    lay(frames, panes, lineM, 0.008);
    if (P.visor) lay([[[cab[0][0] - 0.05, cab[0][1] + 0.055], [cab[1][0] + 0.02, cab[1][1] - 0.012], P.win[1], P.win[0]]], [], black, 0.006); // black from the windscreen to the side window
  }
  for (const k of [-1, 1]) {
    if (sides) { // the edges where the panel meets the windscreen and the roof, and the black posts between the windows
      for (let i = 0; i < cab.length - 1; i++) { const [z1, y1] = cab[i], [z2, y2] = cab[i + 1]; if (kit === "lynx" || kit === "wedge" ? z2 < -0.5 : kit === "van" ? z2 < -1.9 : now && !P.old && z1 < 0 && y2 < roofY - 0.16) break; /* the tail lights, or the painted edge of a tailgate */ { const d = kit === "frog" ? 0.022 : 0.012; beam(P.visor && i < 2 ? black : roofM, k * (gx(y1) - d), y1, z1, k * (gx(y2) - d), y2, z2, P.visor && i < 2 ? 0.055 : 0.04); } }
      if (P.win) { const lo = Math.min(...P.win.map((q) => q[1])) - 0.01; for (const [bz, w, lean] of P.posts) { const in2 = now && !P.old, e = in2 ? w / 2 : 0, y = profileTop(P.win.slice().sort((a, b) => b[0] - a[0]).filter((q) => q[1] > lo + 0.1), bz + (in2 ? lean || 0 : 0)) + 0.01 - e, d = in2 ? w / 2 - 0.016 : 0.004; beam(dark ? black : roofM, k * (gx(lo) - d), lo + e, bz, k * (gx(y) - d), y, bz + (lean || 0), w); } /* on a car of today flat in the frame of the windows */ }
      continue;
    }
    if (!(open && kit)) for (let i = 0; i < (open ? 1 : cab.length - 1); i++) { const [z1, y1] = cab[i], [z2, y2] = cab[i + 1]; beam(pillarM, k * gx(y1), y1, z1, k * gx(y2), y2, z2, 0.07); }
    // the middle pillar at the front door's edge, and on a four-door one more behind the rear door
    for (const bz of four ? [doorR, doorE + 0.05] : [top[0][0] + (top[top.length - 1][0] - top[0][0]) * 0.48]) { const by = profileTop(cab, bz); if (!open && by > belt + 0.15) beam(dark ? black : pillarM, k * gx(belt), belt, bz, k * gx(by), by, bz, 0.08); }
    if (!kit) { const zb = now ? doorR - 0.55 : cab[cab.length - 1][0]; box(now ? 0.03 : 0.05, 0.04, cab[0][0] - zb, lineM, k * (halfAt(belt) + (now ? -0.004 : 0.005)), belt - 0.03, (cab[0][0] + zb) / 2); } // the belt line
  }
  if (open && !kit) {
    // the windscreen in its frame, the cabin's floor, and the hood folded down behind the rear seats
    const [z1, y1] = cab[0], [z2, y2] = cab[1], ws = box(1, Math.hypot(y2 - y1, z2 - z1), 0.03, glass, 0, (y1 + y2) / 2, (z1 + z2) / 2);
    ws.rotation.x = Math.atan2(z2 - z1, y2 - y1); ws.scale.x = 2 * gx((y1 + y2) / 2);
    box(2 * gx(y2) + 0.07, 0.07, 0.07, pillarM, 0, y2, z2);
    const zEnd = cab[cab.length - 1][0];
    box(cabW - 0.02, 0.03, z1 - zEnd, mat(0x2c2d31), 0, belt + 0.005, (z1 + zEnd) / 2);
    const hood = box(cabW - 0.06, 0.22, 0.5, mat(0x1c1d20, { roughness: 0.9 }), 0, belt + 0.08, zEnd + 0.3); hood.scale.y = 1;
    box(cabW - 0.2, 0.42, 0.14, mat(0x3a3b40), 0, belt + 0.2, zEnd + 0.68); // the rear seats' backrest
  }

  // parts that lie on the skin (patchGeo() in look.js). Points are [x, z, y] on the car's left (+x) as near the skin as
  // you like: seen from `yaw` they are laid onto it. `both` adds the other side; `neat`: closely, its edge as high as the rest (for parts lying on parts); hole: a second outline that stays open
  let skins = null;
  const skin = (yaw) => { skins = skins || {}; return (skins[yaw] = skins[yaw] || carSkin(shell.concat(cabMesh ? [cabMesh] : [], panels).map((o) => o.geometry), yaw)); };
  const part = (key, yaw, pts, m, o = {}) => {
    const id = def.name + "|" + key; let g = carParts.get(id);
    if (!g) {
      const line = (P) => roundCorners(P.map(([x, z, y]) => [x * Math.cos(yaw) - z * Math.sin(yaw), y]), o.round || 0.2);
      const ccw = (P) => (P.reduce((s, a, i) => { const b = P[(i + 1) % P.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0) < 0 ? P.slice().reverse() : P);
      g = patchGeo(skin(yaw), yaw, ccw(line(pts)), o.hole ? line(o.hole) : null, o.lift || 0.012, o.over, kit || o.neat ? 0.035 : undefined, o.neat ? 1 : kit ? 0.9 : undefined);
      const mid = (q) => { q.computeBoundingBox(); const c = q.boundingBox.getCenter(new V3()); q.translate(-c.x, -c.y, -c.z); q.userData = { ...q.userData, at: c }; return q; };
      g = o.both ? [mid(mirrorGeo(g)), mid(g)] : [mid(g)]; carParts.set(id, g);
    }
    return g.map((q) => { const e = new THREE.Mesh(q, m); e.position.copy(q.userData.at); body.add(e); return e; });
  };
  const swell = (P, d) => { const c = P.reduce((a, q) => a.map((v, i) => v + q[i] / P.length), [0, 0, 0]); return P.map((q) => { const l = Math.hypot(q[0] - c[0], q[1] - c[1], q[2] - c[2]) || 1; return q.map((v, i) => v + (v - c[i]) / l * d); }); };
  // onTop: an outline of [x, z] points as seen from above, laid on the bonnet
  const onTop = (pts, m, lift) => {
    const sh = new THREE.Shape(); roundCorners(pts, 0.1).forEach(([x, z], i) => (i ? sh.lineTo(x, z) : sh.moveTo(x, z)));
    const g = fineGeo(new THREE.ShapeGeometry(sh, 6), 0.06), p = g.attributes.position;
    for (let i = 0; i < p.count; i += 3) { const v = [0, 1, 2].map((k) => { const x = p.getX(i + k), z = p.getY(i + k); return [x, shape(x, topAt(z), z)[1] + lift, z]; }), up = (v[1][2] - v[0][2]) * (v[2][0] - v[0][0]) - (v[1][0] - v[0][0]) * (v[2][2] - v[0][2]) > 0; (up ? v : [v[0], v[2], v[1]]).forEach((q, k) => p.setXYZ(i + k, ...q)); }
    const o = new THREE.Mesh(creaseNormals(g, 40), m); body.add(o); return o;
  };
  const mirrored = (P) => P.concat(P.slice().reverse().map(([x, z, y]) => [-x, z, y])); // half an outline, from top middle to bottom middle
  yield; const lampHouse = (kind) => mat(0xffffff, { map: lampPicture(kind), roughness: 0.08, metalness: 0.15, shine: true, def: deepLamp() });
  const honey = (n, m) => { const q = honeycomb(); q.wrapS = q.wrapT = THREE.RepeatWrapping; q.repeat.set(n, m); return mat(0xffffff, { map: q, roughness: 0.5 }); }, shaded = (m, k) => { m.color.setRGB(k, k, k); return m; };
  // on a car of today (`now`) the lamps and openings are set in its skin; Q takes a point measured on a car 4.72 m long
  // and 1.8 m wide with its lamps at 0.74 m to this one
  const Q = (P0) => P0.map(([x, z, y]) => [x * Wd / 1.8, z + (z > 0 ? half - 2.36 : 2.37 - half), y + ly0 - 0.74]), ly0 = P.ly;

  // N takes [x, y] points as seen from the front to the nose itself, for a car 1.8 m wide
  const N = (P0) => P0.map(([x, y]) => { x *= Wd / 1.8; const z = profileZ(P.body, Math.max(y, P.body[0][1] + 0.01), true) + bev; return [x, z + bend(x, z), y]; });
  const low = P.low || 0, Nl = (P0) => N(P0.map(([x, y]) => [x, y - low])); // low: how much lower than on the tall cars the "trio" lamps and grille sit
  const disc = (x, y, r) => { const [[x0, z0]] = N([[x, y]]), slope = (bend(x0 + 0.05, z0) - bend(x0 - 0.05, z0)) / 0.1; return Array.from({ length: 14 }, (_, i) => { const a = i * Math.PI / 7, d = Math.cos(a) * r; return [x0 + d, z0 + slope * d, y + Math.sin(a) * r]; }); };

  // the front: headlights, grille and bumper; the rear: lights, plate and bumper
  const fz = (y) => profileZ(P.body, y, true) + bev, rz = (y) => profileZ(P.body, y, false) - bev, ly = P.ly, topAt = (z) => profileTop(P.body, z) + bev;
  const zf = fz(ly);
  const lamps = [lampM, tailM, amber]; // what a dent can break (the kits add theirs; the third brake light and reversing lights come last)
  // the number plates: a white board in a black frame with its text on it (plateTex()); lean: along a sloping tailgate
  const plateM = def.parked ? null : mat(0xffffff, { map: plateTex(def.plate || (label ? plateText(label) : "") || regNo(def.name)), roughness: 0.4 });
  const plate = (y, z, dir, lean = 0) => {
    if (dir < 0 && def.camper) { y = 0.675; z = camperBack(P.body) - 0.022; } // on the camper top's door (caravan.js)
    for (const [w, h, d, x, m, o] of [[0.54, 0.13, 0.012, 0, black, 0.004], [0.52, 0.11, 0.02, 0, mat(0xf6f6f2, { roughness: 0.4 }), 0.008], ...(plateM ? [] : [[0.045, 0.11, 0.022, dir * 0.235, mat(0x1f4fa3), 0.008]])]) box(w, h, d, m, x, y, z + dir * o).rotation.x = lean;
    if (!plateM) return;
    const g = new THREE.PlaneGeometry(0.516, 0.106).translate(0, 0, 0.0195); if (dir < 0) g.rotateY(Math.PI);
    const f = add(g, plateM, 0, y, z + dir * 0.008 * (lean ? 0 : 1)); f.rotation.x = lean; f.castShadow = false; f.name = "plate";
  };
  yield; // (a piece of the car: carSteps())
  if (kit) yield* (kit === "mid" ? midKit : P.old ? oldKit : carKit)({ plate, lamps, stopM, N, disc, bend, def, P, Wd, R, kit, half, bev, cab, belt, cabW, top, body, shell, shape, add, box, beam, part, mirrored, swell, lacquer, paint, black, chrome, amber, glass, lampM, tailM, lampHouse, fz, rz, topAt, gx, halfAt, doorR, doorE, seatZ: top[0][0] - (open ? 0.42 : 0.5) });
  yield; // (a piece of the car: carSteps())
  if (P.cabin) { const own = kitTools({ P, Wd, R, bev, body, shell, shape, fz, rz }).own; yield* kitCabin({ def, P, cab, belt, shell, shape, topAt, gx, seatZ: top[0][0] - 0.5 }, own, false); }
  yield; // (a piece of the car: carSteps())
  yield; if (P.lamps === "round") for (const k of [-1, 1]) {
    const x = k * Wd * (P.wings ? 0.36 : round ? 0.33 : 0.35), lz = zf + (P.wings ? 0.05 : 0), lr = P.wings ? 0.82 : 1;
    const ring = add(new THREE.TorusGeometry(0.165 * lr, 0.028 * lr, 10, 32), chrome, x, ly, lz - 0.02); ring.position.z += 0.02;
    const l = add(new THREE.CylinderGeometry(0.13 * lr, 0.155 * lr, 0.08, 28), lampM, x, ly, lz); l.rotation.x = Math.PI / 2;
    if (P.wings) { const g = new THREE.SphereGeometry(1, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2); g.rotateX(-Math.PI / 2); g.scale(0.165, 0.16, 0.62); add(g, paint, x, ly, lz); } // the wing behind it
  } else if (P.lamps === "rect") for (const k of [-1, 1]) { box(0.42, 0.28, 0.06, chrome, k * Wd * 0.33, ly, zf - 0.01); box(0.36, 0.22, 0.06, lampM, k * Wd * 0.33, ly, zf + 0.01); box(0.12, 0.22, 0.06, amber, k * Wd * 0.45, ly, zf - 0.02); }
  else if (P.lamps === "wide") for (const k of [-1, 1]) { box(0.5, 0.17, 0.06, lampM, k * Wd * 0.3, ly, zf); box(0.13, 0.17, 0.06, amber, k * Wd * 0.44, ly, zf - 0.03); }
  else if (P.lamps === "c30") {
    // broad headlights, blunt beside the grille and rising to a rounded end round the corner, clear of the wheel arch
    const L = [[0.42, 2.1, 0.66], [0.445, 2.08, 0.755], [0.6, 1.99, 0.826], [0.77, 1.91, 0.872], [0.835, 1.86, 0.868], [0.85, 1.85, 0.82], [0.835, 1.89, 0.745], [0.74, 1.98, 0.69], [0.56, 2.07, 0.656]];
    const K = kitTools({ P, Wd, R, bev, body, shell, shape, fz, rz }), coat = lacquer(def.col);
    yield; if (!P.clad) { // the sporty one: a lip in front, flared sills and a deeper foot to the rear bumper, all in the body colour
      yield; K.strip(K.nose, [[-0.005, 0.345], [0.012, 0.335], [0.022, 0.3], [0.055, 0.268], [0.055, 0.25], [-0.02, 0.245]], coat); yield; K.strip(K.tail, [[-0.005, 0.41], [0.016, 0.4], [0.028, 0.35], [0.03, 0.275], [-0.03, 0.25]], coat);
      yield; for (const k of [-1, 1]) K.strip(K.along(k, K.S0, K.S1, 0.35), [[-0.01, 0.375], [0.01, 0.36], [0.035, 0.29], [0.02, 0.25], [-0.04, 0.24]], coat);
    }
    const o = { both: true, neat: 1 };
    yield; part("lampRim", 0.7, swell(L, 0.01), black, { ...o, lift: 0.006 }); yield; part("lamp", 0.7, L, lampHouse("bright"), { ...o, lift: 0.013 });
    yield; for (const [i, x, y, r] of [[0, 0.585, 0.735, 0.052], [1, 0.71, 0.768, 0.06]]) { // a reflector and a projector, each in a bright ring
      yield; part("ring" + i, 0.7, disc(x, y, r), mat(0xe6eaed, { roughness: 0.12, metalness: 0.7, shine: true }), { ...o, lift: 0.018 }); yield; part("well" + i, 0.7, disc(x, y, r - 0.008), black, { ...o, lift: 0.022 });
      yield; part("beam" + i, 0.7, disc(x, y, r - 0.017), lampM, { ...o, lift: 0.027 });
    }
  }
  else if (P.lamps === "trio") {
    // big lamps whose slanting inner end stands right beside the grille, running back round the corner to a point well
    // before the wheel arch: a dark house with two projectors in bright rings
    const L = Nl([[0.425, 0.662], [0.515, 0.812], [0.64, 0.842]]).concat([[0.77, 2.18, 0.856], [0.845, 2.03, 0.86], [0.86, 1.97, 0.845], [0.86, 2.05, 0.775], [0.82, 2.16, 0.705]].map(([x, z, y]) => (P.low != null ? [x * Wd / 1.8, z + half - 2.37, y - low] : [x, z, y])), Nl([[0.66, 0.655]]));
    yield; part("lampRim", 0.62, swell(L, 0.009), black, { both: true, neat: 1, lift: 0.005, round: 0.08 }); yield; part("lamp", 0.62, L, lampHouse(P.ice === 2 ? "clear" : "smoke"), { both: true, neat: 1, lift: 0.012, round: 0.08 }); // clear on a car whose tail lights are clear too
    yield; for (const [i, x, y, r] of [[0, 0.575, 0.738, 0.054], [1, 0.705, 0.752, 0.046]]) {
      yield; part("ring" + i, 0.62, disc(x, y - low, r), mat(0xdfe4e8, { roughness: 0.15, metalness: 0.7, shine: true }), { both: true, neat: 1, lift: 0.017 }); yield; part("well" + i, 0.62, disc(x, y - low, r - 0.008), black, { both: true, neat: 1, lift: 0.021 });
      yield; part("beam" + i, 0.62, disc(x, y - low, r - 0.017), lampM, { both: true, neat: 1, lift: 0.026 });
    }
    // `washers` in its extras: the headlight washers' caps in the bumper, just under the inner part of each lamp
    if (def.extra.split(" ").includes("washers")) { const W0 = Nl([[0.495, 0.642], [0.565, 0.645], [0.565, 0.617], [0.495, 0.614]]); part("washRim", 0.62, swell(W0, 0.006), black, { both: true, neat: 1, lift: 0.012, round: 0.3 }); part("wash", 0.62, W0, paint, { both: true, neat: 1, lift: 0.016, round: 0.3 }); }
  }
  else if (P.lamps === "sweep") {
    // slim dark lamps that sweep back round the corner, a slanting strip of light at their inner end, two projectors and amber outside
    const o = { both: true, neat: 1 }, end = (P0) => P0.map(([x, z, y]) => [x * Wd / 1.8, z + half - 2.48, y]);
    const L = N([[0.425, 0.69], [0.5, 0.805], [0.63, 0.838]]).concat(end([[0.77, 2.29, 0.855], [0.85, 2.1, 0.868], [0.866, 2.02, 0.862], [0.866, 2.09, 0.8], [0.81, 2.26, 0.735]]), N([[0.62, 0.69]]));
    yield; part("lampRim", 0.62, swell(L, 0.009), black, { ...o, lift: 0.005, round: 0.08 }); yield; part("lamp", 0.62, L, lampHouse("dusk"), { ...o, lift: 0.012, round: 0.08 });
    yield; part("brow", 0.62, N([[0.437, 0.7], [0.507, 0.797], [0.548, 0.806], [0.482, 0.7]]), mat(0xf4f8fb, { emissive: 0xdfeaf5, emissiveIntensity: 0.3, roughness: 0.1, shine: true }), { ...o, lift: 0.02, round: 0.05 });
    yield; part("lampA", 0.9, end([[0.838, 2.14, 0.8], [0.832, 2.13, 0.855], [0.856, 2.055, 0.857], [0.858, 2.1, 0.812]]), amber, { ...o, lift: 0.019, round: 0.1 });
    yield; for (const [i, x, y, r] of [[0, 0.592, 0.752, 0.044], [1, 0.71, 0.77, 0.044]]) { yield; part("ring" + i, 0.62, disc(x, y, r), mat(0xdfe4e8, { roughness: 0.15, metalness: 0.7, shine: true }), { ...o, lift: 0.017 }); yield; part("well" + i, 0.62, disc(x, y, r - 0.007), black, { ...o, lift: 0.021 }); yield; part("beam" + i, 0.62, disc(x, y, r - 0.014), lampM, { ...o, lift: 0.026 }); }
  }
  else if (P.lamps === "slant") {
    // slim lamps, blunt beside the grille and rising to a point far back on the wing, with two projectors; low in the
    // corners an upright strip of light; the foot of the body all round in the body colour
    const o = { both: true, neat: 1 }, end = (P0) => P0.map(([x, z, y]) => [x * Wd / 1.8, z + half - 2.3, y]), K = kitTools({ P, Wd, R, bev, body, shell, shape, fz, rz }), coat = lacquer(def.col);
    const L = N([[0.43, 0.7], [0.45, 0.785], [0.64, 0.83]]).concat(end([[0.78, 2.1, 0.862], [0.85, 1.96, 0.884], [0.866, 1.885, 0.886], [0.868, 1.95, 0.82], [0.82, 2.08, 0.735]]), N([[0.62, 0.685]]));
    yield; part("lampRim", 0.65, swell(L, 0.009), black, { ...o, lift: 0.005, round: 0.08 }); yield; part("lamp", 0.65, L, lampHouse("smoke"), { ...o, lift: 0.012, round: 0.08 });
    yield; for (const [i, x, y, r] of [[0, 0.545, 0.742, 0.042], [1, 0.68, 0.768, 0.047]]) { yield; part("ring" + i, 0.65, disc(x, y, r), mat(0xdfe4e8, { roughness: 0.15, metalness: 0.7, shine: true }), { ...o, lift: 0.017 }); yield; part("well" + i, 0.65, disc(x, y, r - 0.007), black, { ...o, lift: 0.021 }); yield; part("beam" + i, 0.65, disc(x, y, r - 0.014), lampM, { ...o, lift: 0.026 }); }
    yield; part("day0", 0.75, N([[0.715, 0.375], [0.735, 0.555], [0.79, 0.565], [0.775, 0.37]]), black, { ...o, lift: 0.008, round: 0.1 }); yield; part("day", 0.75, N([[0.735, 0.395], [0.752, 0.54], [0.774, 0.543], [0.76, 0.392]]), mat(0xf4f8fb, { emissive: 0xdfeaf5, emissiveIntensity: 0.3, roughness: 0.1, shine: true }), { ...o, lift: 0.016, round: 0.05 });
    yield; K.strip(K.nose, [[-0.012, 0.35], [0.002, 0.31], [0.014, 0.275], [0.012, 0.252], [-0.03, 0.245]], coat); yield; part("foot", Math.PI, mirrored([[0.62, -half, 0.385], [0.7, -half, 0.36], [0.7, -half, 0.3]].map(([x, z, y]) => [x * Wd / 1.8, z, y])), mat(0x25272b, { roughness: 0.62, shine: true }), { neat: 1, round: 0.08, lift: 0.01 });
    yield; for (const k of [-1, 1]) K.strip(K.along(k, K.S0, K.S1, 0.35), [[-0.012, 0.4], [0.008, 0.36], [0.026, 0.3], [0.016, 0.255], [-0.04, 0.245]], coat);
  }
  else if (P.lamps === "broad") {
    // broad clear lamps with a level foot, from beside the grille round the corner to the wing: a round reflector for
    // each beam behind smooth glass, and an amber turn signal at the outer end
    const o = { both: true, neat: 1 }, end = (P0) => P0.map(([x, z, y]) => [x * Wd / 1.8, z + half - 2.42, y]);
    const L = N([[0.435, 0.665], [0.42, 0.79], [0.58, 0.815]]).concat(end([[0.76, 2.24, 0.82], [0.845, 2.1, 0.808], [0.86, 2.05, 0.78], [0.86, 2.08, 0.705], [0.81, 2.2, 0.672]]), N([[0.62, 0.66]]));
    yield; part("lampRim", 0.62, swell(L, 0.009), black, { ...o, lift: 0.005, round: 0.1 }); yield; part("lamp", 0.62, L, lampHouse("glassy"), { ...o, lift: 0.012, round: 0.1 });
    yield; part("lampA", 0.9, end([[0.82, 2.2, 0.69], [0.812, 2.18, 0.802], [0.845, 2.1, 0.797], [0.856, 2.06, 0.775], [0.856, 2.09, 0.715]]), amber, { ...o, lift: 0.019, round: 0.1 });
    yield; for (const [i, x, y, r] of [[0, 0.545, 0.735, 0.056], [1, 0.695, 0.737, 0.056]]) { yield; part("ring" + i, 0.62, disc(x, y, r), mat(0xe6eaed, { roughness: 0.12, metalness: 0.7, shine: true }), { ...o, lift: 0.017 }); yield; part("well" + i, 0.62, disc(x, y, r - 0.007), mat(0x6d757c, { roughness: 0.2, metalness: 0.5, shine: true }), { ...o, lift: 0.021 }); yield; part("beam" + i, 0.62, disc(x, y, r - 0.018), lampM, { ...o, lift: 0.026 }); }
  }
  else if (P.lamps === "popup") {
    // pop-up lights: by day lids flush in the bonnet, a dark seam round each; with the headlights on they stand up,
    // each lamp in a housing of its own. Turn signals at both ends of the nose
    const lz = zf - 0.36, slope = Math.atan2(topAt(lz + 0.12) - topAt(lz - 0.12), 0.24), y = topAt(lz) + 0.018, ups = [];
    if (P.grille === "slot") for (const k of [-1, 1]) {
      // the lid straight behind and round in front; raised it is a wedge with a big round lamp in its front
      const lid = (d) => [[-0.14, 1.34], [0.13, 1.34], [0.14, 1.56], [0.09, 1.66], [0, 1.7], [-0.09, 1.66], [-0.14, 1.56]].map(([x, z]) => [k * Wd * 0.315 + x * (1 + d / 0.14), z + (z > 1.5 ? d : -d)]);
      const x = k * Wd * 0.315, seam = onTop(lid(0.009), black, 0.006), top = onTop(lid(0), paint, 0.01), y1 = topAt(1.62) + 0.075;
      const up = new THREE.BoxGeometry(0.28, 0.2, 0.34, 1, 1, 1), q = up.attributes.position; for (let i = 0; i < q.count; i++) if (q.getZ(i) < 0 && q.getY(i) > 0) q.setY(i, -0.03);
      const can = add(new THREE.CylinderGeometry(0.094, 0.094, 0.03, 28), chrome, x, y1, 1.665), glassL = add(new THREE.CylinderGeometry(0.084, 0.084, 0.03, 28), lampM, x, y1, 1.673); can.rotation.x = glassL.rotation.x = Math.PI / 2;
      ups.push(add(creaseNormals(up.toNonIndexed(), 30), paint, x, y1 + 0.01, 1.495), can, glassL);
      seam.onBeforeRender = top.onBeforeRender = () => { const on = !!T.lamps || headLight.intensity > 0; for (const m of ups) m.visible = on; };
    }
    else for (const k of [-1, 1]) {
      const x = k * Wd * 0.29, at = (a) => shape(a, topAt(lz), lz)[1], roll = Math.atan2(at(x + 0.12) - at(x - 0.12), 0.24), seam = box(0.36, 0.016, 0.24, black, x, y + 0.001, lz), lid = box(0.345, 0.02, 0.225, paint, x, y + 0.004, lz);
      for (const m of [seam, lid]) { m.rotation.x = -slope; m.rotation.z = roll; }
      const h = box(0.35, 0.15, 0.2, paint, x, y + 0.055, lz), lamp = box(0.29, 0.105, 0.02, lampM, x, y + 0.062, lz + 0.102); ups.push(h, box(0.32, 0.13, 0.012, black, x, y + 0.06, lz + 0.098), lamp);
      if (P.grille === "slim") box(0.17, 0.05, 0.05, amber, k * (Wd / 2 - 0.2), 0.555, fz(0.555) - 0.015);
      lid.onBeforeRender = seam.onBeforeRender = () => { const on = !!T.lamps || headLight.intensity > 0; for (const m of ups) m.visible = on; };
    }
    for (const m of ups) m.visible = false; // (your own car is built before the first level: there is no T yet)
  }
  const gw = { split: Wd * 0.46, wide: Wd * 0.42, slats: Wd * 0.28, box: Wd * 0.38, oval: Wd * 0.4, slim: Wd * 0.55, modern: Wd * 0.3, chrome: Wd * 0.48, wing: Wd * 0.26 }[P.grille] || Wd * 0.4;
  const gy = P.grille === "slim" ? 0.555 : P.grille === "oval" ? ly - 0.12 : ly - (P.grille === "modern" ? 0.12 : 0.02);
  const gh = { split: 0.2, slim: 0.05, slats: 0.16, box: 0.3, oval: 0.2, modern: 0.14, chrome: 0.26, wide: 0.2, wing: 0.2 }[P.grille] || 0.2;
  const gz = fz(gy);
  if (P.grille !== "c30" && P.grille !== "slot" && P.grille !== "nose" && P.grille !== "split" && P.grille !== "trio" && P.grille !== "three" && P.grille !== "shield" && P.grille !== "broad" && !kit) box(gw, gh, 0.06, black, 0, gy, gz - 0.01);
  if (P.grille === "box" || P.grille === "chrome" || P.grille === "oval" || P.grille === "wide") {
    box(gw + 0.06, 0.035, 0.07, chrome, 0, gy + gh / 2, gz); box(gw + 0.06, 0.035, 0.07, chrome, 0, gy - gh / 2, gz);
    const bars = P.grille === "chrome" ? 7 : 3;
    for (let i = 0; i < bars; i++) box(P.grille === "chrome" ? 0.025 : gw, P.grille === "chrome" ? gh : 0.02, 0.07, chrome, P.grille === "chrome" ? (i - (bars - 1) / 2) * gw / bars : 0, P.grille === "chrome" ? gy : gy + (i - 1) * gh / 4, gz);
  } else if (P.grille === "slats") for (let i = -1; i <= 1; i++) box(gw, 0.02, 0.07, mat(0x3a3b40), 0, gy + i * 0.05, gz);
  yield; if (P.grille === "c30") {
    // a trapezium grille with a honeycomb mesh in a bright surround, low and wide, the opening under the number plate,
    // and a black corner on each side
    const G = [[0.35, 2.2, 0.79], [0.375, 2.2, 0.765], [0.29, 2.2, 0.6], [0.24, 2.2, 0.575]];
    yield; part("grilleRim", 0, mirrored(G.map(([x, z, y]) => [x + 0.022, z, y + (y > 0.7 ? 0.02 : -0.024)])), chrome, { lift: 0.012, round: 0.12 });
    yield; part("grille", 0, mirrored(G), honey(2.2, 2.6), { lift: 0.018, round: 0.12 });
    yield; part("intake", 0, mirrored([[0.38, 2.2, 0.46], [0.46, 2.2, 0.43], [0.36, 2.2, 0.36]]), honey(2.4, 1), { round: 0.12 });
    const F = [[0.5, 2.0, 0.375], [0.475, 2.05, 0.44], [0.6, 2.0, 0.495], [0.81, 1.85, 0.53], [0.8, 1.85, 0.45], [0.72, 1.95, 0.375]];
    yield; part("corner", 0.7, F, honey(1.2, 1.2), { both: true, round: 0.14 });
  }
  if (P.grille === "split") {
    // two openings side by side, each in a chrome frame with thin bars, the body's nose between them
    const w = gw / 2 - 0.05, tr = (ww, h, x, y) => box(ww, h, 0.06, chrome, x, y, gz + 0.02);
    for (const k of [-1, 1]) {
      const x = k * (w / 2 + 0.05); box(w, gh, 0.05, black, x, gy, gz + 0.005);
      for (const q of [-1, 1]) { tr(w + 0.03, 0.022, x, gy + q * gh / 2); tr(0.022, gh + 0.02, x + q * w / 2, gy); }
      for (let i = -2; i <= 2; i++) tr(w, 0.009, x, gy + i * gh / 6);
    }
  }
  yield; if (P.grille === "slot") {
    // the whole tip of a pointed nose open from corner to corner: black, a grille of level bars in a thin bright frame in
    // the middle, a round lamp on each side of it and a round turn signal at each end; under it a black bumper bar
    const K = kitTools({ P, Wd, R, bev, body, shell, shape, fz, rz }), o = { neat: 1 }, clear = mat(0xf2f4f6, { map: lensTex(), roughness: 0.08, shine: true }), rim = mat(0xdfe4e8, { roughness: 0.15, metalness: 0.7, shine: true });
    yield; part("mouth", 0, mirrored(N([[0.86, 0.645], [0.8, 0.515]])), black, { ...o, lift: 0.008, round: 0.06 });
    yield; part("frame", 0, mirrored(N([[0.33, 0.638], [0.37, 0.522]])), rim, { ...o, lift: 0.014, round: 0.04 }); yield; part("grille", 0, mirrored(N([[0.32, 0.631], [0.358, 0.529]])), mat(0xffffff, { map: lampPicture("louvre"), roughness: 0.4 }), { ...o, lift: 0.02, round: 0.04 });
    yield; for (const [n, x, r, m] of [["drive", 0.49, 0.058, clear], ["turn", 0.735, 0.046, amber]]) { yield; part(n + 0, 0, disc(x, 0.582, r), rim, { ...o, both: true, lift: 0.018 }); yield; part(n, 0, disc(x, 0.582, r - 0.008), m, { ...o, both: true, lift: 0.028 }); }
    yield; K.strip(K.round(1, half - 0.2, 0.5), [[-0.02, 0.515], [0.03, 0.51], [0.05, 0.495], [0.05, 0.455], [0.03, 0.44], [-0.05, 0.435]], rubber);
    yield; const mark = (n, z, y, m) => { const q = (w, h) => [[0.8, z - w, y - h], [0.8, z + w, y - h], [0.8, z + w, y + h], [0.8, z - w, y + h]]; part(n + 0, Math.PI / 2, q(0.075, 0.03), rim, { ...o, both: true, lift: 0.008, round: 0.08 }); part(n, Math.PI / 2, q(0.066, 0.021), m, { ...o, both: true, lift: 0.014, round: 0.08 }); };
    mark("markF", 1.66, 0.575, amber); mark("markR", -1.75, 0.66, tailM); // the small lamps on the wings
    yield; part("crease", Math.PI / 2, [[0.8, 1.55, 0.722], [0.8, -1.86, 0.742], [0.8, -1.86, 0.735], [0.8, 1.55, 0.715]], black, { ...o, both: true, lift: 0.004, round: 0.02 }); // the line where the upper and lower body meet
  } else if (P.grille === "nose") {
    // a tall oval grille standing in the nose in a wide chrome frame, with two low slots with chrome bars beside it
    const z0 = fz(0.6) - 0.01, egg = (r, h, d, m, z) => { // wide at the shoulders, narrower at its foot
      const g = new THREE.CylinderGeometry(1, 1, d, 40, 1), q = g.attributes.position; g.rotateX(Math.PI / 2);
      for (let i = 0; i < q.count; i++) { const y = q.getY(i); q.setXY(i, q.getX(i) * r * (1 + 0.16 * y), y * h); }
      g.computeVertexNormals(); const o = add(creaseNormals(g.toNonIndexed(), 40), m, 0, 0.635, z); o.rotation.x = -0.14; return o;
    };
    egg(0.185, 0.215, 0.2, chrome, z0 - 0.05); egg(0.15, 0.18, 0.03, honey(1.8, 2.4), z0 + 0.044);
    for (let i = 0; i < 2; i++) for (const k of [-1, 1]) { const y = 0.535 + i * 0.055, x = k * 0.29; box(0.2, 0.034, 0.04, black, x, y, fz(y) - 0.012); box(0.21, 0.013, 0.05, chrome, x, y - 0.018, fz(y) - 0.005); }
  } else if (P.grille === "trio") {
    // three openings that fill the nose from lamp to lamp under the bonnet's edge, each in a bright frame: a wide one in
    // the middle, narrower at its foot, with a thin bright wing across it, and one leaning against it on each side
    yield; const fr = def.trim != null ? trimM : mat(0xd0d4d8, { roughness: 0.2, metalness: 0.8, shine: true }), slats = mat(0xffffff, { map: lampPicture("louvre"), roughness: 0.4 });
    const dr = P.drop || 0, Ng = (A) => Nl(A.map(([x, y]) => (y < 0.7 ? [x - dr * 1.4, y - dr] : [x, y]))); // drop: the openings reach that much lower, leaning in along their slant
    const M = [[0.25, 0.8], [0.292, 0.786], [0.216, 0.638], [0.175, 0.626]], O = [[0.35, 0.79], [0.468, 0.795], [0.388, 0.668], [0.287, 0.664]];
    yield; part("mid0", 0, mirrored(Ng([[0.25, 0.815], [0.32, 0.806], [0.234, 0.618], [0.178, 0.604]])), fr, { neat: 1, lift: 0.014, round: 0.1 }); yield; part("mid", 0, mirrored(Ng(M)), slats, { neat: 1, lift: 0.02, round: 0.1 });
    yield; part("wing", 0, mirrored(Nl([[0.06, 0.728], [0.205, 0.717], [0.06, 0.712]])), fr, { neat: 1, lift: 0.027, round: 0.05 });
    yield; part("side0", 0, Ng([[0.336, 0.804], [0.487, 0.809], [0.396, 0.653], [0.266, 0.649]]), fr, { both: true, neat: 1, lift: 0.012, round: 0.07 }); yield; part("side", 0, Ng(O), slats, { both: true, neat: 1, lift: 0.018, round: 0.07 });
    yield; if (P.clad !== 2 && !kit) { // (else the sturdy bumper below has its own) a wide low intake, and a fog lamp in a bright bracket at each corner
      yield; part("intake", 0, mirrored(N([[0.4, 0.45], [0.47, 0.43], [0.4, 0.31], [0.36, 0.3]])), slats, { neat: 1, lift: 0.008, round: 0.1 });
      const F = N([[0.53, 0.345], [0.58, 0.42], [0.8, 0.45], [0.82, 0.4], [0.76, 0.33]]);
      yield; if (P.horns) { // a broad bright bracket, down the inner side of the lamp and out under it
        yield; part("fogB", 0.62, N([[0.5, 0.485], [0.56, 0.325], [0.84, 0.33], [0.84, 0.445], [0.74, 0.478]]), black, { both: true, neat: 1, lift: 0.008, round: 0.06 });
        yield; part("fogF", 0.62, N([[0.505, 0.478], [0.572, 0.33], [0.83, 0.335], [0.84, 0.362], [0.64, 0.372], [0.59, 0.478]]), mat(0xc9cdd1, { roughness: 0.3, metalness: 0.45, shine: true }), { both: true, neat: 1, lift: 0.018, round: 0.05 });
      }
      yield; if (!P.skirt) part("fogF", 0.62, swell(F, 0.014), fr, { both: true, neat: 1, lift: 0.006, round: 0.08 }); yield; if (!P.horns) part("fogB", 0.62, F, black, { both: true, neat: 1, lift: 0.012, round: 0.08 });
      yield; if (P.horns) { yield; part("fog0", 0.62, disc(0.7, 0.415, 0.038), fr, { both: true, neat: 1, lift: 0.014 }); yield; part("fog", 0.62, disc(0.7, 0.415, 0.03), lampHouse("square"), { both: true, neat: 1, lift: 0.02 }); }
      else part("fog0", 0.62, disc(0.68, 0.385, 0.036), fr, { both: true, neat: 1, lift: 0.017 }), part("fog", 0.62, disc(0.68, 0.385, 0.029), lampHouse("square"), { both: true, neat: 1, lift: 0.022 });
    }
  }
  yield; if (P.grille === "shield") {
    // one deep opening like a shield in a bright frame, wide at the bonnet and round at its foot, with a wing across dark
    // slats; low down a wide intake, and a big dark opening in a bright bracket with a fog lamp at each corner
    yield; const fr = mat(0xd3d7db, { roughness: 0.18, metalness: 0.8, shine: true }), slats = mat(0xffffff, { map: lampPicture("louvre"), roughness: 0.4 }), o = { neat: 1, round: 0.16 };
    yield; part("mid0", 0, mirrored(N([[0.3, 0.822], [0.376, 0.808], [0.3, 0.672], [0.17, 0.612]])), fr, { ...o, lift: 0.014 }); yield; part("mid", 0, mirrored(N([[0.29, 0.804], [0.35, 0.794], [0.283, 0.682], [0.165, 0.63]])), slats, { ...o, lift: 0.02 });
    yield; part("wing", 0, mirrored(N([[0.08, 0.744], [0.29, 0.732], [0.08, 0.722]])), fr, { ...o, lift: 0.028, round: 0.05 });
    yield; part("intake", 0, mirrored(N([[0.4, 0.425], [0.455, 0.4], [0.4, 0.325], [0.34, 0.315]])), slats, { ...o, lift: 0.008, round: 0.1 });
    const F = N([[0.51, 0.345], [0.52, 0.385], [0.8, 0.49], [0.845, 0.475], [0.855, 0.37], [0.8, 0.335]]); yield; part("fogF", 0.62, swell(F, 0.016), fr, { ...o, both: true, lift: 0.006, round: 0.1 }); yield; part("fogB", 0.62, F, honey(2.4, 1), { ...o, both: true, lift: 0.013, round: 0.1 });
    yield; part("fog0", 0.62, disc(0.72, 0.395, 0.037), fr, { ...o, both: true, lift: 0.018 }); yield; part("fog", 0.62, disc(0.72, 0.395, 0.03), lampHouse("square"), { ...o, both: true, lift: 0.023 });
  }
  yield; if (P.grille === "broad") {
    // a wide trapezium with a fine mesh in a slim bright frame, and under the plate an opening right across the bumper
    const o = { neat: 1 }, G = N([[0.335, 0.815], [0.37, 0.785], [0.315, 0.61], [0.28, 0.592]]);
    yield; part("mid0", 0, mirrored(N([[0.35, 0.832], [0.392, 0.79], [0.332, 0.594], [0.288, 0.574]])), mat(0xd3d7db, { roughness: 0.18, metalness: 0.8, shine: true }), { ...o, lift: 0.012, round: 0.08 }); yield; part("mid", 0, mirrored(G), shaded(honey(3.4, 2), 0.42), { ...o, lift: 0.02, round: 0.08 });
    yield; part("intake", 0, mirrored(N([[0.5, 0.435], [0.62, 0.425], [0.6, 0.37], [0.5, 0.362]])), shaded(honey(5, 0.8), 0.35), { ...o, lift: 0.008, round: 0.1 });
  }
  yield; if (P.grille === "three") {
    // three low openings between broad lamps, each in a slim bright frame: a wide one with level slats and a bright wing
    // across it, and a small upright one leaning against it on each side. Below: a black strip round the bumper,
    // a wide mesh intake with an oblong fog lamp on each side, and a deep lip
    yield; const fr = mat(0xd6dade, { roughness: 0.18, metalness: 0.75, shine: true }), dark2 = mat(0xffffff, { map: lampPicture("louvre"), roughness: 0.4 }), o = { neat: 1, round: 0.12 };
    yield; part("mid0", 0, mirrored(N([[0.232, 0.806], [0.246, 0.79], [0.2, 0.664], [0.165, 0.648]])), fr, { ...o, lift: 0.014 }); yield; part("mid", 0, mirrored(N([[0.22, 0.793], [0.229, 0.782], [0.186, 0.674], [0.158, 0.662]])), dark2, { ...o, lift: 0.02 });
    yield; part("wing", 0, mirrored(N([[0.07, 0.738], [0.19, 0.728], [0.07, 0.722]])), fr, { ...o, lift: 0.027, round: 0.05 });
    yield; part("side0", 0, N([[0.268, 0.803], [0.39, 0.797], [0.395, 0.672], [0.262, 0.657], [0.232, 0.668]]), fr, { ...o, both: true, lift: 0.012 }); yield; part("side", 0, N([[0.283, 0.79], [0.376, 0.785], [0.381, 0.684], [0.263, 0.671], [0.25, 0.677]]), dark2, { ...o, both: true, lift: 0.018 });
    const K = kitTools({ P, Wd, R, bev, body, shell, shape, fz, rz }), rib = mat(0x25272b, { roughness: 0.62, shine: true });
    yield; K.strip(K.nose, [[0, 0.585], [0.014, 0.58], [0.018, 0.56], [0.014, 0.538], [0, 0.532]], rib); yield; K.strip(K.nose, [[-0.02, 0.335], [0.004, 0.322], [0.016, 0.3], [0.02, 0.265], [0.01, 0.247], [-0.03, 0.24]], lacquer(def.col));
    yield; part("intake", 0, mirrored(N([[0.44, 0.452], [0.47, 0.43], [0.4, 0.35], [0.34, 0.338]])), honey(3, 0.9), { ...o, lift: 0.008 });
    const F = N([[0.55, 0.375], [0.545, 0.448], [0.76, 0.455], [0.77, 0.39]]); yield; part("fogB", 0.62, swell(F, 0.012), black, { ...o, both: true, lift: 0.007 }); yield; part("fog", 0.62, N([[0.6, 0.38], [0.597, 0.444], [0.755, 0.45], [0.762, 0.394]]), lampHouse("square"), { ...o, both: true, lift: 0.014 });
  }
  if (P.grille === "modern") box(Wd * 0.62, 0.16, 0.06, black, 0, 0.42, fz(0.42) - 0.01); // the lower air intake
  if (P.grille === "wing") {
    // a narrow centre grille in a chrome frame with a chrome wing across its top, a wide air intake below it and fog lamps
    const z = gz - 0.015;
    box(gw + 0.06, 0.035, 0.07, trimM, 0, gy + gh / 2 + 0.01, z); box(gw + 0.02, 0.03, 0.07, trimM, 0, gy - gh / 2 - 0.01, z);
    for (const k of [-1, 1]) { box(0.03, gh + 0.03, 0.07, trimM, k * (gw / 2 + 0.02), gy, z); box(Wd * 0.16, 0.03, 0.07, trimM, k * (gw / 2 + Wd * 0.08), gy + gh / 2 - 0.02, z + 0.01); }
    for (let i = -1; i <= 1; i++) box(gw - 0.04, 0.015, 0.07, mat(0x3a3b40), 0, gy + i * 0.055, z + 0.005);
    box(Wd * 0.66, 0.15, 0.06, black, 0, 0.42, fz(0.42) - 0.01);
    for (const k of [-1, 1]) { const f = add(new THREE.CylinderGeometry(0.05, 0.05, 0.04, 20), lampM, k * Wd * 0.38, 0.42, fz(0.42) - 0.02); f.rotation.x = Math.PI / 2; }
  }
  const bump = (z, dir) => {
    if (P.bumper === "chrome") { box(Wd + 0.04, 0.12, 0.12, chrome, 0, 0.44, z + dir * 0.04); for (const k of [-1, 1]) box(0.08, 0.2, 0.08, chrome, k * Wd * 0.22, 0.52, z + dir * 0.06); }
    else if (P.bumper === "big") { box(Wd + 0.06, 0.2, 0.22, mat(0x9a9ea4, { roughness: 0.25, metalness: 0.8, shine: true }), 0, 0.45, z + dir * 0.09); box(Wd + 0.08, 0.06, 0.24, black, 0, 0.45, z + dir * 0.1); }
    else if (P.bumper === "black") box(Wd + 0.03, 0.18, 0.14, rubber, 0, 0.4, z + dir * 0.04);
  };
  yield; // (a piece of the car: carSteps())
  bump(fz(0.44), 1); bump(rz(0.44), -1);
  const plastic = P.clad === 2 ? mat(0x3b3e43, { roughness: 0.7, shine: true }) : black;
  yield; if (P.clad === 2) {
    // sturdy bumpers in dark plastic: in front an intake that opens downwards inside a frame standing
    // out from the bumper, a bright skid strip under it and a round fog lamp in a hollow on each side; at the rear an aluminium skid plate with slots
    const alu = mat(0xc4c8cc, { roughness: 0.35, metalness: 0.25, shine: true }), o = { both: true, round: 0.03, neat: 1, lift: 0.013 };
    yield; part("chin", 0, mirrored(N([[0.36, 0.54], [0.46, 0.49], [0.62, 0.47], [0.62, 0.2]])), plastic, { round: 0.03, neat: 1, lift: 0.013 }); yield; part("heel", Math.PI, mirrored([[0.62, -2.3, 0.5], [0.62, -2.3, 0.2]]), plastic, { round: 0.02, neat: 1, lift: 0.013 });
    yield; part("chinC", 0.85, N([[0.48, 0.2], [0.48, 0.487], [0.62, 0.47]]).concat([[0.88, 1.87, 0.5], [0.88, 1.87, 0.2]]), plastic, o); yield; part("heelC", Math.PI - 0.85, [[0.44, -2.3, 0.5], [0.88, -1.75, 0.5], [0.88, -1.75, 0.2], [0.44, -2.3, 0.2]], plastic, o);
    yield; part("intake", 0, mirrored(N([[0.33, 0.46], [0.52, 0.28]])), honey(3.4, 1.2), { neat: 1, lift: 0.018, round: 0.03 });
    yield; part("surround", 0, mirrored(N([[0.35, 0.56], [0.41, 0.535], [0.62, 0.3], [0.6, 0.2]])), mat(0x54585e, { roughness: 0.7, shine: true }), { neat: 1, lift: 0.045, round: 0.06, hole: mirrored(N([[0.32, 0.455], [0.355, 0.445], [0.505, 0.29], [0.48, 0.28]])) });
    yield; part("skid", 0, mirrored(N([[0.53, 0.285], [0.55, 0.265], [0.5, 0.24]])), alu, { neat: 1, lift: 0.055, round: 0.06 });
    yield; part("hollow", 0.62, N([[0.6, 0.31], [0.565, 0.42], [0.8, 0.43], [0.8, 0.31]]), black, { both: true, neat: 1, lift: 0.02, round: 0.12 });
    yield; part("fog0", 0.62, disc(0.69, 0.368, 0.05), alu, { both: true, neat: 1, lift: 0.028 }); yield; part("fog1", 0.62, disc(0.69, 0.368, 0.041), black, { both: true, neat: 1, lift: 0.032 }); yield; part("fog", 0.62, disc(0.69, 0.368, 0.033), lampHouse("square"), { both: true, neat: 1, lift: 0.037 });
    yield; part("plateR", Math.PI, mirrored([[0.37, -2.3, 0.405], [0.33, -2.3, 0.275]]), alu, { lift: 0.024, round: 0.06 });
    yield; for (const x of [0.07, 0.21]) part("slotR" + x, Math.PI, [[x, -2.3, 0.33], [x + 0.08, -2.3, 0.33], [x + 0.08, -2.3, 0.295], [x, -2.3, 0.295]], black, { both: true, lift: 0.03, round: 0.1 });
  } else if (P.clad) { // the foot of both bumpers in black plastic
    yield; part("chin", 0, mirrored([[0.62, 2.1, 0.32], [0.62, 2.1, 0.225]]), black, { round: 0.02 }); yield; part("heel", Math.PI, mirrored([[0.62, -2.1, 0.385], [0.62, -2.1, 0.225]]), black, { round: 0.02 });
    yield; part("chinC", 0.85, [[0.48, 2.06, 0.32], [0.86, 1.78, 0.4], [0.86, 1.78, 0.225], [0.48, 2.06, 0.225]], black, { both: true, round: 0.02 }); yield; part("heelC", Math.PI - 0.85, [[0.48, -2.06, 0.385], [0.86, -1.76, 0.42], [0.86, -1.76, 0.225], [0.48, -2.06, 0.225]], black, { both: true, round: 0.02 });
  }
  // a thin panel from height y1 to y2 that follows the surface zAt(y), and the rear of the glasshouse
  const slab = (w, m, x, y1, y2, zAt, th = 0.04) => {
    const za = zAt(y1), zb = zAt(y2), o = box(w, Math.hypot(y2 - y1, zb - za), th, m, x, (y1 + y2) / 2, (za + zb) / 2);
    o.rotation.x = Math.atan2(zb - za, y2 - y1); return o;
  };
  const rearCab = (y) => profileZ(cab, y, false) - 0.025, foot = cab[cab.length - 1][1];
  // a glass tailgate (the glasshouse going on below the belt): just inside the glass, below the belt, the dark boot
  // you look into, instead of the paint of the body behind it
  if (foot < belt && !open) {
    let deck = belt; // as high as the body's deck under the glass reaches
    for (let z = cab[cab.length - 3][0]; z >= cab[cab.length - 1][0]; z -= 0.05) deck = Math.max(deck, profileTop(P.body, z) + bev + 0.02);
    slab(cabW - 0.12, mat(0x2a2c30), 0, foot + 0.02, Math.min(deck, cab[cab.length - 2][1] - 0.05), (y) => rearCab(y) + 0.07, 0.03);
  }
  const tz = (y) => rz(y) - 0.02, ty = P.tail === "tall" ? belt - 0.05 : P.tail === "fin" ? topAt(rz(0.7) + 0.15) - 0.25 : ly;
  yield; if (kit) { /* carKit() */ }
  else if (P.tail === "round") for (const k of [-1, 1]) { const l = add(new THREE.CylinderGeometry(0.085, 0.095, 0.06, 24), tailM, k * Wd * 0.38, ty, tz(ty)); l.rotation.x = Math.PI / 2; }
  else if (P.tail === "tall") for (const k of [-1, 1]) box(0.16, 0.5, 0.06, tailM, k * (Wd / 2 - 0.12), ty, tz(ty));
  else if (P.tail === "fin") for (const k of [-1, 1]) box(0.12, 0.34, 0.08, tailM, k * (Wd / 2 - 0.1), ty, tz(ty) + 0.04);
  else if (P.tail === "blocks") for (const k of [-1, 1]) {
    // a big block in each corner: red outside and below, an amber and a clear piece, black between them
    const w = Wd * 0.29, x = k * (Wd * 0.47 - w / 2);
    box(w + 0.03, 0.25, 0.04, black, x, ty, tz(ty) + 0.012); box(w, 0.1, 0.06, tailM, x, ty - 0.06, tz(ty));
    box(w * 0.5, 0.1, 0.06, tailM, x + k * w * 0.24, ty + 0.055, tz(ty)); box(w * 0.24, 0.1, 0.06, amber, x - k * w * 0.14, ty + 0.055, tz(ty)); box(w * 0.2, 0.1, 0.06, mat(0xe8eef2, { roughness: 0.12, shine: true }), x - k * w * 0.38, ty + 0.055, tz(ty));
  }
  else if (P.tail === "flat") { // a tail cut off flat: a black panel right across it, with oblong lamps in chrome frames, clear at the inner end
    const K = kitTools({ P, Wd, R, bev, body, shell, shape, fz, rz }), y = ly0 + 0.205, o = { neat: 1, both: true, round: 0.05 }, q = (x0, x1, h) => [[x0, -half, y - h], [x0, -half, y + h], [x1, -half, y + h], [x1, -half, y - h]];
    yield; part("panel", Math.PI, mirrored([[0.6, -half, y + 0.115], [0.665, -half, y + 0.07], [0.655, -half, y - 0.12]]), black, { neat: 1, lift: 0.008, round: 0.12 });
    yield; part("tail0", Math.PI, q(0.272, 0.635, 0.062), chrome, { ...o, lift: 0.016 }); yield; part("tail", Math.PI, q(0.352, 0.535, 0.05), tailM, { ...o, lift: 0.024 });
    yield; part("tailA", Math.PI, q(0.539, 0.623, 0.05), amber, { ...o, lift: 0.024 }); yield; part("tailW", Math.PI, q(0.283, 0.348, 0.05), mat(0xeef1f3, { roughness: 0.1, shine: true }), { ...o, lift: 0.024 });
    yield; K.strip(K.round(-1, half - 0.26, 0.5), [[-0.02, 0.545], [0.03, 0.54], [0.052, 0.52], [0.052, 0.47], [0.03, 0.45], [-0.02, 0.445]], rubber);
  }
  else if (P.tail === "saloon") {
    // a saloon's lamps: red ones round the corners, their inner end slanting down to the middle, with clear ribbed pieces
    // low in them; a bright bar over the plate between them, and a bumper with a seam, a black strip and a deep foot
    yield; const z0 = 2.42 - half, ribs = lampPicture("ribs"), o = { both: true, neat: 1, round: 0.07 }, at = (P0) => P0.map(([x, z, y]) => [x * Wd / 1.8, z + z0, ly + y]), L = at([[0.36, -2.4, 0.0], [0.44, -2.4, 0.2], [0.78, -2.25, 0.195], [0.885, -1.98, 0.15], [0.885, -1.94, 0.045], [0.8, -2.24, 0.0]]); tailM.map = ribs;
    yield; part("tail0", 2.62, swell(L, 0.01), black, { ...o, lift: 0.008 }); yield; part("tail", 2.62, L, tailM, { ...o, lift: 0.016 });
    const clearR = mat(0xf1dede, { map: ribs, roughness: 0.12, shine: true }); yield; for (const [n, x1, x2] of [["tailW", 0.412, 0.55], ["tailV", 0.565, 0.7]]) part(n, 2.62, at([[x1 - 0.022, -2.4, 0.035], [x1 + 0.008, -2.4, 0.1], [x2 + 0.008, -2.38, 0.1], [x2 - 0.022, -2.38, 0.035]]), clearR, { ...o, lift: 0.023, round: 0.05 });
    yield; part("barR", Math.PI, mirrored([[0.33, -2.4, ly + 0.2], [0.33, -2.4, ly + 0.175]]), chrome, { neat: 1, lift: 0.018, round: 0.03 }); yield; part("lid", Math.PI, mirrored([[0.4, -2.4, ly - 0.055], [0.4, -2.4, ly - 0.061]]), black, { neat: 1, lift: 0.004, round: 0.02 });
    const K = kitTools({ P, Wd, R, bev, body, shell, shape, fz, rz }), rib = mat(0x25272b, { roughness: 0.62, shine: true }), coat = lacquer(def.col);
    yield; K.strip(K.tail, [[0, 0.6], [0.02, 0.595], [0.03, 0.57], [0.03, 0.4], [0.036, 0.36], [0.042, 0.3], [0.03, 0.255], [-0.03, 0.24]], coat); yield; K.strip(K.tail, [[0.028, 0.572], [0.042, 0.568], [0.045, 0.55], [0.042, 0.528], [0.028, 0.522]], rib);
    yield; for (const k of [-1, 1]) { yield; K.strip(K.along(k, K.S0, K.S1, 0.35), [[-0.01, 0.38], [0.008, 0.36], [0.03, 0.3], [0.02, 0.255], [-0.04, 0.245]], coat); yield; K.strip(K.along(k, K.S0 + 0.04, K.S1 - 0.04, 0.55), [[0, 0.57], [0.01, 0.566], [0.012, 0.55], [0.01, 0.536], [0, 0.532]], rib); }
  }
  else if (P.tail === "bar") {
    // a big saloon's tail: lamps round the corners, joined by a bar of light right across the boot lid, clear glass over
    // red; the plate in a hollow under it, and a bumper with a dark foot and a broad square pipe at each end
    const z0 = half - 2.48, at = (P0) => P0.map(([x, z, y]) => [x * Wd / 1.8, z - z0, y]), o = { both: true, neat: 1, round: 0.08 }, coat = lacquer(def.col); yield; tailM.map = lampPicture("ribs"); tailM.color.set(0x9c1418); tailM.emissive.set(0x5a0204);
    const L = at([[0.5, -2.48, 0.875], [0.5, -2.48, 0.985], [0.79, -2.36, 1.0], [0.88, -2.12, 0.99], [0.885, -2.06, 0.94], [0.885, -2.12, 0.8], [0.8, -2.36, 0.765], [0.6, -2.46, 0.785]]);
    yield; part("barB", Math.PI, mirrored(at([[0.53, -2.48, 0.99], [0.53, -2.48, 0.9]])), black, { neat: 1, round: 0.04, lift: 0.006 });
    yield; if (P.hatch) part("barC", Math.PI, mirrored(at([[0.52, -2.48, 0.985], [0.52, -2.48, 0.925]])), chrome, { neat: 1, round: 0.04, lift: 0.014 }); // an estate: a bright bar over the plate instead of the light
    else part("barC", Math.PI, mirrored(at([[0.52, -2.48, 0.981], [0.52, -2.48, 0.948]])), lampHouse("clear"), { neat: 1, round: 0.04, lift: 0.014 }); yield; if (!P.hatch) part("barR", Math.PI, mirrored(at([[0.52, -2.48, 0.942], [0.52, -2.48, 0.91]])), tailM, { neat: 1, round: 0.04, lift: 0.014 });
    yield; part("tail0", 2.62, swell(L, 0.01), black, { ...o, lift: 0.01 }); yield; part("tail", 2.62, L, tailM, { ...o, lift: 0.018 });
    yield; part("tailC", 2.62, at([[0.51, -2.48, 0.945], [0.51, -2.48, 0.98], [0.785, -2.36, 0.992], [0.86, -2.16, 0.984], [0.862, -2.16, 0.95], [0.785, -2.36, 0.957]]), lampHouse("clear"), { ...o, lift: 0.025, round: 0.06 });
    yield; part("tailV", 2.62, at([[0.6, -2.46, 0.8], [0.6, -2.46, 0.845], [0.76, -2.38, 0.845], [0.76, -2.38, 0.787]]), lampHouse("square"), { ...o, lift: 0.025, round: 0.1 });
    yield; part("hollowR", Math.PI, mirrored(at([[0.4, -2.48, 0.885], [0.36, -2.48, 0.71], [0.3, -2.48, 0.69]])), black, { neat: 1, round: 0.08, lift: 0.004 });
    yield; part("lid", Math.PI, mirrored(at([[0.6, -2.48, 0.655], [0.6, -2.48, 0.647]])), black, { neat: 1, round: 0.04, lift: 0.004 }); yield; part("lidS", 2.8, at([[0.594, -2.46, 0.652], [0.602, -2.46, 0.652], [0.602, -2.46, 0.79], [0.594, -2.46, 0.79]]), black, { ...o, lift: 0.004, round: 0.03 });
    yield; part("reflector", 2.8, at([[0.62, -2.46, 0.52], [0.62, -2.46, 0.55], [0.8, -2.36, 0.56], [0.8, -2.36, 0.53]]), tailM, { ...o, lift: 0.012 });
    yield; part("foot", Math.PI, mirrored(at([[0.72, -2.48, 0.41], [0.78, -2.48, 0.38], [0.78, -2.48, 0.31]])), mat(0x25272b, { roughness: 0.62, shine: true }), { neat: 1, round: 0.08, lift: 0.01 });
    const alu = mat(0xc9cdd1, { roughness: 0.22, metalness: 0.6, shine: true }), zp = rz(0.35); for (const k of [-1, 1]) { box(0.24, 0.085, 0.2, alu, k * 0.55, 0.35, zp + 0.065); box(0.2, 0.052, 0.02, black, k * 0.55, 0.35, zp - 0.036); }
    const K = kitTools({ P, Wd, R, bev, body, shell, shape, fz, rz }); // a lip under the nose and slim sills in the body colour, a bright strip along the foot of the doors
    yield; K.strip(K.nose, [[-0.012, 0.35], [0.002, 0.31], [0.014, 0.275], [0.012, 0.252], [-0.03, 0.245]], coat);
    yield; for (const k of [-1, 1]) { yield; K.strip(K.along(k, K.S0, K.S1, 0.35), [[-0.012, 0.4], [0.008, 0.36], [0.026, 0.3], [0.016, 0.255], [-0.04, 0.245]], coat); yield; K.strip(K.along(k, K.S0 + 0.08, K.S1 - 0.08, 0.44), [[0, 0.452], [0.009, 0.449], [0.009, 0.434], [0, 0.431]], chrome); }
  }
  else if (P.tail === "climb") {
    // a saloon's tall lamps round the corners: they climb to the shoulder and reach in over the boot lid
    const at = (P0) => P0.map(([x, z, y]) => [x * Wd / 1.8, z - half + 2.3, y]), o = { both: true, neat: 1, round: 0.1 }; yield; tailM.map = lampPicture("ribs"); tailM.color.set(0x9c1418); tailM.emissive.set(0x5a0204);
    const L = at([[0.47, -2.3, 0.89], [0.45, -2.3, 1.0], [0.7, -2.24, 1.035], [0.86, -2.0, 1.03], [0.885, -1.86, 0.985], [0.885, -2.0, 0.76], [0.8, -2.2, 0.69], [0.665, -2.28, 0.7], [0.655, -2.28, 0.87]]);
    yield; part("tail0", 2.62, swell(L, 0.01), black, { ...o, lift: 0.01 }); yield; part("tail", 2.62, L, tailM, { ...o, lift: 0.018 });
    yield; part("tailV", 2.62, at([[0.5, -2.3, 0.91], [0.49, -2.3, 0.955], [0.66, -2.26, 0.97], [0.67, -2.26, 0.905]]), lampHouse("square"), { ...o, lift: 0.025 }); yield; part("tailA", 2.62, at([[0.69, -2.26, 0.79], [0.69, -2.26, 0.85], [0.82, -2.14, 0.86], [0.82, -2.14, 0.8]]), lampHouse("clear"), { ...o, lift: 0.025 });
    yield; part("hollowR", Math.PI, mirrored(at([[0.42, -2.3, 0.865], [0.38, -2.3, 0.69], [0.32, -2.3, 0.67]])), black, { neat: 1, round: 0.08, lift: 0.004 });
    yield; part("lid", Math.PI, mirrored(at([[0.63, -2.3, 0.615], [0.63, -2.3, 0.607]])), black, { neat: 1, round: 0.04, lift: 0.004 }); yield; part("lidS", 2.8, at([[0.622, -2.28, 0.61], [0.63, -2.28, 0.61], [0.645, -2.28, 0.87], [0.637, -2.28, 0.87]]), black, { ...o, lift: 0.004, round: 0.03 });
    yield; part("reflector", 2.8, at([[0.62, -2.28, 0.45], [0.62, -2.28, 0.48], [0.78, -2.2, 0.49], [0.78, -2.2, 0.46]]), tailM, { ...o, lift: 0.012 });
  }
  else if (P.tail === "band") { box(Wd * 0.92, 0.18, 0.06, tailM, 0, ty, tz(ty)); box(Wd * 0.3, 0.2, 0.065, black, 0, ty, tz(ty) - 0.005); }
  else if (P.tail === "c30") {
    // the glass tailgate: the see-through glasshouse goes on down the tail (the shape's last cab point lies low), black
    // along its edge; tall lights climb beside it to the roof and flow out over the shoulders at their foot, with a
    // clear lamp in it; the glass ends in a deep round foot, on the green car in a dark grey band, and red reflectors low in the bumper
    const L = [[0.535, -1.56, 1.375], [0.6, -1.56, 1.37], [0.68, -1.72, 1.2], [0.735, -1.8, 1.07], [0.845, -1.72, 1.0], [0.9, -1.62, 0.955], [0.885, -1.75, 0.83], [0.74, -2.0, 0.775], [0.5, -2.12, 0.765], [0.565, -2.05, 0.9], [0.59, -1.9, 1.05], [0.565, -1.7, 1.24]];
    const o = { both: true, over: 0.05, neat: 1, round: 0.12 }, gloss = mat(0x0b0c0e, { roughness: 0.1, shine: true }), up = P.clad ? 0.04 : 0; yield; tailM.map = lampPicture("ribs");
    // the hollow round the number plate: in the shade at the top, its lower edge catching the light
    const shade = (k) => mat(new THREE.Color(def.col).multiplyScalar(k).getHex(), { roughness: 0.5, shine: true });
    yield; part("hollow0", Math.PI, mirrored([[0.5, -2.1, 0.698], [0.44, -2.1, 0.545], [0.38, -2.1, 0.53]]), lacquer(def.col), { neat: 1, round: 0.12, lift: 0.01 }); yield; part("hollow", Math.PI, mirrored([[0.488, -2.1, 0.692], [0.425, -2.1, 0.558], [0.37, -2.1, 0.545]]), shade(0.72), { neat: 1, round: 0.12, lift: 0.016 });
    yield; part("band", Math.PI, mirrored([[0.5, -2.1, 0.87], [0.56, -2.1, 0.83], [0.49, -2.1, 0.74], [0.36, -2.1, 0.7]]), P.clad ? mat(0x4b4f56, { roughness: 0.6, shine: true }) : lacquer(def.col), { over: 0.05, neat: 1, round: 0.14, lift: 0.004 });
    yield; part("glassFoot", Math.PI, mirrored([[0.52, -2.05, 0.98], [0.5, -2.05, 0.82 + up], [0.32, -2.05, 0.785 + up]]), gloss, { over: 0.05, neat: 1, lift: 0.006, round: 0.12 });
    yield; part("glassEdge", Math.PI, mirrored([[0.545, -1.6, 1.385], [0.605, -1.8, 1.2], [0.615, -1.95, 1.05], [0.61, -2.05, 0.93], [0.5, -2.05, 0.8 + up], [0.32, -2.05, 0.765 + up]]), gloss, { over: 0.05, neat: 1, lift: 0.01, round: 0.12, hole: mirrored([[0.47, -1.6, 1.335], [0.515, -1.8, 1.18], [0.51, -1.95, 1.05], [0.42, -2.05, 1.0], [0.28, -2.05, 0.985]]) });
    yield; part("tail0", 2.62, swell(L, 0.009), black, { ...o, lift: 0.013 }); yield; part("tail", 2.62, L, tailM, { ...o, lift: 0.024 });
    yield; part("bulb", 2.62, [[0.585, -2.06, 0.788], [0.61, -2.02, 0.855], [0.68, -1.98, 0.895], [0.76, -1.92, 0.885], [0.8, -1.9, 0.835], [0.79, -1.92, 0.8]], lampHouse("square"), { ...o, lift: 0.031, round: 0.16 });
    { const y = 0.95, z = profileZ(cab, y, false) - 0.045; beam(plastic, 0.02, y, z, 0.38, y + 0.035, z + 0.035, 0.016); box(0.08, 0.045, 0.035, plastic, 0.02, y, z); } // the rear wiper
    yield; part("reflector", 2.8, [[0.44, -2.1, 0.44], [0.44, -2.1, 0.485], [0.74, -2.05, 0.5], [0.72, -2.05, 0.45]], tailM, { both: true, neat: 1, round: 0.12 });
    yield; if (!P.clad) part("vent", Math.PI, [[0.24, -2.1, 0.375], [0.62, -2.1, 0.375], [0.58, -2.1, 0.325], [0.28, -2.1, 0.325]], honey(1.4, 0.4), { both: true, neat: 1, round: 0.1, lift: 0.006 }); // mesh over the exhausts
  }
  else if (P.tail === "pillar") {
    // an estate's lights: from the bumper up the rear pillars to the roof (ice: the top part clear, as on newer cars)
    yield; if (now) {
      const L = [[0.6, -2.0, 1.375], [0.655, -2.0, 1.365], [0.775, -2.15, 1.12], [0.87, -2.1, 1.0], [0.88, -2.1, 0.73], [0.8, -2.2, 0.705], [0.62, -2.3, 0.7], [0.635, -2.28, 0.98], [0.655, -2.2, 1.13]];
      yield; if (P.ice === 2) { // all clear glass, slim up the pillar in a thin bright edge: a tall ribbed part up the pillar, a block that burns red at night, and a red foot with the reversing lamp
        yield; const o = { both: true, neat: 1, over: 0.04, round: 0.1 }, N2 = (A) => A.map(([x, z, y]) => [x > 0.6 ? 0.6 + (x - 0.6) * 0.8 : x, z, y]), lit = part("tailLit", 2.6, [[0.64, -2.28, 0.81], [0.642, -2.28, 0.93], [0.79, -2.1, 0.935], [0.794, -2.1, 0.815]], tailM, { ...o, lift: 0.024 });
        yield; part("tail0", 2.6, swell(N2(L), 0.006), mat(0x8c9298, { roughness: 0.25, metalness: 0.6, shine: true }), { ...o, lift: 0.008, round: 0.12 });
        yield; part("tailTop", 2.6, [[0.608, -2.0, 1.362], [0.638, -2.0, 1.352], [0.722, -2.15, 1.12], [0.782, -2.1, 1.02], [0.79, -2.1, 0.95], [0.642, -2.28, 0.945], [0.644, -2.28, 1.0], [0.658, -2.2, 1.13]], lampHouse("clear"), { ...o, lift: 0.018 });
        yield; const day = part("tailLow", 2.6, [[0.64, -2.28, 0.81], [0.642, -2.28, 0.93], [0.79, -2.1, 0.935], [0.794, -2.1, 0.815]], lampHouse("square"), { ...o, lift: 0.018 });
        for (const m of day) m.onBeforeRender = () => { const on = !!T.lamps || headLight.intensity > 0 || tailM.userData.brake > 0.1; for (const q of lit) q.visible = on; };
        for (const q of lit) q.visible = false;
        yield; part("tailRed", 2.6, [[0.636, -2.28, 0.722], [0.638, -2.28, 0.795], [0.74, -2.2, 0.8], [0.74, -2.2, 0.73]], tailM, { ...o, lift: 0.018 }); yield; part("tailRev", 2.6, [[0.748, -2.2, 0.732], [0.748, -2.2, 0.8], [0.794, -2.1, 0.8], [0.794, -2.1, 0.745]], lampHouse("square"), { ...o, lift: 0.018 });
        // the black foot of the glass with its wiper, the lines of the tailgate and a black strip along the top of the bumper
        yield; part("glassEdge", Math.PI, mirrored([[0.57, -2.0, 1.4], [0.59, -2.1, 1.3], [0.63, -2.2, 1.1], [0.62, -2.28, 1.0]]), black, { lift: 0.009, round: 0.08, over: 0.05, neat: 1, hole: mirrored([[0.5, -2.0, 1.37], [0.52, -2.1, 1.3], [0.555, -2.2, 1.17], [0.545, -2.25, 1.15]]) });
        yield; part("wiper", Math.PI, [[-0.03, -2.25, 1.055], [-0.03, -2.25, 1.095], [0.03, -2.25, 1.1], [0.42, -2.2, 1.142], [0.42, -2.2, 1.128], [0.04, -2.25, 1.07]], mat(0x43464b, { roughness: 0.6 }), { neat: 1, over: 0.05, round: 0.08, lift: 0.024 });
        yield; part("gate", Math.PI, [[0.626, -2.3, 0.72], [0.618, -2.3, 0.72], [0.562, -2.3, 0.575], [0.57, -2.3, 0.575]], black, { both: true, neat: 1, round: 0.05, lift: 0.004 });
        yield; part("sillR", Math.PI, mirrored([[0.57, -2.3, 0.578], [0.55, -2.3, 0.535]]), rubber, { neat: 1, round: 0.12, lift: 0.01 });
        yield; part("valance", Math.PI, mirrored([[0.46, -2.3, 0.408], [0.46, -2.3, 0.4]]), black, { neat: 1, round: 0.05, lift: 0.004 });
        yield; part("wrap", Math.PI / 2, [[0.9, -2.08, 0.712], [0.9, -1.72, 0.675], [0.9, -1.72, 0.667], [0.9, -2.08, 0.704]], black, { both: true, neat: 1, round: 0.05, lift: 0.004 }); // where the bumper meets the wing
      } else if (P.ice === 3) { // red from top to foot: slim beside the glass, a step out at the shoulder and a broad foot round the corner, with a clear block in it
        const o = { both: true, neat: 1, over: 0.04, round: 0.1 }, F = [[0.61, -2.0, 1.33], [0.648, -2.0, 1.325], [0.765, -2.1, 1.12], [0.862, -2.05, 1.02], [0.884, -2.0, 0.93], [0.884, -2.05, 0.76], [0.8, -2.2, 0.7], [0.62, -2.28, 0.71], [0.56, -2.28, 0.8], [0.575, -2.28, 0.885], [0.685, -2.24, 0.93], [0.706, -2.2, 1.04]]; yield; tailM.map = lampPicture("ribs"); tailM.color.set(0x9c1418); tailM.emissive.set(0x5a0204);
        yield; part("tail0", 2.6, swell(F, 0.012), black, { ...o, lift: 0.008 }); yield; part("tail", 2.6, F, tailM, { ...o, lift: 0.018 });
        yield; part("tailC", 2.6, [[0.61, -2.28, 0.77], [0.612, -2.28, 0.835], [0.8, -2.15, 0.85], [0.8, -2.15, 0.775]], lampHouse("square"), { ...o, lift: 0.025 });
        yield; part("glassEdge", Math.PI, mirrored([[0.57, -2.0, 1.4], [0.59, -2.1, 1.3], [0.64, -2.2, 1.1], [0.63, -2.28, 1.0]]), black, { lift: 0.007, round: 0.08, over: 0.05, neat: 1, hole: mirrored([[0.5, -2.0, 1.37], [0.52, -2.1, 1.3], [0.555, -2.2, 1.15], [0.545, -2.25, 1.12]]) });
        yield; part("hollowR", Math.PI, mirrored([[0.42, -2.3, 0.89], [0.38, -2.3, 0.71], [0.32, -2.3, 0.69]]), black, { neat: 1, round: 0.08, lift: 0.004 });
        yield; part("lid", Math.PI, mirrored([[0.6, -2.3, 0.6], [0.6, -2.3, 0.592]]), black, { neat: 1, round: 0.04, lift: 0.004 });
      } else {
      yield; part("tail0", 2.6, swell(L, 0.014), black, { both: true, neat: 1, over: 0.04, lift: 0.008, round: 0.12 }); yield; part("tail", 2.6, L, P.ice ? lampHouse("ice") : tailM, { both: true, neat: 1, over: 0.04, lift: 0.016, round: 0.12 });
      yield; part("tailRed", 2.6, [[0.65, -2.28, 0.75], [0.655, -2.28, 0.865], [0.855, -2.1, 0.87], [0.86, -2.1, 0.76]], tailM, { both: true, neat: 1, over: 0.04, lift: 0.022, round: 0.12 });
      yield; part("glassEdge", Math.PI, mirrored([[0.57, -2.0, 1.4], [0.59, -2.1, 1.3], [0.63, -2.2, 1.1], [0.62, -2.28, 1.0]]), black, { lift: 0.009, round: 0.1, over: 0.05, neat: 1, hole: mirrored([[0.5, -2.0, 1.37], [0.52, -2.1, 1.3], [0.555, -2.2, 1.17], [0.545, -2.25, 1.15]]) });
      yield; part("sillR", Math.PI, mirrored([[0.6, -2.3, 0.545], [0.6, -2.3, 0.525]]), black, { round: 0.05 });
      }
      yield; part("reflector", 2.8, [[0.5, -2.3, 0.415], [0.5, -2.3, 0.45], [0.74, -2.2, 0.465], [0.73, -2.2, 0.43]], tailM, { both: true, round: 0.12, lift: P.clad === 2 ? 0.024 : 0.012 });
    } else {
    const top = cab[cab.length - 2][1] - 0.06, clear = mat(0xe8eef2, { roughness: 0.2, emissive: 0x444444 });
    for (const k of [-1, 1]) {
      slab(0.18, tailM, k * (halfAt(belt) - 0.11), belt - 0.36, foot - 0.02, tz, 0.05);
      slab(0.12, P.ice ? clear : tailM, k * (gx(foot + 0.1) - 0.07), foot + 0.01, top, (y) => rearCab(y) - 0.01, 0.05);
    }
    }
  }
  else for (const k of [-1, 1]) box(0.46, 0.16, 0.06, tailM, k * Wd * 0.3, ty, tz(ty));
  for (const [z, dir] of [[fz(now ? 0.51 : 0.56) + (P.bumper === "black" && P.lamps === "popup" ? 0.09 : P.grille === "slot" ? 0.03 : 0), 1], [rz(P.tail === "saloon" ? ly + 0.085 : 0.62), -1]]) {
    if (kit) break; // its plates sit in its bumpers
    const py = dir < 0 && P.tail === "bar" ? 0.79 : dir < 0 && P.tail === "climb" ? 0.77 : dir < 0 && P.ice === 3 ? 0.8 : dir < 0 && P.ice === 2 ? (P.horns ? 0.838 : 0.83) : dir > 0 ? (now ? 0.51 : P.grille === "slot" ? 0.475 : P.lamps === "popup" ? 0.42 : P.grille === "nose" ? 0.33 : 0.56) : P.tail === "saloon" ? ly + 0.085 : 0.62;
    if (now && dir < 0 && P.tail !== "saloon") { // flat on the slope of the tailgate, clear of it
      const a = rz(py - 0.065), b = rz(py + 0.065), lean = Math.atan2(b - a, 0.13); plate(py, Math.min((a + b) / 2, rz(py)) - 0.012, -1, lean);
      continue;
    }
    plate(py, z + dir * 0.03, dir);
  }
  const ownBar = def.extra.split(" ").includes("tow");
  if (ownBar || def.tow) { // a tow bar: its own, or the one that every car gets with a caravan (js/caravan.js), its ball right in the coupling
    const z = rz(Math.max(0.3, Math.min(...P.body.map((q) => q[1])) + 0.01)), b = def.tow ? -def.len / 2 - BALL_OUT : z - 0.1, up = def.tow ? BALL_Y : 0.405, dk = mat(0x3a3b3f, { roughness: 0.5, metalness: 0.5 });
    beam(dk, 0, 0.235, Math.max(z, b) + 0.12, 0, 0.225, b + 0.05, 0.045); beam(dk, 0, 0.225, b + 0.05, 0, 0.3, b, 0.04); beam(dk, 0, 0.3, b, 0, up - 0.035, b, 0.035);
    add(new THREE.SphereGeometry(0.032, 16, 12), dk, 0, up, b);
  }
  if (ownBar) { // (its exhaust ends out of sight under the bumper)
  } else if (P.tail === "saloon") for (const k of [-1, 1]) for (const d of [-0.042, 0.042]) { // two round pipes side by side at each end
    const z = rz(0.36), ex = add(new THREE.CylinderGeometry(0.038, 0.038, 0.22, 18), chrome, k * Wd * 0.32 + d, 0.232, z + 0.03), h = add(new THREE.CircleGeometry(0.031, 18), black, 0, 0, 0); ex.rotation.x = Math.PI / 2; h.position.copy(ex.position).z -= 0.112; h.rotation.y = Math.PI;
  } else if (!kit && !P.horns && P.tail !== "bar") for (const k of def.extra.split(" ").includes("twin") ? [-1, 1] : [1]) { const ex = add(new THREE.CylinderGeometry(0.045, 0.045, 0.3, 18), chrome, k * Wd * 0.25, P.tail === "c30" ? 0.29 : 0.27, (P.tail === "c30" && !P.clad ? rz(0.5) : rz(0.32)) + (P.tail === "c30" ? 0.075 : now ? 0.13 : 0.06)); if (now) { const h = add(new THREE.CircleGeometry(0.036, 18), black, 0, 0, 0); h.position.copy(ex.position).z -= 0.152; h.rotation.y = Math.PI; } ex.rotation.x = Math.PI / 2; }
  yield; if (P.horns) {
    // the sporty estate's tail: a grey metal bar across the tailgate from lamp to lamp, the plate in a hollow under it, a
    // dark grey foot with a mesh in the bumper and a square pipe at each end of it
    const metal = mat(0x7f8488, { roughness: 0.34, metalness: 0.5, shine: true }), grey = mat(0x3d4044, { roughness: 0.6, shine: true }), alu = mat(0xc9cdd1, { roughness: 0.22, metalness: 0.6, shine: true }), o = { neat: 1, round: 0.08 };
    yield; part("bar", Math.PI, mirrored([[0.61, -2.3, 1.0], [0.61, -2.3, 0.925]]), metal, { ...o, lift: 0.012, round: 0.05 });
    yield; part("hollowR", Math.PI, mirrored([[0.36, -2.3, 0.918], [0.31, -2.3, 0.765], [0.24, -2.3, 0.745]]), black, { ...o, lift: 0.006 });
    yield; part("foot0", Math.PI, mirrored([[0.5, -2.3, 0.4], [0.62, -2.3, 0.385], [0.62, -2.3, 0.31]]), grey, { ...o, lift: 0.016 }); yield; part("foot", Math.PI, mirrored([[0.36, -2.3, 0.375], [0.33, -2.3, 0.325]]), honey(2.4, 0.5), { ...o, lift: 0.022 });
    for (const k of [-1, 1]) { const z = rz(0.33) - 0.005; for (const [w, h, d, m, dz] of [[0.18, 0.085, 0.2, alu, 0.07], [0.145, 0.055, 0.02, black, -0.024]]) box(w, h, d, m, k * 0.545, 0.312, z + dz); }
  }
  yield; if (P.skirt) { // a lip under the nose and flared sills in the body colour, a lamp on each front wing and the round fuel flap
    const K = kitTools({ P, Wd, R, bev, body, shell, shape, fz, rz }), coat = lacquer(def.col);
    yield; K.strip(K.round(1, K.F, 0.32), [[-0.012, 0.35], [0.002, 0.31], [0.014, 0.275], [0.012, 0.252], [-0.03, 0.245]], coat);
    yield; for (const k of [-1, 1]) K.strip(K.along(k, K.S0, K.S1, 0.35), [[-0.012, 0.4], [0.008, 0.36], [0.026, 0.3], [0.016, 0.255], [-0.04, 0.245]], coat);
    const o = { neat: 1, round: 0.05 }, ring = (r) => Array.from({ length: 16 }, (_, i) => [-0.9, -1.42 + Math.cos(i * Math.PI / 8) * r, 0.845 + Math.sin(i * Math.PI / 8) * r]);
    yield; part("wrapF", Math.PI / 2, [[0.9, 2.16, 0.71], [0.9, 1.85, 0.69], [0.9, 1.85, 0.682], [0.9, 2.16, 0.702]], black, { ...o, both: true, lift: 0.004 });
    yield; part("repeat", Math.PI / 2, [[0.9, 0.98, 0.75], [0.9, 0.915, 0.75], [0.9, 0.915, 0.72], [0.9, 0.98, 0.72]], lampHouse("square"), { ...o, both: true, lift: 0.008, round: 0.3 });
    yield; part("flapR", -Math.PI / 2, ring(0.083), black, { ...o, lift: 0.003 }); yield; part("flap", -Math.PI / 2, ring(0.077), coat, { ...o, lift: 0.006 });
  }
  // stripe along the side, mirrors, the driver and co-driver
  const doorZ = (P.wf + P.wr) / 2 + 0.05;
  for (const k of [-1, 1]) {
    if (def.stripe != null && !P.old) box(0.03, 0.07, P.wf - P.wr - 1.1, mat(def.stripe), k * (halfAt(0.5) + 0.01), 0.5, (P.wf + P.wr) / 2);
    // side: "rub" a black strip along the doors, "sweep" a chrome line that runs back along the side and swings up into
    // the tail fin; sill: black below the doors
    if (P.side === "lines") { // two thin black stripes low along the side, and a black sill under them
      const a = P.wr + R + 0.12, b = P.wf - R - 0.12; for (const [y, h] of [[0.452, 0.045], [0.405, 0.016], [0.315, 0.09]]) box(0.016, h, b - a, black, k * (halfAt(y) + 0.004), y, (a + b) / 2);
      const v = add(new THREE.CylinderGeometry(0.05, 0.05, 0.03, 24), black, k * (gx(belt + 0.13) + 0.005), belt + 0.13, P.win[P.win.length - 3][0] - 0.12), c = add(new THREE.TorusGeometry(0.052, 0.01, 8, 24), chrome, v.position.x + k * 0.012, v.position.y, v.position.z); v.rotation.z = Math.PI / 2; c.rotation.y = Math.PI / 2; // the round vent behind the window
    }
    if (P.side === "rub") for (const [a, b] of [[P.wf + R + 0.1, half - 0.16], [P.wr + R + 0.1, P.wf - R - 0.1], [-half + 0.16, P.wr - R - 0.1]]) if (b - a > 0.1) box(0.035, 0.07, b - a, black, k * (halfAt(0.52) * (Math.abs(a + b) / 2 > half * 0.7 ? 0.965 : 1) + 0.008), 0.52, (a + b) / 2);
    if (P.side === "sweep" && !kit) {
      const L = [[P.wf - 0.3, 0.71], [0.5, 0.7], [-0.25, 0.7], [-0.62, 0.72], [-0.9, 0.79], [-1.15, 0.88], [-1.45, 0.94], [-half + 0.12, 0.95]];
      for (let i = 0; i < L.length - 1; i++) { const at = ([z, y]) => k * (halfAt(y) * (1 - 0.045 * smooth((Math.abs(z) / half - 0.6) / 0.4) ** 2) + 0.004); beam(chrome, at(L[i]), L[i][1], L[i][0], at(L[i + 1]), L[i + 1][1], L[i + 1][0], 0.026); }
    }
    if (P.sill) box(0.04, 0.13, P.wf - P.wr - 2 * (R + 0.1), black, k * (halfAt(0.36) + 0.004), 0.36, (P.wf + P.wr) / 2);
    if (P.clad) { // black plastic round the wheel arches and along the sills
      for (const wz of [P.wf, P.wr]) { const ar = R + archRoom(P) + 0.005, t = add(new THREE.TorusGeometry(ar, P.clad === 2 ? 0.05 : 0.04, 8, 32, Math.PI * 1.06), plastic, k * (Wd / 2 - 0.035), R, wz); t.rotation.set(0, Math.PI / 2, 0); t.rotateZ(-Math.PI * 0.03); t.scale.y = Math.min(1, (R + ARCH_UP + 0.005) / ar, (profileTop(P.body, wz) - R - 0.06) / ar); } // round the arch: long, but low over the tyre
      if (P.clad === 2) for (const wz of [P.wf, P.wr]) for (const q of [-1, 1]) box(0.07, 0.24, 0.1, plastic, k * (Wd / 2 - 0.035), 0.31, wz + q * (R + 0.1)); // the feet of the arches
      const sl = P.wf - P.wr - 2 * (R + 0.12); box(0.06, P.clad === 2 ? 0.17 : 0.12, sl, plastic, k * (Wd / 2 - 0.01), P.clad === 2 ? 0.33 : 0.36, (P.wf + P.wr) / 2);
      if (P.clad === 2) box(0.035, 0.028, sl - 0.04, chrome, k * (Wd / 2 + 0.002), 0.432, (P.wf + P.wr) / 2); // a bright strip on top of it
    }
    if (kit) { /* carKit() */ }
    else if (now || P.grille === "slot") { // door handles in the body colour (or black: `knobs`) in a dark recess, and shaped mirrors on a black foot, with a small clear lamp
      for (const z of four ? [doorR, doorE + 0.12] : [doorR]) { box(0.012, 0.05, 0.13, black, k * (halfAt(belt - 0.13) + 0.003), belt - 0.13, z + 0.15); box(0.03, 0.026, 0.17, P.knobs ? black : roofM, k * (halfAt(belt - 0.13) + 0.018), belt - 0.127, z + 0.15); }
      const mz = cab[0][0] - 0.34, mx = halfAt(belt) + 0.1, cap = add(new THREE.SphereGeometry(1, 20, 14), def.mirror != null ? mat(def.mirror, { roughness: 0.2, shine: true }) : def.trim != null ? trimM : roofM, k * mx, belt + 0.12, mz); cap.scale.set(0.125, 0.075, 0.085); cap.rotation.y = k * -0.15;
      box(0.16, 0.035, 0.07, black, k * (mx - 0.06), belt + 0.045, mz); box(0.19, 0.115, 0.012, black, k * mx, belt + 0.12, mz - 0.062); box(0.09, 0.024, 0.03, mat(0xe8edf0, { roughness: 0.1, shine: true }), k * (mx + 0.03), belt + 0.075, mz + 0.055);
    } else {
      box(0.03, 0.028, 0.15, def.trim != null ? trimM : chrome, k * (halfAt(belt - 0.13) + 0.012), belt - 0.13, doorR + 0.16); // the door handle
      box(0.16, 0.1, 0.09, def.trim != null ? trimM : roofM, k * (halfAt(belt) + 0.08), belt + 0.1, cab[0][0] - 0.25);
    }
  }
  // the wipers, at rest along the foot of the windscreen
  if (!kit) { const [z1, y1] = cab[0], [z2, y2] = cab[1], n = 0.06 / Math.hypot(z1 - z2, y2 - y1); for (const x of [-0.42, 0.18]) beam(black, x + 0.5, y1 + (y2 - y1) * n + 0.035, z1 + (z2 - z1) * n + 0.02, x, y1 + (y2 - y1) * n * 3 + 0.03, z1 + (z2 - z1) * n * 3 + 0.02, 0.016); }
  yield; // (a piece of the car: carSteps())
  const real = kit || P.cabin, seatZ = top[0][0] - (real ? (open ? 0.42 : 0.5) : 0.45), headY = real ? Math.min(belt + (open ? 0.29 : 0.24), open ? 9 : roofY - 0.19) : open ? belt + 0.42 : belt + (profileTop(cab, seatZ) - belt) * 0.55;
  if (!def.parked) [[-0.34, 0xf4f1ea], [0.34, 0xfecc02]].forEach(([x, c]) => { // (nobody sits in a parked one: js/homes.js)
    add(new THREE.SphereGeometry(0.165, 20, 14), mat(c, { roughness: 0.2, shine: true }), x, headY, seatZ);
    add(new THREE.SphereGeometry(0.169, 16, 6, 0.42, Math.PI - 0.84, 1.18, 0.62), black, x, headY, seatZ); // the visor
    if (real) return; // on real seats, from kitCabin()
    box(0.4, 0.3, 0.3, mat(0x2b3242), x, belt - 0.02, seatZ - 0.08);
    if (open) { const bk = box(0.44, 0.46, 0.12, mat(0x3a3b40), x, belt + 0.16, seatZ - 0.3); bk.rotation.x = -0.15; box(0.22, 0.14, 0.08, mat(0x3a3b40), x, belt + 0.44, seatZ - 0.36); }
  });
  // start number on the doors
  const cv = document.createElement("canvas"); cv.width = cv.height = 64;
  const c = cv.getContext("2d");
  c.fillStyle = "#fff"; c.beginPath(); c.arc(32, 32, 30, 0, 7); c.fill();
  c.fillStyle = "#111"; c.font = "800 34px Rubik, sans-serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(def.num, 32, 34);
  const nm = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), transparent: true });
  [-1, 1].forEach((k) => { const ny = kit === "mid" ? 0.56 : kit === "owl" ? 0.635 : kit ? 0.775 : Math.max(0.74, belt - 0.24), nw = kit ? 0.31 : 0.42, p = new THREE.Mesh(new THREE.PlaneGeometry(nw, nw), nm); p.position.set(k * (P.prow ? shape(Wd / 2, ny, doorZ)[0] + 0.02 : halfAt(ny) + (P.old ? 0.03 : 0.02)), ny, doorZ + (kit === "wagon" ? 0.13 : 0)); p.rotation.y = k * Math.PI / 2; body.add(p); });
  // extras, as whole words (lights is not lights2, lip is not bootlip, spoiler is not roofspoiler): rally lamps, roof rack,
  // mud flaps, rally wing, roof wing, roof spoiler, spoiler, boot wing
  const ex2 = def.extra.split(" "), roofF = top[0][0], roofR = top[top.length - 1][0];
  if (ex2.includes("jets")) for (const k of [-1, 0, 1]) { const x = k * Wd * 0.2, z = P.cab[0][0] + 0.2 + Math.abs(k) * 0.03; onTop([[x - 0.018, z - 0.02], [x + 0.018, z - 0.02], [x + 0.018, z + 0.02], [x - 0.018, z + 0.02]], black, 0.008); } // the windscreen washers' three little jets on the bonnet
  // `badge`: a round badge at the front of the bonnet, a bright ring round a dark blue disc, without any picture on it
  if (ex2.includes("badge")) {
    // just over the grille: the top of whatever was drawn in the middle of the nose (not the skin, the plate or the lamps)
    body.updateMatrixWorld(true); const inv = body.matrixWorld.clone().invert(), skinM = new Set(shell); let gy = 0;
    body.traverse((m) => { if (!m.isMesh || skinM.has(m) || m.material === lampM) return; const b = new THREE.Box3().setFromObject(m).applyMatrix4(inv); if (b.max.z > half - 0.45 && Math.abs(b.min.x + b.max.x) < 0.1 && b.max.x - b.min.x > 0.2 && b.max.y < topAt(half - 0.6) - 0.05 && b.min.y > 0.45) gy = Math.max(gy, b.max.y); });
    const y = (gy || P.ly + 0.08) + (P.badge || 0.045), o = { neat: 1 };
    // laid on from the front, a circle on a nose that slopes back would come out long: squash it by the slope, so it is round on the nose
    const round = (r, k) => N(Array.from({ length: 24 }, (_, i) => [Math.cos(i * Math.PI / 12) * r * 1.8 / Wd, y + Math.sin(i * Math.PI / 12) * r * k]));
    const [t] = part("badgeTry", 0, round(0.04, 1), chrome, o), q = t.geometry.attributes.position, v = []; body.remove(t);
    for (let i = 0; i < q.count; i++) v.push(new V3(q.getX(i), q.getY(i), q.getZ(i)));
    const hi = v.reduce((a, e) => (e.y > a.y ? e : a)), lo = v.reduce((a, e) => (e.y < a.y ? e : a)), wide = Math.max(...v.map((e) => e.x)) - Math.min(...v.map((e) => e.x)), sq = wide / hi.distanceTo(lo); // how long it came out on the nose
    part("badge", 0, round(0.04, sq), chrome, { ...o, lift: 0.012, round: 0.02 }); part("badgeIn", 0, round(0.032, sq), mat(0x1c3a8a, { roughness: 0.55 }), { ...o, lift: 0.016, round: 0.02 });
  }
  // `wipers`: the little wipers that rest along the foot of each headlight, as many cars of the seventies to the nineties had;
  // found from where the headlights themselves were drawn, so they fit every kind of lamp
  if (ex2.includes("wipers")) {
    body.updateMatrixWorld(true); const inv = body.matrixWorld.clone().invert(), side = {};
    body.traverse((m) => { if (!m.isMesh || m.material !== lampM) return; const b = new THREE.Box3().setFromObject(m).applyMatrix4(inv); if (b.max.z < 0.5 || b.getCenter(new V3()).y < P.ly - 0.15) return; const k = b.min.x + b.max.x > 0 ? 1 : -1; side[k] = side[k] ? side[k].union(b) : b; });
    for (const k of [-1, 1]) {
      const b = side[k]; if (!b) continue;
      const w = b.max.x - b.min.x, y = b.min.y + 0.012, z = b.max.z + 0.012, out = k > 0 ? b.max.x : b.min.x, px = out + k * 0.01, py = b.min.y - 0.035;
      box(w * 0.86, 0.014, 0.012, black, (b.min.x + b.max.x) / 2, y, z); // the blade
      const mx = (b.min.x + b.max.x) / 2, len = Math.hypot(mx - px, y - py), arm = box(len, 0.01, 0.01, black, (px + mx) / 2, (py + y) / 2, z + 0.006); arm.rotation.z = Math.atan2(y - py, mx - px);
    }
  }
  // the rally lamps share one material (rallyM), so they glow at night and break one by one like the headlights
  const rallyM = mat(0xf6f3e4, { map: lensTex(), emissive: 0xffe9a0, emissiveIntensity: 0.12, roughness: 0.1, shine: true });
  lamps.push(rallyM);
  if (ex2.includes("lights") && kit) { // on a bar over the bumper, low enough to leave the grille free
    const z = fz(0.5) + 0.12; for (const k of [-1, 1]) box(0.03, 0.09, 0.03, chrome, k * 0.39, 0.48, z);
    for (const x of [-0.39, 0.39]) { const l = add(new THREE.CylinderGeometry(0.078, 0.078, 0.02, 28), rallyM, x, 0.565, z + 0.03), c = add(new THREE.SphereGeometry(0.088, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), chrome, x, 0.565, z + 0.025); l.rotation.x = Math.PI / 2; c.rotation.x = -Math.PI / 2; }
  } else if (ex2.includes("lights")) [-0.6, -0.2, 0.2, 0.6].forEach((x) => { const l = add(new THREE.CylinderGeometry(0.11, 0.1, 0.1, 28), rallyM, x * 0.85, 0.64, fz(0.5) + 0.08); l.rotation.x = Math.PI / 2; });
  // extraljus, won as a prize: two big round lamps standing on the front bumper on a black bar, in black cans with a
  // chrome rim, as Swedish drivers fit them for the long, dark winter roads (rallyM: they light the road at night)
  if (extraljus) {
    const big = !ex2.includes("lights2") && !(kit && ex2.includes("lights")), lr = big ? 0.16 : 0.13, lx = Wd * (big ? 0.25 : 0.4), ly2 = big ? 0.6 : 0.55, lz = fz(0.46) + 0.2;
    box(lx * 2 + 0.1, 0.05, 0.05, black, 0, ly2 - lr - 0.06, lz - 0.06).name = "extraljus";
    for (const k of [-1, 1]) {
      box(0.06, 0.12, 0.06, black, k * lx, ly2 - lr - 0.02, lz - 0.06);
      const can = add(new THREE.CylinderGeometry(lr, lr * 0.8, 0.16, 32), black, k * lx, ly2, lz - 0.04); can.rotation.x = Math.PI / 2;
      const rim = add(new THREE.CylinderGeometry(lr + 0.015, lr + 0.015, 0.04, 32), chrome, k * lx, ly2, lz + 0.05); rim.rotation.x = Math.PI / 2;
      const lens = add(new THREE.CylinderGeometry(lr - 0.02, lr - 0.02, 0.03, 32), rallyM, k * lx, ly2, lz + 0.065); lens.rotation.x = Math.PI / 2;
    }
  }
  if (ex2.includes("rack")) { box(cabW * 0.8, 0.06, (roofF - roofR) * 0.9, mat(0x2a2a2a), 0, roofY + 0.14, (roofF + roofR) / 2); box(0.6, 0.32, 1.1, mat(0x2f6b3e), 0, roofY + 0.33, (roofF + roofR) / 2 - 0.2); for (const k of [-1, 1]) for (const z of [roofF - 0.2, roofR + 0.2]) box(0.05, 0.14, 0.05, mat(0x2a2a2a), k * cabW * 0.38, roofY + 0.08, z); }
  if (ex2.includes("roofbox")) { // clear of a wing behind it and of a searchlight before it
    const roof = (z) => profileTop(cab, z) + (neat ? 0.03 : roofUp), front = ex2.includes("searchlight") ? cab[2][0] - 0.24 : roofF + 0.3, rear = roofR + (/wing/.test(def.extra) ? 0.2 : 0.02);
    const L = Math.max(1.3, Math.min(1.95, front - rear)), zf = front - Math.max(0, front - rear - L) / 2;
    roofBox({ add, box, black, roof, half: gx(roofY) - 0.02, zs: [zf, zf - L], feet: [Math.min(roofF - 0.12, zf - L * 0.25), Math.max(roofR + 0.12, zf - L * 0.78)], up: ex2.includes("rails") ? 0.13 : 0.1 });
  }
  if (ex2.includes("camper")) camperTop({ add, name: def.name, half: Wd / 2, cab, top: roofY + (neat ? 0.03 : roofUp), body: P.body, gx }); // (caravan.js)
  let lit = null; // the lights of a Christmas tree on the roof
  yield; // (a piece of the car: carSteps())
  if (ex2.includes("tree") && open) lit = roofTree({ add, roof: () => 0, half: 0.5, zs: [0, -1.95], low: 0, at: [0.68, -0.54, 0.44] });
  else if (ex2.includes("tree")) { // clear of the same things; without them its top reaches out behind the roof
    const roof = (z) => profileTop(cab, Math.max(z, roofR)) + (neat ? 0.03 : roofUp), front = ex2.includes("searchlight") ? cab[2][0] - 0.24 : roofF + 0.2, rear = roofR + (/wing/.test(def.extra) ? 0.24 : -0.25), L = Math.max(1.3, Math.min(2.15, front - rear));
    lit = roofTree({ add, roof, half: gx(roofY) - 0.02, zs: [front, front - L], low: ex2.includes("rails") ? 0.06 : 0.02 });
  }
  if (ex2.includes("flaps")) for (const k of [-1, 1]) for (const w of [P.wf, P.wr]) box(P.old ? 0.25 : 0.34, P.old ? 0.22 : 0.34, P.old ? 0.015 : 0.03, mat(def.flap != null ? def.flap : 0xc8102e), k * (Wd / 2 - (P.old ? 0.16 : 0.2)), P.old ? 0.19 : 0.2, w - R - (P.old ? 0.07 : 0.12));
  if (ex2.includes("rails") && !kit) for (const k of [-1, 1]) { // rails along the roof in one bow, down to it at both ends
    const zs = [roofF + 0.02, roofF - 0.16, (roofF + roofR) / 2, roofR + 0.22, roofR - 0.02], L = zs.map((z, i) => new V3(k * (gx(roofY) - 0.045), profileTop(cab, z) + [0.015, 0.07, 0.085, 0.07, 0.015][i], z));
    add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(L, false, "centripetal"), 30, 0.02, 8), plastic, 0, 0, 0);
  }
  if (ex2.includes("scoop")) { // a black hump on the bonnet over the engine, open at the back
    const z = cabF + 0.62, y = topAt(z), s = Math.atan2(topAt(z + 0.25) - topAt(z - 0.25), 0.5), h = box(0.56, 0.06, 0.62, paint, 0, y + 0.012, z), b = box(0.44, 0.03, 0.46, black, 0, y + 0.04, z + 0.01); h.rotation.x = b.rotation.x = -s;
    for (let i = -3; i <= 3; i++) box(0.012, 0.012, 0.42, rubber, i * 0.05, y + 0.058, z + 0.01).rotation.x = -s; // its ribs
    box(0.5, 0.012, 0.05, black, 0, topAt(cabF + 0.12) + 0.006, cabF + 0.12); // the slot before the windscreen
  }
  if (ex2.includes("lights3")) for (const x of [-0.52, 0, 0.52]) { // three small ones on the bumper, chrome from behind
    const lz = fz(0.5) + (x ? 0.14 : 0.19), l = add(new THREE.CylinderGeometry(0.085, 0.085, 0.03, 28), rallyM, x, 0.53, lz + 0.05), c = add(new THREE.SphereGeometry(0.1, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), chrome, x, 0.53, lz + 0.045); l.rotation.x = Math.PI / 2; c.rotation.x = -Math.PI / 2;
  }
  if (ex2.includes("searchlight")) { // a lamp on the roof the co-driver can turn, to read the signs at night
    const z = cab[2][0] - 0.1, y = profileTop(cab, z) + 0.01; box(0.1, 0.025, 0.12, black, 0, y + 0.035, z - 0.02); beam(chrome, 0, y + 0.03, z - 0.03, 0, y + 0.12, z - 0.05, 0.026);
    const c = add(new THREE.SphereGeometry(0.085, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), chrome, 0, y + 0.135, z), l = add(new THREE.CylinderGeometry(0.075, 0.075, 0.02, 24), rallyM, 0, y + 0.135, z + 0.006); c.rotation.x = -Math.PI / 2; l.rotation.x = Math.PI / 2;
  }
  if (ex2.includes("lights2")) for (const k of [-1, 1]) { const l = add(new THREE.CylinderGeometry(0.115, 0.11, 0.1, 32), rallyM, k * 0.4, 0.55, fz(0.5) + 0.1); l.rotation.x = Math.PI / 2; const r2 = add(new THREE.CylinderGeometry(0.13, 0.115, 0.08, 32), black, k * 0.4, 0.55, fz(0.5) + 0.05); r2.rotation.x = Math.PI / 2; }
  if (ex2.includes("wing")) {
    // a big rally wing above the tailgate on two uprights, with end plates and a brake light
    const wz = roofR - 0.12, wy = profileTop(cab, roofR + 0.05) + 0.18, wm = mat(def.roof, { roughness: 0.5 });
    const plate = box(cabW * 1.04, 0.06, 0.48, wm, 0, wy, wz); plate.rotation.x = -0.1;
    for (const k of [-1, 1]) { box(0.04, 0.16, 0.5, black, k * cabW * 0.53, wy + 0.02, wz); box(0.06, 0.22, 0.1, black, k * cabW * 0.3, wy - 0.13, wz + 0.1); }
    box(0.4, 0.05, 0.03, stopM, 0, wy - 0.03, wz - 0.28);
  }
  if (ex2.includes("roofwing")) {
    // a big roof wing in gloss black: from the end of the roof far back over the glass tailgate, bowed down at both ends
    // onto the tops of the tail lights, so you look through the gap under it onto the glass; a brake light in it
    const wm = mat(0x111214, { roughness: 0.18, shine: true }), w = 2 * gx(1.36) + 0.03, y = roofY + 0.05, zc = roofR - 0.13, g = new THREE.BoxGeometry(w, 0.026, 0.36, 28, 1, 6), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const u = Math.abs(p.getX(i)) / (w / 2), v = 0.5 - p.getZ(i) / 0.36; p.setY(i, p.getY(i) * (1.3 - v * 0.6) - 0.1 * u ** 6 - 0.03 * v * v); p.setZ(i, p.getZ(i) + 0.07 * u * u * v); }
    add(creaseNormals(g.toNonIndexed(), 40), wm, 0, y, zc);
    for (const k of [-1, 1]) box(0.024, 0.085, 0.24, wm, k * (w / 2 - 0.012), y - 0.115, zc + 0.045).rotation.x = -0.1;
    box(0.36, 0.022, 0.02, stopM, 0, y - 0.045, zc - 0.165);
  }
  if (ex2.includes("roofspoiler")) {
    // a slim sporty roof spoiler: a short lip at the end of the roof over the tailgate, gently down, black underneath,
    // with the third brake light in it
    const w = cabW * 0.72, y = profileTop(cab, roofR + 0.02) + 0.02, sp = box(w, 0.03, 0.26, paint, 0, y, roofR - 0.05); sp.rotation.x = -0.12;
    box(w - 0.06, 0.03, 0.22, black, 0, y - 0.026, roofR - 0.05).rotation.x = -0.12; box(0.32, 0.022, 0.02, stopM, 0, y - 0.034, roofR - 0.17);
  }
  if (ex2.includes("fin")) { // the aerial on the roof, like a shark's fin
    const f = new THREE.ConeGeometry(0.075, 0.09, 12); f.scale(0.35, 1, 1.25); const q = f.attributes.position; for (let i = 0; i < q.count; i++) if (q.getY(i) > 0) q.setZ(i, q.getZ(i) - 0.07);
    f.computeVertexNormals(); add(f, def.mirror != null || four ? black : paint, 0, profileTop(cab, roofR + 0.12) + 0.09, roofR + 0.12);
  }
  if (ex2.includes("hatchlip")) {
    // an estate's roof running on over the rear window, in the body colour, with the third brake light in its edge
    const sz = roofR - 0.04, y = profileTop(cab, roofR + 0.02), w = cabW * (1 - cabPinch), sp = box(w, 0.045, 0.24, paint, 0, y + 0.012, sz); sp.rotation.x = -0.14;
    for (const k of [-1, 1]) box(0.05, 0.08, 0.2, paint, k * (w / 2 - 0.015), y - 0.025, sz + 0.01);
    box(0.34, 0.022, 0.02, stopM, 0, y - 0.005, sz - 0.122);
  }
  if (ex2.includes("spoiler")) {
    // on a sloping hatch it sits on the slope; on an estate's upright tailgate at the end of the roof, tilted down
    const steep = (top[top.length - 1][0] - cab[cab.length - 1][0]) < 0.37;
    if (steep) { const sp = box(cabW * 0.9, 0.04, 0.26, mat(def.roof, { roughness: 0.6 }), 0, roofY + 0.04, roofR - 0.02); sp.rotation.x = 0.18; }
    else { const sz = roofR - 0.05; box(cabW * 0.95, 0.05, 0.32, mat(def.roof, { roughness: 0.6 }), 0, profileTop(cab, sz) + 0.06, sz - 0.08); }
  }
  if (ex2.includes("bootwing")) {
    // a wing on the boot lid on two uprights, in the body colour
    const z = rz(0.9) + 0.22, y = profileTop(P.body, z) + bev + 0.14, w = box(Wd * 0.78, 0.05, 0.24, paint, 0, y, z); w.rotation.x = -0.08;
    for (const k of [-1, 1]) box(0.06, 0.14, 0.12, paint, k * Wd * 0.3, y - 0.08, z + 0.02);
  }
  if (ex2.includes("tailwing")) {
    // a wide wing over the tail, hung from above on two bent uprights, with end plates and a brake light in its edge
    const z = rz(0.8) + 0.2, y = profileTop(P.body, z) + bev + 0.27, w = Wd * 0.86, wm = mat(0x141518, { roughness: 0.25, shine: true });
    box(w, 0.028, 0.32, wm, 0, y, z).rotation.x = 0.13; box(0.4, 0.016, 0.02, stopM, 0, y + 0.02, z - 0.162);
    for (const k of [-1, 1]) {
      box(0.02, 0.17, 0.38, wm, k * w / 2, y - 0.015, z); const x = k * Wd * 0.24, L = [[z + 0.28, y - 0.33], [z + 0.25, y - 0.1], [z + 0.17, y + 0.055], [z + 0.03, y + 0.05]];
      for (let i = 0; i < 3; i++) beam(wm, x, L[i][1], L[i][0], x, L[i + 1][1], L[i + 1][0], 0.034);
    }
  }
  if (ex2.includes("bootlip")) { const z = rz(0.9) + 0.12; box(Wd * 0.78, 0.05, 0.16, paint, 0, profileTop(P.body, z) + bev + 0.03, z); }
  if (ex2.includes("fogs")) for (const k of [-1, 1]) { const f = add(new THREE.CylinderGeometry(0.07, 0.07, 0.05, 24), lampM, k * Wd * 0.34, 0.37, fz(0.37) + 0.0); f.rotation.x = Math.PI / 2; }
  if (ex2.includes("lip")) box(Wd * (now ? 0.8 : 0.94), now ? 0.025 : 0.04, 0.16, black, 0, now ? 0.27 : 0.33, fz(0.34) - (now ? 0.06 : 0.04)); // a front splitter
  // wheels: tyre and rim (look.js); they turn in their arches, dark inside
  const slim = P.slim || P.tyre === "low" || (!!kit && kit !== "cross" && !P.old), tyreG = tyreGeo(R, 0.24, slim), tyreM = mat(0x1b1b1e, { roughness: 0.85 }), rimG = rimGeo(R, 0.24, !!def.spokes, def.spokes || def.hub || 0xc9ccd0, def.spokes || P.rim === "aero" || P.rim === "slots" || P.rim === "mesh" ? 0x1a1b1d : P.rim === "cap" ? def.col : 0x3a3c40, P.rim, slim ? 0.75 : 0.66);
  const rimM = mat(0xffffff, { vertexColors: true, roughness: 0.3, metalness: 0.65, shine: true, side: THREE.DoubleSide }), well = mat(0x0c0c0e);
  for (const z of [P.wf, P.wr]) { const wr = Math.min(R + archRoom(P), profileTop(P.body, z) - R - 0.06), o = new THREE.Mesh(new THREE.CylinderGeometry(wr, wr, Wd - 0.5, 20), well); o.rotation.z = Math.PI / 2; o.position.set(0, R + 0.02, z); body.add(o); }
  // the soft shadow right under the car, so that it stands on the road at any picture quality
  { const c = new THREE.Mesh(new THREE.PlaneGeometry(Wd * 1.5, half * 2.5), new THREE.MeshBasicMaterial({ map: underTex(), color: 0x000000, transparent: true, opacity: 0.55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 })); c.rotation.x = -Math.PI / 2; c.position.y = 0.125; c.name = "under"; group.add(c); }
  [[-1, P.wf], [1, P.wf], [-1, P.wr], [1, P.wr]].forEach(([k, z]) => {
    const piv = new THREE.Group(); piv.position.set(k * (Wd / 2 - 0.16), R, z);
    const spin = new THREE.Group(), w = new THREE.Mesh(tyreG, tyreM), rim = new THREE.Mesh(rimG, rimM);
    if (k < 0) rim.rotation.y = Math.PI; // its face outwards
    w.castShadow = true; spin.add(w, rim);
    piv.add(spin); group.add(piv); wheels.push(piv);
  });
  if (label) group.userData.tag = label; // drawn by names.js
  // mud or snow on the car (grimeCar() in main.js): an overlay on the body and roof that shares their geometry, so
  // it follows the dents
  const grime = shell.map((m) => { const g = new THREE.Mesh(m.geometry, grimeMat()); g.renderOrder = 1; m.add(g); return g; });
  // the reversing lights: every clear (white) lamp at the tail, low on the car, gets one material that burns white when
  // the car backs up (reverseLights()); a car without any has a small one beside the number plate
  const backM = mat(0xeef1f3, { emissive: 0xffffff, emissiveIntensity: 0, roughness: 0.1, shine: true }); lamps.push(stopM, backM);
  yield; // (a piece of the car: carSteps())
  { const at = new THREE.Box3(), c = new THREE.Vector3(), z = new THREE.Vector3(), found = []; let n = 0;
    for (const o of body.children) {
      const m = o.material; if (!o.isMesh || !m || !m.color || m === lampM || m === tailM || m === stopM || m === glass || o.name === "plate" || !o.visible) continue;
      if (m.color.r < 0.8 || m.color.g < 0.8 || m.color.b < 0.8 || m.roughness > 0.3 || m.metalness > 0.5 || m.transparent) continue;
      o.updateMatrix(); if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); at.copy(o.geometry.boundingBox).applyMatrix4(o.matrix); at.getCenter(c); at.getSize(z);
      if (c.z > -half * 0.75 || c.y > belt + 0.25 || c.y < 0.2 || Math.max(z.x, z.y) > 0.5) continue;
      found.push([o, c.y]);
    }
    // where there are clear lamps low down, those are the reversing lights, not the clear glass up the pillars
    const low = found.filter(([, y]) => y < belt + 0.02);
    for (const [o] of low.length ? low : found) { o.material = backM; n++; }
    if (!n && !def.parked) for (const k of [-1, 1]) box(0.1, 0.05, 0.03, backM, k * Wd * 0.18, 0.42, -half + 0.03).name = "backLamp";
  }
  // a car from about the middle of the eighties on has a third brake light, where its kit or a spoiler has none:
  if (!def.parked && (def.year || 0) >= THIRD_STOP && !P.open && !body.children.some((c) => c.material === stopM)) {
    // an estate's steep tailgate has it at the top of the glass; a saloon's or hatchback's sloping rear window at its
    // foot, just over the boot lid
    const C3 = P.cab, n = C3.length, steep = (C3[n - 2][1] - C3[n - 1][1]) / Math.max(0.01, C3[n - 2][0] - C3[n - 1][0]) > 1.8 || P.kit === "wedge"; // the wedge's glass tailgate too
    let e = n - 1; if (!steep) while (e > 1 && C3[e][1] < belt - 0.03) e--;
    const [z1, y1] = C3[e - 1], [z2, y2] = C3[e], L = Math.hypot(z1 - z2, y1 - y2);
    let u = steep ? Math.min(0.6, 0.07 / L) : 1 - Math.min(0.5, 0.17 / L); // and clear of the boot lid that rises to meet the glass
    if (!steep) while (u > 0.3 && profileTop(P.body, z1 + (z2 - z1) * u) + 0.09 > y1 + (y2 - y1) * u) u -= 0.02;
    const nz = (y2 - y1) / L, ny = (z1 - z2) / L, z = z1 + (z2 - z1) * u + nz * 0.03, y = y1 + (y2 - y1) * u + ny * 0.03;
    const g = box(0.34, 0.035, 0.02, stopM, 0, y, z); g.rotation.x = Math.atan2(z1 - z2, y1 - y2); g.name = "thirdStop";
  }
  // a shadow is drawn once for every part, and there are a hundred: what is small falls inside the body's shadow
  body.traverse((o) => { if (o.isMesh && o.castShadow) { const g = o.geometry; if (!g.boundingSphere) g.computeBoundingSphere(); if (g.boundingSphere.radius * Math.max(o.scale.x, o.scale.y, o.scale.z) < CAR_SHADE) o.castShadow = false; } });
  // the lamps that light the road (render() in main.js): headlights and rally lamps, dimmer as they break
  const meshesOf = (m) => body.children.filter((c) => c.material === m);
  group.userData.beams = { head: meshesOf(lampM), rally: meshesOf(rallyM) };
  if (!def.parked) group.add(lampGlow(body, group.userData.beams.head, meshesOf(tailM), lampM, tailM));
  if (lit) group.add(treeGlow(body, lit, lampM));
  // at night every car on the road drives with its lamps burning; your own are up to render() in main.js
  shell[0].onBeforeRender = () => { if (typeof me === "undefined" || !me || me.lampM !== lampM) lampM.emissiveIntensity = rallyM.emissiveIntensity = T.lamps ? 1 + 2.2 * T.lamps : 0.12; };
  return { group, body, wheels, shell, lamps, brokenM: mat(0x34383c, { roughness: 0.4 }), glassM: glass, lampM, tailM, stopM, backM, rallyM, grime };
}

// ---------- life: flags, spectators, animals, birds, clouds and rain ----------
// None of it uses rnd(), so the decor stays the same; it moves in render() only (stepLife()), never in the race step.

// the spectators as they are drawn: the figures of models.js once they have loaded, simple ones made here until then
const JACKETS = [0xd8322b, 0x006aa7, 0xfecc02, 0x2f6b3e, 0xf08a3c, 0x7a4fa8, 0x222428, 0xf4f1ea].map((c) => new THREE.Color(c));
const SKINS = [0xf1c9a5, 0xe0ac87, 0xc58c64, 0x8d5a3b].map((c) => new THREE.Color(c));
function drawCrowd(L) {
  if (L.grp) { L.grp.parent.remove(L.grp); L.grp.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); o.dispose(); } }); }
  const n = L.list.length, grp = (L.grp = new THREE.Group()), part = (geo, o) => { const m = new THREE.InstancedMesh(geo, mat(0xffffff, o), n); m.castShadow = true; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); grp.add(m); return m; };
  world.add(grp); L.legs = null;
  L.hats = part(PEOPLE.hat(), { tex: "fur", tm: 0.5 });
  L.list.forEach((p, i) => { p.hopped = true; L.hats.setColorAt(i, JACKETS[(i + 3) % JACKETS.length]); });
  if (typeof figures !== "undefined" && figures) { L.figures = figureCrowd(L.list, (m) => grp.add(m)); return; }
  L.legs = part(PEOPLE.legs(), { vertexColors: true, tex: "snow", tm: 0.7, round: true });
  L.torso = part(PEOPLE.torso(), { tex: "snow", tm: 0.9, tn: 1.6, round: true });
  L.heads = part(PEOPLE.head(), { vertexColors: true, roughness: 0.75 });
  L.arms = new THREE.InstancedMesh(PEOPLE.arm(), L.torso.material, n * 2); L.arms.castShadow = true; L.arms.instanceMatrix.setUsage(THREE.DynamicDrawUsage); grp.add(L.arms); // from the shoulder down
  L.list.forEach((p, i) => { const c = JACKETS[i % JACKETS.length]; L.torso.setColorAt(i, c); L.arms.setColorAt(2 * i, c); L.arms.setColorAt(2 * i + 1, c); L.heads.setColorAt(i, SKINS[(i * 7) % SKINS.length]); });
}
// The people who go somewhere (p.go): where at time `now`, in seconds of the day, so everyone in a room sees the same.
// A round of R metres about (cx, cz) at v m/s (below 0: the other way), from angle a on. o.amble: it slows down and stops now and then;
// o.faceIn: it looks at the middle, dancing; o.skate: it glides with long strokes (y: the ice's height); o.dog leads a dog.
function ringWalk(cx, cz, R, v, a, o = {}) {
  const w = v / R, k = o.amble ? 0.92 * Math.abs(w) / 0.23 : 0;
  return (now, p) => {
    const q = (a + now * w + k * Math.sin(now * 0.23 + (o.lane || 0)) * Math.sign(w)) % (Math.PI * 2), sp = Math.abs(w + k * 0.23 * Math.cos(now * 0.23 + (o.lane || 0)) * Math.sign(w)) * R;
    p.x = cx + Math.cos(q) * R; p.z = cz + Math.sin(q) * R; p.y = o.y != null ? o.y : groundY(p.x, p.z);
    p.face = o.faceIn ? Math.atan2(cx - p.x, cz - p.z) : Math.atan2(-Math.sin(q) * Math.sign(w), Math.cos(q) * Math.sign(w));
    p.swing = Math.min(1, sp / 0.8) * Math.sin(q * R * (o.skate ? 1.1 : 4.2) + a) * (o.faceIn ? 0.15 : o.skate ? 0.5 : 0.45);
    p.lift = o.hop ? Math.abs(Math.sin(now * 3.4)) * o.hop : 0;
    if (p.dog) { const d = p.dog, s = Math.sin(p.face), c = Math.cos(p.face), x = p.x + s * 0.9 - c * 0.45, z = p.z + c * 0.9 + s * 0.45; d.g.position.set(x, groundY(x, z), z); d.g.rotation.y = p.face; d.legs.forEach((l, i) => (l.rotation.x = Math.min(1, sp / 0.5) * 0.45 * Math.sin(q * R * 6 + (i === 0 || i === 3 ? 0 : Math.PI)))); }
  };
}
function moveFolk(p, now, cx, cz) { p.go(now, p, cx, cz); if (p.o) { p.o.x = p.x; p.o.z = p.z; } }
const CAR_SHADE = 0.42, PEOPLE_FAR = 330; // a part of a car smaller than this (radius, m) throws no shadow; how far away the crowds are drawn
// the spectators: right arm waving now and then, and when a car comes close both arms up and a little hop
function posePeople(t, cx, cz) {
  const L = life.people; if (!L) return;
  const px = camera.position.x, pz = camera.position.z;
  L.grp.visible = L.list.some((p) => Math.hypot(p.x - px, p.z - pz) < PEOPLE_FAR || Math.hypot(p.x - cx, p.z - cz) < PEOPLE_FAR);
  if (!L.grp.visible) return; // no crowd near: they stand still, and are not drawn
  let moved = false, walked = false;
  const now = Date.now() / 1000;
  L.list.forEach((p, i) => {
    const d = Math.hypot(p.x - cx, p.z - cz), quiet = p.go || p.calm, cheer = quiet ? 0 : Math.max(0, Math.min(1, (55 - d) / 20));
    const go = p.go && Math.hypot(p.x - px, p.z - pz) < 200;
    if (go) { moveFolk(p, now, cx, cz); walked = true; }
    const hop = (p.hop = go ? p.lift : cheer * Math.max(0, Math.sin(t * 9 + p.ph)) * 0.22);
    // those with something else to do (on the market, on the ice, in the field) wave with one arm as you pass, if at all
    const idle = p.arms ? p.arms : quiet ? (!p.tool && (p.greet ? d < 80 : p.wave && d < 50) && p.calm ? 2.6 + 0.35 * Math.sin(t * 6 + p.ph) : 0.12) : p.flag ? 2.7 : p.wave && Math.sin(t * 0.4 + p.ph) > 0.2 ? 2.6 + 0.35 * Math.sin(t * 5 + p.ph) : 0.12;
    const right = (p.right = idle + (2.75 + 0.35 * Math.sin(t * 11 + p.ph) - idle) * cheer);
    const left = (p.left = (p.arms || 0.12) + (2.75 + 0.35 * Math.sin(t * 11 + p.ph + 1.3) - 0.12) * cheer);
    const put = (m, y, sy, s) => { dummy.position.set(p.x, y, p.z); dummy.rotation.set(0, p.face, 0); dummy.scale.set(s, sy, s); dummy.updateMatrix(); m.setMatrixAt(i, dummy.matrix); };
    const hopping = hop > 0 || p.hopped || go;
    if (!L.legs) {
      const f = p.fig; f.m.geometry.attributes.iPose.setXYZ(f.j, left - 0.12, right - 0.12, hop / f.size);
      if (go) { dummy.position.set(p.x, p.y, p.z); dummy.rotation.set(0, p.face, 0); dummy.scale.setScalar(f.size); dummy.updateMatrix(); f.m.setMatrixAt(f.j, dummy.matrix); f.m.geometry.attributes.iStep.setX(f.j, p.swing); f.m.geometry.attributes.iReach.setX(f.j, p.reach || 0); }
      if (hopping) { // the hat as hatFit() in models.js fits it on this figure's head, only in winter
        const [hx, hy, hz, ax, ay, az] = f.hat, k = T.winter ? f.size : 0.001, c = Math.cos(p.face), n = Math.sin(p.face);
        dummy.position.set(p.x + (hx * c + hz * n) * f.size, p.y + hy * f.size + hop, p.z + (hz * c - hx * n) * f.size); dummy.rotation.set(0, p.face, 0); dummy.scale.set(ax * k, ay * k, az * k); dummy.updateMatrix(); L.hats.setMatrixAt(i, dummy.matrix);
      }
    } else {
      const sx = Math.cos(p.face), sz = -Math.sin(p.face), sy = p.y + 1.5 * p.h + hop;
      [[-1, left], [1, right]].forEach(([k, a], j) => {
        dummy.position.set(p.x + sx * k * 0.25, sy, p.z + sz * k * 0.25); dummy.rotation.set(0, p.face, k * a); dummy.scale.set(1, p.h, 1);
        dummy.updateMatrix(); L.arms.setMatrixAt(2 * i + j, dummy.matrix);
      });
      if (hopping) {
        put(L.legs, p.y + 0.42 * p.h + hop, p.h, 1); put(L.torso, p.y + 1.2 * p.h + hop, p.h, 1); put(L.heads, p.y + 1.2 * p.h + 0.58 + hop, 1, 1);
        const s = T.winter || i % 3 === 0 ? 1 : 0.001; put(L.hats, p.y + 1.2 * p.h + 0.78 + hop, s, s);
      }
    }
    if (hopping) { p.hopped = hop > 0; moved = true; if (p.g) p.g.position.y = p.y + hop; }
  });
  if (L.legs) L.arms.instanceMatrix.needsUpdate = true; else for (const m of L.figures) { m.geometry.attributes.iPose.needsUpdate = true; if (walked) m.instanceMatrix.needsUpdate = m.geometry.attributes.iStep.needsUpdate = m.geometry.attributes.iReach.needsUpdate = true; }
  if (moved) (L.legs ? [L.legs, L.torso, L.heads, L.hats] : [L.hats]).forEach((m) => (m.instanceMatrix.needsUpdate = true));
}

// An animal that wanders round where it was put, grazing in between, and never onto the road or into water: every
// place it walks to, and every step of the way there and back home, keeps at least minD from the road.
// Its walk is planned once, when the level is built, as a round of legs (graze, turn, walk) that it repeats; where
// it is follows only from the clock (stepAnimals(time), the time of day in seconds), and the plan comes from the
// level's seed and the animal's number, not from Math.random(). So in a room every player sees the same moose in
// the same place, as far as their clocks agree.
function walker(a, R, minD, speed) {
  const n = life.animals.length, hx = a.g.position.x, hz = a.g.position.z;
  let q = ((Math.abs(T.seed | 0) * 7919 + n * 104729 + 12345) % 2147483646) + 1;
  const r = () => (q = (q * 48271) % 2147483647) / 2147483647;
  // the whole way from one place to the other keeps minD from the road and stays dry. The distance to the road
  // changes by at most a metre per metre, so from a point d past minD the next d metres are safe too: a long step
  // where the animal is far from the road, small ones close to it (and at least one a metre for the water)
  const clear = (x0, z0, x1, z1) => {
    const L = Math.hypot(x1 - x0, z1 - z0);
    for (let s = 0; ;) {
      const f = L ? s / L : 1, px = x0 + (x1 - x0) * f, pz = z0 + (z1 - z0) * f, d = roadDist(px, pz) - minD;
      if (d < 0 || waterAt(px, pz) != null || (a.pen && !inPen(a.pen, px, pz)) || (a.trees && s && a.trees.some((o) => (o.x - px) ** 2 + (o.z - pz) ** 2 < 0.8))) return false;
      if (s >= L) return true;
      s = Math.min(L, s + Math.max(0.005, Math.min(1, d)));
    }
  };
  const plan = [];
  let x = hx, z = hz, h = a.g.rotation.y;
  const leg = (tx, tz, wait) => {
    let h1 = h;
    if (Math.hypot(tx - x, tz - z) > 0.01) { let dh = Math.atan2(tx - x, tz - z) - h; dh = Math.atan2(Math.sin(dh), Math.cos(dh)); h1 = h + dh; }
    plan.push({ x0: x, z0: z, x1: tx, z1: tz, h0: h, h1, wait, turn: Math.abs(h1 - h) / 1.4, walk: Math.hypot(tx - x, tz - z) / speed });
    x = tx; z = tz; h = h1;
  };
  for (let k = 0; k < 6; k++) {
    const wait = 3 + r() * 7;
    let tx = null, tz = 0;
    for (let tries = 0; tries < 12 && tx == null; tries++) {
      const an = r() * 6.283, rr = 2 + r() * (R - 2), cx = hx + Math.cos(an) * rr, cz = hz + Math.sin(an) * rr;
      if ((!a.trees || a.trees.every((o) => (o.x - cx) ** 2 + (o.z - cz) ** 2 > 5)) && clear(x, z, cx, cz) && clear(cx, cz, hx, hz)) { tx = cx; tz = cz; } // and from there it can always walk home
    }
    if (tx != null) leg(tx, tz, wait);
  }
  leg(hx, hz, 3 + r() * 7); // home again, and round once more
  // the round starts where it ends, turned the way the last leg left it
  plan[0].h0 = plan[plan.length - 1].h1; plan[0].turn = Math.abs(Math.atan2(Math.sin(plan[0].h1 - plan[0].h0), Math.cos(plan[0].h1 - plan[0].h0))) / 1.4;
  let cycle = 0;
  for (const l of plan) { l.at = cycle; cycle += l.wait + l.turn + l.walk; }
  Object.assign(a, { hx, hz, R, minD, speed, plan, cycle, off: r() * cycle });
  life.animals.push(a);
}
const animalOk = (x, z, minD, pen) => (!pen || inPen(pen, x, z)) && roadDist(x, z) >= minD && waterAt(x, z) == null;
// An animal that crosses the road (a moose, or a reindeer of a little herd): it waits in the forest at (ax, az), walks
// to the middle of the road, stands there a moment, walks on to (bx, bz), waits, and comes back the same way. Its
// round is planned from the level's seed and where it crosses, and placed by the clock like every walker, so every
// player sees it on the road at the same moment; `lag` seconds behind the herd's first. While wildCrossing is off
// (the tests, the intro) it stays at its first place, in the forest.
let wildCrossing = true;
function crosser(a, ax, az, bx, bz, speed, lag) {
  let q = ((Math.abs(T.seed | 0) * 7919 + Math.round(ax) * 31 + Math.round(az) * 17 + 99991) % 2147483646 + 2147483646) % 2147483646 + 1;
  const r = () => (q = (q * 48271) % 2147483647) / 2147483647;
  const mx = (ax + bx) / 2, mz = (az + bz) / 2, ha = Math.atan2(bx - ax, bz - az), hb = Math.atan2(ax - bx, az - bz);
  const plan = [], half = Math.hypot(bx - ax, bz - az) / 2 / speed;
  const leg = (x0, z0, x1, z1, h0, h1, wait) => plan.push({ x0, z0, x1, z1, h0, h1, wait, turn: Math.abs(Math.atan2(Math.sin(h1 - h0), Math.cos(h1 - h0))) / 1.4, walk: half });
  leg(ax, az, mx, mz, hb, ha, 25 + r() * 30); // waits in the forest, turns and walks out onto the road
  leg(mx, mz, bx, bz, ha, ha, 3 + r() * 5); // stands on the road, looking, then walks on
  leg(bx, bz, mx, mz, ha, hb, 25 + r() * 30);
  leg(mx, mz, ax, az, hb, hb, 3 + r() * 5);
  let cycle = 0;
  for (const l of plan) { l.at = cycle; cycle += l.wait + l.turn + l.walk; }
  a.g.rotation.y = hb;
  Object.assign(a, { hx: ax, hz: az, R: 0, minD: 0, speed, plan, cycle, off: r() * cycle - lag, cross: true });
  life.animals.push(a);
}
function stepAnimals(time) {
  const still = !wildCrossing || (typeof mode !== "undefined" && mode === "intro");
  for (const a of life.animals) {
    if (a.small) a.g.visible = Math.hypot(a.o.x - camera.position.x, a.o.z - camera.position.z) < a.small;
    const g = a.g, u = a.cross && still ? 0 : (((time + a.off) % a.cycle) + a.cycle) % a.cycle;
    let l = a.plan[0];
    for (const k of a.plan) if (k.at <= u) l = k;
    const v = u - l.at;
    let x = l.x0, z = l.z0, h = l.h0, head = 0, walked = 0;
    if (v < l.wait) head = 0.65 * Math.min(1, v, (l.wait - v) / 0.8); // grazing
    else if (v < l.wait + l.turn) { const f = (v - l.wait) / l.turn; let dh = l.h1 - l.h0; dh = Math.atan2(Math.sin(dh), Math.cos(dh)); h = l.h0 + dh * f; walked = f * 0.6; }
    else {
      const f = Math.min(1, (v - l.wait - l.turn) / (l.walk || 1));
      x = l.x0 + (l.x1 - l.x0) * f; z = l.z0 + (l.z1 - l.z0) * f; h = l.h1; walked = 0.6 + f * l.walk * a.speed;
    }
    // pushed aside by a car (collide.js: sx, sz, the offset it walks back out of) and staggering a little, and running
    // from a car (stepFlight() in collide.js: fx, fz, how far it ran from its walk), at a gallop, head up
    const o = a.o, sx = o.sx || 0, sz = o.sz || 0, sg = o.stagger || 0, rv = Math.hypot(o.fvx || 0, o.fvz || 0);
    x += sx + (o.fx || 0); z += sz + (o.fz || 0);
    if (rv > 0.3) { h = o.fh ?? Math.atan2(o.fvx, o.fvz); head = rv > 3 ? -0.2 : 0; walked = 0.6 + (o.run || 0) * (rv > 3 ? 0.9 : 1); }
    if (a.pen) [x, z] = intoPen(a.pen, x, z); // its walk went on while it ran: together they may not carry it through the fence
    o.x = x; o.z = z;
    if (a.small && !g.visible) { g.position.x = x; g.position.z = z; g.rotation.y = h; continue; } // too far away to see: only where it is
    g.position.set(x, groundY(x, z) + (a.hop && walked ? Math.abs(Math.sin(walked * 2.2)) * a.hop : 0), z); g.rotation.y = h;
    // all four feet on the slope: nose down where it goes down, and leaning along with it a little (level, its front
    // legs hung in the air downhill); far away nobody sees it
    let up = 0, side = 0;
    if (Math.hypot(x - camera.position.x, z - camera.position.z) < 150) {
      const sn = Math.sin(h), cs = Math.cos(h), at = (f, l) => groundY(x + sn * f + cs * l, z + cs * f - sn * l), lean = (v) => Math.max(-0.55, Math.min(0.55, v));
      up = lean(Math.atan2(at(-0.7, 0) - at(0.7, 0), 1.4)); side = lean(Math.atan2(at(0, 0.4) - at(0, -0.4), 0.8)) * 0.5;
    }
    g.rotation.order = "YXZ"; g.rotation.x = up;
    g.rotation.z = side + (sg ? Math.sin(time * 9) * 0.25 * sg : 0);
    a.head.rotation.x = head > 0 && a.dip ? head * a.dip : head;
    const stride = rv > 3 ? 0.75 : 0.4, pace = a.small && a.dip ? 2.2 / Math.max(0.6, g.scale.x) : 2.2; // a gallop takes longer strides
    a.legs.forEach((leg, i) => (leg.rotation.x = walked ? Math.sin(walked * pace + (i === 0 || i === 3 ? 0 : Math.PI)) * stride : 0));
  }
}

// birds in small flocks circling over the land in daylight, and clouds drifting high over everything
function buildBirdsAndClouds(add) {
  const q = SETTINGS.quality === "low" ? 0 : SETTINGS.quality === "mid" ? 1 : 2;
  if (!T.stars) {
    const bm = mat(0x2b2b30), bodyG = new THREE.BoxGeometry(0.16, 0.12, 0.5), wingG = new THREE.BoxGeometry(0.7, 0.03, 0.24);
    const wl = wingG.clone(); wl.translate(-0.35, 0, 0); const wr = wingG.clone(); wr.translate(0.35, 0, 0);
    const sea = T.sea || T.harbour ? 3 + q : 0, G = sea && gullShapes(), gm = sea && mat(0xffffff, { vertexColors: true, side: THREE.DoubleSide }); // gulls by the sea (js/animals.js)
    for (let f = 0; f < 2 + q + sea; f++) {
      const gull = f >= 2 + q, s = S[Math.floor(Math.random() * M)], flock = { x: s.x + (Math.random() - 0.5) * 120, z: s.z + (Math.random() - 0.5) * 120, R: 30 + Math.random() * 40, w: (0.18 + Math.random() * 0.12) * (Math.random() < 0.5 ? -1 : 1), a: Math.random() * 6.28, birds: [] };
      flock.y = s.y + (gull ? 9 + Math.random() * 12 : 28 + Math.random() * 25); if (gull) flock.R = 14 + Math.random() * 20;
      for (let i = 0, n = 4 + Math.floor(Math.random() * 4); i < n; i++) {
        const g = new THREE.Group(), l = new THREE.Mesh(gull ? G.l : wl, gull ? gm : bm), r = new THREE.Mesh(gull ? G.r : wr, gull ? gm : bm);
        g.add(new THREE.Mesh(gull ? G.body : bodyG, gull ? gm : bm), l, r); if (gull) { g.name = "gull"; g.scale.setScalar(1.25); } g.userData.afar = true; add(g);
        flock.birds.push({ g, l, r, off: [(Math.random() - 0.5) * 8, (Math.random() - 0.5) * 3, (Math.random() - 0.5) * 8], ph: Math.random() * 6.28 });
      }
      life.birds.push(flock);
    }
  }
  const n = Math.round((T.clouds || 0) * [14, 22, 32][q]);
  const col = T.cloudCol || (T.stars ? 0x39425a : T.overcast ? 0x7d8c99 : T.lamps ? 0xf3b796 : T.winter ? 0xe6eaf0 : 0xffffff);
  const kinds = cloudSprites().map((map) => new THREE.SpriteMaterial({ map, color: col, fog: false, transparent: true, depthWrite: false, opacity: T.stars ? 0.55 : T.overcast ? 0.8 : 0.95 }));
  for (let i = 0; i < n; i++) {
    const g = new THREE.Group(), sc = 90 + Math.random() * 130;
    for (let j = 0; j < 2; j++) {
      const m = new THREE.Sprite(kinds[Math.floor(Math.random() * kinds.length)]);
      m.position.set(j * sc * (Math.random() - 0.5) * 0.9, j * sc * 0.05, j * sc * (Math.random() - 0.5) * 0.5); m.scale.set(sc * (1 - j * 0.35), sc * (0.46 - j * 0.12), 1); m.renderOrder = -2; g.add(m);
    }
    g.position.set((Math.random() - 0.5) * 1400, 120 + Math.random() * 70, (Math.random() - 0.5) * 1400);
    add(g); life.clouds.push(g);
  }
}

// rain: falling streaks round the camera, in a level with rain
const RN = 1100, rainPos = new Float32Array(RN * 6);
for (let i = 0; i < RN; i++) { const x = (Math.random() - 0.5) * 120, y = Math.random() * 40, z = (Math.random() - 0.5) * 120; rainPos.set([x, y, z, x + 0.08, y + 0.9, z], i * 6); }
const rainG = new THREE.BufferGeometry();
rainG.setAttribute("position", new THREE.BufferAttribute(rainPos, 3));
const rain = new THREE.LineSegments(rainG, new THREE.LineBasicMaterial({ color: 0xaebdcc, transparent: true, opacity: 0.5, depthWrite: false }));
rain.frustumCulled = false; rain.visible = false; scene.add(rain);
// it drifts with the wind (wx, wz), and the streaks lean with it
function stepRain(dt, cx, cz, wx = 0, wz = 0) {
  if (!rain.visible) return;
  const p = rainPos, fall = 24 * dt, lx = -wx / 24 * 0.9, lz = -wz / 24 * 0.9;
  for (let i = 0; i < RN; i++) {
    const o = i * 6;
    let y = p[o + 1] - fall, x = p[o] + wx * dt, z = p[o + 2] + wz * dt;
    if (y < 0) y += 40;
    if (x - cx > 60) x -= 120; else if (cx - x > 60) x += 120;
    if (z - cz > 60) z -= 120; else if (cz - z > 60) z += 120;
    p[o] = x; p[o + 1] = y; p[o + 2] = z; p[o + 3] = x + lx; p[o + 4] = y + 0.9; p[o + 5] = z + lz;
  }
  rainG.attributes.position.needsUpdate = true;
}

// everything that lives, once per drawn frame; (cx, cz) is where the camera's car is
function stepLife(dt, t, cx, cz) {
  const camX = camera.position.x, camZ = camera.position.z;
  stepGrass(camX, camZ);
  // the wind in the open air (windNow() in main.js; still air if an older main.js has none)
  const wn = typeof windNow === "function" ? windNow(-1) : { x: 0, z: 0, ms: 0 };
  stepFlags(t, wn.x, wn.z, wn.ms);
  posePeople(t, cx, cz);
  stepAnimals(Date.now() / 1000); // the time of day, the same for every player
  if (life.dogs.length) stepDogs(t, cx, cz);
  if (life.homes.length) { stepHomes(); stepPeople(dt, t, cx, cz); }
  if (life.feud) stepFeud(t);
  if (life.rally.length) stepRallyDay();
  if (life.work.length) stepWork(); // (js/people.js)
  if (life.far.length) stepLived();
  if (life.swim.length) stepSwimmers(Date.now() / 1000);
  for (const fl of life.birds) {
    fl.a += fl.w * dt;
    const bx = fl.x + Math.cos(fl.a) * fl.R, bz = fl.z + Math.sin(fl.a) * fl.R, head = Math.atan2(-Math.sin(fl.a) * fl.w, Math.cos(fl.a) * fl.w);
    for (const b of fl.birds) {
      b.g.position.set(bx + b.off[0], fl.y + b.off[1] + Math.sin(t * 0.8 + b.ph) * 1.2, bz + b.off[2]); b.g.rotation.y = head;
      const flap = b.g.name === "gull" ? Math.sin(t * 5 + b.ph) * 0.35 * (0.5 + 0.5 * Math.sin(t * 0.7 + b.ph)) - 0.08 : Math.sin(t * 9 + b.ph) * 0.6; // (a gull glides in between)
      b.l.rotation.z = flap; b.r.rotation.z = -flap;
    }
  }
  for (const c of life.clouds) {
    c.position.x += wn.x * 1.5 * dt; c.position.z += wn.z * 1.5 * dt; // the wind up there is stronger
    if (c.position.x - camX > 700) c.position.x -= 1400; else if (camX - c.position.x > 700) c.position.x += 1400;
    if (c.position.z - camZ > 700) c.position.z -= 1400; else if (camZ - c.position.z > 700) c.position.z += 1400;
  }
  // the mills' sails turn with the wind
  if (life.wheel) life.wheel.rotation.z -= dt * 0.35;
  for (const m of life.mills) m.rotation.z += dt * (0.15 + wn.ms * 0.09);
  // the lighthouse's beam turns; the boats sail slow rounds, heeled over by the wind, their sails let out to it
  if (life.beacon) life.beacon.rotation.y += dt * (SETTINGS.calm ? 0.25 : 0.9);
  const now = Date.now() / 1000, wa = Math.atan2(wn.x, wn.z);
  for (const b of (life.boats || [])) {
    const a = (b.r ? (now * (b.canoe ? 1.1 : 2.3) / b.r) % (Math.PI * 2) : 0) + b.ph; // metres a second, however big its round (0: it lies at anchor)
    b.g.position.set(b.x + Math.cos(a) * b.r, b.y + Math.sin(now * 1.3 + b.ph) * 0.12, b.z + Math.sin(a) * b.r);
    b.g.rotation.y = Math.atan2(-Math.sin(a), Math.cos(a));
    const off = Math.atan2(Math.sin(wa - b.g.rotation.y), Math.cos(wa - b.g.rotation.y));
    b.sail.rotation.y = Math.max(-1.3, Math.min(1.3, off * 0.5));
    b.heel.rotation.z = -Math.sign(off || 1) * Math.min(b.canoe ? 0.03 : 0.35, 0.02 + wn.ms * 0.025) + Math.sin(now * 0.9 + b.ph) * 0.03;
  }
  if (life.ferry) stepCity(now);
  if (life.tram) stepTram();
  if (life.balloons) stepBalloons(now);
  if (life.lift) stepLift(now);
  if (CANAL) stepCanal(canalTime());
  if (FAIRWAY) stepChannel(chanTime(cx, cz), cx, cz);
  if (life.train) stepTrain(trainTime(cx, cz));
  if (life.surf) stepSurf(cx, cz);
  if (life.fires) stepFires(t);
  if (life.bridgeLamp) life.bridgeLamp.color.setHex(SETTINGS.calm || t % 1.6 < 0.8 ? 0xff3020 : 0x4a100c);
  if (life.mist && life.mist.length) stepMist(t, wn.x, wn.z);
  stepFalls(t);
  stepSmoke(t, wn.x, wn.z);
  stepRain(Math.min(dt, 0.1), cx, cz, wn.x, wn.z);
}

// ---------- dust and snow ----------
const dust = [];
for (let i = 0; i < 70; i++) {
  const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: softSpot(), color: 0xffffff, transparent: true, opacity: 0, depthWrite: false }));
  m.visible = false; scene.add(m); dust.push({ m, life: 0, max: 1 });
}
let dustI = 0;
function puff(x, z, amt, colour, y = 0) {
  const d = dust[dustI++ % dust.length];
  d.m.material.color.setHex(colour != null ? colour : T.dust);
  d.m.position.set(x + (Math.random() - 0.5), y + 0.5, z + (Math.random() - 0.5));
  d.m.visible = true; d.life = 1; d.max = amt; d.m.scale.setScalar(1.3); d.m.material.rotation = Math.random() * 6.28;
}
// The sky: by day and at dusk the sun where the light comes from; at night stars, the moon there, and the northern
// lights (aurora) as waving curtains.
// It follows the camera (stepSky()), so it always stands far away; it uses no rnd(), so the decor stays the same.
function buildSky() {
  const g = new THREE.Group(), hash = (i) => { const v = Math.sin(i * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
  if (T.stars && !T.storm) { // (a storm hides them)
    const n = 700, pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const a = hash(i) * Math.PI * 2, e = Math.asin(0.08 + hash(i + 999) * 0.92), r = 640;
      pos.set([Math.cos(a) * Math.cos(e) * r, Math.sin(e) * r, Math.sin(a) * Math.cos(e) * r], i * 3);
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.add(new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false, fog: false })));
    const sa = new THREE.Vector3(...(T.sunAt || [-40, 70, -30])).normalize().multiplyScalar(600);
    const moon = new THREE.Mesh(new THREE.SphereGeometry(16, 20, 14), new THREE.MeshBasicMaterial({ color: 0xf4f1e2, fog: false }));
    moon.position.copy(sa); g.add(moon);
  }
  g.userData.stars = !!T.stars;
  g.add(skyDome());
  if (T.aurora) {
    // three curtains on arcs round the sky: green at the foot, fading to violet and nothing at the top
    g.userData.aurora = [];
    for (let k = 0; k < 3; k++) {
      const n = 64, geo = new THREE.PlaneGeometry(1, 1, n, 1), p = geo.attributes.position, col = new Float32Array(p.count * 3);
      for (let i = 0; i < p.count; i++) {
        const top = p.getY(i) > 0, u = (p.getX(i) + 0.5), fade = Math.sin(u * Math.PI);
        const c = top ? [0.35 * fade, 0.1 * fade, 0.45 * fade] : [0.15 * fade, 0.95 * fade, 0.55 * fade];
        col.set(c, i * 3);
      }
      geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
      const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
      m.frustumCulled = false; m.renderOrder = -1;
      m.userData = { k, base: Float32Array.from(p.array), r: 480 - k * 50, y0: 45 + k * 25, h: 190 - k * 30, a0: 1.2 + k * 1.9, span: 2.4 - k * 0.4 };
      g.add(m); g.userData.aurora.push(m);
    }
    stepSky(0);
  }
  return g;
}
function stepSky(t) {
  if (!sky) return;
  sky.position.copy(camera.position);
  for (const m of sky.userData.aurora || []) {
    const d = m.userData, p = m.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const u = d.base[i * 3] + 0.5, top = d.base[i * 3 + 1] > 0, a = d.a0 + (u - 0.5) * d.span;
      const r = d.r + Math.sin(u * 9 + t * 0.21 + d.k) * 30 + Math.sin(u * 23 - t * 0.37) * 10;
      const y = d.y0 + (top ? d.h * (0.8 + 0.3 * Math.sin(u * 13 + t * 0.3 + d.k * 2)) : 0);
      p.setXYZ(i, Math.cos(a) * r, y, -Math.sin(a) * r);
    }
    p.needsUpdate = true;
    m.material.opacity = 0.45 + 0.15 * Math.sin(t * 0.25 + d.k * 1.7);
  }
}

// (wx, wz): the wind, which carries the dust away
function stepDust(dt, wx = 0, wz = 0) {
  for (const d of dust) {
    if (d.life <= 0) continue;
    d.life -= dt * 0.9; d.m.position.y += dt * 0.8; d.m.scale.multiplyScalar(1 + dt * 1.4);
    d.m.position.x += wx * 0.5 * dt; d.m.position.z += wz * 0.5 * dt;
    d.m.material.opacity = Math.max(0, d.life) * 0.55 * d.max;
    if (d.life <= 0) d.m.visible = false;
  }
}

// Short-lived droplets from the tyres. Use one draw and no collision queries for the spray itself.
const SPRAY_MAX = 1536;
let tyreSpray;
function makeTyreSpray() {
  const g = new THREE.BufferGeometry(), pos = new THREE.BufferAttribute(new Float32Array(SPRAY_MAX * 6), 3), fade = new THREE.BufferAttribute(new Float32Array(SPRAY_MAX * 2), 1);
  g.setAttribute("position", pos.setUsage(THREE.DynamicDrawUsage));
  g.setAttribute("fade", fade.setUsage(THREE.DynamicDrawUsage));
  const mesh = new THREE.LineSegments(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { tint: { value: new THREE.Color() } },
    vertexShader: `attribute float fade; varying float alpha;
      void main() { alpha = fade; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }`,
    fragmentShader: `uniform vec3 tint; varying float alpha;
      void main() { gl_FragColor = vec4( tint, alpha ); }`
  }));
  mesh.frustumCulled = false; mesh.renderOrder = 3; scene.add(mesh);
  return { mesh, g, pos, fade, drops: Array.from({ length: SPRAY_MAX }, () => ({ age: 0 })), n: 0, emit: 0, mist: 0, world: null };
}
function stepTyreSpray(dt) {
  const wet = T.rain || st.waveT > 0 || st.fordT > 0;
  if (!tyreSpray && (!wet || mode !== "race")) return;
  const spray = tyreSpray ??= makeTyreSpray();
  if (spray.world !== world || (mode !== "race" && mode !== "pause")) {
    for (let i = 0; i < spray.n; i++) spray.drops[i].age = 0;
    spray.world = world; spray.n = spray.emit = spray.mist = 0; spray.mesh.visible = false;
  }
  if (mode === "pause" || mode !== "race") return;
  const { mesh, g, pos, fade, drops } = spray, speed = Math.abs(st.vf);
  const limit = fine() && !SMALL_SCENERY && thrift === 0 ? SPRAY_MAX : SMALL_SCENERY || SETTINGS.quality === "low" ? 160 : 440;
  let live = 0;
  for (let i = 0; i < spray.n; i++) {
    const d = drops[i]; d.age -= dt;
    if (d.age <= 0 || d.y < d.floor || live >= limit) continue;
    d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt; d.vy -= 9.81 * dt;
    if (live !== i) { drops[i] = drops[live]; drops[live] = d; }
    live++;
  }
  spray.n = live;
  if (wet && speed > 8 && st.running && !st.air && !st.sunk) {
    const strong = st.waveT > 0 || st.fordT > 0, k = Math.min(1, (speed - 8) / 22), v = Math.sign(st.vf);
    spray.emit += dt * limit * (strong ? 2.8 : 1.55) * k;
    const count = Math.floor(spray.emit); spray.emit -= count;
    const x = Math.sin(st.h), z = Math.cos(st.h), axle = v > 0 ? C.shape.wr : C.shape.wf;
    const bx = st.x + axle * x, bz = st.z + axle * z;
    mesh.material.uniforms.tint.value.setHex(T.lamps ? 0x8e9ba8 : 0xe7f4fa);
    for (let i = 0; i < count && spray.n < limit; i++) {
      const d = drops[spray.n++], side = i % 2 ? -1 : 1, out = side * (0.5 + Math.random() * 3.4) * k;
      const w = C.wid * 0.47 * side, trail = v * (4 + Math.random() * speed * 0.42), along = st.vf * 0.58 - trail;
      d.x = bx + z * w; d.y = st.y + 0.11 + Math.random() * 0.13; d.z = bz - x * w;
      d.vx = x * along + z * out; d.vz = z * along - x * out; d.vy = 0.6 + Math.random() * (strong ? 4.4 : 2.8) * k;
      d.age = 0.2 + Math.random() * 0.42; d.floor = st.y - 0.18;
    }
    spray.mist += dt * k;
    if (spray.mist > 0.08 && limit > 160) {
      spray.mist = 0;
      puff(bx - x * v * 0.5, bz - z * v * 0.5, strong ? 0.26 : 0.12, T.lamps ? 0x8597a8 : 0xc6d8df, st.y + 0.07);
    }
  }
  mesh.visible = spray.n > 0;
  if (!mesh.visible) return;
  for (let i = 0; i < spray.n; i++) {
    const d = drops[i], tail = 0.014;
    pos.setXYZ(2 * i, d.x, d.y, d.z);
    pos.setXYZ(2 * i + 1, d.x - d.vx * tail, d.y - d.vy * tail, d.z - d.vz * tail);
    fade.setX(2 * i, Math.min(0.54, d.age * 1.3)); fade.setX(2 * i + 1, 0);
  }
  g.setDrawRange(0, spray.n * 2); pos.updateRange.count = spray.n * 6; fade.updateRange.count = spray.n * 2;
  pos.needsUpdate = fade.needsUpdate = true;
}

// Falling snow: soft, uneven flakes in two boxes round the camera (small ones close by, and a wider one for the depth),
// each with its own size, speed and flutter. The graphics card works out where every flake is, so they cost the
// computer nothing; a box that slides along with the camera wraps round, so a flake stays where it is in the world.
// Seen from a moving car a flake is drawn out into a short streak, as an eye or camera sees it (not with SETTINGS.calm).
const SN = 8000, SNOW_SHUTTER = 0.011; // seconds of movement in one picture
const snowG = new THREE.BufferGeometry();
{
  const at = new Float32Array(SN * 3), kind = new Float32Array(SN * 4);
  for (let i = 0; i < SN; i++) {
    for (let k = 0; k < 3; k++) at[i * 3 + k] = Math.random();
    const far = i % 5 > 2, big = Math.random() ** 2; // most flakes are small
    kind.set([far ? 1 : 0, (far ? 0.045 : 0.02) + big * (far ? 0.04 : 0.032), 1.5 + big * 1.3 + Math.random() * 0.8, Math.random() * 6.283], i * 4); // which box, radius in m, m/s down, phase
  }
  snowG.setAttribute("position", new THREE.BufferAttribute(at, 3)).setAttribute("kind", new THREE.BufferAttribute(kind, 4));
}
const snowU = {
  uEye: { value: new THREE.Vector3() }, uEyeV: { value: new THREE.Vector3() }, uDrift: { value: new THREE.Vector3() }, uWind: { value: new THREE.Vector3() },
  uSec: { value: 0 }, uShut: { value: SNOW_SHUTTER }, uView: { value: new THREE.Vector4() }, uAir: { value: 1 },
  uTint: { value: new THREE.Color() }, uFogCol: { value: new THREE.Color() }, uFog: { value: new THREE.Vector2() },
  uLamp: { value: 0 }, uLampAt: { value: new THREE.Vector3() }, uLampTo: { value: new THREE.Vector3() }
};
const snow = new THREE.Points(snowG, new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, uniforms: snowU,
  vertexShader: `attribute vec4 kind;
uniform vec3 uEye, uEyeV, uDrift, uWind, uTint, uLampAt, uLampTo, uFogCol;
uniform vec4 uView; uniform vec2 uFog; uniform float uSec, uShut, uLamp, uAir;
varying vec4 vCol; varying vec4 vLine; varying vec2 vShape;
void main() {
  vec3 box = kind.x > 0.5 ? vec3( 100.0, 46.0, 100.0 ) : vec3( 38.0, 20.0, 38.0 );
  float w = 0.9 + 0.35 * sin( kind.w * 7.0 ), a = uSec * w + kind.w;
  vec3 p = position * box + uDrift * ( 0.85 + 0.15 * sin( kind.w * 3.0 ) ) - vec3( 0.0, uSec * kind.z, 0.0 );
  p += vec3( sin( a ), 0.25 * sin( a * 2.0 ), cos( a * 0.8 ) ) * 0.45;
  vec3 d = mod( p - uEye + box * 0.5, box ) - box * 0.5;
  vec3 v = uWind - vec3( 0.0, kind.z, 0.0 ) - uEyeV;
  vec4 mv = viewMatrix * vec4( uEye + d, 1.0 );
  vec3 half_ = ( viewMatrix * vec4( v, 0.0 ) ).xyz * uShut * 0.5;
  float z = -mv.z;
  if ( z < 0.7 || uAir < 0.01 ) { gl_Position = vec4( 0.0, 0.0, 2.0, 1.0 ); gl_PointSize = 0.0; return; }
  // the streak from where the flake comes from to where it goes, in pixels
  vec4 c0 = projectionMatrix * vec4( mv.xy - half_.xy, min( mv.z - half_.z, -0.4 ), 1.0 );
  vec4 c1 = projectionMatrix * vec4( mv.xy + half_.xy, min( mv.z + half_.z, -0.4 ), 1.0 );
  vec2 line = ( c1.xy / c1.w - c0.xy / c0.w ) * uView.zw * 0.5;
  float len = length( line ), most = uView.w * 0.07;
  if ( len > most ) { line *= most / len; len = most; }
  float px = projectionMatrix[1][1] * uView.w * 0.5 / z, r = kind.y * px, r1 = max( r, 0.85 );
  gl_Position = projectionMatrix * mv;
  gl_PointSize = 2.0 * r1 * 1.25 + len + 1.0;
  vLine = vec4( len > 0.01 ? line / len : vec2( 1.0, 0.0 ), len * 0.5, r1 );
  vShape = vec2( kind.w, gl_PointSize );
  vec3 e = abs( d ) / ( box * 0.5 );
  float alpha = 0.95 * min( 1.0, r / r1 ) * ( 1.0 - smoothstep( 0.75, 1.0, max( e.x, max( e.y, e.z ) ) ) );
  alpha *= smoothstep( 0.7, 2.4, z ) / ( 1.0 + 0.16 * len / r1 ); // the longer the streak, the thinner
  vec3 l = uEye + d - uLampAt; float far = length( l );
  float beam = uLamp * smoothstep( 0.8, 0.95, dot( l / max( far, 0.01 ), uLampTo ) ) / ( 1.0 + far * far * 0.004 );
  float fog = smoothstep( uFog.x, uFog.y, z );
  vCol = vec4( mix( min( uTint + vec3( 1.0, 0.95, 0.85 ) * beam, vec3( 1.0 ) ), uFogCol, fog ), alpha * uAir * ( 1.0 - fog ) );
}`,
  fragmentShader: `varying vec4 vCol; varying vec4 vLine; varying vec2 vShape;
void main() {
  vec2 q = vec2( gl_PointCoord.x - 0.5, 0.5 - gl_PointCoord.y ) * vShape.y;
  q -= vLine.xy * clamp( dot( q, vLine.xy ), -vLine.z, vLine.z );
  float t = atan( q.y, q.x ), r = length( q ) / vLine.w;
  r *= 1.0 + 0.16 * sin( 3.0 * t + vShape.x ) + 0.1 * sin( 5.0 * t - vShape.x * 2.0 ); // a clump of crystals, never quite round
  float a = vCol.a * ( 1.0 - smoothstep( 0.25, 1.1, r ) );
  if ( a < 0.004 ) discard;
  gl_FragColor = vec4( vCol.rgb, a );
}`
}));
snow.frustumCulled = false; scene.add(snow);
const snowWas = new THREE.Vector3(), snowGo = new THREE.Vector3(), snowWhite = new THREE.Color(0xfbfdff);
// for every picture: where it is seen from, the light it falls in, and the headlights that catch it
snow.onBeforeRender = (r, s, cam) => {
  const u = snowU;
  u.uEye.value.setFromMatrixPosition(cam.matrixWorld); r.getCurrentViewport(u.uView.value);
  u.uFogCol.value.copy(scene.fog.color); u.uFog.value.set(scene.fog.near, scene.fog.far);
  u.uTint.value.copy(scene.fog.color).lerp(snowWhite, T.stars ? 0.74 : T.lamps ? 0.82 : 0.95);
  u.uAir.value = 1 - tunDark; // none falls in a tunnel
  u.uShut.value = SETTINGS.calm ? 0 : SNOW_SHUTTER;
  u.uLamp.value = Math.min(1, headLight.intensity * 0.6);
  u.uLampAt.value.copy(headLight.position); u.uLampTo.value.copy(headLight.target.position).sub(headLight.position).normalize();
  snow.material.uniformsNeedUpdate = true;
};
// the snow falls slanting with the wind (wx, wz)
function stepSnow(dt, wx = 0, wz = 0) {
  if (!snow.visible) return;
  const u = snowU;
  u.uSec.value += dt; u.uWind.value.set(wx * 0.8, 0, wz * 0.8); u.uDrift.value.addScaledVector(u.uWind.value, dt);
  // how fast the camera goes, evened out over some pictures; a jump to another place is no speed
  snowGo.copy(camera.position).sub(snowWas); snowWas.copy(camera.position);
  if (snowGo.lengthSq() < 9) u.uEyeV.value.lerp(snowGo.divideScalar(dt), 0.12); else u.uEyeV.value.set(0, 0, 0);
  snowG.setDrawRange(0, SETTINGS.quality === "low" || thrift ? SN / 2 : SN);
}

function nearest(x, z, hint, range) {
  let b = 1e9, bi = hint;
  for (let k = -range; k <= range; k++) { const i = ((hint + k) % M + M) % M, s = S[i], d = (s.x - x) ** 2 + (s.z - z) ** 2; if (d < b) { b = d; bi = i; } }
  return bi;
}

// The sample of the road under a car at (x, z), y high, that was last at sample i. nearest() only looks a little way along
// the road, so a car that cut across the land onto another stretch stayed with the one it had left: it drove on tarmac as if
// it were grass, and sank into it. So off the road the whole road is looked at, and a stretch the car really stands on (not
// one on a bridge over it or in a tunnel below) counts from there.
function roadUnder(x, z, y, i) {
  i = nearest(x, z, i, 40);
  const off = (s) => Math.abs((x - s.x) * s.nx + (z - s.z) * s.nz), edge = W / 2 + 3.5;
  if (off(S[i]) < edge) return i;
  const j = nearest(x, z, i, M >> 1), s = S[j];
  return j !== i && off(s) < edge && Math.abs((x - s.x) * s.tx + (z - s.z) * s.tz) < edge && Math.abs(s.y - y) < 1.5 ? j : i;
}

// The height of the land under (x, z): the road's own height on the road and its verges (along the samples, so a
// car on a bridge drives over the deck), the terrain everywhere else. hint is a nearby sample index.
function heightAt(x, z, hint = 0, range = 40) {
  const i = nearest(x, z, hint, range), s = S[i];
  if (Math.abs((x - s.x) * s.nx + (z - s.z) * s.nz) >= W / 2 + 3.5) return groundY(x, z);
  const along = (x - s.x) * s.tx + (z - s.z) * s.tz, j = i + (along >= 0 ? 1 : -1);
  if (T.stage && (j < 0 || j >= M)) return s.y; // beyond a stage's ends
  const o = S[(j + M) % M];
  return s.y + (o.y - s.y) * Math.min(1, Math.abs(along) / (Math.hypot(o.x - s.x, o.z - s.z) || 1));
}
// @license-end
