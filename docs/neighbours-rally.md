# The neighbours' rally

The championship between the two neighbours: Gustav from Göteborg against Arvid from Trollhättan. You pick a town and
drive as its neighbour; the other one and four more opponents race against you. On every stage both have a newer car
of their own town. The second stage is in the town you drive for.

This page is made from the game's own data by `npm run levels` (`tools/levels.js`): do not edit it by hand.

| Stage | Level | Gustav (Göteborg) | Year | Top speed | 0-100 | Arvid (Trollhättan) | Year | Top speed | 0-100 |
| ---: | --- | --- | ---: | ---: | ---: | --- | ---: | ---: | ---: |
| 1 | [Småland](maps/smaland.webp) | *Igelkott* | 1947 | 130 km/h | 18.0 s | *Groda* | 1950 | 105 km/h | 32.0 s |
| 2 | [Göteborg](maps/goteborg.webp) or [Trollhättan](maps/trollhattan.webp) | *Uggla* | 1962 | 135 km/h | 17.0 s | *Lodjur* | 1967 | 145 km/h | 14.5 s |
| 3 | [Göta kanal](maps/gotakanal.webp) | *Räv* | 1965 | 175 km/h | 12.0 s | *Mård* | 1970 | 165 km/h | 12.5 s |
| 4 | [Gränna](maps/granna.webp) | *Fasan* | 1973 | 185 km/h | 9.8 s | *Hjort* | 1978 | 198 km/h | 8.9 s |
| 5 | [Österlen](maps/osterlen.webp) | *Vildsvin* | 1985 | 210 km/h | 8.4 s | *Tjäder* | 1987 | 205 km/h | 8.9 s |
| 6 | [Fårö](maps/faro.webp) | *Örn* | 1988 | 200 km/h | 9.5 s | *Varg* | 1990 | 220 km/h | 8.7 s |
| 7 | [Stockholm](maps/stockholm.webp) | *Svan* | 1992 | 230 km/h | 7.6 s | *Fiskgjuse* | 1996 | 240 km/h | 6.9 s |
| 8 | [Falun](maps/falun.webp) | *Gulsparv* | 1996 | 250 km/h | 6.9 s | *Svala* | 1998 | 240 km/h | 7.2 s |
| 9 | [Höga Kusten](maps/hogakusten.webp) | *Bäver* | 1998 | 210 km/h | 8.8 s | *Björn* | 1999 | 270 km/h | 6.2 s |
| 10 | [Arjeplog](maps/arjeplog.webp) | *Grönfink* | 2010 | 220 km/h | 8.1 s | *Järv* | 2008 | 250 km/h | 5.9 s |
| 11 | [Haparanda](maps/haparanda.webp) | *Ejder* | 2011 | 230 km/h | 7.6 s | *Säl* | 2010 | 240 km/h | 7.1 s |
| 12 | [Riksgränsen](maps/riksgransen.webp) | *Vessla* | 2012 | 250 km/h | 6.1 s | *Duvhök* | 2011 | 250 km/h | 6.6 s |

## Stage by stage

On the left the car of Gustav, on the right that of Arvid. The pictures are made in the game itself by
`npm run scenes -- rally`: make them again after a change to these cars or levels. The game shows each of them on the
journey card before the stage (`js/trip.js`): a map of Sweden with the way there, both cars, and the stage's story.
Under each picture is what the narrator says on that card, and the story; after changing what the narrator says, run
`npm run voice` as well.

### 1. Småland

Forests, blue lakes and red cottages. Gustav: *Igelkott* (1947); Arvid: *Groda* (1950).

![Igelkott and Groda in Småland](../icons/rally/smaland.webp)

**The narrator says**

- English: “Stage 1 of 12: Småland. This is where the rally starts. Now it is Göteborg's Igelkott against Trollhättan's Groda.”
- Nederlands: “Etappe 1 van 12: Småland. Hier begint de rally. Nu is het de Igelkott van Göteborg tegen de Groda van Trollhättan.”
- Svenska: “Sträcka 1 av 12: Småland. Här börjar rallyt. Nu är det Göteborgs Igelkott mot Trollhättans Groda.”

**The story** (driving for Göteborg; for Trollhättan the names and cars change places)

- English: Years of arguing over the fence. Arvid swears by Trollhättan, you by Göteborg. Today you settle it: your Igelkott against the Groda next door.
- Nederlands: Al jaren ruzie over het hek. Arvid zweert bij Trollhättan, jij bij Göteborg. Vandaag maken jullie het uit: jouw Igelkott tegen de Groda van hiernaast.
- Svenska: Åratal av gräl över staketet. Arvid svär vid Trollhättan, du vid Göteborg. I dag ska det avgöras: din Igelkott mot grannens Groda.

### 2. Göteborg

A harbour town by the sea, a great suspension bridge and the skerries. Gustav: *Uggla* (1962); Arvid: *Lodjur* (1967).

![Uggla and Lodjur in Göteborg](../icons/rally/goteborg.webp)

**The narrator says**

- English: “Stage 2 of 12: Göteborg. From Småland we go 160 kilometres north-west. Now it is Göteborg's Uggla against Trollhättan's Lodjur.”
- Nederlands: “Etappe 2 van 12: Göteborg. Van Småland gaat het 160 kilometer naar het noordwesten. Nu is het de Uggla van Göteborg tegen de Lodjur van Trollhättan.”
- Svenska: “Sträcka 2 av 12: Göteborg. Från Småland bär det av 160 kilometer mot nordväst. Nu är det Göteborgs Uggla mot Trollhättans Lodjur.”

**The story** (for Göteborg)

- English: Arvid has a new car: a Lodjur. You cannot let that pass. In Göteborg a Uggla is waiting for you.
- Nederlands: Arvid heeft een nieuwe auto: een Lodjur. Dat kun je niet op je laten zitten. In Göteborg staat een Uggla voor je klaar.
- Svenska: Arvid har köpt ny bil: en Lodjur. Det kan du inte låta passera. I Göteborg står en Uggla och väntar på dig.

### 2. Trollhättan

Göta älv, locks and falls in the mist. Gustav: *Uggla* (1962); Arvid: *Lodjur* (1967).

![Uggla and Lodjur in Trollhättan](../icons/rally/trollhattan.webp)

**The narrator says**

- English: “Stage 2 of 12: Trollhättan. From Småland we go 180 kilometres north-west. Now it is Göteborg's Uggla against Trollhättan's Lodjur.”
- Nederlands: “Etappe 2 van 12: Trollhättan. Van Småland gaat het 180 kilometer naar het noordwesten. Nu is het de Uggla van Göteborg tegen de Lodjur van Trollhättan.”
- Svenska: “Sträcka 2 av 12: Trollhättan. Från Småland bär det av 180 kilometer mot nordväst. Nu är det Göteborgs Uggla mot Trollhättans Lodjur.”

**The story** (for Trollhättan)

- English: Gustav has a new car: a Uggla. You cannot let that pass. In Trollhättan a Lodjur is waiting for you.
- Nederlands: Gustav heeft een nieuwe auto: een Uggla. Dat kun je niet op je laten zitten. In Trollhättan staat een Lodjur voor je klaar.
- Svenska: Gustav har köpt ny bil: en Uggla. Det kan du inte låta passera. I Trollhättan står en Lodjur och väntar på dig.

### 3. Göta kanal

Up beside the locks, over lifting bridges and under the canal. Gustav: *Räv* (1965); Arvid: *Mård* (1970).

![Räv and Mård in Göta kanal](../icons/rally/gotakanal.webp)

**The narrator says**

Driving for Göteborg:

- English: “Stage 3 of 12: Göta kanal. From Göteborg we go 230 kilometres north-east. Now it is Göteborg's Räv against Trollhättan's Mård.”
- Nederlands: “Etappe 3 van 12: Göta kanal. Van Göteborg gaat het 230 kilometer naar het noordoosten. Nu is het de Räv van Göteborg tegen de Mård van Trollhättan.”
- Svenska: “Sträcka 3 av 12: Göta kanal. Från Göteborg bär det av 230 kilometer mot nordost. Nu är det Göteborgs Räv mot Trollhättans Mård.”

Driving for Trollhättan:

- English: “Stage 3 of 12: Göta kanal. From Trollhättan we go 190 kilometres east. Now it is Göteborg's Räv against Trollhättan's Mård.”
- Nederlands: “Etappe 3 van 12: Göta kanal. Van Trollhättan gaat het 190 kilometer naar het oosten. Nu is het de Räv van Göteborg tegen de Mård van Trollhättan.”
- Svenska: “Sträcka 3 av 12: Göta kanal. Från Trollhättan bär det av 190 kilometer österut. Nu är det Göteborgs Räv mot Trollhättans Mård.”

**The story** (driving for Göteborg; for Trollhättan the names and cars change places)

- English: Along the canal the bridges stay down today, boats or no boats. One excuse less for Arvid, who now has a Mård. You drive a Räv.
- Nederlands: Langs het kanaal blijven de bruggen vandaag dicht voor de boten. Weer een smoes minder voor Arvid, die nu een Mård heeft. Jij rijdt een Räv.
- Svenska: Längs kanalen håller broarna stängt för båtarna i dag. En ursäkt mindre för Arvid, som nu har en Mård. Du kör en Räv.

### 4. Gränna

Hot-air balloons over lake Vättern and a town of candy canes. Gustav: *Fasan* (1973); Arvid: *Hjort* (1978).

![Fasan and Hjort in Gränna](../icons/rally/granna.webp)

**The narrator says**

- English: “Stage 4 of 12: Gränna. From Göta kanal we go 80 kilometres south-west. Now it is Göteborg's Fasan against Trollhättan's Hjort.”
- Nederlands: “Etappe 4 van 12: Gränna. Van Göta kanal gaat het 80 kilometer naar het zuidwesten. Nu is het de Fasan van Göteborg tegen de Hjort van Trollhättan.”
- Svenska: “Sträcka 4 av 12: Gränna. Från Göta kanal bär det av 80 kilometer mot sydväst. Nu är det Göteborgs Fasan mot Trollhättans Hjort.”

**The story** (driving for Göteborg; for Trollhättan the names and cars change places)

- English: A lake full of hot-air balloons and a town full of candy canes. Arvid only looks at your Fasan, and says that a Hjort drinks less.
- Nederlands: Een meer vol luchtballonnen en een stadje vol zuurstokken. Arvid kijkt alleen naar jouw Fasan, en zegt dat een Hjort minder drinkt.
- Svenska: En sjö full av luftballonger och en stad full av polkagrisar. Arvid tittar bara på din Fasan, och säger att en Hjort drar mindre.

### 5. Österlen

Yellow rape fields, half-timbered farms and the Baltic. Gustav: *Vildsvin* (1985); Arvid: *Tjäder* (1987).

![Vildsvin and Tjäder in Österlen](../icons/rally/osterlen.webp)

**The narrator says**

- English: “Stage 5 of 12: Österlen. From Gränna we go 280 kilometres south. Now it is Göteborg's Vildsvin against Trollhättan's Tjäder.”
- Nederlands: “Etappe 5 van 12: Österlen. Van Gränna gaat het 280 kilometer naar het zuiden. Nu is het de Vildsvin van Göteborg tegen de Tjäder van Trollhättan.”
- Svenska: “Sträcka 5 av 12: Österlen. Från Gränna bär det av 280 kilometer söderut. Nu är det Göteborgs Vildsvin mot Trollhättans Tjäder.”

**The story** (driving for Göteborg; for Trollhättan the names and cars change places)

- English: Coffee among the rapeseed, each at a table of your own. Arvid says not a word, but parks the new Tjäder right in front of you.
- Nederlands: Koffie tussen het koolzaad, elk aan een eigen tafel. Arvid zegt geen woord, maar zet de nieuwe Tjäder wel recht voor je neus.
- Svenska: Fika bland rapsen, vid var sitt bord. Arvid säger inte ett ord, men ställer nya Tjäder mitt framför näsan på dig.

### 6. Fårö

Trust your co-driver in the mist, among the sea stacks. Gustav: *Örn* (1988); Arvid: *Varg* (1990).

![Örn and Varg in Fårö](../icons/rally/faro.webp)

**The narrator says**

- English: “Stage 6 of 12: Fårö. From Österlen we go 400 kilometres north-east. Now it is Göteborg's Örn against Trollhättan's Varg.”
- Nederlands: “Etappe 6 van 12: Fårö. Van Österlen gaat het 400 kilometer naar het noordoosten. Nu is het de Örn van Göteborg tegen de Varg van Trollhättan.”
- Svenska: “Sträcka 6 av 12: Fårö. Från Österlen bär det av 400 kilometer mot nordost. Nu är det Göteborgs Örn mot Trollhättans Varg.”

**The story** (driving for Göteborg; for Trollhättan the names and cars change places)

- English: Mist on Fårö. Arvid claims to know the road by heart. All you see are the lamps of a Varg, and you hope they are behind you.
- Nederlands: Mist op Fårö. Arvid beweert de weg uit het hoofd te kennen. Jij ziet alleen de lampen van een Varg, en hoopt dat die achter je rijdt.
- Svenska: Dimma på Fårö. Arvid påstår sig kunna vägen utantill. Du ser bara lyktorna på en Varg, och hoppas att de är bakom dig.

### 7. Stockholm

Christmas Eve in the capital: lights, quays and fresh snow. Gustav: *Svan* (1992); Arvid: *Fiskgjuse* (1996).

![Svan and Fiskgjuse in Stockholm](../icons/rally/stockholm.webp)

**The narrator says**

- English: “Stage 7 of 12: Stockholm. From Fårö we go 170 kilometres north-west. Now it is Göteborg's Svan against Trollhättan's Fiskgjuse.”
- Nederlands: “Etappe 7 van 12: Stockholm. Van Fårö gaat het 170 kilometer naar het noordwesten. Nu is het de Svan van Göteborg tegen de Fiskgjuse van Trollhättan.”
- Svenska: “Sträcka 7 av 12: Stockholm. Från Fårö bär det av 170 kilometer mot nordväst. Nu är det Göteborgs Svan mot Trollhättans Fiskgjuse.”

**The story** (driving for Göteborg; for Trollhättan the names and cars change places)

- English: Christmas Eve in Stockholm. Arvid has a present for you: a brochure of the Fiskgjuse. You had one ready too, of your Svan.
- Nederlands: Kerstavond in Stockholm. Arvid heeft een pakje voor je: een folder van de Fiskgjuse. Jij had er ook een klaarliggen, van je Svan.
- Svenska: Julafton i Stockholm. Arvid har en julklapp till dig: en broschyr om Fiskgjuse. Du hade också en redo, om din Svan.

### 8. Falun

Down a spiral of lamps into the copper mine. Gustav: *Gulsparv* (1996); Arvid: *Svala* (1998).

![Gulsparv and Svala in Falun](../icons/rally/falun.webp)

**The narrator says**

- English: “Stage 8 of 12: Falun. From Stockholm we go 200 kilometres north-west. Now it is Göteborg's Gulsparv against Trollhättan's Svala.”
- Nederlands: “Etappe 8 van 12: Falun. Van Stockholm gaat het 200 kilometer naar het noordwesten. Nu is het de Gulsparv van Göteborg tegen de Svala van Trollhättan.”
- Svenska: “Sträcka 8 av 12: Falun. Från Stockholm bär det av 200 kilometer mot nordväst. Nu är det Göteborgs Gulsparv mot Trollhättans Svala.”

**The story** (driving for Göteborg; for Trollhättan the names and cars change places)

- English: Into the copper mine at night, down and down in circles. You agree on one thing: whoever is back up first is right.
- Nederlands: ’s Nachts de kopermijn in, rondje na rondje naar beneden. Over één ding zijn jullie het eens: wie het eerst weer boven is, heeft gelijk.
- Svenska: Ner i koppargruvan mitt i natten, varv efter varv. En sak är ni överens om: den som först är uppe igen har rätt.

### 9. Höga Kusten

A steep coast, tunnels and a hard sea wind. Gustav: *Bäver* (1998); Arvid: *Björn* (1999).

![Bäver and Björn in Höga Kusten](../icons/rally/hogakusten.webp)

**The narrator says**

- English: “Stage 9 of 12: Höga Kusten. From Falun we go 300 kilometres north-east. Now it is Göteborg's Bäver against Trollhättan's Björn.”
- Nederlands: “Etappe 9 van 12: Höga Kusten. Van Falun gaat het 300 kilometer naar het noordoosten. Nu is het de Bäver van Göteborg tegen de Björn van Trollhättan.”
- Svenska: “Sträcka 9 av 12: Höga Kusten. Från Falun bär det av 300 kilometer mot nordost. Nu är det Göteborgs Bäver mot Trollhättans Björn.”

**The story** (driving for Göteborg; for Trollhättan the names and cars change places)

- English: Past halfway, and neither of you gives an inch. You now have a Bäver, Arvid a Björn.
- Nederlands: Over de helft, en geen van beiden geeft een meter toe. Jij hebt nu een Bäver, Arvid een Björn.
- Svenska: Över halvvägs, och ingen av er ger sig en tum. Du har nu en Bäver, Arvid en Björn.

### 10. Arjeplog

An ice road over the lake, jumps and a frozen waterfall. Gustav: *Grönfink* (2010); Arvid: *Järv* (2008).

![Grönfink and Järv in Arjeplog](../icons/rally/arjeplog.webp)

**The narrator says**

- English: “Stage 10 of 12: Arjeplog. From Höga Kusten we go 350 kilometres north. Now it is Göteborg's Grönfink against Trollhättan's Järv.”
- Nederlands: “Etappe 10 van 12: Arjeplog. Van Höga Kusten gaat het 350 kilometer naar het noorden. Nu is het de Grönfink van Göteborg tegen de Järv van Trollhättan.”
- Svenska: “Sträcka 10 av 12: Arjeplog. Från Höga Kusten bär det av 350 kilometer norrut. Nu är det Göteborgs Grönfink mot Trollhättans Järv.”

**The story** (driving for Göteborg; for Trollhättan the names and cars change places)

- English: On the ice one of you broke down and the other had to tow. Who towed whom? Arvid and you still do not agree.
- Nederlands: Op het ijs viel er een stil en moest de ander slepen. Wie wie sleepte? Daar zijn Arvid en jij het nog steeds niet over eens.
- Svenska: På isen stannade en av er och den andre fick bogsera. Vem som bogserade vem? Det är Arvid och du fortfarande inte överens om.

### 11. Haparanda

Over the frozen sea beside an icebreaker. Gustav: *Ejder* (2011); Arvid: *Säl* (2010).

![Ejder and Säl in Haparanda](../icons/rally/haparanda.webp)

**The narrator says**

- English: “Stage 11 of 12: Haparanda. From Arjeplog we go 280 kilometres east. Now it is Göteborg's Ejder against Trollhättan's Säl.”
- Nederlands: “Etappe 11 van 12: Haparanda. Van Arjeplog gaat het 280 kilometer naar het oosten. Nu is het de Ejder van Göteborg tegen de Säl van Trollhättan.”
- Svenska: “Sträcka 11 av 12: Haparanda. Från Arjeplog bär det av 280 kilometer österut. Nu är det Göteborgs Ejder mot Trollhättans Säl.”

**The story** (driving for Göteborg; for Trollhättan the names and cars change places)

- English: The sea is frozen, and so is the silence between you. Then Arvid mutters: ‘Nice Ejder.’ You are sure you heard it right.
- Nederlands: De zee is bevroren, en de stilte tussen jullie ook. Dan bromt Arvid: ‘Mooie Ejder.’ Je weet zeker dat je het goed hoorde.
- Svenska: Havet är fruset, och tystnaden mellan er också. Då muttrar Arvid: ”Fin Ejder.” Du är säker på att du hörde rätt.

### 12. Riksgränsen

The midnight sun between towering walls of snow. Gustav: *Vessla* (2012); Arvid: *Duvhök* (2011).

![Vessla and Duvhök in Riksgränsen](../icons/rally/riksgransen.webp)

**The narrator says**

- English: “Stage 12 of 12: Riksgränsen. From Haparanda we go 390 kilometres north-west. Now it is Göteborg's Vessla against Trollhättan's Duvhök.”
- Nederlands: “Etappe 12 van 12: Riksgränsen. Van Haparanda gaat het 390 kilometer naar het noordwesten. Nu is het de Vessla van Göteborg tegen de Duvhök van Trollhättan.”
- Svenska: “Sträcka 12 av 12: Riksgränsen. Från Haparanda bär det av 390 kilometer mot nordväst. Nu är det Göteborgs Vessla mot Trollhättans Duvhök.”

**The story** (driving for Göteborg; for Trollhättan the names and cars change places)

- English: The end of the road, under the midnight sun. One last time: your Vessla against the Duvhök of Arvid. Here it shows who was right all these years.
- Nederlands: Het einde van de weg, onder de middernachtzon. Nog één keer: jouw Vessla tegen de Duvhök van Arvid. Hier blijkt wie er al die jaren gelijk had.
- Svenska: Vägens slut, under midnattssolen. En sista gång: din Vessla mot Duvhök som Arvid kör. Här visar det sig vem som har haft rätt i alla år.
