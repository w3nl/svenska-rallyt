// The connection test page (connection.html) and the TURN key service (cloudflare/turn/worker.mjs). The test browser has
// no internet, so the relays, STUN and TURN are stand-ins.
const { test, expect } = require("@playwright/test");
const { seed } = require("./helpers");

// turn: null (not set up), or which kinds of address get through
async function open(page, { relays = true, stun = true, turn = null, way = "", lang = "en", keys = null, hash = "" } = {}) {
  page.errors = [];
  page.on("pageerror", (e) => page.errors.push(e.message));
  // never the real key service: a stand-in, or none
  await page.route(/js\/net\.js/, async (route) => { const res = await route.fetch(); await route.fulfill({ response: res, body: (await res.text()).replace(/const TURN_URL = "[^"]*"/, `const TURN_URL = "${turn ? "https://keys.test/" : ""}"`) }); });
  if (keys) await page.route("https://keys.test/", (route) => (keys === "down" ? route.abort() : route.fulfill({ status: keys[0], headers: { "Access-Control-Allow-Origin": "*" }, json: { error: keys[1] } })));
  else if (turn) await page.route("https://keys.test/", (route) => route.fulfill({ headers: { "Access-Control-Allow-Origin": "*" }, json: { iceServers: [{ urls: ["turn:t.test:3478?transport=udp", "turns:t.test:443?transport=tcp"], username: "u", credential: "p" }] } }));
  await page.addInitScript(({ relays, stun, turn }) => {
    window.WebSocket = class { constructor() { setTimeout(() => (relays ? this.onopen() : this.onerror()), 10); } close() {} };
    let last = null;
    window.RTCPeerConnection = class {
      constructor(c) { this.c = c; if (c.iceTransportPolicy === "relay") { const u = c.iceServers[0].urls; this.other = last && last.c.iceServers[0].urls === u ? last : null; last = this; } }
      createDataChannel() { return (this.ch = { send: () => { this.peer.ondatachannel({ channel: this.peer.in = {} }); this.peer.in.onmessage({ data: "hej" }); } }); }
      async setLocalDescription() { this.localDescription = { of: this }; if (!this.c.iceTransportPolicy) setTimeout(() => this.onicecandidate({ candidate: stun ? { candidate: "candidate:1 1 udp 1 1.2.3.4 5 typ srflx" } : null }), 10); }
      async setRemoteDescription(d) {
        this.remoteDescription = d; this.peer = d.of;
        const kind = this.c.iceServers[0].urls.startsWith("turns:") ? "tls" : "udp";
        if (this.ch && turn.includes(kind)) setTimeout(() => this.ch.onopen(), 10);
      }
      addIceCandidate() { return Promise.resolve(); }
      close() {}
    };
  }, { relays, stun, turn });
  if (way) await page.addInitScript((way) => localStorage.setItem("rallyt-net", JSON.stringify({ way })), way);
  await page.goto("/connection.html?lang=" + lang + hash);
  await page.click("#go");
  await expect(page.locator("#go")).toBeEnabled({ timeout: 20000 });
}
const step = (page, k) => page.locator(`li[data-step="${k}"] span`).last();

test("without TURN set up, the page says a direct connection usually works, but not with everyone", async ({ page }) => {
  await open(page, { lang: "nl" });
  await expect(step(page, "relays")).toHaveText(/^(\d+) van \1 bereikbaar$/);
  await expect(step(page, "keys")).toHaveText("nog niet ingesteld in het spel");
  await expect(page.locator("#summary")).toContainText("maar niet met iedereen");
  expect(page.errors).toEqual([]);
});

test("a strict network that only lets TURN over TLS through can still race together", async ({ page }) => {
  await open(page, { stun: false, turn: ["tls"] });
  await expect(step(page, "stun")).toHaveText("blocked");
  await expect(step(page, "turnUdp")).toHaveText("does not work");
  await expect(step(page, "turnTls")).toHaveText(/^works \(\d+ ms\)$/);
  await expect(page.locator("#summary")).toHaveText("Racing together works on this network, also when a direct connection fails.");
  expect(page.errors).toEqual([]);
});

test("the verdict goes by how you chose to connect in the game", async ({ page, context }) => {
  // Direct: a TURN server that works is not used, so it does not count
  await open(page, { stun: false, turn: ["udp", "tls"], way: "direct" });
  await expect(step(page, "keys")).toHaveText("not used: you chose Direct in the game");
  await expect(page.locator("#summary")).toContainText("a direct connection does not work here. Choose Automatic");
  // Through a server: without a TURN server that works there is no race, however well a direct connection goes
  const other = await context.newPage();
  await open(other, { stun: true, way: "turn" });
  await expect(other.locator("#summary")).toContainText("Choose Automatic");
  const third = await context.newPage();
  await open(third, { stun: true, turn: ["tls"], way: "turn" });
  await expect(third.locator("#summary")).toContainText("Racing together works on this network");
  expect([...page.errors, ...other.errors, ...third.errors]).toEqual([]);
});

test("when the key service gives no key, the page says why, and with which choices it tested", async ({ page, context }) => {
  for (const [keys, text] of [[[503, "not set up"], "its secrets"], [[502, "turn"], "none from Cloudflare"], [[429, "too many"], "too often"], [[503, "maintenance"], "answers with error 503"], ["down", "cannot be reached"]]) {
    const p = await context.newPage();
    await open(p, { turn: [], keys });
    await expect(step(p, "keys")).toContainText(text);
    expect(p.errors).toEqual([]);
    await p.close();
  }
  // choices the Android app gives along in the address
  await open(page, { turn: ["tls"], hash: "#" + encodeURIComponent(JSON.stringify({ way: "turn", turn: "https://keys.test/", relays: [] })) });
  await expect(page.locator("#tested")).toHaveText("Tested with your choices in the game: Always through a server · your own server (keys.test) · the game's relays");
  await expect(page.locator("#summary")).toContainText("Racing together works on this network");
});

test("a password or a token in your own server's address never shows, and a server the app keeps to itself is not called tested", async ({ page, context }) => {
  // in the Android app: the address the test opens with
  const game = await context.newPage();
  await seed(game);
  const link = (turn) => game.evaluate((turn) => {
    saveNetOpts({ way: "turn", turn, user: "me", pass: "SECRET" });
    return testHash();
  }, turn);
  for (const own of ["https://keys.test/?token=SECRET", "https://keys.test/SECRET", "turns:t.test:443?transport=tcp"]) {
    const hash = await link(own);
    expect(hash).not.toContain("SECRET");
    expect(JSON.parse(decodeURIComponent(hash))).toEqual({ way: "turn", relays: [], turn: "", kept: true });
  }
  expect(JSON.parse(decodeURIComponent(await link("https://keys.test/")))).toMatchObject({ turn: "https://keys.test/", kept: false });
  await open(page, { turn: ["udp", "tls"], hash: "#" + await link("turns:t.test:443?transport=tcp") });
  await expect(step(page, "keys")).toContainText("not tested");
  await expect(page.locator("#summary")).toContainText("Your own server was not tested here");
  // a name or password before an @ is not taken at all
  expect(await game.evaluate(() => ["https://:SECRET@keys.test/", "https://me:SECRET@keys.test/"].map(turnUrl).concat(relayUrl("wss://:SECRET@relay.test")))).toEqual(["", "", ""]);
  // on the website: the page shows only which server
  await game.evaluate(() => saveNetOpts({ turn: "https://keys.test/?token=SECRET" }));
  const web = await context.newPage();
  await web.goto("/connection.html?lang=en");
  await web.route("https://keys.test/**", (r) => r.abort());
  await web.click("#go");
  await expect(web.locator("#tested")).toContainText("your own server (keys.test)");
  await expect(web.locator("body")).not.toContainText("SECRET");
  await web.evaluate(() => localStorage.setItem("rallyt-net", JSON.stringify({ turn: "https://:SECRET@keys.test/" }))); // saved by hand
  await expect(web.locator("#go")).toBeEnabled({ timeout: 20000 });
  await web.click("#go");
  await expect(web.locator("#tested")).toContainText("your own server (keys.test)");
  await expect(web.locator("body")).not.toContainText("SECRET");
});

test("a network without relays, or without any way out, says so", async ({ page, context }) => {
  await open(page, { relays: false, lang: "sv" });
  await expect(page.locator("#summary")).toContainText("blockerar alla reläer");
  const other = await context.newPage();
  await open(other, { stun: false });
  await expect(other.locator("#summary")).toContainText("allows no connection to the outside");
});

test("the key service gives the game short-lived keys, refuses other sites and never shows the real key", async () => {
  const { default: worker } = await import("../cloudflare/turn/worker.mjs");
  const asked = [], real = globalThis.fetch;
  const env = { TURN_KEY_ID: "kid", TURN_KEY_API_TOKEN: "secret" };
  const ask = (origin, e = env, method = "GET") => worker.fetch(new Request("https://keys.test/", { method, headers: origin ? { Origin: origin } : {} }), e);
  let status = 201;
  globalThis.fetch = async (url, o) => {
    asked.push([String(url), o.headers.Authorization, JSON.parse(o.body).ttl]);
    return new Response(JSON.stringify({ iceServers: [{ urls: ["stun:stun.cloudflare.com:3478", "stun:stun.cloudflare.com:53"] },
      { urls: ["turn:turn.cloudflare.com:3478?transport=udp", "turn:turn.cloudflare.com:53?transport=udp", "turn:turn.cloudflare.com:80?transport=tcp", "turns:turn.cloudflare.com:443?transport=tcp"], username: "u", credential: "p" }] }), { status });
  };
  try {
    const ok = await ask("https://w3nl.github.io"), body = await ok.text();
    expect(ok.status).toBe(200);
    expect(ok.headers.get("Access-Control-Allow-Origin")).toBe("https://w3nl.github.io");
    expect(JSON.parse(body)).toEqual({ iceServers: [{ urls: ["turn:turn.cloudflare.com:3478?transport=udp", "turns:turn.cloudflare.com:443?transport=tcp"], username: "u", credential: "p" }] });
    expect(body).not.toContain("secret");
    expect(asked).toEqual([["https://rtc.live.cloudflare.com/v1/turn/keys/kid/credentials/generate-ice-servers", "Bearer secret", 86400]]);
    expect((await ask("https://my-branch.svenska-rallyt.pages.dev")).status).toBe(200);
    for (const o of ["", "https://evil.test", "https://w3nl.github.io.evil.test", "https://evilsvenska-rallyt.pages.dev"]) expect((await ask(o)).status, o).toBe(403);
    expect((await ask("https://w3nl.github.io", {})).status).toBe(503);
    expect((await ask("https://w3nl.github.io", { ...env, LIMIT: { limit: async () => ({ success: false }) } })).status).toBe(429);
    status = 401;
    expect((await ask("https://w3nl.github.io")).status).toBe(502);
  } finally { globalThis.fetch = real; }
});
