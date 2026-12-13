import { describe, expect, it } from 'vitest';
import { WT_2027, wt } from '../shared/adapters/wt';
import { fixtureCtx } from './helpers';

describe('Taekwondo (World Taekwondo, mentett naptárból)', () => {
  it('nincs lekérés; vb, GP, Eb', async () => {
    const ctx = fixtureCtx('2026-12-13T00:00:00Z', []);
    const ev = await wt.run(ctx);
    expect(ctx.calls).toEqual([]);
    expect(ev).toHaveLength(WT_2027.length);
    expect(ev.find((e) => e.series === 'tkd-champs' && e.venue)).toMatchObject({ name: 'Taekwondo-világbajnokság · Asztana', startDate: '2027-07-07', endDate: '2027-07-13', country: 'KAZ', sport: 'taekwondo' });
    expect(ev.find((e) => e.id === 'wt:2027-eb-owc')?.name).toBe('Taekwondo Európa-bajnokság (olimpiai súlycsoportok, helyszín később)');
  });
  it('dátumok rendben, egyedi azonosítók', () => {
    for (const r of WT_2027) expect(r.end >= r.start && /^2027-\d\d-\d\d$/.test(r.start)).toBe(true);
    expect(new Set(WT_2027.map((r) => r.id)).size).toBe(WT_2027.length);
  });
});
