# Endringslogg

## 0.22.0

- Transaksjoner fra Amex (CSV) kan importeres på samme sted som fra Nordea. Appen ser selv hvem filen er fra, og kjøpene havner på samme kvittering.
- Betalingen av Amex-fakturaen telles ikke i Totalt når kjøpene på den er importert, og foreslås ikke som abonnement.
- Påminnelsen om Ukens kvittering følger fortsatt bare kontoen i Nordea.
- Abonnement har samme grå farge som Totalt.

## 0.21.2

- Rettet: Analyse kunne fortsatt få kode og stil fra to ulike versjoner etter en oppdatering. Hver fil har nå versjonen i adressen, og en ny versjon tas bare i bruk når alle filene er kontrollert.

## 0.21.1

- Analyse, butikksiden og ukesiden ser ut som i 0.20.1 igjen. Rettelsen av oppdateringen fra 0.21.0 er beholdt.
- Bytte av side skjer med en gang, uten inntoning som så ut som et hopp.

## 0.21.0

- Analyse er enklere: bryteren øverst i full bredde, og uke, måned og i år som ord mellom pilene under ringen. Søylene ligger rett på bakgrunnen, også på butikksiden.
- Ringen har høyst seks deler. De minste er samlet i «Øvrige».
- Historikk ligger nederst i Analyse.
- Rettet: under en oppdatering kunne appen blande filer fra gammel og ny versjon, så skjermer så sammenklemte ut.
- Appen ser etter ny versjon også når den åpnes igjen fra bakgrunnen.

## 0.20.1

- Påminnelsen om Ukens kvittering står til kjøpene fra forrige uke er importert. Før sto den også til de var gått gjennom.

## 0.20.0

- «Spart» heter nå «Droppet».
- Påminnelsen om Ukens kvittering kommer bare i appen, fra mandag kl. 00. En prikk på Unødvendig viser at den venter. Varselet på telefonen er fjernet.
- Analyse har samme oppbygning, farger og store tall som Oversikt. Periodene er uke, måned og i år.
- Vaner, kategorier og abonnementer har toner av fargen til visningen, og gløden øverst er på alle skjermer.
- Små deler av ringen ligger ikke lenger oppå hverandre.
- Tilpasset PC: ark midt på skjermen, og markering når musa er over noe.

## 0.19.0

- «Brukt» heter nå «Unødvendig».
- Historikk og Banktransaksjoner er én side. Import og søk ligger øverst i Historikk under Unødvendig, og hver uke har lenke til kvitteringen.

## 0.18.0

- Tilbake går alltid dit du kom fra, og siden er rullet dit den var. Analyse husker visning og periode, og butikksiden husker om lista var åpen.
- Trykk på fanen du står på, ruller til toppen.
- Siden bak et ark ligger i ro. Ark og beløpsskjermen lukkes når du sveiper tilbake.
- Store beløp viser ikke øre når det er hele kroner.
- Siste kjøp og ukesiden viser kategori i stedet for «Fra Nordea», og er tettere.
- Kortere datoer og tekster, så ingenting kuttes på små skjermer.
- Perioden «Totalt» i Analyse heter nå «Alt», så den ikke forveksles med Totalt forbruk.

## 0.17.0

- Underlinjen heter nå Oversikt, Analyse og Abonnement.
- Analyse har fått Totalt ved siden av Spart og Brukt: alle kjøp fra banken, faste regninger, og det du har logget selv.
- Kjøp fordeles på kategorier i stedet for vaner. Trykk på en kategori for å se butikkene i den. Kategorien kan endres på hver butikk.
- Ordlisten kjenner igjen flere butikker, også hvilke som markeres på forhånd.
- Abonnement foreslår faste trekk fra banktransaksjonene. Det du avviser, kommer ikke tilbake.
- Egen velger for dato, klokkeslett, kategori og vane, i samme stil som resten av appen.
- Sparemål er fjernet.
- Datamodell: `merchants` har fått `category`, `transactions` har fått `notSubscription`, og `subscriptions` har fått `bankText` (schemaVersion 9). Alt fra før er uendret.

## 0.16.0

- Varsel på mandager kl. 17 når forrige uke ikke er importert eller gått gjennom. Slås på i Innstillinger, når du er logget inn og appen ligger på hjemskjermen (iOS 16.4 eller nyere).

## 0.15.0

- Dra fingeren langs kurven på Hjem, så viser det store tallet summen den dagen, med datoen under.
- Trykk på ringen i Oversikt for å se én vane, med sum og andel i midten.
- Ark kan lukkes ved å dra toppen ned.
- Markeringen i Spart/Brukt og de andre velgerne glir over, og fargene toner over når visningen byttes.
- Sveip en registrering eller et abonnement til venstre for å slette, med «Angre». Et kjøp fra banken blir umarkert på kvitteringen.
- Ny side for hver butikk: sum i året, antall kjøp, snitt, søyler per måned og alle kjøpene. Åpnes fra Butikker, fra et søk, eller ved å holde inne en linje på kvitteringen.
- Abonnement sier fra når banken trekker mer enn det som er lagt inn. Appen tier når det er tvetydig.
- Søk i banktransaksjonene på butikk eller beløp.
- Registrering i appen: avatar (tegning eller eget bilde), navn, fødselsdato, e-post og passord. Avataren står øverst på Hjem. «Synkronisering» i Innstillinger er erstattet av brukeren din.
- Oversikt: trenden er en linje i grafen når det er minst tre hele perioder. Radene mot forrige periode, snittet og trend er fjernet.
- Hjem i Brukt viser ikke lenger kjøpene. De ligger bak «Siste kjøp».
- Rettet: beløpet over søylen ble tegnet ujevnt på iPhone.
- Raskere: mindre arbeid når skjermene tegnes, lettere rulling, og alle filene hentes samtidig ved oppstart.
- Datamodell: ny tabell `profile`, og `subscriptions` har fått `keptAmount` (schemaVersion 8). Alt fra før er uendret.

## 0.14.0

- Innlogging og synkronisering: logg inn under Innstillinger, så lagres alt også i databasen, banktransaksjonene medregnet. Slettes appen, kommer dataene tilbake ved innlogging.
- Appen lagrer fortsatt på telefonen først og virker uten nett. Endringer sendes når den får kontakt.
- Databasen på enheten har fått en kø for endringer som ikke er sendt (schemaVersion 7). Ingen eksisterende data er endret.

## 0.13.0

- «Ukens kvittering» vises på Hjem i Brukt fra mandag, og bare til forrige uke er importert og klassifisert.
- Ny side: Banktransaksjoner, med alle uker fra banken. Ligger under Historikk i Brukt.
- Totalen er fjernet fra Hjem i Brukt. Der står bare måneden, med uka under.

## 0.12.0

- Brukt viser nå månedens sum øverst («Brukt i desember»), og kurven følger måneden. Uka og totalen står under. Spart er uendret.
- Brukt og Abonnement har fått en roligere, litt rødere farge i alt fra bakgrunn til ikoner og grafer.

## 0.11.2

- Kurven på Hjem har brattere helninger.

## 0.11.1

- Linjegrafen på Hjem er nå en myk kurve i stedet for en hakkete trapp, i både Spart og Brukt. Den bruker hele høyden, og punktet til slutt kuttes ikke lenger av skjermkanten.

## 0.11.0

- Ny side i underlinjen: Abonnement. Viser hva alt du betaler fast, koster i måneden og året, hva som gjenstår denne måneden, og når hvert trekk kommer.
- Du velger dato for trekk og hvor ofte: hver måned, hver 3. måned, hvert halvår eller hvert år. Trekket gjentas av seg selv.
- Kjøp med samme beløp i samme butikk minst to måneder på rad foreslås når du legger inn et nytt.
- Mål er tatt ut av underlinjen og ligger under Spart på Hjem.
- Datamodell: ny tabell `subscriptions` (schemaVersion 6). Alt fra før er uendret.

## 0.10.0

- Oversikt: bla mellom uker og måneder med pilene ved ringen, eller trykk på en søyle.
- Nytt kort «Utvikling» viser perioden mot forrige uke eller måned, mot snittet, og trenden når det er en tydelig en.
- En uke eller måned som ikke er over, sammenlignes bare til og med samme dag i de forrige.
- Uker med kjøp som mangler eller ikke er gått gjennom, holdes utenfor sammenligningen.
- Ring og søyler vises nå samtidig, så bryteren mellom dem er borte. «Uke for uke» er erstattet av søylene og lenken til Historikk.

## 0.9.2

- Ukens kvittering ligger bare i Brukt, ikke i Spart.

## 0.9.1

- Rettet: ikoner og ringgraf følger visningen. Spart har bare grønntoner, og Brukt har bare oransjetoner.

## 0.9.0

- Nytt: Ukens kvittering. Importer transaksjonslisten (CSV) fra Nordea, og marker det du ikke trengte. «Ferdig» legger de markerte kjøpene i Brukt.
- Appen kjenner igjen butikker og markerer på forhånd det den tror er unødvendig. Dine egne valg går foran etter hvert.
- Ligner et kjøp på noe du har logget selv, spør appen om det er samme kjøp før noe telles.
- Samme fil kan importeres flere ganger. Bare nye kjøp legges til.
- Reserverte kjøp telles ikke, men antallet vises.
- Innstillinger har fått Butikker, med navn, markering og vane for hver butikk. Hold inne en linje på kvitteringen for å åpne det samme.
- Logger du samme beløp to ganger på én dag i Brukt, sier appen fra.
- All tekst har samme fete stil som beløpet på Hjem.
- Datamodell: nye tabeller `transactions` og `merchants`, og feltet `transactionId` på `entries` (schemaVersion 5). Alt som er logget fra før, er uendret.
- Rettet: linjegrafen holder seg innenfor kanten når et kjøp er datert senere samme dag.

## 0.8.2

- Fun facts og oppstartsskjermen er fjernet. Appen åpner rett på Hjem.
- Appen går fortsatt tilbake til Spart etter minst ett minutt i bakgrunnen.

## 0.8.1

- Rettet: trykket som lukker oppstartsskjermen, kunne gå videre til en registrering under og åpne redigeringsarket.

## 0.8.0

- Hjem har samme oppsett i Spart og Brukt: tre vaner og «Annet». Vanene er de tre som er logget flest ganger i visningen. Ved likt antall gjelder rekkefølgen fra innstillinger.
- «Annet» åpner et ark med resten av vanene og et skjema for noe som ikke er en vane, nå også for sparing. Skjemaet har beløp, tekst og ikon.
- Ikon og type kan endres etterpå på registreringer uten vane.
- Knappen «Alle» er fjernet.
- Datamodell: `entries` har fått feltet `icon` (schemaVersion 4). Det brukes bare når `habitId` er `null`.

## 0.7.0

- Nytt: logg unødvendig forbruk. Bryteren Spart / Brukt øverst på Hjem bytter visning. I Brukt logger de samme vaneknappene et kjøp, med standardbeløp ved trykk og eget beløp ved langt trykk.
- «Annet» logger et kjøp som ikke hører til en vane, med beløp og en valgfri tekst.
- Oversikt, Historikk og ukesvisningen har samme bryter. I Brukt viser fordelingen også hvor mange ganger vanen ble droppet i perioden.
- Kjøp trekkes ikke fra spart sum og påvirker ikke mål eller fun facts.
- En registrering kan flyttes mellom Droppet og Kjøpt når den redigeres.
- Appen åpner alltid i Spart, også etter minst ett minutt i bakgrunnen. Snarveier logger alltid sparing.
- Datamodell: `entries` har fått feltet `type` (schemaVersion 3). Alt som var logget fra før, blir `saved`. `habitId` kan være `null` for kjøp uten vane.
- Rettet: linjegrafen kunne gå litt bakover når to registreringer lå tett.
- Rettet: Hjem kunne dras noen piksler sidelengs.

## 0.6.0

- Mange flere ikoner: 37 for vaner (blant annet vin, drink, pizza, burger, snus, røyk, buss, bensin, parkering, klær, sko, netthandel, gaming, kino, trening og frisør) og 30 for sparemål (blant annet koffert, tur, camping, PC, kamera, klokke, møbler, kjæledyr, utdanning, buffer og investering). Ikonvelgeren ruller i et eget felt.
- Hjem: med flere enn fire vaner vises de tre første og en knapp «Alle». Den åpner et ark med alle vanene, der trykk logger og langt trykk velger beløp. Rekkefølgen styres i innstillinger.
- Fun facts bruker priser med kilde: Spotify Premium (139 kr), snittpris på kinobillett i 2025 (142,70 kr, Film & Kino), Netflix Standard (149 kr), Ruters 30-dagersbillett i sone 1 (495 kr) og 365-dagersbillett (7 550 kr). Middag ute og flybillett er fjernet, siden de ikke har en fast pris.
- Fremtidsverdien regner med 52,18 uker i året (365,25 / 7) i stedet for 52.
- Rettet: prosentandelene per vane i Oversikt summerer alltid til 100 %.
- Rettet: et mål viser ikke 100 % før det faktisk er nådd.
- Nytt: `tests/math.test.mjs` sjekker regnestykkene, blant annet mot en simulering uke for uke.

## 0.5.3

- Rettet: fremtidsverdien i fun facts regnes nå med ukentlige innskudd og rentes rente hver uke, ikke ett innskudd i året. Tallene blir litt høyere og mer riktige.

## 0.5.2

- «Mer» er fjernet fra vaneraden på Hjem (det gikk til samme sted som innstillingsknappen). Vanene fordeles jevnt over raden.
- Oppstartsskjermen vises i 6 sekunder, eller til du trykker.

## 0.5.1

- Oppstartsskjermen vises hver gang appen åpnes, og når du kommer tilbake til appen etter minst ett minutt.

## 0.5.0

- Sparemål kan få et ikon (reise, ferie, fotball, sykkel, bil, bolig, hodetelefoner, mobil, gave eller flagg). Ikonet vises på målet og på Hjem.
- Datamodell: `goals` har fått feltet `icon` (schemaVersion 2). Eksisterende mål får flagget ved oppgradering, og alle andre data beholdes.
- Oppstartsskjermen vises bare første gang appen åpnes hver dag, uten liten tekst under, og med kortere og mer naturlige fun facts.
- Linjegrafen har skrå stigninger i stedet for loddrette trinn.

## 0.4.0

- Linjegrafen på Hjem viser nå et trinn for hver registrering og vokser synlig for hvert trykk. Med over tre dagers historikk følger den tiden (siste 30 dager).
- Fun facts er flyttet fra Hjem til en oppstartsskjerm som vises noen sekunder når appen åpnes. Ett trykk hopper over den, og den vises ikke når appen åpnes fra en snarvei.
- Nye fun facts som stemmer også med lite data: årlig sparing per vane, hva vanen kan bli til på ti år, sammenligninger med det du faktisk har spart, og ukesnitt først når det finnes minst to ukers historikk.
- Nøkkeltallkortene på Hjem er fjernet.

## 0.3.1

- Ny logo: pausesymbol der høyre strek er høyere, hvitt på svart med samme grønne glød som Hjem. Nye app-ikoner og oppstartsbilder.

## 0.3.0

- Dato og tid kan endres på en registrering, så en glemt kaffe kan legges på riktig dag.
- Nærmeste mål vises på hjemskjermen med fremdriftslinje.
- Søylevisning i Oversikt: siste 8 uker, siste 6 måneder, årets måneder eller siste 12 måneder, med bytte mellom ring og søyler øverst.

## 0.2.0 – ny design

- Bare mørkt tema. Valget System / Lys / Mørk er fjernet, og statuslinjen ligger over appen.
- Ny hjemskjerm: grønn glød øverst, sentrert totalsum, linjegraf for de siste 30 dagene, vaneknapper i én rad, nøkkeltallkort som kan sveipes, og listen «Siste».
- Ny fane Oversikt med ringgraf, periodepiller, fordeling etter vane og uke for uke.
- Svevende fanelinje med Hjem, Oversikt og Mål. Innstillinger og historikk nås fra de runde knappene øverst.
- Langt trykk på en vane åpner en beløpsskjerm med eget talltastatur.
- Hver vane har sin egen farge i lister og ringgraf.
- Fun facts vises som nøkkeltallkort.

## 0.1.0 – under arbeid

### Grunnmur
- Filstruktur, designtokens for lyst og mørkt tema, manifest og app-ikoner med oppstartsbilder for iPhone.
- Service worker med offline-cache.
- IndexedDB-lag med datamodell (vaner, registreringer, mål, meta), myk sletting og migreringer.
- Ber om varig lagring ved oppstart.

### Hjemskjerm
- Totalsum med mindre øre-tall og linje for sparing denne uka.
- Hurtigknapper per vane: trykk logger standardbeløpet, langt trykk lar deg endre beløpet først.
- Angre-toast i fem sekunder etter hver logging.
- Tre eksempelvaner: Kaffe på toget (45 kr), Ryde (40 kr) og Brus (30 kr).
- Innstillinger: legg til, endre, sorter og arkiver vaner, velg tema (System / Lys / Mørk).
- Snarvei-lenke per vane med `?logg=<vane-id>`.

### Dashbord, historikk og mål
- Fordeling per vane på hjemskjermen: segmentvelger for Uke · Måned · År · Totalt og tynn ringgraf med summen i midten.
- Historikk med én rad per uke, sum og liten søylegraf. Trykk på en uke viser registreringene dag for dag, og hver registrering kan endres eller slettes (med angre).
- Sparemål med fremdriftslinje. Et mål teller alt som er logget etter at det ble opprettet, og markeres som nådd automatisk.

### Fun facts
- Roterende kort på hjemskjermen (trykk for neste) med regnestykker basert på ukesnittet: sluttverdi av sparing over 10 og 20 år med antatt 7 % årlig avkastning, og sammenligninger med eksempelpriser i `js/funfacts.js`.
- Litt mørkere sekundærtekst i felt for WCAG AA.
- Rettet: oppstart med `?logg=` feilet fordi en import skygget for `history`.
