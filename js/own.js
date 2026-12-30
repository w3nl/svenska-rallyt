// @license magnet:?xt=urn:btih:1f739d935676111cfff4b4693e3816e664797050&dn=gpl-3.0.txt GPL-3.0
// Svenska Rallyt: tracks and cars of your own, from a file somebody sends you or an AI made for you, and sending yours
// on. How to write such a file: js/own-files.md (the button "Copy the instructions for an AI" gives that text).
// A file is JSON and holds only data, never code: every field is looked at here (OWN_LEVEL, OWN_CAR) and one that is
// not in the list is refused, then the road is measured (ownRoad()), and then the game builds it once to see (ownTry()).
// They are kept on this device, in localStorage["rallyt-own"], as a list of files. In LEVELS a track's key is
// own-<id>-<a sum of its road and landscape>, so a changed track starts with new best times; a car stands behind the
// game's own in CARS (STOCK_CARS, data.js). Both have `own: true`. They are for races on your own: in a room the others
// do not have them (ownOff()).
// The first part of this file also runs in Node (tools/own.js): it may use nothing but data.js.

const OWN_V = 1, OWN_MAX = 100000, OWN_MANY = 40; // the format's version, the most letters in a file, the most files

// ---------- what a file may hold ----------
// A check gets a value, its place in the file and the list of errors, and gives the value back as the game wants it.
const ownBad = (E, at, what) => { E.push(`${at}: ${what}`); };
const ownNum = (a, b) => (v, at, E) => (typeof v === "number" && v >= a && v <= b ? v : ownBad(E, at, `must be a number from ${a} to ${b}`));
const ownInt = (a, b) => (v, at, E) => (Number.isInteger(v) && v >= a && v <= b ? v : ownBad(E, at, `must be a whole number from ${a} to ${b}`));
const ownBool = (v, at, E) => (typeof v === "boolean" ? v : ownBad(E, at, "must be true or false"));
const ownOne = (...of) => (v, at, E) => (of.includes(v) ? v : ownBad(E, at, `must be one of ${of.map((x) => JSON.stringify(x)).join(", ")}`));
const ownCol = (v, at, E) => (typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v) ? parseInt(v.slice(1), 16) : ownBad(E, at, 'must be a colour such as "#2f6b3a"'));
const ownNone = (f) => (v, at, E) => (v === null ? null : f(v, at, E));
const ownList = (f, a, b) => (v, at, E) => (Array.isArray(v) && v.length >= a && v.length <= b ? v.map((x, i) => f(x, `${at}[${i}]`, E)) : ownBad(E, at, `must be a list of ${a} to ${b}`));
const ownRow = (names, ...f) => (v, at, E) => (Array.isArray(v) && v.length === f.length ? v.map((x, i) => f[i](x, `${at}[${i}]`, E)) : ownBad(E, at, `must be [${names}]`));
const ownEither = (f, g) => (v, at, E) => { const e = [], r = f(v, at, e); return e.length ? g(v, at, E) : r; };
function ownObj(fields, need = []) {
  return (v, at, E) => {
    if (!v || typeof v !== "object" || Array.isArray(v)) return ownBad(E, at, "must be an object { … }");
    const out = {}, dot = at ? at + "." : "";
    for (const k of need) if (!Object.prototype.hasOwnProperty.call(v, k)) ownBad(E, dot + k, "is missing");
    for (const k of Object.keys(v)) {
      if (!Object.prototype.hasOwnProperty.call(fields, k)) ownBad(E, dot + k.slice(0, 40), "is not a field the game knows here");
      else out[k] = fields[k](v[k], dot + k, E);
    }
    return out;
  };
}
// a name stands in the storage, on screens and (a car's) in lists by name: letters, digits, spaces and . ' - only
const ownName = (v, at, E) => (typeof v === "string" && /^[\p{L}\p{N}][\p{L}\p{N} .'’-]{0,23}$/u.test(v) && v === v.trim() && !(v in {}) ? v : ownBad(E, at, "must be 1 to 24 letters, digits, spaces, dots or hyphens"));
const ownText = (v, at, E) => {
  const fine = (s) => typeof s === "string" && s.length > 0 && s.length <= 400;
  if (fine(v)) return { nl: v, en: v, sv: v };
  if (v && typeof v === "object" && fine(v.en) && Object.keys(v).every((k) => ["nl", "en", "sv"].includes(k) && fine(v[k]))) return { nl: v.nl || v.en, en: v.en, sv: v.sv || v.en };
  return ownBad(E, at, 'must be a text of at most 400 letters, or { "nl": …, "en": …, "sv": … }');
};
const ownU = ownNum(0, 1), ownSide = ownOne(1, -1);
const ownSpans = (n = 16) => ownList(ownRow("from, to", ownU, ownU), 0, n);
const ownSideSpans = (n = 16) => ownList(ownRow("from, to, side", ownU, ownU, ownSide), 0, n);
const ownSpots = (n = 12) => ownList(ownRow("place, side", ownU, ownSide), 0, n);
const ownFour = (a, b) => ownRow("road, verge, open land, ice", ...Array(4).fill(ownNum(a, b)));

// (these lists are the game's: tests/own.spec.js compares them with WILD, FARM, HOUSES, ENGINES)
const OWN_WILD = ["fox", "arcticfox", "wolf", "hare", "brownhare", "rabbit", "roe", "fallow", "red", "lynx", "boar", "bear", "crane"];
const OWN_FARM = ["cow", "horse", "goat", "sheep"], OWN_HOUSES = ["red", "falu", "painted", "dala", "timber", "kalk"];
const OWN_ENGINES = ["i2s", "v4", "i4", "i4t", "i5", "i5t", "i6", "i6t", "v6t", "v8t"];

const OWN_LEVEL = ownObj({
  name: ownName, desc: ownText, seed: ownInt(1, 1e6),
  season: ownOne(...Object.keys(SEASONS)), time: ownOne(...Object.keys(TIMES)),
  // the road
  route: ownList(ownRow("x, z, radius", ownNum(-1800, 1800), ownNum(-1900, 1900), ownNum(0, 1000)), 4, 90),
  stage: ownBool, rise: ownList(ownRow("place, metres", ownU, ownNum(-100, 200)), 2, 80),
  gravel: ownBool, jumps: ownList(ownU, 0, 8), tunnels: ownSpans(4),
  grip: ownFour(0.4, 8), max: ownFour(0.3, 1),
  // land and water
  hills: ownNum(0, 45), peaks: ownNum(0, 260), treeline: ownNum(0, 200),
  river: ownObj({ a: ownNum(-3.2, 3.2), off: ownNum(-1100, 1100), w: ownNum(3, 40), col: ownCol, bridge: ownOne("wood", "arch"), bend: ownNum(0, 1.5) }, ["a", "off", "w", "col", "bridge"]),
  falls: ownObj({ bridge: ownInt(0, 9), up: ownNum(40, 200), h: ownNum(5, 40), bank: ownNum(-6, 10) }, ["bridge", "up", "h"]),
  lake: ownObj({ from: ownU, to: ownU, w: ownNum(100, 330), col: ownCol, isles: ownSpots(6) }, ["from", "to", "w", "col"]),
  icelake: ownObj({ from: ownU, to: ownU, w: ownNum(100, 330), isles: ownSpots(6) }, ["from", "to", "w"]),
  sea: ownEither(ownBool, ownOne("west")), coast: ownNum(35, 200), shore: ownBool, seaCol: ownCol, seaview: ownEither(ownBool, ownOne("wide")),
  beach: ownBool, raukar: ownBool, skerries: ownBool, boathouses: ownBool, lighthouse: ownBool, seals: ownInt(0, 8),
  // what grows and stands there
  forest: ownNum(0, 2), groves: ownSpans(), pines: ownNum(0, 1), beech: ownBool, orchards: ownList(ownRow("from, to, side", ownU, ownU, ownOne(1, -1, 0)), 0, 8),
  houses: ownList(ownOne(...OWN_HOUSES), 1, 6), village: ownSideSpans(8), stonewall: ownBool, walls: ownSideSpans(), mills: ownEither(ownBool, ownList(ownRow("place, side, how many", ownU, ownSide, ownInt(1, 6)), 0, 8)),
  banks: ownBool, timber: ownSpots(8), fires: ownBool, torches: ownSpans(8), sami: ownBool, party: ownRow("place, side", ownU, ownSide),
  balloons: ownObj({ meadow: ownRow("place, side", ownU, ownSide), sky: ownInt(0, 40) }, ["meadow", "sky"]), crowds: ownSpots(8),
  // animals and people
  wild: ownObj(Object.fromEntries(OWN_WILD.map((k) => [k, ownInt(0, 8)]))), elk: ownBool, reindeer: ownBool, crossing: ownNum(0, 3), swans: ownInt(0, 8), whooper: ownBool,
  pasture: ownList(ownRow("place, side, animal, how many", ownU, ownSide, ownOne(...OWN_FARM), ownInt(1, 12)), 0, 8), work: ownSpots(4),
  // light and weather
  wind: ownRow("from, metres a second", ownNum(0, 360), ownNum(0, 25)), sky: ownCol, fog: ownRow("near, far", ownNum(20, 400), ownNum(120, 1500)),
  hemi: ownRow("sky colour, ground colour, strength", ownCol, ownCol, ownNum(0.1, 1)), sun: ownRow("colour, strength", ownCol, ownNum(0, 1.2)),
  sunAt: ownRow("x, y, z", ownNum(-120, 120), ownNum(8, 120), ownNum(-120, 120)), dome: ownRow("overhead, round the sun", ownCol, ownCol), lamps: ownNum(0, 1),
  clouds: ownNum(0, 1), cloudCol: ownCol, overcast: ownBool, rain: ownBool, fair: ownBool, aurora: ownBool, mist: ownCol,
  ground: ownCol, berm: ownCol, road: ownCol, mark: ownCol, dust: ownCol
}, ["name", "desc", "season", "seed", "route", "wind"]);

const ownPoints = (a, b) => ownList(ownRow("z, y", ownNum(-2.8, 2.8), ownNum(0.12, 2.6)), a, b);
const OWN_SHAPE = ownObj({
  body: ownPoints(6, 30), cab: ownPoints(4, 14), wf: ownNum(0.7, 2), wr: ownNum(-2, -0.7), r: ownNum(0.26, 0.5), ly: ownNum(0.4, 1.1), round: ownInt(0, 1), lift: ownNum(0, 0.3), doors: ownOne(2, 4),
  lamps: ownOne("round", "rect", "wide"), grille: ownOne("wide", "slats", "box", "oval", "slim", "modern", "chrome"), tail: ownOne("round", "tall", "fin", "blocks", "band"), bumper: ownOne("chrome", "big", "black"),
  rim: ownOne("cap", "aero", "slots", "twist", "star", "deep", "mesh", "six", "ball", "seven", "blade", "turbine", "pair"), side: ownOne("rub", "sweep"), sill: ownInt(0, 1), clad: ownInt(0, 1), arch: ownNum(0.04, 0.22), tyre: ownOne("low")
}, ["body", "cab", "wf", "wr", "r", "ly", "lamps", "grille", "tail", "bumper"]);
const OWN_EXTRA = ["scoop", "searchlight", "lights", "lights2", "lights3", "rack", "roofbox", "flaps", "spoiler", "bootlip", "lip", "fogs", "twin", "tow", "fin", "wing"];
const OWN_CAR = ownObj({
  name: ownName, desc: ownText, base: ownName, shape: (v, at, E) => OWN_SHAPE(v, at, E), year: ownInt(1900, 2100), num: ownInt(1, 999),
  col: ownCol, roof: ownCol, stripe: ownNone(ownCol), hub: ownCol, spokes: ownCol, pillar: ownCol, mirror: ownCol, seat: ownCol, seam: ownCol, flap: ownCol,
  len: ownNum(3, 5.6), wid: ownNum(1.4, 2.1), extra: ownList(ownOne(...OWN_EXTRA), 0, 8),
  engine: ownOne(...OWN_ENGINES), gears: ownList(ownNum(0.4, 6), 1, 8), kg: ownInt(500, 3000), kmh: ownNum(105, 340), t100: ownNum(3, 40), grip: ownNum(0.7, 1.3), steer: ownNum(0.7, 1.35), awd: ownBool, slide: ownNum(0, 0.4), roll: ownNum(0.4, 1.3), soft: ownNum(0.5, 1.3)
}, ["name", "desc", "col"]);
const OWN_FILE = ownObj({ format: ownOne("svenska-rallyt"), v: ownInt(1, 1e6), kind: ownOne("level", "car"), id: (v, at, E) => (typeof v === "string" && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(v) && v.length <= 40 ? v : ownBad(E, at, "must be small letters, digits and hyphens, at most 40")), by: ownName, level: OWN_LEVEL, car: OWN_CAR }, ["format", "v", "kind", "id"]);

// ---------- the road's height, from points ----------
// rise [[place, metres], …]: a smooth line through the points that never swings past them; a lap joins its end to its start
function ownRise(points, stage) {
  const P = points.map(([u, y]) => [u, y]).sort((a, b) => a[0] - b[0]);
  if (!stage) { const a = P[0], b = P[P.length - 1]; if (b[0] < 1 || a[0] > 0) { P.unshift([b[0] - 1, b[1]]); P.push([a[0] + 1, a[1]]); } }
  const n = P.length, d = [], m = [];
  for (let i = 0; i < n - 1; i++) d[i] = (P[i + 1][1] - P[i][1]) / (P[i + 1][0] - P[i][0]);
  for (let i = 0; i < n; i++) {
    const a = d[i - 1], b = d[i];
    m[i] = a === undefined || b === undefined ? 0 : a * b <= 0 ? 0 : 2 * a * b / (a + b);
  }
  return (u) => {
    if (u <= P[0][0]) return P[0][1]; if (u >= P[n - 1][0]) return P[n - 1][1];
    let i = 0; while (u > P[i + 1][0]) i++;
    const w = P[i + 1][0] - P[i][0], k = (u - P[i][0]) / w, k2 = k * k, k3 = k2 * k;
    return P[i][1] * (2 * k3 - 3 * k2 + 1) + P[i + 1][1] * (3 * k2 - 2 * k3) + w * (m[i] * (k3 - 2 * k2 + k) + m[i + 1] * (k3 - k2));
  };
}

// ---------- measuring a road ----------
// What the game's own tracks keep to as well (the test measures them too): the errors, for a level with rise(u)
const OWN_SLOPE = 0.14, OWN_ROOM = 8, OWN_APART = 45;
function ownRoad(L) {
  const E = [], R = L.route, N = R.length, n = 1200;
  for (let i = 0; i < N - (L.stage ? 1 : 0); i++) { const a = R[i], b = R[(i + 1) % N]; if (Math.hypot(a[0] - b[0], a[1] - b[1]) < 20) E.push(`level.route[${i}] and [${(i + 1) % N}]: less than 20 m apart`); }
  for (let i = L.stage ? 1 : 0; i < N - (L.stage ? 1 : 0); i++) if (R[i][2] < 18) E.push(`level.route[${i}]: a bend's radius must be 18 m or more`);
  if (E.length) return E;
  const { pts, len, room } = routePath(R, n, L.stage), step = len / (L.stage ? n - 1 : n), m = Math.round;
  room.forEach((v, i) => { if (!(v >= OWN_ROOM)) E.push(`level.route: the bends at [${i}] and [${(i + 1) % N}] do not fit on the straight between them, ${m(OWN_ROOM - v)} m short: smaller radii, a wider angle or points further apart`); });
  if (E.length) return E;
  if (!(len >= 2000 && len <= 12500)) E.push(`level.route: the road is ${m(len)} m long, it must be 2000 to 12500 m`);
  const first = room[0], last = room[room.length - 1];
  if (first < 150) E.push(`level.route: the straight from [0] to [1], where the start is, leaves ${m(first)} m between its bends; it needs 150 m or more`);
  if (L.stage && last < 150) E.push(`level.route: the last straight, with the finish and 120 m to stop after it, is ${m(last)} m; it needs 150 m or more`);
  const far = Math.ceil(90 / step); let near = 1e9, where = "";
  for (let i = 0; i < n; i += 2) for (let j = i + far; j < n; j += 2) {
    if (!L.stage && n - j + i < far) continue;
    const d = Math.hypot(pts[i].x - pts[j].x, pts[i].z - pts[j].z); if (d < near) { near = d; where = `at ${(i / n).toFixed(3)} and ${(j / n).toFixed(3)} of the way, near x ${m(pts[i].x)}, z ${m(pts[i].z)}`; }
  }
  if (near < OWN_APART) E.push(`level.route: the road crosses or comes within ${m(near)} m of itself (${where}); keep ${OWN_APART} m or more between two stretches`);
  const rise = L.rise || (() => 0);
  let steep = 0, at = 0; for (let i = 1; i < n; i++) { const s = Math.abs(rise(i / n) - rise((i - 1) / n)) / step; if (s > steep) { steep = s; at = i / n; } }
  if (steep > OWN_SLOPE + 0.005) /* (a smooth line through points is a touch steeper) */ E.push(`level.rise: the road climbs or falls ${m(steep * 100)}% at ${at.toFixed(3)} of the way; at most ${Math.round(OWN_SLOPE * 100)}%`);
  // stretches, in metres along the road
  const end = L.stage ? len - 120 : len, spans = (k, list) => (list || []).forEach(([a, b], i) => { if (!(b > a)) E.push(`level.${k}[${i}]: its end must come after its start`); });
  for (const k of ["tunnels", "groves", "village", "walls", "torches", "orchards"]) spans(k, L[k]);
  (L.tunnels || []).forEach(([a, b], i) => {
    if ((b - a) * len < 40 || (b - a) * len > 400) E.push(`level.tunnels[${i}]: is ${m((b - a) * len)} m long; 40 to 400 m`);
    if (a * len < 150 || b * len > end - 150) E.push(`level.tunnels[${i}]: keep 150 m or more from the start and the finish`);
    (L.tunnels || []).forEach(([c], j) => { if (j !== i && c >= a && (c - b) * len < 200) E.push(`level.tunnels[${i}] and [${j}]: keep 200 m or more between them`); });
  });
  for (const k of ["lake", "icelake"]) {
    const K = L[k]; if (!K) continue;
    if (!(K.to > K.from) || (K.to - K.from) * len < 2.2 * K.w) E.push(`level.${k}: the road over it is ${m((K.to - K.from) * len)} m; with w ${K.w} it must be ${m(2.2 * K.w)} m or more`);
    if (K.from * len < 200 || K.to * len > end - 200) E.push(`level.${k}: keep 200 m or more from the start and the finish`);
    let lo = 1e9, hi = -1e9; for (let i = 0; i <= 60; i++) { const y = rise(K.from + (K.to - K.from) * i / 60); lo = Math.min(lo, y); hi = Math.max(hi, y); }
    if (hi - lo > 0.3) E.push(`level.rise: the road goes up and down ${(hi - lo).toFixed(1)} m over the ${k}; it must be flat from ${K.from} to ${K.to}: give two points of the same height there`);
    (L.tunnels || []).forEach(([a, b], i) => { if ((a - K.to) * len < 150 && (K.from - b) * len < 150) E.push(`level.tunnels[${i}]: keep 150 m or more from the ${k}`); });
  }
  (L.jumps || []).forEach((u, k) => {
    if (u * len < 200 || u * len > end - 200) E.push(`level.jumps[${k}]: keep 200 m or more from the start and the finish`);
    const i = m(u * n), a = pts[Math.max(0, i - Math.ceil(30 / step))], b = pts[Math.min(n - 1, i + Math.ceil(60 / step))], turn = Math.acos(Math.max(-1, Math.min(1, a.tx * b.tx + a.tz * b.tz)));
    if (turn > 0.6) E.push(`level.jumps[${k}]: the road bends there; a jump needs a straight, 30 m before it to 60 m after it`);
    (L.tunnels || []).forEach(([c, d], j) => { if ((c - u) * len < 120 && (u - d) * len < 80) E.push(`level.jumps[${k}]: too close to tunnel [${j}]`); });
  });
  return E;
}

// ---------- a file ----------
// `text` may have words round it, as when it is copied from a chat: it runs from the first { to the last }.
// Gives { errors: [text, …] } or { file (as it is kept and sent on), def (for LEVELS or CARS), key (a level's) }.
function ownRead(text) {
  const s = String(text), a = s.indexOf("{"), b = s.lastIndexOf("}");
  if (a < 0 || b < a) return { errors: ["this is no JSON: there is no { … } in it"] };
  if (b - a > OWN_MAX) return { errors: [`the file is too large: at most ${OWN_MAX} letters`] };
  let f; try { f = JSON.parse(s.slice(a, b + 1)); } catch (e) { return { errors: ["this is no valid JSON: " + e.message] }; }
  return ownCheck(f);
}
function ownCheck(f) {
  if (f && f.format === "svenska-rallyt" && Number.isInteger(f.v) && f.v > OWN_V) return { newer: true, errors: [`v: the file is of format ${f.v}, this game reads format ${OWN_V}`] };
  const E = [], o = OWN_FILE(f, "", E);
  if (o && o.kind && !f[o.kind]) E.push(`${o.kind}: is missing`);
  if (o && o.kind && f[o.kind === "car" ? "level" : "car"]) E.push("a file holds one level or one car, as kind says");
  if (E.length) return { errors: E };
  const r = o.kind === "level" ? ownLevelDef(o, f) : ownCarDef(o);
  return r.errors ? r : { file: f, ...r };
}
const ownSum = (s) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.codePointAt(0), 16777619); return (h >>> 0).toString(36); };
function ownLevelDef(o, f) {
  const L = { ...o.level, own: true, id: o.id, by: o.by || "" }, E = [], cold = L.season === "vinter";
  if (L.rise) { if (new Set(L.rise.map((p) => p[0])).size < L.rise.length) return { errors: ["level.rise: two points at the same place"] }; L.rise = ownRise(L.rise, L.stage); }
  else L.rise = () => 0;
  if (L.fog && !(L.fog[1] > L.fog[0] + 50)) E.push("level.fog: far must be more than near + 50");
  if (L.lake && L.icelake) E.push("level.lake and icelake: only one of the two");
  if (L.lake && cold) E.push("level.lake: in winter it is an icelake");
  if (L.icelake && !cold) E.push("level.icelake: only with season vinter");
  for (const k of ["banks", "torches"]) if (L[k] && !cold) E.push(`level.${k}: only with season vinter`);
  if (L.falls && !L.river) E.push("level.falls: needs a river");
  for (const k of ["shore", "coast", "seaCol", "seaview", "beach", "raukar", "skerries", "boathouses", "lighthouse", "seals"]) if (L[k] && !L.sea) E.push(`level.${k}: needs sea`);
  if (L.lighthouse && !L.stage) E.push("level.lighthouse: stands beyond a stage's finish, so it needs stage");
  E.push(...ownRoad(L)); if (E.length) return { errors: E };
  const { len } = routePath(L.route, 1200, L.stage);
  L.samples = Math.max(M_LAP, Math.round(len / 270) * 100); // a sample every 2.7 m or so
  const { name, desc, ...world } = f.level;
  return { key: `own-${o.id}-${ownSum(JSON.stringify(world))}`, def: L };
}
function ownCarDef(o) {
  const c = o.car, E = [];
  const stock = CARS.filter((q) => !q.own), base = c.base && stock.find((q) => q.name === c.base);
  if (c.base && !base) E.push(`car.base: must be one of ${stock.map((q) => q.name).join(", ")}`);
  if (!!c.base === !!c.shape) E.push("car: give either base (one of the game's cars to start from) or shape (a body of its own)");
  if (stock.some((q) => q.name.toLowerCase() === c.name.toLowerCase())) E.push("car.name: one of the game's own cars has this name");
  if (c.gears && c.gears.some((g, i) => i && g >= c.gears[i - 1])) E.push("car.gears: from first to top gear, each lower than the one before");
  if (base) { for (const k of ["len", "wid"]) if (c[k]) E.push(`car.${k}: comes from the base car`); }
  else if (c.shape) {
    for (const k of ["year", "num", "len", "wid", "engine", "gears", "kg", "kmh", "t100", "grip", "steer"]) if (c[k] === undefined) E.push(`car.${k}: is missing (only a car with a base may leave it out)`);
    const { body, cab, wf, wr } = c.shape, half = c.len / 2, top = Math.max(...body.map((p) => p[1]));
    if (Math.abs(body[0][0] - half) > 0.25 || Math.abs(body[body.length - 1][0] + half) > 0.25) E.push(`car.shape.body: runs from the nose (z about ${half}) over the top to the tail (z about ${-half}), as car.len says`);
    if (body.some((p) => Math.abs(p[0]) > half + 0.12)) E.push("car.shape.body: sticks out further than car.len / 2");
    if (body.some((p, i) => i && p[0] > body[i - 1][0] + 0.2)) E.push("car.shape.body: goes back to the front somewhere; the points go from front to rear");
    if (cab.some((p, i) => i && p[0] >= cab[i - 1][0])) E.push("car.shape.cab: every point must lie further to the rear than the one before");
    if (cab[0][0] > half - 0.3 || cab[cab.length - 1][0] < -half - 0.02) E.push("car.shape.cab: sticks out over the nose or the tail");
    if (Math.max(...cab.map((p) => p[1])) < top + 0.15) E.push("car.shape.cab: its roof must stand 0.15 m or more above the body");
    if (wf + c.shape.r > half - 0.1 || wr - c.shape.r < -half + 0.1) E.push("car.shape: a wheel sticks out over the nose or the tail");
  }
  if (E.length) return { errors: E };
  const { base: _, shape, extra, ...rest } = c, def = base ? { ...base } : { roof: c.col, stripe: null, extra: "" };
  if (base && c.roof === undefined && base.roof === base.col) def.roof = c.col;
  Object.assign(def, rest, { own: true, id: o.id, by: o.by || "" });
  if (extra) def.extra = extra.join(" ");
  if (shape) def.shape = { round: 0, ...shape };
  return { def };
}

// ---------- in the game ----------
let ownFiles = [], ownSay = null; // what is kept; the message on the screen: { ok: text } or { bad: text, errors }
// puts a checked file in LEVELS or CARS, in the place of the one with the same id
function ownPut(r) {
  if (r.key) LEVELS[r.key] = r.def;
  else { const i = CARS.findIndex((c) => c.own && c.id === r.def.id); if (i < 0) CARS.push(r.def); else CARS[i] = r.def; }
}
function ownTake(r) { if (r.key) delete LEVELS[r.key]; else { const i = CARS.findIndex((c) => c.own && c.id === r.def.id); if (i >= 0) CARS.splice(i, 1); } }
const ownIsSame = (a, b) => a.file.kind === b.file.kind && a.file.id === b.file.id;
// from here on only in the page (tools/own.js stops above): what is kept is read before main.js looks which car and track you chose
function ownLoad() {
  let list = []; try { list = JSON.parse(localStorage.getItem("rallyt-own") || "[]"); } catch (_) { /* broken, or no storage */ }
  // the last start did not get past building your own track or car: then not with that one again
  try {
    if (localStorage.getItem("rallyt-own-try")) { localStorage.removeItem("rallyt-own-try"); localStorage.removeItem("rallyt-level"); localStorage.removeItem("rallyt-car"); }
  } catch (_) { /* no storage */ }
  for (const f of Array.isArray(list) ? list.slice(0, OWN_MANY) : []) {
    let r = null; try { r = ownCheck(f); } catch (_) { /* not one of ours */ }
    if (!r || r.errors) { if (f && f.kind && f.id) ownFiles.push({ file: f, off: true }); continue; } // made for another release: kept, not used
    if (ownFiles.some((o) => ownIsSame(o, r)) || (!r.key && CARS.some((c) => c.name === r.def.name))) continue;
    ownPut(r); ownFiles.push(r);
  }
}
if (typeof document !== "undefined") ownLoad();
const ownStore = () => store.set("own", JSON.stringify(ownFiles.map((o) => o.file)));
// while your own track or car is built for the first time (startGame(), ownTry()): see ownLoad()
function ownGuard(on) { try { if (on) localStorage.setItem("rallyt-own-try", "1"); else localStorage.removeItem("rallyt-own-try"); } catch (_) { /* no storage */ } }
const ownNow = () => !!(LEVELS[level].own || CARS[carI].own);
// a picture for the loading screen: that of one of the game's own tracks in the same season and at the same time of day
function ownScene(key) {
  const L = Object.prototype.hasOwnProperty.call(LEVELS, key) && LEVELS[key]; if (!L || !L.own) return key;
  const ks = Object.keys(LEVELS).filter((k) => !LEVELS[k].own), like = (k) => (LEVELS[k].season === L.season ? 4 : 0) + ((LEVELS[k].time || "dag") === (L.time || "dag") ? 2 : 0) + (!!LEVELS[k].sea === !!L.sea ? 1 : 0);
  return ks.reduce((a, k) => (like(k) > like(a) ? k : a));
}
// into a room, where the others do not have them: one of the game's own tracks and cars
function ownOff() {
  if (CARS[carI].own) setCar(0);
  if (LEVELS[level].own) pickLevel("smaland");
}
// is what was just built a track to drive on? (what the file alone cannot tell)
function ownWorld() {
  const E = []; if (!S.every((s) => Number.isFinite(s.x + s.y + s.z))) return ["the road could not be laid out"];
  const step = T.len / (T.stage ? T.fin : M); let run = 0, on = 0;
  for (let i = 0; i < M; i++) { if (!bridgeK[i]) { run = 0; continue; } on++; run++; if (run * step > 260) { E.push(`level.river: the road runs along the river near x ${Math.round(S[i].x)}, z ${Math.round(S[i].z)}, a bridge of more than 260 m; turn the river (a) or move it (off) so it crosses the road at an angle`); break; } }
  if (!E.length && on > M * 0.2) E.push("level.river: more than a fifth of the road is a bridge; turn the river (a) or move it (off)");
  if (bridgeK[10] || waterAt(S[10].x, S[10].z) !== null && !bridgeK[10]) E.push("level: the start is over water; move the river or the lake");
  const n = [...bridgeK].filter((v, i) => v && !bridgeK[(i + M - 1) % M]).length;
  if (T.falls && n <= T.falls.bridge) E.push(n ? `level.falls.bridge: the road has ${n} bridge${n > 1 ? "s" : ""}, counted from 0 along the road: at most ${n - 1}` : "level.falls: the road crosses the river nowhere, so there is no bridge");
  return E;
}
// Reads a file, builds what is in it once, and keeps it when that went well. Gives whether it did; ownSay says what to tell.
let ownBusy = false;
async function ownImport(text) {
  if (ownBusy || netOn()) return false;
  let r; try { r = ownRead(text); } catch (e) { r = { errors: [String(e.message || e)] }; }
  const no = (errors, key = "ownBad") => { ownSay = { bad: t(key), errors }; buildOwn(); return false; };
  if (r.errors) return no(r.errors, r.newer ? "ownNewer" : "ownBad");
  const old = ownFiles.findIndex((o) => ownIsSame(o, r));
  if (old < 0 && ownFiles.length >= OWN_MANY) return no([], "ownFull");
  if (!r.key && CARS.some((c) => c.own && c.id !== r.def.id && c.name.toLowerCase() === r.def.name.toLowerCase())) return no([`car.name: another car of yours has this name; give the file that car's id to replace it`]);
  ownBusy = true;
  const was = old >= 0 && !ownFiles[old].off ? ownFiles[old] : null, lv = level, car = CARS[carI].name;
  showLoading("all", "feud", r.def.name, t("ownTrying")); await painted();
  let errors = [];
  try {
    ensureWorld(); ownGuard(true); if (was) ownTake(was); ownPut(r);
    if (r.key) { setLevel(r.key, true); errors = ownWorld(); }
    else {
      if (was) carI = 0; // (the numbers behind it moved)
      setCar(CARS.indexOf(r.def)); me.group.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(me.body), s = b.getSize(new V3());
      if (!(s.x < 4 && s.y < 4 && s.z < 8)) errors = ["car.shape: this gives no car"];
    }
    if (!errors.length) render(1, 0);
  } catch (e) { console.warn(e); errors = [`the game could not build this ${r.file.kind}: ${e.message}`]; }
  if (errors.length) {
    BUILD = null; ownTake(r); if (was) ownPut(was);
    if (r.key) setLevel(Object.prototype.hasOwnProperty.call(LEVELS, lv) ? lv : "smaland", true); // (first: the car looks at the level's season)
    const i = CARS.findIndex((c) => c.name === car); setCar(Math.max(0, i));
  } else {
    if (old >= 0) { if (was && was.key && was.key !== r.key) ownForget(was.key); ownFiles[old] = r; } else ownFiles.push(r);
    ownSay = { ok: t(old >= 0 ? "ownUpdated" : "ownAdded", { name: r.def.name }) + (ownStore() ? "" : " " + t("ownNotKept")) };
  }
  ownGuard(false); ownBusy = false; hideLoading();
  if (errors.length) return no(errors);
  if (mode === "own") buildOwn();
  return true;
}
// the best times and the ghost car of a track that is no more
function ownForget(key) { try { for (const k of [BEST + key, "ghost-" + key, "ghost-" + key + "-2"]) localStorage.removeItem("rallyt-" + k); } catch (_) { /* no storage */ } }
function ownRemove(i) {
  const o = ownFiles[i], car = CARS[carI]; if (!o) return;
  if (!o.off) {
    if (o.key) { if (level === o.key) setLevel("smaland", true); ownForget(o.key); }
    else if (car === o.def) setCar(0);
    const now = CARS[carI]; ownTake(o); carI = Math.max(0, CARS.indexOf(now));
  }
  ownFiles.splice(i, 1); ownStore(); levelInfo();
  ownSay = { ok: t("ownGone", { name: ownTitle(o) }) }; buildOwn();
}
const ownTitle = (o) => (o.def ? o.def.name : String(o.file.id).slice(0, 40));
const ownFileText = (o) => JSON.stringify(o.file, null, 1).replace(/\[\s+([^[\]{}]*?)\s+\]/g, (_, s) => "[" + s.replace(/\s*\n\s*/g, " ") + "]") + "\n"; // a point on one line
// Sending one on: Android's share sheet with the text (the app), the phone's with the file, else a download
async function ownShare(i) {
  const o = ownFiles[i], text = o && ownFileText(o); if (!o) return;
  if (window.RallytApp && RallytApp.share) { RallytApp.share(text); return; }
  if (navigator.canShare && matchMedia("(pointer: coarse)").matches) for (const [end, type] of [[".json", "application/json"], [".txt", "text/plain"]]) { // (many browsers share no .json)
    const files = [new File([text], o.file.id + ".rallyt" + end, { type })]; if (!navigator.canShare({ files })) continue;
    try { await navigator.share({ files, title: ownTitle(o) }); return; } catch (e) { if (e && e.name === "AbortError") return; break; }
  }
  const a = document.createElement("a"), url = URL.createObjectURL(new Blob([text], { type: "application/json" }));
  a.href = url; a.download = o.file.id + ".rallyt.json"; a.click(); setTimeout(() => URL.revokeObjectURL(url), 10000);
}
// copied, or in the app (whose WebView may not) given to the share sheet
async function ownCopy(text, b) {
  if (window.RallytApp && RallytApp.share) { RallytApp.share(text); return; }
  const was = b.textContent;
  try { await navigator.clipboard.writeText(text); b.textContent = t("copied"); setTimeout(() => (b.textContent = was), 2500); }
  catch (_) { opt("ownText", (el) => { el.closest("details").open = true; el.value = text; el.focus(); el.select(); }); }
}
async function ownFilesIn(files) {
  let n = 0, last = null;
  for (const f of files) {
    if (f.size > OWN_MAX * 4) { ownSay = { bad: t("ownBad"), errors: [`${f.name}: the file is too large`] }; buildOwn(); return; }
    if (!(await ownImport(await f.text()))) return; // the first that is wrong is shown
    n++; last = ownSay;
  }
  if (n > 1) { ownSay = { ok: t("ownMany", { n }) }; buildOwn(); } else if (last) ownSay = last;
}

// ---------- the screen ----------
function buildOwn() {
  if (mode !== "own") return;
  const row = (o, i) => `<div class="part"><div><b>${o.file.kind === "car" ? "🚗" : "🏁"} ${esc(ownTitle(o))}</b><small>${o.off ? t("ownOld") : esc((o.def.by ? t("ownBy", { name: o.def.by }) + " · " : "") + tx(o.def.desc))}</small></div>` +
    `<span class="ownDo">${o.off ? "" : `<button class="ghost" data-pick="${i}">${t("ownPick")}</button>`}<button class="ghost" data-share="${i}">${t("ownShare")}</button><button class="ghost" data-gone="${i}" aria-label="${esc(t("ownRemove", { name: ownTitle(o) }))}">🗑</button></span></div>`;
  const say = ownSay ? (ownSay.ok ? `<p class="prize">✓ ${esc(ownSay.ok)}</p>` : `<div class="ownBad"><p>${esc(ownSay.bad)}</p>${ownSay.errors.length ? `<p class="help">${t("ownErrors")}</p><pre tabindex="0">${esc(ownSay.errors.slice(0, 20).join("\n"))}</pre><button class="ghost" id="ownErrCopy">${t("ownErrCopy")}</button>` : ""}</div>`) : "";
  $("ownBody").innerHTML =
    `<p class="help">${t("ownHelp")}</p><div aria-live="polite" id="ownSay">${say}</div>` +
    `<button class="start" id="ownOpen">${t("ownOpen")}</button><input type="file" id="ownInput" accept=".json,.txt,application/json,text/plain" multiple hidden>` +
    `<details id="ownPaste"><summary>${t("ownPaste")}</summary><textarea id="ownText" rows="4" spellcheck="false" aria-label="${esc(t("ownPaste"))}"></textarea><button class="ghost wide" id="ownAdd">${t("ownAdd")}</button></details>` +
    `<h2>${t("ownYours")}</h2>` + (ownFiles.length ? ownFiles.map(row).join("") : `<p class="help">${t("ownNone")}</p>`) +
    `<h2>${t("ownMake")}</h2><p class="help">${t("ownMakeHelp")}</p><button class="ghost wide" id="ownGuide">${t("ownGuide")}</button><p class="help">${t("ownRoom")}</p>` +
    `<p class="help">${t("freeGame")} <a id="ownJoin" href="${JOIN_URL}" target="_blank" rel="noopener">${t("joinIn")}</a></p>`;
  $("ownOpen").onclick = () => $("ownInput").click();
  $("ownInput").onchange = (e) => { const f = [...e.target.files]; e.target.value = ""; ownFilesIn(f); };
  $("ownAdd").onclick = () => { if ($("ownText").value.trim()) ownImport($("ownText").value); };
  $("ownGuide").onclick = (e) => ownGuide(e.currentTarget);
  opt("ownErrCopy", (b) => (b.onclick = () => ownCopy(t("ownErrAsk") + "\n\n" + ownSay.errors.join("\n"), b)));
  const each = (k, f) => $("ownBody").querySelectorAll(`[data-${k}]`).forEach((b) => (b.onclick = () => f(+b.dataset[k], b)));
  each("pick", (i) => { const o = ownFiles[i]; closeOwn(); if (o.key) pickLevel(o.key); else setCar(CARS.indexOf(o.def)); });
  each("share", ownShare);
  each("gone", (i, b) => { if (b.dataset.sure) ownRemove(i); else { b.dataset.sure = 1; b.textContent = t("ownSure"); } });
}
async function ownGuide(b) {
  let text = ""; try { const r = await fetch("js/own-files.md"); if (r.ok) text = await r.text(); } catch (_) { /* offline, and not in the cache */ }
  if (text) await ownCopy(text, b); else { ownSay = { bad: t("ownNoGuide"), errors: [] }; buildOwn(); }
}
function openOwn() { if (netOn()) return; ownSay = null; mode = "own"; buildOwn(); showPanel("ownPanel"); $("ownPanel").scrollTop = 0; $("ownOpen").focus({ preventScroll: true }); }
function closeOwn() { if (ownBusy) return; mode = "menu"; showPanel("choose"); $("ownBtn").focus({ preventScroll: true }); }
if (typeof document !== "undefined") {
  // a file dropped on the screen
  addEventListener("dragover", (e) => { if (typeof mode !== "undefined" && mode === "own") e.preventDefault(); });
  addEventListener("drop", (e) => { if (typeof mode === "undefined" || mode !== "own") return; e.preventDefault(); if (e.dataTransfer.files.length) ownFilesIn([...e.dataTransfer.files]); });
}
// @license-end
