// @license magnet:?xt=urn:btih:1f739d935676111cfff4b4693e3816e664797050&dn=gpl-3.0.txt GPL-3.0
// Svenska Rallyt: trees in the distance as pictures. A tree of some hundred cards of leaves costs more to draw than
// anything else, because behind every leaf lies another that was coloured for nothing. So only the trees near by
// (PIC_NEAR metres) are drawn in full; of the same full trees pictures are taken in the game itself, in the light of the
// level, from PIC_VIEWS sides, and further away each tree is one upright picture that turns to the camera and shows the side
// you see. The land's fog comes over it as over everything else. Nothing in the race depends on it (see sight.js).
// plantTrees() in world.js gives a tree one of PIC_KINDS colours and turns, so a picture shows the very tree it stands for.
const PIC_VIEWS = 8, PIC_KINDS = 4, PIC_NEAR = { mid: 40, high: 50, ultra: 110 }, PIC_LAMPS = 75; // (where headlights shine, at least so many metres)
const PIC_HIGH = { mid: 256, high: 448, ultra: 512 }; // how many pixels high one is
const PIC_TURNS = [0.4, 2.1, 3.9, 5.3]; // how the trees of the four kinds stand (radians)
const treePicsOn = () => renderer.capabilities.isWebGL2 && SETTINGS.quality in PIC_NEAR;
const treePicNear = () => (T.lamps ? Math.max(PIC_NEAR[SETTINGS.quality], PIC_LAMPS) : PIC_NEAR[SETTINGS.quality]);
let TREE_PICS = []; // one per kind of tree in this level

function clearTreePics() { for (const p of TREE_PICS) { p.rt.dispose(); p.mesh.material.dispose(); } TREE_PICS = []; }

// the pictures of a kind of tree: parts as in KINDS (plantTrees()), n trees at most; gives the mesh that shows them
function treePics(parts, sy, n) {
  const box = new THREE.Box3(); let R = 0;
  for (const [[full]] of parts) { full.computeBoundingBox(); box.union(full.boundingBox); const p = full.attributes.position; for (let i = 0; i < p.count; i++) R = Math.max(R, Math.hypot(p.getX(i), p.getZ(i))); }
  const H = box.max.y * 1.1, low = -box.max.y * 0.03, wide = R * 2.08, h = PIC_HIGH[SETTINGS.quality], w = Math.ceil(h * wide / ((H - low) * sy));
  const rt = new THREE.WebGLRenderTarget(w * PIC_VIEWS, h * PIC_KINDS, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter });
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  const m = new THREE.ShaderMaterial({
    uniforms: Object.assign({}, THREE.UniformsUtils.clone(THREE.UniformsLib.fog), { uPics: { value: rt.texture }, uBox: { value: new THREE.Vector4(wide, low, H - low, sy) }, uLit: { value: 1 }, uTime: LOOK.uTime, uWindK: LOOK.uWindK, uSunDir: LOOK.uSunDir, uGlow: LOOK.uGlow, uGlowK: LOOK.uGlowK }),
    vertexShader: `uniform vec4 uBox; uniform float uTime, uWindK; varying vec2 vPic; varying vec3 vAt; varying float vFar;
void main() {
  vec3 at = instanceMatrix[3].xyz; vec2 d = normalize( cameraPosition.xz - at.xz + vec2( 1e-4 ) ); float wide = length( instanceMatrix[0].xyz ), high = length( instanceMatrix[1].xyz );
  float side = mod( floor( atan( d.x, d.y ) * ${(PIC_VIEWS / 2 / Math.PI).toFixed(5)} + 0.5 ) + ${PIC_VIEWS}.0, ${PIC_VIEWS}.0 ), y = uBox.y + position.y * uBox.z;
  vPic = vec2( ( side + position.x + 0.5 ) / ${PIC_VIEWS}.0, ( floor( instanceColor.r + 0.5 ) + position.y ) / ${PIC_KINDS}.0 );
  float sway = y * y * 0.0006 * uWindK * ( 0.5 + sin( uTime * 1.7 + dot( at.xz, vec2( 0.21, 0.17 ) ) ) );
  vAt = at + vec3( d.y, 0.0, -d.x ) * position.x * uBox.x * wide + vec3( sway, y * high, sway * 0.5 );
  vec4 mv = viewMatrix * vec4( vAt, 1.0 ); vFar = -mv.z; gl_Position = projectionMatrix * mv;
}`,
    fragmentShader: `uniform sampler2D uPics; uniform float uLit; uniform vec3 fogColor, uSunDir, uGlow; uniform float fogNear, fogFar, uGlowK; varying vec2 vPic; varying vec3 vAt; varying float vFar;
void main() {
  vec4 c = texture2D( uPics, vPic ); // the colour times how much of the pixel is tree
  ${renderer.getContext().getContextAttributes().antialias ? "float a = clamp( ( c.a - 0.42 ) / max( fwidth( c.a ), 0.02 ) + 0.5, 0.0, 1.0 ); if ( a < 0.05 ) discard;" : "float a = 1.0; if ( c.a < 0.42 ) discard;"}
  vec3 v = normalize( vec3( vAt.x - cameraPosition.x, 0.0, vAt.z - cameraPosition.z ) + vec3( 1e-4 ) );
  vec3 far = mix( fogColor, uGlow, uGlowK * pow( max( 0.0, dot( v, normalize( vec3( uSunDir.x, 0.0, uSunDir.z ) + vec3( 1e-4 ) ) ) ), 4.0 ) );
  gl_FragColor = vec4( mix( c.rgb / max( c.a, 0.01 ) * uLit, far, smoothstep( fogNear, fogFar, vFar ) ), a );
}`,
    fog: true, side: THREE.DoubleSide, alphaToCoverage: true
  });
  const mesh = sightMesh(g, m, n, true); mesh.name = "trees"; mesh.frustumCulled = false;
  TREE_PICS.push({ rt, mesh, parts, sy, w, h, wide, low, H, seen: null });
  return mesh;
}

// before a picture (render() in main.js): take what is not there yet, again when a photograph of bark or leaves came in
function stepTreePics() {
  if (!TREE_PICS.length) return;
  const all = T.hemi[2] * LIGHT.hemi + T.sun[1] * LIGHT.sun, lit = Math.min(1.1, Math.max(0.05, (hemi.intensity + sun.intensity) / all) ** 0.45);
  for (const p of TREE_PICS) {
    p.mesh.material.uniforms.uLit.value = lit;
    const seen = p.parts.map(([, m]) => (m.map ? m.map.version + ":" + (m.map.photo || 0) : "")).join() + Object.values(surfaceTex).filter((x) => x && x.photo).length;
    if (p.seen !== seen) { p.seen = seen; shootTree(p); }
  }
}
let picCopy = null;
function shootTree(p) {
  const w = p.w * 2, h = p.h * 2, big = new THREE.WebGLRenderTarget(w * PIC_VIEWS, h, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false });
  if (!picCopy) { // four pixels to one, the colour weighed by what is tree
    const s = new THREE.Scene(), m = new THREE.ShaderMaterial({
      uniforms: { uBig: { value: null }, uDot: { value: new THREE.Vector2() } }, depthTest: false, depthWrite: false, blending: THREE.NoBlending,
      vertexShader: "varying vec2 vAt; void main() { vAt = uv; gl_Position = vec4( position.xy * 2.0, 0.0, 1.0 ); }",
      fragmentShader: "uniform sampler2D uBig; uniform vec2 uDot; varying vec2 vAt; vec4 one( float x, float y ) { vec4 c = texture2D( uBig, vAt + vec2( x, y ) * uDot ); float a = step( 0.2, c.a ); return vec4( c.rgb * a, a ); }\nvoid main() { gl_FragColor = 0.25 * ( one( -0.5, -0.5 ) + one( 0.5, -0.5 ) + one( -0.5, 0.5 ) + one( 0.5, 0.5 ) ); }"
    });
    const q = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), m); q.frustumCulled = false; s.add(q); picCopy = { s, m, cam: new THREE.Camera() };
  }
  // the tree alone, high above the land, on a layer of its own; everything as it was afterwards
  const R = renderer, lights = [hemi, sun, headLight, rallyLight], keep = { rt: R.getRenderTarget(), auto: R.autoClear, shade: R.shadowMap.autoUpdate, back: scene.background, near: scene.fog.near, far: scene.fog.far, col: R.getClearColor(new THREE.Color()), a: R.getClearAlpha(), on: lights.map((l) => l.intensity), sun: sun.position.clone(), aim: sun.target.position.clone() };
  const y = 4000, high = (p.H - p.low) * p.sy, mid = y + p.low * p.sy + high / 2, cam = new THREE.OrthographicCamera(-p.wide / 2, p.wide / 2, high / 2, -high / 2, 1, 200), g = new THREE.Group(), sa = T.sunAt || [-40, 70, -30];
  cam.layers.set(6); lights.forEach((l) => l.layers.enable(6));
  const parts = p.parts.map(([[full], m, cols, shade]) => { const im = new THREE.InstancedMesh(full, m, 1); im.setColorAt(0, cols[0]); im.castShadow = im.receiveShadow = true; if (shade) im.customDepthMaterial = shade; im.layers.set(6); im.frustumCulled = false; g.add(im); return [im, cols]; });
  scene.add(g);
  try {
    scene.background = null; scene.fog.near = 1e6; scene.fog.far = 2e6; hemi.intensity = T.hemi[2] * LIGHT.hemi; sun.intensity = T.sun[1] * LIGHT.sun; headLight.intensity = rallyLight.intensity = 0;
    sun.target.position.set(0, y, 0); sun.position.set(sa[0], y + sa[1], sa[2]);
    R.autoClear = false; R.shadowMap.autoUpdate = false; R.setClearColor(0x000000, 0);
    for (let k = 0; k < PIC_KINDS; k++) {
      dummy.position.set(0, y, 0); dummy.rotation.set(0, PIC_TURNS[k], 0); dummy.scale.set(1, p.sy, 1); dummy.updateMatrix();
      for (const [im, cols] of parts) { im.setMatrixAt(0, dummy.matrix); im.setColorAt(0, cols[k % cols.length]); im.instanceMatrix.needsUpdate = im.instanceColor.needsUpdate = true; }
      R.setRenderTarget(big); big.viewport.set(0, 0, w * PIC_VIEWS, h); R.setRenderTarget(big); R.clear(); R.shadowMap.needsUpdate = true;
      for (let a = 0; a < PIC_VIEWS; a++) {
        const q = a / PIC_VIEWS * Math.PI * 2; cam.position.set(Math.sin(q) * 90, mid, Math.cos(q) * 90); cam.lookAt(0, mid, 0);
        big.viewport.set(a * w, 0, w, h); R.setRenderTarget(big); R.render(scene, cam);
      }
      picCopy.m.uniforms.uBig.value = big.texture; picCopy.m.uniforms.uDot.value.set(1 / (w * PIC_VIEWS), 1 / h);
      p.rt.viewport.set(0, k * p.h, p.w * PIC_VIEWS, p.h); R.setRenderTarget(p.rt); R.render(picCopy.s, picCopy.cam);
    }
  } finally {
    scene.remove(g); parts.forEach(([im]) => im.dispose()); big.dispose(); lights.forEach((l, i) => { l.layers.disable(6); l.intensity = keep.on[i]; });
    sun.position.copy(keep.sun); sun.target.position.copy(keep.aim); scene.background = keep.back; scene.fog.near = keep.near; scene.fog.far = keep.far;
    R.autoClear = keep.auto; R.shadowMap.autoUpdate = keep.shade; R.shadowMap.needsUpdate = true; R.setClearColor(keep.col, keep.a); R.setRenderTarget(keep.rt);
  }
}
// @license-end
