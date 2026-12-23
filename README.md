# Fristet

En personlig iPhone-app (PWA) for å logge pengene jeg sparer når jeg dropper en dårlig vane: en kaffe på toget, en Ryde-tur, en brus. Ett trykk på vanen, og beløpet legges til. Unødvendige kjøp kan logges for seg i visningen Unødvendig, eller hentes fra transaksjonslisten til banken i Ukens kvittering.

Appen er ren HTML, CSS og JavaScript (ES-moduler) uten byggesteg, rammeverk eller biblioteker, og serveres direkte fra GitHub Pages. Synkroniseringen bruker Supabase, men appen virker også uten innlogging og uten nett.

## Kjøre lokalt

```sh
python3 -m http.server 8000
```

Åpne `http://localhost:8000`. Service workeren krever `localhost` eller HTTPS.

## Tester

Regnestykkene og bankdelen (lesing av fil, gjenkjenning, like kjøp og telling) har egne tester uten avhengigheter:

```sh
TZ=Europe/Oslo node tests/math.test.mjs
TZ=Europe/Oslo node tests/bank.test.mjs
TZ=Europe/Oslo node tests/compare.test.mjs
TZ=Europe/Oslo node tests/subscriptions.test.mjs
TZ=Europe/Oslo node tests/purchases.test.mjs
node tests/files.test.mjs
TZ=Europe/Oslo node tests/spending.test.mjs
```

Kjør dem før hver publisering.

## Publisere

GitHub Pages serverer `main`-grenen fra rotmappen. Før hver publisering:

1. Øk `CACHE_VERSION` i `sw.js` og `VERSION` i `js/version.js`.
2. Oppdater `CHANGELOG.md`.
3. Kjør `node tools/stamp.mjs`. Det setter versjonen i adressen til alle filene i `index.html`, og lister dem med kontrollsum i `sw.js`. Nye filer kommer med av seg selv.
4. Kjør testene. `tests/files.test.mjs` sier fra hvis punkt 3 er glemt.

Telefonen tar bare i bruk en ny versjon når alle filene har riktig kontrollsum. Ellers beholder den versjonen den har.

## Legge appen på hjemskjermen

Åpne lenken i Safari, trykk Del-knappen, velg «Legg til på Hjem-skjerm» og trykk «Legg til».

## Bruke appen på PC

Åpne https://eirikryssdalsnes.github.io/Fristet/ i en nettleser og logg inn med samme bruker som på telefonen. I Chrome og Edge kan den også installeres fra adressefeltet.

## Snarveier

`?logg=<vane-id>` logger en vane direkte, for eksempel `https://eirikryssdalsnes.github.io/Fristet/?logg=…`. Lenken for hver vane finnes under Innstillinger → vanen.

Begrensning i iOS: en snarvei som åpner en URL, åpner den i Safari, ikke i hjemskjerm-appen. Safari og hjemskjerm-appen har hver sin lagring, så en sparing logget via snarvei havner i Safari-versjonen. Snarveiene er derfor mest nyttige hvis appen brukes i Safari, eller når du er logget inn begge steder, så synkroniseringen samler dem.

## Kvittering fra banken

Transaksjonslisten lastes ned som CSV fra Nordea eller Amex og velges i appen. Filen leses på telefonen og sendes ikke videre. Er du logget inn, synkroniseres banklinjene den ga, til databasen.

- `js/bank/parse.js` finner kolonnene på navn (`Bokføringsdato`, `Beløp`, `Tittel`, `Betalingstype`) og leser UTF-8 og Windows-1252.
- Bare «Visa varekjøp …» og «Varekjøp» der penger går ut, er kjøp. Reserverte rader lagres ikke.
- En fil med `Dato`, `Beskrivelse` og `Beløp` (eller det samme på engelsk) leses som Amex. Der er positive beløp kjøp. Dag og måned finnes ut fra hele filen. Linjene får `bankType` «American Express». Formatet er ikke kontrollert mot en ekte norsk fil.
- Excel og PDF leses ikke.
- `js/bank/merchants.js` er ordlisten over butikker. Nye butikker legges til der.
- Påminnelsen i Oversikt (Unødvendig) kommer mandag og blir til kjøpene fra forrige uke er importert. Alle uker, import og søk ligger i Historikk under Unødvendig.
- Kjøp telles først når uka er ferdig. Da får hver markerte linje én registrering i `entries`.

- Butikksiden regner med alle kjøp i butikken, også de nødvendige. Refusjoner er ikke trukket fra.

### Kategorier og Totalt

Hver butikk får en kategori: den du har valgt, ellers `category` i ordlisten, ellers den ikonet tilsier (`js/categories.js`). Vaner får kategori fra ikonet. Ukjente butikker havner i «Annet» og står øverst under Butikker.

Totalt (`js/spending.js`) er alle bokførte kjøp, AvtaleGiro og KID-betalinger, og kjøp du har logget selv som ikke ligner et kjøp som venter på kvitteringen. Overføringer mellom kontoer og til personer, og trekk til sparing, er ikke med. Betalingen av en Amex-faktura er heller ikke med når det finnes Amex-kjøp fra 25 til 60 dager før den (`js/bank/amex.js`).

### Forslag til abonnementer

Reglene står øverst i `js/subscription-finder.js`. Heller for få forslag enn feil forslag.

### Prisøkning på abonnement

`js/price-change.js` leter etter siste trekk med samme navn (eller koblet butikk) innen fem dager fra trekkdatoen. Den sier fra når beløpet er høyere, men tier ved flere trekk rundt samme dato, beløp som varierer fra gang til gang, hopp på over 50 % og små svingninger i beløp med øre (valuta). Heter abonnementet noe helt annet enn i banken, og det ikke er valgt fra forslagene, finner den ikke trekket.

Repoet er offentlig: ekte bankfiler skal aldri legges inn. `.gitignore` stopper `*.csv` og `*.xlsx`, bortsett fra oppdiktede data i `tests/data/`.

## Datamodell

Alle data ligger i IndexedDB (`fristet`). Alle beløp er øre som heltall.

Hver post i `habits`, `entries`, `goals`, `transactions`, `merchants` og `subscriptions` har:

| Felt | Type | |
|---|---|---|
| `id` | UUID | `crypto.randomUUID()` |
| `createdAt`, `updatedAt` | ISO-tidsstempel | |
| `deletedAt` | `null` eller ISO-tidsstempel | myk sletting, ingenting slettes hardt |

Tabeller:

- `habits`: `name`, `icon`, `amount` (standardbeløp i øre), `order`, `archived`
- `entries`: `habitId` (eller `null` når det ikke er en vane), `amount` (øre, alltid positivt), `type` (`saved` = droppet, `spent` = kjøpt likevel), `at` (tidspunkt, ISO), `note` (valgfritt). Feltet `type` kom i schemaVersion 3. `icon` (nøkkel i `HABIT_ICONS`) brukes når `habitId` er `null`, og kom i schemaVersion 4.
- `goals`: sparemål fra tidligere versjoner. Appen bruker dem ikke lenger, men gamle data beholdes.
- `transactions`: `bookedOn` (`åååå-mm-dd`), `amount` (øre, alltid positivt), `direction` (`out`/`in`), `bankType`, `rawText`, `merchantId`, `isPurchase`, `unnecessary`, `reviewedAt` (`null` til uka er ferdig), `duplicateChecked`, `importId`, `notSubscription` (forslaget om abonnement er avvist, kom i schemaVersion 9). Kom i schemaVersion 5.
- `merchants`: `key` (renset tekst, unik), `name`, `icon`, `suggest` (`auto`, `always`, `never`), `habitId`, `category` (nøkkel i `CATEGORIES`, eller `null` når appen velger, kom i schemaVersion 9). Kom i schemaVersion 5.
- `subscriptions`: `name`, `amount` (øre per trekk), `interval` (måneder mellom trekk: 1, 3, 6 eller 12), `firstOn` (`åååå-mm-dd`, datoen de andre trekkene regnes fra), `merchantId` (butikken forslaget kom fra, eller `null`), `bankText` (bankens tekst fra forslaget, eller `null`, kom i schemaVersion 9). `keptAmount` (øre, prisen fra banken du har valgt å ikke oppdatere til, eller `null`, kom i schemaVersion 8). Ikonet velges ut fra navnet. Kom i schemaVersion 6.
- `profile`: `firstName`, `lastName`, `birthDate` (`åååå-mm-dd`), `avatar` (nøkkel i `AVATARS`, eller et lite JPEG-bilde som data-URL). Én post per bruker, med samme `id` på alle enheter. Kom i schemaVersion 8.
- `meta`: nøkkel/verdi med `schemaVersion`, `deviceId` og `lastImport` (tidspunkt og antall reserverte kjøp fra forrige Nordea-fil)

`entries.transactionId` peker på banklinjen kjøpet kom fra, og er `null` for alt som er logget manuelt.

Kjøp (`spent`) holdes utenfor totalsummen i Droppet.

### Migreringer

`SCHEMA_VERSION` i `js/db.js` er både IndexedDB-versjonen og `schemaVersion` i `meta`. En ny versjon får et nytt steg i `MIGRATIONS`, som kjøres inne i upgrade-transaksjonen. Et steg skal aldri slette data: nye felter får standardverdier, gamle beholdes.

## Synkronisering

Appen leser og skriver alltid lokalt. Hver endring noteres i tabellen `outbox` i samme transaksjon, og `js/sync/sync.js` sender den til Supabase når det er nett. Er en post endret to steder, vinner den med nyest `updatedAt`.

- Databasen har én tabell, `records`, med én rad per post. `data` er posten slik den ligger på enheten, så nye felter og tabeller i appen ikke krever endringer i databasen.
- `rev` er et løpenummer databasen setter. Enhetene henter alt med høyere nummer enn det siste de har sett.
- Tilgangsreglene (RLS) gjør at en bruker bare når sine egne rader. Ingen rader kan slettes fra appen.
- Nøkkelen i `js/sync/config.js` er offentlig. Databasepassordet og secret key skal aldri i repoet.
- SQL-en ligger i `supabase/schema.sql`.
- Nye brukere registrerer seg i appen. Det krever at «Allow new users to sign up» er på i Supabase under Authentication → Sign In / Providers.
- Er «Confirm email» på, må brukeren bekrefte e-posten før innlogging. Supabase sin egen e-posttjeneste sender bare til medlemmer av prosjektet, så for andre trengs egen SMTP, eller at bekreftelsen er av.
- Glemt passord er ikke bygget. Passordet settes på nytt i Supabase til e-post er på plass.
- `lastImport` og økten synkroniseres ikke.

## Filstruktur

```
index.html, manifest.webmanifest, sw.js
css/tokens.css     farger, skrift og avstander (bare mørkt tema)
css/app.css
js/app.js          oppstart og ruting
js/db.js           IndexedDB
js/state.js        tilstand i minnet og handlinger
js/nav.js          tilbake, og rulleposisjon per side
js/update.js       nye versjoner, og vern mot blandede filer
js/receipts.js     import, uker og markering på kvitteringen
js/compare.js      steg mellom uker og måneder, og trendlinjen (rene funksjoner)
js/price-change.js   prisøkning på abonnementer (rene funksjoner)
js/purchases.js      kjøp per butikk og søk (rene funksjoner)
js/subscriptions.js  neste trekk og summer (rene funksjoner)
js/subscription-finder.js  forslag til abonnementer (rene funksjoner)
js/categories.js   kategoriene (rene funksjoner)
js/spending.js     totalt forbruk (rene funksjoner)
js/bank/           lesing av bankfil, butikker og regler (rene funksjoner)
js/sync/           innlogging og synkronisering med Supabase
js/stats.js        summer per periode og uke
js/format.js       tall og datoer (nb-NO)
js/views/          én fil per skjerm
js/components/     ikoner, ark, toast, grafer, beløpsskjerm
icons/             app-ikoner og oppstartsbilder
supabase/          SQL for databasen
tests/             tester for regnestykkene (ikke en del av appen)
```
