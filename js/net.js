// @license magnet:?xt=urn:btih:1f739d935676111cfff4b4693e3816e664797050&dn=gpl-3.0.txt GPL-3.0
// Svenska Rallyt: racing together, peer to peer over WebRTC.
// Trystero (MIT, vendor/trystero.min.js, loaded only when you join a room) finds the other players through public
// Nostr relays; after that the cars' positions go straight from browser to browser, or, where a network does not allow
// that, through a TURN server that passes on the encrypted messages (TURN_URL).
//
// Messages (Trystero action names are at most 12 bytes):
//   hello {name, car, level, r, rr, host, role, grid, ago} who you are, the race you are racing (rr) if any, whether you made
//                                  the room (host: you choose the track and start the races) and how you take part
//                                  (role "race" or "watch": spectators are left off the grid and watch every race);
//                                  sent on joining, to every newcomer, when you change car, track or role and when
//                                  you go back to the menu. While racing also the race's grid and how many seconds ago
//                                  it started, so who lost the connection just as it started still gets in (missedStart())
//   pos   {x, z, h, v, s, l, i, f, r, lv, d} 15 times a second while racing: position, lap, finished, race and its level,
//                                  and how dirty the car is (d, 0 to 100 percent)
//   wear  {r, m, d}                your car's damage in race r, whole every time: m [front, rear, left, right, glass, the four
//                                  tyres] and every dent d [[lx, lz, nx, nz, depth], ...] in the order they came; sent after a
//                                  hit and to who joins (each player once their line is free), so everyone sees your car as bent as you do
//   start {level, order, id, bots} someone pressed Start: race `id` ("epoch:starter", see raceKey() in main.js) on that track;
//                                  bots: the opponents that fill up the grid, if any (fill.js, also in hello while racing)
//   bots {r, c}                    15 times a second from the one player who drives those opponents: where each of them is
//   bump {r, i, m, d}              you hit opponent i: the push for who drives it (m), and the dents for everyone (d)
//   done  {total, best, r}         finished all laps of race r (pos also carries r); sent again to who comes back after a lost connection
//   knock {i, x, z, vx, vz, w, r, lv} you knocked obstacle number i (standing at x, z) over in race r on level lv:
//                                  it flies off at vx, vz with your car's spin w, the same on every screen

const TRYSTERO_URL = new URL("vendor/trystero.min.js", document.baseURI).href;
// The address of our own little key service (cloudflare/turn/, docs/turn.md), which hands out short-lived keys for
// Cloudflare's TURN servers. Empty: no TURN, and players on strict networks may not reach each other. connection.html
// reads this line too.
const TURN_URL = "https://svenska-rallyt-turn.hckrnews.workers.dev/";
const TURN_WAIT = 4000;            // the room does not wait longer than this for the keys; it goes on without
const TURN_KEEP = 6 * 3600 * 1000; // ask for new keys after this long (they last a day)
const APP_ID = "nl.w3nl.svenska-rallyt";
// The public Nostr relays through which players in a room find each other (after that the game goes browser to
// browser). Trystero would pick 5 from its own list, and relays come and go, so two players could sit in the same
// room and never meet. These come from Trystero's list (0.27); everyone uses all of them, so one living relay in
// common is enough. A dead relay can simply go. Only when an older game would keep hardly any living relay in
// common with this list, raise NET_PROTO.
const RELAYS = [
  "relay.primal.net", "relay.nostr.net", "relay.snort.social", "relay.ditto.pub",
  "nostr.azzamo.net", "relay.nostr.com", "bucket.coracle.social", "nostr.data.haus", "nostr.sathoarder.com",
  "relay.mostro.network", "yabu.me"
].map((h) => "wss://" + h);
// The version of the messages below. It is part of the room's name, so a tab still running an older game (with
// other rules for starts and levels) lands in another room and never mixes with this one; reloading fetches the
// new game. Raise it whenever a message or the rules around it change in a way older games would get wrong.
const NET_PROTO = 44; // 44: kilometre posts, direction signs and bus shelters beside the road (other obstacles); 43: boards and guard rails in sharp bends (other obstacles); 42: the service teams beside the start and the finish, and more people there (other obstacles); 41: more names for the opponents that fill up a room, sent by their number; 39: more cars (Duvhök, Utter, Vessla, Ejder; Fasan, Fiskgjuse) and the cars in another order, so other ones parked at the cottages (obstacles of another size); 38: the two neighbours beside the road (other obstacles); 37: other cars parked at the cottages (obstacles of another size); 36: another car (Hare); 35: another car (Vildsvin); 34: the host can fill up the grid with opponents, whom one player drives for all (bots, bump); 33: another car (Groda); 32: two more cars (Igelkott, Grävling); 31: verandas at the cottages and tractors that plough (other obstacles); 30: shops, machines and fishing gear in the towns, villages and farms, and lanes to the farms (other obstacles); 29: glass porches, extensions, garages and carports at the cottages (other obstacles); 28: the cottages have gardens, cars and letterboxes (other obstacles); 27: beside the road a bridge has planks or slabs, which grip as the road does; 26: the pastures, the Christmas market and the ice rink have fences and the tram rides (other obstacles); 25: one more car (Kungsfiskare); 23: the land beside a jump lies as high as the road again; 22: four-wheel drive pulls and holds better on loose ground, two more cars; 21: Trollhättan has a town and a factory: other obstacles; 20: off the road cars go faster than in 19 (OFF_DRAG) and the land has an edge (edgeAt()); 19: forests and wildlife crossings: other obstacles (knocks are shared by number), the car turns round its rear axle

const NET = { wear: null, bots: null, room: null, code: "", host: false, role: "race", order: [], res: "", mine: null, pend: null, selfId: "", peers: {}, send: {}, status: "", results: {}, race: "", top: "", epoch: 0, joinedAt: 0, peerAt: 0, watch: "", began: "", startAt: 0, tries: 0 };
// After joining a room, or after someone joins, give the hellos a moment before Start for everyone works.
const SYNC_WAIT = 1500;
// A player who sent nothing for this long no longer counts as racing (closed the tab, lost the connection).
const RACE_STALE = 5000;
// Who was cut off just as the race started can still get in this many seconds after it, with the clock already running.
const LATE_START = 30;
// A player this many bytes behind (a slow line) skips positions until they have caught up: old positions waiting in
// line would only make the cars lag and jump.
const POS_BACKLOG = 3000;
// At most this many dents are sent, so the message stays small: with more, the lightest one is left out.
const WEAR_MAX = 60;

function netStatus(text) { NET.status = text; if (typeof onNetChange === "function") onNetChange(); }

function newRoomCode() {
  const A = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let s = ""; for (let i = 0; i < 5; i++) s += A[Math.floor(Math.random() * A.length)];
  return s;
}

// hello also tells whether you are racing, and which race
function myHello() {
  const d = { name: playerName(), car: carI, level, r: NET.race, rr: racingNow(), host: NET.host, role: NET.role, v: GAME_VERSION, xl: extraljus(), up: myLooks(), pl: myPlate(), fill: SETTINGS.roomFill };
  if (d.rr && NET.order.length) { d.grid = NET.order; d.ago = (performance.now() - NET.startAt) / 1000; if (NET.bots) d.bots = botsToSend(NET.bots); }
  return d;
}

// The TURN servers with their short-lived keys, or [] when there are none (not set up, offline, over the limit): the
// game then plays as without TURN.
let turnKeys = { url: "", list: [], until: 0 };
async function turnServers(o = netOpts()) {
  if (o.way === "direct") return [];
  const url = o.turn || TURN_URL;
  if (/^turns?:/.test(url)) return turnList({ iceServers: [{ urls: url, username: o.user, credential: o.pass }] });
  if (!url) return [];
  if (turnKeys.url === url && performance.now() < turnKeys.until) return turnKeys.list;
  const stop = new AbortController(), timer = setTimeout(() => stop.abort(), TURN_WAIT);
  try {
    const res = await fetch(url, { signal: stop.signal, credentials: "omit", cache: "no-store" });
    const list = turnList(res.ok ? await res.json() : null);
    if (list.length) turnKeys = { url, list, until: performance.now() + TURN_KEEP };
    return list;
  } catch (_) { return []; }
  finally { clearTimeout(timer); }
}
// only real TURN entries: a wrong one makes RTCPeerConnection throw, and then nobody could join
function turnList(d) {
  const text = (s) => typeof s === "string" && s.length > 0 && s.length < 2000;
  return (d && Array.isArray(d.iceServers) ? d.iceServers : []).map((s) => {
    const urls = (s && Array.isArray(s.urls) ? s.urls : [s && s.urls]).filter((u) => text(u) && /^turns?:[\w.-]+(:\d+)?(\?transport=(udp|tcp))?$/.test(u));
    return urls.length && text(s.username) && text(s.credential) ? { urls, username: s.username, credential: s.credential } : null;
  }).filter(Boolean);
}
// Trystero makes its connections with this, so we know each one's data channel and can see how much still waits in it
const CHANNEL = new WeakMap();
function PeerConnection(config) {
  const pc = new RTCPeerConnection(config), make = pc.createDataChannel.bind(pc);
  pc.createDataChannel = (...a) => { const c = make(...a); CHANNEL.set(pc, c); return c; };
  pc.addEventListener("datachannel", (e) => CHANNEL.set(pc, e.channel));
  return pc;
}
function backlog(id, peers) {
  const c = peers[id] && peers[id].connection && CHANNEL.get(peers[id].connection);
  return c ? c.bufferedAmount : 0;
}
// something that is soon out of date, to everyone who keeps up; who is behind gets the next one once their line is free.
// Returns who got it.
function sendFree(name, d) {
  let peers = {}; try { peers = NET.room.getPeers(); } catch (_) {}
  const ids = Object.keys(peers), free = ids.filter((id) => backlog(id, peers) <= POS_BACKLOG);
  if (free.length === ids.length) netSend(name, d); else for (const id of free) NET.send[name](d, id);
  return free;
}
// your position
function sendPos(d) {
  if (!NET.room || !NET.send.pos) return;
  const free = sendFree("pos", d);
  // your damage as it is now, to who keeps up and does not have it yet: who is behind gets only the latest, later on
  if (NET.wear) for (const id of free) if (!NET.wear.got.has(id)) { NET.wear.got.add(id); NET.send.wear(myWear(), id); }
}
// A hit bent your car in a race of the room: keep it for the others (beginRace() empties it). A copy of its own, because
// the car on your screen can be built again, whole, while the race is still on for the others (winLamps()).
function shareWear(dents, dmg) {
  if (!NET.room || !NET.race) return;
  const w = NET.wear || (NET.wear = { dents: [], got: new Set() }), r = (n) => Math.round(n * 1000) / 1000;
  for (const d of dents) {
    w.dents.push([d.lx, d.lz, d.nx, d.nz, d.d].map(r));
    if (w.dents.length > WEAR_MAX) w.dents.splice(w.dents.reduce((a, x, i) => (x[4] <= w.dents[a][4] ? i : a), 0), 1);
  }
  w.dmg = [dmg.f, dmg.r, dmg.l, dmg.rt, dmg.glass, ...dmg.tyre].map(r); w.got.clear();
}
function myWear() { return { r: NET.race, m: NET.wear.dmg, d: NET.wear.dents.slice() }; } // (a copy: it may be sent only after the next hit)
// another player's damage as it came in, checked: { r, dmg, dents } as st.dmg and st.dents, or null when it makes no sense
function readWear(d) {
  const nums = (a, n, lo, hi) => Array.isArray(a) && a.length === n && a.every((v) => typeof v === "number" && v >= lo && v <= hi);
  if (!d || !raceKey(d.r) || !nums(d.m, 9, 0, 1000) || !Array.isArray(d.d) || d.d.length > WEAR_MAX || !d.d.every((x) => nums(x, 5, -10, 10) && x[4] >= 0)) return null;
  const [f, r, l, rt, glass, ...tyre] = d.m, one = (v) => Math.min(1, v), dir = (v) => Math.max(-1, Math.min(1, v));
  return { r: d.r, dmg: { f: one(f), r: one(r), l: one(l), rt: one(rt), glass, tyre }, dents: d.d.map(([lx, lz, nx, nz, k]) => ({ lx, lz, nx: dir(nx), nz: dir(nz), d: one(k) })) };
}


// How you take part in a room: "race" (on the grid, with a number) or "watch" (a spectator: no car on the grid; every
// race the room starts is watched). Chosen after joining with the two role buttons; kept when you change rooms.
function spectator() { return netOn() && NET.role === "watch"; }
function setRole(r) {
  if (r === "race" && spectator() && roomRace()) return; // a race is on: you can race from the next one
  NET.role = r === "watch" ? "watch" : "race";
  netSend("hello", myHello());
  if (typeof onNetChange === "function") onNetChange();
  if (NET.role === "watch" && mode === "menu" && roomRace()) startWatch(); // a race is on: watch it right away
}
// The racers in the room, sorted by id: everyone computes the same list, so a racer's number (its place in this
// list, from 1) is the same on every screen, and it is the order of the starting grid.
function racerOrder() {
  const ids = Object.values(NET.peers).filter((p) => p.hello && p.role !== "watch").map((p) => p.id);
  if (NET.role !== "watch" || !netOn()) ids.push(NET.selfId);
  return ids.sort();
}
function racerNumber(id) { const i = racerOrder().indexOf(id); return i < 0 ? 0 : i + 1; }

// Who starts the races and picks the track: whoever made the room (host). If they are not in the room (left, or not
// there yet), the player with the lowest id takes over, so a room never gets stuck. Should more than one say they
// made it (a duplicated tab keeps the flag), the lowest id among them leads: everyone picks the same player.
// Returns null when that is you.
function leader() {
  const all = [{ id: NET.selfId, host: NET.host, me: true }, ...Object.values(NET.peers).filter((p) => p.hello)];
  const hosts = all.filter((p) => p.host), pool = hosts.length ? hosts : all;
  const lead = pool.reduce((a, b) => (b.id < a.id ? b : a));
  return lead.me ? null : lead;
}
// The starting grid in the room's menu: you and every player on the same track, in the order a race would use
function lobbyOrder() {
  return racerOrder().filter((id) => id === NET.selfId || (NET.peers[id].level === level && !NET.peers[id].racing));
}

// The race running in the room: the highest race that another player is still driving (not finished, and heard
// from lately). While there is one, nobody can start a new race; newcomers can watch it.
function roomRace() {
  const now = performance.now();
  let r = "";
  for (const p of Object.values(NET.peers)) if (p.racing && now - p.seenAt < RACE_STALE && raceAfter(p.racing, r)) r = p.racing;
  return r;
}
// Start for everyone works when every connected player has said hello, the room has settled after the last join,
// and nobody is racing. So a start always goes out to players who are all in the menu and know the room's epoch.
function canStart() {
  if (NET.code && !NET.room) return false; // still joining a room (loading the library, connecting)
  if (!netOn()) return true;
  const now = performance.now();
  if (now - NET.joinedAt < SYNC_WAIT || now - NET.peerAt < SYNC_WAIT) return false;
  return Object.values(NET.peers).every((p) => p.hello) && !roomRace() && !leader() && racerOrder().length > 0;
}

// Did you make room `code`? Yes when you just made it (made), or made it earlier in this tab (a reload).
function roomHost(code, made) {
  if (made) { try { sessionStorage.setItem("rallyt-hosted", code); } catch (_) {} return true; }
  try { return sessionStorage.getItem("rallyt-hosted") === code; } catch (_) { return false; }
}
// host: you made this room (a new code), so you start its races; remembered for this tab, so a reload keeps it
async function netJoin(code, host) {
  code = String(code || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8);
  if (!code) return;
  if (typeof ownOff === "function") ownOff(); // your own track or car is not on the others' devices
  netLeave();
  const no = NET.tries; // netLeave() counts on: then this join is over, also when the same code is tried again
  NET.code = code;
  NET.host = roomHost(code, host);
  NET.fresh = true; NET.late = false;
  netStatus(t("connectServers")); // canStart() is false from here until the room is joined
  const opts = netOpts(); // as chosen now: a change while this waits counts for the next room
  const keys = turnServers(opts); // asked for while the library loads
  let lib;
  try { lib = await import(TRYSTERO_URL); }
  catch (e) { if (NET.tries === no) { NET.code = ""; netStatus(t("noLib")); } return; }
  // Trystero refuses to join a room again until it has finished leaving it
  await NET.leaving;
  const turn = await keys;
  if (NET.tries !== no) return; // left or joined another room meanwhile
  if (typeof RTCPeerConnection === "undefined") { NET.code = ""; netStatus(t("noRtc")); return; }
  NET.relays = lib.getRelaySockets || null;
  if (opts.way === "turn" && !turn.length) { NET.code = ""; netStatus(t("noTurn")); return; } // only through TURN, and there is none
  const room = openRoom(lib, code, turn, opts);
  if (!room) { NET.code = ""; netStatus(t("joinFailed")); return; }
  NET.joining = room; // left by netLeave() too, should you leave before it is ready
  // your id in the room (Trystero 0.27 makes its keys first); one per tab, so two windows are two players
  let self;
  try { self = await room.getSelf(); } catch (e) { self = null; }
  if (NET.joining !== room) return; // left (or joined another room) meanwhile: netLeave() left this one
  if (!self || !self.peerId) { netLeave(); netStatus(t("joinFailed")); return; }
  NET.joining = null; NET.room = room; NET.selfId = self.peerId; // (netLeave() emptied the players and results)
  // a fresh room: forget the old room's races (joining only happens from the menu, where no race is on)
  if (!racingNow()) { NET.race = ""; NET.top = ""; NET.epoch = 0; }
  NET.joinedAt = NET.aloneAt = performance.now();
  setTimeout(() => netStatus(""), SYNC_WAIT + 50);
  netStatus("");
  // the address bar gets the whole invitation link (track and version) from onNetChange() in main.js
  try { history.replaceState(null, "", "?room=" + code); } catch (_) {}
}

// Opens room `code` through the library and listens to it; null when the library refuses. identity "none": the
// keys that sign who you are live only as long as the page, nothing is stored (as in privacy.html), and every tab is
// a player of its own. Messages carry the sender's peerId, one per tab.
function openRoom(lib, code, turn = [], o = netOpts()) {
  let room;
  try { room = lib.joinRoom({ appId: APP_ID, relayConfig: { urls: o.relays.length ? o.relays : RELAYS }, rtcConfig: o.way === "turn" ? { iceTransportPolicy: "relay" } : {}, identity: "none", turnConfig: turn, rtcPolyfill: PeerConnection }, "kamer-v" + NET_PROTO + "-" + code); }
  catch (e) { return null; }
  // a targeted send to someone who just left rejects: nothing to do about it
  const act = (name) => {
    const a = room.makeAction(name);
    NET.send[name] = (data, to) => Promise.resolve(a.send(data, to ? { target: to } : undefined)).catch(() => {});
    return (fn) => a.onMessage((d, from) => fn(d, from && from.peerId));
  };
  const getHello = act("hello"), getPos = act("pos"), getStart = act("start"), getDone = act("done"), getKnock = act("knock"), getWear = act("wear"), getBots = act("bots"), getBump = act("bump");

  room.onPeerJoin(({ peerId: id }) => {
    NET.peers[id] = NET.peers[id] || { id, cur: null };
    NET.peerAt = performance.now();
    NET.send.hello(myHello(), id); netStatus("");
    // back after a lost connection: your finish may have been lost with it (someone new ignores it)
    if (NET.mine && NET.res) NET.send.done({ ...NET.mine, r: NET.res }, id);
    if (NET.wear) NET.wear.got.delete(id); // and how bent your car is, with the next position
    setTimeout(() => netStatus(""), SYNC_WAIT + 50);
  });
  // someone who was in the room leaves: say so for a few seconds (searchNote() in main.js)
  room.onPeerLeave(({ peerId: id }) => {
    const p = NET.peers[id];
    if (p && p.hello) NET.note = { key: "peerLeft", name: p.name, until: performance.now() + 6000 };
    removePeer(id);
    if (!peerCount()) NET.aloneAt = performance.now(); // the search starts again: its seconds count from here
    netStatus("");
  });
  // found through a relay, but no direct connection (WebRTC) could be made: Trystero tries again; say so meanwhile
  if (typeof room.onError === "function") room.onError((err) => {
    if (err && err.code === "peer-connect-failed") { NET.note = { key: "peerFailed", until: performance.now() + 12000 }; netStatus(""); }
  });
  // Everything from other players is checked before it touches the game: only finite numbers within reach,
  // only real season names, only results for the race we are in.
  const fin = (v, lim) => typeof v === "number" && Number.isFinite(v) && Math.abs(v) <= lim;
  getHello((d, id) => {
    if (!d || !id) return;
    const p = NET.peers[id] || (NET.peers[id] = { id, cur: null });
    const car = Math.max(0, Math.min(STOCK_CARS - 1, d.car | 0));
    const name = String(d.name || t("player")).slice(0, 16);
    const xl = d.xl === true; // the extra lights won as a prize (extraljus() in main.js)
    const up = cleanParts(CARS[car], d.up), pl = plateText(typeof d.pl === "string" ? d.pl.slice(0, 40) : "", PLATE_OWN), look = JSON.stringify(up) + pl; // what they bought that shows (myLooks() in garage.js), and the text on their number plates
    if (p.car !== car || p.name !== name || p.xl !== xl || p.look !== look || !p.mesh) { p.car = car; p.name = name; p.xl = xl; p.up = up; p.plate = pl; p.look = look; ghostMesh(p); }
    p.level = isLevel(d.level) ? d.level : ""; p.host = d.host === true; p.role = d.role === "watch" ? "watch" : "race";
    p.v = Number.isInteger(d.v) && d.v > 0 && d.v < 1e6 ? d.v : 0; // 0: a game from before hello carried its version
    p.fill = ROOM_FILL.includes(d.fill) ? d.fill : 0;
    p.hello = true; p.seenAt = performance.now();
    const r = raceKey(d.r) ? d.r : "";
    seeRace(r);
    p.racing = d.rr === true ? r : "";
    const grid = p.racing && Array.isArray(d.grid) && d.grid.length <= 32 ? d.grid.map(String) : null;
    p.bots = grid && readBots(d.bots, grid);
    if (grid && p.level && fin(d.ago, LATE_START) && d.ago >= 0) missedStart(p.level, grid, r, d.ago, p.bots);
    followLeader();
    netStatus("");
  });
  getPos((d, id) => {
    const p = NET.peers[id]; if (!p || !d) return;
    if (!fin(d.x, 5000) || !fin(d.z, 5000) || !fin(d.h, 1e6) || !fin(d.v, 200) || !fin(d.s, 2)) return;
    const r = raceKey(d.r) ? d.r : "";
    seeRace(r);
    p.racing = d.f ? "" : r; p.seenAt = performance.now();
    p.cur = { d: fin(d.d, 100) ? Math.max(0, d.d) / 100 : 0, x: d.x, z: d.z, h: d.h, v: d.v, s: d.s, l: Math.max(1, Math.min(LAPS + 1, d.l | 0)), i: ((d.i | 0) % M + M) % M, f: !!d.f, r, lv: isLevel(d.lv) ? d.lv : "", b: d.b === 1 ? 1 : 0, t: performance.now() };
  });
  getStart((d) => {
    if (!d || !isLevel(d.level) || !Array.isArray(d.order) || d.order.length > 32 || !raceKey(d.id)) return;
    const order = d.order.map(String);
    remoteStart(d.level, order, d.id, readBots(d.bots, order));
  });
  getKnock(onKnock); getBots(onBots); getBump(onBump);
  getWear((d, id) => { const p = NET.peers[id], w = p && readWear(d); if (w) p.wear = w; });
  getDone((d, id) => {
    const r = String(d.r || "");
    const p = NET.peers[id]; if (!p || !d || !r || r !== NET.res) return; // results of the race we drove or watched last
    if (!fin(d.total, 1e6) || !fin(d.best, 1e6) || d.total <= 0) return;
    const first = !NET.results[id];
    NET.results[id] = { name: p.name, total: d.total, best: d.best };
    if (first && typeof onPeerDone === "function") onPeerDone(id);
    if (typeof onNetChange === "function") onNetChange();
  });
  return room;
}

function netLeave() {
  const was = NET.room || NET.joining; NET.joining = null; NET.tries++;
  if (was) { try { NET.leaving = Promise.resolve(was.leave()).catch(() => {}); } catch (_) {} }
  for (const id in NET.peers) removePeer(id);
  NET.room = null; NET.code = ""; NET.host = false; NET.order = []; NET.bots = null; NET.send = {}; NET.peers = {}; NET.results = {}; NET.res = ""; NET.mine = null; NET.pend = null; NET.race = ""; NET.top = ""; NET.epoch = 0;
  try { history.replaceState(null, "", location.pathname); } catch (_) {}
  netStatus("");
}

function netOn() { return !!NET.room; }
// Something another racer knocked over in this race: the same obstacle (every player builds the same world, so it
// has the same number), still where it stood, falls the same way here. Checked like every message from others.
function onKnock(d) {
  const fin = (v, lim) => typeof v === "number" && Number.isFinite(v) && Math.abs(v) <= lim;
  if (!d || !d.r || d.r !== (NET.race || NET.watch) || d.lv !== T.key) return false;
  if (!Number.isInteger(d.i) || d.i < 0 || d.i >= obstacles.length) return false;
  if (!fin(d.x, 5000) || !fin(d.z, 5000) || !fin(d.vx, 100) || !fin(d.vz, 100) || !fin(d.w, 100)) return false;
  const o = obstacles[d.i], mtl = MATERIAL[o.kind];
  if (o.knocked || !mtl || mtl.m === Infinity || Math.hypot(o.x - d.x, o.z - d.z) > 1) return false;
  knock(o, d.vx, d.vz, d.w);
  return true;
}
// you knocked something over in a race of the room: tell the others which one and how it flies
function shareKnock(o) {
  // whenever the race goes on for you (also paused, in the settings or the help: a shared race does not stop), as pos
  if (!NET.room || !NET.race || mode === "menu") return; // (a spectator has no NET.race)
  const r = (n) => Math.round(n * 1000) / 1000;
  const b = o.base || o;
  netSend("knock", { i: obstacles.indexOf(o), x: r(b.x), z: r(b.z), vx: r(o.vx), vz: r(o.vz), w: r(o.w0 || 0), r: NET.race, lv: T.key });
}
// How many relays this tab reaches now ([open, all]); null when the library cannot tell. With none open, nobody can
// find you; the room says so (onNetChange() in main.js).
function relayCount() {
  try { const all = Object.values(NET.relays ? NET.relays() : {}); return all.length ? [all.filter((w) => w && w.readyState === 1).length, all.length] : null; }
  catch (_) { return null; }
}
function peerCount() { return Object.keys(NET.peers).length; }
function netSend(name, data) { if (NET.room && NET.send[name]) { try { NET.send[name](data); } catch (_) {} } }

function removePeer(id) {
  const p = NET.peers[id];
  if (p && p.mesh) { scene.remove(p.mesh.group); disposeTree(p.mesh.group); }
  delete NET.peers[id];
}

function ghostMesh(p) {
  if (p.mesh) { scene.remove(p.mesh.group); disposeTree(p.mesh.group); }
  const def = p.up ? tunedCar(CARS[p.car], p.up, false, false) : CARS[p.car];
  p.col = def.col; p.mesh = raceCar(p.plate ? { ...def, plate: p.plate } : def, p.name, p.xl);
  p.mesh.group.visible = false;
  scene.add(p.mesh.group);
}

// Bends another player's car as theirs is in race `race`; whole again in the menu ("") and in the next race. Their
// list normally only grows during a race, so only the new dents are pressed in; when one was left out (WEAR_MAX), or the
// car was built again (ghostMesh()), it gets them all.
function wearGhost(p, race) {
  const m = p.mesh, w = race && p.wear && p.wear.r === race ? p.wear : null, was = m.worn || null;
  if (w === was) return;
  const same = (a, b) => b && a.lx === b.lx && a.lz === b.lz && a.nx === b.nx && a.nz === b.nz && a.d === b.d;
  const done = w && was && was.r === w.r && was.dents.every((d, i) => same(d, w.dents[i])) ? was.dents.length : 0;
  if (was && !done) dentCar(m, [], null, true);
  if (w) dentCar(m, w.dents.slice(done), w.dmg);
  const sag = tyreSag(w && w.dmg); m.body.rotation.x = sag.x; m.body.rotation.z = sag.z;
  m.worn = w;
}

// Draws the other cars: a little ahead of their last known position, eased so they never jump.
function stepGhosts(dt) {
  const now = performance.now();
  for (const id in NET.peers) {
    const p = NET.peers[id], g = p.mesh && p.mesh.group;
    if (!g) continue;
    wearGhost(p, mode === "menu" ? "" : NET.watch || NET.race);
    let c = p.cur;
    const live = !!c && mode !== "menu" && c.r === (mode === "watch" ? NET.watch : NET.race) && now - c.t < 3000;
    // no position from this race yet (the countdown, or a moment after the start): they stand in their grid slot;
    // in the room's menu everyone on your track stands on the grid beside you
    if (!live) {
      const cur = mode === "watch" ? NET.watch : NET.race;
      const order = mode === "menu" ? (netOn() && !NET.watch ? lobbyOrder() : []) : cur && !(c && c.r === cur) ? NET.order : [];
      // (a spectator is not on the grid: a single racer stands there alone, and the spectator still sees them)
      c = order.includes(id) ? gridPose(id, order) : null;
    }
    const show = !!c;
    g.visible = show;
    if (!show) { p.kick = null; continue; }
    grimeCar(p.mesh, live ? c.d || 0 : 0); brakeLights(p.mesh, live && c.b ? 1 : 0); reverseLights(p.mesh, live && c.v < -0.5 ? 1 : 0);
    const age = live ? Math.min(0.25, (now - c.t) / 1000) : 0;
    let tx = c.x + Math.sin(c.h) * c.v * age, tz = c.z + Math.cos(c.h) * c.v * age;
    // a push from our car: the offset it has moved them so far (it evolves in collide.js, in the fixed step)
    if (p.kick) { tx += p.kick.ox; tz += p.kick.oz; }
    if (!p.shown || Math.hypot(tx - g.position.x, tz - g.position.z) > 25) { g.position.set(tx, heightAt(tx, tz, c.i), tz); g.rotation.y = c.h; p.shown = true; }
    const k = Math.min(1, dt * 12);
    g.position.x += (tx - g.position.x) * k; g.position.z += (tz - g.position.z) * k;
    g.position.y = heightAt(g.position.x, g.position.z, c.i); // on the road where it is drawn: never in it, never above it
    let dh = c.h - g.rotation.y; dh = Math.atan2(Math.sin(dh), Math.cos(dh)); g.rotation.y += dh * k; tiltCar(g, c.i, k);
    p.mesh.wheels[0].rotation.y = p.mesh.wheels[1].rotation.y = c.s * 0.45;
    p.mesh.wheels.forEach((w) => { w.children[0].rotation.x += c.v * dt / 0.42; });
    if (live && p.mesh.worn && Math.hypot(g.position.x - camera.position.x, g.position.z - camera.position.z) < WEAR_FAR) wearPuffs(g.position, g.rotation.y, CARS[p.car], p.mesh.worn.dmg, c.v, dt);
    if (live && Math.hypot(g.position.x - camera.position.x, g.position.z - camera.position.z) < 70) oilSmoke(g.position, g.rotation.y, CARS[p.car], c.v > 3 ? 0.7 : 0, dt);
  }
}
// where a player stands on the starting grid, standing still
function gridPose(id, order) {
  const slot = gridSlot(order.indexOf(id), order.length), s = S[slot.i];
  return { x: s.x + s.nx * slot.side, z: s.z + s.nz * slot.side, h: Math.atan2(s.tx, s.tz), v: 0, s: 0, i: slot.i };
}
// @license-end
