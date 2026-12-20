import { describe, expect, it } from 'vitest';
import { espnF1, gpNameHu, jolpicaF1 } from '../shared/adapters/f1';
import { MOTOGP_2027, motoGp, motoGpFromApi, motoGpName } from '../shared/adapters/motogp';
import { espnAtp, espnWta } from '../shared/adapters/tennis';
import { worldAquatics } from '../shared/adapters/worldAquatics';
import { worldAthletics, splitVenue } from '../shared/adapters/worldAthletics';
import { fisCalendar, disciplineHu } from '../shared/adapters/fis';
import { ibu } from '../shared/adapters/ibu';
import { isu, isuNameHu } from '../shared/adapters/isu';
import { fixture, fixtureCtx } from './helpers';

describe('Forma–1', () => {
  it('magyar nagydíjnév, szponzor nélkül; ismeretlen név változatlan', () => {
    expect(gpNameHu('Gulf Air Bahrain Grand Prix')).toBe('Bahreini Nagydíj');
    expect(gpNameHu('Etihad Airways Abu Dhabi Grand Prix')).toBe('Abu-dzabi Nagydíj');
    expect(gpNameHu('Heineken São Paulo Grand Prix')).toBe('São Pauló-i Nagydíj');
    expect(gpNameHu('Saudi Arabian Grand Prix')).toBe('Szaúd-arábiai Nagydíj');
    expect(gpNameHu('Mars Grand Prix')).toBe('Mars Grand Prix');
  });

  it('ESPN: a hiányzó következő évi naptár nem hiba, az aktuális évé igen', async () => {
    const ok = fixtureCtx('2027-02-20T10:00:00Z', [
      [/scoreboard\?dates=2027/, 'espn_f1_2027.json'],
      [/events\/600063500/, 'espn_f1_event_600063500.json'],
    ]);
    expect((await espnF1.run(ok)).length).toBeGreaterThan(20);
    const bad = fixtureCtx('2027-02-20T10:00:00Z', [[/scoreboard\?dates=2028/, 'espn_f1_2027.json']]);
    await expect(espnF1.run(bad)).rejects.toThrow(/503/);
  });

  it('ESPN: szakaszok és hétvégék a 2027-es naptárból', async () => {
    const ctx = fixtureCtx('2027-02-20T10:00:00Z', [
      [/scoreboard\?dates=202[78]/, 'espn_f1_2027.json'],
      [/events\/600063500/, 'espn_f1_event_600063500.json'],
    ]);
    const evs = await espnF1.run(ctx);
    const bahrain = evs.filter((e) => e.name.startsWith('Bahreini Nagydíj'));
    expect(bahrain.map((e) => e.name)).toEqual([
      'Bahreini Nagydíj – Sprint-időmérő',
      'Bahreini Nagydíj – Sprintfutam',
      'Bahreini Nagydíj – Időmérő',
      'Bahreini Nagydíj – Futam',
    ]);
    const race = bahrain.find((e) => e.name.endsWith('Futam') && !e.name.includes('Sprint'))!;
    expect(race.start).toBe('2027-03-14T15:00:00.000Z');
    expect(race.end).toBeNull(); // végidőt nem találunk ki
    expect(race.featured).toBe(true);
    expect(race.dedupeKey).toBe('f1|race|2027-03-14');
    // A körpálya lekérése nem sikerült (nincs mintaválasz): a helyszín üres, de az esemény megvan.
    expect(race.venue).toBeNull();
    const saudi = evs.find((e) => e.name === 'Szaúd-arábiai Nagydíj')!;
    expect(saudi.allDay).toBe(true);
    expect(evs.filter((e) => e.allDay && e.series === 'f1').length).toBe(23);
  });

  it('Jolpica: szakaszok Budapest-időben, az üres következő év nem hiba', async () => {
    const ctx = fixtureCtx('2026-11-20T10:00:00Z', [
      [/f1\/2026\.json/, 'jolpica_2026.json'],
      [/f1\/2027\.json/, 'jolpica_2027_empty.json'],
    ]);
    const evs = await jolpicaF1.run(ctx);
    const abuRace = evs.find((e) => e.id.endsWith(':race') && e.name.startsWith('Abu-dzabi'))!;
    expect(abuRace.start).toBe('2026-12-06T13:00:00.000Z');
    expect(abuRace.venue).toBe('Yas Marina Circuit');
    expect(abuRace.status).toBe('upcoming');
    expect(abuRace.dedupeKey).toBe('f1|race|2026-12-06');
  });
});

describe('MotoGP', () => {
  it('olvasható név', () => {
    expect(motoGpName({ name: 'GRAND PRIX OF THE NETHERLANDS ', kind: 'GP' })).toBe('Holland Nagydíj');
    expect(motoGpName({ name: 'GRAND PRIX OF NOWHERE', kind: 'GP' })).toBe('Grand Prix of Nowhere');
    expect(motoGpName({ name: 'SEPANG TEST', kind: 'TEST' })).toBe('Teszt: Sepang');
    expect(motoGpName({ name: 'SHAKEDOWN TEST', kind: 'TEST' })).toBe('Teszt: shakedown');
  });
  it('az API-válaszból 2026 és 2027 naptára, helyszínnel', () => {
    const now = new Date('2026-12-12T10:00:00Z');
    const evs = [2026, 2027].flatMap((y) => motoGpFromApi(JSON.parse(fixture(`motogp_events_${y}.json`)), now));
    const thai = evs.find((e) => e.name === 'Thaiföldi Nagydíj' && e.startDate.startsWith('2027'))!;
    expect(thai).toMatchObject({ allDay: true, startDate: '2027-03-05', endDate: '2027-03-07', venue: 'Chang International Circuit', status: 'upcoming' });
  });
  it('2027 táblából, lekérés nélkül: 22 nagydíj + 5 teszt, a lezajlott kimarad', async () => {
    const evs = await motoGp.run(fixtureCtx('2026-12-13T10:00:00Z', []));
    expect(evs).toHaveLength(27);
    expect(evs.filter((e) => e.name.endsWith('Nagydíj'))).toHaveLength(22);
    expect(evs.find((e) => e.name === 'Valenciai Nagydíj')).toMatchObject({ startDate: '2027-11-26', endDate: '2027-11-28', country: 'Spain', id: 'motogp:' + MOTOGP_2027.at(-1)!.id });
    expect(evs.find((e) => e.name === 'Teszt: Sepang')).toMatchObject({ startDate: '2027-01-31', venue: 'Petronas Sepang International Circuit' });
    const later = await motoGp.run(fixtureCtx('2027-06-01T10:00:00Z', []));
    expect(later.some((e) => e.name === 'Thaiföldi Nagydíj')).toBe(false);
  });
});

describe('Tenisz', () => {
  it('Grand Slam kiemelt, saját sorozatban, közös duplikátumkulccsal', async () => {
    const atp = await espnAtp.run(fixtureCtx('2026-12-20T10:00:00Z', [[/tennis\/atp/, 'espn_atp_2027_01.json']]));
    const wta = await espnWta.run(fixtureCtx('2026-12-20T10:00:00Z', [[/tennis\/wta/, 'espn_wta_range.json']]));
    const ao = atp.find((e) => e.name === 'Australian Open')!;
    const aoW = wta.find((e) => e.name === 'Australian Open')!;
    expect(ao).toMatchObject({ series: 'grand-slam', featured: true, startDate: '2027-01-10', endDate: '2027-01-31' });
    expect(ao.dedupeKey).toBe(aoW.dedupeKey);
    const brisbane = atp.find((e) => e.name.startsWith('Brisbane'))!;
    expect(brisbane.series).toBe('atp');
    expect(brisbane.startDate).toBe('2027-01-02');
  });
});

describe('World Aquatics', () => {
  it('úszás és vízilabda szétválasztva, a masters kimarad, a vb kiemelt', async () => {
    const evs = await worldAquatics.run(fixtureCtx('2026-12-12T10:00:00Z', [[/worldaquatics/, 'worldaquatics.json']]));
    expect(evs.some((e) => /masters/i.test(e.name))).toBe(false);
    const vb = evs.filter((e) => e.name.startsWith('World Aquatics Championships - Budapest 2027'));
    expect(vb.map((e) => e.sport).sort()).toEqual(['swimming', 'waterpolo']);
    expect(vb.every((e) => e.featured)).toBe(true);
    const sc = evs.find((e) => e.name === 'World Aquatics Swimming Championships (25m) 2026')!;
    expect(sc).toMatchObject({ startDate: '2026-12-01', endDate: '2026-12-05', venue: 'Beijing', status: 'finished' });
    // Műugrás és szinkronúszás saját sorozatban (Laachi, 2026-12-12: minden vizes sport kell).
    const dv = evs.filter((e) => /Diving/.test(e.name) && !/Championships - Budapest/.test(e.name));
    expect(dv.length).toBeGreaterThan(0);
    expect(dv.every((e) => e.series === 'wa-diving')).toBe(true);
  });
});

describe('FIS (api.fis-ski.com naptár-ZIP)', () => {
  it('versenyszám-nevek magyarul, csapatváltozattal', () => {
    expect(disciplineHu('Giant Slalom')).toBe('óriás-műlesiklás');
    expect(disciplineHu(' Super G ')).toBe('szuper-G');
    // 12-15 Laachi: magyarul síkrossz, nem „skicross”.
    expect(disciplineHu('Ski Cross')).toBe('síkrossz');
    expect(disciplineHu('Ski Cross Team')).toBe('síkrossz, csapat');
    expect(disciplineHu('Freeski Halfpipe')).toBe('félcső');
    expect(disciplineHu('Aerials Team')).toBe('akrobatika, csapat');
    expect(disciplineHu('Individual Gundersen')).toBe('Gundersen');
    expect(disciplineHu('Ismeretlen szám')).toBe('Ismeretlen szám');
  });

  it('egy lekérés, mind a hat szakág Világkupa- és vb-futamai, napra pontosan', async () => {
    const ctx = fixtureCtx('2026-12-13T10:00:00Z', [[/api\.fis-ski\.com\/data-feeds\/calendar/, 'fis_calendar.zip']]);
    const evs = await fisCalendar.run(ctx);
    expect(ctx.calls).toEqual(['https://api.fis-ski.com/data-feeds/calendar']);
    expect(new Set(evs.map((e) => e.series))).toEqual(new Set(['fis-al', 'fis-cc', 'fis-jp', 'fis-nk', 'fis-fs', 'fis-sb']));
    expect(evs.every((e) => e.allDay && e.source === 'fis' && e.sport === 'winter')).toBe(true);
    // A mintában szakáganként 5 nem vk-futam is van (FIS, edzés): ezek nem kerülnek be.
    expect(evs.some((e) => /El Colorado|Falls Creek/.test(e.venue ?? ''))).toBe(false);
    const vdi = evs.find((e) => e.id === 'fis:race:131707');
    expect(vdi).toMatchObject({ name: "Val d'Isere: férfi műlesiklás", startDate: '2026-12-13', endDate: '2026-12-13', country: 'FRA', status: 'live' });
    expect(vdi?.sourceUrl).toBe('https://www.fis-ski.com/DB/general/results.html?sectorcode=AL&raceid=131707');
    expect(evs.find((e) => e.id === 'fis:race:135921')).toMatchObject({ name: 'Val Gardena-Groeden Südtirol: férfi lesiklás', status: 'upcoming' });
    // Törölt futam: „Cancelled…” megjegyzés.
    expect(evs.filter((e) => e.status === 'cancelled').length).toBeGreaterThan(0);
    // Világbajnokság a névben jelölve.
    expect(evs.some((e) => /, vb: /.test(e.name))).toBe(true);
    // Nincs NUL bájt vagy kitöltő szóköz a mezőkben.
    expect(evs.every((e) => !/\0|^\s|\s$/.test(e.name) && !/\0/.test(e.venue ?? ''))).toBe(true);
  });

  it('hiányzó vagy hibás ZIP hibát ad (az utolsó jó adat marad)', async () => {
    await expect(fisCalendar.run(fixtureCtx('2026-12-13T10:00:00Z', []))).rejects.toThrow(/503/);
    await expect(fisCalendar.run(fixtureCtx('2026-12-13T10:00:00Z', [[/data-feeds/, 'porthu_init.json']]))).rejects.toThrow(/ZIP/);
  });
});

describe('World Athletics', () => {
  it('helyszín szétbontása', () => {
    expect(splitVenue('Valencia (ESP)')).toEqual({ venue: 'Valencia', country: 'ESP' });
    expect(splitVenue('TBC (EUR)')).toEqual({ venue: null, country: 'EUR' });
  });
  it('a naptár JSON-végpontjából valódi versenyek, kategóriánként; a hiba továbbmegy', async () => {
    // Ok (12-19): a World Athletics új oldala nem ágyaz be __NEXT_DATA__-t, a találatok az /en/api/competitions végpontról jönnek.
    const ctx = fixtureCtx('2026-12-20T10:00:00Z', [[/worldathletics\.org\/en\/api\/competitions\?.*rankingCategoryId=\d+/, 'worldathletics_GW.json']]);
    const evs = await worldAthletics.run(ctx);
    const valencia = evs.find((e) => e.id === 'worldathletics:7235578')!;
    expect(valencia).toMatchObject({ sport: 'athletics', series: 'athletics-road', name: 'Maratón Valencia Trinidad Alfonso Zurich', startDate: '2026-12-06', venue: 'Valencia', country: 'ESP' });
    expect(evs.find((e) => e.name === 'Golden Gala')).toMatchObject({ series: 'diamond-league', venue: 'Stadio Olimpico, Roma', country: 'ITA' });
    expect(new Set(evs.map((e) => e.id)).size).toBe(evs.length); // ugyanaz a mintaválasz négyszer: nincs duplikátum
    const bad = fixtureCtx('2026-12-20T10:00:00Z', []);
    await expect(worldAthletics.run(bad)).rejects.toThrow(/503/);
  });
});

describe('IBU biatlon', () => {
  it('az aktuális állomás futamai percre pontosan, magyar névvel; a többi állomás napra pontosan', async () => {
    const ctx = fixtureCtx('2026-12-12T12:00:00Z', [[/biathlonworld\.com\/calendar/, 'ibu_calendar.html']]);
    const evs = await ibu.run(ctx);
    const races = evs.filter((e) => !e.allDay);
    expect(races).toHaveLength(6);
    const pursuit = races.find((e) => e.id === 'ibu:BT2627SWRLCP03SWPU')!;
    expect(pursuit.name).toBe('Le Grand Bornand: női üldözőverseny');
    expect(pursuit.start).toBe('2026-12-12T11:15:00.000Z');
    expect(pursuit.end).toBeNull();
    expect(evs.some((e) => e.id === 'ibu:BT2627SWRLCP03')).toBe(false); // nincs külön napos esemény a futamok mellett
    const wch = evs.find((e) => e.series === 'ibu-ch')!;
    expect(wch.name).toBe('Biatlon-világbajnokság: Otepaa');
    expect(wch.featured).toBe(true);
    const pok = evs.find((e) => e.id === 'ibu:BT2627SWRLCP04')!;
    expect(pok.allDay).toBe(true);
    expect(pok.endDate).toBe('2027-01-03');
  });
  it('hiányzó beágyazott adat formátumhiba', async () => {
    const ctx = fixtureCtx('2026-12-12T12:00:00Z', [[/biathlonworld/, 'porthu_day.json']]);
    await expect(ibu.run(ctx)).rejects.toThrow(/__NEXT_DATA__/);
  });
});

describe('ISU korcsolya', () => {
  it('felnőtt műkorcsolya, rövidpálya, gyorskorcsolya; junior és szinkron nélkül; magyar név', async () => {
    const calls: string[] = [];
    const ctx = fixtureCtx('2026-12-12T12:00:00Z', [[/front-api\.isu\.org\/events\/list/, 'isu_events.json']]);
    const orig = ctx.fetchText;
    ctx.fetchText = async (url, init) => {
      calls.push(init?.method ?? 'GET');
      return orig(url, init);
    };
    const evs = await isu.run(ctx);
    expect(calls[0]).toBe('POST'); // utána a közeli versenyek menetrendje (GET getschedule), ha nincs, nem hiba
    expect(evs.some((e) => /junior/i.test(e.name))).toBe(false);
    expect(evs.some((e) => /szinkron|synchro/i.test(e.name))).toBe(false);
    const final = evs.find((e) => e.name === 'Grand Prix-döntő')!;
    expect(final).toMatchObject({ sport: 'figureskating', startDate: '2026-12-10', endDate: '2026-12-12', venue: 'Chongqing', country: 'CHN', featured: true });
    expect(evs.find((e) => e.name === 'Műkorcsolya: Európa-bajnokság')?.venue).toBe('Lausanne');
    expect(evs.find((e) => e.series === 'isu-st' && e.name.startsWith('Rövidpálya World Tour 1.'))?.venue).toBe('Vancouver');
    expect(evs.filter((e) => e.sport === 'speedskating').length).toBeGreaterThan(10);
  });
  it('isuNameHu: ismeretlen név változatlan', () => {
    expect(isuNameHu('ISU Something New 2027', 'Műkorcsolya', null).name).toBe('ISU Something New 2027');
  });
});

describe('Tenisz meccsek', () => {
  it('csak kiírt idejű meccs lesz esemény; a torna alá tartozik; a sávba a negyeddöntőtől minden egyes meccs és a magyar meccs kerül', async () => {
    const raw = JSON.parse(fixture('espn_wta_matches.json'));
    const lim = raw.events.find((e: { name: string }) => e.name === 'Open BLS de Limoges');
    const first = lim.groupings[0].competitions.find((c: { timeValid: boolean }) => c.timeValid);
    first.competitors[0].athlete.flag.alt = 'Hungary';
    const ctx = { now: new Date('2026-12-12T19:00:00Z'), fetchText: async () => JSON.stringify(raw) };
    const evs = await espnWta.run(ctx);
    const matches = evs.filter((e) => e.id.startsWith('espn-wta:504-2026:m:'));
    expect(matches).toHaveLength(4); // Limoges: 35 egyes meccsből 4-nek van kiírt ideje
    expect(matches.every((e) => !e.allDay && e.name.includes(' – '))).toBe(true);
    const hu = matches.find((e) => e.id.endsWith(`:m:${first.id}`))!;
    expect(hu).toMatchObject({ featured: true, start: '2026-12-13T09:30:00.000Z' });
    // 23:10 Laachi: a torna és a kör a név előtagja, a helyszín a valódi helyszín.
    expect(hu.name.startsWith('Open BLS de Limoges · selejtező: ')).toBe(true);
    expect(hu.venue).toBe('Limoges');
    expect(matches.filter((e) => e.featured)).toHaveLength(1);
    const angersFinal = evs.find((e) => e.name.startsWith('Open Angers Loire Trélazé · döntő: '))!;
    expect(angersFinal.featured).toBe(true);
    // 22:36 Laachi: egyes negyeddöntőtől minden meccs a sávba kerül, páros és korai kör nem (ha nincs magyar).
    for (const e of evs.filter((x) => x.id.includes(':m:') && !x.id.endsWith(`:m:${first.id}`))) {
      const r = e.name.slice(0, e.name.indexOf(': ')).split(' · ').pop() ?? '';
      expect(e.featured, e.name).toBe(['negyeddöntő', 'elődöntő', 'döntő'].includes(r));
    }
    expect(evs.some((x) => x.featured && /· (negyeddöntő|elődöntő): /.test(x.name))).toBe(true);
    expect(evs.find((e) => e.id === 'espn-wta:504-2026')!.allDay).toBe(true);
  });
});

import { isuItemHu } from '../shared/adapters/isu';
describe('ISU menetrend magyarul (23:04)', () => {
  it('gyorskorcsolya: táv, nem, sorszám; B divízió kimarad', () => {
    const m = new Map<string, number>();
    expect(isuItemHu('1st 500m Women', 'speedskating', m)).toBe('Női 500 m (1. futam)');
    expect(isuItemHu('Mass Start Men', 'speedskating', m)).toBe('Férfi tömegrajtos verseny');
    expect(isuItemHu('1500m Men Division B', 'speedskating', m)).toBeNull();
  });
  it('műkorcsolya: első alkalom rövid program / ritmustánc, második szabad / kűr; junior kimarad', () => {
    const m = new Map<string, number>();
    expect(isuItemHu('Men', 'figureskating', m)).toBe('Férfi rövid program');
    expect(isuItemHu('Ice Dance', 'figureskating', m)).toBe('Jégtánc ritmustánc');
    expect(isuItemHu('Junior Pairs', 'figureskating', m)).toBeNull();
    expect(isuItemHu('Men', 'figureskating', m)).toBe('Férfi szabad program');
    expect(isuItemHu('Ice Dance', 'figureskating', m)).toBe('Jégtánc kűr');
  });
});

import { phaseHu, waCompHu, waMatches } from '../shared/adapters/worldAquatics';
describe('23:28 vízilabda-menetrend (World Aquatics)', () => {
  const items = [
    { Name: 'Group A Match 1', Date: '2026-12-14', UtcDateTime: '2026-12-14T14:30:00', PhaseName: 'Group A', MatchNo: 1, SportCode: 'WP', ResultStatus: 'START_LIST', TeamHomeCode: 'AUS', TeamHomeName: 'Australia', TeamAwayCode: 'NED', TeamAwayName: 'Netherlands' },
    { Name: 'Group B Match 3', Date: '2026-12-14', UtcDateTime: '2026-12-14T16:15:00', PhaseName: 'Group B', MatchNo: 3, SportCode: 'WP', ResultStatus: 'START_LIST', TeamHomeCode: 'HUN', TeamHomeName: 'Hungary', TeamAwayCode: 'ESP', TeamAwayName: 'Spain' },
    { Name: 'Final', Date: '2026-12-19', UtcDateTime: '2026-12-19T17:15:00', PhaseName: 'Finals', MatchNo: 20, SportCode: 'WP', ResultStatus: 'START_LIST', TeamHomeCode: '?', TeamHomeName: '?', TeamAwayCode: '?', TeamAwayName: '?' },
  ];
  it('meccs a torna alatt, magyar névvel, UTC idővel; ismeretlen pár kimarad', () => {
    const ms = waMatches(5763, waCompHu("Women's Water Polo World Cup 2027, Division 1"), items, 'Coimbra', 'Portugal', new Date('2026-12-12T23:00:00Z'), 'x');
    expect(ms).toHaveLength(2);
    expect(ms[0]).toMatchObject({ id: 'worldaquatics:5763:wp:m:1', start: '2026-12-14T14:30:00.000Z', name: 'Női vízilabda-vk, 1. divízió · A csoport: Ausztrália – Hollandia', featured: false });
    expect(ms[1]!.featured).toBe(true); // magyar meccs az idősínre
    expect(ms[1]!.participants.map((p) => p.country)).toEqual(['HUN', 'ESP']);
  });
  it('szakasznevek magyarul', () => {
    expect(['Group C', 'Quarterfinals', 'Semifinals', 'Finals', 'Classification'].map(phaseHu)).toEqual(['C csoport', 'negyeddöntő', 'elődöntő', 'döntő', 'helyosztó']);
  });
});

import { pdcMatches, wstMatches } from '../shared/adapters/darts-snooker';
describe('23:30 darts és snooker meccsidők', () => {
  const now = new Date('2026-12-13T00:00:00Z');
  it('PDC: londoni idő → UTC, magyar játékos az idősínre, üres pár kimarad', () => {
    const ms = pdcMatches('10873', 'Darts-világbajnokság', { stages: [
      { stage: { name: 'Last 128' }, fixtures: [
        { fixtureID: '1', status: 'Fixture', startDate: '2026-12-15', startTime: '13:45:00.000000', participant1: { firstName: 'Daryl', lastName: 'Gurney', countryCode: 'GB-NIR' }, participant2: { firstName: 'Andras', lastName: 'Borbely', countryCode: 'HU' } },
        { fixtureID: '2', status: 'Fixture', startDate: '2026-12-15', startTime: '14:45:00.000000', participant1: { firstName: 'Alan', lastName: 'Soutar', countryCode: 'GB-SCT' }, participant2: { firstName: 'Alexander', lastName: 'Merkx', countryCode: 'NL' } },
      ] },
      { stage: { name: 'Final' }, fixtures: [{ fixtureID: '3', status: 'Fixture', startDate: '2027-01-03', startTime: '20:00:00', participant1: null, participant2: null }] },
    ] }, 'Alexandra Palace, London', 'England', now, 'x');
    expect(ms).toHaveLength(2);
    expect(ms[0]).toMatchObject({ id: 'pdc:10873:m:1', start: '2026-12-15T13:45:00.000Z', featured: true, name: 'Darts-világbajnokság · legjobb 128: Daryl Gurney – Andras Borbely' });
    expect(ms[1]!.featured).toBe(false);
  });
  it('WST: nyári időben a londoni 19:00 = 18:00 UTC; negyeddöntőtől az idősínre', () => {
    const ms = wstMatches('t', 'Snooker: Scottish Open', [
      { matchID: 'a', startDateTime: '2027-06-10 19:00:00', round: 'Quarter-Finals', status: 'Scheduled', homePlayer: { firstName: 'A', surname: 'B', countryCode: 'gb-eng' }, awayPlayer: { firstName: 'C', surname: 'D', countryCode: 'cn' } },
    ], 'Venue', 'Scotland', now, 'x');
    expect(ms[0]).toMatchObject({ start: '2027-06-10T18:00:00.000Z', featured: true });
  });
});

import { ijfBlocks } from '../shared/adapters/ijf';
describe('23:30 cselgáncs napi blokkok (sorsolás után)', () => {
  it('selejtezők kezdete és döntőblokk; súlycsoportok sorrendben', () => {
    const ts = (s: string) => String(Date.parse(s));
    const ev = ijfBlocks('1', 'World Judo Masters · Dushanbe', [
      { weight: '-57', round_name: 'Round of 32', date_start_ts: ts('2026-12-18T05:00:00Z') },
      { weight: '-48', round_name: 'Round of 32', date_start_ts: ts('2026-12-18T05:10:00Z'), country_short_white: 'HUN' },
      { weight: '-60', round_name: 'Final', date_start_ts: ts('2026-12-18T12:30:00Z') },
      { weight: '-48', round_name: 'Bronze', date_start_ts: ts('2026-12-18T12:00:00Z') },
    ], 'Dushanbe', 'Tajikistan', new Date('2026-12-13T00:00:00Z'), 'x');
    expect(ev.map((e) => [e.start, e.featured])).toEqual([['2026-12-18T05:00:00.000Z', true], ['2026-12-18T12:00:00.000Z', true]]);
    expect(ev[0]!.name).toBe('Selejtezők: női -48 kg, női -57 kg, férfi -60 kg');
  });
});
