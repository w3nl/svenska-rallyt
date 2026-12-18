# Svenska Rallyt

A low-poly 3D rally game in the browser, set in Sweden. Pick a track somewhere in Sweden and one of fourteen classic Swedish-style rally cars, and drift round a winding forest road past falu-red cottages, birches, pines, lakes and moose. Race alone against the clock, or together with friends, peer to peer.

The game is in **Dutch (nl-NL), English (en-GB) and Swedish (sv-SE)**: it follows the browser's language, `?lang=nl|en|sv` or the NL / EN / SV buttons in the menu choose and remember it. This README and the other notes in the repository are in English (en-GB).

- **Seven levels, each a real Swedish landscape with its own route, its own season and its own time of day:** *Småland* (summer: green meadows, birches, blue lakes, Swedish flags, a midsummer pole and diagonal wooden fences), *Värmland* (winter: snowy road with wheel tracks, snow-capped pines, bare birches, falling snow, and frozen lakes you can drift across on the ice; much less grip), *Jämtland* (the fells in late summer: a gravel road that climbs a ladder of hairpins some 60 m up the fell, through a tunnel in the ridge and down again, snow-capped fells all round, a turquoise mountain river under two wooden bridges, mountain birches and herds of reindeer) *Dalarna* (autumn in a river valley: rolling hills, birches in yellow, orange and red, a wide river that the road crosses four times on green steel arch bridges, fly agarics and a moose-hunting tower; wet tarmac grips a little less) and *Abisko* (a polar night far up north: a winding road over the snowy fells under the stars and the northern lights, with only your headlights to see the road by, through a tunnel and over a river gorge) and *Höga Kusten* (the High Coast: steep green hills straight out of the sea, a road through two tunnels with rock cuttings before and after, and a hard wind off the sea) and *Gotland* (a summer evening on the island: pale limestone gravel roads between low stone walls, old wooden post mills whose sails turn in the wind, a stream crossed twice on its way to the sea, and the coast close by with limestone sea stacks, raukar, standing in the water; at dusk the headlights come on). Every lap is some 2.6 to 3.4 km of straights, fast sweepers and hairpins, and every river runs downhill in a valley of its own, crossed on bridges. New levels can be added in any season and at any time of day; the menu picks them with ◀ ▶. Uphill costs speed, downhill gives it; the bridges' railings keep you out of the water. Land in a lake or a river anyway, and a message says so; a few seconds later you are put back on the road.
- **Fourteen cars**, each with its own top speed and 0-100 time (the physics really reaches them on tarmac), grip and steering: *Lodjur* (small round two-door, 145 km/h), *Varg* (black 16-valve turbo hatchback, 220 km/h, 0-100 in 8.7 s), *Älg* (boxy estate with a roof rack, 160 km/h), *Räv* (low sports coupé, 175 km/h), *Mård* (small light two-seater, 165 km/h, 0-100 in 12.5 s), *Falk* (modern three-door with a big see-through glass tailgate, in bright blue rally trim with a big wing and four lamps, 240 km/h, 0-100 in 6.7 s), *Grönfink* (the same three-door in olive green with black arch cladding, two big rally lamps and a wing, 210 km/h), *Örn* (pointed eighties turbo coupé with a glass tailgate, 200 km/h, 0-100 in 9.5 s) *Uggla* (round fifties four-door, 135 km/h), *Järv* (black four-wheel-drive turbo estate, 250 km/h, 0-100 in 5.9 s), *Björn* (large tuned turbo saloon, 250 km/h, 0-100 in 6.2 s) *Gulsparv* (bright yellow boxy nineties turbo estate, 250 km/h, 0-100 in 6.9 s), *Hjort* (burgundy seventies three-door, the first turbo, 198 km/h, 0-100 in 8.9 s) and *Svala* (bright yellow late-nineties convertible with the top down, 240 km/h, 0-100 in 7.2 s). Each is drawn from its own side profile (bonnet, roof line, glasshouse, wheel arches) with its own lamps, grille, bumpers and tail lights. They are low-poly cars in the spirit of classic Swedish cars, recognisable by the real models' characteristic features, but with names of their own and without brand names, badges or logos.
- **Drifting:** the car's speed is split into forward and sideways parts; grip eats the sideways part, so the car slides through corners. The handbrake lets the back step out. Gravel, grass and ice have less grip and throw up dust or snow.
- **Wind:** every level has its own wind, from a compass direction and with its own strength, shown in the menu and as an arrow in the HUD. Every flag flies the same way with it (hanging in a calm, straight out in a gale), clouds, rain, dust and snow drift with it, and it pushes the car: a tailwind gives top speed, a headwind costs it, a crosswind pushes you sideways (more on ice and in a light car). Tunnels keep it off, rock cuttings part of it.
- **A world that lives**: flags fly with the wind, spectators wave and cheer when you come by, moose and reindeer wander and graze (never onto the road), birds circle, clouds drift, the sun stands where the light comes from, it snows in winter and rains in the autumn valley.
- **Natural collisions**: the car is a box with mass and spin. A tree or a bridge railing stops you hard and an off-centre hit spins you round; a house is a wall you scrape along; a snowbank or the water's edge swallows the speed; a road post, snow pole, piece of wooden fence, snowman or hay bale is knocked over (and in a room it falls the same way for everyone); a moose is heavy but gives and staggers aside; another car shares the momentum by both cars' masses. Each with its own sound, cloud and rumble.
- **Damage**: a hard hit dents the car where it landed. A bent front costs power and steams; a bent side pulls the steering and costs grip. Hits add up on the parts near them: lamps break one by one, the windows crack and then break, and a blow on a wheel gives a flat tyre that drags, pulls and throws sparks. The car always limps on, and a new race repairs it.
- **Safe crowds**: every group of spectators stands in a pen of straw bales and a rail fence, so no car can reach them.
- **Wrong way**: drive against the lap and a warning appears.
- **Maps** of every level (height, river, lakes, bridges, tunnels, spectators) are in `docs/maps/`, drawn by `npm run maps`.
- **An intro**: the first time you press Start, a short film made in the game's own world shows a pack of rally cars across Sweden (Småland, Dalarna, Värmland, Abisko, the High Coast and Gotland); any key, tap or button skips it, and 🎬 Intro in the menu plays it again.
- **A promo video** made from the game itself (`npm run video`, and a vertical YouTube Short with `npm run short`), in English, Dutch and Swedish; see `docs/store-listings.md`.
- **3 laps** with lap times; the best lap per track is kept in `localStorage`.
- **Keyboard, controller and touch.** Keyboard: arrows or WASD, Space handbrake, R back on the road, C the camera, Esc pause. Controller (standard mapping): left stick or d-pad steers (analogue), RT or A gas, LT or X brake (analogue), B handbrake, Y back on the road, Start pause; in the menu ◀ ▶ (or LB/RB) choose a car, ▲ ▼ the track, A starts. In the settings you choose the camera: high above the car (the overview of the corners), behind it, or low behind it. It rumbles when you hit something. Touch: buttons for steering, gas, brake and handbrake (hold the phone sideways). The menu explains the controls of the device you last used.
- **Racing together, peer to peer:** under *Samen racen* you make a room (a short code) and share the code or the invitation link (`?room=CODE`; the older `?kamer=CODE` works too). Whoever made the room picks the track and starts the race; in the room everyone's cars already stand side by side on the starting grid, and when the race starts everyone counts down from 3 together. Whoever joins while a race is on can watch it, and races in the next one. You see the others' cars with their names, your position in the race, and everyone's times at the finish.
- **Settings** (⚙ in the menu and the pause card): sound on or off, volume, engine and effects; picture quality (low, medium, high: shadows, sharpness, grass and lupins) and an FPS counter; the language; installing as an app. Everything works with only a keyboard or a controller.
- **A controls screen** (🎮) for keyboard, controller and touch, with the device you used last first.
- **Install it as an app** and play offline (racing together needs the internet): from the settings, or the browser's own install button.
- Plain HTML, CSS and JavaScript, no build. 3D with [three.js](https://threejs.org/) r128, kept in `vendor/`.

## How racing together works (no server)

A WebSocket always needs a server in the middle. Browsers can talk to each other directly with **WebRTC**, but to start a WebRTC connection they first have to swap a few small messages (signalling). [Trystero](https://github.com/dmotz/trystero) (MIT) does that over public Nostr relays, so this game needs no server of its own. Once two browsers have found each other, everything else (positions 15 times a second, start, finish) goes straight from browser to browser. See `js/net.js`.

Trystero is loaded from jsDelivr only when you join a room. Some networks (strict company or school firewalls) block WebRTC between players; then the race cannot connect.

## Playing

```bash
npm start
```

Then open http://127.0.0.1:4191/. `npm run check` checks the scripts, the offline list and the race-start rules; `npm test` plays the game with Playwright (`npm ci` and `npx playwright install chromium` once).

**Online:** after every push to `main` the workflow *Publish the game* puts the game on GitHub Pages (`npm run build` makes the site in `_site/`). For that, set *Settings → Pages → Source* to *GitHub Actions* once.

**Previews:** every pull request can get its own playable preview on Cloudflare Pages, with a link on the pull request, so a change can be tried on a phone or raced together before it is merged. It is set up once in Cloudflare's dashboard; see `docs/cloudflare-pages.md`.

## Android app and Google Play

The same game as an Android app (phone, tablet, Chromebook), always in landscape: the workflow *Build the Android app* builds it on every pull request and on `main` (an `.apk` in a GitHub release), and with the signing key in the secrets also the bundle for Google Play. `npm run build:aab` builds that bundle on GitHub and downloads it. See `docs/android.md` for the key, building and the Play Console steps, `docs/store-listings.md` for the store texts in three languages and the policy answers, and `docs/store-assets/play/` for the screenshots and feature graphic (`npm run store` makes them again). The privacy policy is `privacy.html`.

On a phone or tablet the game is played sideways: the app and the installed web app are locked to landscape, and in a browser held upright the game asks you to turn the screen (with a button for full screen in landscape where the browser allows it).

## Working on it

See `docs/blueprint.md` for what the game stands for and the pull-request agreements, `AGENTS.md` for how the code fits together, and `docs/ideas.md` for saved ideas and the lessons from Timmy.

## Licence

GPL-3.0-or-later (`LICENSE`), copyright © 2026 Pieter Wigboldus. three.js (in `vendor/`) and Trystero (loaded from jsDelivr when joining a room) are MIT-licensed.
