// @license magnet:?xt=urn:btih:1f739d935676111cfff4b4693e3816e664797050&dn=gpl-3.0.txt GPL-3.0
// Svenska Rallyt: how you connect in a room, for who wants to choose: directly or through a TURN server, a TURN server
// of your own, and which relays. Kept on this device (localStorage "rallyt-net", also read by connection.html) and used
// from the next room you join (netJoin() in net.js).

const WAYS = ["auto", "direct", "turn"];
// a relay's address as wss://…, or "" when it is not one (a page on https may only use wss)
function relayUrl(s) {
  s = String(s || "").trim(); if (!s) return "";
  if (!/^[a-z]+:\/\//i.test(s)) s = "wss://" + s;
  try { const u = new URL(s); return u.protocol === "wss:" && !u.username && !u.password && /^[\w.-]+$/.test(u.hostname) && (u.hostname.includes(".") || u.hostname === "localhost") ? u.href.replace(/\/$/, "") : ""; }
  catch (_) { return ""; }
}
// a TURN server's address (turn: or turns:) or a key service's (https:), or "" when it is neither (or holds a name or
// password before an @: a browser does not fetch such an address)
function turnUrl(s) {
  s = String(s || "").trim();
  if (/^turns?:[\w.-]+(:\d+)?(\?transport=(udp|tcp))?$/.test(s)) return s;
  try { const u = new URL(s); return u.protocol === "https:" && !u.username && !u.password ? u.href : ""; } catch (_) { return ""; }
}
// The choices, checked again on every read: { way, relays ([] is the game's own list), turn, user, pass }
function netOpts() {
  let d; try { d = JSON.parse(localStorage.getItem("rallyt-net") || "{}"); } catch (_) {}
  d = d && typeof d === "object" ? d : {};
  return {
    way: WAYS.includes(d.way) ? d.way : "auto",
    relays: (Array.isArray(d.relays) ? d.relays : []).map(relayUrl).filter(Boolean).slice(0, 20),
    turn: turnUrl(d.turn), user: String(d.user || ""), pass: String(d.pass || "")
  };
}
function saveNetOpts(change) {
  try { localStorage.setItem("rallyt-net", JSON.stringify({ ...netOpts(), ...change })); } catch (_) {}
}

// Open on "your own" while nothing is filled in yet, and the address you had when you switch back and forth
const netOwn = { turn: false, relays: false, lastTurn: "", lastRelays: [] };
// what counts now, beside the heading, so you also see it while the panel is closed
function showNetNow() {
  const el = document.getElementById("netNow"); if (!el) return;
  const o = netOpts();
  el.textContent = [t("way_" + o.way), o.way !== "direct" && o.turn && t("nowServer"), o.relays.length && t("nowRelays")].filter(Boolean).join(" · ");
}
// your choices for connection.html. Only a plain https address goes along: a password, or a token in a longer address,
// stays here, and the page then says that it did not test your server
function testHash() {
  const { way, relays, turn } = netOpts(), plain = /^https:\/\/[^/?#@]+\/?$/.test(turn);
  return encodeURIComponent(JSON.stringify({ v: GAME_VERSION, way, relays, turn: plain ? turn : "", kept: !!turn && !plain }));
}
// Every choice has one place of its own: how you connect, each way with what it does; then, under "Your own server and
// relays", the server and the relays: the game's, or your own with its fields. Direct has no server. That part opens by
// itself when something in it was changed, so no choice works unseen.
function buildNetOpts(focus) {
  showNetNow();
  const box = document.getElementById("netOptsBody"); if (!box) return;
  const o = netOpts(), more = document.getElementById("netMore"), isLogin = (u) => /^turns?:/.test(u);
  const ownTurn = !!o.turn || netOwn.turn, ownRelays = o.relays.length > 0 || netOwn.relays, server = o.way !== "direct";
  const field = (id, label, value, type = "text", more = "") => `<label for="${id}">${t(label)}</label><input id="${id}" type="${type}" value="${esc(value)}" autocomplete="off" autocapitalize="off" spellcheck="false"${more}>`;
  const ways = WAYS.map((w) => `<button data-way="${w}" class="${o.way === w ? "on" : ""}" aria-pressed="${o.way === w}"><b>${t("way_" + w)}${w === "auto" ? ` <i>${t("wayBest")}</i>` : ""}</b><span>${t("wayHelp_" + w)}</span></button>`).join("");
  const pick = (id, label, own) => `<div class="nethead" id="${id}Label">${t(label)}</div><div class="seg3" id="${id}" role="group" aria-labelledby="${id}Label">` +
    [false, true].map((v) => `<button data-own="${v}" class="${own === v ? "on" : ""}" aria-pressed="${own === v}">${t(v ? "netOwn" : "netGame")}</button>`).join("") + "</div>";
  const note = (id) => `<p class="help netnote" id="${id}" role="status"></p>`;
  const turnBox = pick("pickTurn", "netServer", ownTurn) + (ownTurn
    ? field("ownTurn", "ownTurn", o.turn, "text", ' inputmode="url" placeholder="https://…"') + note("turnNote") + `<p class="help">${t("ownTurnHelp")}</p>` +
      `<div id="turnLogin"${isLogin(o.turn) ? "" : " hidden"}>${field("turnUser", "turnUser", o.user)}${field("turnPass", "turnPass", o.pass, "password")}</div>`
    : `<p class="help">${t("gameTurnHelp")}</p>`);
  const relayBox = pick("pickRelays", "netRelays", ownRelays) + (ownRelays
    ? `<label for="ownRelays">${t("ownRelays")}</label><textarea id="ownRelays" rows="5" autocapitalize="off" spellcheck="false">${esc((o.relays.length ? o.relays : RELAYS).join("\n"))}</textarea>` + note("relayNote") : "") +
    `<p class="help">${t("ownRelaysHelp")}</p>`;
  const changed = o.way !== "auto" || ownTurn || ownRelays;
  box.innerHTML = `<p class="help">${t("netOptsHelp")}</p>` +
    `<div class="nethead" id="netWayLabel">${t("netWay")}</div><div id="netWay" role="group" aria-labelledby="netWayLabel">${ways}</div>` +
    `<details id="netMore"${(server && ownTurn) || ownRelays || (more && more.open) ? " open" : ""}><summary>${t(server ? "netMore" : "netMoreDirect")}</summary>${server ? turnBox : ""}${relayBox}</details>` +
    `<a class="ghost" id="netTest" target="_blank" rel="noopener" href="${ANDROID_APP ? SITE_URL : ""}connection.html?lang=${LANG}">${t("netTest")}</a><p class="help">${t("netTestHelp")}</p>` +
    (changed ? `<button id="netReset" class="ghost wide">${t("netReset")}</button>` : "");
  const say = (id, bad, key, vars) => { const n = $(id); n.classList.toggle("bad", bad); n.textContent = key ? t(key, vars) : ""; };
  const saved = (id, change) => { saveNetOpts(change); say(id, false, "netSaved"); showNetNow(); };
  box.querySelectorAll("[data-way]").forEach((b) => (b.onclick = () => { saveNetOpts({ way: b.dataset.way }); buildNetOpts(`[data-way="${b.dataset.way}"]`); }));
  box.querySelectorAll("#pickTurn button").forEach((b) => (b.onclick = () => {
    const own = b.dataset.own === "true"; if (own === ownTurn) return;
    if (!own) netOwn.lastTurn = netOpts().turn; // as saved by now, not when this was drawn
    netOwn.turn = own; saveNetOpts({ turn: own ? netOwn.lastTurn : "" }); buildNetOpts(`#pickTurn [data-own="${own}"]`);
  }));
  box.querySelectorAll("#pickRelays button").forEach((b) => (b.onclick = () => {
    const own = b.dataset.own === "true"; if (own === ownRelays) return;
    if (!own) netOwn.lastRelays = netOpts().relays;
    netOwn.relays = own; saveNetOpts({ relays: own ? netOwn.lastRelays : [] }); buildNetOpts(`#pickRelays [data-own="${own}"]`);
  }));
  if (server && ownTurn) {
    if (!o.turn) say("turnNote", false, "turnEmpty");
    $("ownTurn").onchange = (e) => {
      const s = e.target.value.trim(), url = turnUrl(s);
      if (s && !url) { say("turnNote", true, "netBad", { a: s }); return; }
      netOwn.turn = true; saved("turnNote", { turn: url }); $("turnLogin").hidden = !isLogin(url);
      if (!url) say("turnNote", false, "turnEmpty");
    };
    $("turnUser").onchange = (e) => saved("turnNote", { user: e.target.value.trim() });
    $("turnPass").onchange = (e) => saved("turnNote", { pass: e.target.value });
  }
  if (ownRelays) $("ownRelays").onchange = (e) => {
    const lines = e.target.value.split(/[\s,]+/).filter(Boolean), good = [...new Set(lines.map(relayUrl).filter(Boolean))], wrong = lines.filter((l) => !relayUrl(l));
    // the game's own list is not stored, so a newer list in a next release is used too
    const same = good.length === RELAYS.length && good.every((u) => RELAYS.includes(u));
    netOwn.relays = true; saved("relayNote", { relays: same ? [] : good });
    if (wrong.length) say("relayNote", true, "netBad", { a: wrong.join(", ") });
    if (!good.length) e.target.value = RELAYS.join("\n");
  };
  if (changed) $("netReset").onclick = () => {
    try { localStorage.removeItem("rallyt-net"); } catch (_) {}
    Object.assign(netOwn, { turn: false, relays: false, lastTurn: "", lastRelays: [] });
    $("netMore").open = false; buildNetOpts('[data-way="auto"]');
  };
  // the app's test page opens on the website, which cannot read the app's choices
  if (ANDROID_APP) $("netTest").onclick = (e) => { e.currentTarget.href = `${SITE_URL}connection.html?lang=${LANG}#` + testHash(); };
  if (focus) box.querySelector(focus)?.focus({ preventScroll: true });
}
{
  const d = document.getElementById("netOpts"); // (not there on a page from the release before)
  if (d) d.addEventListener("toggle", (e) => { if (e.target === d && d.open) buildNetOpts(); });
  showNetNow();
}
// @license-end
