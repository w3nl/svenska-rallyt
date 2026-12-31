// @license magnet:?xt=urn:btih:1f739d935676111cfff4b4693e3816e664797050&dn=gpl-3.0.txt GPL-3.0
// Svenska Rallyt: the journey of the neighbours' rally. Before each stage (cup.js) a card shows where in Sweden the rally
// goes next: a map with the stages, the way from the last one drawn to the next, the place, how far and which way, and
// which car each of the two neighbours drives now, with the story of the stage. The caravan race has the same card, with
// its own story (van_<level>), a picture of the caravans on that track and who is ahead of you. The narrator says where and which cars
// (SETTINGS.narrator), in recordings of their own (vendor/voice/trip-…), only fetched for this.
// The outline of Sweden is Natural Earth 1:10m (public domain), through world-atlas, the same as on the promo page
// (w3nl/svenska-rallyt-promo, src/sweden.json): x = (lon − lon0) · squeeze · k, y = (lat0 − lat) · k.
const SWEDEN = {"box":[128,284],"lon":10.6,"lat":69.3,"k":20,"squeeze":0.462};
SWEDEN.d = "M92.6 5.3L95.3 6.4L95.2 8.1L96.8 8.6L98.9 10.9L99.9 11L100.4 12.3L102.7 13.6L102.9 14.3L104.6 14.6L105.7 16.2L108.8 16.6L111.4 17.5L112.2 18.3L112.8 18.1L115.9 21.3L116 23.4L117.4 23.1L118.1 25L120.7 27L119 28.7L119.7 34.2L118.6 36.3L119 37.1L120.1 36.9L121.7 37.6L121.9 39.2L121.4 40.2L120.2 40.8L120 42.9L123.8 49.9L122.8 51L122.7 54.7L120.6 56.8L120.7 59.7L121.3 61.9L123 63L124 65L125.3 69.5L124.1 69.8L123.1 70.8L122.6 70.1L121.8 70.1L121.4 69.4L120.3 70.1L118.9 69.3L118.5 70.7L118 69.5L117.3 70.1L116.4 69.5L116.8 70.6L115.5 71.9L115 70.8L113.3 70.1L112.6 68.7L111.4 67.8L111.8 69.9L111.5 70.9L111.1 70.2L110.1 70.5L110.1 69.5L109.1 68.7L108.3 69.3L108.7 69.8L108.3 69.9L108.7 70.8L108.3 71.3L107.3 70.8L108.7 71.7L108.9 72.5L108.5 72.7L107.9 72L108 73.4L107.1 73.5L108.1 73.8L108.2 72.6L108.8 73.3L108.4 73.9L109.1 74.4L109.1 75.1L105.8 73.7L103.2 71.4L103.9 72.8L107.2 75L105.9 75.7L104 75.3L105.6 76.7L105.3 77.5L104.8 76.9L104.7 77.9L102.2 78.1L101.7 77.6L101.1 77.8L101.6 78.2L100.6 78.1L100.2 78.9L102.6 80.3L101.9 81.2L101.1 81.1L99.3 78.6L98.7 79L100 79.8L101.7 82.6L101.8 83L101.1 83.3L101.5 84.6L100.5 84.7L100.8 85.6L100 85.7L99.6 86.8L98.3 86.9L97.8 89.3L97.1 89.5L96.7 88.8L96.4 89.3L97 90.3L98.9 90.6L98.2 91.1L99 92L98.9 92.7L97.4 91.4L97.2 92.3L98.2 92.8L99.4 94.6L99.6 93.9L100.3 94.7L100.6 94.3L101.1 95.4L100.4 95L99.3 95.4L99.8 95.9L100.5 95.7L100.6 96.9L101.5 96.4L101.7 97L99.5 99.4L99 98.7L99.2 99.7L98.4 99.8L95.8 103L95.1 106.3L94 108.6L93.1 109.2L93.2 110L92.5 109.6L91.9 110.5L91.5 109.6L90.7 110.6L90.5 112.4L89.8 110.9L89.7 112.9L89.5 111.3L89.1 113L88 113.1L87.5 112.7L87.1 113.9L85.8 113.9L84.6 115.5L84.8 116.7L84.1 117.3L83 115.6L81.7 114.8L81.8 115.8L82.5 116.3L81.9 116.6L82.4 117.7L80.8 116.3L81.1 117.1L80.2 116.8L80 119.4L78.8 119.8L78.7 121.3L78.1 120.8L78 121.2L78.6 121.6L78.1 122.4L76.6 120.5L76.4 121L75.3 120.8L76.6 122.1L75.5 122.6L75.3 121.9L76 121.6L74.8 121.5L75.3 122.9L73.6 122.4L74.4 123.7L73.5 123.7L72.8 125.6L72.1 124.9L72.4 125.7L71.6 125.2L70.6 126L73.2 126.2L73.7 126.8L72.1 126.7L72.5 127.4L73.2 127.5L73.1 127.9L72.1 127.8L72.8 128.5L71.9 129.3L70.9 128.3L70.3 128.6L70.3 129.3L71 129.2L70.2 130.5L70.1 129.8L69.7 130.6L68.5 130.1L69.7 129.6L69.1 128.9L67.8 129.7L67.7 127.7L67.3 127.8L66.8 126L65.5 126.1L67 127.6L67.3 129.7L68.3 131.4L68.3 132.8L67.2 132.6L69 134.1L68.1 134.8L67.8 133.7L66.9 136.2L65.3 136.2L65.7 137.3L64.2 137L63.1 135.2L62.2 136.2L62.6 139.3L63.3 139.6L63.4 140.5L65.2 141.4L64.2 142L64.4 141.4L63.8 141.6L63.1 145.5L63.4 145.9L62.3 147.3L62.2 149.5L62.9 149.6L62.7 151.4L63.6 151.3L63.9 151.7L63.7 153.3L63.1 153.2L62.2 151.6L62.4 152.4L61.6 151.6L60.4 151.5L61.5 152.5L60 153.3L61.4 153.8L59.9 153.7L60.5 154.1L59.6 154.3L60.8 154.8L59.9 155L60.7 155.5L60.3 155.7L60.7 156L60.7 157.2L61.2 157L60.7 157.7L60.4 157.2L60.1 158L61.7 159.7L60.5 159.4L61.4 160.3L60 159.6L61.1 161.3L60.5 161.9L60.5 163.7L61 163.9L60.6 165.6L61.4 165.8L60.7 166.2L60.6 166.9L62.2 170.7L60.8 172.1L62.5 173L62.3 173.6L64.6 173.2L65.2 173.8L64.7 174.3L65.3 175.9L66 176L65.9 175.3L66.7 174.3L68.1 174.2L68.1 175.8L70.8 178.4L70.3 178.9L70.6 179.5L71.1 178.9L72.3 179L72.8 180L72.3 180.3L73.9 181.2L72.1 180.8L71.3 179.6L72.5 181.8L72 181.4L72.3 182.1L73.1 182.9L73.5 182.5L73.7 184.5L73.7 183.1L75 183.5L75.7 185.9L75.3 184.4L75.8 183.6L76.7 187.1L77.9 188.4L78.3 188.1L77.9 189.3L76.6 187.4L76.9 189L75.1 190.6L78 190.3L78.3 191L77.2 191.6L76.8 190.9L75 192.5L74.8 193L75.2 193L74.8 193.6L74.5 193.3L74.6 194L71.9 196.5L70.9 196.5L71.2 198.1L69.9 197.6L70.3 197.6L70.1 196.8L69.4 196.9L69 198L68.5 197.8L69.7 199.2L69.3 199.5L70.4 199.6L71.3 198.5L72.7 199.3L72.5 198.1L73 198.1L72.3 197.3L72.9 197.3L74.3 199.4L73.2 200L71.8 199.9L71.6 199.3L70.9 199.7L71 200.8L72.3 202.1L71.3 201.6L72.4 202.9L68.5 205.1L67.4 208.8L66.3 206.8L66.3 208.4L66.2 203.6L65.6 204.9L65.2 202.6L64.5 206.9L64.9 207.6L64.1 208L64.6 208.8L63.3 208.1L63.6 210L62.2 209.9L62.4 211L61.7 211.4L60.3 211.2L59.9 210.7L59.4 211L60.5 212.1L60 212.8L58.9 212.3L58.7 212.6L59.5 213.2L58.4 213.5L52.1 212.6L52.3 213.3L51.6 213.3L52.5 213.7L53 213.2L53.5 214.2L54 213L56.8 214.2L56.8 213.7L57.2 213.8L57.6 215.4L58.6 216.2L56.8 217.4L53.7 216.4L56.4 217.8L57.1 219.2L55.7 218.9L56.4 220L57.3 219.5L56.4 220.4L57.5 221.8L57.1 223.4L55.6 222L56.7 224.3L56.3 224.8L56.9 225.5L56.4 226L55.7 225.4L56.7 226.6L57 228.2L56.2 227.6L56.1 228.2L55.6 228.1L55.5 227.4L55.9 227.6L54.7 226L54.6 226.6L55.4 227.3L55.2 228.1L54.2 228L56.4 231L53.8 228.1L56.4 231.7L56.4 232.2L55.2 231.8L55.7 233.4L55.1 234.1L54.7 233.5L54.7 234.7L55.7 234.9L56.3 236.6L55.8 237.2L56.1 237.7L55.7 238.4L55 238.4L55.1 239.6L54.2 240.5L54.2 242.5L55.3 245.1L54.8 244.7L54.5 245.2L54 244.9L54.2 247L53.7 250L54.3 250.5L53.2 250.7L53.2 252.9L52.2 253.2L50.3 260.9L48.5 264.3L47.9 263.9L48.3 262.8L47.4 262.8L46.6 262.1L46.1 262.8L46.1 261.8L45.1 262.9L44.4 262.4L44 263.2L43.4 263.1L43.4 262.2L42.4 262.9L41.5 262.8L41.4 262.2L41.1 262.9L40.2 262.5L39.1 263.2L38.1 262.6L37.7 263.7L38.5 265.4L38 266L37.1 265.8L37 264.8L36 265.2L33.3 269.6L33.2 271.5L34.8 275.1L33.1 278.2L30.5 277.3L28.1 277.6L25.7 279.1L22 277.9L20.6 278.3L20.9 277.3L21.5 277.6L22.1 277L21.4 275L22.7 272.1L21.5 271L21.5 269.3L20.5 268.3L17.1 259.9L19.5 261.6L20.5 261.3L20.6 260.4L18.7 257.6L19.5 256.7L21.2 256.9L21.6 255L21 253L19.7 253.1L18.5 249.6L16.2 247.5L16.1 245.7L15 244.1L14.8 242.3L14.3 242.2L14.7 241.7L13.9 241.3L14.4 241.1L13.8 241L14.3 239.8L13.4 239L13.9 238.1L13.5 238.1L13.4 236.7L12.7 239.1L12 238.1L12.2 233.6L11.7 233.8L11.4 232.8L12.2 231.9L10.2 232L11.2 230.4L9.7 229.2L10.7 228L11 224L11.9 221.7L11.2 220L11.8 219.4L10.4 219.5L8.4 221.1L8.7 219.3L9.9 217.6L9.5 217.4L9.2 218L8.8 216.8L8.5 219.3L7.4 220.7L7.6 218.2L6.9 219.1L7.6 217.2L6.8 218.6L5.7 219.1L5.6 217.6L6.4 216.6L5.9 215.8L6.4 214.4L5.3 211.6L5.9 209.8L5.5 207.6L4.7 206.9L5.4 206.2L4.8 205.8L5.5 204.4L6.7 204L7.8 206.2L7.9 208.1L8.8 208.3L9.8 207.6L11.2 201L9.9 193.9L11.9 191.9L11.5 188.6L12.4 187.9L14.3 188L17.4 184.4L17.8 182.8L17.5 179.8L18.5 177.6L18.4 175.7L16.2 170.1L15.3 166L17.7 165L19.4 165.1L21.2 159L18.6 155L16.8 154.3L14.4 151.5L15.8 140.3L13.8 134.3L14.4 131.8L13.8 127.9L15 126L12.9 120.2L15 116.5L14.5 114.1L19.9 106.2L22 104.8L24.4 104.2L31.1 105.8L32.8 102.6L32.3 96.7L28.1 94.3L34.3 84.3L34.9 81.2L36.2 79.6L36.6 72L37.4 69.9L36.4 63.5L41.2 62.9L45.1 60.5L44.6 56.2L46.8 54L50.3 48.3L53.6 45.3L54 42L51.1 37.6L51.6 36.1L54.4 34.9L55.5 33.1L57.1 28.1L61.2 25.2L62.1 23.9L67.7 26.5L70.1 22L69.6 18.1L70 15.3L72.4 14.5L74.3 16L78 15.9L86.2 19L87 18.7L89.1 16.5L86.5 15.2L89.1 12.8L90.1 9.9L90 7.8L87.8 5.5L92.6 5.3ZM60.3 239.6L59.5 240.6L59.6 242.1L58.2 245.3L58.5 245.7L57.6 249.5L57 250L54.9 259.9L53.9 261.6L53.8 254.3L55.6 248.6L56.7 247.9L58.8 239.9L59.6 238.8L60.3 239.6ZM78 228.6L78.4 229.5L77.5 229.9L77.1 231.4L75.8 231.3L75.4 233.7L75.9 233.8L75.5 236.5L76.8 237.2L76.9 238.2L75.5 238.7L74.5 240.1L75 241.1L72.1 243.1L72 243.5L72.6 243.5L71.7 244.1L71.5 245.4L72.1 245.9L70 247.8L70.2 245.7L71.1 244.1L70.2 244.7L70.5 243.3L69.3 240.8L70 238.4L69.6 235L72.7 229.9L74 229.3L74.8 227.6L75.8 229.5L76.2 227.7L76.8 227.6L76.8 228.2L77.7 227.8L78 228.6ZM80.1 226.5L80.7 226.8L79.1 227.5L78.7 229L77.9 227.9L78.4 226.6L80.1 226.5ZM10.5 224.8L10.3 226.2L10.1 225.7L9.6 227L8.6 227L8.5 226L9 225.9L8.4 225.7L8.4 225.1L10.5 224.8ZM11.1 221.4L11.1 223.5L10.2 224L9.1 223.5L8.5 224.3L8 223.9L7.9 224.6L7.5 223.1L8.6 221.7L9.8 221.2L9.9 220.3L10.5 220.3L11.1 221.4ZM80.7 218.6L79.9 219.1L79.3 218.1L80.7 218.6ZM72.4 200.8L71.6 200L74 200.8L73.2 200.6L73.5 201.5L72.4 200.8ZM73.5 179.5L72.1 178.6L72 175.8L73.5 179.5ZM94.6 110.6L95.2 110.1L94.9 110.9L94.6 110.6ZM72.9 204.1L71.9 205.9L71.9 204.4L72.7 203.6L72.9 204.1ZM75.7 200.1L75.6 200.9L75.1 200.8L75.7 200.1ZM74.6 199.2L74.3 198.6L74.8 198.5L75.3 199.4L74.7 200L74.6 199.2ZM69.4 198.3L70.7 198.7L69.9 199.2L69.4 198.3ZM76.9 197.3L76.4 197.8L76.4 197.2L76.9 197.3ZM74.4 195.9L73.5 197.5L73.1 196.2L73.5 196.4L74.2 195L75.2 195.2L74.4 195.9ZM77.4 193.3L76.3 194.3L77 193L77.4 193.3ZM76.3 194L75.4 194.5L76.9 192.9L76.3 194ZM77.6 189.8L77.3 190.3L76.5 190.1L77.2 188.7L77.6 189.8ZM75.1 182.1L75.2 181.7L75.8 182.8L75.1 182.9L75.1 182.1ZM47.2 263.7L47 264.5L46.6 263.9L47.2 263.7ZM58.1 219.3L57.6 219.5L57.2 218.2L57.9 218L57.6 218.7L58.1 219.3ZM71.4 206.6L71.3 207.5L70.3 207.9L70.5 207.1L71.4 206.6ZM70.2 205.8L69.7 205.9L69.6 206.7L68.9 206.8L69.3 205.5L70.2 205.8ZM65.7 206.1L65.5 208L64.9 206.7L65.1 204.8L65.7 206.1ZM69.5 132.3L68.6 132.3L68.8 130.9L69.9 131.1L69.5 132.3ZM95.1 110.9L95.6 110.5L95.5 111.7L94.8 112.3L95.1 110.9ZM109.1 76.9L108 77.4L108 76.9L109.1 76.9ZM106.7 77.4L106.9 76.5L107.5 77.6L106.7 77.4ZM107.3 75.9L107 75.2L107.4 75.1L108.6 76.1L107.9 75.7L107.9 76.4L107.3 75.9ZM110.7 74.3L111.3 74.2L110.8 74.9L110.3 74.6L110.7 74.3ZM114.2 71.7L114.3 72.6L113.5 71.6L113.9 71.2L114.2 71.7ZM121.9 70.9L121.4 72.1L120.9 71.1L121.9 70.9ZM112.2 71.7L112.2 70.6L112.8 71.7L112.2 71.7Z";
// Where each level lies in Sweden: [latitude, longitude] (as on the promo page). A new level needs a line here.
const PLACES = {
  smaland: [57.1, 14.4], goteborg: [57.7, 11.97], trollhattan: [58.28, 12.29], bohuslan: [58.4, 11.3], dalsland: [58.95, 12.2],
  gotakanal: [58.48, 15.53], granna: [58.02, 14.47], osterlen: [55.55, 14.2], oland: [56.75, 16.65], gotland: [57.35, 18.45],
  faro: [57.95, 19.2], stockholm: [59.33, 18.07], roslagen: [59.95, 18.75], dalarna: [60.95, 14.6], falun: [60.6, 15.63],
  varmland: [59.6, 13.4], torsby: [60.14, 13.0], hogakusten: [62.95, 18.5], jamtland: [63.0, 13.9], tannforsen: [63.44, 12.74],
  stekenjokk: [65.1, 14.45], arjeplog: [66.05, 17.89], haparanda: [65.83, 24.1], kiruna: [67.86, 20.22], abisko: [68.35, 18.83], riksgransen: [68.43, 18.13]
};
// The neighbours' cars are called after Swedish animals; what those are called in English and Dutch
const ANIMALS = {
  Igelkott: ["hedgehog", "egel"], Uggla: ["owl", "uil"], "Räv": ["fox", "vos"], Fasan: ["pheasant", "fazant"], Vildsvin: ["wild boar", "wild zwijn"],
  "Örn": ["eagle", "arend"], Svan: ["swan", "zwaan"], Gulsparv: ["yellowhammer", "geelgors"], "Bäver": ["beaver", "bever"], "Grönfink": ["greenfinch", "groenling"],
  Ejder: ["eider", "eidereend"], Vessla: ["weasel", "wezel"], Groda: ["frog", "kikker"], Lodjur: ["lynx", "lynx"], "Mård": ["marten", "marter"],
  Hjort: ["deer", "hert"], "Tjäder": ["capercaillie", "auerhoen"], Varg: ["wolf", "wolf"], Fiskgjuse: ["osprey", "visarend"], Svala: ["swallow", "zwaluw"],
  "Björn": ["bear", "beer"], "Järv": ["wolverine", "veelvraat"], "Säl": ["seal", "zeehond"], "Duvhök": ["goshawk", "havik"]
};
const TRIP_DRAW = 2.2; // seconds the way to the next stage takes to draw

// a place on the map: [x, y] in the outline's own units
function tripSpot(key) {
  const p = PLACES[key]; if (!p) return null;
  return [(p[1] - SWEDEN.lon) * SWEDEN.squeeze * SWEDEN.k, (SWEDEN.lat - p[0]) * SWEDEN.k];
}
// how far as the crow flies (km, rounded to ten) and which way (0 north, 1 north-east … 7 north-west)
function tripLeg(from, to) {
  const a = PLACES[from], b = PLACES[to], R = Math.PI / 180;
  const dLat = (b[0] - a[0]) * R, dLon = (b[1] - a[1]) * R, m = Math.cos((a[0] + b[0]) / 2 * R);
  const km = 6371 * 2 * Math.asin(Math.sqrt(Math.sin(dLat / 2) ** 2 + Math.cos(a[0] * R) * Math.cos(b[0] * R) * Math.sin(dLon / 2) ** 2));
  const dir = (Math.round(Math.atan2(dLon * m, dLat) / (Math.PI / 4)) + 8) % 8;
  return { km: Math.max(10, Math.round(km / 10) * 10), dir };
}
// what the card says and the narrator reads, for stage k (0 …) of these stages, driven for this town
function tripLines(stages, k, town) {
  const to = stages[k], from = stages[k - 1];
  const head = t("tripHead", { k: k + 1, n: stages.length, to: LEVELS[to].name }), leg = k && tripLeg(from, to);
  const where = !k ? t("tripFirst") : t("tripOn", { from: LEVELS[from].name, km: leg.km, dir: t("tripDir" + leg.dir) });
  if (!town) return { head, where, cars: t("van_" + to) }; // the caravan race: the story itself is read
  const other = duelOther(town), d = cupRoad("duel", town).indexOf(to), mine = CARS.find((c) => c.name === DUEL[town].cars[d]), his = CARS.find((c) => c.name === DUEL[other].cars[d]);
  const cars = t("tripCars", { a: DUEL.goteborg.cars[d], b: DUEL.trollhattan.cars[d] }); // the same for both, so recorded once
  return { head, where, cars, mine, his };
}
// the narrator's lines of every stage, for voiceLines() in codriver.js (so that `npm run voice` records them)
function tripVoice() {
  const all = [];
  for (const town in DUEL) {
    const stages = cupRoad("duel", town);
    stages.forEach((_, k) => { const l = tripLines(stages, k, town); all.push(l.head + " " + l.where, l.cars); });
  }
  return all;
}
// and those of the caravan race, in files of their own (vendor/voice/van-…)
function vanVoice() { const s = CUPS.caravan.stages; return s.flatMap((_, k) => { const l = tripLines(s, k); return [l.head + " " + l.where, l.cars]; }); }

let cupTrip = false; // the card is shown in the championship's panel instead of the overview
function openTrip() { cupTrip = true; refreshCup("tripGo"); const run = cupRead().run; if (cupTale(run)) tripSay(run); }
function closeTrip() { cupTrip = false; if (typeof coHush === "function") coHush(); refreshCup("cupGo"); }
// (Back, its button or Esc, goes from the card to the overview: closeTrip() from main.js)
function tripSay(run) {
  if (typeof coSpeak !== "function" || !SETTINGS.narrator) return;
  const k = run.done.length, l = tripLines(run.stages, k, run.town);
  coHush(); if (typeof voiceReady === "function") voiceReady(run.town ? "trip" : "van");
  coSpeak([l.head + " " + l.where, l.cars], typeof NARRATE_RATE === "number" ? NARRATE_RATE : 1);
}
// the map: Sweden, the stages on their way north, the way done in yellow, the next leg drawn as you look
function tripMap(run) {
  const k = run.done.length, at = run.stages.map(tripSpot), xy = (p) => p[0].toFixed(1) + "," + p[1].toFixed(1);
  const [w, h] = SWEDEN.box, done = at.slice(0, k + 1), to = at[k], from = at[k - 1];
  const leg = from ? `M${xy(from)}L${xy(to)}` : "", calm = SETTINGS.calm;
  const label = (p, name, cls) => { const left = p[0] > w * 0.55; return `<text class="${cls}" x="${(p[0] + (left ? -6 : 6)).toFixed(1)}" y="${(p[1] + 2.4).toFixed(1)}" text-anchor="${left ? "end" : "start"}">${esc(name)}</text>`; };
  return `<svg id="tripMap" viewBox="-4 -4 ${w + 8} ${h + 8}" role="img" aria-label="${esc(t("tripMap"))}">` +
    `<path class="land" d="${SWEDEN.d}"/>` +
    `<polyline class="route" points="${at.map(xy).join(" ")}"/>` +
    (k > 1 ? `<polyline class="been" points="${done.slice(0, k).map(xy).join(" ")}"/>` : "") +
    (leg ? `<path class="leg" pathLength="1" d="${leg}"/>` : "") +
    at.map((p, i) => `<circle class="${i < k ? "past" : i === k ? "next" : "stop"}" cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="${i === k ? 4.5 : 2.4}"/>`).join("") +
    (from && !calm ? `<circle class="car" r="2.6"><animateMotion dur="${TRIP_DRAW}s" fill="freeze" path="${leg}"/></circle>` : "") +
    (from ? label(from, LEVELS[run.stages[k - 1]].name, "from") : "") + label(to, LEVELS[run.stages[k]].name, "to") + "</svg>";
}
// one neighbour and his car: who, the car's name and year, and (where there is room) what it can do
function tripCar(who, town, car, me) {
  const a = ANIMALS[car.name], animal = a && LANG !== "sv" ? ` <small>${esc(t("tripAnimal", { animal: a[LANG === "nl" ? 1 : 0] }))}</small>` : "";
  return `<div class="tripCar${me ? " me" : ""}"><span>${esc(who)} · ${esc(FEUD_TOWNS[town])}</span><b lang="sv">${esc(car.name)}</b> <i>${car.year}</i>${animal}` +
    `<em>${car.kmh} km/h · ${num(car.t100)} ${esc(t("tripTo100"))}</em></div>`;
}
// how far this stage is: from start to finish, or its laps (a long lap twice, as raceLaps() in main.js) and all of them
function tripLen(key, tow) {
  const m = typeof roadLen === "function" ? roadLen(key) : 0; if (!m) return "";
  const laps = LEVELS[key].stage ? 1 : tow || m > CUP_LONG ? 2 : LAPS, km = (x) => num(x / 1000, 1);
  return " · " + (laps > 1 ? t("tripLaps", { n: laps, km: km(m * laps) }) : t("tripKm", { km: km(m) }));
}
// the two cars of this stage side by side on its road, Göteborg's on the left (icons/rally/, made by tools/scenes.js)
const tripPic = (key) => "icons/rally/" + key + ".webp";
// the caravan race: a moment of it on that track (icons/caravan/, also made by tools/scenes.js)
const vanPic = (key) => "icons/caravan/" + key + ".webp";
// your car with how well it pulls, and once there are points whoever leads, or is right behind you
function vanPair(run) {
  const def = CARS.find((c) => c.name === cupCar(run)), n = towStars(def), table = cupTable(run), foe = table.find((r) => !r.me);
  const one = (who, car, small, me) => `<div class="tripCar${me ? " me" : ""}"><span>${esc(who)}</span><b lang="sv">${esc(car)}</b><small>${small}</small></div>`;
  return one(playerName() + " (" + t("you") + ")", def.name, "★".repeat(n) + "☆".repeat(5 - n), true) +
    (run.done.length ? one(t(table[0].me ? "vanNext" : "vanFirst") + " · " + foe.name, foe.car, t("cupPts", { n: foe.pts }), false) : "");
}
function tripCard(run) {
  const k = run.done.length, key = run.stages[k], L = LEVELS[key], l = tripLines(run.stages, k, run.town), other = run.town && duelOther(run.town);
  const me = run.town && tripCar(playerName() + " (" + t("you") + ")", run.town, l.mine, true), him = run.town && tripCar(DUEL[other].name, other, l.his, false);
  const pair = !run.town ? vanPair(run) : run.town === "goteborg" ? me + him : him + me;
  return `<div id="tripCard"${run.town ? "" : ' class="van"'}>${tripMap(run)}<div class="tripText">` +
    `<small class="tripStage">${esc(t("cupStage", { k: k + 1, n: run.stages.length }))}${tripLen(key, !run.town)}</small><h2>${esc(L.name)}</h2>` +
    `<p class="tripWhere">${esc(l.where)}</p>` +
    `<figure class="tripCars"><img src="${run.town ? tripPic(key) : vanPic(key)}" alt="${run.town ? esc(l.mine.name + ", " + l.his.name) : ""}" onerror="this.hidden=true"><figcaption>${pair}</figcaption></figure>` +
    `<p class="tripTale">${esc(run.town ? duelText(run) : vanText(run))}</p></div></div>` +
    `<button class="start" id="tripGo">${t("tripGo")}</button>`;
}
// @license-end
