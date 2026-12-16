// @license magnet:?xt=urn:btih:1f739d935676111cfff4b4693e3816e664797050&dn=gpl-3.0.txt GPL-3.0
// Kronkel Rally: the seasons (tracks) and the cars.

// grip / max are per surface: 0 road, 1 verge, 2 terrain, 3 ice (a frozen lake in winter)
const THEMES = {
  sommar: {
    name: "Zomer", sky: 0xa8d8f0, fog: [120, 380], hemi: [0xffffff, 0x5d7f3e, 0.75], sun: [0xfff0d0, 1.05],
    ground: 0x78b04f, berm: 0xcdb489, road: 0x6f6d72, mark: 0xf5f2ea, dust: 0xd8c39a,
    grip: [7, 4.5, 3, 1], max: [1, 0.78, 0.55, 0.5], seed: 11, winter: false,
    track: (a) => 160 + Math.sin(a * 3) * 48 + Math.cos(a * 2 + 1) * 32 + Math.sin(a * 5) * 14
  },
  vinter: {
    name: "Winter", sky: 0xd3dde8, fog: [70, 260], hemi: [0xeef4ff, 0x9aa6b4, 0.85], sun: [0xfff2e0, 0.75],
    ground: 0xeef3f8, berm: 0xffffff, road: 0xbab2a8, mark: 0x968c82, dust: 0xffffff,
    grip: [3.6, 2.8, 2.2, 0.7], max: [0.95, 0.75, 0.55, 0.9], seed: 29, winter: true,
    track: (a) => 150 + Math.sin(a * 2 + 0.5) * 42 + Math.cos(a * 3) * 36 + Math.sin(a * 6) * 10
  }
};

// Original cars in the spirit of classic Swedish cars. Shape: len/wid/bh body, ft/rt taper at the front/rear,
// cab = cabin (L length, h height, z offset, ft/rt taper). acc/top/grip/steer are multipliers.
const CARS = [
  { name: "Lodjur", num: 7, desc: "Kleine bolle tweedeurs met voorwielaandrijving. Wendbaar en vergevingsgezind.", col: 0x2e5e3e, roof: 0x2e5e3e, stripe: 0xf2f0e6, len: 3.9, wid: 1.6, bh: 0.6, ft: 0.5, rt: 0.35, cab: { L: 2.2, h: 0.62, z: -0.25, ft: 0.55, rt: 1 }, round: 1, extra: "lights", acc: 0.8, top: 0.82, grip: 1.12, steer: 1.2 },
  { name: "Varg", num: 3, desc: "Zwarte turbo-hatchback. Trekt als een raket, maar is nerveus in de bochten.", col: 0x18181a, roof: 0x18181a, stripe: 0xc8102e, len: 4.6, wid: 1.7, bh: 0.62, ft: 0.15, rt: 0.1, cab: { L: 2.4, h: 0.6, z: -0.35, ft: 0.6, rt: 0.7 }, round: 0, extra: "flaps", acc: 1.22, top: 1.15, grip: 0.9, steer: 0.95 },
  { name: "Älg", num: 24, desc: "Hoekige stationwagen met imperiaal. Stabiel als een huis, maar zwaar.", col: 0x9bb8cf, roof: 0x9bb8cf, stripe: 0x1d2f4a, len: 4.8, wid: 1.75, bh: 0.7, ft: 0.05, rt: 0, cab: { L: 3.1, h: 0.7, z: -0.75, ft: 0.4, rt: 0.05 }, round: 0, extra: "rack", acc: 0.85, top: 0.95, grip: 1.18, steer: 0.85 },
  { name: "Räv", num: 18, desc: "Lage sportcoupé met lange motorkap. De hoogste topsnelheid.", col: 0xb3261e, roof: 0xf2f0e6, stripe: 0xf2f0e6, len: 4.4, wid: 1.65, bh: 0.55, ft: 0.35, rt: 0.3, cab: { L: 1.9, h: 0.5, z: -0.45, ft: 0.6, rt: 0.65 }, round: 1, extra: "", acc: 1, top: 1.2, grip: 0.95, steer: 1 },
  { name: "Uggla", num: 44, desc: "Bolle vierdeurs uit de jaren vijftig. Een betrouwbare allrounder.", col: 0xe8dcc0, roof: 0xe8dcc0, stripe: 0x2b4c7e, len: 4.4, wid: 1.7, bh: 0.62, ft: 0.45, rt: 0.45, cab: { L: 2.4, h: 0.68, z: -0.2, ft: 0.6, rt: 0.85 }, round: 1, extra: "lights", acc: 0.9, top: 0.92, grip: 1.05, steer: 1.05 }
];

const LAPS = 3;
const W = 14; // road width in metres
const M = 800; // samples along the track
// @license-end
