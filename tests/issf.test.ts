import { describe, expect, it } from 'vitest';
import { issf, issfKind, parseIssfNews } from '../shared/adapters/issf';
import { fixture, fixtureCtx } from './helpers';

describe('Sportlövészet (ISSF naptár-közlemény)', () => {
  it('két évad táblája, dátumok évvel', () => {
    const rows = parseIssfNews(fixture('issf_calendar_news.html'));
    expect(rows.find((r) => r.name === 'ISSF World Championship Shotgun')).toMatchObject({ city: 'Cairo', country: 'Egypt', start: '2027-09-23', end: '2027-10-02' });
    expect(rows.some((r) => r.start.startsWith('2028-'))).toBe(true);
  });
  it('felnőtt vb, vk, GP; junior kimarad', () => {
    expect(issfKind('ISSF Junior World Championship Shotgun')).toBeNull();
    expect(issfKind('ISSF World Championship Rifle/Pistol')?.name).toBe('Sportlövő-világbajnokság (puska, pisztoly)');
    expect(issfKind('ISSF World Cup Shotgun')?.series).toBe('issf-wc');
  });
  it('2027: két vb kiemelve', async () => {
    const ev = await issf.run(fixtureCtx('2026-12-13T00:00:00Z', [[/issf-sports\.org\/news/, 'issf_calendar_news.html']]));
    const vb = ev.filter((e) => e.series === 'issf-champs' && e.startDate.startsWith('2027'));
    expect(vb.map((e) => e.venue)).toEqual(['Cairo', 'Daegu']);
    expect(vb.every((e) => e.featured && e.sport === 'shooting')).toBe(true);
  });
});
