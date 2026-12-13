# SportRadar design rendszer (MASTER)

Forrás: a `ui-ux-pro-max` skill (v2.15.0, nextlevelbuilder, MIT) ajánlása erre a lekérdezésre:
`"sports schedule calendar mobile app live events" --design-system --density 6 --motion 3`,
kiegészítve a `product`, `style`, `color` és `typography` keresésekkel, majd a projekt szabályaihoz igazítva.
Ha ez a fájl és a skill eltér, ez a fájl érvényes. Oldalspecifikus eltérés a `pages/<oldal>.md` fájlba kerül.

## 1. Amit átvettünk a skilltől

| Terület | Skill ajánlása | Nálunk |
|---|---|---|
| Stílus | Vibrant & Block-based (élénk, tömbös, erős kontraszt) | Sportági szín = tömör színblokk (ikonblokk, kiemelt blokk, lap fejléce). A lista többi része semleges. |
| Minta | Hero-Centric (egy domináns blokk, egy fő művelet) | Az Áttekintő tetején egy „Most élő” vagy „Következő” blokk. Koppintásra megnyílik az esemény. |
| Betű | Barlow Condensed (cím) + Barlow (szöveg), „Sports/Fitness” pár | Átvéve, saját tárhelyről (`@fontsource`), latin-ext készlettel (ő, ű). Időpontok táblázatos számjeggyel. |
| Ikonok | SVG, egy család, emoji nincs (Phosphor) | Phosphor Regular, aktív navigációnál Fill. Sportág: flag-checkered, tennis-ball, person-simple-run, person-simple-swim, volleyball, person-simple-ski, crosshair, person-arms-spread. |
| Szín | „Team red + championship gold” | A piros CSAK az élő állapot. Az arany CSAK a kedvenc vagy kiemelt jel. |
| Mozgás | Subtle, 150–300 ms, reduced-motion | Csak transform és opacity, 200 ms. Nincs GSAP és nincs görgetésre animáló elem. |
| Logók | Hivatalos márkaelem, arányos, torzítás nélkül | TV: a port.hu hivatalos csatornalogói fehér lapon. Ország: ESPN-zászló. |

## 2. Amit NEM vettünk át, és miért

1. **Halvány rózsaszín háttér (#FEF2F2) és piros fő szín.** Ütközne az „egy szín = egy jelentés” szabállyal, mert a piros nálunk az élő állapot. A fő szín helyett grafit (ink) szín van.
2. **Landing oldal szekciók** (value prop, social proof, CTA). Ez app, nem értékesítési oldal.
3. **Google Fonts CDN.** Helyette saját tárhely: nincs külső kérés, és offline is működik (PWA).
4. **cursor-pointer, hover effektek.** Mobil az elsődleges, a hover csak `@media (hover: hover)` alatt van.
5. **Motorsport = piros.** A motorsport grafit lett (kockás zászló), hogy ne keveredjen az élő pirossal.

## 3. Tokenek

### Világos
- Háttér `--bg #F4F5F7`, felület `--surface #FFFFFF`, másodlagos felület `--surface-2 #EBEDF1`
- Szöveg `--text #0B1220`, halvány szöveg `--muted #4A5568` (fehéren 7,5:1), keret `--border #D9DDE4`
- Ink (fő gomb, aktív fül) `--ink #0B1220`, rajta `#FFFFFF`
- Élő `--live #DC2626` (fehéren 4,8:1, ezért szövegként csak fehér felületen), élő címke tömör piros, fehér szöveggel
- Kedvenc/kiemelt `--gold #A16207` (fehéren 4,9:1), kiemelt címke `#FEF3C7` háttéren `#78350F` szöveg

### Sötét
- `--bg #0A0D12`, `--surface #141922`, `--surface-2 #1C2230`, `--text #EEF1F5`, `--muted #A7B0BE`, `--border #2A3240`
- `--ink #EEF1F5`, rajta `#0A0D12`; `--live #F87171` (szövegként), `--gold #FACC15`

### Sportági színek (tömb, fehér szöveggel ≥ 4,5:1 mindkét témában)
| Sportág | Tömb | Sötét témában szöveg/ikon |
|---|---|---|
| Motorsport | #3F3F46 | #D4D4D8 |
| Tenisz | #3F6212 | #A3E635 |
| Atlétika | #C2410C | #FDBA74 |
| Úszás | #0369A1 | #7DD3FC |
| Vízilabda | #1D4ED8 | #93C5FD |
| Téli sportok | #0F766E | #5EEAD4 |
| Biatlon | #6D28D9 | #C4B5FD |
| Műkorcsolya | #BE185D | #F9A8D4 |

### Betű és tér
- Cím: Barlow Condensed 700. H1 30/32, szakaszcím 20/24, idő a listában 20/24, kiemelt idő 40/40.
- Szöveg: Barlow 16/24 (400), másodlagos 14/20 (500), címke 12/16 (600, nagybetűs, +0,04em).
- Térköz: 4/8-as rács. Csoporton belül 8, kártyán belül 12–16, szakaszok között 28.
- Sarok: kártya 16, ikonblokk 10, címke 999.
- Érintési cél ≥ 44×44 px. Ikonok: 20 px (sor), 24 px (navigáció).

## 4. Logók és képek szabálya
- **TV-csatorna:** csak a hivatalos port.hu logó, változtatás nélkül, fehér lapon (sötét témában is), mellette a csatorna neve a felolvasónak.
- **Ország:** ESPN-zászló (`a.espncdn.com/i/teamlogos/countries/500/{ioc}.png`), dísz, a helynév szövegben is ott van.
- **Csapat, verseny, sorozat:** a forrásaink nem adnak hivatalos logót. Kitalált logót nem rajzolunk; a sportág ikonblokkja jelöli.
- Kép nem töltött be → a helye megmarad (fix méret), a csatorna neve szövegként jelenik meg. Layout shift 0.

## 5. Ellenőrzőlista (skill pro-rules + saját szabályok)
- [ ] WCAG AA mindkét témában, látható fókusz, ikongombnak felolvasható neve
- [ ] 44 px érintési cél, lenyomásra visszajelzés 150 ms alatt
- [ ] 320 és 390 px, világos és sötét kép, túlcsordulás nincs
- [ ] Layout shift 0 (képeknek fix méret, töltés és hiba helye fenntartva)
- [ ] Emoji nincs ikonként, egy ikoncsalád
- [ ] prefers-reduced-motion érvényes
- [ ] Közvetítés hiányában: „Közvetítés még nem ismert”
