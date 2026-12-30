# Snap Store: store listing and artwork

The page itself: <https://snapcraft.io/svenska-rallyt>. What the Snap Store's page for Svenska Rallyt asks for, ready to copy and upload: <https://snapcraft.io/svenska-rallyt/listing> (*My snaps → svenska-rallyt → Listing*). How the snap is built and uploaded, and the name registered: [`linux.md`](linux.md#the-snap-store-once). The Snap Store has one listing, in English; the game itself still starts in the player's own language.

## The pictures

All in [`docs/store-assets/snap/`](store-assets/snap/), made by `npm run store` along with Google Play's (see [store-listings.md](store-listings.md#making-the-artwork-again)):

| Listing field | File | Size (the store's limits) |
|---|---|---|
| Icon | `icon.png` (a copy of `icons/icon-512.png`) | 512×512 PNG (256 to 512 px square, at most 256 kB) |
| Banner | `banner.jpg` (the two neighbours, the icon, the name and the tagline) | 1920×640 JPEG (3:1, at most 2 MB) |
| Screenshots | `screenshot-1-menu.jpg` … `screenshot-5-riksgransen.jpg` | five of 1920×1080 JPEG (at most five, each at most 2 MB) |

The screenshots are five of the English ones for Google Play, in this order: the menu with the track and car picker (Gränna), past the two neighbours in Småland, a race against opponents, Abisko (polar night, northern lights), Riksgränsen (midnight sun between walls of snow). `npm run check` checks their sizes.

## The texts

**Title** (at most 40 characters)

```text
Svenska Rallyt
```

**Summary** (at most 78 characters; the same as `summary` in `linux/electron-builder.json`, which goes into the snap itself)

```text
Two feuding neighbours, one rally through Sweden
```

**Description** (at most 4096 characters)

```text
In Småland, two neighbours live side by side. One swears by the cars of Göteborg, the other by those of Trollhättan. When one buys a new car, the other gets an even newer one. Now they settle it: a rally right through Sweden. Who wins? That is up to you.

Drift a classic rally car along winding roads past red cottages, birches, pines, lakes, moose and reindeer, from a summer evening to the polar night. Race on your own, against computer opponents or in live multiplayer with your friends.

**Tracks across Sweden, each its own landscape**

* Småland: green meadows, blue lakes with jetties, midsummer poles and Swedish flags.
* Värmland: a snowy road and frozen lakes you can drift across on the ice.
* Jämtland: a gravel road over the fells, across a mountain river, past herds of reindeer.
* Abisko: a polar night under the stars and the northern lights, with only your headlights to see the road.
* Höga Kusten: a steep coast by the sea, two tunnels through the rock and a hard sea wind.
* Göta kanal: locks, lifting bridges and a steamer that sails over the road.
* Riksgränsen: the midnight sun between high walls of snow.
* Haparanda: over the frozen sea beside an icebreaker.
* And more: down into a copper mine, across the long bridge to Öland, through the mist on Fårö, along a stormy coast at night, and new ones on the way.

**A garage full of cars, each with its own character**

From the small, forgiving Lodjur to turbo estates that do 250 km/h. Every car has its own top speed, acceleration, grip, steering and weight. The cars are original designs in the spirit of classic Swedish rally cars.

**Real drifting and natural collisions**

Brake before the bend, accelerate through it, and tap the handbrake to swing the rear out round a hairpin. Gravel, grass, snow and ice each grip differently. A tree stops you hard, a snowbank swallows your speed, a snowman or a hay bale is simply knocked over, and every bump leaves its dents.

**Race together**

Make a room, share the code or the link, and race your friends live on the same track: on computers, phones and tablets together, directly from device to device. Too few players? Fill up the grid with computer opponents.

**Earn points, build your car**

A co-driver calls the bends ahead. Race your own ghost car, dare a friend with it, or drive the Neighbours' Rally right through Sweden, in a newer car on every stage, with a map and a narrator to show where you are going. Every race you finish pays points to spend in the garage on tyres, engine tuning, a spoiler or paint. Or save up for a caravan: drive calmly, or it sways and turns over. Every car is free, and points come only from racing, never from money.

**Play your way**

Keyboard or a game controller with analogue gas and brake (connect it once with `snap connect svenska-rallyt:joystick`). Three cameras, a picture quality to suit your computer, Swedish folk music. In English, Dutch and Swedish.

Plays offline too. No ads, no in-app purchases, no account. Free and open source (GPL-3.0).
```

**Video** (a YouTube link)

```text
https://www.youtube.com/watch?v=q6yxE9onCv8
```

## The other fields

- **Category:** *Games* (primary). **Secondary:** none.
- **License:** `GPL-3.0-or-later`.
- **Website:** `https://rallyt.online/`
- **Contact:** `mailto:w3n@w3news.org`
- **Source code:** `https://github.com/w3nl/svenska-rallyt`
- **Issues:** `https://github.com/w3nl/svenska-rallyt/issues`
- **Donations:** `https://github.com/sponsors/w3nl` and `https://www.patreon.com/w3news` (as `.github/FUNDING.yml`; `donation` in `snapcraft.yaml` too).
- **Public metrics:** on if you like; they show only counts per country and version.
- The snap already carries the title, the summary, a short description and the icon (`linux/electron-builder.json`). What is filled in on the listing page is what the store shows.
