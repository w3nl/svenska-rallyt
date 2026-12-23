# Ideas for Svenska Rallyt

Saved ideas for later, and the lessons from Timmy that fit this game. Built ones are marked *(built)*. The lessons from building this game itself are in `docs/lessons.md`.

## Lessons from Timmy

What worked in Timmy (`w3nl/timmy`), and how it applies here:

- **A fixed time step** with drawing in between, so the game plays the same on every device and tests can play exact steps. *(built: `step()`, `render()`, `run(n)`)*
- **Automatic tests on every pull request** with Playwright: the game tests fail on a page or console error (via `seed()` and `noErrors()`); tests play exact steps instead of waiting. *(built: `tests/`, `.github/workflows/tests.yml`)*
- **Installable and offline**: a manifest, icons and a network-first service worker that skips GitHub Pages' 10-minute HTTP cache, with `CACHE` and `GAME_VERSION` raised together. No runtime dependencies from a CDN for the game itself. *(built: `sw.js`, `manifest.webmanifest`, `vendor/three.min.js`)*
- **Settings for sound and picture**, all usable with only a keyboard or a controller, and an FPS counter. *(built: `js/settings.js`)*
- **A controls screen** with the device you used last first. *(built: `js/help.js`)*
- **Pause and silence when the page is hidden.** *(built)*
- **A blueprint and a checklist for every PR**, screenshots in `docs/screenshots/`, never pushing straight to `main`, and treating AI reviews as hypotheses. *(built: `docs/blueprint.md`)*
- **Recording inputs and playing them back exactly** (Timmy's walkthrough videos) → a ghost car of your best lap, see below.
- **Game feel**: short, deterministic feedback (dust, a tiny freeze on a hit, a flash), never holding the game, plus a setting for less shaking and flashing.
- **Touch buttons that grow with the screen**, with a hit area a little outside the circle, and a thumb that can roll from ◀ to ▶ without lifting.
- **Held keys survive menus**: after a menu, buttons still held count again without repeating one-shot presses.
- **The same files as apps**: Android (a WebView around `_site/`) *(built: `android/`, `docs/android.md`, `privacy.html`)*; still to do: a Chrome and Firefox extension, a Linux snap, itch.io.
- **A demo that plays itself** after a while on the title screen, and **the maker's notes**: small optional secrets.

## Driving

- **Natural collisions** *(built: `js/collide.js`)*: the car should react to what it hits instead of bouncing off a circle. A tree or a post stops you hard and spins the car round its corner; a house is a wall you slide along; a snowman or a hay bale gives way (it topples or scatters, and slows you less); another car is pushed with you, both cars sharing the momentum, with a spin when you hit a corner. Use the car's real shape (a box, not a circle), impulse with mass and spin, a small bounce, and sounds and dust that fit what you hit.

- **A ghost car of your best lap**: record the inputs per step (run-length coded) and play them back with the fixed time step; race against it, or share it in a room.
- **Damage that shows** *(built: `dentCar()` in `js/world.js`, `grimeMat()` and `grimeCar()`)*: dents and a cracked window after hard bumps; mud on the car in summer, snow in winter.
- **Gear changes you can hear** *(built: `shiftSound()`, `tyreVoice()` in `js/audio.js`)*, a turbo whistle for Varg and Falk, and tyre noise on gravel and snow.
- **An arcade setting** with quicker acceleration for younger players, next to the real 0-100 times.
- **Lights at night** *(built: `headLight` in `js/world.js`, `rallyLight` in `js/main.js`)*: a night stage with headlights and the car's rally lights lighting the road.

## Cars

- **The big rear-wheel-drive saloon and estate with the red-block turbo** (in the spirit of the Volvo 740/940 Turbo with the B230 "Redblock" 2.3-litre four): long, square and upright, a tall flat grille, rectangular lamps, a turbo whistle and lots of torque from low revs, sliding wide on its rear wheels. In the game it gets a Swedish animal's name and no badges, like every car (see AGENTS.md).

## Tracks

- **More stages**: a Gotland coast road along the sea *(built: Gotland)*, a mountain pass *(built: Stekenjokk, 7 km with two tunnels and a waterfall by the first bridge; more waterfalls could go on other rivers through `falls`)*, a forest stage with jumps *(built: Arjeplog, a winter stage with three jumps, an ice road over a frozen lake and a frozen waterfall)*.
- **Trollhättan** *(built)*: a 3.2 km lap inspired by the Göta älv, with two steel bridges, a canal lock with lit gates by one bridge and a waterfall by the other, streets of town houses and the car factory by the start. The autumn road is wet and misty at dusk.
- **Round Göteborg**: a level for the fans of the boxy Swedish estates and saloons built there: the archipelago coast with its bare granite and red boathouses, or the forests and lakes inland. *(the archipelago coast is built on the east coast instead: Roslagen, a stage with granite shores, skerries, boathouses, sailing boats and a lighthouse; and the town itself is built: Göteborg, an 11 km stage at sunset from the car factory through the harbour town with its quays, old wooden houses, cranes and ships, over a great suspension bridge and along the sea to a lighthouse, `js/city.js`; the forests and lakes inland are still open)*
- **The far south in spring** *(built: Österlen, `js/country.js`)*: rape fields to drive through, half-timbered farms, a castle, orchards, a beech wood and a stone ship by the Baltic. The same fields could follow the seasons (stubble and straw bales in August, sugar beet in the autumn).
- **Waterfalls on other rivers** through `falls`: Jämtland has big ones (Tännforsen, for one). *(a frozen one in winter: `falls.frozen`, Arjeplog)*
- **Height on the road itself**: crests and jumps, not only hills beside the road. *(built: `jumps` in `LEVELS`, where the car really flies; Arjeplog)*
- **An ice road over a frozen lake** *(built: `icelake` in `LEVELS`, Arjeplog)*: ploughed snowbanks, little spruces marking the way, ice fishers; more could follow (a Rally Sweden stage over a lake in Värmland).
- **Point-to-point stages** with a start and a finish line, like real rallies, besides the laps. *(built: `stage` in `LEVELS`, Stekenjokk, Roslagen, Arjeplog; a championship of several stages is still to do)*
- **Weather**: rain and puddles in summer; an overcast, misty dusk *(built: Trollhättan)*.
- **Tunnels** in a new level: the road through a rock face or under a mountain, dark inside with lamps along the wall and the headlights on, the sound echoing, and daylight at the end. *(built: Jämtland, Abisko, Höga Kusten, Stekenjokk; the echo is `tunnelEcho()` in `js/audio.js`, and a high camera comes down to the low one near a tunnel, `tunCam` in `js/main.js`)*
- **Animals that run away** *(built: `stepFlight()` in `js/collide.js`)*: a moose or a reindeer bolts from a car that comes near, away from the road, and walks back once it is calm; a reindeer is shyer than a moose.
- **Real Swedish forest and wildlife on the road** *(built: `forest` and `crosser()` in `js/world.js`)*, from Swedish players' feedback: the forest levels are a wall of spruces, pines and birches along the road, open land stays open; moose and reindeer cross the road now and then behind a warning sign.
- **Upgrades as prizes** *(the first built: the spotlights on the bumper, `extraljus()` in `js/main.js`)*: more could follow (a roof rack, studded tyres, mud flaps), won by finishing stages or beating a time.

## Racing together

- **A chat or quick emotes** in the room (👍 🚗💨 ❄️).
- **Season and car votes** before a race.
- **A local test transport** (two tabs talking through `BroadcastChannel`), so racing together can be tested without the internet.
- **Shared knocked-over things**: a snowman or hay bale you knock over now only falls in your own game; send it in a small action so it lies in the same place for everyone in the room.
- **Car-to-car bumps on the simulation clock**: a bump uses the other car's drawn (eased) position, which follows the screen's frame rate; predict their position per fixed step instead, so a bump is the same on a slow and a fast screen.
- **Spectators can pick who to follow** *(built: ◀ ▶ while watching)*, and a free camera *(built: `toggleFreeCam()`, `flyCam()` in `js/main.js`)*.

## The game around it

- **The route map in the menu**, so you see how the chosen road runs *(built: `drawMap()` in `js/main.js` also draws in the menu)*.

- **A championship**: several stages in a row, points per stage, a table at the end.
- **Statistics**: total distance, best laps per car and season.
- **Save codes**: copy your best times to another device.
