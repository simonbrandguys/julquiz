# Snow time

Herre på täppan på en isskiva. Värddatorn visar spelet på tv:n och alla spelar med mobilen som kontroll, på samma sätt som julquizet.

![Snow time](skarm.png)

## Regler

- Alla står på en rund isplattform. Det är halt.
- Knuffa ner de andra, eller kasta snöboll så att de glider över kanten. Den som ramlar av är ute ur rundan.
- Sist kvar på isen får en poäng. Sedan börjar en ny runda av sig själv.
- Efter 18 sekunder börjar isen krympa, så att rundan alltid tar slut.
- Håll inne "Rulla snöklot" och gå för att rulla ett klot. Det växer så länge du rullar och kan bli enormt. Klot är hinder: ingen kommer igenom och snöbollar fastnar i dem. Ett klot som rullas föser undan den som står i vägen.
- Blir du knuffad eller träffad medan du rullar tappar du klotet. Det står kvar tills någon går fram och rullar vidare.
- Varje spelare väljer djur och en av sexton hattar på mobilen, och kan byta gubbe när som helst.
- Vem som helst kan gå med när som helst. Går man med mitt i en runda är man med från nästa.
- Är man ensam är det övningsläge utan poäng.

## Starta

Sidan måste ligga på en webbadress som mobilerna når. Den består bara av vanliga filer och behöver ingen server.

- Värd: öppna sidan på datorn som visas på tv:n och välj "Starta som värd". Låt fliken ligga framme, spelet står still om den göms.
- Spelare: skanna QR-koden på tv:n, eller gå in på adressen och skriv spelkoden.

## Testa utan mobiler

Starta en enkel filserver i mappen, till exempel `python3 -m http.server 8000`, och öppna:

- `http://localhost:8000/?host=1&lokal` värdskärmen
- `http://localhost:8000/?spela=KOD&lokal` en kontroll (i ett annat fönster i samma webbläsare)
- `http://localhost:8000/?spela=KOD&lokal&bots=5` fem låtsasspelare

Med `lokal` pratar fönstren direkt med varandra utan nätverk. Utan `lokal` går allt via internet, och då fungerar även bottarna mot ett riktigt spel.

Reglerna har egna tester: `node --test test/*.test.js`

## Filer

- `sim.js` regler och fysik, utan grafik och nätverk
- `varden.js` värdskärmen: kör spelet, ritar det och pratar med mobilerna
- `mobil.js` mobilens kontroll
- `nat.js` uppkopplingen (samma lösning som julquizet: publika MQTT-servrar)
- `botar.js` låtsasspelare
- `valj.js` valet av djur och hatt på mobilen
- `djur.js` karaktärerna och hattarna
- `lib/` bibliotek som följer med, så att sidan inte hämtar något utifrån
