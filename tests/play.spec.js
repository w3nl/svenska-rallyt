// tools/play-upload.js: the bundle goes to Google Play's internal testing track. Google is a stand-in here.
const { test, expect } = require("@playwright/test");
const crypto = require("crypto");
const { upload, failure, releaseNotes } = require("../tools/play-upload");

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
