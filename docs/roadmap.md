# Roadmap: improving the game step by step

The order in which we add things from `docs/ideas.md`. That file says what an idea is; this one says when, and in which small steps. Change the order whenever the owner wants something else first.

## How we work

- **One step is one pull request**: something you can see or feel in the game, that stands on its own and can be merged without the next one.
- **Look, build, look again**: pictures of the same places before and after, in summer, winter and at night, then a round of play on a phone and a computer.
- **Every step keeps the game quick and fair**: nothing new that depends on `rnd()` or on a setting for its obstacles, small things are hidden in the distance, a test for each new rule.
- **After each step** the owner plays it and says what comes next; the step moves to *Done* and its idea to *Built* in `docs/ideas.md`.

Size: S is a small change, M a normal pull request, L more than one part of the game at once.

## Graphics: a more believable rally picture

The [twelve graphics upgrades](ideas.md#a-more-believable-rally-picture) went from materials, normals and roughness to lighting, reflections and finally the camera effects. Next, [measure on real hardware](ideas.md#graphics-follow-up) before raising quality defaults.

## Round 1: a country where people live

| Step | What | Size |
|---|---|---|
| 1 ✓ | **Homes at the cottages**: drive and car, garden, letterbox, wood stack, who lives there (`js/homes.js`) | M |
| 2 ✓ | **Houses that differ**: more colours, a glass porch, an extension, a garage or carport, a playhouse; per region (Gotland's limestone, the north's low timber houses) | M |
| 3 ✓ | **Towns, villages and farms lived in**: pavements, shop signs, benches, café tables and bicycles in the towns and villages, nets and pots where people fish, tractors, combine harvesters and milk churns on the farms (`js/village.js`) | M |
| 4 ✓ | **People at home who do something**: waving from a veranda, mowing, raking leaves, clearing snow, a cat, a tractor that ploughs, lights that go on at dusk (`js/people.js`) | S |

## Round 2: a road that is used

| Step | What | Size |
|---|---|---|
| 5 | **Beside the road**: direction signs ✓, kilometre posts ✓, bus shelters ✓ (`js/roadside.js`), power lines on poles, side roads that lead somewhere | M |
| 6 ✓ | **Rally day**: service tents, a breakdown lorry, a van and a trailer, marshals in vests, tape and boards at the start and the finish, and more people there (`js/rallyday.js`). Still open: parked cars and camper vans at the crowds further on | M |
| 7 | **Puddles and wet roads** that splash and pull at the wheel, tyre tracks that stay in snow and gravel | M |

## Round 3: driving

| Step | What | Size |
|---|---|---|
| 8 | **More from the co-driver**: his voice in the Android app ✓, distances, "tightens" and "don't cut" | M |
| 9 ✓ | **Opponents with a character**, engines you hear beside you, dents where you hit them | M |
| 10 | **More for the garage**: gears, springs, horn, number roundels | M |

## Round 4: new places and cars

| Step | What | Size |
|---|---|---|
| 11 | **More cars with an engine** first: *Hare* ✓, then *Myskoxe* ([ideas](ideas.md)); the electric ones, *Ripa* first, later | M |
| 12 | **Riksgränsen under the midnight sun**, a new stage with high walls of snow | L |
| 13 | **Fill a room with opponents** ✓ (`js/fill.js`), and race a friend's ghost ✓ (`js/dare.js`) | L |

After round 1 one step from each of the other rounds by turns works well too: that way there is something new to drive, to see and to race against every time.

## Done

- **The co-driver**: an arrow and a voice that call the road ahead (`js/codriver.js`).
- **Animals, the Christmas market, the tram that rides, dogs with their people** (`js/animals.js`, `js/city.js`).
- **Bridges with planks or paving slabs** instead of a verge.
- **Step 1**, the homes at the cottages.
- **Step 2**, houses that differ per region (`js/houses.js`).
- **Step 3**, towns, villages and farms lived in (`js/village.js`).
- **Step 4**, people at home who do something (`js/people.js`).
- **Step 9**, opponents with a character, dents and engines beside you (`js/rivals.js`), and from step 13 the opponents that fill up a room (`js/fill.js`).
