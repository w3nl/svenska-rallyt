// npm run levels: writes docs/levels.md, a table of every level with one row each, from the game's own data (LEVELS in
// js/data.js). `npm run check` fails while the table is older than the data (levelsTable() is compared with the file).
const fs = require("fs"), path = require("path"), vm = require("vm");
const ROOT = path.join(__dirname, "..");
const OUT = path.join(ROOT, "docs/levels.md");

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

module.exports = { levelsTable, OUT };
if (require.main === module) { fs.writeFileSync(OUT, levelsTable()); console.log(path.relative(ROOT, OUT)); }
