import { describe, expect, it } from 'vitest';
import { psa, psaName, seasonSlugs } from '../shared/adapters/psa';
import { fixtureCtx } from './helpers';

// Fixture: valódi psasquashtour.com/wp-json válasz (2026-12-13).
describe('Squash (PSA)', () => {
  it('idények augusztustól', () => {
    expect(seasonSlugs(new Date('2026-12-13T00:00:00Z'))).toEqual(['2026-2027', '2027-2028']);
    expect(seasonSlugs(new Date('2027-07-31T00:00:00Z'))).toEqual(['2026-2027', '2027-2028']);
    expect(seasonSlugs(new Date('2027-08-01T00:00:00Z'))).toEqual(['2027-2028', '2028-2029']);
  });
  it('név szponzor és évszám nélkül', () => {
    expect(psaName('Sprott Tournament of Champions 2027 presented by Crowd Street')).toBe('Sprott Tournament of Champions');
    expect(psaName('US Open Squash Championships 2026 powered by Comcast Business')).toBe('US Open Squash Championships');
  });
  it('két lekérés; vb, Diamond, Platinum, Gold', async () => {
    const ctx = fixtureCtx('2026-12-13T00:00:00Z', [
      [/tournament-season\?/, 'psa_seasons.json'],
      [/tournament\?/, 'psa_tournaments.json'],
    ]);
    const ev = await psa.run(ctx);
    expect(ctx.calls).toHaveLength(2);
    expect(ev.find((e) => e.series === 'psa-champs')).toMatchObject({ name: 'Squash-világbajnokság · London', country: 'GBR', startDate: '2027-03-27', sport: 'squash' });
    expect(ev.find((e) => e.venue === 'Birmingham')).toMatchObject({ name: 'British Open (Diamond) · Birmingham', featured: true });
    expect(ev.find((e) => e.venue === 'Chicago')?.country).toBe('USA');
    expect(ev.every((e) => e.endDate! >= '2026-11-29')).toBe(true);
  });
});
