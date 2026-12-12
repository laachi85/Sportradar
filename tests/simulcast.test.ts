import { describe, expect, it } from 'vitest';
import { dropSimulcasts } from '../shared/catalog';
import type { Broadcast } from '../shared/types';

const b = (channel: string, start: string, eventId = 'e1'): Broadcast => ({
  eventId, channel, kind: 'tv', start, end: null, live: true, link: null, programTitle: 'x', source: 'porthu', checkedAt: start,
}) as unknown as Broadcast;

describe('Duna World = M4 Sport+ szimulcast', () => {
  it('a Duna World sor kimarad, ha ugyanaz az adás az M4 Sport+-on is szerepel', () => {
    const r = dropSimulcasts([b('M4 Sport+', '2026-12-12T13:20:00Z'), b('Duna World', '2026-12-12T13:20:00Z')]);
    expect(r.map((x) => x.channel)).toEqual(['M4 Sport+']);
  });
  it('csak Duna Worldön futó adás megmarad', () => {
    const r = dropSimulcasts([b('Duna World', '2026-12-14T18:20:00Z'), b('M4 Sport+', '2026-12-14T18:20:00Z', 'e2')]);
    expect(r).toHaveLength(2);
  });
  it('más időpontú M4 Sport+ adás nem nyeli el a Duna Worldöt', () => {
    const r = dropSimulcasts([b('Duna World', '2026-12-13T12:30:00Z'), b('M4 Sport+', '2026-12-13T13:00:00Z')]);
    expect(r).toHaveLength(2);
  });
});
