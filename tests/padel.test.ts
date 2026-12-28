import { describe, expect, it } from 'vitest';
import { MAPASZ_2027, PREMIER_PADEL_2027, padel } from '../shared/adapters/padel';
import { ITEMS, rowOf } from '../shared/follow';

// Forrás: MAPASZ 2027-es versenynaptár (Laachi képe, 2026-12-15), Premier Padel 2027 (bejelentés 2026-12-22).
describe('padel kézi tábla', () => {
  it('lekérés nélkül adja a 2027-es tornákat', async () => {
    let calls = 0;
    const ev = await padel.run({ now: new Date('2026-12-28T00:00:00Z'), fetchText: async () => { calls++; return ''; } });
    expect(calls).toBe(0);
    expect(ev).toHaveLength(PREMIER_PADEL_2027.length + MAPASZ_2027.length);
    expect(ev.find((e) => e.id === 'padel:pp-2027-qatar')).toMatchObject({ sport: 'padel', series: 'premier-padel', name: 'Qatar Major', startDate: '2027-04-05', endDate: '2027-04-10', country: 'QAT', featured: true });
    expect(ev.find((e) => e.name === 'MAPASZ Tavaszi MAJOR')).toMatchObject({ series: 'mapasz', startDate: '2027-04-09', endDate: '2027-04-11', venue: null, country: 'HUN', featured: true });
    expect(ev.filter((e) => /felnőtt OB/.test(e.name))).toHaveLength(4);
  });
  it('az id-k egyediek, a dátumok rendben', () => {
    const ids = [...PREMIER_PADEL_2027.map((r) => r.id), ...MAPASZ_2027.map((r) => r.id)];
    expect(new Set(ids).size).toBe(ids.length);
    for (const r of [...PREMIER_PADEL_2027, ...MAPASZ_2027]) expect(r.start <= r.end).toBe(true);
    expect(MAPASZ_2027).toHaveLength(57);
    expect(PREMIER_PADEL_2027.filter((r) => !r.series)).toHaveLength(24);
  });
  it('minden esemény a saját Követés-sorába kerül', async () => {
    const it0 = ITEMS.find((i) => i.id === 'padel')!;
    const ev = await padel.run({ now: new Date('2026-12-28T00:00:00Z'), fetchText: async () => '' });
    const label = (n: string) => it0.lg[rowOf(it0, ev.find((e) => e.name === n)!)]!.label;
    expect(label('MAPASZ Őszi MAJOR')).toBe('MAPASZ Major és Finals');
    expect(label('MAPASZ Major Finals')).toBe('MAPASZ Major és Finals');
    expect(label('HPT 2')).toBe('HPT-tornák');
    expect(label('Junior HPT')).toBe('Junior HPT');
    expect(label('Csapat OB döntő')).toBe('Országos bajnokságok');
    expect(label('Premier Padel Finals')).toBe('Premier Padel');
    expect(label('FIP World Cup Pairs')).toBe('FIP-világversenyek');
    for (const e of ev) expect(rowOf(it0, e)).toBeGreaterThanOrEqual(0);
  });
});
