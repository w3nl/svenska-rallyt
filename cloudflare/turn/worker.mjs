// The key service for racing together on strict networks (docs/turn.md): a Cloudflare Worker that hands out
// short-lived keys for Cloudflare's TURN servers. The real key (the secrets TURN_KEY_ID and TURN_KEY_API_TOKEN) stays
// here; the game only ever gets keys that stop working after TTL. It is not part of the game's build.
const TTL = 24 * 3600; // seconds: long enough for an evening with the tab open
// Who may ask. A browser cannot lie about its origin (another program can, hence the rate limit in wrangler.toml).
const ORIGINS = [
  /^https:\/\/w3nl\.github\.io$/,                         // the live game
  /^https:\/\/([\w-]+\.)?svenska-rallyt\.pages\.dev$/,    // the previews of pull requests
  /^https:\/\/appassets\.androidplatform\.net$/,          // the Android app
  /^app:\/\/svenska-rallyt$/,                             // the Linux app
  /^http:\/\/(localhost|127\.0\.0\.1):4191$/              // npm start
];
// Of all addresses Cloudflare names, the fast one and the one that looks like ordinary web traffic: more only makes
// connecting slower (and browsers block port 53).
const WANTED = [/^turn:[\w.-]+:3478\?transport=udp$/, /^turns:[\w.-]+:443\?transport=tcp$/];

const reply = (status, body, origin) => new Response(body === null ? null : JSON.stringify(body), {
  status,
  headers: { "Content-Type": "application/json", "Cache-Control": "no-store", Vary: "Origin", ...(origin ? { "Access-Control-Allow-Origin": origin } : {}) }
});

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    if (!ORIGINS.some((o) => o.test(origin))) return reply(403, { error: "origin" });
    if (request.method !== "GET") return reply(405, { error: "method" }, origin);
    if (!env.TURN_KEY_ID || !env.TURN_KEY_API_TOKEN) return reply(503, { error: "not set up" }, origin);
    if (env.LIMIT) {
      const { success } = await env.LIMIT.limit({ key: request.headers.get("CF-Connecting-IP") || "?" });
      if (!success) return reply(429, { error: "too many" }, origin);
    }
    let data;
    try {
      const res = await fetch(`https://rtc.live.cloudflare.com/v1/turn/keys/${env.TURN_KEY_ID}/credentials/generate-ice-servers`, {
        method: "POST",
        headers: { Authorization: `Bearer ${env.TURN_KEY_API_TOKEN}`, "Content-Type": "application/json" },
        body: JSON.stringify({ ttl: TTL })
      });
      if (!res.ok) return reply(502, { error: "turn", status: res.status }, origin);
      data = await res.json();
    } catch (_) { return reply(502, { error: "turn" }, origin); }
    const iceServers = [].concat(data.iceServers || [])
      .map((s) => ({ ...s, urls: [].concat(s.urls || []).filter((u) => WANTED.some((w) => w.test(u))) }))
      .filter((s) => s.urls.length && s.username && s.credential);
    return iceServers.length ? reply(200, { iceServers }, origin) : reply(502, { error: "turn" }, origin);
  }
};
