# Svenska Rallyt on Cloudflare Pages: a preview of every pull request

The live game stays on GitHub Pages (`.github/workflows/pages.yml`). Cloudflare Pages builds the **same site** from every
pull request on a free URL of its own, so a change can be played on a phone, or raced together in two windows, before it
is merged. Nothing in the repository is needed for it: the build is set up once in Cloudflare's dashboard. It works the
same way as for Timmy (`w3nl/timmy`) and Albertsmaheert (`w3nl/albertsmaheert`), both in their `docs/cloudflare-pages.md`.

- **Free:** unlimited sites, requests and bandwidth, 500 builds a month.
- **One origin per preview** (`https://<hash>.svenska-rallyt.pages.dev`): its settings, language (`localStorage`) and
  service worker never mix with the live game or with another preview.
- **A link on the pull request:** Cloudflare's GitHub app posts a comment with the preview URL and updates it on every push.
- **Not in search engines:** Cloudflare sends `X-Robots-Tag: noindex` on every preview URL by itself.

## Setting it up (once)

This was done in December 2026; the steps are here to check the settings or to set it up again.

1. Log in at <https://dash.cloudflare.com> (the account that already holds Timmy and Albertsmaheert).
2. *Workers & Pages* → *Create application* → *Pages* → *Import an existing Git repository* → *Connect GitHub*. The
   Cloudflare app is already installed for `w3nl/timmy` and `w3nl/albertsmaheert`: choose *Add account* / *Configure*
   (or GitHub → *Settings* → *Applications* → *Cloudflare Workers and Pages* → *Configure*) and add
   `w3nl/svenska-rallyt` under *Only select repositories*. Then pick the repository.
3. **Set up builds and deployments:**
   - Project name: `svenska-rallyt`: the project lives at **`svenska-rallyt.pages.dev`** (no suffix was needed,
     unlike Timmy's `timmy-7it.pages.dev`).
   - Production branch: `main`.
   - Framework preset: *None*.
   - Build command: `node tools/build-site.js`
   - Build output directory: `_site`
   - Root directory: empty.
   - Environment variables (*Advanced*): `SKIP_DEPENDENCY_INSTALL` = `1`. The build only copies files and needs nothing
     from npm; this skips installing Playwright (the dev dependency for the tests) for nothing. No `NODE_VERSION`:
     Cloudflare reads the Node version from `.nvmrc`, as the workflows do, so the two stay in step.
4. *Save and Deploy*. The first build deploys `main` to `https://svenska-rallyt.pages.dev`.

## Only previews, only when the game changes

In the project: *Settings* → *Builds*.

- **Branch control:** turn *Enable automatic production branch deployments* off, so `svenska-rallyt.pages.dev` does not
  become a second live site (GitHub Pages stays the real one); set *Preview branch* to *All non-Production branches*.
- **Build watch paths:** *Include paths*:
  `index.html, privacy.html, relays.html, connection.html, LICENSE, manifest.webmanifest, sw.js, css/*, js/*, vendor/*, icons/*, tools/build-site.js`.
  That is everything the build copies (`FILES` in `tools/build-site.js`) plus the build script itself. A pull request
  that only touches `docs/`, `tests/`, the other `tools/` or the workflows then builds nothing and saves builds for the
  month. `npm run check` (`tools/check.js`) fails when this list and `FILES` drift apart: when the game gets a new
  top-level file or folder, add it to `FILES`, to the list above **and** to the watch paths in Cloudflare's dashboard.

## Using a preview

- Open a pull request (or push to a branch): after a minute the Cloudflare bot comments with the URL, and the check
  *Cloudflare Pages* links to it. A branch pushed before the project was connected gets no preview until its next push
  that touches the game.
- **No comment with the link?** Cloudflare only writes it when it builds while the pull request is open. A branch that was
  pushed some minutes before its pull request was opened is built already, and later pushes that touch only tests build
  nothing, so the comment never comes (pull request 167, December 2026). So open the pull request right after the push.
  Afterwards: the check *Cloudflare Pages* on the last commit that touched the game has the link, and the next push that
  touches the game, or *Retry deployment* in Cloudflare's dashboard, builds again.
- Every push gets its own URL (`https://<hash>.svenska-rallyt.pages.dev`), and the branch a fixed one
  (`https://<branch>.svenska-rallyt.pages.dev`, with `/` and other odd characters turned into `-`, so
  `claude/new-car` becomes `https://claude-new-car.svenska-rallyt.pages.dev`): the branch URL always shows the latest push.
- `?lang=nl`, `?lang=en` and `?lang=sv` work as on the live site.
- **Racing together:** WebRTC works on `pages.dev` (unlike in the Claude artifact preview), so open the preview in two
  windows or on two devices. The invitation link (*Race together*) uses the address it was made on, so a link made in a
  preview invites into that preview. Rooms are found by app id, `NET_PROTO` and room code only, not by address: a preview
  and the live game with the same `NET_PROTO` meet in the same room when they use the same code. That is handy to check
  that a change still races against the live game; when a change alters a message or the race rules, `NET_PROTO` goes up
  (`AGENTS.md`) and the preview lands in a room of its own.
- *Install* works on a preview as well, but installs that preview as a separate app; install the live game from GitHub
  Pages.
- Pull requests from **forks** are not built (Cloudflare does not build them); a maintainer can push the branch to this
  repository to get a preview.

## Keeping previews private (optional)

Previews are public by default, though their URLs are not listed anywhere. To lock them: *Settings* → *General* →
*Access policy* → *Enable* puts Cloudflare Access (free for up to 50 users) in front of every preview URL, so only
the e-mail addresses you allow can open them.

## Removing it

*Settings* → *General* → *Delete project*, and remove `w3nl/svenska-rallyt` from the Cloudflare app under GitHub →
*Settings* → *Applications*.
