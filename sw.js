// @license magnet:?xt=urn:btih:1f739d935676111cfff4b4693e3816e664797050&dn=gpl-3.0.txt GPL-3.0
// Svenska Rallyt: the service worker, so the game installs as an app and plays offline.
// Offline first, one whole release at a time: every file of the game comes from the cache of this release (CACHE),
// filled at install and never patched file by file, so a page never mixes files of two releases. Checking for a new
// release is the browser's job and the page's (settings.js): it fetches sw.js past every HTTP cache when the game
// opens, when it comes back to the front or online, every half hour and when the player asks for it in the settings. A changed sw.js (a new CACHE) installs the whole new
// release beside the old one, then takes over; the page reloads into it, or offers to (see newVersionReady()).
// Raise CACHE together with GAME_VERSION in js/settings.js on every change to the game, and put new files in CORE
// (tools/check.js checks both): without a new CACHE nobody gets the change.
const CACHE = "rallyt-v132";
const CORE = [
  "./", "index.html", "manifest.webmanifest", "LICENSE", "css/game.css", "vendor/three.min.js", "vendor/trystero.min.js", "vendor/fonts/rubik-500.woff2", "vendor/fonts/rubik-800.woff2",
  "js/loading.js", "js/i18n.js", "js/settings.js", "js/audio.js", "js/data.js", "js/look.js", "js/models.js", "js/world.js", "js/carmesh.js", "js/city.js", "js/country.js", "js/mine.js", "js/island.js", "js/rail.js", "js/coast.js", "js/winter.js", "js/vattern.js", "js/midnight.js", "js/canal.js", "js/bothnia.js", "js/faro.js", "js/animals.js", "js/houses.js", "js/homes.js", "js/village.js", "js/people.js", "js/feud.js", "js/names.js", "js/sight.js", "js/treepics.js", "js/collide.js", "js/input.js", "js/net.js", "js/connect.js", "js/help.js", "js/intro.js", "js/stats.js", "js/garage.js", "js/rivals.js", "js/fill.js", "js/cup.js", "js/trip.js", "js/ghost.js", "js/dare.js", "js/codriver.js", "js/own.js", "js/own-files.md", "js/main.js",
  "icons/icon-32.png", "icons/icon-192.png", "icons/icon-512.png", "icons/icon-maskable-512.png", "icons/apple-touch-icon.png",
  "icons/film/home.webp", "icons/film/goteborg.webp", "icons/film/trollhattan.webp", "icons/film/coffee.webp", "icons/film/tunnel.webp", "icons/film/jump.webp", "icons/film/title.webp", "icons/film/end-goteborg.webp", "icons/film/end-trollhattan.webp", "icons/film/way-home.webp", "icons/film/flag-goteborg.webp", "icons/film/flag-trollhattan.webp",
  "icons/rally/arjeplog.webp", "icons/rally/falun.webp", "icons/rally/faro.webp", "icons/rally/gotakanal.webp", "icons/rally/goteborg.webp", "icons/rally/granna.webp", "icons/rally/haparanda.webp", "icons/rally/hogakusten.webp", "icons/rally/osterlen.webp", "icons/rally/riksgransen.webp", "icons/rally/smaland.webp", "icons/rally/stockholm.webp", "icons/rally/trollhattan.webp",
  "icons/scenes/feud.webp", "icons/scenes/smaland.webp", "icons/scenes/varmland.webp", "icons/scenes/jamtland.webp", "icons/scenes/dalarna.webp", "icons/scenes/abisko.webp", "icons/scenes/hogakusten.webp", "icons/scenes/gotland.webp", "icons/scenes/stekenjokk.webp", "icons/scenes/trollhattan.webp", "icons/scenes/goteborg.webp", "icons/scenes/stockholm.webp", "icons/scenes/osterlen.webp", "icons/scenes/roslagen.webp", "icons/scenes/tannforsen.webp", "icons/scenes/dalsland.webp", "icons/scenes/falun.webp", "icons/scenes/oland.webp", "icons/scenes/kiruna.webp", "icons/scenes/bohuslan.webp", "icons/scenes/torsby.webp", "icons/scenes/granna.webp", "icons/scenes/arjeplog.webp", "icons/scenes/gotakanal.webp", "icons/scenes/faro.webp", "icons/scenes/haparanda.webp", "icons/scenes/riksgransen.webp",
  "vendor/textures/grass.webp", "vendor/textures/gravel.webp", "vendor/textures/asphalt.webp", "vendor/textures/rock.webp", "vendor/textures/snow.webp", "vendor/textures/bark.webp", "vendor/textures/wood.webp", "vendor/textures/boards.webp", "vendor/textures/tiles.webp", "vendor/textures/straw.webp", "vendor/textures/leaf_spruce.webp", "vendor/textures/leaf_spruce_snow.webp", "vendor/textures/leaf_pine.webp", "vendor/textures/leaf_birch.webp", "vendor/textures/leaf_grass.webp",
  "vendor/voice/voice.json", "vendor/film/films.json",
  "vendor/voice/co-nl-pim.mp3", "vendor/voice/story-nl-pim.mp3", "vendor/voice/co-nl-ronnie.mp3", "vendor/voice/story-nl-ronnie.mp3", "vendor/voice/co-nl-nathalie.mp3", "vendor/voice/story-nl-nathalie.mp3", "vendor/voice/co-en-cori.mp3", "vendor/voice/story-en-cori.mp3", "vendor/voice/co-en-alba.mp3", "vendor/voice/story-en-alba.mp3", "vendor/voice/co-en-north.mp3", "vendor/voice/story-en-north.mp3", "vendor/voice/co-sv-nst.mp3", "vendor/voice/story-sv-nst.mp3", "vendor/voice/trip-nl-pim.mp3", "vendor/voice/trip-nl-ronnie.mp3", "vendor/voice/trip-nl-nathalie.mp3", "vendor/voice/trip-en-cori.mp3", "vendor/voice/trip-en-alba.mp3", "vendor/voice/trip-en-north.mp3", "vendor/voice/trip-sv-nst.mp3",
  "vendor/models/animals.bin", "vendor/models/people.bin", "vendor/models/female_04.webp", "vendor/models/female_05.webp", "vendor/models/female_09.webp", "vendor/models/female_14.webp", "vendor/models/male_04.webp", "vendor/models/male_05.webp", "vendor/models/male_10.webp", "vendor/models/male_17.webp"
];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(CORE.map((u) => new Request(u, { cache: "reload" })))).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k.startsWith("rallyt-") && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// Offline first: the file from this release's cache; only what is not part of the release goes to the network.
// A navigation (the page itself, with any ?room=… link) gets the release's index.html.
self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET" || new URL(req.url).origin !== location.origin) return; // other sites: the browser's own way
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    // opening the game (with or without a room link) offline gives the game; another page (relays.html, connection.html) its own
    const path = new URL(req.url).pathname, game = path.endsWith("/") || path.endsWith("/index.html");
    const hit = await cache.match(req, { ignoreSearch: true }) || (req.mode === "navigate" && game ? await cache.match("index.html") : undefined);
    if (hit) return hit;
    // the big pictures (icons/…/big/, js/loading.js) are not kept: without internet the small one of the same name
    const small = /\/icons\/(scenes|film)\/big\//.test(path) && await cache.match(path.replace("/big/", "/"));
    if (!small) return fetch(req);
    return fetch(req).then((r) => (r.ok ? r : small), () => small);
  })());
});
// @license-end
