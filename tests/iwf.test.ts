import { describe, expect, it } from 'vitest';
import { iwf, IWF_2027 } from '../shared/adapters/iwf';
import { fixtureCtx } from './helpers';

describe('Súlyemelés (IWF 2027, kézzel átvéve)', () => {
  it('Eb Antalyában, vb Jerevánban (bizonytalan dátum a névben); nincs lekérés', async () => {
    const ctx = fixtureCtx('2026-12-13T00:00:00Z', []);
    const ev = await iwf.run(ctx);
    expect(ctx.calls).toEqual([]);
    expect(ev.find((e) => e.id === 'iwf:2027-eb')).toMatchObject({ startDate: '2027-04-11', endDate: '2027-04-18', country: 'TUR', featured: true, sport: 'weightlifting' });
    expect(ev.find((e) => e.id === 'iwf:2027-vb')?.name).toContain('pontos dátum később');
    expect(ev).toHaveLength(IWF_2027.length);
  });
  it('minden sor érvényes', () => {
    for (const r of IWF_2027) expect(r.start <= r.end && r.start.startsWith('2027-'), r.id).toBe(true);
  });
});
