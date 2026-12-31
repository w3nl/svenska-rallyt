# Speed and picture quality

How to keep the game quick and still beautiful: what we learned, what each picture quality costs, and what to change at which one. Read it before adding something that is drawn, or before making something faster. The rest of what we learned the hard way is in [lessons.md](lessons.md); the measurements of whole races are in [ideas.md](ideas.md#repeating-the-comparison).

## What comes first

1. **The car and the road.** That is what a player looks at. They stay sharp and complete at every quality; make them cheaper only when they look the same.
2. **Scenery** (trees, water, buildings, animals, people): lovely, but it gives way first. Leaving out what is too small, too far or out of sight is always welcome.
3. **Even pictures count more than many.** 60 a second with a stutter feels worse than a steady 50.

Before keeping a speed-up, lay two pictures of the same moment over each other, before and after. No point differs: do it. A few points in the distance: fine for scenery. More: only at a lower quality.

## What each quality costs

Measured with `npm run quality` for release 158 (December 2026): your car driving with three opponents, 960×540 (ultra draws 1.5 times as wide and as high). **Milliseconds are software drawing: use them only to compare the columns, never as the speed of a device.** Draw calls and triangles are the same everywhere.

| | Low | Medium | High | Ultra |
|---|---|---|---|---|
| **Dalsland, water** | 73 ms · 209 calls · 322k | 284 ms · 263 calls · 580k | 419 ms · 348 calls · 787k | 854 ms · 359 calls · 1013k |
| **Småland, wood** | 117 ms · 411 calls · 452k | 410 ms · 487 calls · 724k | 653 ms · 498 calls · 809k | 1864 ms · 527 calls · 1095k |
| **Göteborg, town** | 104 ms · 195 calls · 468k | 413 ms · 292 calls · 795k | 627 ms · 314 calls · 865k | 1562 ms · 344 calls · 1175k |
| **Torsby, night and snow** | 84 ms · 236 calls · 385k | 258 ms · 268 calls · 653k | 339 ms · 279 calls · 672k | 637 ms · 281 calls · 809k |
| with half the pixels | 16 to 22% less time | 40 to 42% less time | 28 to 45% less time | 33 to 47% less time |
| of which shadows | none | 3 to 14% | 3 to 29% | 3 to 38% |

The three figures are milliseconds, draw calls and triangles per picture. (Low, Dalsland and Torsby were measured just before the leaves' shadows got cheaper; there are none at low and few trees near the road in the other two.)

What stands out:

- **Low to medium is the largest step**, some three to four times the work: relief, real light and shadows come on together.
- **Woods and towns cost twice what open land does** at high, by the trees and their shadows. Glow, blur, the reflection and people cost little after what was done to them.
- **In software the number of draw calls hardly shows**; on a real device, above all a phone, it does. Some 500 in a wood is the most we have: do not let it grow.

## What to change at each quality

| | For | Keep | Give up or change first | Leave alone |
|---|---|---|---|---|
| **Low** | old phones, laptops without a real graphics card | your own car in full, the road's edges and lines | the number of draw calls, not the pixels: fewer meshes, more instances, small things left out nearer by | shadows, relief and extra passes: they stay off |
| **Medium** | most phones and tablets, thin laptops | sharp trees near the road, soft shadows round the car, grass on the verge | pixels first (`paceScale`), then shadows that fall out of sight, then the distance of grass and full trees | the second shadow map, reflection and glow: they stay off |
| **High** | a computer with a graphics card of its own | everything you see at 60 pictures a second in full HD | shadows in woods and towns, then the reflection's small things, then the relief of what is far away | the car's lacquer and lamps |
| **Ultra** | a fast graphics card, pictures and films | all of it | nothing for looks; only work that changes no point of the picture | it may be heavy: only the player picks it |

- Low to medium is the largest step. Whatever makes medium cheaper helps the most players, because every touch screen starts there or lower.
- `thrift` 1 and 2 (`js/settings.js`) are the steps in between: less scenery in a race that is too slow, before the picture gets less sharp. Put a new, dear piece of scenery under it.
- New scenery that looks good only at high belongs behind `fine()`.

## What we learned

- **Measure while driving, with every effect on, and at more than one place**: a wood, a town, water, a night. A car standing still on a dry road says nothing: the water's reflection is only drawn in a race near water, and it once drew the whole world a second time (750 draw calls) without anybody noticing.
- **Find the dear part by leaving parts out one by one**, not by guessing. Differences of some 20 ms in software are noise, and more when something else runs on the computer: measure one thing at a time.
- **A small thing costs as much as a large one.** A bucket 300 m away is a draw call, just like a house. `stepTiny()` leaves out what is a few points large, `farSets()` does so for the parts of a car far away, `mirrorCull()` for the reflection. Birds against the sky and lamps in the dark are seen when they are tiny: mark them `userData.afar`.
- **Ask for whom something is drawn.** Shadows of trees behind the camera were drawn into the shadow map though their shadow never came into the picture. Leaving them out changed no point. The same question found the reflection's animals. So for every pass (shadow, reflection, glow): what of it can end up on the screen?
- **A picture that is only used for a shadow may be plain.** The leaves in the shadow map were read as sharply as the leaves you see (anisotropy 8 at high, 16 at ultra). `leafShadow()` now has a picture of its own, half as large and read plainly: at high quality Småland's wood went from 888 to 667 ms (25%), at medium from 442 to 387, with no difference you can see. Look at every texture of every extra pass this way.
- **Pixels are dear at medium and up, things at low.** With half the pixels a picture took some 40% less time at medium and high, and only some 20% less at low. So sharpness helps a fast setting, and fewer draw calls help a slow device.
- **Many of a kind go in one mesh.** 24 or more: instances through `sight.js`, which draws only those in the picture. Still things made of boxes: `fuse()`. A car: `raceCar()`.
- **Never a new light of three.js**: it makes every material dearer. Draw the glow of a fire or lamp instead.
- **A new shader program stutters the first time it is seen.** Reuse `mat()`, keep the number of `LK_…` mixes small and let the loading picture warm them up.
- **A quality that steps down must be able to step up again.** Low once spent its spare time on four times the pixels and never got to medium. Climb one step at a time, and remember what was too much.
- **What a device says of itself is only a hint.** A browser on Linux may use the slow one of two graphics cards; one without hardware acceleration uses none; an iPhone of any age says it has 2 or 4 cores. Start in the middle, measure in the race (`paceFps()`), and show the player which card draws (`gpuLine()`).
- **Faster by building smarter, never by looking worse**, is for loading and switching tracks: build ahead, in quiet moments, and keep what is used again ([lessons.md](lessons.md)).

### Which tracks are the heaviest

At high quality, three opponents, the average of seven places along the road (31 December 2026; software drawing at 640×360, two tracks measured at a time, so only the order means something, and tracks within some 10% are equal):

| Track | ms a picture | Draw calls | Triangles | Slowest place (ms, how far along) |
|---|---|---|---|---|
| Värmland | 458 | 349 | 689k | 549 at 0.9 |
| Roslagen | 444 | 355 | 784k | 582 at 0.9 |
| Arjeplog | 408 | 256 | 689k | 478 at 0.76 |
| Dalsland | 405 | 313 | 797k | 484 at 0.34 |
| Torsby | 390 | 213 | 736k | 523 at 0.9 |
| Trollhättan | 381 | 365 | 693k | 524 at 0.48 |
| Småland | 372 | 348 | 640k | 504 at 0.9 |
| Göteborg | 372 | 358 | 1023k | 435 at 0.76 |

The lightest: Kiruna, Stockholm, Österlen, Riksgränsen, Abisko. To test a device, drive **Värmland** or **Roslagen**: what runs smoothly there most likely does so everywhere.

## Which device for which quality

**Estimates**, from what is known of each chip; only a race with the FPS counter tells. Replace a line by a measurement when there is one.

| | Low | Medium | High | Ultra |
|---|---|---|---|---|
| Graphics | simple, built in (Intel UHD) | good, built in (Radeon 680M, Intel Arc) | a card of its own (GTX 1660, RTX 3050, RTX 4050 laptop), Apple M2 Pro | RTX 3070, RTX 4070 |
| Processor | 4 cores | 4 to 6 cores | 6 cores | 6 to 8 fast cores |
| Memory | 4 GB | 8 GB | 8 to 16 GB | 16 GB |
| Phones | Fairphone 4 and 5, Galaxy A16, A26, A35 and A54, iPhone 11 | Fairphone 6, Galaxy A57, S23 and S24, Pixel 9, iPhone 13 to 16 | Galaxy S25 and S26, iPhone 17 and newer | not advised |
| Tablets | Galaxy Tab A9 and A11 | iPad (A16), iPad mini (A17 Pro), Galaxy Tab S9 | Lenovo Legion Tab, iPad Air and Pro (M chips), Galaxy Tab S11 | at most an iPad Pro (M4 or newer) |

Measured so far, on the owner's laptop (Dell XPS 15 9530, Intel Iris Xe, its faster card not in use), high quality in Småland:

- Before release 157: some 30 pictures a second at 1280×720 ([ideas.md](ideas.md#repeating-the-comparison)).
- Release 157 (31 December 2026), a window some 1,900 pixels wide, average over a race: 57 and 60 with *Keep it smooth* on, **52 with it off**, so with all its pixels. The switch wins some 5 to 8 pictures a second here.

To measure a device: FPS counter on, *Keep it smooth* off, the quality picked by hand, three opponents, a minute through Värmland (the heaviest) and one through Dalsland (water). Note the usual and the lowest number, off the charger and without battery saving.

## Measuring

| | What it tells |
|---|---|
| `npm run quality` | per quality and place: draw calls, triangles, time, and what each part costs. `-- mid --at smaland:0.3` for one; `OUT=DIR` keeps the pictures |
| `npm run benchmark -- --quick origin/main HEAD` | whole races, two versions side by side; also on every pull request |
| the FPS counter in the settings | the only one that is true for a device |
