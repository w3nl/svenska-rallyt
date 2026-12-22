// A model of the race-start rules in js/main.js and js/net.js, run by `npm run check`.
// Four players; one of them (n) joins the room late and may start a race on their own before connecting. Players
// start races at random moments (only when canStart allows: every hello in, nobody racing as far as they know, and
// they lead the room: its maker, or while the maker is not there the lowest id; the maker is b or the late n, sometimes with a duplicate),
// sometimes one player is a spectator (role "watch": never on a grid, never racing, but may still lead and start),
// races end after a while (back to the menu, with a hello), and every message has a random delay. After every
// history the players who raced together must have agreed: whenever two players are racing at the end of a
// round of messages and each is on the other's grid, they are in the same race.
const key = (id) => { const m = /^(\d{1,9}):(\w+)$/.exec(id || ""); return m ? { e: +m[1], who: m[2] } : null; };
const after = (a, b) => { const A = key(a), B = key(b); if (!A) return false; if (!B) return true; return A.e !== B.e ? A.e > B.e : A.who > B.who; };

const LATE = 8; // LATE_START in net.js, in this model's time
let rescued = 0;
function sim(seed, lossy = false, rescue = true) {
  let r = seed; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
  const names = ["a", "b", "c", "n"], P = {};
  for (const n of names) P[n] = { n, host: false, hosts: new Set(), race: "", top: "", epoch: 0, order: [], racing: false, until: 0, conn: new Set(), hello: new Set(), peerRacing: {} };
  let q = [], t = 0, bad = false;
  P[rnd() < 0.5 ? "b" : "n"].host = true;
  if (rnd() < 0.25) P[rnd() < 0.5 ? "c" : "a"].host = true; // a duplicated tab: two players say they made the room
  if (rnd() < 0.4) P[names[Math.floor(rnd() * 4)]].watch = true; // a spectator (in hello: role "watch")
  const send = (from, to, msg) => q.push({ at: t + rnd() * 4, from, to, msg });
  const see = (p, id) => { const k = key(id); if (!k) return; if (k.e > p.epoch) p.epoch = k.e; if (after(id, p.top)) p.top = id; };
  const helloOf = (p) => ({ type: "hello", r: p.race, rr: p.racing, host: p.host, watch: !!p.watch, grid: p.racing ? p.order : null, at: p.began0 });
  const begin = (p, id, order) => { p.race = p.began = id; p.began0 = t; p.order = order; p.racing = true; p.until = t + 3 + rnd() * 6; for (const o of p.conn) send(p.n, o, { type: "pos", r: id }); };
  const recv = (p, from, m) => {
    if (m.type === "start") { see(p, m.id); if (m.id !== p.top || m.id === p.race) return; if (p.watch || !m.order.includes(p.n)) return; begin(p, m.id, m.order); }
    if (m.type === "hello") { see(p, m.r); p.hello.add(from); if (m.host) p.hosts.add(from); if (m.watch) (p.watchers = p.watchers || new Set()).add(from); p.peerRacing[from] = m.rr ? m.r : "";
      if (rescue && m.rr && m.grid && t - m.at < LATE && m.r === p.top && m.r !== p.began && !p.watch && m.grid.includes(p.n)) { rescued++; begin(p, m.r, m.grid); } }
    if (m.type === "pos") { see(p, m.r); p.peerRacing[from] = m.r; }
  };
  const connect = (x, y) => { P[x].conn.add(y); P[y].conn.add(x); send(x, y, helloOf(P[x])); send(y, x, helloOf(P[y])); };
  // leader() in net.js: the maker leads; without the maker in the room (as far as p knows), the lowest id
  const leads = (p) => {
    const all = [p.n, ...[...p.conn].filter((o) => p.hello.has(o))], isHost = (o) => (o === p.n ? p.host : p.hosts.has(o));
    const pool = all.some(isHost) ? all.filter(isHost) : all;
    return pool.sort()[0] === p.n;
  };
  const canStart = (p) => leads(p) && !p.racing && [...p.conn].every((o) => p.hello.has(o)) && ![...p.conn].some((o) => p.peerRacing[o]);
  const start = (p) => {
    if (!canStart(p)) return;
    // racerOrder(): only racers stand on the grid; a spectator who leads starts the race but only watches it
    const watchers = p.watchers || new Set(), order = [p.n, ...p.conn].filter((o) => (o === p.n ? !p.watch : !watchers.has(o))).sort();
    if (!order.length) return;
    const id = (p.epoch + 1) + ":" + p.n;
    see(p, id); if (!p.watch) begin(p, id, order);
    for (const o of p.conn) {
      if (!lossy || rnd() < 0.85) { send(p.n, o, { type: "start", id, order }); continue; }
      q.push({ at: t + 1 + rnd() * 3, back: [p.n, o] }); // lost: the two find each other again a little later
    }
  };
  const flush = (until) => {
    q.sort((x, y) => x.at - y.at);
    while (q.length && q[0].at <= until) { const m = q.shift();
      if (m.back) { const [x, y] = m.back; send(x, y, helloOf(P[x])); send(y, x, helloOf(P[y])); q.sort((x, y) => x.at - y.at); continue; }
      if (P[m.to].conn.has(m.from)) recv(P[m.to], m.from, m.msg); }
  };
  const check = () => {
    for (const x of names) for (const y of names) {
      const X = P[x], Y = P[y];
      if (x < y && X.racing && Y.racing && X.order.includes(y) && Y.order.includes(x) && X.conn.has(y) && X.race !== Y.race) bad = true;
    }
  };
  connect("a", "b"); connect("a", "c"); connect("b", "c");
  for (let k = 0; k < 14; k++) {
    t += rnd() * 3;
    if (k === 4) { if (rnd() < 0.5) start(P.n); for (const o of ["a", "b", "c"]) connect("n", o); }
    start(P[names[Math.floor(rnd() * 4)]]);
    flush(t);
    for (const p of Object.values(P)) if (p.racing && t > p.until) { p.racing = false; for (const o of p.conn) send(p.n, o, helloOf(p)); }
  }
  flush(1e9); check();
  return !bad;
}

// The same histories with lost starts: now and then a start is lost with the connection, which comes back a little later
// with a hello each way. A racer's hello carries the race's grid and age, and lets who missed the start in, once
// (missedStart() in main.js). A few histories still end apart (two starts close together, one of them lost), but fewer
// than without that rule.
const apart = (rescue) => { let n = 0; for (let s = 1; s <= 5000; s++) if (!sim(s, true, rescue)) n++; return n; };
let ok = 0; const bad = [];
for (let s = 1; s <= 5000; s++) { if (sim(s)) ok++; else bad.push(s); }
console.log(`${ok} of 5000 random histories: everyone racing together is in the same race` + (bad.length ? `; failing seeds: ${bad.slice(0, 10)}` : ""));
const without = apart(false), before = rescued, withRule = apart(true);
console.log(`With lost starts: ${rescued - before} made good; ${withRule} histories end apart, ${without} without that rule`);
if (bad.length || withRule >= without) process.exit(1);
