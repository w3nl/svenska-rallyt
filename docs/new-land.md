# Blueprint: a new country

How to take the game to another country: Germany, France, Italy, the United Kingdom, the USA, Japan or any other.
Nothing in here is built yet. Read *The choice* first, then *The steps*; the rest is what you need while building.

In code a country is called a **land** (`LANDS`, `T.land`): `world` is already the three.js group with the landscape,
and `country` is already Österlen's farmland (`js/country.js`, `T.country`).

## The choice: one game or one per country?

**Recommended: one game, one codebase, with a land to pick in the menu.** Each land is a pack of data plus the few
things that must be modelled for it. A separate app per country stays possible later, made from the same code.

| | One game with lands | A game per country (a copy of the code) |
|---|---|---|
| A fix in physics, multiplayer or the tests | Once | Once per game, and the copies drift apart |
| Players in rooms | All together | Split over the games |
| Points, garage, statistics | One garage for everything | Start again in each game |
| A championship through several countries | Possible | Not possible |
| Google Play | One listing, and updates bring new lands | A listing, artwork, tests and data-safety form each; Play also has a policy against several near-identical apps |
| Found by name ("a rally game in Germany") | Weaker: one name for all | Stronger |
| Download | Grows, unless a land's pictures load when picked | Small |
| The name *Svenska Rallyt* | No longer covers everything | Fits Sweden only, as now |

What a copy would also break today, because both games would live on `w3nl.github.io`:

- They share `localStorage`, and every key starts with `rallyt-`: the garage, settings and car of one overwrite those
  of the other.
- `sw.js` deletes every cache that starts with `rallyt-` except its own, so each game wipes the other's offline copy.

**When a separate app is worth it after all:** a land is finished, is played a lot, and a local name in the store would
clearly bring more players. Then build an *edition* from this repository (a build that starts in that land, with its own
name, icon, app id, storage prefix and cache name). Never a fork.

### What the owner decides

| Question | Proposal |
|---|---|
| One game or several? | One game with lands |
| Which land first? | Germany: it reuses the most of what is already built (see [the six lands](#six-lands-worked-out)) |
| May every car drive in every land? | Yes. The picker starts with the land's own cars; opponents come from the land you race in |
| The game's name? | Keep *Svenska Rallyt* until the second land is finished, then choose a wider name. Only the shown name changes: the app id, the web address and the `rallyt-` keys stay, or players lose their progress and links |
| A new language with each land? | Not needed to start. Without it players get English. Add it before that country's store listing is translated |

## What is Swedish in the code now

The driving, collisions, opponents, garage, ghost, cup, rooms, sound, camera, quality and offline play know nothing
about Sweden. The road builder and most landscape fields (`tunnels`, `river`, `falls`, `sea`, `lake`, `jumps`, `city`,
`harbour`, `rail`, `pit`, `surf`, `banks` …) work anywhere. These places are tied to Sweden:

| What | Where | What a land must be able to say |
|---|---|---|
| Flag, finish arch, the accents in blue and yellow | `flagTex()`, the arch in `buildWorld()`, `--blue` / `--yellow` in `css/game.css` | Its flag as a drawing, two colours |
| Red wooden cottages | `house()`, also behind the edge's fence in `placeEdge()` | Its house |
| Midsummer pole, snowman, moose-hunting tower at the start | `buildWorld()` ("a midsummer pole in summer…") | One landmark per season, or none |
| Diagonal wooden fences | the *gärdsgård* block in `buildWorld()`; `stonewall` already gives another | Its fence |
| Moose and reindeer, and their signs | `elk()`, `reindeer()`, `crosser()`, `animalSign()`, `beasts` in `js/models.js` | Its animals: model, weight, speed, shyness, sign |
| Spruce, pine and birch | `plantTrees()`, `KINDS`, `placeEdge()`; `beech`, `willow` and `apple` exist | Which trees, in what shares |
| Lupins, fly agarics, road posts, snow poles | `buildWorld()` | Its flowers and roadside posts |
| Seasons' colours and light | `SEASONS` in `js/data.js` | Small changes on top, such as drier grass |
| Town fronts and roofs | `facade()` and `placeCity()` in `js/city.js`, `village` in `js/coast.js` | Its fronts, roofs and colours |
| Opponents' names | `RIVAL_NAMES` in `js/rivals.js` | Twelve first names |
| Championships | `CUPS` in `js/cup.js` | Its own, and later one through several lands |
| Intro film | `INTRO_SHOTS`, `HOME_CARS`, `introTag` | Its own shots; the first Start plays the picked land's |
| The first level | `"smaland"` in `js/main.js` and `js/loading.js` | Its first level |
| Prize spotlights "as Swedish drivers fit them" | `extraljus()` and its texts | Nothing: they stay for everyone |
| Texts and shop window | `introTag` and others in `js/i18n.js`, `index.html`, `manifest.webmanifest`, README, store texts | Reword so they no longer say only Sweden |

Two things the other countries bring that Sweden never needed:

- **Driving on the left** (United Kingdom, Japan): signs on the other side and the steering wheel on the right of the
  car. A rally uses the whole road, so the grid, the opponents and the physics stay as they are.
- **Miles** (United Kingdom, USA): a setting *km/h or mph* for the player, not something the land forces. Everything is
  worked out in metres and stays so; only the shown number changes.

## How it should fit together

Two new kinds of file, loaded after `js/data.js`:

- `js/lands.js`: the table `LANDS`, Sweden first, and what the menu needs.
- `js/land-<code>.js` per new land (`land-de.js`): adds its levels to `LEVELS` and its cars to `CARS`, and holds what is
  modelled only for that land (a house, a field, an animal). Sweden's own data stays where it is.

```js
// js/lands.js (a sketch: names may still change while building)
const LANDS = {
  se: {
    name: { nl: "Zweden", en: "Sweden", sv: "Sverige" }, icon: "🇸🇪", first: "smaland",
    colours: [0x006aa7, 0xfecc02], flag: drawFlagSe,     // (canvas context, width, height)
    left: false,                                         // which side of the road signs stand on
    house: "stuga", fence: "gardsgard",                  // words that pick a builder, as car types do now
    landmark: { sommar: "midsummer", vinter: "snowman", host: "tower" },
    trees: { conifer: ["spruce", "pine"], leaf: ["birch"] },
    animals: ["moose", "reindeer"], flowers: "lupins",
    seasons: {},                                         // small changes on top of SEASONS
    rivals: ["Astrid", "Nils" /* … twelve */]
  }
};
```

Rules that keep it simple and safe:

1. **A level says its land** with `land: "de"`; without it, it is Swedish. No existing level has to change.
2. **Later wins:** `T` becomes season → the land's `seasons` → time of day → the level's own fields.
3. **A level may override its land**, as Gotland does with `stonewall`. So a red cottage is the land's default, and a
   Rügen level can have thatch.
4. **A new shape is a word in the data and a builder in code**, never `if (land === "de")` spread through `world.js`.
   What a second land could use (vineyards, cypresses) becomes a general field.
5. **Level keys and car names are unique over all lands and never change.** Garage, statistics, best times and rooms
   use them. A level key is lowercase letters only (`js/loading.js` relies on it).
6. **Everybody in a room builds the same world.** A land's things may use `rnd()` only in the same order for everyone,
   never depending on a setting or on whether a model has loaded. New builders best use `ownRnd()`.
7. **Raise `NET_PROTO`** when a release adds a land's levels or cars: `hello` sends a car as its number in `CARS`.
8. **`tools/levels.js` reads only `js/data.js`** now; it must read the land files too, and `docs/levels.md` gets a
   table per land.

**In the menu:** one row above the level picker, *◀ 🇸🇪 Sweden ▶*, shown only once there are two lands. ◀ ▶ under it goes
through that land's levels. The choice is remembered. In a room the host's level decides the land; an invitation link
needs nothing new, since it names the level.

**Download:** the first install is about 6 MB now, of which some 70 kB per level is its loading picture. A few lands can
simply go in `CORE`. When it gets too much, a land's pictures and models go in a cache of their own, filled when the
player picks that land, and `sw.js` must then learn to keep it for the same release and drop it with the next.

## The steps

Each step is one or more pull requests of its own, and after each the game is whole and can go out.

### Step 1: make room, change nothing you can see

Put `LANDS` in with only Sweden, and let the code in the table above read from it. Start when no other pull request that
touches `js/world.js` is open, because this one touches many places in it.

*Done when:* for every level the list of `obstacles` (kind, place, size, in order) is exactly the same as before, checked
by comparing the two versions, and so are the places and sizes of everything that moves (animals, the train) at a
number of fixed times, also far into their rounds; the weights and other collision numbers are the same; the loading pictures look the same; all tests pass. Then `NET_PROTO` can stay.

### Step 2: a trial of one level and two cars

One level of the new land with its house, flag, fence, trees and one animal, and two of its cars, played on the pull
request's preview. This is the cheapest moment to find out that a land does not feel right.

*Done when:* someone who sees one picture without a caption names the country, and the owner likes driving it.

### Step 3: the whole land

| Part | At least |
|---|---|
| Levels | 5: a lap and a stage, tarmac and loose ground, one winter or night, one town or coast |
| Cars | 5, from slow and forgiving to fast and nervous, at least one with four-wheel drive |
| New landmarks | 1 per level that you remember afterwards |
| Animals | 1 or 2, with a crossing sign |
| Championship | 1 of three or four stages |
| Intro | 5 or 6 shots, about 25 s |
| Per level | A loading picture (`npm run scenes`), a map (`npm run maps`), a row in `docs/levels.md` |
| Texts | Everything in all the game's languages |

### Step 4: bring it out

Checklist at the [end](#checklist-for-a-finished-land). Decide now on the wider name and the store texts.

### Step 5: look back, then the next one

Write in `docs/lessons.md` what was harder than expected, and correct this blueprint, before starting the next land.

## The land card

Fill this in before any code. Half a page is enough; an empty line is a question for the owner.

```text
Land and code:            Germany, de
In one sentence:          what makes a drive here unlike any other land in the game?
Seasons and light:        what is typical, and what do we leave out?
You see at once that it is here by:  houses / roadside / trees / signs (three things)
Side of the road:         left or right
Animals that cross:       name, weight, alone or in a herd
Levels:                   per level: place, lap or stage, season and time, road, the one thing you remember,
                          fields we already have, what is new
Cars:                     per car: era and type, features to recognise it by, engine, driven wheels, character, name
Opponents' names:         twelve first names
Championship:             name and stages
New to model:             everything that does not exist yet, most important first
Language:                 now, later or not
Sensitive:                buildings, names, symbols or peoples to be careful with
```

## Six lands worked out

A first proposal, to choose from. *Have* is what the game can already do; *new* is real work. Car names are ideas that
still need the name check below. Cars are described by type only, as the rules ask.

### Germany (`de`): the first one

Dark forests, castles over rivers, half-timbered villages and a big harbour. **Most is there already.**

| Level | Idea | Have | New |
|---|---|---|---|
| Schwarzwald | Summer lap through deep forest, past a waterfall | `forest`, `falls`, `tunnels` | Farmhouse with a huge hipped roof |
| Mosel | Autumn stage up and down between vineyards | hairpins, `river`, `ruin` | Vineyards on slopes |
| Rügen | Beeches above white cliffs, a lighthouse | `beech`, `sea`, `lighthouse` | Chalk cliffs |
| Hamburg | Harbour at night in the rain | `city`, `harbour`, `quay`, `rain` | Brick warehouses on canals |
| Harz | Winter night stage | `banks`, `timber`, `fires` | Little: a narrow-gauge steam train through `rail` |

- **Cars:** an eighties four-wheel-drive coupé with a five-cylinder turbo (the engine is there); a square seventies
  hatchback; a round car with an air-cooled engine in the tail; a two-stroke from the east; a square rear-drive saloon.
- **Names to check:** Dachs, Igel, Steinbock, Kranich, Eichelhäher. **Animals:** wild boar, roe deer.

### France (`fr`)

Lavender, plane-tree avenues, granite coast and cols with one hairpin after another.

| Level | Idea | Have | New |
|---|---|---|---|
| Provence | Summer lap between lavender and plane trees | crop fields, `avenue` | Lavender, plane trees, stone farmhouse |
| Alpes-Maritimes | Winter night over a col, dry below and snow on top | hairpins, `tunnels` | A road whose grip changes with height |
| Bretagne | Storm on the granite coast | `surf`, `skerries`, `lighthouse` | Granite houses |
| Corse | Winding stage along red cliffs | `sea: "west"`, `tunnels` | Red rock, maquis |
| Alsace | Autumn among vineyards and coloured villages | `village` | Vineyards (shared with Germany) |

- **Cars:** a simple car with round lamps and soft long springs; a small mid-engined turbo hatchback; a low coupé with
  the engine in the tail; a square sixties saloon; a smooth, floating saloon.
- **Names to check:** Blaireau, Hérisson, Loutre, Marmotte, Écureuil. **Animals:** wild boar, chamois.

### Italy (`it`)

Hairpins under pale rock towers, cypresses on hills, cliffs over a blue sea, a smoking volcano.

| Level | Idea | Have | New |
|---|---|---|---|
| Dolomiti | Stage over a pass with many hairpins | `peaks`, `treeline`, `tunnels` | Pale rock towers |
| Toscana | Evening lap over round hills | `country`, `avenue` | Cypresses, stone farmhouse, olive trees |
| Costiera | Road carved in the cliff above the sea | `sea`, `tunnels` | Terraces with pastel houses |
| Sardegna | Fast dry gravel with jumps | `gravel`, `jumps` | Dry grass and cork oaks |
| Etna | Up through black lava | the terraces of `ore`, `life.smoke` | Lava fields, a glow at dusk |

- **Cars:** a short wedge-shaped rally coupé; a square four-wheel-drive turbo hatchback; a tiny round city car; a
  square family saloon with a hot engine; an open two-seater.
- **Names to check:** Tasso, Riccio, Lontra, Stambecco, Upupa. **Animals:** wild boar, goats.

### United Kingdom (`gb`)

Stone walls, sheep, wet forest gravel and moorland under fast clouds. **Needs left-hand signs and mph.**

| Level | Idea | Have | New |
|---|---|---|---|
| Highlands | Stage past a loch and a castle ruin | `lake`, `ruin`, `treeline` | Heather, stone bridge |
| Cymru | Forest gravel in the rain | `forest`, `gravel`, `rain` | Slate tips |
| Yorkshire Dales | Narrow lanes between walls and sheep | `stonewall`, `sheep`, `walls` | Stone barns and villages |
| Cornwall | Autumn storm along the cliffs | `surf`, `sea: "west"` | Old engine houses, hedge banks |
| London | Winter evening along the river | `city`, `quay`, `garlands` | Terraced fronts, a bascule bridge with towers |

- **Cars:** a tiny box with a wheel at each corner; a two-door rear-drive saloon; a light plastic sports car; a square
  off-roader; a small mid-engined four-wheel-drive monster.
- **Names to check:** Badger, Otter, Hedgehog, Puffin, Stoat. **Animals:** red deer, sheep on the road.

### USA (`us`)

Size: desert, giant mountains and long straights. The furthest from what we have, so not among the first.

| Level | Idea | Have | New |
|---|---|---|---|
| Vermont | Autumn gravel in red and orange | `forest`, `river` | Maples, covered bridge, white wooden church |
| Utah | Fast desert stage between red rocks | `gravel`, `jumps` | A desert season, mesas, cactus and sagebrush |
| Colorado | Climb above the tree line | `treeline`, `stage`, hairpins | Very large height difference |
| Big Sur | Coast road in sea mist | `sea: "west"`, `mist` | High concrete arch bridge |
| New York | December evening between tall fronts | `city`, `garlands` | Tall blocks that stay quick to draw |

- **Cars:** a fastback with a big V8; a pickup; a long estate with wood on its sides; a desert buggy; a boxy off-roader.
- **Names to check:** Raccoon, Bison, Coyote, Pelican, Chipmunk. **Animals:** bison, white-tailed deer.

### Japan (`jp`)

Night hairpins on a forest mountain, blossom, red maples and deep snow. **Needs left-hand signs.**

| Level | Idea | Have | New |
|---|---|---|---|
| Gunma | Night lap down a mountain full of hairpins | `forest`, night lights | Guard rails to scrape along |
| Hokkaido | Deep snow between high banks | `banks`, `icelake` | Arrows on poles that point at the road's edge |
| Shizuoka | Spring, tea fields and one great volcano | `country`, `peaks` | Blossom, tea rows, the mountain itself |
| Nikko | Autumn maples, temples and a waterfall | `falls`, autumn | Maples, temple gate, stone lanterns |
| Shimanami | Stage over bridges from island to island | `sound`, `skerries` | Several high bridges on one level |

- **Cars:** a blue four-wheel-drive saloon with a flat-four turbo; its sharp-edged white rival; a light rear-drive coupé
  with pop-up lamps; a long-nosed seventies coupé; a tiny van.
- **Names to check:** Tanuki, Kitsune, Kamoshika, Suzume, Musasabi. **Animals:** sika deer, macaques beside the road.
- **Language:** Japanese needs a font of its own beside Rubik (large) or the device's font.

### Order

**Germany → Italy or France → United Kingdom → Japan → USA.** Germany tests the method with the least new work.
Vineyards then serve France too, and mph and left-hand signs from the United Kingdom serve the USA and Japan. A
neighbour such as Norway or Finland would be cheaper still, but looks too much like Sweden to show that lands work.

## Rules for cars, places and names

- **Cars** follow the rules in `AGENTS.md`: recognisable by their features, no brand or model names, badges or logos,
  also not in code or notes. Each land's cars are named after animals of that land, in its language.
- **Check every name** against car models and trademarks first (a web search and the EUIPO and WIPO registers): many
  animals are already a car, a tyre, a tool or a tank.
- **Shapes can be protected too**, mostly of recent cars and of some famous grilles. Older cars are the safer choice, and
  for a land with very well-known makes ask someone who knows design law before a paid or advertised release.
- **Places** are real regions and towns, so the names are free to use. Avoid the names and logos of existing rallies,
  circuits and hill climbs, which are often trademarks.
- **Buildings:** in some countries, France and Italy among them, showing a modern or famous building commercially can
  need permission. Build in the style of a region and rather not an exact copy of one monument, or check it first.
- **People:** show a country by its landscape and craft, not by a joke about its people. Ask someone from there to look at
  the level names, texts and signs. Religious buildings stand beside the road; you never crash into or race through them.
- **Files** (textures, twigs, models): a free licence, CC0 where possible, with licence and source kept beside them.

## A new language

About 390 texts, plus the descriptions of all levels and cars. In `js/i18n.js`: `LANGS`, `pickLang()` (it only knows
`nl`, `sv` and `en`), a value per key in `STR`, and `num()` (it gives every language but English a decimal comma, which
is wrong for Japanese). Then the buttons in `index.html`, the own texts in `relays.html` and `connection.html`, the
privacy page, release notes and store texts. A missing text shows in English, so `npm run check` should then list what
is missing. Have a native speaker read it.

## Tests

- **Every land, automatically:** the tests that go over all levels (roads fit, rivers run downhill, nobody gets past the
  edge, spectators cannot be reached) cover a new level by themselves.
- **New per land:** its fields in `LANDS` are complete, its levels show its own houses, flag and animals and no moose, and
  one test per level for its landmark, as the Swedish levels have.
- **Time:** the whole suite takes some 25 minutes in CI and stops at 45. The tests over all levels grow with every
  land, so split them per land over the shards before the second land is finished.

## Checklist for a finished land

- [ ] The land card is filled in and agreed with the owner
- [ ] Every level: landmark, `wind`, `desc` in all languages, map, loading picture, own test
- [ ] Every car: looked at from the front, rear and side, name checked, `kmh`, `t100` and `gears` make sense
- [ ] No red cottages, moose, midsummer poles or Swedish flags left in it, also not behind the edge's fence
- [ ] Championship, opponents' names and intro shots
- [ ] The five or more levels run smoothly on a mid-range phone at automatic quality
- [ ] A room with two players in the new land: same obstacles, same animals, a knocked-over thing falls for both
- [ ] `CACHE`, `GAME_VERSION` and `NET_PROTO` raised; new files in `index.html`, `CORE` and, if top-level, `FILES`
- [ ] `npm run check`, `npm test`, `npm run levels`
- [ ] README, `AGENTS.md`, `docs/ideas.md`, store texts, release notes, screenshots and artwork
- [ ] Someone from that country has looked at it
