# Ideas for Svenska Rallyt

What is still open, what is being worked on, and what is built. Keep it that way: when something is built, move its line from *Open* to *Built* in the same pull request. The lessons from building this game are in `docs/lessons.md`. *(from Timmy)* marks an idea or lesson that comes from `w3nl/timmy`.

Last checked against the code: 23 December 2026.

## Open

### Driving

- **A ghost car of your best lap**: record the inputs per step (run-length coded) and play them back with the fixed time step; race against it, or share it in a room. *(from Timmy)*
- **An arcade setting** with quicker acceleration for younger players, next to the real 0-100 times.
- **A setting for less shaking and flashing.** *(from Timmy)*

### Cars

- **The big rear-wheel-drive saloon** of the eighties with the red-block turbo: long, square and upright, a tall flat grille, rectangular lamps, lots of torque from low revs, sliding wide on its rear wheels. Its estate sister from the early nineties is built (*Svan*). A Swedish animal's name and no badges, like every car (`AGENTS.md`).

- **Cars still to redraw or polish** (all of them looked at from the front, the rear and the side, 24 December 2026). *Älg*, *Uggla*, *Varg*, *Hjort* and *Räv* are done (`oldKit()` in `js/world.js`). What is left, the most visible first:
  - *Björn*: still has the old nose, with loose side grilles and small lamps too far out: give it `lamps: "trio"` and `grille: "trio"` like *Hermelin*. Its tail lights have a ragged black edge and an odd white bulb, and the rear is bare.
  - *Rödhake*: small headlights, and the side grilles catch a patchy glare: its nose can go to the style of *Hermelin* too.
  - *Lodjur*: the front is good; the round tail lights are loose discs beside the body, the lamp on the roof seems to float and the red mud flaps are very big.
  - *Örn*: the rear lights mostly disappear behind the bumper, both bumpers are plain beams, the front is only a small slit and loose strips stand at the edges of the rear window.
  - *Falk* and *Grönfink*: the outer edge of the red lights beside the rear window is jagged (probably where the outline runs past the edge of the body: `patchGeo()` drops those triangles), the headlights look milky and the dark band under the rear window is wavy.
  - *Hermelin* and *Säl*: the rear number plate has partly sunk into the tailgate. *Järv*: its clear rear lights show speckled reflections.
  - *Gulsparv*, *Svan*, *Bäver* and *Svala*: the rear bumper is a big empty surface: a seam, a step or reflectors.
  - *Mård*: the scoop and the seams on its bonnet look like loose lines; otherwise good.
  - **A real cabin for the closed cars without one**: *Lodjur*, *Mård*, *Falk*, *Grönfink*, *Örn*, *Järv*, *Björn*, *Säl* and *Hermelin* show only two helmets behind the glass. `kitCabin()` makes the seats, dashboard and people for the cars with a `kit`. Check that the game stays smooth on a phone.
  - Photos of the real cars from the front, the rear and the side help most, as with *Hermelin*.

### Tracks

- **Falls on other rivers** (`falls` is there to use, also a `great` one across the whole river).
- **Österlen in other seasons**: stubble and straw bales in August, sugar beet in the autumn.
- **Puddles** that splash and pull at the wheel in the rain.

### Racing together

- **A chat or quick emotes** in the room (👍 🚗💨 ❄️).
- **Votes** for the track and the season before a race (now the host picks).
- **A local test transport** (two tabs talking through `BroadcastChannel`), so racing together can be tested without the internet.
- **Car-to-car bumps on the simulation clock**: a bump uses the other car's drawn (eased) position, which follows the screen's frame rate; predict their position per fixed step instead, so a bump is the same on a slow and a fast screen.
- **A stronger brake on the TURN key service** than 60 requests a minute per address (`docs/turn.md`, *Abuse*), if the usage in Cloudflare's dashboard looks odd.

### The game around it

- **A championship**: several stages in a row, points per stage, a table at the end.
- **More upgrades as prizes**: a roof rack, studded tyres, mud flaps, won by finishing stages or beating a time.
- **Save codes**: copy your best times to another device.
- **A demo that plays itself** after a while in the menu, and **the maker's notes**: small optional secrets. *(from Timmy)*
- **More places to play**: a Chrome and Firefox extension, a Linux snap, itch.io. *(from Timmy)*

## Being worked on

- **Points per race, and cars to buy with them**: pull request #40.

## Built

### Driving

- **Natural collisions** with each thing's own weight, bounce and spin: `js/collide.js`.
- **Damage that shows** (dents, broken lamps and glass, flat tyres), mud in summer and snow in winter: `dentCar()`, `grimeCar()` in `js/world.js`.
- **Four-wheel drive** (`awd`) for Järv and the two tall estates, *Bäver* and *Hermelin*: more pull and hold on loose ground.
- **Gear changes you can hear**, a turbo's whistle, tyre noise per surface: `js/audio.js`.
- **Lights at night**: `headLight` in `js/world.js`, `rallyLight` in `js/main.js`.
- **Height on the road and real jumps**: `rise` and `jumps` in `LEVELS`.

### Tracks

- **Point-to-point stages** besides the laps (`stage`): Stekenjokk, Roslagen, Göteborg, Österlen, Arjeplog, Dalsland.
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
- **Tunnels** with an echo: `tunnels`, `tunnelEcho()`. **Waterfalls**, also a frozen one: `falls`.
- **Rain and a misty, overcast dusk**: `rain`, `overcast`.
- **Real Swedish forest and wildlife**: deep woods, moose and reindeer that cross behind a warning sign and run from a car: `forest`, `crosser()`, `stepFlight()`.

### Racing together

- **Shared knocked-over things**: a snowman you knock over falls for everyone: `shareKnock()`, `onKnock()` in `js/net.js`.
- **Spectators** pick who to follow, or fly a free camera: `toggleFreeCam()`.

### The game around it

- **The route map**, also in the menu: `drawMap()`.
- **The first prize**: the spotlights on the bumper, `extraljus()`.
- **An intro film, promo videos and a loading picture per track**: `js/intro.js`, `tools/promo-video.js`, `js/loading.js`.
- **The Android app**: `android/`, `docs/android.md`.
- **Statistics** (`js/stats.js`): kilometres, time, races, top speed, and the best time per track and car. On the device only.

### Lessons from Timmy, in use

- A fixed time step with drawing in between, so the game plays the same everywhere and tests play exact steps: `step()`, `render()`, `run(n)`.
- Tests on every pull request that fail on any page or console error: `tests/`, `.github/workflows/tests.yml`.
- Installable and offline, one whole release at a time, `CACHE` and `GAME_VERSION` raised together: `sw.js`.
- Settings and a controls screen (the device you used last first) that work with only a keyboard or a controller: `js/settings.js`, `js/help.js`.
- Pause and silence when the page is hidden.
- A blueprint and a checklist for every pull request, and AI reviews treated as hypotheses: `docs/blueprint.md`.
- To keep in mind: short, deterministic feedback that never holds the game; touch buttons that grow with the screen; held keys that survive a menu.
