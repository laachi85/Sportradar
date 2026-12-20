import { describe, expect, it } from 'vitest';
import { spengler } from '../shared/adapters/spengler';
import { classifyProgram, matchBroadcasts, tvEvents, type TvProgram } from '../shared/adapters/porthu';
import { pairTvWithOfficial } from '../shared/pipeline';
import { BY_ID } from '../shared/follow';

// 12-13 Laachi: a Spengler-kupa saját sorral, kézi táblából; a TV-adás a meccshez párosul.
const NOW = new Date('2026-12-13T21:00:00Z');
const ctx = { now: NOW, fetchText: async () => { throw new Error('nincs lekérés'); } };
const prog = (p: Partial<TvProgram>): TvProgram => ({
  id: 'p', channelId: 'tvchannel-1', channel: 'Sport1', title: '', episode: null, live: true, repeat: false, url: null, start: '', end: null, ...p,
});

describe('Spengler-kupa', () => {
  it('11 meccs, percre pontos kezdés (CET), lekérés nélkül', async () => {
    const ev = await spengler.run(ctx);
    expect(ev).toHaveLength(11);
    expect(ev[0]).toMatchObject({
      id: 'spengler:2026-1', sport: 'hockey', series: 'spengler', start: '2026-12-26T14:10:00.000Z', allDay: false,
      name: 'Spengler-kupa · Torriani-csoport: SCL Tigers – Adler Mannheim', venue: 'Eisstadion Davos', country: 'SUI',
    });
    expect(ev[0]!.participants.map((p) => p.name)).toEqual(['SCL Tigers', 'Adler Mannheim']);
    expect(ev[1]!.start).toBe('2026-12-26T19:15:00.000Z');
    const final = ev.find((e) => e.id === 'spengler:2026-11')!;
    expect(final).toMatchObject({ start: '2026-12-31T11:10:00.000Z', featured: true, participants: [] });
    expect(final.name).toBe('Spengler-kupa · Döntő: a 9. meccs győztese – a 10. meccs győztese');
  });

  it('a lejátszott kiadás két hét után kimarad', async () => {
    expect(await spengler.run({ ...ctx, now: new Date('2027-01-20T00:00:00Z') })).toHaveLength(0);
  });

  it('a TV-adás a meccshez kerül, csapatnév-eltérésnél és helyőrzős meccsnél is; nem lesz külön TV-esemény', async () => {
    expect(classifyProgram('Jégkorong: Spengler-kupa')).toMatchObject({ sport: 'hockey', series: 'spengler' });
    const official = await spengler.run(ctx);
    const programs = [
      // 1. meccs: a műsor „Langnau”-t ír, a tábla „SCL Tigers”-t.
      prog({ id: 'a', title: 'Jégkorong: Spengler-kupa', episode: 'Langnau - Adler Mannheim', start: '2026-12-26T14:00:00.000Z', end: '2026-12-26T16:45:00.000Z' }),
      // Elődöntő: a táblában még helyőrző áll.
      prog({ id: 'b', title: 'Jégkorong: Spengler-kupa', episode: 'Elődöntő', start: '2026-12-30T19:05:00.000Z', end: '2026-12-30T21:45:00.000Z' }),
    ];
    const tv = tvEvents(programs, NOW);
    const all = [...official, ...tv];
    const r = pairTvWithOfficial(all, [], matchBroadcasts(all, programs, NOW));
    expect(r.events.some((e) => e.source === 'porthu')).toBe(false);
    expect(r.broadcasts.map((b) => b.eventId).sort()).toEqual(['spengler:2026-1', 'spengler:2026-10']);
  });

  it('a Követésben a jégkorong alatt, a vb után, az NHL előtt', () => {
    const hockey = BY_ID.get('hockey')!;
    // 12-19: utána a livescore-ligák
    expect(hockey.lg.map((l) => l.label).slice(0, 9)).toEqual(['Erste Liga', 'Magyar Kupa', 'Világbajnokság', 'U20-as világbajnokság', 'Női világbajnokság', 'Válogatott tornák', 'Bajnokok Ligája', 'Spengler-kupa', 'NHL']);
  });
});
