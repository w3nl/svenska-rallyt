#!/usr/bin/env node
// `npm run film [-- intro outro-goteborg outro-trollhattan]`: records the intro and the outro (js/intro.js) as videos,
// so the game can play them instead of making them live (filmVideo() there): at high quality, and without building a
// level between the shots. Every shot is filmed in the game itself, frame by frame at the game's fixed step, with the
// pages and clocks of the promo video (tools/promo-video.js), and the game's own sound of the cars under it. The
// captions, the title, the narrator and the music are left out: the game puts them over the video itself, in the
// player's language and by their settings.
//   vendor/film/<film>.webm   VP9 and Opus
//   vendor/film/<film>.mp4    H.264 and AAC, for a browser without VP9
//   vendor/film/films.json    the films there are, how long each of their shots is, and their frames a second
// After changing a shot of the intro or the outro (or the graphics), run it again, look at the videos and commit them:
// until then the game makes that film live, as films.json no longer fits it.
// Options (environment), as for the promo video: FPS (30 here), SCALE (1: 1280×720), QUALITY (high), GL, JOBS, PW_CHROMIUM.
process.env.FPS = process.env.FPS || "30";
process.env.SCALE = process.env.SCALE || "1";
const fs = require("fs"), os = require("os"), path = require("path");
const { spawn, execFileSync } = require("child_process");
const { chromium } = require("@playwright/test");
const { openGame, recordScene, FPS, SCALE, SIZE, GL, RATE, BASE, PORT } = require("./promo-video.js");

const ROOT = path.join(__dirname, ".."), OUT = path.join(ROOT, "vendor", "film");
const FILMS = ["intro", "outro-goteborg", "outro-trollhattan"];
// bits a second for the picture (and the most at a busy moment): small enough to keep in the repository and to load fast
const VP9_RATE = process.env.VP9_RATE || "1200k", VP9_MAX = "2400k", AVC_RATE = process.env.AVC_RATE || "1800k", AVC_MAX = "3600k";

// the shots of each film, from the game itself (the outro's are the same whoever you drove for, but for the captions)
async function shotLists(browser) {
  const errors = [], page = await openGame(browser, "en", 1, 0, errors);
  try {
    return await page.evaluate(() => {
      const last = { goteborg: DUEL.goteborg.cars.at(-1), trollhattan: DUEL.trollhattan.cars.at(-1) };
      const strip = (l) => l.map((sh) => Object.fromEntries(Object.entries(sh).filter(([k]) => k !== "cap" && k !== "vars" && k !== "title")));
      return { intro: strip(INTRO_SHOTS), "outro-goteborg": strip(outroShots("goteborg", "goteborg", last)), "outro-trollhattan": strip(outroShots("trollhattan", "trollhattan", last)) };
    });
  } finally { await page.close(); }
}

// the sound of the shots one after the other, made as loud as a video may be (its peak at -1 dB), as a WAV
function soundOf(jobs, wav) {
  const parts = jobs.map((j) => { const b = fs.readFileSync(j.sound); return new Float32Array(b.buffer, b.byteOffset, b.length / 4); });
  let peak = 0;
  for (const p of parts) for (let i = 0; i < p.length; i++) peak = Math.max(peak, Math.abs(p[i]));
  const gain = peak > 0.001 ? Math.min(16, 0.89 / peak) : 1, n = parts.reduce((k, p) => k + p.length, 0);
  const out = Buffer.alloc(44 + n * 2);
  out.write("RIFF", 0); out.writeUInt32LE(36 + n * 2, 4); out.write("WAVEfmt ", 8); out.writeUInt32LE(16, 16);
  out.writeUInt16LE(1, 20); out.writeUInt16LE(2, 22); out.writeUInt32LE(RATE, 24); out.writeUInt32LE(RATE * 4, 28);
  out.writeUInt16LE(4, 32); out.writeUInt16LE(16, 34); out.write("data", 36); out.writeUInt32LE(n * 2, 40);
  let o = 44;
  for (const p of parts) for (let i = 0; i < p.length; i++, o += 2) out.writeInt16LE(Math.round(Math.max(-1, Math.min(1, p[i] * gain)) * 32767), o);
  fs.writeFileSync(wav, out);
}

// one film: its shots' videos put together, with their sound, as WebM and MP4 (made beside them first, so a failed
// run never spoils the ones there)
function encode(tmp, name, jobs) {
  const list = path.join(tmp, name + ".txt"), video = path.join(tmp, name + ".mp4"), wav = path.join(tmp, name + ".wav");
  fs.writeFileSync(list, jobs.map((j) => `file '${j.video}'`).join("\n") + "\n");
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", list, "-c", "copy", video]);
  soundOf(jobs, wav);
  squeeze(tmp, name);
}

// the film as WebM and MP4 at a bitrate that keeps each file well under what a host takes (Cloudflare Pages: 25 MiB a
// file): two passes, so the bits go where the picture needs them. The film's picture and sound stay in tmp, so
// `npm run film -- --from DIR` (with KEEP=DIR on the recording) can make them again without recording
function squeeze(tmp, name) {
  const video = path.join(tmp, name + ".mp4"), wav = path.join(tmp, name + ".wav");
  const webm = path.join(tmp, "out.webm"), mp4 = path.join(tmp, "out.mp4"), log = path.join(tmp, "pass");
  const ff = (args) => execFileSync("ffmpeg", ["-y", "-loglevel", "error", ...args], { cwd: tmp });
  const vp9 = ["-c:v", "libvpx-vp9", "-b:v", VP9_RATE, "-maxrate", VP9_MAX, "-row-mt", "1", "-deadline", "good", "-g", String(FPS * 2), "-passlogfile", log];
  ff(["-i", video, ...vp9, "-cpu-used", "4", "-pass", "1", "-an", "-f", "null", "/dev/null"]);
  ff(["-i", video, "-i", wav, "-map", "0:v", "-map", "1:a", ...vp9, "-cpu-used", "2", "-pass", "2", "-c:a", "libopus", "-b:a", "96k", "-shortest", webm]);
  const avc = ["-c:v", "libx264", "-profile:v", "high", "-pix_fmt", "yuv420p", "-b:v", AVC_RATE, "-maxrate", AVC_MAX, "-bufsize", AVC_MAX, "-preset", "slow", "-g", String(FPS * 2), "-passlogfile", log];
  ff(["-i", video, ...avc, "-pass", "1", "-an", "-f", "null", "/dev/null"]);
  ff(["-i", video, "-i", wav, "-map", "0:v", "-map", "1:a", ...avc, "-pass", "2", "-c:a", "aac", "-b:a", "128k", "-shortest", "-movflags", "+faststart", mp4]);
  fs.copyFileSync(webm, path.join(OUT, name + ".webm"));
  fs.copyFileSync(mp4, path.join(OUT, name + ".mp4"));
  const mb = (f) => (fs.statSync(path.join(OUT, f)).size / 1e6).toFixed(1);
  console.log(`vendor/film/${name}.webm (${mb(name + ".webm")} MB), .mp4 (${mb(name + ".mp4")} MB)`);
}

// the recording's folder goes, unless KEEP names a folder to keep the films' picture and sound in (for --from)
function keep(tmp) {
  if (process.env.KEEP) {
    fs.mkdirSync(process.env.KEEP, { recursive: true });
    for (const f of fs.readdirSync(tmp)) if (/^[a-z-]+\.(mp4|wav)$/.test(f)) fs.copyFileSync(path.join(tmp, f), path.join(process.env.KEEP, f));
  }
  fs.rmSync(tmp, { recursive: true, force: true });
}

async function main() {
  const from = process.argv.indexOf("--from");
  if (from >= 0) { // made again from a recording kept with KEEP=DIR: its <film>.mp4 and <film>.wav
    const dir = path.resolve(process.argv[from + 1]);
    for (const name of FILMS) if (fs.existsSync(path.join(dir, name + ".mp4"))) squeeze(dir, name);
    return;
  }
  const want = process.argv.slice(2).length ? process.argv.slice(2) : FILMS;
  for (const f of want) if (!FILMS.includes(f)) throw new Error(`no film ${f}: ${FILMS.join(", ")}`);
  fs.mkdirSync(OUT, { recursive: true });
  const book = path.join(OUT, "films.json");
  if (!fs.existsSync(book)) fs.writeFileSync(book, JSON.stringify({ fps: FPS, films: {} }) + "\n"); // (the game asks for it: no error in the page)
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "rallyt-film-"));
  const server = spawn(process.execPath, [path.join(__dirname, "serve.js"), String(PORT)], { stdio: "ignore" });
  const args = ["--use-gl=angle", "--use-angle=" + (GL === "mesa" ? "gl-egl" : "swiftshader"), "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"];
  const launch = () => chromium.launch({ args, ...(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {}) });
  const browsers = [];
  try {
    for (let k = 0; k < 50; k++) { try { await fetch(BASE); break; } catch (_) { await new Promise((ok) => setTimeout(ok, 100)); } }
    const first = await launch(); browsers.push(first);
    const lists = await shotLists(first);
    // a job per shot: each starts afresh on a page of its own, so they are recorded side by side
    const jobs = [];
    for (const name of want) {
      let from = 0;
      lists[name].forEach((shot, k) => {
        const frames = Math.round(shot.secs * FPS);
        jobs.push({ film: name, sc: { id: `${name}-${k}`, film: shot }, lang: "en", frames, from,
          video: path.join(tmp, `${name}-${k}.mp4`), sound: path.join(tmp, `${name}-${k}.raw`) });
        from += frames;
      });
    }
    const JOBS = Math.max(1, Math.min(jobs.length, +process.env.JOBS || Math.min(8, Math.round(os.cpus().length * 0.75))));
    const work = jobs.reduce((k, j) => k + j.frames, 0), t0 = Date.now();
    console.log(`${want.join(", ")}: ${work} frames at ${FPS} fps, ${SIZE.w * SCALE}×${SIZE.h * SCALE}, ${JOBS} at a time`);
    const queue = jobs.slice().sort((a, b) => b.frames - a.frames);
    let made = 0, failed = null;
    const worker = async (k) => {
      const browser = k ? await launch() : first; if (k) browsers.push(browser);
      for (let job; !failed && (job = queue.shift());) {
        try { await recordScene(browser, job); } catch (e) { failed = failed || e; break; }
        made += job.frames;
        const s = (Date.now() - t0) / 1000;
        console.log(`  ${job.sc.id}: ${Math.round(100 * made / work)}% after ${Math.round(s / 60)} min` + (made < work ? `, about ${Math.round(s * (work - made) / made / 60)} min to go` : ""));
      }
    };
    await Promise.all(Array.from({ length: JOBS }, (_, k) => worker(k)));
    if (failed) throw failed;
    let films = {};
    try { const old = JSON.parse(fs.readFileSync(book, "utf8")); if (old.fps === FPS) films = old.films || {}; } catch (_) { /* none yet */ }
    for (const name of want) {
      encode(tmp, name, jobs.filter((j) => j.film === name));
      films[name] = { secs: lists[name].map((sh) => sh.secs), webm: true, mp4: true };
    }
    fs.writeFileSync(book, JSON.stringify({ fps: FPS, films }, null, 1) + "\n");
  } finally {
    try { await Promise.all(browsers.map((b) => b.close())); } finally { server.kill(); keep(tmp); }
  }
}

main().catch((e) => { console.error(e); process.exitCode = 1; });
