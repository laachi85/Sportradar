import { describe, expect, it } from 'vitest';
import { F2_2027, F3_2027, f2f3 } from '../shared/adapters/f2f3';
import { classifyProgram } from '../shared/adapters/porthu';
import { titleParts } from '../src/lib/title';

// Forrás: az F2 és F3 hivatalos 2027-es naptárközleménye; dátum = az F1-hétvége (ESPN F1 2027).
describe('Formula 2 és 3', () => {
  it('14 + 10 forduló, időrendben, lekérés nélkül', async () => {
    let calls = 0;
    const ev = await f2f3.run({ now: new Date('2026-12-13T00:00:00Z'), fetchText: async () => { calls++; return ''; } });
    expect(calls).toBe(0);
    expect(F2_2027).toHaveLength(14);
    expect(F3_2027).toHaveLength(10);
    for (const t of [F2_2027, F3_2027]) expect(t.map((r) => r.start)).toEqual([...t.map((r) => r.start)].sort());
    expect(ev.filter((e) => e.series === 'f2')).toHaveLength(14);
    expect(ev.find((e) => e.id === 'f2:2027-yas')).toMatchObject({ name: 'Formula 2, 14. forduló · Jasz-sziget', startDate: '2027-12-10', country: 'UAE' });
    expect(ev.find((e) => e.id === 'f3:2027-istanbul')).toMatchObject({ name: 'Formula 3, 10. forduló · Isztambul', startDate: '2027-10-01' });
    const t = titleParts(ev[0]!);
    expect(t.title).not.toContain('·');
  });
  it('TV: F2 és F3 a saját sorozatához, F1 marad', () => {
    expect(classifyProgram('Forma-2: Bahreini verseny, sprintfutam')).toMatchObject({ series: 'f2' });
    expect(classifyProgram('Formula 3: Monza, főverseny')).toMatchObject({ series: 'f3' });
    expect(classifyProgram('Forma-1: Bahreini Nagydíj, időmérő')).toMatchObject({ series: 'f1' });
  });
});
