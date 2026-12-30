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
| [Igelkott](cars/igelkott.rallyt.json) | 1947 | 130 km/h | Round two-door of the forties and fifties in shining black, with a high curved back, a windscreen in two halves, a small rear window and wings that stand free. Slow, but tough as old boots: it does not dent easily. Loved by young Swedes for generations. |
| [Groda](cars/groda.rallyt.json) | 1950 | 105 km/h | The little one it all began with, around 1950: shaped like an aircraft's wing, its wheels half covered, and at first only in dark green. A popping two-stroke with a puff of blue smoke. The slowest of all, but light and nimble. |
| [Grävling](cars/gravling.rallyt.json) | 1953 | 120 km/h | Workhorse of the fifties and sixties in badger grey: the same round nose with a square load space behind it, two doors at the rear, and a ladder and milk churns on the roof. To work all week, to the sea with the whole family on Sunday. Slow, but nothing stops it. |
| [Lodjur](cars/lodjur.rallyt.json) | 1967 | 145 km/h | Small round two-door with front-wheel drive. Nimble and forgiving. |
| [Uggla](cars/uggla.rallyt.json) | 1962 | 135 km/h | Round two-door from the early sixties, with red seats and two spotlights. A trusty all-rounder. |
| [Mård](cars/mard.rallyt.json) | 1970 | 165 km/h | Small, light two-seater with a pointed nose and a big rear window. Light, nimble and a joy in the corners. |
| [Räv](cars/rav.rallyt.json) | 1965 | 175 km/h | Low sports coupé with a long bonnet. Fast and steady at high speed. |
| [Hjort](cars/hjort.rallyt.json) | 1978 | 198 km/h | Burgundy seventies three-door with a long, sloping nose: the first turbo, with 145 hp, a spoiler on the tailgate, silver stripes and a four-speed box. Classic and full of character. |
| [Fasan](cars/fasan.rallyt.json) | 1973 | 185 km/h | A copper red executive car of the early seventies, stately as a pheasant: a tall grille full of chrome, a long bonnet and leather seats. This town's first six-cylinder in a long time: 3.0 litres, 160 hp, and smooth as silk. Rear-wheel drive. |
| [Tjäder](cars/tjader.rallyt.json) | 1987 | 205 km/h | Classic eighties convertible, green-black and shining like a capercaillie, with grey bumpers and flanks, three-spoke wheels and a leather cabin. A 2.0-litre 16-valve four-cylinder turbo with 175 hp and a five-speed box: calm at first, and then the turbo wakes up. |
| [Vildsvin](cars/vildsvin.rallyt.json) | 1985 | 210 km/h | Long, square turbo saloon from the eighties in a bristly grey-brown, with a bolt upright rear window. A four-cylinder with 182 hp that shoves from low down, and rear-wheel drive: press the gas in a bend and the tail comes round. |
| [Varg](cars/varg.rallyt.json) | 1990 | 220 km/h | Black 16-valve turbo hatchback with 185 hp. A beast on the straights, nervous in the corners. |
| [Älg](cars/alg.rallyt.json) | 1986 | 160 km/h | Boxy estate with a roof rack. Steady as a house, but heavy. |
| [Fiskgjuse](cars/fiskgjuse.rallyt.json) | 1996 | 240 km/h | A big midnight blue five-door of the nineties that strikes harder than you expect, like an osprey. A tidy family car with a big tailgate outside, roomy as a hall inside, and under the bonnet a 2.3-litre turbo with 225 hp that overtook many a sports car. |
| [Örn](cars/orn.rallyt.json) | 1988 | 200 km/h | Pointed eighties coupé with a glass tailgate and a turbo. Sharply styled and quick. |
| [Svala](cars/svala.rallyt.json) | 1998 | 240 km/h | Bright yellow late-nineties convertible with the top down, a 2.3-litre four-cylinder turbo with 230 hp, a wing on the boot lid and a five-speed box. Fast, with the wind in your hair. |
| [Svan](cars/svan.rallyt.json) | 1992 | 230 km/h | White turbo estate from the early nineties, long, low and drawn with a ruler, on golden wheels. An indestructible 2.3-litre four-cylinder tuned to 230 hp, and rear-wheel drive. Calm on the straights, happily sideways in the bends. |
| [Björn](cars/bjorn.rallyt.json) | 1999 | 270 km/h | Large turbo saloon, tuned to over 300 hp. Brute force on the straights, up to 270 km/h, heavy in the corners. |
| [Gulsparv](cars/gulsparv.rallyt.json) | 1996 | 250 km/h | Cream yellow five-cylinder turbo estate from the nineties. A boxy family car that races. |
| [Trana](cars/trana.rallyt.json) | 2006 | 245 km/h | Long, quick estate with a face everyone knows: headlights ringed in chrome, like a pair of glasses. A 2.3-litre four-cylinder turbo with 260 hp and a five-speed box, room for the whole family and the luggage, and three big lamps up front for the long dark roads. |
| [Bäver](cars/baver.rallyt.json) | 1998 | 210 km/h | Red-brown turbo estate from the late nineties, standing tall and wrapped in grey plastic, with a rack on its roof. A five-cylinder turbo with 193 hp and four-wheel drive: where others spin on gravel, snow or mud, it just keeps going. |
| [Järv](cars/jarv.rallyt.json) | 2008 | 250 km/h | Black four-wheel-drive turbo estate with 280 hp. Fast, steady and unflappable. |
| [Grönfink](cars/gronfink.rallyt.json) | 2010 | 220 km/h | The same modern three-door with a glass tailgate, in lime green metallic with black wheel-arch trims and graphite five-spoke wheels. With a slim sporty roof spoiler, and in rally trim with two big spotlights. Under the bonnet a 2.4-litre naturally aspirated petrol five-cylinder with 170 hp and a five-speed box. A taut chassis: quick, forgiving and lovely through a bend. |
| [Säl](cars/sal.rallyt.json) | 2010 | 240 km/h | Silver estate with a falling roofline and clear tail lights up beside the rear window. A 2.0-litre four-cylinder turbo that also runs on bioethanol, tuned to 240 hp and 400 Nm, with a six-speed manual box. Roomy, calm on the road and surprisingly quick. |
| [Hermelin](cars/hermelin.rallyt.json) | 2010 | 230 km/h | White turbo estate standing tall, with black wheel arches, sturdy bumpers with an aluminium skid plate, and roof rails. A 2.0-litre four-cylinder turbo that also runs on bioethanol, with just over 200 hp, a six-speed manual box and four-wheel drive. At its best when it gets slippery. |
| [Ejder](cars/ejder.rallyt.json) | 2011 | 230 km/h | A deep blue sports estate, sister of Vessla: the same nose, a roof that falls to the rear and red lamps that climb beside the rear window. More flair than luggage room, like an eider in full plumage. A 2.0-litre four-cylinder turbo with 240 hp and a six-speed box. |
| [Duvhök](cars/duvhok.rallyt.json) | 2011 | 250 km/h | The last big saloon from Trollhättan, from the very last year: long and low, with black front pillars like the visor of a helmet and a bar of light right across the tail. A 2.8-litre turbo V6 with 300 hp and 400 Nm, a six-speed box and four-wheel drive. Fast, quiet and heavy. |
| [Vessla](cars/vessla.rallyt.json) | 2012 | 250 km/h | A red sports saloon, low and stretched like a weasel, with broad shoulders and a coupé's roofline. A 3.0-litre straight-six turbo, just over 300 hp, a six-speed box and four-wheel drive. No four-door from this town was ever faster. |
| [Utter](cars/utter.rallyt.json) | 2011 | 235 km/h | The estate that never reached the showroom: only a few dozen were built before the factory closed. Long and sleek as an otter, with a roof that falls gently to the rear and a window of its own behind the rear doors. A 2.0-litre four-cylinder turbo that also runs on bioethanol, with 220 hp and a six-speed box. |
| [Falk](cars/falk.rallyt.json) | 2012 | 240 km/h | Modern three-door with a glass tailgate, in bright blue and rally trim: extra lamps, a big roof spoiler reaching far over the tailgate and a 2.5-litre five-cylinder turbo, tuned by the works racing team to 250 hp and 370 Nm, with a six-speed box. A taut chassis that sits beautifully in a bend: one of the fastest of them all. |
| [Rödhake](cars/rodhake.rallyt.json) | 2012 | 235 km/h | Copper-red convertible with a pale leather cabin and orange stitching, a wide grille in three parts and smoked tail lights. A 2.0-litre four-cylinder turbo that also runs on bioethanol, with 220 hp and a six-speed manual box. Quick, comfortable and made for summer. |
| [Hare](cars/hare.rallyt.json) | 1976 | 175 km/h | Angular three-door built in the Netherlands, dressed for rallycross: black with a white roof, yellow lamps and fat rubber bumpers. It has a belt instead of gears, so it goes as fast backwards as forwards. |
| [Kungsfiskare](cars/kungsfiskare.rallyt.json) | 2021 | 320 km/h | Supercar as blue as a kingfisher, low and wide, with its engine behind the seats: a 5.0-litre V8 with two turbos and over 800 hp on the rear wheels. At 320 km/h the fastest of them all, but on gravel and snow it wants to go everywhere at once. Easy on the throttle. |
