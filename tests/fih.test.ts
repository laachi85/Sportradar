import { describe, expect, it } from 'vitest';
import { FIH_TOURNAMENTS_2027, PRO_LEAGUE_2026_27, fih } from '../shared/adapters/fih';
import { SERIES } from '../shared/catalog';

// Forrás: FIH Pro League 2026–27 menetrend (Wikipédia, 2026-12-13) és az FIH 2027-es naptára (PDF, Laachi küldte).
describe('Gyephoki (FIH)', () => {
  it('144 Pro League-meccs, időrendben; lekérés nélkül', async () => {
    let calls = 0;
    const all = await fih.run({ now: new Date('2026-11-01T00:00:00Z'), fetchText: async () => { calls++; return ''; } });
    expect(calls).toBe(0);
    expect(PRO_LEAGUE_2026_27).toHaveLength(144);
    const keys = PRO_LEAGUE_2026_27.map((r) => r.at ?? r.day! + 'T99');
    expect(keys).toEqual([...keys].sort());
    expect(all.filter((e) => e.series === 'fih-pro-league')).toHaveLength(144);
    expect(all.filter((e) => e.series !== 'fih-pro-league')).toHaveLength(FIH_TOURNAMENTS_2027.length);
    expect(new Set(all.map((e) => e.id)).size).toBe(all.length);
    for (const e of all) expect(SERIES.some((s) => s.id === e.series)).toBe(true);
  });

  it('helyi idő → UTC, magyar csapatnév, helyszín országgal', async () => {
    const ev = await fih.run({ now: new Date('2026-12-13T12:00:00Z'), fetchText: async () => '' });
    // Valencia, 2026-12-14 14:30 (CET) → 13:30Z
    expect(ev.find((e) => e.id === 'fih:pl2627-m-2026-12-14-ned-bel')).toMatchObject({
      sport: 'fieldhockey', start: '2026-12-14T13:30:00.000Z', allDay: false, country: 'ESP', name: 'Férfiak: Hollandia – Belgium',
      participants: [{ name: 'Hollandia', country: 'NED' }, { name: 'Belgium', country: 'BEL' }],
    });
    // Córdoba 21:30 (UTC−3) → másnap 00:30Z
    expect(ev.find((e) => e.id === 'fih:pl2627-w-2026-12-13-arg-chn')).toMatchObject({ start: '2026-12-13T00:30:00.000Z', venue: 'Estadio de Hockey Soledad García, Córdoba' });
    // Rosario: még nincs kezdési idő → napra pontos
    expect(ev.find((e) => e.id === 'fih:pl2627-w-2027-02-09-ind-ger')).toMatchObject({ allDay: true, startDate: '2027-02-09', country: 'ARG' });
    // Nagy-Britannia, nem „Egyesült Királyság”
    expect(ev.some((e) => e.name.includes('Nagy-Britannia'))).toBe(true);
    // 14 napnál régebbi meccs nincs benne
    expect(ev.every((e) => e.endDate >= '2026-11-29')).toBe(true);
    expect(ev.find((e) => e.id === 'fih:2027-euro')).toMatchObject({ series: 'fih-champs', startDate: '2027-07-28', endDate: '2027-08-08', venue: 'London', country: 'ENG', featured: true });
  });
});
