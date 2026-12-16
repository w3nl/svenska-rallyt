// @license magnet:?xt=urn:btih:1f739d935676111cfff4b4693e3816e664797050&dn=gpl-3.0.txt GPL-3.0
// Svenska Rallyt: the seasons (tracks) and the cars.

// grip / max are per surface: 0 road, 1 verge, 2 terrain, 3 ice (a frozen lake in winter)
const THEMES = {
  sommar: {
    sky: 0xa8d8f0, fog: [120, 380], hemi: [0xffffff, 0x5d7f3e, 0.5], sun: [0xfff0d0, 0.72],
    ground: 0x78b04f, berm: 0xcdb489, road: 0x6f6d72, mark: 0xf5f2ea, dust: 0xd8c39a,
    grip: [7, 4.5, 3, 1], max: [1, 0.78, 0.55, 0.5], seed: 11, winter: false,
    track: (a) => 160 + Math.sin(a * 3) * 48 + Math.cos(a * 2 + 1) * 32 + Math.sin(a * 5) * 14
  },
  vinter: {
    sky: 0xd3dde8, fog: [70, 260], hemi: [0xeef4ff, 0x9aa6b4, 0.48], sun: [0xfff2e0, 0.5],
    ground: 0xe6ecf3, berm: 0xf6f8fb, road: 0xa39a90, mark: 0x7d7369, dust: 0xffffff,
    grip: [3.6, 2.8, 2.2, 0.7], max: [0.95, 0.75, 0.55, 0.9], seed: 29, winter: true,
    track: (a) => 150 + Math.sin(a * 2 + 0.5) * 42 + Math.cos(a * 3) * 36 + Math.sin(a * 6) * 10
  },
  // The mountains (Jämtland, late summer): a gravel road that climbs and drops, snow-capped fells all round,
  // a mountain river under two wooden bridges, mountain birches and reindeer.
  fjall: {
    sky: 0x96c8ee, fog: [220, 820], hemi: [0xffffff, 0x63774a, 0.52], sun: [0xfff4dc, 0.78],
    ground: 0x7b9a4e, berm: 0xb5a586, road: 0x9c8b72, mark: 0x7f6f58, dust: 0xcdbb95,
    grip: [5.6, 4.2, 3, 1], max: [0.97, 0.78, 0.55, 0.5], seed: 47, winter: false,
    track: (a) => 165 + Math.sin(a * 2 + 1.2) * 44 + Math.cos(a * 3 + 0.4) * 30 + Math.sin(a * 5 + 2) * 14,
    // extras: rise(u) is the road's height in metres along the lap (u 0…1), hills the height of the hills beside
    // the road, peaks of the mountains far away, river { a angle, off offset, w half-width, bridge style }
    rise: (u) => 11 * Math.sin(u * Math.PI * 4 + 0.6) + 6 * Math.sin(u * Math.PI * 6 + 2.1),
    hills: 26, peaks: 150, river: { a: 0.7, off: 30, w: 7, col: 0x4aa3bd, bridge: "wood" },
    gravel: true, pines: 0.25, reindeer: true
  },
  // Autumn in the river valley (Dalarna): rolling hills, birches in yellow, orange and red, a wide river under two
  // steel arch bridges, fly agarics in the forest and a moose-hunting tower; wet tarmac grips a little less.
  host: {
    sky: 0xc4d2dc, fog: [140, 520], hemi: [0xfff4e6, 0x7a6a3a, 0.5], sun: [0xffd6a0, 0.66],
    ground: 0x8c9a48, berm: 0xa48d68, road: 0x5c5a60, mark: 0xf0ece0, dust: 0xb89c72,
    grip: [6.2, 4, 2.6, 1], max: [1, 0.76, 0.52, 0.5], seed: 63, winter: false,
    track: (a) => 155 + Math.sin(a * 3 + 2) * 40 + Math.cos(a * 2) * 38 + Math.sin(a * 4 + 1) * 12,
    rise: (u) => 6 * Math.sin(u * Math.PI * 6 + 1) + 4 * Math.sin(u * Math.PI * 10),
    hills: 32, river: { a: 2.2, off: -20, w: 10, col: 0x3f7896, bridge: "arch" },
    autumn: true
  }
};

// Original cars in the spirit of classic Swedish cars (not copies of real models). Shape: len/wid/bh body,
// ft/rt taper at the front/rear, cab = cabin (L length, h height, z offset, ft/rt taper), hub = wheel colour.
// kg (mass, for collisions), kmh (top speed) and t100 (0-100 km/h in seconds) set the engine (see carEngine() in main.js); grip/steer are multipliers.
const CARS = [
  { name: "Lodjur", num: 7, desc: { nl: "Kleine bolle tweedeurs met voorwielaandrijving. Wendbaar en vergevingsgezind.", en: "Small round two-door with front-wheel drive. Nimble and forgiving.", sv: "Liten rund tvådörrars med framhjulsdrift. Lättkörd och förlåtande." }, col: 0x2e5e3e, roof: 0x2e5e3e, stripe: 0xf2f0e6, len: 3.9, wid: 1.6, bh: 0.6, ft: 0.5, rt: 0.35, cab: { L: 2.2, h: 0.62, z: -0.25, ft: 0.55, rt: 1 }, round: 1, extra: "lights", kg: 820, kmh: 145, t100: 14.5, grip: 1.12, steer: 1.2 },
  { name: "Varg", num: 3, desc: { nl: "Zwarte turbo-hatchback met 16 kleppen en 185 pk. Een beest op het rechte stuk, nerveus in de bochten.", en: "Black 16-valve turbo hatchback with 185 hp. A beast on the straights, nervous in the corners.", sv: "Svart turbo-halvkombi med 16 ventiler och 185 hk. Ett odjur på rakorna, nervös i kurvorna." }, col: 0x111113, roof: 0x111113, stripe: 0x2a2a2e, hub: 0xc9a227, len: 4.7, wid: 1.72, bh: 0.62, ft: 0.42, rt: 0.12, cab: { L: 2.7, h: 0.58, z: -0.45, ft: 0.75, rt: 1.05 }, round: 0, extra: "flaps spoiler turbo", kg: 1250, kmh: 220, t100: 8.7, grip: 0.92, steer: 0.95 },
  { name: "Älg", num: 24, desc: { nl: "Hoekige stationwagen met imperiaal. Stabiel als een huis, maar zwaar.", en: "Boxy estate with a roof rack. Steady as a house, but heavy.", sv: "Kantig kombi med takräcke. Stabil som ett hus, men tung." }, col: 0x9bb8cf, roof: 0x9bb8cf, stripe: 0x1d2f4a, len: 4.8, wid: 1.75, bh: 0.7, ft: 0.05, rt: 0, cab: { L: 3.1, h: 0.7, z: -0.75, ft: 0.4, rt: 0.05 }, round: 0, extra: "rack", kg: 1350, kmh: 160, t100: 12.5, grip: 1.18, steer: 0.85 },
  { name: "Räv", num: 18, desc: { nl: "Lage sportcoupé met lange motorkap. Snel en stabiel op hoge snelheid.", en: "Low sports coupé with a long bonnet. Fast and steady at high speed.", sv: "Låg sportkupé med lång motorhuv. Snabb och stabil i höga farter." }, col: 0xb3261e, roof: 0xf2f0e6, stripe: 0xf2f0e6, len: 4.4, wid: 1.65, bh: 0.55, ft: 0.35, rt: 0.3, cab: { L: 1.9, h: 0.5, z: -0.45, ft: 0.6, rt: 0.65 }, round: 1, extra: "", kg: 1050, kmh: 175, t100: 12, grip: 0.95, steer: 1 },
  { name: "Mård", num: 97, desc: { nl: "Kleine, lichte tweezitter met spitse neus en grote achterruit. Licht, wendbaar en een plezier in de bochten.", en: "Small, light two-seater with a pointed nose and a big rear window. Light, nimble and a joy in the corners.", sv: "Liten, lätt tvåsitsig bil med spetsig nos och stor bakruta. Lätt, kvick och en fröjd i kurvorna." }, col: 0xd9822b, roof: 0xd9822b, stripe: 0x1b1b1b, len: 3.85, wid: 1.55, bh: 0.5, ft: 0.38, rt: 0.2, cab: { L: 1.9, h: 0.5, z: -0.55, ft: 0.62, rt: 0.95 }, round: 0, extra: "", kg: 800, kmh: 165, t100: 12.5, grip: 1.08, steer: 1.15 },
  { name: "Falk", num: 12, desc: { nl: "Moderne driedeurs met een glazen achterklep en een vijfcilinder turbo van 230 pk. De snelste van allemaal.", en: "Modern three-door with a glass tailgate and a 230 hp five-cylinder turbo. The fastest of them all.", sv: "Modern tredörrars med glasbaklucka och en femcylindrig turbo på 230 hk. Snabbast av alla." }, col: 0x2b5fa8, roof: 0x2b5fa8, stripe: 0x1a1d22, hub: 0x3a3d42, len: 4.25, wid: 1.78, bh: 0.62, ft: 0.35, rt: 0.15, cab: { L: 2.6, h: 0.6, z: -0.35, ft: 0.85, rt: 0.55 }, round: 0, extra: "spoiler glasstail", kg: 1400, kmh: 240, t100: 6.7, grip: 1.02, steer: 1 },
  { name: "Örn", num: 88, desc: { nl: "Spitse coupé uit de jaren tachtig met een glazen achterklep en een turbo. Scherp ingesneden en snel.", en: "Pointed eighties coupé with a glass tailgate and a turbo. Sharply styled and quick.", sv: "Spetsig åttiotalskupé med glasbaklucka och turbo. Skarpt skuren och snabb." }, col: 0xb9bec4, roof: 0xb9bec4, stripe: 0x1b1b1b, len: 4.25, wid: 1.71, bh: 0.52, ft: 0.55, rt: 0.05, cab: { L: 2.4, h: 0.5, z: -0.55, ft: 0.75, rt: 0.15 }, round: 0, extra: "turbo glasstail flaps", kg: 1050, kmh: 200, t100: 9.5, grip: 0.98, steer: 1.05 },
  { name: "Uggla", num: 44, desc: { nl: "Bolle vierdeurs uit de jaren vijftig. Een betrouwbare allrounder.", en: "Round four-door from the fifties. A trusty all-rounder.", sv: "Rund fyradörrars från femtiotalet. En pålitlig allroundbil." }, col: 0xe8dcc0, roof: 0xe8dcc0, stripe: 0x2b4c7e, len: 4.4, wid: 1.7, bh: 0.62, ft: 0.45, rt: 0.45, cab: { L: 2.4, h: 0.68, z: -0.2, ft: 0.6, rt: 0.85 }, round: 1, extra: "lights", kg: 1100, kmh: 135, t100: 17, grip: 1.05, steer: 1.05 }
];

const LAPS = 3;
const W = 14; // road width in metres
const M = 800; // samples along the track
// @license-end
