# Join in

Svenska Rallyt is free and open-source software (FLOSS: free/libre and open source). You may play it, look at how it works, copy it, change it and share it, also as a variant of your own. Everyone can help to make the game better, and you need not be a programmer for that.

You may write in Dutch, English or Swedish.

## A track or a car

The quickest way in, without programming:

1. In the game, open 📦 *Own tracks and cars* and copy the instructions for the AI, or start from one of the game's own tracks and cars in [`examples/`](examples/). The format is explained in [`js/own-files.md`](js/own-files.md).
2. Open the file in the game and try it. The game says what to change when something is not right.
3. Share it with whoever you like. You need nobody's permission, and nothing goes through us.

Would you like to see it **in the game itself**, for everyone? [Open an issue](https://github.com/w3nl/svenska-rallyt/issues/new) with the file, or its text, and tell what the track or car is about. What fits best:

- **a track**: a real place in Sweden, with the landscape and the animals that belong there;
- **a car**: in the spirit of a classic Swedish car, with a name of its own, and no real brand names, model names, badges or logos.

Not everything can become part of the game, but your file keeps working for you and whoever you share it with.

## An idea, a mistake or a translation

- **Something goes wrong?** [Open an issue](https://github.com/w3nl/svenska-rallyt/issues/new): what you did, what happened, on which device and in which browser or app, and the version (at the bottom of the settings).
- **An idea?** Look in [`docs/ideas.md`](docs/ideas.md) and [`docs/roadmap.md`](docs/roadmap.md) whether it is there already, and open an issue.
- **A better text?** Every text is in [`js/i18n.js`](js/i18n.js), in Dutch, English and Swedish side by side. Tell us in an issue, or change it in a pull request.

## Support

Not everyone has time to join in, and that is fine. Would you like to support the game in another way? That can, if you wish, through [GitHub Sponsors](https://github.com/sponsors/w3nl) or [Patreon](https://www.patreon.com/w3news). The game stays free for everyone either way.

## Code

The game is plain HTML, CSS and JavaScript, without a build step:

```bash
npm start        # play it at http://127.0.0.1:4191/
npm run check    # scripts, versions, the offline list
npm ci && npx playwright install chromium   # once, for the tests
npm test         # plays the game
```

[`docs/blueprint.md`](docs/blueprint.md) says what the game stands for and what we agreed on pull requests, and [`AGENTS.md`](AGENTS.md) how the code fits together (for people and AI alike). Fork the repository, make your change on a branch and open a pull request. For something large, open an issue first, so that nobody works for nothing.

## A variant of your own

Go ahead: fork the repository and make your own rally of it. If you pass your variant on, the licence asks you to keep the copyright and licence notices, to say that you changed it, and to give its source code under the same licence, so that the next person has the same freedom.

## The licence

The game is GPL-3.0-or-later ([`LICENSE`](LICENSE)). What you contribute comes under the same licence, and stays yours. Contribute only what you made yourself or what has a free licence that allows it (CC0 where possible), and say where it comes from. What others made, in `vendor/`, keeps its own free licence, which is beside it.
