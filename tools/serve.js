// A tiny static server: `npm start`, then open http://127.0.0.1:4191/
const http = require("http"), fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, ".."), PORT = +process.argv[2] || +process.env.PORT || 4191;
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".json": "application/json", ".png": "image/png", ".webp": "image/webp", ".woff2": "font/woff2", ".svg": "image/svg+xml", ".webmanifest": "application/manifest+json", ".mp3": "audio/mpeg", ".webm": "video/webm", ".mp4": "video/mp4", "": "text/plain; charset=utf-8" };
module.exports = { TYPES };
if (require.main === module) http.createServer((req, res) => {
  let url;
  try { url = decodeURIComponent(req.url.split("?")[0]); } catch (_) { res.writeHead(400); return res.end("Bad request"); }
  const file = path.resolve(ROOT, "." + (url.endsWith("/") ? url + "index.html" : url));
  const rel = path.relative(ROOT, file);
  if (rel.startsWith("..") || path.isAbsolute(rel)) { res.writeHead(403); return res.end(); }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); return res.end("Not found"); }
    const head = { "Content-Type": TYPES[path.extname(file)] || "application/octet-stream", "Cache-Control": "no-cache", "Accept-Ranges": "bytes" };
    const part = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || ""); // a part, as a real host gives it (a video seeks with it)
    if (part && (part[1] || part[2])) {
      const n = data.length, a = part[1] ? +part[1] : Math.max(0, n - +part[2]), b = part[1] && part[2] ? Math.min(+part[2], n - 1) : n - 1;
      if (a >= n || a > b) { res.writeHead(416, { "Content-Range": `bytes */${n}` }); return res.end(); }
      res.writeHead(206, { ...head, "Content-Range": `bytes ${a}-${b}/${n}` });
      return res.end(data.subarray(a, b + 1));
    }
    res.writeHead(200, head);
    res.end(data);
  });
}).listen(PORT, "127.0.0.1", () => console.log(`Svenska Rallyt: http://127.0.0.1:${PORT}/`));
