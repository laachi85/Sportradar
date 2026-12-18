import { describe, expect, it } from 'vitest';
import { compShort, rowInfo } from '../src/lib/title';

// 12-18 Laachi: a listasor felső sora „Sportág · Verseny · Szakasz”, a sportág soha nem tűnhet el, a szervező rövidítése nem kell.
const two = [{ name: 'A' }, { name: 'B' }];
const ev = (series: string, sport: string, name: string, extra: Record<string, unknown> = {}) =>
  ({ id: 'x', series, sport, name, venue: null, participants: [], start: '2026-12-16T19:00:00Z', startDate: '2026-12-16', endDate: '2026-12-16', allDay: false, ...extra }) as never;

describe('listasor felső sora', () => {
  it('snooker: sportág, torna, kör; a WST rövidítés nélkül', () => {
    expect(rowInfo(ev('wst', 'snooker', 'Snooker: Scottish Open · 2. kör: Chris Wakelin – Tom Ford', { participants: two }))).toEqual({ sport: 'Snooker', comp: 'Scottish Open', stage: '2. kör' });
  });
  it('liga: forduló a szakasz', () => {
    expect(rowInfo(ev('seriea', 'soccer', '16. forduló: Lecce – Internazionale', { participants: two }))).toEqual({ sport: 'Labdarúgás', comp: 'Serie A', stage: '16. forduló' });
  });
  it('futam: a verseny a Világkupa, szakasz nincs', () => {
    expect(rowInfo(ev('ibsf', 'winter', 'Női szkeleton'))).toMatchObject({ comp: 'Világkupa', stage: '' });
  });
  it('a sportág neve sosem üres', () => {
    for (const e of [ev('wst', 'snooker', 'Snooker: Scottish Open · 2. kör: A – B', { participants: two }), ev('ibsf', 'winter', 'Női szkeleton'), ev('seriea', 'soccer', 'Lecce – Internazionale', { participants: two })])
      expect(rowInfo(e).sport).not.toBe('');
  });
});

describe('versenynév a sportág szava nélkül', () => {
  it('Női kézilabda Eb → Női Eb', () => expect(compShort('Női kézilabda Eb', 'Kézilabda')).toBe('Női Eb'));
  it('Darts-világbajnokság → Világbajnokság', () => expect(compShort('Darts-világbajnokság', 'Darts')).toBe('Világbajnokság'));
  it('ha csak a sportág neve volt, marad', () => expect(compShort('Kézilabda', 'Kézilabda')).toBe('Kézilabda'));
  it('rövid szó (Bob) nem töröl semmit', () => expect(compShort('Bob Világkupa', 'Bob, szkeleton')).toBe('Bob Világkupa'));
  it('más versenynév érintetlen', () => expect(compShort('Scottish Open', 'Snooker')).toBe('Scottish Open'));
});
