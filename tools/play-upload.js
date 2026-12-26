// Puts a signed app bundle (.aab) in Google Play as a release on the internal testing track, with the Google Play
// Android Developer API. Only the workflow "Build the Android app" calls it, for a run started by hand; see
// docs/android.md. No packages: the service account's key signs a short-lived token here, with Node's own crypto.
//   PLAY_SERVICE_ACCOUNT   the service account's JSON key (a secret)
//   node tools/play-upload.js <bundle.aab> <release name>
// What players read under "What's new" is android/release-notes/<language>.txt.
const crypto = require("crypto"), fs = require("fs"), path = require("path");

const PACKAGE = "nl.w3nl.svenskarallyt", TRACK = "internal";
const API = "https://androidpublisher.googleapis.com", SCOPE = "https://www.googleapis.com/auth/androidpublisher";
const TOKEN_URL = "https://oauth2.googleapis.com/token"; // always Google's own, whatever the key file says

const NOTES = path.join(__dirname, "../android/release-notes"), NOTES_MAX = 500; // Google Play's limit per language

function releaseNotes() {
  return fs.readdirSync(NOTES).filter((f) => f.endsWith(".txt")).sort().map((f) => {
    const text = fs.readFileSync(path.join(NOTES, f), "utf8").trim();
    if (!text || text.length > NOTES_MAX) throw new Error(`android/release-notes/${f}: ${text.length} characters, must be 1 to ${NOTES_MAX}`);
    return { language: f.slice(0, -4), text };
  });
}

function readKey(text) {
  let key;
  try { key = JSON.parse(text); } catch (_) { throw new Error("PLAY_SERVICE_ACCOUNT is not JSON: paste the whole key file, from { to }"); }
  if (!key || key.type !== "service_account" || !key.client_email || !key.private_key) throw new Error("PLAY_SERVICE_ACCOUNT is not a service account's key file");
  return key;
}

async function call(what, url, options) {
  const res = await fetch(url, options), text = await res.text();
  let body = {};
  try { body = text ? JSON.parse(text) : {}; } catch (_) { /* not JSON: the status says enough */ }
  if (res.ok) return body;
  const why = (body.error && body.error.message) || body.error_description || body.error || "no explanation";
  throw Object.assign(new Error(`${what}: ${res.status} ${why}`), { refused: res.status < 500 });
}

async function token(key) {
  const now = Math.floor(Date.now() / 1000), part = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const head = part({ alg: "RS256", typ: "JWT" }) + "." + part({ iss: key.client_email, scope: SCOPE, aud: TOKEN_URL, iat: now, exp: now + 1800 });
  const jwt = head + "." + crypto.sign("RSA-SHA256", Buffer.from(head), key.private_key).toString("base64url");
  const got = await call("Signing in", TOKEN_URL, { method: "POST", body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: jwt }) });
  return got.access_token;
}

// Everything happens in an "edit": nothing changes in Play Console until it is committed as a whole. work(url, uploadUrl, json)
// makes the changes; with a last(result) that says no, the edit is thrown away again instead of committed.
async function inEdit(auth, what, work, last = () => true) {
  const app = `/androidpublisher/v3/applications/${PACKAGE}/edits`, json = { ...auth, "Content-Type": "application/json" };
  let committing = false;
  const edit = await call("Opening the app", API + app, { method: "POST", headers: json, body: "{}" });
  const url = `${API}${app}/${edit.id}`, drop = () => fetch(url, { method: "DELETE", headers: auth }).catch(() => {}); // leave no half edit behind
  try {
    const done = await work(url, `${API}/upload${app}/${edit.id}`, json);
    if (!last(done)) { await drop(); return done; }
    committing = true;
    // without this, a commit takes back whatever Google is reviewing (such as a production release)
    await call(what, `${url}:commit?changesInReviewBehavior=ERROR_IF_IN_REVIEW`, { method: "POST", headers: auth });
    return done;
  } catch (e) {
    // no clear answer to the commit (the line dropped, or an error on Google's side): the change may well be there
    if (committing && !e.refused) throw Object.assign(e, { unsure: true });
    await drop();
    throw e;
  }
}

const release = (auth, bundle, name, releaseNotes, status) => inEdit(auth, "Publishing the release", async (url, up, json) => {
  const { versionCode } = await call("Uploading the bundle", `${up}/bundles?uploadType=media`,
    { method: "POST", headers: { ...auth, "Content-Type": "application/octet-stream" }, body: bundle });
  await call("Making the release", `${url}/tracks/${TRACK}`,
    { method: "PUT", headers: json, body: JSON.stringify({ track: TRACK, releases: [{ name, versionCodes: [String(versionCode)], status, releaseNotes }] }) });
  return { versionCode, status };
});

const signIn = async (keyText) => ({ Authorization: "Bearer " + await token(readKey(keyText)) });

async function upload(keyText, bundle, name, notes) {
  const auth = await signIn(keyText);
  try { return await release(auth, bundle, name, notes, "completed"); } catch (e) {
    if (!/draft app/i.test(e.message)) throw e;
    return release(auth, bundle, name, notes, "draft"); // an app that was never published only takes draft releases
  }
}

async function main() {
  const [file, name] = process.argv.slice(2);
  if (!file || !name) throw new Error("Usage: node tools/play-upload.js <bundle.aab> <release name>");
  const done = await upload(process.env.PLAY_SERVICE_ACCOUNT || "", fs.readFileSync(path.resolve(file)), name, releaseNotes());
  console.log(`::notice::Google Play: "${name}" (version code ${done.versionCode}) is on the internal testing track` +
    (done.status === "draft" ? " as a draft: the app is not published yet, so roll it out in Play Console." : "."));
}

const failure = (e) => (e.unsure ? "Google Play gave no clear answer, so the release may be there or not: look under Internal testing in Play Console before you start another build." : "Not in Google Play.") +
  ` ${e.message} (see "Straight to Google Play" in docs/android.md)`;

if (require.main === module) main().catch((e) => { console.log("::error::" + failure(e)); process.exitCode = 1; });
module.exports = { upload, failure, releaseNotes, signIn, call, inEdit };
