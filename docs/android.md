# Svenska Rallyt for Android

The Android app (phone, tablet and Chromebooks that run Android apps) is a small wrapper around the same game files as the website, built the same way as Timmy's:

- `android/` is an Android app (Java, no libraries) with one WebView. The workflow puts the game in it (`assets/game`), and it is loaded from `https://appassets.androidplatform.net/…`, so `localStorage` works (settings and best laps, kept in the app, apart from the website) and **racing alone needs no internet**. There is no service worker in the app (`ANDROID_APP` in `js/settings.js`): the files are already in the app.
- **Always landscape:** `android:screenOrientation="sensorLandscape"` (either way round, following the sensor). The system bars are hidden and the screen stays on.
- **Racing together** works as on the website and needs the internet (the `INTERNET` permission): Nostr relays to find each other, then WebRTC between the devices. The invitation link the app copies points to the website (`SITE_URL` in `js/settings.js`), so anyone can open it in a browser; whoever has the app can type the room code instead.
- **Steering by moving the phone:** the WebView passes the motion sensor on as `deviceorientation` without asking (no permission in the manifest), so the game's tilt steering works in the app as in a browser. With the screen locked to landscape either way round, `tiltAngles()` takes the screen's angle (90 or 270) into account.
- **Controller:** the WebView does not pass on the Gamepad API on every device, so the app passes the controller on itself as `window.__nativePad` (standard layout; buttons as values 0…1, so RT and LT are analogue gas and brake; a controller whose triggers are axes (`getMotionRange()`) has its trigger keys ignored, so the axis's value counts; a controller with key-only triggers still drives with them; at most once per frame; with a press counter per button so a quick tap always counts). `nativePad()` in `js/input.js` reads it before the Gamepad API. Rumble does not reach a controller through the app.
- **Renderer gone:** when Android stops the WebView's renderer (it needed the memory, or the renderer crashed), the app does not close with it: `onRenderProcessGone()` puts a new WebView in its place and the game starts again in the menu.
- **The co-driver's voice and sharing:** a WebView has no speech and no share sheet, so the app lends the game Android's own as `window.RallytApp` (the class `Bridge`): `js/codriver.js` talks with one of the game's own recorded voices (the player picks which in the settings), and through the device's speech engine only for what is not recorded or when the player picks *This device's* voice (only with a voice in the game's language; add one in Android's settings under *Text-to-speech*), and `js/dare.js` opens the share sheet with a challenge. A challenge's link points to the website, so whoever gets it can open it in a browser. The `queries` entry in the manifest lets the app find the speech engine; it is no permission.
- **Photos** (`js/photo.js`): `RallytApp.photo()` puts the picture in the album *Svenska Rallyt* among the device's own (MediaStore; no permission since Android 10). On Android 7 to 9 that would need one, so there the game says it cannot save a photo.
- **Your own tracks and cars** (`js/own.js`): *Open a file* opens Android's own file picker (`onShowFileChooser()`; no permission, the game gets only the files you choose), and *Share* gives the file's text to the share sheet, which whoever gets it pastes in the game.
- **Back button / gesture:** calls `window.appBack()` (`js/main.js`): one step back, like B (a race pauses, a screen closes, watching stops). In the main menu the app closes.
- **Links** (source code, licence, privacy policy) open in the browser. Another app in front: a race on your own pauses and the sound stops.
- Package name **`nl.w3nl.svenskarallyt`** (a package name cannot hold a hyphen): fixed forever after the first upload to Google Play.

## Building

The workflow **Build the Android app** (`.github/workflows/android.yml`) builds the app on every pull request that changes the game or `android/`, on `main`, and by hand (*Actions → Build the Android app → Run workflow*):

- The `.apk` is kept as the artifact `rallyt-android` for 30 days.
- On `main` every build gets its own release, **android-v1.&lt;build&gt;** (the app's version; the build number is the version code), with `svenska-rallyt.apk`. It is never marked as the latest release.
- With a fixed key in the secrets (below) it also builds `svenska-rallyt.aab` for Google Play. That bundle is **not public**: only in the artifact `rallyt-google-play`, as a 7z file with your `ANDROID_KEYSTORE_PASSWORD` as its password. Without a key the release bundle is still built (so errors show up), but not kept.

### Straight to Google Play (also from a phone)

Start the workflow by hand and the bundle goes to Google Play by itself, as a release on the **internal testing** track: no download, no 7-Zip, no password. On a phone: GitHub in the browser → *Actions → Build the Android app → Run workflow*, branch `main`, leave **Put it in Google Play** on. (Or ask Claude to start it.) Testers get it from Google Play within a while. (As long as the app has never been published, Google only takes a **draft** release: the run says so, and you roll it out yourself in Play Console under *Internal testing*.) From there *Promote release* in Play Console takes it to another track or to production, which this never does by itself.

**What's new:** the release's description in Google Play comes from `android/release-notes/` (`en-GB.txt`, `nl-NL.txt`, `sv-SE.txt`; at most 500 characters each, checked by `npm run check`). Rewrite them, in all three languages, when a pull request brings something players will notice; every upload sends them as they are on `main`. No exact numbers of levels or cars.

It only happens for a run started by hand on `main`, never after a merge or on a pull request. Without the secret below the run gives a warning and only makes the encrypted artifact, as before. When Google is still reviewing something for this app, the upload stops with an error instead of taking that back: try again when the review is done. When the run says Google gave *no clear answer*, look under *Internal testing* in Play Console first: the release may be there.

**Set it up once** (the app must already exist in Play Console with one bundle uploaded by hand):

1. [Google Cloud console](https://console.cloud.google.com/): pick or make a project, search for **Google Play Android Developer API** and press **Enable**.
2. In the same project *IAM & Admin → Service Accounts → Create service account*, for example `rallyt-play`. Give it **no** roles in the project. Copy its e-mail address.
3. Open the service account → *Keys → Add key → Create new key → JSON*. A file is downloaded: that is the key. Never put it in the repository or a chat.
4. [Play Console](https://play.google.com/console) → *Users and permissions → Invite new users*: the service account's e-mail address. Under *App permissions* add only Svenska Rallyt, with only **View app information** and **Release apps to testing tracks** (and **Manage store presence** if the [store page](store-listings.md#straight-to-google-play-also-from-a-phone) should go there too). Not production: then this key can never publish to everyone.
5. GitHub → the repository's *Settings → Secrets and variables → Actions → New repository secret*: name `PLAY_SERVICE_ACCOUNT`, value the whole contents of the JSON file. Then delete the file.
6. *Testing → Internal testing → Testers* in Play Console: make sure you are on the list yourself, and open the link there once on your phone.

New permissions can take a while to work (Google says up to a day or two); until then the run says *The caller does not have permission*. If the key ever leaks, delete it under *Keys* in Google Cloud and make a new one.

### The Google Play bundle with one command

```bash
npm run build:aab
```

To upload the bundle yourself. This starts **Build the Android app** on `main` (without putting it in Google Play), waits for it to finish, downloads the encrypted `rallyt-google-play` artifact and unpacks `svenska-rallyt.aab` to `dist/rallyt-aab-<run>/`. Type the key's password when 7-Zip asks for it. To build a branch instead, for example while testing a pull request:

```bash
npm run build:aab -- --ref my-branch
```

You need the GitHub CLI (`gh`, signed in with permission to run workflows), 7-Zip (`7z`) and the repository secrets `ANDROID_KEYSTORE_BASE64` and `ANDROID_KEYSTORE_PASSWORD`. The Android SDK and Gradle come from GitHub Actions: no Android tools are needed on your computer.

### A local debug build (optional)

With the Android SDK, Java 17 or newer and Gradle on your computer:

```bash
node tools/build-site.js --app && rm -rf android/app/src/main/assets && mkdir -p android/app/src/main/assets && cp -r _site android/app/src/main/assets/game
```

```bash
gradle -p android assembleDebug
```

The `.apk` is then in `android/app/build/outputs/apk/debug/`. Install it on a phone with USB debugging on:

```bash
adb install -r android/app/build/outputs/apk/debug/app-debug.apk
```

The launcher icons in `android/app/src/main/res/` come from `npm run icons` (`tools/icons.py`, Pillow): a square icon for Android 7, an adaptive icon (foreground on the Swedish blue) and a monochrome car for themed icons.

## Size

We keep the app **under 100 MB**. Every build checks it (*Check the app's size* in `android.yml`):

- **Warning:** from 80 MB a build shows a warning.
- **Failure:** over 100 MB it fails, so a pull request that makes the app too large cannot reach `main`.
- **Size table:** each run's summary lists the size of the `.apk` and the bundle, with the largest parts of the game inside the app.

The app holds the whole game, so nothing needs downloading after installing. For comparison, the APK on the GitHub releases:

| Game | APK |
|---|---|
| v25 (17 Dec 2026) | 1.4 MB |
| v109 | 7.4 MB |
| v120 (sharp loading pictures) | 22 MB |
| v127 (recorded films and voices) | 43 MB |
| v134 (the neighbours' journey) | 48 MB |

That is still small for a 3D racing game, because the land, the cars, the sound and the music are made in code.

**Before raising the limit**, see what can go. Two big parts are not needed on a phone:

- **Sharp pictures (about 15 MB):** the sharp pictures for big screens (`icons/scenes/big/`, `icons/film/big/`).
- **Recorded films (about 16 MB):** without them the game makes the film live, as it already does offline in a browser.

`tools/build-site.js --app` already leaves the films' MP4 out.

## Installing the .apk without Google Play

1. Download `svenska-rallyt.apk` from the newest **Android app** release on GitHub, on the phone or tablet.
2. Open it. Android asks to allow installing from this source (your browser or file manager): allow it, then **Install**.

Without a fixed key GitHub signs every build with a different key: remove the old app first (your best laps go too). With the key below, an update installs over the old app.

## A fixed (upload) key

The key signs the app. With it, updates install over the old app, and Google Play accepts the bundle. Make it once on your own computer (with Java's `keytool`), outside any repository:

```bash
keytool -genkeypair -v -keystore svenska-rallyt.jks -alias rallyt -keyalg RSA -keysize 2048 -validity 10000
```

Choose a strong password (press Enter or type the same one when it asks for a key password). Keep `svenska-rallyt.jks` and the password safe, for example in a password manager; **never** put them in the repository (`.gitignore` keeps `*.jks` out). Without this key you cannot update the app in Google Play (with Play App Signing you can ask Google to reset a lost upload key, which takes a few days).

Put it in GitHub as two secrets (*Settings → Secrets and variables → Actions*):

```bash
base64 -w0 svenska-rallyt.jks | gh secret set ANDROID_KEYSTORE_BASE64 --repo w3nl/svenska-rallyt
```

```bash
gh secret set ANDROID_KEYSTORE_PASSWORD --repo w3nl/svenska-rallyt
```

On a Mac use `base64 -i svenska-rallyt.jks | gh secret set …`. To use an existing key with another alias (such as the one you made for Timmy), set the repository variable `ANDROID_KEY_ALIAS`. Then run the workflow again: the log says *The key is fine.*

## Google Play, step by step

1. **Create the app** in [Play Console](https://play.google.com/console): *Create app* → name `Svenska Rallyt`, default language **English (United Kingdom) – en-GB**, **Game**, **Free**, and accept the declarations.
2. **Store listing** (*Grow users → Store presence → Main store listing*): copy the texts and upload the pictures as [`store-listings.md`](store-listings.md) lists them; add Dutch (nl-NL) and Swedish (sv-SE) under *Manage translations*, with their own texts, screenshots and feature graphic.
3. **App content** (*Policy and programs → App content*): the answers are in [`store-listings.md`](store-listings.md#app-content-policy-questions): privacy policy `https://w3nl.github.io/svenska-rallyt/privacy.html`, no ads, data safety, target audience, content rating.
4. **Store settings:** category **Game → Racing**, tags such as *Racing*, *Drifting*, *Arcade*; your contact e-mail.
5. **Testing:** on a new personal developer account Google first asks for a **closed test with at least 12 testers for 14 days** before production. *Testing → Closed testing → Create track*, add the testers (a Google Group or e-mail list), upload `svenska-rallyt.aab` (from `npm run build:aab`) in a release and roll it out. Timmy's account has passed this already; if this app is published from the same account, *Internal testing* is enough to try a build first.
6. **Production:** *Production → Create new release*, upload the `.aab` (or promote the tested release), write the release notes (for example "First version: rally tracks across Sweden, classic Swedish-style cars, racing together"; leave out exact numbers, as levels and cars keep being added) and send it for review. **Play App Signing** is on by default: Google keeps the real signing key; you upload with your upload key.
7. **A new version:** after merging to `main` start the workflow by hand ([straight to Google Play](#straight-to-google-play-also-from-a-phone)) and promote the release, or run `npm run build:aab` and upload the new `.aab` in a new release. The version code goes up by itself (the GitHub build number).

Good to know: Google Play raises the required Android version every year. The app targets API 36; if Play Console asks for more, raise `compileSdk` and `targetSdk` in `android/app/build.gradle.kts`.

### Check before a release

- Install the `.apk` on a phone: the game starts in landscape, also when the phone is held upright; Back pauses a race and closes the app from the main menu.
- Race once alone in flight mode (no internet), and once together with a browser (*Copy invitation link* gives a `w3nl.github.io` link).
- Play with a controller (Bluetooth): RT gives gas gradually, Start pauses, ◀ ▶ choose the car.

### When Play Console refuses a release

- **"This release does not add or remove any app bundles"** together with **"You can't rollout this release because it doesn't allow any existing users to upgrade to the newly added app bundles"**: the release holds no new bundle, only one the track already has (often one picked again with *Add from library*), or a bundle whose version code is not higher than the one testers already have. Discard the draft (or remove that bundle from it) and *Upload* a newer `.aab`.
- **Where a newer bundle comes from:** the version code is the run number of **Build the Android app**, so every new run gives a higher one. Run `npm run build:aab`, or take the `rallyt-google-play` artifact of the latest run on `main` (every run on `main` with the key secrets builds one); the release `android-v1.<run>` and the `#` number of the run on the Actions page show it. The number in the folder `dist/rallyt-aab-<id>/` is GitHub's own id of the run, not the version code. *Re-run* on an old run keeps its number, so it does not give a new version code.
- **The same build in another track:** to move a build that is already in internal or closed testing to open testing or production, use *Promote release* on that track instead of a new release with the same bundle.
