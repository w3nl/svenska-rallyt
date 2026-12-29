// `npm run maps`: a map of every level from above, into docs/maps/<level>.webp, to see at a glance whether the
// road, the river, the lakes, the hills and the mountains lie in sensible places. It builds each level in the game
// itself (Chromium through Playwright, like the tests) and draws the land's height (colour, hill shading and contour
// lines every 5 m), the water, the road with its bridges (brown) and tunnels (dashed), the start, the spectators,
// a scale bar and north. North is up and east to the right, as on the route map in the game.
// Usage: npm run maps [-- level …]; PW_CHROMIUM=/path/to/chrome as for the tests.
const path = require("path"), fs = require("fs"), { spawn } = require("child_process");
const { chromium } = require("@playwright/test");
const ROOT = path.join(__dirname, ".."), OUT = path.join(ROOT, "docs", "maps"), PORT = 4197;

module.exports = { drawLevel }; // (tools/own.js draws a track of your own)
if (require.main === module) (async () => {
  const server = spawn(process.execPath, [path.join(__dirname, "serve.js"), String(PORT)], { stdio: "ignore" });
  try {
    const browser = await chromium.launch({
      args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
      ...(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {})
    });
    const page = await browser.newPage({ viewport: { width: 800, height: 600 } });
    for (let n = 0; ; n++) { try { await page.goto(`http://127.0.0.1:${PORT}/?lang=en`); break; } catch (e) { if (n > 50) throw e; await new Promise((r) => setTimeout(r, 100)); } }
    await page.waitForFunction(() => typeof mode !== "undefined" && mode === "menu");
    const keys = process.argv.slice(2).length ? process.argv.slice(2) : await page.evaluate(() => Object.keys(LEVELS));
    fs.mkdirSync(OUT, { recursive: true });
    for (const key of keys) {
      const url = await page.evaluate(drawLevel, key);
      const file = path.join(OUT, key + ".webp");
      fs.writeFileSync(file, Buffer.from(url.split(",")[1], "base64"));
      console.log(path.relative(ROOT, file));
    }
    await browser.close();
  } finally { server.kill(); }
})().catch((e) => { console.error(e); process.exit(1); });

// runs in the page: builds the level and returns its map as a webp data URL
function drawLevel(key) {
  buildWorld(key);
  const PAD = 140, PX = 1; // metres round the road; metres per pixel of the drawing
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
  for (const s of S) { x0 = Math.min(x0, s.x); x1 = Math.max(x1, s.x); z0 = Math.min(z0, s.z); z1 = Math.max(z1, s.z); }
  x0 -= PAD; x1 += PAD; z0 -= PAD; z1 += PAD;
  if (T.sea === "west") x1 += 120; else if (T.sea) x0 -= 120; // the coast lies east of the road (−x), or west
  const top = 46, W = Math.round((x1 - x0) / PX), H = Math.round((z1 - z0) / PX);
  // east to the right: x (west) runs from the right edge to the left
  const f = (x, z) => [(x1 - x) / PX, top + (z1 - z) / PX];
  // the land's height every 2 m, then drawn at 1 m per pixel
  const G = 2, gw = Math.ceil(W * PX / G) + 1, gh = Math.ceil(H * PX / G) + 1, hs = new Float32Array(gw * gh), wet = new Uint8Array(gw * gh);
  let lo = 1e9, hi = -1e9;
  for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) {
    const x = x1 - i * G, z = z1 - j * G, y = groundY(x, z), k = j * gw + i;
    hs[k] = y; if (waterAt(x, z) !== null) wet[k] = 1; else if (iceAt(x, z)) wet[k] = 2; // open water; the ice of a frozen big lake
    lo = Math.min(lo, y); hi = Math.max(hi, y);
  }
  const ramp = [[0, [62, 110, 64]], [0.25, [120, 158, 84]], [0.5, [196, 184, 120]], [0.7, [160, 124, 90]], [0.85, [140, 134, 126]], [1, [246, 248, 250]]];
  const tint = (v) => { for (let n = 1; n < ramp.length; n++) if (v <= ramp[n][0]) { const [a, ca] = ramp[n - 1], [b, cb] = ramp[n], t = (v - a) / (b - a); return ca.map((c, m) => c + (cb[m] - c) * t); } return ramp[ramp.length - 1][1]; };
  const img = new ImageData(gw, gh), at = (i, j) => hs[Math.min(gh - 1, Math.max(0, j)) * gw + Math.min(gw - 1, Math.max(0, i))];
  for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) {
    const k = j * gw + i, y = hs[k];
    // light from the north-west (top left): slopes facing it lighter
    const dx = at(i + 1, j) - at(i - 1, j), dz = at(i, j + 1) - at(i, j - 1), shade = Math.max(0.55, Math.min(1.35, 1 + (dx + dz) * 0.09));
    let c = wet[k] === 1 ? [70, 140, 200] : wet[k] === 2 ? [207, 230, 242] : tint((y - lo) / Math.max(1, hi - lo)).map((v) => v * shade);
    // contour lines every 5 m, darker every 25 m
    const band = Math.floor(y / 5);
    if (!wet[k] && (Math.floor(at(i + 1, j) / 5) !== band || Math.floor(at(i, j + 1) / 5) !== band)) c = c.map((v) => v * (band % 5 === 0 ? 0.62 : 0.82));
    img.data.set([c[0], c[1], c[2], 255], k * 4);
  }
  const cv = document.createElement("canvas"); cv.width = W; cv.height = H + top + 30;
  const g = cv.getContext("2d"), raster = document.createElement("canvas"); raster.width = gw; raster.height = gh;
  raster.getContext("2d").putImageData(img, 0, 0);
  g.fillStyle = "#1b2420"; g.fillRect(0, 0, cv.width, cv.height);
  g.imageSmoothingEnabled = true; g.drawImage(raster, 0, top, gw * G / PX, gh * G / PX);
  // frozen lakes (no open water in winter): pale ice (the big frozen lake of an icelake level is drawn with the land)
  if (T.winter) for (const l of lakes) { const [a, b] = f(l.x, l.z); g.fillStyle = "#cfe6f2"; g.beginPath(); g.arc(a, b, l.r / PX, 0, Math.PI * 2); g.fill(); }
  // the road: dark edge, then the surface, bridges brown and tunnels dashed over it
  const line = (pick, width, colour, dash) => {
    g.strokeStyle = colour; g.lineWidth = width; g.setLineDash(dash || []); g.lineCap = dash ? "butt" : "round"; g.beginPath();
    for (let i = 0; i < M; i++) { if (!pick(i) || (T.stage && i === M - 1)) continue; const s = S[i], n = S[(i + 1) % M], [a, b] = f(s.x, s.z), [c, d] = f(n.x, n.z); g.moveTo(a, b); g.lineTo(c, d); }
    g.stroke(); g.setLineDash([]);
  };
  line(() => true, 14 / PX, "rgba(0,0,0,0.55)"); line(() => true, 9 / PX, "#f4f1ea");
  line((i) => bridgeK[i] && bridgeK[(i + 1) % M], 9 / PX, "#a8743f");
  line((i) => tunnelK[i] && tunnelK[(i + 1) % M], 9 / PX, "#222", [10, 7]);
  if (life.people) { g.fillStyle = "#e0359c"; for (const p of life.people.list) { const [a, b] = f(p.x, p.z); g.fillRect(a - 1.5, b - 1.5, 3, 3); } }
  // the start line in yellow; a stage's finish in white
  for (const [i, col] of T.stage ? [[0, "#ffd23f"], [T.fin, "#ffffff"]] : [[0, "#ffd23f"]]) {
    const s0 = S[i], [sa, sb] = f(s0.x + s0.nx * 9, s0.z + s0.nz * 9), [sc, sd] = f(s0.x - s0.nx * 9, s0.z - s0.nz * 9);
    g.strokeStyle = col; g.lineWidth = 5; g.beginPath(); g.moveTo(sa, sb); g.lineTo(sc, sd); g.stroke();
  }
  // the direction of the lap: an arrow a little after the start
  const s1 = S[Math.round(M * 0.03)], [ax, az] = f(s1.x, s1.z);
  // on the map east (−x) is right and north (+z) up
  g.save(); g.translate(ax, az); g.rotate(Math.atan2(-s1.tz, -s1.tx)); g.fillStyle = "#ffd23f"; g.beginPath(); g.moveTo(14, 0); g.lineTo(-6, -8); g.lineTo(-6, 8); g.fill(); g.restore();
  // title, legend, scale and north
  let len = 0; for (let i = 0; i < M; i++) len += Math.hypot(S[(i + 1) % M].x - S[i].x, S[(i + 1) % M].z - S[i].z);
  if (T.stage) len = T.len; // a stage: from its start to its finish
  const nb = new Set(); for (let i = 0; i < M; i++) if (bridgeK[i] && !bridgeK[(i + M - 1) % M]) nb.add(i);
  const nt = (T.tunnels || []).length;
  g.fillStyle = "#fff"; g.font = "bold 22px sans-serif"; g.textBaseline = "middle";
  g.fillText(LEVELS[key].name, 12, 23);
  const nameW = g.measureText(LEVELS[key].name).width; // in the title's own font
  g.font = "15px sans-serif";
  const info = `${(len / 1000).toFixed(2)} km ${T.stage ? "start to finish" : "a lap"} · ${nb.size} bridge${nb.size === 1 ? "" : "s"} · ${nt} tunnel${nt === 1 ? "" : "s"} · ${lakes.length} lake${lakes.length === 1 ? "" : "s"} · land ${Math.round(lo)} to ${Math.round(hi)} m`;
  g.fillText(info, 12 + nameW + 14, 23);
  const yb = top + H + 15;
  g.fillStyle = "#fff"; g.fillRect(12, yb - 3, 100 / PX, 6); g.fillText("100 m", 20 + 100 / PX, yb);
  g.fillText("N ↑   contours every 5 m   ▬ bridge   ┅ tunnel   ■ spectators   ▬ start" + (T.stage ? "   ▬ finish (white)" : ""), 200, yb);
  return cv.toDataURL("image/webp", 0.86);
}
