# SportRadar – multisport naptár

Mobilra optimalizált, telepíthető (PWA) sportnaptár. Minden időpont magyar idő szerint (Europe/Budapest),
magyar TV-közvetítésekkel, ahol azok megerősítettek. Regisztráció nincs; a kedvencek és beállítások a böngészőben maradnak.

## Felépítés

| Rész | Hol | Mit csinál |
| --- | --- | --- |
| Felület | `src/` | React 19 + TypeScript (strict) + Vite, PWA (vite-plugin-pwa, offline gyorsítótár) |
| Worker | `worker/index.ts` | Cloudflare Worker: `/api/events`, `/api/status`, óránkénti Cron frissítés, statikus fájlok kiszolgálása |
| Adatbázis | `worker/schema.sql` | Cloudflare D1: `events`, `broadcasts`, `event_changes`, `source_runs` |
| Adapterek | `shared/adapters/` | Forrásonként egy modul, közös `Adapter` interfésszel (`run(ctx) → SportEvent[]`) |
| Adatfolyam | `shared/pipeline.ts`, `shared/reconcile.ts` | Futtatás forrásonként elszigetelve, duplikátumszűrés, változásnapló, törölt események kezelése |
| Törzsadat | `shared/catalog.ts` | Sportágak, sorozatok, színek. Új sorozat = új sor itt (és ha kell, új adapter) |

## Adatforrások (élőben ellenőrizve: 2026-12-12)

| Sportág | Forrás | Típus | Pontosság |
| --- | --- | --- | --- |
| Forma–1 | ESPN (naptár + szakaszidők), Jolpica (ha az évre már van menetrend) | nyilvános JSON | szakaszonként percre, távoli GP napra |
| MotoGP | motogp.com (`api.motogp.pulselive.com`), Cloudflare-ről 403 → 2027-es tábla (`shared/adapters/motogp.ts`) | kézi átvétel a hivatalos API-ból | napra (hétvége) |
| Tenisz | ESPN ATP/WTA scoreboard | nyilvános JSON | tornaszint, napra |
| Atlétika | World Athletics naptár (a lapba ágyazott JSON) | strukturált | napra |
| Úszás, vízilabda | World Aquatics versenylista | nyilvános JSON | napra |
| Alpesi sí, sífutás, síugrás, északi összetett | FIS naptár (HTML) + FIS hivatalos iCal-feed a közeli állomásokra | HTML + iCal | futamonként percre (10 napon belül), egyébként napra |
| Biatlon, műkorcsolya | port.hu TV-műsor élő adásai | JSON | percre, de csak a magyar TV-ben élőben közvetített futamok, 1–2 héttel előre |
| Magyar közvetítés | port.hu TV-műsor (M4 Sport, M4 Sport+, Sport1–2, Eurosport 1–2, Arena4, Match4, Spíler1–2) | JSON | megerősített adás; ha nincs, „Közvetítés még nem ismert” |

Nem működő források és ok: az IBU adatközpont (biathlonresults.com) eseménylistája jelszót kér (401), az ISU oldala
kliensoldali betöltésű. Ezeket nem kerüljük meg; a biatlon és a műkorcsolya ezért a TV-műsorból jön.

Egyik forrás sem fizetős és egyik sem kér API-kulcsot. A nem dokumentált végpontok előzetes értesítés nélkül
változhatnak: ilyenkor az adott forrás futása hibát rögzít, az utolsó jó adat marad, a felület jelzi.

## Szabályok, amelyeket a kód betart

- Nem találunk ki adatot: végidőt csak akkor tárolunk, ha a forrás adja; közvetítést csak a TV-műsor alapján jelzünk;
  streaminglinket nem teszünk ki ellenőrizetlenül.
- Duplikátum: `dedupeKey` (pl. `f1|race|2027-03-14`), forrásprioritással (`shared/pipeline.ts`).
- Időpontváltozás, státuszváltozás → `event_changes` napló (az értesítésekhez).
- Forrásból eltűnt jövőbeli esemény két egymás utáni sikeres futás után „törölt”; hibás futás semmit nem módosít.
- A közvetítés-párosítás szigorú: sportág + idő, téli sportnál és tenisznél helyszín/tornanév és nem is.

## Fejlesztés

```bash
npm install
npm run db:init:local      # helyi D1 séma
npm run seed:local         # valódi adatok letöltése a helyi D1-be (Node-ból)
npm run build              # típusellenőrzés + felület build
npm run worker             # Worker + statikus fájlok: http://localhost:8787
npm test                   # egységtesztek mentett mintaválaszokkal (fixtures/)
npm run smoke              # böngészős füstpróba a futó helyi példányon
npm run shots              # képernyőképek 320/390 px, világos/sötét
```

## Telepítés Cloudflare-re (ingyenes csomag)

1. `npx wrangler login`
2. `npx wrangler d1 create sportradar` → a kiírt `database_id` a `wrangler.jsonc`-be.
3. `npx wrangler d1 execute sportradar --remote --file worker/schema.sql`
4. `npx wrangler secret put ADMIN_TOKEN` (kézi frissítéshez: `POST /api/refresh`, `Authorization: Bearer …`)
5. `npm run deploy` – a Cron óránként (minden óra 7. percében) frissít.

Ismert kockázat: helyi `wrangler dev` alatt a FIS 403-at adott a Worker kérésére (Node-ból és curl-lel 200). Élesben
a telepítés után ellenőrizni kell. 2026-12-13: élesben a FIS és a MotoGP API is 403. A FIS azóta az api.fis-ski.com-ról jön, a MotoGP a hivatalos API-ból átvett 2027-es táblából (0 lekérés); a TV-adás a hétvégéhez kötődik.

## Értesítések (Web Push)

- Mire jön: csillagos esemény kezdése előtt (5/15/30/60 perc), változás a csillagos eseménynél (időpont, TV, elmarad), reggeli összefoglaló 8:00-kor, csendes éjszaka 23–7. Logika: `shared/notify.ts`, teszt: `tests/notify.test.ts`.
- Küldés: `shared/webpush.ts` (RFC 8291 + VAPID, külső csomag nélkül), külön cron `*/5 * * * *` (`worker/push.ts`), futásonként legfeljebb 40 értesítés.
- Beállítás élesítéskor egyszer:
  1. Táblák: `npx wrangler d1 execute sportradar --remote --file worker/schema.sql` (csak `IF NOT EXISTS`).
  2. VAPID-kulcs: `node -e "crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},true,['sign']).then(k=>crypto.subtle.exportKey('jwk',k.privateKey)).then(j=>console.log(JSON.stringify({kty:j.kty,crv:j.crv,d:j.d,x:j.x,y:j.y})))" | npx wrangler secret put VAPID_PRIVATE_JWK`. A kulcs cseréje után minden telefonon újra be kell kapcsolni.
- iPhone-on csak a kezdőképernyőre tett app kaphat értesítést (iOS 16.4+).
- Képernyőképek: `node scripts/push-shots.mjs /tmp/nt` (wrangler dev mellett).
