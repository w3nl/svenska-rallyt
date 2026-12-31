# Lessons learned

What went wrong or took more than one try while building Svenska Rallyt, and what to do instead. Each lesson names
where it lives in the code now. Add a lesson when a fix needed a second round, a review found a real bug, or a test
turned out to be flaky. The lessons taken over from Timmy are in `docs/ideas.md`.

## Racing together

- **Trystero's built-in relay list goes stale.** Trystero 0.21.6 picks 5 Nostr relays from a list of 2024; many are
  gone, so two players could sit in the same room and never meet. We keep our own list (`RELAYS` in `js/net.js`), every
  player uses all of it, so one living relay in common is enough. Check it with `relays.html` from a real browser
  before changing it. A dead relay can go without raising `NET_PROTO`: older games still share all the living ones, and
  raising it would only keep them apart (nostr-pub.wellorder.net went this way). Raise it when hardly any would be shared.
- **Every player must build exactly the same world.** A knock is shared as "obstacle number i", which only works when
  every obstacle has the same number everywhere. The lupins and grass drew more or fewer numbers from `rnd()` by
  picture quality, so everything placed after them (hay bales, spectators) stood elsewhere for a player on low quality.
  Never let anything placed with `rnd()` depend on a setting; put the seed back after such a block.
- **What moves and matters in a race may not use `Math.random()`.** The animals wandered by `Math.random()`, so each
  player saw them elsewhere. They now follow a walk planned from the level's seed and placed by the clock
  (`stepAnimals(time)`). Only what changes nothing in the race (birds, clouds, rain, dust) may be random.
- **A shared race keeps running in pause, settings and help.** Whatever the race sends (positions, knocks) must also be
  sent in those modes, not only in mode `race`; Tessl found that knocks during a pause were lost (`shareKnock()`).
- **The host leaving must not block the room.** While no host is there, the player with the lowest id leads
  (`leader()`), so a room never gets stuck.
- **Read the library when players take long to meet.** Two players in one room sometimes waited minutes. Trystero
  0.21.6 answers an offer only once ICE gathering is complete (up to 5 s) but drops its own offer after 4.8 s, so one
  slow STUN server made every answer too late; and after a relay reconnects it never subscribes to the room again, so
  an open tab slowly went deaf. We worked round both first and then moved to Trystero 0.27, which fixes them; a
  `leave()` also takes a moment, so wait for it (`NET.leaving`) before joining again.
- **An upgrade can drop an option without a word.** Trystero 0.27 reads its relays from `relayConfig.urls`, and
  silently ignored our `relayUrls`, so the game used Trystero's own list instead of `RELAYS`. Only a test with a
  stand-in relay that logged which relay each message took showed it. After upgrading a library, check that every
  option you pass is still read.
- **A spectator is not on the grid.** A rule like "show the grid when it has more than one car" assumed you are on
  it; for a spectator watching a single racer it hid the only car. Test the room from a spectator's side too.
- **Test with two real windows.** The room tests fake the network; only two windows on the Cloudflare preview or GitHub
  Pages show that players really meet. (Two pages in headless Chromium do connect over WebRTC on one machine, with a
  stand-in Nostr relay and a local TURN server: a good way to try a lost connection.)
- **STUN alone is not enough.** It only tells a device its own address. Where a network blocks direct connections, players
  sit in one room and never meet, and with three players one pair that fails splits the room. Only a TURN server gets
  round that, and it needs an address over TLS on port 443, because strict networks block UDP (`docs/turn.md`).
- **A message sent once can be lost.** A connection that breaks and comes back is a new channel: what was sent in between
  is gone. So whatever the others must know (the race's start, your finish) is told again to who comes back.
- **Send a state whole, not each change.** A car's damage goes over as the whole list of dents (`wear`), so a lost message
  or someone who joins late needs nothing special. It is kept apart from `st`: winning the spotlights builds your own car
  again at the finish, whole and clean, while the others should still see the wreck that came in.
- **Old positions are worthless.** The data channel delivers everything in order, so on a slow line positions queue up and
  the cars lag. `sendPos()` skips who is behind (`POS_BACKLOG`).

- **The service worker answers before `page.route()`.** Since Trystero is part of the release, its file comes from the
  cache, past a test's stand-in. The room tests block the service worker.

## Physics and drawing

- **Clamp the car to the ground with a vertical speed, not a position.** Setting the car's height to the ground each
  step made it sink into slopes and float over crests. A vertical speed that follows the ground, and leaves it only where
  the ground falls away faster (`st.vy`, `CAR_FALL`, `CAR_AIR`), fixed both; a test checks uphill and downhill.
- **When the race stands still, the time between steps must stand still too.** In pause the drawing kept moving
  between the last two steps, so the car shook. `tick()` no longer adds time while `frozen()`.
- **Obstacles that fall need their own mesh.** Road posts are instances of one mesh for speed; a knocked post leaves the
  instances for a mesh of its own (`o.lift()`), and a new race puts it back.
- **Do not trust an emoji as an icon.** 🗺 is missing from some fonts, so the route map button showed next to nothing
  on the owner's computer while it worked everywhere we tested. Icons are drawn in code (`MAP_ICON`, an SVG). When
  something "does not work", ask first what is seen: here the button worked, only its icon was invisible.
- **Look at the result from the angle the player sees.** The modern three-doors' glass tailgate took several rounds:
  tinted opaque panes looked like black panels from behind. Render the car from the rear and compare with the real
  model's look before calling it done (`docs/screenshots/tailgate-glass-*.webp`).

- **Something that moves by the clock makes a test flaky.** The moose that cross the road go by `Date.now()`, so a
  test driving a lap would now and then meet one. `seed()` keeps them in the forest unless a test asks for them.
- **A test that picks its races by a seed for `Math.random()` changes with every new car**: `pickRivals()` draws a number per
  car, so the seeds were suddenly other races. Such a test shortens `CARS` to the cars it was written with.

- **A row of round obstacles has gaps.** The diagonal fence had a post every third piece and the bridge railings a
  post every sample, so a car slipped through at an angle, and the spectators stood behind a tape that was only
  drawn. A barrier is a box per piece (`hx`, `hz`, `rot`), overlapping the next; a test drives at every third spectator
  on every level from the road and at an angle, and fails if any car touches one (it found 15 of 36 runs reaching
  someone without the straw bales).

- **Speed and picture quality have a page of their own**, with what each quality costs and what to change at it:
  [performance.md](performance.md).
- **Measure speed with a car that drives and every effect on.** With a car standing still the game seemed to have become
  lighter since version 104. Driving at high quality through Dalsland, versions 129 to 142 cost about the same per picture
  and 143 far more: the water's reflection is only drawn while you race near water, and it drew the whole world a second
  time, 750 draw calls, most of them animals and garden things too small to see in it. Leaving those out (`mirrorCull()`)
  changed no point of the picture. So compare version by version, switch the effects off one by one, and count draw calls
  as well as triangles. (Software drawing, so only to compare.)
- **Small things cost as much as large ones.** A bucket 300 m away is a draw call, just like a house. `stepTiny()` leaves
  out what is only a few points large, `farSets()` does the same for what is on a car far away. Check with two pictures of
  the same moment, laid over each other: that is how we saw that birds against the sky must stay.
- **Automatic quality must find its way back up.** Low spent its time to spare on four times the pixels first, so it never
  got to medium. And a laptop with two graphics cards gives a browser on Linux the slow one, a browser without hardware
  acceleration none: the settings say which one draws (`gpuLine()`).

## Levels and landscape

- **Draw a route as corner points, not as a shape.** The levels were first a polar spline round the middle; however it
  was bent, it stayed a blob with notches. Corner points `[x, z, r]` with straights and arcs between them
  (`routePath()` in `js/data.js`) give real straights, sweepers and hairpins, and `room` says at once when two bends
  overlap. Plan first where every bridge, tunnel and corner lands along the lap, how long and how bent each bridge is,
  and how far it is from the start.
- **Look at the land from above before driving it.** `npm run maps` draws every level into `docs/maps/` with its
  heights, river, lakes, bridges, tunnels and spectators. A river across a corner, lakes on a slope, a hard cliff over a
  tunnel and too many lakes were obvious on the map and invisible from the car.
- **The landscape has to make sense.** A river flows only downhill and lies in a valley (`riverLine`, the valley factor
  in `terrainY()`), a tunnel goes through a ridge across the road (`ridgeY`), lakes lie on low land. The tests in
  `tests/tracks.spec.js` check these rules, so a new level cannot break them.
- **Check the foot of a waterfall in the game as well as on the map.** On Trollhättan's steep riverbank the usual
  offset left the plunge pool visibly above the river. A negative `falls.bank` puts the foot in the water; check
  both `waterAt()` and the height of the river bed there.
- **Check hairpins and steep stretches from the player's camera.** The owner saw on one screenshot what no test caught:
  the land rose up to a metre over the road there, because its height came from every twelfth road sample, 30 m apart.
  Near the road every sample now counts, and right beside it the road's own height (`trackDist()`); a test checks that
  the land stays under the road and its verges on every level.
- **One wind for everything.** Flags, clouds, rain, dust and the car all follow the level's `wind`; the car feels it
  through `windNow()`, sheltered in tunnels and cuttings. A test checks that every flag on every level points downwind.
  A wind that helps on one stretch and hinders on another is more fun than one that only slows you down.

## Offline and updates

- **Without a new `CACHE` nobody gets a change.** The service worker serves the whole release from its cache; raise
  `CACHE` and `GAME_VERSION` together on every change to the game.
- **The service worker's fallback must not swallow other pages.** It answered every unknown navigation with the game,
  so `relays.html` could never open for someone who had played. It now falls back to the game only for the game's own
  address; a test opens another page after installing.
- **The first install is no update, but the next one is.** Whether a service worker was in charge was read once, at the
  start, so whoever opened the game for the first time never heard of a release that came in during that visit.
- **An older release can meet newer files.** Globals that `render()` needs live in `main.js`, and new elements are
  looked up with `opt()`, so a page from before never crashes on a file from after.

## Loading without a stutter

- **What the owner wants**: a click shows at once that it was taken; whatever has to load shows something quickly (a
  picture, a bar), never a few seconds of nothing; a stutter is prevented, and where it cannot be, hidden (under the
  loading picture, before the race starts). What is not too large stays loaded; look at what really has to be thrown
  away and made again before keeping or dropping it.
- **Faster by building smarter, never by looking worse.** The owner wants the game to stay graphically beautiful: the
  gain comes from building at the right moment, preparing ahead, keeping what is used again and looking things up
  faster, not from less detail, lower quality or a shorter view. After a speed-up, check that the world is the same
  (a dump of every obstacle on every level, old against new).
- **A longer load is better than a stutter afterwards.** If work has to happen somewhere, do it under the loading
  picture, before the race shows, even when that makes the load a little longer: once the game moves, it must move
  smoothly.
- **Work ahead must not steal from the race.** Chores (`chore()`) never run in a race, while watching, in a film or
  while a track is half built; what is built ahead for the next race is built in the menu, one piece per quiet
  moment, and dropped when it no longer fits (another car, another count) or memory gets tight (`freeMemory()`).
- **Measure before making anything faster, and count rather than time.** Software WebGL draws a frame in some 120 ms,
  so its times say little about a phone, but counts hold everywhere: wrap `linkProgram`, `texImage2D` and
  `bufferData` on the context and count what a car or a track sends a second time (December 2026). In a profile,
  `getProgramInfoLog` is where the page waits for the driver to build a shader. For a click, time `pointerdown` to the
  second `requestAnimationFrame` after it.
- **Three.js throws a program away when nothing uses it, and builds the same one again.** Every other car in the menu
  made 7 programs again and every other track some 25, each identical to one that was there a moment before, while
  all levels together need some 45. `keepPrograms()` in `world.js` keeps each one.
- **A shared picture went with every world.** `disposeTree()` gave back each material's picture, also those a cache
  shares between worlds (the spectators' eight large ones, leaves, plates, lamp glows): some 25 were sent to the
  graphics card again at every track. Now they wait in `TEX_LATER` until a whole world stands, and only what nothing
  uses then goes (`dropUnused()`). Shared shapes cost little (some 6 MB a round), so they still go at once: holding
  the old world's shapes would double the memory a weak phone needs while the next track is built.
- **A car was built anew at every click**, some 125 parts, 0.2 s in software. Built cars are kept (`carsKept` in
  `main.js`) and the next and previous are built ahead in quiet moments; `repairCar()` makes a kept car as good as
  new. Work a click may need goes to the front of the queue (`chore(fn, true)`): behind the warming up of a track it
  never came in time.
- **Keep what is used again, but never without a limit.** What is kept goes by the device's memory
  (`navigator.deviceMemory`): spare worlds two from 8 GB, one from 4 GB; built cars four from 8 GB, two below or at
  low quality, none under 4 GB. Where the browser says how full the page's memory is (`performance.memory`, Chrome),
  `memTight()` past `MEM_FULL` stops keeping anything and `freeMemory()` lets go of the spares and kept cars. The
  shaders are small and capped (`KEEP_MAX`); the shared pictures wait only until the next world stands.
- **Look for one long piece, not the total.** A track is built in pieces of `LAY_MS`, but a piece lasts as long as the
  work between two `yield`s: placing the trees checked each tree against every place kept free and every wall of a
  town, some 0.35 s in one go. `cellsOf()` and `keepGrid()` in `world.js` look only in the cells round a point (the
  longest piece is now some 0.13 s), and a dump of every obstacle on every level, old against new, showed the same
  world. Moving animals and people differ from run to run anyway: leave them out of such a comparison.
- **Start built the opponents' cars**, some 0.3 s each, after the click. They are picked and built ahead in the menu
  (`buildRivalsAhead()` in `rivals.js`) and dropped when you change car or how many you race. A test that seeds
  `Math.random()` for its races drops them first (`dropRivalsAhead()`), or it would race other opponents.
- **Two top-level functions with the same name do not clash**: the later one silently takes the earlier one's place, and
  the game broke elsewhere (`rivalsAhead()` already counted who is ahead of you). `npm run check` now refuses a
  top-level name that is declared twice.
- **The page is done long before the graphics card is.** WebGL only hands its drawing over: warming up a new track
  under the photo took 0.4 s in the page but 1.2 s on the card, and the photo went away in between, so the track
  stood still for 1.3 to 2 s right after it showed. A trace showed no long JavaScript at all, only the page waiting
  for the card (`ReadPixels` while compositing, `finish` on the card's side). Now the photo stays until a fence of
  WebGL 2 says the card is done (`gpuMark()`, `gpuBusy()` in `main.js`), asked once a picture, so the page keeps
  answering; first the warm-up, then the first whole picture, each waited for on its own, because drawing into the
  page's canvas makes the next picture wait for everything the card still has to do. The loading screens at the start
  and before a race wait the same way (`gpuSettled()`). Loading lasts as long, the worst picture went from some 1.5 s
  to 0.3 s. A test that loops `layWorld()` in one go never sees the fence change: the card answers between tasks.
  Never wait between saying `mode = "menu"` and starting the loop: a test (or a player) that acts at once then finds
  a menu that does not run. At the start the loop runs under the loading screen while it waits for the card.
- **Work ahead must never cost the picture it is there for.** After picking a car or a track the picture stuttered for
  a moment: building the next car ahead (`carsAhead()`), the opponents ahead and the next track beside it (a spare)
  each did a whole piece at once, and a car is some 125 parts (60 to 230 ms in software, 20 to 80 on a desktop); a
  parked car in a track's homes was such a piece too. Now a car is a generator (`carSteps()` in `world.js`,
  `raceSteps()` in `carmesh.js`, `parkedSteps()` in `homes.js`; `makeCar()` and `raceCar()` run them through at
  once), with a `yield` before every part that takes time, and what is built ahead takes at most `SPARE_MS` of a
  picture, never more than a third of it, so a fast screen keeps its pace (`aheadMs()`), and nothing for `SETTLE_MS`
  after something new came into view (`settle()`). One piece of a track (a town, a parked car's lamp) took up to half
  a second; the worst is now under a tenth in software. Look for the worst single step, not the total: profile each
  `next()` of `worldSteps()` by itself and give it a name the profiler can show. The `yield`s in the car's kit were put
  in by a script that read the code (acorn), before each statement that makes a part, and only where the generator's
  own body is, never in a callback; a dump of every car's points before and after must be the same.
- **The same answer asked many times: keep it.** Grass in a town asked `pavedAt()` for the nearest road sample by
  going through half the road for every tuft; `roadDist()` had just found it (`roadDist.at()`). A lamp laid over a
  step in the body (`smoothSkin()` in `look.js`) asked every corner of its patch some 300 times, with strings as keys
  and new lists each time: numbers as keys and every corner kept once made a parked car some three times quicker,
  with exactly the same points.
- **Something a world shares must not be given back by the next one built beside it.** `placeHomes()` let go of the
  parked cars' shapes that the new level did not use, while the level on screen still showed them: they went to the
  card again and were built again on the way back. Now they wait in `GEO_LATER` until `dropUnused()` finds nothing
  that shows them.
- **A limit on waiting counts from when the wait began.** The photo of a track waited for the card at most
  `COVER_MAX + GPU_WAIT` from when the track was built: on a slow computer warming up alone took longer, and the
  photo went away before the card was done. Now `GPU_WAIT` counts from the fence, and no chore runs while a track is
  laid under its photo.
- **Giving up on keeping a race smooth must not be for good.** When fewer pixels did not help, `paceFps()` set
  `pace.off` and never looked again until the quality was changed: not the rest of that race, nor any race after it.
  A computer that was busy for a moment (an update, a browser tab, a video call) left the game without any help once it
  got busy again. Now it rests and tries again (`pace.rest`), longer each time. And an average of two seconds hides a
  stutter: sixty a second with a picture of 80 ms now and then looks fine on average and does not to the eye. Pictures
  far later than usual are counted (`pace.hitch`): less to draw, and no step to a sharper picture meanwhile.
- **A second link of the same shader comes from the browser's cache** (0.6 instead of 8 ms in software), and
  software WebGL has no `KHR_parallel_shader_compile`. Three.js r128 asks for a program's uniforms right after
  linking it, so it waits for each in turn; linking ahead side by side would need a second renderer (`docs/ideas.md`).

## Texts

- **A text key used twice silently loses the first.** `STR` is one object literal, so a second `tiltSteer` (a slider's
  label) replaced the switch's heading without any error; the screen said "Full lock at" over the switch. `npm run
  check` now fails on a key that is there twice (`tools/check.js`).

## Tests

- **A test must not depend on how many frames the machine draws.** The CI machine is slow and draws few frames; tests
  that waited for the game loop failed now and then (the gas pad, the flags). Play exact steps with `run(n)`, call what
  a frame would call (`pollInput()`) yourself, and set up what the frame depends on (put the camera beside the flag that
  is checked, since far flags are not waved).
- **Step frame logic without drawing every frame.** Software WebGL made bursts of frames slow enough that a fake
  racer's single position went stale during a spectator test. Use `installFrameStepper()` for camera, HUD and sound
  state, and refresh a simulated live racer's position before each step. For a pure audio mix, load only `audio.js`.
  When testing the order of the level picker, dispatch the full cycle of key events in one browser evaluation so
  Chromium does not draw each intermediate level. Keep real Playwright key and button actions for the wraparound.
- **Find flaky tests by running under load.** `npx playwright test --workers=6 --repeat-each=2` on a small machine
  makes timing problems show up locally instead of once in a while on CI. Look for "retry #1" in the CI logs too: a
  test that passes only on retry is a bug.
- **Check that a new test fails without the fix.** Run it once against the old code (for example with `git stash` on
  the fixed file); a test that passes either way proves nothing.
- **Never expect text that the game redraws on a clock.** The room's search note counts seconds and is redrawn every
  second; a test that expected "(7 s)" passed here and failed on slow CI, where it already said "(8 s)". Read such a
  text at once in `page.evaluate()` (`searchNote()`), not with a waiting `toHaveText()`.
- **A test that hangs on a time limit of the game fails on a slow CI machine.** In `fill`, the player who drives the
  room's opponents must not fall silent for `BOT_STALE` (1.5 s), or the next one takes them over. Locally the longest
  silence was some 0.4 s, but on CI the test once took 44 instead of 30 seconds and failed twice in a row, and passed
  when run again, with the same code on `main` and the branch. Before calling a change guilty, measure the same thing on
  both (the longest gap between timers in the page), and keep such a test well within its limit.
- **A clock of the test's own must begin with a known state.** The test above got its own clock and still failed on CI: before that
  clock ran the machine had already stood still for 1.5 s, so the other player rightly drove the opponents. Such a test now
  says itself who drives them when its clock starts. Make the failure happen on purpose first: a first imitation in the wrong
  order passed with the old test too, and so proved nothing.
- **Generous waits are a last resort.** Where real time is the point (a notice that hides after 4 s, a paused car over
  real frames), wait with a wide margin; everywhere else, step the game instead of waiting.
  Check fleeting state, such as a countdown just starting, in the same browser evaluation that triggers it.
- **Watch how long CI takes, not only whether it is green.** When the levels grew, the test job passed its 20-minute
  limit and was cancelled with no failing test to point at. Profiling showed most of a level's build went into the
  distance to the road for every point of the land (now looked up in a grid, `trackDist()`), and every test loaded the
  game twice (`seed()` now sets the storage on a light page first). That was not enough: on CI even a simple test
  took 30 to 50 s, against 3 to 5 s here, because the game draws every frame in software at high quality (shadows,
  grass) while the test runs. The tests now start at low quality unless they ask for another (`seed()`). The suite went
  from 8.6 to 3.5 minutes here. Compare a test's time on CI with its time locally: a large gap points at drawing.
  When the growing suite hit the 30-minute limit again, we split it across two GitHub runners (`tests.yml`), each
  with its own failure report. Both shards still run even if one fails. With more levels the slower of the two took
  some 18 minutes, so it became four (`strategy.job-total` gives the count, so changing the matrix is enough).
  Those four were not equal: `--shard` cuts the list into stretches of files, and over eight runs the second had 60%
  more work than the first. `tools/test-shard.js` deals the tests out one by one instead, over six runners. The runners
  themselves still differ: up to twice as fast as each other on the same tests, and no way of sharing evens that out.
  Running only the tests a change to the game needs is not safe here: the scripts share one scope and build one world.
  So `tools/test-plan.js` leaves tests out only for what stands apart (documents, the test pages, the Android app).
- **Deal the tests out by how long they take, over many small shares.** One by one the shares still differed by a fifth, so
  `test-shard.js` now goes by `tools/test-times.json`. What is left is GitHub's own: one runner is up to twice as fast as the
  next. That cannot be dealt away, but smaller shares make it matter less: twelve instead of six should take some 13 minutes
  instead of 25, for 6% more computer time (December 2026, worked out from eleven runs).
- **A stand-in that goes stale fails on a slow machine only.** The game forgets a racer after `RACE_STALE` (5 s), and a
  notice goes after a few seconds: two room tests took longer than that on GitHub and failed there alone. A stand-in player
  is now always just heard from. Put a pause of six seconds in such a test to see here what happens there.
- **Look at what failed once and passed the second time.** Over nineteen runs a few tests kept failing now and then, all for
  one reason: a slow runner. Four times a time limit of two minutes, for tests that take one on a usual runner. There is one
  limit now for all, five minutes (`playwright.config.js`): do not give a test a tighter one of its own.
- **Tests that hang on fixed numbers break when a level changes.** Tests that placed the car at a sample number,
  expected an exact distance or drove a fixed number of seconds all needed fixing when the laps got longer. Write them
  against what the level says (its fractions, its length, `W`) and with honest margins.
- **`trackDist()` also sets `nb` and `ni`.** It returns the distance to the road and leaves the land's base height
  and the nearest sample in two shared variables, which `terrainY()` and much of the decor read straight after. A
  helper that calls it (the frozen lake's `lakeK()`) must only ever do so for the same point its caller asked about,
  or the caller reads another point's height.
- **A jump needs the flight, not only the hump.** Raising the road into a crest only made the car go light for a
  hand's height: the springs' pull (`CAR_FALL`) and the cap (`CAR_AIR`) keep a car on the road. A level with `jumps`
  uses plain gravity and a higher cap, and the car must also stop driving, gripping and steering while it flies, or
  it turns in mid-air as if on the road. Mark the flight until it touches down again (`st.air`), not by its height in
  this step, or the landing's thump is missed.
- **How the game looks must never change where things stand.** Every player builds the same world from `rnd()`, so what
  depends on the picture quality or is only for the eye (textures, twigs, grass, the stones in a wall) takes its random
  from `ownRnd()`. A test builds a level at low and at high quality and compares every obstacle.
- **r128 has no colour management we can switch on halfway.** Turning on `outputEncoding` would have changed every sky,
  sprite and sign at once. Patching the standard material's shader (linear light, film curve, back to the screen) left
  those alone; the levels' light numbers stayed too, scaled once by `LIGHT`.
- **An open shell shows its inside.** The dark hill over a tunnel looked like a lighting fault, but it was the unlit
  underside of the mountain's back, seen over a portal with a flat top. Look at what you see before tuning its light.
- **Count the things to draw, not only the triangles.** A cottage of small boxes (window frames, panes, posts) was over
  a hundred draw calls; `fuse()` makes it one per material.
- **Low quality must stay cheap without a graphics card.** The tests and old phones draw in software or nearly so. The
  first textured version took 504 ms a frame there against 90 before, and the suite crawled. What helped most: plain
  mipmaps without anisotropy, one texture read instead of three (`LK_FLAT`), and drawing the land and the sky last, so
  that hardly a pixel is worked out twice (`renderOrder`). Measure a frame at low quality after changing a shader.
- **Photographs without losing the seasons.** A photo's own colour would give every season the same grass. The photo
  textures keep only relief, light and dark, and warm and cool (one channel each), so the level's colour stays in charge
  and it costs no extra texture read. Take the large light and dark areas out first, and soften lone dark spots, or the
  eye finds the tile again and again (footprints in the snow were the worst).
- **Generate the scenery tiles before their first draw.** Procedural tiles keep the same packed colour and relief
  inputs, work offline without separate downloads, and only need one tree-atlas bake. Use a seed of their own and
  keep mountain detail outside the drivable terrain.
- **A seamless tile can still repeat visibly.** Broad clouds baked into gravel and grass showed up in rows,
  especially on a phone once the fine detail was filtered out. Check a straight from the chase camera on Gotland
  and the causeway in Dalsland. Keep broad colour changes in the landscape, not in each tile.
- **Measure the moment the game gets cheaper.** Removing a shadow light when the frame rate dropped made three.js
  build 36 new shader programs in a race, with a pause of 7.7 seconds on an Intel Xe. Keep the light count stable,
  skip updating the distant shadow map and switch its lookup with a uniform. Test both directions of the switch.
- **Similar FPS can hide a worse drive.** On Dalsland the slowest frames got longer even though the average stayed
  near 30 FPS. Compare moving races on the same machine in both orders, pool the actual frame intervals and check
  whether the game bought speed with fewer pixels or less scenery. Keep the [raw measurements](ideas.md#repeating-the-comparison)
  with the comparison; neither an emulated touch screen nor a software renderer tells us how a real phone performs.
- **Nothing may wait for a download.** Textures and models replace a simple version that is already there. A test blocks
  them all and still races, and another compares every obstacle with and without them.
- **A crowd needs no skeleton.** One weight per point (how much it moves with an arm) and a pose per instance lift the
  arms in the shader, and in the shadow's shader too, or people wave while their shadows stand still.
- **A far tree seen from the side.** Flat whorls of branches look right from above, but float like plates against the
  sky: far trees need branches that hang steeply, and a trunk up to the top.
- **Measure where the time goes before making anything faster.** At low quality a frame took twice as long as before the
  new graphics, and CI ran out of time. Three guesses at the shader won nothing. What did: skipping a headlight that is
  off (both cost every pixel, by day too), and plain boxes for the thousands of fence rails and posts (a rounded one has
  a lot more triangles). Compare with `main` in a worktree on another port, one change at a time.
- **Every shader program is paid for at the start.** About 0.1 s each in software: 29 instead of 8 made the start 3 s
  slower. Prefer a uniform to a define where the difference is small.
- **A heavy test starves its neighbours.** Tests at high quality use a small viewport; what they check is not in the
  picture's size, and menu tests beside them ran into their time limit.
- **A start in steps needs a mode of its own.** The game now starts over several frames (`mode` `"load"`). Tests that
  looked for a global or a filled `S` went on too early: wait for `mode === "menu"` (`inMenu()`), and for the track you
  picked with `trackBuilt()`. A race started from the menu comes after its loading card, so wait for `mode === "race"`.
- **A quiet moment may never come.** On a slow device the browser is never idle, so work for the background needs a time
  limit (`requestIdleCallback` with `timeout`), and Start may not wait for all of it.
  Then it gets round to about one chore a second: asking for the tracks' pictures one by one took a minute, a little
  longer with each new track, until a test failed on it. Small things go several to a chore, what a player sees first in front.
- **Fewer pixels only help when pixels are the problem.** When the frame rate does not improve, `paceFps()` gives the
  sharp picture back and lowers the quality instead. A steady 30 is a screen or a battery saver, not a slow game.
- **A car is recognised by its lamps, openings and windows, not by its bulk.** The modern cars looked like toys while
  their lamps and grilles were boxes stuck on. Laid onto the body as outlines that follow its curves, and with the
  windows cut out of one side panel, the same bodies were recognisable at once. Work from photos: note where a part
  starts and ends along the body, then give those points.
- **A test over every level grows with every new level.** Two of them fitted their time limit by a hair until two levels
  came in together. Share such a test out over parts of the list (`i % 4 === part`), so that each part keeps room to grow.
- **A test may never count on the machine's speed.** The same shard took 10 minutes one time and 39 the next, and tests
  failed on it that had nothing wrong. So: note a state at the moment it happens instead of looking for it afterwards,
  step frames without drawing (`installFrameStepper`), let tests draw at half sharpness (`seed()`), and record a trace
  only on a retry. After every `goto()` or `reload()` of the game comes `await inMenu(page)`. To find what is shaky, run
  the suite with more workers than the machine has cores.
- **Look at a car from the side on a slope.** Only the body followed the slope (your own car's), and the others' not at
  all, so uphill the front wheels sank into the road and a low nose seemed to dig in. From behind nobody saw it.
- **Your own car is built before the first level**, so `makeCar()` may not read `T`: with one car saved as the choice
  the game stopped on its loading screen. A test that looked like a slow machine was right; repeat it before blaming one.
- **three.js r128 draws an `InstancedMesh` whole** (`frustumCulled = false`), also what is behind the camera, and once
  more for the shadows: `js/sight.js` picks what is in the picture. On the
  longest level that was 3 million triangles a picture, five times what was in sight. Count draw calls and triangles per kind before
  guessing what is slow (wrap `gl.drawElements…` and `renderer.renderBufferDirect`): without a graphics card the time
  per picture says little about a phone.
- **Parts for the builder, one mesh for the graphics card.** A car of 125 parts is pleasant to build, dent and test, but five
  opponents were 60% of all draw calls. Keep the parts, out of the camera's sight, and draw a copy that shares one set of
  points, with colour and roughness in the points: 1,100 draw calls became some 450, and near by the picture is the same.
  A second list of triangles over those same points is a cheaper car for far away that has the same dents. Compare old and
  new side by side, dented too: the copy once moved along with a dent as if it were a part itself.
- **A phone with a 120 Hz screen draws twice as often as needed**, gets warm, and slows itself down after some minutes.
- **Work out the end speed of a drag.** Off the road the drag looked mild in the code, but full gas on grass came to 8 km/h.
- **`creaseNormals()` takes degrees.** And a rock face needs sharp edges at its ledges: with smooth normals the photo of
  rock is laid on from above where the face is steep, and is drawn out into stripes.
- **A patch on a patch needs its edge lifted too.** The grilles looked torn: `patchGeo()` lowers a patch's edge to 60% of
  its lift, so its rim came level with the patch under it. For parts that lie on another part give `rim` 0.9 and lift
  each layer some 5 mm more.
- **What stands out of a car goes in `shell`.** A bumper as a loose part would float in front of a dented nose; in
  `shell` it bends with the body and gets the same mud, and the lamps and slots are laid onto it.
- **A page without animation frames never sees `waitForFunction()` again.** Playwright polls on `requestAnimationFrame`,
  which `tools/promo-video.js` switches off, so once the game started in steps (the loading screen) the video could not
  be made any more, and nobody noticed. Pass `{ polling: 100 }` there, and film one scene after changing the start.
- **Look at the finished file, not at what the script says it made.** The promo video said 2560×1440 and came out at 1280×720: a newer
  Chromium gives `Page.captureScreenshot` at the layout's size unless the same connection sets the size of the screen. The script now stops
  when a frame has another size than it should.
- **A long job freezes the page, whatever lies over it.** A photo over a level that is being built hides the stutter but
  not the dead buttons. As a generator (`worldSteps()`) the same code runs in pieces of some milliseconds; keep `rnd()`'s
  seed between the pieces, and let every event that reads the world finish it first (`needWorld()`).
- **Read a choice once, before the first `await`.** `netJoin()` asked for TURN keys with one connection choice and opened
  the room with whatever was chosen by then, so *Direct* could still go through TURN. Take the choices at the press of
  the button and pass them on. The same in a test page: `connection.html` must judge by the player's own choice.
- **A test page must not read the game through the game's own cache.** `connection.html` is not in `CORE`, so it is always
  new, but its `fetch("js/net.js")` was answered by the service worker of whatever release the browser still kept: a new
  page tested with old settings and said there was no TURN server. `cache: "no-store"` does not pass a service worker. Both
  test pages ask for `js/%6Eet.js`, which no release's cache knows, and `connection.html` says when the game is old.
- **A flat pool of light sinks into a sloping road.** The town's street lamps lie on level ground, so their light is one
  flat plane; on Falun's spiral half of each plane lay in the road, with a hard edge across it. The mine's pools follow
  the ground point by point. Give `heightAt()` the road sample beside the lamp as its hint: without one it takes the
  height of a far piece of road, and a search along the whole road for every point is slow.
- **The land takes its height from the road, also from a high bridge.** `groundY()` carries the road's height outwards, so a
  road 25 m over the sea would lift both shores to a plateau. Under Öland's bridge the land reads `landY` instead: a straight
  line from the road's height on one shore to that on the other.
- **A quick way out of a distance must not be nearer than its readers look.** `railD()` first gave only a rough distance past
  90 m, while the railway shapes the land up to 170 m: the iron mountain got a straight cut through its terraces. The map
  (`npm run maps`) showed it at once, a drive past it did not.
- **What moves beside a race goes by the race clock.** By the time of day (as the ferry and the moose) the ore train would mostly
  be gone when you come by. Everyone in a room starts together, so the race clock is the same for all who race.
- **A coast you cannot see is not a coast.** Roslagen's road ran beside the sea and hardly showed it: the forest and the hills
  stood in between. Count from how many places on the road the water is really in sight (the test "the sea shows from the
  road") instead of trusting the map; `seaview: "wide"` opens the view. Do not clear it bare: leave trees in groups
  and low hills, and put something in the open land (granite, junipers).
- **A small tile shows as a pattern far away.** The rock's 6 m tile made squares on Stekenjokk's peaks. `LK_GROUND` in `look.js`
  mixes in two much bigger, turned tiles from 60 m on.
- **A lamp laid over a step in the body needs a smoothed skin.** The tail lights beside a rear window ran from the body onto
  the narrower glasshouse; following that step point by point gave ragged edges and glittering facets. `smoothSkin()` in
  `look.js` bridges and evens out the step first and gives the normals from that curve, so thin triangles do not show.
- **Read what a race left on the car before anything rebuilds it.** Winning the spotlights builds the car again, whole and
  clean, so `finish()` works out the penalty points for damage first. The test for it finishes a first race, which wins them.
- **Change a copy of the car, never `CARS`.** Bought parts make a copy (`tunedCar()`), so the opponents, the film, the others in a room
  and the next race on another track all start from the car as it comes. Everything about your own car reads `C`, not `CARS[carI]`.
- **Opponents need no steering wheel.** Seven more cars with the whole physics of `stepCar()` would each need an autopilot that
  can crash, get stuck and cost time per step. A point that slides along the road (`s`, `d`) cannot leave it, overtakes by picking another
  `d`, and still bumps with real masses. Judge it by driving every level with an autopilot and looking at times, standstills and overlaps.
- **Follow by braking distance, not by a share of the gap.** Opponents drove at `gap × 0.9` behind something slow, which asks for
  more braking the faster they come, so they ran into a parked car. `sqrt(2 · braking · gap)` always stops in time.
- **A body of overlapping balls looks like a balloon animal.** Up close every ball's edge showed as a crease. One skin through a few rings
  (`trunk()` in `js/animals.js`) costs no more triangles and looks like a back. Judge an animal from the side, a few metres away.
- **Animals hide under the trees.** Placed clear of trunks only, half of them stood inside a spruce's lowest branches. Keep some 2.5 m from
  every trunk, for where they are put and for where they walk to.
- **Count the finish where something moves, not where it drives.** An opponent pushed over the line by a bump was never counted, as only
  its driving looked for the crossing. `rivalCross()` now runs after every move, and a push back over the line gives no lap for free.
- **Dark by height above the road, not above the sea.** The land's colour got darker with its height, which was only right for hills beside a
  road near sea level. Gränna's road runs over 80 m up, and its grass turned black. Levels with a high road now go by the height above the
  road, as those with mountains did. Look at a new level at `high` quality with all textures loaded: a black colour looks like a texture still missing.
- **Read notes from the road, do not write them by hand.** The co-driver's notes come from the curvature and the level's own lists, so a new or
  changed level has them at once, and a test checks on every level that each bend really goes to the side it is called.
- **What fits in a link needs no server.** A race of seven minutes was 23 kB as the ghost keeps it. One place a second, written as how far it lies from where the car was
  heading, through a small coder that learns, is some 1,500 letters: short enough for a message, behind the `#` where no server sees it. Measure before
  you build a service.
- **Only stepping down is half the work.** *Keep it smooth* took pixels away and never gave more than the quality began with, and the automatic quality only ever went down. A phone that
  once was too slow (an older version, a warm day) then drew a third of its pixels for good, at 90 pictures a second. What adapts must also try the way up, and remember where it ended.
- **Speech is a guest.** `speechSynthesis` is missing in Android's WebView (the app lends the game Android's own), may have no voice for the language, talks only after a tap in some
  browsers and now and then never says it is done. So the arrow alone must be enough, a sentence that hangs is dropped, and nothing
  waits in a queue: what to say is worked out once the voice is free, so what is behind you by then is not said any more.
- **A voice of your own beats borrowing one.** The device's speech was silent exactly where players were: Firefox on Linux without Speech Dispatcher, the Linux app in a
  snap or Flatpak, Android phones without a Dutch or Swedish voice. The lines are few and known in advance, so they are recorded once with Piper (`npm run voice`), in every free voice a language has, so the player can pick one,
  and played through Web Audio; a hash of each text names its recording, so a changed text falls back to the device instead of saying old words.
- **A film need not be made while you watch it.** The intro built a level between its shots under a photo, and a slow device still waited or jumped. Recorded once
  (`npm run film`), it plays as a video, while the captions, the narrator and the music stay live, so they follow the language and the settings; the live film is
  what plays when the video cannot.
- **A comment at the end of a line swallows what is joined to that line later.** The birds glided with stiff wings because the
  statement that moved them had ended up behind a `//`. Nothing failed, so test that what should move does move
  (`tests/animals.spec.js`, *what lives keeps moving*).
- **A divisor that is nearly always above zero.** Boats got a speed in metres a second by dividing by the radius of their round,
  and the three that lie at anchor in Gränna have a radius of 0: their place became `NaN` and they were gone, with no error.
- **`life.animals[0]` is not "the moose".** Tests took the first animal of a level, which became a cow in a field once there were
  more animals. Pick what a test is about by what it is (`o.m`, `g.name`), not by its place in a list.
- **An instanced mesh's `count` is what is in the picture, not how many there are.** `sight.js` refills it with only what the camera sees, so
  the Bohuslän test counted 1 or 26 of the villages' houses, just as the camera stood, after passing by luck for days. Read
  `userData.all` for the whole number.
- **A strip in another colour is still a verge.** The bridges carried the gravel verge on in brown or grey, and it kept looking like gravel.
  Stop the strip at the bridge and lay what belongs there, on the road's slope (level pieces make steps on a steep bridge).
- **Beside the road means beside every bend of it.** A yard laid out as a rectangle beside one point of the road got a fence, a snowbank and
  a crowd through it where the road bent. Ask how far each corner is from the road (`roadDist()`), and let what runs along the road ask the yard.
- **One material for instances with and without a colour each crashes three.js r128** (`isInterleavedBufferAttribute` of null, only from the
  camera's place where both were drawn). It keeps the shader of the first one. Give every instanced mesh that shares a material colours
  (`setColorAt()`), and single meshes a material of their own.
- **What stands beside the road needs one list of closed stretches.** Every new thing along the road (a tunnel's cutting, walls of snow, a
  stream) had to be named in each place that puts down fences, homes, crowds, trees and animals. They now ask `shut` in `buildWorld()`; add to that.
- **A low sun hangs in front of the fells.** The sun was drawn 600 m away, so at 11° it shone through a mountain behind it. For a sun low
  enough to touch the land, draw it just within the camera's reach (900 m).
- **Nothing on the road may make a racer wait.** The canal's lifting bridges first opened by the race clock: the same for everyone, but who came
  just too late lost half a minute to who was just through. Now they stay down in a race. What moves by the clock may cost a little speed, never a stop.
- **A new character changes every race, also the rare one.** With bold drivers one in some 80 stayed behind a parked car, and a braking mistake
  that had always been there showed up: an opponent already going past on one side still crossed over to the other, right in front of it.
  Five fixed seeds caught one; some 250 random ones, next to the same run on the version before, showed what was new and what was old.
- **Several screens, one driver.** Opponents in a room are random, so they cannot be worked out on every screen alike. One player drives them and sends
  metres along the road, not a place in the world: between two messages the others let them roll on along the road, and never through a bend's inside.
  Who drives must be able to disappear (menu, hidden tab, lost line), so everyone can take over, by an order they all know.
- **Work out a blow where it was seen.** Your car stands some metres off on another player's screen. So who hits an opponent works out the push and the dent and
  sends them; the player who drives it only adds them.
- **A flat side cut into long, thin triangles shows it as soon as it bends.** Halving the longest edges keeps the thin ones thin, and over
  *Igelkott*'s swelling wings they caught the light as scratches. Cut a side that must bend along a grid (`gridGeo()`), and give slivers
  their neighbour's direction. And look for a stray black band in the picture: `profileZ()` gives ±1e9 for a height outside the profile.
- **What moves by the clock and changes the ground must not change what is built.** The icebreaker's channel is water behind the ship and ice
  before it. A level is built at any moment, so while it is built the whole channel counts as water; else each player's huts and seals
  would stand somewhere else, and their obstacles' numbers would differ.
- **The first number from `ownRnd(seed)` is near 0 for every small seed**, so the first pick from a list was the same car on nearly every level. Throw a few away before you pick.
- **Nothing in the middle of the picture while driving.** The co-driver's card hung under the clock, just where the road ahead is. What you glance at goes to an edge.
- **Fog belongs to the place, not to the clock.** In a race everyone must see equally far at the same bend, and a test or a replay must find the same
  fog. So it is a number per road sample, followed by the picture only. The level's own `fog` stays the clearest value, because trees, sea and light are built
  by it. Everything drawn with `fog: false` (sun, clouds, sky) has to fade along by itself, or it hangs in front of the grey.
- **A film that stands still is seldom slow drawing.** The intro froze for seconds at every new level, although `introLoads()` was there to build it in
  pieces: `needWorld()` in the next step or picture did the rest in one go. Measure how long each `tick()` takes, not how fast one picture is drawn.
  And a camera that takes its place from the nearest road sample jumps 2 to 3 metres at a time; go between two samples, and plan its way at the fixed step.
- **A browser is more than its window.** In Electron the game had no picture at all without a graphics driver (Chromium no longer draws 3D in software by itself), no voice for the co-driver
  (`enable-speech-dispatcher`), and it fetched spelling dictionaries from Google at the start. Start the packaged app itself on a bare machine and look at what it asks the network, not only at the page in it.
- **A picture of the thing beats a simpler thing.** Leaves cut out of cards were 60% of the drawing time, for behind every leaf lies
  another that was coloured for nothing, and the simple trees further away looked bare as well. Pictures of the full tree, taken in the
  game in the level's own light, are cheaper and look better. The near tree has to be the very tree of its picture (same turn, same colour), or
  you see it change.
- **When it is too slow, take away what nobody misses first.** Fewer pixels help every device at once, but a blurred picture is what players
  notice most; trees in full at 40 metres they do not.
- **A test never waits for the game's own frame.** On CI a frame drawn in software can take longer than any short wait, so a
  test that sets something and waits 200 ms for `tick()` to act on it fails now and then (the music test did). Call the step
  itself (`musicStep(mode)`, `render()`, `run(n)`) and check right after; wait only for what runs on its own clock.
- **A home's shapes are turned half round on the road's other side.** `put()` in `homes.js` mirrors `p` (towards the road) by
  `r` but not `a` (along it), and turns the shape itself by 180°, so a shape tipped along the road (`rotateX`) tipped the
  wrong way there: the playhouse had a V for a roof and the swing's legs crossed. Tip such a shape by `back` times its angle.
- **A loading picture is a still: it must make sense without the moment before it.** Arjeplog's, from beside the road over a
  jump with the kicker out of sight, showed a car floating in the air; a shot along the road reads at once.
- **Check a graphics change up close, on every kind of thing it touches.** A new look for all materials was judged from the road and on
  small loading pictures. Up close the snow on the spruces was checked cloth, the wooden town houses had fur (a pattern of sawn
  wood lay over a front whose boards and windows are painted on already) and brick was lumpy rock. Crop the sharp pictures of
  `icons/scenes/big/` beside the old ones, a tree, a house, a car and the road at least, before calling them right.
- **A pattern goes on a plain colour, not over a painted picture.** `facade()` draws its own boards, bricks and windows; a `tex` in
  `mat()` over it covers the windows too. And a tile needs the thing itself: brick is courses with joints, not small rock.
- **Snow lies along a branch.** Colouring whole twigs white gave hard stripes, loose dots gave a leopard. One uneven layer along the
  branch and its twigs, thinner towards the tip, with needles sticking out through it, reads as snow (`FOLIAGE.spruce`).
- **A small tile shows every stain it has.** Soft light and dark patches made grass livelier, but on a tile of 1.8 m on a wall they came back
  every 1.8 m, as rows of blots. Broad variation belongs in the world (`uNoise`), not in the tile.
- **`thinWorld()` draws instances where their matrix says.** An `InstancedMesh` of 24 or more loses its own position and rotation, so put
  the place in the world in each matrix.
- **A new sound channel stands at full volume.** `setTargetAtTime()` only starts to bring it down, so the first tenth of a second blared, just
  while the voices were being made. Give every new gain its value at once, and let the first sound swell from silence.
- **Whoever places a car by hand tilts it too.** The photos of both neighbours' cars stood level on Höga Kusten's sloping road, as if the road
  dropped away under them. `tiltCar()` puts a car along the slope, as in a race; a picture tool needs it as much as the game.
- **What is drawn once for a new level must not fall in a picture nobody draws.** `stepTreePics()` bakes the distant trees on a level's first
  picture. A tool that skips drawing to run a film ahead threw that picture away, and the distance was bare. Call it first.
- **A search near the last place misses a short cut.** `nearest()` looks 40 samples each way, so a car that crossed the grass to another
  stretch of road stood on the land under it, 0.35 m too low. `roadUnder()` looks along the whole road for a car off its own stretch.
- **Decide which way a strip faces from its whole path.** `sweepGeo()` went by its first piece, and four chrome bumpers that begin with a
  curl were drawn inside out for days. Compare a car's old and new pictures from the front after changing a shared shape.
- **Stack pull requests that wait for each other.** Three waiting at once each took the next version number and clashed. Fix the order,
  merge each into the next and give each its own number at once: then they go in one after the other without new test runs.

## A second world needs every global that a world sets

Building the next level while another is in use was cheap to add, because the world is already built in pieces
(`worldSteps()`), but a level is not one object: it is some forty globals in `world.js` and the files after it, a few
objects whose contents are changed, and the scene's shared fog, light and sky. One that is not swapped mixes the two
worlds without an error: the tree pictures of the one in use were disposed by the other's `plantTrees()`, the trees'
reach was read from the scene's fog, and `sampleArrays()` kept the old arrays when the length was the same. What found
them was a test that builds a level beside another and compares it, number by number, with the same level built at
once, and checks that the one in use did not change meanwhile (`tests/preload.spec.js`). Leave out what moves by the
clock (freeze `Date.now`) and what is drawn with `Math.random()` (birds, clouds): they differ every time anyway.

The same went wrong once more, the other way round: a level built at once (not beside the other) put the one in use aside
as a spare, but left `TREE_PICS` pointing at its pictures, so `plantTrees()` emptied them, and back on that track the
forest beyond 50 metres was gone. Whatever a build clears must first be let go of in `worldAside()`. The numbers of the
world were all right; only a look at the pixels showed it, so that is what the test does.

## Filming a race that was not planned

The replay (`js/replay.js`) uses the intro's cameras, and they needed little: the ways written down for the ghost (six
places a second, a smooth line through them) look as good as the real drive. What did go wrong was the camera: the intro's
shots were chosen by hand, a race's are not. The first try had an estate car drive straight through the lens, and a
trunk in front of your car. So each camera is tried on paper first (its way is planned before the shot anyway) and
skipped when something stands between, which costs some 15 ms a shot.
