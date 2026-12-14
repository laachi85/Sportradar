import { describe, expect, it } from 'vitest';
import { pairTvWithOfficial, tvEventRedundant } from '../shared/pipeline';
import type { SportEvent } from '../shared/types';

// Élő D1-adat, 2026-12-14: a PDC-vb (pdc:10873) esti meccse 19:15 UTC-kor kezdődik, a Sport1 19:00-tól adja a „4. napot”.
const ev = (o: Partial<SportEvent>): SportEvent =>
  ({ sport: 'darts', series: 'pdc', participants: [], source: 'pdc', allDay: false, featured: false, status: 'upcoming', venue: null, country: null, ...o }) as SportEvent;
const wc = ev({ id: 'pdc:10873', name: 'Darts-világbajnokság', start: '2026-12-10T23:00:00.000Z', startDate: '2026-12-11', endDate: '2027-01-03', allDay: true, venue: 'Alexandra Palace' });
const match = ev({
  id: 'pdc:10873:m:518539',
  name: 'Darts-világbajnokság · legjobb 128: Kim Huybrechts – Haruki Muramatsu',
  start: '2026-12-14T19:15:00.000Z',
  startDate: '2026-12-14',
  endDate: '2026-12-14',
  participants: [{ name: 'Kim Huybrechts' }, { name: 'Haruki Muramatsu' }],
});
const tv = ev({ id: 'porthu:x', source: 'porthu', series: 'darts-tv', name: 'Darts: PDC Világbajnokság – 4. nap', start: '2026-12-14T19:00:00.000Z', end: '2026-12-14T23:00:00.000Z', startDate: '2026-12-14', endDate: '2026-12-14' });

describe('Darts a Sport1-en (12-14)', () => {
  it('a vb rejtett meccse nem viszi el a napi adást', () => {
    expect(tvEventRedundant(match, tv)).toBe(false);
  });
  it('a kiemelt (látható) meccs és a párosítás-című adás viselkedése nem változik', () => {
    expect(tvEventRedundant({ ...match, featured: true }, tv)).toBe(true);
    expect(tvEventRedundant(match, { ...tv, name: 'Darts: PDC Világbajnokság – Kim Huybrechts - Haruki Muramatsu' })).toBe(true);
  });
  it('a napi adás a vb sorozatába kerül, és megmarad TV-eseménynek', () => {
    const b = { eventId: 'pdc:10873', channel: 'Sport1', kind: 'tv', start: tv.start, end: tv.end, live: true, link: null, programTitle: tv.name, source: 'porthu', checkedAt: '' } as never;
    const out = pairTvWithOfficial([tv], [wc, match], [b]);
    expect(out.events).toHaveLength(1);
    expect(out.events[0]).toMatchObject({ id: 'porthu:x', series: 'pdc' });
  });
});

describe('Párosítások a közvetítés kártyáján (12-14)', () => {
  it('csak az adás idejére eső meccsek (15 perccel előtte kezdve)', async () => {
    const { tvWindowMatches } = await import('../src/lib/merge');
    const m = (id: string, start: string) => ({ ...match, id: `pdc:10873:m:${id}`, start });
    const list = [m('a', '2026-12-14T13:45:00.000Z'), m('b', '2026-12-14T18:50:00.000Z'), m('c', '2026-12-14T19:15:00.000Z'), m('d', '2026-12-14T22:15:00.000Z'), m('e', '2026-12-14T23:00:00.000Z')];
    expect(tvWindowMatches(tv, list).map((x) => x.id.slice(-1))).toEqual(['b', 'c', 'd']);
  });
});
