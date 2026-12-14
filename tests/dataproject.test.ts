import { describe, expect, it } from 'vitest';
import { dataproject, isApiSportsHunVolleyDuplicate, parseDataprojectMatches, titleVenue } from '../shared/adapters/dataproject';
import { ADAPTER_GROUPS } from '../shared/pipeline';
import { SERIES_STREAM } from '../shared/catalog';
import type { SportEvent } from '../shared/types';
import { fixture, fixtureCtx } from './helpers';

// Valódi lap (2026-12-13, hvf-web.dataproject.com/CompetitionMatches.aspx?ID=66, férfi Magyar Kupa), a meccslistára vágva.
describe('MRSZ DataProject: röpi Extraliga és Magyar Kupa', () => {
  it('lejátszott és jövőbeli meccs: idő, csarnok, csapatok, szettek', () => {
    const ms = parseDataprojectMatches(fixture('dataproject_66.html'));
    expect(ms).toHaveLength(9);
    expect(ms[0]).toMatchObject({ date: '2026-11-11', time: '20:00', home: 'DÁG KÖZSÉGI SPORTEGYESÜLET', away: 'MEAFC-Peka Bau', setsHome: 0, setsAway: 3, matchId: '4196' });
    const kap = ms.find((m) => m.date === '2027-01-10');
    expect(kap).toMatchObject({ time: '17:00', home: 'Fino Kaposvár', away: 'MEAFC-Peka Bau', venue: 'Kaposvár Aréna', setsHome: 0, setsAway: 0 });
  });
  it('csarnoknév: csupa nagybetűből szokásos írásmód', () => {
    expect(titleVenue('MÁV ELŐRE VOLLEYBALL CENTER')).toBe('Máv Előre Volleyball Center');
    expect(titleVenue('Kaposvár Aréna')).toBe('Kaposvár Aréna');
  });
  it('adapter: 4 lap, helyi idő → UTC, lejátszott = befejezett, sorozat és név', async () => {
    const ctx = fixtureCtx('2026-12-13T10:00:00Z', [
      [/ID=66$/, 'dataproject_66.html'],
      [/ID=(64|68|70)$/, 'dataproject_68.html'],
    ]);
    const evs = await dataproject.run(ctx);
    expect(ctx.calls).toHaveLength(4);
    expect(evs).toHaveLength(9);
    const e = evs.find((x) => x.startDate === '2027-01-10')!;
    expect(e).toMatchObject({ sport: 'volleyball', series: 'hun-vb-men', name: 'Magyar Kupa · Negyeddöntő: Fino Kaposvár – MEAFC-Peka Bau', start: '2027-01-10T16:00:00.000Z', status: 'upcoming', country: 'HUN', source: 'dataproject' });
    expect(evs.find((x) => x.startDate === '2026-11-11')!.status).toBe('finished');
    expect(e.sourceUrl).toBe('https://hvf-web.dataproject.com/MatchStatistics.aspx?mID=4268&ID=66');
  });
  it('ha egyik lapon sincs meccs, hiba (a tárolt meccsek maradnak)', async () => {
    const ctx = fixtureCtx('2026-12-13T10:00:00Z', [[/ID=\d+$/, 'dataproject_68.html']]);
    await expect(dataproject.run(ctx)).rejects.toThrow(/sincs meccs/);
  });
  it('az 5. csoportban fut (12-13 óta), és a röpi-stream a hunvolley.tv', () => {
    expect(ADAPTER_GROUPS[4]).toContain('dataproject');
    expect(SERIES_STREAM['hun-vb-women']?.url).toBe('https://hunvolley.tv/');
  });
  it('API-Sports magyar röpimeccse ugyanarra az időre: duplikátum', () => {
    const ev = (source: SportEvent['source'], series: string, start: string) => ({ source, series, start }) as SportEvent;
    const dp = [ev('dataproject', 'hun-vb-women', '2026-12-13T16:00:00.000Z')];
    expect(isApiSportsHunVolleyDuplicate(ev('apisports', 'hun-vb-women', '2026-12-13T16:00:00+00:00'), dp)).toBe(true);
    expect(isApiSportsHunVolleyDuplicate(ev('apisports', 'hun-vb-men', '2026-12-13T16:00:00+00:00'), dp)).toBe(false);
    expect(isApiSportsHunVolleyDuplicate(ev('apisports', 'cev-cl', '2026-12-13T16:00:00+00:00'), dp)).toBe(false);
  });
  // 12-14 Laachi: „Győr – TFSE” (API-Sports, férfi MK negyeddöntő, 12-15 19:15) a szövetség menetrendjében nincs
  // (a férfi MK negyeddöntőjében csak MEAFC–Kaposvár, a női MK-ban Győr nem szerepel), és a 12-13-i KNRC–SZBBRA is
  // a KHG KNRC–Szent Benedek RA mellett maradt. Ha a szövetségi menetrend az adott sorozatban ad meccset, az API-Sports
  // magyar röpimeccse más időpontban sem kell (a DataProject a teljes idényt adja).
  it('API-Sports magyar röpimeccse más időpontban is felesleges, ha a sorozatban van szövetségi menetrend', () => {
    const ev = (source: SportEvent['source'], series: string, start: string) => ({ source, series, start }) as SportEvent;
    const dp = [ev('dataproject', 'hun-vb-men', '2026-12-15T17:00:00.000Z')];
    expect(isApiSportsHunVolleyDuplicate(ev('apisports', 'hun-vb-men', '2026-12-15T18:15:00+00:00'), dp)).toBe(true);
    // A másik sorozatban (női) nincs szövetségi meccs: ott az API-Sports marad tartaléknak.
    expect(isApiSportsHunVolleyDuplicate(ev('apisports', 'hun-vb-women', '2026-12-15T18:15:00+00:00'), dp)).toBe(false);
  });
});
