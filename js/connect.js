// @license magnet:?xt=urn:btih:1f739d935676111cfff4b4693e3816e664797050&dn=gpl-3.0.txt GPL-3.0
// Svenska Rallyt: how you connect in a room, for who wants to choose: directly or through a TURN server, a TURN server
// of your own, and which relays. Kept on this device (localStorage "rallyt-net", also read by connection.html) and used
// from the next room you join (netJoin() in net.js).

const WAYS = ["auto", "direct", "turn"];
// a relay's address as wss://…, or "" when it is not one (a page on https may only use wss)
function relayUrl(s) {
  s = String(s || "").trim(); if (!s) return "";
  if (!/^[a-z]+:\/\//i.test(s)) s = "wss://" + s;
  try { const u = new URL(s); return u.protocol === "wss:" && !u.username && /^[\w.-]+$/.test(u.hostname) && (u.hostname.includes(".") || u.hostname === "localhost") ? u.href.replace(/\/$/, "") : ""; }
  catch (_) { return ""; }
}
// a TURN server's address (turn: or turns:) or a key service's (https:), or "" when it is neither
function turnUrl(s) {
  s = String(s || "").trim();
  if (/^turns?:[\w.-]+(:\d+)?(\?transport=(udp|tcp))?$/.test(s)) return s;
  try { const u = new URL(s); return u.protocol === "https:" && !u.username ? u.href : ""; } catch (_) { return ""; }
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

function buildNetOpts(focus) {
  const box = document.getElementById("netOptsBody"); if (!box) return;
  const o = netOpts(), plain = /^turns?:/.test(o.turn);
  const ways = WAYS.map((w) => `<button data-way="${w}" class="${o.way === w ? "on" : ""}" aria-pressed="${o.way === w}">${t("way_" + w)}</button>`).join("");
  const field = (id, label, value, type = "text") => `<label for="${id}">${t(label)}</label><input id="${id}" type="${type}" value="${esc(value)}" autocomplete="off" autocapitalize="off" spellcheck="false">`;
  // Only what belongs to the choice shows: Direct has no TURN fields, Through TURN shows them at once, and otherwise they
  // are under Advanced with the relays. That opens by itself when something in it was changed, so no choice works unseen.
  const turn = `${field("ownTurn", "ownTurn", o.turn)}<p class="help">${t("ownTurnHelp")}</p>` +
    `<div id="turnLogin"${plain ? "" : " hidden"}>${field("turnUser", "turnUser", o.user)}${field("turnPass", "turnPass", o.pass, "password")}</div>`;
  const relays = `<label for="ownRelays">${t("ownRelays")}</label><textarea id="ownRelays" rows="5" autocapitalize="off" spellcheck="false">${esc((o.relays.length ? o.relays : RELAYS).join("\n"))}</textarea><p class="help">${t("ownRelaysHelp")}</p>`;
  const more = document.getElementById("netMore"), changed = o.relays.length > 0 || (o.way === "auto" && !!o.turn);
  box.innerHTML = `<p class="help">${t("netOptsHelp")}</p>` +
    `<div class="nethead" id="netWayLabel">${t("netWay")}</div><div class="seg3" id="netWay" role="group" aria-labelledby="netWayLabel">${ways}</div><p class="help">${t("wayHelp_" + o.way)}</p>` +
    (o.way === "turn" ? turn : "") +
    `<p class="help bad" id="netBad" role="alert"></p>` +
    `<details id="netMore"${changed || (more && more.open) ? " open" : ""}><summary>${t("netMore")}</summary>${o.way === "auto" ? turn : ""}${relays}<button id="netReset" class="ghost wide">${t("netReset")}</button></details>` +
    `<a class="ghost" id="netTest" target="_blank" rel="noopener" href="${ANDROID_APP ? SITE_URL : ""}connection.html?lang=${LANG}">${t("netTest")}</a>`;
  const wrong = (list) => { $("netBad").textContent = list.length ? t("netBad", { a: list.join(", ") }) : ""; };
  box.querySelectorAll("[data-way]").forEach((b) => (b.onclick = () => { saveNetOpts({ way: b.dataset.way }); buildNetOpts(`[data-way="${b.dataset.way}"]`); }));
  if (o.way !== "direct") $("ownTurn").onchange = (e) => {
    const s = e.target.value.trim(), url = turnUrl(s);
    if (s && !url) { wrong([s]); return; }
    wrong([]); saveNetOpts({ turn: url }); $("turnLogin").hidden = !/^turns?:/.test(url);
  };
  if (o.way !== "direct") $("turnUser").onchange = (e) => saveNetOpts({ user: e.target.value.trim() });
  if (o.way !== "direct") $("turnPass").onchange = (e) => saveNetOpts({ pass: e.target.value });
  $("ownRelays").onchange = (e) => {
    const lines = e.target.value.split(/[\s,]+/).filter(Boolean), good = [...new Set(lines.map(relayUrl).filter(Boolean))];
    // the game's own list is not stored, so a newer list in a next release is used too
    const own = good.length === RELAYS.length && good.every((u) => RELAYS.includes(u));
    wrong(lines.filter((l) => !relayUrl(l))); saveNetOpts({ relays: own ? [] : good });
    if (!good.length) e.target.value = RELAYS.join("\n");
  };
  $("netReset").onclick = () => { try { localStorage.removeItem("rallyt-net"); } catch (_) {} $("netMore").open = false; buildNetOpts('[data-way="auto"]'); };
  if (focus) box.querySelector(focus)?.focus({ preventScroll: true });
}
{
  const d = document.getElementById("netOpts"); // (not there on a page from the release before)
  if (d) d.addEventListener("toggle", () => { if (d.open) buildNetOpts(); });
}
// @license-end
