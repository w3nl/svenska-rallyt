// @license magnet:?xt=urn:btih:1f739d935676111cfff4b4693e3816e664797050&dn=gpl-3.0.txt GPL-3.0
// Svenska Rallyt: the points you earn by racing, and the garage where you spend them on your cars: better tyres, a tuned
// engine, a spoiler, paint. Every car is free to drive; what you buy belongs to the car you bought it for. All of it
// stays on this device, in localStorage["rallyt-garage"]: { points, cars: { name: { id: level, off: [ids], paints: [..], paint } } }.
//
// A finished race gives points for the distance times your average speed (so faster is always more, and a long race
// is worth more than a short one), more for every opponent you beat and for driving on hard (DIFFICULTY in
// settings.js; not in a room), less POINTS_DAMAGE for every percent of damage the car has at the finish, and never less
// than 0.

const POINTS_SPEED = 1;    // points per km, per km/h of average speed: 9 km at 80 km/h is 720
const POINTS_DAMAGE = 5;   // penalty points per percent of damage
const POINTS_TOP = 300;    // km/h: an average above this is no driving

// What there is to buy. price: per step; fast: it changes how the car drives (not in a room, where everyone's car is
// as it comes, so the best driver wins and not the fullest wallet); look: you see it on the car, and can take it off;
// solo: only on your own, although you see it; place: only one part at a time goes there (a roof rack or a roof box; a part may take several places: camping, on the car or behind it); fits: not on every car; tune(c, n) changes the car's own copy of its entry in CARS
const hasExtra = (c, word) => c.extra.split(" ").includes(word);
const addExtra = (c, word) => { if (!hasExtra(c, word)) c.extra = (c.extra + " " + word).trim(); };
const UPGRADES = {
  engine: { price: [1000, 2500, 5000], fast: true, tune: (c, n) => { c.kmh *= 1 + 0.025 * n; c.t100 *= 1 - 0.06 * n; c.engineUp = n; } }, // and you hear the turbo more (engineOf())
  tyres: { price: [800, 2000, 4000], fast: true, tune: (c, n) => { c.grip *= 1 + 0.05 * n; } },
  brakes: { price: [600, 1500], fast: true, tune: (c, n) => { c.brake = 1 + 0.15 * n; } },
  springs: { price: [700, 1800], fast: true, tune: (c, n) => { c.roll = (c.roll || 1) * (1 - 0.2 * n); c.grip *= 1 + 0.02 * n; } }, // stiffer springs and dampers: it leans less and holds the road a little better
  studs: { price: [1500], fast: true, tune: (c, n, winter) => { if (winter) c.grip *= 1.15; } },
  armour: { price: [1000, 2500], fast: true, tune: (c, n) => { c.soft = (c.soft || 1) * (1 - 0.2 * n); } },
  spoiler: { price: [1200], look: true, place: "tail", fits: (c) => !/wing/.test(c.extra), tune: (c) => { addExtra(c, c.shape.open ? "bootwing" : "wing"); } },
  rims: { price: [500], look: true, tune: (c) => { c.hub = GOLD; if (c.spokes) c.spokes = GOLD; } },
  rack: { price: [400], look: true, place: "roof", fits: (c) => !c.shape.open && !hasExtra(c, "rack") && !["brick", "van"].includes(c.shape.kit), tune: (c) => addExtra(c, "rack") },
  roofbox: { price: [600], look: true, place: "roof", fits: (c) => UPGRADES.rack.fits(c), tune: (c) => addExtra(c, "roofbox") },
  tree: { price: [500], look: true, place: "roof", fits: (c) => c.shape.open || UPGRADES.rack.fits(c), tune: (c) => addExtra(c, "tree") },
  flaps: { price: [200], look: true, fits: (c) => !hasExtra(c, "flaps"), tune: (c) => addExtra(c, "flaps") },
  camper: { price: [4500], look: true, solo: true, place: "roof tail camp", fits: (c) => camperFits(c), tune: (c) => camperOn(c) }, // (caravan.js)
  caravan: { price: [7500], look: true, solo: true, place: "camp", tune: (c) => hitchUp(c) } // the last, because it goes by the engine as tuned (caravan.js)
};
const GOLD = 0xc79a35;
const WING_GRIP = 0.08; // a spoiler: this much more grip at some 160 km/h, less when slower
const PAINT_PRICE = 300;
const PAINTS = [null, 0xc8102e, 0xf2b705, 0x1f5fae, 0x7fb8d8, 0x2f7a43, 0xf07a1a, 0xf2f0ea, 0x17181b, 0x8d939b, 0x6d3fa0, 0xe58fb0]; // 0: its own colour

// ---------- what you have ----------
// What could not be saved (storage full or blocked): changes that are made again on whatever is stored, so another
// tab's points and parts are never wiped out by an old copy
let garageTodo = [];
// only real numbers: anything else, from the storage or another player, counts as nothing (+v on an odd object throws)
const wholeNum = (v, max) => (typeof v === "number" && v > 0 ? Math.min(max, Math.floor(v)) : 0);
const pts = (n) => n.toLocaleString({ nl: "nl-NL", en: "en-GB", sv: "sv-SE" }[LANG]);
const onCar = (p, id) => !!p[id] && !p.off.includes(id);
// `id` goes on the car: what sat in the same place comes off
function alone(p, id) {
  const at = (UPGRADES[id].place || "").split(" ").filter(Boolean);
  if (at.length) for (const x in UPGRADES) if (x !== id && (UPGRADES[x].place || "").split(" ").some((q) => at.includes(q)) && onCar(p, x)) p.off.push(x);
}
// one car's record, with only what exists and fits: from the storage, or from another player
function cleanParts(def, o) {
  const p = { off: [], paints: [], paint: 0 };
  if (!o || typeof o !== "object") return p;
  for (const id in UPGRADES) {
    const U = UPGRADES[id], n = Object.prototype.hasOwnProperty.call(o, id) ? wholeNum(o[id], U.price.length) : 0;
    if (n && (!U.fits || U.fits(def))) p[id] = n;
  }
  if (Array.isArray(o.off)) p.off = Object.keys(UPGRADES).filter((id) => UPGRADES[id].look && o.off.includes(id));
  for (const id in UPGRADES) if (onCar(p, id)) alone(p, id);
  if (Array.isArray(o.paints)) p.paints = PAINTS.map((_, i) => i).filter((i) => i && o.paints.includes(i));
  if (p.paints.includes(o.paint)) p.paint = o.paint;
  return p;
}
// Read afresh every time (another tab may have earned or spent), with what could not be saved yet on top
function garage() {
  let o = null; try { o = JSON.parse(store.get("garage", "null")); } catch (_) { /* broken: start again */ }
  const g = { points: wholeNum(o && o.points, 1e9), cars: {} };
  for (const c of CARS) if (o && o.cars && Object.prototype.hasOwnProperty.call(o.cars, c.name)) g.cars[c.name] = cleanParts(c, o.cars[c.name]);
  // the championship (cup.js), in the same record: a repair and its price are stored together. A tab with a release from
  // before it writes the record without it: then the copy beside it counts (saveGarage())
  let cup = o && o.cup;
  if (cup === undefined) try { cup = JSON.parse(store.get("cup", "null")); } catch (_) { cup = null; }
  g.cup = typeof cupClean === "function" ? cupClean(cup) : cup;
  g.medals = typeof medalsClean === "function" ? medalsClean(o && o.medals) : (o && o.medals) || {}; // (medals.js)
  for (const f of garageTodo) f(g);
  return g;
}
function changeGarage(f) {
  garageTodo.push(f); saveGarage();
}
// tried again now and then, and when the page is left: the points are kept as soon as the storage works, without another race
function saveGarage() {
  if (!garageTodo.length) return;
  // The old copy of the championship goes first: should the browser stop halfway, there is no copy rather than one that
  // no longer fits the points (a prize paid twice)
  const g = garage(), copy = store.get("cup", null); dropCupCopy();
  if (!store.set("garage", JSON.stringify(g))) { if (copy !== null) store.set("cup", copy); return; }
  garageTodo = [];
  store.set("cup", JSON.stringify(g.cup));
}
function dropCupCopy() { try { localStorage.removeItem("rallyt-cup"); } catch (_) { /* no storage */ } }
setInterval(saveGarage, 5000);
document.addEventListener("visibilitychange", () => { if (document.hidden) saveGarage(); });
function partsOf(def) { return garage().cars[def.name] || cleanParts(def, null); }

// A car as it leaves the garage: a copy of its entry in CARS with everything on it. `fast` false: only what you see.
function tunedCar(def, p, fast, winter) {
  const c = Object.assign({}, def);
  for (const id in UPGRADES) {
    const U = UPGRADES[id], n = p[id] || 0;
    if (n && (U.look ? !p.off.includes(id) : fast) && (fast || !U.solo)) U.tune(c, n, winter);
  }
  if (fast && p.spoiler && !p.off.includes("spoiler")) c.wing = WING_GRIP;
  if (p.paint) c.col = c.roof = PAINTS[p.paint];
  return c;
}
function myTunedCar() { return Object.assign(tunedCar(CARS[carI], towParts(partsOf(CARS[carI])), !netOn(), !!SEASONS[LEVELS[level].season].winter), { plate: (typeof duelPlate === "function" && duelPlate(duelTown, CARS[carI].name)) || myPlate() }); }
// what stands on your number plates: a text of your own (for every car, localStorage["rallyt-plate"]), else the car's own number
let ownPlate = null;
function myPlate() { if (ownPlate == null) ownPlate = plateText(store.get("plate", ""), PLATE_OWN); return ownPlate || regNo(CARS[carI].name); }
function setPlate(v) {
  const p = plateText(v, PLATE_OWN); if (p === ownPlate) return;
  ownPlate = p; store.set("plate", p); buildMyCar(); netSend("hello", myHello()); sfx("tick");
}
// what the others in a room see of it (hello's `up`)
function myLooks() {
  const p = partsOf(CARS[carI]), up = {};
  for (const id in UPGRADES) if (UPGRADES[id].look && !UPGRADES[id].solo && p[id] && !p.off.includes(id)) up[id] = 1;
  if (p.paint) { up.paint = p.paint; up.paints = [p.paint]; }
  return up;
}

// ---------- earning ----------
// the points for a race of `km` in `secs` seconds, finished with a car that is `health` (1 to 0, carHealth()) whole,
// ahead of `beaten` opponents, on the difficulty `diff`
function racePoints(km, secs, health, beaten = 0, diff = "normal") {
  const avg = Math.min(POINTS_TOP, secs > 0 ? km / (secs / 3600) : POINTS_TOP);
  const speed = Math.round(km * avg * POINTS_SPEED), dmg = Math.round((1 - health) * 100);
  const d = DIFFICULTY[diff], place = Math.round(speed * d.beat * beaten), extra = Math.round(speed * d.extra);
  return { km, avg, speed, beaten, place, diff, extra, dmg, penalty: dmg * POINTS_DAMAGE, got: Math.max(0, speed + place + extra - dmg * POINTS_DAMAGE) };
}
function earnPoints(p) { changeGarage((g) => { g.points += p.got; }); walletInfo(); }
// the result screen's lines about them
function pointsLines(p) {
  return `<p class="points"><b>${t("ptsWon", { n: pts(p.got) })}</b><small>${t("ptsSpeed", { n: pts(p.speed), km: num(p.km, 1), avg: Math.round(p.avg) })}</small>` +
    (p.place ? `<small>${t(p.beaten === 1 ? "ptsBeat1" : "ptsBeat", { n: pts(p.place), of: p.beaten })}</small>` : "") +
    (p.extra ? `<small>${t("ptsHard", { n: pts(p.extra), how: t("diff_" + p.diff).toLowerCase() })}</small>` : "") +
    `<small>${p.dmg ? t("ptsDamage", { n: pts(p.penalty), pct: p.dmg }) : t("ptsClean")}</small><small>${t("ptsTotal", { n: pts(garage().points) })}</small></p>`;
}

// ---------- buying ----------
// Change this car's record and show it; cost: what it takes from your points. False when there are not enough.
// change(p) returns false when it was done already (another tab bought the same meanwhile): then it costs nothing.
function workOn(cost, change, looks) {
  const def = CARS[carI];
  if (!(cost <= garage().points)) return false;
  changeGarage((g) => {
    const p = g.cars[def.name] = g.cars[def.name] || cleanParts(def, null);
    if (change(p) !== false) g.points = Math.max(0, g.points - cost);
  });
  if (looks) { buildMyCar(); netSend("hello", myHello()); } else carInfo();
  sfx(cost ? "lap" : "tick");
  return true;
}
function buyPart(id) {
  const U = UPGRADES[id], def = CARS[carI];
  if (!U || (U.fits && !U.fits(def))) return false;
  const to = (partsOf(def)[id] || 0) + 1;
  return workOn(U.price[to - 1], (p) => { if (p[id] >= to) return false; p[id] = to; p.off = p.off.filter((x) => x !== id); alone(p, id); }, U.look);
}
function togglePart(id) {
  const off = !partsOf(CARS[carI]).off.includes(id);
  return workOn(0, (p) => { p.off = p.off.filter((x) => x !== id); if (off) p.off.push(id); else alone(p, id); }, true);
}
function paintCar(i) {
  const have = !i || partsOf(CARS[carI]).paints.includes(i);
  return workOn(have ? 0 : PAINT_PRICE, (p) => { p.paint = i; if (!i || p.paints.includes(i)) return false; p.paints.push(i); }, true);
}

// ---------- the screen ----------
function walletInfo() { opt("garageBtn", (b) => { b.textContent = t("garageBtn", { n: pts(garage().points) }); }); if (typeof outroInfo === "function") outroInfo(); }
// One thing at a time: a tab for what makes the car faster, one for its looks and one for its paint
const GARAGE_TABS = ["fast", "look", "paint"];
let garageTab = "fast";
function buildGarage() {
  const def = CARS[carI], p = partsOf(def), have = garage().points;
  $("garageHead").innerHTML =
    `<div class="pick boxed"><button id="gPrev" aria-label="${esc(t("prevCar"))}">◀</button><div><em>${esc(t("pickCar"))}</em><b>${esc(def.name)}</b><small>${$("spec").textContent}</small></div><button id="gNext" aria-label="${esc(t("nextCar"))}">▶</button></div>` +
    `<p id="wallet">⭐ ${t("wallet", { n: pts(have) })}</p>` +
    `<div class="seg3" id="garageTabs" role="group" aria-label="${esc(t("garageTitle"))}">${GARAGE_TABS.map((g) => `<button data-tab="${g}" aria-pressed="${g === garageTab}"${g === garageTab ? ' class="on"' : ""}>${t("garage_" + g)}</button>`).join("")}</div>`;
  $("stats").hidden = garageTab !== "fast"; $("lampsBtn").hidden = garageTab !== "look";
  const row = (id) => {
    const U = UPGRADES[id], n = p[id] || 0, max = U.price.length, cost = U.price[n], on = !p.off.includes(id);
    const dots = max > 1 ? ` <i class="steps" aria-label="${n} / ${max}">${"●".repeat(n)}${"○".repeat(max - n)}</i>` : "";
    const btn = cost !== undefined ? `<button data-buy="${id}" ${cost > have ? "disabled" : ""} aria-label="${esc(t("up_" + id))}: ${pts(cost)}">${cost > have ? "🔒" : "🛒"} ${pts(cost)} ⭐</button>`
      : U.look ? `<button data-toggle="${id}" role="switch" aria-checked="${on}" class="toggle" aria-label="${esc(t("up_" + id))}">${t(on ? "on" : "off")}</button>` : `<span class="done">✓</span>`;
    return `<div class="part"><div><b>${t("up_" + id)}</b>${dots}<small>${t("up_" + id + "_d")}</small></div>${btn}</div>`;
  };
  const hex = (c) => "#" + c.toString(16).padStart(6, "0");
  $("garageBody").innerHTML = garageTab === "paint"
    ? `<p class="help">${t("paintHelp", { n: pts(PAINT_PRICE) })}</p><div id="paints">` + PAINTS.map((c, i) => {
      const own = !i || p.paints.includes(i);
      return `<button data-paint="${i}" style="--c:${hex(i ? c : def.col)}" aria-pressed="${p.paint === i}" ${!own && have < PAINT_PRICE ? "disabled" : ""} aria-label="${esc(t(i ? "paintN" : "paintOwn", { n: i }))}">${!own && have < PAINT_PRICE ? "🔒" : ""}</button>`;
    }).join("") + "</div>"
    : (garageTab === "fast" ? `<p class="help">${t("garageRoom")}</p>` : "") +
      (garageTab === "look" ? `<div class="part"><div><b>${t("plate")}</b><small>${t("plate_d", { n: PLATE_OWN })}</small></div><input id="plate" maxlength="${PLATE_OWN}" autocomplete="off" autocapitalize="characters" spellcheck="false" enterkeyhint="done" aria-label="${esc(t("plate"))}" placeholder="${regNo(def.name)}" value="${esc(ownPlate || "")}"></div>` : "") +
      Object.keys(UPGRADES).filter((id) => !!UPGRADES[id].fast === (garageTab === "fast") && (!UPGRADES[id].fits || UPGRADES[id].fits(def))).map(row).join("") +
      (garageTab === "fast" ? `<p class="help" id="carStory">${esc(tx(def.story || def.desc))}</p>` : ""); // the car's whole story: the menu has room for two lines
  const wire = (data, fn) => $("garagePanel").querySelectorAll(`[data-${data}]`).forEach((b) => (b.onclick = () => { fn(b.dataset[data]); refreshGarage(data, b.dataset[data]); }));
  wire("tab", (g) => { garageTab = g; }); wire("buy", buyPart); wire("toggle", togglePart); wire("paint", (i) => paintCar(+i));
  if (garageTab === "look") $("plate").onchange = (e) => { setPlate(e.target.value); e.target.value = ownPlate; };
  $("gPrev").onclick = () => { setCar(nextCar(-1)); revShow(); refreshGarage("", "gPrev"); };
  $("gNext").onclick = () => { setCar(nextCar(1)); revShow(); refreshGarage("", "gNext"); };
}
// draw it again and keep the focus on the same thing: after the last step a part's Buy may be a switch, or gone
function refreshGarage(data, v) {
  const top = $("garagePanel").scrollTop; buildGarage(); $("garagePanel").scrollTop = top;
  const same = data === "buy" || data === "toggle" ? ["buy", "toggle"] : [data];
  const el = data ? same.map((d) => document.querySelector(`#garagePanel [data-${d}="${v}"]:not(:disabled)`)).find(Boolean) : $(v);
  (el || $("garageBack")).focus({ preventScroll: true });
}
function openGarage() { garageTab = "fast"; mode = "garage"; showPanel("garagePanel"); buildGarage(); $("garagePanel").scrollTop = 0; $("garageBack").focus({ preventScroll: true }); }
function closeGarage() { mode = "menu"; showPanel("choose"); onNetChange(); $("garageBtn").focus({ preventScroll: true }); }
// bought or earned in another tab of the game
addEventListener("storage", (e) => {
  if (e.key !== "rallyt-garage" || (mode !== "menu" && mode !== "garage" && mode !== "cup")) return;
  buildMyCar(); if (mode === "garage") buildGarage(); if (mode === "cup") refreshCup();
});
// @license-end
