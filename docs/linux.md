# Svenska Rallyt for Linux

The Linux app is a small wrapper around the same game files as the website, like the Android app: `linux/main.js` opens one window with the game in it, on [Electron](https://www.electronjs.org/) (Chromium), so the picture, the keyboard, controllers and sound work as in Chrome. It plays offline; only racing together needs the internet.

## Which file

Every version is a [release](https://github.com/w3nl/svenska-rallyt/releases) `linux-v1.<GAME_VERSION>.0` with three kinds of package. An ordinary computer needs `x86_64` or `amd64`, a Raspberry Pi or another 64-bit ARM computer `arm64` or `aarch64` (`uname -m` says which you have). `SHA256SUMS` lets you check a download: `sha256sum -c SHA256SUMS --ignore-missing`.

| Package | For whom | Start it |
|---|---|---|
| **AppImage** | every distribution; nothing to install | right-click → *Properties* → allow running it as a program, then double-click. Or: `chmod +x svenska-rallyt-*.AppImage`, then `./svenska-rallyt-*.AppImage` (a message about FUSE: add `--appimage-extract-and-run`) |
| **Flatpak** | Fedora, Mint, Steam Deck and others with [Flathub](https://flathub.org/setup) set up | `flatpak install --user ./svenska-rallyt-*.flatpak`, then from the menu |
| **Snap** | Ubuntu | `sudo snap install --dangerous ./svenska-rallyt-*.snap` (`--dangerous`: it does not come from the store), then `sudo snap connect svenska-rallyt:joystick` for a controller |

- **Keys of the window:** F11 full screen, Ctrl+Q quit; Alt shows the menu bar.
- **Updates:** a file from a release does not update itself. From the Snap Store it does.
- **The co-driver's voice** is the computer's own speech (Speech Dispatcher), and only the AppImage can reach it. Without it he shows his arrows.
- **Without a graphics driver** the game still plays, but slowly: install the driver.
- What you store (times, points, the garage) belongs to the app: it is not shared with the website, or between the three packages.

## Building

The workflow *Build the Linux app* (`.github/workflows/linux.yml`) builds all three for both kinds of computer with electron-builder (`linux/electron-builder.json`), plays the app (`linux/app-test.js`: the menu, a race, links, what is stored) and starts every package. It runs on pull requests that change the app itself, and on `main` whenever the game changes; there a new `GAME_VERSION` becomes a release. On a pull request the packages are artifacts of the run, for 14 days.

On your own Linux computer, from the top folder:

```bash
npm ci && npm --prefix linux ci && npm --prefix linux run game
```

```bash
cd linux && npm start                       # play it
npm test                                    # the test
npx electron-builder --linux AppImage       # or flatpak (with flatpak-builder) or snap (with snapcraft and LXD)
```

- The game lives at `app://svenska-rallyt/`. **Never change that address**: what players stored hangs on it. `LINUX_APP` in `js/settings.js` knows the app by it, so invitations and challenges point to the website.
- The TURN key service lets that address in (`ORIGINS` in `cloudflare/turn/worker.mjs`), once the Worker is deployed with it ([turn.md](turn.md)). Until then the app races together without TURN, which fails only on strict networks.

## The Snap Store, once

1. Sign in at <https://snapcraft.io/> with an Ubuntu One account (the one Timmy is in) and register the name `svenska-rallyt` at <https://snapcraft.io/register-snap>.
2. On a computer with Linux, make a login that may only upload this snap, and save it as a secret on GitHub. Never put it in the repository, an issue or a chat:

   ```bash
   sudo snap install snapcraft --classic
   snapcraft export-login --snaps=svenska-rallyt --channels=edge,stable login.txt
   gh secret set SNAPCRAFT_STORE_CREDENTIALS --repo w3nl/svenska-rallyt < login.txt && rm login.txt
   ```

3. Run *Build the Linux app* on `main` (*Actions → Run workflow*): it uploads both snaps to the channel *edge*. Try it: `sudo snap install svenska-rallyt --edge`.
4. Fill in the store page (*My snaps → svenska-rallyt → Listing*): the texts of [store-listings.md](store-listings.md), `icons/icon-512.png`, the screenshots of `docs/store-assets/play/en/`, category *Games*.
5. Under *Releases*, promote both from *edge* to *stable*. To send every version straight to stable from then on, set the repository variable `SNAP_CHANNEL` to `stable`.
6. Controllers work in a snap only after `snap connect svenska-rallyt:joystick`, until the store connects it by itself. For a game they do that on request, on <https://forum.snapcraft.io/> in the category *store-requests*.

## Flathub: not by us

The Flatpak is only in our own releases. [Flathub's rules](https://docs.flathub.org/docs/for-app-authors/requirements) (read in December 2026) ask you to say which parts of an app were made with AI, forbid AI in the manifest and in the pull request that sends it in, and leave out simple wrappers round a web page. So an AI agent must not make that manifest or open that request: it is up to the owner, by hand, and may be refused.
