import { describe, expect, it } from 'vitest';
import { sailgp } from '../shared/adapters/sailgp';
import { fixtureCtx } from './helpers';

// Fixture: valódi sailgp.com/races/ (2026-12-13).
describe('Vitorlázás (SailGP)', () => {
  it('a 2027-es idény 13 futama', async () => {
    const ctx = fixtureCtx('2026-12-13T00:00:00Z', [[/sailgp\.com\/races/, 'sailgp_races.html']]);
    const ev = await sailgp.run(ctx);
    expect(ev).toHaveLength(13);
    expect(ev[0]).toMatchObject({ name: 'SailGP · Hong Kong', startDate: '2027-01-23', endDate: '2027-01-24', country: 'HKG', sport: 'sailing' });
    expect(ev.find((e) => e.venue === 'Sassnitz')?.country).toBe('GER');
    expect(ev.at(-1)).toMatchObject({ name: 'SailGP, nagydöntő', venue: null, featured: true, startDate: '2027-11-27' });
    expect(new Set(ev.map((e) => e.id)).size).toBe(13);
  });
  it('üres oldal hiba', async () => {
    const ctx = fixtureCtx('2026-12-13T00:00:00Z', []);
    await expect(sailgp.run({ ...ctx, fetchText: async () => '<html></html>' })).rejects.toThrow();
  });
});
