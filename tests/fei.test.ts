import { describe, expect, it } from 'vitest';
import { fei, feiDates, feiKind } from '../shared/adapters/fei';
import { fixtureCtx } from './helpers';

// Fixture: valódi inside.fei.org/bidding-platform/events (2026-12-13), a 2026–2027-es táblákra vágva.
describe('Lovassport (FEI)', () => {
  it('dátumok', () => {
    expect(feiDates('24 - 28 March', 2027)).toEqual({ start: '2027-03-24', end: '2027-03-28' });
    expect(feiDates('8-12 April', 2026)).toEqual({ start: '2026-04-08', end: '2026-04-12' });
    expect(feiDates('27 July - 2 August', 2027)).toEqual({ start: '2027-07-27', end: '2027-08-02' });
    expect(feiDates('4 September', 2027)).toEqual({ start: '2027-09-04', end: '2027-09-04' });
    expect(feiDates('20 - 24 October 2027', 2027)).toEqual({ start: '2027-10-20', end: '2027-10-24' });
    expect(feiDates('Week 42', 2027)).toBeNull();
    expect(feiDates('End September', 2027)).toBeNull();
    expect(feiDates('TBC', 2027)).toBeNull();
  });
  it('csak felnőtt vb, Eb, vk-döntő', () => {
    expect(feiKind('jumping', 'Longines FEI Jumping World Cup™ Final')?.series).toBe('fei-wc');
    expect(feiKind('driving', 'FEI Driving World Championship for Pairs')?.name).toBe('Fogathajtó-világbajnokság (kettesfogat)');
    expect(feiKind('jumping', 'FEI Jumping European Championship for Young Riders')).toBeNull();
    expect(feiKind('dressage', 'FEI WBFSH Dressage World Breeding Championship for Young Horses')).toBeNull();
    expect(feiKind('para', 'FEI Para Dressage European Championship')).toBeNull();
    expect(feiKind('multi', 'FEI World Championships ')).toBeNull();
  });
  it('a valódi táblából', async () => {
    const ctx = fixtureCtx('2026-12-13T00:00:00Z', [[/inside\.fei\.org/, 'fei_events.html']]);
    const ev = await fei.run(ctx);
    expect(ctx.calls).toHaveLength(1);
    expect(ev.map((e) => e.name)).toContain('Díjugrató világkupa-döntő · Gothenburg');
    expect(ev.find((e) => e.venue === 'Budapest')).toMatchObject({ featured: true, country: 'HUN', startDate: '2027-09-22', endDate: '2027-09-26', sport: 'equestrian' });
    expect(ev.find((e) => e.venue === 'Avenches')).toMatchObject({ series: 'fei-champs', startDate: '2027-09-14' });
    expect(ev.some((e) => /Kisbér/.test(e.venue ?? ''))).toBe(false); // „End September” → nincs dátum
    expect(ev.every((e) => e.endDate! >= '2026-11-29')).toBe(true);
  });
});
