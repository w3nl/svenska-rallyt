# Examples: the game's own tracks and cars as files

Every track and car of the game as a file you can open in it (📦 *Own tracks and cars*), change and send on, and examples for an AI
that makes a new one. How such a file works: [`js/own-files.md`](../js/own-files.md). Give a file you change an `id` and a `name`
of its own, and look at it with `npm run own -- file.json --look DIR`.

Made by `npm run examples` from `js/data.js`: do not change them here. Each has a 2 behind its name, to tell it from the game's own.

## Tracks

The road, height, land, light, weather and animals are the game's. Landmarks that are built by code of their own are not in a file;
the last column names those fields.

| Track | What it is like | Left out |
|---|---|---|
| [Småland](levels/smaland.rallyt.json) | Forests, blue lakes and red cottages | – |
| [Göteborg](levels/goteborg.rallyt.json) | A harbour town by the sea, a great suspension bridge and the skerries | `factory`, `river.quay`, `river.cable`, `city`, `harbour` |
| [Trollhättan](levels/trollhattan.rallyt.json) | Göta älv, locks and falls in the mist | `locks`, `city`, `factory` |
| [Bohuslän](levels/bohuslan.rallyt.json) | Autumn storm: waves break over the causeway to the drawbridge | `storm`, `bascule`, `surf` |
| [Dalsland](levels/dalsland.rallyt.json) | Midsummer night: a narrow causeway right across the lake | `locks` |
| [Göta kanal](levels/gotakanal.rallyt.json) | Up beside the locks, over lifting bridges and under the canal | `canal` |
| [Gränna](levels/granna.rallyt.json) | Hot-air balloons over lake Vättern and a town of candy canes | `view`, `hall`, `candy`, `isle` |
| [Österlen](levels/osterlen.rallyt.json) | Yellow rape fields, half-timbered farms and the Baltic | `country` |
| [Öland](levels/oland.rallyt.json) | Over the high bridge to the island of windmills | `alvar`, `sound`, `ruin`, `sheep`, `lighthouse: "tall"` |
| [Gotland](levels/gotland.rallyt.json) | A limestone coast, sea stacks and mills | – |
| [Fårö](levels/faro.rallyt.json) | Trust your co-driver in the mist, among the sea stacks | `fogs`, `stacks`, `huts`, `roadFerry`, `lambs`, `sheep` |
| [Stockholm](levels/stockholm.rallyt.json) | Christmas Eve in the capital: lights, quays and fresh snow | `rink`, `river.quay`, `city`, `harbour`, `market`, `deers`, `garlands`, `spires` |
| [Roslagen](levels/roslagen.rallyt.json) | Archipelago coast, boathouses and a lighthouse | – |
| [Dalarna](levels/dalarna.rallyt.json) | A river valley with steel bridges | – |
| [Falun](levels/falun.rallyt.json) | Down a spiral of lamps into the copper mine | `pit` |
| [Värmland](levels/varmland.rallyt.json) | Snow, ice and frozen lakes | – |
| [Torsby](levels/torsby.rallyt.json) | Night stage: snowbanks, bonfires and torches on the ice | – |
| [Höga Kusten](levels/hogakusten.rallyt.json) | A steep coast, tunnels and a hard sea wind | – |
| [Jämtland](levels/jamtland.rallyt.json) | Fells, a gravel road and reindeer | – |
| [Tännforsen](levels/tannforsen.rallyt.json) | A great waterfall in the morning sun, with a rainbow | `falls.great` |
| [Stekenjokk](levels/stekenjokk.rallyt.json) | A mountain pass in autumn colours | – |
| [Arjeplog](levels/arjeplog.rallyt.json) | An ice road over the lake, jumps and a frozen waterfall | `falls.frozen` |
| [Haparanda](levels/haparanda.rallyt.json) | Over the frozen sea beside an icebreaker | `icelake.level`, `icelake.lands`, `channel`, `ridges` |
| [Kiruna](levels/kiruna.rallyt.json) | Race the ore train in the winter sun | `rail`, `ore`, `chapel` |
| [Abisko](levels/abisko.rallyt.json) | Polar night under the northern lights | – |
| [Riksgränsen](levels/riksgransen.rallyt.json) | The midnight sun between towering walls of snow | `rail`, `floes`, `cuts`, `galleries`, `melt`, `lift`, `cairn` |

## Cars

Each starts from the game's car (`base`), which gives the body, and names everything a file can change: colours, engine, gears, weight, speed, grip.
For a body of its own (`shape`) see the second car in `js/own-files.md`.

| Car | Year | Top speed | What it is like |
|---|---|---|---|
| [Igelkott](cars/igelkott.rallyt.json) | 1947 | 130 km/h | Round black two-door with a curved back. Slow, but tough as old boots: it does not dent easily. |
| [Groda](cars/groda.rallyt.json) | 1950 | 105 km/h | The little one it all began with: a popping two-stroke. The slowest of all, but light and nimble. |
| [Grävling](cars/gravling.rallyt.json) | 1953 | 120 km/h | Badger grey workhorse with a ladder and milk churns on the roof. Slow, but nothing stops it. |
| [Lodjur](cars/lodjur.rallyt.json) | 1967 | 145 km/h | Small round two-door with front-wheel drive. Nimble and forgiving. |
| [Uggla](cars/uggla.rallyt.json) | 1962 | 135 km/h | Round two-door from the early sixties, with red seats and two spotlights. A trusty all-rounder. |
| [Mård](cars/mard.rallyt.json) | 1970 | 165 km/h | Small, light two-seater with a pointed nose and a big rear window. Light, nimble and a joy in the corners. |
| [Räv](cars/rav.rallyt.json) | 1965 | 175 km/h | Low sports coupé with a long bonnet. Fast and steady at high speed. |
| [Hjort](cars/hjort.rallyt.json) | 1978 | 198 km/h | Burgundy three-door with a long, sloping nose: the first turbo. Classic and full of character. |
| [Fasan](cars/fasan.rallyt.json) | 1973 | 185 km/h | Copper red executive car, stately as a pheasant, its grille full of chrome. Smooth as silk. |
| [Tjäder](cars/tjader.rallyt.json) | 1987 | 205 km/h | Green-black eighties convertible with leather seats. Calm at first, and then the turbo wakes up. |
| [Vildsvin](cars/vildsvin.rallyt.json) | 1985 | 210 km/h | Long, square turbo saloon with rear-wheel drive. Press the gas in a bend and the tail comes round. |
| [Varg](cars/varg.rallyt.json) | 1990 | 220 km/h | Black 16-valve turbo hatchback with 185 hp. A beast on the straights, nervous in the corners. |
| [Älg](cars/alg.rallyt.json) | 1986 | 160 km/h | Boxy estate with a roof rack. Steady as a house, but heavy. |
| [Fiskgjuse](cars/fiskgjuse.rallyt.json) | 1996 | 240 km/h | Midnight blue five-door, roomy as a hall inside. A tidy family car that strikes unexpectedly hard. |
| [Örn](cars/orn.rallyt.json) | 1988 | 200 km/h | Pointed eighties coupé with a glass tailgate and a turbo. Sharply styled and quick. |
| [Svala](cars/svala.rallyt.json) | 1998 | 240 km/h | Bright yellow turbo convertible, top down and a wing on its tail. Fast, with the wind in your hair. |
| [Svan](cars/svan.rallyt.json) | 1992 | 230 km/h | White turbo estate on golden wheels. Calm on the straights, happily sideways in the bends. |
| [Björn](cars/bjorn.rallyt.json) | 1999 | 270 km/h | Large turbo saloon, tuned to over 300 hp. Brute force on the straights, heavy in the corners. |
| [Gulsparv](cars/gulsparv.rallyt.json) | 1996 | 250 km/h | Cream yellow five-cylinder turbo estate from the nineties. A boxy family car that races. |
| [Järv](cars/jarv.rallyt.json) | 2008 | 250 km/h | Black four-wheel-drive turbo estate with 280 hp. Fast, steady and unflappable. |
| [Bäver](cars/baver.rallyt.json) | 1998 | 210 km/h | Red-brown turbo estate, standing tall. Where others spin their wheels, it just keeps going. |
| [Säl](cars/sal.rallyt.json) | 2010 | 240 km/h | Silver turbo estate with a falling roofline. Roomy, calm on the road and surprisingly quick. |
| [Grönfink](cars/gronfink.rallyt.json) | 2010 | 220 km/h | Lime green three-door in rally trim. Quick, forgiving and lovely through a bend. |
| [Hermelin](cars/hermelin.rallyt.json) | 2010 | 230 km/h | White turbo estate, standing tall on sturdy bumpers. At its best when it gets slippery. |
| [Ejder](cars/ejder.rallyt.json) | 2011 | 230 km/h | Deep blue sports estate, sister of Vessla. More flair than luggage room. |
| [Duvhök](cars/duvhok.rallyt.json) | 2011 | 250 km/h | The last big saloon from Trollhättan, long and low, with a turbo V6. Fast, quiet and heavy. |
| [Vessla](cars/vessla.rallyt.json) | 2012 | 250 km/h | Red sports saloon, low and stretched like a weasel. No four-door from this town was ever faster. |
| [Utter](cars/utter.rallyt.json) | 2011 | 235 km/h | The estate that never reached the showroom. Long and sleek as an otter, and very rare. |
| [Falk](cars/falk.rallyt.json) | 2012 | 240 km/h | Bright blue three-door in rally trim with a big roof spoiler. One of the fastest of them all. |
| [Rödhake](cars/rodhake.rallyt.json) | 2012 | 235 km/h | Copper-red turbo convertible, pale leather, orange stitching. Quick and made for summer. |
| [Hare](cars/hare.rallyt.json) | 1976 | 175 km/h | Dutch rallycrosser with a belt instead of gears: as fast backwards as forwards. |
| [Kungsfiskare](cars/kungsfiskare.rallyt.json) | 2021 | 320 km/h | Supercar with its engine in the middle, the fastest of them all. On gravel it goes everywhere. |
