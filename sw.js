// @license magnet:?xt=urn:btih:1f739d935676111cfff4b4693e3816e664797050&dn=gpl-3.0.txt GPL-3.0
// Svenska Rallyt: the service worker, so the game installs as an app and plays offline.
// Network first (you always get the newest version when online), the cache when offline or when the network fails.
// Raise CACHE together with GAME_VERSION in js/settings.js on every change to the game, and put new files in CORE
// (tools/check.js checks both). Every file is fetched past the browser's own HTTP cache: GitHub Pages lets it keep
// files for 10 minutes, and right after an update a stale index.html or script could meet newer ones.
const CACHE = "rallyt-v2";
const CORE = [
  "./", "index.html", "manifest.webmanifest", "LICENSE", "css/game.css", "vendor/three.min.js",
  "js/i18n.js", "js/settings.js", "js/audio.js", "js/data.js", "js/world.js", "js/collide.js", "js/input.js", "js/net.js", "js/help.js", "js/main.js",
  "icons/icon-32.png", "icons/icon-192.png", "icons/icon-512.png", "icons/icon-maskable-512.png", "icons/apple-touch-icon.png"
];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(CORE.map((u) => new Request(u, { cache: "reload" })))).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k.startsWith("rallyt-") && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// Network first: the newest files when the network answers well and in time. The cache holds one whole release,
// filled when this version installs and never patched file by file, so offline you always get a coherent set.
// A network that fails, answers with an error (such as 503) or takes longer than NET_WAIT gets the cached file.
const NET_WAIT = 4000;
self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET" || new URL(req.url).origin !== location.origin) return; // fonts and the P2P library: the browser's own way
  e.respondWith((async () => {
    const cached = await caches.match(req, { ignoreSearch: true, cacheName: CACHE }) ||
      (req.mode === "navigate" ? await caches.match("index.html", { cacheName: CACHE }) : undefined);
    const net = fetch(req, { cache: "no-cache" });
    if (!cached) return net; // not part of the release: the network decides
    const timeout = new Promise((ok) => setTimeout(() => ok(null), NET_WAIT));
    try {
      const res = await Promise.race([net, timeout]);
      return res && res.ok ? res : cached;
    } catch (_) { return cached; }
  })());
});
// @license-end
