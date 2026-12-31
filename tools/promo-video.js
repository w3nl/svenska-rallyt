#!/usr/bin/env node
// `npm run video`: makes the promo video from the game itself, like Timmy's. Playwright plays short scenes: races
// where an autopilot drives your car with the HUD on, shots filmed by the intro's cameras (js/intro.js, with a pack
// of cars), the menu with its buttons pressed (cars, tracks, the garage, the championship), and a title and an end card. Every frame is drawn at the game's fixed time step and
// taken from the page, and ffmpeg turns the frames into an MP4, with the game's own sound: its Web Audio is played
// into an OfflineAudioContext whose clock follows the video (audioSetup()), rendered at the end and muxed in as AAC,
// with the game's own race music under it as one track over the whole video (soundtrack(), not cut at the scenes).
//   docs/store-assets/video/rallyt-promo-<lang>.mp4         2560×1440 at 60 fps, with sound
//   docs/store-assets/video/rallyt-promo-<lang>-silent.mp4  the same picture without sound
// `npm run short` makes a vertical YouTube Short (1080×1920, under a minute) from a choice of the same scenes:
//   docs/store-assets/video/rallyt-short-<lang>[-silent].mp4
// `npm run caravan` (`npm run short -- caravan`) makes one of half a minute about the Caravan Race (CARAVAN_SCENES), to share by itself:
//   docs/store-assets/video/rallyt-caravan-<lang>[-silent].mp4
// Options (environment):
//   LANGS=en,nl,sv   which languages (all three by default)
//   SCENE=snow       only that scene, as a contact sheet (sheet-<scene>.jpg next to the videos), to tune a scene
//   FPS=30           frames per second (60 by default; the game always steps at 60, so 30 takes two steps a frame)
//   SCALE=1.5        the page's device scale: 2 (default) 2560×1440, the Short 1080×1920; 1.5 1920×1080 and 810×1440;
//                    1 1280×720 and 540×960 (see docs/store-listings.md)
//   QUALITY=mid      the game's picture quality (high by default)
//   GL=mesa          draw with the computer's own OpenGL (Linux; Mesa's llvmpipe without a graphics card, faster than
//                    Chromium's SwiftShader, the default)
//   JOBS=5           how many scenes are recorded at the same time (by default three for every four of the processor's threads, at most 8)
//   PART=2/9         record only this share of the scenes and keep them in PARTS (a folder), for several computers
//                    side by side (.github/workflows/video.yml); PART=join makes the videos from all the shares
//   PW_CHROMIUM=…    a Chromium that is already installed
// Drawing is done in software, so this takes a while; the scenes are recorded side by side (JOBS).
const fs = require("fs"), os = require("os"), path = require("path");
const { spawn, execFileSync } = require("child_process");
const { chromium } = require("@playwright/test");

const ROOT = path.join(__dirname, ".."), OUT = path.join(ROOT, "docs", "store-assets", "video");
const PORT = 4197, BASE = `http://127.0.0.1:${PORT}/`;
const SHORT = process.argv[2] === "short", CARAVAN = SHORT && process.argv[3] === "caravan";
const FPS = +process.env.FPS || 60, SCALE = +process.env.SCALE || 2, QUAL = process.env.QUALITY || "high";
const GL = process.env.GL || "swiftshader";
if (!["swiftshader", "mesa"].includes(GL)) throw new Error("GL must be swiftshader or mesa");
if (60 % FPS) throw new Error("FPS must divide 60 (60, 30, 20, …)");
const STEPS_PER_FRAME = 60 / FPS;
const FADE = Math.round(FPS / 5); // frames of fading in and out of a scene
const SIZE = SHORT ? { w: 540, h: 960 } : { w: 1280, h: 720 };
const ICON = "data:image/png;base64," + fs.readFileSync(path.join(ROOT, "icons", "icon-512.png")).toString("base64");
const URL_TEXT = "rallyt.online"; // the page that introduces the game (w3nl/svenska-rallyt-promo), with a button to play

// The video's own lines, in the game's three languages (no numbers of tracks or cars: there keep being more)
const TEXT = {
  settle: { en: "They settle it: a rally right through Sweden", nl: "Ze maken het uit: een rally door heel Zweden", sv: "Det ska avgöras: ett rally genom hela Sverige" },
  granna: { en: "Gränna: hot-air balloons over lake Vättern", nl: "Gränna: luchtballonnen boven het Vättern", sv: "Gränna: luftballonger över Vättern" },
  kiruna: { en: "Kiruna: race the ore train", nl: "Kiruna: race tegen de ertstrein", sv: "Kiruna: kör ikapp malmtåget" },
  cars: { en: "A garage full of Swedish-style rally cars", nl: "Een garage vol Zweedse rallyauto's", sv: "Ett garage fullt av svenska rallybilar" },
  garage: { en: "Earn points and build your own car", nl: "Verdien punten en bouw je eigen auto", sv: "Tjäna poäng och bygg din egen bil" },
  bohuslan: { en: "Bohuslän: waves break over the road", nl: "Bohuslän: golven slaan over de weg", sv: "Bohuslän: vågor slår över vägen" },
  oland: { en: "Öland: over the high bridge to the island", nl: "Öland: over de hoge brug naar het eiland", sv: "Öland: över den höga bron till ön" },
  haparanda: { en: "Haparanda: over the frozen sea, past an icebreaker", nl: "Haparanda: over de bevroren zee, langs een ijsbreker", sv: "Haparanda: över det frusna havet, förbi en isbrytare" },
  gotakanal: { en: "Göta kanal: under the boats", nl: "Göta kanal: onder de boten door", sv: "Göta kanal: under båtarna" },
  levels: { en: "Pick a track, all over Sweden", nl: "Kies een baan, door heel Zweden", sv: "Välj en bana, i hela Sverige" },
  cup: { en: "Easy or hard, one race or a championship", nl: "Makkelijk of moeilijk, één race of een kampioenschap", sv: "Lätt eller svårt, ett lopp eller ett mästerskap" },
  together: { en: "Race your friends, straight from device to device", nl: "Race tegen je vrienden, rechtstreeks van apparaat naar apparaat", sv: "Tävla mot vänner, direkt från enhet till enhet" },
  vanOne: { en: "Six caravans.\nOne place by the lake.", nl: "Zes caravans.\nEén plek aan het meer.", sv: "Sex husvagnar.\nEn plats vid sjön." },
  vanYou: { en: "Everyone pulls one. You too.", nl: "Iedereen trekt er een. Jij ook.", sv: "Alla drar en. Du också." },
  vanBump: { en: "Bump, sway, stay upright", nl: "Botsen, slingeren, overeind blijven", sv: "Knuffas, vingla, håll dig upprätt" },
  vanFast: { en: "Too fast? Over it goes", nl: "Te snel? Dan ligt hij om", sv: "För fort? Då välter den" },
  vanHen: { en: "And in yours: a hen as stowaway", nl: "En in die van jou: een kip als verstekeling", sv: "Och i din: en höna som fripassagerare" },
  vanStory: { en: "Right through Sweden, with a story at every stage", nl: "Dwars door Zweden, met een verhaal per etappe", sv: "Tvärs genom Sverige, med en historia per etapp" },
  free: { en: "Free · no ads · no account", nl: "Gratis · geen reclame · geen account", sv: "Gratis · ingen reklam · inget konto" },
  where: { en: "Play in your browser, on a computer, phone or tablet", nl: "Speel in je browser, op je computer, telefoon of tablet", sv: "Spela i webbläsaren, på dator, mobil eller surfplatta" }
};

// The videos tell the neighbours' story, as the intro does: from their houses along the tracks in the order of TOUR, in cars
// that get newer all the time, to the end of the road in the north. The menus in between show what else there is.
// A scene: `film` a shot of the intro's kind (see INTRO_SHOTS in js/intro.js; `boat` the Göta canal's clock at its start, `ship` the icebreaker's,
// so the steamer is on the aqueduct whatever the scene's place in the video) or `race` a race with the autopilot at
// the wheel (level, car, camera, where on the lap `at`, how fast it may take the bends `pace`, `start` for the
// countdown from the grid, `rivals` how many opponents, only with `start`), or `menu` the game's menu on a level with
// a car, in which `taps` presses the real buttons: [seconds into the scene, CSS selector], shown by a dot; `card` a title or end card over it; `cap` the caption (a key
// of TEXT, or of the game's STR with `str`), and how long it lasts (the whole promo little
// more than a minute: PROMO_MAX); `short`: only for the Short.
const SCENES = [
  { id: "title", card: "title", secs: 2.8, film: { lv: "smaland", at: 0.31, secs: 4, cam: "drone", cars: ["Igelkott", "Groda"] } },
  { id: "home", secs: 3.4, film: { lv: "smaland", at: "feud", secs: 4.8, cam: "still", from: [19, 5, 4.6], to: [12, 1.5, 2.6], eye: [-2, 0, 1.6], cars: ["Älg"] }, cap: "story1", str: true },
  { id: "feud", secs: 3.4, film: { lv: "smaland", at: "feud", secs: 4.6, cam: "still", from: [7.6, -0.7, 2.1], to: [6, 0.35, 1.75], eye: [1.4, 0, 1.15], cars: ["Älg"] }, cap: "story2", str: true },
  { id: "start", secs: 5, race: { lv: "smaland", car: "Igelkott", cam: "chase", start: true, rivals: 5 }, cap: "settle" },
  { id: "goteborg", secs: 3.2, film: { lv: "goteborg", at: 0.688, secs: 4.8, cam: "front", cars: ["Räv", "Uggla"] }, cap: "story4", str: true },
  { id: "trollhattan", secs: 3.2, film: { lv: "trollhattan", at: 0.005, secs: 4.6, cam: "front", cars: ["Hjort", "Mård"] }, cap: "story5", str: true },
  { id: "bohuslan", secs: 3.6, race: { lv: "bohuslan", car: "Hjort", cam: "chase", at: 0.362, pace: 0.9 }, cap: "bohuslan" },
  { id: "gotakanal", secs: 3.4, film: { lv: "gotakanal", at: 0.547, secs: 4.8, cam: "chase", cars: ["Vildsvin", "Tjäder"], boat: 57 }, cap: "gotakanal" },
  { id: "granna", secs: 3.4, film: { lv: "granna", at: 0.639, secs: 4.8, cam: "front", cars: ["Älg", "Varg"] }, cap: "granna" },
  { id: "cars", secs: 4, menu: { lv: "smaland", car: "Hermelin", taps: [0.9, 1.4, 1.9, 2.4, 2.9, 3.4].map((s) => [s, "#next"]) }, cap: "cars" },
  { id: "garage", secs: 4.6, menu: { lv: "smaland", car: "Varg", taps: [[0.5, "#garageBtn"], [1.1, '[data-tab="look"]'], [1.7, '[data-buy="spoiler"]'], [2.3, '[data-buy="rims"]'], [2.9, '[data-tab="paint"]'], [3.4, '[data-paint="6"]'], [3.9, '[data-paint="3"]']] }, cap: "garage" },
  { id: "oland", secs: 3.4, race: { lv: "oland", car: "Örn", cam: "chase", at: 0.15, pace: 0.9 }, cap: "oland" },
  { id: "tow", secs: 3.2, film: { lv: "gotland", at: "feud", secs: 4.8, cam: "still", from: [9, -5, 1.7], to: [11, 3, 2.6], eye: [0, 0, 1], cars: ["Älg"] }, cap: "story9", str: true },
  { id: "levels", secs: 4, menu: { lv: "roslagen", car: "Hermelin", taps: [0.7, 1.35, 2, 2.65, 3.3].map((s) => [s, "#lNext"]) }, cap: "levels" },
  { id: "haparanda", secs: 3.6, film: { lv: "haparanda", at: 0.424, secs: 5, cam: "chase", cars: ["Svan", "Björn"], ship: 232 }, cap: "haparanda" },
  { id: "kiruna", secs: 3.4, film: { lv: "kiruna", at: 0.2, secs: 4.8, cam: "side", camAt: 0.4, camOff: -8, camUp: 3.4, cars: ["Gulsparv", "Säl"] }, cap: "kiruna" },
  { id: "abisko", secs: 3.2, film: { lv: "abisko", at: 0.1, secs: 4.8, cam: "chase", cars: ["Bäver", "Järv"] }, cap: "intro4", str: true },
  { id: "cup", secs: 4, menu: { lv: "arjeplog", car: "Järv", taps: [[0.6, "#diffBtn"], [1.6, "#cupBtn"], [2.7, '[data-cup="winter"]']] }, cap: "cup" },
  { id: "together", secs: 3.2, film: { lv: "smaland", at: 0.62, secs: 4.8, cam: "drone", cars: ["Falk", "Hermelin", "Järv", "Bäver"] }, cap: "together" },
  { id: "riksgransen", secs: 3.6, race: { lv: "riksgransen", car: "Falk", cam: "chase", at: 0.514, pace: 0.9 }, cap: "story10", str: true },
  { id: "end", card: "end", secs: 3.4, film: { lv: "riksgransen", at: 0.522, secs: 5, cam: "crane", cars: ["Hermelin", "Falk"] } }
];
const PROMO_MAX = 75; // seconds
// the short: under a minute, upright
// where the upright picture is too narrow for what the caption says (the two houses, the balloons, the train, the icebreaker): another camera or place
const SHORT_FILM = { feud: { from: [21, -0.7, 4.2], to: [16, 0.2, 3], eye: [-1, 0, 1.3] }, granna: { cam: "chase", at: 0.631 }, kiruna: { camOff: -22, camUp: 6 }, haparanda: { ship: 241 } };
const SHORT_SCENES = [["title", 2.8], ["feud", 3.8], ["start", 4.8], ["goteborg", 3.4], ["trollhattan", 3.4], ["bohuslan", 4], ["gotakanal", 3.8], ["granna", 3.8],
  ["tow", 3.8], ["haparanda", 4.2], ["kiruna", 3.8], ["abisko", 3.8], ["together", 3.8], ["riksgransen", 4], ["end", 4]]
  .map(([id, secs]) => ({ ...SCENES.find((s) => s.id === id), secs }))
  .map((s) => (SHORT_FILM[s.id] ? { ...s, film: { ...s.film, ...SHORT_FILM[s.id] } } : s));

// The Short of the Caravan Race. `tow` makes a race one of that championship, with these opponents (seed) and everyone's
// caravan; warm: seconds they have driven before the scene begins. view: no HUD, and a camera of its own: `front` rides ahead
// of the first of them looking back, `side` stands beside the road that far ahead of him (ahead, side: metres, up). tip:
// [seconds into the scene, whose caravan (0 the first), which way]: a push that turns it over.
const CARAVAN_SCENES = [
  { id: "hook", secs: 3.4, race: { lv: "smaland", car: "Varg", tow: 33, warm: 4, pace: 0.7, view: { cam: "front", ahead: 9, side: 2.6, up: 1.7 }, tip: [0.9, 0, 1] }, cap: "vanOne" },
  { id: "title", card: "caravan", secs: 2.4, race: { lv: "smaland", car: "Varg", tow: 33, warm: 8, pace: 0.7, view: { cam: "front", ahead: 12, side: -2, up: 2.4 } } },
  { id: "start", secs: 4.8, race: { lv: "smaland", car: "Varg", tow: 33, warm: 3.2, pace: 0.8, cam: "chase" }, cap: "vanYou" },
  { id: "bump", secs: 4, race: { lv: "granna", car: "Lodjur", tow: 7, at: 0.655, warm: 6, pace: 0.7, cam: "chase", tip: [1, 4, 1] }, cap: "vanBump" },
  { id: "hen", secs: 4, race: { lv: "gotland", car: "Lodjur", tow: 21, at: 0.62, warm: 5, pace: 0.55, cam: "chase" }, cap: "vanHen" },
  { id: "fast", secs: 4, race: { lv: "gotland", car: "Älg", tow: 21, at: 0.45, warm: 5, pace: 0.7, view: { cam: "front", ahead: 10, side: -2.4, up: 1.8 }, tip: [0.7, 0, -1] }, cap: "vanFast" },
  { id: "story", secs: 3.8, race: { lv: "dalarna", car: "Älg", tow: 5, at: 0.12, warm: 8, pace: 0.7, view: { cam: "side", ahead: 26, side: -5.6, up: 1.5 } }, cap: "vanStory" },
  { id: "end", card: "end", secs: 3.8, race: { lv: "dalarna", car: "Älg", tow: 5, at: 0.12, warm: 12, pace: 0.7, view: { cam: "front", ahead: 12, side: 2, up: 2.6 } } }
];

// ---------- in the page ----------
// Set up before the game loads: no frames of its own (the script steps and draws), the clocks follow the video, and
// the overlay for captions and cards.
function pageSetup() {
  window.requestAnimationFrame = () => 0;
  let simT = 0;
  const perf0 = performance.now(), DAY = Date.UTC(2026, 5, 20, 14, 0, 0); // midsummer afternoon: the animals' clock
  performance.now = () => perf0 + simT * 1000;
  Date.now = () => DAY + simT * 1000;
  window.videoTime = (tm) => { simT = tm; };
  window.addEventListener("DOMContentLoaded", () => {
    const st = document.createElement("style");
    st.textContent = `
      #promo{position:fixed;inset:0;pointer-events:none;z-index:99;font-family:Rubik,system-ui,sans-serif}
      #promoCap{position:absolute;left:50%;bottom:54px;transform:translateX(-50%);padding:14px 30px;border-radius:16px;
        background:#0b1d33e0;border-left:8px solid #fecc02;color:#fff;font-size:34px;font-weight:800;
        width:max-content;max-width:1200px;box-sizing:border-box;white-space:pre-line;text-align:center;line-height:1.2; /* each sentence a line, and never wider than the picture */
        box-shadow:0 8px 30px #0006}
      #promoCard{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;
        gap:18px;background:radial-gradient(ellipse at center,#0b1d3380,#0b1d33e8);color:#fff;text-align:center}
      #promoCard img{width:170px;height:170px;border-radius:34px;box-shadow:0 10px 30px #0008}
      #promoCard h1{margin:0;font-size:104px;line-height:1.05;font-weight:800;letter-spacing:1px;border-bottom:10px solid #fecc02}
      #promoCard p{margin:0;font-size:34px;font-weight:500;color:#fecc02}
      #promoCard small{font-size:26px;font-weight:500;color:#d6e4f2}
      #promoCard .url{margin-top:10px;padding:10px 28px;border-radius:14px;background:#fecc02;color:#0b1d33;font-size:34px;font-weight:800}
      #promo.race #promoCap{bottom:66px}
      #promo.tall.race #promoCap{bottom:auto;top:22%}
      #promo.menu #promoCap{left:828px;width:max-content;max-width:800px;box-sizing:border-box;white-space:normal;text-align:center;font-size:32px;line-height:1.2} /* beside the menu */
      body.noHud #hud,body.noHud #names,body.noHud #map,body.noHud #codriver,body.noHud #toast{visibility:hidden!important}
      #promoTap{position:absolute;width:44px;height:44px;margin:-22px 0 0 -22px;border-radius:50%;background:#ffffff80;border:3px solid #fff;box-shadow:0 0 12px #0008;box-sizing:border-box;opacity:0}
      #promoFade{position:absolute;inset:0;background:#000;opacity:0}
      #promo.tall #promoCap{white-space:normal;width:84%;box-sizing:border-box;text-align:center;bottom:25%;padding:12px 18px;font-size:28px;line-height:1.2}
      #promo.tall #promoCard{padding:0 30px}
      #promo.tall #promoCard img{width:140px;height:140px;border-radius:28px}
      #promo.tall #promoCard h1{font-size:72px}
      #promo.tall #promoCard p{font-size:28px}
      #promo.tall #promoCard small{font-size:22px}
      #promo.tall #promoCard .url{font-size:26px}
      #introSkip,#introCap,#introPic,#introFade,#introTitle,#tools,#fps,.pad,#rotate,#updateBox{visibility:hidden!important}`;
    document.head.appendChild(st);
    const d = document.createElement("div");
    d.id = "promo";
    d.innerHTML = '<div id="promoCard" hidden></div><div id="promoCap" hidden></div><div id="promoTap"></div><div id="promoFade"></div>';
    document.body.appendChild(d);
  });
  // The sound on the video's clock: AC becomes an OfflineAudioContext whose currentTime is the video's time, timers
  // run on that clock too (pumped every frame), and nodes are never cut off early, since the whole graph is
  // rendered at the end.
  // A scene is recorded on a page of its own, so the sound's clock starts at the scene (base, in video time).
  window.audioSetup = (secs, base) => {
    const OC = new OfflineAudioContext(2, Math.ceil((secs + 1) * 44100), 44100);
    AC = new Proxy(OC, {
      get(o, k) {
        if (k === "currentTime") return simT - base;
        if (k === "state") return "running";
        if (k === "resume" || k === "suspend") return () => Promise.resolve();
        const v = o[k];
        return typeof v === "function" ? v.bind(o) : v;
      }
    });
    const top = OC.createGain(); top.gain.value = 0; top.connect(OC.destination); // the scenes' fades
    master = OC.createGain(); master.connect(top);
    engineBus = OC.createGain(); engineBus.connect(master);
    fxBus = OC.createGain(); fxBus.connect(master);
    EV = null; // the engine's voice is made again on this context
    master.gain.value = 1; engineBus.gain.value = 1; fxBus.gain.value = 1;
    for (const proto of [AudioScheduledSourceNode.prototype, AudioBufferSourceNode.prototype]) {
      for (const k of ["start", "stop"]) if (Object.prototype.hasOwnProperty.call(proto, k)) {
        const f = proto[k];
        proto[k] = function (when, ...rest) { return f.call(this, when === undefined ? simT - base : when, ...rest); };
      }
    }
    AudioNode.prototype.disconnect = function () {};
    const timers = new Map();
    let ids = 1;
    window.setTimeout = (fn, ms = 0) => { const id = ids++; timers.set(id, { at: simT + ms / 1000, fn }); return id; };
    window.setInterval = (fn, ms = 0) => { const id = ids++; timers.set(id, { at: simT + ms / 1000, fn, every: Math.max(ms, 10) / 1000 }); return id; };
    window.clearTimeout = window.clearInterval = (id) => { timers.delete(id); };
    window.audioClock = (tm) => {
      simT = tm;
      for (;;) {
        let id = null, first = null;
        for (const [k, v] of timers) if (v.at <= simT && (!first || v.at < first.at)) { id = k; first = v; }
        if (!first) break;
        if (first.every) first.at += first.every; else timers.delete(id);
        try { first.fn(); } catch (e) { console.error(e.message); }
      }
    };
    window.audioScene = (t0, t1) => {
      const g = top.gain, f = Math.min(0.2, (t1 - t0) / 4);
      g.setValueAtTime(0, t0); g.linearRampToValueAtTime(1, t0 + f);
      g.setValueAtTime(1, t1 - f); g.linearRampToValueAtTime(0, t1);
    };
    // the scene's sound, raw (n samples a channel, interleaved 32-bit floats): it is made louder over the whole video
    window.audioRender = async (n) => {
      const buf = await OC.startRendering(), ch = [buf.getChannelData(0), buf.getChannelData(1)];
      const out = new Float32Array(n * 2);
      for (let i = 0; i < n && i < buf.length; i++) { out[i * 2] = ch[0][i]; out[i * 2 + 1] = ch[1][i]; }
      const bytes = new Uint8Array(out.buffer);
      let bin = "";
      for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
      return btoa(bin);
    };
  };
}

// In the page: start a scene. Leaves whatever the scene before it played (a film, a race), then builds this one.
function startScene([sc, card, cap, t0, t1]) {
  window.audioScene(t0, t1);
  const c = document.getElementById("promoCard"), p = document.getElementById("promoCap");
  c.hidden = !card; c.innerHTML = card || "";
  p.hidden = !cap; p.textContent = cap || "";
  document.getElementById("promo").classList.toggle("race", !!sc.race); // above the HUD's speed and gear
  document.getElementById("promo").classList.toggle("menu", !!sc.menu);
  for (const k in input) input[k] = typeof input[k] === "boolean" ? false : 0;
  if (INTRO) { // the film of the scene before: put away without going back to the menu's track
    introClear(); INTRO = null;
    document.body.classList.remove("inintro"); document.getElementById("intro").hidden = true;
  }
  if (mode !== "menu") { mode = "menu"; st.running = false; countdown = 0; document.getElementById("big").textContent = ""; document.body.classList.add("inmenu"); showPanel("choose"); }
  window.scene = { sc, auto: null, t: 0 };
  if (sc.film) {
    if (sc.film.boat) { const from = Date.now(); canalTime = () => sc.film.boat + (Date.now() - from) / 1000; }
    if (sc.film.ship) { const from = Date.now(); chanTime = () => sc.film.ship + (Date.now() - from) / 1000; }
    openIntro(null, [sc.film]); introReady();
    return;
  }
  if (sc.menu) {
    setCar(CARS.findIndex((d) => d.name === sc.menu.car));
    if (T.key !== sc.menu.lv || level !== sc.menu.lv) setLevel(sc.menu.lv, true); else menuPlace(true);
    SETTINGS.rivalCount = 5; difficultyInfo();
    window.scene.taps = 0;
    return;
  }
  document.body.classList.toggle("noHud", !!(sc.race && sc.race.view));
  const r = sc.race, ci = Math.max(0, CARS.findIndex((d) => d.name === r.car));
  SETTINGS.camera = r.cam || "high";
  if (T.key !== r.lv || level !== r.lv) setLevel(r.lv, true);
  if (carI !== ci) setCar(ci);
  st.best = null; document.getElementById("best").textContent = fmt(null);
  SETTINGS.rivalCount = r.start && r.rivals || 0;
  if (r.tow) return window.startTow(r);
  startRace(true);
  if (r.start) for (let k = 0; k < 84; k++) clock(1 / 60); // the countdown is well on its way, so you also see them drive off
  else { // a flying start somewhere on the lap, in the second lap, at the speed that bend allows
    const road = filmRoad(), i = Math.floor(r.at * M), v = road.vb[i] * (r.pace || 0.9) * 0.9;
    countdown = 0; document.getElementById("big").textContent = ""; st.running = true;
    place(i); st.vx = Math.sin(st.h) * v; st.vz = Math.cos(st.h) * v; st.vf = v;
    if (T.stage) { st.lap = 1; st.half = r.at > 0.5; st.laps = []; st.lapStart = now - r.at * T.len / 28; } // a stage: one run, the clock as far as the place
    else { st.lap = 2; st.half = false; st.laps = [61.3 + r.at * 7]; st.lapStart = now - (r.at * 58 + 4); st.best = st.laps[0]; }
    document.getElementById("best").textContent = fmt(st.best);
    camH = st.h;
    // the camera settles behind the car; nobody sees these, so they are not drawn (each would take as long as a frame)
    stepTreePics(); // taken once, so not while nothing is drawn (or the trees in the distance stay away)
    const draw = renderer.render; renderer.render = () => {};
    try { for (let k = 0; k < 30; k++) { window.sceneDrive(); clock(1 / 60); step(); render(1, 1 / 60); } } finally { renderer.render = draw; }
  }
}

// In the page: a scene of the caravan race (`tow`), from the grid or somewhere on the lap
function startTow(r) {
  let x = r.tow; Math.random = () => ((x = (x * 16807) % 2147483647) - 1) / 2147483646; // the same race every time
  SETTINGS.codriver = "off"; SETTINGS.damage = "off"; cupBegin("caravan"); cupNext = cupRead().run; beginRace(r.lv, ["me"], "");
  const s = window.scene; s.t = 0; s.tip = r.tip;
  if (r.start) { // the camera first settles behind your caravan, or it flies through it
    camH = st.h; stepTreePics(); const draw = renderer.render; renderer.render = () => {};
    try { for (let k = 0; k < 40; k++) render(1, 0.1); } finally { renderer.render = draw; }
    for (let k = 0; k < 84; k++) clock(1 / 60); return;
  }
  countdown = 0; document.getElementById("big").textContent = ""; st.running = true;
  if (r.at) {
    const R = rivalRoad(), L = R.lap || T.len, go = r.at * L, me0 = R.len[st.idx]; let i = 0;
    RIVALS.forEach((q, k) => { q.s += go; q.y = null; rivalAt(q); q.px = q.x; q.py = q.y; q.pz = q.z; q.ph = q.h; clearVan(q); placeVan(q, k); });
    const want = ((me0 + go) % L + L) % L; while (i < M - 2 && R.len[i + 1] < want) i++;
    place(i); straightCaravan();
  }
  camH = st.h; stepTreePics();
  const draw = renderer.render; renderer.render = () => {};
  try { for (let k = 0; k < r.warm * 60; k++) { window.sceneDrive(); clock(1 / 60); step(); if (k % 6 === 0) render(1, 0.1); } } finally { renderer.render = draw; }
  if (!r.view) return;
  // render() sets the race camera with these two: here they go where the scene wants it
  const v = r.view, first = () => RIVALS.reduce((a, b) => (b.lap * 1e5 + b.s > a.lap * 1e5 + a.s ? b : a)), lead = first(), eye = new THREE.Vector3(), look = new THREE.Vector3();
  const road = (q, ahead, side, up, out) => { // a place on the road so far ahead of a car
    const R = rivalRoad(), n = M, L = R.lap || R.len[n - 1]; let i = q.i, want = q.s + ahead - R.len[i];
    while (want > 0 && i < n * 2) { const j = i % n, d = Math.max(0.01, R.len[j + 1] - R.len[j]); if (want < d) break; want -= d; i++; }
    const a = S[i % n], b = S[(i + 1) % n], f = Math.max(0, Math.min(1, want / Math.max(0.01, Math.hypot(b.x - a.x, b.z - a.z)))), g = (k) => a[k] + (b[k] - a[k]) * f;
    const px = g("x") + g("nx") * side, pz = g("z") + g("nz") * side; return out.set(px, Math.max(g("y"), heightAt(px, pz, i % n)) + up, pz);
  };
  const still = v.cam === "side" ? road(lead, v.ahead, v.side, v.up, new THREE.Vector3()) : null;
  camera.position.lerp = function () { return this.copy(still || road(lead, v.ahead, v.side, v.up, eye)); };
  camera.lookAt = function () {
    const p = lead.mesh.group.position, q = lead.van && !lead.van.gone ? lead.van.root.position : p;
    look.set((p.x * 1.4 + q.x * 0.6) / 2, p.y + 1.25, (p.z * 1.4 + q.z * 0.6) / 2); THREE.PerspectiveCamera.prototype.lookAt.call(this, look);
  };
}
// a push that turns a caravan over, when it is time (sceneFrame())
function towTip() {
  const s = window.scene; if (!s.tip || s.t < s.tip[0]) return;
  const q = [...RIVALS].sort((a, b) => b.lap * 1e5 + b.s - a.lap * 1e5 - a.s)[s.tip[1]], v = q.van, k = s.tip[2]; s.tip = null;
  if (vanOn(q)) pushVan(q, Math.cos(v.h) * k, -Math.sin(v.h) * k, v.m * 9, v.x, v.z, 0);
}

// In the page: the autopilot for a race scene. It aims at the road some way ahead (further at speed) and drives at
// the speed the road allows a little ahead (filmRoad() in intro.js), times the scene's pace.
function sceneDrive() {
  const s = window.scene; if (!s || !s.sc.race) return;
  if (!s.road || s.road.lap !== filmRoad().lap) s.road = filmRoad();
  const r = s.sc.race, road = s.road, v = Math.max(4, st.vf || 0), i = st.idx;
  const p = S[(i + Math.round(5 + v * 0.38)) % M];
  let d = Math.atan2(p.x - st.x, p.z - st.z) - st.h; d = Math.atan2(Math.sin(d), Math.cos(d));
  let want = Infinity;
  for (let k = 2; k < 22; k++) want = Math.min(want, road.vb[(i + k) % M]);
  want *= r.pace || 0.9;
  input.steer = Math.max(-1, Math.min(1, d * 2.4 - st.w * 0.25));
  input.gas = !st.running ? 0 : st.vf < want ? 1 : st.vf < want + 2 ? 0.3 : 0;
  input.brake = st.running && st.vf > want + 3 ? Math.min(1, (st.vf - want) / 6) : 0;
  input.hand = false;
}

// In the page: one frame of a scene (f), with its steps
function sceneFrame([f, frames, steps, fades, fade]) {
  const s = window.scene, sc = s.sc;
  if (sc.menu) { // the buttons it is time for, with a dot where they are that fades away
    const at = f * steps / 60, dot = document.getElementById("promoTap"), next = sc.menu.taps[s.taps];
    if (next && at >= next[0]) {
      const b = document.querySelector(next[1]);
      if (!b || b.disabled) throw new Error("no button " + next[1]);
      b.scrollIntoView({ block: "nearest" });
      const q = b.getBoundingClientRect();
      dot.style.left = q.left + q.width / 2 + "px"; dot.style.top = q.top + q.height / 2 + "px";
      s.taps++; b.click();
      ensureWorld(); hideLoading(); // a track picked in the menu is there at once, without its photo
    }
    const past = s.taps ? at - sc.menu.taps[s.taps - 1][0] : 9;
    dot.style.opacity = String(Math.max(0, 1 - past / 0.45)); dot.style.transform = `scale(${1 + past})`;
  }
  for (let i = 0; i < steps; i++) { if (sc.race) window.sceneDrive(); if (s.tip) window.towTip(); s.t += 1 / 60; clock(1 / 60); step(); }
  render(1, steps / 60);
  const k = Math.min(f, frames - 1 - f);
  document.getElementById("promoFade").style.opacity = fades ? String(Math.max(0, 1 - k / fade)) : "0";
}

// ---------- recording ----------
// Every scene starts afresh (its level, cars and camera are its own), so the scenes are recorded side by side, each
// on a page of its own in one of JOBS browsers, and put together at the end: the picture with ffmpeg's concat, the
// sound sample by sample. A page draws one frame at a time and uses little more than one core, so on a computer
// with many cores this is many times faster than one page after another.
async function openGame(browser, lang, secs, base, errors) {
  const page = await browser.newPage({ viewport: { width: SIZE.w, height: SIZE.h }, deviceScaleFactor: SCALE });
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() !== "error" || /fonts\.(googleapis|gstatic)/.test(m.text())) return;
    if (/favicon\.ico/.test((m.location() || {}).url || "") || /manifest\.webmanifest$/.test(page.url())) return; // the light page the storage is set on
    errors.push(m.text());
  });
  await page.addInitScript(pageSetup);
  await page.goto(BASE + "manifest.webmanifest");
  await page.evaluate(([lang, q]) => {
    localStorage.clear();
    localStorage.setItem("rallyt-lang", lang);
    localStorage.setItem("rallyt-intro", "1");
    localStorage.setItem("rallyt-garage", JSON.stringify({ points: 9000, cars: {} })); // something to spend
    localStorage.setItem("rallyt-settings", JSON.stringify({ quality: q, autoQuality: false, smooth: false, fps: false, rivalCount: 0, map: true, sound: true, volume: 80, music: "off", narrator: false })); // (the music comes whole at the end: soundtrack())
  }, [lang, QUAL]);
  await page.goto(BASE + "?lang=" + lang);
  await page.waitForFunction(() => typeof mode !== "undefined" && mode === "menu" && figures && beasts, null, { polling: 100, timeout: 120000 }); // (polling: there are no animation frames, pageSetup())
  await page.evaluate(() => Object.keys(SURFACES).forEach(surface));
  if (GL === "mesa") { // Chromium quietly takes SwiftShader when the libraries are not there
    const by = await page.evaluate(() => { const g = renderer.getContext(), x = g.getExtension("WEBGL_debug_renderer_info"); return String(g.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : g.RENDERER)); });
    if (/swiftshader/i.test(by)) throw new Error("GL=mesa, but it draws with " + by + " (install libegl1 libgles2 libegl-mesa0 libgl1-mesa-dri)");
  }
  await page.evaluate(() => document.fonts.ready);
  if (SHORT) await page.evaluate(() => document.getElementById("promo").classList.add("tall"));
  await page.evaluate(([secs, base]) => window.audioSetup(secs, base), [secs, base]);
  await page.evaluate(`window.sceneDrive = ${sceneDrive}; window.sceneFrameFn = ${sceneFrame}; window.startTow = ${startTow}; window.towTip = ${towTip};`);
  return page;
}

const say = (key, lang) => TEXT[key][lang];
const RATE = 44100; // the sound's samples a second: a whole number a frame at every FPS that divides 60

// What a recorded scene was made from. It is written beside the scene once that is complete, and PART=join takes only
// scenes whose stamp is what it would record itself: no old, half-made or differently sized ones.
const VERSION = /GAME_VERSION = (\d+)/.exec(fs.readFileSync(path.join(ROOT, "js", "settings.js"), "utf8"))[1];
const SCRIPT = require("crypto").createHash("sha256").update(fs.readFileSync(__filename)).digest("hex"); // the texts, the cards, how it films
const stampOf = (j) => JSON.stringify({ scene: j.sc, script: SCRIPT, lang: j.lang, from: j.from, frames: j.frames, FPS, SCALE, SIZE, QUAL, GL, VERSION });
const stampFile = (j) => j.video.replace(/\.mp4$/, ".json");
const recorded = (j) => { try { return fs.readFileSync(stampFile(j), "utf8") === stampOf(j); } catch (_) { return false; } };

// One scene in one language (a job): its frames into job.video, its sound (raw floats) into job.sound
async function recordScene(browser, job) {
  const { sc, lang, frames, from } = job, secs = frames / FPS, errors = [];
  fs.rmSync(stampFile(job), { force: true });
  const page = await openGame(browser, lang, secs, from / FPS, errors);
  const cdp = await page.context().newCDPSession(page);
  // the size again on this connection: without it a newer Chromium gives the frames at the size of the layout, not times SCALE
  await cdp.send("Emulation.setDeviceMetricsOverride", { width: SIZE.w, height: SIZE.h, deviceScaleFactor: SCALE, mobile: false });
  const ff = spawn("ffmpeg", ["-y", "-loglevel", "error", "-f", "image2pipe", "-c:v", "png", "-framerate", String(FPS), "-i", "-",
    "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "17", "-preset", "slow", "-g", String(FPS / 2), "-bf", "2", job.video],
    { stdio: ["pipe", "inherit", "inherit"] });
  const done = new Promise((ok, fail) => { ff.on("error", fail); ff.on("close", (c) => (c === 0 ? ok() : fail(new Error("ffmpeg stopped with " + c)))); });
  const put = (png) => (ff.stdin.write(png) ? null : new Promise((ok) => ff.stdin.once("drain", ok)));
  try {
    const cap = (!sc.cap ? "" : sc.str ? await page.evaluate((k) => t(k), sc.cap) : say(sc.cap, lang)).replace(/\. /g, ".\n");
    const card = sc.card === "title" ? await titleCard(page) : sc.card === "end" ? endCard(lang) : sc.card === "caravan" ? await caravanCard(page) : "";
    await page.evaluate(([tm]) => window.videoTime(tm), [from / FPS]);
    await page.evaluate(`(${startScene})(${JSON.stringify([sc, card, cap, 0, secs])})`);
    for (let f = 0; f < frames; f++) {
      const tm = (from + f) / FPS;
      await page.evaluate(([tm, args]) => { window.videoTime(tm); window.audioClock(tm); window.sceneFrameFn(args); },
        [tm, [f, frames, STEPS_PER_FRAME, true, FADE]]);
      // straight from the browser (Playwright's screenshot does more than a video needs), PNG made for speed
      const shot = await cdp.send("Page.captureScreenshot", { format: "png", optimizeForSpeed: true });
      const png = Buffer.from(shot.data, "base64");
      if (f === 0 || f === frames - 1) { // the size it says it is, and the page still draws at that sharpness
        const w = png.readUInt32BE(16), h = png.readUInt32BE(20), ratio = await page.evaluate(() => devicePixelRatio);
        if (w !== SIZE.w * SCALE || h !== SIZE.h * SCALE || ratio !== SCALE) throw new Error(`a frame of ${w}×${h} at ratio ${ratio}, not ${SIZE.w * SCALE}×${SIZE.h * SCALE} (${lang}, ${sc.id})`);
      }
      await put(png);
    }
    ff.stdin.end();
    await done;
    if (job.sound) fs.writeFileSync(job.sound, Buffer.from(await page.evaluate((n) => window.audioRender(n), frames * RATE / FPS), "base64"));
    if (errors.length) throw new Error(`errors in the page (${lang}, ${sc.id}):\n` + errors.join("\n"));
    fs.writeFileSync(stampFile(job), stampOf(job));
  } finally {
    if (ff.exitCode === null) ff.kill();
    await page.close();
  }
}

// The music under the whole video: the game's own race piece (MUSIC_PIECES in js/audio.js), played in a page into an
// OfflineAudioContext of the video's length, with a fade at both ends; interleaved floats with their peak at 1.
const MUSIC_MIX = 0.32; // how loud the music lies under the game's sound, whose peak is at 0.89
async function soundtrack(secs) {
  const browser = await chromium.launch(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {});
  try {
    const page = await browser.newPage();
    await page.setContent("<!DOCTYPE html><title>music</title>");
    await page.addScriptTag({ content: "const SETTINGS = { music: 'always', musicVol: 100 };" });
    await page.addScriptTag({ path: path.join(ROOT, "js", "audio.js") });
    const b64 = await page.evaluate(async ([secs, rate]) => {
      AC = new OfflineAudioContext(2, Math.ceil(secs * rate), rate); master = AC.createGain(); master.connect(AC.destination);
      const P = MUSIC_PIECES.drive, bar = 60 / P.bpm * P.beats;
      musicBus().out.gain.value = 1;
      for (let at = 0.05; at < secs; at += bar) musicBar(P, at);
      const buf = await AC.startRendering(), ch = [buf.getChannelData(0), buf.getChannelData(1)], n = buf.length, out = new Float32Array(n * 2);
      let peak = 0;
      for (let i = 0; i < n; i++) for (const c of [0, 1]) peak = Math.max(peak, Math.abs(ch[c][i]));
      for (let i = 0; i < n; i++) {
        const tm = i / rate, fade = Math.min(1, tm / 0.6, (secs - tm) / 2.5);
        for (const c of [0, 1]) out[i * 2 + c] = ch[c][i] / (peak || 1) * Math.max(0, fade);
      }
      const bytes = new Uint8Array(out.buffer); let bin = "";
      for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
      return btoa(bin);
    }, [secs, RATE]);
    const b = Buffer.from(b64, "base64");
    return new Float32Array(b.buffer, b.byteOffset, b.length / 4);
  } finally { await browser.close(); }
}

// One language's scenes put together: the picture (no new encoding), and the sound made louder as a whole, with the
// music under it
function assemble(tmp, jobs, name, lang, music) {
  const list = path.join(tmp, `${lang}.txt`), video = path.join(tmp, `${lang}.mp4`), wav = path.join(tmp, `${lang}.wav`);
  fs.writeFileSync(list, jobs.map((j) => `file '${j.video}'`).join("\n") + "\n");
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", list, "-c", "copy", video]);
  const parts = jobs.map((j) => { const b = fs.readFileSync(j.sound); return new Float32Array(b.buffer, b.byteOffset, b.length / 4); });
  let peak = 0;
  for (const p of parts) for (let i = 0; i < p.length; i++) peak = Math.max(peak, Math.abs(p[i]));
  if (!(peak > 0.005)) throw new Error("the sound track is silent");
  // the game plays softly (it shares the speakers with everything else); a video may be louder: peak at -1 dB
  const n = parts.reduce((k, p) => k + p.length, 0), mixed = new Float32Array(n);
  let o0 = 0, top = 0;
  for (const p of parts) for (let i = 0; i < p.length; i++, o0++) {
    mixed[o0] = p[i] * Math.min(16, 0.89 / peak) + (music && o0 < music.length ? music[o0] * MUSIC_MIX : 0);
    top = Math.max(top, Math.abs(mixed[o0]));
  }
  const gain = Math.min(1, 0.89 / top); // the two together still peak at -1 dB
  const out = Buffer.alloc(44 + n * 2);
  out.write("RIFF", 0); out.writeUInt32LE(36 + n * 2, 4); out.write("WAVEfmt ", 8); out.writeUInt32LE(16, 16);
  out.writeUInt16LE(1, 20); out.writeUInt16LE(2, 22); out.writeUInt32LE(RATE, 24); out.writeUInt32LE(RATE * 4, 28);
  out.writeUInt16LE(4, 32); out.writeUInt16LE(16, 34); out.write("data", 36); out.writeUInt32LE(n * 2, 40);
  for (let i = 0, o = 44; i < n; i++, o += 2) out.writeInt16LE(Math.round(Math.max(-1, Math.min(1, mixed[i] * gain)) * 32767), o);
  fs.writeFileSync(wav, out);
  console.log(`  ${lang} sound: peak ${peak.toFixed(3)}, raised ${(20 * Math.log10(Math.min(16, 0.89 / peak))).toFixed(1)} dB${music ? ", with the music under it" : ""}`);
  encode(tmp, video, wav, path.join(OUT, `${name}-${lang}.mp4`));
  silent(tmp, video, path.join(OUT, `${name}-${lang}-silent.mp4`));
}

// the video and the sound become an MP4, made next to it first so a failed run never spoils the one there
function encode(tmp, video, wav, file) {
  const part = path.join(tmp, "out.mp4");
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", video, "-i", wav,
    "-map", "0:v", "-map", "1:a", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-shortest", "-movflags", "+faststart", part]);
  fs.copyFileSync(part, file);
  console.log("Video:", path.relative(ROOT, file), `(${(fs.statSync(file).size / 1e6).toFixed(1)} MB)`);
}
function silent(tmp, video, file) {
  const part = path.join(tmp, "silent.mp4");
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", video, "-map", "0:v", "-c:v", "copy", "-an", "-movflags", "+faststart", part]);
  fs.copyFileSync(part, file);
  console.log("Video:", path.relative(ROOT, file), `(${(fs.statSync(file).size / 1e6).toFixed(1)} MB, no sound)`);
}

async function titleCard(page) {
  const tag = await page.evaluate(() => t("introTag"));
  return `<img src="${ICON}" alt=""><h1>Svenska Rallyt</h1><p>${tag}</p>`;
}
async function caravanCard(page) { return `<img src="${ICON}" alt=""><h1 style="font-size:62px">${await page.evaluate(() => t("cup_caravan"))}</h1><p>Svenska Rallyt</p>`; }
function endCard(lang) {
  return `<img src="${ICON}" alt=""><h1>Svenska Rallyt</h1><p>${TEXT.free[lang]}</p><small>${TEXT.where[lang]}</small><div class="url">${URL_TEXT}</div>`;
}

const clockText = (s) => (s < 90 ? `${Math.round(s)} s` : `${Math.round(s / 60)} min`);

async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  const only = process.env.SCENE, langs = (process.env.LANGS || "en,nl,sv").split(",");
  const name = CARAVAN ? "rallyt-caravan" : SHORT ? "rallyt-short" : "rallyt-promo";
  const all = CARAVAN ? CARAVAN_SCENES : SHORT ? SHORT_SCENES : SCENES.filter((s) => !s.short);
  if (only && !all.some((s) => s.id === only)) throw new Error("no scene " + only + "; there are " + all.map((s) => s.id).join(", "));
  const frames = all.map((s) => Math.round(s.secs * FPS)), total = frames.reduce((a, b) => a + b, 0);
  if (SHORT && !only && total / FPS >= 60) throw new Error(`the short is ${total / FPS} s, a minute or more`);
  if (!SHORT && !only && total / FPS > PROMO_MAX) throw new Error(`the promo is ${total / FPS} s, more than ${PROMO_MAX}`);
  const part = process.env.PART || "", join = part === "join", share = /^([1-9]\d*)\/([1-9]\d*)$/.exec(part);
  if (part && (only || !(join || share && +share[1] <= +share[2]))) throw new Error("PART must be like 2/9, or join, and not with SCENE");
  if (part && !process.env.PARTS) throw new Error("PART needs PARTS, the folder for the scenes");
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "rallyt-video-"));
  const keep = part ? path.resolve(process.env.PARTS) : tmp; // where the recorded scenes go
  fs.mkdirSync(keep, { recursive: true });
  let jobs = [];
  for (const lang of only ? [langs[0]] : langs) {
    let from = 0;
    all.forEach((sc, i) => {
      if (!only || sc.id === only) jobs.push({ sc, lang, i, from, frames: frames[i],
        video: path.join(keep, `${name}-${lang}-${i}.mp4`), sound: only ? null : path.join(keep, `${name}-${lang}-${i}.f32`) });
      from += frames[i];
    });
  }
  const finish = async () => {
    const music = await soundtrack(total / FPS);
    for (const lang of langs) assemble(tmp, jobs.filter((j) => j.lang === lang).sort((a, b) => a.i - b.i), name, lang, music);
  };
  if (join) {
    try {
      const gone = jobs.filter((j) => !recorded(j));
      if (gone.length) throw new Error("not recorded (or not completely, or with other settings): " + gone.map((j) => `${j.lang} ${j.sc.id}`).join(", "));
      await finish();
    } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
    return;
  }
  if (share) { // the longest scenes first, each to the share with the least to draw so far
    const sums = Array(+share[2]).fill(0), mine = [];
    for (const j of jobs.slice().sort((a, b) => b.frames - a.frames)) {
      const k = sums.indexOf(Math.min(...sums));
      sums[k] += j.frames;
      if (k === share[1] - 1) mine.push(j);
    }
    jobs = mine;
    if (!jobs.length) { console.log(`nothing to record in part ${part}`); fs.rmSync(tmp, { recursive: true, force: true }); return; }
  }
  const JOBS = Math.max(1, Math.min(jobs.length, +process.env.JOBS || Math.min(8, Math.round(os.cpus().length * 0.75))));
  const work = jobs.reduce((k, j) => k + j.frames, 0);
  console.log(`${name}: ${(only ? [langs[0]] : langs).join(", ")}, ${only ? "scene " + only : (total / FPS).toFixed(1) + " s"}${share ? `, part ${part} (${jobs.map((j) => j.sc.id).join(", ")})` : ""} at ${FPS} fps, ` +
    `${SIZE.w * SCALE}×${SIZE.h * SCALE}: ${work} frames, ${JOBS} at a time`);
  const server = spawn(process.execPath, [path.join(__dirname, "serve.js"), String(PORT)], { stdio: "ignore" });
  const args = ["--use-gl=angle", "--use-angle=" + (GL === "mesa" ? "gl-egl" : "swiftshader"), "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"];
  const browsers = [];
  try {
    for (let k = 0; k < 50; k++) { try { await fetch(BASE); break; } catch (_) { await new Promise((ok) => setTimeout(ok, 100)); } }
    const t0 = Date.now(), queue = jobs.slice().sort((a, b) => b.frames - a.frames); // the longest first, so none is left alone at the end
    let made = 0, failed = null;
    const worker = async () => {
      const browser = await chromium.launch({ args, ...(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {}) });
      browsers.push(browser); // each its own browser: its own drawing process
      for (let job; !failed && (job = queue.shift());) {
        try { await recordScene(browser, job); } catch (e) { failed = failed || e; break; }
        made += job.frames;
        const s = (Date.now() - t0) / 1000;
        console.log(`  ${job.lang} ${job.sc.id}: ${job.frames} frames; ${Math.round(100 * made / work)}% after ${clockText(s)}` +
          (made < work ? `, about ${clockText(s * (work - made) / made)} to go` : ""));
      }
    };
    await Promise.all(Array.from({ length: JOBS }, worker));
    if (failed) throw failed;
    if (only) {
      const sheet = path.join(OUT, `sheet-${CARAVAN ? "caravan-" : SHORT ? "short-" : ""}${only}.jpg`);
      execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", jobs[0].video,
        "-vf", `select='not(mod(n\\,${Math.max(1, FPS / 2)}))',scale=${SHORT ? "180:320" : "426:240"},tile=${SHORT ? "6x2" : "3x4"}`, "-frames:v", "1", sheet]);
      console.log("Contact sheet:", path.relative(ROOT, sheet));
    } else if (!share) await finish();
  } finally {
    try { await Promise.all(browsers.map((b) => b.close())); } finally { server.kill(); fs.rmSync(tmp, { recursive: true, force: true }); }
  }
}

// tools/film.js records the intro and the outro with the same pages and clocks
module.exports = { openGame, recordScene, sceneDrive, FPS, SCALE, SIZE, QUAL, GL, RATE, BASE, PORT };
if (require.main === module) main().catch((e) => { console.error(e); process.exitCode = 1; });
