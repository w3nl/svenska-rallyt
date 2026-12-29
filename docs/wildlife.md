# Wild animals per level

A wild animal is only on a level when it really lives somewhere in that area (the owner's rule). Farm animals may be anywhere, behind a
fence. `tests/animals.spec.js` compares this table with `wild`, `swans`, `seals` and `elk` in `LEVELS`: look an animal up before you add
it, and change both. Every animal with its picture and the levels it lives on: [animals.md](animals.md).

| Level | Place | Animals | Moose | Why |
|---|---|---|---|---|
| `smaland` | Småland | `roe` `fallow` `fox` `hare` `boar` `lynx` `swan` | yes | fallow deer [15], boar [16], lynx [13] |
| `varmland` | Värmland | `wolf` `lynx` `fox` `hare` `roe` | yes | wolf [12] and lynx [13] |
| `jamtland` | Jämtland | `bear` `lynx` `fox` `hare` `whooper` | yes | bear [10], lynx [13] |
| `dalarna` | Dalarna | `bear` `lynx` `fox` `roe` `hare` `whooper` | yes | all big predators breed in the county [14]; its wolves live in the east and south, so not here |
| `abisko` | Abisko | `arcticfox` `fox` `hare` | yes | arctic foxes in the Kebnekaise and Råsto fells of the same municipality, few [9] |
| `hogakusten` | Höga Kusten | `roe` `fox` `hare` `lynx` `seal` `swan` | yes | grey seal [17], lynx [13]; no boar so far north [16] |
| `gotland` | Gotland | `rabbit` `roe` `seal` | no | no moose; roe deer in the thousands [1][2]; the wild rabbit since 1907 [3] |
| `stekenjokk` | Stekenjokk | `bear` `arcticfox` `hare` `whooper` | yes | arctic foxes at Borgafjäll and Stekenjokk [8][9]; bears in Västerbotten [10] |
| `trollhattan` | Trollhättan | `roe` `red` `boar` `fox` `hare` `swan` | yes | Halle- and Hunneberg: moose, red deer, boar, roe deer, fox [7] |
| `goteborg` | Göteborg | `roe` `fox` `hare` `seal` `swan` | yes | harbour seal [17] |
| `stockholm` | Stockholm | `fox` `brownhare` `roe` `swan` | yes | the brown hare of the south [18], which stays brown in winter |
| `roslagen` | Roslagen | `roe` `boar` `fox` `hare` `seal` `swan` | yes | boar up to the Dalälven [16], grey seal [17] |
| `osterlen` | Österlen | `hare` `crane` `roe` `red` `fallow` `boar` `seal` `swan` | yes | the deer and boar of eastern Skåne, as at Fulltofta [6] |
| `tannforsen` | Tännforsen | `bear` `lynx` `fox` `hare` `whooper` | yes | bear [10], lynx [13] |
| `dalsland` | Dalsland | `roe` `crane` `boar` `fox` `hare` `lynx` `swan` | yes | lynx and boar as on Hunneberg next door [7] |
| `falun` | Falun | `fox` `roe` `hare` `lynx` | yes | lynx [13]; no boar |
| `oland` | Öland | `crane` `hare` `roe` `fallow` `seal` `swan` | yes | few moose, roe deer everywhere, fallow deer [4][5] |
| `bohuslan` | Bohuslän | `fox` `roe` `seal` | yes | harbour seal [17] |
| `kiruna` | Kiruna | `fox` `hare` | yes | the red fox by the town; no wolf [11] |
| `torsby` | Torsby | `wolf` `lynx` `fox` `hare` `roe` | yes | wolf [12] and lynx [13] |
| `arjeplog` | Arjeplog | `fox` `arcticfox` `hare` `lynx` | yes | the Arjeplog and Vindel fells have most arctic foxes of the north [9]; no wolf: they only pass through Norrbotten [11] |
| `granna` | Gränna | `roe` `fallow` `fox` `hare` `boar` `lynx` `swan` | yes | as in Småland: fallow deer [15], boar [16], lynx [13]; no seals in a lake |
| `gotakanal` | Göta kanal | `roe` `fox` `hare` `boar` `crane` `swan` | yes | northern Götaland: boar [16]; no lynx or fallow deer looked up there |
| `riksgransen` | Riksgränsen | `arcticfox` `fox` `hare` | yes | in the same municipality as Abisko: arctic foxes in its fells, few [9] |
| `faro` | Fårö | `rabbit` `roe` `seal` `swan` | no | the island north of Gotland, taken to be as Gotland [1][2][3]; grey seal [17] |
| `haparanda` | Haparanda | `fox` `hare` `lynx` `seal` | yes | lynx nearly everywhere [13], grey seals in the whole Baltic [17]; no wolf [11] |

Red foxes, mountain hares (`hare`), roe deer (but for the far north, so not in Abisko, Kiruna, Riksgränsen, Arjeplog or Haparanda), cranes and mute swans (`swan`)
live in most of Sweden and have no note of their own. `whooper` is the whooper swan of the northern lakes. Bears are only on summer and
autumn levels: they sleep in winter. Looked up in December 2026; not found in a source, so left out: foxes and hares on Gotland and Fårö.

## Sources

1. [SLU, animal facts](https://www.slu.se/globalassets/campaigns/algvandringen/skolalg/djurfakta_240415.pdf): moose everywhere but on Gotland
2. [Jägareförbundet, Gotland 2024](https://jagareforbundet.se/contentassets/4795d6e25ff848069138f34d6ba7d4f0/resultat-spillningsinventering-gotland-2024.pdf)
3. [Gotland rabbit](https://www.wikipedia.org/wiki/Gotland_rabbit)
4. [SVT, moose hunt on Öland](https://www.svt.se/nyheter/lokalt/smaland/algjakten-stalls-in-pa-oland-for-fa-algar)
5. [SVT, red deer on Öland](https://www.svt.se/nyheter/lokalt/smaland/kronhjortar-kan-orsaka-problem-for-olands-natur) (also fallow deer)
6. [Länsstyrelsen Skåne, Fulltofta](https://www.lansstyrelsen.se/skane/besoksmal/naturreservat/horby/fulltofta.html)
7. [Ekoparken Halle-Hunneberg](https://www.vastsverige.com/visittrollhattanvanersborg/produkter/ekoparken/)
8. [SVT, arctic fox at Stekenjokk](https://www.svt.se/nyheter/lokalt/vasterbotten/har-mots-sonja-och-den-nyvakna-fjallraven)
9. [SVT, arctic fox litters in Norrbotten](https://www.svt.se/nyheter/lokalt/norrbotten/14-valpkullar-fjallrav-i-norrbottensfjallen-men-samre-overlevnad)
10. [SLU, bears in Sweden 2017](https://www.slu.se/globalassets/ew/org/centrb/vsc/vsc-dokument/inventering/bjornstammens-storlek-i-sverige-2017.pdf)
11. [Länsstyrelsen Norrbotten, large predators](https://www.lansstyrelsen.se/norrbotten/djur/jakt-och-vilt/stora-rovdjur.html)
12. [Naturvårdsverket, wolf](https://www.naturvardsverket.se/data-och-statistik/vilt/varg-population-skandinavien/): fewer territories in Värmland lately, but they are there
13. [Naturvårdsverket, lynx](https://www.naturvardsverket.se/data-och-statistik/vilt/lodjur/) and [Länsstyrelsen Värmland](https://www.lansstyrelsen.se/varmland/djur/jakt-och-vilt/stora-rovdjur/lodjur.html): nearly all of Sweden, not Gotland
14. [Länsstyrelsen Dalarna, large predators](https://www.lansstyrelsen.se/dalarna/djur/jakt-och-vilt/stora-rovdjur.html)
15. [Jägareförbundet, red and fallow deer 2016](https://gava.jagareforbundet.se/contentassets/cf68385e14a04a41a4cafbd9f1d97c25/utbredning_o_forekomst_av_kron_dov_i_sverige_2016.pdf)
16. [SVA, wild boar](https://sva.se/media/wyna241g/infektionssjukdomar-hos-vildsvin.pdf)
17. [Naturvårdsverket, seals](https://www.naturvardsverket.se/amnesomraden/biologisk-mangfald/vart-arbete-med-biologisk-mangfald/rapportering-av-status-for-arter-och-livsmiljotyper/arter/daggdjur-marina/): grey seals in the whole Baltic, harbour seals in the Kattegat and Skagerrak
18. [Jägareförbundet, hares 2020](https://gava.jagareforbundet.se/contentassets/3696f13ad7a540c586a08d8cf1d28aed/viltforum-1_2020-trender-i-utbredning-och-avskjutning-av-skogshare-och-falthare-i-sverige.pdf)
