// @license magnet:?xt=urn:btih:1f739d935676111cfff4b4693e3816e664797050&dn=gpl-3.0.txt GPL-3.0
// Svenska Rallyt: how everything looks. The light (worked out in linear light and shown through a film curve), the
// surfaces (small tiles of asphalt, grass, wood, rock, … with relief, painted in code, with photographs over them once they have loaded), the sky and what shiny
// things reflect of it, water, leaves and needles, and rounded shapes. Nothing here uses rnd() or touches the race:
// it only draws, so every player still builds exactly the same world, whatever their picture quality.

// ---------- numbers of its own ----------
// a little random generator that starts from its own seed, so painting a texture never moves the world's rnd()
const ownRnd = (q) => () => ((q = (q * 16807) % 2147483647) / 2147483647);

// tileable value noise: a grid of n × n random values that wraps round, read smoothly at (x, y) in grid cells
function wrapNoise(n, seed) {
  const r = ownRnd(seed), v = Float32Array.from({ length: n * n }, r);
  return (x, y) => {
    const i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, u = a * a * (3 - 2 * a), w = b * b * (3 - 2 * b);
    const i0 = ((i % n) + n) % n, i1 = (i0 + 1) % n, j0 = (((j % n) + n) % n) * n, j1 = ((((j + 1) % n) + n) % n) * n;
    return (v[j0 + i0] * (1 - u) + v[j0 + i1] * u) * (1 - w) + (v[j1 + i0] * (1 - u) + v[j1 + i1] * u) * w;
  };
}
// several of them on top of each other over a tile of S × S pixels: base cells at first, twice as many each octave
function cloudNoise(S, base, oct, seed) {
  const out = new Float32Array(S * S); let amp = 0.5, sum = 0;
  for (let o = 0, n = base; o < oct; o++, n *= 2, amp *= 0.5) {
    const f = wrapNoise(n, seed + o * 77); sum += amp;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) out[y * S + x] += amp * f(x * n / S, y * n / S);
  }
  for (let i = 0; i < out.length; i++) out[i] /= sum;
  return out;
}
function dataTex(data, S, H, repeat) {
  const t = new THREE.DataTexture(data, S, H, THREE.RGBAFormat);
  t.wrapS = t.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  t.magFilter = THREE.LinearFilter; t.generateMipmaps = true;
  return sharp(t);
}
// how finely a texture is read, by the picture quality: at low quality with as little work as possible
function sharp(t) {
  const low = SETTINGS.quality === "low", a = low ? 1 : Math.min(Q().sharp, renderer.capabilities.getMaxAnisotropy());
  const min = low ? THREE.LinearMipmapNearestFilter : THREE.LinearMipmapLinearFilter;
  if (t.anisotropy !== a || t.minFilter !== min) { t.anisotropy = a; t.minFilter = min; t.needsUpdate = true; }
  return t;
}

// ---------- surfaces ----------
// Each surface is a tile: a height painted in grey (drawn on a canvas that wraps, or worked out from noise). In the
// texture red and green hold its slope (the relief the light falls on), blue how light or dark it is (0.5: the
// material's own colour) and alpha how warm or cool (only in a photographed tile, photoTile()). m: how many metres one tile covers, n: how deep the relief, c: how strong the light and dark.
const TILE = 256;
const SURFACES = {
  grass: { m: 2.6, n: 1.8, c: 0.8, paint(g, r, wrap) {
    g.fillStyle = "#4a4a4a"; g.fillRect(0, 0, TILE, TILE);
    for (let i = 0; i < 3400; i++) {
      const x = r() * TILE, y = r() * TILE, a = r() * 6.28, l = 5 + r() * 13, v = Math.round(70 + (i / 3400) * 110 + r() * 60);
      wrap(x, y, l, () => { g.strokeStyle = `rgb(${v},${v},${v})`; g.lineWidth = 0.8 + r() * 0.9; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * l * 0.5, y + Math.sin(a) * l * 0.5, x + Math.cos(a + 0.5) * l, y + Math.sin(a + 0.5) * l); g.stroke(); });
    }
  } },
  gravel: { m: 1.9, n: 2.6, c: 0.7, paint(g, r, wrap) {
    g.fillStyle = "#555"; g.fillRect(0, 0, TILE, TILE);
    for (let i = 0; i < 2600; i++) {
      const x = r() * TILE, y = r() * TILE, s = 1.2 + r() * r() * 6.5, a = r() * 3.14, v = 95 + r() * 130, k = 0.6 + r() * 0.4;
      wrap(x, y, s + 2, () => {
        const e = g.createRadialGradient(x - s * 0.2, y - s * 0.2, 0, x, y, s); e.addColorStop(0, `rgb(${v},${v},${v})`); e.addColorStop(0.75, `rgb(${v * 0.8},${v * 0.8},${v * 0.8})`); e.addColorStop(1, "rgb(50,50,50)");
        g.fillStyle = e; g.beginPath(); g.ellipse(x, y, s, s * k, a, 0, 6.3); g.fill();
      });
    }
  } },
  asphalt: { m: 1.15, n: 1, c: 0.4, paint(g, r, wrap) {
    g.fillStyle = "#6e6e6e"; g.fillRect(0, 0, TILE, TILE);
    for (let i = 0; i < 9000; i++) {
      const x = r() * TILE, y = r() * TILE, s = 0.6 + r() * 1.5, v = r() < 0.12 ? 190 + r() * 50 : 70 + r() * 95;
      wrap(x, y, s + 1, () => { g.fillStyle = `rgb(${v},${v},${v})`; g.beginPath(); g.arc(x, y, s, 0, 6.3); g.fill(); });
    }
  } },
  straw: { m: 0.9, n: 2.2, c: 0.8, paint(g, r, wrap) {
    g.fillStyle = "#555"; g.fillRect(0, 0, TILE, TILE);
    for (let i = 0; i < 2200; i++) {
      const x = r() * TILE, y = r() * TILE, a = (r() - 0.5) * 1.1, l = 14 + r() * 34, v = 80 + r() * 160;
      wrap(x, y, l, () => { g.strokeStyle = `rgb(${v},${v},${v})`; g.lineWidth = 1 + r(); g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); });
    }
  } },
  // standing boards with a batten over every joint, as on a falu-red cottage
  boards: { m: 1.8, n: 2.4, c: 0.6, at(S) {
    const f = cloudNoise(S, 4, 5, 31), g = wrapNoise(64, 5), n = 8;
    return (x, y, i) => { const u = x / S * n, k = u - Math.floor(u), b = Math.abs(k - 0.5) < 0.17 ? 0.2 : 0, tone = Math.sin(Math.floor(u) * 7.3) * 0.05; return 0.46 + b + tone - (k < 0.03 || k > 0.97 ? 0.15 : 0) + (g(x / 4, y / 64) - 0.5) * 0.2 + (f[i] - 0.5) * 0.22; };
  } },
  // sawn wood, its grain running along v
  wood: { m: 1.1, n: 1.4, c: 0.8, at(S) {
    const f = cloudNoise(S, 3, 4, 8), g = wrapNoise(64, 91), h = wrapNoise(128, 17);
    return (x, y, i) => 0.5 + (g(x / 4 + f[i] * 2, y / 64) - 0.5) * 0.45 + (h(x / 2, y / 32) - 0.5) * 0.25;
  } },
  bark: { m: 1.9, n: 3, c: 0.6, at(S) {
    const f = cloudNoise(S, 8, 4, 77), g = wrapNoise(32, 3);
    return (x, y, i) => { const v = g(x / 8 + f[i] * 1.6, y / 32 + f[i] * 1.2); return 0.28 + 0.5 * Math.min(1, Math.abs(v - 0.5) * 4) + (f[i] - 0.5) * 0.3; };
  } },
  // a birch's white bark: smooth, with dark dashes across it
  birch: { m: 2.6, n: 0.8, c: 1.15, paint(g, r, wrap) {
    g.fillStyle = "#969696"; g.fillRect(0, 0, TILE, TILE);
    for (let i = 0; i < 85; i++) {
      const x = r() * TILE, y = r() * TILE, l = 4 + r() * r() * 46, h = 1 + r() * r() * 6, v = r() < 0.7 ? 30 : 110;
      wrap(x, y, l + 4, () => { g.fillStyle = `rgba(${v},${v},${v},${0.5 + r() * 0.5})`; g.beginPath(); g.ellipse(x, y, l, h, 0, 0, 6.3); g.fill(); });
    }
  } },
  rock: { m: 5, n: 3.4, c: 0.7, at(S) {
    const f = cloudNoise(S, 4, 6, 41), g = cloudNoise(S, 3, 5, 12);
    return (x, y, i) => { const crack = Math.min(1, Math.abs(g[i] - 0.5) * 14); return 0.26 + 0.34 * f[i] + 0.12 * crack + 0.25 * Math.abs(f[i] - 0.5) * 2; };
  } },
  snow: { m: 6, n: 1.3, c: 0.16, at(S) {
    const f = cloudNoise(S, 4, 5, 63), g = wrapNoise(128, 9);
    return (x, y, i) => 0.5 + (f[i] - 0.5) * 1.1 + (g(x / 2, y / 2) - 0.5) * 0.12;
  } },
  // rows of curved roof tiles
  tiles: { m: 2.2, n: 3, c: 0.7, at(S) {
    const f = cloudNoise(S, 8, 4, 19);
    return (x, y, i) => { const u = x / S * 9, v = y / S * 6, k = v - Math.floor(v), t = Math.sin(Math.floor(u) * 12.9 + Math.floor(v) * 78.2) * 0.07; return 0.3 + 0.24 * Math.abs(Math.sin(u * Math.PI)) + 0.2 * k + t + (f[i] - 0.5) * 0.25; };
  } },
  fur: { m: 0.8, n: 1, c: 0.6, at(S) {
    const f = cloudNoise(S, 4, 4, 55), g = wrapNoise(128, 21);
    return (x, y, i) => 0.5 + (f[i] - 0.5) * 0.6 + (g(x / 2 + f[i] * 3, y / 14) - 0.5) * 0.5;
  } },
  // ripples on water: only their slope is used
  water: { m: 7, n: 2.2, c: 0, at(S) { const f = cloudNoise(S, 5, 4, 88), g = cloudNoise(S, 7, 3, 14); return (x, y, i) => 0.5 * Math.abs(f[i] - 0.5) * 2 + 0.5 * g[i]; } }
};
const surfaceTex = {};
function surface(kind) {
  if (surfaceTex[kind]) {
    if (surfaceTex[kind].photo && surfaceTex[kind].photo !== photoSize()) photoTile(kind, surfaceTex[kind]); // another picture quality
    return sharp(surfaceTex[kind]);
  }
  const K = SURFACES[kind], S = TILE, h = new Float32Array(S * S);
  if (K.paint) {
    const cv = document.createElement("canvas"); cv.width = cv.height = S;
    const g = cv.getContext("2d", { willReadFrequently: true });
    // what lies within `pad` of an edge is drawn again on the other side, so the tile joins up
    const wrap = (x, y, pad, fn) => { for (const ox of [0, x < pad ? S : x > S - pad ? -S : 0]) for (const oy of [0, y < pad ? S : y > S - pad ? -S : 0]) { if ((ox === 0 && x < 0) || (oy === 0 && y < 0)) continue; g.save(); g.translate(ox, oy); fn(); g.restore(); } };
    K.paint(g, ownRnd(4711), wrap);
    const d = g.getImageData(0, 0, S, S).data;
    for (let i = 0; i < h.length; i++) h[i] = d[i * 4] / 255;
  } else { const f = K.at(S); for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) h[y * S + x] = f(x, y, y * S + x); }
  let mean = 0; for (const v of h) mean += v / h.length;
  const out = new Uint8Array(S * S * 4), b = (v) => Math.max(0, Math.min(255, Math.round(v)));
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const i = y * S + x, dx = h[y * S + (x + 1) % S] - h[y * S + (x + S - 1) % S], dy = h[((y + 1) % S) * S + x] - h[((y + S - 1) % S) * S + x];
    out.set([b(128 - dx * K.n * 127), b(128 - dy * K.n * 127), b(128 + (h[i] - mean) * K.c * 255), 128], i * 4);
  }
  surfaceTex[kind] = dataTex(out, S, S, true);
  if (PHOTOS.includes(kind)) photoTile(kind, surfaceTex[kind]);
  return surfaceTex[kind];
}
// The surfaces that have a photographed tile (vendor/textures/, made by tools/textures.py): four grey tiles on top of
// each other that become the texture's four channels, the last one how warm or cool. Until the file is there, or when
// it cannot be loaded, the tile worked out above is used, so nothing in the game waits for it.
const PHOTOS = ["grass", "gravel", "asphalt", "rock", "snow", "bark", "wood", "boards", "tiles", "straw"];
const photoSize = () => (SETTINGS.quality === "low" ? 256 : 512);
function photoTile(kind, tex) {
  const im = new Image();
  im.onload = () => {
    const S = photoSize(), cv = document.createElement("canvas"); cv.width = S; cv.height = S * 4;
    const g = cv.getContext("2d", { willReadFrequently: true }); g.drawImage(im, 0, 0, S, S * 4);
    const d = g.getImageData(0, 0, S, S * 4).data, out = new Uint8Array(S * S * 4);
    for (let i = 0, n = S * S; i < n; i++) for (let k = 0; k < 4; k++) out[i * 4 + k] = d[(i + k * n) * 4];
    tex.image = { data: out, width: S, height: S }; tex.needsUpdate = true; tex.photo = S;
  };
  coming(im); im.src = `vendor/textures/${kind}.webp`;
}

// ---------- the shared light ----------
// what every material's shader reads; set once per frame (stepLook()) or per level (lightLook())
const LOOK = {
  uTime: { value: 0 }, uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uSunCol: { value: new THREE.Color() }, uGlow: { value: new THREE.Color() }, uGlowK: { value: 0 },
  uWindK: { value: 0.3 }, uEnvK: { value: 1 }, uNoise: { value: null }, uExp: { value: 1 }
};
// how the levels' light (T.hemi, T.sun: tuned by eye as plain numbers) becomes light on a linear scale
const LIGHT = { hemi: 1, sun: 1 };
// four soft noises in one tile, for patches and stains (made with the first level: it needs the renderer)
function makeNoise() {
  const S = 256, a = cloudNoise(S, 4, 6, 101), b = cloudNoise(S, 8, 5, 202), c = cloudNoise(S, 3, 4, 303), d = cloudNoise(S, 64, 2, 404), px = new Uint8Array(S * S * 4);
  // stretched to the whole range, so that the patches show
  const f = (v) => Math.max(0, Math.min(255, ((v - 0.5) * 1.7 + 0.5) * 255));
  for (let i = 0; i < a.length; i++) px.set([f(a[i]), f(b[i]), f(c[i]), d[i] * 255], i * 4);
  LOOK.uNoise.value = dataTex(px, S, S, true);
}

// The one place where every lit material gets its look (all are MeshStandardMaterials): colours are turned into linear
// light, lit, and brought to the screen through a film curve that keeps bright snow and dark forest both readable;
// distance fades into the sky's colour, warmer towards the sun. A material asks for more with a define: LK_TEX a
// surface tile, LK_TRI the tile on all sides of a round shape, LK_GROUND the land, LK_ROAD / LK_BERM / LK_LINE the
// road, its verge and its paint, LK_WATER, LK_LEAF leaves and needles, LK_SWAY moving in the wind, LK_PAINT a car.
const LK_VERT = `
#if defined( LK_TEX ) || defined( LK_PAINT )
  varying vec3 vLP; varying vec3 vLN;
  #ifndef LK_LOW
    varying vec3 vLA; varying vec3 vLB; varying vec3 vLC;
  #endif
#endif
#ifdef LK_STRIP
  attribute vec3 strip; varying vec3 vStrip;
#endif
#if defined( LK_SWAY ) || defined( LK_NEAR )
  uniform float uTime; uniform float uWindK; uniform float uSway; uniform float uNear;
#endif
varying vec3 vWP;
#ifdef LK_LOW
  uniform vec3 uSunDir; uniform float uGlowK; varying float vGlowK;
#endif
`;
const LK_VERT_MAIN = `
#ifdef USE_INSTANCING
  mat4 lkM = modelMatrix * instanceMatrix;
#else
  mat4 lkM = modelMatrix;
#endif
#if defined( LK_TEX ) || defined( LK_PAINT )
  vec3 lkS = vec3( length( lkM[0].xyz ), length( lkM[1].xyz ), length( lkM[2].xyz ) );
  vLP = position * lkS; vLN = normal / lkS;
  #if defined( USE_INSTANCING ) && ! defined( LK_GROUND )
    vLP += fract( instanceMatrix[3].xyz * 0.137 ) * 7.0;
  #endif
  #ifndef LK_LOW
    vLA = ( viewMatrix * lkM[0] ).xyz / lkS.x; vLB = ( viewMatrix * lkM[1] ).xyz / lkS.y; vLC = ( viewMatrix * lkM[2] ).xyz / lkS.z;
  #endif
#endif
#ifdef LK_STRIP
  vStrip = strip;
#endif
#ifdef LK_SWAY
  { float lkP = dot( lkM[3].xz, vec2( 0.21, 0.17 ) ), lkH = position.y * uSway;
    transformed.x += lkH * lkH * uWindK * ( 0.5 + sin( uTime * 1.7 + lkP ) + 0.35 * sin( uTime * 4.3 + lkP * 3.0 + position.x * 2.0 ) );
    transformed.z += lkH * lkH * uWindK * 0.6 * sin( uTime * 1.3 + lkP * 1.7 + position.z ); }
#endif
#ifdef LK_NEAR
  transformed *= 1.0 - smoothstep( uNear * 0.65, uNear, distance( lkM[3].xyz, cameraPosition ) );
#endif
  vWP = ( lkM * vec4( transformed, 1.0 ) ).xyz;
  #if defined( LK_LOW ) && defined( USE_FOG )
    { vec3 lkV = vWP - cameraPosition; float lkD = max( 0.0, dot( lkV.xz, uSunDir.xz ) ), lkQ = lkD * lkD / ( dot( lkV.xz, lkV.xz ) * dot( uSunDir.xz, uSunDir.xz ) + 1e-4 ); vGlowK = uGlowK * lkQ * lkQ; }
  #endif
`;
const LK_FRAG = `
#ifdef LK_LOW
  uniform float uGloss; uniform float uAlong; varying float vGlowK;
#endif
uniform vec3 uSunDir; uniform vec3 uSunCol; uniform vec3 uGlow; uniform float uGlowK; uniform float uExp; uniform float uTime; uniform float uEnvK; uniform sampler2D uNoise;
varying vec3 vWP;
#if defined( LK_TEX ) || defined( LK_PAINT )
  varying vec3 vLP; varying vec3 vLN;
  #ifndef LK_LOW
    varying vec3 vLA; varying vec3 vLB; varying vec3 vLC;
  #endif
#endif
#ifdef LK_TEX
  uniform sampler2D uTile; uniform float uTileM; uniform float uTileN;
#endif
#ifdef LK_GROUND
  uniform sampler2D uRockT; uniform vec3 uRock;
#endif
#ifdef LK_STRIP
  varying vec3 vStrip; uniform sampler2D uGrassT; uniform vec3 uTrack; uniform vec3 uGroundC; uniform float uWet; uniform float uHalf; uniform float uLoose;
#endif
#ifdef LK_PAINT
  uniform vec4 uDoor; uniform vec2 uDoor2; uniform vec4 uDog; uniform float uDogY; uniform vec2 uLids; uniform float uLidX; uniform vec4 uShoulder;
#endif
#if defined( LK_GROUND ) || defined( LK_STRIP )
// how the land varies from place to place: drier and greener patches, lighter and darker ones
vec3 lkLand( vec3 c, vec2 p ) {
  #ifdef LK_FLAT
    vec4 n = texture2D( uNoise, p / 61.0 ); float a = n.r, b = n.g;
  #else
    float a = texture2D( uNoise, p / 97.0 ).r, b = texture2D( uNoise, p.yx / 23.0 ).g;
  #endif
  #ifdef LK_SNOW
    return c * ( 0.94 + 0.12 * a );
  #else
    return c * ( 0.74 + 0.5 * a ) * mix( vec3( 1.1, 1.0, 0.82 ), vec3( 0.92, 1.0, 0.96 ), smoothstep( 0.25, 0.75, b ) );
  #endif
}
#endif
// a tile's light and dark, and its warm and cool, on the material's colour
vec3 lkTint( vec4 d ) { return d.b * 2.0 * ( 1.0 + ( d.a - 0.5 ) * vec3( 1.1, -0.1, -1.3 ) ); }
#ifdef LK_LOW
// nearly the same curves without a power per pixel
vec3 lkLin( vec3 c ) { c = max( c, vec3( 0.0 ) ); return c * c * ( 0.83 + 0.17 * c ); }
vec3 lkFilm( vec3 x ) { x *= uExp; x = clamp( ( x * ( 2.51 * x + 0.03 ) ) / ( x * ( 2.43 * x + 0.59 ) + 0.14 ), 0.0, 1.0 ); x = mix( vec3( dot( x, vec3( 0.2126, 0.7152, 0.0722 ) ) ), x, 0.86 ); return sqrt( x ) * ( 1.08 - 0.08 * x ); }
#else
vec3 lkLin( vec3 c ) { return pow( max( c, vec3( 0.0 ) ), vec3( 2.2 ) ); }
vec3 lkFilm( vec3 x ) { x *= uExp; x = clamp( ( x * ( 2.51 * x + 0.03 ) ) / ( x * ( 2.43 * x + 0.59 ) + 0.14 ), 0.0, 1.0 ); x = mix( vec3( dot( x, vec3( 0.2126, 0.7152, 0.0722 ) ) ), x, 0.86 ); return pow( x, vec3( 1.0 / 2.2 ) ); }
#endif
`;
const LK_COLOUR = `
vec2 lkN = vec2( 0.0 ); vec3 lkA = vec3( 1.0, 0.0, 0.0 ), lkB = vec3( 0.0, 1.0, 0.0 ); float lkR = 1.0;
#ifdef LK_TEX
  {
    vec4 lkD; vec3 lkO = abs( vLN );
    #ifdef LK_STRIP
      lkD = texture2D( uTile, vWP.xz / uTileM ); lkA = ( viewMatrix * vec4( 1.0, 0.0, 0.0, 0.0 ) ).xyz; lkB = ( viewMatrix * vec4( 0.0, 0.0, 1.0, 0.0 ) ).xyz; lkN = lkD.rg - 0.5;
    #elif defined( LK_GROUND ) && defined( LK_FLAT )
      lkD = texture2D( uTile, vLP.xz / uTileM );
      diffuseColor.rgb = mix( lkLand( diffuseColor.rgb, vLP.xz ), uRock, smoothstep( 0.76, 0.66, normalize( vLN ).y ) );
    #elif defined( LK_GROUND )
      vec2 lkU = vLP.xz / uTileM; lkA = vLA; lkB = vLC;
      vec4 lkM2 = texture2D( uNoise, vLP.zx / 23.0 );
      lkD = mix( texture2D( uTile, lkU ), texture2D( uTile, lkU.yx * 0.31 + 0.4 ), 0.35 ); lkN = lkD.rg - 0.5;
      diffuseColor.rgb = lkLand( diffuseColor.rgb, vLP.xz ) * lkTint( lkD );
      float lkK = smoothstep( 0.8, 0.62, normalize( vLN ).y + ( lkM2.r - 0.5 ) * 0.25 );
      if ( lkK > 0.0 ) {
        vec4 lkQ = mix( texture2D( uRockT, vLP.zy / 6.0 ), texture2D( uRockT, vLP.xy / 6.0 ), step( lkO.x, lkO.z ) );
        // far off a bigger tile, turned a little: the small one would show as a pattern of squares on a mountain
        float lkF = smoothstep( 60.0, 260.0, distance( vWP, cameraPosition ) );
        if ( lkF > 0.0 ) {
          vec2 lkV = mix( vLP.zy, vLP.xy, step( lkO.x, lkO.z ) ); lkV = vec2( lkV.x * 0.92 + lkV.y * 0.39, lkV.y * 0.92 - lkV.x * 0.39 );
          vec4 lkG = 0.5 * ( texture2D( uRockT, lkV / 47.0 ) + texture2D( uRockT, lkV.yx / 131.0 + 0.3 ) ); lkQ = mix( lkQ, lkG, lkF );
        }
        diffuseColor.rgb = mix( diffuseColor.rgb, uRock * lkTint( lkQ ), lkK ); lkN = mix( lkN, ( lkQ.rg - 0.5 ) * 0.7, lkK );
      }
      lkD.ba = vec2( 0.5 );
    #elif defined( LK_TRI )
      vec3 lkW = pow( lkO / ( lkO.x + lkO.y + lkO.z ), vec3( 4.0 ) ); lkW /= lkW.x + lkW.y + lkW.z;
      vec4 lkX = texture2D( uTile, vLP.zy / uTileM ), lkY = texture2D( uTile, vLP.xz / uTileM ), lkZ = texture2D( uTile, vLP.xy / uTileM );
      lkD = lkX * lkW.x + lkY * lkW.y + lkZ * lkW.z;
      lkA = vLA; lkB = vLB; lkN = ( lkZ.rg - 0.5 ) * lkW.z + vec2( ( lkY.r - 0.5 ) * lkW.y, ( lkX.g - 0.5 ) * lkW.x );
    #else
      vec2 lkU;
      #ifdef LK_LOW
        lkU = lkO.y >= lkO.x && lkO.y >= lkO.z ? vLP.xz : lkO.x > lkO.z ? ( uAlong > 0.5 ? vLP.yz : vLP.zy ) : vLP.xy;
      #else
      if ( lkO.y >= lkO.x && lkO.y >= lkO.z ) { lkU = vLP.xz; lkA = vLA; lkB = vLC; }
      #ifdef LK_ALONG
      else if ( lkO.x > lkO.z ) { lkU = vLP.yz; lkA = vLB; lkB = vLC; }
      #else
      else if ( lkO.x > lkO.z ) { lkU = vLP.zy; lkA = vLC; lkB = vLB; }
      #endif
      else { lkU = vLP.xy; lkA = vLA; lkB = vLB; }
      #endif
      lkD = texture2D( uTile, lkU / uTileM ); lkN = lkD.rg - 0.5;
    #endif
    #ifndef LK_LINE
      diffuseColor.rgb *= lkTint( lkD );
    #endif
    lkN *= uTileN;
    #ifdef LK_STRIP
      float lkS = abs( vStrip.x );
      vec4 lkG = texture2D( uNoise, vWP.zx / 6.3 );
      #ifdef LK_FLAT
        vec4 lkF = lkG;
      #else
        vec4 lkF = texture2D( uNoise, vWP.xz / 31.0 );
      #endif
      #ifdef LK_ROAD
        // crumbling edges, two worn wheel tracks each way, stains, and mended patches
        if ( lkS > uHalf - 0.05 - lkG.r * 0.24 * ( 1.0 - vStrip.z ) ) discard;
        float lkT = smoothstep( 1.0, 0.25, abs( lkS - 2.7 ) + ( lkG.g - 0.5 ) * 0.5 );
        diffuseColor.rgb = mix( diffuseColor.rgb, uTrack * lkTint( lkD ), lkT * mix( 0.3, 0.75, uLoose ) );
        #ifndef LK_FLAT
          diffuseColor.rgb *= 0.82 + 0.36 * lkF.r;
        #endif
        lkN *= 1.0 - 0.45 * lkT;
        #if ! defined( LK_LOOSE ) && ! defined( LK_FLAT )
          vec2 lkC = floor( vec2( vStrip.x / 2.5 + 8.0, vStrip.y / 7.0 ) ); float lkH = fract( sin( dot( lkC, vec2( 12.99, 78.23 ) ) ) * 43758.5 );
          vec2 lkE = abs( fract( vec2( vStrip.x / 2.5 + 8.0, vStrip.y / 7.0 ) ) - 0.5 );
          if ( lkH > 0.93 && lkE.x < 0.44 && lkE.y < 0.2 + 0.25 * fract( lkH * 97.0 ) ) diffuseColor.rgb *= 0.74;
          float lkCr = abs( texture2D( uNoise, vWP.xz / 19.0 ).b - 0.5 + ( lkG.a - 0.5 ) * 0.012 ); diffuseColor.rgb *= 1.0 - 0.4 * smoothstep( 0.0035, 0.0008, lkCr ) * step( 0.5, lkF.g );
        #endif
        float lkP = uWet * smoothstep( 0.62, 0.82, lkF.g + lkT * 0.07 + ( lkG.r - 0.5 ) * 0.06 );
        diffuseColor.rgb *= 1.0 - 0.3 * uWet - 0.12 * lkP; lkR = mix( 1.0, 0.62, uWet ) * mix( 1.0, 0.12, lkP ); lkN *= 1.0 - lkP;
        #ifdef LK_LOW
          diffuseColor.rgb = mix( diffuseColor.rgb, uGlow * 0.5, lkP * 0.45 ); lkR = 1.0; // no sky to mirror: puddles are just lighter
        #endif
      #elif defined( LK_LINE )
        // paint worn thin where the wheels pass over it
        if ( lkG.a * 0.6 + lkF.g * 0.5 + lkD.b * 0.4 > 0.93 ) discard;
        diffuseColor.rgb *= 0.8 + 0.3 * lkG.r; lkN *= 0.4;
      #else
        // the verge: gravel that gives way to the grass (or snow) beyond it
        float lkV = smoothstep( uHalf + 0.5, uHalf + 2.6, lkS + ( lkG.r - 0.5 ) * 2.6 + ( lkF.g - 0.5 ) * 2.0 ) * ( 1.0 - vStrip.z );
        vec4 lkQ = texture2D( uGrassT, vWP.xz / 2.6 );
        #ifndef LK_FLAT
          lkQ = mix( lkQ, texture2D( uGrassT, vWP.zx * 0.31 / 2.6 + 0.4 ), 0.35 );
        #endif
        diffuseColor.rgb = mix( diffuseColor.rgb * ( 0.8 + 0.4 * lkF.r ), lkLand( uGroundC, vWP.xz ) * lkTint( lkQ ), lkV ); lkN = mix( lkN, lkQ.rg - 0.5, lkV );
      #endif
    #endif
  }
#endif
#ifdef LK_PAINT
  {
    // the shut lines of the doors, the bonnet and the boot
    // (as thin and faint as on a real car, some 4 mm: further away than a dot is wide they fade instead of growing)
    vec3 lkO = abs( vLN ); float lkW = 0.0026 + 0.6 * fwidth( vLP.z ), lkY = 0.0026 + 0.6 * fwidth( vLP.y ), lkE = 0.0;
    float lkSide = step( 0.6, lkO.x );
    float lkIn = step( uDoor.z, vLP.y ), lkIz = step( uDoor.y, vLP.z ) * step( vLP.z, uDoor.x );
    lkE = max( lkE, lkSide * lkIn * max( smoothstep( lkW, lkW * 0.4, abs( vLP.z - uDoor.x ) ), smoothstep( lkW, lkW * 0.4, abs( vLP.z - uDoor.y ) ) ) );
    lkE = max( lkE, lkSide * lkIz * smoothstep( lkY, lkY * 0.4, abs( vLP.y - uDoor.z ) ) );
    if ( uDog.x > 50.0 ) lkE = max( lkE, lkSide * lkIn * smoothstep( lkW, lkW * 0.4, abs( vLP.z - uDoor2.y ) ) );
    else { // a rear door whose edge comes down from the pillar and goes round the wheel arch
      vec2 lkQ = vec2( ( vLP.z - uDog.y ) / uDog.z, ( vLP.y - uDogY ) / uDog.w ), lkG = 2.0 * vec2( lkQ.x / uDog.z, lkQ.y / uDog.w );
      float lkD = abs( dot( lkQ, lkQ ) - 1.0 ) / max( length( lkG ), 1e-4 ), lkA = 0.0026 + 0.6 * max( fwidth( vLP.z ), fwidth( vLP.y ) );
      float lkM = uDogY + uDog.w * sqrt( max( 0.0, 1.0 - pow( ( uDog.x - uDog.y ) / uDog.z, 2.0 ) ) );
      lkE = max( lkE, lkSide * step( uDog.x, vLP.z ) * lkIn * step( vLP.y, lkM + 0.02 ) * smoothstep( lkA, lkA * 0.4, lkD ) );
      lkE = max( lkE, lkSide * step( lkM, vLP.y ) * smoothstep( lkW, lkW * 0.4, abs( vLP.z - uDog.x ) ) );
    }
    lkE = max( lkE, lkSide * step( uDoor2.y, vLP.z ) * step( vLP.z, uDoor2.x ) * smoothstep( lkY, lkY * 0.4, abs( vLP.y - uDoor.z ) ) );
    // a bonnet uLidX wide ends at its rear edge there and has its shut lines along the tops of the wings
    float lkX = 0.0026 + 0.6 * fwidth( vLP.x ), lkUp = step( 0.6, lkO.y ) * step( uDoor.w, vLP.y ), lkOn = step( abs( vLP.x ), uLidX );
    lkE = max( lkE, lkUp * max( lkOn * smoothstep( lkW, lkW * 0.4, abs( vLP.z - uLids.x ) ), smoothstep( lkW, lkW * 0.4, abs( vLP.z - uLids.y ) ) ) );
    lkE = max( lkE, step( 0.35, lkO.y ) * step( uDoor.w, vLP.y ) * step( uLids.x, vLP.z ) * smoothstep( lkX, lkX * 0.4, abs( abs( vLP.x ) - uLidX ) ) );
    lkE *= min( 1.0, 0.009 / max( lkW, lkY ) );
    if ( uShoulder.w > 0.0 ) { // a crisp shoulder line: a bright edge on top, a shadow just under it, faded at the nose and tail
      float lkSy = mix( uShoulder.y, uShoulder.x, clamp( vLP.z / ( 2.0 * uShoulder.z ) + 0.5, 0.0, 1.0 ) ), lkSd = vLP.y - lkSy;
      float lkSf = lkSide * ( 1.0 - smoothstep( uShoulder.z - 0.45, uShoulder.z - 0.12, abs( vLP.z ) ) ) * min( 1.0, 0.011 / lkY );
      diffuseColor.rgb *= 1.0 + lkSf * ( 0.22 * smoothstep( 0.0, 0.004, lkSd ) * smoothstep( 0.03, 0.006, lkSd ) - 0.3 * smoothstep( 0.0, -0.004, lkSd ) * smoothstep( -0.04, -0.008, lkSd ) );
    }
    diffuseColor.rgb *= 1.0 - 0.6 * lkE; lkR = 1.0 + lkE * 2.0;
  }
#endif
#ifdef LK_WATER
  {
    lkA = ( viewMatrix * vec4( 1.0, 0.0, 0.0, 0.0 ) ).xyz; lkB = ( viewMatrix * vec4( 0.0, 0.0, 1.0, 0.0 ) ).xyz;
    vec2 lkU = vWP.xz / 7.0; float lkT = uTime * 0.045;
    lkN = ( texture2D( uWaterT, lkU + vec2( lkT, lkT * 0.6 ) ).rg + texture2D( uWaterT, lkU.yx * 1.7 - vec2( lkT * 0.8, lkT ) ).rg - 1.0 ) * 0.45;
    lkN *= 1.0 / ( 1.0 + distance( vWP, cameraPosition ) * 0.012 );
    diffuseColor.rgb *= 0.72 + 0.4 * texture2D( uNoise, vWP.xz / 61.0 ).r;
  }
#endif
diffuseColor.rgb = lkLin( diffuseColor.rgb );
`;
const LK_NORMAL = `
#ifdef LK_LEAF
  normal = normalize( vNormal ); geometryNormal = normal;
#endif
#if ( defined( LK_TEX ) && ! defined( LK_FLAT ) ) || defined( LK_WATER )
  normal = normalize( normal + ( lkA * lkN.x + lkB * lkN.y ) * 2.0 );
#endif
roughnessFactor = clamp( roughnessFactor * lkR, 0.04, 1.0 );
`;
const LK_OUT = `
#ifdef LK_LEAF
  { vec3 lkV = normalize( vWP - cameraPosition ); gl_FragColor.rgb += diffuseColor.rgb * vec3( 1.1, 1.15, 0.5 ) * uSunCol * 0.28 * pow( max( 0.0, dot( lkV, uSunDir ) ), 3.0 ); }
#endif
gl_FragColor.rgb = lkFilm( gl_FragColor.rgb );
`;
const LK_FOG = `
#if defined( USE_FOG ) && defined( LK_LOW )
  gl_FragColor.rgb = mix( gl_FragColor.rgb, mix( fogColor, uGlow, vGlowK ), smoothstep( fogNear, fogFar, fogDepth ) ); // the glow per corner is fine enough
#elif defined( USE_FOG )
  { float lkF = smoothstep( fogNear, fogFar, fogDepth ); vec3 lkV = normalize( vWP - cameraPosition ); lkV.y = 0.0;
    vec3 lkC = mix( fogColor, uGlow, uGlowK * pow( max( 0.0, dot( normalize( lkV + vec3( 1e-4 ) ), normalize( vec3( uSunDir.x, 0.0, uSunDir.z ) + vec3( 1e-4 ) ) ) ), 4.0 ) );
    gl_FragColor.rgb = mix( gl_FragColor.rgb, lkC, lkF ); }
#endif
`;
// low quality (LK_LOW): light and shade only; a highlight just on what shines (uGloss), and no sky to mirror
const LK_LIGHTS = THREE.ShaderChunk.lights_physical_pars_fragment
  .replace("reflectedLight.directSpecular += ( 1.0 - clearcoatDHR ) * irradiance * BRDF_Specular_GGX", "#ifdef LK_LOW\n\t\tif ( uGloss > 0.5 )\n\t\t#endif\n\t\treflectedLight.directSpecular += ( 1.0 - clearcoatDHR ) * irradiance * BRDF_Specular_GGX")
  .replace("#define RE_IndirectSpecular\t\tRE_IndirectSpecular_Physical", "#ifndef LK_LOW\n#define RE_IndirectSpecular\t\tRE_IndirectSpecular_Physical\n#endif");
// the shadow of the sun: nothing to look up where the surface faces away from it, for there it is dark already
const LK_SUNNY = "directLight.color *= all( bvec2( directLight.visible, receiveShadow ) ) ? getShadow( directionalShadowMap";
// at middle quality 9 places in the shadow map instead of 17, weighed so that the edge is just as smooth (a tent of
// two dots wide): on a phone this is a good part of the work for every pixel
const LK_SHADOW = `
#if defined( SHADOWMAP_TYPE_PCF )
  vec2 lkT = 1.0 / shadowMapSize, lkP = shadowCoord.xy * shadowMapSize, lkF = fract( lkP ), lkU = ( floor( lkP ) + 0.5 ) * lkT; float lkZ = shadowCoord.z;
  vec3 lkX = vec3( 1.0 - lkF.x, 1.0, lkF.x ) * 0.5, lkY = vec3( 1.0 - lkF.y, 1.0, lkF.y ) * 0.5;
  shadow = 0.0;
  shadow += lkY.x * dot( lkX, vec3( texture2DCompare( shadowMap, lkU + lkT * vec2( -1.0, -1.0 ), lkZ ), texture2DCompare( shadowMap, lkU + lkT * vec2( 0.0, -1.0 ), lkZ ), texture2DCompare( shadowMap, lkU + lkT * vec2( 1.0, -1.0 ), lkZ ) ) );
  shadow += lkY.y * dot( lkX, vec3( texture2DCompare( shadowMap, lkU + lkT * vec2( -1.0, 0.0 ), lkZ ), texture2DCompare( shadowMap, lkU + lkT * vec2( 0.0, 0.0 ), lkZ ), texture2DCompare( shadowMap, lkU + lkT * vec2( 1.0, 0.0 ), lkZ ) ) );
  shadow += lkY.z * dot( lkX, vec3( texture2DCompare( shadowMap, lkU + lkT * vec2( -1.0, 1.0 ), lkZ ), texture2DCompare( shadowMap, lkU + lkT * vec2( 0.0, 1.0 ), lkZ ), texture2DCompare( shadowMap, lkU + lkT * vec2( 1.0, 1.0 ), lkZ ) ) );
#elif defined( SHADOWMAP_TYPE_PCF_SOFT )`;
THREE.ShaderChunk.shadowmap_pars_fragment = THREE.ShaderChunk.shadowmap_pars_fragment.replace(/#if defined\( SHADOWMAP_TYPE_PCF \)\s+vec2 texelSize[\s\S]*?#elif defined\( SHADOWMAP_TYPE_PCF_SOFT \)/, LK_SHADOW);
// a headlight that is off costs nothing (by day, both are)
const LK_SPOTS = THREE.ShaderChunk.lights_fragment_begin.replace(/(getSpotDirectLightIrradiance\([\s\S]*?RE_Direct\([^;]*;)/, "if ( spotLight.color.r > 0.0 ) {\n\t\t$1\n\t\t}")
  .replace(LK_SUNNY, LK_SUNNY.replace("receiveShadow ) )", "receiveShadow ) ) && dot( geometry.normal, directLight.direction ) > 0.0"));
// a lamp's inside (LK_DEEP): its picture lies a little way behind the glass, so it moves as you go by, but
// for its edge, which stays where the glass is set in the car. Not at low quality.
const deepLamp = () => (SETTINGS.quality === "low" ? undefined : ["LK_DEEP"]);
const LK_DEEP_MAP = `
#ifdef LK_DEEP
  float lkBowl = 1.0;
  {
    vec3 lkP0 = - dFdx( vViewPosition ), lkP1 = - dFdy( vViewPosition ), lkG = cross( lkP0, lkP1 ), lkVv = normalize( vViewPosition ); float lkD2 = max( dot( lkG, lkG ), 1e-20 );
    vec3 lkGn = lkG / sqrt( lkD2 ); float lkC = dot( lkVv, lkGn ); if ( lkC < 0.0 ) { lkGn = - lkGn; lkC = - lkC; }
    vec3 lkS = - ( lkVv - lkGn * lkC ) * 0.017 / max( lkC, 0.35 );
    vec2 lkO = dot( cross( lkS, lkP1 ), lkG ) / lkD2 * dFdx( vUv ) + dot( cross( lkP0, lkS ), lkG ) / lkD2 * dFdy( vUv );
    vec2 lkX = abs( vUv - 0.5 ); lkO = clamp( lkO, - 0.3, 0.3 ) * smoothstep( 0.0, 0.18, 0.5 - max( lkX.x, lkX.y ) );
    vec4 texelColor = mapTexelToLinear( texture2D( map, vUv + lkO ) );
    diffuseColor *= texelColor; lkBowl = texelColor.g;
  }
#else
  #include <map_fragment>
#endif
`;
THREE.MeshStandardMaterial.prototype.onBeforeCompile = function (sh) {
  Object.assign(sh.uniforms, LOOK, this.userData.look || {});
  sh.vertexShader = LK_VERT + sh.vertexShader.replace("#include <project_vertex>", LK_VERT_MAIN + "\n#include <project_vertex>");
  sh.fragmentShader = sh.fragmentShader
    .replace("#include <common>", "#include <common>\n#ifdef LK_WATER\nuniform sampler2D uWaterT;\n#endif\n" + LK_FRAG)
    .replace("vec3 totalEmissiveRadiance = emissive;", "vec3 totalEmissiveRadiance = lkLin( emissive );")
    .replace("#include <envmap_physical_pars_fragment>", THREE.ShaderChunk.envmap_physical_pars_fragment.replace("return PI * envMapColor.rgb * envMapIntensity", "return PI * envMapColor.rgb * 0.3 * uEnvK").replace("return envMapColor.rgb * envMapIntensity", "return envMapColor.rgb * envMapIntensity * uEnvK"))
    .replace("#include <lights_physical_pars_fragment>", LK_LIGHTS).replace("#include <lights_fragment_begin>", LK_SPOTS)
    .replace("#include <map_fragment>", LK_DEEP_MAP).replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n#ifdef LK_DEEP\n  totalEmissiveRadiance *= 0.3 + 0.7 * lkBowl;\n#endif")
    .replace("#include <color_fragment>", "#include <color_fragment>\n" + LK_COLOUR)
    .replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\n" + LK_NORMAL)
    .replace("#include <tonemapping_fragment>", LK_OUT).replace("#include <encodings_fragment>", "")
    .replace("#include <fog_fragment>", LK_FOG);
};

// ---------- materials ----------
// what reflects the sky (paint, glass, chrome, water, ice): the reflection is made per level (lightLook()) and given to
// all of them; they drop out when they are disposed of
const SHINY = new Set();
let envRT = null;
function shiny(m) {
  SHINY.add(m); m.envMap = envRT ? envRT.texture : null;
  m.addEventListener("dispose", () => SHINY.delete(m));
  return m;
}
// a lit material: colour c and three.js options, and of our own: tex (a key of SURFACES), tm (metres per tile), tn
// (relief, 1), round (the tile from all sides), along (its grain runs along z), shine (reflects the sky)
function mat(c, o = {}) {
  const { tex, tm, tn = 1, round, along, shine, def, look, physical, ...rest } = o;
  const m = new THREE[physical ? "MeshPhysicalMaterial" : "MeshStandardMaterial"](Object.assign({ color: c, roughness: 1 }, rest));
  if (def) for (const d of def) m.defines[d] = "";
  if (SETTINGS.quality === "low" && !physical) { m.defines.LK_LOW = ""; }
  if (look) m.userData.look = look;
  const low = "LK_LOW" in m.defines, special = def || rest.map; // (at low quality one shader does for nearly everything: each one more makes the start slower)
  if (tex || (low && !special)) {
    m.defines.LK_TEX = ""; if (round && !low) m.defines.LK_TRI = ""; if (along && !low) m.defines.LK_ALONG = "";
    if (SETTINGS.quality === "low") m.defines.LK_FLAT = ""; // no relief: only light and dark
    m.userData.look = Object.assign({ uTile: { value: tex ? surface(tex) : blankTile() }, uTileM: { value: tm || (tex ? SURFACES[tex].m : 1) }, uTileN: { value: tn } }, look);
  }
  if (low) m.userData.look = Object.assign({ uGloss: { value: shine || m.roughness < 0.6 ? 1 : 0 }, uAlong: { value: along ? 1 : 0 } }, m.userData.look);
  return shine ? shiny(m) : m;
}
let blankTex = null;
const blankTile = () => blankTex || (blankTex = dataTex(new Uint8Array(16).fill(128), 2, 2, true));
// open water: ripples that run over it, the sky mirrored in it
const waterMat = (c, o = {}) => mat(c, Object.assign({ roughness: 0.12, shine: true, def: ["LK_WATER"], look: { uWaterT: { value: surface("water") } }, side: THREE.DoubleSide }, o));

// ---------- the sky ----------
// One shader for the sky you see and for what shiny things reflect of it: from the fog's colour at the horizon up to
// `top`, a glow round the sun, and high thin clouds that drift with the wind.
const SKY_FN = `
uniform vec3 uHor; uniform vec3 uTop; uniform vec3 uGlow; uniform float uGlowK; uniform vec3 uSunDir; uniform vec3 uCloudC; uniform float uCloud; uniform float uTime; uniform float uHaze; uniform sampler2D uNoise;
varying vec3 vDir;
vec3 skyAt( vec3 d ) {
  float up = max( d.y, 0.0 ), hs = max( 0.0, dot( normalize( vec3( d.x, 0.0, d.z ) + vec3( 1e-4 ) ), normalize( vec3( uSunDir.x, 0.0, uSunDir.z ) + vec3( 1e-4 ) ) ) );
  vec3 hor = mix( uHor, uGlow, uGlowK * pow( hs, 4.0 ) );
  vec3 c = mix( hor, uTop, pow( smoothstep( 0.0, 0.75, up ), 0.62 ) );
  c = mix( c, uGlow, uGlowK * 0.6 * pow( max( 0.0, dot( d, uSunDir ) ), 14.0 ) );
  vec2 p = d.xz / ( up + 0.16 ) * 0.09 + vec2( uTime * 0.0011, uTime * 0.0007 );
  float n = texture2D( uNoise, p ).r * 0.62 + texture2D( uNoise, p * 3.7 + 0.3 ).g * 0.38;
  float k = smoothstep( 0.62 - 0.3 * uCloud, 0.86 - 0.24 * uCloud, n ) * smoothstep( 0.02, 0.22, up ) * min( 1.0, uCloud * 1.3 );
  return mix( mix( c, uCloudC * ( 0.86 + 0.2 * n ), k * 0.8 ), hor, uHaze * ( 1.0 - 0.3 * smoothstep( 0.3, 1.0, up ) ) ); // in a bank of fog no more than a lighter grey overhead
}
`;
const SKY_VERT = "varying vec3 vDir;\nvoid main() { vDir = position; gl_Position = ( projectionMatrix * modelViewMatrix * vec4( position, 1.0 ) ).xyww; gl_Position.z *= 0.999999; }"; // as far away as can be: only where nothing else is
let skyU = null; // the sky's uniforms of this level
function skyColours() {
  if (LOOK.uNoise.value) sharp(LOOK.uNoise.value); else makeNoise();
  const hex = (c) => new THREE.Color(c), day = T.winter ? 0x7fa3c8 : T.autumn ? 0x6f95b8 : 0x3d82c9;
  const top = T.dome ? T.dome[0] : T.stars ? 0x03081a : T.overcast ? 0x8292a0 : T.lamps ? 0x4b5a8e : day;
  const glow = T.dome ? T.dome[1] : T.stars ? 0x1c2c50 : T.overcast ? 0xd3dadd : T.lamps ? 0xffb073 : 0xfff3d8;
  const cloud = T.stars ? 0x18233c : T.overcast ? 0xa9b4bb : T.lamps ? 0xf0b596 : 0xffffff;
  const S = LOOK.uSunDir.value.set(...(T.sunAt || [-40, 70, -30])).normalize();
  LOOK.uGlow.value.copy(hex(glow)); LOOK.uGlowK.value = T.stars ? 0.5 : T.lamps || T.dome ? 0.75 : T.overcast ? 0.2 : 0.35;
  skyU = { uHor: { value: hex(T.sky) }, uTop: { value: hex(top) }, uGlow: LOOK.uGlow, uGlowK: LOOK.uGlowK, uSunDir: { value: S }, uCloudC: { value: hex(cloud) },
    uCloud: { value: T.overcast ? 1 : T.clouds || 0 }, uTime: LOOK.uTime, uHaze: { value: typeof fogNow === "undefined" ? 0 : fogNow.haze }, uNoise: LOOK.uNoise };
}
function skyDome() {
  const m = new THREE.ShaderMaterial({ uniforms: skyU, vertexShader: SKY_VERT, side: THREE.BackSide, fog: false, depthWrite: false,
    fragmentShader: SKY_FN + "void main() { gl_FragColor = vec4( skyAt( normalize( vDir ) ), 1.0 ); }" });
  const d = new THREE.Mesh(new THREE.SphereGeometry(640, 32, 20), m); d.renderOrder = 3; d.name = "skyDome"; d.frustumCulled = false;
  return d;
}
// the level's light: the lamps' colours, and what the sky looks like in a car's paint (made once per level; not at low
// picture quality), with the land below the horizon and the forest's edge along it
function lightLook() {
  const lin = (c, hex) => c.setHex(hex).convertSRGBToLinear();
  lin(hemi.color, T.hemi[0]); lin(hemi.groundColor, T.hemi[1]); lin(sun.color, T.sun[0]);
  LIGHT.hemi = T.stars ? 2.3 : T.lamps ? 1.75 : 1.3; LIGHT.sun = T.stars ? 1.7 : T.overcast ? 1.6 : T.lamps ? 2.9 : 2.7;
  LOOK.uExp.value = T.winter && !T.stars ? 0.74 : 0.86;
  LOOK.uSunCol.value.copy(sun.color).multiplyScalar(T.sun[1] * LIGHT.sun);
  if (envRT) { envRT.dispose(); envRT = null; }
  if (SETTINGS.quality !== "low") {
    const s = new THREE.Scene(), land = new THREE.Color(T.road).lerp(new THREE.Color(T.ground), 0.35).convertSRGBToLinear().multiplyScalar(T.stars ? 0.08 : 0.55), wood = new THREE.Color(T.winter ? 0x4a5a58 : 0x272f24).convertSRGBToLinear().multiplyScalar(T.stars ? 0.08 : 0.6);
    const m = new THREE.ShaderMaterial({ uniforms: Object.assign({ uLand: { value: land }, uWood: { value: wood }, uForest: { value: T.forest ? 1 : 0 }, uSunK: { value: T.stars || T.overcast ? 0 : 1 } }, skyU), vertexShader: SKY_VERT, side: THREE.BackSide, fog: false, depthWrite: false,
      fragmentShader: SKY_FN + `uniform vec3 uLand; uniform vec3 uWood; uniform float uForest; uniform float uSunK;
void main() {
  vec3 d = normalize( vDir ), c = pow( skyAt( d ), vec3( 2.2 ) ) * 1.35;
  c += uSunK * vec3( 9.0, 8.0, 6.2 ) * smoothstep( 0.992, 0.998, dot( d, uSunDir ) );
  float a = atan( d.z, d.x ), h = 0.1 + 0.05 * sin( a * 9.0 ) + 0.04 * sin( a * 23.0 + 1.0 );
  c = mix( c, uWood, uForest * smoothstep( h + 0.03, h - 0.03, d.y ) );
  c = mix( c, uLand, smoothstep( 0.02, -0.04, d.y ) );
  gl_FragColor = vec4( c, 1.0 );
  #include <encodings_fragment>
}` });
    const ball = new THREE.Mesh(new THREE.SphereGeometry(50, 32, 20), m); s.add(ball);
    const gen = new THREE.PMREMGenerator(renderer); envRT = gen.fromScene(s, 0, 1, 100); gen.dispose(); m.dispose(); ball.geometry.dispose();
  }
  for (const m of SHINY) { m.envMap = envRT ? envRT.texture : null; m.needsUpdate = true; }
}
// every frame: time for the wind and the water, and how much of the sky is mirrored (little in a tunnel)
function stepLook(t, ms, dark) { LOOK.uTime.value = t % 3600; LOOK.uWindK.value = Math.min(1, 0.12 + ms * 0.05); LOOK.uEnvK.value = 1 - 0.85 * dark; }

// a fair-weather cloud: a heap of soft puffs, lit from above and grey underneath; a few kinds, painted once
let cloudTex = null;
function cloudSprites() {
  if (cloudTex) return cloudTex;
  const r = ownRnd(1234);
  return (cloudTex = [0, 1, 2, 3].map(() => {
    const w = 512, h = 256, cv = document.createElement("canvas"); cv.width = w; cv.height = h;
    const g = cv.getContext("2d"), puffs = [];
    for (let i = 0; i < 120; i++) { const u = r() * 2 - 1, top = (1 - u * u) ** 0.8 * (0.55 + 0.45 * Math.sin(u * 5 + r())), v = r(); puffs.push([w / 2 + u * w * 0.36, h * 0.72 - v * top * h * 0.42, 14 + r() * 32 * (1.1 - Math.abs(u)), v]); }
    puffs.sort((a, b) => b[1] - a[1]).reverse();
    for (const [x, y, s, v] of puffs) {
      const lit = Math.round(188 + 67 * Math.min(1, v * 1.3)), e = g.createRadialGradient(x - s * 0.25, y - s * 0.35, 0, x, y, s);
      e.addColorStop(0, `rgba(${lit},${lit},${Math.min(255, lit + 4)},0.62)`); e.addColorStop(0.55, `rgba(${lit - 10},${lit - 8},${lit},0.32)`); e.addColorStop(1, `rgba(${lit - 20},${lit - 14},${lit},0)`);
      g.fillStyle = e; g.fillRect(x - s, y - s, s * 2, s * 2);
    }
    return new THREE.CanvasTexture(cv);
  }));
}
// a soft round spot (dust, smoke, the shadow under a car)
let softTex = null;
function softSpot() {
  if (softTex) return softTex;
  const S = 64, n = cloudNoise(S, 4, 4, 5), px = new Uint8Array(S * S * 4);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const i = y * S + x, d = Math.hypot(x - 31.5, y - 31.5) / 32, a = Math.max(0, 1 - d) ** 1.4 * (0.45 + 1.1 * n[i]); px.set([255, 255, 255, Math.min(255, a * 255)], i * 4); }
  return (softTex = dataTex(px, S, S));
}

// the inside of a round lamp behind clear glass (LK_DEEP): a chrome bowl with the bulb in its middle, dark round its edge
let lensT = null;
function lensTex() {
  if (lensT) return lensT;
  const S = 128, px = new Uint8Array(S * S * 4), up = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const u = (x - 63.5) / 64, w = (y - 63.5) / 64, d = Math.hypot(u, w), a = Math.atan2(w, u);
    let v = 178 + 52 * w - 46 * Math.exp(-(((d - 0.5) / 0.12) ** 2)) + 12 * Math.sin(a * 24) * up(0.28, 0.5, d); // the bowl: the sky above in it, a darker ring, fine facets
    v = v * up(0.2, 0.27, d) + 104 * (1 - up(0.2, 0.27, d)); v += (255 - v) * (1 - up(0.1, 0.17, d)); v *= 1 - 0.62 * up(0.84, 1.0, d);
    v = Math.min(255, Math.max(0, v)); px.set([v, v, Math.min(255, v * 1.04), 255], (y * S + x) * 4);
  }
  return (lensT = dataTex(px, S, S));
}
// the shadow under a car: dark in the middle, soft towards its edge
let underT = null;
function underTex() {
  if (underT) return underT;
  const S = 64, px = new Uint8Array(S * S * 4), e = (v) => Math.min(1, Math.max(0, (1 - Math.abs(v / 31.5 - 1)) * 3.2));
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) px[(y * S + x) * 4 + 3] = 255 * (e(x) * e(y)) ** 1.5;
  return (underT = dataTex(px, S, S));
}

// ---------- leaves, needles and grass ----------
// Painted on a see-through canvas; the colour is spread under the see-through parts, so no dark rim shows round a leaf
// from far away. `coverage`: the alpha is raised a little, because small leaves fade out in the distance.
function leafTex(w, h, paint, seed, repeat) {
  const cv = document.createElement("canvas"); cv.width = w; cv.height = h;
  const g = cv.getContext("2d", { willReadFrequently: true }), r = ownRnd(seed); paint(g, r);
  return dataTex(leafData(g, w, h), w, h, repeat);
}
function leafData(g, w, h) {
  const d = g.getImageData(0, 0, w, h).data, out = new Uint8Array(w * h * 4); let R = 0, G = 0, B = 0, n = 0;
  for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 128) { R += d[i]; G += d[i + 1]; B += d[i + 2]; n++; }
  R /= n || 1; G /= n || 1; B /= n || 1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const s = (y * w + x) * 4, o = ((h - 1 - y) * w + x) * 4, a = d[s + 3];
    out.set(a > 40 ? [d[s], d[s + 1], d[s + 2], Math.min(255, a * 1.3)] : [R, G, B, a], o);
  }
  return out;
}
const FOLIAGE = {
  // a skirt of drooping spruce branches: the trunk at the top, the tips at the ragged bottom; snow: lying on them
  spruce: (snow) => leafTex(512, 512, (g, r) => {
    g.fillStyle = snow ? "#26382c" : "#17301d"; g.fillRect(0, 0, 512, 150);
    for (let k = 0; k < 5; k++) for (let i = 0; i < 10; i++) {
      const x0 = r() * 512, L = 512 * (0.66 + r() * 0.32), lean = (r() - 0.5) * 90, f = 0.55 + k * 0.13 + r() * 0.12, wh = 0.6 + r() * 0.6;
      // a branch hangs down with twigs to both sides, each twig thick with needles
      for (let y = r() * 12; y < L; y += 7 + r() * 7) {
        const u = y / L, x = x0 + lean * u * u, l = (8 + 46 * Math.sin(Math.min(1, u * 1.15) * Math.PI * 0.82)) * wh * (0.55 + r() * 0.7), side = r() < 0.5 ? -1 : 1;
        const a = 0.55 + r() * 0.75, v = (0.75 + r() * 0.4) * f, white = snow && k > 1 && r() < 0.5;
        for (let q = 0; q < l; q += 2.4) {
          const px = x + side * Math.cos(a) * q, py = y + Math.sin(a) * q + q * q * 0.004, w = 6.5 * (1 - q / l * 0.6);
          g.strokeStyle = white ? `rgb(${215 + r() * 34},${224 + r() * 26},${236 + r() * 18})` : `rgb(${58 * v},${84 * v},${50 * v})`; g.lineWidth = 1.4;
          for (const ox of [-512, 0, 512]) { if (px + ox < -9 || px + ox > 521) continue; g.beginPath(); g.moveTo(px + ox - w * 0.7, py + w * (0.2 + r() * 0.5)); g.lineTo(px + ox, py); g.lineTo(px + ox + w * 0.7, py + w * (0.2 + r() * 0.5)); g.stroke(); }
        }
      }
    }
  }, 71, true),
  // a clump of pine needles in tufts
  pine: () => leafTex(256, 256, (g, r) => {
    for (let i = 0; i < 74; i++) {
      const a = r() * 6.28, d = Math.sqrt(r()) * 92, x = 128 + Math.cos(a) * d, y = 128 + Math.sin(a) * d * 0.86, v = 0.62 + 0.5 * (i / 74) + r() * 0.2;
      for (let n = 0; n < 24; n++) { const b = r() * 6.28, l = 13 + r() * 14; g.strokeStyle = `rgb(${58 * v},${98 * v},${56 * v})`; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(b) * l, y + Math.sin(b) * l); g.stroke(); }
    }
  }, 72),
  // small birch leaves on thin twigs, light grey: the tree's own colour goes over them
  birch: () => leafTex(256, 256, (g, r) => {
    for (let i = 0; i < 520; i++) {
      const a = r() * 6.28, d = Math.sqrt(r()) * 112, x = 128 + Math.cos(a) * d, y = 128 + Math.sin(a) * d, v = Math.round(130 + 110 * (i / 520) * (0.7 + r() * 0.45)), s = 5 + r() * 5;
      g.fillStyle = `rgb(${v},${v},${v * 0.9})`; g.save(); g.translate(x, y); g.rotate(r() * 6.28); g.beginPath(); g.moveTo(-s, 0); g.quadraticCurveTo(0, -s * 0.85, s, 0); g.quadraticCurveTo(0, s * 0.85, -s, 0); g.fill(); g.restore();
    }
  }, 73),
  // bare birch twigs in the winter
  twigs: () => leafTex(256, 256, (g, r) => {
    const grow = (x, y, a, l, w) => {
      if (w < 0.7) return;
      const x1 = x + Math.cos(a) * l, y1 = y + Math.sin(a) * l, v = 178 - w * 14; g.strokeStyle = `rgb(${v},${v * 0.86},${v * 0.8})`; g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.lineTo(x1, y1); g.stroke();
      for (let i = 0; i < 3; i++) grow(x + (x1 - x) * (0.45 + r() * 0.55), y + (y1 - y) * (0.45 + r() * 0.55), a + (r() - 0.5) * 1.5, l * (0.62 + r() * 0.2), w * 0.74);
    };
    for (let i = 0; i < 5; i++) grow(128, 250, -Math.PI / 2 + (i - 2) * 0.32, 78, 3);
  }, 74),
  // a tuft of grass blades, light grey-green for its own colour
  grass: () => leafTex(256, 128, (g, r) => {
    for (let i = 0; i < 120; i++) {
      const x = 22 + r() * 212, l = 40 + r() * 82, b = (r() - 0.5) * 62, w = 2.4 + r() * 3, v = 140 + 110 * (i / 120), e = g.createLinearGradient(0, 128, 0, 128 - l);
      e.addColorStop(0, `rgb(${v * 0.75},${v * 0.75},${v * 0.62})`); e.addColorStop(1, `rgb(${v},${v},${v * 0.82})`); g.fillStyle = e;
      g.beginPath(); g.moveTo(x - w, 128); g.quadraticCurveTo(x + b * 0.25, 128 - l * 0.6, x + b, 128 - l); g.quadraticCurveTo(x + b * 0.25 + w, 128 - l * 0.55, x + w, 128); g.fill();
    }
  }, 75),
  // wild flowers in the grass: white daisies, buttercups and bluebells on green stalks
  flowers: () => leafTex(256, 128, (g, r) => {
    for (let i = 0; i < 26; i++) {
      const x = 16 + r() * 224, l = 45 + r() * 68, b = (r() - 0.5) * 26; g.strokeStyle = "#5f8f3e"; g.lineWidth = 2.2; g.beginPath(); g.moveTo(x, 128); g.quadraticCurveTo(x, 128 - l * 0.6, x + b, 128 - l); g.stroke();
      const c = ["#ffffff", "#ffd92e", "#7c8cf0", "#ffffff", "#f2a5cf"][i % 5]; g.fillStyle = c;
      for (let p = 0; p < 7; p++) { const a = p * 0.9; g.beginPath(); g.ellipse(x + b + Math.cos(a) * 4, 128 - l + Math.sin(a) * 4, 3.8, 2.4, a, 0, 6.3); g.fill(); }
      g.fillStyle = c === "#ffd92e" ? "#e09a10" : "#ffce2e"; g.beginPath(); g.arc(x + b, 128 - l, 2.6, 0, 6.3); g.fill();
    }
  }, 76),
  // apple blossom: white flowers, pink at the back, a few young leaves between them
  blossom: () => leafTex(256, 256, (g, r) => {
    for (let i = 0; i < 330; i++) {
      const a = r() * 6.28, d = Math.sqrt(r()) * 110, x = 128 + Math.cos(a) * d, y = 128 + Math.sin(a) * d, v = 0.72 + 0.28 * i / 330;
      if (i % 5 === 0) { g.fillStyle = `rgb(${130 * v},${168 * v},${74 * v})`; g.beginPath(); g.ellipse(x, y, 9, 4.5, r() * 6, 0, 6.3); g.fill(); continue; }
      const pink = r(); g.fillStyle = `rgb(${255 * v},${(232 - pink * 34) * v + 12},${(238 - pink * 18) * v + 8})`;
      for (let p = 0; p < 5; p++) { const b = p * 1.257 + i; g.beginPath(); g.ellipse(x + Math.cos(b) * 4.6, y + Math.sin(b) * 4.6, 4.8, 3.6, b, 0, 6.3); g.fill(); }
      g.fillStyle = "#e8c85a"; g.beginPath(); g.arc(x, y, 1.8, 0, 6.3); g.fill();
    }
  }, 79),
  // rape in flower: green stalks with grey-green leaves low down, a loose head of yellow flowers on top
  rape: () => leafTex(256, 256, (g, r) => {
    for (let i = 0; i < 30; i++) {
      const x = 18 + r() * 220, l = 150 + r() * 92, b = (r() - 0.5) * 30, v = 0.7 + 0.35 * i / 30; g.strokeStyle = `rgb(${112 * v},${146 * v},${58 * v})`; g.lineWidth = 3.4; g.beginPath(); g.moveTo(x, 256); g.quadraticCurveTo(x, 256 - l * 0.6, x + b, 256 - l); g.stroke();
      for (let q = 0; q < 4; q++) { g.fillStyle = `rgb(${98 * v},${134 * v},${76 * v})`; g.save(); g.translate(x + b * q * 0.1, 246 - q * 24); g.rotate((r() - 0.5) * 2.6); g.beginPath(); g.ellipse(0, -10, 5, 14, 0, 0, 6.3); g.fill(); g.restore(); }
      for (let q = 0; q < 26; q++) { const u = r(), fx = x + b * (1 - u * 0.35) + (r() - 0.5) * (12 + u * 16), fy = 256 - l + u * 62 - 5; g.fillStyle = r() < 0.3 ? `rgb(${214 * v},${180 * v},18)` : `rgb(${Math.min(255, 268 * v)},${Math.min(236, 236 * v)},${34 * v})`; g.beginPath(); g.arc(fx, fy, 3 + r() * 2.4, 0, 6.3); g.fill(); }
    }
  }, 80),
  // a lupin's spike: rows of small flowers, light grey for its own colour
  lupin: () => leafTex(64, 256, (g, r) => {
    for (let y = 250; y > 8; y -= 6) { const u = (250 - y) / 242, w = 24 * (1 - u) ** 0.6 + 3; for (let i = 0; i < 9; i++) { const x = 32 + (r() * 2 - 1) * w, v = 150 + 100 * r() * (1 - Math.abs(x - 32) / 40); g.fillStyle = `rgb(${v},${v},${v})`; g.beginPath(); g.ellipse(x, y, 5.5, 4, r() * 3, 0, 6.3); g.fill(); } }
  }, 77),
  // a lupin's leaves (and any low green bush): fingers spread like a hand
  hands: () => leafTex(256, 128, (g, r) => {
    for (let i = 0; i < 46; i++) { const x = 20 + r() * 216, y = 125 - r() * 90, v = 0.6 + 0.6 * (i / 46); for (let p = 0; p < 8; p++) { const a = p * 0.785 + r() * 0.3, l = 11 + r() * 8; g.fillStyle = `rgb(${78 * v},${132 * v},${62 * v})`; g.beginPath(); g.ellipse(x + Math.cos(a) * l * 0.55, y + Math.sin(a) * l * 0.45, l * 0.6, 2.6, a, 0, 6.3); g.fill(); } }
  }, 78)
};
const foliageTex = {};
// Those with a photographed picture (vendor/textures/leaf_*.webp, made by tools/foliage.py in the same layout) get it
// as soon as it has loaded; the drawn one stands in until then.
const LEAF_PHOTOS = ["spruce", "sprucesnow", "pine", "birch", "grass"];
function foliage(k, arg) {
  const key = k + (arg || ""); if (foliageTex[key]) return foliageTex[key];
  const tex = (foliageTex[key] = FOLIAGE[k](arg));
  if (LEAF_PHOTOS.includes(key)) {
    const im = new Image();
    im.onload = () => {
      const cv = document.createElement("canvas"), w = (cv.width = im.width), h = (cv.height = im.height), g = cv.getContext("2d", { willReadFrequently: true }); g.drawImage(im, 0, 0);
      tex.image = { data: leafData(g, w, h), width: w, height: h }; tex.needsUpdate = true; tex.photo = w;
    };
    coming(im); im.src = `vendor/textures/leaf_${arg ? k + "_" + arg : k}.webp`;
  }
  return tex;
}
// the material of leaves: cut out by the texture, light shining through, moving in the wind (sway: how much), and with
// near (metres) shrinking away into the distance
function leafMat(k, c, { arg, sway = 0.1, near = 0, rough = 0.85 } = {}) {
  const def = ["LK_LEAF"]; if (sway) def.push("LK_SWAY"); if (near) def.push("LK_NEAR");
  return mat(c, { map: foliage(k, arg), alphaTest: 0.42, side: THREE.DoubleSide, roughness: rough, def, look: { uSway: { value: sway }, uNear: near.value ? near : { value: near || 1e6 } } });
}
// the shadow of leaves is cut out too
const leafShadow = (k, arg) => new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: foliage(k, arg), alphaTest: 0.42, side: THREE.DoubleSide });

// ---------- shapes ----------
// several geometries as one (position, normal, uv and, when given, a colour each)
function mergeGeo(list) {
  const pos = [], nor = [], uv = [], col = [];
  for (const it of list) {
    const [g0, c] = Array.isArray(it) ? it : [it], g = g0.index ? g0.toNonIndexed() : g0, P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, k = c != null ? new THREE.Color(c) : null;
    for (let i = 0; i < P.count; i++) { pos.push(P.getX(i), P.getY(i), P.getZ(i)); nor.push(N.getX(i), N.getY(i), N.getZ(i)); uv.push(U ? U.getX(i) : 0, U ? U.getY(i) : 0); if (k) col.push(k.r, k.g, k.b); else col.push(1, 1, 1); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  return g;
}
// a thing that stands still, made of many small boxes, as one mesh per material: far fewer things to draw. Tilted parts
// with a tile (a roof) stay as they are, since the tile lies along the thing's own axes. Do it before adding a flag.
function fuse(group) {
  const by = new Map(), inv = new THREE.Matrix4();
  group.updateMatrixWorld(true); inv.copy(group.matrixWorld).invert();
  group.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh || o.children.length || Array.isArray(o.material) || (o.rotation.x || o.rotation.z) && o.material.defines && "LK_TEX" in o.material.defines) return;
    const k = o.material.uuid + o.castShadow + o.receiveShadow; if (by.has(k)) by.get(k).push(o); else by.set(k, [o]);
  });
  for (const l of by.values()) {
    if (l.length < 2 || l[0].material.vertexColors) continue;
    const m = new THREE.Mesh(mergeGeo(l.map((o) => o.geometry.clone().applyMatrix4(inv.clone().multiply(o.matrixWorld)))), l[0].material);
    m.castShadow = l[0].castShadow; m.receiveShadow = l[0].receiveShadow;
    for (const o of l) { o.parent.remove(o); o.geometry.dispose(); }
    group.add(m);
  }
  return group;
}
// normals that are smooth over a gentle curve and sharp at an edge (more than `deg` degrees); in a gridGeo() (userData.even)
// a sliver a few millimetres high, whose own direction says nothing, takes that of its biggest neighbour
function creaseNormals(g, deg = 40) {
  const p = g.attributes.position.array, n = p.length / 9, cos = Math.cos(deg * Math.PI / 180), fn = new Float32Array(n * 3), at = new Map(), key = new Array(n * 3);
  for (let f = 0; f < n; f++) {
    const o = f * 9, ax = p[o + 3] - p[o], ay = p[o + 4] - p[o + 1], az = p[o + 5] - p[o + 2], bx = p[o + 6] - p[o], by = p[o + 7] - p[o + 1], bz = p[o + 8] - p[o + 2];
    fn[f * 3] = ay * bz - az * by; fn[f * 3 + 1] = az * bx - ax * bz; fn[f * 3 + 2] = ax * by - ay * bx; // as long as the face is big
    for (let v = 0; v < 3; v++) { const q = o + v * 3, k = Math.round(p[q] * 2000) + "," + Math.round(p[q + 1] * 2000) + "," + Math.round(p[q + 2] * 2000); key[f * 3 + v] = k; const l = at.get(k); if (l) l.push(f); else at.set(k, [f]); }
  }
  const out = new Float32Array(p.length), len = (f) => Math.hypot(fn[f * 3], fn[f * 3 + 1], fn[f * 3 + 2]) || 1;
  if (g.userData.even) {
    const own = fn.slice(), size = (f) => Math.hypot(own[f * 3], own[f * 3 + 1], own[f * 3 + 2]);
    for (let f = 0; f < n; f++) {
      const o = f * 9; let long = 0; for (let v = 0; v < 3; v++) { const a = o + v * 3, b = o + (v + 1) % 3 * 3; long = Math.max(long, Math.hypot(p[a] - p[b], p[a + 1] - p[b + 1], p[a + 2] - p[b + 2])); }
      if (size(f) > long * 0.006) continue;
      let big = f; for (let v = 0; v < 3; v++) for (const h of at.get(key[f * 3 + v])) if (size(h) > size(big)) big = h;
      const s = 1e-6 / (size(big) || 1); for (let j = 0; j < 3; j++) fn[f * 3 + j] = own[big * 3 + j] * s;
    }
  }
  for (let f = 0; f < n; f++) {
    const lf = len(f);
    for (let v = 0; v < 3; v++) {
      let x = 0, y = 0, z = 0;
      for (const h of at.get(key[f * 3 + v])) if ((fn[f * 3] * fn[h * 3] + fn[f * 3 + 1] * fn[h * 3 + 1] + fn[f * 3 + 2] * fn[h * 3 + 2]) / (lf * len(h)) >= cos) { x += fn[h * 3]; y += fn[h * 3 + 1]; z += fn[h * 3 + 2]; }
      const l = Math.hypot(x, y, z) || 1; out.set([x / l, y / l, z / l], (f * 3 + v) * 3);
    }
  }
  g.setAttribute("normal", new THREE.BufferAttribute(out, 3));
  return g;
}
// cuts every triangle until no edge is longer than `max` (an edge two triangles share is cut in the same place)
function fineGeo(g0, max) {
  const g = g0.index ? g0.toNonIndexed() : g0, p = g.attributes.position.array, out = [], stack = [];
  for (let i = 0; i < p.length; i += 9) stack.push([[p[i], p[i + 1], p[i + 2]], [p[i + 3], p[i + 4], p[i + 5]], [p[i + 6], p[i + 7], p[i + 8]]]);
  const d2 = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2, m2 = max * max;
  while (stack.length) {
    const [a, b, c] = stack.pop(), ab = d2(a, b), bc = d2(b, c), ca = d2(c, a), m = Math.max(ab, bc, ca);
    if (m <= m2) { out.push(...a, ...b, ...c); continue; }
    const mid = (u, v) => [(u[0] + v[0]) / 2, (u[1] + v[1]) / 2, (u[2] + v[2]) / 2];
    if (m === ab) { const q = mid(a, b); stack.push([a, q, c], [q, b, c]); } else if (m === bc) { const q = mid(b, c); stack.push([a, b, q], [a, q, c]); } else { const q = mid(c, a); stack.push([a, b, q], [q, b, c]); }
  }
  const r = new THREE.BufferGeometry(); r.setAttribute("position", new THREE.Float32BufferAttribute(out, 3));
  return r;
}
// cuts every triangle along the planes of a grid with cells of `step` metres: even pieces, however long and thin they were
function gridGeo(g0, step) {
  const p = (g0.index ? g0.toNonIndexed() : g0).attributes.position.array, out = [];
  for (let i = 0; i < p.length; i += 9) {
    let polys = [[0, 3, 6].map((k) => [p[i + k], p[i + k + 1], p[i + k + 2]])];
    for (let axis = 0; axis < 3; axis++) {
      const next = [];
      for (let P of polys) {
        const at = P.map((v) => v[axis]), hi = Math.max(...at);
        for (let c = (Math.floor(Math.min(...at) / step + 1e-6) + 1) * step; c < hi - 1e-6 && P.length > 2; c += step) {
          const low = [], high = [];
          P.forEach((a, k) => {
            const b = P[(k + 1) % P.length], da = Math.abs(a[axis] - c) < 1e-7 ? 0 : a[axis] - c, db = Math.abs(b[axis] - c) < 1e-7 ? 0 : b[axis] - c; if (da <= 0) low.push(a); if (da >= 0) high.push(a);
            if (da * db < 0) { const f = da / (da - db), m = a.map((v, j) => (j === axis ? c : v + (b[j] - v) * f)); low.push(m); high.push(m); }
          });
          if (low.length > 2) next.push(low); P = high;
        }
        if (P.length > 2) next.push(P);
      }
      polys = next;
    }
    for (const P of polys) for (let k = 1; k < P.length - 1; k++) out.push(...P[0], ...P[k], ...P[k + 1]);
  }
  const r = new THREE.BufferGeometry(); r.setAttribute("position", new THREE.Float32BufferAttribute(out, 3)); r.userData.even = true; return r;
}
// a box with rounded edges (radius r), one step of rounding: small parts of a car, furniture, people's boxes
function roundBox(w, h, l, r = 0.02) {
  r = Math.min(r, w * 0.45, h * 0.45, l * 0.45);
  const g = new THREE.BoxGeometry(w, h, l, 3, 3, 3), p = g.attributes.position, n = g.attributes.normal, H = [w / 2, h / 2, l / 2];
  for (let i = 0; i < p.count; i++) {
    const v = [p.getX(i), p.getY(i), p.getZ(i)].map((c, k) => (Math.abs(Math.abs(c) - H[k]) < 1e-5 ? c : Math.sign(c) * (H[k] - r)));
    const c = v.map((q, k) => Math.max(-(H[k] - r), Math.min(H[k] - r, q))), d = v.map((q, k) => q - c[k]), L = Math.hypot(...d) || 1;
    p.setXYZ(i, c[0] + d[0] / L * r, c[1] + d[1] / L * r, c[2] + d[2] / L * r); n.setXYZ(i, d[0] / L, d[1] / L, d[2] / L);
  }
  return g;
}
// a ball stretched to rx, ry, rz round (x, y, z); a limb from radius r0 at the top to r1 at the bottom, h long, with round ends
const ball = (rx, ry, rz, x = 0, y = 0, z = 0, seg = 14) => { const g = new THREE.SphereGeometry(1, seg, Math.ceil(seg * 0.7)); g.scale(rx, ry, rz); g.translate(x, y, z); return g; };
function limb(r0, r1, h, x = 0, y = 0, z = 0, seg = 9) {
  const pts = []; for (let i = 0; i <= 3; i++) { const a = -Math.PI / 2 + i * Math.PI / 6; pts.push(new THREE.Vector2(Math.cos(a) * r1 + 1e-4, -h / 2 + r1 + Math.sin(a) * r1)); }
  for (let i = 0; i <= 3; i++) { const a = i * Math.PI / 6; pts.push(new THREE.Vector2(Math.cos(a) * r0 + 1e-4, h / 2 - r0 + Math.sin(a) * r0)); }
  const g = new THREE.LatheGeometry(pts, seg); g.translate(x, y, z); return g;
}
// a boulder about 1 in radius: a ball pushed in and out by smooth noise, with some flat sides
function boulderGeo(detail = 3, seed = 3, rough = 0.34) {
  const g = new THREE.IcosahedronGeometry(1, detail), p = g.attributes.position, v = new THREE.Vector3(), r = ownRnd(seed * 991), cuts = Array.from({ length: 7 }, () => [new THREE.Vector3(r() - 0.5, r() - 0.4, r() - 0.5).normalize(), 0.72 + r() * 0.2]);
  for (let i = 0; i < p.count; i++) {
    v.set(p.getX(i), p.getY(i), p.getZ(i)).normalize();
    let k = 1 + rough * 0.5 * (Math.sin(v.x * 3.1 + seed) * Math.cos(v.z * 2.7 - seed) + 0.5 * Math.sin(v.y * 5.3 + v.x * 4.1 + seed));
    for (const [n, d] of cuts) { const q = v.dot(n) * k; if (q > d) k *= (d + (q - d) * 0.25) / q; }
    p.setXYZ(i, v.x * k, v.y * k, v.z * k);
  }
  return creaseNormals(g, 34);
}
// leaves on cards: n cards round the middle of an egg-shaped crown (rx, ry), each `size` wide, their light falling
// as on the crown as a whole; from a list of crowns [x, y, z, rx, ry, n, size]
function crownGeo(crowns, seed) {
  const r = ownRnd(seed), pos = [], nor = [], uv = [];
  const e = new THREE.Euler(), a = new THREE.Vector3();
  for (const [cx, cy, cz, rx, ry, n, size] of crowns) for (let i = 0; i < n; i++) {
    const y = 1 - 2 * (i + 0.5) / n, t = i * 2.39996, q = Math.sqrt(1 - y * y), k = 0.5 + 0.28 * r(), ox = cx + Math.cos(t) * q * rx * k, oy = cy + y * ry * k, oz = cz + Math.sin(t) * q * rx * k, s = size * (0.8 + 0.4 * r()) / 2;
    e.set((r() - 0.5) * 1.3, r() * 6.28, (r() - 0.5) * 1.3);
    const c = [[-s, -s, 0, 0], [s, -s, 1, 0], [s, s, 1, 1], [-s, s, 0, 1]].map(([x, yy, u, v]) => { a.set(x, yy, 0).applyEuler(e); return [ox + a.x, oy + a.y, oz + a.z, u, v]; });
    for (const j of [0, 1, 2, 0, 2, 3]) { const [x, yy, z, u, v] = c[j]; pos.push(x, yy, z); uv.push(u, v); a.set((x - cx) / rx, (yy - cy) / ry + 0.25, (z - cz) / rx).normalize(); nor.push(a.x, a.y, a.z); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  return g;
}
// a spruce's needles: `tiers` skirts of drooping branches from y0 up to y1, the lowest r0 wide, ragged at the edge
function spruceGeo(y0, y1, r0, tiers, seg, seed, plain) {
  const r = ownRnd(seed), pos = [], nor = [], uv = [], idx = [];
  for (let t = 0; t < tiers; t++) {
    const u = t / tiers, y = y0 + (y1 - y0) * u ** 0.92, R = r0 * (1 - u) ** 0.8 * (0.92 + r() * 0.16) + 0.16, H = (y1 - y0) / tiers * 2.1 + R * 0.28, base = pos.length / 3, turn = r() * 6;
    for (let i = 0; i <= seg; i++) {
      if (plain) { const a = turn + i / seg * Math.PI * 2, x = i / seg * Math.max(1, Math.round(R * 1.4)); pos.push(Math.cos(a) * R * 0.05, y + H, Math.sin(a) * R * 0.05, Math.cos(a) * R, y, Math.sin(a) * R); nor.push(Math.cos(a) * 0.75, 0.66, Math.sin(a) * 0.75, Math.cos(a) * 0.9, 0.42, Math.sin(a) * 0.9); uv.push(x, 1, x, 0); if (i) { const A = base + (i - 1) * 2, B = A + 2; idx.push(A, B, A + 1, A + 1, B, B + 1); } continue; }
      const a = turn + i / seg * Math.PI * 2, k = i % seg === 0 ? 1 : 0.86 + r() * 0.28, dy = i % seg === 0 ? 0 : (r() - 0.5) * 0.3 * R * 0.4;
      pos.push(Math.cos(a) * R * 0.05, y + H, Math.sin(a) * R * 0.05, Math.cos(a) * R * 0.55 * k, y + H * 0.42, Math.sin(a) * R * 0.55 * k, Math.cos(a) * R * k, y + dy, Math.sin(a) * R * k);
      for (const up of [0.9, 0.7, 0.35]) { const l = Math.hypot(1, up); nor.push(Math.cos(a) / l, up / l, Math.sin(a) / l); }
      const x = i / seg * Math.max(1, Math.round(R * 1.4)) + t * 0.37; uv.push(x, 1, x, 0.5, x, 0);
      if (i) for (const j of [0, 1]) { const A = base + (i - 1) * 3 + j, B = A + 3; idx.push(A, B, A + 1, A + 1, B, B + 1); }
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  return g;
}
// a spruce near the camera: whorls of single branches round the trunk, each a card with half of the "spruce" picture on
// it, bent down along its length and folded along its middle, so that it hangs like a real branch
// (plain: fewer and flat, for a tree far away)
function branchesGeo(y0, y1, r0, whorls, per, seed, plain) {
  const r = ownRnd(seed), pos = [], nor = [], uv = [];
  for (let k = 0; k < whorls; k++) {
    const u = k / (whorls - 1), y = y0 + (y1 - y0) * u ** 0.9, L = r0 * (1 - u) ** 0.78 * 1.12 + 0.3, n = Math.max(4, Math.round(per * (1 - u * 0.55))), turn = r() * 6.28;
    for (let i = 0; i < n; i++) {
      const a = turn + (i + (r() - 0.5) * 0.5) / n * Math.PI * 2, l = L * (0.82 + r() * 0.34), w = (Math.min(l * 0.36, 0.72) + 0.16) * (plain ? 1.5 : 1), sag = (plain ? 0.95 : 0.34 + 0.3 * (1 - u)) + (r() - 0.5) * 0.2, c = Math.cos(a), s = Math.sin(a), h = i % 2 ? 0.5 : 0, dy = (r() - 0.5) * 0.5;
      // along the branch (0 at the trunk, 1 the tip): how far out and how high, its tip turning up a little again
      const at = (f, side) => { const o = l * f, up = y + dy - l * sag * (1.5 * f - 0.55 * f ** 3) + 0.25 - (side ? w * 0.42 : 0), q = side * w; return [c * o - s * q, up, s * o + c * q]; };
      const N = (side) => { const v = [c * 0.55 - s * side * 0.45, 0.72, s * 0.55 + c * side * 0.45], m = Math.hypot(...v); return v.map((x) => x / m); };
      const put = (f, side) => { pos.push(...at(f, side)); nor.push(...N(side)); uv.push(h + 0.25 + side * 0.245, 1 - f); };
      if (plain) { for (const [f, side] of [[0, -1], [0, 1], [1, 1], [0, -1], [1, 1], [1, -1]]) put(f, side); continue; }
      for (const [f0, f1] of [[0, 0.5], [0.5, 1]]) for (const side of [-1, 1]) { put(f0, 0); put(f1, 0); put(f1, side); put(f0, 0); put(f1, side); put(f0, side); }
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  return g;
}
// standing cards crossed over each other, w wide and h high (grass, flowers, a lupin): light falls on them as on the ground
function crossGeo(w, h, n) {
  const pos = [], nor = [], uv = [];
  for (let i = 0; i < n; i++) { const a = i * Math.PI / n, x = Math.cos(a) * w / 2, z = Math.sin(a) * w / 2; for (const [k, y] of [[-1, 0], [1, 0], [1, 1], [-1, 0], [1, 1], [-1, 1]]) { pos.push(x * k, y * h, z * k); nor.push(0, 1, 0); uv.push((k + 1) / 2, y); } }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  return g;
}
// an outline of [z, y] points with its corners rounded off by at most r metres (the corners from `n` on stay)
function softOutline(pts, r, n = pts.length) {
  const out = [];
  pts.forEach((p, i) => {
    if (i === 0 || i >= n - 1) { out.push(p); return; }
    const a = pts[i - 1], b = pts[i + 1], la = Math.hypot(a[0] - p[0], a[1] - p[1]), lb = Math.hypot(b[0] - p[0], b[1] - p[1]), k = Math.min(r, la * 0.45, lb * 0.45);
    const A = [p[0] + (a[0] - p[0]) / la * k, p[1] + (a[1] - p[1]) / la * k], B = [p[0] + (b[0] - p[0]) / lb * k, p[1] + (b[1] - p[1]) / lb * k];
    for (const t of [0, 0.33, 0.67, 1]) out.push([0, 1].map((q) => A[q] * (1 - t) ** 2 + 2 * p[q] * t * (1 - t) + B[q] * t * t));
  });
  return out;
}
// A car's body panel (body or roof): the side profile extruded across the car, cut fine enough to bend, and then shaped
// (fn gives the new [x, y, z] of a point): sides that curve, a nose and tail rounded seen from above. dentCar() bends
// the points further and calls creaseNormals() again.
function panelGeo(pts, width, bevel, segs, fn, max = 0.3, cells = 0) { // cells: cut along a grid that fine instead, for a shape with wings swelling out of it
  const sh = new THREE.Shape(); pts.forEach(([z, y], i) => (i ? sh.lineTo(z, y) : sh.moveTo(z, y)));
  const g0 = new THREE.ExtrudeGeometry(sh, { depth: width - bevel * 2, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: segs, curveSegments: 4 });
  g0.translate(0, 0, -(width - bevel * 2) / 2); g0.rotateY(-Math.PI / 2);
  const g = cells ? gridGeo(g0, cells) : fineGeo(g0, max), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setXYZ(i, ...fn(p.getX(i), p.getY(i), p.getZ(i)));
  return creaseNormals(g, 38);
}
// a tyre of radius R and width w, lying along x: rounded shoulders and grooves in its tread
// A thin part that lies on a car's skin and follows its curves (a headlight, a grille, a tail light): an outline seen
// from one side (yaw 0 from the front, π from the rear, in between from a corner) laid onto the body. carSkin() first
// notes how far the body reaches in that direction, every SKIN metres.
const SKIN = 0.012;
function carSkin(geos, yaw) {
  const cs = Math.cos(yaw), sn = Math.sin(yaw), nu = 440, ny = 140, u0 = -2.64, y0 = 0.08, far = new Float32Array(nu * ny).fill(-99);
  for (const g of geos) {
    const p = g.attributes.position.array;
    for (let i = 0; i < p.length; i += 9) {
      const T = [0, 3, 6].map((k) => [(p[i + k] * cs - p[i + k + 2] * sn - u0) / SKIN, (p[i + k + 1] - y0) / SKIN, p[i + k] * sn + p[i + k + 2] * cs]), [a, b, c] = T;
      const ar = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]); if (Math.abs(ar) < 1e-6) continue;
      const lo = (k, n) => Math.max(0, Math.ceil(Math.min(a[k], b[k], c[k]))), hi = (k, n) => Math.min(n - 1, Math.floor(Math.max(a[k], b[k], c[k])));
      for (let v = lo(1); v <= hi(1, ny); v++) for (let u = lo(0); u <= hi(0, nu); u++) {
        const w1 = ((u - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (v - a[1])) / ar, w2 = ((b[0] - a[0]) * (v - a[1]) - (u - a[0]) * (b[1] - a[1])) / ar;
        if (w1 < -1e-4 || w2 < -1e-4 || w1 + w2 > 1.0001) continue;
        const d = a[2] + (b[2] - a[2]) * w1 + (c[2] - a[2]) * w2, k = v * nu + u; if (d > far[k]) far[k] = d;
      }
    }
  }
  return (u, y) => {
    const fu = (u - u0) / SKIN, fy = (y - y0) / SKIN, i = Math.floor(fu), j = Math.floor(fy); let s = 0, w = 0;
    for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
      const x = i + a, v = j + b, d = x >= 0 && x < nu && v >= 0 && v < ny ? far[v * nu + x] : -99;
      if (d > -90) { const k = (1 - Math.abs(fu - x)) * (1 - Math.abs(fy - v)) + 1e-6; s += d * k; w += k; }
    }
    return w ? s / w : null;
  };
}
/** Round off the corners of a closed outline (Chaikin), by a share `k` of each side. */
function roundCorners(pts, k = 0.2, times = 2) {
  for (; times-- > 0; k = 0.25) pts = pts.flatMap((a, i) => { const b = pts[(i + 1) % pts.length]; return [a.map((v, j) => v + (b[j] - v) * k), a.map((v, j) => b[j] + (v - b[j]) * k)]; });
  return pts;
}
/** The skin with every step in it bridged over `over` metres and then evened out, so that a lamp that runs from the body
 * onto the glasshouse lies in one smooth curve; a little past the body's edge it goes on as at that edge. */
function smoothSkin(skin, over) {
  const ring = (r, n) => Array.from({ length: n }, (_, i) => [Math.cos(i * 2 * Math.PI / n) * r, Math.sin(i * 2 * Math.PI / n) * r]), wide = ring(over, 12).concat(ring(over / 2, 6)), near = ring(over * 0.9, 10).concat(ring(over * 0.45, 6)), done = new Map();
  const bridge = (u, y) => {
    const key = Math.round(u * 250) + "," + Math.round(y * 250); if (done.has(key)) return done.get(key);
    let d = skin(u, y); const all = wide.map(([a, b]) => skin(u + a, y + b)).filter((e) => e != null);
    if (d == null && all.length) d = Math.min(...all);
    if (d != null) { const d0 = d; for (const e of all) if (e > d && e < d0 + 0.2) d = e; }
    done.set(key, d); return d;
  };
  return (u, y) => { const d = bridge(u, y); if (d == null) return null; let s = d * 2, w = 2; for (const [a, b] of near) { const e = bridge(u + a, y + b); if (e != null && Math.abs(e - d) < 0.25) { s += e; w++; } } return s / w; };
}
/** The patch: outline and hole in [u, y], `lift` metres above the skin (less at its edge, so that it looks set in);
 * `rim`: the share of that lift at its edge; `fine` metres: how closely it follows the body;
 * `over` metres: it bridges a step in the body that wide instead of folding into it. */
function patchGeo(skin0, yaw, outline, hole, lift, over = 0, fine = over ? 0.045 : 0.07, rim = 0.6) {
  const skin = !over ? skin0 : smoothSkin(skin0, over);
  const cs = Math.cos(yaw), sn = Math.sin(yaw), path = (P, s) => { P.forEach(([u, y], i) => (i ? s.lineTo(u, y) : s.moveTo(u, y))); return s; };
  const sh = path(outline, new THREE.Shape()); if (hole) sh.holes.push(path(hole, new THREE.Path()));
  const flat = fineGeo(new THREE.ShapeGeometry(sh), fine).attributes.position.array, out = [], uv = [], nor = [], us = outline.map((q) => q[0]), ys = outline.map((q) => q[1]);
  const a = Math.min(...us), w = Math.max(...us) - a, b = Math.min(...ys), h = Math.max(...ys) - b, key = (u, y) => Math.round(u * 5e3) + "," + Math.round(y * 5e3), edge = new Set(outline.concat(hole || []).map((q) => key(q[0], q[1])));
  for (let i = 0; i < flat.length; i += 9) {
    const V = [0, 3, 6].map((k) => { const u = flat[i + k], y = flat[i + k + 1], d = skin(u, y); return d == null ? null : [u, y, d + (edge.has(key(u, y)) ? lift * rim : lift)]; });
    if (V.includes(null)) continue; // past the edge of the body
    for (const [u, y, d] of V) { out.push(u * cs + d * sn, y, -u * sn + d * cs); uv.push((u - a) / w, (y - b) / h); if (over) { const e = 0.012, at = (p, q) => { const r = skin(p, q); return r == null ? d - lift : r; }, gu = (at(u - e, y) - at(u + e, y)) / (2 * e), gy = (at(u, y - e) - at(u, y + e)) / (2 * e), l = Math.hypot(gu, gy, 1); nor.push((gu * cs + sn) / l, gy / l, (cs - gu * sn) / l); } }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(out, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  if (!over) return creaseNormals(g, 50);
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); g.userData.smooth = true; return g; // over a smoothed skin: straight from its slope, so thin triangles do not glitter
}
/** Cuts an opening straight down into what faces up above yMin: a cabin in a car's body. poly: its outline seen from
 * above, [x, z] points in order round a shape without dents. */
function holeGeo(g, poly, yMin) {
  const p = g.attributes.position.array, tint = g.attributes.color && g.attributes.color.array, out = [], area = poly.reduce((s, a, i) => { const b = poly[(i + 1) % poly.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0), way = Math.sign(area);
  const fan = (P) => { for (let i = 1; i < P.length - 1; i++) out.push(...P[0], ...P[i], ...P[i + 1]); };
  for (let i = 0; i < p.length; i += 9) {
    const T = [0, 3, 6].map((k) => [p[i + k], p[i + k + 1], p[i + k + 2], ...(tint ? tint.slice(i + k, i + k + 3) : [])]), [a, b, c] = T;
    const nx = (b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]), ny = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]), nz = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    if (Math.max(a[1], b[1], c[1]) < yMin || ny < 0.3 * Math.hypot(nx, ny, nz)) { fan(T); continue; }
    let rest = T; const keep = [];
    for (let e = 0; e < poly.length && rest.length > 2; e++) {
      const A = poly[e], B = poly[(e + 1) % poly.length], d = (q) => way * ((B[0] - A[0]) * (q[2] - A[1]) - (B[1] - A[1]) * (q[0] - A[0])), inn = [], off = [];
      rest.forEach((q, k) => {
        const r = rest[(k + 1) % rest.length], dq = d(q), dr = d(r); (dq >= 0 ? inn : off).push(q);
        if (dq >= 0 !== dr >= 0) { const f = dq / (dq - dr), m = q.map((v, j) => v + (r[j] - v) * f); inn.push(m); off.push(m); }
      });
      if (off.length > 2) keep.push(off); rest = inn;
    }
    if (rest.length > 2) keep.forEach(fan); else fan(T); // nothing of it lies in the opening: whole, as it was
  }
  const r = new THREE.BufferGeometry(), n = tint ? 6 : 3; r.setAttribute("position", new THREE.Float32BufferAttribute(tint ? out.filter((_, i) => i % n < 3) : out, 3));
  if (tint) r.setAttribute("color", new THREE.Float32BufferAttribute(out.filter((_, i) => i % n > 2), 3)); // the dark foot of a clad body keeps its colour
  if (g.userData.even) r.userData.even = true;
  return creaseNormals(r, 38);
}
/** A strip with the cross-section sec ([out, y] points, from top to bottom) drawn along a path of [x, z, nx, nz] points
 * (nx, nz points outwards): a bumper round a car's nose, a rubbing strip, a sill. Closed at both ends. */
function sweepGeo(path, sec) {
  const at = path.map(([x, z, nx, nz]) => sec.map(([o, y]) => [x + nx * o, y, z + nz * o])), tri = [], n = path.length - 1;
  for (let i = 0; i < n; i++) for (let j = 0; j < sec.length - 1; j++) { const a = at[i][j], b = at[i + 1][j], c = at[i + 1][j + 1], d = at[i][j + 1]; tri.push([a, b, c], [a, c, d]); }
  for (let j = 1; j < sec.length - 1; j++) tri.push([at[0][0], at[0][j], at[0][j + 1]], [at[n][0], at[n][j + 1], at[n][j]]);
  const q = path[0], tx = path[1][0] - q[0], tz = path[1][1] - q[1], flip = tz * q[2] - tx * q[3] < 0; // which way round the path runs
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(tri.flatMap(([a, b, c]) => (flip ? [a, c, b] : [a, b, c]).flat()), 3));
  return creaseNormals(g, 38);
}
/** The same patch on the other side of the car. */
function mirrorGeo(g) {
  const m = g.clone(), p = m.attributes.position.array, u = m.attributes.uv.array;
  for (let i = 0; i < p.length; i += 9) for (let k = 0; k < 3; k++) { p[i + k * 3] *= -1; }
  for (let i = 0; i < p.length; i += 9) { for (let k = 0; k < 3; k++) { const q = p[i + 3 + k]; p[i + 3 + k] = p[i + 6 + k]; p[i + 6 + k] = q; } const j = i / 9 * 6; for (let k = 0; k < 2; k++) { const q = u[j + 2 + k]; u[j + 2 + k] = u[j + 4 + k]; u[j + 4 + k] = q; } }
  if (!g.userData.smooth) return creaseNormals(m, 50);
  const n = m.attributes.normal.array; for (let i = 0; i < n.length; i += 9) for (const [a, b] of [[0, 0], [3, 6]]) for (let k = 0; k < 3; k++) { const f = k ? 1 : -1, q = n[i + a + k]; n[i + a + k] = f * n[i + b + k]; if (a !== b) n[i + b + k] = f * q; }
  return m;
}

function tyreGeo(R, w, low) { // low: a low-profile tyre, for a bigger rim (rimGeo() with fill 0.75)
  const h = w / 2, P = [[R * 0.62, -h * 0.8], [R * 0.7, -h * 0.98], [R * 0.84, -h], [R * 0.95, -h * 0.9], [R, -h * 0.68]];
  for (const k of [-0.4, 0, 0.4]) P.push([R, h * (k - 0.1)], [R - 0.012, h * (k - 0.07)], [R - 0.012, h * (k + 0.07)], [R, h * (k + 0.1)]);
  P.push([R, h * 0.68], [R * 0.95, h * 0.9], [R * 0.84, h], [R * 0.7, h * 0.98], [R * 0.62, h * 0.8]);
  const g = new THREE.LatheGeometry(P.map(([x, y]) => new THREE.Vector2(low ? R - (R - x) * 0.72 : x, y)), 32); g.rotateZ(Math.PI / 2); return g;
}
// a wheel's rim inside it, its face to +x: a dish with a rolled edge; spokes: five of them, else a round hub cap or a
// steel wheel with holes round it
function rimGeo(R, w, spokes, col, dark, style, fill = 0.66) {
  const r = R * fill, h = w / 2, list = [], lathe = (P, c) => { const g = new THREE.LatheGeometry(P.map(([x, y]) => new THREE.Vector2(x, y)), 32); g.rotateZ(-Math.PI / 2); list.push([g, c]); };
  lathe([[r * 0.98, -h * 0.7], [r * 0.9, h * 0.1], [r * 0.93, h * 0.78], [r * 1.0, h * 0.92], [r * 1.02, h * 0.8]], style === "mesh" ? dark : style === "deep" ? 0xd6dadd : col); // the barrel and its edge
  if (style === "aero") {
    // three broad flat spokes with a slot on both sides of each
    lathe([[0.001, h * 0.4], [r * 0.93, h * 0.34]], dark);
    for (let i = 0; i < 3; i++) { const s = roundBox(0.05, r * 0.86, r * 0.95, 0.02), q = s.attributes.position; for (let j = 0; j < q.count; j++) if (q.getY(j) < 0) q.setZ(j, q.getZ(j) * 0.55); s.translate(h * 0.68, r * 0.46, 0); s.rotateX(i * Math.PI * 2 / 3); list.push([s, col]); }
    lathe([[0.001, h * 0.96], [r * 0.24, h * 0.92], [r * 0.3, h * 0.7]], col);
  } else if (style === "mesh") {
    // pairs of thin bright spokes that cross on their way out, on black
    lathe([[0.001, h * 0.05], [r * 0.9, h * 0.05]], dark);
    for (let i = 0; i < 16; i++) { const s = roundBox(0.035, r * 0.96, r * 0.075, 0.01); s.translate(0, r * 0.47, 0); s.rotateX(i % 2 ? 0.26 : -0.26); s.translate(h * 0.68, 0, (i % 2 ? -1 : 1) * r * 0.13); s.rotateX(Math.floor(i / 2) * Math.PI / 4); list.push([s, col]); }
    lathe([[r * 0.88, h * 0.6], [r * 0.95, h * 0.94], [r * 1.0, h * 0.9]], col); lathe([[0.001, h * 0.95], [r * 0.2, h * 0.92], [r * 0.26, h * 0.7], [r * 0.26, h * 0.4]], col);
  } else if (style === "six" || style === "pair") {
    // six: six straight spokes; pair: five pairs of slim ones, open between them
    lathe([[0.001, h * 0.05], [r * 0.9, h * 0.05]], dark);
    for (let i = 0; i < (style === "six" ? 6 : 10); i++) {
      const s = roundBox(0.05, r * 0.94, r * (style === "six" ? 0.33 : 0.18), 0.018); s.translate(h * 0.66, r * 0.48, 0);
      s.rotateX(style === "six" ? i * Math.PI / 3 : Math.floor(i / 2) * Math.PI * 2 / 5 + (i % 2 ? 0.19 : -0.19)); list.push([s, col]);
    }
    lathe([[0.001, h * 0.95], [r * 0.2, h * 0.92], [r * 0.28, h * 0.7], [r * 0.28, h * 0.4]], col);
  } else if (style === "ball") {
    // the rally wheel of the seventies: a flat bright face with five big five-sided holes round the outside and five small
    // ones between them round the hub, so it looks like a football
    lathe([[0.001, h * 0.05], [r * 0.9, h * 0.05]], dark); lathe([[0.001, h * 0.78], [r * 0.4, h * 0.76], [r * 0.94, h * 0.6]], col);
    const hole = (n, d, a) => { const g = new THREE.CylinderGeometry(n, n, 0.012, 5); g.rotateZ(Math.PI / 2); g.rotateX(a); g.translate(h * (0.785 - 0.2 * Math.max(0, d - 0.4)), Math.cos(a) * d * r, -Math.sin(a) * -d * r); list.push([g, dark]); };
    for (let i = 0; i < 5; i++) { hole(r * 0.235, 0.66, i * Math.PI * 2 / 5); hole(r * 0.1, 0.42, (i + 0.5) * Math.PI * 2 / 5); }
    lathe([[0.001, h * 0.98], [r * 0.15, h * 0.96], [r * 0.19, h * 0.76]], col); lathe([[r * 0.88, h * 0.62], [r * 0.95, h * 0.94], [r * 1.0, h * 0.9]], col);
  } else if (style === "seven" || style === "blade") {
    // seven: seven slim spokes, pointed towards the rim; blade: five broad ones, wider towards the rim, hollowed in the middle
    const sv = style === "seven", n = sv ? 7 : 5; lathe([[0.001, h * 0.05], [r * 0.9, h * 0.05]], dark);
    for (let i = 0; i < n; i++) for (const [c, wd, up, from] of sv ? [[col, 0.3, 0.66, 0]] : [[col, 0.36, 0.66, 0], [new THREE.Color(col).multiplyScalar(0.3).getHex(), 0.17, 0.675, 0.42]]) {
      const s = roundBox(0.05, r * (0.94 - from), r * wd, 0.016), q = s.attributes.position;
      for (let j = 0; j < q.count; j++) { const k = q.getY(j) / (r * (0.94 - from)) + 0.5; q.setZ(j, q.getZ(j) * (sv ? 1.25 - 0.6 * k : 0.72 + 0.5 * k)); }
      s.computeVertexNormals(); s.translate(h * up, r * (0.48 + from / 2), 0); s.rotateX(i * Math.PI * 2 / n); list.push([s, c]);
    }
    lathe([[r * 0.88, h * 0.6], [r * 0.95, h * 0.94], [r * 1.0, h * 0.9]], col); lathe([[0.001, h * 0.95], [r * 0.2, h * 0.92], [r * 0.29, h * 0.7], [r * 0.29, h * 0.4]], col);
  } else if (style === "turbine") {
    // ten slim blades, wider and turned a little towards the rim, like a turbine's
    lathe([[0.001, h * 0.05], [r * 0.9, h * 0.05]], dark);
    for (let i = 0; i < 10; i++) {
      const s = roundBox(0.05, r * 0.94, r * 0.26, 0.016), q = s.attributes.position;
      for (let j = 0; j < q.count; j++) { const k = q.getY(j) / (r * 0.94) + 0.5; q.setZ(j, q.getZ(j) * (0.42 + 0.95 * k * (1.25 - 0.45 * k)) + (k - 0.3) * r * 0.13); }
      s.computeVertexNormals(); s.translate(h * 0.66, r * 0.48, 0); s.rotateX(i * Math.PI / 5); list.push([s, col]);
    }
    lathe([[r * 0.88, h * 0.6], [r * 0.95, h * 0.94], [r * 1.0, h * 0.9]], col); lathe([[0.001, h * 0.95], [r * 0.17, h * 0.92], [r * 0.23, h * 0.7], [r * 0.23, h * 0.4]], col);
  } else if (style === "slots") {
    // a flat face with a ring of narrow slots
    lathe([[0.001, h * 0.96], [r * 0.3, h * 0.92], [r * 0.4, h * 0.72], [r * 0.93, h * 0.68]], col);
    for (let i = 0; i < 18; i++) { const s = new THREE.BoxGeometry(0.012, r * 0.4, r * 0.1); s.translate(h * 0.7, r * 0.68, 0); s.rotateX(i * Math.PI / 9); list.push([s, dark]); }
  } else if (style === "cap") {
    // a smooth chromed hub cap on a painted steel wheel
    lathe([[r * 0.5, h * 0.7], [r * 0.62, h * 0.55], [r * 0.93, h * 0.5]], dark);
    lathe([[0.001, h * 1.12], [r * 0.2, h * 1.09], [r * 0.4, h * 0.98], [r * 0.56, h * 0.8], [r * 0.6, h * 0.62]], col);
  } else if (style === "twist" || style === "star" || style === "deep") {
    // twist: five spokes leaning one way, each with a bright face and a dark flank; star: five broad ones, wide at the
    // hub; deep: the same in a polished rim
    const tw = style === "twist"; lathe([[0.001, h * 0.05], [r * 0.9, h * 0.05]], dark);
    for (let i = 0; i < 5; i++) for (const [c, wd, off, up] of tw ? [[new THREE.Color(col).multiplyScalar(0.4).getHex(), 0.4, 0.05, 0.6], [col, 0.22, -0.04, 0.68]] : [[col, 0.42, 0, 0.66]]) {
      const s = roundBox(0.05, r * 0.94, r * wd, 0.018), q = s.attributes.position;
      for (let j = 0; j < q.count; j++) { const k = q.getY(j) / (r * 0.94) + 0.5; q.setZ(j, q.getZ(j) * (tw ? 0.75 + 0.35 * k : 1.15 - 0.55 * k) + (tw ? (k - 0.35) * r * 0.42 + off * r : 0)); }
      s.computeVertexNormals(); s.translate(h * up, r * 0.48, 0); s.rotateX(i * Math.PI * 2 / 5); list.push([s, c]);
    }
    lathe([[0.001, h * 0.92], [r * 0.2, h * 0.9], [r * 0.27, h * 0.7], [r * 0.27, h * 0.4]], col);
    for (let i = 0; i < 5; i++) { const a = (i + 0.5) * Math.PI * 2 / 5, b = new THREE.CylinderGeometry(r * 0.035, r * 0.035, 0.02, 8); b.rotateZ(Math.PI / 2); b.translate(h * 0.9, Math.cos(a) * r * 0.16, Math.sin(a) * r * 0.16); list.push([b, dark]); }
  } else if (spokes) {
    lathe([[0.001, h * 0.05], [r * 0.9, h * 0.05]], dark);
    for (let i = 0; i < 5; i++) { const s = roundBox(0.05, r * 0.92, r * 0.27, 0.02); s.translate(h * 0.66, r * 0.48, 0); s.rotateX(i * Math.PI * 2 / 5); list.push([s, col]); }
    lathe([[0.001, h * 0.95], [r * 0.18, h * 0.92], [r * 0.24, h * 0.7], [r * 0.24, h * 0.4]], col);
  } else {
    lathe([[0.001, h * 1.02], [r * 0.2, h * 0.99], [r * 0.38, h * 0.86], [r * 0.46, h * 0.6], [r * 0.62, h * 0.62], [r * 0.82, h * 0.66], [r * 0.92, h * 0.42]], col);
    for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5, c = new THREE.CylinderGeometry(r * 0.085, r * 0.085, 0.02, 10); c.rotateZ(Math.PI / 2); c.translate(h * 0.65, Math.cos(a) * r * 0.72, Math.sin(a) * r * 0.72); list.push([c, dark]); }
  }
  return mergeGeo(list);
}
// @license-end
