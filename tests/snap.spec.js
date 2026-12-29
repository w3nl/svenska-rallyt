// The Snap Store login (tools/snap-credentials.js): every way a login gets saved becomes the one form Snapcraft parses,
// base64 of {"t": "u1-macaroon", "v": {"r", "d"}}; anything else stops with a clear error. No browser needed.
const { test, expect } = require("@playwright/test");
const path = require("path");

const SCRIPT = path.join(__dirname, "..", "tools", "snap-credentials.js");
const b64 = (s) => Buffer.from(s).toString("base64");
const R = "MDAxNmxvY2F0aW9uIGFwaS5zbmFwY3JhZnQuaW8K", D = "AgEQZGlzY2hhcmdlLW1hY2Fyb29u";
const u1 = JSON.stringify({ t: "u1-macaroon", v: { r: R, d: D } });

function run(secret, actions = false) {
  const env = { ...process.env, SNAPCRAFT_STORE_CREDENTIALS: secret };
  delete env.GITHUB_ACTIONS;
  if (actions) env.GITHUB_ACTIONS = "true";
  try {
    const res = require("child_process").spawnSync("node", [SCRIPT], { env });
    if (res.status !== 0) return { ok: false, err: String(res.stderr) };
    return { ok: true, err: String(res.stderr), json: JSON.parse(Buffer.from(String(res.stdout), "base64").toString()) };
  } catch (e) { return { ok: false, err: String(e) }; }
}

test("the Snap Store login is turned into the form Snapcraft parses, however it was saved", () => {
  const ini = `[login.ubuntu.com]\nmacaroon = ${R}\nunbound_discharge = ${D}\nemail = rally@example.com\n`;
  const saved = {
    "export-login output": b64(u1),
    "encoded twice": b64(b64(u1)),
    "encoded twice, wrapped": b64(b64(u1)).replace(/(.{76})/g, "$1\n") + "\n",
    "raw JSON": u1,
    "only the macaroons": JSON.stringify({ r: R, d: D }),
    "old login file": ini,
    "old login file in base64": b64(ini)
  };
  for (const [what, secret] of Object.entries(saved)) {
    const res = run(secret);
    expect(res.ok, what).toBe(true);
    expect(res.json, what).toEqual({ t: "u1-macaroon", v: { r: R, d: D } });
    expect(res.err, what).not.toContain(R);   // outside Actions the macaroons never reach the terminal
    expect(res.err, what).not.toContain(D);
  }
  // in GitHub Actions they are masked in the log
  const inActions = run(b64(u1), true);
  expect(inActions.err).toContain(`::add-mask::${R}`);
  expect(inActions.err).toContain(`::add-mask::${D}`);
});

test("a Snap Store login of the wrong kind stops with a clear error, without showing the secret", () => {
  const candid = run(b64(JSON.stringify({ t: "macaroon-secret-type", v: "secret-candid" })));
  expect(candid.ok).toBe(false);
  expect(candid.err).toContain("not Ubuntu One");
  expect(candid.err).not.toContain("secret");
  // nothing from the secret, not even a key name, ends up in the log
  const keys = run(b64(JSON.stringify({ "secret-key-name": "x", r: R })));
  expect(keys.ok).toBe(false);
  expect(keys.err).not.toContain("secret");
  for (const bad of ["", "hello world", b64(JSON.stringify({ r: R }))]) {
    const res = run(bad);
    expect(res.ok).toBe(false);
    expect(res.err).toContain("::error::");
    expect(res.err).not.toContain(R);
  }
});
