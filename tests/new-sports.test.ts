import { describe, expect, it } from 'vitest';
import { ijf } from '../shared/adapters/ijf';
import { ESPN_LEAGUES, makeEspnLeague } from '../shared/adapters/espn';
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
    const derby = ev.find((e) => e.name === 'Újpest FC – Ferencvárosi TC');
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
  });
});

describe('Euroliga', () => {
  it('a közeli meccsek, UTC-ben', async () => {
    const ev = await euroleague.run(fixtureCtx('2026-12-12T12:00:00Z', [[/euroleague-feeds/, 'euroleague_games.json']]));
    expect(ev.length).toBeGreaterThan(10);
    expect(ev.every((e) => e.sport === 'basketball' && e.name.includes(' – '))).toBe(true);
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
