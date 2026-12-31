// @license magnet:?xt=urn:btih:1f739d935676111cfff4b4693e3816e664797050&dn=gpl-3.0.txt GPL-3.0
// Svenska Rallyt: what is worth drawing. Trees, posts, rails, stones and flowers are instances, thousands in one mesh,
// and three.js draws such a mesh whole, also what stands behind you or a kilometre away, and once more for the shadows.
// Here every field of them keeps the whole list to itself and hands the graphics card only what the camera can see (or
// what throws a shadow into the picture), the nearest first, so that what is behind it need not be coloured. The list
// is made again when the camera has moved SIGHT_MOVE metres or turned SIGHT_TURN, with that much room to spare.
// Nothing in the race depends on it: obstacles are where they are, drawn or not.

const SIGHT_MOVE = 6, SIGHT_TURN = 0.1, SIGHT_BUCKETS = 48;
// how far away a thing is drawn: SIGHT_FAR times the root of its size in metres (a post 230 m, a rail 350 m, a rock
// of 3 m 550 m): by then it is hardly a pixel
const SIGHT_FAR = { low: 230, mid: 320, high: 360, ultra: 560 };
let FIELDS = [];
const sight = { pos: new V3(1e9, 0, 0), aim: new V3(), sun: new V3(), quat: new THREE.Quaternion(), fov: 0, asp: 0, dirty: true, order: new Uint32Array(1024), zone: new Uint8Array(1024), at: new Uint8Array(1024), heads: new Uint32Array(SIGHT_BUCKETS + 1) };
const sightFr = new THREE.Frustum(), sightM = new THREE.Matrix4(), sightR = new V3(), sightU = new V3(), sightL = new V3();

function clearSight() { FIELDS = []; sight.dirty = true; }

// A field: n things that stand still, at mats (16 numbers each), in the colours cols (3 each, or null). draws: the
// meshes that show them, each for one zone: 1 near (full shape), 2 further away but throwing a shadow into the picture,
// 4 the rest in sight; a mesh for several adds them up. ball: the bounding sphere of one, before its own matrix.
function addField(n, mats, cols, ball, draws, near, far) {
  const f = { n, mats, cols, ball, draws, near: near || 0, far: far || 0, c: new Float32Array(n * 4) };
  for (let i = 0; i < n; i++) sightBall(f, i);
  FIELDS.push(f); sight.dirty = true;
  return f;
}
// where thing i is and how big (0: it is gone, knocked over)
function sightBall(f, i) {
  const m = f.mats, o = i * 16, { x, y, z } = f.ball.center, c = f.c, k = i * 4;
  c[k] = m[o] * x + m[o + 4] * y + m[o + 8] * z + m[o + 12]; c[k + 1] = m[o + 1] * x + m[o + 5] * y + m[o + 9] * z + m[o + 13]; c[k + 2] = m[o + 2] * x + m[o + 6] * y + m[o + 10] * z + m[o + 14];
  c[k + 3] = f.ball.radius * Math.sqrt(Math.max(m[o] ** 2 + m[o + 1] ** 2 + m[o + 2] ** 2, m[o + 4] ** 2 + m[o + 5] ** 2 + m[o + 6] ** 2, m[o + 8] ** 2 + m[o + 9] ** 2 + m[o + 10] ** 2));
}
// a mesh of its own numbers for what is drawn now; meshes that show the same things share them (from)
function sightMesh(geo, m, n, coloured, from) {
  const im = new THREE.InstancedMesh(geo, m, from ? 0 : n);
  if (from) { im.instanceMatrix = from.instanceMatrix; im.instanceColor = from.instanceColor; } else {
    im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    if (coloured) { im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3); im.instanceColor.setUsage(THREE.DynamicDrawUsage); }
  }
  im.count = 0;
  return im;
}
// a mesh that only throws a shadow: in the picture itself none of it is drawn
function shadeOnly(im) {
  let n = 0; im.castShadow = true; im.onBeforeRender = () => { n = im.count; im.count = 0; }; im.onAfterRender = () => { im.count = n; };
  return im;
}
// The instances buildWorld() put in the world itself, all but the few: from now on setMatrixAt() changes the whole
// list (a post knocked over, or put back), and the mesh holds what is in sight.
function thinWorld() {
  for (const im of world.children) {
    if (!im.isInstancedMesh || im.count < 24 || im.instanceMatrix.usage === THREE.DynamicDrawUsage || im.name === "grass") continue;
    if (!im.geometry.boundingSphere) im.geometry.computeBoundingSphere();
    const mats = im.instanceMatrix.array.slice(), cols = im.instanceColor ? im.instanceColor.array.slice() : null;
    const f = addField(im.count, mats, cols, im.geometry.boundingSphere, [{ zone: 7, ims: [im] }]);
    im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); if (cols) im.instanceColor.setUsage(THREE.DynamicDrawUsage);
    im.setMatrixAt = (i, m) => { m.toArray(mats, i * 16); sightBall(f, i); sight.dirty = true; };
    im.getMatrixAt = (i, m) => m.fromArray(mats, i * 16);
    im.userData.all = im.count;
  }
}

// before every picture (render() in main.js), when the camera is where it will be
// The other small things: a dog, a bucket, a garden chair, a sign, each a mesh of its own. Hundreds of them are in the
// picture at a time, most only a few points large, and asking the graphics card for one costs as much as for a house. So
// what is smaller than TINY of the picture's height (its radius; more when the game is too slow) is not drawn, nor its
// shadow, until you come nearer. A share of the world is looked at per picture (TINY_PARTS), all of it when the camera jumps.
// Not the birds, dark specks against the sky (`afar`), nor what shines by itself (a lamp or window in the dark is seen from afar), nor cars that drive: those are not in `world`.
// A mesh left out has no layer at all (0): nothing else in the game does that.
const TINY = [0.0026, 0.004, 0.0055], TINY_PARTS = 8, tinyBall = new THREE.Sphere(), tinyAt = new V3(1e9, 0, 0);
let tinyPart = 0, tinyWorld = null, tinyK = 0;
function tinyOne(o) {
  if (!o.isMesh || o.isInstancedMesh || !o.frustumCulled || o.layers.mask > 1 || o.material.isMeshBasicMaterial || Array.isArray(o.material)) return;
  if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
  tinyBall.copy(o.geometry.boundingSphere).applyMatrix4(o.matrixWorld);
  const far = tinyBall.center.distanceTo(camera.position) * tinyK * (o.layers.mask ? 0.92 : 1); // (not to and fro)
  o.layers.mask = tinyBall.radius < far ? 0 : 1;
}
function stepTiny() {
  const jump = tinyWorld !== world || tinyAt.distanceToSquared(camera.position) > 12 ** 2, all = world.children;
  if (tinyWorld !== world) world.updateMatrixWorld();
  tinyK = 2 * Math.tan(camera.fov * Math.PI / 360) * (TINY[thrift] || TINY[0]);
  for (let i = jump ? 0 : tinyPart; i < all.length; i += jump ? 1 : TINY_PARTS) if (!all[i].userData.afar) all[i].traverseVisible(tinyOne);
  tinyPart = (tinyPart + 1) % TINY_PARTS; tinyWorld = world; tinyAt.copy(camera.position);
}
function stepSight() {
  stepTiny();
  if (!FIELDS.length) return;
  const s = sight, p = camera.position, q = camera.quaternion, aim = sun.target.position;
  if (!s.dirty && p.distanceToSquared(s.pos) < SIGHT_MOVE ** 2 && aim.distanceToSquared(s.aim) < SIGHT_MOVE ** 2 && q.angleTo(s.quat) < SIGHT_TURN && Math.abs(camera.fov - s.fov) < 3 && camera.aspect === s.asp) return;
  s.dirty = false; s.pos.copy(p); s.aim.copy(aim); s.quat.copy(q); s.fov = camera.fov; s.asp = camera.aspect;
  camera.updateMatrixWorld();
  sightFr.setFromProjectionMatrix(sightM.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  // the box the shadows are drawn in, seen from the sun
  const cast = sun.castShadow, wide = valleySun.shadow.needsUpdate, half = sun.shadow.camera.right + SIGHT_MOVE + 2;
  sightL.subVectors(sun.position, aim).normalize(); sightR.set(0, 1, 0).cross(sightL).normalize(); sightU.crossVectors(sightL, sightR);
  const P = sightFr.planes, k = SIGHT_FAR[SETTINGS.quality] || 320, fog = scene.fog.far;
  const spare = typeof thriftK === "function" ? thriftK() : 1; // fewer trees in full when the game is too slow (settings.js)
  for (const f of FIELDS) {
    const near = f.full ? f.near * spare : f.near;
    if (s.order.length < f.n) { s.order = new Uint32Array(f.n * 2); s.zone = new Uint8Array(f.n * 2); s.at = new Uint8Array(f.n * 2); }
    const { zone, at, order, heads } = s, c = f.c, far = Math.min(f.far || 1e9, fog);
    heads.fill(0);
    for (let i = 0; i < f.n; i++) {
      const j = i * 4, x = c[j], y = c[j + 1], z = c[j + 2], r = c[j + 3]; zone[i] = 0;
      if (r < 1e-4) continue;
      const dx = x - p.x, dy = y - p.y, dz = z - p.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (d > far + r + SIGHT_MOVE || !f.far && d > k * Math.sqrt(r)) continue;
      let shade = false;
      if (cast) { const ax = x - aim.x, ay = y - aim.y, az = z - aim.z, h = half + r; shade = Math.abs(ax * sightR.x + ay * sightR.y + az * sightR.z) < h && Math.abs(ax * sightU.x + ay * sightU.y + az * sightU.z) < h && Math.abs(ax * sightL.x + ay * sightL.y + az * sightL.z) < 150; }
      // It may throw a shadow, but where nobody sees it, such as behind the camera: neither the thing nor the place where its
      // shadow falls (down along the light, with room for land that lies lower) is in the picture. Half a forest's shadows are.
      if (shade && !wide && !sight.all) { // (all: a test compares with and without)
        const fall = Math.min((2 * r + 12) / Math.max(0.1, sightL.y), 2 * half), sx = x - sightL.x * fall, sy = y - sightL.y * fall, sz = z - sightL.z * fall;
        const room = -(r + SIGHT_MOVE + 2 + Math.max(d, Math.hypot(sx - p.x, sy - p.y, sz - p.z)) * SIGHT_TURN * 1.2);
        for (let a = 0; a < 4 && shade; a++) { const n = P[a].normal, w = P[a].constant; if (n.x * x + n.y * y + n.z * z + w < room && n.x * sx + n.y * sy + n.z * sz + w < room) shade = false; }
      }
      if (!shade) { // out of the picture, to a side
        // Only keep extra trees near the sides of the view when refreshing distant shadows.
        shade = wide && d < SUN_WIDE + 55 + r;
        const room = -(r + SIGHT_MOVE + 2 + d * SIGHT_TURN * 1.2 + (shade ? 32 : 0)); let out = false;
        for (let a = 0; a < 4; a++) { const n = P[a].normal; if (n.x * x + n.y * y + n.z * z + P[a].constant < room) { out = true; break; } }
        if (out) continue;
      }
      zone[i] = d < near ? 1 : shade ? 2 : 4;
      const b = Math.min(SIGHT_BUCKETS - 1, Math.floor(Math.sqrt(d) * 1.5)); at[i] = b; heads[b + 1]++;
    }
    for (let b = 1; b <= SIGHT_BUCKETS; b++) heads[b] += heads[b - 1];
    const total = heads[SIGHT_BUCKETS];
    for (let i = 0; i < f.n; i++) if (zone[i]) order[heads[at[i]]++] = i;
    for (const draw of f.draws) {
      const a = draw.ims[0], M4 = a.instanceMatrix, cols = draw.cols || f.cols, C3 = cols && a.instanceColor, to = M4.array, tc = C3 && C3.array; let n = 0;
      for (let j = 0; j < total; j++) {
        const i = order[j]; if (!(zone[i] & draw.zone)) continue;
        for (let e = 0, u = n * 16, v = i * 16; e < 16; e++) to[u + e] = f.mats[v + e];
        if (tc) { tc[n * 3] = cols[i * 3]; tc[n * 3 + 1] = cols[i * 3 + 1]; tc[n * 3 + 2] = cols[i * 3 + 2]; }
        n++;
      }
      for (const im of draw.ims) { im.count = n; im.visible = n > 0; }
      if (n) { M4.updateRange.offset = 0; M4.updateRange.count = n * 16; M4.needsUpdate = true; if (tc) { C3.updateRange.offset = 0; C3.updateRange.count = n * 3; C3.needsUpdate = true; } }
    }
  }
}

// Where everything in the world is, is worked out again by three.js for every picture, for thousands of things that never
// move. Here only what was moved since the last picture is (or whose group was): a flat list of all of them with the
// place, turn and size each had, made again when something was added or taken away.
function stillWorld(world) {
  let list = [], from = [], kids = [], top = -1, was = new Float64Array(0), moved = new Uint8Array(0), fresh = true;
  const collect = () => {
    list = []; from = []; kids = []; top = world.children.length;
    const walk = (o, k) => { for (const c of o.children) { const n = list.push(c) - 1; from.push(k); kids.push(c.children.length); if (c.children.length) walk(c, n); } };
    walk(world, -1); was = new Float64Array(list.length * 10); moved = new Uint8Array(list.length); fresh = true;
  };
  world.updateMatrixWorld = () => {
    let same = top === world.children.length;
    for (let i = 0; same && i < list.length; i++) same = kids[i] === list[i].children.length && list[i].parent === (from[i] < 0 ? world : list[from[i]]);
    if (!same) collect();
    for (let i = 0; i < list.length; i++) {
      const o = list[i], p = o.position, q = o.quaternion, s = o.scale, j = i * 10; let go = fresh || from[i] >= 0 && moved[from[i]] === 1;
      if (o.matrixAutoUpdate) {
        if (fresh || was[j] !== p.x || was[j + 1] !== p.y || was[j + 2] !== p.z || was[j + 3] !== q.x || was[j + 4] !== q.y || was[j + 5] !== q.z || was[j + 6] !== q.w || was[j + 7] !== s.x || was[j + 8] !== s.y || was[j + 9] !== s.z) {
          was[j] = p.x; was[j + 1] = p.y; was[j + 2] = p.z; was[j + 3] = q.x; was[j + 4] = q.y; was[j + 5] = q.z; was[j + 6] = q.w; was[j + 7] = s.x; was[j + 8] = s.y; was[j + 9] = s.z;
          o.matrix.compose(p, q, s); go = true;
        }
      } else if (o.matrixWorldNeedsUpdate) go = true;
      moved[i] = go ? 1 : 0; if (!go) continue;
      if (from[i] < 0) o.matrixWorld.copy(o.matrix); else o.matrixWorld.multiplyMatrices(list[from[i]].matrixWorld, o.matrix); // (the world itself stands at 0, 0, 0)
      o.matrixWorldNeedsUpdate = false;
    }
    fresh = false;
  };
}

// The land in square pieces that share its points, so that only those in the picture are drawn: g is a grid of N by N
// squares (THREE.PlaneGeometry), side how many pieces across.
function landPieces(g, N, side) {
  const out = [], ix = g.index.array, p = g.attributes.position.array, per = Math.ceil(N / side), v = new V3();
  for (let a = 0; a < N; a += per) for (let b = 0; b < N; b += per) {
    const w = Math.min(per, N - b), h = Math.min(per, N - a), idx = new ix.constructor(w * h * 6), box = new THREE.Box3();
    for (let r = 0; r < h; r++) idx.set(ix.subarray(((a + r) * N + b) * 6, ((a + r) * N + b + w) * 6), r * w * 6);
    for (const i of idx) box.expandByPoint(v.fromArray(p, i * 3));
    const q = new THREE.BufferGeometry(); Object.assign(q.attributes, g.attributes); q.setIndex(new THREE.BufferAttribute(idx, 1)); q.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
    out.push(q);
  }
  return out;
}
// @license-end
