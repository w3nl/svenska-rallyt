// Svenska Rallyt: turns the secret SNAPCRAFT_STORE_CREDENTIALS into the one form Snapcraft accepts, and prints that on stdout.
// Used by .github/workflows/linux.yml before "snapcraft upload".
//
// Snapcraft (craft-store) base64-decodes the variable and then wants JSON with Ubuntu One macaroons:
//   {"t": "u1-macaroon", "v": {"r": "<root>", "d": "<discharge>"}}   (or just {"r": …, "d": …})
// Anything else gives "Credentials could not be parsed. Expected valid Ubuntu One credentials." Logins get saved in
// several shapes, so this accepts them all: the output of "snapcraft export-login" (base64), the same encoded once more,
// the decoded JSON, and an old [login.ubuntu.com] file (macaroon = …, unbound_discharge = …), raw or in base64.
// It never prints anything taken from the secret (no values, types or keys); on stderr it only says which shape it found,
// and in GitHub Actions it masks the macaroons in the log before it hands them on.

function fail(msg) {
  console.error(`::error::Snap Store login (SNAPCRAFT_STORE_CREDENTIALS): ${msg}`);
  console.error("Make a new one with: snapcraft export-login --snaps=svenska-rallyt --channels=edge,stable login.txt   (see docs/linux.md)");
  process.exit(1);
}

function fromJson(text) {
  let o;
  try { o = JSON.parse(text); } catch { return null; }
  if (!o || typeof o !== "object") return null;
  if ("t" in o) {
    if (o.t !== "u1-macaroon") fail('it holds credentials of another type, not Ubuntu One ("u1-macaroon"). Export it again without --experimental-login.');
    o = o.v;
  }
  if (!o || typeof o.r !== "string" || typeof o.d !== "string") fail('it is JSON, but without the Ubuntu One macaroons "r" and "d".');
  return { r: o.r, d: o.d };
}

// the old Snapcraft config file: [login.ubuntu.com] with macaroon = … and unbound_discharge = …
function fromIni(text) {
  const get = (k) => (text.match(new RegExp(`^\\s*${k}\\s*=\\s*(\\S+)\\s*$`, "m")) || [])[1];
  const r = get("macaroon"), d = get("unbound_discharge");
  return r && d ? { r, d } : null;
}

function base64Text(text) {
  const s = text.replace(/\s+/g, "");
  if (!s || s.length % 4 === 1 || !/^[A-Za-z0-9+/_-]+={0,2}$/.test(s)) return null;
  const out = Buffer.from(s.replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf8");
  // only text counts as another layer: a single macaroon also looks like base64, but it decodes to bytes
  return out && !out.includes("�") && /^[\x09\x0a\x0d\x20-\x7e]+$/.test(out) ? out : null;
}

function normalise(raw) {
  let text = String(raw || "").trim(), layers = 0;
  if (!text) fail("the secret is empty.");
  for (;;) {
    const found = fromJson(text) || fromIni(text);
    if (found) {
      const shape = fromIni(text) ? "an old [login.ubuntu.com] file" : "Ubuntu One JSON";
      const note = layers === 1 ? "base64-encoded once (as export-login prints it)" : layers === 0 ? "not encoded" : `base64-encoded ${layers} times`;
      // only an Actions runner reads ::add-mask:: (and hides the line); anywhere else it would just print the macaroons
      if (process.env.GITHUB_ACTIONS === "true") for (const v of [found.r, found.d]) console.error(`::add-mask::${v}`);
      console.error(`Snap Store login: ${shape}, ${note}.`);
      return Buffer.from(JSON.stringify({ t: "u1-macaroon", v: found })).toString("base64");
    }
    const next = base64Text(text);
    if (next === null || layers >= 5) fail(layers ? `after ${layers} layer(s) of base64 it is neither Ubuntu One JSON nor a [login.ubuntu.com] file.` : "it is neither base64, Ubuntu One JSON nor a [login.ubuntu.com] file.");
    text = next.trim();
    layers++;
  }
}

if (require.main === module) process.stdout.write(normalise(process.env.SNAPCRAFT_STORE_CREDENTIALS));
module.exports = { normalise };
