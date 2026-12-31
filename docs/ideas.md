# Ideas for Svenska Rallyt

What is still open, what is being worked on, and what is built. The order in which we take things on is in `docs/roadmap.md`. Keep it that way: when something is built, move its line from *Open* to *Built* in the same pull request. The lessons from building this game are in `docs/lessons.md`. *(from Timmy)* marks an idea or lesson that comes from `w3nl/timmy`.

Last checked against the code: 29 December 2026. *(next)* marks what we would do first.

## Open

### Graphics follow-up

- **Measure on real hardware.** Compare frame times on a typical phone and a desktop across forest, fog and wet roads before raising any default. Chromium's software renderer checks shaders and pictures, not phone FPS.
- **Consider a separate low-resolution mist pass** if it would make shadowed beams clearer or cheaper than marching inside the existing local mist sprites. Avoid a full-screen effect where the mist only takes up a small part of the picture.

### Driving

- **More with a friend's ghost**: open a challenge in the Android app itself instead of the browser, or race the ghosts of the others in a room.
- **More from the co-driver**: distances on long straights ("left 3, 200"), "tightens" and "don't cut", and a comment after a hard hit.
- **A racing wheel with pedals**: find out with a real one what the browser gives (often no standard mapping, a pedal per axis, a range of 900°), then a screen to set it up. `js/input.js` now reads the standard mapping only.
- **Driving about** without opponents, clock or finish, to look at the landscape. Goes well with *Postcards* below.
- **Time added for a long short cut** on a stage: since version 147 crossing the grass to another stretch counts as being there.
- **An arcade setting** with quicker acceleration for younger players, next to the real 0-100 times.

### Cars

- **More cars to race.** Ten were thought up in December 2026; *Kungsfiskare*, *Igelkott*, *Grävling*, *Groda* and *Hare* are built. The owner would rather have the cars with an engine first (*Myskoxe*) and the electric ones later. As always a name of its own (each suggested here is still free), no badges, and as close to the real car as we can.
  - *Ripa* (ptarmigan), **the electric fastback** of today: white, four doors, a high tail, lamps like a hammer on its side and one red light from side to side. All its pull from standstill, four-wheel drive, but heavy. Needs an engine type without gears and with a sound of its own (a rising hum, the tyres and the wind louder), and a HUD without a gear; the next two can use it too.
  - *Trollslända* (dragonfly), **the electric roadster**: low, wide and open, in pale blue, with sharp folds and air openings in the bonnet. Fast and almost silent, so you hear the birds and the gravel.
  - *Korp* (raven), **the big hybrid coupé**: black, long bonnet, short tail, a carbon roof and C-shaped tail lights. A petrol engine on the front wheels and electric motors on the rear ones: four-wheel drive, 600 hp.
  - *Trana* (crane), **the supercar for four**: the big sister of *Kungsfiskare*, longer, with doors that swing up like wings (a nice moment in the menu), a three-cylinder with two turbos and electric motors on all wheels.
  - *Myskoxe* (musk ox), **the army's cross-country car** of the seventies: a square box on tall wheels, green, with portal axles and four or even six driven wheels. Hardly faster than a moped, but it climbs over everything and stays upright in the rough: grass, snow and slopes hardly slow it down.

- **More classics**, from a list the owner sent in December 2026. Most of it is in the game already; *Fasan* and *Fiskgjuse* were built from it, and these are left, in the order that fits best (each name is still free):
  - *Ren* (reindeer), **the square saloon** of 1971 from Göteborg: four doors, sober and safe, a black grille with one round lamp on each side. Its body is nearly *Fasan*'s, with a shorter nose and a four-cylinder.
  - *Gås* (goose), **its estate** of 1973: the same car with an upright tailgate and a roof rack, the forerunner of *Älg*.
  - *Ekorre* (squirrel), **the small estate** of 1978 from Trollhättan: *Lodjur*'s nose and V4, a longer roof with a slanting tail, and a third row of seats that looks backwards.
  - *Kronhjort* (red deer), **the big executive saloon** of 1996 from Göteborg: smoother than *Vildsvin*, chrome round the grille, a straight-six without a turbo, rear-wheel drive.
  - *Sparvhök* (sparrowhawk), **the compact saloon** around the year 2000: small, round and neat. It looks most like what we already have, so it comes last.
- **Cars still to redraw or polish.** All cars were looked at from the front, the rear and the side in December 2026, and everything found then is done: the classics and the pointed coupés redrawn, a real cabin in every closed car, smooth lights up the rear pillars, *Falk*, *Grönfink*, *Mård*, *Järv* and *Björn* after photos. Photos of the real cars from the front, the rear and the side help most, as with *Hermelin* and *Grönfink*. Late December 2026 the sides were laid over measured drawings of the real models: *Varg*'s wheelbase was 10 cm too long, the windscreens of *Varg*, *Hjort* and *Björn* stood some 20 cm too far back, *Björn*, *Säl*, *Järv*, *Hermelin*, *Duvhök* and *Utter* were drawn 15 to 30 cm too long (a car of today is drawn about 0.14 m past its `body` points at each end, so measure the drawn car, not the points), and *Säl* and *Järv* had wheels too big (no: beside photos from the side the smaller ones looked lost in their arches, so both have the big ones back); *Tjäder*, *Lodjur*, *Svala* and *Rödhake* already fitted.

### Tracks

The list of new levels is empty: all the places we picked are built, and Fårö after them. Three more were thought of: Visby in its medieval week in August, Norrköping with the falls between its old mills, and a ski race by torchlight on lake Siljan at midwinter. A new one should have something no other level has.

And for the levels there are:

- **Falls on other rivers** (`falls` is there to use, also a `great` one across the whole river).
- **Österlen in other seasons**: stubble and straw bales in August, sugar beet in the autumn.
- **Puddles** that splash and pull at the wheel in the rain.

### Racing together

- **Your own tracks and cars in a room** (`js/own.js`): the host sends the file along, everyone builds the same world from it. Needs a step in which every player has it before the start, and a higher `NET_PROTO`.
- **A chat or quick emotes** in the room (👍 🚗💨 ❄️).
- **Votes** for the track and the season before a race (now the host picks).
- **A local test transport** (two tabs talking through `BroadcastChannel`), so racing together can be tested without the internet.
- **Car-to-car bumps on the simulation clock**: a bump uses the other car's drawn (eased) position, which follows the screen's frame rate; predict their position per fixed step instead, so a bump is the same on a slow and a fast screen.
- **A stronger brake on the TURN key service** than 60 requests a minute per address (`docs/turn.md`, *Abuse*), if the usage in Cloudflare's dashboard looks odd.

### The game around it

- **More upgrades as prizes**: a roof rack, studded tyres, mud flaps, won by finishing stages or beating a time.
- **Save codes**: copy your best times to another device.
- **A demo that plays itself** after a while in the menu, and **the maker's notes**: small optional secrets. *(from Timmy)*
- **More places to play**: itch.io first (a zip of the built site, and people find games there), then a Chrome and Firefox extension. *(from Timmy)*
- **"Is something wrong with this car?"** in the garage: a link to a report with the car's name and the game's version filled in. Owners of the real cars see a wrong wheel or lamp at once, and are glad to say so. The report is public, so say that, and send nothing by itself.
- **A museum to drive through**: a hall with every car by its `year`, with its line of history; stop beside one, step in and drive it out onto the road. A nicer way to choose a car than ◀ ▶, not instead of it.

### Finding players

What people who write about free car games stop at: cars they recognise by their grille and lamps, that it costs nothing, and that somebody made it out of love for them.

- **A press note** in Dutch, English and Swedish, with a few sharp pictures and the film, for the fan sites, clubs and magazines of both car towns. Our story: two neighbours, two towns, one rally through Sweden, at once in the browser where others ask for gigabytes. Owners have missed the Swedish cars in the big racing games since the nineties; here everything is about them. No makes, model names or other games in it: "in the spirit of Swedish classics from Göteborg and Trollhättan".
- **"Drive your own old car"** larger on the promo page and in that note. People want *their* car: choose it, its colour, its number plate, or make it yourself from a file (`js/own.js`). That last one is hard to find now.
- **Current films of our own on the promo page** instead of the videos on YouTube, whenever new ones have been made anyway (`npm run video`); not a reason to make them.

### Cars, weather and ways to play

In the order we would build them:

1. **Text on the number plates** *(built, version 117)*: a word of your own (garage, *Looks*), an opponent's name, else a number each car has from itself.
2. **Medals per track** *(built, version 160)*: bronze, silver, gold for the car you drive (`js/medals.js`).
3. **Stripes and ready-made looks** in the garage, some to be earned, beside the plain colours, and your look as a short code to share.
4. **Looking back at the race**: a replay with the intro's cameras *(built, version 164)*, and a photo mode *(built, version 165)*.
5. **The driver's seat** as a camera: dashboard, hands on the wheel, mirror, wipers. The biggest one: our cabins are made to be seen from outside.
6. **Races by year**: only cars of one time against each other. The cars already have their `year`. Also small events round one moment in a car's life (its first winter, its first turbo), told in a line or two.
7. **Worn cars**: the faults a model is known for (rust, a warning lamp, a smoking turbo), as a wink.

What makes its cars look good, for when we draw ours again (the lamp glass, the glow and the shut lines are built, version 117): clear lamp glass with the reflectors deep behind it and a soft glow round a lit lamp, grey rubbing strips and sills with a shade of their own, thin shut lines, tyres with a visible side wall, and drivers with a face. For the levels: real street plans from open map data (OpenStreetMap; that needs its credit in the game), and near the road guard rails, tyre stacks, cones and warning signs that make a road into a course: that fits *Rally day* in `docs/roadmap.md`.

More seen in other driving games, in December 2026: in the garage each car's own paints with a name and a line of history, a row of colours typical of the time, the kind of paint (pearl, metallic, gloss, satin), *Surprise me*, and undo and redo; on the roads cracked and patched tarmac, concrete edges and kerbs, and mown grass banks; a button that leaves only the speedometer lit, once there is a driver's seat to sit in.

### Roads and ways to play

- **Real roads with real heights.** A road's line and height taken from map data, with what stands beside it made up: for us a road from OpenStreetMap (with its credit in the game) and the height from Lantmäteriet's open elevation data, turned into a level's `route` and `rise(u)`.
- **Postcards**: fixed views along a road, each with its distance (the waterfall, the lighthouse, the balloons, the drawbridge), where you stop and keep a picture. Goes with the photo mode above.
- **A daily trial**: one short stretch a day, the same for everyone, in an ordinary car, with a time to share that friends can beat for a week. The dare links (`js/dare.js`) already carry a whole race.
- **A wet road that mirrors the low sun**: see *Puddles* under *Tracks* and step 7 of `docs/roadmap.md`.
- **Points for new kilometres**: points for every new 100 m of road and none for driving the same stretch again, which rewards exploring a long stage.

### Loading more smoothly

- **Compiling shaders without waiting for them.** A program seen before is no longer built again (`keepPrograms()`, version 135), so what is left is the first time a material is drawn. Three.js r128 asks for a program's uniforms straight after linking it, so the page waits for each in turn. To have the driver build them side by side, the sources could be caught with a second renderer whose drawing does nothing and linked ahead in the game's own context, `KHR_parallel_shader_compile` telling when they are done: a program with the same source then comes from the browser's cache (0.6 instead of 8 ms in software). Worth it only if a phone still stands still at the first start.
- **Uploading textures one at a time**, `renderer.initTexture()` (also in r128), a few per frame and on a phone one, instead of all of them in the first picture that shows them.
- **Making textures in a worker.** The `SURFACES` worked out in code (`surface()` in `js/look.js`) could be made in a Web Worker as typed arrays, so the main thread only uploads them.
- **Fetching ahead by the line.** `<link rel="prefetch">` for what the next track or car needs, more of it on a fast line (`navigator.connection.downlink`) and nothing with `saveData`, as `bigPics()` already does for the pictures.
- **A start that failed**: remember a lost or refused WebGL start and offer low quality the next time at once.

### Other countries (on hold)

The owner put this aside in December 2026. What is worth knowing when it comes back:

- **One game with a land to pick, not a copy per country.** Two copies on `w3nl.github.io` would break each other: they share `localStorage` (every key starts with `rallyt-`), and `sw.js` deletes every cache starting with `rallyt-` but its own. A separate app later would be an *edition* built from this repository (its own name, icon, app id, storage prefix and cache name), never a fork. Keep the app id, web address and `rallyt-` keys whatever the game is called, or players lose their progress and links.
- **What is Swedish in the code**, and would need to come from a land: the flag, the finish arch and the blue and yellow of `css/game.css`; the red cottages (`house()`, also behind the edge's fence); the midsummer pole, snowman and hunting tower at the start; the gärdsgård fence; moose and reindeer with their signs; spruce, pine and birch; lupins, road posts and snow poles; town fronts (`facade()`); `RIVAL_NAMES`; `CUPS`; the intro; the first level `"smaland"` in `js/main.js` and `js/loading.js`. The driving, collisions, opponents, garage, ghost, rooms and most level fields work anywhere.
- **How it could fit:** a table `LANDS` (Sweden first) and a file per land that adds its levels and cars; a level says `land: "de"`, without it it is Swedish; a new shape is a word in the data and a builder in code, never `if (land === …)` in `world.js`; level keys and car names stay unique over all lands; raise `NET_PROTO` when a land adds cars (`hello` sends a car's number). First step: `LANDS` with only Sweden and every level's `obstacles` exactly the same as before.
- **New needs:** driving on the left (signs on the other side, the wheel on the right) and a km/h or mph setting; a new language means some 390 texts and `num()`'s decimal comma.
- **Order if it comes:** Germany first (forest, waterfalls, castles over rivers, a harbour: most of it the game can already do), then Italy or France, the United Kingdom, Japan, the USA. Every car name is checked against car models and trademarks first; places are real, but avoid the names of existing rallies and circuits.

## Being worked on

- **More for the garage**: longer or shorter gears, softer or harder springs, a horn, a colour for the wheels of your choice, stickers and number roundels.

## Built

### A more believable rally picture

The goal is to make the roads, cars and Swedish landscape feel real from the driver's camera, not to change how the rally drives. Keep the HUD and road hazards readable at speed. Generate the scenery and vegetation in the browser; keep UI, loading pictures and model textures. Boats remain background scenery.

The rendering changes went in this order so each could be judged from the rally camera before the next:

1. **Procedural materials.** Layered terrain, timber, plaster, roof tile and foam patterns, generated needle and leaf cards, and ridged distant mountains that leave the drivable ground alone. Keep only fine grain in repeating road and ground tiles. Put broad stains and wear in world space, using the same noise to shift the grain so that a straight road never looks like a row of identical squares.
2. **Height-derived normals.** Surface relief packed with colour and blended on slopes and round shapes. Three independently moving ripple scales on open water above low quality.
3. **Roughness.** The same PBR lighting distinguishes lacquer, water and damp rock from bark, moss and plaster.
4. **Ambient occlusion.** Soft contact darkness under trees and walls, inside crowns and in the cockpit, applied to ambient light.
5. **HDR sky.** Two lit cloud layers, the level's sun and weather, and the same sky for ambient tint and reflections.
6. **Soft sun shadows.** A stable near map and, at high quality where there is headroom, a wider valley map.
7. **Planar reflections.** One clipped mirrored view of nearby water, broken by ripples and stronger at grazing angles. The sky reflection remains when the extra pass is not used.
8. **Transmission.** Backlighting through leaves and thin wave crests.
9. **Particles.** Bounded, gravity-driven tyre spray and mist on wet surfaces.
10. **Volumetric light.** Sample sun shadows through the existing local mist, without a separate full-screen pass.
11. **Motion blur.** Reproject static scenery using depth and the previous camera. Mask the nearby cars, leave the HUD outside the effect and discard history on camera cuts or with reduced motion.
12. **Colour grade.** Warm highlights and cool shadows through the filmic curve on all qualities. Soft bloom, a slight vignette and fine grain where the desktop can afford them.

**The car comes first.** Keep its silhouette, lacquer, lamps, number plate and damage readable even when the scenery needs to get cheaper. A well-lit dent should stay a dent. Keep the full mesh for your own car and let the paint reflect the sky, with a simple horizon highlight even at low quality.

**Performance gate:** drop distant shadows, the mirrored view, post-processing and distant detail first. If that is not enough, lower the scenery resolution, not the car's. Enlarge the scene with its depth so an obstacle can still hide the car. Draw the car and its spray at the chosen quality's base resolution. Reuse the game's adaptive resolution; smaller scenery tiles and simpler foliage keep the phone path light.

Matched comparisons: Dalsland on desktop ([before](screenshots/graphics-dalsland-desktop-before.webp), [after](screenshots/graphics-dalsland-desktop-after.webp)) and Gotland on a landscape phone ([before](screenshots/graphics-gotland-phone-before.webp), [after](screenshots/graphics-gotland-phone-after.webp)). Compare the same car in Småland with [full-size scenery](screenshots/graphics-car-full.webp) and [half-size scenery](screenshots/graphics-car-half.webp).

#### What it cost in a race

Release 141 also reduced the offline files from 17,106,411 to 15,413,761 bytes (−9.9%). Count each file in the service worker's `CORE` once: `./` and `index.html` are the same file. This measures file sizes, not compressed network traffic.

Compared the scripts from `eae020c` with release 141 in headless Chromium on an Intel Iris Xe (Mesa, WebGL 2). For each profile we drove Småland, Dalsland and wet Dalarna in the order **old, new, new, old**: 48 runs of 12 seconds after warming up. Lodjur started at 24 m/s with three opponents in the race, using the promo video's driver at 0.86 pace. We measured intervals between game frames, not simulation steps. Each row pools six runs per version; FPS is frames divided by elapsed time. Lower frame times are better.

| Profile (before → after) | FPS | 95th percentile (ms) | Longest interval (ms) | Intervals over 50 ms |
|---|---:|---:|---:|---:|
| Desktop, fixed high | 29.95 → 29.89 | 33.7 → 36.1 | 177.2 → 214.4 | 4 → 7 |
| Desktop, automatic | 30.02 → 29.94 | 33.7 → 33.8 | 68.9 → 67.7 | 6 → 8 |
| Touch, adaptive medium | 29.99 → 29.95 | 33.7 → 33.7 | 158.5 → 168.1 | 9 → 4 |
| Touch, fixed low | 30.00 → 29.99 | 33.6 → 33.7 | 149.5 → 181.3 | 1 → 1 |

Desktop was 1280×720. Touch was an emulated 800×360 landscape viewport on the **same GPU**, drawing at 1200×540 on medium and 800×360 on low. The adaptive runs briefly tried 85% resolution before returning to 100%. Frame delivery clustered around 30 FPS in both versions, so this does not establish 60 FPS performance or the cost on a real phone. Test those separately.

Watch the causeway in Dalsland: at fixed high, its 95th percentile rose from 33.7 to 39.5 ms despite similar average FPS. Keep the reflection budget bounded and check frame times when crossing water and when adaptive quality changes, not just the average on a dry straight.

#### Repeating the comparison

Every pull request has a **Race benchmark** check. Open its GitHub Actions **Summary** for the base → proposed merge comparison. It always reports the offline size. When the game or benchmark inputs change it also drives 12 short races on the same runner, alternating versions as above: high on Dalsland (480×270), adaptive medium on Småland and low on wet Dalarna (both touch, 400×180 CSS pixels at DPR 2). Each lasts at least six seconds and 12 frame intervals after warm-up. The **race-benchmark** artifact keeps the raw measurements for 14 days.

These are **software WebGL** measurements, not device FPS. Compare like with like within a run. On a slow runner a small sample can put the 95th and 99th percentiles at the longest frame. Look at the frame count, the worst pause and how often a frame took over 50 ms. A slower result calls for investigation, not a failed check. A broken race, WebGL error or missing measurement fails the check.

After `npm ci` and `npx playwright install chromium`, run from the repository root:

```sh
npm run benchmark -- --quick origin/main HEAD
GL=mesa npm run benchmark -- eae020c ca3b58c
```

Without `--quick` this runs the full 48-race protocol above. The second command uses the two historical revisions on Linux with Mesa. Without revisions the defaults are `origin/main` and `HEAD`. Both must be present locally; **uncommitted edits are not measured**. The current driver runs against the files of each revision, not just its scripts. The default renderer is SwiftShader; check the reported renderer even with Mesa, which can use software too.

Each completed comparison replaces `benchmark-results/races.json` locally. It records both commit IDs, offline bytes, Chromium version and individual races (`side` 0 = base, 1 = candidate), including the frame intervals in milliseconds, effective quality, scenery scale, detail and shader changes. Compare those changes before attributing similar FPS to similar cost. The table pools intervals by profile and revision, not averages of run averages.

### Driving

- **Points per race, and a garage to spend them in**: tyres, engine, brakes, spoiler, roof box, a Christmas tree with lights, paint and more for every car, and every car stays free: `js/garage.js`.
- **The caravan race** (the owner's idea, December 2026): a championship in which everyone pulls a painted caravan, knocks and wrecks and all (`js/towrace.js`).
- **Service teams at the start and the finish** (the owner's ideas): tents, a breakdown lorry and a van made from our own cars, a round trailer, officials in vests: `js/rallyday.js`.
- **A caravan that goes with the car, and a camper top** for *Varg*, *Hjort* and *Fiskgjuse* that sits on the tail and reaches over the roof (the owner's ideas): `caravanKind()` and `camperTop()` in `js/caravan.js`.
- **A caravan behind your car**, the dearest upgrade: heavy, slow in bends, and swaying until it turns over when you drive too fast: `js/caravan.js`. What could still follow: extra points for a race finished with it whole, opponents who tow one, and one behind the other players' cars in a room.
- **More points for a better place and for driving on hard**: `beat` and `extra` in `DIFFICULTY`, `racePoints()` in `js/garage.js`.
- **Boards and guard rails in sharp bends**, by themselves from the co-driver's notes: `js/bends.js`.
- **Kilometre posts, direction signs and bus shelters** beside every road, the signs to the game's other places with the real way and distance: `js/roadside.js`.
- **Medals per track**: bronze, silver and gold, with times worked out for the car you drive and points the first time: `js/medals.js`.
- **A championship**: three or four stages against the same opponents, points per place, damage that stays and a service in between: `js/cup.js`.
- **The neighbours' rally**: the intro's story as a championship right through Sweden, as one neighbour against the other, both in a newer car every time: `DUEL` in `js/cup.js`, with an outro that shows how it ended: `outroShots()` in `js/intro.js`.
- **Opponents** to race against on your own, with a place, a result list and room to overtake: `js/rivals.js`.
- **Göteborg against Trollhättan**: two neighbours who argue about their cars, whose rally the intro tells and whom you meet beside most tracks, and a score of which town's car wins: `js/feud.js`, `js/intro.js`.
- **Photo mode**, from the pause card and the replay: `js/photo.js`.
- **Watch your race again**, with the intro's cameras: `js/replay.js`.
- **A ghost car of your best race**, with the seconds ahead or behind in the HUD: `js/ghost.js`. *(from Timmy)*
- **Dare a friend**: your best race as a link with the whole race in it, no server needed, and the race against it: `js/dare.js`.
- **Your own tracks and cars from a file**, made with an AI and sent on to a friend: `js/own.js`, with the instructions for the AI in `js/own-files.md`.
- **The co-driver's voice in the Android app**, through Android's own speech: `Bridge` in `MainActivity.java`.
- **More from the opponents**: a character for every driver, dents where you hit them, the engines of the cars beside you (`js/rivals.js`), and opponents that fill up a room with few players (`js/fill.js`).
- **A setting for less shaking and flashing**, on by itself when the device asks for less motion: `calm` in `SETTINGS`, `applyCalm()` in `js/settings.js`. *(from Timmy)*
- **Easy, normal and hard**: how well the opponents drive and how fast your own car breaks: `DIFFICULTY` in `js/settings.js`.

- **Natural collisions** with each thing's own weight, bounce and spin: `js/collide.js`.
- **Damage that shows** (dents, broken lamps and glass, flat tyres), mud in summer and snow in winter: `dentCar()`, `grimeCar()`; in a room on everyone's car (`wearGhost()` in `js/net.js`).
- **Four-wheel drive** (`awd`) for *Järv*, *Duvhök*, *Vessla* and the two tall estates, *Bäver* and *Hermelin*: more pull and hold on loose ground.
- **A supercar**: *Kungsfiskare*, low and wide with a twin-turbo V8 behind the seats, 320 km/h: `midKit()` in `js/world.js`.
- **The two round old ones** with wings that stand free: *Igelkott* and, with the same nose, the working estate *Grävling* with a ladder and milk churns on its roof: `prow` in `CARS`, `oldKit()` in `js/world.js`. Slow, but they dent less (`soft`).
- **The first little one**: *Groda*, a dark green drop with half covered wheels and a two-stroke that pops and smokes blue: `two` in `ENGINES`, `oilSmoke()` in `js/main.js`.
- **The big rear-wheel-drive saloon** of the eighties: *Vildsvin*, long and square with a nearly upright rear window; under gas in a bend its tail comes round (`slide`): `oldKit()` in `js/world.js`.
- **The small hatchback built in the Netherlands**: *Hare*, in black and white rallycross dress with yellow lamps. A belt instead of gears, so its revs stay up and it goes as fast backwards as forwards (`cvt`): `beltRevs()` in `js/main.js`.
- **Gear changes you can hear**, a turbo's whistle, tyre noise per surface: `js/audio.js`.
- **Lights at night**: `headLight` in `js/world.js`, `rallyLight` in `js/main.js`.
- **Height on the road and real jumps**: `rise` and `jumps` in `LEVELS`.

### Tracks

- **Point-to-point stages** besides the laps (`stage`): Stekenjokk, Roslagen, Göteborg, Österlen, Arjeplog, Dalsland, Gränna, Riksgränsen.
- **Towns** (`js/city.js`): Trollhättan (steel bridges, a canal lock, a waterfall, the car factory), Göteborg (the harbour, the suspension bridge, the sea) and Stockholm (Christmas Eve: the town hall, the quays, strings of lights and a Christmas market).
- **Coasts**: Gotland (sea stacks, mills), Höga Kusten, Roslagen (skerries, boathouses, a lighthouse).
- **The far south in May**: Österlen (`js/country.js`), with rape fields to drive through.
- **Mountains and the north**: Jämtland, Abisko, the Stekenjokk pass, Arjeplog's ice road over a frozen lake, and Tännforsen, where the whole river falls over a cliff (`falls.great`).
- **The forests and lakes inland of Göteborg**: Dalsland on midsummer night, with a causeway right across a great lake (`lake`), mist and a midsummer party.
- **Falun's copper mine** on an autumn night: down a spiral of lamps to the floor of the open pit and up a second one, past the headframe and the water wheel (`pit`, `js/mine.js`).
- **Torsby, a Värmland night stage in winter**, a point-to-point stage: ploughed snowbanks along the road to lean on (`banks`), bonfires behind the crowds (`fires`), torches along the ice road (`torches`), stacks of timber (`timber`) and three jumps (`js/winter.js`).
- **Bohuslän in an autumn storm**, a point-to-point stage at night: waves that break over the causeway by the race clock and shove the car (`surf`), a jump over a drawbridge (`bascule`), fishing villages (`village`), rain sideways and the lighthouse's beam (`js/coast.js`).
- **Kiruna in the winter sun**, a point-to-point stage: bright March snow, a long ore train that races you beside the road by the race clock (`rail`), a jump over the railway, the terraced iron mountain (`ore`) and the red wooden church (`chapel`).
- **Öland on a spring morning**, a point-to-point stage: from Kalmar over the long, high bridge across the sound (`sound`), wind pulling at the car, past the castle's ruin and over the bare limestone heath (`alvar`) between rows of windmills, orchids and flocks of `sheep`, to the tall white lighthouse on the southern tip (`js/island.js`).
- **Gränna on a summer morning**, a point-to-point stage along lake Vättern: from the shell of a castle on the edge of the hill, down a ladder of hairpins with hot-air balloons over the lake (`balloons`), past pear `orchards` and the meadow the balloons rise from, through a town of candy canes (`candy`) to the harbour and its ferry to the long island (`isle`): `js/vattern.js`.
- **Riksgränsen under the midnight sun**, a point-to-point stage at midnight in June: beside the ore railway and up onto the bare fell, between walls of old snow (`cuts`), through snow galleries open to the low sun (`galleries`), on a causeway over a black lake with ice floes (`floes`), through `melt`water on the road, to the chairlift (`lift`) and the yellow border cairn (`cairn`): `js/midnight.js`.
- **The Göta canal at Berg on a summer day**, a lap: up beside a staircase of seven locks with a boat that climbs it, over lifting bridges that open for steamers and yachts in the menu but stay down in a race (nobody should lose one by waiting for a boat), and under an aqueduct that carries the canal over the road (`canal`, `js/canal.js`).
- **The Bay of Bothnia in the blue hour**, a winter stage from Luleå's coast to Haparanda: an ice road over the frozen sea from island to island, pressure ridges the road jumps over, and an icebreaker that cuts its channel beside the road by the race clock (`channel`, `ridges`, `js/bothnia.js`).
- **Fårö in the mist**, a point-to-point stage on an August morning: from the yellow road ferry past grey fishing huts and through a field of limestone stacks, in fog that comes and goes, so you drive by the co-driver, until it lifts at the lighthouse with its horn (`fogs`, `stacks`, `huts`, `lambs`, `roadFerry`, `js/faro.js`).
- **Tunnels** with an echo: `tunnels`, `tunnelEcho()`. **Waterfalls**, also a frozen one: `falls`.
- **Rain and a misty, overcast dusk**: `rain`, `overcast`.
- **More animals**: foxes, hares, rabbits, deer, boar, lynxes, wolves, bears, cranes, cows, horses and goats in their fields, swans, seals and gulls: `js/animals.js`.
- **People who go about**: a busy Christmas market with a straw goat, skaters on an ice rink, dancers round the midsummer pole: `ringWalk()`, `marketFolk()`, `iceRink()`.
- **Homes instead of lone houses**: a drive with one of our own cars, a garden with who lives there, a letterbox, a wood stack, and in winter snow lanterns and smoke from the chimney: `js/homes.js`. Houses that differ per region (red timber in Dalarna, limestone on Gotland, painted boards on the coast), with glass porches, garages and playhouses: `js/houses.js`. *(the owner's idea)*
- **Towns, villages and farms lived in**: shops with signs and awnings on a pavement, benches, bicycles and café tables, tractors and combine harvesters, nets and lobster pots: `js/village.js`. *(the owner's idea)*
- **People at home who do something**: waving, mowing, raking, clearing snow, cats, a tractor that ploughs, lights at dusk: `js/people.js`. *(the owner's idea)*
- **Real Swedish forest and wildlife**: deep woods, moose and reindeer that cross behind a warning sign and run from a car: `forest`, `crosser()`, `stepFlight()`.

### Racing together

- **Shared knocked-over things**: a snowman you knock over falls for everyone: `shareKnock()`, `onKnock()` in `js/net.js`.
- **Spectators** pick who to follow, or fly a free camera: `toggleFreeCam()`.

### The game around it

- **The route map**, also in the menu: `drawMap()`.
- **The first prize**: the spotlights on the bumper, `extraljus()`.
- **An intro film, promo videos and a loading picture per track**: `js/intro.js`, `tools/promo-video.js`, `js/loading.js`.
- **The Android app**: `android/`, `docs/android.md`.
- **The Linux app**: an AppImage, a Flatpak and a snap: `linux/`, `docs/linux.md`. *(from Timmy)*
- **A co-driver with pace notes** (`js/codriver.js`): bends from 1 to 6, hairpins, jumps, tunnels, bridges, ice, waves and animals, read from the road itself, on a card and by voice in three languages.
- **Both towns alike**: a new player starts with a car from either town, by chance (`firstCar()`), and on the loading pictures each town is in front half of the time (`swap`, `tools/scenes.js`). In a race both towns have as many cars, yours counted (`evenTowns()` in `js/rivals.js`).
- **Statistics** (`js/stats.js`): kilometres, time, races, top speed, and the best time per track and car. On the device only.

### Lessons from Timmy, in use

- A fixed time step with drawing in between, so the game plays the same everywhere and tests play exact steps: `step()`, `render()`, `run(n)`.
- Tests on every pull request that fail on any page or console error: `tests/`, `.github/workflows/tests.yml`.
- Installable and offline, one whole release at a time, `CACHE` and `GAME_VERSION` raised together: `sw.js`.
- Settings and a controls screen (the device you used last first) that work with only a keyboard or a controller: `js/settings.js`, `js/help.js`.
- Pause and silence when the page is hidden.
- A blueprint and a checklist for every pull request, and AI reviews treated as hypotheses: `docs/blueprint.md`.
- To keep in mind: short, deterministic feedback that never holds the game; touch buttons that grow with the screen; held keys that survive a menu.
