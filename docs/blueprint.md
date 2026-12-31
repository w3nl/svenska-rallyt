# Svenska Rallyt: blueprint and pull-request agreements

## What Svenska Rallyt stands for

Svenska Rallyt is an original rally game in the browser, set in Sweden in summer and in winter. You drive classic Swedish-style rally cars round a winding road, alone against the clock or together with friends, peer to peer.

The foundations:

- **Driving is the fun.** The car slides, drifts and bites back in a way you can learn: real top speeds and 0-100 times, grip that differs on tarmac, gravel, grass, snow and ice.
- **Fair and clear.** The same inputs always drive the same way (a fixed time step), on every device. Lap times are true, also when a tab was in the background.
- **Play anywhere.** Keyboard, controller and touch, on a computer, a phone held sideways and a tablet; installable as an app and playable offline (racing together needs the internet).
- **One clear focus per screen.** The menu is for the track, the car and Start; details such as upgrades, looks and statistics have a screen or tab of their own.
- **Together without a server.** Rooms with a code; the cars go straight from browser to browser over WebRTC, or, on a network that does not allow that, encrypted through a TURN server (`docs/turn.md`). A race that has started is not joined halfway: newcomers watch it and race the next one.
- **Our own work.** The cars are our own designs in the spirit of classic Swedish cars, recognisable by the real models' characteristic features, as closely as we can, but with names of their own and no real brand names, badges or logos. Textures and models for the land, trees, animals and people may come from others when their licence is free (CC0 where possible); we keep the licence and source with them.
- **Beautiful, and still quick.** Smooth shapes, procedural ground and foliage, water and lacquer in real light. Scenery tiles are smaller on touch-first devices, and 3D spectator and animal models still come in while you play. Picture quality never changes the race itself.
- **We take no side.** Göteborg and Trollhättan get as much of everything: cars, opponents, places in the story, pictures, films and posts, and as often the car nearest the camera. Only the player chooses a town. A new player starts in the oldest car of either town, by chance.
- **Three languages:** Dutch (nl-NL), English (en-GB) and Swedish (sv-SE).

## Technical basics

- Plain HTML, CSS and JavaScript, no build and no runtime dependencies except three.js (in `vendor/`, MIT) and Trystero (in `vendor/`, MIT, loaded only when joining a room).
- Your own car is worked out 60 times a second (`step()`); drawing (`render()`) happens in between and only reads your car's state. Tests play exact steps of your own car with `run(n)`. The other players' cars are the exception: `render()` eases them towards their last position (`stepGhosts()`), and your car bumps off those drawn positions, so in a shared race a step-only test does not move them.
- Every text the player sees goes through `t()` in `js/i18n.js`, in all three languages. The repository's own notes (this file, the README, `AGENTS.md`, `docs/`) are in English (en-GB).
- The website works offline through `sw.js` (network first, the cache when offline). `CACHE` in `sw.js` and `GAME_VERSION` in `js/settings.js` go up together on every change to the game; `npm run check` checks it.

## What belongs in a pull request

A PR describes what changes, why, how it was checked and what known limits there are. Keep changes focused and commit no secrets, local builds or unrelated files. Use this layout:

```text
## What changes?
## Checks
## Screenshots
```

All changes go through a branch and a PR; do not push straight to `main`. The owner reviews and merges.

### Tests and checking by hand

- `npm run check` (scripts, licence lines, versions, the offline list, the race-start model) and `npm test` (Playwright) pass. A new mechanic, screen or rule gets a test in `tests/`.
- Read the [Race benchmark summary](ideas.md#repeating-the-comparison) for changes in offline size and frame times. Check a slowdown on real hardware before drawing conclusions from a software renderer.
- Play what you changed in the browser (`npm start`, or the Cloudflare preview that the pull request links to, `docs/cloudflare-pages.md`): a computer size and a phone held sideways (915×412), in Dutch, English and Swedish when texts change, with no errors in the console.
- Racing together: try two browser windows in one room (also: join while a race is on, press Start in both at once).

### Screenshots

- For a visible change, add a screenshot of the result to `docs/screenshots/` and link it in the PR. Show the real game with enough context; for timing or animation, add a short explanation.

### Review comments (Tessl and other AI reviews too)

- Treat every review comment as a hypothesis, not an order to accept or reject blindly. Trace the claim to the current code and reproduce it where practical.
- Fix valid, in-scope findings with the smallest reliable change and a check that shows the problem (for shared-race logic: extend `tools/race-order-sim.js`).
- If a finding is wrong, or asks for something the design cannot give (for example: protection against a hostile player in a serverless room), reply with the concrete reasoning or evidence instead of making speculative changes.

This follows the blueprints of Timmy and TripScouts, adapted to a 3D racing game.
