import { describe, expect, it } from 'vitest';
import { WRC_2027, wrc } from '../shared/adapters/wrc';

// Forrás: Laachi mentett wrc.com/en/calendar oldala (2026-12-13), 15 futam 2027-re.
describe('Rali-vb (WRC)', () => {
  it('15 futam, időrendben, lekérés nélkül', async () => {
    let calls = 0;
    const ev = await wrc.run({ now: new Date('2026-12-13T00:00:00Z'), fetchText: async () => { calls++; return ''; } });
    expect(calls).toBe(0);
    expect(ev).toHaveLength(15);
    expect(WRC_2027.map((r) => r.start)).toEqual([...WRC_2027.map((r) => r.start)].sort());
    expect(ev[0]).toMatchObject({ sport: 'motorsport', series: 'wrc', name: 'Rallye Monte-Carlo', startDate: '2027-01-21', endDate: '2027-01-24', country: 'MON', featured: true });
    expect(ev.find((e) => e.id === 'wrc:2027-finland')).toMatchObject({ startDate: '2027-07-29', endDate: '2027-08-01' });
  });
});
