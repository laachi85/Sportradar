import { describe, expect, it } from 'vitest';
import { BWF_2027, bwf } from '../shared/adapters/bwf';
import { fixtureCtx } from './helpers';

describe('Tollaslabda (BWF, mentett naptárból)', () => {
  it('nincs lekérés; a 2027-es tábla teljes', async () => {
    const ctx = fixtureCtx('2026-12-13T00:00:00Z', []);
    const ev = await bwf.run(ctx);
    expect(ctx.calls).toEqual([]);
    expect(ev).toHaveLength(BWF_2027.length);
    expect(BWF_2027.filter((r) => /Super 1000/.test(r.name))).toHaveLength(5);
    expect(ev.find((e) => e.name.startsWith('Tollaslabda-világbajnokság'))).toMatchObject({ startDate: '2027-07-14', endDate: '2027-07-25', venue: 'Mississauga', country: 'CAN', featured: true, sport: 'badminton' });
    expect(ev.find((e) => e.venue === 'Budapest')).toMatchObject({ series: 'bwf-hun', featured: true });
  });
  it('helyszín nélküli tétel neve nem kap „·” végződést', async () => {
    const ev = await bwf.run(fixtureCtx('2026-12-13T00:00:00Z', []));
    expect(ev.find((e) => e.id === 'bwf:5984')?.name).toBe('BWF World Tour Finals');
  });
  it('dátumok rendben', () => {
    for (const r of BWF_2027) expect(r.end >= r.start && /^2027-\d\d-\d\d$/.test(r.start)).toBe(true);
  });
});
