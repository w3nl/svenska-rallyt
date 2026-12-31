// @license magnet:?xt=urn:btih:1f739d935676111cfff4b4693e3816e664797050&dn=gpl-3.0.txt GPL-3.0
// Svenska Rallyt: the championship. A few stages in a row in one car against the same opponents, points for your place,
// and the damage stays: between two stages the service repairs what you choose, for points from the garage (garage.js).
// On your own only. The run is kept on this device after every stage, so you can go on another day.
// The first one is the neighbours' own rally (`duel`): you pick a town and drive the journey of the intro as that
// neighbour, against the other one and four more; on every stage both have a newer car of their town, so there is no
// service. Between the stages a picture and a few lines tell the story, and at the end one of the two is right.

// stages: in the order of the journey (TOUR in data.js). old: the stages before there were more of them, each of which is
// still a stage today, a list for every time there came more, the first one first; a run that began with one of those
// drives it to its end, and one that stored no stages has the first
const CUPS = {
  duel: { icon: "🏡", // the second in the town you drive for
    stages: ["smaland", "goteborg", "gotakanal", "granna", "osterlen", "faro", "stockholm", "falun", "hogakusten", "arjeplog", "haparanda", "riksgransen"],
    old: [["smaland", "goteborg", "osterlen", "hogakusten", "arjeplog", "riksgransen"], ["smaland", "goteborg", "gotakanal", "osterlen", "faro", "falun", "hogakusten", "arjeplog", "haparanda", "riksgransen"]] },
  winter: { icon: "❄️", stages: ["stockholm", "torsby", "arjeplog", "haparanda", "kiruna"], old: [["torsby", "kiruna", "arjeplog"]] },
  coast: { icon: "🌊", stages: ["goteborg", "bohuslan", "oland", "faro", "roslagen"], old: [["bohuslan", "goteborg", "oland", "roslagen"]] },
  mountain: { icon: "⛰️", stages: ["jamtland", "tannforsen", "stekenjokk", "abisko"], old: [["jamtland", "stekenjokk", "tannforsen"]] },
  // everyone pulls a caravan (js/towrace.js); two laps each
  caravan: { icon: "🚐", tow: true, stages: ["smaland", "granna", "gotland", "dalarna"], old: [] }
};
// the two neighbours by town (names of DRIVERS in rivals.js, both stubborn) and their cars, one a stage, ever newer
const DUEL = {
  goteborg: { name: "Rune", cars: ["Igelkott", "Uggla", "Räv", "Fasan", "Vildsvin", "Örn", "Svan", "Gulsparv", "Bäver", "Grönfink", "Ejder", "Vessla"] },
  trollhattan: { name: "Ove", cars: ["Groda", "Lodjur", "Mård", "Hjort", "Tjäder", "Varg", "Fiskgjuse", "Svala", "Björn", "Järv", "Säl", "Duvhök"] }
};
// Each of those cars has a plate of its own, always the same: OVE 001 for Ove's first one, RUNE012 for Rune's last. At most
// seven characters with the space, as on a personal plate in Sweden. "" for a car that is not that town's in the rally.
function duelPlate(town, car) {
  const d = town && DUEL[town], k = d ? d.cars.indexOf(car) : -1; if (k < 0) return "";
  return d.name.toUpperCase() + (d.name.length < 4 ? " " : "") + String(k + 1).padStart(3, "0");
}
const OLD_NAMES = { Gustav: "Rune", Arvid: "Ove" }; // what the neighbours were called before: a rally that began then goes on (cupRun()). Another opponent may be called Arvid.
const DUEL_EDGE = 1.03; // how well the other neighbour drives: a little better than most (pickRivals())
const CUP_FOES = 5, CUP_PTS = [10, 8, 6, 5, 4, 3];
const CUP_PRIZE = [1500, 900, 500]; // garage points for the first three at the end, times how hard it was
const CUP_LONG = 6000; // a lap of so many metres is driven twice and not three times in a championship: raceLaps() in main.js
const CUP_DENTS = 60; // dents kept from stage to stage
const CUP_REST = 900; // seconds that the others may still need after you
// The service: what it can repair, how bad that is (0 … 1) and what all of it would cost
const CUP_FIX = {
  front: { price: 300, bad: (d) => d.f, fix: (d) => { d.f = 0; }, zones: ["f"] },
  sides: { price: 300, bad: (d) => (d.r + d.l + d.rt) / 3, fix: (d) => { d.r = d.l = d.rt = 0; }, zones: ["r", "l", "rt"] },
  tyres: { price: 200, bad: (d) => d.tyre.reduce((a, v) => a + Math.min(1, v / TYRE_FLAT), 0) / 4, fix: (d) => { d.tyre = [0, 0, 0, 0]; }, zones: [] },
  glass: { price: 80, bad: (d) => Math.min(1, d.glass), fix: (d) => { d.glass = 0; }, zones: [] }
};

// ---------- what is kept ----------
// { run, best, outro }: the run going on (null: none), the best place in each championship, and how your last finished
// neighbours' rally ended (cupOutro()). It is kept in the garage's own
// record (garage() in garage.js), so a repair and its price, or the prize and that it was paid, are always stored
// together or not at all, and what could not be stored is tried again with the points.
function cupRead() { return garage().cup; }
function cupClean(o) {
  o = o && typeof o === "object" ? o : {};
  const best = {}; for (const k in CUPS) { const n = o.best && o.best[k]; if (Number.isInteger(n) && n > 0 && n <= CUP_FOES + 1) best[k] = n; }
  const run = cupRun(o.run), outro = cupOutro(run, o.outro, best);
  return { run, best, ...(outro ? { outro } : {}) };
}
// { won, town }: the town that won the neighbours' rally and yours, so that the outro can be seen again for good, also when
// that run is gone. Of a rally from before this was kept only your place is known: then a win for Trollhättan's neighbour.
function cupOutro(run, o, best) {
  if (run && run.town && cupOver(run)) return { won: duelAhead(cupTable(run).map((r) => r.id)) ? run.town : duelOther(run.town), town: run.town };
  const town = (k) => k === "goteborg" || k === "trollhattan";
  if (o && town(o.won) && town(o.town)) return { won: o.won, town: o.town };
  return best.duel ? { won: "trollhattan", town: "trollhattan" } : null;
}
const cupCopy = (o) => JSON.parse(JSON.stringify(o));
// a run as it was stored, or null when anything about it is wrong
function cupRun(r) {
  const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k), frac = (v) => (v > 0 && isFinite(v) ? +v : 0);
  if (!r || typeof r !== "object" || !own(CUPS, r.key) || !own(DIFFICULTY, r.diff) || !CARS.some((c) => c.name === r.car)) return null;
  const fine = (f) => f && RIVAL_NAMES.includes(f.name) && CARS.some((c) => c.name === f.car) && f.edge > 0.5 && f.edge < 1.5;
  const foes = Array.isArray(r.foes) ? r.foes.map((f, i) => (f && own(OLD_NAMES, f.name) && (!RIVAL_NAMES.includes(f.name) || (r.key === "duel" && i === 0)) ? { ...f, name: OLD_NAMES[f.name] } : f)) : [];
  if (foes.length !== CUP_FOES || !foes.every(fine)) return null;
  const all = cupIds().sort().join(), whole = (d) => Array.isArray(d) && d.slice().sort().join() === all;
  if (r.key === "duel" ? !own(DUEL, r.town) || foes[0].name !== DUEL[duelOther(r.town)].name : r.town) return null;
  const roads = [CUPS[r.key].stages, ...CUPS[r.key].old].map((road) => cupRoad(r.key, r.town, road)), stages = r.stages === undefined ? roads[1] || roads[0] : r.stages;
  const same = (road) => stages.slice().sort().join() === road.slice().sort().join();
  if (!Array.isArray(stages) || !roads.some(same)) return null;
  if (!Array.isArray(r.done) || r.done.length > stages.length || !r.done.every(whole)) return null;
  const d = r.dmg || {}, tyre = Array.isArray(d.tyre) ? d.tyre : [];
  const dent = (x) => x && [x.lx, x.lz, x.nx, x.nz, x.d].every(Number.isFinite);
  return {
    id: String(r.id), key: r.key, car: r.car, diff: r.diff, foes, done: r.done, paid: !!r.paid, film: !!r.film, stages: stages.slice(), ...(r.town ? { town: r.town } : {}),
    dmg: { f: frac(d.f), r: frac(d.r), l: frac(d.l), rt: frac(d.rt), glass: frac(d.glass), tyre: [0, 1, 2, 3].map((i) => frac(tyre[i])) },
    dents: (Array.isArray(r.dents) ? r.dents : []).filter(dent).slice(-CUP_DENTS)
  };
}
// Change the run with this id: f(run, g) with g the whole garage record. It is done again on top of what is stored until
// that is saved (changeGarage()), so f checks for itself that it still applies, and never keeps or changes an object from
// outside. A run that another tab ended or replaced meanwhile is left alone.
function cupChange(id, f) { changeGarage((g) => { if (g.cup.run && g.cup.run.id === id) f(g.cup.run, g); }); walletInfo(); }
function cupIds() { return ["me"].concat(Array.from({ length: CUP_FOES }, (_, i) => "rival" + i)); }
function cupRoad(key, town, list = CUPS[key].stages) { return list.map((s, i) => (town && i === 1 ? town : s)); }
function cupOver(run) { return run.done.length >= run.stages.length; }
// the stage that comes now; after the last one that one
function cupK(run) { return Math.min(run.done.length, run.stages.length - 1); }
// where the neighbours' story is (their cars, the text): the place of that stage among all of today's, so that a run with
// the old stages skips a few of them
function duelK(run) { return cupRoad("duel", run.town).indexOf(run.stages[cupK(run)]); }
function duelOther(town) { return town === "goteborg" ? "trollhattan" : "goteborg"; }
// your car on the stage that comes now
function cupCar(run) { return run.town ? DUEL[run.town].cars[duelK(run)] : run.car; }
// The opponents on that stage. Between the neighbours everyone's car gets newer: the other one's is of his town, the
// others have those most like yours of about its age, as many of each town, always the same ones for the same stage.
function cupFoes(run) {
  if (!run.town) return run.foes;
  const mine = CARS.find((c) => c.name === cupCar(run)), his = DUEL[duelOther(run.town)].cars[duelK(run)];
  const like = (c) => Math.abs(c.kmh - mine.kmh) / 25 + Math.abs(c.t100 - mine.t100) / 2 + Math.abs(c.year - mine.year) / 8;
  const near = CARS.filter((c) => c !== mine && c.name !== his && !c.own).sort((a, b) => like(a) - like(b)), rest = evenTowns(near, run.foes.length - 1, [mine, CARS.find((c) => c.name === his)]);
  return run.foes.map((f, i) => ({ ...f, car: i ? rest[i - 1].name : his, ...(i ? {} : { plate: duelPlate(duelOther(run.town), his) }) }));
}
// is the first ahead of the second in this order of ids: you against the neighbour
const duelAhead = (order) => order.indexOf("me") < order.indexOf("rival0");
// everyone with their points, best first; level on points: who did better on the last stage
function cupTable(run) {
  const last = run.done[run.done.length - 1] || cupIds(), foes = cupFoes(run);
  return cupIds().map((id) => {
    const f = id === "me" ? { name: playerName() + " (" + t("you") + ")", car: cupCar(run) } : foes[+id.slice(5)];
    return { id, me: id === "me", name: f.name, car: f.car, pts: run.done.reduce((a, d) => a + CUP_PTS[d.indexOf(id)], 0) };
  }).sort((a, b) => b.pts - a.pts || last.indexOf(a.id) - last.indexOf(b.id));
}

// ---------- the run ----------
function cupBegin(key, town) {
  const foes = pickRivals(CUP_FOES + (town ? 2 : 0), carI, !!CUPS[key].tow).filter((f) => !town || !Object.values(DUEL).some((n) => n.name === f.name)).slice(0, CUP_FOES), run = {
    id: Date.now().toString(36) + Math.random().toString(36).slice(2, 7), key, car: CARS[carI].name, diff: SETTINGS.difficulty,
    foes: foes.map((f) => ({ name: f.name, car: f.def.name, edge: f.edge })), done: [], dmg: {}, dents: [], stages: cupRoad(key, town)
  };
  if (town) {
    run.town = town; run.car = DUEL[town].cars[0];
    run.foes[0] = { name: DUEL[duelOther(town)].name, car: DUEL[duelOther(town)].cars[0], edge: DUEL_EDGE };
  }
  changeGarage((g) => { g.cup.run = cupRun(cupCopy(run)); });
}
// The next stage: beginRace() (main.js) takes cupNext, so that the loading screen, or the intro the very first time, can come before it
// the stage that comes next in the run, to build beside the world in use (spareStep() in main.js)
function cupSpare() {
  const run = cupRead().run;
  return run && !cupOver(run) ? run.stages[run.done.length] : null;
}
function cupDrive() {
  const run = cupRead().run; if (!run || cupOver(run) || starting || netOn()) return;
  const car = CARS.findIndex((c) => c.name === run.car), key = run.stages[run.done.length];
  if (run.town) duelCar(run); else if (car !== carI) setCar(car);
  mode = "menu"; showPanel("choose");
  if (level !== key) pickLevel(key);
  cupNext = run; goRace();
}
// Between the neighbours the car is the story's, not your choice: your own comes back with closeCup(), and stays the one
// that is stored
let cupMine = null, duelTown = ""; // duelTown: whose neighbour you are now, for the number plate (myTunedCar() in garage.js)
function duelCar(run) {
  const car = CARS.findIndex((c) => c.name === cupCar(run)); if (cupMine === null) cupMine = carI;
  duelTown = run.town; if (car !== carI) setCar(car); else if (C.plate !== duelPlate(duelTown, C.name)) buildMyCar();
  store.set("car", CARS[cupMine].name);
}
function duelBack() { if (cupMine === null) return; const i = cupMine; cupMine = null; duelTown = ""; if (i !== carI) setCar(i); else { store.set("car", CARS[i].name); buildMyCar(); } }
// in beginRace(), once the car is whole again: this race is a stage of the championship, with the damage you brought along
function cupDress(run) {
  st.dmg = cupCopy(run.dmg); st.hpSeen = carHealth();
  dentCar(me, run.dents, st.dmg);
}
// In finish(), before the car can be built again. The order of the stage is final from here on, whenever you leave the
// result or close the game: whoever still drives is driven to the finish at once (cupRest()). The damage goes along to
// the next stage. A stage that another tab finished first keeps that result.
function cupFinish() {
  const k = st.cup.done.length, now0 = cupRead().run, mine = !!now0 && now0.id === st.cup.id && now0.done.length === k;
  st.cupRows = cupRest(); st.cupGot = null;
  if (!mine) return;
  const order = st.cupRows.map((r) => (r.me ? "me" : r.id)), dmg = cupCopy(st.dmg), dents = cupCopy(st.cup.dents.concat(st.cupDents).slice(-CUP_DENTS));
  st.cupGot = { k: k + 1, pts: CUP_PTS[order.indexOf("me")], ahead: duelAhead(order) };
  cupChange(st.cup.id, (run) => { if (run.done.length !== k) return; if (!run.town) { run.dmg = cupCopy(dmg); run.dents = cupCopy(dents); } run.done.push(order.slice()); });
}
// Everyone's result, with the opponents still on the way driven on to the finish; on the screen they go on from where
// they were. The road is clear for them meanwhile (rivalsClear): you and a crossing moose stand still in that moment
// and would block it. Whoever has not finished after CUP_REST all the same comes in then, the furthest first.
function cupRest() {
  const keep = RIVALS.map((r) => ({ ...r, laps: r.laps.slice() })), at = now;
  rivalsClear = true;
  for (let i = 0; i < CUP_REST / STEP && !RIVALS.every((r) => r.done); i++) { now += STEP; stepRivals(STEP); }
  rivalsClear = false;
  RIVALS.filter((r) => !r.done).sort((a, b) => progress(b.lap, b.i, false) - progress(a.lap, a.i, false)).forEach((r, i) => {
    r.done = true; r.total = raceSec() + i + 1; r.laps.push(r.total - r.lapAt);
  });
  const rows = standings();
  now = at; RIVALS.forEach((r, i) => Object.assign(r, keep[i]));
  return rows;
}
// the line on the result screen: your points for this stage
function cupLine() {
  if (!st.cupGot) return "";
  const { key, town, stages, foes } = st.cup, { k, pts, ahead } = st.cupGot;
  return `<p class="prize">${CUPS[key].icon} ${t("cup_" + key)} · ${t("cupStage", { k, n: stages.length })}: ${t("cupGot", { n: pts })}</p>` +
    (town ? `<p class="feud">${t(ahead ? "duelAhead" : "duelBehind", { foe: foes[0].name })}</p>` : "");
}
// after the last stage: the prize, paid once
function cupSettle() {
  const now0 = cupRead().run; if (!now0 || now0.paid || !cupOver(now0)) return;
  cupChange(now0.id, (run, g) => {
    if (run.paid || !cupOver(run)) return;
    const place = cupTable(run).findIndex((r) => r.me) + 1;
    run.paid = true; g.points += cupPrize(run, place); g.cup.best[run.key] = Math.min(place, g.cup.best[run.key] || 99);
  });
}
function cupPrize(run, place) { return Math.round((CUP_PRIZE[place - 1] || 0) * DIFFICULTY[run.diff].beat / DIFFICULTY.normal.beat); }

// ---------- the service ----------
function cupCost(run, what) { const F = CUP_FIX[what], bad = F.bad(run.dmg); return bad < 0.005 ? 0 : Math.max(5, Math.round(F.price * bad / 5) * 5); }
function cupRepair(what) {
  const run = cupRead().run, list = what === "all" ? Object.keys(CUP_FIX) : [what]; if (!run) return;
  const k = run.done.length; // this service stop: a repair stored late never buys one for a later stage
  cupChange(run.id, (r, g) => {
    if (r.done.length !== k) return;
    const cost = list.reduce((a, w) => a + cupCost(r, w), 0);
    if (cupOver(r) || !cost || g.points < cost) return;
    g.points -= cost;
    for (const w of list) { CUP_FIX[w].fix(r.dmg); r.dents = r.dents.filter((d) => !CUP_FIX[w].zones.includes(d.zone)); }
  });
}

// ---------- the screen ----------
let cupQuitting = false; // "stop" was pressed once and asks whether you mean it
// The story of the neighbours' rally: what comes before the next stage, or how it ended, with a picture of the place
// the story's text now: before the next stage, or how it ended
function duelText(run) {
  const foe = run.foes[0].name, says = { foe, car: cupCar(run), his: cupFoes(run)[0].car, town: FEUD_TOWNS[run.town], other: FEUD_TOWNS[duelOther(run.town)] };
  return t(cupOver(run) ? (duelAhead(cupTable(run).map((r) => r.id)) ? "duelWon" : "duelLost") : "duel" + duelK(run), says);
}
// the caravan race has a story too: one place left at the campsite, and a hen in your caravan. A line per stage, and an end.
const cupTale = (run) => !!run && (!!run.town || !!CUPS[run.key].tow); // this championship tells a story, with a card before each stage (trip.js)
function vanText(run) {
  if (!cupOver(run)) return t("van_" + run.stages[run.done.length]);
  const table = cupTable(run); return t(table[0].me ? "vanWon" : "vanLate", { foe: table.find((r) => !r.me).name });
}
function vanStory(run) {
  const k = run.done.length, over = cupOver(run), won = over && cupTable(run)[0].me;
  return `<div id="cupTale"><img src="${vanPic(run.stages[Math.min(k, run.stages.length - 1)])}" alt=""><div>` + (over ? `<b>${t(won ? "vanWonHead" : "vanLateHead")}</b>` : "") + `<p>${esc(vanText(run))}</p></div></div>`;
}
function duelStory(run) {
  const k = run.done.length, over = cupOver(run), foe = run.foes[0].name, won = run.done.filter(duelAhead).length;
  const right = duelAhead(cupTable(run).map((r) => r.id)), text = duelText(run);
  return `<div id="cupTale"><img src="${scenePic(over || !k ? "feud" : run.stages[k])}" alt=""><div>` +
    (over ? `<b>${t(right ? "duelWonHead" : "duelLostHead")}</b>` : "") + `<p>${esc(text)}</p>` + (k ? `<small>${esc(t("duelScore", { foe, n: won, m: k - won }))}</small>` : "") + "</div></div>";
}
const cupMedal = (n) => ["🥇", "🥈", "🥉"][n - 1] || "🏁";
function buildCup() {
  const { run, best } = cupRead(), body = $("cupBody");
  $("cupTitle").textContent = run ? `${CUPS[run.key].icon} ${t("cup_" + run.key)}` : t("cupTitle");
  const trip = cupTale(run) && !cupOver(run) && typeof cupTrip !== "undefined" && cupTrip;
  $("cupPanel").classList.toggle("trip", trip);
  if (trip) { // where the next stage goes (trip.js)
    body.innerHTML = tripCard(run);
    $("tripGo").onclick = () => { cupTrip = false; if (typeof coHush === "function") coHush(); cupDrive(); };
    return;
  }
  if (typeof cupTrip !== "undefined") cupTrip = false;
  if (!run) {
    const medal = (k) => (best[k] ? " " + cupMedal(best[k]) : ""), was = (k) => (best[k] ? `<small>${t("cupBest", { n: best[k] })}</small>` : "");
    const row = (k, says, buttons) => `<div class="part"><div><b>${CUPS[k].icon} ${t("cup_" + k)}${medal(k)}</b><small>${says}</small>${was(k)}</div>${buttons}</div>`;
    const button = (k, text, more = "", say = "") => `<button data-cup="${k}"${more} aria-label="${esc(t("cupPick") + ": " + t("cup_" + k) + say)}">${text}</button>`;
    body.innerHTML = row("duel", t("duelHelp"), `<div class="two">${Object.keys(DUEL).map((w) => button("duel", FEUD_TOWNS[w], ` data-town="${w}"`, ", " + FEUD_TOWNS[w])).join("")}</div>`) +
      `<p class="help">${t("cupHelp", { n: CUP_FOES })}</p>` +
      Object.keys(CUPS).filter((k) => k !== "duel").map((k) => row(k, CUPS[k].stages.map((s) => esc(LEVELS[s].name)).join(" · ") + (CUPS[k].tow ? "<br>" + t("towHelp") + "<br>" + t("towStars", { car: esc(CARS[carI].name), stars: "★".repeat(towStars(CARS[carI])) + "☆".repeat(5 - towStars(CARS[carI])) }) : ""), button(k, t("cupPick")))).join("") +
      `<p class="help">${t("cupWith", { car: esc(CARS[carI].name), how: t("diff_" + SETTINGS.difficulty).toLowerCase() })}</p>`;
  } else {
    const k = run.done.length, over = cupOver(run), table = cupTable(run), place = table.findIndex((r) => r.me) + 1, have = garage().points;
    const stages = run.stages.map((s, i) => `<li${i === k ? ' class="on"' : ""}>${i < k ? cupMedal(run.done[i].indexOf("me") + 1) + " " : ""}${esc(LEVELS[s].name)}</li>`).join("");
    const fix = Object.keys(CUP_FIX).map((w) => [w, cupCost(run, w)]).filter((x) => x[1]), sum = fix.reduce((a, x) => a + x[1], 0);
    const row = (w, cost) => `<div class="part"><div><b>${t("cupFix_" + w)}</b>${w === "all" ? "" : `<small>${t("cupBad", { n: Math.max(1, Math.round(CUP_FIX[w].bad(run.dmg) * 100)) })}</small>`}</div>` +
      `<button data-fix="${w}" ${cost > have ? "disabled" : ""} aria-label="${esc(t("cupFix_" + w))}: ${pts(cost)}">${cost > have ? "🔒" : "🛠"} ${pts(cost)}</button></div>`;
    const prize = over ? cupPrize(run, place) : 0;
    body.innerHTML = `<ol id="cupStages">${stages}</ol>` + (run.town ? duelStory(run) : cupTale(run) ? vanStory(run) : "") +
      (over ? `<p class="cupEnd">${t("placeOf", { medal: cupMedal(place), n: place, of: table.length })}</p>` + (prize ? `<p class="prize">${t("cupPrize", { n: pts(prize) })}</p>` : "")
        : `<button class="start" id="cupGo">${t("cupGo", { k: k + 1, name: esc(LEVELS[run.stages[k]].name) })}</button>`) +
      (k ? `<ol class="standings">${table.map((r, i) => `<li${r.me ? ' class="me"' : ""}><span class="num">${i + 1}</span><b>${esc(r.name)}</b> <small>${esc(r.me ? r.car : r.car + " · " + driverLine(r.name))}</small> ${t("cupPts", { n: r.pts })}</li>`).join("")}</ol>` : "") +
      (over ? (run.town ? `<button class="ghost wide" id="cupFilm">${t("outroBtn")}</button>` : "") + `<button class="start" id="cupNew">${t("cupNew")}</button>`
        : (k && !run.town ? `<h3>${t("cupService")}</h3>` + (sum ? `<p class="help">⭐ ${t("wallet", { n: pts(have) })}</p>` + fix.map((x) => row(...x)).join("") + (fix.length > 1 ? row("all", sum) : "") : `<p class="help">${t("cupWhole")}</p>`) : "") +
          `<p class="help">${t("cupNow", { car: esc(cupCar(run)), how: t("diff_" + run.diff).toLowerCase() })}</p>` +
          `<button class="ghost wide" id="cupStop">${t(cupQuitting ? "cupSure" : "cupStop")}</button>`);
  }
  const row1 = document.getElementById("cupStages"), on1 = row1 && row1.querySelector(".on");
  if (row1) row1.scrollLeft = on1 ? on1.offsetLeft - 60 : 0; // on a phone it is one row that slides
  const on = (id, fn) => { const b = document.getElementById(id); if (b) b.onclick = fn; };
  body.querySelectorAll("[data-cup]").forEach((b) => (b.onclick = () => { cupBegin(b.dataset.cup, b.dataset.town); refreshCup("cupGo"); }));
  body.querySelectorAll("[data-fix]").forEach((b) => (b.onclick = () => { cupRepair(b.dataset.fix); refreshCup("cupGo"); }));
  const end = () => { cupChange(run.id, (_, g) => { g.cup.run = null; }); refreshCup(); };
  on("cupGo", () => (cupTale(run) && typeof openTrip === "function" ? openTrip() : cupDrive())); on("cupNew", end); on("cupFilm", () => duelFilm(run));
  on("cupStop", () => { if (cupQuitting) end(); else { cupQuitting = true; refreshCup("cupStop"); } });
}
// draw it again; the focus goes to this button, else to the first one there is
function refreshCup(focus) {
  if (focus !== "cupStop") cupQuitting = false;
  const panel = $("cupPanel"), top = panel.scrollTop; cupShow(); buildCup(); panel.scrollTop = focus ? top : 0;
  (document.getElementById(focus) || panel.querySelector("button")).focus({ preventScroll: true });
}
// your car behind the screen, as damaged as it is now
function cupShow() { const run = cupRead().run; if (run && run.town) duelCar(run); else duelBack(); repairCar(); if (run && !run.town && !cupOver(run) && run.car === CARS[carI].name) cupDress(run); }
// The film of how it ended: once by itself after the last stage, and again with its button
function outroFilm(end, then) {
  openIntro(then, outroShots(end.won, end.town, { goteborg: DUEL.goteborg.cars.at(-1), trollhattan: DUEL.trollhattan.cars.at(-1) })); // (every run ends on the last stage)
}
// its button in the menu, there once you have finished their rally: before that it would give the end away
function outroInfo() {
  const end = cupRead().outro;
  opt("outroBtn", (b) => { b.hidden = !end; b.onclick = () => outroFilm(end, () => b.focus({ preventScroll: true })); });
  opt("setRow", (el) => el.classList.toggle("five", !!end));
}
function duelFilm(run) {
  outroFilm(cupOutro(run), openCup);
  if (INTRO) INTRO.back = "smaland"; // it ends there, so nothing is built again
}
function openCup() {
  cupSettle();
  const run = cupRead().run;
  if (run && run.town && cupOver(run) && !run.film && typeof outroShots === "function" && !netOn()) { cupChange(run.id, (r) => { r.film = true; }); duelFilm(run); return; }
  levelInfo(); mode = "cup"; showPanel("cupPanel"); refreshCup(); }
function closeCup() { if (typeof cupTrip !== "undefined" && cupTrip) { cupTrip = false; coHush(); } duelBack(); repairCar(); mode = "menu"; showPanel("choose"); onNetChange(); $("cupBtn").focus({ preventScroll: true }); }
// @license-end
