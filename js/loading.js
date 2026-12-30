// @license magnet:?xt=urn:btih:1f739d935676111cfff4b4693e3816e664797050&dn=gpl-3.0.txt GPL-3.0
// Svenska Rallyt: the loading screen, and work that is done ahead while nothing is happening. This file is loaded
// right after its element in index.html, before all others, so there is a picture while the rest comes in.

// The picture of a level (icons/scenes/, made in the game itself by tools/scenes.js); "feud" is the one at the start.
// The small ones (1200 wide) go along for offline play; a big or sharp screen gets those in big/ (2880 wide, enough for
// 2560 × 1440), unless the player saves data or the line is slow. Offline sw.js gives the small one in its place.
function bigPics() {
  const line = navigator.connection || {};
  return Math.max(innerWidth, innerHeight * 2) * devicePixelRatio > 1300 && !line.saveData && !/2g|3g/.test(line.effectiveType || "");
}
const BIG_PICS = bigPics() ? "big/" : ""; // once: the pictures fetched ahead are then the ones that are shown
const scenePic = (key) => `icons/scenes/${BIG_PICS}${typeof ownScene === "function" ? ownScene(key) : key}.webp`; // (your own track, js/own.js: that of one like it)
const loadEl = (id) => document.getElementById(id);

// "all": the whole screen, with a title and a bar; "scene": only the picture, behind the menu, while the track you
// pick is being built
function showLoading(how, key, title, sub) {
  const box = loadEl("loading"); if (!box) return;
  const src = scenePic(key), pic = loadEl("loadPic"), seen = !box.hidden && !box.classList.contains("away");
  if (pic.getAttribute("src") !== src) {
    // going through the tracks: the picture before stays underneath while the new one fades in over it
    for (const o of box.querySelectorAll(".loadOld")) o.remove();
    if (seen && how === "scene" && pic.complete && pic.naturalWidth) {
      const old = pic.cloneNode(); old.removeAttribute("id"); old.className = "loadOld"; pic.before(old);
    }
    pic.setAttribute("src", src);
    pic.classList.remove("in"); // and faded in once it is there
    const show = () => { if (pic.getAttribute("src") === src) pic.classList.add("in"); };
    if (pic.decode) pic.decode().then(show, show); else show();
  }
  box.className = how; box.hidden = false;
  if (how !== "all") return;
  loadEl("loadTitle").textContent = title || "Svenska Rallyt";
  loadEl("loadSub").textContent = sub || "";
  loadEl("loadTip").textContent = typeof t === "function" ? t("loadTip" + (1 + Math.floor(Math.random() * 8))) : "";
  loadBar(0);
}
function loadBar(k) { const b = loadEl("loadBar"); if (b) b.style.transform = `scaleX(${Math.max(0.04, Math.min(1, k))})`; }
function hideLoading() {
  const box = loadEl("loading"); if (!box || box.hidden || box.classList.contains("away")) return;
  box.classList.add("away"); // fades out (game.css), and lets every tap through at once
  setTimeout(() => { if (box.classList.contains("away")) box.hidden = true; }, 450);
}
// after the browser has drawn what is on the page now (a tab in the background draws nothing: then after a moment)
function painted() {
  return new Promise((done) => { requestAnimationFrame(() => setTimeout(done, 0)); setTimeout(done, 250); });
}
// what is being downloaded (look.js), and waiting for it, but never longer than ms: whatever is late comes in later
const COMING = new Set();
function coming(im) { const p = new Promise((done) => { im.addEventListener("load", done); im.addEventListener("error", done); }); COMING.add(p); p.then(() => COMING.delete(p)); }
const arrived = (ms) => Promise.race([Promise.all([...COMING]), new Promise((done) => setTimeout(done, ms))]);

// Work for a quiet moment: one piece at a time, while the browser has nothing better to do, and never while driving.
const CHORES = [];
let choring = false;
// soon: what a click of the player's may need next (the next car), before the rest
function chore(fn, soon) { if (!CHORES.includes(fn)) CHORES[soon ? "unshift" : "push"](fn); if (!choring) { choring = true; nextChore(); } }
function nextChore() {
  const go = () => {
    if (!CHORES.length) { choring = false; return; }
    // (nor while a track is laid under its photo: that waits for the card, and work here would only hold it up)
    if (typeof mode !== "undefined" && (["race", "watch", "intro", "load"].includes(mode) || !worldOk || covered)) { setTimeout(nextChore, 700); return; }
    try { CHORES.shift()(); } catch (_) { /* it is only work ahead: done again when it is needed */ }
    nextChore();
  };
  if (typeof requestIdleCallback === "function") requestIdleCallback(go, { timeout: 1000 }); else setTimeout(go, 120);
}

// at once, while the game starts: the two neighbours, Göteborg against Trollhättan (js/feud.js)
showLoading("all", "feud");
// @license-end
