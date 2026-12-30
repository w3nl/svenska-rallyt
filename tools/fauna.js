// `npm run animals`: docs/animals.md, every animal in the game with a picture of it and the levels it lives on, and the
// pictures in docs/animals/<animal>.webp, taken in the game itself (Chromium through Playwright, like the tests): each
// animal stands on the road of a level where it lives, in that level's own light. `npm run animals -- page` writes only the
// page, from the game's data (LEVELS in js/data.js); `npm run animals -- fox seal …` takes only those pictures.
// `npm run check` fails while the page is older than the data. Take the pictures again after a change to an animal's
// shape or to the graphics, look at them and commit them. PW_CHROMIUM=/path/to/chrome as for the tests.
const path = require("path"), fs = require("fs"), vm = require("vm"), { spawn } = require("child_process");
const ROOT = path.join(__dirname, ".."), OUT = path.join(ROOT, "docs", "animals.md"), PICS = path.join(ROOT, "docs", "animals"), PORT = 4198;

// Every animal: its name in English, Swedish and Dutch, where it lives (has(L): on level L), what it does in the game, and
// for its picture which ones stand there (shot) and on what kind of level (pick: a filter of the levels it lives on).
const ANIMALS = [
  { id: "moose", en: "Moose", sv: "älg", nl: "eland", group: "wild", has: (L) => L.elk !== false, shot: "moose",
    text: "The king of the forest. Moose graze beside the road and run from a car that comes near; one, at the yellow warning sign, waits in the forest, walks out onto the road, stands there a moment and goes on to the other side. A car shoves one aside (some 450 kg) and it staggers, then walks back." },
  { id: "reindeer", en: "Reindeer", sv: "ren", nl: "rendier", group: "wild", has: (L) => !!L.reindeer, shot: "reindeer",
    text: "In the north the crossing animals are a little herd of reindeer. They are shyer and quicker than a moose. In Arjeplog they also stand in the fence of a Sami camp." },
  ...[
    ["fox", "Red fox", "rödräv", "vos", "Alone, now and then grazing for mice beside the road, and gone at a gallop when a car comes."],
    ["arcticfox", "Arctic fox", "fjällräv", "poolvos", "White, small and rare: only in the fells where it really breeds."],
    ["wolf", "Wolf", "varg", "wolf", "A pack of three or four, in the forests of Värmland."],
    ["lynx", "Lynx", "lodjur", "lynx", "Long legs, a stump of a tail and black ear tufts; greyer in winter. Sometimes with a young one."],
    ["bear", "Brown bear", "brunbjörn", "bruine beer", "A mother with a cub, only in summer and autumn: in winter they sleep."],
    ["boar", "Wild boar", "vildsvin", "wild zwijn", "A sow with her young behind her, from Skåne up to the Dalälven."],
    ["roe", "Roe deer", "rådjur", "ree", "Two or three together; brown in summer, grey in autumn and winter."],
    ["red", "Red deer", "kronhjort", "edelhert", "A small herd in which one in three is a stag with tall antlers."],
    ["fallow", "Fallow deer", "dovhjort", "damhert", "Spotted in summer; one in three is a buck with broad antlers."],
    ["hare", "Mountain hare", "skogshare", "sneeuwhaas", "Brown in summer, white in winter. It hops."],
    ["brownhare", "Brown hare", "fälthare", "haas", "The hare of the south, which stays brown in winter."],
    ["rabbit", "Rabbit", "vildkanin", "konijn", "Short ears, in groups: on Gotland and Fårö."],
    ["crane", "Crane", "trana", "kraanvogel", "Two to four on their long legs in the fields, with a red crown."]
  ].map(([id, en, sv, nl, text]) => ({ id, en, sv, nl, group: "wild", text, has: (L) => !!(L.wild && L.wild[id]), shot: id })),
  { id: "hare-winter", of: "hare", pick: (L) => L.season === "vinter", shot: "hare" }, // (a second picture of the hare, in its winter coat)
  { id: "swan", en: "Mute swan", sv: "knölsvan", nl: "knobbelzwaan", group: "water", has: (L) => L.swans > 0 && !L.whooper, shot: "swan", pick: (L) => L.season === "sommar",
    text: "A pair with their grey young (in summer), swimming slow rounds on open water that you see from the road." },
  { id: "whooper", en: "Whooper swan", sv: "sångsvan", nl: "wilde zwaan", group: "water", has: (L) => L.swans > 0 && !!L.whooper, shot: "whooper", pick: (L) => L.season === "sommar",
    text: "The swan of the northern lakes, with a yellow and black beak." },
  { id: "duck", en: "Mallard", sv: "gräsand", nl: "wilde eend", group: "water", has: (L) => L.swans > 1, shot: "duck", pick: (L) => L.season === "sommar",
    text: "A duck and her drake, taking turns on the water with the swans, where there is room for more than one family." },
  { id: "seal", en: "Seal", sv: "säl", nl: "zeehond", group: "water", has: (L) => L.seals > 0, shot: "seal",
    text: "Grey seals in the Baltic and harbour seals in the west, lying on a low rock off the coast and lifting their heads now and then; in Haparanda on the ice beside the icebreaker's channel." },
  { id: "gull", en: "Gull", sv: "fiskmås", nl: "meeuw", group: "water", has: (L) => !!(L.sea || L.harbour), shot: "gull", pick: (L) => (L.time || "dag") !== "nacht",
    text: "Circling over the sea and the harbours by day, and behind a tractor that ploughs a field." },
  { id: "stork", en: "White stork", sv: "vit stork", nl: "ooievaar", group: "farm", has: (L) => !!(L.country && L.country.farms && L.country.farms.length), shot: "stork",
    text: "A pair on their nest on the roof of the first farm of Österlen, as they nest in Skåne again." },
  { id: "cow", en: "Cow", sv: "ko", nl: "koe", group: "farm", has: (L) => pens(L, "cow"), shot: "cow",
    text: "In a field behind a fence, with a calf, a trough, a bale of hay and the farmer by the fence. They run from a car that comes near, but stay in their field." },
  { id: "horse", en: "Horse", sv: "häst", nl: "paard", group: "farm", has: (L) => pens(L, "horse"), shot: "horse", text: "Three colours, with a foal, in a field of their own." },
  { id: "goat", en: "Goat", sv: "get", nl: "geit", group: "farm", has: (L) => pens(L, "goat"), shot: "goat", text: "White, brown or grey, with horns that bend back and a beard." },
  { id: "sheep", en: "Sheep", sv: "får", nl: "schaap", group: "farm", has: (L) => pens(L, "sheep") || !!L.sheep, shot: "sheep",
    text: "Balls of wool on four thin legs, now and then a black one or a lamb. On Öland and Fårö they graze freely beside the road and run off when a car comes; on Gotland they are in a field." },
  { id: "dog", en: "Dog", sv: "hund", nl: "hond", group: "home", has: () => true, shot: "dog", every: "beside the spectators and the farmers",
    text: "Beside every ninth spectator and every farmer who has room for one, always on the same side of the fence. It wags its tail and looks at a car that comes by." },
  { id: "cat", en: "Cat", sv: "katt", nl: "kat", group: "home", has: () => true, shot: "cat", every: "on the verandas and with the two neighbours",
    text: "On the verandas of the cottages beside the road, and between the two neighbours who argue over the fence: it has heard it all before." }
];
const pens = (L, kind) => (L.pasture || []).some((p) => p[2] === kind);
const GROUPS = [["wild", "In the wild"], ["water", "On the water and by the sea"], ["farm", "On the farms"], ["home", "At home"]];

function game() {
  const g = {};
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, "js/data.js"), "utf8") + "\n;Object.assign(g, { LEVELS });", { g, Math });
  return g.LEVELS;
}
// the level an animal's picture is taken on: where it lives (and pick allows), by day in summer if there is one
function shotLevel(a, LEVELS) {
  const of = a.of ? ANIMALS.find((q) => q.id === a.of) : a, time = { dag: 0, schemer: 1, nacht: 2 }, season = { sommar: 0, host: 1, vinter: 2 };
  const keys = Object.keys(LEVELS).filter((k) => of.has(LEVELS[k]) && (!a.pick || a.pick(LEVELS[k])));
  keys.sort((p, q) => (time[LEVELS[p].time || "dag"] * 3 + season[LEVELS[p].season]) - (time[LEVELS[q].time || "dag"] * 3 + season[LEVELS[q].season]));
  if (!keys.length) throw new Error(`no level for the picture of ${a.id}`);
  return keys[0];
}

function animalsPage() {
  const LEVELS = game(), all = Object.keys(LEVELS), place = (k) => `[${LEVELS[k].name}](maps/${k}.webp)`;
  const pic = (id) => { if (!fs.existsSync(path.join(PICS, id + ".webp"))) throw new Error(`no picture docs/animals/${id}.webp: run npm run animals -- ${id}`); return `animals/${id}.webp`; };
  const where = (a) => all.filter((k) => a.has(LEVELS[k]));
  const line = (c) => `| ${c.join(" | ")} |`, list = ANIMALS.filter((a) => !a.of);
  const index = list.map((a) => line([`[${a.en}](#${a.id})`, `*${a.sv}*`, a.nl, a.every ? "every level" : String(where(a).length)]));
  const parts = GROUPS.map(([g, head]) => `## ${head}\n\n` + list.filter((a) => a.group === g).map((a) => {
    const lv = where(a), shot = shotLevel(a, LEVELS), night = (LEVELS[shot].time || "dag") === "nacht" ? " (photographed by day: there it is night)" : "";
    const more = ANIMALS.filter((q) => q.of === a.id).map((q) => { const k = shotLevel(q, LEVELS); return `\n\n![${a.en} in ${LEVELS[k].name}](${pic(q.id)})\n\n*In its winter coat, in ${LEVELS[k].name}.*`; }).join("");
    return `<a id="${a.id}"></a>\n### ${a.en} (*${a.sv}*, ${a.nl})\n\n![${a.en} in ${LEVELS[shot].name}](${pic(a.id)})\n\n*In ${LEVELS[shot].name}${night}.*${more}\n\n${a.text}\n\n` +
      (a.every ? `**Where:** on every level, ${a.every}.` : `**Where (${lv.length} of ${all.length} levels):** ${lv.map(place).join(", ")}.`);
  }).join("\n\n")).join("\n\n");
  return `# The animals

Every animal in the game, with a picture of it taken in the game itself and the levels it lives on, in the order of the
menu. A level name links to its map. A wild animal is only on a level where it really lives in that part of Sweden:
why, with the sources, is in [wildlife.md](wildlife.md). Farm animals stand in a field behind a fence; everything that
lives runs from a car that comes near, and no car can reach one in a field or behind a fence.

This page is made from the game's own data by \`npm run animals\` (\`tools/fauna.js\`), which also takes the pictures:
do not edit it by hand.

${[line(["Animal", "Swedish", "Dutch", "Levels"]), line(["---", "---", "---", "---:"]), ...index].join("\n")}

${parts}
`;
}
module.exports = { animalsPage, OUT };

// in the page: one picture, of the animals of `shot` on level `key` (built already), returned as a webp data URL
async function shoot([shot, size]) {
  const kept = obstacles.length, made = [], V = THREE.Vector3;
  // a straight, level stretch of road with nothing beside it: no bridge, tunnel, town, ice, crowd or house near
  const busy = new Set(["house", "straw", "parked", "train", "wall", "rail", "person"]), from = Math.round(M * 0.15), to = T.stage ? T.fin - 60 : Math.round(M * 0.9);
  let best = -1, bend = 1e9;
  for (const far of [32, 20, 12]) for (let i = from; i < to && !(best >= 0 && far < 32); i += 4) { // (closer only when there is no room)
    const a = S[(i - 16 + M) % M], b = S[(i + 16) % M], s = S[i];
    let off = false; for (let j = -50; j <= 50 && !off; j += 5) { const k = (i + j + M) % M; off = bridgeK[k] || tunnelK[k] || cityK[k] || iceK[k] || darkK[k] > 0.05; }
    if (off || Math.abs(a.y - b.y) > 1.5 || obstacles.some((o) => busy.has(o.kind) && (o.x - s.x) ** 2 + (o.z - s.z) ** 2 < far ** 2)) continue;
    if (life.people && life.people.list.some((p) => (p.x - s.x) ** 2 + (p.z - s.z) ** 2 < (far + 13) ** 2)) continue;
    const c = 1 - (a.tx * b.tx + a.tz * b.tz); if (c < bend) { bend = c; best = i; }
  }
  if (best < 0) throw new Error("no room on the road of " + T.key);
  // the film on this level, at that place, so that the land, the grass and the light are made for it
  openIntro(null, [{ lv: T.key, at: best / M, secs: 4, cap: "intro1", cam: "chase", cars: ["Älg"] }]); introReady(); await arrived(20000); await new Promise((r) => setTimeout(r, 200));
  for (let i = 0; i < 4; i++) { stepIntro(); render(1, 1 / 60); }
  INTRO.cars.forEach((c) => (c.mesh.group.visible = false));
  for (const a of life.animals) a.g.visible = false;
  for (const d of life.dogs || []) d.g.visible = false;
  for (const w of life.swim) if (w.m) w.m.visible = false;
  const s = S[best], road = Math.atan2(s.tx, s.tz), fov = 30, add = (g) => { scene.add(g); made.push(g); return g; };
  // the animals that stand in a row across the road: [make(), …], each returning a group standing at its origin
  const beast = (kind, d, n, k) => () => beastGroup(kind, d, n, n, k).g;
  const geoGroup = (parts) => () => { const g = new THREE.Group(); for (const [geo, m, y, z, rx] of parts) { const o = new THREE.Mesh(geo, m); o.position.set(0, y || 0, z || 0); o.rotation.x = rx || 0; o.castShadow = true; g.add(o); } return g; };
  const W0 = (k) => WILD[k], wild = (k, list) => list.map(([n, size]) => beast(k, W0(k), n, size));
  const ROW = {
    moose: [() => { const e = elk(0, 0, 0, 0); world.remove(e.g); return e.g; }],
    reindeer: [0, 1, 2].map((n) => () => { const e = reindeer(0, 0, 0, 0, n); world.remove(e.g); e.g.scale.setScalar(n === 2 ? 0.8 : 1); return e.g; }),
    fox: wild("fox", [[0, 1]]), arcticfox: wild("arcticfox", [[0, 1], [0, 0.95]]), wolf: wild("wolf", [[0, 1], [0, 0.95], [0, 1.05]]),
    lynx: wild("lynx", [[0, 1], [0, 0.6]]), bear: wild("bear", [[0, 1], [0, 0.5]]), boar: wild("boar", [[0, 1], [0, 0.42], [0, 0.42], [0, 0.42]]),
    roe: wild("roe", [[0, 1], [0, 0.95]]), red: wild("red", [[0, 1], [1, 0.95], [2, 0.9]]), fallow: wild("fallow", [[0, 1], [1, 0.95], [2, 0.92]]),
    hare: wild("hare", [[0, 1], [0, 0.95]]), brownhare: wild("brownhare", [[0, 1]]), rabbit: wild("rabbit", [[0, 1], [0, 0.95], [0, 0.9]]), crane: wild("crane", [[0, 1], [0, 0.95]]),
    cow: [0, 1, 2, 3].map((n) => beast("cow", FARM.cow, n % 3, n === 3 ? 0.6 : 1)), horse: [0, 1, 2, 3].map((n) => beast("horse", FARM.horse, n % 3, n === 3 ? 0.6 : 1)),
    goat: [0, 1, 2].map((n) => beast("goat", FARM.goat, n, 1)),
    sheep: [0, 1, 3, 4].map((n) => () => { const e = sheep(0, 0, 0, n); world.remove(e.g); return e.g; }),
    dog: DOGS.map((d, n) => beast("dog" + n, d, 0, 1)),
    cat: CATS.map((_, k) => { const c = catShape(k), m = mat(0xffffff, { vertexColors: true }); return geoGroup([[c.body, m], [c.head, m, 0.32, 0.05], [c.tail, m, 0.06, -0.15, 1.35]]); })
  };
  const swim = () => (swimGeo = swimGeo || swimShapes()), bird = (geo, k) => () => { const m = new THREE.Mesh(geo, mat(0xffffff, { vertexColors: true })); m.scale.setScalar(k); m.castShadow = true; const g = new THREE.Group(); g.add(m); return g; };
  const WATER = {
    swan: () => [bird(swim().swan, 1.2), bird(swim().swan, 1.2), bird(swim().cygnet, 0.72), bird(swim().cygnet, 0.72), bird(swim().cygnet, 0.72)],
    whooper: () => [bird(swim().whooper, 1.2), bird(swim().whooper, 1.2)], duck: () => [bird(swim().duck, 0.62), bird(swim().drake, 0.62)]
  };
  let look, eye;
  const near = (x, z) => { let b = 1e18, q = S[0]; for (const p of S) { const d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < b) { b = d; q = p; } } return q; };
  // the camera dist metres from (x, y, z) towards the road, h over it
  const fromRoad = (x, y, z, dist, h) => { const q = near(x, z), l = Math.hypot(q.x - x, q.z - z) || 1; eye = new V(x + (q.x - x) / l * dist, y + h, z + (q.z - z) / l * dist); look = new V(x, y + h * 0.35, z); };
  // a row of animals across the way the camera looks (tx, tz), round (bx, bz), standing at floor(x, z)
  const row = (gs, bx, bz, tx, tz, floor, air) => {
    const lens = gs.map((g) => { g.rotation.y = 0; g.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(g); return Math.max(b.max.z - b.min.z, b.max.x - b.min.x, 0.4); });
    const ahead = Math.atan2(tx, tz), nx = tz, nz = -tx; // across
    let at = 0; const offs = gs.map((_, i) => { const o = at; at += i < gs.length - 1 ? (lens[i] + lens[i + 1]) * (air ? 0.3 : 0.42) + 0.15 : 0; return o; });
    gs.forEach((g, i) => {
      const o = offs[i] - at / 2, back = (i % 2 ? 0.25 : -0.2) * lens[i], x = bx + nx * o + tx * back, z = bz + nz * o + tz * back;
      g.position.set(x, floor(x, z) + (air ? 2.6 + (i % 2) * 0.7 : 0), z); g.rotation.y = ahead + Math.PI / 2 + 0.75 + (i % 3 - 1) * 0.25; add(g);
    });
    const box = new THREE.Box3(); gs.forEach((g) => { g.updateMatrixWorld(true); box.expandByObject(g); });
    const c = box.getCenter(new V()), d = box.getSize(new V()), wide = Math.max(Math.hypot(d.x, d.z) * 0.85, d.y * 1.6), dist = wide / 2 / Math.tan(fov / 2 * Math.PI / 180) * (air ? 0.85 : 1.2);
    const ground = floor(bx, bz), h = air ? 1.6 : Math.max(0.45, d.y * 0.75 + dist * 0.06);
    eye = new V(c.x - tx * dist, ground + h, c.z - tz * dist); look = new V(c.x, air ? c.y : Math.max(ground + d.y * 0.45, ground + h * 0.7 - dist * 0.04), c.z);
  };
  if (ROW[shot] || shot === "gull") {
    const makers = shot === "gull" ? [0, 1, 2].map(() => () => { const G = gullShapes(), m = mat(0xffffff, { vertexColors: true, side: THREE.DoubleSide }), g = new THREE.Group(); g.add(new THREE.Mesh(G.body, m), new THREE.Mesh(G.l, m), new THREE.Mesh(G.r, m)); g.children.forEach((o) => (o.castShadow = true)); g.scale.setScalar(1.6); return g; }) : ROW[shot];
    row(makers.map((f) => f()), s.x, s.z, s.tx, s.tz, (x, z) => heightAt(x, z, best) + 0.02, shot === "gull");
  } else if (WATER[shot]) { // on open water by the road, where the game's own swans swim, seen from the road's side
    const spot = life.swim.filter((w) => w.m).sort((p, q) => roadDist(p.x, p.z) - roadDist(q.x, q.z))[0]; if (!spot) throw new Error("no swans on " + T.key);
    const q = near(spot.x, spot.z), l = Math.hypot(spot.x - q.x, spot.z - q.z) || 1;
    row(WATER[shot]().map((f) => f()), spot.x, spot.z, (spot.x - q.x) / l, (spot.z - q.z) / l, () => spot.y);
  } else if (shot === "seal") { // the game's own rock with seals
    let rock = null; scene.traverse((o) => { if (!rock && o.name === "sealRock") rock = o; }); if (!rock) throw new Error("no seals on " + T.key);
    fromRoad(rock.position.x, rock.position.y + 0.6, rock.position.z, 8.5, 1.4);
  } else if (shot === "stork") { // the nest on the farm's roof
    let nest = null; scene.traverse((o) => { if (!nest && o.name === "storks") nest = o; }); if (!nest) throw new Error("no storks on " + T.key);
    fromRoad(nest.position.x, nest.position.y + 8.6, nest.position.z, 7, 1.2);
  }
  camera.position.copy(eye); camera.fov = fov; camera.updateProjectionMatrix(); camera.lookAt(look); camera.updateMatrixWorld(true);
  sun.position.add(look.clone().sub(sun.target.position)); sun.target.position.copy(look); sun.target.updateMatrixWorld(); sun.updateMatrixWorld();
  if (typeof stepTreePics === "function") stepTreePics();
  renderer.setPixelRatio(size); stepSight(); renderer.render(scene, camera); renderer.render(scene, camera);
  const cv = document.createElement("canvas"), x = cv.getContext("2d"); cv.width = innerWidth; cv.height = innerHeight; x.imageSmoothingQuality = "high"; x.drawImage(renderer.domElement, 0, 0, cv.width, cv.height);
  renderer.setPixelRatio(1);
  for (const g of made) scene.remove(g); obstacles.length = kept; endIntro();
  return cv.toDataURL("image/webp", 0.82);
}

if (require.main === module) (async () => {
  const args = process.argv.slice(2);
  if (args[0] !== "page") {
    const { chromium } = require("@playwright/test"), LEVELS = game(), want = args.length ? args : ANIMALS.map((a) => a.id);
    // per level the pictures taken there, so that each level is built once
    const jobs = {}; for (const id of want) { const a = ANIMALS.find((q) => q.id === id); if (!a) throw new Error("no animal " + id); const k = shotLevel(a, LEVELS); (jobs[k] = jobs[k] || []).push(a); }
    const server = spawn(process.execPath, [path.join(__dirname, "serve.js"), String(PORT)], { stdio: "ignore" });
    try {
      const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"], ...(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {}) });
      const page = await browser.newPage({ viewport: { width: 960, height: 600 }, serviceWorkers: "block" });
      page.on("pageerror", (e) => console.error("page:", e.message));
      for (let n = 0; ; n++) { try { await page.goto(`http://127.0.0.1:${PORT}/manifest.webmanifest`); break; } catch (e) { if (n > 50) throw e; await new Promise((r) => setTimeout(r, 100)); } }
      await page.evaluate(() => localStorage.setItem("rallyt-settings", JSON.stringify({ quality: "low", smooth: false, rivalCount: 0 })));
      await page.goto(`http://127.0.0.1:${PORT}/?lang=en`);
      await page.waitForFunction(() => mode === "menu" && figures && beasts, null, { timeout: 90000 });
      await page.evaluate(async () => { requestAnimationFrame = () => 0; SETTINGS.quality = "high"; applyQuality(true); PHOTOS.forEach(surface); await arrived(20000); });
      fs.mkdirSync(PICS, { recursive: true });
      for (const [key, list] of Object.entries(jobs)) {
        // a night level is photographed by day, so that you see the animal
        await page.evaluate((key) => { const L = LEVELS[key]; if (L.time === "nacht") L.time = "dag"; setLevel(key, true); }, key);
        for (const a of list) {
          const url = await page.evaluate(shoot, [a.shot, 2]), file = path.join(PICS, a.id + ".webp");
          fs.writeFileSync(file, Buffer.from(url.split(",")[1], "base64")); console.log(path.relative(ROOT, file), key);
        }
      }
      await browser.close();
    } finally { server.kill(); }
  }
  fs.writeFileSync(OUT, animalsPage()); console.log(path.relative(ROOT, OUT));
})().catch((e) => { console.error(e); process.exit(1); });
