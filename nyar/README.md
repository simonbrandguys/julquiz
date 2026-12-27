# Nyårslöftet 2027

Ett sällskapsspel för nyårsafton. En dator (kopplad till tv:n) är värd, alla andra spelar på sina mobiler.

**Starta:** öppna sidan på datorn, tryck "Starta som värd" och låt alla skanna QR-koden.

## Så går det till

1. **Lobby** – alla skannar, väljer namn och skjuter fyrverkerier på tv:n.
2. **Skriv** – "Under 2027 vill jag…". Ingen tidsgräns. Klara får skjuta fyrverkerier och kan ändra sig.
3. **Rita** – alla får någon annans mål (aldrig sitt eget, anonymt) och ritar det på 1,5 minut.
4. **Gissa** – teckningarna visas en i taget, alla gissar vems mål det är.
5. **Resultat** – de tre som gissade flest rätt, sedan avslöjas varje teckning.
6. **Håll koll** – alla får en slumpad person att hålla koll på under året.

Minst 3 spelare. Den som kommer in efter start blir åskådare och kan skjuta fyrverkerier.

## Teknik

Helt statisk sida, ingen server. Värdens webbläsare sköter spelet; mobilerna pratar med den via öppna
MQTT-mäklare. Allt som skickas är krypterat (AES-GCM) med en nyckel som bara finns i QR-länken.
Värdens spel sparas i webbläsaren, så sidan kan laddas om utan att spelet försvinner.

- `spel.js` regler (ren logik) · `vard.js` tv-skärmen · `mobil.js` mobilen · `fyrverkeri.js` · `rita.js` · `nat.js`
- Test: `node --test test/*.test.js`
- Prova utan nät: `?host=1&lokal=1`, öppna länken i fler flikar med `&test=a`, `&test=b`… eller `&bots=5` före `#`.

Typsnittet Caveat: SIL Open Font License (se `lib/caveat-LICENSE.txt`).
