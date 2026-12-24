// @license magnet:?xt=urn:btih:1f739d935676111cfff4b4693e3816e664797050&dn=gpl-3.0.txt GPL-3.0
// Svenska Rallyt: the game's languages, Dutch (nl-NL), English (en-GB) and Swedish (sv-SE).
// Every text the player sees is a key in STR, looked up with t(key, vars). HTML elements carry
// data-i18n (text), data-i18n-ph (placeholder) or data-i18n-aria (aria-label); applyLang() fills them.

const LANGS = { nl: "nl-NL", en: "en-GB", sv: "sv-SE" };

function pickLang() {
  const q = new URLSearchParams(location.search).get("lang");
  if (q && LANGS[q]) { try { localStorage.setItem("rallyt-lang", q); } catch (_) {} return q; }
  try { const s = localStorage.getItem("rallyt-lang"); if (s && LANGS[s]) return s; } catch (_) {}
  for (const l of navigator.languages || [navigator.language || ""]) {
    const k = String(l).slice(0, 2).toLowerCase();
    if (k === "nl" || k === "sv") return k;
    if (k === "en") return "en";
  }
  return "en";
}
let LANG = pickLang();

const STR = {
  lap: { nl: "Ronde", en: "Lap", sv: "Varv" },
  position: { nl: "Positie", en: "Position", sv: "Placering" },
  time: { nl: "Tijd", en: "Time", sv: "Tid" },
  bestLap: { nl: "Beste ronde", en: "Best lap", sv: "Bästa varv" },
  stage: { nl: "Etappe", en: "Stage", sv: "Sträcka" },
  bestTime: { nl: "Beste tijd", en: "Best time", sv: "Bästa tid" },
  lenStage: { nl: "🏁 Etappe van start naar finish · {km}\u00a0km", en: "🏁 A stage from start to finish · {km}\u00a0km", sv: "🏁 Sträcka från start till mål · {km}\u00a0km" },
  lenLaps: { nl: "🔁 {n} ronden × {km}\u00a0km = {tot}\u00a0km", en: "🔁 {n} laps × {km}\u00a0km = {tot}\u00a0km", sv: "🔁 {n} varv × {km}\u00a0km = {tot}\u00a0km" },
  kmh: { nl: "km/u", en: "km/h", sv: "km/h" },
  go: { nl: "GO!", en: "GO!", sv: "KÖR!" },
  reset: { nl: "↺ Terug op de weg", en: "↺ Back on the road", sv: "↺ Tillbaka på vägen" },
  pauseBtn: { nl: "Pauze", en: "Pause", sv: "Paus" },
  left: { nl: "Links", en: "Left", sv: "Vänster" },
  right: { nl: "Rechts", en: "Right", sv: "Höger" },
  hand: { nl: "HAND", en: "HAND", sv: "HAND" },
  brake: { nl: "REM", en: "BRAKE", sv: "BROMS" },
  gas: { nl: "GAS", en: "GAS", sv: "GAS" },
  inWater: { nl: "💦 Plons! In het water", en: "💦 Splash! Into the water", sv: "💦 Plask! I vattnet" },
  wrongWay: { nl: "⟲ Verkeerde kant op!", en: "⟲ Wrong way!", sv: "⟲ Fel håll!" },
  damage: { nl: "Schade", en: "Damage", sv: "Skador" },
  racing: { nl: "Racen", en: "Racing", sv: "Tävling" },
  difficulty: { nl: "Moeilijkheid", en: "Difficulty", sv: "Svårighetsgrad" },
  diffBtn: { nl: "🏁 {how} · {who}", en: "🏁 {how} · {who}", sv: "🏁 {how} · {who}" },
  diff_easy: { nl: "Makkelijk", en: "Easy", sv: "Lätt" },
  diff_normal: { nl: "Gewoon", en: "Normal", sv: "Normal" },
  diff_hard: { nl: "Moeilijk", en: "Hard", sv: "Svår" },
  diffHelp: { nl: "Makkelijk: tegenstanders rijden langzamer, en je auto gaat minder snel stuk en verliest dan minder snelheid. Moeilijk: ze rijden harder en je auto kan minder hebben. In een kamer rijdt iedereen op gewoon.", en: "Easy: the opponents drive slower, and your car breaks less easily and loses less speed when it does. Hard: they drive faster and your car can take less. In a room everyone drives on normal.", sv: "Lätt: motståndarna kör långsammare, och din bil går sönder mindre lätt och tappar mindre fart. Svår: de kör fortare och din bil tål mindre. I ett rum kör alla på normal." },
  rivals: { nl: "Tegenstanders", en: "Opponents", sv: "Motståndare" },
  rivals0: { nl: "geen tegenstanders", en: "no opponents", sv: "inga motståndare" },
  rivals1: { nl: "1 tegenstander", en: "1 opponent", sv: "1 motståndare" },
  rivalsN: { nl: "{n} tegenstanders", en: "{n} opponents", sv: "{n} motståndare" },
  rivalsHelp: { nl: "Als je alleen rijdt, race je tegen auto's die ongeveer zo snel zijn als de jouwe. Je start achteraan. Meer tegenstanders vragen meer van je apparaat.", en: "On your own you race against cars about as fast as yours. You start at the back. More opponents ask more of your device.", sv: "När du kör ensam tävlar du mot bilar som är ungefär lika snabba som din. Du startar längst bak. Fler motståndare kräver mer av din enhet." },
  placeOf: { nl: "{medal} Plek {n} van {of}", en: "{medal} Place {n} of {of}", sv: "{medal} Plats {n} av {of}" },
  showDamage: { nl: "Schade in beeld", en: "Show damage", sv: "Visa skador" },
  dmg_hit: { nl: "Na klap", en: "After a hit", sv: "Vid smäll" },
  dmg_always: { nl: "Altijd", en: "Always", sv: "Alltid" },
  dmg_off: { nl: "Uit", en: "Off", sv: "Av" },
  flat: { nl: "Lekke band", en: "Flat tyre", sv: "Punktering" },
  flats: { nl: "{n} lekke banden", en: "{n} flat tyres", sv: "{n} punkterade däck" },
  glassCracked: { nl: "Ruiten gebarsten", en: "Cracked glass", sv: "Spruckna rutor" },
  glassBroken: { nl: "Ruiten kapot", en: "Broken windows", sv: "Krossade rutor" },
  backSoon: { nl: "Je wordt zo weer op de weg gezet…", en: "You will be put back on the road in a moment…", sv: "Du sätts strax tillbaka på vägen…" },
  // the seasons (the keys of SEASONS)
  sommar: { nl: "Zomer", en: "Summer", sv: "Sommar" },
  vinter: { nl: "Winter", en: "Winter", sv: "Vinter" },
  host: { nl: "Herfst", en: "Autumn", sv: "Höst" },
  // the times of day (the keys of TIMES but dag, which is not shown)
  schemer: { nl: "Schemer", en: "Dusk", sv: "Skymning" },
  nacht: { nl: "Nacht", en: "Night", sv: "Natt" },
  // the wind (windLine() in main.js): Beaufort in words, where it comes from, the HUD's label
  wind0: { nl: "Windstil", en: "Calm", sv: "Stiltje" },
  wind1: { nl: "Zwakke wind", en: "Light wind", sv: "Svag vind" },
  wind2: { nl: "Matige wind", en: "Moderate wind", sv: "Måttlig vind" },
  wind3: { nl: "Vrij krachtige wind", en: "Fresh wind", sv: "Frisk vind" },
  wind4: { nl: "Harde wind", en: "Strong wind", sv: "Hård vind" },
  wind5: { nl: "Stormachtig", en: "Gale", sv: "Kuling" },
  windFrom: { nl: "uit het {dir}", en: "from the {dir}", sv: "från {dir}" },
  dir0: { nl: "noorden", en: "north", sv: "norr" },
  dir1: { nl: "noordoosten", en: "north-east", sv: "nordost" },
  dir2: { nl: "oosten", en: "east", sv: "öster" },
  dir3: { nl: "zuidoosten", en: "south-east", sv: "sydost" },
  dir4: { nl: "zuiden", en: "south", sv: "söder" },
  dir5: { nl: "zuidwesten", en: "south-west", sv: "sydväst" },
  dir6: { nl: "westen", en: "west", sv: "väster" },
  dir7: { nl: "noordwesten", en: "north-west", sv: "nordväst" },
  windNow: { nl: "Wind: de pijl wijst waar hij heen waait, omhoog is wind mee", en: "Wind: the arrow points where it blows, up is a tailwind", sv: "Vind: pilen visar vart den blåser, uppåt är medvind" },
  prevLevel: { nl: "Vorige baan", en: "Previous track", sv: "Föregående bana" },
  nextLevel: { nl: "Volgende baan", en: "Next track", sv: "Nästa bana" },
  prevCar: { nl: "Vorige auto", en: "Previous car", sv: "Föregående bil" },
  nextCar: { nl: "Volgende auto", en: "Next car", sv: "Nästa bil" },
  statAcc: { nl: "Acceleratie", en: "Acceleration", sv: "Acceleration" },
  statTop: { nl: "Topsnelheid", en: "Top speed", sv: "Toppfart" },
  statGrip: { nl: "Grip", en: "Grip", sv: "Väggrepp" },
  statSteer: { nl: "Sturen", en: "Steering", sv: "Styrning" },
  eng_v4: { nl: "V4", en: "V4", sv: "V4" },
  eng_i4: { nl: "4-cilinder", en: "four-cylinder", sv: "fyrcylindrig" },
  eng_i4t: { nl: "4-cilinder turbo", en: "four-cylinder turbo", sv: "fyrcylindrig turbo" },
  eng_i5: { nl: "2,4 5-cilinder", en: "2.4 five-cylinder", sv: "2,4 femcylindrig" },
  eng_i5t: { nl: "5-cilinder turbo", en: "five-cylinder turbo", sv: "femcylindrig turbo" },
  eng_v6t: { nl: "V6 turbo", en: "V6 turbo", sv: "V6 turbo" },
  awd: { nl: "vierwielaandrijving", en: "four-wheel drive", sv: "fyrhjulsdrift" },
  gearsN: { nl: "{n} versnellingen", en: "{n}-speed", sv: "{n}-växlad" },
  spec: { nl: "{kmh} km/u · 0-100 in {t} s", en: "{kmh} km/h · 0-100 in {t} s", sv: "{kmh} km/h · 0–100 på {t} s" },
  start: { nl: "Start", en: "Start", sv: "Starta" },
  waitHost: { nl: "Wachten tot {name} start…", en: "Waiting for {name} to start…", sv: "Väntar på att {name} startar…" },
  hostNote: { nl: "🏁 {name} kiest de baan en start de race. Iedereen telt dan samen af vanaf 3.", en: "🏁 {name} picks the track and starts the race. Then everyone counts down from 3 together.", sv: "🏁 {name} väljer banan och startar loppet. Sedan räknar alla ner från 3 tillsammans." },
  youStart: { nl: "🏁 Jij kiest de baan en start de race; de anderen staan naast je op de startlijn.", en: "🏁 You pick the track and start the race; the others stand beside you on the grid.", sv: "🏁 Du väljer banan och startar loppet; de andra står bredvid dig på startlinjen." },
  startAll: { nl: "Start de race voor iedereen", en: "Start the race for everyone", sv: "Starta loppet för alla" },
  togetherOpen: { nl: "👥 Samen racen", en: "👥 Race together", sv: "👥 Kör tillsammans" },
  together: { nl: "Samen racen", en: "Race together", sv: "Kör tillsammans" },
  yourName: { nl: "Jouw naam", en: "Your name", sv: "Ditt namn" },
  player: { nl: "Speler", en: "Player", sv: "Spelare" },
  mpHelp: { nl: "Iedereen in dezelfde kamer rijdt samen. Host er zelf een, of doe mee met een code.", en: "Everyone in the same room races together. Host one yourself, or join with a code.", sv: "Alla i samma rum kör tillsammans. Starta ett själv, eller gå med med en kod." },
  hostTitle: { nl: "🏁 Hosten", en: "🏁 Host", sv: "🏁 Vara värd" },
  hostHelp: { nl: "Kies de baan en host de kamer. Jij start de races, ook als je alleen bent; de baan blijft de hele kamer dezelfde.", en: "Pick the track and host the room. You start the races, also on your own; the track stays the same for the whole room.", sv: "Välj bana och starta rummet. Du startar loppen, även ensam; banan är densamma i hela rummet." },
  joinTitle: { nl: "🚗 Meedoen", en: "🚗 Join", sv: "🚗 Gå med" },
  joinHelp: { nl: "Met de code of link van de host. Je rijdt op de baan van de host en kiest in de kamer je auto, tot de race begint.", en: "With the host's code or link. You drive the host's track and pick your car in the room, until the race starts.", sv: "Med värdens kod eller länk. Du kör värdens bana och väljer bil i rummet, tills loppet börjar." },
  needCode: { nl: "Vul de kamercode van de host in.", en: "Enter the host's room code.", sv: "Skriv in värdens rumskod." },
  versionOld: { nl: "Deze kamer speelt versie {room}, jij hebt versie {mine}. Werk het spel bij om mee te doen.", en: "This room plays version {room}; you have version {mine}. Update the game to join.", sv: "Det här rummet kör version {room}, du har version {mine}. Uppdatera spelet för att vara med." },
  versionNew: { nl: "Deze kamer speelt versie {room}, jij hebt al versie {mine}. Vraag de host de pagina te herladen en een nieuwe link te delen.", en: "This room plays version {room}; you already have version {mine}. Ask the host to reload the page and share a new link.", sv: "Det här rummet kör version {room}, du har redan version {mine}. Be värden ladda om sidan och dela en ny länk." },
  reload: { nl: "🔄 Bijwerken", en: "🔄 Update", sv: "🔄 Uppdatera" },
  versionTag: { nl: "versie {v}", en: "version {v}", sv: "version {v}" },
  versionWarn: { nl: "⚠ {names} speelt een andere versie dan jij (versie {v}). Laat iedereen de pagina herladen.", en: "⚠ {names} plays another version than you (version {v}). Have everyone reload the page.", sv: "⚠ {names} kör en annan version än du (version {v}). Låt alla ladda om sidan." },
  stillDriving: { nl: "rijdt nog · ronde {lap}", en: "still racing · lap {lap}", sv: "kör fortfarande · varv {lap}" },
  stillStage: { nl: "rijdt nog · {km}", en: "still racing · {km}", sv: "kör fortfarande · {km}" },
  updateReady: { nl: "Er is een nieuwe versie van het spel.", en: "A new version of the game is ready.", sv: "En ny version av spelet finns." },
  reloadNow: { nl: "🔄 Nu herladen", en: "🔄 Reload now", sv: "🔄 Ladda om nu" },
  relays: { nl: "Verbonden met {n} van {all} servers", en: "Connected to {n} of {all} servers", sv: "Ansluten till {n} av {all} servrar" },
  searching: { nl: "medespelers zoeken… ({s} s)", en: "looking for players… ({s} s)", sv: "letar efter spelare… ({s} s)" },
  peerFound: { nl: "Medespeler gevonden, verbinding maken…", en: "Player found, connecting…", sv: "Spelare hittad, ansluter…" },
  peerFailed: { nl: "⚠ Iemand gevonden, maar een directe verbinding lukte niet (een strenge firewall?). Het spel probeert het opnieuw.", en: "⚠ Someone was found, but a direct connection failed (a strict firewall?). The game keeps trying.", sv: "⚠ Någon hittades, men en direkt anslutning misslyckades (en sträng brandvägg?). Spelet försöker igen." },
  peerLeft: { nl: "{name} heeft de kamer verlaten", en: "{name} left the room", sv: "{name} lämnade rummet" },
  nobodyYet: { nl: "nog niemand gevonden in kamer {code}. De ander moet met precies deze code meedoen (of met je uitnodigingslink), niet zelf een kamer hosten.", en: "nobody found yet in room {code}. The others must join with exactly this code (or your invitation link), not host a room of their own.", sv: "ingen hittad än i rum {code}. De andra måste gå med med exakt den här koden (eller din inbjudningslänk), inte starta ett eget rum." },
  noRelays: { nl: "⚠ Geen verbinding met de servers die spelers aan elkaar koppelen. Controleer je internet, of een firewall of adblocker die websockets tegenhoudt.", en: "⚠ No connection to the servers that bring players together. Check your internet, or a firewall or ad blocker that stops websockets.", sv: "⚠ Ingen anslutning till servrarna som för samman spelare. Kontrollera internet, eller en brandvägg eller annonsblockerare som stoppar websockets." },
  roomCode: { nl: "Kamercode", en: "Room code", sv: "Rumskod" },
  join: { nl: "Doe mee", en: "Join", sv: "Gå med" },
  newRoom: { nl: "Kamer hosten", en: "Host a room", sv: "Starta ett rum" },
  room: { nl: "Kamer", en: "Room", sv: "Rum" },
  copyLink: { nl: "Kopieer uitnodigingslink", en: "Copy invitation link", sv: "Kopiera inbjudningslänk" },
  copied: { nl: "Gekopieerd ✓", en: "Copied ✓", sv: "Kopierad ✓" },
  leave: { nl: "Kamer verlaten", en: "Leave room", sv: "Lämna rummet" },
  you: { nl: "jij", en: "you", sv: "du" },
  ctlKeys: {
    nl: "Pijltjes of WASD · spatie = handrem · R = terug op de weg · C = camera · Esc = pauze",
    en: "Arrows or WASD · Space = handbrake · R = back on the road · C = camera · Esc = pause",
    sv: "Piltangenter eller WASD · mellanslag = handbroms · R = tillbaka på vägen · C = kamera · Esc = paus"
  },
  ctlPad: {
    nl: "◀ ▶ kies auto · ▲ ▼ baan · A = start · Start = instellingen · Select = besturing",
    en: "◀ ▶ choose a car · ▲ ▼ track · A = start · Start = settings · Select = controls",
    sv: "◀ ▶ välj bil · ▲ ▼ bana · A = starta · Start = inställningar · Select = kontroller"
  },
  ctlTouch: { nl: "Houd je telefoon liggend en gebruik de knoppen.", en: "Hold your phone sideways and use the buttons.", sv: "Håll telefonen på tvären och använd knapparna." },
  paused: { nl: "Pauze", en: "Paused", sv: "Paus" },
  pauseNote: { nl: "Bij samen racen loopt de race gewoon door. Een andere auto of baan? Verlaat dan de kamer.", en: "When racing together, the race keeps going. Another car or track? Then leave the room.", sv: "När ni kör tillsammans fortsätter loppet. En annan bil eller bana? Lämna då rummet." },
  doneToast: { nl: "🏁 {name} is binnen: plek {n} · {time}", en: "🏁 {name} finished: place {n} · {time}", sv: "🏁 {name} gick i mål: plats {n} · {time}" },
  lateNote: { nl: "Er is al een race bezig: je kijkt mee en racet vanaf de volgende race.", en: "A race is already on: you watch it and race from the next race on.", sv: "Ett lopp pågår redan: du tittar på och kör från nästa lopp." },
  resume: { nl: "Verder", en: "Continue", sv: "Fortsätt" },
  toMenu: { nl: "Naar het menu", en: "To the menu", sv: "Till menyn" },
  finish: { nl: "Finish!", en: "Finish!", sv: "Mål!" },
  yourLaps: { nl: "Jouw rondes: {laps}", en: "Your laps: {laps}", sv: "Dina varv: {laps}" },
  bestEver: { nl: "Beste ronde ooit op deze baan:", en: "Best lap ever on this track:", sv: "Bästa varv någonsin på den här banan:" },
  bestStage: { nl: "Beste tijd ooit op deze etappe:", en: "Best time ever on this stage:", sv: "Bästa tid någonsin på den här sträckan:" },
  bestLapSmall: { nl: "beste ronde {t}", en: "best lap {t}", sv: "bästa varv {t}" },
  connecting: { nl: "Verbinden…", en: "Connecting…", sv: "Ansluter…" },
  connectServers: { nl: "Verbinden met de servers…", en: "Connecting to the servers…", sv: "Ansluter till servrarna…" },
  noLib: { nl: "Kan de P2P-bibliotheek niet laden (geen internet?)", en: "Cannot load the P2P library (no internet?)", sv: "Kan inte ladda P2P-biblioteket (inget internet?)" },
  netOpts: { nl: "🔌 Verbinding", en: "🔌 Connection", sv: "🔌 Anslutning" },
  netOptsHelp: { nl: "Meestal hoef je hier niets te doen. Je keuzes gelden op dit apparaat, vanaf de volgende kamer die je host of ingaat.", en: "You usually need to change nothing here. Your choices count on this device, from the next room you host or join.", sv: "Oftast behöver du inte ändra något här. Dina val gäller på den här enheten, från nästa rum du startar eller går med i." },
  netWay: { nl: "Hoe verbind je met de anderen?", en: "How do you connect to the others?", sv: "Hur ansluter du till de andra?" },
  wayBest: { nl: "(aanbevolen)", en: "(recommended)", sv: "(rekommenderas)" },
  way_auto: { nl: "Automatisch", en: "Automatic", sv: "Automatiskt" },
  way_direct: { nl: "Rechtstreeks", en: "Direct", sv: "Direkt" },
  way_turn: { nl: "Altijd via een server", en: "Always through a server", sv: "Alltid via en server" },
  wayHelp_auto: { nl: "Rechtstreeks als het kan, anders via een server.", en: "Directly when possible, otherwise through a server.", sv: "Direkt när det går, annars via en server." },
  wayHelp_direct: { nl: "Van speler naar speler, nooit via een server. Lukt niet op elk netwerk.", en: "From player to player, never through a server. Does not work on every network.", sv: "Från spelare till spelare, aldrig via en server. Fungerar inte på alla nätverk." },
  wayHelp_turn: { nl: "Voor strenge netwerken, zoals op school of werk. Iets trager.", en: "For strict networks, such as at school or work. A little slower.", sv: "För strikta nätverk, till exempel i skolan eller på jobbet. Lite långsammare." },
  ownTurn: { nl: "Adres van je server", en: "Your server's address", sv: "Adress till din server" },
  ownTurnHelp: { nl: "Een https-adres (zoals je eigen Cloudflare Worker), of een turn:- of turns:-adres; dan vul je ook een naam en wachtwoord in.", en: "An https address (such as your own Cloudflare Worker), or a turn: or turns: address; then you also fill in a name and password.", sv: "En https-adress (till exempel din egen Cloudflare Worker), eller en turn:- eller turns:-adress; då fyller du även i namn och lösenord." },
  turnEmpty: { nl: "Nog geen adres: tot die tijd geldt de server van het spel.", en: "No address yet: until then the game's server is used.", sv: "Ingen adress än: tills dess används spelets server." },
  turnUser: { nl: "Naam", en: "Name", sv: "Namn" },
  turnPass: { nl: "Wachtwoord", en: "Password", sv: "Lösenord" },
  ownRelays: { nl: "Adressen (één per regel)", en: "Addresses (one per line)", sv: "Adresser (en per rad)" },
  ownRelaysHelp: { nl: "Via relays vinden spelers elkaar. Iedereen in de kamer heeft minstens één dezelfde nodig, dus spreek eigen relays samen af.", en: "Players find each other through relays. Everyone in the room needs at least one in common, so agree on your own ones together.", sv: "Via reläer hittar spelarna varandra. Alla i rummet behöver minst ett gemensamt, så kom överens om egna reläer." },
  netMore: { nl: "Eigen server en relays", en: "Your own server and relays", sv: "Egen server och egna reläer" },
  netMoreDirect: { nl: "Eigen relays", en: "Your own relays", sv: "Egna reläer" },
  netServer: { nl: "Server (TURN)", en: "Server (TURN)", sv: "Server (TURN)" },
  netRelays: { nl: "Relays", en: "Relays", sv: "Reläer" },
  netGame: { nl: "Van het spel", en: "The game's", sv: "Spelets" },
  netOwn: { nl: "Eigen", en: "Your own", sv: "Egen" },
  gameTurnHelp: { nl: "De server geeft berichten door als spelers elkaar niet rechtstreeks bereiken. Ze blijven versleuteld.", en: "The server passes messages on when players cannot reach each other directly. They stay encrypted.", sv: "Servern skickar meddelanden vidare när spelarna inte når varandra direkt. De förblir krypterade." },
  netReset: { nl: "Terug naar standaard", en: "Back to default", sv: "Tillbaka till standard" },
  netTest: { nl: "Verbinding testen", en: "Test the connection", sv: "Testa anslutningen" },
  netTestHelp: { nl: "Kijkt met je keuzes van hierboven wat op dit netwerk werkt, en wat niet.", en: "Checks with your choices above what works on this network, and what does not.", sv: "Kontrollerar med dina val ovan vad som fungerar på det här nätverket och vad som inte gör det." },
  netBad: { nl: "Dit adres klopt niet en is niet bewaard: {a}", en: "This address is not right and was not saved: {a}", sv: "Den här adressen stämmer inte och sparades inte: {a}" },
  netSave: { nl: "Bewaren", en: "Save", sv: "Spara" },
  netKept: { nl: "✓ Bewaard op dit apparaat", en: "✓ Saved on this device", sv: "✓ Sparat på den här enheten" },
  netTyping: { nl: "Nog niet bewaard: druk op Bewaren", en: "Not saved yet: press Save", sv: "Inte sparat ännu: tryck på Spara" },
  netNoSave: { nl: "Bewaren lukt niet: deze browser laat het spel niets opslaan (misschien een privévenster)", en: "Cannot save: this browser does not let the game store anything (perhaps a private window)", sv: "Det gick inte att spara: webbläsaren låter inte spelet lagra något (kanske ett privat fönster)" },
  netSaved: { nl: "✓ Bewaard. Test hieronder of het werkt.", en: "✓ Saved. Test below whether it works.", sv: "✓ Sparat. Testa nedan om det fungerar." },
  nowServer: { nl: "eigen server", en: "your own server", sv: "egen server" },
  nowRelays: { nl: "eigen relays", en: "your own relays", sv: "egna reläer" },
  noTurn: { nl: "Geen server bereikbaar, en je koos Altijd via een server. Kies bij Verbinding Automatisch, of kijk met Verbinding testen wat er misgaat.", en: "No server available, and you chose Always through a server. Choose Automatic under Connection, or see with Test the connection what goes wrong.", sv: "Ingen server tillgänglig, och du valde Alltid via en server. Välj Automatiskt under Anslutning, eller se med Testa anslutningen vad som går fel." },
  noRtc: { nl: "Deze browser kan geen WebRTC", en: "This browser cannot do WebRTC", sv: "Den här webbläsaren klarar inte WebRTC" },
  joinFailed: { nl: "Verbinden mislukt", en: "Could not connect", sv: "Anslutningen misslyckades" },
  language: { nl: "Taal", en: "Language", sv: "Språk" },
  raceBusy: { nl: "Er loopt een race", en: "A race is on", sv: "Ett lopp pågår" },
  watch: { nl: "👀 Meekijken", en: "👀 Watch", sv: "👀 Titta på" },
  freeCamBtn: { nl: "🎥 Vrije camera", en: "🎥 Free camera", sv: "🎥 Fri kamera" },
  followBtn: { nl: "👀 Volgen", en: "👀 Follow", sv: "👀 Följ" },
  freeCam: { nl: "🎥 Vrije camera", en: "🎥 Free camera", sv: "🎥 Fri kamera" },
  freeHint_keys: { nl: "W A S D vliegen · Q E omlaag en omhoog · slepen om te kijken · C volgen", en: "W A S D to fly · Q E down and up · drag to look · C to follow", sv: "W A S D för att flyga · Q E ner och upp · dra för att titta · C för att följa" },
  freeHint_pad: { nl: "🕹 L draaien · RT LT vooruit en achteruit · 🕹 R kijken · Y volgen", en: "🕹 L to turn · RT LT forward and back · 🕹 R to look · Y to follow", sv: "🕹 L svänger · RT LT framåt och bakåt · 🕹 R tittar · Y för att följa" },
  freeHint_touch: { nl: "◀ ▶ GAS REM vliegen · HAND omhoog · vegen om te kijken", en: "◀ ▶ GAS BRAKE to fly · HAND up · swipe to look", sv: "◀ ▶ GAS BROMS flyger · HAND upp · svep för att titta" },
  watching: { nl: "👀 Je kijkt mee: {name} · ronde {lap}", en: "👀 Watching {name} · lap {lap}", sv: "👀 Du tittar på {name} · varv {lap}" },
  watchingStage: { nl: "👀 Je kijkt mee: {name} · {lap}", en: "👀 Watching {name} · {lap}", sv: "👀 Du tittar på {name} · {lap}" },
  roleAsk: { nl: "Hoe doe je mee?", en: "How do you take part?", sv: "Hur är du med?" },
  asRacer: { nl: "🏁 Racen", en: "🏁 Race", sv: "🏁 Köra" },
  asWatcher: { nl: "👀 Kijken", en: "👀 Watch", sv: "👀 Titta" },
  players: { nl: "Deelnemers", en: "Players", sv: "Deltagare" },
  tag_host: { nl: "host", en: "host", sv: "värd" },
  tag_guest: { nl: "gast", en: "guest", sv: "gäst" },
  tag_watcher: { nl: "kijker", en: "spectator", sv: "åskådare" },
  onTrack: { nl: "rijdt", en: "racing", sv: "kör" },
  phase1: { nl: "Kamer open", en: "Room open", sv: "Rummet öppet" },
  phase2: { nl: "Race", en: "Race", sv: "Lopp" },
  phase3: { nl: "Uitslag", en: "Results", sv: "Resultat" },
  lastRace: { nl: "Uitslag vorige race", en: "Results of the last race", sv: "Resultat från förra loppet" },
  noRacers: { nl: "Nog niemand rijdt mee", en: "Nobody is racing yet", sv: "Ingen kör än" },
  watchHelp: { nl: "Je kwam binnen tijdens een race. Kijk mee; na de finish kun je meedoen.", en: "You joined during a race. Watch it; after the finish you can join in.", sv: "Du kom in under ett lopp. Titta på; efter målgången kan du vara med." },
  settings: { nl: "⚙ Instellingen", en: "⚙ Settings", sv: "⚙ Inställningar" },
  controls: { nl: "🎮 Besturing", en: "🎮 Controls", sv: "🎮 Kontroller" },
  statsTitle: { nl: "📊 Statistieken", en: "📊 Statistics", sv: "📊 Statistik" },
  statKm: { nl: "gereden", en: "driven", sv: "körda" },
  statTime: { nl: "achter het stuur", en: "at the wheel", sv: "bakom ratten" },
  statHm: { nl: "{h} u {m} min", en: "{h} h {m} min", sv: "{h} h {m} min" },
  statRaces: { nl: "races uitgereden", en: "races finished", sv: "lopp i mål" },
  statSpeed: { nl: "topsnelheid", en: "top speed", sv: "toppfart" },
  statBest: { nl: "Beste tijd per baan", en: "Best time per track", sv: "Bästa tid per bana" },
  statTrack: { nl: "Baan", en: "Track", sv: "Bana" },
  statTimeCol: { nl: "Tijd", en: "Time", sv: "Tid" },
  statCarCol: { nl: "Auto", en: "Car", sv: "Bil" },
  statAll: { nl: "Alle auto's", en: "All cars", sv: "Alla bilar" },
  statByCar: { nl: "Kies een auto", en: "Choose a car", sv: "Välj en bil" },
  statNone: { nl: "Nog niets te zien: rijd eerst een race.", en: "Nothing to see yet: drive a race first.", sv: "Inget att se än: kör ett lopp först." },
  statNote: { nl: "Op een rondebaan telt je snelste ronde, op een etappe de hele rit. Alles blijft op dit apparaat.", en: "On a lap track your fastest lap counts, on a stage the whole drive. Everything stays on this device.", sv: "På en varvbana räknas ditt snabbaste varv, på en sträcka hela körningen. Allt stannar på den här enheten." },
  introBtn: { nl: "🎬 Intro", en: "🎬 Intro", sv: "🎬 Intro" },
  lampsOn: { nl: "💡 Verstralers op de bumper: aan", en: "💡 Spotlights on the bumper: on", sv: "💡 Extraljus på stötfångaren: på" },
  lampsOff: { nl: "💡 Verstralers op de bumper: uit", en: "💡 Spotlights on the bumper: off", sv: "💡 Extraljus på stötfångaren: av" },
  lampsLocked: { nl: "🔒 Verstralers op de bumper: rijd een race uit om ze te winnen", en: "🔒 Spotlights on the bumper: finish a race to win them", sv: "🔒 Extraljus på stötfångaren: kör klart ett lopp för att vinna dem" },
  lampsWon: { nl: "🏆 Prijs: grote verstralers op je bumper, voor elke auto! Zet ze aan of uit in het menu, onder Start.", en: "🏆 Prize: big spotlights on your bumper, for every car! Switch them on or off in the menu, under Start.", sv: "🏆 Pris: stora extraljus på stötfångaren, till alla bilar! Slå på eller av dem i menyn, under Start." },
  introSkip: { nl: "Overslaan ⏭", en: "Skip ⏭", sv: "Hoppa över ⏭" },
  introTag: { nl: "Rally door Zweden, van zomermeren tot het noorderlicht", en: "Rally through Sweden, from summer lakes to the northern lights", sv: "Rally genom Sverige, från sommarsjöar till norrskenet" },
  intro1: { nl: "Zomer in Småland: rode huisjes en blauwe meren", en: "Summer in Småland: red cottages and blue lakes", sv: "Sommar i Småland: röda stugor och blå sjöar" },
  intro2: { nl: "Herfst in Dalarna: over de rivier, door de regen", en: "Autumn in Dalarna: over the river, through the rain", sv: "Höst i Dalarna: över älven, genom regnet" },
  intro3: { nl: "Winter in Värmland: sneeuw, ijs en weinig grip", en: "Winter in Värmland: snow, ice and little grip", sv: "Vinter i Värmland: snö, is och lite grepp" },
  intro4: { nl: "Poolnacht in Abisko, onder het noorderlicht", en: "Polar night in Abisko, under the northern lights", sv: "Polarnatt i Abisko, under norrskenet" },
  intro5: { nl: "Dwars door de rotsen aan de Hoge Kust", en: "Straight through the rock on the High Coast", sv: "Rakt genom berget vid Höga Kusten" },
  intro6: { nl: "Trollhättan: langs de autofabriek in de herfstmist", en: "Trollhättan: past the car factory in the autumn mist", sv: "Trollhättan: förbi bilfabriken i höstdimman" },
  intro7: { nl: "Roslagen: langs de scherenkust naar de vuurtoren", en: "Roslagen: along the archipelago to the lighthouse", sv: "Roslagen: längs skärgården mot fyren" },
  intro8: { nl: "Arjeplog: een isväg over het bevroren meer", en: "Arjeplog: an ice road across the frozen lake", sv: "Arjeplog: en isväg över den frusna sjön" },
  intro11: { nl: "Österlen: tussen gele koolzaadvelden", en: "Österlen: between yellow fields of rape", sv: "Österlen: mellan gula rapsfält" },
  intro10: { nl: "Göteborg: over de hangbrug, hoog boven de haven", en: "Göteborg: over the suspension bridge, high above the harbour", sv: "Göteborg: över hängbron, högt över hamnen" },
  intro9: { nl: "…en vliegend over de sprongen", en: "…and flying over the jumps", sv: "…och flygande över hoppen" },
  back: { nl: "Terug", en: "Back", sv: "Tillbaka" },
  on: { nl: "Aan", en: "On", sv: "På" },
  off: { nl: "Uit", en: "Off", sv: "Av" },
  sound: { nl: "Geluid", en: "Sound", sv: "Ljud" },
  soundAll: { nl: "Geluid", en: "Sound", sv: "Ljud" },
  volume: { nl: "Volume", en: "Volume", sv: "Volym" },
  engineSound: { nl: "Motorgeluid", en: "Engine", sv: "Motorljud" },
  effectsSound: { nl: "Effecten", en: "Effects", sv: "Effekter" },
  picture: { nl: "Beeld", en: "Picture", sv: "Bild" },
  quality: { nl: "Kwaliteit", en: "Quality", sv: "Kvalitet" },
  q_auto: { nl: "Automatisch", en: "Automatic", sv: "Automatisk" },
  q_ultra: { nl: "Ultra", en: "Ultra", sv: "Ultra" },
  smooth: { nl: "Vloeiend houden", en: "Keep it smooth", sv: "Håll det mjukt" },
  cap60: { nl: "Hoogstens 60 beelden per seconde", en: "At most 60 pictures a second", sv: "Högst 60 bilder per sekund" },
  cap60Help: {
    nl: "Voor een scherm van 120 Hz: rustiger beeld, en je telefoon blijft koeler en gaat langer mee op een lading.",
    en: "For a 120 Hz screen: a calmer picture, and your phone stays cooler and its battery lasts longer.",
    sv: "För en skärm på 120 Hz: lugnare bild, och telefonen håller sig svalare och batteriet räcker längre."
  },
  smoothHelp: {
    nl: "Tekent met minder beeldpunten zodra het spel te traag wordt, en weer met meer als het kan.",
    en: "Draws fewer pixels as soon as the game gets too slow, and more again when it can.",
    sv: "Ritar färre bildpunkter så snart spelet går för långsamt, och fler igen när det går."
  },
  loadTip1: { nl: "Tik de handrem aan om de staart om een krappe bocht te gooien.", en: "Tap the handbrake to swing the tail round a tight bend.", sv: "Nyp i handbromsen för att få runt bakdelen i en snäv kurva." },
  loadTip2: { nl: "Op ijs en sneeuw rem je eerder en stuur je minder.", en: "On ice and snow, brake earlier and steer less.", sv: "På is och snö: bromsa tidigare och styr mindre." },
  loadTip3: { nl: "Een geel bord met een eland? Er kan er zo een oversteken.", en: "A yellow sign with a moose? One may cross at any moment.", sv: "En gul skylt med en älg? Då kan det komma en över vägen." },
  loadTip4: { nl: "Wind mee maakt je sneller; het pijltje in beeld laat zien waar hij heen waait.", en: "A tailwind makes you faster; the arrow on screen shows where the wind goes.", sv: "Medvind gör dig snabbare; pilen på skärmen visar vart vinden blåser." },
  loadTip5: { nl: "Met C wissel je van camera, met M zet je het kaartje aan of uit.", en: "Press C for another camera, and M to switch the map on or off.", sv: "Tryck C för en annan kamera och M för att slå på eller av kartan." },
  loadTip6: { nl: "Een sneeuwwal remt je zachter af dan een boom.", en: "A snowbank stops you more gently than a tree.", sv: "En snövall stoppar dig mjukare än ett träd." },
  q_low: { nl: "Laag", en: "Low", sv: "Låg" },
  q_mid: { nl: "Midden", en: "Medium", sv: "Mellan" },
  q_high: { nl: "Hoog", en: "High", sv: "Hög" },
  qualityHelp: {
    nl: "Automatisch kiest wat je apparaat aankan. Laag: zonder schaduwen en gras, voor oudere apparaten. Ultra: het allermooist, voor een sterke videokaart.",
    en: "Automatic picks what your device can handle. Low: no shadows or grass, for older devices. Ultra: the very best, for a strong graphics card.",
    sv: "Automatisk väljer vad din enhet klarar. Låg: utan skuggor och gräs, för äldre enheter. Ultra: allra vackrast, för ett starkt grafikkort."
  },
  camera: { nl: "Camera", en: "Camera", sv: "Kamera" },
  cam_high: { nl: "Hoog", en: "High", sv: "Hög" },
  cam_chase: { nl: "Achter", en: "Behind", sv: "Bakom" },
  cam_low: { nl: "Laag", en: "Low", sv: "Låg" },
  cameraHelp: { nl: "Hoog overziet de bochten; Achter en Laag rijden mee, met de lucht in beeld. In de race wissel je met C.", en: "High shows the corners ahead; Behind and Low ride along, with the sky in view. Press C in a race to switch.", sv: "Hög visar kurvorna framför; Bakom och Låg följer med, med himlen i bild. Tryck C i loppet för att byta." },
  helpCamera: { nl: "Camerastand", en: "Camera view", sv: "Kameravy" },
  showMap: { nl: "Routekaartje", en: "Route map", sv: "Ruttkarta" },
  mapBtn: { nl: "Routekaartje aan of uit", en: "Route map on or off", sv: "Ruttkarta på eller av" },
  helpMap: { nl: "Routekaartje aan/uit", en: "Route map on/off", sv: "Ruttkarta på/av" },
  tiltSteer: { nl: "Sturen met bewegen", en: "Steer by moving", sv: "Styr genom att röra" },
  tiltHelp: {
    nl: "Houd je telefoon liggend als een stuur: draai om te sturen. Kantel hem voor gas en rem: plat (90°) is vol gas, rechtop (0°) vol remmen en achteruit, daartussen sta je stil. REM en HAND blijven knoppen.",
    en: "Hold your phone sideways like a steering wheel: turn it to steer. Tip it for the pedals: flat (90°) is full gas, upright (0°) full brake and reverse, in between you stand still. BRAKE and HAND stay buttons.",
    sv: "Håll telefonen på tvären som en ratt: vrid för att styra. Luta den för gas och broms: platt (90°) är full gas, upprätt (0°) full broms och back, däremellan står du still. BROMS och HAND är kvar som knappar."
  },
  tiltUse: { nl: "Sturen, gas en rem met je telefoon", en: "Steer, gas and brake with your phone", sv: "Styr, gasa och bromsa med telefonen" },
  tiltPedals: { nl: "Gas en rem", en: "Gas and brake", sv: "Gas och broms" },
  tiltWheel: { nl: "Sturen", en: "Steering", sv: "Styrning" },
  tl_tiltRest: { nl: "Stil bij", en: "Still at", sv: "Stilla vid" },
  tl_tiltPedal: { nl: "Vol gas of rem na", en: "Full gas or brake after", sv: "Full gas eller broms efter" },
  tl_tiltSteer: { nl: "Vol sturen bij", en: "Full lock at", sv: "Fullt rattutslag vid" },
  tl_tiltDead: { nl: "Speling", en: "Play", sv: "Glapp" },
  tiltSpan: {
    nl: "Remmen {b0}–{b1} · gas {g0}–{g1} (0° rechtop, 90° plat) · sturen {s0}–{s1}",
    en: "Brake {b0}–{b1} · gas {g0}–{g1} (0° upright, 90° flat) · steering {s0}–{s1}",
    sv: "Broms {b0}–{b1} · gas {g0}–{g1} (0° upprätt, 90° platt) · styrning {s0}–{s1}"
  },
  tiltNow: { nl: "Nu: {p} gekanteld, {r} gedraaid · {what}", en: "Now: tipped {p}, turned {r} · {what}", sv: "Nu: lutad {p}, vriden {r} · {what}" },
  tiltNo: { nl: "Geen toestemming voor de bewegingssensor; sturen gaat met de knoppen.", en: "No permission for the motion sensor; steer with the buttons.", sv: "Ingen tillåtelse för rörelsesensorn; styr med knapparna." },
  tiltNone: { nl: "Dit apparaat meldt geen beweging; op een telefoon of tablet werkt het wel.", en: "This device reports no motion; it works on a phone or tablet.", sv: "Den här enheten rapporterar ingen rörelse; på en telefon eller surfplatta fungerar det." },
  showFps: { nl: "FPS tonen", en: "Show FPS", sv: "Visa FPS" },
  showWind: { nl: "Wind in beeld", en: "Show the wind", sv: "Visa vinden" },
  app: { nl: "App", en: "App", sv: "App" },
  install: { nl: "📲 Installeren als app", en: "📲 Install as an app", sv: "📲 Installera som app" },
  installedAlready: { nl: "✓ Je speelt al als app", en: "✓ You are already playing as an app", sv: "✓ Du spelar redan som app" },
  checkUpdate: { nl: "🔄 Controleren op updates", en: "🔄 Check for updates", sv: "🔄 Sök efter uppdateringar" },
  updateBusy: { nl: "Even kijken…", en: "Checking…", sv: "Söker…" },
  updateLatest: { nl: "✓ Je hebt de nieuwste versie ({v}).", en: "✓ You have the newest version ({v}).", sv: "✓ Du har den senaste versionen ({v})." },
  updateLoading: { nl: "Er is een nieuwe versie. Die wordt nu opgehaald…", en: "There is a new version. Downloading it now…", sv: "Det finns en ny version. Den hämtas nu…" },
  updateFailed: {
    nl: "Controleren of ophalen lukte niet. Heb je internet? Deze versie blijft gewoon werken, ook offline.",
    en: "Could not check or download. Are you online? This version keeps working, also offline.",
    sv: "Det gick inte att söka eller hämta. Är du uppkopplad? Den här versionen fungerar ändå, även offline."
  },
  installEmbedded: {
    nl: "Open het spel op w3nl.github.io/svenska-rallyt om het als app te installeren.",
    en: "Open the game at w3nl.github.io/svenska-rallyt to install it as an app.",
    sv: "Öppna spelet på w3nl.github.io/svenska-rallyt för att installera det som app."
  },
  installIos: {
    nl: "Tik in Safari op Delen (het vierkantje met de pijl omhoog) en kies ‘Zet op beginscherm’.",
    en: "In Safari, tap Share (the square with the arrow up) and choose ‘Add to Home Screen’.",
    sv: "Tryck på Dela (fyrkanten med pilen uppåt) i Safari och välj ‘Lägg till på hemskärmen’."
  },
  installAndroid: {
    nl: "Open het menu ⋮ van je browser en kies ‘App installeren’ of ‘Toevoegen aan startscherm’.",
    en: "Open your browser's ⋮ menu and choose ‘Install app’ or ‘Add to Home screen’.",
    sv: "Öppna webbläsarens meny ⋮ och välj ‘Installera app’ eller ‘Lägg till på startskärmen’."
  },
  installAndroidFirefox: {
    nl: "Open het menu ⋮ van Firefox en kies ‘Installeren’ of ‘Toevoegen aan startscherm’.",
    en: "Open Firefox's ⋮ menu and choose ‘Install’ or ‘Add to Home screen’.",
    sv: "Öppna Firefox meny ⋮ och välj ‘Installera’ eller ‘Lägg till på startskärmen’."
  },
  installFirefox: {
    nl: "Firefox op de computer kan geen webapps installeren. Gebruik Chrome of Edge, of Firefox op Android.",
    en: "Firefox on a computer cannot install web apps. Use Chrome or Edge, or Firefox on Android.",
    sv: "Firefox på datorn kan inte installera webbappar. Använd Chrome eller Edge, eller Firefox på Android."
  },
  installMacSafari: {
    nl: "Kies in Safari in de menubalk Archief → Voeg toe aan Dock.",
    en: "In Safari, choose File → Add to Dock in the menu bar.",
    sv: "Välj Arkiv → Lägg till i Dock i Safaris menyrad."
  },
  installDesktop: {
    nl: "Klik op het installatie-icoon rechts in de adresbalk, of kies in het menu ⋮ ‘Svenska Rallyt installeren’.",
    en: "Click the install icon at the right of the address bar, or choose ‘Install Svenska Rallyt’ in the ⋮ menu.",
    sv: "Klicka på installationsikonen till höger i adressfältet, eller välj ‘Installera Svenska Rallyt’ i menyn ⋮."
  },
  privacy: { nl: "Privacy", en: "Privacy", sv: "Integritet" },
  rotateTitle: { nl: "Draai je scherm", en: "Turn your screen", sv: "Vrid skärmen" },
  rotateText: {
    nl: "Svenska Rallyt speel je liggend: dan zie je de weg en heb je de knoppen onder je duimen.",
    en: "Svenska Rallyt is played sideways: then you see the road, and the buttons sit under your thumbs.",
    sv: "Svenska Rallyt spelas liggande: då ser du vägen och har knapparna under tummarna."
  },
  rotateFull: { nl: "⛶ Volledig scherm, liggend", en: "⛶ Full screen, sideways", sv: "⛶ Helskärm, liggande" },
  rotateSkip: { nl: "Toch staand spelen", en: "Play upright anyway", sv: "Spela stående ändå" },
  version: { nl: "Versie {v}", en: "Version {v}", sv: "Version {v}" },
  source: { nl: "Broncode", en: "Source code", sv: "Källkod" },
  helpKeyboard: { nl: "Toetsenbord", en: "Keyboard", sv: "Tangentbord" },
  helpController: { nl: "Controller", en: "Controller", sv: "Handkontroll" },
  helpTouch: { nl: "Touchscreen", en: "Touch screen", sv: "Pekskärm" },
  helpKeySteer: { nl: "Sturen", en: "Steer", sv: "Styra" },
  helpGas: { nl: "Gas", en: "Gas", sv: "Gas" },
  helpBrake: { nl: "Remmen en achteruit", en: "Brake and reverse", sv: "Bromsa och backa" },
  helpHand: { nl: "Handrem (driften)", en: "Handbrake (drift)", sv: "Handbroms (drifta)" },
  helpReset: { nl: "Terug op de weg", en: "Back on the road", sv: "Tillbaka på vägen" },
  helpPause: { nl: "Pauze", en: "Pause", sv: "Paus" },
  helpMenuMove: { nl: "Door de menu's", en: "Move through the menus", sv: "Gå igenom menyerna" },
  helpPadMenu: { nl: "Menu: kiezen, bevestigen, terug", en: "Menus: choose, confirm, back", sv: "Menyer: välja, bekräfta, tillbaka" },
  helpPadSettings: { nl: "In het menu: instellingen, besturing", en: "In the menu: settings, controls", sv: "I menyn: inställningar, kontroller" },
  helpTips: { nl: "Tips", en: "Tips", sv: "Tips" },
  tip1: { nl: "Rem vóór de bocht, geef gas in de bocht.", en: "Brake before the corner, accelerate through it.", sv: "Bromsa före kurvan, gasa genom den." },
  tip2: { nl: "Een tik op de handrem laat de achterkant uitbreken: zo drift je door haarspeldbochten.", en: "A tap on the handbrake lets the rear step out: that is how you drift through hairpins.", sv: "Ett tryck på handbromsen får bakvagnen att släppa: så driftar du genom hårnålskurvor." },
  tip3: { nl: "Op grind, gras, sneeuw en ijs heb je minder grip. In de winter kun je over de bevroren meren.", en: "Gravel, grass, snow and ice have less grip. In winter you can cross the frozen lakes.", sv: "Grus, gräs, snö och is ger mindre grepp. På vintern kan du köra över de frusna sjöarna." },
  tip4: { nl: "Een ronde telt alleen als je de hele baan rondrijdt.", en: "A lap only counts if you drive all the way round.", sv: "Ett varv räknas bara om du kör hela vägen runt." },
  tip5: { nl: "In Jämtland en Dalarna gaat de weg heuvel op en af: bergop kost snelheid, bergaf gaat het vanzelf. De rivier steek je over via de bruggen.", en: "In Jämtland and Dalarna the road goes up and down: uphill costs speed, downhill it comes by itself. Cross the river by the bridges.", sv: "I Jämtland och Dalarna går vägen upp och ner: uppför kostar fart, nedför går det av sig självt. Över älven kommer du på broarna." },
  tip6: { nl: "Kijk je mee met een race? Met 🎥 Vrije camera (C, of Y op een controller) vlieg je zelf over de baan: W A S D of de pijltjes om te vliegen, Q en E omlaag en omhoog, slepen om rond te kijken.", en: "Watching a race? 🎥 Free camera (C, or Y on a controller) lets you fly over the track yourself: W A S D or the arrow keys to fly, Q and E down and up, drag to look round.", sv: "Tittar du på ett race? Med 🎥 Fri kamera (C, eller Y på en handkontroll) flyger du själv över banan: W A S D eller piltangenterna för att flyga, Q och E ner och upp, dra för att se dig omkring." }
};

// a car's or a level's own text: an object with nl/en/sv
const tx = (o) => (o && typeof o === "object" ? o[LANG] || o.en : String(o || ""));

function t(key, vars) {
  const e = STR[key];
  let s = e ? e[LANG] || e.en : key;
  if (vars) for (const k in vars) s = s.split("{" + k + "}").join(vars[k]);
  return s;
}

// decimals: a comma in Dutch and Swedish, a point in English
function num(n, digits) { const s = n.toFixed(digits); return LANG === "en" ? s : s.replace(".", ","); }

function applyLang() {
  document.documentElement.lang = LANGS[LANG];
  document.querySelectorAll("[data-i18n]").forEach((el) => { el.textContent = t(el.dataset.i18n); });
  document.querySelectorAll("[data-i18n-ph]").forEach((el) => { el.placeholder = t(el.dataset.i18nPh); });
  document.querySelectorAll("[data-i18n-aria]").forEach((el) => { el.setAttribute("aria-label", t(el.dataset.i18nAria)); });
  document.querySelectorAll("#langs button").forEach((b) => b.classList.toggle("on", b.dataset.lang === LANG));
}

function setLang(l) {
  if (!LANGS[l]) return;
  LANG = l;
  try { localStorage.setItem("rallyt-lang", l); } catch (_) {}
  applyLang();
  if (typeof onLangChange === "function") onLangChange();
}
// @license-end
