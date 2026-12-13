import { describe, expect, it } from 'vitest';
import { fie, fieKind, fieNameHu, groupFie } from '../shared/adapters/fie';
import { uipm } from '../shared/adapters/uipm';
import { parseUciDates, uci } from '../shared/adapters/uci';
import { ESPN_LEAGUES, makeEspnLeague, makeEspnRacing } from '../shared/adapters/espn';
import { ijf } from '../shared/adapters/ijf';
import { ehf, ehfCompetitionHu, euroleague, mlszNb1, mlszRoundDates, parseMlszRound } from '../shared/adapters/handball-basket-hun';
import { classifyProgram } from '../shared/adapters/porthu';
import { fixture, fixtureCtx } from './helpers';

describe('ESPN ligák (havi lekérés)', () => {
  it('Premier League: hazai – vendég név, stadion, két hónap', async () => {
    const epl = makeEspnLeague(ESPN_LEAGUES.find((l) => l.key === 'espn-epl')!);
    const ctx = fixtureCtx('2026-12-12T17:00:00Z', [
      [/eng\.1\/scoreboard\?dates=202612/, 'espn_eng1_202612.json'],
      [/eng\.1\/scoreboard\?dates=202701/, 'espn_eng1_202701.json'],
    ]);
    const ev = await epl.run(ctx);
    expect(ctx.calls).toHaveLength(2);
    expect(ev.length).toBeGreaterThan(50);
    const ars = ev.find((e) => e.name === 'Arsenal – AFC Bournemouth');
    expect(ars?.start).toBe('2026-12-13T14:00:00.000Z');
    expect(ars?.sport).toBe('soccer');
    expect(ars?.series).toBe('epl');
    expect(ev.every((e) => !e.name.includes(' at '))).toBe(true);
  });
});

describe('NB I (MLSZ adatbank)', () => {
  it('a forduló meccsei dátummal, idővel, stadionnal', () => {
    const m = parseMlszRound(fixture('mlsz_round18.html'));
    expect(m).toHaveLength(6);
    expect(m[2]).toEqual({ home: 'ÚJPEST FC', away: 'FERENCVÁROSI TC', date: '2026-12-19', time: '18:30', arena: 'Szusza Ferenc Stadion', homeLogo: 'https://adatbank.mlsz.hu/img/EgyesuletLogo/Logo/15/14374.png', awayLogo: 'https://adatbank.mlsz.hu/img/EgyesuletLogo/Logo/13/12402.png' });
  });
  it('a sorsolásból kiderül a fordulók napja', () => {
    const d = mlszRoundDates(fixture('mlsz_round18.html'), 33);
    expect(d).toHaveLength(33);
    expect(d[16]).toBe('2026-12-13');
    expect(d[17]).toBe('2026-12-19');
  });
  it('csak a közeli fordulókat kéri le, a budapesti időt UTC-re váltja', async () => {
    const ctx = fixtureCtx('2026-12-15T10:00:00Z', [
      [/33586\/1\.html/, 'mlsz_round18.html'],
      [/33586\/18\.html/, 'mlsz_round18.html'],
      [/33586\/\d+\.html/, 'mlsz_round18.html'],
    ]);
    const ev = await mlszNb1.run(ctx);
    expect(ctx.calls.length).toBeLessThanOrEqual(6);
    const derby = ev.find((e) => e.name === '18. forduló: Újpest FC – Ferencvárosi TC');
    expect(derby?.start).toBe('2026-12-19T17:30:00.000Z');
    expect(derby?.venue).toBe('Szusza Ferenc Stadion');
  });
});

describe('EHF', () => {
  it('női Eb meccsek magyar névvel, budapesti időből', async () => {
    const ev = await ehf.run(fixtureCtx('2026-12-12T12:00:00Z', [[/GetLiveScoreMatches/, 'ehf_livescore.json']]));
    const hun = ev.find((e) => e.name.includes('Hungary – Romania'));
    expect(hun?.name).toBe('Női kézilabda Eb: Hungary – Romania');
    expect(hun?.featured).toBe(true);
    expect(ehfCompetitionHu('EHF EURO 2026 - W')).toBe('Női kézilabda Eb');
    // Ok: korábban a verseny azonosítója lett az esemény id-je, így minden Eb-meccs egy eseménnyé olvadt össze.
    expect(new Set(ev.map((e) => e.id)).size).toBe(ev.length);
    expect(ev.length).toBeGreaterThan(1);
  });
});

describe('Euroliga', () => {
  it('a közeli meccsek, UTC-ben', async () => {
    const ev = await euroleague.run(fixtureCtx('2026-12-12T12:00:00Z', [[/euroleague-feeds/, 'euroleague_games.json']]));
    expect(ev.length).toBeGreaterThan(10);
    expect(ev.every((e) => e.sport === 'basketball' && e.name.includes(' – '))).toBe(true);
    // A forrás csupa nagybetűvel adja a csarnok nevét; olvasható alakban jelenjen meg.
    const venues = ev.map((e) => e.venue).filter((v): v is string => !!v && /[A-Z]/.test(v));
    expect(venues.length).toBeGreaterThan(0);
    expect(venues.every((v) => v !== v.toUpperCase())).toBe(true);
  });
});

describe('TV-műsor: új sportágak', () => {
  it('felismeri a csapatsportokat, a magazint nem', () => {
    expect(classifyProgram('Labdarúgás: Premier League')?.sport).toBe('soccer');
    expect(classifyProgram('OTP Bank Liga')?.sport).toBe('soccer');
    expect(classifyProgram('Röplabda: Bajnokok Ligája férfiak')?.sport).toBe('volleyball');
    expect(classifyProgram('Női kézilabda Európa-bajnokság')?.sport).toBe('handball');
    expect(classifyProgram('Amerikai futball: NFL')?.sport).toBe('americanfootball');
    expect(classifyProgram('Darts: PDC Világbajnokság')?.sport).toBe('darts');
    expect(classifyProgram('Szánkó: Világkupa Pyeongchang férfiak')).toEqual({ sport: 'winter', tvSeries: 'winter-tv' });
    expect(classifyProgram('Labdarúgás: Premier League Week-end összefoglaló')).toBeNull();
    expect(classifyProgram('Kosárlabda-magazin')).toBeNull();
    expect(classifyProgram('Sporthíradó')).toBeNull();
  });
});

import { matchBroadcasts, teamTokens, type TvProgram } from '../shared/adapters/porthu';
import { timedEvent } from '../shared/adapters/common';

describe('TV-közvetítés csapatsportnál', () => {
  const now = new Date('2026-12-12T10:00:00Z');
  const prog = (title: string, episode: string, start: string, channel = 'Match4'): TvProgram => ({ id: `${channel}${start}`, channelId: 'x', channel, title, episode, start, end: null, live: true, repeat: false, url: null });
  const mc = timedEvent({ id: 'espn:epl:1', sport: 'soccer', series: 'epl', name: 'Manchester City – Chelsea', start: '2026-12-12T17:30:00Z', end: null, participants: [{ name: 'Manchester City' }, { name: 'Chelsea' }], source: 'espn', fetchedAt: now.toISOString() }, now);
  const hun = timedEvent({ id: 'ehf:1', sport: 'handball', series: 'ehf', name: 'Női kézilabda Eb: Hungary – Romania', start: '2026-12-12T17:30:00Z', end: null, participants: [{ name: 'Hungary' }, { name: 'Romania' }], source: 'ehf', fetchedAt: now.toISOString() }, now);
  it('csak a saját meccs adása párosul, az egyidejű másik meccsé nem', () => {
    const b = matchBroadcasts([mc], [prog('Labdarúgás: Premier League', 'Manchester City - Chelsea', '2026-12-12T17:00:00Z'), prog('Labdarúgás: Bundesliga', 'Mönchengladbach - Frankfurt', '2026-12-12T17:30:00Z', 'Arena4')], now);
    expect(b.map((x) => x.channel)).toEqual(['Match4']);
  });
  it('válogatott: angol forrásnév ↔ magyar TV-cím', () => {
    expect(teamTokens('Hungary')).toContain('magyarorszag');
    const b = matchBroadcasts([hun], [prog('Női kézilabda Európa-bajnokság', 'Magyarország - Románia középdöntő mérkőzés', '2026-12-12T17:30:00Z', 'M4 Sport')], now);
    expect(b).toHaveLength(1);
  });
  it('epizód nélküli műsor csapatsportnál nem párosul', () => {
    expect(matchBroadcasts([mc], [prog('Labdarúgás: Premier League', '', '2026-12-12T17:30:00Z')], now)).toHaveLength(0);
  });
});

describe('Cselgáncs (IJF)', () => {
  it('csak World Judo Tour, vb, Eb; edzőtábor, kata, open nem; a jövő évi naptár hiánya nem hiba', async () => {
    const ctx = fixtureCtx('2026-12-12T10:00:00Z', [
      [/params\[year\]=2026/, 'ijf_2026.json'],
      [/params\[year\]=2027/, 'ijf_2027.json'],
    ]);
    const ev = await ijf.run(ctx);
    const names = ev.map((e) => e.name);
    expect(names).toContain('World Judo Masters · Dushanbe');
    expect(names).toContain('Paris Grand Slam');
    expect(names).toContain('Cselgáncs Európa-bajnokság · Apeldoorn');
    expect(names.some((n) => /Training|ITC|Kata|Open|Cup/i.test(n))).toBe(false);
    const masters = ev.find((e) => e.name.startsWith('World Judo Masters'))!;
    expect(masters).toMatchObject({ sport: 'combat', series: 'ijf', allDay: true, startDate: '2026-12-18', endDate: '2026-12-20', featured: true, country: 'Tajikistan' });
    expect(ev.find((e) => e.name === 'Paris Grand Slam')!.featured).toBe(false);
    // A 2 héten belül lezárult verseny még látszik (szürkén).
    expect(names).toContain('Tokyo Grand Slam');
    const only = fixtureCtx('2026-12-12T10:00:00Z', [[/params\[year\]=2026/, 'ijf_2026.json']]);
    expect((await ijf.run(only)).length).toBeGreaterThan(0);
  });
});

describe('Rögbi és amerikai autóversenyek (ESPN)', () => {
  it('rögbi: hazai elöl, csapatlogó, ország a state mezőből (Wales)', async () => {
    const l = ESPN_LEAGUES.find((x) => x.key === 'espn-rugby-urc')!;
    const ctx = fixtureCtx('2026-12-03T10:00:00Z', [[/rugby\/270557\/scoreboard\?dates=202612/, 'espn_rugby_urc_202612.json'], [/rugby\/270557\/scoreboard\?dates=202701/, 'espn_rugby_urc_202612.json']]);
    const ev = await makeEspnLeague(l).run(ctx);
    const os = ev.find((e) => e.name === 'Ospreys – Leinster')!;
    expect(os).toMatchObject({ sport: 'rugby', series: 'urc', country: 'Wales', start: '2026-12-04T19:45:00.000Z' });
    expect(os.participants[0]).toMatchObject({ name: 'Ospreys', logo: expect.stringMatching(/^https:\/\/a\.espncdn\.com\//) });
  });
  it('12-13 Laachi („2 mehet”): az NFL ismeretlen párosítású rájátszásmeccse napi egy egész napos sor, „TBD” nélkül', async () => {
    const l = ESPN_LEAGUES.find((x) => x.key === 'espn-nfl')!;
    const ctx = fixtureCtx('2026-12-20T10:00:00Z', [[/football\/nfl\/scoreboard\?dates=20270/, 'espn_nfl_202701.json'], [/football\/nfl\/scoreboard\?dates=202612/, 'espn_empty.json']]);
    const ev = await makeEspnLeague(l).run(ctx);
    expect(ev.some((e) => /TBD/.test(e.name))).toBe(false);
    const ph = ev.filter((e) => /párosítás még nem ismert/.test(e.name));
    expect(ph.length).toBeGreaterThan(0);
    // naponta és szakaszonként legfeljebb egy, egész napos (a 05:00 UTC csak helykitöltő idő), résztvevő nélkül
    expect(new Set(ph.map((e) => `${e.startDate}|${e.name}`)).size).toBe(ph.length);
    expect(ph.find((e) => e.startDate === '2027-01-17')).toMatchObject({ allDay: true, participants: [], name: 'Rájátszás – a párosítás még nem ismert' });
    expect(new Set(ev.map((e) => e.id)).size).toBe(ev.length);
  });
  it('12-13 („4 igen”): amíg az ESPN a jövő évre az előzőt ismétli, a 2027-es IndyCar-naptár a kézi táblából jön, napra pontosan', async () => {
    const ctx = fixtureCtx('2026-12-13T10:00:00Z', [[/racing\/irl\/scoreboard\?dates=202[67]/, 'espn_irl_2026.json']]);
    const ev = await makeEspnRacing('irl', 'indycar').run(ctx);
    const t = ev.filter((e) => e.id.includes(':tbl:'));
    expect(t).toHaveLength(18);
    expect(t.find((e) => /Indianapolis 500/.test(e.name))).toMatchObject({ allDay: true, startDate: '2027-05-30', series: 'indycar', country: 'USA' });
    expect(t.find((e) => /Barcelona/.test(e.name))!.country).toBe('ES');
    expect(new Set(ev.map((e) => e.id)).size).toBe(ev.length);
    // Arra az évre, amelyre az ESPN saját naptárt ad (2026), nincs táblasor.
    const ctx2 = fixtureCtx('2026-02-20T10:00:00Z', [[/racing\/irl\/scoreboard\?dates=2026/, 'espn_irl_2026.json']]);
    expect((await makeEspnRacing('irl', 'indycar').run(ctx2)).some((e) => e.id.includes(':tbl:') && e.startDate.startsWith('2026'))).toBe(false);
  });
  it('IndyCar: az éves naptárból futamok, a jövő évi hiány nem hiba; a helyszín nélküli futam is bekerül', async () => {
    const ctx = fixtureCtx('2026-02-20T10:00:00Z', [[/racing\/irl\/scoreboard\?dates=2026/, 'espn_irl_2026.json']]);
    const ev = await makeEspnRacing('irl', 'indycar').run(ctx);
    expect(ev.length).toBeGreaterThan(10);
    expect(ev[0]).toMatchObject({ sport: 'motorsport', series: 'indycar', name: 'Grand Prix of St. Petersburg', allDay: false });
    expect(new Set(ev.map((e) => e.id)).size).toBe(ev.length);
  });
});

describe('Kerékpár (UCI)', () => {
  it('dátumformák: napon belüli, hónapokon át, évváltás', () => {
    expect(parseUciDates('11 Dec - 20 Dec 2026')).toEqual(['2026-12-11', '2026-12-20']);
    expect(parseUciDates('31 Jan 2027')).toEqual(['2027-01-31', '2027-01-31']);
    expect(parseUciDates('08 May - 30 May 2027')).toEqual(['2027-05-08', '2027-05-30']);
    expect(parseUciDates('28 Dec - 03 Jan 2027')).toEqual(['2026-12-28', '2027-01-03']);
    expect(parseUciDates('28 Dec 2026 - 03 Jan 2027')).toEqual(['2026-12-28', '2027-01-03']);
    expect(parseUciDates('TBC')).toBeNull();
  });
  it('World Tour, női verseny jelölve, ciklokrossz-vk; egy hibás lekérés nem dönti el az egészet', async () => {
    const ctx = fixtureCtx('2026-12-12T10:00:00Z', [
      [/ROA&raceClass=2\.UWT/, 'uci_ROA_2UWT.json'],
      [/ROA&raceClass=1\.WWT/, 'uci_ROA_1WWT.json'],
      [/CRO&raceClass=CDM/, 'uci_CRO_CDM.json'],
      [/raceClass=CM|MTB|BMX|GRA/, 'uci_empty.json'],
    ]);
    const ev = await uci.run(ctx);
    const giro = ev.find((e) => e.name === "Giro d'Italia")!;
    expect(giro).toMatchObject({ sport: 'cycling', series: 'uci-road', startDate: '2027-05-08', endDate: '2027-05-30', country: 'ITA', featured: true });
    expect(ev.some((e) => e.name === 'Omloop Nieuwsblad (női)')).toBe(true);
    const cx = ev.find((e) => e.series === 'uci-cx' && /Antwerpen/.test(e.name))!;
    expect(cx.name).toBe('Cyclo-cross World Cup #4, Antwerpen');
    expect(new Set(ev.map((e) => e.id)).size).toBe(ev.length);
    await expect(uci.run(fixtureCtx('2026-12-12T10:00:00Z', []))).rejects.toThrow();
  });
});

describe('Öttusa (UIPM)', () => {
  it('csak felnőtt vk, vb, Eb, olimpia; a budapesti vb kiemelt; lapozás az üres oldalig', async () => {
    const ctx = fixtureCtx('2026-12-12T10:00:00Z', [
      [/page=0/, 'uipm_p0.html'],
      [/page=1/, 'uipm_p1.html'],
      [/page=2/, 'uci_empty.json'],
    ]);
    const ev = await uipm.run(ctx);
    const names = ev.map((e) => e.name);
    expect(names).toContain('Öttusa világkupa · Cairo');
    expect(names).toContain('Öttusa-világbajnokság · Budapest');
    expect(names.some((n) => /U1\d|Junior|Open|Games|Memorial/i.test(n))).toBe(false);
    expect(ev.find((e) => e.name === 'Öttusa-világbajnokság · Budapest')).toMatchObject({ sport: 'pentathlon', series: 'uipm', startDate: '2027-08-17', endDate: '2027-08-23', country: 'Hungary', featured: true });
  });
});

describe('Vívás (FIE)', () => {
  it('JSON-API: teljes szezon, csak felnőtt vk/GP/Eb/vb, helyszínenként egy verseny, magyar név', async () => {
    const ctx = fixtureCtx('2026-12-13T10:00:00Z', [[/fie\.org\/api\/fie\/competitions\?/, 'fie_competitions.json']]);
    const ev = await fie.run(ctx);
    expect(ctx.calls).toEqual(['https://fie.org/api/fie/competitions?level=S&fromDate=2026-11-29&pageSize=500']);
    const names = ev.map((e) => e.name);
    expect(ev).toHaveLength(23);
    expect(names).toContain('Tőr világkupa, női · Singapore');
    expect(names).toContain('Párbajtőr Grand Prix · Budapest');
    expect(names).toContain('Vívó-Európa-bajnokság');
    expect(names.some((n) => /Medellín|Astana|Cairo/.test(n) && !/világkupa|Grand Prix/.test(n))).toBe(false); // más kontinensbajnokság nem kell
    expect(ev.find((e) => e.name === 'Kard világkupa, férfi · Budapest')).toMatchObject({
      sport: 'fencing', series: 'fie', startDate: '2027-03-19', endDate: '2027-03-21', venue: 'Budapest', country: 'HUN', featured: true,
      sourceUrl: 'https://fie.org/competitions/2027/827',
    });
    expect(ev.find((e) => e.name === 'Vívó-világbajnokság · Tashkent')).toMatchObject({ startDate: '2027-07-20', endDate: '2027-07-28', featured: true });
    expect(ev.find((e) => e.name === 'Vívó-Európa-bajnokság')).toMatchObject({ venue: null, country: null, featured: true });
    expect(new Set(ev.map((e) => e.id)).size).toBe(ev.length);
  });
  it('junior, kadet, szatellit és nem európai kontinensbajnokság kimarad; egyéni + csapat egy verseny', () => {
    const base = { competitionId: 1, season: 2027, type: 'I', category: 'S', location: 'Budapest', federation: 'HUN', country: 'Hungary', startDate: '2027-03-19', endDate: '2027-03-20', weapon: 'S', gender: 'M' };
    expect(fieKind({ ...base, id: 1, name: 'Coupe du Monde', competitionCategory: 'A', category: 'J' })).toBeNull();
    expect(fieKind({ ...base, id: 1, name: 'Tournoi Satellite', competitionCategory: 'SA' })).toBeNull();
    expect(fieKind({ ...base, id: 1, name: 'Championnats Asiatiques', competitionCategory: 'CHZ' })).toBeNull();
    expect(fieKind({ ...base, id: 1, name: "Championnats d'Europe", competitionCategory: 'CHZ' })).toBe('ech');
    const g = groupFie([
      { ...base, id: 2, name: 'Coupe du Monde par équipes', competitionCategory: 'A', type: 'E', startDate: '2027-03-21', endDate: '2027-03-21' },
      { ...base, id: 1, name: 'Coupe du Monde', competitionCategory: 'A' },
    ]);
    expect(g).toHaveLength(1);
    expect(g[0]).toMatchObject({ start: '2027-03-19', end: '2027-03-21' });
    expect(fieNameHu(g[0]!)).toBe('Kard világkupa, férfi · Budapest');
  });
  it('TV-műsor: vívás és öttusa felismerve', () => {
    expect(classifyProgram('Vívás: Világkupa, Budapest')?.sport).toBe('fencing');
    expect(classifyProgram('Öttusa: Világkupa')?.sport).toBe('pentathlon');
  });
});
