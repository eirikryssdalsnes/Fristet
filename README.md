# Fristet

En personlig iPhone-app (PWA) for å logge pengene jeg sparer når jeg dropper en dårlig vane: en kaffe på toget, en Ryde-tur, en brus. Ett trykk på vanen, og beløpet legges til. Unødvendige kjøp kan logges for seg i visningen Brukt.

Appen er ren HTML, CSS og JavaScript (ES-moduler) uten byggesteg, rammeverk eller eksterne avhengigheter, og serveres direkte fra GitHub Pages.

## Kjøre lokalt

```sh
python3 -m http.server 8000
```

Åpne `http://localhost:8000`. Service workeren krever `localhost` eller HTTPS.

## Tester

Regnestykkene (fremtidsverdi, avrunding, prosentandeler, fremdrift, ukesnitt) har egne tester uten avhengigheter:

```sh
TZ=Europe/Oslo node tests/math.test.mjs
```

Kjør dem før hver publisering som endrer tall eller priser. Prisene i `js/funfacts.js` har kilde og dato i kommentaren og må sjekkes når de endres.

## Publisere

GitHub Pages serverer `main`-grenen fra rotmappen. Før hver publisering:

1. Øk `CACHE_VERSION` i `sw.js`, ellers henter ikke iPhonen de nye filene.
2. Legg nye filer inn i `ASSETS` i `sw.js`.
3. Oppdater `CHANGELOG.md`.
4. Kjør testene.

## Legge appen på hjemskjermen

Åpne lenken i Safari, trykk Del-knappen, velg «Legg til på Hjem-skjerm» og trykk «Legg til».

## Snarveier

`?logg=<vane-id>` logger en vane direkte, for eksempel `https://eirikryssdalsnes.github.io/Fristet/?logg=…`. Lenken for hver vane finnes under Innstillinger → vanen.

Begrensning i iOS: en snarvei som åpner en URL, åpner den i Safari, ikke i hjemskjerm-appen. Safari og hjemskjerm-appen har hver sin lagring, så en sparing logget via snarvei havner i Safari-versjonen. Snarveiene er derfor mest nyttige hvis appen brukes i Safari, eller til de kommer en løsning med synkronisering.

## Datamodell

Alle data ligger i IndexedDB (`fristet`). Alle beløp er øre som heltall.

Hver post i `habits`, `entries` og `goals` har:

| Felt | Type | |
|---|---|---|
| `id` | UUID | `crypto.randomUUID()` |
| `createdAt`, `updatedAt` | ISO-tidsstempel | |
| `deletedAt` | `null` eller ISO-tidsstempel | myk sletting, ingenting slettes hardt |

Tabeller:

- `habits`: `name`, `icon`, `amount` (standardbeløp i øre), `order`, `archived`
- `entries`: `habitId` (eller `null` når det ikke er en vane), `amount` (øre, alltid positivt), `type` (`saved` = droppet, `spent` = kjøpt likevel), `at` (tidspunkt, ISO), `note` (valgfritt). Feltet `type` kom i schemaVersion 3. `icon` (nøkkel i `HABIT_ICONS`) brukes når `habitId` er `null`, og kom i schemaVersion 4.
- `goals`: `name`, `target` (målbeløp i øre), `icon` (nøkkel i `GOAL_ICONS`), `completedAt` (fullført, eller `null`). Opprettet er `createdAt`. Feltet `icon` kom i schemaVersion 2.
- `meta`: nøkkel/verdi med `schemaVersion` og `deviceId`

Et mål teller all sparing som er logget etter at målet ble opprettet. Kjøp (`spent`) holdes utenfor totalsum, mål og fun facts.

### Migreringer

`SCHEMA_VERSION` i `js/db.js` er både IndexedDB-versjonen og `schemaVersion` i `meta`. En ny versjon får et nytt steg i `MIGRATIONS`, som kjøres inne i upgrade-transaksjonen. Et steg skal aldri slette data: nye felter får standardverdier, gamle beholdes.

Modellen er laget for at lokale data senere kan lastes opp til en database (for eksempel Supabase) uten endringer: UUID-er, tidsstempler og myk sletting gjør det mulig å flette endringer fra flere enheter.

## Filstruktur

```
index.html, manifest.webmanifest, sw.js
css/tokens.css     farger, skrift og avstander (bare mørkt tema)
css/app.css
js/app.js          oppstart og ruting
js/db.js           IndexedDB
js/state.js        tilstand i minnet og handlinger
js/stats.js        summer per periode og uke
js/format.js       tall og datoer (nb-NO)
js/funfacts.js     fun facts og priser med kilder
js/views/          én fil per skjerm
js/components/     ikoner, ark, toast, grafer, beløpsskjerm
icons/             app-ikoner og oppstartsbilder
tests/             tester for regnestykkene (ikke en del av appen)
```
