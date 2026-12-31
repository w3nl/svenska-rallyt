// @license magnet:?xt=urn:btih:1f739d935676111cfff4b4693e3816e664797050&dn=gpl-3.0.txt GPL-3.0
// Svenska Rallyt: photo mode (mode "photo"). The race stands still (paused, or looking back at it: replay.js) and the free
// camera (freeCam in main.js) flies round it, slower and lower than a spectator's, with a zoom. The picture is drawn once
// more, larger and without anything of the page over it, and goes to your own device: nothing is sent.

const PHOTO_WIDE = 2560, PHOTO_WIDE_TOUCH = 1920; // pixels of the picture's longest side
const PHOTO_FOV = [18, 80], PHOTO_PACE = 0.3, PHOTO_LOW = 0.4; // the zoom in degrees, how fast it flies next to a spectator's camera, how near the ground
let photo = null; // { from: "pause" or "intro", fov, busy, thrift }

const photoCan = () => (mode === "pause" && !netOn() && !st.sunk) || (replaying() && !INTRO.wait);
function openPhoto() {
  if (photo || !photoCan()) return;
  photo = { from: mode, fov: Math.round(camera.fov), busy: false }; mode = "photo"; showPanel(null); toggleFreeCam(true);
  document.body.classList.add("photo"); opt("photoBar", (el) => (el.hidden = false)); opt("photoZoom", (el) => (el.value = photoZoom())); photoSay("");
}
function closePhoto() {
  if (!photo) return; const from = photo.from; photo = null; toggleFreeCam(false); mode = from;
  document.body.classList.remove("photo"); opt("photoBar", (el) => (el.hidden = true)); last = performance.now();
  if (from === "pause") { showPanel("pauseCard"); opt("photoBtn", (b) => b.focus()); }
}
// the zoom's slider: 0 wide … 100 near
const photoZoom = () => Math.round((PHOTO_FOV[1] - photo.fov) / (PHOTO_FOV[1] - PHOTO_FOV[0]) * 100);
function photoSay(txt) { opt("photoNote", (el) => { el.textContent = txt || t("photoHint_" + (document.body.dataset.dev || "keys")); }); }

// drawn once larger and whole (no fewer pixels, nothing left out), and read before the browser clears it
function photoShoot() {
  const ratio = renderer.getPixelRatio(), pace0 = paceScale, thrift0 = thrift, long = Math.max(innerWidth, innerHeight);
  try {
    paceScale = 1; thrift = 0; renderer.setPixelRatio(Math.max(ratio, (matchMedia("(pointer: coarse)").matches ? PHOTO_WIDE_TOUCH : PHOTO_WIDE) / long));
    render(1, 0); return new Promise((done) => renderer.domElement.toBlob(done, "image/jpeg", 0.92));
  } finally { paceScale = pace0; thrift = thrift0; renderer.setPixelRatio(ratio); render(1, 0); }
}
async function takePhoto() {
  if (!photo || photo.busy) return; const p = photo; p.busy = true; sfx("tick");
  let said = "photoFail";
  try {
    const blob = await photoShoot(), day = new Date(), two = (n) => String(n).padStart(2, "0");
    if (blob) said = await photoKeep(blob, `svenska-rallyt-${level}-${day.getFullYear()}${two(day.getMonth() + 1)}${two(day.getDate())}-${two(day.getHours())}${two(day.getMinutes())}${two(day.getSeconds())}.jpg`);
  } catch (_) { /* no memory for it, or the browser refused */ }
  p.busy = false; if (photo === p) photoSay(said && t(said));
}
// in the Android app into the device's pictures, on a phone the share sheet (there you save it or send it on), else a download.
// Gives what to say: a key of STR, or nothing
async function photoKeep(blob, name) {
  if (window.RallytApp && RallytApp.photo) {
    const data = await new Promise((done, no) => { const r = new FileReader(); r.onload = () => done(String(r.result)); r.onerror = no; r.readAsDataURL(blob); });
    return RallytApp.photo(name, data.slice(data.indexOf(",") + 1)) ? "photoSaved" : "photoFail";
  }
  if (navigator.share && matchMedia("(pointer: coarse)").matches) {
    const files = [new File([blob], name, { type: blob.type })];
    if (navigator.canShare && navigator.canShare({ files })) try { await navigator.share({ files }); return ""; } catch (e) { if (e && e.name === "AbortError") return ""; } // you changed your mind; else download it
  }
  const a = document.createElement("a"), url = URL.createObjectURL(blob); a.href = url; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 10000);
  return "photoSaved";
}
// @license-end
