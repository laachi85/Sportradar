import { titleParts } from '../src/lib/title';
import { describe, expect, it } from 'vitest';
import type { SportEvent } from '../shared/types';
import { pickToday } from '../src/lib/today';
import { makeVisible, toggleItem, toggleLeague, setAllLeagues, setGroup, setEverything, isFull, toggleTv, tvSeriesOf, BY_ID, followedSports, followedSeries, ITEMS, CATALOG as FOLLOW_CATALOG, migrate, TV_TO_OWN } from '../src/lib/follow';
import { flagCode } from '../src/lib/flags';

const ev = (p: Partial<SportEvent>): SportEvent => ({
  id: p.id ?? 'x', sport: 'figureskating', series: 'isu-fs', name: 'Gála', start: '2026-12-13T18:50:00Z', end: null, allDay: false,
  startDate: '2026-12-13', endDate: '2026-12-13', venue: null, country: null, participants: [], status: 'upcoming', featured: false,
  source: 'isu', sourceUrl: null, fetchedAt: '2026-12-12T00:00:00Z', dedupeKey: 'k', ...p,
});

describe('Ma oldal', () => {
  const now = Date.parse('2026-12-12T18:12:00Z');
  it('a holnapi esemény nem kerül a nagy kártyákra, csak a következő napok közé', () => {
    const gala = ev({ id: 'gala' });
    const r = pickToday([gala], now, '2026-12-12');
    expect(r.heroes).toEqual([]);
    expect(r.days).toEqual([{ d: '2026-12-13', list: [gala] }]);
  });
  it('élő és ma kezdődő esemény a nagy kártyákon', () => {
    const live = ev({ id: 'l', start: '2026-12-12T17:30:00Z', startDate: '2026-12-12', endDate: '2026-12-12' });
    const later = ev({ id: 'm', start: '2026-12-12T20:00:00Z', startDate: '2026-12-12', endDate: '2026-12-12' });
    expect(pickToday([live, later, ev({ id: 'h' })], now, '2026-12-12').heroes.map((e) => e.id)).toEqual(['l', 'm']);
  });
  // 12-15 Laachi: „Miért hiányoznak események a Ma még listából, ha a Naptárban benne vannak?”
  it('a Ma még lista minden hátralévő mai eseményt tartalmaz, akkor is, ha 5-nél több élő van', () => {
    const lives = [0, 1, 2, 3, 4, 5, 6].map((i) => ev({ id: `l${i}`, start: `2026-12-12T17:${10 + i}:00Z`, startDate: '2026-12-12', endDate: '2026-12-12' }));
    const later = ev({ id: 'm', start: '2026-12-12T20:00:00Z', startDate: '2026-12-12', endDate: '2026-12-12' });
    const done = ev({ id: 'd', start: '2026-12-12T08:00:00Z', startDate: '2026-12-12', endDate: '2026-12-12' });
    const r = pickToday([done, ...lives, later], now, '2026-12-12');
    expect(r.heroes).toHaveLength(5);
    expect(r.rest.map((e) => e.id)).toEqual([...lives.map((e) => e.id), 'm']);
    expect(r.finished.map((e) => e.id)).toEqual(['d']);
  });
  it('az elmaradt egész napos verseny is a zajló versenyek közt van (Elmarad jellel)', () => {
    const skx = ev({ id: 'fis:race:1', allDay: true, status: 'cancelled', startDate: '2026-12-12', endDate: '2026-12-12' });
    expect(pickToday([skx], now, '2026-12-12').multi.map((e) => e.id)).toEqual(['fis:race:1']);
  });
  it('az éjfél előtt kezdődött, még élő esemény is a Ma még listában van', () => {
    const night = ev({ id: 'n', start: '2026-12-11T22:30:00Z', end: '2026-12-12T19:00:00Z', startDate: '2026-12-11', endDate: '2026-12-12' });
    expect(pickToday([night], now, '2026-12-12').rest.map((e) => e.id)).toEqual(['n']);
  });
});

describe('követés', () => {
  it('csak a követett sportág látszik; autó- és motorverseny külön', () => {
    let f = toggleItem({ items: null, leagues: {} }, 'autosport');
    const vis = makeVisible(f);
    expect(vis(ev({ sport: 'motorsport', series: 'f1' }))).toBe(true);
    expect(vis(ev({ sport: 'motorsport', series: 'f3' }))).toBe(true);
    expect(vis(ev({ sport: 'motorsport', series: 'motogp' }))).toBe(false);
    expect(vis(ev({}))).toBe(false);
    f = toggleItem(f, 'autosport');
    expect(f.items).toEqual([]);
  });
  it('versenyszűrés: a TV-műsorból jövő sorozat megmarad', () => {
    let f = toggleItem({ items: null, leagues: {} }, 'soccer');
    for (const l of ['NB II', 'Női NB I', 'Férfi futsal NB I', 'Női futsal NB I', 'Bajnokok Ligája', 'Európa-liga', 'Konferencialiga', 'Nemzetek Ligája', 'Világbajnokság', 'Olimpia', 'Premier League', 'La Liga', 'Bundesliga', 'Serie A', 'Ligue 1', 'Női Bajnokok Ligája', 'Futsal Bajnokok Ligája', 'Európa-bajnokság', 'U21-es Európa-bajnokság', 'Női Európa-bajnokság', ...TV_TO_OWN.filter((m) => m.item === 'soccer').flatMap((m) => m.labels)]) f = toggleLeague(f, 'soccer', l);
    expect(f.leagues.soccer).toEqual(['NB I']);
    const vis = makeVisible(f);
    expect(vis(ev({ sport: 'soccer', series: 'hun-nb1' }))).toBe(true);
    expect(vis(ev({ sport: 'soccer', series: 'epl' }))).toBe(false);
    expect(vis(ev({ sport: 'soccer', series: 'soccer-tv' }))).toBe(true);
    expect(followedSeries(f).sort()).toEqual(['hun-nb1', 'soccer-tv']);
  });
  it('összes ki/be: versenyszinten Mind ki → semmi, utána csak vb és Eb; csoportszinten be/ki', () => {
    let f = setAllLeagues(toggleItem({ items: null, leagues: {} }, 'soccer'), 'soccer', false);
    expect(f.leagues.soccer).toEqual([]);
    expect(makeVisible(f)(ev({ sport: 'soccer', series: 'wc' }))).toBe(false);
    expect(makeVisible(f)(ev({ sport: 'soccer', series: 'soccer-tv' }))).toBe(false);
    expect(followedSports(f)).toEqual([]);
    f = toggleLeague(toggleLeague(f, 'soccer', 'Világbajnokság'), 'soccer', 'Európa-bajnokság');
    expect(f.leagues.soccer).toEqual(['Világbajnokság', 'Európa-bajnokság']);
    const vis = makeVisible(f);
    expect(vis(ev({ sport: 'soccer', series: 'wc' }))).toBe(true);
    expect(vis(ev({ sport: 'soccer', series: 'euro' }))).toBe(true);
    expect(vis(ev({ sport: 'soccer', series: 'epl' }))).toBe(false);
    expect(setAllLeagues(f, 'soccer', true).leagues.soccer).toBeUndefined();
    const ids = FOLLOW_CATALOG.find((g) => g.g === 'Csapatsportok')!.items.map((i) => i.id);
    const g = setGroup({ items: ['tennis'], leagues: {} }, ids, true);
    expect(g.items).toContain('tennis');
    expect(ids.every((id) => g.items!.includes(id))).toBe(true);
    expect(setGroup(g, ids, false).items).toEqual(['tennis']);
  });
  it('Egyéb TV-közvetítések: alapból be (régi követés változatlan), külön kikapcsolható, Mind be visszakapcsolja', () => {
    const f0 = toggleItem({ items: null, leagues: {} }, 'soccer');
    expect(makeVisible(f0)(ev({ sport: 'soccer', series: 'soccer-tv' }))).toBe(true);
    const f1 = toggleTv(f0, 'soccer');
    expect(f1.tvOff).toEqual(['soccer']);
    const vis = makeVisible(f1);
    expect(vis(ev({ sport: 'soccer', series: 'soccer-tv' }))).toBe(false);
    expect(vis(ev({ sport: 'soccer', series: 'epl' }))).toBe(true);
    expect(followedSeries(f1)).not.toContain('soccer-tv');
    expect(setAllLeagues(f1, 'soccer', true).tvOff).toBeUndefined();
    // csak a TV marad: Mind ki után a TV sor visszakapcsolva
    const f2 = toggleTv(setAllLeagues(f0, 'soccer', false), 'soccer');
    expect(makeVisible(f2)(ev({ sport: 'soccer', series: 'soccer-tv' }))).toBe(true);
    expect(makeVisible(f2)(ev({ sport: 'soccer', series: 'wc' }))).toBe(false);
    // ahol nincs versenylista, nincs TV sor
    expect(tvSeriesOf(BY_ID.get('horseracing')!)).toEqual([]);
    expect(tvSeriesOf(BY_ID.get('padel')!)).toEqual(['padel-tv']);  // 12-28: MAPASZ és Premier Padel sorok, a TV-adás külön sorban
    expect(tvSeriesOf(BY_ID.get('soccer')!)).toEqual(['soccer-tv']);
    expect(tvSeriesOf(BY_ID.get('autosport')!)).toEqual(['motorsport-tv']);
  });
});

describe('Követés fő kapcsoló', () => {
  it('Mind be: minden sportág, minden verseny, minden TV-sor; Mind ki: semmi; csoport Mind be is teljes', () => {
    let f = toggleTv(setAllLeagues(toggleItem({ items: null, leagues: {} }, 'soccer'), 'soccer', false), 'soccer');
    f = toggleLeague(f, 'soccer', 'Világbajnokság');
    const all = setEverything({ ...f, tvOff: ['soccer', 'handball'] }, true);
    expect(all.items).toEqual(ITEMS.map((i) => i.id));
    expect(all.leagues).toEqual({});
    expect(all.tvOff).toBeUndefined();
    expect(ITEMS.every((i) => isFull(all, i.id))).toBe(true);
    const vis = makeVisible(all);
    expect(vis(ev({ sport: 'soccer', series: 'epl' }))).toBe(true);
    expect(vis(ev({ sport: 'soccer', series: 'soccer-tv' }))).toBe(true);
    const none = setEverything(all, false);
    expect(none.items).toEqual([]);
    expect(makeVisible(none)(ev({ sport: 'soccer', series: 'epl' }))).toBe(false);
    expect(ITEMS.some((i) => isFull(none, i.id))).toBe(false);
    // csoport: szűkített foci + Mind be → teljes
    const ids = FOLLOW_CATALOG.find((g) => g.g === 'Csapatsportok')!.items.map((i) => i.id);
    const g = setGroup({ items: ['soccer'], leagues: { soccer: ['Világbajnokság'] }, tvOff: ['soccer'] }, ids, true);
    expect(ids.every((id) => isFull(g, id))).toBe(true);
  });
});

describe('zászló', () => {
  it('NOB-kód, angol név és különleges eset', () => {
    expect(flagCode('GER')).toBe('de');
    expect(flagCode('SUI')).toBe('ch');
    expect(flagCode('Spain')).toBe('es');
    expect(flagCode('England')).toBe('gb-eng');
    expect(flagCode('Türkiye')).toBe('tr');
    expect(flagCode("People's Republic of China")).toBe('cn');
    expect(flagCode('FIS')).toBeNull();
  });
});

import { streamsFor } from '../src/lib/ui';
describe('stream', () => {
  it('BL, EL, KL: RTL+ Prémium jogdíj alapján; M4: m4sport.hu; ismétlés nélkül', () => {
    expect(streamsFor('ucl', []).map((s) => s.name)).toEqual(['RTL+ Prémium']);
    expect(streamsFor('uecl', []).map((s) => s.name)).toEqual(['RTL+ Prémium']);
    expect(streamsFor('hun-nb1', ['M4 Sport', 'M4 Sport+']).map((s) => s.name)).toEqual(['m4sport.hu']);
    expect(streamsFor('epl', [])).toEqual([]);
    // 12-15 Laachi: az Eurosport 1/2 az HBO Maxon is megy (Sport kiegészítővel); két Eurosport-adás mellett is egy sor.
    expect(streamsFor('wst', ['Eurosport 1', 'Eurosport 2']).map((s) => [s.name, s.note, s.logo?.dark])).toEqual([['HBO Max', 'Sport kiegészítővel', '/logos/stream/hbomax-dark.svg']]);
    expect(streamsFor('epl', ['Spíler1 TV', 'Spíler2 TV']).map((s) => s.name)).toEqual(['TV2 Play Prémium']);
    // a Spíler X adása maga az online lehetőség (STREAM_ONLY), külön streamsor nem kell
    expect(streamsFor('epl', ['Spíler X3'])).toEqual([]);
  });
});

import { mergeCompetitions } from '../src/lib/merge';
describe('verseny + TV-közvetítés összevonása', () => {
  const xc = ev({ id: 'wa', sport: 'athletics', series: 'athletics-other', name: '32nd SPAR European Cross Country Championships', allDay: true,
    start: '2026-12-12T23:00:00Z', venue: 'Park of Friendship, Beograd', country: 'SRB', source: 'worldathletics' });
  const tv = ev({ id: 'tv', sport: 'athletics', series: 'athletics-tv', name: 'Atlétikai Mezei futó Európa-bajnokság', start: '2026-12-13T09:50:00Z',
    source: 'porthu', sourceUrl: 'https://port.hu/adatlap/film/tv/atletikai-mezei-futo-europa-bajnoksag-spar-european-cross-country-championships/event-tv-1-290/movie-265993' });
  it('a mezei futó Eb kapszulája eltűnik azon a napon, a TV-kártya megkapja a helyszínt', () => {
    const r = mergeCompetitions([xc, tv]);
    expect(r.coveredDays.get('wa')).toEqual(new Set(['2026-12-13']));
    expect(r.events.find((e) => e.id === 'tv')).toMatchObject({ venue: 'Park of Friendship, Beograd', country: 'SRB' });
    const now = Date.parse('2026-12-13T08:00:00Z');
    expect(pickToday(r.events, now, '2026-12-13', r.coveredDays).multi).toEqual([]);
  });
  it('másik verseny ugyanazon a napon nem vonódik össze', () => {
    const other = { ...xc, id: 'o', name: 'Cross Internacional de Itálica' };
    expect(mergeCompetitions([other, tv]).coveredDays.size).toBe(0);
  });
});

describe('23:17 angol versenynév, magyar műsorcím', () => {
  it('a ciklokrossz-vk Glasgow kártyája a műsorhoz kapcsolódik a város alapján', () => {
    const cx = ev({ id: 'cx', sport: 'cycling', series: 'uci-cx', name: 'Cyclo-cross World Cup #3, Glasgow Scotland', allDay: true, startDate: '2026-12-13', endDate: '2026-12-13', venue: 'Glasgow Scotland', country: 'GBR', source: 'uci' });
    const tv = ev({ id: 'tv', sport: 'cycling', series: 'cycling-tv', name: 'Ciklokrossz: Világkupa Glasgow férfiak', start: '2026-12-13T14:20:00Z', startDate: '2026-12-13', endDate: '2026-12-13', source: 'porthu' });
    const rugby = ev({ id: 'rg', sport: 'rugby', series: 'rugby-tv', name: 'Glasgow Warriors – Pau', start: '2026-12-13T20:00:00Z', startDate: '2026-12-13', endDate: '2026-12-13', source: 'porthu' });
    const r = mergeCompetitions([cx, tv, rugby]);
    expect(r.coveredDays.get('cx')).toEqual(new Set(['2026-12-13']));
    expect(r.events.find((e) => e.id === 'rg')!.venue ?? null).toBeNull();
    const t = titleParts(r.events.find((e) => e.id === 'tv')!);
    expect(t.title).toBe('Világkupa férfiak');
    const t2 = titleParts({ ...r.events.find((e) => e.id === 'tv')!, name: 'Terepkerékpár világkupa-sorozat – Női verseny - Glasgow' });
    expect(t2.sub).toBe('Női verseny');
  });
});

describe('kapszula csak időpont nélkül', () => {
  it('FIS-állomás eltűnik azon a napon, amikor futamideje van; a műkorcsolya-döntő a TV-ből', () => {
    const ramsau = ev({ id: 'r', sport: 'winter', series: 'fis-nk', name: 'Ramsau', venue: 'Ramsau', allDay: true, startDate: '2026-12-17', endDate: '2026-12-20', source: 'fis' });
    const race = ev({ id: 'rr', sport: 'winter', series: 'fis-nk', name: 'Ramsau: férfi normálsánc', venue: 'Ramsau', start: '2026-12-18T10:00:00Z', startDate: '2026-12-18', endDate: '2026-12-18', source: 'fis' });
    const gp = ev({ id: 'gp', name: 'Grand Prix-döntő', allDay: true, startDate: '2026-12-10', endDate: '2026-12-12' });
    const tv = ev({ id: 't', name: 'Műkorcsolya és Jégtánc Grand Prix – Döntő: Páros szabadprogram', start: '2026-12-12T12:00:00Z', startDate: '2026-12-12', endDate: '2026-12-12', source: 'porthu',
      sourceUrl: 'https://port.hu/adatlap/sorozat/tv/isu-grand-prix-of-figure-skating-chongqing/donto-paros-szabadprogram/event-tv-2317300291-290/episode-4401035' });
    const r = mergeCompetitions([ramsau, race, gp, tv]);
    expect(r.coveredDays.get('r')).toEqual(new Set(['2026-12-18']));
    expect(r.coveredDays.get('gp')).toEqual(new Set(['2026-12-12']));
  });
  it('a tenisztorna kapszulája marad TV-közvetítés mellett is', () => {
    const t = ev({ id: 'lim', sport: 'tennis', series: 'wta', name: 'Open BLS de Limoges', allDay: true, startDate: '2026-12-13', endDate: '2026-12-20', source: 'espn-wta' });
    const tv = ev({ id: 'tv', sport: 'tennis', name: 'Tenisz: Open BLS de Limoges', start: '2026-12-14T12:00:00Z', startDate: '2026-12-14', endDate: '2026-12-14', source: 'porthu' });
    expect(mergeCompetitions([t, tv]).coveredDays.size).toBe(0);
  });
});

import { isLogoUrl, SERIES, SPORTS } from '../shared/catalog';
describe('logó-proxy', () => {
  it('csak a ligák képtáraiból enged', () => {
    expect(isLogoUrl('https://a.espncdn.com/i/teamlogos/soccer/500/359.png')).toBe(true);
    expect(isLogoUrl('https://adatbank.mlsz.hu/img/EgyesuletLogo/Logo/12/11494.png')).toBe(true);
    expect(isLogoUrl('http://a.espncdn.com/x.png')).toBe(false);
    expect(isLogoUrl('https://a.espncdn.com.evil.io/x.png')).toBe(false);
    expect(isLogoUrl('nem url')).toBe(false);
  });
});

describe('darkLogo', () => {
  it('az ESPN csapatlogónál a sötét háttérre szánt változatot kéri', async () => {
    const { darkLogo } = await import('../src/lib/ui');
    expect(darkLogo('https://a.espncdn.com/i/teamlogos/nhl/500/wsh.png')).toBe('https://a.espncdn.com/i/teamlogos/nhl/500-dark/wsh.png');
    expect(darkLogo('https://a.espncdn.com/i/teamlogos/rugby/teams/500/25898.png')).toBe('https://a.espncdn.com/i/teamlogos/rugby/teams/500-dark/25898.png');
    expect(darkLogo('https://a.espncdn.com/i/teamlogos/countries/500/hun.png')).toBe('https://a.espncdn.com/i/teamlogos/countries/500/hun.png');
    expect(darkLogo('https://adatbank.mlsz.hu/img/EgyesuletLogo/Logo/12/11494.png')).toBe('https://adatbank.mlsz.hu/img/EgyesuletLogo/Logo/12/11494.png');
  });
});

describe('countryName', () => {
  it('magyar országnév kódból, angol névből és alrégióból', async () => {
    const { countryName } = await import('../src/lib/flags');
    expect(countryName('Canada')).toBe('Kanada');
    expect(countryName('NOR')).toBe('Norvégia');
    expect(countryName('England')).toBe('Anglia');
    expect(countryName(null)).toBeNull();
  });
});

import { placeInfo } from '../src/lib/flags';
describe('placeInfo', () => {
  it('az országot a helyszínből veszi, ha a forrás nem adta', () => {
    expect(placeInfo('Centre Court, Reggio Calabria, Italy', null)).toEqual({ parts: ['Centre Court', 'Reggio Calabria'], country: 'Italy' });
  });
  it('helykitöltő és államkód kimarad, „Glasgow Scotland” szétválik', () => {
    expect(placeInfo('A DETERMINER', 'BEL')).toEqual({ parts: [], country: 'BEL' });
    expect(placeInfo('Chicago, IL', 'USA').parts).toEqual(['Chicago']);
    expect(placeInfo('Glasgow Scotland', null)).toEqual({ parts: ['Glasgow'], country: 'Scotland' });
  });
});

import { countryFromHu } from '../src/lib/flags';
describe('countryFromHu', () => {
  it('magyar országnév → kód, klubnév → null', () => {
    expect(countryFromHu('Horvátország')).toBe('hr');
    expect(countryFromHu('Magyarország')).toBe('hu');
    expect(countryFromHu('Hollandia')).toBe('nl');
    expect(countryFromHu('Anglia')).toBe('gb-eng');
    expect(countryFromHu('Hertha')).toBeNull();
  });
});

import { enrichSides } from '../src/lib/merge';
describe('enrichSides (22:44): TV-meccs klubjához a másik forrás hivatalos logója', () => {
  const mk = (o: Partial<SportEvent>) => ({ id: 'x', sport: 'soccer', series: 'soccer-tv', name: '', venue: null, participants: [], allDay: false, startDate: '2026-12-13', endDate: '2026-12-13', start: '2026-12-13T19:00:00Z', source: 'porthu', ...o }) as unknown as SportEvent;
  const espn = mk({ id: 'e', series: 'epl', source: 'espn', participants: [{ name: 'Liverpool', logo: 'https://a.espncdn.com/l.png' }, { name: 'AFC Bournemouth', logo: 'https://a.espncdn.com/b.png' }] });
  it('mindkét félhez van logó → résztvevők logóval', () => {
    const tv = mk({ name: 'Labdarúgás: Angol Ligakupa – Negyeddöntő: Liverpool - Bournemouth' });
    const out = enrichSides([espn, tv])[1]!;
    expect(out.participants.map((p) => p.logo)).toEqual(['https://a.espncdn.com/l.png', 'https://a.espncdn.com/b.png']);
  });
  it('ha az egyik félhez nincs, nem változik', () => {
    const tv = mk({ name: 'Labdarúgás: Angol Ligakupa – Negyeddöntő: Manchester City - Bradford' });
    expect(enrichSides([espn, tv])[1]!.participants).toEqual([]);
  });
  it('válogatott → zászló', () => {
    const tv = mk({ sport: 'handball', series: 'handball-tv', name: 'Női kézilabda Európa-bajnokság – Magyarország - Dánia középdöntő mérkőzés' });
    expect(enrichSides([tv])[0]!.participants.map((p) => p.country)).toEqual(['hu', 'dk']);
  });
});

import { parseEspnTeams } from '../shared/teamlogos';
describe('csapatlogó-katalógus (22:47)', () => {
  const raw = { sports: [{ leagues: [{ teams: [
    { team: { displayName: 'Hertha Berlin', shortDisplayName: 'Hertha', logos: [{ href: 'https://a.espncdn.com/i/teamlogos/soccer/500/129.png' }] } },
    { team: { displayName: 'SV Darmstadt 98', logos: [{ href: 'https://a.espncdn.com/i/teamlogos/soccer/500/2775.png' }] } },
    { team: { displayName: 'Hamis FC', logos: [{ href: 'https://example.com/x.png' }] } },
  ] }] }] };
  it('csak engedélyezett logó-host; rövid név is', () => {
    const t = parseEspnTeams('soccer', raw, 'now');
    expect(t.map((x) => x.name)).toEqual(['Hertha Berlin', 'Hertha', 'SV Darmstadt 98']);
  });
  it('a katalógusból a TV-meccs mindkét klubja logót kap', () => {
    const tv = { id: 't', sport: 'soccer', series: 'soccer-tv', name: 'Labdarúgás: Bundesliga 2 – Hertha - Darmstadt', venue: null, participants: [], allDay: false, source: 'porthu', startDate: '2026-12-12', endDate: '2026-12-12', start: '2026-12-12T12:00:00Z' } as unknown as SportEvent;
    const out = enrichSides([tv], parseEspnTeams('soccer', raw, 'now'))[0]!;
    expect(out.participants.map((p) => p.logo)).toEqual(['https://a.espncdn.com/i/teamlogos/soccer/500/129.png', 'https://a.espncdn.com/i/teamlogos/soccer/500/2775.png']);
  });
});

describe('23:09–23:10 helyszín nem cím', () => {
  it('ISU: a város a helyszínsávba kerül, nem a címbe', () => {
    const t = titleParts({ name: 'Stavanger: Női 500 m (2. futam)', series: 'isu-ss', sport: 'speedskating', venue: 'Stavanger', country: 'NOR', participants: [], allDay: false, startDate: '2026-12-13', endDate: '2026-12-13' } as never);
    expect(t.title).toBe('Női 500 m (2. futam)');
  });
  it('tenisz: a torna és a kör alcím, a cím a párosítás', () => {
    const t = titleParts({ name: 'Next Gen ATP Finals · elődöntő: Darwin Blanch – Jan Kumstat', series: 'atp', sport: 'tennis', venue: 'Centre Court, Reggio Calabria, Italy', participants: [{ name: 'Darwin Blanch' }, { name: 'Jan Kumstat' }], allDay: false } as never);
    expect(t.title).toBe('Darwin Blanch – Jan Kumstat');
    expect(t.sub).toBe('Next Gen ATP Finals · Elődöntő');
  });
});

import { orgSize } from '../src/components/ui';
describe('23:39 egységes szervezői logóméret', () => {
  it('négyzetes 20×20, széles azonos területű és a dobozon belül', () => {
    expect(orgSize(1, 1)).toEqual({ width: 20, height: 20 });
    const w = orgSize(2.66, 1); // ISU
    expect(w.width).toBeLessThanOrEqual(40); expect(w.height).toBeLessThanOrEqual(22);
    expect(Math.abs(w.width * w.height - 400)).toBeLessThan(40);
    expect(orgSize(500, 60).width).toBe(40); // nagyon széles: a doboz szélessége a korlát
  });
});

import { parseMlszTeams, parseHunbasketTeams } from '../shared/teamlogos';
import { fixture } from './helpers';
describe('magyar klublogók (23:45)', () => {
  it('NB II: egy forduló oldalából mind a 16 klub, MLSZ-logóval', () => {
    const t = parseMlszTeams(fixture('mlsz_nb2_r1.html'), 'now');
    expect(t).toHaveLength(16);
    expect(t.every((x) => x.logo.startsWith('https://adatbank.mlsz.hu/img/'))).toBe(true);
    expect(t.map((x) => x.name)).toContain('DVTK');
  });
  it('NB II TV-meccs mindkét klubja logót kap', () => {
    const cat = parseMlszTeams(fixture('mlsz_nb2_r1.html'), 'now');
    const tv = { id: 't', sport: 'soccer', series: 'soccer-tv', name: 'Labdarúgás: Merkantil Bank Liga – Nagykanizsa - DVTK', venue: null, participants: [], allDay: false, source: 'porthu', startDate: '2026-12-12', endDate: '2026-12-12', start: '2026-12-12T12:00:00Z' } as unknown as SportEvent;
    expect(enrichSides([tv], cat)[0]!.participants.every((p) => !!p.logo)).toBe(true);
  });
  it('kosár NB I: csapatlista névvel és hunbasket-logóval', () => {
    const t = parseHunbasketTeams(fixture('hunbasket_csapatok.html'), 'now');
    expect(t.length).toBeGreaterThan(20);
    expect(t.map((x) => x.name)).toContain('BKG-PRIMA Szigetszentmiklós');
    expect(t.every((x) => x.sport === 'basketball')).toBe(true);
  });
});

import { until, orgSeries, orgLogo } from '../src/lib/ui';
describe('visszaszámláló felirat (00:02)', () => {
  const now = Date.parse('2026-12-13T00:00:00Z');
  it('3 óra alatt percre, fölötte csak óra', () => {
    expect(until('2026-12-13T02:11:00Z', now)).toBe('2 óra 11 perc múlva');
    expect(until('2026-12-13T08:11:00Z', now)).toBe('8 óra múlva');
    expect(until('2026-12-13T00:25:00Z', now)).toBe('25 perc múlva');
  });
});

import { parseDataprojectTeams } from '../shared/teamlogos';
describe('röplabda klublogók (00:02)', () => {
  it('Extraliga oldal: csapatnév + DataProject-logó', () => {
    const t = parseDataprojectTeams('volleyball', fixture('dataproject_68.html'), 'now');
    expect(t.map((x) => x.name)).toContain('Vasas Óbuda');
    expect(t.every((x) => x.logo.startsWith('https://images.dataproject.com/hvf/TeamLogo/'))).toBe(true);
  });
  it('röpi TV-meccs mindkét klubja logót kap', () => {
    const cat = parseDataprojectTeams('volleyball', fixture('dataproject_68.html'), 'now');
    const tv = { id: 't', sport: 'volleyball', series: 'volleyball-tv', name: 'Röplabda: Női Extraliga – Vasas Óbuda - UTE', venue: null, participants: [], allDay: false, source: 'porthu', startDate: '2026-12-12', endDate: '2026-12-12', start: '2026-12-12T12:00:00Z' } as unknown as SportEvent;
    expect(enrichSides([tv], cat)[0]!.participants.every((p) => !!p.logo)).toBe(true);
  });
});

describe('szervezői logó TV-műsorból jött eseménynél', () => {
  it('darts csak PDC-címmel, snooker WST, szenior nem', () => {
    expect(orgSeries('darts-tv', 'Darts: PDC Világbajnokság – 3. nap')).toBe('pdc');
    expect(orgSeries('darts-tv', 'Darts: WDF világbajnokság')).toBe('darts-tv');
    expect(orgSeries('snooker-tv', 'Snooker: Skót Open – 1. forduló')).toBe('wst');
    expect(orgSeries('snooker-tv', 'Snooker: World Seniors Championship')).toBe('snooker-tv');
    expect(orgLogo('darts-tv', 'Darts: PDC Világbajnokság')?.light).toBe('/logos/org/pdc.svg');
    expect(orgLogo('wta')?.dark).toBe('/logos/org/wta-dark.png');
  });
});

describe('Követés: minden sorozat követhető', () => {
  // 07:38: 15 új sportág és 4 sorozat egyik követési tételhez sem tartozott, így az eseményeik sosem látszottak.
  it('minden sportághoz van tétel, és minden sorozat látszik legalább egy tétel követésével', () => {
    const sports = new Set(ITEMS.map((i) => i.sport));
    expect(SPORTS.filter((s) => !sports.has(s.id)).map((s) => s.id)).toEqual([]);
    const unreachable = SERIES.filter((s) => {
      const visible = makeVisible({ items: ITEMS.filter((i) => i.sport === s.sport).map((i) => i.id), leagues: {} } as never);
      return !visible({ sport: s.sport, series: s.id } as SportEvent);
    }).map((s) => s.id);
    expect(unreachable).toEqual([]);
  });
  it('a versenyválasztó minden sorozata létezik', () => {
    const ids = new Set(SERIES.map((s) => s.id));
    expect(ITEMS.flatMap((i) => i.lg.flatMap((l) => l.series)).filter((x) => !ids.has(x))).toEqual([]);
  });
});

import { sportIconKey } from '../src/lib/sportIcons';
describe('Sportág ikon a TV-adás címéből (07:49)', () => {
  it('téli TV-adásnál a szakág dönt: szánkó, bob, szkeleton külön ikon (12-19)', () => {
    expect(sportIconKey('winter', 'winter-tv', 'Szánkó: Világkupa férfiak – Egyéni 1. futam')).toBe('luge');
    expect(sportIconKey('winter', 'winter-tv', 'Bob: Világkupa Innsbruck')).toBe('bobsleigh');
    expect(sportIconKey('winter', 'ibsf', 'Szkeleton, nők')).toBe('skeleton');
    expect(sportIconKey('winter', 'fis-fs', 'Mogul')).toBe('freestyle');
    expect(sportIconKey('horseracing', 'horseracing-tv', 'Lóverseny')).toBe('horseracing');
    expect(sportIconKey('winter', undefined, 'Sífutás: Világkupa Davos férfiak')).toBe('crosscountry');
    expect(sportIconKey('winter', undefined, 'Síugrás: Világkupa Titisee')).toBe('skijump');
    expect(sportIconKey('winter', 'winter-tv', 'Snowboard: Világkupa')).toBe('snowboard');
    expect(sportIconKey('winter', undefined, "Alpesi sí: Világkupa Val d'Isere")).toBe('alpine');
    expect(sportIconKey('winter', 'fis-cc', 'Davos: férfi sprint')).toBe('crosscountry');
  });
});

describe('Téli verseny összevonása szakág szerint (07:49)', () => {
  it('Innsbrucki szánkóadás nem kerül az innsbrucki bob-versenyhez', () => {
    const base = { participants: [], status: 'upcoming', featured: false, country: null, sourceUrl: null, fetchedAt: '' } as const;
    const bob = { ...base, id: 'ibsf:1', sport: 'winter', series: 'ibsf', name: 'Bob és szkeleton világkupa · Innsbruck', allDay: true, start: '2026-12-06T23:00:00Z', end: null, startDate: '2026-12-07', endDate: '2026-12-13', venue: 'Innsbruck', source: 'ibsf' } as unknown as SportEvent;
    const luge = { ...base, id: 'tv:1', sport: 'winter', series: 'winter-tv', name: 'Szánkó: Világkupa Innsbruck nők', allDay: false, start: '2026-12-12T10:00:00Z', end: null, startDate: '2026-12-12', endDate: '2026-12-12', venue: null, source: 'porthu' } as unknown as SportEvent;
    const skel = { ...luge, id: 'tv:2', name: 'Szkeleton: Világkupa Innsbruck nők' } as SportEvent;
    const { coveredDays } = mergeCompetitions([bob, luge]);
    expect(coveredDays.size).toBe(0);
    expect(mergeCompetitions([bob, skel]).coveredDays.get('ibsf:1')?.has('2026-12-12')).toBe(true);
  });
});

import { countryOfPlace } from '../shared/places';
describe('Helyszín országa (07:54 általános szabály)', () => {
  it('minden élő helyszínnek van felismert országa (2026-12-13-i éles adat)', () => {
    const rows = JSON.parse(fixture('venues_live.json')) as { source: string; venue: string; country: string | null }[];
    expect(rows.length).toBeGreaterThan(500);
    const miss = rows.filter((r) => !flagCode(placeInfo(r.venue, r.country).country)).map((r) => `${r.source}: ${r.venue}`);
    expect(miss).toEqual([]);
  });
  it('város, csarnok és a végén álló városnév', () => {
    expect(placeInfo('Innsbruck', null).country).toBe('at');
    expect(placeInfo('Ball Arena, Denver', null).country).toBe('us');
    expect(countryOfPlace('Arena 8888 Sofia')).toBe('bg');
    expect(countryOfPlace('St. Moritz - Celerina')).toBe('ch');
    expect(countryOfPlace("Cortina d'Ampezzo")).toBe('it');
    expect(countryOfPlace('Ismeretlen Csarnok')).toBeNull();
    // a forrás országa elsőbbséget kap
    expect(placeInfo('Paris', 'Canada').country).toBe('Canada');
  });
});

import { existsSync, readFileSync } from 'node:fs';
import { ORG_LOGO } from '../src/lib/ui';
describe('Szervezői logók fájljai (08:00)', () => {
  it('minden logó és sötét változata létezik; IBSF, WT, Bundesliga fehér feliratú változatot kap színes kártyán', () => {
    const missing = Object.values(ORG_LOGO).flatMap((l) => [l.light, l.dark]).filter((f) => !existsSync(`public${f}`));
    expect(missing).toEqual([]);
    for (const k of ['ibsf', 'tkd-gp']) expect(ORG_LOGO[k]!.dark).toMatch(/-dark\.(png|svg)$/);
  });
});

import { leagueMark } from '../src/views/Follow';
import { CATALOG, upgradeLabels } from '../src/lib/follow';
describe('Logós versenyválasztó (08:11 Laachi: vízszintes sorok)', () => {
  const item = (id: string) => CATALOG.flatMap((g) => g.items).find((i) => i.id === id)!;
  it('saját logó ahol van; ismétlődő vagy hiányzó logó helyett a szakág ikonja', () => {
    const soccer = item('soccer');
    const row = (it: ReturnType<typeof item>, label: string) => it.lg.find((l) => l.label === label)!;
    expect(leagueMark(soccer, row(soccer, 'Bajnokok Ligája')).logo?.light).toBe('/logos/org/ucl.svg');
    expect(leagueMark(soccer, row(soccer, 'Világbajnokság')).logo).toBeNull();
    const ski = item('ski');
    expect(leagueMark(ski, row(ski, 'Alpesi sí-világkupa')).logo).toBeNull(); // FIS-logó minden szakágnál ismétlődne
    // 12-14: az Olimpia sor mindenhol az olimpia jelét kapja
    expect(leagueMark(soccer, row(soccer, 'Olimpia')).sport).toBe('multisport');
  });
});

describe('Kiegészítő csapatlogók (08:44 Laachi: sportsdataverse + football-logos)', () => {
  const extra = JSON.parse(readFileSync('public/data/teams-extra.json', 'utf8')) as { sport: SportEvent['sport']; name: string; logo: string }[];
  it('minden logó engedett hostról vagy saját fájlból jön', () => {
    expect(extra.length).toBeGreaterThan(2000);
    expect(extra.filter((t) => (t.logo.startsWith('/') ? !existsSync(`public${t.logo}`) : !isLogoUrl(t.logo))).map((t) => t.name)).toEqual([]);
  });
  it('TV-meccs a kiegészítő logókkal; hivatalos logót nem ír felül', () => {
    const tv = { id: 'porthu:x', sport: 'soccer', series: 'soccer-tv', name: 'Labdarúgás: Spanyol Kupa – Zamora CF - Betis, 3. forduló', start: '2026-12-16T18:00:00Z', end: null, allDay: false, startDate: '2026-12-16', endDate: '2026-12-16', venue: null, country: null, participants: [], status: 'upcoming', featured: false, source: 'porthu' } as unknown as SportEvent;
    const official = { sport: 'soccer' as const, name: 'Real Betis', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/244.png', seenAt: '' };
    const [e] = enrichSides([tv], [official, ...extra.map((t) => ({ ...t, seenAt: '' }))]);
    expect(e!.participants.map((p) => p.logo)).toEqual([expect.stringContaining('a.espncdn.com'), official.logo]);
  });
});

describe('12-16 Laachi „Mind”: kézzel ellenőrzött pótlások (teams-curated.json: footylogos SVG-k, API-Sports aliasok)', () => {
  const cur = JSON.parse(readFileSync('public/data/teams-curated.json', 'utf8')) as { sport: SportEvent['sport']; name: string; logo: string }[];
  it('minden logó saját fájl vagy engedett host', () => {
    expect(cur.length).toBeGreaterThan(15);
    expect(cur.filter((t) => (t.logo.startsWith('/') ? !existsSync(`public${t.logo}`) : !isLogoUrl(t.logo))).map((t) => t.name)).toEqual([]);
  });
  it('kupameccs: a kiscsapat a pótlásból kap logót, a nagy csapat hivatalos logója marad', () => {
    const e = { id: 'espn:x', sport: 'soccer', series: 'copa-del-rey', name: 'Real Ávila – Real Madrid', start: '2026-12-17T18:00:00Z', end: null, allDay: false, startDate: '2026-12-17', endDate: '2026-12-17', venue: null, country: null, participants: [{ name: 'Real Ávila' }, { name: 'Real Madrid', logo: 'https://a.espncdn.com/rm.png' }], status: 'upcoming', featured: false, source: 'espn' } as unknown as SportEvent;
    const [out] = enrichSides([e], cur.map((t) => ({ ...t, seenAt: '' })));
    expect(out!.participants.map((p) => p.logo)).toEqual(['/logos/teams/fl/real-avila.svg', 'https://a.espncdn.com/rm.png']);
  });
  it('ha a hiányzó félhez sincs pótlás, a meccs változatlan', () => {
    const e = { id: 'espn:y', sport: 'soccer', series: 'coupe-de-france', name: 'Les Ulis – PSG', participants: [{ name: 'Les Ulis' }, { name: 'PSG', logo: 'https://a.espncdn.com/psg.png' }], allDay: false, source: 'espn' } as unknown as SportEvent;
    expect(enrichSides([e], cur.map((t) => ({ ...t, seenAt: '' })))[0]).toBe(e);
  });
});

describe('09:20: kézilabdás klublogók az API-Sports csapatlistáiból (public/data/teams-apisports.json)', () => {
  const teams = (JSON.parse(readFileSync('public/data/teams-apisports.json', 'utf8')) as { sport: SportEvent['sport']; name: string; logo: string }[]).map((t) => ({ ...t, seenAt: '' }));
  const tv = (name: string) => ({ id: name, sport: 'handball', series: 'handball-tv', name, venue: null, participants: [], allDay: false, source: 'porthu', startDate: '2026-12-13', endDate: '2026-12-13', start: '2026-12-13T17:00:00Z' }) as unknown as SportEvent;
  it.each([
    'Kézilabda: K&H Liga, férfiak – FTC-Green Collect - PLER-Budapest, 13. forduló',
    'Kézilabda: Bajnokok Ligája – Aalborg Håndbold - Kolstad Håndball',
    'Kézilabda: Német bajnokság – SC Magdeburg - MT Melsungen, 17. forduló',
  ])('%s → mindkét klub logót kap', (name) => {
    const out = enrichSides([tv(name)], teams)[0]!;
    expect(out.participants).toHaveLength(2);
    for (const p of out.participants) expect(p.logo).toMatch(/^\/logos\/teams-as\/handball-\d+\.(webp|svg|png)$/);
  });
  // 10:56 Laachi: a NEKA az API-Sports „image not available” helyőrzőjét kapta. Helyőrző soha: akkor nincs címer, csak a nevek.
  it('helyőrző logó nélkül nincs címer (Dabas – NEKA)', () => {
    const out = enrichSides([tv('Kézilabda: K&H Liga, férfiak – BEPELOG Dabas - Liqui Moly NEKA, 12. forduló')], teams)[0]!;
    expect(out.participants.some((p) => p.logo)).toBe(false);
  });
  it('minden logó saját, megtisztított fájl', () => {
    for (const t of teams) {
      expect(t.logo).toMatch(/^\/logos\/teams-as\/(handball|volley|hockey|basketball)-\d+\.(webp|svg|png)$/);
      expect(existsSync(`public${t.logo}`), t.logo).toBe(true);
    }
  });
});

describe('09:30: kosár- és hokiklubok logói az API-Sportsból', () => {
  const teams = (JSON.parse(readFileSync('public/data/teams-apisports.json', 'utf8')) as { sport: SportEvent['sport']; name: string; logo: string }[]).map((t) => ({ ...t, seenAt: '' }));
  const tv = (sport: string, name: string) => ({ id: name, sport, series: `${sport}-tv`, name, venue: null, participants: [], allDay: false, source: 'porthu', startDate: '2026-12-13', endDate: '2026-12-13', start: '2026-12-13T17:00:00Z' }) as unknown as SportEvent;
  it.each([
    ['basketball', 'Férfi kosárlabda NB I – Falco KC Szombathely - NHSZ-Szolnoki Olajbányász mérkőzés'],
    ['hockey', 'Jégkorong: Erste Liga – Hydro Fehérvár AV19 - DVTK Jegesmedvék'],
  ])('%s: %s → mindkét klub logót kap', (sport, name) => {
    const out = enrichSides([tv(sport, name)], teams)[0]!;
    expect(out.participants).toHaveLength(2);
    for (const p of out.participants) expect(p.logo).toMatch(/^\/logos\/teams-as\/(basketball|hockey)-\d+\.webp$/);
  });
});

describe('Követés: rendszer (13-12 09:22 Laachi: rend a listában)', () => {
  const tvOnly = new Set(SERIES.filter((s) => s.tvOnly).map((s) => s.id));
  it('csoporton belül ábécérend, a TV-gyűjtő a végén', () => {
    for (const g of FOLLOW_CATALOG) {
      const names = g.items.filter((i) => i.id !== 'othersport').map((i) => i.name);
      expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b, 'hu')));
    }
    expect(FOLLOW_CATALOG.at(-1)!.items.at(-1)!.id).toBe('othersport');
  });
  it('egy tétel = egy sportág; ha legalább két saját versenye van, mind a Versenyek alatt van', () => {
    const missing: string[] = [];
    for (const it of ITEMS) {
      const own = SERIES.filter((s) => s.sport === it.sport && !tvOnly.has(s.id) && (!it.only || it.only.includes(s.id))).map((s) => s.id);
      const listed = new Set(it.lg.flatMap((l) => l.series));
      // 12-14: egy sorozatú sportágnak is lehet versenylistája (Olimpia, Világbajnokság…), de akkor minden saját sorozat benne van
      if (it.lg.length) missing.push(...own.filter((x) => !listed.has(x)).map((x) => `${it.id}:${x}`));
      else expect(own.length, it.id).toBeLessThan(2);
    }
    expect(missing).toEqual([]);
    // nincs sorozat két tételben (a vegyes TV-sorozatot cím szerint osztjuk)
    const seen = new Map<string, string>();
    for (const it of ITEMS) for (const s of it.only ?? []) if (!tvOnly.has(s)) {
      expect(seen.get(s), s).toBeUndefined();
      seen.set(s, it.id);
    }
  });
  it('vegyes TV-sorozat: a cím dönti el, melyik sportághoz tartozik', () => {
    const only = (id: string) => makeVisible({ items: [id], leagues: {} });
    const sled = ev({ sport: 'winter', series: 'winter-tv', name: 'Szánkó: Világkupa Innsbruck' });
    const sb = ev({ sport: 'winter', series: 'winter-tv', name: 'Snowboard: Világkupa' });
    expect([only('luge')(sled), only('ski')(sled), only('bob')(sled)]).toEqual([true, false, false]);
    expect([only('luge')(sb), only('ski')(sb)]).toEqual([false, true]);
    const mx = ev({ sport: 'motorsport', series: 'motorsport-tv', name: 'Motokrossz: vb' });
    expect([only('motorbike')(mx), only('autosport')(mx)]).toEqual([true, false]);
  });
  it('a régi követés átíródik az új tételekre', () => {
    expect(migrate({ items: ['f1', 'motogp', 'soccer'], leagues: {} })).toEqual({ items: ['soccer', 'autosport', 'motorbike'], leagues: { autosport: ['Forma–1'], motorbike: ['MotoGP'] } });
    expect(migrate({ items: ['f1', 'f2f3'], leagues: { f2f3: ['Formula 2'] } })).toEqual({ items: ['autosport'], leagues: { autosport: ['Forma–1', 'Formula 2'] } });
    expect(upgradeLabels(migrate({ items: ['winter'], leagues: { winter: ['Alpesi sí', 'Curling'] } }))).toEqual({ items: ['curling', 'ski'], leagues: { ski: ['Világbajnokság', 'Alpesi sí-világkupa'] } });
    const ok = { items: ['soccer'], leagues: {} };
    expect(migrate(ok)).toBe(ok);
  });
});

describe('10:41: színes kártyán fehér szervezői logó', () => {
  it('minden fehér változat létezik, és a színes kártya azt kapja', async () => {
    const { ORG_LOGO, cardLogo, orgRatio } = await import('../src/lib/ui');
    const { existsSync } = await import('node:fs');
    for (const l of Object.values(ORG_LOGO)) {
      const c = cardLogo(l);
      expect(existsSync(`public${c}`), c).toBe(true);
      expect(orgRatio(c)).toBe(orgRatio(l.light.includes('-white') ? l.light : c === l.dark ? l.dark : l.light));
    }
    expect(cardLogo(ORG_LOGO.f1!)).toBe('/logos/org/f1-white.svg');
    expect(cardLogo(ORG_LOGO.pdc!)).toBe('/logos/org/pdc-white.svg');
    expect(cardLogo(ORG_LOGO.ehf!)).toBe('/logos/org/ehf-dark.svg');
  });
});

import { matchSides } from '../src/lib/ui';
describe('Csapat-elrendezés (22:30 szabály, 12-13 audit)', () => {
  it('logó nélküli klubmeccs is két sorban jelenik meg, kép nélkül', () => {
    const m = matchSides({ participants: [{ name: 'BEPELOG Dabas' }, { name: 'LIQUI MOLY NEKA' }] }, undefined);
    expect(m).toEqual({ sides: [{ name: 'BEPELOG Dabas' }, { name: 'LIQUI MOLY NEKA' }], pics: false });
  });
  it('logós csapatoknál a jel megmarad; TV-cím két fele válogatottnál zászlót kap', () => {
    expect(matchSides({ participants: [{ name: 'A', logo: 'a.png' }, { name: 'B', logo: 'b.png' }] }, undefined)?.pics).toBe(true);
    expect(matchSides({ participants: [] }, ['Magyarország', 'Lengyelország'])?.pics).toBe(true);
  });
  it('egy résztvevő vagy fél nélkül nincs csapat-elrendezés', () => {
    expect(matchSides({ participants: [{ name: 'Kilde' }] }, undefined)).toBeNull();
    expect(matchSides({ participants: [] }, undefined)).toBeNull();
  });
});

import { mergeJointTennis } from '../src/lib/merge';
describe('ATP és WTA közös tornája egy kártyán (Laachi 12-13 „3 igen együtt”)', () => {
  const day = (id: string, series: string, name: string, startDate: string, endDate: string) =>
    ({ id, sport: 'tennis', series, name, start: `${startDate}T00:00:00Z`, end: null, allDay: true, startDate, endDate, venue: 'Brisbane', country: 'AUS', participants: [], status: 'upcoming', featured: false, source: series === 'atp' ? 'espn-atp' : 'espn-wta', sourceUrl: null, fetchedAt: '', dedupeKey: id }) as SportEvent;
  it('azonos nevű és kezdetű ATP + WTA torna egy esemény, a meccsek mindkettőből', () => {
    const atp = day('espn-atp:1', 'atp', 'Brisbane International presented by ANZ', '2027-01-02', '2027-01-11');
    const wta = day('espn-wta:9', 'wta', 'Brisbane International presented by ANZ', '2027-01-02', '2027-01-12');
    const r = mergeJointTennis([atp, wta]);
    expect(r.events).toHaveLength(1);
    expect(r.events[0]).toMatchObject({ id: 'espn-atp:1', series: 'atp-wta', endDate: '2027-01-12' });
    expect(r.alias.get('espn-wta:9')).toBe('espn-atp:1');
  });
  it('csak egyik tour követve, eltérő kezdet vagy más név: nincs összevonás', () => {
    const atp = day('a', 'atp', 'Dubai Duty Free Tennis Championships', '2027-02-22', '2027-02-28');
    const wta = day('w', 'wta', 'Dubai Duty Free Tennis Championships', '2027-02-14', '2027-02-20');
    expect(mergeJointTennis([atp, wta]).events).toHaveLength(2);
    expect(mergeJointTennis([atp]).events).toHaveLength(1);
    expect(mergeJointTennis([atp, day('x', 'wta', 'Adelaide International', '2027-02-22', '2027-02-28')]).events).toHaveLength(2);
  });
});

import { upsizeLogo } from '../shared/catalog';
describe('12-16 Laachi: röpilogók rossz minősége (DataProject 40 px)', () => {
  it('a DataProject logó 200 px-es változata, más képhez nem nyúl', () => {
    expect(upsizeLogo('https://images.dataproject.com/hvf/TeamLogo/100/40/TeamLogo_397.jpg')).toBe('https://images.dataproject.com/hvf/TeamLogo/500/200/TeamLogo_397.jpg');
    expect(isLogoUrl(upsizeLogo('https://images.dataproject.com/hvf/TeamLogo/100/40/TeamLogo_397.jpg'))).toBe(true);
    expect(upsizeLogo('https://a.espncdn.com/i/teamlogos/soccer/500/86.png')).toBe('https://a.espncdn.com/i/teamlogos/soccer/500/86.png');
  });
});

import { ADAPTER_GROUPS, refreshGroup } from '../shared/pipeline';
describe('12-16: kézi frissítés csoportja', () => {
  it('forráskulcs → a csoportja; ismeretlen → null; paraméter nélkül az óra', () => {
    const g = refreshGroup('europeanaquatics', null);
    expect(typeof g === 'number' && ADAPTER_GROUPS[g]!.includes('europeanaquatics')).toBe(true);
    expect(refreshGroup('nincs-ilyen', null)).toBeNull();
    expect(refreshGroup(null, '9')).toBeNull();
    expect(refreshGroup(null, 'F')).toBe('F');
    expect(refreshGroup(null, null, new Date('2026-12-16T19:30:00Z'))).toBe(19 % ADAPTER_GROUPS.length);
  });
});
