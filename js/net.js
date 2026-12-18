// @license magnet:?xt=urn:btih:1f739d935676111cfff4b4693e3816e664797050&dn=gpl-3.0.txt GPL-3.0
// Svenska Rallyt: racing together, peer to peer over WebRTC.
// Trystero (MIT, loaded from a CDN only when you join a room) finds the other players through public Nostr
// relays; after that the cars' positions go straight from browser to browser. There is no server of our own.
//
// Messages (Trystero action names are at most 12 bytes):
//   hello {name, car, level, r, rr, host, role} who you are, the race you are racing (rr) if any, whether you made
//                                  the room (host: you choose the track and start the races) and how you take part
//                                  (role "race" or "watch": spectators are left off the grid and watch every race);
//                                  sent on joining, to every newcomer, when you change car, track or role and when
//                                  you go back to the menu
//   pos   {x, z, h, v, s, l, i, f, r, lv} 15 times a second while racing: position, lap, finished, race and its level
//   start {level, order, id}       someone pressed Start: race `id` ("epoch:starter", see raceKey() in main.js) on that track
//   done  {total, best, r}         finished all laps of race r (pos also carries r)
//   knock {i, x, z, vx, vz, w, r, lv} you knocked obstacle number i (standing at x, z) over in race r on level lv:
//                                  it flies off at vx, vz with your car's spin w, the same on every screen

const TRYSTERO_URL = "https://cdn.jsdelivr.net/npm/trystero@0.21.6/+esm";
const APP_ID = "nl.w3nl.svenska-rallyt";
// The public Nostr relays through which players in a room find each other (after that the game goes browser to
// browser). Trystero 0.21.6 would pick 5 from its own list of 2024, and many of those relays have since gone, so two
// players could sit in the same room and never meet. These come from the list Trystero keeps today (0.27); everyone
// uses all of them, so one living relay in common is enough. Changing the list changes where rooms meet: raise
// NET_PROTO with it.
const RELAYS = [
  "relay.primal.net", "relay.nostr.net", "relay.snort.social", "relay.ditto.pub", "nostr-pub.wellorder.net",
  "nostr.azzamo.net", "relay.nostr.com", "bucket.coracle.social", "nostr.data.haus", "nostr.sathoarder.com",
  "relay.mostro.network", "yabu.me"
].map((h) => "wss://" + h);
// The version of the messages below. It is part of the room's name, so a tab still running an older game (with
// other rules for starts and levels) lands in another room and never mixes with this one; reloading fetches the
// new game. Raise it whenever a message or the rules around it change in a way older games would get wrong.
const NET_PROTO = 11;

const NET = { room: null, code: "", host: false, role: "race", order: [], res: "", mine: null, pend: null, selfId: "", peers: {}, send: {}, status: "", results: {}, race: "", top: "", epoch: 0, joinedAt: 0, peerAt: 0, watch: "" };
// After joining a room, or after someone joins, give the hellos a moment before Start for everyone works.
const SYNC_WAIT = 1500;
// A player who sent nothing for this long no longer counts as racing (closed the tab, lost the connection).
const RACE_STALE = 5000;

function netStatus(text) { NET.status = text; if (typeof onNetChange === "function") onNetChange(); }

function newRoomCode() {
  const A = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let s = ""; for (let i = 0; i < 5; i++) s += A[Math.floor(Math.random() * A.length)];
  return s;
}

// hello also tells whether you are racing, and which race
function myHello() { return { name: playerName(), car: carI, level, r: NET.race, rr: racingNow(), host: NET.host, role: NET.role, v: GAME_VERSION }; }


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
  netLeave();
  NET.code = code;
  NET.host = roomHost(code, host);
  NET.fresh = true; NET.late = false;
  netStatus(t("connecting")); // canStart() is false from here until the room is joined
  let lib;
  try { lib = await import(TRYSTERO_URL); }
  catch (e) { NET.code = ""; netStatus(t("noLib")); return; }
  // Trystero closes a room it leaves only ~0.1 s later, and until then joinRoom() hands back that dying room
  await NET.leaving;
  if (NET.code !== code) return; // left or joined another room meanwhile
  if (typeof RTCPeerConnection === "undefined") { NET.code = ""; netStatus(t("noRtc")); return; }
  NET.lib = lib; NET.relays = lib.getRelaySockets || null;
  if (!openRoom(lib, code)) { NET.code = ""; netStatus(t("joinFailed")); return; }
  NET.selfId = lib.selfId; NET.peers = {}; NET.results = {}; NET.res = ""; NET.mine = null;
  // a fresh room: forget the old room's races (joining only happens from the menu, where no race is on)
  if (!racingNow()) { NET.race = ""; NET.top = ""; NET.epoch = 0; }
  NET.joinedAt = performance.now();
  setTimeout(() => netStatus(""), SYNC_WAIT + 50);
  clearInterval(NET.check); NET.check = setInterval(roomCheck, 1000);
  netStatus("");
  // the address bar gets the whole invitation link (track and version) from onNetChange() in main.js
  try { history.replaceState(null, "", "?room=" + code); } catch (_) {}
}

// Opens room `code` through the library and listens to it; false when the library refuses. Called on joining, and
// again by roomCheck() while you are alone in the room.
function openRoom(lib, code) {
  let room;
  const Pc = typeof RTCPeerConnection === "function" ? quickIce(RTCPeerConnection) : undefined;
  try { room = lib.joinRoom({ appId: APP_ID, relayUrls: RELAYS, rtcPolyfill: Pc }, "kamer-v" + NET_PROTO + "-" + code); }
  catch (e) { return false; }
  NET.room = room; NET.openedAt = performance.now(); NET.sockets = relaySockets();
  const act = (name) => { const [send, get] = room.makeAction(name); NET.send[name] = send; return get; };
  const getHello = act("hello"), getPos = act("pos"), getStart = act("start"), getDone = act("done"), getKnock = act("knock");

  room.onPeerJoin((id) => {
    NET.peers[id] = NET.peers[id] || { id, cur: null };
    NET.peerAt = performance.now();
    NET.send.hello(myHello(), id); netStatus("");
    setTimeout(() => netStatus(""), SYNC_WAIT + 50);
  });
  room.onPeerLeave((id) => { removePeer(id); netStatus(""); });
  getHello((d, id) => {
    const p = NET.peers[id] || (NET.peers[id] = { id, cur: null });
    const car = Math.max(0, Math.min(CARS.length - 1, d.car | 0));
    const name = String(d.name || t("player")).slice(0, 16);
    if (p.car !== car || p.name !== name || !p.mesh) { p.car = car; p.name = name; ghostMesh(p); }
    p.level = Object.prototype.hasOwnProperty.call(LEVELS, d.level) ? d.level : ""; p.host = d.host === true; p.role = d.role === "watch" ? "watch" : "race";
    p.v = Number.isInteger(d.v) && d.v > 0 && d.v < 1e6 ? d.v : 0; // 0: a game from before hello carried its version
    p.hello = true; p.seenAt = performance.now();
    const r = raceKey(d.r) ? d.r : "";
    seeRace(r);
    p.racing = d.rr === true ? r : "";
    followLeader();
    netStatus("");
  });
  // Everything from other players is checked before it touches the game: only finite numbers within reach,
  // only real season names, only results for the race we are in.
  const fin = (v, lim) => typeof v === "number" && Number.isFinite(v) && Math.abs(v) <= lim;
  getPos((d, id) => {
    const p = NET.peers[id]; if (!p || !d) return;
    if (!fin(d.x, 5000) || !fin(d.z, 5000) || !fin(d.h, 1e6) || !fin(d.v, 200) || !fin(d.s, 2)) return;
    const r = raceKey(d.r) ? d.r : "";
    seeRace(r);
    p.racing = d.f ? "" : r; p.seenAt = performance.now();
    p.cur = { x: d.x, z: d.z, h: d.h, v: d.v, s: d.s, l: Math.max(1, Math.min(LAPS + 1, d.l | 0)), i: ((d.i | 0) % M + M) % M, f: !!d.f, r, lv: Object.prototype.hasOwnProperty.call(LEVELS, d.lv) ? d.lv : "", t: performance.now() };
  });
  getStart((d) => {
    if (!d || !Object.prototype.hasOwnProperty.call(LEVELS, d.level) || !Array.isArray(d.order) || d.order.length > 32 || !raceKey(d.id)) return;
    remoteStart(d.level, d.order.map(String), d.id);
  });
  getKnock(onKnock);
  getDone((d, id) => {
    const r = String(d.r || "");
    const p = NET.peers[id]; if (!p || !d || !r || r !== NET.res) return; // results of the race we drove or watched last
    if (!fin(d.total, 1e6) || !fin(d.best, 1e6) || d.total <= 0) return;
    const first = !NET.results[id];
    NET.results[id] = { name: p.name, total: d.total, best: d.best };
    if (first && typeof onPeerDone === "function") onPeerDone(id);
    if (typeof onNetChange === "function") onNetChange();
  });
  return true;
}

// While you are alone in a room, the room is opened again: at once when a relay's connection dropped and came back,
// and every ROOM_REFRESH anyway. Trystero 0.21.6 does not ask a relay that reconnected for the room's messages again,
// so after a while a tab heard nobody through it any more, and two players could sit in the same room for minutes
// without meeting. Opening the room again asks every relay afresh and announces you at once. Never while others are
// there: that would cut the connections to them.
const ROOM_REFRESH = 20000;
async function roomCheck() {
  const old = NET.room, code = NET.code;
  if (!old || !NET.lib || !code || NET.reopen || peerCount()) return;
  const now = relaySockets(), was = NET.sockets || {};
  const back = Object.keys(now).some((u) => was[u] && now[u] !== was[u] && now[u].readyState === 1);
  if (!back && performance.now() - NET.openedAt < ROOM_REFRESH) return;
  NET.reopen = true;
  try { await old.leave(); } catch (_) {} // the same room is only given anew once the old one is closed
  NET.reopen = false;
  if (NET.room !== old || NET.code !== code) return; // left, or joined another room, meanwhile
  for (const id in NET.peers) removePeer(id); // anyone who came in through the old room in that moment meets us again
  if (!openRoom(NET.lib, code)) { NET.room = null; NET.code = ""; netStatus(t("joinFailed")); }
  else netStatus("");
}
// the relays' sockets now, by address (a relay that reconnected has a new socket)
function relaySockets() {
  try { return Object.assign({}, NET.relays ? NET.relays() : {}); } catch (_) { return {}; }
}
// Trystero 0.21.6 waits until the browser has gathered all its ICE candidates (up to 5 s) before it answers an
// offer, but drops its own offer 4.8 s after sending it. With one slow or unreachable STUN server every answer came
// too late, and players could take minutes to meet, if they met at all. This RTCPeerConnection reports gathering as
// complete after ICE_WAIT (or sooner, when it really is), with the candidates found so far: by then those through
// STUN are in, which usually answer within a fraction of a second.
const ICE_WAIT = 2000;
function quickIce(Base) {
  return class extends Base {
    get iceGatheringState() { return this.iceDone ? "complete" : super.iceGatheringState; }
    async setLocalDescription(...a) {
      const r = await super.setLocalDescription(...a);
      clearTimeout(this.iceTimer); this.iceDone = false;
      this.iceTimer = setTimeout(() => {
        if (this.signalingState === "closed" || super.iceGatheringState === "complete") return;
        this.iceDone = true;
        try { this.dispatchEvent(new Event("icegatheringstatechange")); } catch (_) {}
      }, ICE_WAIT);
      return r;
    }
  };
}

function netLeave() {
  clearInterval(NET.check);
  if (NET.room) { try { NET.leaving = Promise.resolve(NET.room.leave()).catch(() => {}); } catch (_) {} }
  for (const id in NET.peers) removePeer(id);
  NET.room = null; NET.code = ""; NET.host = false; NET.order = []; NET.send = {}; NET.peers = {}; NET.results = {}; NET.res = ""; NET.mine = null; NET.pend = null; NET.race = ""; NET.top = ""; NET.epoch = 0;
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
  if (!NET.room || !NET.race || mode === "menu" || mode === "watch") return;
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
  p.mesh = makeCar(CARS[p.car], p.name);
  p.mesh.group.visible = false;
  scene.add(p.mesh.group);
}

// Draws the other cars: a little ahead of their last known position, eased so they never jump.
function stepGhosts(dt) {
  const now = performance.now();
  for (const id in NET.peers) {
    const p = NET.peers[id], g = p.mesh && p.mesh.group;
    if (!g) continue;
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
    const age = live ? Math.min(0.25, (now - c.t) / 1000) : 0;
    let tx = c.x + Math.sin(c.h) * c.v * age, tz = c.z + Math.cos(c.h) * c.v * age;
    // a push from our car: the offset it has moved them so far (it evolves in collide.js, in the fixed step)
    if (p.kick) { tx += p.kick.ox; tz += p.kick.oz; }
    if (!p.shown || Math.hypot(tx - g.position.x, tz - g.position.z) > 25) { g.position.set(tx, heightAt(tx, tz, c.i), tz); g.rotation.y = c.h; p.shown = true; }
    const k = Math.min(1, dt * 12);
    g.position.x += (tx - g.position.x) * k; g.position.z += (tz - g.position.z) * k;
    g.position.y = heightAt(g.position.x, g.position.z, c.i); // on the road where it is drawn: never in it, never above it
    let dh = c.h - g.rotation.y; dh = Math.atan2(Math.sin(dh), Math.cos(dh)); g.rotation.y += dh * k;
    p.mesh.wheels[0].rotation.y = p.mesh.wheels[1].rotation.y = c.s * 0.45;
    p.mesh.wheels.forEach((w) => { w.children[0].rotation.x += c.v * dt / 0.42; });
  }
}
// where a player stands on the starting grid, standing still
function gridPose(id, order) {
  const slot = gridSlot(order.indexOf(id), order.length), s = S[slot.i];
  return { x: s.x + s.nx * slot.side, z: s.z + s.nz * slot.side, h: Math.atan2(s.tx, s.tz), v: 0, s: 0, i: slot.i };
}
// @license-end
