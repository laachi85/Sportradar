import { describe, expect, it } from 'vitest';
import type { SportEvent } from '../shared/types';
import { reconcile, type StoredEvent } from '../shared/reconcile';
import { liveState, nextStart } from '../src/lib/ui';
import { pickToday } from '../src/lib/today';

// 12-19 Laachi képe: tesztmeccs 21:40-kor „élő” a 3 nappal korábbi kezdéssel; a kimaradt BBL meccsei „Elmarad”.
const test2: SportEvent = {
  id: 'espn:cricket:1', sport: 'cricket', series: 'cricket-intl', name: '2. tesztmeccs: Ausztrália – Új-Zéland',
  start: '2026-12-17T00:30:00Z', end: '2026-12-22T12:00:00Z', allDay: false, startDate: '2026-12-17', endDate: '2026-12-22',
  venue: null, country: null, participants: [{ name: 'Ausztrália' }, { name: 'Új-Zéland' }], status: 'live', featured: false,
  source: 'espn', sourceUrl: null, fetchedAt: '2026-12-19T00:00:00Z', dedupeKey: 'x',
} as SportEvent;
const at = (iso: string) => Date.parse(iso);

describe('Krikett-tesztmeccs napi szakaszai', () => {
  it('élő csak a napi játék alatt, este a következő napra vár', () => {
    expect(liveState(test2, at('2026-12-19T03:00:00Z'), '2026-12-19')).toBe('live');
    expect(liveState(test2, at('2026-12-19T20:40:00Z'), '2026-12-19')).toBe('upcoming');
    expect(nextStart(test2, at('2026-12-19T20:40:00Z'))).toBe('2026-12-20T00:30:00.000Z');
    expect(liveState(test2, at('2026-12-22T20:00:00Z'), '2026-12-22')).toBe('finished');
  });
  it('a Ma még listában a mai játéknap szerint', () => {
    const evening = pickToday([test2], at('2026-12-19T20:40:00Z'), '2026-12-19');
    expect(evening.rest).toHaveLength(0);
    expect(evening.finished.map((e) => e.id)).toEqual([test2.id]);
    // Másnap 00:10-kor (budapesti idő 01:10) a 01:30-as kezdés a következők között.
    const night = pickToday([test2], at('2026-12-20T00:10:00Z'), '2026-12-20');
    expect(night.rest.map((e) => e.id)).toEqual([test2.id]);
  });
});

describe('Részleges krikett-forrás', () => {
  it('a le nem kért sorozat jövőbeli meccse nem lesz „Elmarad”', () => {
    const old: StoredEvent = { ...test2, id: 'espn:cricket:9', start: '2026-12-20T08:15:00Z', end: null, status: 'upcoming', runKey: 'espn-cricket', firstSeen: '', updatedAt: '', missCount: 1 } as StoredEvent;
    const out = reconcile({ now: new Date('2026-12-19T12:00:00Z'), existing: [old], okRunKeys: new Set(['espn-cricket']), kept: [], rawIds: new Set() });
    expect(out.upserts).toHaveLength(0);
    expect(out.changes).toHaveLength(0);
  });
});

import { labelOf, shortLabel } from '../src/lib/live';
describe('Rögbi élő felirat', () => {
  it('az ESPN álló órája („1\'”) helyett a félidő', () => {
    expect(labelOf('rugby', { clock: 0, displayClock: "1'", period: 2, type: { name: 'STATUS_SECOND_HALF', state: 'in' } })).toBe('2. félidő');
    expect(labelOf('rugby', { clock: 0, displayClock: "1'", period: 1, type: { name: 'STATUS_FIRST_HALF', state: 'in' } })).toBe('1. félidő');
    expect(labelOf('rugby', { clock: 1620, displayClock: "27'", period: 1, type: { name: 'STATUS_FIRST_HALF', state: 'in' } })).toBe("27'");
    expect(shortLabel('2. félidő')).toBe('2. fi.');
  });
});
