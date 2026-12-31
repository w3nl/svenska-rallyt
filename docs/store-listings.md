# Google Play: store listing and artwork

The copy-and-upload checklist for Svenska Rallyt on Google Play. Primary language **English (United Kingdom)**, with **Dutch (Netherlands)** and **Swedish (Sweden)** as translations. The app itself is built as [`android.md`](android.md) explains; everything below is what Play Console asks for besides the `.aab`.

## The pictures

All made from the game itself by `npm run store` (see [below](#making-the-artwork-again)), one set per language in `docs/store-assets/play/<lang>/`:

| Play Console field | File | Size |
|---|---|---|
| App icon | [`icons/icon-512.png`](../icons/icon-512.png) | 512×512 PNG (Play rounds the corners itself) |
| Feature graphic | `docs/store-assets/play/<lang>/feature-graphic.jpg` | 1024×500 JPEG |
| Phone screenshots | `docs/store-assets/play/<lang>/screenshot-1-menu.jpg` … `screenshot-8-garage.jpg` | eight of 1920×1080 JPEG (16:9) |
| 7-inch tablet screenshots | the same eight | 1920×1080 |
| 10-inch tablet screenshots | the same eight | 1920×1080 |
| Chromebook screenshots | the same eight | 1920×1080 |

- Upload the English set in the main listing, `nl/` in the Dutch translation and `sv/` in the Swedish one (each translation has its own *Graphics* section; tick it off the default graphics first).
- The screenshots are landscape at 1080p, which Google Play asks of games to be shown in its game recommendations. In order: the menu with the track and car picker (Gränna), past the two neighbours in Småland (summer), a race against opponents there, the journey card of the neighbours' rally with its map (on the way to Höga Kusten), the Göta canal (a steamer over the road), Abisko (polar night, northern lights), Riksgränsen (midnight sun between walls of snow), the garage. Play takes at most eight, so not every track has a screenshot of its own.
- The promo video: the link under each language below, on YouTube with ads (monetisation) off and not age-restricted, or Google Play does not show it; how it is made: [below](#the-promo-video-and-the-youtube-short).

## Straight to Google Play (also from a phone)

GitHub → *Actions → Update the store page → Run workflow*, branch `main` (or ask Claude to start it). It takes the name, descriptions and promo video below and the pictures above, in the three languages, and changes only what differs in Google Play (`tools/play-store.js`).

- **Without *Publish*** (the default) it only says what would change. Do this first: a text or picture changed by hand in Play Console is replaced by the one here. The texts it would replace are printed in the run's log.
- **With *Publish*** the changes go to Google, which reviews them before everyone sees them (with *Managed publishing* on in Play Console, after you publish them there). While that review runs, a new app version is refused (see [`android.md`](android.md#straight-to-google-play-also-from-a-phone)): upload the app **first**.
- It uses the same secret, `PLAY_SERVICE_ACCOUNT`, but the service account needs one permission more: Play Console → *Users and permissions* → the service account → *App permissions* → Svenska Rallyt → **Manage store presence**. Without it the run says *The caller does not have permission*.
- Still by hand: the Chromebook screenshots (Google has no way to send them), and everything under *Store settings* and *App content* below.

`npm run check` checks the length of every text and the size of every picture. Keep the three `text` blocks per language in their order: the name, the short and the full description.

## Main store listing

### English (en-GB)

**Promo video** (a YouTube link): `https://www.youtube.com/watch?v=q6yxE9onCv8`

**App name** (at most 30 characters; the owner's own choice per language, the game itself is called Svenska Rallyt everywhere)

```text
Rally Sweden
```

**Short description** (at most 80 characters)

```text
Two feuding neighbours, one rally through Sweden. Solo or live with friends.
```

**Full description** (at most 4000 characters)

```text
In Småland, two neighbours live side by side. One swears by the cars of Göteborg, the other by those of Trollhättan. When one buys a new car, the other gets an even newer one. Now they settle it: a rally right through Sweden. Who wins? That is up to you.

Drift a classic rally car along winding roads past red cottages, birches, pines, lakes, moose and reindeer, from a summer evening to the polar night. Race on your own, against computer opponents or in live multiplayer with your friends.

TRACKS ACROSS SWEDEN, EACH ITS OWN LANDSCAPE
☀ Småland: green meadows, blue lakes with jetties, midsummer poles and Swedish flags.
❄ Värmland: a snowy road and frozen lakes you can drift across on the ice, with much less grip.
⛰ Jämtland: a gravel road over the fells, up and down, across a mountain river, past herds of reindeer.
🍂 Dalarna: autumn colours in a river valley with steel arch bridges and a wet, slippery road.
✨ Abisko: a polar night under the stars and the northern lights, with only your headlights to see the road.
🌊 Höga Kusten: a steep coast by the sea, two tunnels through the rock and a hard sea wind.
🌅 Gotland: a summer evening on the island, limestone gravel roads between stone walls, windmills and sea stacks.
🚢 Göta kanal: locks, lifting bridges and a steamer that sails over the road.
☀ Riksgränsen: the midnight sun between high walls of snow.
🧊 Haparanda: over the frozen sea beside an icebreaker.
🌫 Fårö: through the mist, by the co-driver's notes.
🏁 And more: down into a copper mine, across the long bridge to Öland, along a stormy coast at night, a harbour town at sunset, and new ones on the way.

A GARAGE FULL OF CARS, EACH WITH ITS OWN CHARACTER
From the small, forgiving Lodjur to turbo estates that do 250 km/h. Every car has its own top speed, acceleration, grip, steering and weight, and the physics really reaches them. The cars are original designs in the spirit of classic Swedish rally cars.

REAL DRIFTING
The car slides through corners. Brake before the bend, accelerate through it, and tap the handbrake to swing the rear out round a hairpin. Gravel, grass, snow and ice each grip differently.

NATURAL COLLISIONS
A tree stops you hard and spins you round, a cottage is a wall you scrape along, a snowbank swallows your speed, a snowman or a hay bale is simply knocked over, and the railings keep you off the river.

RACE AGAINST OPPONENTS
Take on computer opponents, each with a character of their own, easy to hard. You hear their engines beside you, and every bump leaves its dents. Each win is a point for Göteborg or Trollhättan, and along the road you meet the two neighbours again: one waves, the other turns his back.

MULTIPLAYER: RACE TOGETHER
Make a room, share the code or the link, and race your friends live on the same track: on phones, tablets and computers together, directly from device to device. The room's maker picks the track, everyone lines up on the grid and counts down together. Whoever joins during a race watches it and races the next one. Too few players? Fill up the grid with opponents.

EARN POINTS, BUILD YOUR CAR
A co-driver shows with an arrow how tight the next bend is and warns you of jumps, tunnels, ice and animals. Or race your own ghost car, or dare a friend with it. Or drive the Neighbours' Rally as one of the two, right through Sweden, in a newer car on every stage. Or another championship, with damage that stays. Every race you finish pays points: more the faster you drive, for every computer opponent you beat and on hard, and damage costs some. Spend them in the garage on tyres, engine tuning, a spoiler or paint. Every car is free, and points come only from racing, never from money.

PLAY YOUR WAY
Touch buttons, steering by moving your phone, a game controller (analogue gas and brake) or a keyboard. Three cameras, a picture quality to suit your device, Swedish folk music. In English, Dutch and Swedish.

No ads, no in-app purchases, no account. Free and open source (GPL-3.0).
```

### Nederlands (nl-NL)

**Promo video** (a YouTube link): `https://www.youtube.com/watch?v=ZONAvIwhRic`

**Naam**

```text
Rally van Zweden
```

**Korte beschrijving**

```text
Twee ruziënde buren, één rally door Zweden. Alleen of live met vrienden.
```

**Volledige beschrijving**

```text
In Småland wonen twee buren naast elkaar. De een zweert bij auto's uit Göteborg, de ander bij die uit Trollhättan. Koopt de een een nieuwe auto, dan haalt de ander een nóg nieuwere. Nu maken ze het uit: een rally door heel Zweden. Wie er wint? Dat beslis jij.

Drift met een klassieke rallyauto over kronkelende wegen, langs rode huisjes, berken, dennen, meren, elanden en rendieren, van een zomeravond tot de poolnacht. Alleen, tegen de computer of in live multiplayer met je vrienden.

BANEN DOOR HEEL ZWEDEN, ELK MET EEN EIGEN LANDSCHAP
☀ Småland: groene weides, blauwe meren met steigers, midzomerpalen en Zweedse vlaggen.
❄ Värmland: een besneeuwde weg en bevroren meren waar je overheen drift, met veel minder grip.
⛰ Jämtland: een grindweg over het fjell, bergop en bergaf, over een bergrivier, langs kuddes rendieren.
🍂 Dalarna: herfstkleuren in een rivierdal met stalen boogbruggen en een natte, gladde weg.
✨ Abisko: een poolnacht onder de sterren en het noorderlicht, met alleen je koplampen om de weg te zien.
🌊 Höga Kusten: een steile kust aan zee, twee tunnels door de rots en een harde zeewind.
🌅 Gotland: een zomeravond op het eiland, kalkstenen grindwegen tussen stenen muurtjes, molens en zeezuilen.
🚢 Göta kanal: sluizen, ophaalbruggen en een stoomboot die over de weg heen vaart.
☀ Riksgränsen: de middernachtzon tussen hoge sneeuwmuren.
🧊 Haparanda: over de bevroren zee, naast een ijsbreker.
🌫 Fårö: door de mist, op de aanwijzingen van je bijrijder.
🏁 En meer: een kopermijn in, over de lange brug naar Öland, 's nachts langs een stormachtige kust, een havenstad bij zonsondergang, en er komen er nog bij.

EEN GARAGE VOL AUTO'S, ELK MET EEN EIGEN KARAKTER
Van de kleine, vergevingsgezinde Lodjur tot turbo-stationwagens die 250 km/u halen. Elke auto heeft zijn eigen topsnelheid, acceleratie, grip, besturing en gewicht, en de natuurkunde haalt ze echt. De auto's zijn eigen ontwerpen in de geest van klassieke Zweedse rallyauto's.

ECHT DRIFTEN
De auto glijdt door de bochten. Rem vóór de bocht, geef gas erdoorheen, en tik op de handrem om de achterkant om een haarspeldbocht te zwaaien. Grind, gras, sneeuw en ijs hebben elk hun eigen grip.

NATUURLIJKE BOTSINGEN
Een boom houdt je hard tegen en laat je tollen, langs een huisje schuur je als langs een muur, een sneeuwwal slokt je snelheid op, een sneeuwpop of hooibaal gaat gewoon om, en de vangrails houden je uit de rivier.

RACE TEGEN TEGENSTANDERS
Neem het op tegen computertegenstanders met een eigen karakter, makkelijk tot moeilijk. Je hoort hun motor naast je, en elke botsing laat deuken achter. Elke winst is een punt voor Göteborg of Trollhättan, en langs de weg kom je de twee buren weer tegen: de een zwaait, de ander draait zich om.

MULTIPLAYER: SAMEN RACEN
Maak een kamer, deel de code of de link, en race live tegen je vrienden op dezelfde baan: met telefoons, tablets en computers door elkaar, rechtstreeks van apparaat naar apparaat. Wie de kamer maakte kiest de baan, iedereen staat samen op de startgrid en telt samen af. Wie tijdens een race binnenkomt, kijkt mee en rijdt de volgende race mee. Te weinig spelers? Vul de startgrid aan met tegenstanders.

VERDIEN PUNTEN, BOUW JE AUTO
Een bijrijder wijst je bochten, sprongen en dieren. Of race tegen je eigen spookauto, of daag er een vriend mee uit. Of rijd de burenrally als een van de twee, dwars door Zweden, elke etappe in een nieuwere auto. Of een ander kampioenschap. Elke race die je uitrijdt levert punten op: meer als je sneller rijdt, voor elke computertegenstander die je voorblijft en op moeilijk, en schade kost er een paar. Koop er in de garage banden, motortuning, een spoiler of lak voor. Alle auto's zijn gratis, en punten verdien je alleen met racen, nooit met geld.

SPEEL ZOALS JIJ WILT
Aanraakknoppen, sturen met je telefoon, een gamecontroller of een toetsenbord. Zweedse volksmuziek. In het Nederlands, Engels en Zweeds.

Geen advertenties, geen aankopen in de app, geen account. Gratis en open source (GPL-3.0).
```

### Svenska (sv-SE)

**Promo video** (a YouTube link): `https://www.youtube.com/watch?v=0dPqywV8bl4`

**Namn**

```text
Svenska Rallyt
```

**Kort beskrivning**

```text
Två grannar i luven på varandra, ett rally genom Sverige. Solo eller live.
```

**Fullständig beskrivning**

```text
I Småland bor två grannar bredvid varandra. Den ene svär vid bilar från Göteborg, den andre vid dem från Trollhättan. Köper den ene en ny bil hämtar den andre en ännu nyare. Nu ska det avgöras: ett rally genom hela Sverige. Vem vinner? Det avgör du.

Drifta en klassisk rallybil längs slingrande vägar, förbi röda stugor, björkar, tallar, sjöar, älgar och renar, från en sommarkväll till polarnatten. Kör ensam, mot datorstyrda motståndare eller i multiplayer live med dina vänner.

BANOR GENOM HELA SVERIGE, VAR OCH EN MED SITT LANDSKAP
☀ Småland: gröna ängar, blå sjöar med bryggor, midsommarstänger och svenska flaggor.
❄ Värmland: en snöig väg och frusna sjöar som du driftar över på isen, med mycket mindre grepp.
⛰ Jämtland: en grusväg över fjället, upp och ner, över en fjällälv, förbi renhjordar.
🍂 Dalarna: höstfärger i en älvdal med bågbroar av stål och en våt, hal väg.
✨ Abisko: en polarnatt under stjärnorna och norrskenet, med bara strålkastarna för att se vägen.
🌊 Höga Kusten: en brant kust vid havet, två tunnlar genom berget och en hård havsvind.
🌅 Gotland: en sommarkväll på ön, grusvägar av kalksten mellan stenmurar, väderkvarnar och raukar.
🚢 Göta kanal: slussar, öppningsbara broar och en ångbåt som går över vägen.
☀ Riksgränsen: midnattssolen mellan höga snöväggar.
🧊 Haparanda: över det frusna havet bredvid en isbrytare.
🌫 Fårö: genom dimman, efter kartläsarens anvisningar.
🏁 Och mer: ner i en koppargruva, över den långa bron till Öland, längs en stormig kust om natten, en hamnstad i solnedgång, och fler är på väg.

ETT GARAGE FULLT AV BILAR, VAR OCH EN MED SIN EGEN KARAKTÄR
Från den lilla, förlåtande Lodjur till turbokombi som gör 250 km/h. Varje bil har sin egen toppfart, acceleration, väggrepp, styrning och vikt, och fysiken når dem på riktigt. Bilarna är egna konstruktioner i andan av klassiska svenska rallybilar.

RIKTIG DRIFTNING
Bilen glider genom kurvorna. Bromsa före kurvan, gasa genom den och tryck lätt på handbromsen för att svänga bakvagnen runt en hårnålskurva. Grus, gräs, snö och is har alla sitt eget grepp.

NATURLIGA KROCKAR
Ett träd stoppar dig hårt och får dig att snurra, längs en stuga skrapar du som längs en vägg, en snövall slukar farten, en snögubbe eller höbal välter helt enkelt och räckena håller dig borta från älven.

KÖR MOT MOTSTÅNDARE
Möt datorstyrda motståndare med egen stil, från lätt till svår. Du hör deras motorer bredvid dig, och varje krock lämnar bucklor. Varje seger är en poäng för Göteborg eller Trollhättan, och längs vägen möter du de två grannarna igen: den ene vinkar, den andre vänder ryggen till.

MULTIPLAYER: KÖR TILLSAMMANS
Skapa ett rum, dela koden eller länken och kör live mot dina vänner på samma bana: med telefoner, surfplattor och datorer om vartannat, direkt från enhet till enhet. Den som skapade rummet väljer bana, alla ställer upp på startgriden och räknar ner tillsammans. Den som kommer in under ett lopp tittar på och kör med i nästa. För få spelare? Fyll upp startgriden med motståndare.

TJÄNA POÄNG, BYGG DIN BIL
En kartläsare visar med en pil hur snäv nästa kurva är och varnar för hopp, tunnlar, is och djur. Eller tävla mot din egen spökbil, eller utmana en vän med den. Eller kör Grannrallyt som en av de två, tvärs genom Sverige, i en nyare bil på varje sträcka. Eller ett annat mästerskap, med skador som finns kvar. Varje lopp du kör klart ger poäng: fler ju snabbare du kör, för varje datorstyrd motståndare du slår och på svår, och skador kostar några. Köp däck, motortrimning, en vinge eller lack i garaget. Alla bilar är gratis, och poäng får du bara genom att köra, aldrig för pengar.

TRE VARV MOT KLOCKAN
Kör mot ditt bästa varv, utan internet.

SPELA SOM DU VILL
Pekknappar, styrning genom att röra telefonen, handkontroll (analog gas och broms) eller tangentbord på en Chromebook. Tre kameror, en bildkvalitet för din enhet, svensk folkmusik. På svenska, engelska och nederländska.

Inga annonser, inga köp i appen, inget konto. Gratis och öppen källkod (GPL-3.0).
```

## Store settings

- **App or game:** Game. **Category:** **Racing**. **Tags:** Racing, Drifting, Arcade, Multiplayer (choose the closest ones Play Console offers).
- **Contact details:** e-mail `w3n@w3news.org`, website `https://w3nl.github.io/svenska-rallyt/`.
- **Price:** free. **Countries:** all.

## App content (policy questions)

Answer every question truthfully for the version you upload; check the answers again whenever the game gains a network or data feature. These answers follow [`privacy.html`](../privacy.html) and the code as of this version.

- **Privacy policy:** `https://w3nl.github.io/svenska-rallyt/privacy.html` (English, Dutch and Swedish on one page).
- **App access:** all functionality is available without special access (no login).
- **Ads:** no, the app contains no ads.
- **Content rating** (IARC questionnaire): category *Game*. No violence: cars bump into trees, houses, snowmen and hay bales; a car can also shove an animal (such as a moose, a reindeer or a fox) aside, which staggers and walks on (not hurt). Spectators stand in closed pens of straw bales and fences that no car can enter, and the ice fishers of Arjeplog sit behind a snow wall, so no car ever touches a person. Mention the animals where the questionnaire asks about harm to people or animals. No blood, no fear, no sexual content, no bad language, no drugs, no gambling. **Users can interact:** yes; players in a room see each other's typed name, car and position (racing together). No sharing of location, no purchases. The expected rating is the lowest age band (PEGI 3 / Everyone), possibly with the note *Users Interact*.
- **Target audience:** suggested **13 and older** (13–15, 16–17, 18+). The game is fine for children to play, but choosing ages under 13 brings the app under the **Families policy**, which asks extra care for features where strangers can meet: in *Race together* anyone with the room code joins and sees the typed name. Choose younger ages only after reading that policy.
- **Data safety:**
  - *What leaves the device at all.* Racing alone sends nothing: the game's files, its font included (`vendor/fonts/`), are inside the app, and there are no ads, analytics or crash reporters. Only *Race together* (pressing *Join* or *New room*, or opening an invitation link, which joins at once) goes online: a request for a temporary key to the developer's small key service at Cloudflare (no user data; it stores nothing), the connection set-up through public Nostr relays (encrypted; the relays see the device's IP address and a coded room name), and then, directly between the players' devices, the name the player typed (or "Player"), the car, the track, the position on the track, how damaged and dirty the car is, the bumps into computer opponents, and the lap times. Where a network allows no direct connection, a TURN server of Cloudflare passes the same messages on, still encrypted between the players. The developer receives none of it.
  - *A challenge to a friend* (`js/dare.js`) is a link with one race in it, and the name you typed, that the user sends with an app of their own choice from Android's share sheet: a transfer the user starts, which Google's definitions leave out of *shared*. Nothing of it goes to the developer or a server of the game.
  - *A track or car of your own* (`js/own.js`) is a text the user picks or pastes, kept on the device, and sent on only by the user with an app of their own choice: again a transfer the user starts.
  - *The co-driver's and the narrator's voice* is the device's own speech engine; it gets the words to say (such as "left 3" or a line of the story) and nothing about the user. The music is made on the device and nothing of it is sent.
  - *Does your app collect or share any of the required user data types?* Suggested answer: **Yes**, declared conservatively. In Google's Data safety definitions, data is *collected* when the app transmits it off the device, also to third parties. Data that is only processed ephemerally still counts as collected; you declare it and tick *processed ephemerally*. Data sent with end-to-end encryption, and data on-device only, are not collected. Data a user deliberately sends to other users is not *shared*, but that exemption is about sharing, not collection. Two parts need to be judged separately:
    - *Gameplay data between players* (the typed name, car with its prize spotlights and the looks bought for it, the text on its number plate, track, positions, the car's damage and dirt, and lap times) goes over encrypted WebRTC channels directly to the other players' devices; the developer receives none of it. Declare **Personal info → Name** and **App activity → Other user-generated content (or Other actions)**: *collected*, **not shared** (the user sends it to other players on purpose), *optional* (only with *Race together*), purpose *App functionality*, not used for tracking or ads. Do **not** tick *processed ephemerally*: positions are thrown away within moments, but the other players' names and lap times stay in the game's memory for the results screen until the next race or leaving the room (never stored on the device, never sent to the developer), which is longer than Google's real-time definition of ephemeral.
    - *Metadata seen by third-party services*: the Nostr relays (and Cloudflare: its TURN servers and the key service) see the device's IP address, as any server reached over the internet does, plus a coded room name; the connection set-up messages themselves are encrypted. Google's list has no IP-address data type of its own. The relays do not derive a location from it and the app does not send them any other identifier, so nothing more is declared for them. If you judge otherwise (Google's guidance changes), the closest types are **Location → Approximate location** or **Device or other IDs**, with the same choices as above.
    Read the current Data safety definitions before you submit; this section is a reasoned suggestion, not legal advice.
  - *Is all of the user data encrypted in transit?* **Yes**: WebRTC data channels are always encrypted (DTLS), and the relays and the key service are reached over HTTPS/WSS.
  - *Can users request that their data is deleted?* Nothing is held by the developer; the data on the device goes when the app's data is cleared or the app is removed.
- **Government app, financial features, health, news, COVID-19:** no.
- **Permissions:** only `INTERNET` (racing together). Steering by moving the phone reads the motion sensor through the WebView, which needs no permission; the readings stay on the device and are not collected.
- **Backups:** the app allows Android's own device backup (settings, best laps, ghost cars and driving statistics can move to a new phone with the user's Google backup); `privacy.html` says so. This is the user's own backup, not data the developer receives.

## Making the artwork again

```bash
npm run store
```

It also makes the Snap Store's banner and copies its icon and five English screenshots to `docs/store-assets/snap/` ([snap-store.md](snap-store.md)). `tools/store-assets.js` starts the game on its own server, plays it in Chromium with Playwright (`npm ci` and `npx playwright install chromium` once, as for `npm test`; `PW_CHROMIUM=/path/to/chrome npm run store` uses a Chromium you already have), drives each scene with a small autopilot and writes the screenshots and the feature graphic for every language. It takes a few minutes. Run it again after a visible change to the game and commit the new pictures. The app icons (also the Android launcher icons) come from `npm run icons`.

### The promo video and the YouTube Short

```bash
npm run video
npm run short
```

`tools/promo-video.js` films the game itself, like Timmy's promo video: Playwright plays short scenes at the game's fixed time step and every frame goes straight to ffmpeg (as PNG, so nothing is compressed twice and no frame is stored on disk). Every scene starts afresh, so the scenes of all the languages are recorded side by side, each on a page of its own in one of several browsers (`JOBS`), and put together at the end (the picture with ffmpeg's concat, without encoding it again; the sound sample by sample, made louder over the whole video). The scenes are the `SCENES` list in the script: a title card; races where an autopilot drives your car with the HUD on (the countdown against opponents in Småland, the storm in Bohuslän, the high bridge to Öland, the walls of snow on Riksgränsen); shots made with the intro's cameras and a pack of cars (`js/intro.js`: the balloons of Gränna, the ore train in Kiruna, the northern lights in Abisko, the car factory in Trollhättan, the mine in Falun, the suspension bridge in Göteborg, under a steamer on the Göta canal (`boat`: the canal's clock), the torches of Torsby, Christmas Eve in Stockholm, the jump in Arjeplog, a drone over Småland); the menu, whose real buttons are pressed (`taps`, with a dot where they are): the cars, the garage, the tracks, the difficulty and the championship; and an end card with where to play. The captions are in the game's three languages; the lines of the video itself are `TEXT` in the script, the film captions come from the game's `STR`.

The sound is the game's own (engines, countdown, bumps): the page's Web Audio plays into an `OfflineAudioContext` whose clock follows the video, rendered per scene and muxed in as AAC.

It writes, per language (`en`, `nl`, `sv`):

- `docs/store-assets/video/rallyt-promo-<lang>.mp4`: 2560×1440 (2K) at 60 fps, well over a minute (the script stops if the scenes add up to more than `PROMO_MAX`), with sound; and `rallyt-promo-<lang>-silent.mp4`, the same picture without sound (copied, not encoded again), for places that play it muted.
- `rallyt-short-<lang>.mp4` and `-silent.mp4` with `npm run short`: 1080×1920 at 60 fps, under a minute (the script stops if the scenes add up to a minute or more), captions a quarter up from the bottom (in a race above the cars instead, in the sky), above what YouTube lays over a Short; its scenes are `SHORT_SCENES` (without the menu, which covers the car on an upright screen).
- `rallyt-caravan-<lang>.mp4` and `-silent.mp4` with `npm run caravan`: half a minute about the Caravan Race alone, in the same shape as the Short (`CARAVAN_SCENES`), to share by itself.

It needs ffmpeg, and Playwright's Chromium as for `npm test` (`PW_CHROMIUM=/path/to/chrome` uses one you already have). Chromium draws in software here (SwiftShader), so one page takes roughly a second per 2K frame and uses little more than one core; with the scenes side by side a computer with many cores goes many times faster (on 4 threads, 3 at a time took the short from 251 to 114 s; more than the threads gains nothing). The script says how far it is and how long it expects still to take after every scene.

**Options**, set in the environment before the command (`LANGS=nl FPS=30 npm run short`), all of them optional:

| Option | Default | What it does |
|---|---|---|
| `LANGS` | `en,nl,sv` | Which languages, comma-separated; one video (and its silent copy) per language. |
| `FPS` | `60` | Frames per second: 60, 30 or 20 (it must divide 60, because the game always steps at 60; at 30 every frame is two steps). 30 has half the frames, so it takes about half the time. |
| `SCALE` | `2` | The size, as the page's device scale over a fixed layout (1280×720 for the promo, 540×960 for the Short), so the HUD, captions and cards keep their place at every size; see the table below. |
| `QUALITY` | `high` | The game's picture quality: `high` (3D drawn at up to 2× with full shadows, grass and lupins), `mid` (up to 1.5×, lighter shadows, half the grass) or `low` (1×, no shadows or grass). At `SCALE=2` a lower quality draws the 3D smaller and stretches it, while the text stays sharp. |
| `GL` | `swiftshader` | `mesa` draws with the computer's own OpenGL (Linux; needs `libegl1 libgles2 libegl-mesa0 libgl1-mesa-dri`): without a graphics card about one and a half to two times as fast as Chromium's SwiftShader. The workflow uses it. |
| `JOBS` | 3 for every 4 threads, at most 8 | How many scenes are recorded at the same time, each in a browser of its own. More than the computer's threads gains nothing. |
| `SCENE` | (all) | Only this scene (an `id` from `SCENES`, such as `tunnel`), in the first language, as a contact sheet `sheet-<scene>.jpg` (`sheet-short-<scene>.jpg` for the Short) instead of a video: to check a scene quickly. Not committed. |
| `PART`, `PARTS` | (none) | `PART=2/9` records only the second of nine shares of the scenes and keeps them in the folder `PARTS`; `PART=join` makes the videos from that folder once every share is in it. For several computers side by side, as the workflow below does. |
| `PW_CHROMIUM` | Playwright's own | The path of a Chromium that is already installed. |

**Sizes** (`SCALE`):

| `SCALE` | Promo (`npm run video`) | Short (`npm run short`) | Frames to draw |
|---|---|---|---|
| `2` (default) | 2560×1440 (1440p, 2K) | 1080×1920 (Full HD upright) | the most: what YouTube and Play want |
| `1.5` | 1920×1080 (Full HD) | 810×1440 | about half the pixels of `2` |
| `1` | 1280×720 (HD) | 540×960 | a quarter of the pixels: for a quick look |

The time goes mostly into drawing each frame, so fewer frames (`FPS=30`) saves more than a smaller size: a small size still pays a fixed part per frame. For a quick look at the whole video: `FPS=30 SCALE=1`; for the real thing, the defaults.

**On GitHub instead:** the workflow *Make the promo videos* (`.github/workflows/video.yml`) runs only when started by hand: Actions → *Make the promo videos* → *Run workflow*, with which videos (both, the promo, the Short or the one about the Caravan Race), the languages, the frames per second and the size: the same `LANGS`, `FPS` and `SCALE` as above. Drawing takes a second or more per frame there, so the scenes are shared out over about 18 runners at a time (`PART`; free for this public repository): 9 for each video when you ask for the promo and the Short in one language, 3 each for everything in three languages, so start one run per language, one after another, rather than all three at once: the parts stay small, far from the time limit. A last job per video puts its scenes together; the videos come as artifacts of the run (`rallyt-promo-<lang>`, `rallyt-short-<lang>`, each with the silent file too), kept 90 days, and nothing is committed.

Run it again after a visible change to the levels, the cars or the intro, and check the scenes with `SCENE=…` after changing a route: the race scenes start at fixed places on the lap (`at`, a fraction of it).

**YouTube:** one upload per language (the captions are in the picture), linked to each other in their descriptions. Upload the 2K files as they are: YouTube gives a 1440p upload its sharper encoding, also to people who watch at 1080p. Category *Gaming*; *altered or synthetic content*: no, everything is recorded from the game. The YouTube link then goes in the *Promo video* line of that language under [Main store listing](#main-store-listing), and in the README.

**Picture for GitHub** (`docs/store-assets/github/social-preview.jpg`, 1280×640: the feature graphic in GitHub's size; also on top of the README): shown where a link to the repository is shared. Only by hand: the repository's *Settings* → *General* → *Social preview*.

**Pictures for YouTube** (`docs/store-assets/youtube/`, scenes from the game itself, made by hand):

| File | For |
|---|---|
| `banner-duel.jpg` | the channel's banner (2560×1440; name and cars within the middle 1546×423 that every device shows): two neighbours, their cars, Göteborg vs Trollhättan |
| `banner-balloon.jpg` | another banner: Gränna with a balloon |
| `thumbnail-<lang>.jpg` | a promo's thumbnail (1280×720): the blue rally car, free, with your friends |
| `thumbnail-duel-<lang>.jpg` | another one: Göteborg vs Trollhättan |
| `icons/icon-512.png` | the channel's picture |

**The texts for YouTube**, the same story as the intro and the store page (one video per language). The chapters are the scenes' times in `SCENES` (`tools/promo-video.js`): work them out again when those change. The Short takes the promo's title with `#shorts` and the first two sentences.

#### YouTube, the Short about the Caravan Race

English:

```text
Six caravans, one place by the lake 🚐 #shorts

Six caravans, one last place at the campsite by the lake. Everyone pulls one, a strong tow car beats a fast one, and drive too fast and it turns over. In yours: Agda, a hen as stowaway.

▶ Play it free, no ads, no account: https://rallyt.online/

#caravan #rally #sweden #indiegame #browsergame
```

Dutch:

```text
Zes caravans, één plek aan het meer 🚐 #shorts

Zes caravans, nog één plek op de camping aan het meer. Iedereen trekt er een, een sterke trekauto wint van een snelle, en rijd je te hard, dan ligt hij om. In die van jou: Agda, een kip als verstekeling.

▶ Speel gratis, zonder reclame of account: https://rallyt.online/

#caravan #rally #zweden #indiegame #browsergame
```

Swedish:

```text
Sex husvagnar, en plats vid sjön 🚐 #shorts

Sex husvagnar, en enda plats kvar på campingen vid sjön. Alla drar en, en stark dragbil slår en snabb, och kör du för fort välter den. I din: Agda, en höna som fripassagerare.

▶ Spela gratis, utan reklam eller konto: https://rallyt.online/

#husvagn #rally #sverige #indiegame #browsergame
```

#### YouTube, English

Title:

```text
Göteborg vs Trollhättan: two neighbours, one rally through Sweden
```

Description:

```text
Two neighbours in Småland. One swears by the cars of Göteborg, the other by those of Trollhättan. When one buys a new car, the other gets an even newer one. Now they settle it: a rally right through Sweden. Who wins? That is up to you.

▶ Play it free: https://rallyt.online/

Svenska Rallyt is a free rally game, without ads and without an account. Everything in this video is recorded from the game itself.

🏁 Race from the forests of Småland to the end of the road in the far north
🌊 Waves over the road in Bohuslän, an icebreaker in the frozen sea, the ore train in Kiruna
🚗 Cars in the spirit of Swedish classics, and a garage to make them your own
🏆 One race, a championship or the neighbours' rally
👥 Race with your friends over the internet
🗣 In English, Dutch and Swedish

Where to play
In the browser: https://w3nl.github.io/svenska-rallyt/
Android: https://play.google.com/store/apps/details?id=nl.w3nl.svenskarallyt
Linux: https://snapcraft.io/svenska-rallyt

Chapters
0:00 Two neighbours in Småland
0:15 From Göteborg to lake Vättern
0:31 The garage and the bridge to Öland
0:47 Pick a track, up to the far north
1:01 Championship and racing together

This video in other languages
Nederlands: https://youtu.be/ZONAvIwhRic
Svenska: https://youtu.be/0dPqywV8bl4

The game is open source: https://github.com/w3nl/svenska-rallyt
Would you like to support it?
GitHub Sponsors: https://github.com/sponsors/w3nl
Patreon: https://www.patreon.com/w3news

#SvenskaRallyt #RallyGame #Sweden
```

Tags:

```text
svenska rallyt, rally game, free rally game, racing game, browser game, free browser game, sweden, swedish cars, classic cars, göteborg, trollhättan, småland, kiruna, winter rally, ice racing, multiplayer racing game, android racing game, linux game, open source game, indie game
```

Pinned comment:

```text
Göteborg or Trollhättan: whose side are you on? 🇸🇪 Play it free, without an account: https://rallyt.online/
```

Thumbnail: `thumbnail-duel-en.jpg`.

#### YouTube, Dutch

Title:

```text
Göteborg vs Trollhättan: twee buren, één rally door Zweden
```

Description:

```text
Twee buren in Småland. De een zweert bij auto's uit Göteborg, de ander bij die uit Trollhättan. Koopt de een een nieuwe auto, dan haalt de ander een nóg nieuwere. Nu maken ze het uit: een rally door heel Zweden. Wie er wint? Dat beslis jij.

▶ Speel gratis: https://rallyt.online/nl/

Svenska Rallyt is een gratis rallygame, zonder reclame en zonder account. Alles in deze video is opgenomen in het spel zelf.

🏁 Race van de bossen van Småland naar het einde van de weg in het hoge noorden
🌊 Golven over de weg in Bohuslän, een ijsbreker in de bevroren zee, de ertstrein in Kiruna
🚗 Auto's in de geest van Zweedse klassiekers, en een garage om ze naar je eigen smaak te maken
🏆 Eén race, een kampioenschap of de rally van de buren
👥 Race met je vrienden via internet
🗣 In het Nederlands, Engels en Zweeds

Waar speel je het?
In de browser: https://w3nl.github.io/svenska-rallyt/
Android: https://play.google.com/store/apps/details?id=nl.w3nl.svenskarallyt
Linux: https://snapcraft.io/svenska-rallyt

Hoofdstukken
0:00 Twee buren in Småland
0:15 Van Göteborg naar het Vättern
0:31 De garage en de brug naar Öland
0:47 Kies een baan, tot in het hoge noorden
1:01 Kampioenschap en samen racen

Deze video in andere talen
English: https://youtu.be/q6yxE9onCv8
Svenska: https://youtu.be/0dPqywV8bl4

Het spel is open source: https://github.com/w3nl/svenska-rallyt
Wil je het steunen?
GitHub Sponsors: https://github.com/sponsors/w3nl
Patreon: https://www.patreon.com/w3news

#SvenskaRallyt #Rallygame #Zweden
```

Tags:

```text
svenska rallyt, rallygame, rally spel, gratis rallyspel, racegame, racespel, gratis racespel, browsergame, zweden, zweedse auto's, klassieke auto's, göteborg, trollhättan, småland, kiruna, winterrally, racen op ijs, samen racen, android racespel, linux game, open source game
```

Pinned comment:

```text
Göteborg of Trollhättan: aan wiens kant sta jij? 🇸🇪 Speel gratis, zonder account: https://rallyt.online/nl/
```

Thumbnail: `thumbnail-duel-nl.jpg`.

#### YouTube, Swedish

Title:

```text
Göteborg mot Trollhättan: två grannar, ett rally genom Sverige
```

Description:

```text
Två grannar i Småland. Den ene svär vid bilar från Göteborg, den andre vid dem från Trollhättan. Köper den ene en ny bil hämtar den andre en ännu nyare. Nu ska det avgöras: ett rally genom hela Sverige. Vem vinner? Det avgör du.

▶ Spela gratis: https://rallyt.online/sv/

Svenska Rallyt är ett gratis rallyspel, utan reklam och utan konto. Allt i videon är inspelat i själva spelet.

🏁 Kör från Smålands skogar till vägens slut längst i norr
🌊 Vågor över vägen i Bohuslän, en isbrytare i det frusna havet, malmtåget i Kiruna
🚗 Bilar i samma anda som svenska klassiker, och ett garage där du gör dem till dina egna
🏆 Ett lopp, ett mästerskap eller grannarnas rally
👥 Tävla mot dina vänner över internet
🗣 På svenska, engelska och nederländska

Här spelar du
I webbläsaren: https://w3nl.github.io/svenska-rallyt/
Android: https://play.google.com/store/apps/details?id=nl.w3nl.svenskarallyt
Linux: https://snapcraft.io/svenska-rallyt

Kapitel
0:00 Två grannar i Småland
0:15 Från Göteborg till Vättern
0:31 Garaget och bron till Öland
0:47 Välj en bana, ända upp i norr
1:01 Mästerskap och att köra tillsammans

Videon på andra språk
English: https://youtu.be/q6yxE9onCv8
Nederlands: https://youtu.be/ZONAvIwhRic

Spelet har öppen källkod: https://github.com/w3nl/svenska-rallyt
Vill du stödja det?
GitHub Sponsors: https://github.com/sponsors/w3nl
Patreon: https://www.patreon.com/w3news

#SvenskaRallyt #Rallyspel #Sverige
```

Tags:

```text
svenska rallyt, rallyspel, gratis rallyspel, bilspel, racingspel, gratis bilspel, webbläsarspel, sverige, svenska bilar, klassiska bilar, veteranbilar, göteborg, trollhättan, småland, kiruna, vinterrally, isracing, tävla mot vänner, android bilspel, linux spel, öppen källkod
```

Pinned comment:

```text
Göteborg eller Trollhättan: vem håller du på? 🇸🇪 Spela gratis, utan konto: https://rallyt.online/sv/
```

Thumbnail: `thumbnail-duel-sv.jpg`.

The support links are not in Google Play's texts: Play wants money for an app to go through its own billing, so the Android app does not show them either (they are the same as `.github/FUNDING.yml`).

As everywhere: no real brand names in the pictures, titles or descriptions.
