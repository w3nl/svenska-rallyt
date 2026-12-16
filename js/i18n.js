// @license magnet:?xt=urn:btih:1f739d935676111cfff4b4693e3816e664797050&dn=gpl-3.0.txt GPL-3.0
// Svenska Rallyt: the game's languages, Dutch (nl-NL), English (en-GB) and Swedish (sv-SE).
// Every text the player sees is a key in STR, looked up with t(key, vars). HTML elements carry
// data-i18n (text), data-i18n-ph (placeholder) or data-i18n-aria (aria-label); applyLang() fills them.

const LANGS = { nl: "nl-NL", en: "en-GB", sv: "sv-SE" };

function pickLang() {
  const q = new URLSearchParams(location.search).get("lang");
  if (q && LANGS[q]) { try { localStorage.setItem("rallyt-lang", q); } catch (_) {} return q; }
  try { const s = localStorage.getItem("rallyt-lang"); if (s && LANGS[s]) return s; } catch (_) {}
  for (const l of navigator.languages || [navigator.language || ""]) {
    const k = String(l).slice(0, 2).toLowerCase();
    if (k === "nl" || k === "sv") return k;
    if (k === "en") return "en";
  }
  return "en";
}
let LANG = pickLang();

const STR = {
  lap: { nl: "Ronde", en: "Lap", sv: "Varv" },
  position: { nl: "Positie", en: "Position", sv: "Placering" },
  time: { nl: "Tijd", en: "Time", sv: "Tid" },
  bestLap: { nl: "Beste ronde", en: "Best lap", sv: "Bästa varv" },
  kmh: { nl: "km/u", en: "km/h", sv: "km/h" },
  go: { nl: "GO!", en: "GO!", sv: "KÖR!" },
  reset: { nl: "↺ Terug op de weg", en: "↺ Back on the road", sv: "↺ Tillbaka på vägen" },
  pauseBtn: { nl: "Pauze", en: "Pause", sv: "Paus" },
  left: { nl: "Links", en: "Left", sv: "Vänster" },
  right: { nl: "Rechts", en: "Right", sv: "Höger" },
  hand: { nl: "HAND", en: "HAND", sv: "HAND" },
  brake: { nl: "REM", en: "BRAKE", sv: "BROMS" },
  gas: { nl: "GAS", en: "GAS", sv: "GAS" },
  summer: { nl: "☀ Zomer", en: "☀ Summer", sv: "☀ Sommar" },
  winter: { nl: "❄ Winter", en: "❄ Winter", sv: "❄ Vinter" },
  sommar: { nl: "Zomer", en: "Summer", sv: "Sommar" },
  vinter: { nl: "Winter", en: "Winter", sv: "Vinter" },
  prevCar: { nl: "Vorige auto", en: "Previous car", sv: "Föregående bil" },
  nextCar: { nl: "Volgende auto", en: "Next car", sv: "Nästa bil" },
  statAcc: { nl: "Acceleratie", en: "Acceleration", sv: "Acceleration" },
  statTop: { nl: "Topsnelheid", en: "Top speed", sv: "Toppfart" },
  statGrip: { nl: "Grip", en: "Grip", sv: "Väggrepp" },
  statSteer: { nl: "Sturen", en: "Steering", sv: "Styrning" },
  spec: { nl: "{kmh} km/u · 0-100 in {t} s", en: "{kmh} km/h · 0-100 in {t} s", sv: "{kmh} km/h · 0–100 på {t} s" },
  start: { nl: "Start", en: "Start", sv: "Starta" },
  startAll: { nl: "Start de race voor iedereen", en: "Start the race for everyone", sv: "Starta loppet för alla" },
  together: { nl: "Samen racen", en: "Race together", sv: "Kör tillsammans" },
  yourName: { nl: "Jouw naam", en: "Your name", sv: "Ditt namn" },
  player: { nl: "Speler", en: "Player", sv: "Spelare" },
  mpHelp: {
    nl: "Maak een kamer en stuur de code of link naar je medespelers. Iedereen in dezelfde kamer rijdt samen, rechtstreeks van browser naar browser.",
    en: "Create a room and send the code or link to your friends. Everyone in the same room races together, straight from browser to browser.",
    sv: "Skapa ett rum och skicka koden eller länken till dina vänner. Alla i samma rum kör tillsammans, direkt från webbläsare till webbläsare."
  },
  roomCode: { nl: "Kamercode", en: "Room code", sv: "Rumskod" },
  join: { nl: "Doe mee", en: "Join", sv: "Gå med" },
  newRoom: { nl: "Nieuwe kamer maken", en: "Create a new room", sv: "Skapa ett nytt rum" },
  room: { nl: "Kamer", en: "Room", sv: "Rum" },
  copyLink: { nl: "Kopieer uitnodigingslink", en: "Copy invitation link", sv: "Kopiera inbjudningslänk" },
  copied: { nl: "Gekopieerd ✓", en: "Copied ✓", sv: "Kopierad ✓" },
  leave: { nl: "Kamer verlaten", en: "Leave room", sv: "Lämna rummet" },
  you: { nl: "jij", en: "you", sv: "du" },
  ctlKeys: {
    nl: "Pijltjes of WASD · spatie = handrem · R = terug op de weg · Esc = pauze",
    en: "Arrows or WASD · Space = handbrake · R = back on the road · Esc = pause",
    sv: "Piltangenter eller WASD · mellanslag = handbroms · R = tillbaka på vägen · Esc = paus"
  },
  ctlPad: {
    nl: "Stuur met de stick · RT = gas · LT = rem · B = handrem · Y = terug op de weg · ◀ ▶ kies auto · ▲ ▼ seizoen · A = start",
    en: "Steer with the stick · RT = gas · LT = brake · B = handbrake · Y = back on the road · ◀ ▶ choose a car · ▲ ▼ season · A = start",
    sv: "Styr med spaken · RT = gas · LT = broms · B = handbroms · Y = tillbaka på vägen · ◀ ▶ välj bil · ▲ ▼ årstid · A = starta"
  },
  ctlTouch: { nl: "Houd je telefoon liggend en gebruik de knoppen.", en: "Hold your phone sideways and use the buttons.", sv: "Håll telefonen på tvären och använd knapparna." },
  paused: { nl: "Pauze", en: "Paused", sv: "Paus" },
  pauseNote: { nl: "Bij samen racen loopt de race gewoon door.", en: "When racing together, the race keeps going.", sv: "När ni kör tillsammans fortsätter loppet." },
  resume: { nl: "Verder", en: "Continue", sv: "Fortsätt" },
  toMenu: { nl: "Naar het menu", en: "To the menu", sv: "Till menyn" },
  finish: { nl: "Finish!", en: "Finish!", sv: "Mål!" },
  stillRacing: { nl: "Nog onderweg: {names}", en: "Still racing: {names}", sv: "Kör fortfarande: {names}" },
  yourLaps: { nl: "Jouw rondes: {laps}", en: "Your laps: {laps}", sv: "Dina varv: {laps}" },
  bestEver: { nl: "Beste ronde ooit op deze baan:", en: "Best lap ever on this track:", sv: "Bästa varv någonsin på den här banan:" },
  bestLapSmall: { nl: "beste ronde {t}", en: "best lap {t}", sv: "bästa varv {t}" },
  connecting: { nl: "Verbinden…", en: "Connecting…", sv: "Ansluter…" },
  noLib: { nl: "Kan de P2P-bibliotheek niet laden (geen internet?)", en: "Cannot load the P2P library (no internet?)", sv: "Kan inte ladda P2P-biblioteket (inget internet?)" },
  noRtc: { nl: "Deze browser kan geen WebRTC", en: "This browser cannot do WebRTC", sv: "Den här webbläsaren klarar inte WebRTC" },
  joinFailed: { nl: "Verbinden mislukt", en: "Could not connect", sv: "Anslutningen misslyckades" },
  language: { nl: "Taal", en: "Language", sv: "Språk" }
};

// a car's or a season's own text: an object with nl/en/sv
const tx = (o) => (o && typeof o === "object" ? o[LANG] || o.en : String(o || ""));

function t(key, vars) {
  const e = STR[key];
  let s = e ? e[LANG] || e.en : key;
  if (vars) for (const k in vars) s = s.split("{" + k + "}").join(vars[k]);
  return s;
}

// decimals: a comma in Dutch and Swedish, a point in English
function num(n, digits) { const s = n.toFixed(digits); return LANG === "en" ? s : s.replace(".", ","); }

function applyLang() {
  document.documentElement.lang = LANGS[LANG];
  document.querySelectorAll("[data-i18n]").forEach((el) => { el.textContent = t(el.dataset.i18n); });
  document.querySelectorAll("[data-i18n-ph]").forEach((el) => { el.placeholder = t(el.dataset.i18nPh); });
  document.querySelectorAll("[data-i18n-aria]").forEach((el) => { el.setAttribute("aria-label", t(el.dataset.i18nAria)); });
  document.querySelectorAll("#langs button").forEach((b) => b.classList.toggle("on", b.dataset.lang === LANG));
}

function setLang(l) {
  if (!LANGS[l]) return;
  LANG = l;
  try { localStorage.setItem("rallyt-lang", l); } catch (_) {}
  applyLang();
  if (typeof onLangChange === "function") onLangChange();
}
// @license-end
