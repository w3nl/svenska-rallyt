// @license magnet:?xt=urn:btih:1f739d935676111cfff4b4693e3816e664797050&dn=gpl-3.0.txt GPL-3.0
// Svenska Rallyt: the seasons, the levels (tracks) and the cars.

// Seasons give the light, the colours and the grip; levels (below) pick one and add their own track and landscape.
// grip / max are per surface: 0 road, 1 verge, 2 terrain, 3 ice (a frozen lake in winter)
const SEASONS = {
  sommar: {
    icon: "☀", sky: 0xa8d8f0, fog: [120, 380], hemi: [0xffffff, 0x5d7f3e, 0.5], sun: [0xfff0d0, 0.72],
    ground: 0x78b04f, berm: 0xcdb489, road: 0x6f6d72, mark: 0xf5f2ea, dust: 0xd8c39a,
    grip: [7, 5.2, 4, 1], max: [1, 0.88, 0.7, 0.5], winter: false, clouds: 0.45
  },
  vinter: {
    icon: "❄", sky: 0xd3dde8, fog: [70, 260], hemi: [0xeef4ff, 0x9aa6b4, 0.48], sun: [0xfff2e0, 0.5],
    ground: 0xe6ecf3, berm: 0xf6f8fb, road: 0xa39a90, mark: 0x7d7369, dust: 0xffffff,
    grip: [3.6, 3, 2.6, 0.7], max: [0.95, 0.85, 0.68, 0.9], winter: true, clouds: 0.75
  },
  // wet tarmac grips a little less; birches in yellow, orange and red, fly agarics and a moose-hunting tower
  host: {
    icon: "🍂", sky: 0xc4d2dc, fog: [140, 520], hemi: [0xfff4e6, 0x7a6a3a, 0.5], sun: [0xffd6a0, 0.66],
    ground: 0x8c9a48, berm: 0xa48d68, road: 0x5c5a60, mark: 0xf0ece0, dust: 0xb89c72,
    grip: [6.2, 4.7, 3.5, 1], max: [1, 0.87, 0.68, 0.5], winter: false, autumn: true, clouds: 0.9
  }
};

// The time of day: the light over the season. lamps is how strongly the car's headlights light the road (0 none),
// sunAt where the sun (or moon) stands relative to the car, stars a starry sky with the moon.
const TIMES = {
  dag: {},
  schemer: { icon: "🌇", sky: 0xe9a27a, hemi: [0xffd2b0, 0x4a4060, 0.42], sun: [0xff9c5a, 0.62], sunAt: [-95, 24, -40], lamps: 0.6 },
  nacht: { icon: "🌙", sky: 0x0a1428, hemi: [0x5872ad, 0x121826, 0.34], sun: [0xa8bcff, 0.3], lamps: 1, stars: true, clouds: 0.2 }
};

// The levels, each a real Swedish landscape with its own name. The menu and ↑ ↓ follow this order; the key is
// what is stored (best laps) and sent to other players, so never rename one. A level takes everything from its
// season and may override any of it. Its own fields: name (a place name, the same in every language), desc,
// season, time (a key of TIMES, "dag" if left out), seed (the decor's random numbers), route (the road, see below; or
// track(a), the road's distance from the centre at angle a, as the first levels had), and
// optionally rise(u) the road's height in metres along the lap (u 0…1), hills the height of the hills beside the
// road, peaks of the mountains far away, river { a angle, off offset, w half-width, col, bridge: "wood" | "arch" },
// gravel (a gravel road with wheel tracks), pines (share of pines), reindeer, aurora (northern lights), clouds (0 a
// clear sky … 1 many clouds; the season and the time of day set it too), rain, overcast (grey clouds and no sun disc),
// falls { bridge, up, h } (a waterfall beside the river; with great: true the whole river falls over a cliff instead),
// canal { line, top, low, locks: [x, length], n, open: [crossings] } (a canal with a staircase of locks, lifting bridges and an
// aqueduct: js/canal.js),
// locks { bridge, up } (a canal lock in the river, `up` metres upstream of the given bridge, numbered from 0),
// tunnels [[from, to], …] (lap fractions where the road goes through a mountain, with a rock cutting before and
// after), sea (the coast on the east side: land beyond it drops into the sea; coast: how many metres past the road's
// easternmost point, 120 if left out), raukar (limestone sea stacks along
// the coast), mills (old wooden post mills whose sails turn in the wind), stonewall (low stone walls for the fences),
// stage (a point-to-point stage: the route runs from its first point to its last, driven once from start to finish),
// treeline (metres: no trees above it, the bare fell's heath instead), shore (with sea: the coastline follows the
// road's seaward edge, `coast` metres beyond it, so bays reach in where the road turns inland), skerries (granite
// shores and islets with lone pines and sailing boats), boathouses (red sjöbodar with piers along the shore),
// lighthouse (a lighthouse on the shore beyond the stage's finish, its beam turning), seaCol (the sea's colour),
// icelake { from, to, w } (a big frozen lake the road crosses on a ploughed ice road between snowbanks, from lap
// fraction `from` to `to`, some w metres wide each way; rise(u) must keep the road flat over it), lake { from, to, w, isles, col }
// (a big open lake the road crosses on a causeway, water on both sides; also flat; isles [[place along it 0…1, side], …]),
// party [u, side] (a midsummer party beside the road), mist (the colour of the mist over the water), jumps [u, …] (kickers
// on the road where the car really flies: a ramp up to a lip and a long drop after it, with a crowd and a warning
// sign), sami (a Sami camp: kåtor with smoke from their fires, sleds and a reindeer fence), dome [top, glow] (a sky
// that fades from the fog's colour at the horizon to `top` overhead, with a `glow` round the low sun), forest (0 open
// land … 1 deep woods: how much of the road runs through forest, a wall of spruces, pines and birches from just past
// the ditch, with clearings; left out, only the trees scattered over the land), crossing (how many places along the
// lap where moose, or reindeer where the level has them, cross the road now and then, each with a warning sign before
// it; 1 by default, 0 none),
// city [[from, to, side], …] (lap fractions lined with town houses, blocks behind and street lamps; side 1 right, -1
// left, 0 both), factory [u, side] (the car factory with its yard of new cars beside the road), harbour { … } (ships,
// cranes, containers and a ferry on the river: js/city.js), with river.quay (a harbour at sea level between stone
// quays), river.bend (how much it meanders, 1 by default) and river.cable (the bridge that is a suspension bridge),
// country { … } (the open farmland of the south, js/country.js: fields of rape and wheat, farms, a castle and a church,
// avenues, orchards and a stone ship), groves [[from, to], …] (forest only along these stretches), beech (beeches
// instead of spruces and pines), beach (white sand along the sea),
// sound [[z, island's shore x, mainland's shore x], …] (a sound that runs north and south between two shores, part of the
// sea; the road crosses it on a long, high bridge, as high as rise(u) says: js/island.js), alvar (bare limestone heath with
// orchids and junipers), sheep [[u, side, how many], …] (grazing flocks), ruin [x, z, turn] (a castle's ruin), walls [[from, to,
// side], …] (where the fences or stone walls stand), mills also as [[u, side, how many], …] (rows of mills), lighthouse: "tall"
// (a white tower of 42 m straight behind a stage's finish),
// rail { from, to, off, start } (a railway beside the road between two lap fractions, with an ore train that races you, and
// the road's bridge over it further on: js/rail.js), ore { x, z, r, h } (the terraced iron mountain), chapel [u, side, metres]
// (the red wooden church), fair (a winter level without falling snow),
// storm (no stars or moon, howling wind, the lighthouse's beam far out, no boats), surf [[from, to, side, off], …] (waves that
// break over the road between two lap fractions, from that side (1 right, −1 left), and shove the car; with `off` on the shore
// `off` metres from the road's middle, only to see), bascule (a drawbridge at that lap fraction, over a jump), village [[from,
// to, side], …] (rows of wooden houses along the road): js/coast.js,
// balloons { meadow: [u, side], sky } (hot-air balloons: some in a meadow beside the road, `sky` of them drifting with the
// wind over the land and the lake), hall [x, z, turn] (the shell of a small castle), orchards [[from, to, side], …] (pear trees), candy
// [[from, to], …] (a street with candy canes, stalls and pennants, in a village), isle { x, z, len, w } (a long island in the lake,
// with a pier beside the finish and a ferry to it): js/vattern.js,
// cuts [[from, to, side, height], …] (the road cut through old snow, a wall `height` metres high beside it; side 0: both), galleries
// [[from, to, side], …] (snow galleries, the snow leaning on that side, open on the other), melt [[u, side], …] (meltwater over the
// road), floes (ice floes on the lakes), lift [u, side, metres] (a chairlift), cairn (the border cairn at the finish): js/midnight.js,
// channel { line, from } (an icebreaker's channel through an icelake), ridges (pressure ridges at the jumps on the ice), cloudCol: js/bothnia.js,
// banks (high ploughed snowbanks along the whole road that a car can lean on), fires (a bonfire behind every crowd), torches
// [[from, to], …] (little flames on both sides, along the ice road), timber [[u, side], …] (stacks of logs): js/winter.js,
// wild { kind: groups, … } (wild animals beside the road; only what really lives there, see docs/wildlife.md), elk: false (no moose
// and no crossings: Gotland), pasture [[u, side, kind, how many], …] (a fenced field with cows, horses, goats or sheep), swans and
// seals (how many families and rocks; whooper: the northern swans): js/animals.js, crowds [[u, side], …] (more spectators in a
// town), rink [u, side] (an ice rink with skaters: js/city.js),
// sea: "west" (the coast on the west side instead), seaview (no forest between the road and the sea; "wide": groups of trees with a view between them, low hills, granite and junipers; view: how many metres inland that goes, 90 by default).
// wind: [from, m/s]: where the wind comes from in compass degrees (north is +z, east is −x) and how hard it blows.
// Every flag flies with it, dust and snow drift with it, and it pushes the car: a tailwind gives top speed, a
// headwind costs it, a crosswind pushes you sideways (more on ice and in a light car); tunnels and cuttings shelter.
// A route is drawn the way roads are designed: corner points [x, z, r] on the map (in metres; x is west, z north),
// with straights between them and at every corner a bend of radius r that turns from one straight onto the next. A
// hairpin is two corners close together, each turning about 90°. The lap starts halfway along the straight from the
// first point to the second (the finish and the grid stand there), so make that one long.
// routePath(route, n): n samples evenly along the lap as { x, z, tx, tz }, its length len, and how much room each
// corner's bend leaves on its straights (room: metres, negative where two bends overlap; checked by the tests).
// open: a point-to-point stage instead of a lap: the road runs from the first point to the last (their r is not
// used), sample 0 on the first point and the last sample on the last point, and nothing joins the two ends.
function routePath(route, n, open) {
  const N = route.length, P = (i) => route[(i + N) % N];
  const corners = route.map((c, i) => {
    const a = P(i - 1), b = P(i + 1), ux = c[0] - a[0], uz = c[1] - a[1], vx = b[0] - c[0], vz = b[1] - c[1];
    const lu = Math.hypot(ux, uz), lv = Math.hypot(vx, vz), h0 = Math.atan2(ux, uz), turn = Math.atan2(ux * vz - uz * vx, ux * vx + uz * vz);
    const end = open && (i === 0 || i === N - 1); // an open road's two ends have no bend
    const d = end ? 0 : c[2] * Math.tan(Math.abs(turn) / 2); // from the corner point back to where the bend starts
    return { x: c[0], z: c[1], r: c[2], h0, turn: end ? 0 : -turn, d, lu, lv, ux: ux / lu, uz: uz / lu, vx: vx / lv, vz: vz / lv };
  });
  const room = (open ? corners.slice(0, -1) : corners).map((c, i) => c.lv - c.d - corners[(i + 1) % N].d);
  // the pieces, from the start halfway along the first straight (an open road: from its first point): straights and
  // bends, each { x, z, h, len, sg, r }
  const segs = [], c0 = corners[0], c1 = corners[1];
  const s0x = open ? c0.x : c0.x + c0.vx * c0.lv / 2, s0z = open ? c0.z : c0.z + c0.vz * c0.lv / 2, h1 = Math.atan2(c0.vx, c0.vz);
  segs.push({ x: s0x, z: s0z, h: h1, len: (open ? c0.lv : c0.lv / 2) - c1.d, sg: 0 });
  for (let k = 1; k <= (open ? N - 2 : N); k++) {
    const c = corners[k % N], nx = corners[(k + 1) % N];
    const ax = c.x - c.ux * c.d, az = c.z - c.uz * c.d, h = Math.atan2(c.ux, c.uz);
    segs.push({ x: ax, z: az, h, len: Math.abs(c.turn) * c.r, sg: Math.sign(c.turn), r: c.r });
    const bx = c.x + c.vx * c.d, bz = c.z + c.vz * c.d, hv = Math.atan2(c.vx, c.vz);
    segs.push({ x: bx, z: bz, h: hv, len: k === N ? c.lv / 2 - c.d : c.lv - c.d - nx.d, sg: 0 });
  }
  const len = segs.reduce((s, g) => s + g.len, 0), out = [];
  let g = 0, from = 0;
  for (let i = 0; i < n; i++) {
    const d = i / (open ? n - 1 : n) * len;
    while (d > from + segs[g].len && g < segs.length - 1) { from += segs[g].len; g++; }
    const sg = segs[g], s = d - from;
    let x, z, h;
    if (!sg.sg) { h = sg.h; x = sg.x + Math.sin(h) * s; z = sg.z + Math.cos(h) * s; }
    else { h = sg.h + sg.sg * s / sg.r; x = sg.x + sg.sg * sg.r * (Math.cos(sg.h) - Math.cos(h)); z = sg.z + sg.sg * sg.r * (Math.sin(h) - Math.sin(sg.h)); }
    out.push({ x, z, tx: Math.sin(h), tz: Math.cos(h) });
  }
  return { pts: out, len, room };
}
// 0 below 0, 1 above 1, and an S-curve between (for rise(u): a climb that starts and ends gently)
function smooth01(v) { v = Math.max(0, Math.min(1, v)); return v * v * (3 - 2 * v); }
// an open pit (pit { x, z, r, floor, deep, yard }): how far below the rim the road lies at a point, from 0 at r metres from
// the middle down to -deep at floor metres (the land and what stands there: js/mine.js)
function pitDrop(P, x, z) { return -P.deep * Math.max(0, Math.min(1, (P.r - Math.hypot(x - P.x, z - P.z)) / (P.r - P.floor))); }
// a lap's hills that leave the stretch round the start flat
const lapHills = (u) => smooth01((u - 0.08) / 0.08) * smooth01((0.93 - u) / 0.08);
const LEVELS = {
  smaland: {
    feud: [0.4, 1, "Igelkott", "Groda"],
    name: "Småland", season: "sommar", seed: 11,
    desc: { nl: "Bossen, blauwe meren en rode huisjes", en: "Forests, blue lakes and red cottages", sv: "Skogar, blå sjöar och röda stugor" },
    wild: { roe: 4, fallow: 2, fox: 3, hare: 4, boar: 2, lynx: 1 }, swans: 3, pasture: [[0.15, 1, "cow", 5], [0.72, -1, "horse", 4]], work: [[0.3, -1]],
    route: [[300, -270, 70], [-220, -275, 90], [-420, -170, 70], [-360, -40, 40], [-430, 70, 45], [-310, 170, 40], [-380, 300, 45], [-130, 290, 60],
      [-75, 110, 19], [-25, 110, 19], [20, 300, 55], [260, 290, 60], [230, 150, 40], [380, 60, 50], [420, -130, 70]],
    river: { a: 0.05, off: -30, w: 5, col: 0x3f7fa6, bridge: "wood" },
    rise: (u) => lapHills(u) * (7 * Math.sin((u - 0.1) * Math.PI * 7) + 3 * Math.sin(u * Math.PI * 17)), hills: 24,
    village: [[0.604, 0.642, 1], [0.604, 0.642, -1]], forest: 1, wind: [225, 3.5]
  },
  varmland: {
    tale: [0.62, 1, "tow", "Björn", "Svan"], // the two neighbours, on their rally (js/feud.js)
    name: "Värmland", season: "vinter", seed: 29, houses: ["red", "painted"],
    desc: { nl: "Sneeuw, ijs en bevroren meren", en: "Snow, ice and frozen lakes", sv: "Snö, is och frusna sjöar" },
    wild: { wolf: 1, lynx: 1, fox: 2, hare: 5, roe: 3 },
    route: [[360, -240, 100], [-260, -270, 130], [-430, -120, 90], [-380, 120, 110], [-420, 250, 22], [-370, 290, 22], [-250, 140, 60],
      [-100, 200, 80], [20, 300, 60], [200, 260, 70], [240, 170, 22], [290, 195, 22], [420, 300, 25], [430, -60, 80]],
    river: { a: 0.05, off: 50, w: 7, col: 0x35586c, bridge: "wood" },
    rise: (u) => lapHills(u) * (8 * Math.sin((u - 0.1) * Math.PI * 6) + 3 * Math.sin(u * Math.PI * 15)), hills: 26,
    banks: true, walls: [], timber: [[0.252, 1], [0.56, -1], [0.848, 1]], forest: 1, wind: [20, 5]
  },
  // the fells in late summer: a gravel road that climbs up a ladder of hairpins, through a tunnel in the ridge and
// down again, over a mountain river on two wooden bridges
  jamtland: {
    feud: [0.3, 1, "Bäver", "Järv"],
    name: "Jämtland", season: "sommar", seed: 47, houses: ["dala", "red"],
    desc: { nl: "Fjellen, grindweg en rendieren", en: "Fells, a gravel road and reindeer", sv: "Fjäll, grusväg och renar" },
    wild: { bear: 1, lynx: 1, fox: 2, hare: 4 }, swans: 2, whooper: true, pasture: [[0.38, 1, "cow", 5], [0.7, -1, "goat", 7]],
    sky: 0x96c8ee, fog: [220, 820], hemi: [0xffffff, 0x63774a, 0.52], sun: [0xfff4dc, 0.78],
    ground: 0x7b9a4e, berm: 0xb5a586, road: 0x9c8b72, mark: 0x7f6f58, dust: 0xcdbb95,
    grip: [5.6, 4.8, 4, 1], max: [0.97, 0.88, 0.7, 0.5],
    route: [[340, -260, 70], [-200, -270, 70], [-430, -240, 45], [-400, -60, 60], [-160, -20, 20], [-140, 25, 20], [-380, 60, 20],
      [-380, 110, 20], [-150, 140, 20], [-130, 185, 20], [-380, 220, 40], [-360, 310, 40], [0, 300, 70], [200, 200, 50], [380, 290, 60],
      [430, 60, 60], [300, -60, 50]],
    rise: (u) => -14 + 56 * smooth01((u - 0.18) / 0.3) - 56 * smooth01((u - 0.64) / 0.3) + 4 * Math.sin(u * Math.PI * 12),
    hills: 26, peaks: 150, river: { a: 0.03, off: -160, w: 7, col: 0x4aa3bd, bridge: "wood" }, tunnels: [[0.55, 0.61]],
    gravel: true, pines: 0.25, reindeer: true, forest: 0.35, wind: [270, 8]
  },
  // the river valley: rolling hills and a wide river that the road crosses four times on steel arch bridges
  dalarna: {
    feud: [0.35, -1, "Svan", "Björn"],
    name: "Dalarna", season: "host", seed: 63, houses: ["dala"],
    desc: { nl: "Rivierdal met stalen bruggen", en: "A river valley with steel bridges", sv: "Älvdal med stålbroar" },
    wild: { bear: 1, lynx: 1, fox: 3, roe: 4, hare: 3 }, swans: 2, whooper: true, pasture: [[0.3, -1, "horse", 5]], work: [[0.5, 1]],
    route: [[380, -260, 70], [-200, -280, 90], [-420, -150, 60], [-400, 230, 70], [-250, 300, 60], [-120, 200, 40], [-60, -80, 35],
      [60, -80, 35], [120, 200, 40], [250, 300, 60], [420, 220, 70], [430, -100, 60]],
    rise: (u) => 6 * Math.sin(u * Math.PI * 10 + 1) + 4 * Math.sin(u * Math.PI * 16),
    hills: 32, river: { a: 0.02, off: 60, w: 10, col: 0x3f7896, bridge: "arch" }, rain: true, forest: 0.9, wind: [200, 6]
  }
};
// polar night far up north: a winding road over the fells under the northern lights, through a tunnel and over
// a river in its gorge twice, reindeer by the road
LEVELS.abisko = {
    tale: [0.35, 1, "signs"], // the two neighbours, on their rally (js/feud.js)
  name: "Abisko", season: "vinter", time: "nacht", seed: 83, houses: ["timber", "red"],
  desc: { nl: "Poolnacht onder het noorderlicht", en: "Polar night under the northern lights", sv: "Polarnatt under norrskenet" },
  wild: { arcticfox: 2, fox: 2, hare: 5 },
  route: [[400, -220, 90], [-300, -280, 110], [-430, -100, 70], [-330, 0, 25], [-370, 50, 25], [-430, 230, 70], [-200, 310, 70],
    [-60, 150, 45], [100, 300, 60], [300, 250, 25], [270, 180, 25], [430, 20, 60]],
  rise: (u) => 9 * Math.sin(u * Math.PI * 2 + 0.3) + 5 * Math.sin(u * Math.PI * 14 + 1.2),
  hills: 22, peaks: 170, pines: 0.15, reindeer: true, aurora: true, forest: 0.3, wind: [300, 9.5],
  river: { a: -0.25, off: -10, w: 6, col: 0x22384c, bridge: "arch" }, tunnels: [[0.56, 0.615]]
};
// the High Coast: steep hills straight out of the sea, a road through two tunnels, and a hard wind off the sea
LEVELS.hogakusten = {
    tale: [0.55, 1, "coffee", "Gulsparv", "Järv"], // the two neighbours, on their rally (js/feud.js)
  name: "Höga Kusten", season: "sommar", seed: 97, houses: ["painted", "red"],
  desc: { nl: "Steile kust, tunnels en harde zeewind", en: "A steep coast, tunnels and a hard sea wind", sv: "Brant kust, tunnlar och hård havsvind" },
  wild: { roe: 4, fox: 3, hare: 3, lynx: 1 }, seals: 4, swans: 2,
  sky: 0x9cc0d8, fog: [160, 620], hemi: [0xf4f8ff, 0x5c7448, 0.5], sun: [0xfff2dc, 0.7],
  route: [[360, -240, 70], [-180, -280, 80], [-380, -180, 60], [-430, 20, 80], [-330, 160, 45], [-400, 280, 60], [-150, 300, 60],
    [-80, 150, 30], [40, 220, 40], [200, 310, 60], [420, 200, 60], [330, 40, 40], [420, -80, 50]],
  rise: (u) => 10 * Math.sin(u * Math.PI * 4 + 1.4) + 5 * Math.sin(u * Math.PI * 10 + 0.3),
  hills: 34, peaks: 70, pines: 0.7, sea: true, seaview: "wide", coast: 80, skerries: true, boathouses: true,
  tunnels: [[0.4, 0.46], [0.6, 0.66]], river: { a: 0.4, off: -20, w: 9, col: 0x3d6f8e, bridge: "arch" },
  clouds: 0.8, forest: 0.9, wind: [95, 14]
};
// Gotland on a midsummer evening: pale limestone gravel roads, stone walls and old post mills on the island, the
// sea along the east coast with its limestone stacks (raukar) standing in the water, and a stream crossed twice
LEVELS.gotland = {
    tale: [0.3, 1, "tow", "Älg", "Varg"], // the two neighbours, on their rally (js/feud.js)
  name: "Gotland", season: "sommar", time: "schemer", seed: 109, houses: ["kalk"],
  desc: { nl: "Kalksteenkust, raukar en molens", en: "A limestone coast, sea stacks and mills", sv: "Kalkkust, raukar och väderkvarnar" },
  elk: false, wild: { rabbit: 6, roe: 4 }, seals: 3, pasture: [[0.12, -1, "sheep", 8], [0.5, 1, "horse", 5], [0.74, -1, "sheep", 7]],
  fog: [180, 720], ground: 0x8fa656, berm: 0xd6ccb4, road: 0xcdc3ab, mark: 0xa89c82, dust: 0xe6dcc4,
  grip: [5.8, 4.9, 4, 1], max: [0.97, 0.88, 0.7, 0.5],
  route: [[300, -280, 70], [-150, -300, 80], [-430, -200, 60], [-440, 0, 90], [-420, 200, 60], [-300, 310, 50], [-180, 230, 30],
    [-230, 120, 30], [-120, 60, 35], [0, 150, 40], [60, 300, 50], [250, 280, 40], [200, 160, 25], [330, 100, 30], [420, -40, 60],
    [400, -200, 50]],
  rise: (u) => 4 * Math.sin(u * Math.PI * 6 + 0.8) + 2 * Math.sin(u * Math.PI * 14),
  hills: 14, pines: 0.75, gravel: true, sea: true, coast: 80, raukar: true, mills: true, stonewall: true,
  river: { a: 0, off: -60, w: 5, col: 0x4a6f86, bridge: "wood" }, wind: [235, 9]
};
// Stekenjokk, the wilderness road over the fells in the autumn's colours (ruska): a point-to-point stage (stage),
// not a lap. From the start in a forest valley, over a mountain river, a ladder of hairpins climbs above the tree
// line (treeline) onto the bare, red-brown fell under snow-capped peaks, through a tunnel in a rock ridge, over a
// couple of crests where the car goes light, and down again over the river to the finish
LEVELS.stekenjokk = {
    tale: [0.4, 1, "coffee", "Grönfink", "Säl"], // the two neighbours, on their rally (js/feud.js)
  name: "Stekenjokk", season: "host", seed: 131, houses: ["timber"], stage: true, samples: 2400,
  desc: { nl: "Bergpas in herfstkleuren", en: "A mountain pass in autumn colours", sv: "Fjällväg i höstfärger" },
  wild: { bear: 1, arcticfox: 5, hare: 6 }, swans: 2, whooper: true,
  sky: 0x8cc4ee, fog: [240, 1000], hemi: [0xfff6ea, 0x6e5a3a, 0.52], sun: [0xffe6c0, 0.76], clouds: 0.35,
  route: [[-405, -740, 0], [-125, -755, 80], [95, -675, 60], [305, -735, 50], [545, -640, 60], [535, -480, 45],
    [295, -440, 22], [290, -385, 22], [535, -345, 22], [540, -290, 22], [325, -250, 40], [195, -110, 45],
    [305, 40, 50], [15, 30, 70], [-155, -60, 50], [-55, -190, 30], [-105, -300, 35], [-275, -350, 40],
    [-225, -520, 45], [-405, -550, 40], [-535, -380, 50], [-445, -180, 45], [-545, 10, 50], [-375, 140, 50],
    [-175, 200, 60], [-5, 140, 35], [155, 230, 40], [375, 180, 55], [545, 280, 50], [515, 460, 40], [255, 420, 24],
    [240, 485, 22], [485, 530, 22], [495, 600, 22], [235, 650, 40], [105, 760, 40], [-55, 600, 45], [-225, 670, 50],
    [-395, 740, 45], [-625, 525, 0]],
  // the valley, the climb up the hairpins, the fell (a crest to fly over, the first tunnel), down past the lake
  // country, up again to the high fell and the second tunnel, and down the last hairpins to the finish
  rise: (u) => 64 * smooth01((u - 0.107) / 0.161) + 8 * smooth01((u - 0.295) / 0.064) - 44 * smooth01((u - 0.408) / 0.107) +
    62 * smooth01((u - 0.53) / 0.17) - 45 * smooth01((u - 0.76) / 0.2) + 2.5 * Math.sin(u * Math.PI * 36) +
    2.2 * Math.exp(-(((u - 0.024) / 0.003) ** 2)) + 2.6 * Math.exp(-(((u - 0.371) / 0.003) ** 2)),
  hills: 30, peaks: 230, treeline: 40, pines: 0.5, reindeer: true, tunnels: [[0.318, 0.338], [0.703, 0.719]],
  river: { a: -0.9, off: -300, w: 6, col: 0x3f86a8, bridge: "wood" }, falls: { bridge: 0, up: 70, h: 28 }, forest: 0.8, wind: [300, 7]
};
// Trollhättan: wet tarmac beside the Göta älv, past the town's old houses and the car factory,
// across the canal and past the falls, with a climb through the woods.
LEVELS.trollhattan = {
    tale: [0.45, 1, "signs"], // the two neighbours, on their rally (js/feud.js)
  name: "Trollhättan", season: "host", time: "schemer", seed: 149, houses: ["painted", "red"],
  desc: { nl: "Göta älv, sluizen en waterval in de mist", en: "Göta älv, locks and falls in the mist", sv: "Göta älv, slussar och fall i dimman" },
  wild: { roe: 3, red: 2, boar: 2, fox: 2, hare: 3 }, swans: 4, crowds: [[0.04, 1], [0.21, -1]],
  sky: 0x91a3ad, fog: [65, 265], hemi: [0xdbe8f1, 0x6d604c, 0.62], sun: [0xe3eaf0, 0.27], lamps: 0.85,
  clouds: 1, overcast: true, rain: true, road: 0x45484f, ground: 0x68764a, grip: [5.4, 4.4, 3.5, 1],
  route: [[326, -375, 60], [335, 5, 45], [413, 135, 38], [322, 305, 65], [-265, 310, 55], [-450, 205, 45],
    [-390, 45, 22], [-320, 5, 22], [-235, 152, 28], [-151, 130, 25], [-195, -23, 35],
    [-393, -160, 45], [-390, -310, 55], [-205, -355, 44], [115, -345, 50]],
  rise: (u) => 7 + 7 * Math.cos((u - 0.06) * Math.PI * 2) + 3.4 * Math.sin(u * Math.PI * 6 + 0.7) + 1.4 * Math.sin(u * Math.PI * 12),
  hills: 25, pines: 0.65, river: { a: Math.PI / 2, off: 15, w: 15, col: 0x365764, bridge: "arch" },
  locks: { bridge: 0, up: 40 }, falls: { bridge: 1, up: 65, h: 18, bank: -3 }, forest: 1, wind: [225, 5.5],
  city: [[-0.05, 0.13, 0], [0.19, 0.235, 0], [0.3, 0.335, 0]], factory: [0.02, -1]
};
// Göteborg on a summer evening, the sun going down over the sea: a point-to-point stage of some 11 km from the gates of
// the car factory to the sea. Over the forest hills and a low steel bridge into the harbour town on the west coast;
// along its quays past a four-masted barque and up through streets of old wooden houses; over the big suspension bridge
// at the river's mouth, high over the ships and in the side wind; past the old shipyard and out along the archipelago
// coast, over the hills and back to the shore, to the finish at the lighthouse. (sea: "west" puts the sea on that side)
LEVELS.goteborg = {
    tale: [0.55, 1, "signs"], // the two neighbours, on their rally (js/feud.js)
  name: "Göteborg", season: "sommar", time: "schemer", seed: 173, houses: ["painted"], stage: true, samples: 3800,
  desc: { nl: "Havenstad aan zee, een grote hangbrug en de scheren", en: "A harbour town by the sea, a great suspension bridge and the skerries", sv: "Hamnstad vid havet, en stor hängbro och skärgård" },
  wild: { roe: 5, fox: 3, hare: 4 }, seals: 5, swans: 5, crowds: [[0.365, 1], [0.44, -1]],
  sky: 0xe8a283, fog: [220, 900], hemi: [0xf6d2c4, 0x4c4a66, 0.5], sun: [0xffa566, 0.66], sunAt: [95, 21, 12], lamps: 0.75,
  dome: [0x34508f, 0xffa765], clouds: 0.45, road: 0x54545c, berm: 0x8f8a80,
  route: [[-760,1330,0], [-740,1100,70], [-500,1040,60], [-330,1160,50], [-120,1050,50], [-190,860,40], [-430,870,45], [-690,840,50],
    [-700,620,50], [-500,560,40], [-330,650,45], [-130,560,45], [-170,370,40], [-400,340,45], [-630,300,60], [-630,-155,45],
    [-130,-150,35], [-180,-280,30], [-60,-370,35], [60,-160,40], [300,-165,38], [270,-320,40], [100,-430,45], [-160,-460,50],
    [-380,-330,45], [-590,-420,50], [-560,-650,50], [-300,-620,45], [-130,-780,50], [130,-720,45], [250,-880,45], [480,-820,50],
    [420,-620,40], [590,-520,50], [590,190,45], [340,225,40], [270,380,40], [460,480,45], [680,440,60], [720,680,70], [520,800,50],
    [290,700,45], [110,850,50], [240,1010,45], [470,960,45], [700,1050,60], [720,1290,60], [560,1420,50], [700,1570,50],
    [730,1800,0]],
  // the factory, over the hills to the low bridge, the quays with a street up the hill between them, the southern
  // hills, the high bridge (its deck a little arched), the north quay, and twice from the coast over a hill
  rise: (u) => 20 + 16 * smooth01((u - 0.04) / 0.09) - 14 * smooth01((u - 0.15) / 0.07) - 13 * smooth01((u - 0.222) / 0.05) - 4 * smooth01((u - 0.303) / 0.03) +
    9 * smooth01((u - 0.345) / 0.02) - 8.5 * smooth01((u - 0.367) / 0.018) + 22 * smooth01((u - 0.415) / 0.09) + 6 * smooth01((u - 0.53) / 0.04) -
    17.5 * smooth01((u - 0.6) / 0.08) + 1.6 * Math.sin(Math.PI * Math.max(0, Math.min(1, (u - 0.686) / 0.024))) - 9.5 * smooth01((u - 0.712) / 0.025) +
    12 * smooth01((u - 0.74) / 0.025) - 13.5 * smooth01((u - 0.768) / 0.027) + 19 * smooth01((u - 0.82) / 0.035) - 19 * smooth01((u - 0.888) / 0.036) +
    8 * smooth01((u - 0.945) / 0.016) - 8 * smooth01((u - 0.963) / 0.016) +
    1.4 * Math.sin(u * Math.PI * 40) * (1 - smooth01((u - 0.24) / 0.02) + smooth01((u - 0.43) / 0.02) - smooth01((u - 0.65) / 0.02) + smooth01((u - 0.8) / 0.02) * (1 - smooth01((u - 0.9) / 0.02))),
  hills: 24, pines: 0.6, forest: 1, wind: [255, 9], factory: [0.0085, -1],
  sea: "west", shore: true, seaview: true, seaCol: 0x4a789c, coast: 52, skerries: true, boathouses: true, lighthouse: true,
  river: { a: 0, off: 0, w: 38, col: 0x4a6f8c, bridge: "arch", bend: 0.5, quay: true, cable: 1 },
  city: [[0.298, 0.343, -1], [0.346, 0.385, 0], [0.385, 0.41, -1], [0.412, 0.475, 0], [0.71, 0.74, -1]],
  harbour: { ship: [170, -1], crane: [60, 1], freighter: [440, 1], cranes: [[400, 1], [480, 1], [250, 1], [-440, -1], [-60, -1]], tower: [-330, -1], tram: [0.3655, 0.4095, 0.397, -1], ferry: [-430, 1000, 9],
    containers: [[-560, -20, 1], [120, 360, 1], [330, 520, -1], [-540, -400, -1]] }
};
// Stockholm: a lap on a winter's evening before Christmas, blue snow and warm windows. Along the quay past the brick
// town hall with its tower and through the streets under strings of lights, over the water to the southern heights,
// through the woods and the lanes up there, down to the quay on that side, back over the second bridge and past the
// Christmas market round its tree (market, garlands, deers, spires: placeYule() in js/city.js)
LEVELS.stockholm = {
  name: "Stockholm", season: "vinter", time: "nacht", seed: 227, samples: 2400,
  desc: { nl: "Kerstavond in de hoofdstad: lichtjes, kades en verse sneeuw", en: "Christmas Eve in the capital: lights, quays and fresh snow", sv: "Julafton i huvudstaden: ljus, kajer och nysnö" },
  wild: { fox: 3, brownhare: 4, roe: 2 }, swans: 6, crowds: [[0.085, -1], [0.24, 1], [0.57, 1]], rink: [0.975, -1],
  sky: 0x2a3b66, fog: [130, 620], hemi: [0x9db2ea, 0x3a4260, 0.52], sun: [0xc0d0ff, 0.34], dome: [0x0c1838, 0x6f6a8c], clouds: 0.25,
  route: [[-330,118,45], [190,118,40], [210,340,40], [400,430,45], [590,330,50], [440,175,40], [440,-175,40], [640,-260,45], [700,-480,50],
    [500,-620,45], [330,-440,45], [150,-560,45], [190,-760,45], [-60,-850,50], [-220,-650,45], [-60,-480,40], [-120,-290,40],
    [-330,-330,45], [-420,-550,45], [-650,-560,50], [-670,-310,45], [-520,-175,40], [-520,180,40], [-690,320,45], [-650,540,50],
    [-420,580,45], [-420,380,40], [-300,300,30]],
  // the quay and the streets behind it, a slightly arched bridge, up to the southern heights and down again, and the
  // second bridge
  rise: (u) => 6 + 8 * smooth01((u - 0.045) / 0.035) - 8 * smooth01((u - 0.125) / 0.035) + 1.8 * Math.sin(Math.PI * Math.max(0, Math.min(1, (u - 0.165) / 0.046))) +
    30 * smooth01((u - 0.225) / 0.11) - 13 * smooth01((u - 0.43) / 0.05) + 9 * smooth01((u - 0.5) / 0.03) - 26 * smooth01((u - 0.61) / 0.11) +
    1.8 * Math.sin(Math.PI * Math.max(0, Math.min(1, (u - 0.738) / 0.046))) + 9 * smooth01((u - 0.8) / 0.04) - 9 * smooth01((u - 0.91) / 0.04),
  hills: 22, pines: 0.8, forest: 0.8, wind: [40, 3],
  river: { a: 0, off: 0, w: 38, col: 0x1c3350, bridge: "arch", bend: 0.4, quay: true },
  city: [[-0.075, 0.04, 1], [0.042, 0.262, 0], [0.525, 0.61, 0], [0.7, 0.925, 0]],
  harbour: { hall: [70, 1], ship: [-90, -1], tram: [0.057, 0.153, 0.105, 1], ferry: [-430, 340, 6] },
  market: [0.895, 1], deers: [0.031, -1], garlands: [[0.008, 0.028], [0.052, 0.098], [0.112, 0.15], [0.222, 0.255], [0.81, 0.845], [0.932, 0.955]],
  spires: [[330, 270, 0.3], [-560, 400, -0.4], [-215, -420, 0.6]]
};
// Roslagen: a point-to-point stage of some 10 km up the archipelago coast on a summer morning, the low sun over the
// sea and a fresh sea breeze. Along the shore past red boathouses and granite skerries with a lone pine, twice
// inland over the pink granite hills and through the pine woods (a ladder of hairpins, a tunnel in a ridge, a
// bridge over a stream to its mouth), and back to the coast to the finish at the lighthouse
LEVELS.roslagen = {
  feud: [0.3, 1, "Örn", "Svala"],
  name: "Roslagen", season: "sommar", seed: 167, houses: ["painted", "red"], stage: true, samples: 3800,
  desc: { nl: "Scherenkust, boothuizen en een vuurtoren", en: "Archipelago coast, boathouses and a lighthouse", sv: "Skärgårdskust, sjöbodar och en fyr" },
  wild: { roe: 6, boar: 3, fox: 4, hare: 5 }, seals: 6, swans: 7, pasture: [[0.3, 1, "cow", 6]],
  sky: 0xb4d8f0, fog: [200, 820], hemi: [0xfffaf0, 0x5d7448, 0.52], sun: [0xffe2b4, 0.78], sunAt: [-90, 32, 20], clouds: 0.3,
  route: [[-640, -1560, 0], [-665, -1360, 100], [-610, -1210, 70], [-350, -1160, 60], [-100, -1280, 50], [200, -1210, 50], [450, -1340, 50],
    [680, -1210, 50], [650, -960, 45], [400, -900, 22], [390, -840, 22], [640, -780, 22], [650, -720, 22], [420, -660, 30],
    [150, -740, 45], [-150, -640, 50], [-400, -710, 55], [-660, -610, 70], [-690, -390, 80], [-630, -200, 60], [-690, 0, 70],
    [-430, 120, 50], [-150, 40, 45], [100, 160, 50], [350, 70, 45], [600, 160, 50], [700, 390, 50], [480, 500, 40],
    [200, 440, 40], [-50, 560, 45], [-300, 480, 45], [-500, 600, 50], [-660, 730, 60], [-400, 830, 50], [-100, 750, 45],
    [200, 850, 50], [450, 750, 45], [690, 900, 50], [610, 1140, 50], [300, 1070, 40], [0, 1190, 45], [-300, 1120, 50],
    [-560, 1190, 60], [-680, 1340, 70], [-640, 1560, 0]],
  // low along the shore; up the granite hills inland (the hairpins), down to the coast and over the stream's mouth,
  // up through the tunnel in the ridge and down again, a last loop over the hills and down to the lighthouse
  rise: (u) => 2 + 9 * smooth01((u - 0.045) / 0.12) + 17 * smooth01((u - 0.18) / 0.08) - 26 * smooth01((u - 0.27) / 0.09) +
    12 * smooth01((u - 0.425) / 0.07) - 12 * smooth01((u - 0.6) / 0.1) + 9 * smooth01((u - 0.73) / 0.06) -
    9 * smooth01((u - 0.88) / 0.08) + 1.5 * Math.sin(u * Math.PI * 30),
  hills: 18, pines: 0.85, sea: true, shore: true, seaview: "wide", seaCol: 0x3f86ad, coast: 48, skerries: true, boathouses: true, lighthouse: true,
  tunnels: [[0.503, 0.515]], river: { a: 0, off: -150, w: 6, col: 0x3a6a88, bridge: "wood" }, forest: 0.8, wind: [95, 8]
};
// Österlen in Skåne in May, the far south: a point-to-point stage of some 11 km between the castle and the Baltic. Big
// fields of rape in flower under a blue sky, half-timbered farms, avenues of pollard willows, a stream over three
// little bridges, up through a beech wood in its first green, orchards in blossom, a jump between the yellow fields,
// and past the ship of standing stones on the cliff down to the finish at the lighthouse
LEVELS.osterlen = {
    tale: [0.3, 1, "coffee", "Vildsvin", "Tjäder"], // the two neighbours, on their rally (js/feud.js)
  name: "Österlen", season: "sommar", seed: 191, stage: true, samples: 3900,
  desc: { nl: "Gele koolzaadvelden, vakwerkboerderijen en de Oostzee", en: "Yellow rape fields, half-timbered farms and the Baltic", sv: "Gula rapsfält, korsvirkesgårdar och Östersjön" },
  wild: { hare: 5, crane: 4, roe: 3, red: 2, fallow: 2, boar: 1 }, seals: 2, swans: 3, pasture: [[0.16, 1, "horse", 5], [0.36, -1, "cow", 6]], work: [[0.55, 1], [0.08, -1]],
  sky: 0xbfdff4, fog: [260, 1100], hemi: [0xffffff, 0x6f8a45, 0.52], sun: [0xfff0cc, 0.78], sunAt: [-70, 52, -34], clouds: 0.4, dome: [0x3f86cc, 0xfff0c8],
  ground: 0x86b84e, road: 0x64646a,
  route: [[560, -1480, 0], [600, -1230, 80], [400, -1120, 60], [170, -1200, 60], [-60, -1060, 70], [-330, -1130, 60], [-600, -1010, 70], [-650, -760, 70],
    [-430, -650, 45], [-200, -730, 50], [60, -610, 60], [330, -710, 50], [610, -600, 60], [640, -330, 50], [430, -330, 45], [415, -545, 45], [275, -545, 45],
    [250, -300, 50], [480, -190, 40], [540, -50, 40], [380, 40, 40], [220, -110, 42], [50, 20, 50], [-180, -70, 50], [-420, 60, 60], [-660, -20, 50],
    [-700, 220, 70], [-470, 320, 50], [-220, 210, 50], [40, 330, 60], [290, 210, 50], [570, 340, 60], [610, 610, 70], [350, 690, 45], [380, 880, 45],
    [90, 800, 50], [-170, 910, 60], [-420, 800, 50], [-680, 930, 70], [-650, 1190, 60], [-390, 1240, 45], [-160, 1120, 50], [70, 1260, 60], [-110, 1450, 45],
    [-390, 1410, 60], [-660, 1580, 0]],
  // rolling land: down to the sea, back up to the stream, over the hill with the beech wood, the sea again, up to the
  // cliff with the stone ship and down to the beach
  rise: (u) => 16 - 8 * smooth01((u - 0.065) / 0.05) + 8 * smooth01((u - 0.165) / 0.06) - 4 * smooth01((u - 0.24) / 0.035) + 26 * smooth01((u - 0.373) / 0.05) -
    32 * smooth01((u - 0.442) / 0.065) + 12 * smooth01((u - 0.55) / 0.08) + 8 * smooth01((u - 0.785) / 0.05) - 20 * smooth01((u - 0.862) / 0.1) +
    1.2 * Math.sin(u * Math.PI * 44) + 0.8 * Math.sin(u * Math.PI * 128) * (1 - smooth01((u - 0.27) / 0.01) + smooth01((u - 0.375) / 0.01)),
  hills: 13, sea: true, shore: true, seaCol: 0x3a8cb4, coast: 95, beach: true, lighthouse: true, boathouses: true, mills: true, jumps: [0.77],
  beech: true, forest: 1.7, groves: [[0.378, 0.452]], river: { a: 0, off: -440, w: 5, col: 0x4a86a0, bridge: "wood", bend: 0.3 }, wind: [120, 6],
  country: {
    castle: [614, -1126, 0.3], church: [-105, -800, 0.4], ship: [0.845, 1],
    farms: [[0.033, -1], [0.098, 1], [0.195, 1], [0.27, -1], [0.472, 1], [0.578, -1], [0.632, 1], [0.7, -1], [0.79, 1], [0.892, -1], [0.935, 1]],
    cots: [[0.055, 1], [0.077, -1], [0.128, -1], [0.216, 1], [0.243, -1], [0.497, -1], [0.56, 1], [0.61, -1], [0.685, 1], [0.81, -1], [0.87, 1], [0.912, 1], [0.96, -1]],
    avenue: [[0.066, 0.084], [0.206, 0.226], [0.597, 0.617], [0.905, 0.92]], orchard: [[0.65, 0.669, 0], [0.532, 0.545, -1], [0.948, 0.965, -1]]
  }
};
// Tännforsen in Jämtland, early on an autumn morning: a lap round the great waterfall, where the whole river falls over a
// cliff. Past the birches in the valley and over the low bridge right in front of the fall, with a rainbow in its mist;
// up a ladder of hairpins onto the red-brown fell, through a tunnel, over the river again above the fall and down
// through the forest
LEVELS.tannforsen = {
    tale: [0.35, 1, "signs"], // the two neighbours, on their rally (js/feud.js)
  name: "Tännforsen", season: "host", seed: 241, houses: ["dala", "timber"], samples: 1900,
  desc: { nl: "Een grote waterval in de ochtendzon, met regenboog", en: "A great waterfall in the morning sun, with a rainbow", sv: "Ett stort vattenfall i morgonsol, med regnbåge" },
  wild: { bear: 1, lynx: 1, fox: 3, hare: 4 }, swans: 2, whooper: true,
  sky: 0xf0d2b4, fog: [170, 980], hemi: [0xffeedd, 0x6b5a48, 0.52], sun: [0xffcf94, 0.78], sunAt: [-92, 34, -30], dome: [0x5b95cf, 0xffd49a], clouds: 0.35,
  route: [[560, -590, 60], [-300, -610, 70], [-570, -490, 60], [-620, -250, 50], [-465, -140, 40], [-385, 170, 50],
    [-160, 215, 24], [-150, 281, 24], [-480, 330, 24], [-490, 398, 24], [-170, 440, 45], [40, 340, 45], [270, 440, 50], [560, 400, 60],
    [610, 200, 55], [420, 110, 40], [420, -170, 45], [190, -230, 40], [150, -390, 40], [350, -440, 40], [560, -380, 45]],
  // low in the valley and over the first bridge, up the hairpins to the fell, down to the river above the fall, and
  // down past it to the start
  rise: (u) => 5 + 57 * smooth01((u - 0.28) / 0.21) - 22 * smooth01((u - 0.6) / 0.085) - 35 * smooth01((u - 0.735) / 0.16) + 1.3 * Math.sin(u * Math.PI * 38),
  hills: 28, peaks: 210, treeline: 46, pines: 0.4, reindeer: true, tunnels: [[0.572, 0.6]],
  river: { a: 0, off: 0, w: 17, col: 0x3f7f98, bridge: "wood", bend: 0.45 }, falls: { great: true, bridge: 0, up: 110, h: 30 }, forest: 0.85, wind: [250, 5]
};
// Dalsland on midsummer night, when it never gets quite dark: a point-to-point stage of some 11 km on gravel. Through deep
// forest and over a jump, then straight across a great lake on a narrow causeway with open water on both sides, past
// canoes, reeds and veils of mist and a midsummer party on the far shore; up a ladder of hairpins, over a second jump and
// three times over the canal, with its lock beside the first bridge, to the finish.
LEVELS.dalsland = {
    tale: [0.4, 1, "tow", "Grävling", "Lodjur"], // the two neighbours, on their rally (js/feud.js)
  name: "Dalsland", season: "sommar", time: "schemer", seed: 263, stage: true, samples: 3900,
  desc: { nl: "Midzomernacht: over een smalle dam dwars door het meer", en: "Midsummer night: a narrow causeway right across the lake", sv: "Midsommarnatt: en smal vägbank tvärs över sjön" },
  wild: { roe: 6, crane: 4, boar: 2, fox: 3, hare: 4, lynx: 1 }, swans: 6, pasture: [[0.06, -1, "cow", 6], [0.44, 1, "horse", 5], [0.7, -1, "cow", 6]], work: [[0.2, 1]],
  sky: 0xd6a9b4, fog: [150, 900], hemi: [0xb9b6ee, 0x4a4a62, 0.5], sun: [0xff9d78, 0.42], sunAt: [30, 10, 95], lamps: 0.8,
  dome: [0x35468c, 0xffb27a], clouds: 0.35, gravel: true, road: 0x8d7f70, mark: 0xb9a78f, dust: 0xc4b199, mist: 0xf0dfe8,
  route: [[-840, -1360, 0], [-470, -1400, 60], [-320, -1270, 50], [-110, -1370, 45], [130, -1280, 50], [370, -1390, 60], [640, -1330, 60],
    [730, -1080, 70], [620, -840, 90], [400, -740, 200], [60, -660, 260], [-260, -360, 260], [-640, -240, 90], [-820, -20, 60], [-660, 140, 50], [-430, 60, 45],
    [-200, 190, 50], [60, 110, 50], [280, 250, 50], [560, 180, 60], [800, 330, 60], [740, 540, 60], [480, 600, 50], [220, 500, 50], [-60, 470, 40],
    [-420, 520, 24], [-430, 590, 24], [-120, 645, 24], [-110, 715, 24], [-450, 750, 50], [-700, 640, 60], [-880, 820, 60], [-740, 1060, 60],
    [-460, 1030, 50], [-220, 1130, 50], [40, 1040, 50], [240, 800, 50], [560, 780, 60], [760, 1050, 60], [700, 1290, 60], [440, 1330, 50],
    [190, 1230, 60], [-180, 1290, 0]],
  // flat over the lake, up the hairpins into the high forest and down again to the canal
  rise: (u) => 12 + 9 * smooth01((u - 0.02) / 0.06) - 9 * smooth01((u - 0.11) / 0.07) + 8 * smooth01((u - 0.42) / 0.06) + 20 * smooth01((u - 0.585) / 0.075) -
    26 * smooth01((u - 0.665) / 0.06) + 8 * smooth01((u - 0.91) / 0.07) + 1.6 * Math.sin(u * Math.PI * 40) * (1 - smooth01((u - 0.17) / 0.02) + smooth01((u - 0.345) / 0.03)),
  hills: 24, pines: 0.55, lake: { from: 0.212, to: 0.312, w: 270, col: 0x2a4a66, isles: [[0.12, 1], [0.34, -1], [0.6, 1], [0.85, -1]] },
  jumps: [0.15, 0.595, 0.911], party: [0.341, 1], crossing: 1.4,
  river: { a: 0, off: 920, w: 8, col: 0x3a5f78, bridge: "wood", bend: 0.6 }, locks: { bridge: 0, up: 60 }, forest: 1.1, wind: [200, 2.5]
};
// Falun on an autumn night: a lap round and down into the great copper mine. From the yard with its red headframe through
// the dark forest and a tunnel to the rim, down a spiral of lamps to the floor between a green and a red pool, up a second
// spiral that lies between the turns of the first, and out through the forest again.
LEVELS.falun = {
  name: "Falun", season: "host", time: "nacht", seed: 283, houses: ["falu"], samples: 2100,
  desc: { nl: "In een spiraal van lampen de kopermijn in", en: "Down a spiral of lamps into the copper mine", sv: "Ner i koppargruvan längs en spiral av lampor" },
  wild: { fox: 4, roe: 3, hare: 4, lynx: 1 },
  gravel: true, road: 0x8a6a55, mark: 0x5e4436, berm: 0x8f6a4c, dust: 0xa87a5a, fog: [130, 720], hemi: [0x6b80b4, 0x2a2220, 0.42], clouds: 0.3,
  // the start, the forest in the east, the two legs in the north; the first spiral (from the rim in the north, once
  // round by the west and the south to the floor in the east); between the pools; the second spiral, the first one's mirror
  // image (from the west by the north and the east to the rim in the south); the forest in the west
  route: [[420, -480, 60], [-230, -480, 60], [-400, -420, 50], [-520, -250, 50], [-400, -90, 45], [-530, 80, 50], [-450, 260, 50], [-560, 430, 60], [-440, 610, 60],
    [-200, 640, 70], [110, 600, 36], [125, 505, 36], [-140, 470, 50], [-300, 500, 40], [-320, 390, 40], [0, 372, 160], [175, 265, 170], [214, 90, 160], [127, -37, 130], [0, -58, 110], [-80, 10, 80],
    [-80, 158, 30], [-8, 158, 30], [8, 22, 30], [80, 22, 30],
    [80, 170, 80], [0, 238, 110], [-127, 217, 130], [-214, 90, 160], [-175, -85, 170], [0, -192, 160], [290, -205, 50], [390, -40, 45], [560, -20, 50], [620, -270, 60], [520, -400, 50]],
  rise: (u) => (8 + 6 * Math.sin(u * 27)) * smooth01((u - 0.03) / 0.06) * (1 - smooth01((u - 0.37) / 0.06)) + (6 + 4 * Math.sin(u * 42)) * smooth01((u - 0.81) / 0.04) * (1 - smooth01((u - 0.92) / 0.05)),
  pit: { x: 0, z: 90, r: 272, floor: 100, deep: 52, pools: [[-44, 0, 21, 0x259a72], [44, 0, 21, 0x8f4426]], yard: { x: 20, z: -358, r: 90 } },
  hills: 26, pines: 0.7, tunnels: [[0.285, 0.305]], forest: 1, crossing: 0.6, wind: [310, 4]
};
// Öland on a morning in spring: a point-to-point stage. From the mainland by Kalmar through light woods and up onto the long,
// high bridge over the sound, where the wind pulls at the car; past the ruin of the great castle and out over the bare
// limestone heath between stone walls, rows of windmills, orchids and flocks of sheep, to the tall white lighthouse on
// the island's southern tip.
LEVELS.oland = {
    tale: [0.6, 1, "tow", "Varg", "Älg"], // the two neighbours, on their rally (js/feud.js)
  name: "Öland", season: "sommar", seed: 311, houses: ["red", "kalk"], stage: true, samples: 3900,
  desc: { nl: "Over de hoge brug naar het eiland van de molens", en: "Over the high bridge to the island of windmills", sv: "Över den höga bron till väderkvarnarnas ö" },
  wild: { crane: 5, hare: 6, roe: 3, fallow: 2 }, seals: 3, swans: 4, pasture: [[0.38, 1, "cow", 6], [0.78, 1, "cow", 6]], work: [[0.55, -1]],
  sky: 0xb9d9f2, fog: [280, 1250], hemi: [0xf4f6ff, 0x9a9a72, 0.5], sun: [0xffe2b0, 0.8], sunAt: [-88, 34, -28], clouds: 0.35, dome: [0x4b90d2, 0xf6e4c6],
  ground: 0x8fb254, berm: 0xcfc7b0, road: 0x6c6c70, dust: 0xe2dac4,
  route: [[1300, 780, 0], [1230, 1040, 70], [960, 1020, 60], [900, 1410, 90], [280, 1450, 900], [-420, 1370, 80],
    [-490, 1100, 70], [-800, 1170, 60], [-1060, 1020, 70], [-930, 780, 55], [-640, 840, 50], [-450, 640, 60], [-600, 430, 55], [-900, 510, 60],
    [-1140, 370, 70], [-1080, 120, 60], [-800, 180, 55], [-540, 50, 60], [-620, -210, 60], [-900, -140, 55], [-1130, -290, 60], [-1010, -540, 60],
    [-700, -450, 55], [-490, -640, 60], [-640, -860, 55], [-920, -790, 55], [-1140, -950, 60], [-1020, -1200, 60], [-720, -1110, 55], [-560, -1310, 60], [-760, -1480, 60], [-790, -1790, 0]],
  // up onto the bridge's high part and down to its long low one, over the ridge by the castle and out over the flat heath
  rise: (u) => 6 + 19 * smooth01((u - 0.118) / 0.042) - 17 * smooth01((u - 0.176) / 0.048) + 8 * smooth01((u - 0.268) / 0.04) - 5 * smooth01((u - 0.36) / 0.06) + 4 * smooth01((u - 0.5) / 0.05) - 9 * smooth01((u - 0.86) / 0.1) +
    1.1 * Math.sin(u * Math.PI * 38) * smooth01((u - 0.27) / 0.03) * (1 - smooth01((u - 0.95) / 0.03)),
  hills: 7, sea: true, shore: true, seaCol: 0x2f86b8, coast: 95, beach: true, lighthouse: "tall", stonewall: true, alvar: true, beech: true, forest: 1.1, groves: [[0, 0.1], [0.4, 0.45]], crossing: 0.5, wind: [350, 9],
  sound: [[1600, -320, 770], [1300, -335, 770], [1080, -390, 850], [780, -350, 1090], [560, -350, 1140], [300, -480, 1140], [50, -430, 1100], [-250, -510, 1100], [-640, -380, 1100], [-900, -510, 1100], [-1310, -450, 1100], [-1620, -640, 1100], [-1880, -700, 1100], [-1930, -3000, 1100]],
  ruin: [-598, 1275, 0.35],
  mills: [[0.305, 1, 3], [0.475, 1, 5], [0.588, -1, 4], [0.675, 1, 5], [0.77, -1, 4], [0.865, 1, 3]],
  sheep: [[0.35, -1, 7], [0.515, 1, 9], [0.56, 1, 6], [0.64, -1, 9], [0.73, 1, 8], [0.825, -1, 7], [0.91, 1, 8]],
  walls: [[0.29, 0.335, -1], [0.46, 0.51, -1], [0.525, 0.55, 1], [0.6, 0.635, 1], [0.66, 0.71, -1], [0.745, 0.79, 1], [0.84, 0.88, -1], [0.92, 0.95, 1]]
};
// Arjeplog in Lapland in the blue hour of a winter afternoon: a point-to-point stage of some 10 km. From the village
// through snow-laden spruce forest and over the first jump, down onto the frozen lake and across it on a ploughed
// ice road between snowbanks marked with little spruces, past the ice fishers; then up a ladder of hairpins, over
// the river beside its frozen waterfall, past a Sami camp with its reindeer, over the big jump where the crowd
// stands, twice more over the river and over a last jump to the finish. Snow falls lightly from a pink and blue sky.
LEVELS.bohuslan = {
    tale: [0.7, 1, "signs"], // the two neighbours, on their rally (js/feud.js)
  name: "Bohuslän", season: "host", time: "nacht", seed: 349, houses: ["painted"], stage: true, samples: 3600,
  desc: { nl: "Herfststorm: golven slaan over de dam naar de ophaalbrug", en: "Autumn storm: waves break over the causeway to the drawbridge", sv: "Höststorm: vågor slår över vägbanken mot klaffbron" },
  wild: { fox: 3, roe: 3 }, seals: 5,
  storm: true, rain: true, clouds: 1, sky: 0x0d1420, fog: [90, 560], hemi: [0x6478a0, 0x1c2028, 0.42], sun: [0x9fb2dc, 0.3], sunAt: [60, 50, -30], road: 0x46474e,
  route: [[620,-1650,0], [660,-1430,70], [430,-1330,50], [600,-1170,50], [380,-1060,45], [120,-1180,50], [-150,-1100,50], [-330,-1250,50], [-560,-1120,60], [-500,-880,60], [-300,-720,50], [-480,-560,50], [-640,-350,60], [650,-350,60], [650,-90,60], [430,0,45], [620,140,45], [400,250,24], [410,308,24], [640,350,50], [660,590,60], [420,660,50], [180,560,50], [-60,680,50], [-300,590,50], [-480,740,60], [-380,960,55], [-120,900,45], [80,1030,40], [-90,1190,40], [140,1290,50], [380,1180,50], [600,1270,60], [660,1480,60], [640,1700,0]],
  // over the bare hills behind the village, down to the fjord and flat across it (the causeway, the drawbridge), up the
  // hairpins and down to the next village; the hills inland with the tunnel, and along the open sea to the lighthouse
  rise: (u) => 5 + 19 * smooth01((u - 0.05) / 0.12) - 22 * smooth01((u - 0.215) / 0.1) + 22 * smooth01((u - 0.488) / 0.075) - 21 * smooth01((u - 0.568) / 0.05) +
    19 * smooth01((u - 0.645) / 0.07) - 20 * smooth01((u - 0.84) / 0.09) + 1.2 * Math.sin(u * Math.PI * 36) * (1 - smooth01((u - 0.28) / 0.03) + smooth01((u - 0.48) / 0.03)),
  hills: 26, pines: 0.8, sea: "west", shore: true, seaview: true, seaCol: 0x2c4356, coast: 38, skerries: true, boathouses: true, lighthouse: true,
  lake: { from: 0.342, to: 0.452, w: 250, col: 0x22384a, isles: [[0.12, -1], [0.9, -1]] }, jumps: [0.408], bascule: 0.408,
  surf: [[0.348, 0.398, 1], [0.416, 0.446, 1], [0.004, 0.034, -1, 34], [0.478, 0.496, -1, 36], [0.598, 0.62, -1, 36], [0.945, 0.985, -1, 36]],
  village: [[0.006, 0.036, 1], [0.474, 0.494, 1], [0.592, 0.622, 1], [0.95, 0.977, 1]],
  tunnels: [[0.713, 0.731]], forest: 0.25, crossing: 0, wind: [300, 21]
};
LEVELS.kiruna = {
    tale: [0.6, 1, "coffee", "Vessla", "Duvhök"], // the two neighbours, on their rally (js/feud.js)
  name: "Kiruna", season: "vinter", seed: 337, houses: ["timber", "red"], stage: true, samples: 3900,
  desc: { nl: "Race de ertstrein in de winterzon", en: "Race the ore train in the winter sun", sv: "Kör ikapp malmtåget i vintersolen" },
  wild: { fox: 5, hare: 7 },
  sky: 0x8ec2ee, fog: [320, 1500], hemi: [0xdcebff, 0x8fa6c8, 0.46], sun: [0xffedcf, 0.82], sunAt: [-70, 34, -72], clouds: 0.15, fair: true, dome: [0x2f78c8, 0xdcebf6],
  ground: 0xeef3f9, road: 0xaaa6a2,
  route: [[-1080, -1480, 0], [-820, -1450, 70], [-640, -1280, 60], [-800, -1090, 55], [-1060, -1010, 60], [-990, -778, 60], [-198, -778, 882], [660, -622, 70],
    [800, -810, 60], [1020, -770, 60], [940, -330, 70], [760, -170, 55], [120, -110, 24], [110, -52, 24], [640, 20, 24], [650, 78, 24], [130, 140, 24], [120, 198, 24],
    [700, 290, 60], [870, 480, 60], [700, 690, 55], [400, 630, 55], [130, 760, 60], [-160, 690, 60], [-330, 470, 60], [-250, 220, 55], [-480, 60, 60], [-740, 170, 60],
    [-980, 20, 60], [-900, -260, 60], [-640, -400, 60], [-360, -290, 50], [-60, -430, 0]],
  // level beside the railway, up to the bridge over it, up the hairpins facing the mountain and down through the forest
  rise: (u) => 6 + 9 * smooth01((u - 0.272) / 0.05) + 16 * smooth01((u - 0.42) / 0.16) - 17 * smooth01((u - 0.62) / 0.2) - 5 * smooth01((u - 0.88) / 0.08) +
    1.8 * Math.sin(u * Math.PI * 34) * smooth01((u - 0.365) / 0.03) * (1 - smooth01((u - 0.95) / 0.03)) + 2 * Math.sin(u * Math.PI / 0.05) ** 2 * (u < 0.1 ? 1 : 0),
  hills: 22, peaks: 150, pines: 0.35, reindeer: true, forest: 0.75, groves: [[0, 0.11], [0.375, 0.43], [0.6, 0.9]], wind: [230, 4],
  rail: { from: 0.125, to: 0.268, off: 26, start: 7 }, jumps: [0.336], ore: { x: 450, z: -400, r: 205, h: 128 }, chapel: [0.955, 1, 40]
};
LEVELS.torsby = {
  name: "Torsby", season: "vinter", time: "nacht", seed: 367, houses: ["dala", "red"], stage: true, samples: 3900,
  desc: { nl: "Nachtetappe: sneeuwwallen, kampvuren en fakkels op het ijs", en: "Night stage: snowbanks, bonfires and torches on the ice", sv: "Nattsträcka: snövallar, eldar och marschaller på isen" },
  wild: { wolf: 1, lynx: 2, fox: 4, hare: 7, roe: 3 },
  fog: [110, 560], hemi: [0x7388bc, 0x3a4462, 0.42], clouds: 0.5, road: 0xb4b2b8,
  route: [[-760,-1500,0], [-740,-1280,70], [-480,-1220,60], [-280,-1360,50], [-40,-1260,50], [60,-1050,50], [300,-1010,50], [520,-1160,60], [760,-1040,70], [720,-780,60], [470,-720,45], [430,-560,40], [640,-440,50], [620,-220,60], [340,-160,160], [-60,-60,260], [-420,40,200], [-660,180,80], [-700,400,60], [-480,470,45], [-440,620,40], [-660,730,45], [-640,930,60], [-380,960,50], [-200,820,22], [-140,850,22], [-150,1080,22], [-90,1110,22], [60,900,50], [300,880,50], [420,1080,50], [680,1100,60], [760,1330,60], [520,1420,50], [280,1310,50], [40,1430,60], [-220,1380,0]],
  // up through the forest, down to the lake and flat across its ice, over the high forest with the hairpins by the river, down to the finish
  rise: (u) => 10 + 20 * smooth01((u - 0.06) / 0.14) - 26 * smooth01((u - 0.275) / 0.085) + 26 * smooth01((u - 0.51) / 0.11) - 12 * smooth01((u - 0.63) / 0.07) +
    14 * smooth01((u - 0.825) / 0.06) - 20 * smooth01((u - 0.9) / 0.09) + 1.5 * Math.sin(u * Math.PI * 38) * (1 - smooth01((u - 0.33) / 0.03) + smooth01((u - 0.51) / 0.03)),
  hills: 30, pines: 0.6, icelake: { from: 0.375, to: 0.49, w: 230 }, jumps: [0.156, 0.782, 0.92],
  river: { a: 0, off: 1015, w: 7, col: 0x2f4a60, bridge: "wood", bend: 0.4 }, village: [[0.007, 0.036, 1], [0.007, 0.036, -1]],
  banks: true, walls: [], fires: true, torches: [[0.385, 0.48]], timber: [[0.215, 1], [0.345, -1], [0.62, 1], [0.857, -1]],
  forest: 1.1, crossing: 0.7, wind: [20, 3]
};
LEVELS.arjeplog = {
    tale: [0.45, 1, "tow", "Ejder", "Utter"], // the two neighbours, on their rally (js/feud.js)
  name: "Arjeplog", season: "vinter", time: "schemer", seed: 181, houses: ["timber"], stage: true, samples: 3600,
  desc: { nl: "Isväg over het meer, sprongen en een bevroren waterval", en: "An ice road over the lake, jumps and a frozen waterfall", sv: "Isväg över sjön, hopp och ett fruset fall" },
  wild: { fox: 3, arcticfox: 2, hare: 6, lynx: 1 },
  sky: 0xb4a7cc, fog: [150, 760], hemi: [0xcdd6f6, 0x737aa6, 0.62], sun: [0xffb391, 0.5], sunAt: [-60, 14, 95], lamps: 0.75,
  dome: [0x3b4c8e, 0xf6a98f], clouds: 0.3, ground: 0xe4e9f4, road: 0xb0a8a4,
  route: [[0, -1700, 0], [10, -1480, 90], [260, -1380, 70], [480, -1480, 60], [760, -1400, 70], [820, -1180, 60], [600, -1080, 50],
    [380, -1180, 45], [160, -1080, 60], [60, -880, 60], [-300, -800, 250], [-680, -430, 300], [-640, -110, 200], [-420, 40, 50],
    [-700, 100, 22], [-710, 160, 22], [-450, 210, 22], [-460, 270, 22], [-740, 340, 50], [-800, 580, 60], [-560, 680, 60],
    [-250, 590, 50], [40, 700, 50], [300, 620, 50], [560, 700, 50], [820, 820, 60], [780, 1060, 60], [520, 1150, 50],
    [260, 1060, 45], [0, 1180, 50], [-260, 1100, 50], [-520, 1180, 50], [-760, 1300, 60], [-700, 1520, 60], [-420, 1560, 50],
    [-150, 1460, 50], [100, 1580, 50], [360, 1460, 50], [620, 1560, 60], [900, 1500, 0]],
  // up from the village into the forest, down to the lake and flat across its ice, up the hairpins onto the high
  // forest, over the river's valley and down again to the finish (jumps adds the three kickers)
  rise: (u) => 8 + 6 * smooth01((u - 0.03) / 0.05) - 14 * smooth01((u - 0.14) / 0.07) + 26 * smooth01((u - 0.35) / 0.09) +
    6 * smooth01((u - 0.5) / 0.06) - 10 * smooth01((u - 0.66) / 0.1) - 10 * smooth01((u - 0.88) / 0.1) +
    2 * Math.sin(u * Math.PI * 34) * (1 - smooth01((u - 0.19) / 0.02) + smooth01((u - 0.35) / 0.02)),
  hills: 24, peaks: 120, pines: 0.85, reindeer: true, sami: true,
  icelake: { from: 0.222, to: 0.338, w: 250 }, jumps: [0.085, 0.615, 0.902],
  river: { a: -0.85, off: 675, w: 7, col: 0x2f4f66, bridge: "wood" }, falls: { bridge: 0, up: 70, h: 20, frozen: true },
  forest: 1, wind: [340, 4]
};
// Gränna on a morning in late summer: a point-to-point stage of some 9 km along the great lake Vättern. From the shell of
// a castle on the edge of the hill, high over the water, through the forest up there with its tunnel and over a jump; down a
// bare ladder of hairpins with hot-air balloons over the lake in front of you; past pear orchards, a meadow where balloons
// stand ready and a stream with its fall; through the town of candy canes and down to the harbour, where the ferry
// leaves for the long island.
LEVELS.granna = {
  feud: [0.35, 1, "Fasan", "Hjort"],
  name: "Gränna", season: "sommar", seed: 373, houses: ["painted"], stage: true, samples: 3600,
  desc: { nl: "Luchtballonnen boven het Vättern en een stadje vol zuurstokken", en: "Hot-air balloons over lake Vättern and a town of candy canes", sv: "Luftballonger över Vättern och polkagrisarnas stad" },
  wild: { roe: 5, fallow: 2, fox: 3, hare: 4, boar: 2, lynx: 1 }, swans: 4, pasture: [[0.7, 1, "cow", 6], [0.42, -1, "goat", 7]],
  sky: 0xf0d9c4, fog: [260, 1150], hemi: [0xfff1e4, 0x6c7a4c, 0.52], sun: [0xffdcae, 0.8], sunAt: [-88, 40, 34], clouds: 0.3, dome: [0x4a8ccc, 0xffdcae],
  ground: 0x86a44c, road: 0x66666a,
  route: [[540, 1650, 0], [640, 1400, 70], [430, 1290, 50], [180, 1390, 50], [-80, 1270, 50], [-330, 1370, 50], [-590, 1240, 60], [-540, 960, 60], [-290, 900, 45], [-90, 1040, 45], [160, 960, 50],
    [400, 1080, 50], [630, 960, 50], [640, 740, 40], [230, 700, 24], [225, 635, 24], [590, 595, 24], [595, 530, 24], [230, 490, 24], [225, 425, 24], [610, 370, 45],
    [690, 130, 70], [580, -90, 60], [300, -20, 50], [60, -140, 50], [-200, -30, 50], [-450, -120, 60], [-430, -390, 55], [-170, -460, 45], [80, -350, 50], [330, -460, 50],
    [600, -370, 60], [690, -620, 80], [640, -900, 60], [420, -960, 40], [400, -1130, 40], [640, -1200, 50], [700, -1420, 70], [650, -1700, 0]],
  // along the edge and over the forest hill, down the hairpins to the lake, over a low rise and the stream, down into the
  // town, up its back street and down to the harbour
  rise: (u) => 84 - 8 * smooth01((u - 0.05) / 0.06) + 12 * smooth01((u - 0.11) / 0.06) - 8 * smooth01((u - 0.2) / 0.05) + 3 * smooth01((u - 0.29) / 0.03) - 73 * smooth01((u - 0.345) / 0.19) +
    12 * smooth01((u - 0.585) / 0.05) - 8 * smooth01((u - 0.655) / 0.04) + 10 * smooth01((u - 0.725) / 0.05) - 16 * smooth01((u - 0.79) / 0.04) + 10 * smooth01((u - 0.885) / 0.03) - 13 * smooth01((u - 0.925) / 0.045) +
    1.2 * Math.sin(u * Math.PI * 40) * smooth01((u - 0.02) / 0.02) * (1 - smooth01((u - 0.95) / 0.03)),
  hills: 20, pines: 0.6, forest: 1, groves: [[0.03, 0.335], [0.665, 0.735], [0.9, 0.925]], crossing: 0.8, wind: [0, 3], mist: 0xf6e4d4,
  sea: "west", seaview: "wide", view: 420, seaCol: 0x3f86ae, shore: true, coast: 55, boathouses: true, walls: [[0.58, 0.6, -1], [0.735, 0.755, 1], [0.8, 0.822, -1]],
  tunnels: [[0.172, 0.184]], jumps: [0.258, 0.784], river: { a: 0, off: -250, w: 6, col: 0x3f7f98, bridge: "wood", bend: 0.4 }, falls: { bridge: 0, up: 60, h: 14 },
  hall: [631, 1556, 1.2], balloons: { meadow: [0.645, -1], sky: 30 }, orchards: [[0.548, 0.566, -1], [0.605, 0.625, 0], [0.755, 0.772, 0]],
  candy: [[0.832, 0.874]], village: [[0.834, 0.873, 1], [0.834, 0.873, -1], [0.889, 0.9, 1], [0.93, 0.942, -1], [0.965, 0.98, -1]], isle: { x: 1330, z: -300, len: 1900, w: 120 }
};
// Riksgränsen at midnight in June, by the Norwegian border: from the birches in the valley beside the ore railway, over it and up the
// hairpins onto the bare fell, where the road is cut through metres of old snow, through snow galleries open to the low sun in the
// north, on a causeway over a black lake full of ice floes, through streams of meltwater, and over the river to the ski lift at the border
LEVELS.riksgransen = {
  name: "Riksgränsen", season: "sommar", time: "schemer", seed: 389, houses: ["timber", "red"], stage: true, samples: 4000,
  desc: { nl: "Middernachtzon tussen metershoge sneeuwmuren", en: "The midnight sun between towering walls of snow", sv: "Midnattssol mellan meterhöga snöväggar" },
  wild: { arcticfox: 2, fox: 2, hare: 5 },
  sky: 0xf0b48c, fog: [260, 1300], hemi: [0xe6d6ea, 0x6a6a72, 0.62], sun: [0xffb070, 0.95], sunAt: [16, 19, 95], lamps: 0.2, clouds: 0.35, dome: [0x6d8fc4, 0xffa866],
  ground: 0x7f9450, road: 0x67666c,
  route: [[-760, -1560, 0], [-440, -1520, 70], [-300, -1330, 60], [-560, -1220, 50], [-480, -1060, 50], [-760, -1010, 45], [-770, -900, 45], [400, -925, 150], [655, -1015, 50], [760, -690, 60],
    [280, -600, 24], [275, -540, 24], [700, -470, 24], [705, -410, 24], [250, -340, 24], [245, -280, 24], [580, -160, 50], [430, 60, 60], [60, -60, 60], [-250, 90, 60], [-540, -70, 60],
    [-760, 130, 60], [-660, 400, 70], [-140, 440, 70], [90, 280, 50], [380, 360, 50], [520, 600, 60], [260, 740, 50], [-40, 660, 50], [-340, 790, 50], [-600, 720, 60], [-720, 1060, 60],
    [-490, 1200, 50], [-240, 1080, 50], [10, 1190, 50], [200, 1390, 50], [460, 1290, 50], [840, 1440, 0]],
  // level beside the railway, over it and up the hairpins, rolling over the high fell, flat across the lake, and down to the river and the border
  rise: (u) => 7 + 9.5 * smooth01((u - 0.188) / 0.045) + 54 * smooth01((u - 0.27) / 0.155) + 7 * smooth01((u - 0.505) / 0.04) - 6 * smooth01((u - 0.554) / 0.03) - 18 * smooth01((u - 0.658) / 0.09) +
    8 * smooth01((u - 0.747) / 0.03) - 24 * smooth01((u - 0.787) / 0.04) + 12 * smooth01((u - 0.842) / 0.06) + 1.5 * Math.sin(u * Math.PI * 44) * (smooth01((u - 0.43) / 0.02) * (1 - smooth01((u - 0.56) / 0.02)) + smooth01((u - 0.655) / 0.02) * (1 - smooth01((u - 0.95) / 0.03))) +
    1.6 * Math.sin(u * Math.PI / 0.055) ** 2 * (u < 0.11 ? 1 : 0),
  hills: 22, peaks: 190, treeline: 24, pines: 0.05, reindeer: true, forest: 0.8, groves: [[0.01, 0.25]], wind: [280, 5], walls: [], crossing: 0.8,
  rail: { from: 0.127, to: 0.178, off: 26, start: 9 }, jumps: [0.7, 0.779], river: { a: 0, off: 930, w: 7, col: 0x3a6a80, bridge: "arch", bend: 0.4 }, falls: { bridge: 1, up: 75, h: 20 },
  lake: { from: 0.594, to: 0.638, w: 190, col: 0x17242e, isles: [] }, floes: true,
  cuts: [[0.453, 0.479, 0, 4.6], [0.5165, 0.537, 0, 5.4], [0.549, 0.561, 0, 3.6], [0.7425, 0.759, 0, 4.8], [0.873, 0.887, 0, 4.2], [0.9445, 0.9565, 0, 5]],
  galleries: [[0.491, 0.5035, 1], [0.669, 0.681, -1]],
  melt: [[0.29, 1], [0.333, -1], [0.378, 1], [0.441, 1], [0.58, 1], [0.7245, 1], [0.805, -1], [0.903, 1]], lift: [0.968, 1, 260], cairn: true
};
// the cars' order before Grönfink and the newer cars were added: a saved number from then names one of these
const OLD_CARS = ["Lodjur", "Varg", "Älg", "Räv", "Mård", "Falk", "Örn", "Uggla"];
// the keys before levels had their own names (stored best laps and the chosen track are carried over)
// The Göta canal at Berg on a summer day: a lap that climbs beside a staircase of locks, crosses the canal on lifting bridges
// (open for the boats in the menu, down in a race), and dives under it where an aqueduct carries it over the road
LEVELS.gotakanal = {
    tale: [0.35, 1, "coffee", "Uggla", "Mård"], // the two neighbours, on their rally (js/feud.js)
  name: "Göta kanal", season: "sommar", seed: 409, houses: ["painted", "red"], samples: 2600,
  desc: { nl: "Langs de sluizentrap, over ophaalbruggen en onder het kanaal door", en: "Up beside the locks, over lifting bridges and under the canal", sv: "Längs slusstrappan, över öppningsbara broar och under kanalen" },
  wild: { roe: 4, fox: 2, hare: 4, boar: 2, crane: 4 }, swans: 5, pasture: [[0.65, 1, "cow", 6], [0.93, -1, "horse", 5], [0.21, -1, "cow", 5]], work: [[0.8, -1]],
  sky: 0xc6e2f2, fog: [240, 1150], clouds: 0.4, sunAt: [-40, 70, -60], ground: 0x7fa648,
  route: [[44, -642, 50], [-276, -482, 60], [-290, -310, 45], [-510, -230, 45], [-520, 150, 50], [-680, 240, 50], [-610, 410, 55], [-400, 370, 45], [-330, 200, 45], [-270, 37, 45], [70, 37, 50], [150, 130, 36], [210, 60, 40], [215, -150, 45], [40, -235, 45], [80, -390, 50], [330, -310, 55], [430, -190, 45], [560, -215, 50], [570, 190, 50], [410, 270, 45], [430, 410, 55], [650, 460, 60], [720, 290, 45], [880, 250, 55], [900, -220, 60], [1000, -390, 55], [820, -530, 60], [590, -460, 50], [400, -590, 55], [180, -520, 50]],
  // down to the lake, over the low bridge, up beside the locks, down under the canal, up to its bank again and back over the hill
  rise: (u) => 8 - 6 * smooth01((u - 0.03) / 0.06) + 7 * Math.sin(Math.PI * Math.max(0, Math.min(1, (u - 0.145) / 0.12))) ** 2 + 18.4 * smooth01((u - 0.285) / 0.046) - 10.6 * smooth01((u - 0.42) / 0.09) +
    10.6 * smooth01((u - 0.585) / 0.06) - 12.4 * smooth01((u - 0.79) / 0.15) + 1.3 * Math.sin(u * Math.PI * 50) * (smooth01((u - 0.78) / 0.02) * (1 - smooth01((u - 0.94) / 0.03)) + smooth01((u - 0.645) / 0.01) * (1 - smooth01((u - 0.7) / 0.02))),
  hills: 16, pines: 0.35, forest: 0.8, groves: [[0.15, 0.27], [0.38, 0.52], [0.6, 0.71], [0.8, 0.96]], crossing: 0.8, wind: [240, 4],
  sea: true, shore: true, coast: 70, seaCol: 0x3f7f9c, boathouses: true, village: [[0.125, 0.15, 1], [0.245, 0.27, 1]], crowds: [[0.306, -1]], jumps: [0.862], walls: [[0.03, 0.045, -1], [0.62, 0.64, 1], [0.95, 0.965, 1]],
  canal: { line: [[1800, 90, 0], [1150, -20, 300], [620, 20, 300], [200, 0, 300], [-300, 0, 300], [-1900, -80, 0]], top: 18.9, low: 0, locks: [18, 26], n: 7, open: [0, 3] }
};
// The Bay of Bothnia in the blue hour of a winter afternoon: a point-to-point stage from the coast by Luleå out over the frozen sea,
// from island to island on the ice road, over pressure ridges and beside an icebreaker that cuts its channel, to Haparanda
LEVELS.haparanda = {
  name: "Haparanda", season: "vinter", time: "schemer", seed: 419, houses: ["red", "timber"], stage: true, samples: 3700,
  desc: { nl: "Over de bevroren zee, naast een ijsbreker", en: "Over the frozen sea beside an icebreaker", sv: "Över det frusna havet bredvid en isbrytare" },
  wild: { fox: 4, hare: 6, lynx: 1 }, seals: 4,
  sky: 0x7f9ad0, fog: [230, 1150], hemi: [0x9db4ee, 0x56618e, 0.6], sun: [0xc2b4ec, 0.4], sunAt: [70, 20, -85], lamps: 0.9, clouds: 0.3, dome: [0x15265c, 0x9a9fd0], fair: true, cloudCol: 0xb3a6cf, ground: 0xdde6f6, road: 0xa9a8b2,
  route: [[-260, -1560, 0], [-20, -1760, 60], [240, -1700, 50], [300, -1500, 50], [540, -1440, 50], [620, -1650, 55], [860, -1660, 60], [930, -1400, 60], [700, -1270, 50], [740, -1080, 50], [960, -960, 60], [860, -770, 90], [560, -720, 140], [640, -430, 110], [430, -330, 55], [530, -170, 60], [300, 20, 90], [-60, -70, 260], [-420, -20, 220], [-760, 40, 110], [-700, 330, 120], [-470, 360, 55], [-470, 560, 55], [-180, 530, 120], [120, 650, 150], [390, 570, 120], [560, 790, 100], [430, 1010, 60], [150, 950, 50], [60, 1160, 50], [340, 1240, 50], [620, 1160, 60], [820, 1330, 60], [640, 1530, 60], [360, 1430, 50], [110, 1560, 50], [-140, 1400, 50], [-420, 1500, 0]],
  // through the coast's forest down to the ice, a hill on each of the two islands, and up into the forest again on the far shore
  rise: (u) => 8 + 11 * smooth01((u - 0.07) / 0.08) - 18 * smooth01((u - 0.185) / 0.07) + 5 * smooth01((u - 0.343) / 0.01) * (1 - smooth01((u - 0.36) / 0.01)) + 5 * smooth01((u - 0.547) / 0.012) * (1 - smooth01((u - 0.566) / 0.012)) +
    17 * smooth01((u - 0.725) / 0.08) - 13 * smooth01((u - 0.89) / 0.08) + 1.5 * Math.sin(u * Math.PI * 40) * (1 - smooth01((u - 0.2) / 0.02) + smooth01((u - 0.74) / 0.02)),
  hills: 22, pines: 0.75, forest: 1, wind: [40, 6], walls: [], crossing: 0.6,
  icelake: { from: 0.262, to: 0.712, w: 330, level: 0.42, isles: [[0.08, 1], [0.42, 1], [0.8, -1]], lands: [[480, -250, 130], [-480, 455, 160]] },
  channel: { line: [[-1100, -650, 0], [290, -570, 240], [270, -60, 140], [-70, -137, 200], [-430, -88, 200], [-1500, -190, 0]], from: 250 }, ridges: true, jumps: [0.312, 0.45, 0.617, 0.892],
  village: [[0.006, 0.03, 1], [0.006, 0.03, -1], [0.55, 0.575, -1]], torches: [[0.59, 0.61], [0.625, 0.685]]
};
// Fårö in the mist, an early morning in August: a point-to-point stage up the island north of Gotland. From the yellow ferry
// past stone walls and sheep houses, along a fishing place of grey huts, through a field of limestone stacks (raukar) that loom
// up beside the road, over a crest and through the pines to the lighthouse, where the fog lifts and the sun breaks through.
// How far you can see goes by the place on the road (fogs), so you drive by the co-driver's notes.
LEVELS.faro = {
    tale: [0.65, 1, "signs"], // the two neighbours, on their rally (js/feud.js)
  name: "Fårö", season: "sommar", seed: 433, houses: ["kalk"], stage: true, samples: 3000,
  desc: { nl: "Rijd in de mist op je bijrijder, tussen de raukar", en: "Trust your co-driver in the mist, among the sea stacks", sv: "Lita på kartläsaren i dimman, bland raukarna" },
  elk: false, wild: { rabbit: 7, roe: 2 }, seals: 4, swans: 3,
  sky: 0xccd3d3, fog: [180, 900], hemi: [0xf4f6f4, 0x7d8468, 0.56], sun: [0xffe6b8, 0.72], sunAt: [-80, 30, 40], lamps: 0.55, dome: [0x6ea3d6, 0xfff0cf], clouds: 0.25, cloudCol: 0xfff1e6, mist: 0xe2e8e8,
  ground: 0x86985a, berm: 0xcfc8b4, road: 0x66676a, dust: 0xdfd8c6,
  route: [[560, -1560, 0], [580, -1330, 70], [380, -1230, 50], [180, -1380, 50], [-60, -1290, 55], [-180, -1080, 50], [30, -960, 45], [270, -1030, 50],
    [470, -930, 55], [600, -730, 60], [600, -420, 70], [430, -310, 45], [240, -420, 45], [20, -330, 50], [-110, -140, 50], [90, -10, 45], [330, -90, 45], [520, 20, 50],
    [640, 190, 50], [560, 330, 35], [660, 450, 35], [560, 580, 40], [640, 720, 45], [500, 860, 50], [270, 800, 45], [90, 930, 50], [-130, 860, 50], [-260, 1040, 50],
    [-90, 1190, 45], [150, 1120, 50], [360, 1220, 50], [560, 1130, 55], [680, 1300, 60], [640, 1560, 60], [600, 1830, 0]],
  rise: (u) => 5 + 2.4 * Math.sin(u * Math.PI * 8 + 1) + 1.1 * Math.sin(u * Math.PI * 24),
  hills: 9, pines: 0.95, sea: "west", shore: true, seaview: true, seaCol: 0x5f8593, coast: 40, lighthouse: true, stonewall: true, forest: 0.5, crossing: 0, wind: [250, 3],
  groves: [[0.09, 0.17], [0.36, 0.44], [0.72, 0.86]],
  fogs: [[0, 240], [0.032, 210], [0.055, 115], [0.09, 75], [0.16, 80], [0.2, 170], [0.26, 90], [0.31, 150], [0.36, 72], [0.43, 78], [0.48, 150], [0.53, 105], [0.62, 95], [0.66, 170], [0.71, 70], [0.8, 74], [0.85, 160], [0.88, 85], [0.91, 90], [0.955, 420], [0.98, 900], [1, 900]],
  stacks: [[0.5, 0.63]], huts: [[0.285, 0.318, -1]], roadFerry: [0.031, -1], lambs: [[0.07, 1], [0.225, 1], [0.455, -1], [0.69, 1]], sheep: [[0.085, 1, 8], [0.205, 1, 9], [0.47, -1, 8], [0.7, 1, 8]],
  walls: [[0.045, 0.1, -1], [0.18, 0.23, -1], [0.33, 0.36, 1], [0.44, 0.485, 1], [0.665, 0.71, -1], [0.87, 0.9, 1]], jumps: [0.4]
};

// The order in the menu: the neighbours' rally (js/feud.js), from home in Småland by both car towns, round the south, up along
// the coast and through the middle to the far north, where the road ends. A level that is not in it comes last.
const TOUR = ["smaland", "goteborg", "trollhattan", "bohuslan", "dalsland", "gotakanal", "granna", "osterlen", "oland", "gotland", "faro", "stockholm", "roslagen",
  "dalarna", "falun", "varmland", "torsby", "hogakusten", "jamtland", "tannforsen", "stekenjokk", "arjeplog", "haparanda", "kiruna", "abisko", "riksgransen"];
for (const k of [...TOUR, ...Object.keys(LEVELS).filter((q) => !TOUR.includes(q))]) { const L = LEVELS[k]; delete LEVELS[k]; LEVELS[k] = L; }
const OLD_LEVEL = { sommar: "smaland", vinter: "varmland", fjall: "jamtland", host: "dalarna" };

// Cars in the spirit of classic Swedish cars, recognisable by their real characteristic features (shape, lamps,
// grille, tail lights, colours), but with names of their own and no brand names, badges or logos.
// len/wid: the car's footprint (collisions). shape: the side profile in metres as [z forward, y up]: body from the
// front bottom over the bonnet and boot to the rear bottom (makeCar() adds the floor and wheel arches), cab the
// glasshouse from the windscreen's foot over the roof to the rear window's foot; wf/wr the wheels' z, r their
// radius, round rounds the edges; ly the headlights' height and the styling words lamps, grille, bumper, tail
// (see makeCar() in world.js). col body (a colour the real car came in, typical for it), roof roof colour, stripe the side stripe, hub the wheels, spokes five-spoke
// wheels in that colour, pillar the window pillars' colour, trim the mirror caps and grille frame (else chrome).
// A car of today (round, bumper "none") has its lamps, grille openings and windows set in its skin (part() in
// makeCar()): win the side windows as one outline [z, y], posts the black posts between them [z, width, lean], mirror
// the mirrors' colour when not the roof's, rim twist or star.
// lift: metres the body stands higher over its wheels; clad: black plastic round the wheel arches and along the foot (2:
// sturdy bumpers with a skid plate too).
// The cars drawn after photos have `kit` ("estate", "cross" (the same, tall and in grey plastic), "wagon", or the convertibles "open", "classic" and "newer"): carKit() in world.js draws their bumpers, lamps, cabin and
// trim; wins: the side windows, each an outline of its own; seat, seam: the colours of the seats and their middle.
// kg (mass, for collisions), kmh (top speed) and t100 (0-100 km/h in seconds) set the engine (see carEngine() in main.js); grip/steer are multipliers.
// soft: how much a hit hurts it (1 when left out; less: a sturdy car).
// prow: wings that stand free of a narrow bonnet, and how narrow the body is at the tail between the rear ones (see shape() in makeCar()).
// awd: four-wheel drive: it loses less of its drive on a loose surface and holds its line better under gas (AWD_PULL, AWD_GRIP in main.js).
// slide: a strong rear-wheel drive: under gas in a bend this share of its grip goes, so the tail comes round (stepCar() in main.js).
// roll: how far the body leans in a bend, 1 by default; below 1 a taut chassis that stays flat (only to look at).
// A car's `gears` are the ratios of its manual gearbox, first to top; the final drive follows from the top speed
// (gearing() in main.js), so the red line comes up at the top speed in top gear. `cvt`: a belt drive without gears
// (`gears` is then just [1]), which goes as fast backwards as forwards.
// In the garage's order, which is the neighbours' story (js/feud.js): by turns one of Göteborg and one of Trollhättan, each pair
// newer than the one before (`year`: about when such a car was new); last those from elsewhere. The cars at `feud` and `tale` in
// LEVELS go the same way: the further along TOUR, the newer.
const CARS = [
  { name: "Igelkott", year: 1947, num: 51, soft: 0.8, seat: 0x7d6f5c, seam: 0x8c7d68, flap: 0x1c1d20, desc: { nl: "Bolle zwarte tweedeurs met een kromme rug. Langzaam, maar oersterk.", en: "Round black two-door with a curved back. Slow, but tough as old boots: it does not dent easily.", sv: "Rund svart tvådörrars med krum rygg. Långsam men urstark: den får inte bucklor i första taget." }, story: { nl: "Bolle tweedeurs uit de jaren veertig en vijftig, glimmend zwart, met een hoge kromme rug, een voorruit in twee delen, een klein achterruitje en spatborden die los staan. Langzaam, maar oersterk: deuken krijg je er niet snel in. Al generaties lang de lieveling van jonge Zweden.", en: "Round two-door of the forties and fifties in shining black, with a high curved back, a windscreen in two halves, a small rear window and wings that stand free. Slow, but tough as old boots: it does not dent easily. Loved by young Swedes for generations.", sv: "Rund tvådörrars från fyrtio- och femtiotalet i blänkande svart, med hög krum rygg, delad vindruta, liten bakruta och fristående skärmar. Långsam men urstark: den får inte bucklor i första taget. Unga svenskars älskling i generationer." }, col: 0x15161a, roof: 0x15161a, stripe: null, len: 4.34, wid: 1.6, shape: { body: [[1.933, 0.28], [1.982, 0.4], [1.996, 0.58], [1.982, 0.74], [1.933, 0.86], [1.793, 0.94], [1.475, 1.0], [0.625, 1.05], [-0.989, 1.055], [-1.39, 1], [-1.598, 0.89], [-1.861, 0.73], [-1.986, 0.56], [-1.997, 0.4], [-1.913, 0.28]], cab: [[0.625, 1.07], [0.315, 1.36], [0.075, 1.48], [-0.275, 1.525], [-0.725, 1.495], [-1.121, 1.35], [-1.528, 1.07]], wf: 1.485, wr: -1.115, r: 0.35, round: 1, ly: 0.735, prow: 0.86, flush: [0.17, 0.22], door: [0.605, -0.375], kit: "hump", old: 1, lamps: "kit", grille: "kit", tail: "kit", bumper: "none", rim: "cap", wins: [[[0.395, 1.135], [0.215, 1.33], [0.035, 1.405], [-0.265, 1.43], [-0.265, 1.135]], [[-0.405, 1.135], [-0.405, 1.43], [-0.705, 1.405], [-0.954, 1.31], [-1.077, 1.2], [-1.094, 1.135]]] }, extra: "flaps", engine: "i4", gears: [3.23, 1.62, 1.0], kg: 970, kmh: 130, t100: 18, grip: 1.02, steer: 1.1, roll: 1.25 },
  { name: "Groda", year: 1950, num: 92, seat: 0x6d6a5c, seam: 0x7d7a6a, flap: 0x1c1d20, desc: { nl: "Het kleintje waarmee het begon: een pruttelende tweetakt. De langzaamste, maar licht en wendbaar.", en: "The little one it all began with: a popping two-stroke. The slowest of all, but light and nimble.", sv: "Den lilla som det började med: en puttrande tvåtaktare. Långsammast av alla, men lätt och kvick." }, story: { nl: "Het kleintje waarmee het rond 1950 begon: gevormd als een vliegtuigvleugel, de wielen half afgedekt, en in het begin alleen in donkergroen. Een pruttelende tweetakt met een blauw rookwolkje. De langzaamste van allemaal, maar licht en wendbaar.", en: "The little one it all began with, around 1950: shaped like an aircraft's wing, its wheels half covered, and at first only in dark green. A popping two-stroke with a puff of blue smoke. The slowest of all, but light and nimble.", sv: "Den lilla som det började med, kring 1950: formad som en flygplansvinge, med halvt täckta hjul och till en början bara i mörkgrönt. En puttrande tvåtaktare med ett blått rökmoln. Långsammast av alla, men lätt och kvick." }, col: 0x24402f, roof: 0x24402f, stripe: null, len: 3.89, wid: 1.62, shape: { body: [[1.73, 0.26], [1.772, 0.42], [1.779, 0.56], [1.737, 0.7], [1.606, 0.82], [1.364, 0.92], [0.98, 0.98], [0.73, 1.0], [-0.47, 1.0], [-1.02, 0.94], [-1.411, 0.81], [-1.671, 0.65], [-1.789, 0.48], [-1.765, 0.34], [-1.671, 0.26]], cab: [[0.73, 1.01], [0.43, 1.28], [0.18, 1.39], [-0.22, 1.42], [-0.67, 1.34], [-1.12, 1.12], [-1.506, 0.86]], wf: 1.33, wr: -1.14, r: 0.33, round: 1, ly: 0.655, spats: 0.1, flush: [0.1, 0.24], door: [0.79, -0.27], kit: "frog", old: 1, lamps: "kit", grille: "kit", tail: "kit", bumper: "none", rim: "cap", wins: [[[0.57, 1.07], [0.37, 1.24], [0.15, 1.32], [-0.15, 1.34], [-0.15, 1.07]], [[-0.29, 1.07], [-0.29, 1.34], [-0.55, 1.305], [-0.83, 1.2], [-0.94, 1.12], [-0.95, 1.07]]] }, extra: "flaps", engine: "i2s", gears: [3.6, 1.7, 1.0], kg: 765, kmh: 105, t100: 32, grip: 1.08, steer: 1.25, roll: 1.1 },
  { name: "Grävling", year: 1953, num: 53, soft: 0.65, seat: 0x6b4a32, seam: 0x7c583d, flap: 0x1c1d20, desc: { nl: "Dasgrijs werkpaard met een ladder en melkbussen op het dak. Langzaam, maar niets houdt hem tegen.", en: "Badger grey workhorse with a ladder and milk churns on the roof. Slow, but nothing stops it.", sv: "Grävlinggrå arbetshäst med stege och mjölkkannor på taket. Långsam, men inget stoppar den." }, story: { nl: "Werkpaard uit de jaren vijftig en zestig, dasgrijs: dezelfde ronde neus, met een vierkante laadruimte erachter, twee achterdeuren, en een ladder en melkbussen op het dak. Doordeweeks naar het werk, op zondag met het hele gezin naar zee. Langzaam, maar niets houdt hem tegen.", en: "Workhorse of the fifties and sixties in badger grey: the same round nose with a square load space behind it, two doors at the rear, and a ladder and milk churns on the roof. To work all week, to the sea with the whole family on Sunday. Slow, but nothing stops it.", sv: "Arbetshäst från femtio- och sextiotalet i grävlinggrått: samma runda nos med ett fyrkantigt lastutrymme bakom, två bakdörrar, och en stege och mjölkkannor på taket. Till jobbet i veckorna, till havet med hela familjen på söndagen. Långsam, men inget stoppar den." }, col: 0x7f8a8c, roof: 0x7f8a8c, stripe: null, len: 4.305, wid: 1.62, shape: { body: [[1.915, 0.28], [1.964, 0.4], [1.978, 0.58], [1.964, 0.74], [1.915, 0.86], [1.775, 0.94], [1.458, 1.0], [0.608, 1.05], [-1.922, 1.06], [-1.973, 1.02], [-1.982, 0.6], [-1.962, 0.4], [-1.893, 0.28]], cab: [[0.608, 1.07], [0.297, 1.36], [0.057, 1.51], [-0.242, 1.565], [-1.743, 1.57], [-1.873, 1.52], [-1.953, 1.08]], wf: 1.468, wr: -1.133, r: 0.36, round: 1, ly: 0.735, prow: 1, flush: [0.16, 0.14], door: [0.608, -0.333], kit: "van", old: 1, lamps: "kit", grille: "kit", tail: "kit", bumper: "none", rim: "cap", wins: [[[0.378, 1.135], [0.198, 1.33], [0.018, 1.43], [-0.283, 1.46], [-0.283, 1.135]], [[-0.372, 1.135], [-0.372, 1.46], [-1.113, 1.46], [-1.113, 1.135]], [[-1.193, 1.135], [-1.193, 1.46], [-1.823, 1.46], [-1.863, 1.135]]] }, extra: "flaps", engine: "i4", gears: [3.23, 1.62, 1.0], kg: 1150, kmh: 120, t100: 21, grip: 1.04, steer: 1.0, roll: 1.3 },
  { name: "Lodjur", year: 1967, num: 7, desc: { nl: "Kleine bolle tweedeurs met voorwielaandrijving. Wendbaar en vergevingsgezind.", en: "Small round two-door with front-wheel drive. Nimble and forgiving.", sv: "Liten rund tvådörrars med framhjulsdrift. Lättkörd och förlåtande." }, col: 0xa8231c, roof: 0xa8231c, stripe: null, hub: 0x232427, len: 4.1, wid: 1.58, shape: { body: [[1.81, 0.3], [1.87, 0.5], [1.86, 0.7], [1.76, 0.83], [1.42, 0.92], [1.0, 0.96], [0.62, 0.98], [-0.6, 0.98], [-1.35, 0.95], [-1.68, 0.86], [-1.83, 0.7], [-1.87, 0.5], [-1.81, 0.3]], cab: [[0.62, 0.97], [0.32, 1.28], [0.0, 1.42], [-0.45, 1.45], [-0.9, 1.37], [-1.3, 1.15], [-1.62, 0.9]], wf: 1.22, wr: -1.28, door: [0.66, -0.4], r: 0.37, round: 1, ly: 0.7, wings: 1, wins: [[[0.5, 1.045], [0.26, 1.25], [-0.02, 1.35], [-0.32, 1.37], [-0.36, 1.045]], [[-0.46, 1.045], [-0.43, 1.37], [-0.6, 1.36], [-0.86, 1.295], [-1.12, 1.14], [-1.14, 1.055]]], lamps: "round", grille: "nose", bumper: "none", tail: "kit", kit: "lynx", old: 1 }, extra: "lights3 searchlight flaps", engine: "v4", gears: [3.29, 1.96, 1.29, 0.89], kg: 820, kmh: 145, t100: 14.5, grip: 1.12, steer: 1.2, roll: 1.1 },
  { name: "Uggla", year: 1962, num: 44, seat: 0x8e2320, seam: 0xa5302a, flap: 0x1c1d20, desc: { nl: "Bolle tweedeurs met rode stoelen en twee verstralers. Een betrouwbare allrounder.", en: "Round two-door from the early sixties, with red seats and two spotlights. A trusty all-rounder.", sv: "Rund tvådörrars från tidigt sextiotal, med röda säten och två extraljus. En pålitlig allroundbil." }, col: 0xe8dcc0, roof: 0xe8dcc0, stripe: null, len: 4.43, wid: 1.62, shape: { body: [[1.978, 0.26], [2.022, 0.38], [2.031, 0.66], [2.005, 0.755], [1.926, 0.81], [1.718, 0.855], [1.2, 0.91], [0.8, 0.95], [-1.1, 0.96], [-1.472, 0.935], [-1.825, 0.87], [-1.983, 0.8], [-2.03, 0.62], [-2.021, 0.38], [-1.965, 0.26]], cab: [[0.8, 0.965], [0.46, 1.3], [0.3, 1.39], [0, 1.445], [-0.3, 1.45], [-0.76, 1.41], [-1.02, 1.31], [-1.453, 0.965]], wf: 1.5, wr: -1.1, r: 0.35, round: 1, ly: 0.735, wings: 1, fins: 0.06, door: [0.79, -0.28], kit: "owl", old: 1, lamps: "kit", grille: "kit", tail: "kit", bumper: "none", rim: "cap", wins: [[[0.58, 1.055], [0.4, 1.245], [0.24, 1.33], [0, 1.365], [-0.2, 1.37], [-0.2, 1.055]], [[-0.31, 1.055], [-0.31, 1.37], [-0.62, 1.35], [-0.84, 1.27], [-0.98, 1.14], [-1.03, 1.055]]] }, extra: "lights flaps", engine: "i4", gears: [3.13, 1.99, 1.36, 1.0], kg: 1100, kmh: 135, t100: 17, grip: 1.05, steer: 1.05, roll: 1.15 },
  { name: "Mård", year: 1970, num: 97, desc: { nl: "Kleine tweezitter met spitse neus. Licht, wendbaar en een plezier in de bochten.", en: "Small, light two-seater with a pointed nose and a big rear window. Light, nimble and a joy in the corners.", sv: "Liten, lätt tvåsitsig bil med spetsig nos och stor bakruta. Lätt, kvick och en fröjd i kurvorna." }, col: 0xd4480f, roof: 0xd4480f, stripe: null, mirror: 0x17181a, spokes: 0xb9bdc2, len: 3.94, wid: 1.52, shape: { body: [[1.62, 0.27], [1.9, 0.48], [1.97, 0.55], [1.95, 0.64], [1.72, 0.7], [1.2, 0.79], [0.45, 0.84], [-0.9, 0.86], [-1.4, 0.89], [-1.8, 0.86], [-1.94, 0.8], [-1.97, 0.5], [-1.9, 0.3]], cab: [[0.45, 0.83], [-0.15, 1.17], [-0.65, 1.21], [-1.15, 1.09], [-1.78, 0.85]], wf: 1.15, wr: -1.12, r: 0.37, cabin: 1, ly: 0.45, lamps: "popup", grille: "slot", bumper: "none", tail: "flat", rim: "ball", side: "lines", bp: 1, win: [[0.3, 0.905], [-0.14, 1.12], [-0.6, 1.155], [-0.9, 1.1], [-0.93, 0.95], [-0.2, 0.92]], posts: [[-0.42, 0.08, 0.03]] }, extra: "scoop", engine: "v4", gears: [3.32, 1.96, 1.29, 0.89], kg: 800, kmh: 165, t100: 12.5, grip: 1.08, steer: 1.15, roll: 0.85 },
  { name: "Räv", year: 1965, num: 18, desc: { nl: "Lage sportcoupé met lange motorkap. Snel en stabiel op hoge snelheid.", en: "Low sports coupé with a long bonnet. Fast and steady at high speed.", sv: "Låg sportkupé med lång motorhuv. Snabb och stabil i höga farter." }, col: 0xf2f0ea, roof: 0xf2f0ea, stripe: null, len: 4.28, wid: 1.7, shape: { body: [[1.904, 0.24], [1.95, 0.36], [1.95, 0.56], [1.912, 0.68], [1.812, 0.75], [1.457, 0.825], [0.512, 0.89], [-0.508, 0.9], [-1.408, 0.91], [-1.858, 0.9], [-1.918, 0.83], [-1.958, 0.55], [-1.928, 0.36], [-1.868, 0.24]], cab: [[0.512, 0.9], [0.092, 1.17], [-0.088, 1.24], [-0.688, 1.25], [-0.928, 1.19], [-1.458, 0.92]], wf: 1.342, wr: -1.108, door: [0.512, -0.558], r: 0.37, round: 1, ly: 0.65, wings: 1, fins: 0.09, kit: "fox", old: 1, lamps: "kit", grille: "kit", tail: "kit", bumper: "none", side: "sweep", rim: "cap", win: [[0.332, 0.985], [0.112, 1.1], [-0.088, 1.165], [-0.648, 1.17], [-0.838, 1.11], [-1.008, 1.03], [-0.988, 0.985]], posts: [[-0.528, 0.045, 0.02]] }, extra: "", engine: "i4", gears: [3.13, 1.99, 1.36, 1.0], kg: 1050, kmh: 175, t100: 12, grip: 0.95, steer: 1, roll: 0.85 },
  { name: "Hjort", year: 1978, num: 99, pillar: 0x141416, desc: { nl: "Bordeauxrode driedeurs met een lange, aflopende neus: de eerste turbo. Klassiek en vol karakter.", en: "Burgundy three-door with a long, sloping nose: the first turbo. Classic and full of character.", sv: "Vinröd tredörrars med lång, sluttande nos: den första turbon. Klassisk och full av karaktär." }, story: { nl: "Bordeauxrode driedeurs uit de jaren zeventig met een lange, aflopende neus: de eerste turbo, met 145 pk, een spoiler op de achterklep, zilveren sierstrepen en een vierbak. Klassiek en vol karakter.", en: "Burgundy seventies three-door with a long, sloping nose: the first turbo, with 145 hp, a spoiler on the tailgate, silver stripes and a four-speed box. Classic and full of character.", sv: "Vinröd tredörrars från sjuttiotalet med lång, sluttande nos: den första turbon, med 145 hk, spoiler på bakluckan, silverränder och fyrväxlad låda. Klassisk och full av karaktär." }, col: 0x6a1420, roof: 0x6a1420, stripe: 0xc9cdd2, hub: 0xd4d6da, spokes: 0xb8bcc2, len: 4.53, wid: 1.69, shape: { body: [[2.11, 0.22], [2.16, 0.32], [2.16, 0.58], [2.12, 0.69], [2.01, 0.75], [1.4, 0.865], [0.98, 0.94], [0, 0.96], [-1.86, 0.97], [-2.03, 0.94], [-2.13, 0.85], [-2.16, 0.5], [-2.13, 0.32], [-2.07, 0.22]], cab: [[0.98, 0.95], [0.66, 1.25], [0.45, 1.385], [0.2, 1.435], [-0.78, 1.435], [-1.15, 1.31], [-1.9, 0.98]], wf: 1.35, wr: -1.12, r: 0.37, ly: 0.66, kit: "sport", old: 1, lamps: "kit", grille: "kit", tail: "kit", bp: 2, rim: "slots", bumper: "none", win: [[0.78, 1.03], [0.56, 1.25], [0.37, 1.35], [0.18, 1.38], [-0.74, 1.38], [-1.04, 1.27], [-1.3, 1.12], [-1.3, 1.03]], posts: [[-0.42, 0.08, 0.02]] }, extra: "flaps wipers", engine: "i4t", boost: 0.45, gears: [3.5, 1.89, 1.23, 0.85], kg: 1130, kmh: 198, t100: 8.9, grip: 0.95, steer: 1.02 },
  { name: "Fasan", year: 1973, num: 64, seat: 0xb08a5e, seam: 0x8f6c46, desc: { nl: "Koperrode directiewagen, statig als een fazant, met een grille vol chroom. Zijdezacht en deftig.", en: "Copper red executive car, stately as a pheasant, its grille full of chrome. Smooth as silk.", sv: "Kopparröd direktionsvagn, ståtlig som en fasan, med grillen full av krom. Len som siden." }, story: { nl: "Koperrode directiewagen uit de vroege jaren zeventig, statig als een fazant: een hoge grille vol chroom, een lange motorkap en leren stoelen. De eerste zescilinder van deze stad in lange tijd: 3,0 liter, 160 pk, en zijdezacht. Achterwielaandrijving.", en: "A copper red executive car of the early seventies, stately as a pheasant: a tall grille full of chrome, a long bonnet and leather seats. This town's first six-cylinder in a long time: 3.0 litres, 160 hp, and smooth as silk. Rear-wheel drive.", sv: "En kopparröd direktionsvagn från tidigt sjuttiotal, ståtlig som en fasan: en hög grill full av krom, lång motorhuv och skinnstolar. Stadens första sexcylindriga på länge: 3,0 liter, 160 hk och len som siden. Bakhjulsdrift." }, col: 0x78330f, roof: 0x78330f, stripe: null, hub: 0xc4c8cb, len: 4.8, wid: 1.74, shape: { sharp: 1, flush: [0.06, 0.07], body: [[2.2, 0.22], [2.26, 0.32], [2.28, 0.6], [2.265, 0.79], [2.17, 0.85], [0.98, 0.93], [0, 0.945], [-1.5, 0.945], [-2.2, 0.92], [-2.3, 0.88], [-2.33, 0.5], [-2.3, 0.32], [-2.22, 0.22]], cab: [[0.98, 0.935], [0.42, 1.33], [0.18, 1.395], [-0.85, 1.41], [-1.08, 1.36], [-1.52, 0.945]], wf: 1.42, wr: -1.3, r: 0.36, ly: 0.7, kit: "grand", old: 1, lamps: "kit", grille: "kit", tail: "kit", rim: "slots", bumper: "none", doors: 4, wins: [[[0.76, 1.005], [0.32, 1.3], [-0.1, 1.33], [-0.1, 1.005]], [[-0.23, 1.005], [-0.23, 1.335], [-0.9, 1.34], [-1.2, 1.05], [-1.2, 1.005]]] }, flap: 0x17181a, extra: "flaps", engine: "i6", gears: [3.14, 1.97, 1.34, 1.0, 0.8], kg: 1380, kmh: 185, t100: 9.8, grip: 0.92, steer: 0.94, roll: 1.2 },
  { name: "Tjäder", year: 1987, num: 16, seat: 0xa9825a, seam: 0xb99168, desc: { nl: "Groenzwarte cabrio uit de jaren tachtig met lederen stoelen. Rustig onderin, en dan komt de turbo.", en: "Green-black eighties convertible with leather seats. Calm at first, and then the turbo wakes up.", sv: "Grönsvart åttiotalscabriolet med skinnstolar. Lugn först, sedan vaknar turbon." }, story: { nl: "Klassieke cabrio uit de jaren tachtig, groenzwart glanzend als een auerhaan, met grijze bumpers en flanken, driespaaks velgen en een lederen interieur. Een 2,0-liter viercilinder turbo met 16 kleppen en 175 pk, met een vijfbak: rustig onderin, en dan komt de turbo.", en: "Classic eighties convertible, green-black and shining like a capercaillie, with grey bumpers and flanks, three-spoke wheels and a leather cabin. A 2.0-litre 16-valve four-cylinder turbo with 175 hp and a five-speed box: calm at first, and then the turbo wakes up.", sv: "Klassisk cabriolet från åttiotalet, grönsvart och glänsande som en tjäder, med grå stötfångare och sidor, treekrade fälgar och läderinredning. En fyrcylindrig 2,0-liters turbo med 16 ventiler och 175 hk och femväxlad låda: lugn först, sedan vaknar turbon." }, col: 0x0d2416, roof: 0x0d2416, stripe: null, hub: 0x8d9197, spokes: 0xc3c7cc, len: 4.69, wid: 1.69, shape: { body: [[2.2, 0.24], [2.25, 0.32], [2.25, 0.6], [2.22, 0.7], [2.14, 0.75], [1.6, 0.835], [0.78, 0.915], [0, 0.92], [-1.293, 0.93], [-1.482, 0.92], [-2.068, 0.825], [-2.172, 0.77], [-2.191, 0.5], [-2.191, 0.32], [-2.144, 0.24]], cab: [[0.8, 0.965], [0.33, 1.36], [0.12, 1.38], [-0.75, 1.36], [-1.198, 1.2], [-1.482, 0.98]], wf: 1.35, wr: -1.17, r: 0.35, ly: 0.7, kit: "classic", lamps: "kit", grille: "kit", tail: "kit", rim: "aero", bp: 1, bumper: "none", open: 1 }, extra: "wipers", engine: "i4t", gears: [3.6, 2.15, 1.4, 1.03, 0.81], kg: 1340, kmh: 205, t100: 8.9, grip: 0.95, steer: 0.98, roll: 1.15 },
  { name: "Vildsvin", year: 1985, num: 74, slide: 0.3, seat: 0x3a3634, seam: 0x4b4541, flap: 0x1c1d20, desc: { nl: "Lange, vierkante turbosedan. Geef gas in de bocht en de achterkant komt om.", en: "Long, square turbo saloon with rear-wheel drive. Press the gas in a bend and the tail comes round.", sv: "Lång, fyrkantig turbosedan med bakhjulsdrift. Gasa i kurvan så kommer bakänden." }, story: { nl: "Lange, vierkante turbosedan uit de jaren tachtig, borstelig grijsbruin, met een kaarsrechte achterruit. Een viercilinder met 182 pk die van onderuit al duwt, en achterwielaandrijving: geef gas in de bocht en de achterkant komt om.", en: "Long, square turbo saloon from the eighties in a bristly grey-brown, with a bolt upright rear window. A four-cylinder with 182 hp that shoves from low down, and rear-wheel drive: press the gas in a bend and the tail comes round.", sv: "Lång, fyrkantig turbosedan från åttiotalet i borstigt gråbrunt, med spikrak bakruta. En fyrcylindrig motor med 182 hk som drar från låga varv, och bakhjulsdrift: gasa i kurvan så kommer bakänden." }, col: 0x6b6058, roof: 0x6b6058, stripe: null, hub: 0xb4b8bc, len: 4.79, wid: 1.75, shape: { sharp: 1, flush: [0.06, 0.07], body: [[2.22, 0.22], [2.27, 0.32], [2.29, 0.62], [2.285, 0.8], [2.22, 0.836], [1.0, 0.91], [0, 0.93], [-1.4, 0.945], [-2.26, 0.95], [-2.33, 0.92], [-2.35, 0.5], [-2.33, 0.32], [-2.26, 0.22]], cab: [[1.0, 0.93], [0.36, 1.335], [0.12, 1.385], [-0.9, 1.4], [-1.13, 1.355], [-1.4, 0.945]], wf: 1.43, wr: -1.34, r: 0.36, ly: 0.7, kit: "long", old: 1, lamps: "kit", grille: "kit", tail: "kit", rim: "slots", bumper: "none", doors: 4, bp: 1, wins: [[[0.76, 1.005], [0.27, 1.3], [-0.1, 1.325], [-0.1, 1.005]], [[-0.23, 1.005], [-0.23, 1.33], [-0.92, 1.335], [-1.07, 1.12], [-1.07, 1.005]]] }, extra: "wipers", engine: "i4t", gears: [4.03, 2.16, 1.37, 1.0, 0.79], kg: 1400, kmh: 210, t100: 8.4, grip: 0.96, steer: 1.0, roll: 1.05 },
  { name: "Varg", year: 1990, num: 3, desc: { nl: "Zwarte turbo-hatchback met 185 pk. Een beest op het rechte stuk, nerveus in de bochten.", en: "Black 16-valve turbo hatchback with 185 hp. A beast on the straights, nervous in the corners.", sv: "Svart turbo-halvkombi med 16 ventiler och 185 hk. Ett odjur på rakorna, nervös i kurvorna." }, col: 0x111113, roof: 0x111113, stripe: 0x2a2a2e, hub: 0xb9bcc0, len: 4.74, wid: 1.69, shape: { body: [[2.198, 0.22], [2.237, 0.32], [2.237, 0.6], [2.207, 0.71], [2.119, 0.765], [1.597, 0.855], [1.03, 0.935], [0, 0.955], [-1.876, 0.965], [-2.03, 0.94], [-2.121, 0.87], [-2.148, 0.5], [-2.121, 0.32], [-2.066, 0.22]], cab: [[1.03, 0.95], [0.7, 1.25], [0.48, 1.385], [0.22, 1.43], [-0.72, 1.43], [-1.195, 1.31], [-1.903, 0.975]], wf: 1.37, wr: -1.15, r: 0.37, ly: 0.66, kit: "hatch", old: 1, lamps: "kit", grille: "kit", tail: "kit", bp: 2, rim: "aero", bumper: "none", win: [[0.84, 1.03], [0.63, 1.235], [0.43, 1.34], [0.2, 1.375], [-0.68, 1.375], [-1.1, 1.27], [-1.486, 1.09], [-1.486, 1.03]], posts: [[-0.4, 0.09, 0.02]] }, extra: "flaps wipers", engine: "i4t", boost: 0.35, gears: [3.6, 2.15, 1.4, 1.03, 0.81], kg: 1250, kmh: 220, t100: 8.7, grip: 0.92, steer: 0.95 },
  { name: "Älg", year: 1986, num: 24, desc: { nl: "Hoekige stationwagen met imperiaal. Stabiel als een huis, maar zwaar.", en: "Boxy estate with a roof rack. Steady as a house, but heavy.", sv: "Kantig kombi med takräcke. Stabil som ett hus, men tung." }, col: 0x9bb8cf, roof: 0x9bb8cf, stripe: 0x1d2f4a, len: 4.84, wid: 1.71, shape: { sharp: 1, flush: [0.06, 0.07], body: [[2.24, 0.24], [2.28, 0.34], [2.29, 0.74], [2.26, 0.82], [2.17, 0.86], [1, 0.94], [0, 0.955], [-2.19, 0.965], [-2.26, 0.93], [-2.28, 0.5], [-2.26, 0.34], [-2.2, 0.24]], cab: [[1.0, 0.955], [0.42, 1.36], [0.18, 1.42], [-1.0, 1.455], [-1.93, 1.455], [-2.11, 1.4], [-2.28, 0.97]], wf: 1.38, wr: -1.27, r: 0.37, ly: 0.7, kit: "brick", old: 1, lamps: "kit", grille: "kit", tail: "kit", bumper: "none", doors: 4, bp: 1, wins: [[[0.76, 1.035], [0.32, 1.33], [-0.12, 1.36], [-0.12, 1.035]], [[-0.24, 1.035], [-0.24, 1.365], [-1.0, 1.385], [-1.08, 1.035]], [[-1.22, 1.035], [-1.14, 1.385], [-1.92, 1.385], [-2.05, 1.035]]] }, extra: "wipers", engine: "i4", gears: [3.71, 2.16, 1.37, 1.0], kg: 1350, kmh: 160, t100: 12.5, grip: 1.18, steer: 0.85, roll: 1.25 },
  { name: "Fiskgjuse", year: 1996, num: 90, seat: 0xb9a88c, seam: 0x9a8a70, desc: { nl: "Nachtblauwe vijfdeurs, van binnen ruim als een zaal. Een nette gezinsauto die onverwacht toeslaat.", en: "Midnight blue five-door, roomy as a hall inside. A tidy family car that strikes unexpectedly hard.", sv: "Midnattsblå femdörrars, rymlig som en sal. En prydlig familjebil som slår till oväntat hårt." }, story: { nl: "Grote nachtblauwe vijfdeurs uit de jaren negentig, die onverwacht hard toeslaat, zoals een visarend. Van buiten een nette gezinsauto met een grote achterklep, van binnen ruim als een zaal, en onder de kap een 2,3-liter turbo met 225 pk die in de versnellingen menig sportwagen voorbijging.", en: "A big midnight blue five-door of the nineties that strikes harder than you expect, like an osprey. A tidy family car with a big tailgate outside, roomy as a hall inside, and under the bonnet a 2.3-litre turbo with 225 hp that overtook many a sports car.", sv: "En stor midnattsblå femdörrars från nittiotalet som slår till hårdare än man väntar sig, som en fiskgjuse. Utvändigt en prydlig familjebil med stor baklucka, invändigt rymlig som en sal, och under huven en 2,3-liters turbo på 225 hk som körde om mången sportbil." }, col: 0x16234a, roof: 0x16234a, stripe: null, hub: 0xb9bcc0, len: 4.8, wid: 1.78, shape: { body: [[2.2, 0.22], [2.27, 0.32], [2.29, 0.58], [2.25, 0.7], [2.14, 0.76], [1.6, 0.86], [1.02, 0.935], [0, 0.95], [-1.5, 0.985], [-2.08, 0.995], [-2.26, 0.97], [-2.33, 0.8], [-2.35, 0.5], [-2.32, 0.32], [-2.24, 0.22]], cab: [[1.02, 0.945], [0.34, 1.335], [0.08, 1.395], [-0.88, 1.41], [-1.22, 1.35], [-2.06, 0.995]], wf: 1.41, wr: -1.26, r: 0.375, ly: 0.68, kit: "liner", old: 1, lamps: "kit", grille: "kit", tail: "kit", rim: "aero", bumper: "none", doors: 4, bp: 1, wins: [[[0.78, 1.01], [0.26, 1.29], [-0.1, 1.325], [-0.1, 1.01]], [[-0.23, 1.01], [-0.23, 1.33], [-0.84, 1.335], [-1.2, 1.09], [-1.2, 1.01]]] }, extra: "badge wipers", engine: "i4t", boost: 0.4, gears: [3.4, 1.76, 1.18, 0.89, 0.7], kg: 1430, kmh: 240, t100: 6.9, grip: 0.98, steer: 0.96, roll: 1.05 },
  { name: "Örn", year: 1988, num: 88, desc: { nl: "Spitse turbocoupé uit de jaren tachtig met een glazen achterklep. Scherp en snel.", en: "Pointed eighties coupé with a glass tailgate and a turbo. Sharply styled and quick.", sv: "Spetsig åttiotalskupé med glasbaklucka och turbo. Skarpt skuren och snabb." }, col: 0xb9bec4, roof: 0xb9bec4, stripe: 0x1b1b1b, len: 4.25, wid: 1.71, shape: { sharp: 1, body: [[1.88, 0.26], [1.95, 0.4], [1.94, 0.64], [1.82, 0.725], [1.3, 0.81], [0.6, 0.89], [-1.4, 0.92], [-1.74, 0.85], [-1.89, 0.77], [-1.95, 0.66], [-1.92, 0.3]], cab: [[0.6, 0.88], [0.0, 1.24], [-0.6, 1.3], [-1.3, 1.29], [-1.45, 1.23], [-1.9, 0.78]], wf: 1.15, wr: -1.355, door: [0.74, -0.5], r: 0.3, trunk: -1.62, flush: [0.05, 0.07], ly: 0.48, lamps: "popup", grille: "kit", bumper: "none", tail: "kit", kit: "wedge", old: 1, bp: 1, wins: [[[0.42, 0.955], [-0.02, 1.185], [-0.42, 1.22], [-0.46, 0.975]], [[-0.58, 0.97], [-0.55, 1.255], [-1.27, 1.255], [-1.4, 1.2], [-1.64, 0.95]]] }, extra: "flaps", engine: "i4t", gears: [3.55, 2.05, 1.32, 0.97, 0.76], kg: 1050, kmh: 200, t100: 9.5, grip: 0.98, steer: 1.05, roll: 0.95 },
  { name: "Svala", year: 1998, num: 21, desc: { nl: "Felgele turbocabrio met het dak open en een vleugel achterop. Snel, met de wind in je haren.", en: "Bright yellow turbo convertible, top down and a wing on its tail. Fast, with the wind in your hair.", sv: "Knallgul turbocabriolet med öppet tak och vinge bak. Snabb, med vinden i håret." }, story: { nl: "Felgele cabrio uit de late jaren negentig met het dak open, een viercilinder turbo van 2,3 liter en 230 pk, een vleugel op de kofferklep en een vijfbak. Snel, met de wind in je haren.", en: "Bright yellow late-nineties convertible with the top down, a 2.3-litre four-cylinder turbo with 230 hp, a wing on the boot lid and a five-speed box. Fast, with the wind in your hair.", sv: "Knallgul cabriolet från det sena nittiotalet med suffletten nere, en fyrcylindrig 2,3-liters turbo på 230 hk, vinge på bakluckan och femväxlad låda. Snabb, med vinden i håret." }, col: 0xf4b912, roof: 0xf4b912, stripe: null, hub: 0x8d9197, spokes: 0xd0d4d8, len: 4.63, wid: 1.71, shape: { body: [[2.1, 0.29], [2.2, 0.4], [2.2, 0.54], [2.16, 0.62], [2.02, 0.68], [1.5, 0.79], [1.0, 0.86], [0.5, 0.88], [-0.4, 0.895], [-1.2, 0.93], [-1.75, 0.95], [-2.05, 0.935], [-2.17, 0.84], [-2.2, 0.55], [-2.19, 0.4], [-2.1, 0.29]], cab: [[1.0, 0.95], [0.27, 1.36], [0.05, 1.37], [-0.9, 1.36], [-1.4, 1.2], [-1.75, 0.98]], wf: 1.36, wr: -1.25, r: 0.36, round: 1, ly: 0.7, kit: "open", lamps: "kit", grille: "kit", tail: "kit", rim: "star", bp: 1, bumper: "none", open: 1 }, extra: "badge", engine: "i4t", boost: 0.5, gears: [3.38, 1.76, 1.18, 0.89, 0.7], kg: 1500, kmh: 240, t100: 7.2, grip: 1.0, steer: 0.96, roll: 1.1 },
  { name: "Svan", year: 1992, num: 94, desc: { nl: "Witte turbo-stationwagen op gouden velgen. Rustig rechtuit, gewillig dwars in de bocht.", en: "White turbo estate on golden wheels. Calm on the straights, happily sideways in the bends.", sv: "Vit turbokombi på guldfärgade fälgar. Lugn på rakorna, går gärna på tvären i kurvorna." }, story: { nl: "Witte turbo-stationwagen uit de vroege jaren negentig, lang, laag en kaarsrecht getekend, op gouden velgen. Een onverwoestbare 2,3-liter viercilinder, opgevoerd tot 230 pk, en achterwielaandrijving. Rustig op de rechte stukken, gewillig dwars in de bocht.", en: "White turbo estate from the early nineties, long, low and drawn with a ruler, on golden wheels. An indestructible 2.3-litre four-cylinder tuned to 230 hp, and rear-wheel drive. Calm on the straights, happily sideways in the bends.", sv: "Vit turbokombi från det tidiga nittiotalet, lång, låg och ritad med linjal, på guldfärgade fälgar. En outslitlig fyrcylindrig 2,3-liters motor, trimmad till 230 hk, och bakhjulsdrift. Lugn på rakorna, går gärna på tvären i kurvorna." }, col: 0xe9e8e2, roof: 0xe9e8e2, stripe: null, hub: 0x2a2c30, spokes: 0xb4863a, len: 4.86, wid: 1.75, shape: { sharp: 1, flush: [0.06, 0.07], body: [[2.3, 0.22], [2.36, 0.32], [2.36, 0.6], [2.355, 0.74], [2.3, 0.775], [1.8, 0.83], [1.0, 0.9], [0, 0.915], [-2.28, 0.93], [-2.36, 0.89], [-2.38, 0.5], [-2.36, 0.32], [-2.3, 0.22]], cab: [[1.0, 0.92], [0.26, 1.36], [0.0, 1.4], [-1.0, 1.415], [-2.05, 1.4], [-2.18, 1.35], [-2.37, 0.93]], wf: 1.47, wr: -1.3, r: 0.36, ly: 0.72, kit: "wagon", lamps: "kit", grille: "kit", tail: "kit", rim: "deep", bumper: "none", doors: 4, bp: 1, wins: [[[0.74, 1.005], [0.2, 1.315], [-0.1, 1.335], [-0.1, 1.005]], [[-0.24, 1.005], [-0.24, 1.335], [-0.96, 1.34], [-1.06, 1.005]], [[-1.2, 1.005], [-1.1, 1.34], [-1.98, 1.325], [-2.13, 1.005]]] }, extra: "rails wipers", engine: "i4t", gears: [3.54, 2.05, 1.38, 1.0, 0.81], kg: 1500, kmh: 230, t100: 7.6, grip: 0.94, steer: 0.96, roll: 1.15 },
  { name: "Björn", year: 1999, num: 95, pillar: 0x111214, desc: { nl: "Grote turbosedan, opgevoerd tot ruim 300 pk. Brute kracht rechtuit, zwaar in de bocht.", en: "Large turbo saloon, tuned to over 300 hp. Brute force on the straights, heavy in the corners.", sv: "Stor turbosedan, trimmad till över 300 hk. Rå kraft på rakorna, tung i kurvorna." }, story: { nl: "Grote turbo-sedan, opgevoerd tot ruim 300 pk. Brute kracht op het rechte stuk, tot 270 km/h, zwaar in de bocht.", en: "Large turbo saloon, tuned to over 300 hp. Brute force on the straights, up to 270 km/h, heavy in the corners.", sv: "Stor turbosedan, trimmad till över 300 hk. Rå kraft på rakorna, upp till 270 km/h, tung i kurvorna." }, col: 0x73736f, roof: 0x73736f, stripe: null, hub: 0x2c2e31, spokes: 0xc4c7ca, len: 4.83, wid: 1.79, shape: { body: [[2.227, 0.32], [2.287, 0.5], [2.27, 0.7], [2.097, 0.84], [1.493, 0.95], [1.12, 0.99], [-1.375, 1.03], [-1.667, 1.04], [-2.125, 1], [-2.225, 0.8], [-2.225, 0.5], [-2.167, 0.32]], cab: [[1.12, 0.985], [0.5, 1.36], [0.08, 1.44], [-0.95, 1.44], [-1.417, 1.24], [-1.667, 1.04]], wf: 1.45, wr: -1.25, r: 0.385, round: 1, ly: 0.72, cabin: 1, slim: 1, rim: "seven", knobs: 1, lamps: "broad", grille: "three", doors: 4, bp: 1, bumper: "none", tail: "saloon", win: [[0.84, 1.05], [0.48, 1.27], [0.06, 1.375], [-0.9, 1.375], [-1.22, 1.24], [-1.392, 1.1], [-1.375, 1.075]], posts: [[-0.28, 0.08, 0.03], [-1.06, 0.035, 0.03]] }, extra: "bootlip twin fin badge", engine: "i4t", boost: 0.8, gears: [3.38, 1.76, 1.18, 0.89, 0.7], kg: 1600, kmh: 270, t100: 6.2, grip: 0.98, steer: 0.92, roll: 1.1 },
  { name: "Gulsparv", year: 1996, num: 85, desc: { nl: "Crèmegele vijfcilinder turbo-stationwagen uit de jaren negentig. Een hoekige gezinsauto die racet.", en: "Cream yellow five-cylinder turbo estate from the nineties. A boxy family car that races.", sv: "Gräddgul femcylindrig turbokombi från nittiotalet. En kantig familjebil som tävlar." }, col: 0xf8d97a, roof: 0xf8d97a, stripe: null, hub: 0x2a2c30, spokes: 0x5a5e64, len: 4.71, wid: 1.76, shape: { body: [[2.2, 0.22], [2.26, 0.32], [2.26, 0.6], [2.23, 0.7], [2.15, 0.745], [1.8, 0.785], [0.98, 0.875], [0, 0.89], [-2.18, 0.905], [-2.26, 0.86], [-2.28, 0.5], [-2.26, 0.32], [-2.2, 0.22]], cab: [[0.98, 0.9], [0.2, 1.345], [-0.05, 1.39], [-1.0, 1.405], [-1.95, 1.385], [-2.1, 1.33], [-2.27, 0.9]], wf: 1.33, wr: -1.33, r: 0.36, ly: 0.7, flush: [0.05, 0.095], kit: "estate", lamps: "kit", grille: "kit", tail: "kit", rim: "star", bumper: "none", doors: 4, bp: 1, wins: [[[0.7, 0.985], [0.14, 1.3], [-0.13, 1.32], [-0.13, 0.985]], [[-0.27, 0.985], [-0.27, 1.32], [-0.96, 1.325], [-1.05, 0.985]], [[-1.19, 0.985], [-1.1, 1.325], [-1.86, 1.31], [-1.97, 0.985]]] }, extra: "rails sunroof wipers", engine: "i5t", boost: 0.5, gears: [3.07, 1.77, 1.19, 0.87, 0.7], kg: 1480, kmh: 250, t100: 6.9, grip: 1.02, steer: 0.98 },
  { name: "Järv", year: 2008, num: 93, awd: true, mirror: 0x16171a, desc: { nl: "Zwarte turbo-stationwagen met vierwielaandrijving en 280 pk. Snel, stabiel en onverstoorbaar.", en: "Black four-wheel-drive turbo estate with 280 hp. Fast, steady and unflappable.", sv: "Svart fyrhjulsdriven turbokombi med 280 hk. Snabb, stabil och orubblig." }, col: 0x16171a, roof: 0x16171a, stripe: null, hub: 0x2a2b2e, spokes: 0x8f9296, len: 4.67, wid: 1.8, shape: { body: [[2.173, 0.3], [2.225, 0.5], [2.216, 0.75], [2.088, 0.875], [1.4, 0.98], [0.85, 1.02], [-1.797, 1.06], [-2.089, 1.04], [-2.172, 0.9], [-2.189, 0.5], [-2.131, 0.3]], cab: [[0.85, 1.01], [0.2, 1.42], [-0.2, 1.48], [-1, 1.485], [-1.714, 1.43], [-1.981, 1.28], [-2.089, 1.04]], wf: 1.4, wr: -1.28, r: 0.385, trunk: -2.131, cabin: 1, round: 1, ly: 0.74, lamps: "trio", grille: "trio", doors: 4, bp: 1, bumper: "none", tail: "pillar", ice: 2, skirt: 1, horns: 1, drop: 0.05, clam: [0.99, 0.84], slim: 1, rim: "blade", win: [[0.6, 1.065], [0.2, 1.3], [-0.2, 1.405], [-1, 1.405], [-1.547, 1.36], [-1.755, 1.2], [-1.797, 1.13], [-1.697, 1.09]], posts: [[-0.33, 0.085, 0.03], [-1.02, 0.03, 0.12], [-1.2, 0.07, 0.1]] }, extra: "hatchlip twin lip fin jets washers badge", engine: "v6t", gears: [3.5, 1.94, 1.29, 0.97, 0.78, 0.65], kg: 1650, kmh: 250, t100: 5.9, grip: 1.14, steer: 0.95, roll: 0.85 },
  { name: "Bäver", year: 1998, num: 73, awd: true, flap: 0x1b1c1f, desc: { nl: "Roodbruine turbo-stationwagen op hoge poten. Waar anderen spinnen, rijdt hij gewoon door.", en: "Red-brown turbo estate, standing tall. Where others spin their wheels, it just keeps going.", sv: "Rödbrun högbent turbokombi. Där andra spinner loss kör den bara vidare." }, story: { nl: "Roodbruine turbo-stationwagen uit de late jaren negentig, op hoge poten en rondom in grijs kunststof, met een imperiaal op het dak. Een vijfcilinder turbo van 193 pk en vierwielaandrijving: waar anderen spinnen in grind, sneeuw of modder, rijdt hij gewoon door.", en: "Red-brown turbo estate from the late nineties, standing tall and wrapped in grey plastic, with a rack on its roof. A five-cylinder turbo with 193 hp and four-wheel drive: where others spin on gravel, snow or mud, it just keeps going.", sv: "Rödbrun turbokombi från det sena nittiotalet, högbent och klädd i grå plast, med takräcke. En femcylindrig turbo på 193 hk och fyrhjulsdrift: där andra spinner i grus, snö eller lera kör den bara vidare." }, col: 0x4c2a1d, roof: 0x4c2a1d, stripe: null, hub: 0x2a2c30, spokes: 0xc3c7cc, len: 4.73, wid: 1.76, shape: { sharp: 1, body: [[2.2, 0.22], [2.26, 0.32], [2.26, 0.6], [2.23, 0.69], [2.13, 0.75], [1.8, 0.795], [0.98, 0.88], [0, 0.89], [-2.18, 0.905], [-2.26, 0.86], [-2.28, 0.5], [-2.26, 0.32], [-2.2, 0.22]], cab: [[0.98, 0.9], [0.2, 1.345], [-0.05, 1.39], [-1.0, 1.405], [-1.95, 1.385], [-2.1, 1.33], [-2.27, 0.9]], wf: 1.33, wr: -1.33, r: 0.385, lift: 0.055, ly: 0.7, kit: "cross", lamps: "kit", grille: "kit", tail: "kit", rim: "six", bumper: "none", doors: 4, bp: 1, wins: [[[0.7, 0.985], [0.14, 1.3], [-0.13, 1.32], [-0.13, 0.985]], [[-0.27, 0.985], [-0.27, 1.32], [-0.96, 1.325], [-1.05, 0.985]], [[-1.19, 0.985], [-1.1, 1.325], [-1.86, 1.31], [-1.97, 0.985]]] }, extra: "rails flaps", engine: "i5t", boost: 0.2, gears: [3.07, 1.77, 1.19, 0.87, 0.7], kg: 1640, kmh: 210, t100: 8.8, grip: 1.1, steer: 0.94, roll: 1.15 },
  { name: "Säl", year: 2010, num: 63, desc: { nl: "Zilveren turbo-stationwagen met een aflopend dak. Ruim, rustig op de weg en verrassend snel.", en: "Silver turbo estate with a falling roofline. Roomy, calm on the road and surprisingly quick.", sv: "Silverfärgad turbokombi med sluttande tak. Rymlig, lugn på vägen och förvånansvärt snabb." }, story: { nl: "Zilveren stationwagen met een aflopende daklijn en heldere achterlichten langs de achterruit. Een 2,0-liter viercilinder turbo die ook op bio-ethanol loopt, opgevoerd tot 240 pk en 400 Nm, met een handgeschakelde zesbak. Ruim, rustig op de weg en verrassend snel.", en: "Silver estate with a falling roofline and clear tail lights up beside the rear window. A 2.0-litre four-cylinder turbo that also runs on bioethanol, tuned to 240 hp and 400 Nm, with a six-speed manual box. Roomy, calm on the road and surprisingly quick.", sv: "Silverfärgad kombi med sluttande taklinje och klara bakljus längs bakrutan. En fyrcylindrig 2,0-liters turbo som också går på bioetanol, trimmad till 240 hk och 400 Nm, med sexväxlad manuell låda. Rymlig, lugn på vägen och förvånansvärt snabb." }, col: 0x9fa9b3, roof: 0x9fa9b3, stripe: null, hub: 0x2a2b2e, spokes: 0xc9ced3, len: 4.67, wid: 1.8, shape: { body: [[2.173, 0.3], [2.225, 0.5], [2.216, 0.75], [2.088, 0.875], [1.4, 0.98], [0.85, 1.02], [-1.797, 1.06], [-2.089, 1.04], [-2.172, 0.9], [-2.189, 0.5], [-2.131, 0.3]], cab: [[0.85, 1.01], [0.2, 1.42], [-0.2, 1.48], [-1, 1.485], [-1.714, 1.43], [-1.981, 1.28], [-2.089, 1.04]], wf: 1.4, wr: -1.28, r: 0.385, trunk: -2.131, cabin: 1, round: 1, ly: 0.74, rim: "star", lamps: "trio", grille: "trio", drop: 0.05, clam: [0.99, 0.84], doors: 4, bp: 1, bumper: "none", tail: "pillar", ice: 2, skirt: 1, win: [[0.6, 1.065], [0.2, 1.3], [-0.2, 1.405], [-1, 1.405], [-1.547, 1.36], [-1.755, 1.2], [-1.797, 1.13], [-1.697, 1.09]], posts: [[-0.33, 0.085, 0.03], [-1.02, 0.03, 0.12], [-1.2, 0.07, 0.1]] }, extra: "hatchlip fin tow jets washers badge", engine: "i4t", boost: 0.2, gears: [3.77, 2.04, 1.32, 0.95, 0.76, 0.62], kg: 1510, kmh: 240, t100: 7.1, grip: 1.08, steer: 0.97, roll: 0.9 },
  { name: "Grönfink", year: 2010, num: 30, desc: { nl: "Limoengroene driedeurs in rally-uitvoering. Vlot, vergevingsgezind en heerlijk in de bocht.", en: "Lime green three-door in rally trim. Quick, forgiving and lovely through a bend.", sv: "Limegrön tredörrars i rallyutförande. Kvick, förlåtande och härlig i kurvorna." }, story: { nl: "Dezelfde moderne driedeurs met glazen achterklep, in limoengroen metallic met zwarte wielkastranden en grafiet vijfspaaks velgen. Met een slanke sportieve dakspoiler en in rally-uitvoering met twee grote verstralers. Onder de kap een 2,4-liter vijfcilinder zonder turbo van 170 pk, op benzine, met een vijfbak. Een strak onderstel: vlot, vergevingsgezind en heerlijk in de bocht.", en: "The same modern three-door with a glass tailgate, in lime green metallic with black wheel-arch trims and graphite five-spoke wheels. With a slim sporty roof spoiler, and in rally trim with two big spotlights. Under the bonnet a 2.4-litre naturally aspirated petrol five-cylinder with 170 hp and a five-speed box. A taut chassis: quick, forgiving and lovely through a bend.", sv: "Samma moderna tredörrars med glasbaklucka, i limegrön metallic med svarta hjulhuslister och grafitfärgade femekrade fälgar. Med en smal sportig takspoiler och i rallyutförande med två stora extraljus. Under huven en 2,4-liters femcylindrig sugmotor på 170 hk, på bensin, med femväxlad låda. Ett stramt chassi: kvick, förlåtande och härlig i kurvorna." }, col: 0x8a9150, roof: 0x8a9150, stripe: null, hub: 0x2e3034, spokes: 0xa9adb3, len: 4.28, wid: 1.78, shape: { body: [[2.08, 0.3], [2.13, 0.5], [2.13, 0.7], [2.03, 0.79], [1.33, 0.9], [0.75, 1.0], [-1.2, 1.1], [-1.6, 1.05], [-1.9, 0.85], [-2.08, 0.74], [-2.14, 0.5], [-2.06, 0.3]], cab: [[0.75, 1.01], [0.2, 1.36], [-0.1, 1.44], [-1.15, 1.45], [-1.38, 1.41], [-2.02, 0.86]], wf: 1.33, wr: -1.3, r: 0.385, trunk: -1.96, cabin: 1, round: 1, ly: 0.76, rim: "twist", lamps: "c30", grille: "c30", bumper: "none", tail: "c30", bp: 1, win: [[0.52, 1.06], [0.22, 1.27], [-0.12, 1.375], [-0.75, 1.375], [-1.15, 1.335], [-1.38, 1.25], [-1.51, 1.15], [-1.55, 1.105], [-1.42, 1.075]], posts: [[-0.52, 0.075, 0.03]], clad: 1 }, extra: "lights2 roofspoiler flaps fin tow", engine: "i5", gears: [3.38, 1.94, 1.27, 0.94, 0.73], kg: 1350, kmh: 220, t100: 8.1, grip: 1.14, steer: 1.1, roll: 0.6 },
  { name: "Hermelin", year: 2010, num: 39, awd: true, desc: { nl: "Witte turbo-stationwagen op hoge poten, met stevige bumpers. Op zijn best als het glad wordt.", en: "White turbo estate, standing tall on sturdy bumpers. At its best when it gets slippery.", sv: "Vit högbent turbokombi med kraftiga stötfångare. Som bäst när det blir halt." }, story: { nl: "Witte turbo-stationwagen op hoge poten, met zwarte wielkasten, stevige bumpers met een aluminium bodemplaat en dakrails. Een 2,0-liter viercilinder turbo die ook op bio-ethanol loopt, met ruim 200 pk, een handgeschakelde zesbak en vierwielaandrijving. Op zijn best als het glad wordt.", en: "White turbo estate standing tall, with black wheel arches, sturdy bumpers with an aluminium skid plate, and roof rails. A 2.0-litre four-cylinder turbo that also runs on bioethanol, with just over 200 hp, a six-speed manual box and four-wheel drive. At its best when it gets slippery.", sv: "Vit högbent turbokombi med svarta hjulhus, kraftiga stötfångare med hasplåt i aluminium och takreling. En fyrcylindrig 2,0-liters turbo som också går på bioetanol, med drygt 200 hk, sexväxlad manuell låda och fyrhjulsdrift. Som bäst när det blir halt." }, col: 0xf0f1f0, roof: 0xf0f1f0, stripe: null, hub: 0x2a2b2e, spokes: 0xc9ced3, len: 4.69, wid: 1.8, shape: { body: [[2.192, 0.3], [2.245, 0.5], [2.236, 0.75], [2.104, 0.875], [1.4, 0.98], [0.85, 1.02], [-1.8, 1.06], [-2.094, 1.04], [-2.178, 0.9], [-2.195, 0.5], [-2.136, 0.3]], cab: [[0.85, 1.01], [0.2, 1.42], [-0.2, 1.48], [-1, 1.485], [-1.717, 1.43], [-1.985, 1.28], [-2.094, 1.04]], wf: 1.4, wr: -1.28, r: 0.395, lift: 0.055, trunk: -2.136, cabin: 1, round: 1, ly: 0.74, rim: "pair", lamps: "trio", grille: "trio", doors: 4, bp: 1, bumper: "none", tail: "pillar", ice: 1, clad: 2, win: [[0.6, 1.065], [0.2, 1.3], [-0.2, 1.405], [-1, 1.405], [-1.549, 1.36], [-1.758, 1.2], [-1.8, 1.13], [-1.7, 1.09]], posts: [[-0.33, 0.085, 0.03], [-1.02, 0.03, 0.12], [-1.2, 0.07, 0.1]] }, extra: "hatchlip rails twin fin badge", engine: "i4t", boost: 0.2, gears: [3.77, 2.04, 1.32, 0.95, 0.76, 0.62], kg: 1690, kmh: 230, t100: 8.2, grip: 1.12, steer: 0.96, roll: 1.05 },
  { name: "Ejder", year: 2011, num: 62, seat: 0x2b2c2f, seam: 0x8f8a80, desc: { nl: "Diepblauwe sportieve stationwagen, zus van Vessla. Meer flair dan laadruimte.", en: "Deep blue sports estate, sister of Vessla. More flair than luggage room.", sv: "Djupblå sportkombi, syster till Vessla. Mer flärd än lastutrymme." }, story: { nl: "Diepblauwe sportieve stationwagen, zus van Vessla: dezelfde neus, een dak dat naar achteren zakt en rode lampen die langs de achterruit omhoogklimmen. Meer flair dan laadruimte, zoals een eider in vol ornaat. Een 2,0-liter viercilinder turbo met 240 pk en een zesbak.", en: "A deep blue sports estate, sister of Vessla: the same nose, a roof that falls to the rear and red lamps that climb beside the rear window. More flair than luggage room, like an eider in full plumage. A 2.0-litre four-cylinder turbo with 240 hp and a six-speed box.", sv: "En djupblå sportkombi, syster till Vessla: samma nos, ett tak som sluttar bakåt och röda lampor som klättrar längs bakrutan. Mer flärd än lastutrymme, som en ejder i full prakt. En fyrcylindrig 2,0-liters turbo med 240 hk och sex växlar." }, col: 0x1d4b78, roof: 0x1d4b78, stripe: null, hub: 0x2a2b2e, spokes: 0xcfd4d8, len: 4.63, wid: 1.86, shape: { body: [[2.2, 0.3], [2.28, 0.5], [2.28, 0.74], [2.12, 0.87], [1.4, 0.975], [0.88, 1.02], [-1.75, 1.08], [-2.15, 1.05], [-2.28, 0.92], [-2.31, 0.5], [-2.22, 0.3]], cab: [[0.88, 1.01], [0.2, 1.37], [-0.18, 1.44], [-0.95, 1.435], [-1.65, 1.375], [-1.95, 1.27], [-2.17, 1.05]], wf: 1.4, wr: -1.36, r: 0.395, trunk: -2.2, cabin: 1, round: 1, ly: 0.74, line: 1, rim: "star", lamps: "slant", grille: "broad", doors: 4, bp: 1, bumper: "none", tail: "pillar", ice: 3, win: [[0.64, 1.07], [0.2, 1.295], [-0.18, 1.37], [-0.95, 1.365], [-1.5, 1.315], [-1.76, 1.215], [-1.8, 1.16], [-1.68, 1.11]], posts: [[-0.33, 0.085, 0.03], [-1.08, 0.06, 0.08]] }, extra: "hatchlip rails twin fin", engine: "i4t", boost: 0.2, gears: [3.77, 2.04, 1.32, 0.95, 0.76, 0.62], kg: 1600, kmh: 230, t100: 7.6, grip: 1.08, steer: 0.98, roll: 0.85 },
  { name: "Duvhök", year: 2011, num: 95, awd: true, seat: 0x2b2c30, seam: 0x8a8f96, desc: { nl: "De laatste grote sedan uit Trollhättan, lang en laag, met een V6 turbo. Snel, stil en zwaar.", en: "The last big saloon from Trollhättan, long and low, with a turbo V6. Fast, quiet and heavy.", sv: "Den sista stora sedanen från Trollhättan, lång och låg, med V6-turbo. Snabb, tyst och tung." }, story: { nl: "De laatste grote sedan uit Trollhättan, uit het allerlaatste jaar: lang en laag, met zwarte voorstijlen als het vizier van een helm en een lichtbalk over de hele achterkant. Een 2,8-liter V6 turbo van 300 pk en 400 Nm, met een zesbak en vierwielaandrijving. Snel, stil en zwaar.", en: "The last big saloon from Trollhättan, from the very last year: long and low, with black front pillars like the visor of a helmet and a bar of light right across the tail. A 2.8-litre turbo V6 with 300 hp and 400 Nm, a six-speed box and four-wheel drive. Fast, quiet and heavy.", sv: "Den sista stora sedanen från Trollhättan, från det allra sista året: lång och låg, med svarta främre stolpar som visiret på en hjälm och en ljusramp tvärs över hela bakdelen. En 2,8-liters V6-turbo med 300 hk och 400 Nm, sex växlar och fyrhjulsdrift. Snabb, tyst och tung." }, col: 0x4b5a6b, roof: 0x4b5a6b, stripe: null, hub: 0x2a2b2e, spokes: 0xc9ced3, len: 5.01, wid: 1.87, shape: { body: [[2.299, 0.3], [2.352, 0.5], [2.343, 0.75], [2.209, 0.88], [1.497, 0.99], [0.98, 1.03], [-1.398, 1.07], [-1.916, 1.09], [-2.301, 1.075], [-2.395, 0.95], [-2.414, 0.55], [-2.339, 0.3]], cab: [[0.98, 1.02], [0.26, 1.395], [-0.15, 1.46], [-0.85, 1.455], [-1.492, 1.32], [-1.981, 1.09]], wf: 1.47, wr: -1.37, r: 0.4, cabin: 1, round: 1, ly: 0.74, visor: 1, line: 1, rim: "turbine", lamps: "sweep", grille: "shield", doors: 4, bp: 1, bumper: "none", tail: "bar", win: [[0.72, 1.075], [0.25, 1.32], [-0.15, 1.39], [-0.85, 1.385], [-1.28, 1.295], [-1.492, 1.21], [-1.539, 1.16], [-1.398, 1.1]], posts: [[-0.33, 0.085, 0.03], [-1.16, 0.05, 0.05]] }, extra: "bootlip fin badge", engine: "v6t", boost: 0.25, gears: [3.5, 1.94, 1.29, 0.97, 0.78, 0.65], kg: 1850, kmh: 250, t100: 6.6, grip: 1.1, steer: 0.92, roll: 0.95 },
  { name: "Vessla", year: 2012, num: 60, awd: true, seat: 0x2b2c2f, seam: 0xb9b1a2, desc: { nl: "Rode sportsedan, laag en gestrekt als een wezel. Geen vierdeurs van deze stad was ooit sneller.", en: "Red sports saloon, low and stretched like a weasel. No four-door from this town was ever faster.", sv: "Röd sportsedan, låg och sträckt som en vessla. Ingen fyrdörrars från stan har varit snabbare." }, story: { nl: "Rode sportieve sedan, laag en gestrekt als een wezel, met brede schouders en een daklijn als van een coupé. Een 3,0-liter zescilinder lijnmotor met turbo, ruim 300 pk, een zesbak en vierwielaandrijving. Geen vierdeurs van deze stad was ooit sneller.", en: "A red sports saloon, low and stretched like a weasel, with broad shoulders and a coupé's roofline. A 3.0-litre straight-six turbo, just over 300 hp, a six-speed box and four-wheel drive. No four-door from this town was ever faster.", sv: "En röd sportig sedan, låg och sträckt som en vessla, med breda axlar och en taklinje som en kupé. En rak 3,0-liters sexa med turbo, drygt 300 hk, sex växlar och fyrhjulsdrift. Ingen fyrdörrars från den här staden har varit snabbare." }, col: 0xa5141c, roof: 0xa5141c, stripe: null, hub: 0x2a2b2e, spokes: 0xc9cdd1, len: 4.63, wid: 1.86, shape: { body: [[2.2, 0.3], [2.28, 0.5], [2.28, 0.74], [2.12, 0.87], [1.4, 0.975], [0.88, 1.02], [-1.3, 1.085], [-1.8, 1.095], [-2.16, 1.07], [-2.28, 0.95], [-2.3, 0.55], [-2.22, 0.3]], cab: [[0.88, 1.01], [0.2, 1.37], [-0.18, 1.435], [-0.8, 1.43], [-1.4, 1.3], [-1.92, 1.085]], wf: 1.4, wr: -1.36, r: 0.395, cabin: 1, round: 1, ly: 0.74, line: 1, rim: "pair", lamps: "slant", grille: "broad", doors: 4, bp: 1, bumper: "none", tail: "climb", win: [[0.64, 1.07], [0.2, 1.295], [-0.18, 1.365], [-0.8, 1.36], [-1.2, 1.275], [-1.42, 1.195], [-1.46, 1.15], [-1.32, 1.1]], posts: [[-0.33, 0.085, 0.03], [-1.08, 0.05, 0.05]] }, extra: "bootlip twin fin", engine: "i6t", gears: [4.15, 2.37, 1.56, 1.16, 0.86, 0.69], kg: 1720, kmh: 250, t100: 6.1, grip: 1.1, steer: 0.97, roll: 0.8 },
  { name: "Utter", year: 2011, num: 59, seat: 0x3a3632, seam: 0x8c8378, desc: { nl: "De stationwagen die nooit in de showroom kwam. Lang en glad als een otter, en zeldzaam.", en: "The estate that never reached the showroom. Long and sleek as an otter, and very rare.", sv: "Kombin som aldrig nådde bilhallen. Lång och slank som en utter, och sällsynt." }, story: { nl: "De stationwagen die nooit meer in de showroom kwam: er zijn er maar een paar tientallen gebouwd voor de fabriek dichtging. Lang en glad als een otter, met een dak dat zacht naar achteren afloopt en een eigen ruit achter de achterdeuren. Een 2,0-liter viercilinder turbo die ook op bio-ethanol loopt, met 220 pk en een zesbak.", en: "The estate that never reached the showroom: only a few dozen were built before the factory closed. Long and sleek as an otter, with a roof that falls gently to the rear and a window of its own behind the rear doors. A 2.0-litre four-cylinder turbo that also runs on bioethanol, with 220 hp and a six-speed box.", sv: "Kombin som aldrig nådde bilhallen: bara några dussin hann byggas innan fabriken stängde. Lång och slank som en utter, med ett tak som sluttar mjukt bakåt och en egen ruta bakom bakdörrarna. En fyrcylindrig 2,0-liters turbo som även går på bioetanol, med 220 hk och sex växlar." }, col: 0x5d5852, roof: 0x5d5852, stripe: null, hub: 0x2a2b2e, spokes: 0xd3d7da, len: 5.01, wid: 1.87, shape: { body: [[2.299, 0.3], [2.352, 0.5], [2.343, 0.75], [2.209, 0.88], [1.497, 0.99], [0.98, 1.03], [-1.398, 1.07], [-2.011, 1.075], [-2.284, 1.05], [-2.397, 0.93], [-2.416, 0.55], [-2.341, 0.3]], cab: [[0.98, 1.02], [0.26, 1.395], [-0.15, 1.465], [-1, 1.475], [-1.728, 1.42], [-1.945, 1.34], [-2.265, 1.06]], wf: 1.47, wr: -1.37, r: 0.4, trunk: -2.228, cabin: 1, round: 1, ly: 0.74, visor: 1, line: 1, rim: "turbine", lamps: "sweep", grille: "shield", doors: 4, bp: 1, bumper: "none", tail: "bar", hatch: 1, win: [[0.72, 1.075], [0.25, 1.32], [-0.15, 1.395], [-0.9, 1.395], [-1.14, 1.33], [-1.36, 1.2], [-1.379, 1.125], [-1.28, 1.1]], tint: 2, quarter: [[-1.36, 1.38], [-1.5, 1.38], [-1.76, 1.355], [-2.02, 1.2], [-2.03, 1.16], [-1.95, 1.14], [-1.62, 1.135]], posts: [[-0.33, 0.085, 0.03]] }, extra: "hatchlip fin badge", engine: "i4t", boost: 0.2, gears: [3.77, 2.04, 1.32, 0.95, 0.76, 0.62], kg: 1740, kmh: 235, t100: 8.3, grip: 1.08, steer: 0.92, roll: 0.95 },
  { name: "Falk", year: 2012, num: 12, mirror: 0x101113, desc: { nl: "Felblauwe driedeurs in rally-uitvoering met een grote dakspoiler. Een van de snelste van allemaal.", en: "Bright blue three-door in rally trim with a big roof spoiler. One of the fastest of them all.", sv: "Klarblå tredörrars i rallyutförande med stor takspoiler. En av de snabbaste av alla." }, story: { nl: "Moderne driedeurs met een glazen achterklep, in felblauw en in rally-uitvoering: extra lampen, een grote dakspoiler die ver over de achterklep steekt en een 2,5-liter vijfcilinder turbo, door het fabrieksraceteam opgevoerd tot 250 pk en 370 Nm, met een zesbak. Een strak onderstel dat heerlijk in de bocht ligt: een van de snelste van allemaal.", en: "Modern three-door with a glass tailgate, in bright blue and rally trim: extra lamps, a big roof spoiler reaching far over the tailgate and a 2.5-litre five-cylinder turbo, tuned by the works racing team to 250 hp and 370 Nm, with a six-speed box. A taut chassis that sits beautifully in a bend: one of the fastest of them all.", sv: "Modern tredörrars med glasbaklucka, i klarblått och rallyutförande: extraljus, en stor takspoiler långt ut över bakluckan och en femcylindrig 2,5-liters turbo, trimmad av fabrikens racingteam till 250 hk och 370 Nm, med sexväxlad låda. Ett stramt chassi som ligger härligt i kurvorna: en av de snabbaste av alla." }, col: 0x1c9bd8, roof: 0x1c9bd8, stripe: null, hub: 0x26282c, spokes: 0x3a3d42, len: 4.28, wid: 1.78, shape: { body: [[2.08, 0.3], [2.13, 0.5], [2.13, 0.7], [2.03, 0.79], [1.33, 0.9], [0.75, 1.0], [-1.2, 1.1], [-1.6, 1.05], [-1.9, 0.85], [-2.08, 0.74], [-2.14, 0.5], [-2.06, 0.3]], cab: [[0.75, 1.01], [0.2, 1.36], [-0.1, 1.44], [-1.15, 1.45], [-1.38, 1.41], [-2.02, 0.86]], wf: 1.33, wr: -1.3, r: 0.385, trunk: -1.96, cabin: 1, round: 1, ly: 0.76, rim: "pair", lamps: "c30", grille: "c30", bumper: "none", tail: "c30", bp: 1, win: [[0.52, 1.06], [0.22, 1.27], [-0.12, 1.375], [-0.75, 1.375], [-1.15, 1.335], [-1.38, 1.25], [-1.51, 1.15], [-1.55, 1.105], [-1.42, 1.075]], posts: [[-0.52, 0.075, 0.03]] }, extra: "lights roofwing flaps twin fin", engine: "i5t", boost: 0.8, gears: [3.38, 2.13, 1.45, 1.08, 0.86, 0.69], kg: 1460, kmh: 240, t100: 6.2, grip: 1.12, steer: 1.06, roll: 0.55 },
  { name: "Rödhake", year: 2012, num: 64, seat: 0xc9c6be, seam: 0xd9632b, desc: { nl: "Koperrode turbocabrio met licht leer en oranje stiksels. Vlot en gemaakt voor de zomer.", en: "Copper-red turbo convertible, pale leather, orange stitching. Quick and made for summer.", sv: "Kopparröd turbocabriolet med ljust läder och orange sömmar. Kvick och gjord för sommaren." }, story: { nl: "Koperrode cabrio met een licht lederen interieur en oranje stiksels, een brede grille in drie delen en donkere achterlichten. Een 2,0-liter viercilinder turbo die ook op bio-ethanol loopt, met 220 pk en een handgeschakelde zesbak. Vlot, comfortabel en gemaakt voor de zomer.", en: "Copper-red convertible with a pale leather cabin and orange stitching, a wide grille in three parts and smoked tail lights. A 2.0-litre four-cylinder turbo that also runs on bioethanol, with 220 hp and a six-speed manual box. Quick, comfortable and made for summer.", sv: "Kopparröd cabriolet med ljus läderinredning och orange sömmar, en bred grill i tre delar och rökfärgade bakljus. En fyrcylindrig 2,0-liters turbo som också går på bioetanol, med 220 hk och sexväxlad manuell låda. Kvick, bekväm och gjord för sommaren." }, col: 0xa43a13, roof: 0xa43a13, stripe: null, hub: 0x8d9197, spokes: 0xd6d9dc, len: 4.65, wid: 1.76, shape: { body: [[2.1, 0.27], [2.2, 0.38], [2.23, 0.52], [2.21, 0.66], [2.06, 0.77], [1.5, 0.86], [1.02, 0.9], [0.5, 0.91], [-0.4, 0.925], [-1.2, 0.965], [-1.75, 0.985], [-2.05, 0.965], [-2.18, 0.86], [-2.22, 0.55], [-2.2, 0.4], [-2.1, 0.28]], cab: [[1.05, 0.985], [0.28, 1.375], [0.06, 1.39], [-0.9, 1.37], [-1.4, 1.22], [-1.75, 1.0]], wf: 1.39, wr: -1.285, r: 0.37, round: 1, ly: 0.74, kit: "newer", low: 0.055, lamps: "trio", grille: "trio", tail: "kit", rim: "mesh", bp: 1, bumper: "none", open: 1 }, extra: "badge", engine: "i4t", boost: 0.2, gears: [3.77, 2.04, 1.32, 0.95, 0.76, 0.62], kg: 1620, kmh: 235, t100: 8.0, grip: 1.05, steer: 0.97, roll: 0.95 },
  { name: "Hare", year: 1976, num: 43, cvt: 1, slide: 0.15, seat: 0x2b2d31, seam: 0x3a3d43, flap: 0x1c1d20, desc: { nl: "Nederlandse rallycrosser met een riem in plaats van versnellingen: achteruit even hard als vooruit.", en: "Dutch rallycrosser with a belt instead of gears: as fast backwards as forwards.", sv: "Nederländsk rallycrossbil med rem i stället för växlar: lika fort bakåt som framåt." }, story: { nl: "Hoekige driedeurs uit Nederland, als rallycrosser: zwart met een wit dak, gele lampen en dikke rubberen bumpers. Hij heeft geen versnellingen maar een riem, dus hij rijdt achteruit even hard als vooruit.", en: "Angular three-door built in the Netherlands, dressed for rallycross: black with a white roof, yellow lamps and fat rubber bumpers. It has a belt instead of gears, so it goes as fast backwards as forwards.", sv: "Kantig tredörrars från Nederländerna, klädd för rallycross: svart med vitt tak, gula lampor och tjocka gummistötfångare. Den har en rem i stället för växlar, så den går lika fort bakåt som framåt." }, col: 0x17181b, roof: 0xf1f0ea, stripe: 0xf2c318, hub: 0xc79a35, len: 4.3, wid: 1.7, shape: { body: [[1.98, 0.22], [2.03, 0.32], [2.05, 0.6], [2.035, 0.745], [1.97, 0.785], [0.86, 0.915], [0, 0.94], [-1.6, 0.975], [-1.98, 0.955], [-2.04, 0.92], [-2.07, 0.5], [-2.05, 0.32], [-1.98, 0.22]], cab: [[0.86, 0.93], [0.28, 1.31], [0.06, 1.375], [-0.78, 1.385], [-0.95, 1.345], [-1.92, 0.975]], wf: 1.25, wr: -1.15, r: 0.35, ly: 0.67, kit: "small", old: 1, lamps: "kit", grille: "kit", tail: "kit", rim: "mesh", bumper: "none", bp: 1, wins: [[[0.62, 1.0], [0.18, 1.29], [-0.16, 1.32], [-0.16, 1.0]], [[-0.28, 1.0], [-0.28, 1.325], [-0.72, 1.33], [-1.12, 1.08], [-1.1, 1.0]]] }, extra: "flaps", engine: "i4t", boost: 0.7, gears: [1.0], kg: 980, kmh: 175, t100: 8.2, grip: 1.0, steer: 1.12, roll: 1.1 },
  { name: "Kungsfiskare", year: 2021, num: 28, trim: 0xf2761b, flap: 0x17181b, desc: { nl: "Superauto met de motor achter de stoelen, de snelste van allemaal. Op grind wil hij alle kanten op.", en: "Supercar with its engine in the middle, the fastest of them all. On gravel it goes everywhere.", sv: "Superbil med motorn i mitten, den snabbaste av alla. På grus vill den åt alla håll." }, story: { nl: "Superauto zo blauw als een ijsvogel, laag en breed, met de motor achter de stoelen: een 5,0-liter V8 met twee turbo's en ruim 800 pk op de achterwielen. Met 320 km/h de snelste van allemaal, maar op grind en sneeuw wil hij alle kanten op. Doseer dat gas.", en: "Supercar as blue as a kingfisher, low and wide, with its engine behind the seats: a 5.0-litre V8 with two turbos and over 800 hp on the rear wheels. At 320 km/h the fastest of them all, but on gravel and snow it wants to go everywhere at once. Easy on the throttle.", sv: "Superbil, blå som en kungsfiskare, låg och bred, med motorn bakom stolarna: en 5,0-liters V8 med två turbo och över 800 hk på bakhjulen. Med 320 km/h den snabbaste av alla, men på grus och snö vill den åt alla håll. Lätt på gasen." }, col: 0x035069, roof: 0x101114, stripe: null, hub: 0x232428, spokes: 0x5d6167, len: 4.3, wid: 1.95, shape: { body: [[2.0, 0.2], [2.06, 0.3], [2.05, 0.42], [1.95, 0.51], [1.7, 0.6], [1.35, 0.69], [1.05, 0.76], [0.7, 0.79], [-0.4, 0.8], [-1.0, 0.84], [-1.6, 0.84], [-1.92, 0.81], [-2.04, 0.74], [-2.06, 0.5], [-2.02, 0.34], [-1.94, 0.22]], cab: [[1.05, 0.83], [0.5, 1.08], [0.18, 1.18], [-0.2, 1.195], [-0.65, 1.12], [-1.5, 0.88]], wf: 1.34, wr: -1.3, r: 0.35, trunk: -0.5, round: 1, ly: 0.6, wings: 1, door: [0.82, -0.27], kit: "mid", lamps: "kit", grille: "kit", tail: "kit", rim: "pair", bumper: "none", bp: 1, win: [[0.72, 0.9], [0.42, 1.045], [0.14, 1.125], [-0.2, 1.13], [-0.42, 1.05], [-0.5, 0.92]], posts: [] }, extra: "tailwing", engine: "v8t", boost: 1, gears: [2.9, 1.9, 1.4, 1.1, 0.9, 0.75], kg: 1250, kmh: 320, t100: 4.2, grip: 0.9, steer: 0.92, roll: 0.4 }
];

// How many cars the game itself has: your own (js/own.js, `own: true`) stand behind them, and in a room, as an opponent or
// parked beside the road there are only the game's. isLevel(k): is k a track of the game itself, which everyone has?
const STOCK_CARS = CARS.length;
const isLevel = (k) => Object.prototype.hasOwnProperty.call(LEVELS, k) && !LEVELS[k].own;
const LAPS = 3;
const STAGE_RUNOUT = 120; // a point-to-point stage: metres of road after its finish line, to stop in
const W = 10; // road width in metres: a wide Swedish country road (real ones are 6-8 m), room for two cars side by side
// samples along the track: 1200 on a lap (a sample every 2 to 3 m), more on a level with `samples` so a long stage
// keeps the same spacing; buildWorld() sets M for the level it builds, so read it only once a level is built
const M_LAP = 1200;
let M = M_LAP;
function samplesOf(L) { return (L && L.samples) || M_LAP; }
const CTRL = 48; // the track's control points (every 7.5°), so a track(a) with quick waves gets its bends
// @license-end
