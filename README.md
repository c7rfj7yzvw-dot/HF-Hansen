# Maestro

Loggbok for kystfiske med **MAESTRO** (F-41-H, kallesignal LN6894) ut fra Hammerfest. Den er laget for en liten båt på feltet ved Revsneset: store trykkflater, høy kontrast, nattmodus for mørketid, og den virker videre når nettet faller ut.

Alt Hans-Fredrik skriver inn blir liggende i nettleseren. Det er ingen konto og ingen synkronisering mellom telefon og PC.

## Hva den gjør

- **I dag.** Et enkelt råd for en liten båt: gå ut, vurder, eller bli i havn. Rådet bygger på vind, vindkast, bølgehøyde og om lufttrykket faller. Neste brukbare værvindu de kommende 48 timene vises under.
- **Vær og sjø** på feltet 70,696° N, 24,366° Ø. Vind i m/s og knop, kast, bølger, sjøtemperatur, strøm og nedbør, time for time. Data kommer fra Meteorologisk institutt (locationforecast og oceanforecast).
- **Tidevann i Hammerfest** fra Kartverket, med kurve, høyvann og lavvann over sjøkartnull.
- **Lys.** Sol og måne fra Meteorologisk institutt. I mørketiden, når sola ikke står opp, står det hvor langt under horisonten den er ved middag.
- **Kart og redskap.** Sjøkart fra Kartverket. Nattkartet er det samme kartet, dempet. Garn, line, teine og juksa kan settes med trykk i kartet, med dato og notat. Ståtid varsles når bruket bør røktes. Et eksempelgarn ligger ved Revsneset fyr.
- **Fangstdagbok.** Dato, sted, art, kilo og pris. Verdien regnes ut og låses på fangsten. Uke, måned og sesong summeres. Prisene kan endres. Loggen kan eksporteres til CSV for regneark.
- **Før du går fra kai.** En kort sjekkliste, og båtens kjennetegn i toppen: F-41-H · LN6894. Nødnummeret er VHF 16 og telefon 120.

Første gang du åpner den, ligger det eksempeldata inne så loggen ikke er tom. De er merket og kan fjernes med ett trykk.

## Skjermbilder

I dag, telefon. Varslet er hentet live: sterk kuling og full storm i kastene, så rådet er å bli i havn.

![I dag på telefon](docs/skjermbilder/01-idag-telefon.png)

Samme bro på en vanlig skjerm, med tidevann og instrumenter ved siden av.

![I dag på desktop](docs/skjermbilder/09-idag-desktop.png)

Tidevannskurve for Hammerfest.

![Tidevann](docs/skjermbilder/03-tidevann-telefon.png)

Redskap på sjøkartet, dempet for natt.

![Kart på telefon](docs/skjermbilder/05-kart-telefon.png)

Fangstdagbok med uke, måned og vintersesong.

![Fangst](docs/skjermbilder/06-fangst-telefon.png)

Dagmodus, for lyst vær og kontoret.

![Innstillinger i dagmodus](docs/skjermbilder/08-dag-telefon.png)

## Kjøre lokalt

Krever Node.js 22.

```bash
npm install
npm run dev
```

Åpne [http://127.0.0.1:3847](http://127.0.0.1:3847).

```bash
npm test
npm run build
npm start
```

`npm start` kjører den bygde appen på samme port.

## Legge ut

Appen er statisk. Vær og tidevann hentes i nettleseren fra Meteorologisk institutt og Kartverket. Begge svarer med `Access-Control-Allow-Origin: *`. Nettleseren setter selv User-Agent, og siden identifiserer seg med `Origin`, slik MET tillater når User-Agent ikke kan settes fra JavaScript. Samme varsel lagres lokalt i minst 30 minutter.

GitHub Pages for depotet `HF-Hansen` blir `https://c7rfj7yzvw-dot.github.io/HF-Hansen/`. Arbeidsflyten i `.github/workflows/pages.yml` bygger med `NEXT_PUBLIC_BASE_PATH=/HF-Hansen` og publiserer mappen `out`. Tjenestearbeideren registreres med sti og scope `/HF-Hansen/`, og manifestet bruker samme `start_url` og `scope`, så den virker på prosjektsiden.

Lokalt, uten den prefiksen:

```bash
npm run build
npm start
```

Med Docker, også uten prefiks:

```bash
docker build -t maestro .
docker run --rm -p 3847:3847 maestro
```

På iPhone: åpne HTTPS-adressen i Safari, del-knappen, «Legg til på Hjem-skjerm».

## Data og vilkår

- Vær, sjø, sol og måne: [Meteorologisk institutt](https://api.met.no/). Forespørslene går via serveren, med egen User-Agent, og samme punkt hentes ikke oftere enn hvert 30. minutt.
- Tidevann: [Kartverket](https://www.kartverket.no/), CC BY 4.0. Høyder er over sjøkartnull.
- Sjøkart: Kartverket. Kartruten er `{z}/{y}/{x}` slik WMTS-tjenesten krever.

Koordinatene kortes ned til fire desimaler, slik MET ber om. Posisjoner du selv legger inn, sendes ikke videre.

## Begrensninger

- Rådet er et hjelpemiddel for en liten båt, ikke et løfte om sjøen. Tersklene står under «Slik vurderer vi» på værsiden: gå ut under 8 m/s, kast under 12 m/s og bølger under 1,5 m. Over 12 m/s, kast 16 m/s eller bølger 2,5 m er det bli i havn. Fallende lufttrykk trekker et grønt råd ned til vurder.
- Været gjelder feltet ved Revsneset, ikke hvert enkelt redskap. Sjømodellen kan snappe til nærmeste havpunkt. Det står i teksten når det skjer.
- Tidevannet er fra måleren i Hammerfest, ikke nøyaktig på bruket.
- Fangst, redskap, priser og siste værvarsel ligger bare i denne nettleseren. Uten nett vises sist hentede varsel, med tidspunkt. Sjøkartfliser som ikke er sett før, tegnes ikke uten nett.
- Torsk 55 kr/kg og sei 30 kr/kg er prisene som ble oppgitt. De andre artene er anslag og bør rettes under Innstillinger.
- Nattkartet er det offisielle sjøkartet med dempet lysstyrke, så fargene på dybder og symboler er de samme. Det er ikke et eget nattsjøkart.
