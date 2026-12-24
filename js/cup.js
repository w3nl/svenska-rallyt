// @license magnet:?xt=urn:btih:1f739d935676111cfff4b4693e3816e664797050&dn=gpl-3.0.txt GPL-3.0
// Svenska Rallyt: the championship. A few stages in a row in one car against the same opponents, points for your place,
// and the damage stays: between two stages the service repairs what you choose, for points from the garage (garage.js).
// On your own only. The run is kept on this device after every stage, so you can go on another day.

const CUPS = {
  winter: { icon: "❄️", stages: ["torsby", "kiruna", "arjeplog"] },
  coast: { icon: "🌊", stages: ["bohuslan", "goteborg", "oland", "roslagen"] },
  mountain: { icon: "⛰️", stages: ["jamtland", "stekenjokk", "tannforsen"] }
};
const CUP_FOES = 5, CUP_PTS = [10, 8, 6, 5, 4, 3];
const CUP_PRIZE = [1500, 900, 500]; // garage points for the first three at the end, times how hard it was
const CUP_DENTS = 60; // dents kept from stage to stage
// The service: what it can repair, how bad that is (0 … 1) and what all of it would cost
const CUP_FIX = {
  front: { price: 300, bad: (d) => d.f, fix: (d) => { d.f = 0; }, zones: ["f"] },
  sides: { price: 300, bad: (d) => (d.r + d.l + d.rt) / 3, fix: (d) => { d.r = d.l = d.rt = 0; }, zones: ["r", "l", "rt"] },
  tyres: { price: 200, bad: (d) => d.tyre.reduce((a, v) => a + Math.min(1, v / TYRE_FLAT), 0) / 4, fix: (d) => { d.tyre = [0, 0, 0, 0]; }, zones: [] },
  glass: { price: 80, bad: (d) => Math.min(1, d.glass), fix: (d) => { d.glass = 0; }, zones: [] }
};

// ---------- what is kept ----------
// { run, best }: the run going on (null: none) and the best place in each championship
let cupKept = null; // what could not be stored (full, blocked): kept for as long as the page is open
function cupRead() {
  if (cupKept) return cupKept;
  let o = null; try { o = JSON.parse(store.get("cup", "null")); } catch (_) { /* broken: start again */ }
  o = o && typeof o === "object" ? o : {};
  const best = {}; for (const k in CUPS) { const n = o.best && o.best[k]; if (Number.isInteger(n) && n > 0 && n <= CUP_FOES + 1) best[k] = n; }
  return { run: cupRun(o.run), best };
}
// a run as it was stored, or null when anything about it is wrong
function cupRun(r) {
  const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k), frac = (v) => (v > 0 && isFinite(v) ? +v : 0);
  if (!r || typeof r !== "object" || !own(CUPS, r.key) || !own(DIFFICULTY, r.diff) || !CARS.some((c) => c.name === r.car)) return null;
  const fine = (f) => f && RIVAL_NAMES.includes(f.name) && CARS.some((c) => c.name === f.car) && f.edge > 0.5 && f.edge < 1.5;
  if (!Array.isArray(r.foes) || r.foes.length !== CUP_FOES || !r.foes.every(fine)) return null;
  const all = cupIds().sort().join(), whole = (d) => Array.isArray(d) && d.slice().sort().join() === all;
  if (!Array.isArray(r.done) || r.done.length > CUPS[r.key].stages.length || !r.done.every(whole)) return null;
  const d = r.dmg || {}, tyre = Array.isArray(d.tyre) ? d.tyre : [];
  const dent = (x) => x && [x.lx, x.lz, x.nx, x.nz, x.d].every(Number.isFinite);
  return {
    id: String(r.id), key: r.key, car: r.car, diff: r.diff, foes: r.foes, done: r.done, paid: !!r.paid,
    dmg: { f: frac(d.f), r: frac(d.r), l: frac(d.l), rt: frac(d.rt), glass: frac(d.glass), tyre: [0, 1, 2, 3].map((i) => frac(tyre[i])) },
    dents: (Array.isArray(r.dents) ? r.dents : []).filter(dent).slice(-CUP_DENTS)
  };
}
function cupStore(o) { cupKept = store.set("cup", JSON.stringify(o)) ? null : o; }
// change the run with this id; one that another tab ended or replaced meanwhile is left alone
function cupChange(id, f) {
  const o = cupRead(); if (!o.run || o.run.id !== id) return null;
  f(o.run, o); cupStore(o); return o.run;
}
function cupIds() { return ["me"].concat(Array.from({ length: CUP_FOES }, (_, i) => "rival" + i)); }
function cupOver(run) { return run.done.length >= CUPS[run.key].stages.length; }
// everyone with their points, best first; level on points: who did better on the last stage
function cupTable(run) {
  const last = run.done[run.done.length - 1] || cupIds();
  return cupIds().map((id) => {
    const f = id === "me" ? { name: playerName() + " (" + t("you") + ")", car: run.car } : run.foes[+id.slice(5)];
    return { id, me: id === "me", name: f.name, car: f.car, pts: run.done.reduce((a, d) => a + CUP_PTS[d.indexOf(id)], 0) };
  }).sort((a, b) => b.pts - a.pts || last.indexOf(a.id) - last.indexOf(b.id));
}

// ---------- the run ----------
function cupBegin(key) {
  const foes = pickRivals(CUP_FOES), o = cupRead();
  o.run = cupRun({
    id: Date.now().toString(36) + Math.random().toString(36).slice(2, 7), key, car: CARS[carI].name, diff: SETTINGS.difficulty,
    foes: foes.map((f) => ({ name: f.name, car: f.def.name, edge: f.edge })), done: [], dmg: {}, dents: []
  });
  cupStore(o);
}
// The next stage: beginRace() (main.js) takes cupNext, so that the loading screen, or the intro the very first time, can come before it
let cupNext = null;
function cupDrive() {
  const run = cupRead().run; if (!run || cupOver(run) || starting || netOn()) return;
  const car = CARS.findIndex((c) => c.name === run.car), key = CUPS[run.key].stages[run.done.length];
  if (car !== carI) setCar(car);
  mode = "menu"; showPanel("choose");
  if (level !== key) pickLevel(key);
  cupNext = run; goRace();
}
// in beginRace(), once the car is whole again: this race is a stage of the championship, with the damage you brought along
function cupDress(run) {
  st.dmg = JSON.parse(JSON.stringify(run.dmg)); st.hpSeen = carHealth();
  dentCar(me, run.dents, st.dmg);
}
// in finish(), before the car can be built again: the damage goes along to the next stage
function cupFinish() {
  const { id } = st.cup, k = st.cup.done.length, dmg = st.dmg, dents = st.cup.dents.concat(st.cupDents).slice(-CUP_DENTS);
  st.cupK = k;
  cupChange(id, (run) => { if (run.done.length !== k) return; run.dmg = dmg; run.dents = dents; run.done.push(cupOrder()); });
}
// the order of this stage: who finished by their time, and who still drives by how far they are
function cupOrder() { return standings().map((r) => (r.me ? "me" : r.id)); }
// on the result screen, drawn again while the others come in: your points, and the order as it is now
function cupLine() {
  const order = cupOrder(), k = st.cupK, now = cupRead().run;
  if (now && now.id === st.cup.id && now.done.length === k + 1 && now.done[k].join() !== order.join()) cupChange(now.id, (run) => { run.done[k] = order; });
  const p = CUP_PTS[order.indexOf("me")];
  return `<p class="prize">${CUPS[st.cup.key].icon} ${t("cup_" + st.cup.key)} · ${t("cupStage", { k: k + 1, n: CUPS[st.cup.key].stages.length })}: ${t("cupGot", { n: p })}</p>`;
}
// after the last stage, once its order is settled: the prize, paid once
function cupSettle() {
  const run = cupRead().run; if (!run || run.paid || !cupOver(run)) return;
  const place = cupTable(run).findIndex((r) => r.me) + 1, got = cupPrize(run, place);
  cupChange(run.id, (r, o) => { r.paid = true; o.best[r.key] = Math.min(place, o.best[r.key] || 99); });
  if (got) earnPoints({ got });
}
function cupPrize(run, place) { return Math.round((CUP_PRIZE[place - 1] || 0) * DIFFICULTY[run.diff].beat / DIFFICULTY.normal.beat); }

// ---------- the service ----------
function cupCost(run, what) { const F = CUP_FIX[what], bad = F.bad(run.dmg); return bad < 0.005 ? 0 : Math.max(5, Math.round(F.price * bad / 5) * 5); }
function cupRepair(what) {
  const run = cupRead().run; if (!run || cupOver(run)) return;
  const list = what === "all" ? Object.keys(CUP_FIX) : [what], cost = list.reduce((a, w) => a + cupCost(run, w), 0);
  if (!cost || garage().points < cost) return;
  changeGarage((g) => { g.points -= cost; }); walletInfo();
  cupChange(run.id, (r) => list.forEach((w) => { CUP_FIX[w].fix(r.dmg); r.dents = r.dents.filter((d) => !CUP_FIX[w].zones.includes(d.zone)); }));
}

// ---------- the screen ----------
let cupQuitting = false; // "stop" was pressed once and asks whether you mean it
const cupMedal = (n) => ["🥇", "🥈", "🥉"][n - 1] || "🏁";
function buildCup() {
  const { run, best } = cupRead(), body = $("cupBody");
  $("cupTitle").textContent = run ? `${CUPS[run.key].icon} ${t("cup_" + run.key)}` : t("cupTitle");
  if (!run) {
    body.innerHTML = `<p class="help">${t("cupHelp", { n: CUP_FOES })}</p>` +
      Object.keys(CUPS).map((k) => `<div class="part"><div><b>${CUPS[k].icon} ${t("cup_" + k)}${best[k] ? " " + cupMedal(best[k]) : ""}</b><small>${CUPS[k].stages.map((s) => esc(LEVELS[s].name)).join(" · ")}</small>${best[k] ? `<small>${t("cupBest", { n: best[k] })}</small>` : ""}</div>` +
        `<button data-cup="${k}" aria-label="${esc(t("cupPick") + ": " + t("cup_" + k))}">${t("cupPick")}</button></div>`).join("") +
      `<p class="help">${t("cupWith", { car: esc(CARS[carI].name), how: t("diff_" + SETTINGS.difficulty).toLowerCase() })}</p>`;
  } else {
    const n = CUPS[run.key].stages.length, k = run.done.length, over = cupOver(run), table = cupTable(run), place = table.findIndex((r) => r.me) + 1, have = garage().points;
    const stages = CUPS[run.key].stages.map((s, i) => `<li${i === k ? ' class="on"' : ""}>${i < k ? cupMedal(run.done[i].indexOf("me") + 1) + " " : ""}${esc(LEVELS[s].name)}</li>`).join("");
    const fix = Object.keys(CUP_FIX).map((w) => [w, cupCost(run, w)]).filter((x) => x[1]), sum = fix.reduce((a, x) => a + x[1], 0);
    const row = (w, cost) => `<div class="part"><div><b>${t("cupFix_" + w)}</b>${w === "all" ? "" : `<small>${t("cupBad", { n: Math.max(1, Math.round(CUP_FIX[w].bad(run.dmg) * 100)) })}</small>`}</div>` +
      `<button data-fix="${w}" ${cost > have ? "disabled" : ""} aria-label="${esc(t("cupFix_" + w))}: ${pts(cost)}">${cost > have ? "🔒" : "🛠"} ${pts(cost)}</button></div>`;
    const prize = over ? cupPrize(run, place) : 0;
    body.innerHTML = `<ol id="cupStages">${stages}</ol>` +
      (over ? `<p class="cupEnd">${t("placeOf", { medal: cupMedal(place), n: place, of: table.length })}</p>` + (prize ? `<p class="prize">${t("cupPrize", { n: pts(prize) })}</p>` : "")
        : `<button class="start" id="cupGo">${t("cupGo", { k: k + 1, name: esc(LEVELS[CUPS[run.key].stages[k]].name) })}</button>`) +
      (k ? `<ol class="standings">${table.map((r, i) => `<li${r.me ? ' class="me"' : ""}><span class="num">${i + 1}</span><b>${esc(r.name)}</b> <small>${esc(r.car)}</small> ${t("cupPts", { n: r.pts })}</li>`).join("")}</ol>` : "") +
      (over ? `<button class="start" id="cupNew">${t("cupNew")}</button>`
        : (k ? `<h3>${t("cupService")}</h3>` + (sum ? `<p class="help">⭐ ${t("wallet", { n: pts(have) })}</p>` + fix.map((x) => row(...x)).join("") + (fix.length > 1 ? row("all", sum) : "") : `<p class="help">${t("cupWhole")}</p>`) : "") +
          `<p class="help">${t("cupNow", { car: esc(run.car), how: t("diff_" + run.diff).toLowerCase() })}</p>` +
          `<button class="ghost wide" id="cupStop">${t(cupQuitting ? "cupSure" : "cupStop")}</button>`);
  }
  const on = (id, fn) => { const b = document.getElementById(id); if (b) b.onclick = fn; };
  body.querySelectorAll("[data-cup]").forEach((b) => (b.onclick = () => { cupBegin(b.dataset.cup); refreshCup("cupGo"); }));
  body.querySelectorAll("[data-fix]").forEach((b) => (b.onclick = () => { cupRepair(b.dataset.fix); refreshCup("cupGo"); }));
  const end = () => { const o = cupRead(); o.run = null; cupStore(o); refreshCup(); };
  on("cupGo", cupDrive); on("cupNew", end);
  on("cupStop", () => { if (cupQuitting) end(); else { cupQuitting = true; refreshCup("cupStop"); } });
}
// draw it again; the focus goes to this button, else to the first one there is
function refreshCup(focus) {
  if (focus !== "cupStop") cupQuitting = false;
  const panel = $("cupPanel"), top = panel.scrollTop; buildCup(); cupShow(); panel.scrollTop = focus ? top : 0;
  (document.getElementById(focus) || panel.querySelector("button")).focus({ preventScroll: true });
}
// your car behind the screen, as damaged as it is now
function cupShow() { const run = cupRead().run; repairCar(); if (run && !cupOver(run) && run.car === CARS[carI].name) cupDress(run); }
function openCup() { cupSettle(); mode = "cup"; showPanel("cupPanel"); refreshCup(); }
function closeCup() { repairCar(); mode = "menu"; showPanel("choose"); onNetChange(); $("cupBtn").focus({ preventScroll: true }); }
// @license-end
