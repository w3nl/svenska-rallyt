# The game's own voice

The co-driver's pace notes and the narrator's captions, spoken by [Piper](https://github.com/OHF-Voice/piper1-gpl)
(GPL-3.0) and made by `npm run voice` (`tools/voice.js` and `tools/voice.py`): one file per language and kind
(`co-<lang>.mp3`, `story-<lang>.mp3`), and in `voice.json` where each line starts and how long it lasts, by a hash of
its text (`voiceId()` in `js/codriver.js`).

| Language | Piper voice | Data it was trained on | Licence |
|---|---|---|---|
| Dutch | `nl_NL-pim-medium` | [NabuCasa voice datasets](https://github.com/NabuCasa/voice-datasets) | CC0 |
| English | `en_GB-cori-high` | recordings from [LibriVox](https://librivox.org) ([model](https://brycebeattie.com/files/tts/)) | public domain |
| Swedish | `sv_SE-nst-medium` | [NST](https://www.nb.no/sprakbanken/en/resource-catalogue/oai-nb-no-sbr-17/), trained by KBLab at the National Library of Sweden | CC0 |

The voices come from [rhasspy/piper-voices](https://huggingface.co/rhasspy/piper-voices) (their `MODEL_CARD`s give the
above). The recordings made with them are released under CC0.
