# The recorded intro and outro

The intro and the outro of the neighbours' rally are films made in the game's own world. Since December 2026 the game also
has them **recorded beforehand**, as videos in `vendor/film/`. It plays a video when it can and makes the film live when
it cannot. This page says what the videos are, how they were made, and when which of the two plays.

## The videos

| Film | Length | Shots | WebM (VP9 + Opus) | MP4 (H.264 + AAC) |
|---|---|---|---|---|
| `intro` | 45 s | 10 | 7.0 MB | 10.5 MB |
| `outro-goteborg` (Göteborg won) | 31 s | 6 | 4.9 MB | 7.3 MB |
| `outro-trollhattan` (Trollhättan won) | 31 s | 6 | 4.9 MB | 7.3 MB |

- **Picture:** 1280 × 720 (720p, 16:9), **30 frames a second**, progressive, `yuv420p`. In the game the video fills the
  screen (`object-fit: cover`), so on a screen of another shape a little is cut off at the sides or at the top and bottom.
- **Bitrate:** two passes at an average of 1200 kbit/s (VP9, at most 2400) and 1800 kbit/s (H.264 High profile, at most
  3600), a keyframe every 2 seconds. That keeps every file far under Cloudflare Pages' limit of 25 MiB a file and the
  six together at 41 MB. The first try, at a fixed quality instead of a bitrate, came out at some 40 MB a file, with no
  difference to be seen at this size.
- **Sound in the video:** only the game's own sound of the cars (engines, tyres, gear changes and the rest), as the game
  makes it, normalised to −1 dB at its loudest: Opus at 96 kbit/s, AAC at 128 kbit/s, in stereo. It is played
  through the game's engine channel, so the volume and the engine switch in the settings count for it too.
- **Not in the video:** the captions, the title, the narrator and the music. The game puts them over the video itself,
  on the video's own clock (`filmPlays()` in `js/intro.js`), so they follow the player's language, the narrator's voice
  they picked (or none) and their music setting, exactly as in the live film.
- **WebM or MP4:** the browser's own answer decides (`filmKind()`): WebM with VP9 first, because it is smaller, else MP4
  with H.264 (for instance an older Safari). Only one of the two is downloaded.

## How they were recorded

`npm run film` (`tools/film.js`) films every shot in the game itself, with the same pages and clocks as the promo video
(`tools/promo-video.js`):

- **Settings in the game:** picture quality **High** (`QUALITY`, not Automatic: shadows, grass, lupins and the sharper
  textures of High), a window of 1280 × 720 CSS pixels at a pixel ratio of 1 (`SCALE=1`), no FPS counter, no smoothing
  or lowering of the quality while it records, no opponents, music and narrator off (they come live), English (the
  language only matters for the captions, which are left out).
- **Frame by frame:** the game's loop is stopped, and every frame is drawn after exactly 1/30 s of the game's fixed steps
  (1/60 s each). So a slow computer gives the same film as a fast one, only later: every frame is as sharp and as
  complete as the game can make it, and nothing jumps or waits between the levels.
- **Drawing:** Chromium with WebGL. The default is software rendering (SwiftShader, `GL=swiftshader`), as in the tests.
  The films for release 141 were recorded with `GL=mesa JOBS=2 npm run film` on an Intel Iris Xe.
- **Each shot on its own page,** so they are recorded side by side (`JOBS`), then put together without encoding again,
  and only then encoded once into WebM and MP4 (`squeeze()`).
- **Time:** about half an hour for all three films on 4 CPUs. With `KEEP=DIR npm run film` the films' picture and sound
  are kept, and `npm run film -- --from DIR` makes the WebM and MP4 again from them (another bitrate, for instance:
  `VP9_RATE`, `AVC_RATE`) in a few minutes, without recording.

After changing a shot of the intro or the outro, its level or the graphics, run `npm run film` again, look at the videos
and commit them. Until then the game makes that film live (see below).

## When it plays the video, and when the film is made live

`vendor/film/films.json` (in the offline list, `CORE`) gives each video's shot lengths. When a film starts
(`openIntro()` → `filmVideo()`), the game plays the video only if all of these hold:

1. `films.json` has come in and names this film (the intro, or the outro of the town that won);
2. its shot lengths are exactly those of the film's shots in this release, so a shot changed since the recording never
   plays the old video;
3. the browser can play WebM with VP9 or MP4 with H.264.

Then it shows the film's first picture at once and starts the video. It **falls back to the live film** (`filmDrop()`),
from the shot the video was in, when:

- the video gives an error (not found, a codec that fails, a broken file), or the browser refuses to play it;
- it has not started playing within **5 seconds** (`FILM_WAIT`), for instance on a slow line;
- a test or a tool steps the film itself (`introReady()`).

Where that means what:

| Where | What plays |
|---|---|
| Website (GitHub Pages) or a preview, online | The video |
| Android app, Linux app (AppImage, Flatpak, snap) | The video (WebM): the app has it with it, also offline. The apps leave the MP4 out (`node tools/build-site.js --app`), because their Chromium always plays the WebM: that keeps the Android app some 25 MB smaller |
| Website installed or opened **offline** | The live film: the videos are not in the offline copy (`CORE`), because they are too big for it |
| A browser without VP9 and without H.264 | The live film |
| A release whose films changed but were not recorded again | The live film, for the films that changed |
| The tests | The live film, unless a test passes `films: true` to `seed()` |

While the video plays, `tick()` neither steps nor draws the game (`filmWaits()`), so it costs the device little. A key,
a controller button, a tap or *Skip* ends it as always (`skipIntro()`), and when the video ends the game goes on just as
after the live film (`endIntro()`).

When the film is made live, each shot's next level is built beside the one in use while the shot plays (the spare
world, `SPARES` in `js/world.js`), so at the change of level there is mostly nothing left to build: only the shot's cars
and ways are made and its materials warmed up under the photo. In the live intro on a test computer without a graphics
card, the time spent building under the photos went from 27 to 5 seconds.
