// tools/play-upload.js: the bundle goes to Google Play's internal testing track; tools/play-store.js: the store page.
// Google is a stand-in here.
const { test, expect } = require("@playwright/test");
const crypto = require("crypto");
const { upload, failure, releaseNotes } = require("../tools/play-upload");
const store = require("../tools/play-store");

const pair = crypto.generateKeyPairSync("rsa", { modulusLength: 2048 });
const KEY = JSON.stringify({ type: "service_account", client_email: "robot@test", private_key: pair.privateKey.export({ type: "pkcs8", format: "pem" }), token_uri: "https://elsewhere.test/" });

// fail(call, how often this one was made) gives a refusal's message, or nothing
async function google(fail, run) {
  const calls = [], real = global.fetch;
  global.fetch = async (url, o = {}) => {
    const u = new URL(url), c = { at: `${o.method} ${u.host}${u.pathname}`, query: u.search, body: o.body, auth: (o.headers || {}).Authorization };
    calls.push(c);
    const no = fail(c, calls.filter((k) => k.at === c.at).length);
    if (no === "lost") throw new TypeError("fetch failed");
    if (no) return new Response(JSON.stringify({ error: { message: no } }), { status: no === "Backend error" ? 503 : 403 });
    const body = u.host.startsWith("oauth2") ? { access_token: "tok" } : u.pathname.endsWith("/bundles") ? { versionCode: 140 } : { id: "e1" };
    return new Response(o.method === "DELETE" ? null : JSON.stringify(body), { status: o.method === "DELETE" ? 204 : 200 });
  };
  try { return { calls, ...(await run().then((done) => ({ done }), (error) => ({ error }))) }; } finally { global.fetch = real; }
}
const NOTES = [{ language: "en-GB", text: "New" }];
const send = () => upload(KEY, Buffer.from("aab"), "1.140 (game v59)", NOTES);
const EDITS = "androidpublisher.googleapis.com/androidpublisher/v3/applications/nl.w3nl.svenskarallyt/edits";

test("the bundle becomes a release on the internal testing track, and nothing else", async () => {
  const { calls, done } = await google(() => "", send);
  expect(done).toEqual({ versionCode: 140, status: "completed" });
  expect(calls.map((c) => c.at)).toEqual(["POST oauth2.googleapis.com/token", `POST ${EDITS}`,
    `POST ${EDITS.replace(".com/", ".com/upload/")}/e1/bundles`, `PUT ${EDITS}/e1/tracks/internal`, `POST ${EDITS}/e1:commit`]);
  const [head, claims, sign] = calls[0].body.get("assertion").split(".");
  expect(crypto.verify("RSA-SHA256", Buffer.from(head + "." + claims), pair.publicKey, Buffer.from(sign, "base64url"))).toBe(true);
  expect(calls.slice(1).every((c) => c.auth === "Bearer tok")).toBe(true);
  expect(JSON.parse(calls[3].body)).toEqual({ track: "internal", releases: [{ name: "1.140 (game v59)", versionCodes: ["140"], status: "completed", releaseNotes: NOTES }] });
  expect(calls[4].query).toBe("?changesInReviewBehavior=ERROR_IF_IN_REVIEW"); // never take back what Google is reviewing
});

test("an app that is not published yet gets a draft release", async () => {
  const { calls, done } = await google((c, n) => (c.at.endsWith(":commit") && n === 1 ? "Only releases with status draft may be created on draft app." : ""), send);
  expect(done.status).toBe("draft");
  expect(calls.filter((c) => c.at.startsWith("PUT")).map((c) => JSON.parse(c.body).releases[0].status)).toEqual(["completed", "draft"]);
});

test("a refusal says what went wrong, and leaves nothing half done; a wrong key is never sent", async () => {
  const { calls, error } = await google((c) => (c.at.endsWith("/bundles") ? "Version code 140 has already been used." : ""), send);
  expect(failure(error)).toContain("Not in Google Play.");
  expect(error.message).toBe("Uploading the bundle: 403 Version code 140 has already been used.");
  expect(calls.at(-1).at).toBe(`DELETE ${EDITS}/e1`);
  expect(calls.some((c) => /tracks|commit/.test(c.at))).toBe(false);
  for (const key of ["", "abc", "{}"]) {
    const bad = await google(() => "", () => upload(key, Buffer.from("aab"), "x"));
    expect(bad.error.message).toContain("PLAY_SERVICE_ACCOUNT");
    expect(bad.calls).toEqual([]);
  }
});

test("no clear answer to the last step is not called a failure: the release may be there", async () => {
  for (const no of ["lost", "Backend error"]) {
    const { calls, error } = await google((c) => (c.at.endsWith(":commit") ? no : ""), send);
    expect(failure(error)).toContain("may be there or not");
    expect(failure(error)).not.toContain("Not in Google Play");
    expect(calls.at(-1).at).toBe(`POST ${EDITS}/e1:commit`); // no second try and nothing taken away
  }
  const { error } = await google((c) => (c.at.endsWith(":commit") ? "Changes are in review." : ""), send);
  expect(failure(error)).toContain("Not in Google Play."); // a refusal is clear
});

test("what is new is there in the three languages, and fits in Google Play", async () => {
  const notes = releaseNotes();
  expect(notes.map((n) => n.language)).toEqual(["en-GB", "nl-NL", "sv-SE"]);
  for (const n of notes) expect(n.text.length).toBeLessThanOrEqual(500);
});

// ---- the store page (tools/play-store.js) ----
// Google with this page in it: { language: { title, …, images: { type: [sha256, …] } } }
async function storeAt(there, publish, no = () => "") {
  const calls = [], real = global.fetch;
  global.fetch = async (url, o = {}) => {
    const u = new URL(url), at = `${o.method || "GET"} ${u.pathname.replace(/^.*\/edits/, "")}`;
    calls.push({ at, up: u.pathname.startsWith("/upload/"), query: u.search, body: o.body, type: (o.headers || {})["Content-Type"] });
    const why = no(at);
    if (why) return new Response(JSON.stringify({ error: { message: why } }), { status: 403 });
    const [, , , language, type] = u.pathname.replace(/^.*\/edits/, "").split("/");
    const body = u.host.startsWith("oauth2") ? { access_token: "tok" } : at === "GET /e1/listings" ? { listings: Object.entries(there).map(([l, { images, ...texts }]) => ({ language: l, ...texts })) }
      : at.startsWith("GET") ? { images: ((there[language].images || {})[type] || []).map((sha256) => ({ sha256 })) } : { id: "e1" };
    return new Response(o.method === "DELETE" ? null : JSON.stringify(body), { status: o.method === "DELETE" ? 204 : 200 });
  };
  try { return { calls, ...(await store.updateStore(KEY, store.storePage(), publish).then((done) => ({ done }), (error) => ({ error }))) }; } finally { global.fetch = real; }
}
const asItIs = () => Object.fromEntries(store.storePage().map((p) => [p.language, { ...p.texts, images: Object.fromEntries(Object.entries(p.images).map(([t, l]) => [t, l.map((i) => i.sha256)])) }]));
const writes = (calls) => calls.filter((c) => !c.at.startsWith("GET") && c.at !== "POST " && !c.at.includes("token")).map((c) => c.at);

test("the store page: only what differs is sent, the pictures in their order, and what it said is reported", async () => {
  const there = asItIs();
  there["nl-NL"].shortDescription = "Oud";
  there["sv-SE"].images.phoneScreenshots.reverse();
  const { calls, done } = await storeAt(there, true);
  expect(done.changes).toEqual(["nl-NL: shortDescription", "sv-SE: phoneScreenshots (8 → 8)"]);
  expect(done.was).toEqual(["nl-NL shortDescription:\nOud"]);
  const shots = "/e1/listings/sv-SE/phoneScreenshots";
  expect(writes(calls)).toEqual(["PATCH /e1/listings/nl-NL", `DELETE ${shots}`, ...Array(8).fill(`POST ${shots}`), "POST /e1:commit"]);
  const sent = calls.filter((c) => c.at === `POST ${shots}`), page = store.storePage().find((p) => p.language === "sv-SE");
  expect(sent.every((c, i) => c.up && c.type === "image/jpeg" && page.images.phoneScreenshots[i].data.equals(c.body))).toBe(true);
  expect(calls.at(-1).query).toBe("?changesInReviewBehavior=ERROR_IF_IN_REVIEW");
});

test("the store page: a look, or a page that is up to date, changes nothing", async () => {
  const look = await storeAt({ "en-US": { title: "x" } }, false);
  expect(look.done.changes).toHaveLength(3 * 6);
  expect(look.done.others).toEqual(["en-US"]);
  expect(writes(look.calls)).toEqual(["DELETE /e1"]);
  const same = await storeAt(asItIs(), true);
  expect(same.done.changes).toEqual([]);
  expect(writes(same.calls)).toEqual(["DELETE /e1"]);
});

test("the store page: a new language is made, and a refusal leaves nothing half done", async () => {
  const there = asItIs(); delete there["sv-SE"];
  const { calls } = await storeAt(there, true);
  expect(writes(calls)[0]).toBe("PUT /e1/listings/sv-SE");
  expect(writes(calls).at(-1)).toBe("POST /e1:commit");
  const bad = await storeAt({}, true, (at) => (at.startsWith("PUT") ? "The caller does not have permission" : ""));
  expect(store.failure(bad.error)).toContain("has not changed");
  expect(writes(bad.calls).at(-1)).toBe("DELETE /e1");
  expect(writes(bad.calls).some((a) => a.includes("commit"))).toBe(false);
});

test("the store page: a text that is too long or missing is refused before anything is sent", () => {
  const md = (short) => "## Main store listing\n" + ["en-GB", "nl-NL", "sv-SE"].map((l) => `### X (${l})\n` + ["Name", short, "Long"].map((t) => "```text\n" + t + "\n```\n").join("")).join("") + "## Next\n";
  expect(store.storeTexts(md("Short"))["nl-NL"]).toEqual({ title: "Name", shortDescription: "Short", fullDescription: "Long" });
  expect(() => store.storeTexts(md("x".repeat(81)))).toThrow("81 characters");
  expect(() => store.storeTexts("nothing")).toThrow("languages");
});

test("the store page: the promo video goes along, on its own too, and only as a whole YouTube address", async () => {
  const there = asItIs(); there["nl-NL"].video = "https://www.youtube.com/watch?v=aaaaaaaaaaa";
  const { calls, done } = await storeAt(there, true), page = store.storePage().find((p) => p.language === "nl-NL");
  expect(done.changes).toEqual(["nl-NL: video"]);
  expect(JSON.parse(calls.find((c) => c.at === "PATCH /e1/listings/nl-NL").body).video).toBe(page.texts.video);
  const doc = require("fs").readFileSync("docs/store-listings.md", "utf8");
  expect(() => store.storeTexts(doc.replace("https://www.youtube.com/watch?v=", "https://youtu.be/"))).toThrow(/promo video/);
  expect(store.storeTexts(doc.replace(/^\*\*Promo video\*\*.*$/gm, ""))["en-GB"]).not.toHaveProperty("video");
});
