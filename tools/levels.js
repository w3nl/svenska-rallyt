// npm run levels: writes docs/levels.md, a table of every level with one row each, from the game's own data (LEVELS in
// js/data.js), and docs/neighbours-rally.md, the stages and cars of the neighbours' rally (DUEL in js/cup.js).
// `npm run check` fails while a table is older than the data (levelsTable() and duelTable() are compared with the files).
const fs = require("fs"), path = require("path"), vm = require("vm");
const ROOT = path.join(__dirname, "..");
const OUT = path.join(ROOT, "docs/levels.md"), DUEL_OUT = path.join(ROOT, "docs/neighbours-rally.md");

function levelsTable() {
  const game = {};
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, "js/data.js"), "utf8") + "\n;Object.assign(game, { LEVELS, SEASONS, LAPS, M_LAP, STAGE_RUNOUT, routePath, pitDrop });", { game, Math });
  const { LEVELS, SEASONS, LAPS, M_LAP, STAGE_RUNOUT, routePath, pitDrop } = game;
  const season = { sommar: "Summer", vinter: "Winter", host: "Autumn" }, time = { dag: "Day", schemer: "Dusk", nacht: "Night" };
  const dirs = ["north", "north-east", "east", "south-east", "south", "south-west", "west", "north-west"];
  const km = (m) => (m / 1000).toFixed(1) + " km", yes = (v, text) => (v ? [text] : []), many = (n, one) => (n ? [`${n} ${one}${n > 1 ? "s" : ""}`] : []);
  const rows = Object.entries(LEVELS).map(([key, L], i) => {
    const way = routePath(L.route, L.samples || M_LAP, L.stage), len = way.len - (L.stage ? STAGE_RUNOUT : 0);
    let low = 0, high = 0;
    if (L.rise) { const ys = Array.from({ length: 2001 }, (_, u) => L.rise(u / 2000)); low = Math.min(...ys); high = Math.max(...ys); }
    if (L.pit) low = Math.min(low, ...way.pts.map((p, i) => L.rise(i / way.pts.length) + pitDrop(L.pit, p.x, p.z)));
    const [from, ms] = L.wind || [0, 0], S = SEASONS[L.season];
    const on = [...many((L.tunnels || []).length, "tunnel"), ...many((L.jumps || []).length, "jump"), ...yes(L.river, "river"), ...yes(L.falls, L.falls && L.falls.frozen ? "frozen waterfall" : "waterfall"),
      ...yes(L.pit, "open copper mine"), ...yes(L.locks, "canal lock"), ...yes(L.icelake, L.channel ? "ice road over the frozen sea, icebreaker, pressure ridges" : "ice road over a lake"), ...yes(L.lake, "causeway over a lake"), ...yes(L.rail, "ore train beside the road"), ...yes(L.bascule, "drawbridge"), ...yes(L.surf, "waves over the road"), ...yes(L.village, L.winter || L.season === "vinter" ? "wooden village" : L.candy ? "town of candy canes" : "fishing villages"), ...yes(L.banks, "snowbanks"), ...yes(L.fires, "bonfires"), ...yes(L.torches, "torches on the ice"), ...yes(L.ore, "iron mountain"), ...yes(L.sound, "long bridge over the sound"), ...yes(L.sea, L.isle ? "great lake" : "sea"), ...yes(L.lighthouse, "lighthouse"), ...yes(L.city, "town"),
      ...yes(L.ruin || L.hall, "castle ruin"), ...yes(L.balloons, "hot-air balloons"), ...yes(L.orchards, "pear orchards"), ...yes(L.canal, "canal with locks, lifting bridges and an aqueduct"), ...yes(L.cuts, "walls of snow"), ...yes(L.galleries, "snow galleries"), ...yes(L.melt, "meltwater over the road"), ...yes(L.floes, "ice floes"), ...yes(L.lift, "chairlift"), ...yes(L.sheep, "sheep"), ...yes(L.reindeer, "reindeer"), ...yes(L.aurora, "northern lights"), ...yes(L.rain, "rain"), ...yes(L.party, "midsummer party"), ...yes(L.fogs, "banks of fog"), ...yes(L.stacks, "field of limestone stacks"), ...yes(L.huts, "old fishing place"), ...yes(L.roadFerry, "road ferry")];
    return [i + 1, `[${L.name}](maps/${key}.webp)`, L.stage ? "Point-to-point" : "Lap", km(len), L.stage ? "1" : String(LAPS), km(len * (L.stage ? 1 : LAPS)), season[L.season], time[L.time || "dag"],
      L.gravel ? "Gravel" : S.winter ? "Snow" : "Tarmac", `${Math.round(high - low)} m`, ms ? `${ms} m/s, ${dirs[Math.round(from / 45) % 8]}` : "none", on.join(", ") || "–", L.desc.en];
  });
  const head = ["No.", "Level", "Route", "Length", "Laps", "Whole race", "Season", "Time of day", "Road", "Height difference", "Wind (from)", "On the way", "What it is"];
  const right = new Set([0, 3, 4, 5, 9]), line = (c) => `| ${c.join(" | ")} |`;
  return `# The levels

Every level in the game, in the order of the menu. The name links to its map. *Length* is one lap, or the road from
start to finish on a point-to-point stage; season and time of day are those shown in the menu; *height difference* is
between the road's lowest and highest point.

This table is made from the game's own data by \`npm run levels\` (\`tools/levels.js\`): do not edit it by hand.

${[line(head), line(head.map((_, i) => (right.has(i) ? "---:" : "---"))), ...rows.map(line)].join("\n")}
`;
}

// the neighbours' rally: which car each of the two drives on which stage
function duelTable() {
  const game = {}, read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
  // with the game's texts (i18n.js) and the journey card (trip.js), for what the narrator says before each stage
  const box = { game, Math, URLSearchParams, location: { search: "" }, navigator: { languages: ["en"] }, localStorage: { getItem: () => null, setItem() {} } };
  vm.runInNewContext(["js/i18n.js", "js/data.js", "js/feud.js", "js/cup.js", "js/trip.js"].map((f) => read(f).replace(/^\s*(document|addEventListener|window)\b.*$/gm, "")).join("\n") +
    "\n;Object.assign(game, { LEVELS, CARS, CUPS, DUEL, say: (lang, town, k) => { LANG = lang; const stages = cupRoad('duel', town), l = tripLines(stages, k, town), other = duelOther(town);" +
    " return { narrator: l.head + ' ' + l.where + ' ' + l.cars, story: t('duel' + k, { foe: DUEL[other].name, car: DUEL[town].cars[k], his: DUEL[other].cars[k], town: FEUD_TOWNS[town], other: FEUD_TOWNS[other] }) }; } });", box);
  const { LEVELS, CARS, CUPS, DUEL, say } = game, G = DUEL.goteborg, A = DUEL.trollhattan, line = (c) => `| ${c.join(" | ")} |`;
  const car = (n) => { const c = CARS.find((q) => q.name === n); return [`*${n}*`, c.year, `${c.kmh} km/h`, `${c.t100.toFixed(1)} s`]; };
  const place = (k) => `[${LEVELS[k].name}](maps/${k}.webp)`;
  const rows = CUPS.duel.stages.map((k, i) => [i + 1, i === 1 ? `${place("goteborg")} or ${place("trollhattan")}` : place(k), ...car(G.cars[i]), ...car(A.cars[i])]);
  // what the narrator says on the journey card (js/trip.js), and the story under it, in every language; where it differs
  // by the town you drive for, both (the story: for Göteborg's neighbour, the other's names and cars change places)
  const towns = ["goteborg", "trollhattan"], langs = [["en", "English"], ["nl", "Nederlands"], ["sv", "Svenska"]], quote = (x) => x.replace(/\n/g, " ");
  const told = (k, these) => {
    const by = (town) => langs.map(([l]) => say(l, town, k).narrator).join("\n"), same = these.every((w) => by(w) === by(these[0]));
    const narrator = (same ? [these[0]] : these).map((w) => (same ? "" : `Driving for ${w === "goteborg" ? "Göteborg" : "Trollhättan"}:\n\n`) + langs.map(([l, name]) => `- ${name}: “${quote(say(l, w, k).narrator)}”`).join("\n")).join("\n\n");
    const town = these.length === 1 ? these[0] : "goteborg";
    return `**The narrator says**\n\n${narrator}\n\n**The story** (${these.length === 1 ? "" : "driving "}for ${town === "goteborg" ? "Göteborg" : "Trollhättan"}${these.length === 1 ? "" : "; for Trollhättan the names and cars change places"})\n\n` +
      langs.map(([l, name]) => `- ${name}: ${quote(say(l, town, k).story)}`).join("\n") + "\n";
  };
  // a picture per stage with both cars in it (`npm run scenes -- rally`)
  const year = (n) => `*${n}* (${CARS.find((q) => q.name === n).year})`;
  const pics = CUPS.duel.stages.flatMap((k, i) => (i === 1 ? ["goteborg", "trollhattan"] : [k]).map((l) => {
    if (!fs.existsSync(path.join(ROOT, `icons/rally/${l}.webp`))) throw new Error(`no picture icons/rally/${l}.webp: run npm run scenes -- rally ${l}`);
    return `### ${i + 1}. ${LEVELS[l].name}\n\n${LEVELS[l].desc.en}. ${G.name}: ${year(G.cars[i])}; ${A.name}: ${year(A.cars[i])}.\n\n![${G.cars[i]} and ${A.cars[i]} in ${LEVELS[l].name}](../icons/rally/${l}.webp)\n\n${told(i, i === 1 ? [l] : towns)}`;
  }));
  return `# The neighbours' rally

The championship between the two neighbours: ${G.name} from Göteborg against ${A.name} from Trollhättan. You pick a town and
drive as its neighbour; the other one and four more opponents race against you. On every stage both have a newer car
of their own town. The second stage is in the town you drive for.

This page is made from the game's own data by \`npm run levels\` (\`tools/levels.js\`): do not edit it by hand.

${[line(["Stage", "Level", `${G.name} (Göteborg)`, "Year", "Top speed", "0-100", `${A.name} (Trollhättan)`, "Year", "Top speed", "0-100"]), line(["---:", "---", "---", "---:", "---:", "---:", "---", "---:", "---:", "---:"]), ...rows.map(line)].join("\n")}

## Stage by stage

On the left the car of ${G.name}, on the right that of ${A.name}. The pictures are made in the game itself by
\`npm run scenes -- rally\`: make them again after a change to these cars or levels. The game shows each of them on the
journey card before the stage (\`js/trip.js\`): a map of Sweden with the way there, both cars, and the stage's story.
Under each picture is what the narrator says on that card, and the story; after changing what the narrator says, run
\`npm run voice\` as well.

${pics.join("\n")}`;
}

module.exports = { levelsTable, OUT, duelTable, DUEL_OUT };
if (require.main === module) for (const [f, text] of [[OUT, levelsTable()], [DUEL_OUT, duelTable()]]) { fs.writeFileSync(f, text); console.log(path.relative(ROOT, f)); }
