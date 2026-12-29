// @license magnet:?xt=urn:btih:1f739d935676111cfff4b4693e3816e664797050&dn=gpl-3.0.txt GPL-3.0
// Svenska Rallyt: the co-driver. Reads the road ahead as pace notes ("left 3, into hairpin right, jump!"): a card in view
// with the next note and a small one after it, and a voice (the browser's own speech) in the game's language.
// The notes come from the road itself (filmRoad() in intro.js, the bridges, tunnels, ice and so on of the level), never
// from a list by hand, so a new or changed level has them by itself. Nothing here touches the race.

// "voice" the card and the voice, "arrow" only the card, "off"
const CODRIVER = ["voice", "arrow", "off"];
// the Android app has Android's own speech for it (window.RallytApp, MainActivity.java), as its WebView has none
const CO_APP = typeof RallytApp !== "undefined" && RallytApp && RallytApp.speak ? RallytApp : null;
const CAN_SPEAK = !!CO_APP || typeof speechSynthesis !== "undefined" && typeof SpeechSynthesisUtterance !== "undefined";
if (!CODRIVER.includes(SETTINGS.codriver)) SETTINGS.codriver = "voice";
function coMode() { return SETTINGS.codriver === "voice" && !CAN_SPEAK ? "arrow" : SETTINGS.codriver; }

// How tight a bend is, by its radius in metres: 1 the tightest … 6 hardly a bend, 0 a hairpin
const CO_GRADE = [25, 36, 48, 62, 85]; // up to 25 m is a 1, up to 36 m a 2 …
const CO_CURVE = 1 / 220;   // a road that bends less than this counts as straight
const CO_TURN = 14;         // degrees: a kink that turns less is not worth a word
const CO_LEAD = 4.2, CO_NEAR = 60; // called this many seconds ahead, and never nearer than this many metres
const CO_INTO = 40;         // metres: a note this close behind the last is called along with it

let coRoad = null, coNotes = [], coSaid = -1, coShown = "", coVoice = null, coTalk = null;

// the notes of the road that is built, in order: { kind, dir (1 left, -1 right), grade, long, from, to } in metres from sample 0
function coRead() {
  const R = coRoad = filmRoad(), { n, len, kap } = R, out = [], end = T.stage ? T.fin : n, deg = 180 / Math.PI;
  for (let i = 0; i < end; i++) {
    if (Math.abs(kap[i]) < CO_CURVE) continue;
    const dir = Math.sign(kap[i]), i0 = i; let turn = 0, tight = 0;
    for (; i < end && kap[i] * dir >= CO_CURVE; i++) { turn += Math.abs(kap[i]) * (len[i + 1] - len[i]) * deg; tight = Math.max(tight, Math.abs(kap[i])); }
    const r = 1 / tight, hair = turn > 130 && r < 32, k = CO_GRADE.findIndex((m) => r <= m);
    if (turn >= CO_TURN) out.push({ kind: "bend", dir, grade: hair ? 0 : k < 0 ? 6 : k + 1, long: !hair && turn > 115, from: len[i0], to: len[i] });
    i--;
  }
  const mark = (kind, a, b) => { a = Math.round(a); b = Math.round(b); if (a >= 0 && a < end) out.push({ kind, from: len[a], to: len[Math.min(n, Math.max(a, b))] }); };
  // stretches where a per-sample list is set; two with less than 30 m between them are one
  const spans = (kind, K) => {
    let a = -1, b = -1;
    for (let i = 0; i < end; i++) if (K[i]) { if (a >= 0 && len[i] - len[b] > 30) { mark(kind, a, b); a = -1; } if (a < 0) a = i; b = i; }
    if (a >= 0) mark(kind, a, b);
  };
  spans("tunnel", tunnelK); spans("bridge", bridgeK); spans("ice", iceK);
  for (const u of T.jumps || []) mark("jump", u * n, u * n);
  for (const i of T.crossAt || []) mark("animals", i, i);
  for (const [a, b, , off] of T.surf || []) if (!off) mark("waves", a * n, b * n);
  if (typeof fogBanks === "function") for (const [a, b] of fogBanks()) mark("fog", a, b);
  for (const [u] of T.melt || []) mark("ford", u * n, u * n);
  if (T.stage) out.push({ kind: "finish", from: len[T.fin], to: len[T.fin] });
  return out.sort((p, q) => p.from - q.from);
}

// from beginRace(): the notes for this road
function placeCodriver() { coHush(); coNotes = coRead(); coSaid = -1; coShow(null); }

// how far into the race you are, in metres; below 0 on the grid before the line
function coDone() {
  const i = st.idx, back = !T.stage && !st.half && i > M / 2 ? 1 : 0;
  const s = S[i], along = (st.x - s.x) * s.tx + (st.z - s.z) * s.tz;
  return (st.lap - 1 - back) * coRoad.lap + coRoad.len[i] + Math.max(-3, Math.min(3, along));
}
// Whether note b comes right after note a: close behind a bend's end, and close behind the start of anything else (an ice
// road or a tunnel goes on for hundreds of metres, and a bend far along it is not "into")
function coClose(a, b) { return b.from - (a.note.kind === "bend" ? a.to : a.from) < CO_INTO; }
// The notes ahead of you, soonest first, with how many metres away each is: those that must be called by now, and the ones
// close behind them. A bend stays until you are well into it, anything else until you are there.
function coAhead(done, v) {
  const out = [], n = coNotes.length, lap = coRoad.lap, laps = raceLaps(), near = Math.max(CO_NEAR, v * CO_LEAD);
  if (!n) return out;
  for (let k = Math.max(0, Math.floor(done / lap)) * n; k < n * laps; k++) {
    const note = coNotes[k % n], at = Math.floor(k / n) * lap, from = at + note.from, to = at + note.to, last = out[out.length - 1], one = { note, k, from, to, away: from - done };
    if (done >= (note.kind === "bend" ? from + (to - from) * 0.6 : from)) continue;
    if (from - done > near && !(last && from - done < near * 1.6 && coClose(last, one))) break;
    out.push(one);
    if (from - done > near) break; // one note along with the last, no more
  }
  return out;
}

// ---------- in view ----------
const CO_COL = ["#ff6b57", "#ff6b57", "#ff9d3c", "#ffb93c", "#ffe14d", "#b9ec6b", "#8fe39a"]; // red a hairpin … green flat out
const CO_BEND = [180, 118, 92, 72, 52, 34, 18]; // how many degrees the arrow turns
const CO_ART = {
  tunnel: '<path d="M8 54V32a24 24 0 0 1 48 0v22"/><path d="M20 54V34a12 12 0 0 1 24 0v20" fill="currentColor"/>',
  bridge: '<path d="M4 40h56M4 40c14 0 18-20 28-20s14 20 28 20M18 40v-8M32 40V20M46 40v-8M12 40v14M52 40v14"/>',
  ice: '<path d="M32 6v52M9.5 19l45 26M54.5 19l-45 26M25 10l7 7 7-7M25 54l7-7 7 7"/>',
  jump: '<path d="M4 54h22l12-14v14M34 26C42 14 50 16 56 26M56 14v12H44"/>',
  animals: '<path d="M32 8 60 56H4z"/><path d="M32 26v14M32 48v1"/>',
  ford: '<path d="M32 4q-9 13-9 19a9 9 0 0 0 18 0q0-6-9-19zM4 46q7-12 14 0t14 0 14 0 14 0"/>',
  fog: '<path d="M6 18h38M52 18h6M6 32h8M22 32h36M6 46h30M44 46h14"/>',
  waves: '<path d="M4 24q7-12 14 0t14 0 14 0 14 0M4 40q7-12 14 0t14 0 14 0 14 0"/>',
  finish: '<path d="M14 58V8h38v26H14"/><path d="M14 8h13v13H14zM39 8h13v13H39zM27 21h12v13H27z" fill="currentColor" stroke="none"/>'
};
// an arrow that turns as far as the bend does, made to fill its square
function coArrow(note) {
  const a = CO_BEND[note.grade] * Math.PI / 180, end = -a * note.dir, pts = [[0, 0], [0, -14]]; let [x, y] = pts[1];
  const go = (h, l) => { x += Math.sin(h) * l; y -= Math.cos(h) * l; pts.push([x, y]); };
  for (let k = 1; k <= 14; k++) go(end * (k - 0.5) / 14, 34 / 14);
  go(end, 9);
  const tip = (turn) => [x - Math.sin(end + turn) * 13, y + Math.cos(end + turn) * 13], all = pts.concat([tip(0.75), tip(-0.75)]);
  const side = (c) => { const v = all.map((p) => p[c]); return [Math.min(...v), Math.max(...v)]; }, [x0, x1] = side(0), [y0, y1] = side(1), k = 52 / Math.max(x1 - x0, y1 - y0);
  const at = ([px, py]) => (32 + (px - (x0 + x1) / 2) * k).toFixed(1) + " " + (32 + (py - (y0 + y1) / 2) * k).toFixed(1);
  return `<path d="M${pts.map(at).join("L")}M${at(tip(0.75))}L${at([x, y])}L${at(tip(-0.75))}"/>`;
}
function coText(note) {
  if (note.kind !== "bend") return t("co_" + note.kind);
  const side = t(note.dir > 0 ? "co_left" : "co_right");
  return note.grade ? side + " " + note.grade + (note.long ? " " + t("co_long") : "") : t("co_hairpin", { side });
}
function coCard(note, small) {
  const bend = note.kind === "bend", col = bend ? CO_COL[note.grade] : "#fff";
  const pic = `<svg viewBox="0 0 64 64" aria-hidden="true" style="color:${col}" fill="none" stroke="currentColor" stroke-width="7" stroke-linejoin="round" stroke-linecap="round">${bend ? coArrow(note) : CO_ART[note.kind]}</svg>`;
  return `<div class="${small ? "then" : "now"}">${pic}${bend && note.grade ? `<b style="color:${col}">${note.grade}</b>` : ""}${small ? "" : `<small>${coText(note)}</small>`}</div>`;
}
function coShow(list) {
  const key = list && list.length ? list.slice(0, 2).map((a) => a.k).join() + LANG : "";
  if (key === coShown) return;
  coShown = key;
  opt("codriver", (el) => { el.hidden = !key; el.innerHTML = key ? coCard(list[0].note) + (list[1] ? coCard(list[1].note, true) : "") : ""; });
}

// ---------- the voice ----------
// A voice that speaks the game's language, on the device itself if there is one; null when there is none: a Dutch note
// read by an English voice is worse than none.
function coFindVoice() {
  if (!CAN_SPEAK) return null;
  if (CO_APP) return CO_APP.voice(LANGS_SPEAK[LANG]) ? { lang: LANGS_SPEAK[LANG] } : null;
  const all = speechSynthesis.getVoices().filter((v) => v.lang.toLowerCase().startsWith(LANG));
  const want = (LANGS_SPEAK[LANG] || LANG).toLowerCase(), good = (v) => (v.localService ? 2 : 0) + (v.lang.toLowerCase().replace("_", "-") === want ? 1 : 0);
  return all.sort((a, b) => good(b) - good(a))[0] || null;
}
const LANGS_SPEAK = { nl: "nl-NL", en: "en-GB", sv: "sv-SE" };
// whether there is a voice at all, but none for this language (it takes a moment before a device knows its voices)
function coNoVoice() { return CAN_SPEAK && (CO_APP ? CO_APP.ready() : speechSynthesis.getVoices().length > 0) && !coFindVoice(); }
const coStop = () => (CO_APP ? CO_APP.hush() : speechSynthesis.cancel());
let coNumber = 0;
function coSpeak(text, rate) {
  coVoice = coFindVoice(); if (!coVoice || !SETTINGS.sound || !SETTINGS.volume || document.hidden) return false;
  const u = CO_APP ? {} : new SpeechSynthesisUtterance(text), done = () => { if (coTalk === u) { coTalk = null; applySound(); } };
  u.voice = coVoice; u.lang = coVoice.lang; u.rate = rate || 1.2; u.volume = SETTINGS.volume / 100; u.onend = u.onerror = done; u.at = performance.now(); u.was = coSaid;
  coTalk = u;
  if (CO_APP) { u.id = ++coNumber; CO_APP.speak(text, u.lang, u.volume, u.rate, u.id); } else speechSynthesis.speak(u);
  if (AC && SETTINGS.engine) engineBus.gain.setTargetAtTime(0.45, AC.currentTime, 0.05); // the engine a little softer while it talks
  return true;
}
// stop talking; what was cut off is said again if it is still ahead by then
function coHush() { if (coTalk) { coSaid = Math.min(coSaid, coTalk.was); coTalk = null; coStop(); applySound(); } }
window.coAppSaid = (id) => { if (coTalk && coTalk.id === id) coTalk.onend(); }; // the app: these words are out
// from applySound() (audio.js): words on their way cannot get another volume, so they stop
function coSound() { if (coTalk && (!SETTINGS.sound || coTalk.volume !== SETTINGS.volume / 100)) coHush(); }
document.addEventListener("visibilitychange", () => { if (document.hidden) coHush(); }); // no pictures are drawn then, so not from drawCodriver()
// say what must be called by now and is still ahead, in one breath, as soon as the last words are out
function coTell(list, done) {
  if (coTalk && performance.now() - coTalk.at > 6000) { coTalk = null; coStop(); applySound(); } // a browser that never says it is done
  if (coTalk) return;
  const now1 = list.filter((a) => a.k > coSaid && a.from > done); if (!now1.length) return;
  coSpeak(now1.map((a, k) => (k && coClose(now1[k - 1], a) ? t("co_into") + " " : "") + coText(a.note)).join(", "));
  coSaid = now1[now1.length - 1].k;
}
// some browsers only talk after they were asked to in a tap or a key press, and load their voices then
if (CAN_SPEAK && !CO_APP) {
  const wake = () => { removeEventListener("pointerdown", wake, true); removeEventListener("keydown", wake, true); if (coMode() !== "voice") return; try { const u = new SpeechSynthesisUtterance(" "); u.volume = 0; speechSynthesis.speak(u); } catch (_) {} };
  addEventListener("pointerdown", wake, true); addEventListener("keydown", wake, true);
}

// from render(): what to show and say now
function drawCodriver() {
  const on = mode === "race" && !st.finished && coMode() !== "off" && coRoad && coRoad.n === M;
  if (!on || st.sunk || st.wrongT > WRONG_TIME) { coShow(null); if (mode !== "settings" && mode !== "intro") coHush(); return; } // (the intro's narrator talks with the same voice)
  const done = coDone(), list = coAhead(done, Math.max(0, st.vf || 0)); coShow(list);
  if (coMode() === "voice" && st.running) coTell(list, done);
}
// @license-end
