# Ideas for Svenska Rallyt

What is still open, what is being worked on, and what is built. The order in which we take things on is in `docs/roadmap.md`. Keep it that way: when something is built, move its line from *Open* to *Built* in the same pull request. The lessons from building this game are in `docs/lessons.md`. *(from Timmy)* marks an idea or lesson that comes from `w3nl/timmy`.

Last checked against the code: 25 December 2026. *(next)* marks what we would do first.

## Open

### Driving

- **Share your ghost**: send a friend the ghost of your best race to drive against (a code or a link), or race the ghosts of the others in a room.
- **More from the co-driver**: his voice in the Android app (the WebView has no speech of its own, so there you see only the arrow: a small bridge to Android's text-to-speech), distances on long straights ("left 3, 200"), "tightens" and "don't cut", and a comment after a hard hit.
- **More from the opponents** *(next)*: hear the engine of the one beside you, dents where you hit them, a driver with a character of their own (one bold, one tidy), opponents that fill up a room with few players (the host drives them and sends their positions).
- **An arcade setting** with quicker acceleration for younger players, next to the real 0-100 times.
- **A setting for less shaking and flashing.** *(from Timmy)*

### Cars

- **The big rear-wheel-drive saloon** of the eighties with the red-block turbo: long, square and upright, a tall flat grille, rectangular lamps, lots of torque from low revs, sliding wide on its rear wheels. Its estate sister from the early nineties is built (*Svan*). A Swedish animal's name and no badges, like every car (`AGENTS.md`).

- **Nine more cars to race.** Ten were thought up in December 2026; the first, *Kungsfiskare*, is built. As always a name of its own (each suggested here is still free), no badges, and as close to the real car as we can.
  - *Ripa* (ptarmigan), **the electric fastback** of today *(next)*: white, four doors, a high tail, lamps like a hammer on its side and one red light from side to side. All its pull from standstill, four-wheel drive, but heavy. Needs an engine type without gears and with a sound of its own (a rising hum, the tyres and the wind louder), and a HUD without a gear; the next two can use it too.
  - *Trollslända* (dragonfly), **the electric roadster**: low, wide and open, in pale blue, with sharp folds and air openings in the bonnet. Fast and almost silent, so you hear the birds and the gravel.
  - *Korp* (raven), **the big hybrid coupé**: black, long bonnet, short tail, a carbon roof and C-shaped tail lights. A petrol engine on the front wheels and electric motors on the rear ones: four-wheel drive, 600 hp.
  - *Trana* (crane), **the supercar for four**: the big sister of *Kungsfiskare*, longer, with doors that swing up like wings (a nice moment in the menu), a three-cylinder with two turbos and electric motors on all wheels.
  - *Igelkott* (hedgehog), **the round one of the forties and fifties**: a high, curved back, a split windscreen, a small rear window and wings that stand free. Black or grey, slow, sturdy, and a favourite of young Swedes ever since.
  - *Grävling* (badger), **the working estate of the fifties and sixties**: the same round nose with a square van behind it, two doors at the rear, ladders or milk churns on board. Slow, but nothing stops it.
  - *Groda* (frog), **the first little one with front-wheel drive**, around 1950: shaped like an aircraft's wing, covered wheels, only ever in dark green at first. A two-cylinder two-stroke: needs a popping, ringing sound and a cloud of blue smoke. The slowest of all, light and nimble.
  - *Hare* (hare), **the small hatchback built in the Netherlands** in the seventies and eighties: angular, big rubber bumpers, rear-wheel drive with its gearbox at the back. The first ones had a belt drive without gears, so they went as fast backwards as forwards: a joke worth building in.
  - *Myskoxe* (musk ox), **the army's cross-country car** of the seventies: a square box on tall wheels, green, with portal axles and four or even six driven wheels. Hardly faster than a moped, but it climbs over everything and stays upright in the rough: grass, snow and slopes hardly slow it down.

- **Cars still to redraw or polish.** All cars were looked at from the front, the rear and the side in December 2026, and everything found then is done: the classics and the pointed coupés redrawn, a real cabin in every closed car, smooth lights up the rear pillars, *Falk*, *Grönfink*, *Mård*, *Järv* and *Björn* after photos. Photos of the real cars from the front, the rear and the side help most, as with *Hermelin* and *Grönfink*.

### Tracks

New levels, each with something no other level has:

- **Riksgränsen under the midnight sun** *(next)*: a stage at midnight in June, by the Norwegian border. The sun stands low and red over the fells, melting snow still lies in the shade, and the road runs between cut walls of snow higher than the car (as `banks`, but metres high), past black lakes with floating ice, through snow galleries and beside the railway. New: the high snow walls, a sun that hardly moves, meltwater over the road.
- **The Göta canal**: a summer lap beside the canal at Berg. A staircase of locks to climb beside, white passenger boats and yachts, an aqueduct with boats sailing over the road, a towpath under old trees, and small bridges that swing open by the race clock: be there in time, or wait. New: water above the road, bridges that open.
- **The Bay of Bothnia between Luleå and Haparanda**: a winter stage in the blue hour, out over the frozen sea. An ice road from island to island, pressure ridges that lift the ice into ramps, an icebreaker cutting an open channel beside the road, and fishing huts and red cottages on the shores. New: the icebreaker by the race clock, the open channel, the ridges.

And for the levels there are:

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

- **More upgrades as prizes**: a roof rack, studded tyres, mud flaps, won by finishing stages or beating a time.
- **Save codes**: copy your best times to another device.
- **A demo that plays itself** after a while in the menu, and **the maker's notes**: small optional secrets. *(from Timmy)*
- **More places to play**: itch.io first (a zip of the built site, and people find games there), then a Chrome and Firefox extension and a Linux snap. *(from Timmy)*

## Being worked on

- **More for the garage**: longer or shorter gears, softer or harder springs, a horn, a nickname on the number plate, a colour for the wheels of your choice, stickers and number roundels.

## Built

### Driving

- **Points per race, and a garage to spend them in**: tyres, engine, brakes, spoiler, roof box, paint and more for every car, and every car stays free: `js/garage.js`.
- **More points for a better place and for driving on hard**: `beat` and `extra` in `DIFFICULTY`, `racePoints()` in `js/garage.js`.
- **A championship**: three or four stages against the same opponents, points per place, damage that stays and a service in between: `js/cup.js`.
- **Opponents** to race against on your own, with a place, a result list and room to overtake: `js/rivals.js`.
- **A ghost car of your best race**, with the seconds ahead or behind in the HUD: `js/ghost.js`. *(from Timmy)*
- **Easy, normal and hard**: how well the opponents drive and how fast your own car breaks: `DIFFICULTY` in `js/settings.js`.

- **Natural collisions** with each thing's own weight, bounce and spin: `js/collide.js`.
- **Damage that shows** (dents, broken lamps and glass, flat tyres), mud in summer and snow in winter: `dentCar()`, `grimeCar()`; in a room on everyone's car (`wearGhost()` in `js/net.js`).
- **Four-wheel drive** (`awd`) for Järv and the two tall estates, *Bäver* and *Hermelin*: more pull and hold on loose ground.
- **A supercar**: *Kungsfiskare*, low and wide with a twin-turbo V8 behind the seats, 320 km/h: `midKit()` in `js/world.js`.
- **Gear changes you can hear**, a turbo's whistle, tyre noise per surface: `js/audio.js`.
- **Lights at night**: `headLight` in `js/world.js`, `rallyLight` in `js/main.js`.
- **Height on the road and real jumps**: `rise` and `jumps` in `LEVELS`.

### Tracks

- **Point-to-point stages** besides the laps (`stage`): Stekenjokk, Roslagen, Göteborg, Österlen, Arjeplog, Dalsland, Gränna.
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
- **A co-driver with pace notes** (`js/codriver.js`): bends from 1 to 6, hairpins, jumps, tunnels, bridges, ice, waves and animals, read from the road itself, on a card and by voice in three languages.
- **Statistics** (`js/stats.js`): kilometres, time, races, top speed, and the best time per track and car. On the device only.

### Lessons from Timmy, in use

- A fixed time step with drawing in between, so the game plays the same everywhere and tests play exact steps: `step()`, `render()`, `run(n)`.
- Tests on every pull request that fail on any page or console error: `tests/`, `.github/workflows/tests.yml`.
- Installable and offline, one whole release at a time, `CACHE` and `GAME_VERSION` raised together: `sw.js`.
- Settings and a controls screen (the device you used last first) that work with only a keyboard or a controller: `js/settings.js`, `js/help.js`.
- Pause and silence when the page is hidden.
- A blueprint and a checklist for every pull request, and AI reviews treated as hypotheses: `docs/blueprint.md`.
- To keep in mind: short, deterministic feedback that never holds the game; touch buttons that grow with the screen; held keys that survive a menu.
