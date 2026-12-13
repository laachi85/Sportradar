import { describe, expect, it } from 'vitest';
import { archeryKind, worldArchery } from '../shared/adapters/worldarchery';
import { fixtureCtx } from './helpers';

describe('Íjászat (World Archery API)', () => {
  it('szint szerint: felnőtt vb, vk-fordulók, döntő; utánpótlás, para, fedett sorozat kimarad', () => {
    expect(archeryKind({ Name: 'Medellin 2027 Hyundai World Archery Championships', ComLevel: 2, ComSubLevel: 4 })?.series).toBe('archery-champs');
    expect(archeryKind({ Name: 'Antalya 2027 World Archery Youth Championships', ComLevel: 2, ComSubLevel: 5 })).toBeNull();
    expect(archeryKind({ Name: 'Madrid 2027 Hyundai Archery World Cup stage 4', ComLevel: 3, ComSubLevel: 12 })?.name).toBe('Íjász-világkupa, 4. forduló');
    expect(archeryKind({ Name: 'The Vegas Shoot', ComLevel: 3, ComSubLevel: 52 })).toBeNull();
    expect(archeryKind({ Name: 'LXXIX mini indoor', ComLevel: 10, ComSubLevel: 0 })).toBeNull();
  });
  it('2027: vb Medellínben, 4 vk-forduló + döntő (helyszín nélkül)', async () => {
    const ev = await worldArchery.run(fixtureCtx('2026-12-13T00:00:00Z', [[/api\.worldarchery\.org/, 'worldarchery_2027.json']]));
    expect(ev.find((e) => /világbajnokság/.test(e.name))).toMatchObject({ startDate: '2027-09-20', endDate: '2027-09-27', venue: 'Medellin', country: 'COL', featured: true });
    expect(ev.filter((e) => /forduló/.test(e.name)).map((e) => e.venue)).toEqual(expect.arrayContaining(['Shanghai', 'Antalya', 'Tijuana', 'Madrid']));
    expect(ev.find((e) => /döntő/.test(e.name))).toMatchObject({ venue: null, country: null });
    expect(ev.every((e) => e.sport === 'archery')).toBe(true);
  });
});
