// `npm run own -- file.json …`: looks at files with a track or a car of your own (js/own-files.md says how to write one)
// exactly as the game does when you open one, and says what is wrong. With `--look DIR` it also opens them in the game
// itself (Chromium through Playwright, like the tests; PW_CHROMIUM=/path/to/chrome as there) and puts pictures in DIR: of
// a track a map from above and the view at the start, half way and near the end, of a car its front, side and rear.
const fs = require("fs"), path = require("path"), vm = require("vm"), { spawn } = require("child_process");
const ROOT = path.join(__dirname, ".."), PORT = 4198;

/** js/data.js and js/own.js without a page: { ownRead, ownRoad, LEVELS, CARS, OWN_… }. */
function load() {
  const box = vm.createContext({ console }), read = (f) => fs.readFileSync(path.join(ROOT, "js", f), "utf8");
  vm.runInContext(read("data.js") + "\n" + read("own.js") + "\n;globalThis.out = { ownRead, ownRoad, ownRise, LEVELS, CARS };", box);
  return box.out;
}
module.exports = { load };

// runs in the page: the level that is built, seen from a car on the road at `u` of the way
function viewAt(u) {
  const i = Math.min(M - 1, Math.max(1, Math.round(u * M))), s = S[i];
  for (const el of document.querySelectorAll("#menu, #tools, #map, #hud, #loading")) el.style.visibility = "hidden";
  place(i); render(1, 0);
  camera.position.set(s.x - s.tx * 9, heightAt(s.x, s.z, i) + 3.4, s.z - s.tz * 9); camera.lookAt(s.x + s.tx * 14, s.y + 1, s.z + s.tz * 14);
  stepSight(); renderer.render(scene, camera); return renderer.domElement.toDataURL("image/webp", 0.86);
}
// the car, from `a` degrees round it (0: its nose)
function carAt(a) {
  place(10); render(1, 0); const g = me.group.position, r = st.h + a * Math.PI / 180;
  camera.position.set(g.x + Math.sin(r) * 6.2, g.y + 1.7, g.z + Math.cos(r) * 6.2); camera.lookAt(g.x, g.y + 0.3, g.z);
  stepSight(); renderer.render(scene, camera); return renderer.domElement.toDataURL("image/webp", 0.86);
}

async function look(files, dir) {
  const { chromium } = require("@playwright/test"), { drawLevel } = require("./maps.js");
  const server = spawn(process.execPath, [path.join(__dirname, "serve.js"), String(PORT)], { stdio: "ignore" });
  let bad = 0;
  try {
    const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"], ...(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {}) });
    const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
    for (let n = 0; ; n++) { try { await page.goto(`http://127.0.0.1:${PORT}/?lang=en`); break; } catch (e) { if (n > 50) throw e; await new Promise((r) => setTimeout(r, 100)); } }
    await page.waitForFunction(() => typeof mode !== "undefined" && mode === "menu", null, { timeout: 120000 });
    fs.mkdirSync(dir, { recursive: true });
    for (const f of files) {
      const r = await page.evaluate(async (text) => { const ok = await ownImport(text); return { ok, errors: ownSay.errors || [], o: ok && { id: ownFiles[ownFiles.length - 1].file.id, key: ownFiles[ownFiles.length - 1].key || "" } }; }, fs.readFileSync(f, "utf8"));
      if (!r.ok) { bad++; console.error(`✗ ${f}, in the game:\n  ${r.errors.join("\n  ")}`); continue; }
      const save = (name, url) => { const out = path.join(dir, `${r.o.id}-${name}.webp`); fs.writeFileSync(out, Buffer.from(url.split(",")[1], "base64")); console.log("  " + out); };
      if (r.o.key) {
        for (const [name, u] of [["start", 0.01], ["half", 0.5], ["end", 0.93]]) save(name, await page.evaluate(viewAt, u));
        save("map", await page.evaluate(drawLevel, r.o.key));
      } else for (const [name, a] of [["front", 35], ["side", 90], ["rear", 145]]) save(name, await page.evaluate(carAt, a));
    }
    await browser.close();
  } finally { server.kill(); }
  return bad;
}

if (require.main === module) (async () => {
  const args = process.argv.slice(2), k = args.indexOf("--look"), dir = k >= 0 ? args.splice(k, 2)[1] : "";
  if (!args.length || (k >= 0 && !dir)) { console.error("npm run own -- file.json … [--look DIR]"); process.exit(1); }
  const { ownRead } = load(), good = []; let bad = 0;
  for (const f of args) {
    const r = ownRead(fs.readFileSync(f, "utf8"));
    if (r.errors) { bad++; console.error(`✗ ${f}\n  ${r.errors.join("\n  ")}`); } else { good.push(f); console.log(`✓ ${f}: ${r.file.kind} ${r.def.name}`); }
  }
  if (dir && good.length) bad += await look(good, dir);
  process.exit(bad ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
