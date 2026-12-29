// Puts the store page in Google Play: the name, both descriptions and the pictures in every language, with the Google Play
// Android Developer API. Only the workflow "Update the store page" (.github/workflows/store.yml) calls it, started by hand;
// see docs/store-listings.md. The texts are the ```text blocks under "Main store listing" there, the promo video the
// **Promo video** line there, the pictures those in docs/store-assets/play/ and icons/icon-512.png. What is the same already stays as it is.
//   PLAY_SERVICE_ACCOUNT   the service account's JSON key (a secret)
//   node tools/play-store.js            only says what would change
//   node tools/play-store.js --publish  changes it (Google reviews it first)
const crypto = require("crypto"), fs = require("fs"), path = require("path");
const { signIn, call, inEdit } = require("./play-upload.js");

const ROOT = path.join(__dirname, ".."), LISTINGS = "docs/store-listings.md";
const LANGUAGES = { "en-GB": "en", "nl-NL": "nl", "sv-SE": "sv" }; // Google Play's name, and the folder with its pictures
const TEXTS = [["title", 30], ["shortDescription", 80], ["fullDescription", 4000]]; // in the document's order, with Google Play's limits
const SHOTS = ["phoneScreenshots", "sevenInchScreenshots", "tenInchScreenshots"]; // all the same; a Chromebook's cannot be sent this way

function sizeOf(data) { // [width, height] of a PNG or JPEG
  if (data.readUInt32BE(0) === 0x89504e47) return [data.readUInt32BE(16), data.readUInt32BE(20)];
  for (let i = 2; i + 9 < data.length && data[i] === 0xff; i += 2 + data.readUInt16BE(i + 2)) {
    if (data[i + 1] >= 0xc0 && data[i + 1] <= 0xc2) return [data.readUInt16BE(i + 7), data.readUInt16BE(i + 5)];
  }
  return [0, 0];
}

function picture(file, width, height) {
  const data = fs.readFileSync(path.join(ROOT, file)), [w, h] = sizeOf(data);
  if (w !== width || h !== height) throw new Error(`${file}: ${w}×${h}, must be ${width}×${height}`);
  return { file, data, type: file.endsWith(".png") ? "image/png" : "image/jpeg", sha256: crypto.createHash("sha256").update(data).digest("hex") };
}

function storeTexts(markdown) {
  const part = (markdown.split(/^## Main store listing$/m)[1] || "").split(/^## /m)[0], texts = {};
  for (const block of part.split(/^### /m).slice(1)) {
    const language = (/^.*\((\w\w-\w\w)\)/.exec(block) || [])[1], found = [...block.matchAll(/^```text\n([\s\S]*?)\n```$/gm)].map((m) => m[1].trim());
    if (found.length !== TEXTS.length) throw new Error(`${LISTINGS}: ${language} has ${found.length} texts, not ${TEXTS.length}`);
    texts[language] = Object.fromEntries(TEXTS.map(([field, max], i) => {
      if (!found[i] || found[i].length > max) throw new Error(`${LISTINGS}: ${language} ${field} has ${found[i].length} characters, must be 1 to ${max}`);
      return [field, found[i]];
    }));
    const video = /^\*\*Promo video\*\*.*$/m.exec(block); // may be left out: then Google Play keeps the one it has
    if (video) {
      const link = /`(https:\/\/www\.youtube\.com\/watch\?v=[\w-]{11})`/.exec(video[0]);
      if (!link) throw new Error(`${LISTINGS}: the ${language} promo video must be \`https://www.youtube.com/watch?v=…\``);
      texts[language].video = link[1];
    }
  }
  if (Object.keys(texts).sort().join() !== Object.keys(LANGUAGES).sort().join()) throw new Error(`${LISTINGS} has the languages ${Object.keys(texts)}, not ${Object.keys(LANGUAGES)}`);
  return texts;
}

/** The whole store page as it is in the repository: [{ language, texts, images: { type: [picture, …] } }, …] */
function storePage() {
  const texts = storeTexts(fs.readFileSync(path.join(ROOT, LISTINGS), "utf8"));
  return Object.entries(LANGUAGES).map(([language, folder]) => {
    const dir = `docs/store-assets/play/${folder}`;
    const shots = fs.readdirSync(path.join(ROOT, dir)).filter((f) => /^screenshot-\d.*\.jpg$/.test(f)).sort().map((f) => picture(`${dir}/${f}`, 1920, 1080));
    if (shots.length < 2 || shots.length > 8) throw new Error(`${dir}: ${shots.length} screenshots, must be 2 to 8`);
    const images = { icon: [picture("icons/icon-512.png", 512, 512)], featureGraphic: [picture(`${dir}/feature-graphic.jpg`, 1024, 500)] };
    for (const type of SHOTS) images[type] = shots;
    return { language, texts: texts[language], images };
  });
}

const plain = (text) => (text || "").replace(/\r\n/g, "\n").trim();

/** Compares the page with Google Play's and, with publish, changes what differs. Returns { changes, was, others }. */
async function updateStore(keyText, page, publish) {
  const auth = await signIn(keyText);
  return inEdit(auth, "Publishing the store page", async (url, up, json) => {
    const there = Object.fromEntries(((await call("Reading the store page", `${url}/listings`, { headers: auth })).listings || []).map((l) => [l.language, l]));
    const changes = [], was = [];
    for (const { language, texts, images } of page) {
      const now = there[language], at = `/listings/${language}`;
      const fields = Object.keys(texts).filter((f) => plain(now && now[f]) !== texts[f]);
      if (fields.length) {
        changes.push(`${language}: ${fields.join(", ")}`);
        if (now) for (const f of fields) was.push(`${language} ${f}:\n${plain(now[f])}`); // so nothing written in Play Console is lost
        // PATCH leaves what is not named (such as a video when the document has none); a language that is not there yet is made with PUT
        if (publish) await call(`Changing the texts (${language})`, url + at, { method: now ? "PATCH" : "PUT", headers: json, body: JSON.stringify({ language, ...texts }) });
      }
      for (const [type, list] of Object.entries(images)) {
        const old = now ? (await call(`Reading the pictures (${language})`, `${url}${at}/${type}`, { headers: auth })).images || [] : [];
        if (old.map((i) => i.sha256).join() === list.map((i) => i.sha256).join()) continue;
        changes.push(`${language}: ${type} (${old.length} → ${list.length})`);
        if (!publish) continue;
        if (old.length) await call(`Taking away the old pictures (${language} ${type})`, `${url}${at}/${type}`, { method: "DELETE", headers: auth });
        for (const p of list) await call(`Uploading ${p.file} (${type})`, `${up}${at}/${type}?uploadType=media`, { method: "POST", headers: { ...auth, "Content-Type": p.type }, body: p.data });
      }
    }
    return { changes, was, others: Object.keys(there).filter((l) => !page.some((p) => p.language === l)) };
  }, (done) => publish && done.changes.length > 0);
}

const failure = (e) => (e.unsure ? "Google Play gave no clear answer, so the store page may have changed or not: look in Play Console." : "The store page has not changed.") +
  ` ${e.message} (see "Straight to Google Play" in ${LISTINGS})`;

async function main() {
  const publish = process.argv.includes("--publish");
  const { changes, was, others } = await updateStore(process.env.PLAY_SERVICE_ACCOUNT || "", storePage(), publish);
  if (was.length) console.log("The texts in Google Play until now:\n\n" + was.join("\n\n") + "\n");
  if (others.length) console.log(`::warning::Google Play also has a store page in ${others.join(", ")}: that is left as it is.`);
  console.log("::notice::" + (!changes.length ? "The store page in Google Play is up to date already." :
    `${publish ? "Sent to Google Play" : "Only a look: this would change"}: ${changes.join("; ")}.`));
}

if (require.main === module) main().catch((e) => { console.log("::error::" + failure(e)); process.exitCode = 1; });
module.exports = { storePage, storeTexts, updateStore, failure, sizeOf };
