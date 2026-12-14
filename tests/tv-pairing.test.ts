import { describe, expect, it } from 'vitest';
import { dayEvent, timedEvent } from '../shared/adapters/common';
import { classifyProgram, matchBroadcasts, tvEvents, type TvProgram } from '../shared/adapters/porthu';
import { ehfTimeUnknown } from '../shared/adapters/handball-basket-hun';
import { pairTvWithOfficial } from '../shared/pipeline';
import type { SportEvent } from '../shared/types';

// 12-13 Laachi: nagy meccsek adása külön „Egyéb TV-közvetítések” sorban jelent meg a hivatalos meccs helyett.
const NOW = new Date('2026-12-13T20:00:00Z');
// A port.hu-feldolgozó ISO-időt ad (parsePortHu).
const iso = (s: string | null | undefined) => (s ? new Date(s).toISOString() : null);
const prog = (p: Partial<TvProgram>): TvProgram => ({
  id: 'p', channelId: 'tvchannel-1', channel: 'M4 Sport', title: '', episode: null, live: true, repeat: false, url: null, ...p, start: iso(p.start)!, end: iso(p.end),
});
const ehf = (id: string, home: string, away: string, start: string, stage = 'Középdöntő, I. csoport') =>
  timedEvent(
    { id, sport: 'handball', series: 'ehf', name: `Női kézilabda Eb · ${stage}: ${home} – ${away}`, start, end: null, participants: [{ name: home }, { name: away }], source: 'ehf', fetchedAt: '', assumeMinutes: 100 },
    NOW,
  );
const run = (programs: TvProgram[], official: SportEvent[]) => {
  const tv = tvEvents(programs, NOW);
  const all = [...official, ...tv];
  return pairTvWithOfficial(all, [], matchBroadcasts(all, programs, NOW));
};

describe('TV-adás párosítása a hivatalos meccshez', () => {
  it('a késve (egy órával a kezdés után) induló, csapatnevekkel párosított adás nem ad külön TV-eseményt', () => {
    const p = prog({ title: 'Női kézilabda Európa-bajnokság', episode: 'Norvégia - Spanyolország középdöntő mérkőzés', start: '2026-12-14T17:30:00Z', end: '2026-12-14T18:00:00Z' });
    const ns = ehf('ehf:45', 'Norway', 'Spain', '2026-12-14T16:30:00Z');
    const r = run([p], [ns]);
    expect(r.events.map((e) => e.id)).toEqual(['ehf:45']);
    expect(r.broadcasts.map((b) => b.eventId)).toEqual(['ehf:45']);
  });

  it('csapatnév nélküli Eb-adás az egyetlen éppen zajló meccshez kerül', () => {
    const p = prog({ title: 'Női kézilabda Európa-bajnokság', episode: 'Középdöntő mérkőzés', start: '2026-12-16T20:45:00Z', end: '2026-12-16T21:15:00Z' });
    const ps = ehf('ehf:60', 'Poland', 'Sweden', '2026-12-16T19:30:00Z', 'Középdöntő, II. csoport');
    const nl = ehf('ehf:58', 'Netherlands', 'Germany', '2026-12-16T17:00:00Z', 'Középdöntő, II. csoport');
    const r = run([p], [ps, nl]);
    expect(r.events.some((e) => e.source === 'porthu')).toBe(false);
    expect(r.broadcasts).toMatchObject([{ eventId: 'ehf:60', channel: 'M4 Sport', start: '2026-12-16T20:45:00.000Z' }]);
  });

  it('két egyidejű jelöltnél a csapatnév nélküli adás marad, de a hivatalos sorozatban', () => {
    const p = prog({ title: 'Női kézilabda Európa-bajnokság', episode: 'Középdöntő mérkőzés', start: '2026-12-16T19:30:00Z' });
    const a = ehf('ehf:1', 'Poland', 'Sweden', '2026-12-16T19:30:00Z');
    const b = ehf('ehf:2', 'Croatia', 'France', '2026-12-16T19:30:00Z');
    const r = run([p], [a, b]);
    const tv = r.events.filter((e) => e.source === 'porthu');
    expect(tv).toHaveLength(1);
    expect(tv[0]!.series).toBe('ehf');
  });

  it('időpont nélküli, kitöltetlen párosítású elődöntőhöz nem kötünk adást (csak mindkét csapat nevével)', () => {
    const sf1 = dayEvent({ id: 'ehf:61', sport: 'handball', series: 'ehf', name: 'Női kézilabda Eb · Elődöntő: MR 1. I – MR 2. II', startDate: '2026-12-18', endDate: '2026-12-18', participants: [{ name: 'MR 1. I' }, { name: 'MR 2. II' }], source: 'ehf', fetchedAt: '' }, NOW);
    const sf2 = { ...sf1, id: 'ehf:62', name: 'Női kézilabda Eb · Elődöntő: MR 2. I – MR 1. II' };
    const p1 = prog({ title: 'Női kézilabda Európa-bajnokság', episode: '1. elődöntő mérkőzés', start: '2026-12-18T16:30:00Z' });
    const p5 = prog({ title: 'Női kézilabda Európa-bajnokság', episode: 'Mérkőzés az 5. helyért', start: '2026-12-18T13:45:00Z' });
    const r = run([p1, p5], [sf1, sf2]);
    expect(r.broadcasts.filter((b) => b.eventId.startsWith('ehf:'))).toEqual([]);
    expect(r.events.filter((e) => e.source === 'porthu').map((e) => e.series)).toEqual(['ehf', 'ehf']);
    // Időpont nélküli NB I-meccs: mindkét csapat neve a műsorban → párosul, és nincs külön TV-esemény.
    const nb1 = dayEvent({ id: 'mlsz:1', sport: 'soccer', series: 'hun-nb1', name: '18. forduló: Újpest FC – Ferencvárosi TC', startDate: '2026-12-19', endDate: '2026-12-19', participants: [{ name: 'Újpest FC' }, { name: 'Ferencvárosi TC' }], source: 'mlsz', fetchedAt: '' }, NOW);
    const pn = prog({ title: 'OTP Bank Liga', episode: 'Újpest FC - Ferencvárosi TC mérkőzés', start: '2026-12-19T17:30:00Z' });
    const r2 = run([pn], [nb1]);
    expect(r2.events.map((e) => e.id)).toEqual(['mlsz:1']);
    expect(r2.broadcasts.map((b) => b.eventId)).toEqual(['mlsz:1']);
  });

  it('a nagy nemzetközi tornák adása a hivatalos sorozatba kerül, a többi az Egyéb TV-be', () => {
    expect(classifyProgram('Röplabda: Bajnokok Ligája férfiak')).toEqual({ sport: 'volleyball', tvSeries: 'cev-cl' });
    expect(classifyProgram('Női kézilabda Európa-bajnokság')).toEqual({ sport: 'handball', tvSeries: 'ehf' });
    expect(classifyProgram('Kézilabda: Bajnokok Ligája')).toEqual({ sport: 'handball', tvSeries: 'ehf' });
    expect(classifyProgram('Kézilabda: Német bajnokság')).toEqual({ sport: 'handball', tvSeries: 'hbl' });
    expect(classifyProgram('Röplabda, TippmixPro Női Extraliga')).toEqual({ sport: 'volleyball' });
  });

  it('EHF: a hajnali „01:00” ki nem írt kezdést jelent', () => {
    expect(ehfTimeUnknown('01:00')).toBe(true);
    expect(ehfTimeUnknown('00:00')).toBe(true);
    expect(ehfTimeUnknown('18:00')).toBe(false);
  });

  it('többnapos verseny (Skót Open) adása a verseny sorozatába kerül, de TV-eseményként marad a napi kezdéssel', () => {
    const wst = dayEvent({ id: 'wst:1', sport: 'snooker', series: 'wst', name: 'Snooker: Scottish Open', startDate: '2026-12-14', endDate: '2026-12-20', venue: 'Edinburgh', source: 'wst', fetchedAt: '' }, NOW);
    const p = prog({ channel: 'Eurosport 1', title: 'Snooker: Skót Open', episode: 'Elődöntő', start: '2026-12-19T13:00:00Z' });
    const p2 = p;
    const r = run([p2], [wst]);
    const tv = r.events.find((e) => e.source === 'porthu')!;
    expect(tv.series).toBe('wst');
    expect(tv.venue).toBe('Edinburgh');
    const other = run([prog({ title: 'Snooker: Shoot Out', start: '2026-12-22T13:00:00Z' })], [wst]);
    expect(other.events.find((e) => e.source === 'porthu')!.series).toBe('snooker-tv');
  });
});

// 12-14 Laachi: a női BL Vasas Óbuda–Levallois kétszer jelent meg: a hivatalos (API-Sports, 18:30, TV nélkül) és a port.hu
// adásából készült TV-esemény (18:15, Match4). A port.hu a címbe tévesen „férfiak”-at írt, a hivatalos név „Női…”, ezért
// a nem-ellenőrzés minden párosítást megakadályozott.
describe('Röpi BL: téves nem a TV-címben', () => {
  const vasas = timedEvent(
    { id: 'apisports:volleyball:211653', sport: 'volleyball', series: 'cev-cl', name: 'Női Bajnokok Ligája · 3. forduló: Vasas – Levallois Paris SC', start: '2026-12-15T17:30:00Z', end: null, participants: [{ name: 'Vasas' }, { name: 'Levallois Paris SC' }], source: 'apisports', fetchedAt: '' },
    NOW,
  );
  const p = prog({ channel: 'Match4', title: 'Röplabda: Bajnokok Ligája férfiak', episode: '3. forduló: Vasas Óbuda - Levallois Paris', start: '2026-12-15T17:15:00Z', end: '2026-12-15T19:30:00Z' });

  it('mindkét csapatnév egyezik: az adás a hivatalos meccshez kerül, nincs külön TV-esemény', () => {
    const r = run([p], [vasas]);
    expect(r.events.map((e) => e.id)).toEqual(['apisports:volleyball:211653']);
    expect(r.broadcasts).toMatchObject([{ eventId: 'apisports:volleyball:211653', channel: 'Match4' }]);
  });

  it('ha a csapatnevek nem egyeznek, a nem továbbra is kizár (női meccshez nem kötünk férfiadást)', () => {
    const other = { ...vasas, id: 'x', name: 'Női Bajnokok Ligája · 3. forduló: Fenerbahçe – Conegliano', participants: [{ name: 'Fenerbahçe' }, { name: 'Conegliano' }] };
    const p2 = prog({ channel: 'Match4', title: 'Röplabda: Bajnokok Ligája férfiak', episode: '3. forduló', start: '2026-12-15T17:15:00Z', end: '2026-12-15T19:30:00Z' });
    const r = run([p2], [other]);
    expect(r.broadcasts.filter((b) => b.eventId === 'x')).toEqual([]);
  });
});
