import { describe, expect, it } from 'vitest';
import { reconcile, type StoredEvent } from '../shared/reconcile';
import type { SportEvent } from '../shared/types';

const now = new Date('2026-12-13T18:07:00Z');
const ev: SportEvent = {
  id: 'espn:epl:1', sport: 'soccer', series: 'epl', name: 'A – B', start: '2026-12-20T15:00:00Z', end: null, allDay: false,
  startDate: '2026-12-20', endDate: '2026-12-20', venue: null, country: null, participants: [{ name: 'A' }, { name: 'B' }],
  status: 'upcoming', featured: false, source: 'espn', sourceUrl: null, fetchedAt: '2026-12-13T17:07:00Z', dedupeKey: 'k',
};
const stored: StoredEvent = { ...ev, runKey: 'espn-epl', firstSeen: '2026-12-13T01:00:00Z', updatedAt: '2026-12-13T01:00:00Z', missCount: 0 };
const run = (event: SportEvent, runKey = 'espn-epl') =>
  reconcile({ now, existing: [stored], okRunKeys: new Set(['espn-epl']), kept: [{ event, runKey }], rawIds: new Set([event.id]) });

describe('reconcile: D1-írás csak változáskor', () => {
  it('a puszta újralekérés (új fetchedAt) nem ír', () => {
    expect(run({ ...ev, fetchedAt: now.toISOString() }).upserts).toHaveLength(0);
  });
  it('a résztvevő vagy a forrás-link változása ír', () => {
    expect(run({ ...ev, participants: [{ name: 'A', logo: 'x' }, { name: 'B' }] }).upserts).toHaveLength(1);
    expect(run({ ...ev, sourceUrl: 'https://x' }).upserts).toHaveLength(1);
  });
  it('a futáskulcs változása ír', () => {
    expect(run(ev, 'espn').upserts).toHaveLength(1);
  });
});
