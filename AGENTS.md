# AGENTS.md: working on Svenska Rallyt

Notes for AI agents and new helpers. The README says what the game is; this file says what you cannot see straight from the code. Repository notes are in English (en-GB); the game itself is in Dutch (nl-NL), English (en-GB) and Swedish (sv-SE).

## What this is

- **Plain HTML, CSS and JavaScript**, no build, no framework. three.js r128 comes from cdnjs (`index.html`), Trystero 0.21.6 from jsDelivr (`js/net.js`, loaded with `import()` only when joining a room). Everything is drawn in code; there are no images.
- **Three languages.** Every text the player sees is a key in `STR` (`js/i18n.js`) with `nl`, `en` and `sv`, read with `t(key, vars)`; car descriptions are `{ nl, en, sv }` objects read with `tx()`; decimals go through `num()` (a comma in Dutch and Swedish). In the HTML, `data-i18n`, `data-i18n-ph` and `data-i18n-aria` name the key, and `applyLang()` fills them. The language comes from `?lang=`, then `localStorage['rallyt-lang']`, then the browser, else English. Add a new text in all three languages; never name a local variable `t`, which would hide `t()`.
- The scripts are classic scripts in **one shared scope**, loaded in this order: `i18n`, `data`, `world`, `input`, `net`, `main`. Every top-level name must be unique; code that runs while loading may only use earlier files (functions called later may use anything).
- Every script starts with the GNU LibreJS line `// @license magnet:…GPL-3.0` and ends with `// @license-end`; `tools/check.js` checks it.
- **Original work:** the cars are in the spirit of classic Swedish cars but are not copies of real models, and carry no real brand names or logos. Keep it that way.

## Map

| Path | What |
|---|---|
| `index.html` | HUD (`#hud`: lap, position `#posBox`, time, best lap, speed and gear, countdown `#big`), `#tools` (back on the road, pause), touch pads (`.pad`, buttons with `data-k`), the menu (`#menu`) with three panels: `#choose` (season `#themes`, car picker, stats, Start, *Samen racen* `#mp`), `#pauseCard` and `#result` |
| `css/game.css` | All styles. `[hidden] { display: none !important; }` must stay. `body.inmenu` hides the HUD and pads; `body[data-dev=keys|pad|touch]` (set by `input.js`) shows the touch pads and the right controls help |
| `js/i18n.js` | `LANGS`, `LANG`, `STR`, `t()`, `tx()`, `num()`, `applyLang()`, `setLang()` (calls `onLangChange()` in `main.js`) |
| `js/data.js` | `THEMES` (`sommar`, `vinter`: colours, fog, light, grip and engine factors per surface, the track shape `track(a)` and a seed), `CARS` (shape, colours, `extra` words: `lights`, `rack`, `flaps`, `spoiler`, `turbo`, `glasstail`; and `kmh` top speed, `t100` 0-100 time, `grip`, `steer`), `LAPS`, `W` (road width), `M` (track samples) |
| `js/world.js` | Renderer, scene, lights. `buildWorld(key)` rebuilds everything for a season and fills `T`, `S` (track samples: position, tangent, normal), `obstacles` (circles the car bumps into), `lakes`. `groundY(x, z)`: the terrain (flat within about 30 m of the road and round the lakes, rolling hills up to 20 m further away; the ground mesh has vertex colours for patches). Decor: cottages (`house()`), moose (`elk()`), fences, pines, birches, rocks, lakes with a jetty and rowing boat (summer) or an ice-fishing hut (winter), road posts (summer) or red snow poles (winter), lupins and grass tufts, wrapped hay bales, spectators with flags behind a tape at the start and three corners, the finish arch. Everything placed off the road sits at `groundY()`. `makeCar(def, label)` returns `{ group, body, wheels }` (forward is +z), with flared arches, grille, number plates, mirrors, exhaust, a chrome belt line and a helmeted driver and co-driver behind see-through glass; `nearest()`; dust (`puff()`, `stepDust()`) and snow (`stepSnow()`) |
| `js/input.js` | Keyboard, touch and controller merged into `input` (`steer` +1 left … −1 right, `gas`, `brake` analogue 0…1, `hand`), read by `pollInput()` every frame. Menu actions go to `uiAction(action, from)` in `main.js`. `rumble()` |
| `js/net.js` | P2P racing (see below). `NET`, `netJoin(code)`, `netLeave()`, `netSend()`, `stepGhosts()` draws the other cars |
| `js/main.js` | Modes (`menu`, `race`, `pause`, `result`), `st` (the car's state), `stepCar()` (physics, bumping, laps, dust), the camera (turns round the car in the menu), the HUD, the engine sound, menus and `uiAction()`, the loop `tick()` |
| `tools/` | `serve.js` (`npm start`, port 4191), `check.js` (`npm run check`), `build-site.js` (`npm run build` → `_site/`) |
| `.github/workflows/pages.yml` | Checks, builds and deploys to GitHub Pages on a push to `main` |

## Physics in short

Velocity is split into forward `vf` and sideways `vl` along the heading `st.h` (forward is `(sin h, cos h)`). The engine is `dv/dt = a·gas − b·v` (`carEngine()`): `b` comes from the car's 0-100 time and `a` from its top speed, so on tarmac every car really reaches its `kmh` and does 0-100 in `t100` seconds; the surface scales `a` and adds drag; grip makes `vl` decay (`exp(-grip·dt)`), the handbrake almost removes grip. Steering turns the heading in proportion to speed but leaves the velocity where it was in the world, so a turn creates sideways slip; grip then wears the sideways part down and turns some of it into forward speed (less on snow and ice, little with the handbrake). Gas while rolling backwards brakes first. The race clock and countdown use real elapsed time; physics steps at most 50 ms. Surfaces: 0 road, 1 verge, 2 terrain, 3 ice (inside a lake in winter). Off the road the car follows `groundY()` and the slope pulls it back or speeds it up. A lap counts when the car passed the half-way samples (`st.half`) and then crosses sample 0.

## Racing together

- Invitation links use `?room=CODE` (`?kamer=CODE` still works).
- One room per code: `joinRoom({ appId: "nl.w3nl.svenska-rallyt" }, "kamer-" + code)`. Actions: `hello` (name, car, theme), `pos` (15×/s), `start` (theme, sorted peer ids = grid order), `done` (total, best). Action names must stay at most 12 bytes.
- No host. A race id is `epoch:starterId` (`raceKey()` is the one parser: epoch 1–9 digits, below `EPOCH_MAX`, starter id of letters, digits, `_` and `-`). A new start takes an epoch one higher than any this player has seen (from `start`, `hello` and `pos`). Everyone (racing, paused or in the menu) remembers the highest race seen anywhere (`NET.top`) and joins a start only when it is that race (`raceAfter()` orders them), so crossed starts settle on the higher key and a delayed start never replaces a newer race, whatever the delivery order or the players' clocks. Newcomers are kept in step three ways: *Start for everyone* waits until every connected player's `hello` has arrived and `SYNC_WAIT` has passed since joining or since someone joined (`canStart()`); a player who is racing answers a lower `start` with its own race, sent to that player only; and `hello` says which race you are racing (`rr`, `rt`, `ro`), so a player racing an older race (say, one started before the connection was made) joins the newer one. Leaving a room clears the epoch and the race. `pos` and `done` carry the race id; messages for another race are ignored.
- **Known limit:** anyone with the room code is trusted. A hostile player can always disturb races (for instance by sending starts all the time, or a start at `EPOCH_MAX`); leaving and making a new room gets rid of them. Incoming values are still checked (finite numbers in range, own-property season names, race ids through `raceKey()`) so that nothing can crash or corrupt the game.
- Each player simulates only their own car. Others are drawn from their last `pos`, a little extrapolated and eased (`stepGhosts()`); you bump off their cars, they bump off yours on their side.
- Pause does not stop a shared race.
- WebRTC is blocked in some sandboxes (such as the Claude artifact preview), so test multiplayer from GitHub Pages or `npm start` in two browser windows.
