# TURN: racing together on strict networks

Players connect browser to browser. Some networks (schools, offices, some mobile networks) do not allow that. A **TURN
server** then passes the messages on; they stay encrypted between the players. The game uses Cloudflare's TURN servers,
because they also work over port 443 with TLS, which looks like ordinary web traffic.

Cloudflare gives keys for them only to someone with a secret, and a secret cannot be in the game (everyone can read its
code). So a tiny Cloudflare Worker, `cloudflare/turn/`, keeps the secret and hands the game keys that last a day. **It is
set up** (`TURN_URL` in `js/net.js`, since version 56). When the Worker is down, or `TURN_URL` is empty, the game still
works, only without TURN.

## Set it up once

1. Log in at <https://dash.cloudflare.com>, open *Realtime* → *TURN Server* and create a TURN key named
   `svenska-rallyt`. Keep the page open: it shows the **Turn Token ID** and the **API Token** once.
2. On your own computer, in this repository:

   ```sh
   cd cloudflare/turn
   npx wrangler login
   npx wrangler deploy
   npx wrangler secret put TURN_KEY_ID          # paste the Turn Token ID
   npx wrangler secret put TURN_KEY_API_TOKEN   # paste the API Token
   ```

   Never put these two in the repository, an issue or a chat.
   Or without a terminal, in the dashboard: *Workers & Pages* → *Create application* → import this repository; project
   name `svenska-rallyt-turn`, build command empty, deploy command `npx wrangler deploy`, preview builds off, root
   directory `cloudflare/turn`, watch path `cloudflare/turn/*`. Then add the two as type *Secret* under the Worker's own
   *Settings* → *Variables & Secrets* and press *Deploy*. **Not in the *Build* block**: those exist only while building,
   and the Worker then answers `{"error":"not set up"}`.
3. `wrangler deploy` printed the address, like `https://svenska-rallyt-turn.<your-name>.workers.dev`. Try it first on one
   device: *Race together* → *Connection* → *Your own server and relays* → *Server*: *Your own*, then *Test the connection*. When there
   is no key, the test page says why.
4. That address is not secret. To give it to every player, put it in `TURN_URL` in `js/net.js`, raise `GAME_VERSION` and `CACHE`, and open a pull request.
5. Open `connection.html` on the preview and press *Test*: the TURN lines should say they work. Try it on the network that
   gave trouble too.

## Choosing it yourself

Under *Race together* → *Connection* every player can choose, for their own device:

- **How to connect:** *Automatic* (directly, otherwise through TURN), *Direct* (never TURN) or *Always through a server* (only TURN;
  good for testing it).
- **Your own server and relays**, each *The game's* or *Your own*:
  - **Server (TURN)**, not with *Direct*: the https address of a key service like this one, or a `turn:` / `turns:` address
    with a name and password. A key service must allow the game's origin (CORS). One player with a working TURN server is
    enough for a pair to connect.
  - **Relays.** Everyone in a room needs at least one in common, or they never find each other.

What counts now stands beside the heading *Connection*, also while it is closed.

## Good to know

- **Costs:** at the time of writing (December 2026) the first 1,000 GB a month is free, then $0.05 per GB
  ([pricing](https://developers.cloudflare.com/realtime/sfu/pricing)). Racing sends little, and only pairs of players
  that cannot connect directly use it. Check the usage in the dashboard now and then.
- **Abuse:** the Worker answers only the game's own addresses (`ORIGINS` in `worker.mjs`) and at most 60 times a minute
  per IP address. A program outside a browser can pretend to be the game. If the usage looks odd, delete the TURN key in
  the dashboard: the game goes on without TURN.
- **The Linux app** asks from `app://svenska-rallyt` (in `ORIGINS` since version 117): deploy the Worker once more for it.
- **A new address for the game** (another domain) must be added to `ORIGINS`, then deploy again.
- `connection.html` tests, step by step, whether a network can race together: relays, a direct connection (STUN), and each
  TURN address by really sending a message through it.
