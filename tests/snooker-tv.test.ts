import { describe, expect, it } from 'vitest';
import { tvWindowMatches } from '../src/lib/merge';
import type { SportEvent } from '../shared/types';

// Élő D1-adat, 2026-12-19: Scottish Open elődöntő 13:00 UTC-kor kezdődött, az Eurosport 1 13:59-től adja.
const ev = (o: Partial<SportEvent>): SportEvent =>
  ({ sport: 'snooker', series: 'wst', participants: [], source: 'wst', allDay: false, featured: true, status: 'live', venue: null, country: null, startDate: '2026-12-19', endDate: '2026-12-19', ...o }) as SportEvent;
const p = [{ name: 'Zhou Yuelong' }, { name: 'Pang Junxu' }];
const sf1 = ev({ id: 'wst:x:m:1', name: 'Scottish Open · elődöntő: Zhou Yuelong – Pang Junxu', start: '2026-12-19T13:00:00.000Z', participants: p });
const sf2 = ev({ id: 'wst:x:m:2', name: 'Scottish Open · elődöntő: John Higgins – Wu Yize', start: '2026-12-19T19:00:00.000Z', status: 'upcoming', participants: p });
const tv1 = ev({ id: 'porthu:a', source: 'porthu', featured: false, start: '2026-12-19T13:59:00.000Z', end: '2026-12-19T17:29:00.000Z' });
const tv2 = ev({ id: 'porthu:b', source: 'porthu', featured: false, start: '2026-12-19T19:59:00.000Z', end: '2026-12-19T22:30:00.000Z' });

describe('Snooker: az adás kezdetekor már zajló meccs (12-19)', () => {
  it('a délutáni és az esti adás is a saját elődöntőjét kapja', () => {
    expect(tvWindowMatches(tv1, [sf1, sf2]).map((m) => m.id)).toEqual(['wst:x:m:1']);
    expect(tvWindowMatches(tv2, [sf1, sf2]).map((m) => m.id)).toEqual(['wst:x:m:2']);
  });
  it('az élő forrás szerint még zajló meccs akkor is az adásé, ha a becsült hossz letelt', () => {
    const long = { ...sf1, start: '2026-12-19T10:00:00.000Z', live: { state: 'in' } } as SportEvent;
    expect(tvWindowMatches(tv1, [long])).toHaveLength(1);
    expect(tvWindowMatches(tv1, [{ ...long, live: { state: 'post' } } as SportEvent])).toHaveLength(0);
  });
});
