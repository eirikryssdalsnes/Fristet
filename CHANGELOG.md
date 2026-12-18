# Endringslogg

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
