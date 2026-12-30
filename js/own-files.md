# Make a track or a car for Svenska Rallyt

Instructions for an AI (or a person) that makes a file with one track ("level") or one car for Svenska Rallyt, a 3D rally
game set in Sweden: https://w3nl.github.io/svenska-rallyt/

**Your answer is one file**: JSON, and nothing but data. Give it whole, in one code block or as a file named
`<id>.rallyt.json`. The player opens it in the game under *📦 Own tracks and cars* (or pastes the text there) and can send
it on to a friend. The game checks every field, builds the track or car once, and otherwise says what is wrong; when you
get such errors back, correct them and give the whole file again. If the player has not said what they want, ask in one
question: a track or a car, and what kind of place or car it is.

Rules for every file:

- No comments, no trailing commas, no fields that are not named here. Colours are texts such as `"#2f6b3a"`.
- `format` is `"svenska-rallyt"`, `v` is `1`, `kind` is `"level"` or `"car"`, and that one object stands beside it.
- `id`: small letters, digits and hyphens. A new version of the same track or car keeps its `id` and replaces the old one.
- `by` (may be left out): who made it, 1 to 24 letters. Ask the player; never fill in a real name yourself.
- `name`: 1 to 24 letters, digits, spaces, dots, hyphens. For a track a (Swedish) place; for a car a name of its own, as the
  game's cars are named after Swedish animals. **Never a real brand, model name or logo.**
- `desc`: a line or two, at most 400 letters: a text or `{ "nl": …, "en": …, "sv": … }` (Dutch, English, Swedish).

## A track

Two examples that work, a lap and a point-to-point stage. Use them for the form, and draw a road of your own. Can you read web pages?
The game's own tracks and cars are there as files too: https://github.com/w3nl/svenska-rallyt/tree/main/examples

```json
{
 "format": "svenska-rallyt", "v": 1, "kind": "level", "id": "blabarsrundan", "by": "Svenska Rallyt",
 "level": {
  "name": "Blåbärsrundan",
  "desc": { "nl": "Een bosronde langs weilanden en over de rivier", "en": "A forest lap past meadows and over the river", "sv": "En skogsrunda förbi ängar och över ån" },
  "season": "sommar", "seed": 4217,
  "route": [[320, -330, 80], [-240, -350, 90], [-470, -200, 60], [-380, 0, 45], [-520, 190, 60], [-330, 370, 60], [-90, 250, 50], [60, 380, 55], [300, 330, 70], [240, 90, 45], [460, -80, 70]],
  "rise": [[0, 0], [0.12, 0], [0.24, 9], [0.36, 3], [0.5, 14], [0.63, 5], [0.76, 11], [0.92, 0]],
  "hills": 24, "forest": 0.9, "pines": 0.4,
  "river": { "a": 0.05, "off": 60, "w": 6, "col": "#3f7fa6", "bridge": "wood" },
  "jumps": [0.215], "houses": ["red", "falu"],
  "wild": { "roe": 4, "fox": 3, "hare": 4, "lynx": 1 }, "swans": 2,
  "pasture": [[0.12, 1, "cow", 6], [0.7, -1, "horse", 4]],
  "wind": [225, 4]
 }
}
```

```json
{
 "format": "svenska-rallyt", "v": 1, "kind": "level", "id": "isvagen", "by": "Svenska Rallyt",
 "level": {
  "name": "Isvägen", "desc": "A night stage over a frozen lake",
  "season": "vinter", "time": "nacht", "seed": 911, "stage": true,
  "route": [[-300, -1300, 0], [-280, -950, 80], [60, -820, 70], [120, -560, 60], [-200, -420, 60], [-180, 480, 90], [150, 620, 60], [120, 880, 50], [-160, 960, 60], [-120, 1330, 0]],
  "rise": [[0, 12], [0.12, 26], [0.3, 8], [0.4, 0], [0.68, 0], [0.8, 14], [1, 10]],
  "icelake": { "from": 0.45, "to": 0.63, "w": 220, "isles": [[0.3, 1], [0.7, -1]] },
  "hills": 22, "peaks": 120, "forest": 0.7, "pines": 0.5, "banks": true, "walls": [], "torches": [[0.47, 0.6]], "fires": true,
  "timber": [[0.2, 1]], "tunnels": [[0.755, 0.785]], "houses": ["timber"], "aurora": true, "reindeer": true,
  "wild": { "arcticfox": 3, "hare": 4 }, "wind": [330, 6]
 }
}
```

### The road

Needed: `name`, `desc`, `season`, `seed`, `route`, `wind`.

- `route`: corner points `[x, z, radius]` in metres. **x grows to the west and z to the north** (so east is −x). x from
  −1800 to 1800, z from −1900 to 1900, the middle of the track near 0, 0. Straights join the points, and at each corner the road bends with that
  radius. 8 to 16 points for a lap of some 3 km, up to 40 for a stage of 10 km.
- A lap (3 times round) closes by itself: do not repeat the first point. It starts halfway along the straight from the first
  point to the second. `"stage": true` makes a point-to-point stage, driven once from the first point to the last (their
  radius is 0); the finish is 120 m before the last point.
- What the game measures. Work it out before you answer:
  - The road is 2000 to 12500 m long. Good: 2500 to 6500 m for a lap, 7000 to 11000 m for a stage.
  - A bend of radius r that turns by an angle A takes r · tan(A / 2) metres off the straight on both sides of its corner. Two
    bends must fit on the straight between them with 8 m to spare. Points 150 m apart with radii of 30 to 60 nearly always fit.
  - Radius 18 or more. 18 to 25 is a hairpin, made of **two** corners some 50 m apart that each turn about 90°; 40 to 60 a
    normal bend; 80 and more a fast one.
  - The straight of the start has 150 m or more left between its bends (300 is nicer), and so has a stage's last one.
  - The road never crosses itself, and two stretches stay 45 m or more apart.
  - Mix fast bends, tight ones and straights; a plain circle is dull.
- `rise`: the road's height as points `[place, metres]`, a smooth line through them. A **place** is how far along the road, 0 at
  the start to 1 at the end; places are used everywhere below. A lap joins its last point to its first, so give those
  the same height. At most 14% steep: 14 m up in 100 m. Hills of 5 to 15 m feel good, 30 to 60 m is a mountain road.
- `gravel`: true for a gravel road. `grip` and `max` (each `[road, verge, open land, ice]`) change the grip (summer tarmac
  `[7, 5.2, 4, 1]`, gravel `[5.8, 4.9, 4, 1]`, snow `[3.6, 3, 2.6, 0.7]`) and the share of the top speed; leave them out unless asked.
- `jumps`: up to 8 places where the car flies over a crest: on a straight, 200 m or more from start and finish.
- `tunnels`: up to 4 `[from, to]`, each 40 to 400 m long and 150 m or more from the start and finish.

**Side** is 1 for the right of the road (as you drive) and −1 for the left.

### Season, light and weather

- `season`: `"sommar"`, `"host"` (autumn) or `"vinter"` (snow). `time`: `"dag"`, `"schemer"` (dusk) or `"nacht"`. They set all light, colours and grip.
- `seed`: any whole number from 1 to 1000000; another one puts the trees, lakes and cottages elsewhere.
- `wind`: `[where it comes from in compass degrees, metres a second]`, up to 25; 3 to 6 is normal.
- `rain`, `overcast` (no sun), `aurora` (at night), `fair` (winter without falling snow): true. `clouds` 0 to 1. `mist`: a colour, mist over the water.
- Only to change the look: `sky`, `ground`, `berm` (the verge), `road`, `mark` (road paint), `dust`, `seaCol`, `cloudCol`: colours. `fog` `[near, far]`
  metres, such as `[160, 620]`. `hemi` `[colour from above, colour from below, 0.1 to 1]`, `sun` `[colour, 0 to 1.2]`, `sunAt` `[x, y, z]` where it stands,
  `dome` `[colour overhead, glow round the sun]`, `lamps` 0 to 1 (headlights).

### Land and water

- `hills` 0 to 45 (metres, beside the road), `peaks` 0 to 260 (mountains far away), `treeline` (metres: bare fell above it).
- `river`: `{ "a", "off", "w", "col", "bridge" }`: a river right across the land, along the line through 0, 0 in the direction
  (cos a, sin a) in x and z, moved `off` metres sideways. `a` 0 runs east to west, 1.57 south to north. `w` is half its width (5 to 12), `bridge`
  `"wood"` or `"arch"`; `bend` 0 to 1.5 how much it winds (left out: 1). The road gets a bridge wherever it crosses, so let it cross at a clear angle two to four times, not at the
  start and not in a tunnel, and never run along it.
- `falls`: `{ "bridge": 0, "up": 70, "h": 20 }`: a waterfall beside the river, `up` metres upstream of that bridge (counted from 0). `bank` −6 to 10, left out 3: metres from the river's edge to its foot.
- `lake` (summer, autumn) `{ "from", "to", "w", "col", "isles" }`: a big lake the road crosses on a causeway between two places; `icelake` (winter), the same
  without `col`: over the ice. `w` 100 to 330: metres of water on both sides. The road over it is 2.2 × `w` or longer, **flat**
  (give `rise` two points of the same height, a little before `from` and after `to`) and 200 m or more from the start and finish. `isles` `[[place along the lake 0 to 1, side], …]`.
- `sea`: true (the coast along the east side) or `"west"`. With it: `coast` (metres from the road to the water, 35 to 200), `shore` (true: the coast follows
  the road), `seaview` (true: no trees between), and `beach`, `raukar` (limestone stacks), `skerries` (islets), `boathouses`, `lighthouse` (a stage only): true; `seals` 0 to 8.

### What stands and lives there

- `forest` 0 (open) to 1 (deep woods; up to 2 for a dense wall in short `groves`), `pines` 0 to 1 (their share), `beech`: true for beeches. `groves` `[[from, to], …]`: forest only there.
- `houses`: a list of `"red"`, `"falu"`, `"painted"` (coast), `"dala"`, `"timber"` (north), `"kalk"` (limestone, Gotland). `village` `[[from, to, side], …]`: a row
  of houses along the road, on a fairly straight stretch.
- `stonewall`: true, walls instead of wooden fences. `walls` `[[from, to, side], …]`: fences only there; `[]` for none. `mills`: true, or `[[place, side, how many], …]`.
- `orchards` `[[from, to, side], …]` (0: both sides), `crowds` `[[place, side], …]` (more spectators), `work` `[[place, side], …]` (a tractor), `party` `[place, side]` (midsummer),
  `balloons` `{ "meadow": [place, side], "sky": 12 }`, `fires`: true (a bonfire behind each crowd), `sami`: true (a Sami camp), `timber` `[[place, side], …]` (stacks of logs).
- Winter only: `banks`: true (ploughed snowbanks; then `"walls": []`), `torches` `[[from, to], …]`.
- `wild` `{ animal: how many groups, 0 to 8 }`: `fox`, `arcticfox`, `wolf`, `hare`, `brownhare`, `rabbit`, `roe`, `fallow`, `red` (deer), `lynx`, `boar`, `bear`, `crane`. Only what lives in such a place: arctic foxes
  in the northern fells, no bears in the south. `elk`: false for no moose. `reindeer`: true in the north. `crossing` 0 to 3: how many places where they cross the road.
- `swans` 0 to 8, `whooper`: true (the swans of the north). `pasture` `[[place, side, "cow" | "horse" | "goat" | "sheep", how many], …]`.

## A car

**The easy way, and the best looking: start from one of the game's cars** with `base`. Everything you leave out stays as it is there.

```json
{
 "format": "svenska-rallyt", "v": 1, "kind": "car", "id": "skogsmus", "by": "Svenska Rallyt",
 "car": {
  "name": "Skogsmus", "desc": { "nl": "Een vlugge muis voor smalle bosweggetjes", "en": "A quick mouse for narrow forest roads", "sv": "En kvick mus för smala skogsvägar" },
  "base": "Lodjur", "year": 1969, "num": 27,
  "col": "#2f6b4a", "roof": "#f1eee2", "stripe": "#f0b429", "extra": ["lights", "flaps", "rack"],
  "engine": "v4", "kg": 780, "kmh": 160, "t100": 12.5, "grip": 1.12, "steer": 1.22
 }
}
```

`base` is one of (year, top speed): Igelkott (1947, 130), Groda (1950, 105), Grävling (1953, 120), Lodjur (1967, 145), Uggla (1962, 135), Mård (1970, 165), Räv (1965, 175), Hjort (1978, 198), Fasan (1973, 185), Tjäder (1987, 205), Vildsvin (1985, 210), Varg (1990, 220), Älg (1986, 160), Fiskgjuse (1996, 240), Örn (1988, 200), Svala (1998, 240), Svan (1992, 230), Björn (1999, 270), Gulsparv (1996, 250), Trana (2006, 245), Bäver (1998, 210), Järv (2008, 250), Grönfink (2010, 220), Säl (2010, 240), Hermelin (2010, 230), Ejder (2011, 230), Duvhök (2011, 250), Vessla (2012, 250), Utter (2011, 235), Falk (2012, 240), Rödhake (2012, 235), Hare (1976, 175), Kungsfiskare (2021, 320).

**A body of its own**: `shape` instead of `base`. Simpler lamps and grille than the game's cars, but any form you like. Then
`year`, `num`, `len`, `wid`, `engine`, `gears`, `kg`, `kmh`, `t100`, `grip` and `steer` are needed as well.

```json
{
 "format": "svenska-rallyt", "v": 1, "kind": "car", "id": "lammel", "by": "Svenska Rallyt",
 "car": {
  "name": "Lämmel", "desc": { "nl": "Een hoekige vierdeurs met vierwielaandrijving", "en": "A square four-door with four-wheel drive", "sv": "En kantig fyrdörrars med fyrhjulsdrift" },
  "year": 1982, "num": 48, "col": "#c9622b", "roof": "#c9622b", "stripe": null, "hub": "#d7d9dc",
  "len": 4.3, "wid": 1.68, "extra": ["lights2", "flaps", "spoiler"],
  "engine": "i4t", "gears": [3.5, 2.0, 1.3, 1, 0.8], "kg": 1120, "kmh": 185, "t100": 9.5, "grip": 1.08, "steer": 1.05, "awd": true,
  "shape": {
   "body": [[2.1, 0.32], [2.15, 0.5], [2.12, 0.74], [1.95, 0.8], [0.95, 0.88], [-1.35, 0.92], [-2.05, 0.9], [-2.14, 0.76], [-2.13, 0.45], [-2.05, 0.32]],
   "cab": [[0.95, 0.88], [0.35, 1.36], [-0.2, 1.4], [-1.0, 1.38], [-1.55, 0.92]],
   "wf": 1.3, "wr": -1.27, "r": 0.31, "ly": 0.64, "doors": 4,
   "lamps": "rect", "grille": "slats", "tail": "blocks", "bumper": "big", "rim": "slots", "side": "rub", "sill": 1
  }
 }
}
```

- `col`, `roof`: body and roof. `stripe`: a colour, or null for none. `hub`, `spokes`: the wheels (with `spokes` they get five of them). `mirror`, `pillar`, `flap` (mud flaps), `seat`, `seam`: colours.
- `kmh` 105 to 340, `t100` 3 to 40 (seconds from 0 to 100 km/h), `kg` 500 to 3000, `grip` and `steer` 0.7 to 1.3 (1 is normal). Keep it believable: a small car of the sixties does
  145 km/h in 14.5 s, a turbo of the nineties 240 in 7. `awd`: true for four-wheel drive. `slide` 0 to 0.4: how readily the tail steps out. `roll` 0.4 (a taut chassis) to 1.3 (soft): how far the body leans in a bend, 1 is normal. `soft` 0.5 (sturdy) to 1.3 (fragile).
- `engine`: `i2s` (two-stroke), `v4`, `i4`, `i5`, `i6`, and with a turbo `i4t`, `i5t`, `i6t`, `v6t`, `v8t`: the sound. `gears`: the ratios from first to top, each lower than the last. `num`: the start number, 1 to 999.
- `extra`: up to 8 of `scoop`, `searchlight`, `lights` (four rally lamps), `lights2`, `lights3`, `rack`, `roofbox` (not both), `flaps`, `spoiler`, `bootlip`, `lip`, `fogs`, `twin` (exhausts), `tow`, `fin`, `wing`.
- `shape`, seen from the side, in metres: points `[z, y]`, z from the front (+) to the rear (−) with 0 in the middle, y the height above the road.
  - `body` (6 to 30 points): from under the nose, up over the bonnet, the waist and the boot, down to under the tail. It begins near z = `len` / 2 and ends near −`len` / 2, both at y 0.2 to 0.35. Bonnet at 0.75 to 0.95.
  - `cab` (4 to 14 points): the glasshouse, from the foot of the windscreen over the roof to the foot of the rear window. Its first and last y lie on the body; the roof at 1.2 to 1.5. Each point further to the rear.
  - `wf`, `wr`: the axles' z (wr below 0), `r` the wheels' radius (0.28 to 0.36), `ly` the lamps' height, below the bonnet's front edge. `len` 3 to 5.6, `wid` 1.4 to 2.1.
  - `lamps`: `round`, `rect`, `wide`. `grille`: `wide`, `slats`, `box`, `oval`, `slim`, `modern`, `chrome`. `tail`: `round`, `tall`, `fin`, `blocks`, `band`. `bumper`: `chrome`, `big`, `black`.
  - May be left out: `doors` 2 or 4, `rim` (`cap`, `aero`, `slots`, `twist`, `star`, `deep`, `mesh`, `six`, `ball`, `seven`, `blade`, `turbine`, `pair`), `side` (`rub`, `sweep`), `sill` 1, `clad` 1 (black arches), `lift` 0 to 0.3 (stands higher), `round` 1 (softer corners), `arch` 0.04 to 0.22 (metres of room round the tyre in the wheel arch; if left out 0.14 with `round` 1, whose rounded edge takes some 0.09 of it, else 0.08), `tyre` `low` (a low-profile tyre on a bigger rim).

## With the game's source code at hand

`npm run own -- file.json` looks at a file as the game does; `npm run own -- file.json --look DIR` also opens it in the game and puts pictures
in DIR (a track's map and views, a car from three sides). Look at them before you hand the file over. The checks are in `js/own.js`, all fields of the game's
own levels and cars in `js/data.js` (a file can use only the ones above). These files are for sharing; a track or car that becomes part
of the game itself goes in `js/data.js`, as `AGENTS.md` says.
