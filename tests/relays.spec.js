// The relay test page (relays.html): it reads the game's own relay list and tests each relay the way Trystero
// talks to it. The test browser cannot reach real relays, so WebSocket is a stand-in with four kinds of relay.
const { test, expect } = require("@playwright/test");

const fakeSecp = "export const utils = { randomPrivateKey: () => new Uint8Array(32).fill(7) }; export const schnorr = { getPublicKey: () => new Uint8Array(32).fill(1), sign: async () => new Uint8Array(64).fill(2) };";

test.beforeEach(async ({ page }) => {
  page.errors = [];
  page.on("pageerror", (e) => page.errors.push(e.message));
  await page.route(/cdn\.jsdelivr\.net/, (route) => route.fulfill({ contentType: "text/javascript", body: fakeSecp }));
  await page.addInitScript(() => {
    // good.test passes messages on, refuse.test says no, mute.test takes them and passes nothing on, dead.test never opens
    const subs = {};
    class FakeSocket {
      constructor(url) {
        this.host = url.replace("wss://", ""); this.readyState = 0;
        setTimeout(() => {
          if (this.host === "dead.test") { this.onerror && this.onerror({}); this.onclose && this.onclose({ code: 1006, reason: "" }); return; }
          this.readyState = 1; this.onopen && this.onopen();
        }, 20);
      }
      reply(d) { setTimeout(() => this.onmessage && this.onmessage({ data: JSON.stringify(d) }), 5); }
      send(s) {
        const d = JSON.parse(s);
        if (d[0] === "REQ") { (subs[this.host] = subs[this.host] || []).push([this, d[1], d[2]]); this.reply(["EOSE", d[1]]); }
        if (d[0] === "EVENT") {
          const ev = d[1];
          if (this.host === "refuse.test") { this.reply(["OK", ev.id, false, "blocked: kind not allowed"]); return; }
          this.reply(["OK", ev.id, true, ""]);
          if (this.host === "good.test") for (const [ws, id, f] of subs[this.host] || []) if (f.kinds.includes(ev.kind) && f["#x"][0] === ev.tags[0][1]) ws.reply(["EVENT", id, ev]);
        }
      }
      close() { this.readyState = 3; }
    }
    window.WebSocket = FakeSocket;
  });
});

test("the relay page lists the game's relays and tells working, refusing, silent and unreachable relays apart", async ({ page }) => {
  await page.goto("/relays.html?lang=nl");
  await expect(page.locator("h1")).toHaveText("Relays testen");
  // the game's own list, read from js/net.js, with two well-known relays to compare
  const list = await page.locator("#list").inputValue();
  expect(list.split("\n")).toContain("relay.primal.net");
  expect(list.split("\n")).toContain("relay.damus.io");
  await page.locator("#list").fill("good.test\nrefuse.test\nmute.test\ndead.test");
  await page.click("#go");
  await expect(page.locator("#summary")).toContainText("1 van de 4 relays werken", { timeout: 20000 });
  const v = (h) => page.locator(`tr[data-relay="${h}"] td[data-verdict]`);
  await expect(v("good.test")).toHaveText("werkt");
  await expect(v("refuse.test")).toHaveText("weigert het bericht (blocked: kind not allowed)");
  await expect(v("mute.test")).toHaveText("geeft het niet door");
  await expect(v("dead.test")).toHaveText("niet bereikbaar");
  await expect(page.locator("#summary code")).toHaveText("good.test");
  expect(page.errors).toEqual([]);
});

test("the relay page speaks English and Swedish too", async ({ page }) => {
  await page.goto("/relays.html?lang=en");
  await expect(page.locator("h1")).toHaveText("Test the relays");
  await page.goto("/relays.html?lang=sv");
  await expect(page.locator("h1")).toHaveText("Testa reläerna");
  expect(page.errors).toEqual([]);
});
