# The game's own voice

The co-driver's pace notes and the narrator's captions, spoken by [Piper](https://github.com/OHF-Voice/piper1-gpl)
(GPL-3.0) and made by `npm run voice` (`tools/voice.js` and `tools/voice.py`): one file per language, voice and kind
(`co-<lang>-<voice>.mp3`, `story-<lang>-<voice>.mp3`, and `trip-<lang>-<voice>.mp3` for the journey of the neighbours' rally and `van-<lang>-<voice>.mp3` for the story of the caravan race): the player picks the voice in the settings, and in `voice.json` where each line starts and how long it lasts, by a hash of
its text (`voiceId()` in `js/codriver.js`).

| Language | In the game | Piper voice | Data it was trained on | Licence |
|---|---|---|---|---|
| Dutch | Pim | `nl_NL-pim-medium` | [NabuCasa voice datasets](https://github.com/NabuCasa/voice-datasets) | CC0 |
| Dutch | Ronnie | `nl_NL-ronnie-medium` | [NabuCasa voice datasets](https://github.com/NabuCasa/voice-datasets) | CC0 |
| Dutch (Flemish) | Nathalie | `nl_BE-nathalie-medium` | [dataset-voice-nathalie](https://github.com/rhasspy/dataset-voice-nathalie) | CC0 |
| English | Cori | `en_GB-cori-high` | recordings from [LibriVox](https://librivox.org) ([model](https://brycebeattie.com/files/tts/)) | public domain |
| English (Scottish) | Alba | `en_GB-alba-medium` | [CSTR, University of Edinburgh](https://datashare.ed.ac.uk/handle/10283/3270) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| English (northern) | Northern | `en_GB-northern_english_male-medium` | [OpenSLR 83](http://www.openslr.org/83/), Google | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| Swedish | NST | `sv_SE-nst-medium` | [NST](https://www.nb.no/sprakbanken/en/resource-catalogue/oai-nb-no-sbr-17/), trained by KBLab at the National Library of Sweden | CC0 |

The voices come from [rhasspy/piper-voices](https://huggingface.co/rhasspy/piper-voices) (their `MODEL_CARD`s give the
above). The recordings made with the CC0 and public-domain voices are released under CC0; those made with Alba are under CC BY 4.0 and those made with Northern under CC BY-SA 4.0, with the attribution above. (The other Swedish Piper voice, `lisa`, gives no licence, so it is not used.)
