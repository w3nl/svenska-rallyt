// @license magnet:?xt=urn:btih:1f739d935676111cfff4b4693e3816e664797050&dn=gpl-3.0.txt GPL-3.0
// Svenska Rallyt: dare a friend. Your best race on a track (js/ghost.js) as a link: who opens it drives on that track
// against your ghost car. The whole race is in the link itself, behind the #, which a browser never sends to a server:
// nothing is uploaded and nothing is kept anywhere but in the message you send.
// #ghost=<the drive>&level=…&car=…&t=<seconds>&road=<samples:metres>[&up=<looks>][&by=<name>]&c=<checksum>

// ---------- a race in some hundreds of letters ----------
// A place now and then is enough: at a steady line through them the ghost drives within a hand of where you drove.
// The places are written as how far each lies from where the two before it point, in numbers that are mostly near 0,
// and those go through an arithmetic coder that learns as it goes which come often.
const DARE_EVERY = [2, 3, 4, 6]; // keep one in so many of the ghost's places: the first with which the drive is short enough
const DARE_LETTERS = 1800;       // the longest drive that still makes a link every app passes on whole; the last of DARE_EVERY may be longer
const DARE_XZ = 0.1, DARE_Y = 0.2, DARE_TURN = 128; // metres, metres, and parts of a circle

// the coder: put (or, with bytes, take) one bit at a time; each kind of bit has a chance of its own
function dareCoder(bytes) {
  const out = [], odds = new Map(); let lo = 0, hi = 0xffffffff, at = 0, x = 0;
  const next = () => (at < bytes.length ? bytes[at++] : (at++, 0));
  if (bytes) for (let i = 0; i < 4; i++) x = x * 256 + next();
  const bit = (name, b) => {
    let o = odds.get(name); if (!o) odds.set(name, o = { p: 0.5, n: 0 });
    const mid = lo + Math.floor((hi - lo) * Math.min(0.998, Math.max(0.002, o.p))); if (bytes) b = x <= mid ? 1 : 0;
    if (b) hi = mid; else lo = mid + 1;
    o.p += ((b ? 1 : 0) - o.p) / (o.n + 1.6); if (o.n < 40) o.n++;
    while (Math.floor(lo / 16777216) === Math.floor(hi / 16777216)) {
      if (bytes) x = (x % 16777216) * 256 + next(); else out.push(Math.floor(hi / 16777216));
      lo = (lo % 16777216) * 256; hi = (hi % 16777216) * 256 + 255;
    }
    return b;
  };
  // a whole number: how many bits it has, one by one, its sign, then those bits, the highest one learnt too
  const last = {};
  const num1 = (name, v) => {
    const was = last[name] || 0, size = bytes ? 0 : 32 - Math.clz32(Math.abs(v)); let n = 0;
    while (n < 30 && bit(name + was + "n" + n, n < size)) n++;
    last[name] = Math.min(n, 6); if (!n) return 0;
    const neg = bit(name + "s", v < 0), a = Math.abs(v); let r = 1;
    for (let k = n - 2; k >= 0; k--) r = r * 2 + bit(name + (k === n - 2 ? "h" + n : "l"), (a >> k) & 1);
    return neg ? -r : r;
  };
  // (the chances are fractions, but every browser adds and divides them in exactly the same way)
  return { num: num1, over: () => at > bytes.length + 8, end: () => { out.push(Math.floor(lo / 16777216) + 1); return out; } }; // what lies behind the end reads as 0
}

const dareRound = (v) => v - DARE_TURN * Math.round(v / DARE_TURN);
// which of the ghost's places between a and b (b not in it) are kept: one in `every`, and always the last
function dareKnots(a, b, every) { const out = []; for (let i = a; i < b - 1; i += every) out.push(i); out.push(b - 1); return out; }
// the walk both ways take: with `way` it writes, without it reads. K(name, value) codes one number and gives it back
function dareWalk(K, way) {
  const n = K("n", way && way.length / 4), every = K("e", way && way.every); if (!way && (n < 2 || n > GHOST_MAX || every < 1 || every > 6)) return null;
  const to = way || new Array(n * 4);
  for (let a = 0; a < n;) {
    // up to where you were put back on the road, which is a jump and no line
    let b = n; if (way) for (b = a + 1; b < n && Math.hypot(way[b * 4] - way[b * 4 - 4], way[b * 4 + 1] - way[b * 4 - 3]) <= 20;) b++;
    b = a + K("b", b - a); if (b <= a || b > n) return null;
    const knots = dareKnots(a, b, every), P = [];
    for (let j = 0; j < knots.length; j++) {
      const i = knots[j] * 4, q = P[j - 1], r = P[j - 2], k = r ? (knots[j] - knots[j - 1]) / (knots[j - 1] - knots[j - 2]) : 0, p = [];
      [DARE_XZ, DARE_XZ, DARE_Y].forEach((unit, c) => { const guess = q ? q[c] + (r ? Math.round((q[c] - r[c]) * k) : 0) : 0; p[c] = guess + K((j < 2 ? "o" : "") + (c < 2 ? "x" : "y"), way && Math.round(way[i + c] / unit) - guess); });
      const dx = q ? p[0] - q[0] : 0, dz = q ? p[1] - q[1] : 0, on = Math.abs(dx) + Math.abs(dz) > 6, dir = on ? Math.round(Math.atan2(dx, dz) / (2 * Math.PI) * DARE_TURN) + q[4] : q ? q[3] : 0;
      p[3] = dareRound(dir + K(on ? "h" : "g", way && dareRound(Math.round(way[i + 3] / (2 * Math.PI) * DARE_TURN) - dir)));
      p[4] = on ? dareRound(p[3] - dir + q[4]) : 0; // how far the nose points away from where the car goes
      if (!p.every(Number.isFinite) || Math.abs(p[0]) > 1e6 || Math.abs(p[1]) > 1e6) return null;
      P.push(p);
    }
    if (!way) dareLine(to, knots, P);
    a = b;
  }
  return to;
}
// the ghost's places again, on a smooth line through the ones that were kept
function dareLine(way, knots, P) {
  const unit = [DARE_XZ, DARE_XZ, DARE_Y], end = P.length - 1, slope = (j, c) => { const a = Math.max(0, j - 1), b = Math.min(end, j + 1); return b > a ? (P[b][c] - P[a][c]) / (knots[b] - knots[a]) : 0; };
  for (let j = 0; j <= end; j++) {
    const len = j < end ? knots[j + 1] - knots[j] : 1, q = P[Math.min(end, j + 1)];
    for (let i = 0; i < len; i++) {
      const u = i / len, at = (knots[j] + i) * 4;
      unit.forEach((m, c) => { const a = P[j][c], d = q[c]; way[at + c] = m * (i ? a + (3 * (d - a) - (2 * slope(j, c) + slope(Math.min(end, j + 1), c)) * len) * u * u + slope(j, c) * len * u + (2 * (a - d) + (slope(j, c) + slope(Math.min(end, j + 1), c)) * len) * u * u * u : a); });
      const h = (P[j][3] + dareRound(q[3] - P[j][3]) * u) / DARE_TURN; way[at + 3] = (h - Math.floor(h)) * 2 * Math.PI;
    }
  }
}
function dareWrite(way) {
  let s = "";
  for (const every of DARE_EVERY) {
    const C = dareCoder(), w = way.slice(); w.every = every; dareWalk((name, v) => { C.num(name, v); return v; }, w);
    s = btoa(String.fromCharCode(...C.end())).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    if (s.length <= DARE_LETTERS) break;
  }
  return s;
}
function dareRead(s) {
  if (typeof s !== "string" || !/^[\w-]{4,20000}$/.test(s)) return null;
  try {
    const C = dareCoder(Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0)));
    const way = dareWalk((name) => { if (C.over()) throw 0; return C.num(name); }); return way;
  } catch (_) { return null; }
}

// ---------- the link ----------
let DARE = null;     // the challenge that came in: { level, def, up, total, way, by, road }, or { bad: the text that says why not }
const DARE_FIELDS = ["ghost", "level", "car", "t", "road", "up", "paint", "by"];
const dareSum = (get) => { let h = 2166136261; for (const c of DARE_FIELDS.map((k) => get(k) || "").join("|")) h = Math.imul(h ^ c.codePointAt(0), 16777619); return (h >>> 0).toString(36); };
const dareName = () => { const n = store.get("name", "").trim().slice(0, 16); return n && !Object.values(STR.player).includes(n) ? n : ""; }; // only a name you typed yourself
// the link to your best race on the track that is built, or "" while there is none
function dareLink() {
  const run = T.stage || raceLaps() === LAPS ? ghostRead() : null; if (!run || T.own || run.def.own) return ""; // (a friend does not have your own track or car)
  const o = { ghost: dareWrite(run.way), level: T.key, car: run.def.name, t: run.total.toFixed(3), road: ghostRoad(), up: Object.keys(UPGRADES).filter((id) => run.up[id] && !run.up.off.includes(id)).join("."), paint: run.up.paint ? String(run.up.paint) : "", by: dareName() };
  const q = new URLSearchParams(); for (const k of DARE_FIELDS) if (o[k]) q.set(k, o[k]);
  q.set("c", dareSum((k) => o[k]));
  return (IN_APP ? SITE_URL : location.origin + location.pathname) + "#" + q;
}
// what a link says; null when it is no challenge at all
function dareParse(hash) {
  const q = new URLSearchParams(String(hash).replace(/^#/, "")); if (!q.has("ghost")) return null;
  if (q.get("c") !== dareSum((k) => q.get(k))) return { bad: "dareBad" }; // cut off or changed on its way
  const lv = q.get("level"), def = CARS.find((c) => c.name === q.get("car")), total = +q.get("t"), way = dareRead(q.get("ghost"));
  if (!way || !(total > 0) || Math.abs(way.length / 4 / GHOST_HZ - total) >= 1) return { bad: "dareBad" };
  if (!def || def.own || !isLevel(lv)) return { bad: "dareOther" }; // a car or track this version does not have
  const up = {}; for (const id of (q.get("up") || "").split(".")) if (id) up[id] = 1;
  if (q.get("paint")) { up.paint = +q.get("paint"); up.paints = [up.paint]; }
  return { level: lv, def, up: cleanParts(def, up), total, way, by: (q.get("by") || "").trim().slice(0, 16), road: q.get("road") };
}
// from startGame(): a challenge in the address, if there is one. Gives its track.
function dareOpen() { DARE = dareParse(location.hash); return DARE && DARE.level; }
function dareDrop() { DARE = null; if (location.hash) { try { history.replaceState(null, "", location.pathname + location.search); } catch (_) { /* in a frame */ } } dareInfo(); }
const dareWho = () => DARE.by || t("dareFriend");
// the challenge, when it counts for the track you are on: on your own, and not in a championship
function dareRun() {
  if (!DARE || DARE.bad || DARE.level !== level || netOn() || st.cup || cupNext) return null;
  if (worldReady(level) && T.key === level && DARE.road !== ghostRoad()) { DARE = { bad: "dareOther" }; dareInfo(); return null; } // that road has changed since
  return DARE;
}
// from onNetChange() and levelInfo(): what the menu says about it
function dareInfo() {
  opt("dareBox", (el) => {
    el.hidden = !DARE || netOn(); if (el.hidden) return;
    opt("dareMsg", (p) => (p.textContent = DARE.bad ? t(DARE.bad) : t("dareBox", { name: dareWho(), track: LEVELS[DARE.level].name, t: fmt(DARE.total), car: DARE.def.name })));
    opt("dareGo", (b) => (b.hidden = !!DARE.bad || DARE.level === level));
  });
}
function dareGo() { if (DARE && DARE.level) pickLevel(DARE.level); }
// a link opened in a page where the game already runs
addEventListener("hashchange", () => { if (mode === "load") return; const d = dareParse(location.hash); if (!d) return; DARE = d; if (d.level && mode === "menu" && !netOn()) pickLevel(d.level); dareInfo(); });

// from finish(): how much quicker (below 0) or slower than the one who dares you
function dareFinish(total) { const d = dareRun(); st.dareBy = d ? total - d.total : null; }
function dareResult() {
  if (st.dareBy == null || !DARE || DARE.bad) return "";
  return `<p class="${st.dareBy < 0 ? "prize" : ""}">👻 ${esc(t(st.dareBy < 0 ? "dareWon" : "dareLost", { s: num(Math.abs(st.dareBy), 2), name: dareWho() }))}</p>`;
}
// from showResult(): the button under the result, with the time that goes along: your best race, which may be an earlier one
function dareButton() {
  opt("dareBtn", (b) => {
    const run = NET.mine && !netOn() && !st.cup ? ghostRead() : null; b.hidden = !run || !!T.own || !!run.def.own; if (b.hidden) return;
    b.textContent = st.dareBy != null && st.dareBy < 0 && DARE && !DARE.bad ? t("dareBack", { name: dareWho(), t: fmt(run.total) }) : t("dareBtn", { t: fmt(run.total) });
  });
}
async function dareShare() {
  const url = dareLink(), run = url && ghostRead(); if (!url) return;
  const text = t("dareText", { track: LEVELS[T.key].name, t: fmt(run.total) });
  if (window.RallytApp && RallytApp.share) { RallytApp.share(text + "\n" + url); return; } // the Android app's own share sheet
  if (navigator.share && matchMedia("(pointer: coarse)").matches) {
    try { await navigator.share({ title: "Svenska Rallyt", text, url }); return; } catch (e) { if (e && e.name === "AbortError") return; } // you changed your mind; else copy it
  }
  try { await navigator.clipboard.writeText(text + "\n" + url); opt("dareBtn", (b) => { b.textContent = t("dareCopied"); setTimeout(dareButton, 3000); }); }
  catch (_) { prompt(t("dareCopy"), url); }
}
// @license-end
