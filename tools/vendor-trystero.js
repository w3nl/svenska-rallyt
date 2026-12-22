// `npm run vendor:trystero`: makes vendor/trystero.min.js, the P2P library (Trystero with its Nostr strategy and the
// signing library it needs) as one ES module, and vendor/trystero.LICENSE. Run it only to move to another version
// (VERSION below) and commit both files; the game itself has no build. It installs into a temporary folder, so nothing
// is added to package.json.
const fs = require("fs"), os = require("os"), path = require("path"), { execFileSync } = require("child_process");
const VERSION = "0.27.0", ESBUILD = "0.25.0", NOBLE = "3.3.0";
const ROOT = path.join(__dirname, ".."), tmp = fs.mkdtempSync(path.join(os.tmpdir(), "trystero-"));
const run = (cmd, args) => execFileSync(cmd, args, { cwd: tmp, stdio: "inherit" });
try {
  fs.writeFileSync(path.join(tmp, "package.json"), "{}");
  run("npm", ["install", "--no-audit", "--no-fund", `trystero@${VERSION}`, `@noble/secp256k1@${NOBLE}`, `esbuild@${ESBUILD}`]);
  fs.writeFileSync(path.join(tmp, "entry.js"), 'export { joinRoom, getRelaySockets } from "trystero";\n');
  const banner = `/**
 * @license
 * Trystero ${VERSION}, Copyright (c) 2021 Dan Motzenbecker; @noble/secp256k1 ${NOBLE}, Copyright (c) 2019 Paul Miller
 * SPDX-License-Identifier: MIT
 * Made by tools/vendor-trystero.js: do not edit.
 */`;
  run(path.join(tmp, "node_modules/.bin/esbuild"), ["entry.js", "--bundle", "--minify", "--format=esm", "--target=es2022", "--legal-comments=none", "--banner:js=" + banner, "--outfile=out.js"]);
  fs.copyFileSync(path.join(tmp, "out.js"), path.join(ROOT, "vendor/trystero.min.js"));
  const lic = (p) => fs.readFileSync(path.join(tmp, "node_modules", p, "LICENSE"), "utf8").trim();
  fs.writeFileSync(path.join(ROOT, "vendor/trystero.LICENSE"), `Trystero ${VERSION}\n\n${lic("trystero")}\n\n----\n\n@noble/secp256k1 ${NOBLE}\n\n${lic("@noble/secp256k1")}\n`);
  console.log("Wrote vendor/trystero.min.js and vendor/trystero.LICENSE");
} finally { fs.rmSync(tmp, { recursive: true, force: true }); }
