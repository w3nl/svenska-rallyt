// The co-driver (js/codriver.js): pace notes read from the road, called in time, on a card and by voice.
const { test, expect } = require("@playwright/test");
const { seed, noErrors, settingsTo } = require("./helpers");

test.afterEach(async ({ page }) => { noErrors(page); });

// a stand-in for the browser's speech: said holds every sentence, and it goes on talking until finish() (or cancel())
// (these tests are about the device's voice: the game's own recordings are left out)
const fakeSpeech = (langs) => {
  const f = window.realFetch = window.fetch; window.fetch = (u, ...a) => (String(u).includes("vendor/voice/") ? Promise.resolve(new Response("", { status: 404 })) : f(u, ...a));
  const V = { said: [], now: null, cancelled: 0 }; window.voiceBox = V;
  V.finish = () => { const u = V.now; V.now = null; if (u && u.onend) u.onend(); };
  window.SpeechSynthesisUtterance = function (text) { this.text = text; };
  Object.defineProperty(window, "speechSynthesis", { configurable: true, value: {
    getVoices: () => langs.map((lang) => ({ lang, localService: true, name: lang })),
    speak(u) { if (!u.text.trim()) return; V.said.push({ text: u.text, lang: u.lang, volume: u.volume }); V.now = u; },
    cancel() { V.cancelled++; V.now = null; }
  } });
};
// in the page: roll along the road at v m/s, looking at the co-driver as every picture does
const tools = () => {
  window.realStep = stepCar;
  window.roll = (v, secs, each) => {
    let left = 0;
    stepCar = (dt) => {
      if (!st.running) return;
      left += v * dt; const len = (k) => coRoad.len[k + 1] - coRoad.len[k];
      while (left > len(st.idx)) { left -= len(st.idx); const was = st.idx; st.idx = (was + 1) % M; if (was > st.idx) st.lap++; if (st.idx > M / 2) st.half = true; if (st.idx === 1) st.half = false; }
      const s = S[st.idx]; st.x = s.x + s.tx * left; st.z = s.z + s.tz * left; st.h = Math.atan2(s.tx, s.tz); st.vf = v;
    };
    for (let n = 0; n < secs * 60 && mode === "race"; n++) { clock(STEP); step(); drawCodriver(); if (each) each(n); }
    stepCar = realStep;
  };
};

// a third of the levels each, so that they are built side by side
for (const part of [0, 1, 2]) test(`every level has notes that fit its road: bends to the right side, and its jumps, tunnels, ice and finish (${part + 1} of 3)`, async ({ page }) => {
  await seed(page);
  const levels = await page.evaluate(() => { requestAnimationFrame = () => 0; renderer.render = () => {}; return Object.keys(LEVELS); });
  expect(levels.length).toBeGreaterThan(20);
  for (const lv of levels.filter((_, i) => i % 3 === part)) {
    const r = await page.evaluate((lv) => {
      setLevel(lv, true); placeCodriver();
      const bends = coNotes.filter((n) => n.kind === "bend"), many = (k) => coNotes.filter((n) => n.kind === k).length;
      // how far the road itself turns between a bend's ends, sample by sample (its hairpins and long bends too): + is left
      const turned = (n) => { let sum = 0; for (let i = 0; i < M - 1; i++) if (coRoad.len[i] >= n.from - 1 && coRoad.len[i + 1] <= n.to + 1) sum += S[i].tz * S[i + 1].tx - S[i].tx * S[i + 1].tz; return sum; };
      const wrong = bends.filter((n) => Math.sign(turned(n)) !== n.dir).length;
      return { n: bends.length, wrong, sorted: coNotes.every((n, i) => !i || n.from >= coNotes[i - 1].from), odd: coNotes.filter((n) => !(n.from >= 0 && n.to >= n.from) || /co_|undefined/.test(coText(n))).length,
        jumps: [many("jump"), (T.jumps || []).length], tunnel: [many("tunnel") > 0, tunnelK.some((v) => v)], ice: [many("ice") > 0, iceK.some((v) => v)], finish: [many("finish"), T.stage ? 1 : 0],
        waves: [many("waves") > 0, (T.surf || []).some((w) => !w[3])], animals: [many("animals"), (T.crossAt || []).length], ford: [many("ford"), (T.melt || []).length] };
    }, lv);
    expect(r.n, lv).toBeGreaterThan(7);
    expect([r.wrong, r.sorted, r.odd], lv).toEqual([0, true, 0]);
    for (const k of ["jumps", "tunnel", "ice", "finish", "waves", "animals", "ford"]) expect(r[k][0], lv + " " + k).toBe(r[k][1]);
  }
});

test("every note is called once per lap, in order and in time, also in the next lap, and none after the last finish", async ({ page }) => {
  await page.addInitScript(fakeSpeech, ["en-GB"]);
  await seed(page); await page.evaluate(tools);
  const r = await page.evaluate(() => {
    startRace(true); const v = 40, seen = [], late = []; let top = -1;
    roll(v, 4); // the countdown
    const silent = voiceBox.said.length;
    roll(v, coRoad.lap / v * 2, () => {
      if (coSaid > top) { for (let k = top + 1; k <= coSaid; k++) { seen.push(k); const n = coNotes[k % coNotes.length], away = Math.floor(k / coNotes.length) * coRoad.lap + n.from - coDone(); if (away < v * 3 && k) late.push([coText(n), away]); } top = coSaid; }
      voiceBox.finish();
    });
    const notes = coNotes.length;
    // the end of the last lap: nothing of a fourth
    st.lap = LAPS; st.half = true; const past = coAhead(coRoad.lap * LAPS - 5, 60).length;
    return { silent, seen, late, notes, past, words: voiceBox.said.length, first: voiceBox.said[0], text: voiceBox.said.map((s) => s.text).join(" ") };
  });
  expect(r.silent).toBe(0);
  expect(r.seen).toEqual(r.seen.map((_, i) => i));
  expect(r.seen.length).toBeGreaterThan(r.notes * 1.8);
  expect(r.late).toEqual([]);
  expect(r.past).toBe(0);
  expect(r.first.lang).toBe("en-GB");
  expect(r.text).toMatch(/left \d/); expect(r.text).toMatch(/into/);
});

test("the card shows the next note and the one after it, and goes for the wrong way, a pause and the menu", async ({ page }) => {
  await seed(page, { lang: "nl" }); await page.evaluate(tools);
  const r = await page.evaluate(() => {
    SETTINGS.codriver = "arrow"; startRace(true); roll(30, 4); const card = $("codriver"), out = {};
    const k = coNotes.findIndex((n) => n.kind === "bend"), n = coNotes[k]; let i = 0; while (coRoad.len[i + 1] < n.from - 20) i++;
    st.idx = i; st.x = S[i].x; st.z = S[i].z; drawCodriver();
    out.shown = !card.hidden; out.text = card.querySelector(".now small").textContent; out.want = coText(n); out.svg = card.querySelectorAll("svg").length;
    st.wrongT = WRONG_TIME + 1; drawCodriver(); out.wrong = card.hidden; st.wrongT = 0; drawCodriver(); out.back = !card.hidden;
    pause(); drawCodriver(); out.paused = card.hidden; resume(); drawCodriver(); out.again = !card.hidden;
    SETTINGS.codriver = "off"; drawCodriver(); out.off = card.hidden; SETTINGS.codriver = "arrow"; drawCodriver();
    toMenu(); drawCodriver(); out.menu = card.hidden; return out;
  });
  expect(r).toMatchObject({ shown: true, wrong: true, back: true, paused: true, again: true, off: true, menu: true });
  expect(r.text).toBe(r.want); expect(r.text).toMatch(/^(links|rechts|haarspeld)/);
});

test("the voice waits for its own words, joins what is still ahead, and is silent with the sound off, in a pause and without a voice in your language", async ({ page }) => {
  await page.addInitScript(fakeSpeech, ["en-US", "sv-SE"]);
  await seed(page, { lang: "sv" }); await page.evaluate(tools);
  const r = await page.evaluate(() => {
    const out = {}, V = voiceBox; startRace(true); roll(40, 4);
    roll(40, 25); out.one = V.said.length; out.lang = V.said[0].lang; out.volume = V.said[0].volume === SETTINGS.volume / 100; // it talks on until finish()
    V.finish(); roll(40, 6); out.more = V.said.length > out.one;
    V.finish(); roll(40, 12); const talking = !!V.now, c = V.cancelled; pause(); drawCodriver(); out.hushed = !talking || V.cancelled > c; resume();
    SETTINGS.sound = false; let n = V.said.length; roll(40, 12); out.muted = V.said.length === n; SETTINGS.sound = true;
    setLang("nl"); n = V.said.length; roll(40, 12); out.noVoice = V.said.length === n && coFindVoice() === null; return out;
  });
  expect(r.one).toBeLessThan(6); // (it gives up waiting after some seconds)
  expect(r).toMatchObject({ lang: "sv-SE", volume: true, more: true, hushed: true, muted: true, noVoice: true });
});

test("a bend far along an ice road or through a tunnel is not called before its time", async ({ page }) => {
  await seed(page);
  const far = await page.evaluate(() => {
    requestAnimationFrame = () => 0; renderer.render = () => {}; const out = [];
    for (const lv of ["torsby", "arjeplog", "hogakusten"]) {
      setLevel(lv, true); placeCodriver();
      for (let m = 0; m < coRoad.len[T.stage ? T.fin : M - 1]; m += 10) for (const a of coAhead(m, 30)) if (a.away > 30 * CO_LEAD * 1.6) out.push([lv, coText(a.note), a.away]);
      const ice = coNotes.findIndex((n) => n.kind === "ice"); // the first note on it that starts well along it
      if (ice >= 0) { const n = coNotes[ice], next = coNotes[ice + 1]; if (next.from - n.from > CO_INTO && coAhead(n.from - 50, 15).some((a) => a.note === next)) out.push([lv, "with the ice", next.from - n.from]); }
    }
    return out;
  });
  expect(far).toEqual([]);
});

test("words cut off by a pause or a hidden page come again if they are still ahead, and stop at once when the sound goes off or softer", async ({ page }) => {
  await page.addInitScript(fakeSpeech, ["en-GB"]);
  await seed(page); await page.evaluate(tools);
  const r = await page.evaluate(() => {
    const V = voiceBox, out = {}; startRace(true); roll(5, 4);
    const until = () => { let n = 0; while (!V.now && n++ < 60) roll(10, 1); return V.now && V.now.text; };
    const text = until(), times = () => V.said.filter((s) => s.text === text).length;
    pause(); drawCodriver(); out.paused = V.now === null; resume(); drawCodriver(); out.again = times();
    Object.defineProperty(document, "hidden", { configurable: true, value: true }); document.dispatchEvent(new Event("visibilitychange")); out.hidden = V.now === null;
    delete document.hidden; resume(); drawCodriver(); out.back = times();
    SETTINGS.volume = 30; applySound(); out.softer = V.now === null; drawCodriver(); out.volume = V.now.volume;
    SETTINGS.sound = false; applySound(); out.off = V.now === null; return out;
  });
  expect(r).toEqual({ paused: true, again: 2, hidden: true, back: 3, softer: true, volume: 0.3, off: true });
});

test("the setting: arrow and voice, arrow only or off, kept, with a word to hear when the voice goes on", async ({ page }) => {
  await page.addInitScript(fakeSpeech, ["en-GB"]);
  await seed(page);
  await page.locator("#settingsBtn").click();
  await settingsTo(page, "race");
  await expect(page.locator('#setCodriver [data-co="voice"]')).toHaveClass(/on/);
  await page.locator('#setCodriver [data-co="off"]').click();
  await expect(page.locator('#setCodriver [data-co="off"]')).toHaveClass(/on/);
  expect(await page.evaluate(() => JSON.parse(localStorage["rallyt-settings"]).codriver)).toBe("off");
  await page.locator('#setCodriver [data-co="voice"]').click();
  expect(await page.evaluate(() => voiceBox.said.map((s) => s.text))).toEqual(["left 3"]);
});

test("without speech and without Web Audio there is only the arrow", async ({ page }) => {
  await page.addInitScript(() => { delete window.speechSynthesis; Object.defineProperty(window, "speechSynthesis", { value: undefined }); delete window.AudioContext; delete window.webkitAudioContext; });
  await seed(page);
  expect(await page.evaluate(() => [CAN_SPEAK, coMode()])).toEqual([false, "arrow"]);
  await page.locator("#settingsBtn").click();
  await expect(page.locator("#setCodriver button")).toHaveCount(2);
});

test("on a phone held sideways the card covers neither the time, the damage, the buttons, the map nor the road ahead", async ({ page }) => {
  await page.setViewportSize({ width: 740, height: 360 });
  await seed(page, { lang: "nl" });
  const hits = await page.evaluate(() => {
    startRace(true); run(4 * 60); requestAnimationFrame = () => 0; drawCodriver();
    coShown = ""; coShow([{ k: 1, note: coNotes[0] }, { k: 2, note: coNotes[1] }]); $("gap").hidden = false; $("gap").textContent = "+12,3"; $("dmgBox").hidden = $("dmgNote").hidden = false; $("dmgNote").textContent = "2 lekke banden, voorruit kapot"; document.body.dataset.dev = "touch";
    const box = (id) => $(id).getBoundingClientRect(), c = box("codriver");
    return ["time", "gap", "dmgBox", "tools", "map", "padL", "padR", "spd"].filter((id) => { const b = box(id); return b.width && c.left < b.right && c.right > b.left && c.top < b.bottom && c.bottom > b.top; }).concat(c.width > 50 ? [] : ["no card"], c.right < innerWidth * 0.35 ? [] : ["over the road"]);
  });
  expect(hits).toEqual([]);
});

test("the narrator reads the intro's captions aloud, each cut off by the next, and not when switched off", async ({ page }) => {
  await page.addInitScript(fakeSpeech, ["en-GB"]);
  await seed(page);
  const r = await page.evaluate(() => {
    const V = voiceBox, out = {};
    openIntro(null); out.first = V.said.map((s) => s.text); render(0, 1 / 60); out.still = !!V.now; // drawing a picture does not hush it
    const was = V.cancelled; introShot(1); out.second = V.said.at(-1).text; out.cut = V.cancelled > was;
    SETTINGS.narrator = false; const n = V.said.length; introShot(2); out.off = V.said.length - n;
    SETTINGS.narrator = true; introShot(3); out.slow = V.said.at(-1).text; endIntro(); out.end = !V.now;
    out.want = [t("story1"), t("story2"), t("story4").replace(/…/g, "")];
    return out;
  });
  expect(r.first).toEqual([r.want[0]]);
  expect(r.still).toBe(true);
  expect(r.second).toBe(r.want[1]);
  expect(r.cut).toBe(true);
  expect(r.off).toBe(0);
  expect(r.slow).toBe(r.want[2]); // without the dots, which a voice would read out or pause on
  expect(r.end).toBe(true);
});

// The game's own voice: recordings (vendor/voice/) of every line, so it talks also where the device has no voice of its
// own (Firefox on Linux, the Linux app in a snap, an Android phone without the language): played through Web Audio.
const ownVoice = () => {
  window.played = [];
  const start = AudioBufferSourceNode.prototype.start;
  AudioBufferSourceNode.prototype.start = function (when, at, len) { window.played.push({ at, len, rate: this.buffer.sampleRate, n: this.buffer.length, loud: loudness(this.buffer, at, len) }); return start.call(this, when, at, len); };
  // how loud the part that is played is, and the silence just after it (so the places in voice.json fit the file as decoded)
  const loudness = (b, at, len) => { const d = b.getChannelData(0), r = b.sampleRate, rms = (a, z) => { let s = 0, n = 0; for (let i = Math.floor(a * r); i < Math.min(d.length, z * r); i++) { s += d[i] * d[i]; n++; } return Math.sqrt(s / Math.max(1, n)); }; return [rms(at, at + len), rms(at + len + 0.06, at + len + 0.25)]; };
};

test("every line the co-driver and the narrator can say is recorded in every language and voice, each file there and in the offline list", async ({ page, request }) => {
  await seed(page);
  const r = await page.evaluate(async () => {
    const book = await (await fetch("vendor/voice/voice.json")).json(), out = { missing: [], files: [] };
    for (const l of Object.keys(LANGS)) {
      LANG = l; const lines = voiceLines(), who = book.voices[l] || [];
      if (!who.length) out.missing.push(l + ": no voice");
      for (const v of who) for (const kind of ["co", "story", "trip", "van"]) {
        out.files.push(`${kind}-${l}-${v.id}`);
        for (const text of lines[kind]) if (!(book[l] && book[l][v.id] && book[l][v.id][kind] && book[l][v.id][kind][voiceId(text)])) out.missing.push(`${l} ${v.id} ${kind}: ${text}`);
      }
    }
    LANG = "en"; out.co = voiceLines().co.length; out.story = voiceLines().story.length;
    return out;
  });
  expect(r.missing).toEqual([]);
  expect(r.co).toBeGreaterThan(30); expect(r.story).toBeGreaterThan(15);
  const core = require("fs").readFileSync(require("path").join(__dirname, "..", "sw.js"), "utf8");
  for (const f of r.files) {
    expect((await request.get(`/vendor/voice/${f}.mp3`)).status(), f).toBe(200);
    expect(core, f).toContain(`"vendor/voice/${f}.mp3"`);
  }
});

test("without a voice on the device the co-driver and the narrator talk with the game's own voice, through Web Audio", async ({ page }) => {
  await page.addInitScript(() => { delete window.speechSynthesis; Object.defineProperty(window, "speechSynthesis", { value: undefined }); });
  await page.addInitScript(ownVoice);
  await seed(page, { lang: "sv" }); await page.evaluate(tools);
  await page.keyboard.press("Shift"); // sound may start after a key
  await page.waitForFunction(() => voiceBook && AC);
  const r = await page.evaluate(async () => {
    const out = { can: CAN_SPEAK, mode: coMode(), none: coNoVoice() };
    startRace(true); await new Promise((ok) => setTimeout(ok, 1500)); // (the recordings are decoded meanwhile)
    roll(40, 4); for (let n = 0; n < 40 && !played.length; n++) { roll(40, 1); await new Promise((ok) => setTimeout(ok, 50)); }
    out.co = played.length; out.talking = !!coTalk && !!coTalk.own;
    coHush(); out.hushed = !coTalk;
    toMenu(); played.length = 0; openIntro(null); for (let n = 0; n < 40 && !played.length; n++) await new Promise((ok) => setTimeout(ok, 50));
    out.story = played.slice(); endIntro();
    SETTINGS.voice = "device"; out.device = [coNoVoice(), coSpeak("vänster 3")]; SETTINGS.voice = "game";
    return out;
  });
  expect(r).toMatchObject({ can: true, mode: "voice", none: false, talking: true, hushed: true, device: [false, false] });
  expect(r.co).toBeGreaterThan(0);
  expect(r.story.length).toBe(1);
  const [loud, after] = r.story[0].loud;
  expect(loud).toBeGreaterThan(0.03); expect(after).toBeLessThan(0.01); // the words, and silence right after them
});

test("you pick who talks: the game's voices or the device's, and with the game's which one with ◀ ▶, each saying a word at once", async ({ page }) => {
  await page.addInitScript(fakeSpeech, ["en-GB", "nl-NL"]);
  await page.addInitScript(() => { window.fetch = window.realFetch; }); // (with the game's own recordings this time)
  await page.addInitScript(ownVoice);
  await seed(page, { lang: "nl" });
  await page.keyboard.press("Shift");
  await page.waitForFunction(() => voiceBook && AC);
  const names = await page.evaluate(() => voiceNames().map((v) => v.name));
  expect(names.length).toBeGreaterThan(2);
  await page.locator("#settingsBtn").click();
  await settingsTo(page, "race");
  await expect(page.locator('#setVoice [data-vo="game"]')).toHaveClass(/on/);
  await expect(page.locator("#voiceName")).toHaveText(names[0]);
  await page.locator("#voiceNext").click();
  await expect(page.locator("#voiceName")).toHaveText(names[1]);
  await page.waitForFunction(() => played.length > 0); // it says a word with the new voice
  let r = await page.evaluate(() => ({ kept: JSON.parse(localStorage["rallyt-settings"]).speaker, pick: voicePick(), loaded: Object.keys(voiceSound), device: voiceBox.said.length }));
  expect(r.kept).toEqual({ nl: r.pick }); expect(r.device).toBe(0);
  expect(r.loaded).toContain("co-nl-" + r.pick);
  await page.locator("#voicePrev").click(); await page.locator("#voicePrev").click(); // round to the last
  await expect(page.locator("#voiceName")).toHaveText(names.at(-1));
  expect(await page.evaluate(() => { setLang("en"); return voicePick() === voiceNames()[0].id; })).toBe(true); // another language: its own first voice
  await page.evaluate(() => { setLang("nl"); refreshSettings(); });
  await page.locator('#setVoice [data-vo="device"]').click();
  await expect(page.locator("#voicePick")).toHaveCount(0); // no choice among the game's voices then
  expect(await page.evaluate(() => [JSON.parse(localStorage["rallyt-settings"]).voice, voiceBox.said.map((s) => s.text)])).toEqual(["device", ["links 3"]]);
});
