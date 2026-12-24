// @license magnet:?xt=urn:btih:1f739d935676111cfff4b4693e3816e664797050&dn=gpl-3.0.txt GPL-3.0
// Svenska Rallyt: the points you earn by racing, and the garage where you spend them on your cars: better tyres, a tuned
// engine, a spoiler, paint. Every car is free to drive; what you buy belongs to the car you bought it for. All of it
// stays on this device, in localStorage["rallyt-garage"]: { points, cars: { name: { id: level, off: [ids], paints: [..], paint } } }.
//
// A finished race gives points for the distance times your average speed (so faster is always more, and a long race
// is worth more than a short one), less POINTS_DAMAGE for every percent of damage the car has at the finish, and
// never less than 0.

const POINTS_SPEED = 1;    // points per km, per km/h of average speed: 9 km at 80 km/h is 720
const POINTS_DAMAGE = 5;   // penalty points per percent of damage
const POINTS_TOP = 300;    // km/h: an average above this is no driving

// What there is to buy. price: per step; fast: it changes how the car drives (not in a room, where everyone's car is
// as it comes, so the best driver wins and not the fullest wallet); look: you see it on the car, and can take it off;
// fits: not on every car; tune(c, n) changes the car's own copy of its entry in CARS
const hasExtra = (c, word) => c.extra.split(" ").includes(word);
const addExtra = (c, word) => { if (!hasExtra(c, word)) c.extra = (c.extra + " " + word).trim(); };
const UPGRADES = {
  engine: { price: [1000, 2500, 5000], fast: true, tune: (c, n) => { c.kmh *= 1 + 0.025 * n; c.t100 *= 1 - 0.06 * n; } },
  tyres: { price: [800, 2000, 4000], fast: true, tune: (c, n) => { c.grip *= 1 + 0.05 * n; } },
  brakes: { price: [600, 1500], fast: true, tune: (c, n) => { c.brake = 1 + 0.15 * n; } },
  studs: { price: [1500], fast: true, tune: (c, n, winter) => { if (winter) c.grip *= 1.15; } },
  armour: { price: [1000, 2500], fast: true, tune: (c, n) => { c.soft = 1 - 0.2 * n; } },
  spoiler: { price: [1200], look: true, fits: (c) => !/wing/.test(c.extra), tune: (c) => { addExtra(c, c.shape.open ? "bootwing" : "wing"); } },
  rims: { price: [500], look: true, tune: (c) => { c.hub = GOLD; if (c.spokes) c.spokes = GOLD; } },
  rack: { price: [400], look: true, fits: (c) => !c.shape.open && !hasExtra(c, "rack") && c.shape.kit !== "brick", tune: (c) => addExtra(c, "rack") },
  flaps: { price: [200], look: true, fits: (c) => !hasExtra(c, "flaps"), tune: (c) => addExtra(c, "flaps") }
};
const GOLD = 0xc79a35;
const WING_GRIP = 0.08; // a spoiler: this much more grip at some 160 km/h, less when slower
const PAINT_PRICE = 300;
const PAINTS = [null, 0xc8102e, 0xf2b705, 0x1f5fae, 0x7fb8d8, 0x2f7a43, 0xf07a1a, 0xf2f0ea, 0x17181b, 0x8d939b, 0x6d3fa0, 0xe58fb0]; // 0: its own colour

// ---------- what you have ----------
let garageNow = null, garageKept = true; // garageKept: the storage holds what we have here (else this copy counts)
const wholePoints = (v) => (Number.isFinite(+v) && +v > 0 ? Math.min(1e9, Math.floor(+v)) : 0);
const pts = (n) => n.toLocaleString({ nl: "nl-NL", en: "en-GB", sv: "sv-SE" }[LANG]);
// one car's record, with only what exists and fits: from the storage, or from another player
function cleanParts(def, o) {
  const p = { off: [], paints: [], paint: 0 };
  if (!o || typeof o !== "object") return p;
  for (const id in UPGRADES) {
    const U = UPGRADES[id], n = Object.prototype.hasOwnProperty.call(o, id) ? Math.floor(+o[id]) : 0;
    if (n > 0 && (!U.fits || U.fits(def))) p[id] = Math.min(U.price.length, n);
  }
  if (Array.isArray(o.off)) p.off = Object.keys(UPGRADES).filter((id) => UPGRADES[id].look && o.off.includes(id));
  if (Array.isArray(o.paints)) p.paints = PAINTS.map((_, i) => i).filter((i) => i && o.paints.includes(i));
  if (p.paints.includes(o.paint)) p.paint = o.paint;
  return p;
}
// Read afresh every time, so two tabs of the game never undo each other's points; without storage it is kept here
function garage() {
  if (garageNow && !garageKept) return garageNow;
  let o = null; try { o = JSON.parse(store.get("garage", "null")); } catch (_) { /* broken: start again */ }
  if (garageNow && !o) return garageNow;
  garageNow = { points: wholePoints(o && o.points), cars: {} };
  for (const c of CARS) if (o && o.cars && Object.prototype.hasOwnProperty.call(o.cars, c.name)) garageNow.cars[c.name] = cleanParts(c, o.cars[c.name]);
  return garageNow;
}
function saveGarage() { garageKept = store.set("garage", JSON.stringify(garageNow)); }
function partsOf(def) { return garage().cars[def.name] || cleanParts(def, null); }

// A car as it leaves the garage: a copy of its entry in CARS with everything on it. `fast` false: only what you see.
function tunedCar(def, p, fast, winter) {
  const c = Object.assign({}, def);
  for (const id in UPGRADES) {
    const U = UPGRADES[id], n = p[id] || 0;
    if (n && (U.look ? !p.off.includes(id) : fast)) U.tune(c, n, winter);
  }
  if (fast && p.spoiler && !p.off.includes("spoiler")) c.wing = WING_GRIP;
  if (p.paint) c.col = c.roof = PAINTS[p.paint];
  return c;
}
function myTunedCar() { return tunedCar(CARS[carI], partsOf(CARS[carI]), !netOn(), !!SEASONS[LEVELS[level].season].winter); }
// what the others in a room see of it (hello's `up`)
function myLooks() {
  const p = partsOf(CARS[carI]), up = {};
  for (const id in UPGRADES) if (UPGRADES[id].look && p[id] && !p.off.includes(id)) up[id] = 1;
  if (p.paint) { up.paint = p.paint; up.paints = [p.paint]; }
  return up;
}

// ---------- earning ----------
// the points for a race of `km` in `secs` seconds, finished with a car that is `health` (1 to 0, carHealth()) whole
function racePoints(km, secs, health) {
  const avg = Math.min(POINTS_TOP, secs > 0 ? km / (secs / 3600) : POINTS_TOP);
  const speed = Math.round(km * avg * POINTS_SPEED), dmg = Math.round((1 - health) * 100);
  return { km, avg, speed, dmg, penalty: dmg * POINTS_DAMAGE, got: Math.max(0, speed - dmg * POINTS_DAMAGE) };
}
function earnPoints(p) { garage().points += p.got; saveGarage(); walletInfo(); }
// the result screen's lines about them
function pointsLines(p) {
  return `<p class="points"><b>${t("ptsWon", { n: pts(p.got) })}</b><small>${t("ptsSpeed", { n: pts(p.speed), km: num(p.km, 1), avg: Math.round(p.avg) })}</small>` +
    `<small>${p.dmg ? t("ptsDamage", { n: pts(p.penalty), pct: p.dmg }) : t("ptsClean")}</small><small>${t("ptsTotal", { n: pts(garage().points) })}</small></p>`;
}

// ---------- buying ----------
function priceOf(def, id) { return UPGRADES[id].price[partsOf(def)[id] || 0]; } // undefined: it has them all
// change this car's record and show it; cost: what it takes from your points. False when there are not enough.
function workOn(cost, change, looks) {
  const g = garage(), def = CARS[carI];
  if (!(cost <= g.points)) return false;
  g.points -= cost; change(g.cars[def.name] = cleanParts(def, g.cars[def.name]));
  saveGarage();
  if (looks) { buildMyCar(); netSend("hello", myHello()); } else { C = myTunedCar(); carInfo(); }
  if (cost) sfx("lap"); else sfx("tick");
  return true;
}
function buyPart(id) {
  const U = UPGRADES[id], def = CARS[carI];
  if (!U || (U.fits && !U.fits(def))) return false;
  return workOn(priceOf(def, id), (p) => { p[id] = (p[id] || 0) + 1; p.off = p.off.filter((x) => x !== id); }, U.look);
}
function togglePart(id) { return workOn(0, (p) => { p.off = p.off.includes(id) ? p.off.filter((x) => x !== id) : [...p.off, id]; }, true); }
function paintCar(i) {
  const have = !i || partsOf(CARS[carI]).paints.includes(i);
  return workOn(have ? 0 : PAINT_PRICE, (p) => { if (!have) p.paints.push(i); p.paint = i; }, true);
}

// ---------- the screen ----------
function walletInfo() { opt("garageBtn", (b) => { b.textContent = t("garageBtn", { n: pts(garage().points) }); }); }
function buildGarage() {
  const def = CARS[carI], p = partsOf(def), have = garage().points;
  const price = (cost) => (cost > have ? `🔒 ${pts(cost)} ⭐` : `🛒 ${pts(cost)} ⭐`);
  const row = (id) => {
    const U = UPGRADES[id], n = p[id] || 0, max = U.price.length, cost = U.price[n], on = !p.off.includes(id);
    const dots = max > 1 ? ` <i class="steps" aria-label="${n} / ${max}">${"●".repeat(n)}${"○".repeat(max - n)}</i>` : "";
    const btn = cost !== undefined ? `<button data-buy="${id}" ${cost > have ? "disabled" : ""} aria-label="${esc(t("up_" + id))}: ${pts(cost)}">${price(cost)}</button>`
      : U.look ? `<button data-toggle="${id}" role="switch" aria-checked="${on}" class="toggle" aria-label="${esc(t("up_" + id))}">${t(on ? "on" : "off")}</button>` : `<span class="done">✓</span>`;
    return `<div class="part"><div><b>${t("up_" + id)}</b>${dots}<small>${t("up_" + id + "_d")}</small></div>${btn}</div>`;
  };
  const ids = Object.keys(UPGRADES).filter((id) => !UPGRADES[id].fits || UPGRADES[id].fits(def));
  const hex = (c) => "#" + c.toString(16).padStart(6, "0");
  $("garageBody").innerHTML =
    `<div class="pick"><button id="gPrev" aria-label="${esc(t("prevCar"))}">◀</button><div><b>${esc(def.name)}</b><small>${$("spec").textContent}</small></div><button id="gNext" aria-label="${esc(t("nextCar"))}">▶</button></div>` +
    `<p id="wallet">⭐ ${t("wallet", { n: pts(have) })}</p>` +
    (netOn() ? `<p class="help">${t("garageRoom")}</p>` : "") +
    `<h2>${t("garageFast")}</h2>` + ids.filter((id) => UPGRADES[id].fast).map(row).join("") +
    `<h2>${t("garageLook")}</h2>` + ids.filter((id) => UPGRADES[id].look).map(row).join("") +
    `<h2>${t("garagePaint", { n: pts(PAINT_PRICE) })}</h2><div id="paints">` + PAINTS.map((c, i) => {
      const own = !i || p.paints.includes(i);
      return `<button data-paint="${i}" style="--c:${hex(i ? c : def.col)}" aria-pressed="${p.paint === i}" ${!own && have < PAINT_PRICE ? "disabled" : ""} aria-label="${esc(t(i ? "paintN" : "paintOwn", { n: i }))}">${own ? "" : have < PAINT_PRICE ? "🔒" : ""}</button>`;
    }).join("") + `</div><p class="help">${t("garageNote")}</p>`;
  const wire = (data, fn) => $("garageBody").querySelectorAll(`[data-${data}]`).forEach((b) => (b.onclick = () => { fn(b.dataset[data]); refreshGarage(data, b.dataset[data]); }));
  wire("buy", buyPart); wire("toggle", togglePart); wire("paint", (i) => paintCar(+i));
  $("gPrev").onclick = () => { setCar(carI - 1); refreshGarage("", "gPrev"); };
  $("gNext").onclick = () => { setCar(carI + 1); refreshGarage("", "gNext"); };
}
// draw it again and keep the focus on the same thing: after the last step a part's Buy may be a switch, or gone
function refreshGarage(data, v) {
  const top = $("garagePanel").scrollTop; buildGarage(); $("garagePanel").scrollTop = top;
  const el = !data ? $(v) : ["buy", "toggle", "paint"].map((d) => (d === data || (data !== "paint" && d !== "paint") ? document.querySelector(`#garageBody [data-${d}="${v}"]:not(:disabled)`) : null)).find(Boolean);
  (el || $("garageBack")).focus({ preventScroll: true });
}
function openGarage() { mode = "garage"; showPanel("garagePanel"); buildGarage(); $("garagePanel").scrollTop = 0; $("garageBack").focus({ preventScroll: true }); }
function closeGarage() { mode = "menu"; showPanel("choose"); onNetChange(); $("garageBtn").focus({ preventScroll: true }); }
// bought or earned in another tab of the game
addEventListener("storage", (e) => {
  if (e.key !== "rallyt-garage" || (mode !== "menu" && mode !== "garage")) return;
  buildMyCar(); if (mode === "garage") buildGarage();
});
// @license-end
