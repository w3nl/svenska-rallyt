// What does each picture quality cost, and which part of the picture costs most? Puts your car on a few places of a few
// levels, driving as in a race, draws the same moment at every quality, and once more with one part left out at a time.
//
// Usage: npm run quality [-- low mid high ultra] [--at dalsland:0.242,smaland:0.3]
// A place is a level and how far along its road (0…1). PW_CHROMIUM=/path/to/chrome as for the tests; GL=mesa draws with
// the computer's own graphics card (Linux), else everything is drawn in software. OUT=DIR also keeps the pictures.
//
// Draw calls and triangles are the same on every computer. The milliseconds only compare within one run, and software
// drawing makes pixels and triangles look dearer, and draw calls cheaper, than they are on a graphics card. Which places and
// how to read it: docs/performance.md.
const path = require("path"), fs = require("fs"), { spawn } = require("child_process");
const ROOT = path.join(__dirname, ".."), PORT = +(process.env.PORT || 4196);
const args = process.argv.slice(2), at = args.indexOf("--at");
const PLACES = (at >= 0 ? args.splice(at, 2)[1] : "dalsland:0.242,smaland:0.3,torsby:0.405,goteborg:0.1").split(",").map((p) => { const [level, u] = p.split(":"); return { level, u: +u }; });
const STEPS = args.length ? args : ["low", "mid", "high", "ultra"];

// in the page: draws one place at the quality that is set, whole and with each part left out
function measure({ level, u, keep }) {
  window.requestAnimationFrame = () => 0; window.pollInput = () => {};
  const I = renderer.info, gl = renderer.getContext(), px = new Uint8Array(4), done = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
  I.autoReset = false; setLevel(level, true); needWorld(); Math.random = ownRnd(12345); beginRace(level, ["me"], ""); countdown = 0; st.running = true; setThrift(0);
  const i = Math.floor(u * M), s = S[i], put = () => { st.x = s.x; st.z = s.z; st.idx = i; st.y = heightAt(s.x, s.z, i); st.h = Math.atan2(S[i + 1].x - s.x, S[i + 1].z - s.z); st.vf = 24; st.vx = Math.sin(st.h) * 24; st.vz = Math.cos(st.h) * 24; };
  // the opponents just ahead, as in a race
  RIVALS.forEach((r, k) => { r.s = rivalRoad().len[i] + 12 + 14 * k; rivalAt(r); r.px = r.x; r.py = r.y; r.pz = r.z; r.ph = r.h; });
  const frame = () => { put(); render(1, 1 / 60); }, draw = renderer.render;
  renderer.render = () => {}; put(); camH = st.h; for (let k = 0; k < 90; k++) frame(); renderer.render = draw; // the camera comes to rest
  // three pictures at a time, because the reflection is drawn once in three; the quickest of a few counts
  const time = (n = 4) => { frame(); frame(); done(); let best = 1e9; for (let k = 0; k < n; k++) { const t0 = performance.now(); frame(); frame(); frame(); done(); best = Math.min(best, (performance.now() - t0) / 3); } return best; };
  const count = () => { I.reset(); for (let k = 0; k < 3; k++) frame(); return { calls: Math.round(I.render.calls / 3), ktri: Math.round(I.render.triangles / 3000) }; };
  const pic = keep ? (frame(), renderer.domElement.toDataURL("image/png")) : null;
  const all = { ms: time(), ...count() }, parts = {};
  const without = (name, off, on) => { off(); const ms = time(3), c = count(); on(); parts[name] = { ms: all.ms - ms, calls: all.calls - c.calls, ktri: all.ktri - c.ktri }; };
  const hide = (list) => { const l = list.filter((o) => o && o.layers), m = l.map((o) => o.layers.mask); return [() => l.forEach((o) => { o.layers.mask = 0; }), () => l.forEach((o, k) => { o.layers.mask = m[k]; })]; };
  const under = (g) => { const l = []; g && g.traverse((o) => { if (o.isMesh || o.isPoints) l.push(o); }); return l; };
  if (sun.castShadow) without("shadows", () => { renderer.shadowMap.autoUpdate = false; }, () => { renderer.shadowMap.autoUpdate = true; });
  const mirror = stepMirror, look = drawRoadLook;
  without("reflection", () => { stepMirror = () => {}; (world.userData.mirrors || []).forEach((m) => { m.u.uMirrorK.value = 0; }); }, () => { stepMirror = mirror; });
  if (fine()) without("glow, blur, grain", () => { drawRoadLook = () => renderer.render(scene, camera); }, () => { drawRoadLook = look; });
  without("trees", ...hide(life.trees.flatMap((k) => [...k.near, ...k.far].map((o) => o.isMesh ? o : null))));
  if (life.grass && life.grass.length) without("grass", ...hide(life.grass.flatMap((c) => c.meshes)));
  if (life.people && life.people.grp) without("people", ...hide(under(life.people.grp)));
  without("other cars", () => RIVALS.forEach((r) => { r.mesh.body.visible = false; }), () => RIVALS.forEach((r) => { r.mesh.body.visible = true; }));
  without("your car", () => { me.body.visible = false; }, () => { me.body.visible = true; });
  if (SETTINGS.quality !== "low") for (const k of [1, 2]) without("thrift " + k, () => setThrift(k), () => setThrift(0));
  const size = [renderer.domElement.width, renderer.domElement.height], half = paceScale;
  setPace(0.7); const small = time(3), mpx = size[0] * size[1] / 1e6; setPace(half);
  return { all, parts, mpx, small, pic };
}

(async () => {
  const { chromium } = require("@playwright/test"), server = spawn(process.execPath, [path.join(__dirname, "serve.js"), String(PORT)], { stdio: "ignore" });
  const gl = process.env.GL === "mesa" ? ["--use-angle=gl-egl", "--ignore-gpu-blocklist"] : ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"];
  const browser = await chromium.launch({ args: gl, ...(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {}) });
  try {
    await new Promise((r) => setTimeout(r, 600));
    for (const quality of STEPS) for (const place of PLACES) {
      const page = await browser.newPage({ viewport: { width: 960, height: 540 }, serviceWorkers: "block" }), url = `http://127.0.0.1:${PORT}/`;
      page.on("pageerror", (e) => console.log("ERROR", e.message));
      await page.goto(url + "manifest.webmanifest");
      await page.evaluate((q) => { localStorage.setItem("rallyt-settings", JSON.stringify({ quality: q, autoQuality: false, smooth: false, rivalCount: 3, sound: false })); localStorage.setItem("rallyt-intro", "1"); }, quality);
      await page.goto(url); await page.waitForFunction(() => mode === "menu" && figures && beasts, null, { timeout: 120000 });
      const r = await page.evaluate(measure, { ...place, keep: !!process.env.OUT });
      if (process.env.OUT) { fs.mkdirSync(process.env.OUT, { recursive: true }); fs.writeFileSync(path.join(process.env.OUT, `${place.level}-${quality}.png`), Buffer.from(r.pic.split(",")[1], "base64")); }
      console.log(`\n${quality} · ${place.level} ${place.u} · ${r.mpx.toFixed(2)} million pixels: ${Math.round(r.all.ms)} ms, ${r.all.calls} draw calls, ${r.all.ktri}k triangles (at 0.7 of the sharpness ${Math.round(r.small)} ms)`);
      for (const [name, p] of Object.entries(r.parts).sort((a, b) => b[1].ms - a[1].ms)) console.log(`  ${name.padEnd(18)} ${String(Math.round(p.ms)).padStart(5)} ms ${String(p.calls).padStart(5)} calls ${String(p.ktri).padStart(5)}k`);
      await page.close();
    }
  } finally { await browser.close(); server.kill(); }
})().catch((e) => { console.error(e.message); process.exit(1); });
