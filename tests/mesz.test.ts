import { describe, expect, it } from 'vitest';
import { mesz, MESZ_2027 } from '../shared/adapters/mesz';
import { fixtureCtx } from './helpers';

describe('Evezés (MESZ 2027-es PDF-ből átvéve)', () => {
  it('felnőtt vb Luzernben, Eb Bledben, kiemelve; nincs lekérés', async () => {
    const ctx = fixtureCtx('2026-12-13T00:00:00Z', []);
    const ev = await mesz.run(ctx);
    expect(ctx.calls).toEqual([]);
    expect(ev.find((e) => e.id === 'mesz:2027-vb')).toMatchObject({ startDate: '2027-08-23', endDate: '2027-08-29', venue: 'Luzern', country: 'SUI', featured: true, sport: 'rowing' });
    expect(ev.find((e) => e.id === 'mesz:2027-eb')).toMatchObject({ venue: 'Bled', featured: true });
    expect(ev).toHaveLength(MESZ_2027.length);
  });
  it('a lezajlott versenyek kimaradnak', async () => {
    const ev = await mesz.run(fixtureCtx('2027-08-01T00:00:00Z', []));
    expect(ev.some((e) => e.id === 'mesz:2027-eb')).toBe(false);
    expect(ev.some((e) => e.id === 'mesz:2027-vb')).toBe(true);
  });
  it('minden sor érvényes: kezdet ≤ vég, 2027', () => {
    for (const r of MESZ_2027) {
      expect(r.start <= r.end, r.id).toBe(true);
      expect(r.start.startsWith('2027-'), r.id).toBe(true);
    }
  });
});
