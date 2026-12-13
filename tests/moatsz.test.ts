import { describe, expect, it } from 'vitest';
import { moatsz, moatszKind, moatszPlace, parseMoatsz } from '../shared/adapters/moatsz';
import { fixture, fixtureCtx } from './helpers';

describe('Asztalitenisz (MOATSZ táblázat)', () => {
  it('sorok: hónap + napok, a hónapon átnyúló esemény egyben', () => {
    const rows = parseMoatsz(fixture('moatsz_2027.html'), 2027);
    expect(rows.find((r) => r.name === 'ITTF Singles World Cup Montpelier')).toMatchObject({ start: '2027-03-29', end: '2027-04-04' });
    expect(rows.find((r) => r.name === 'WTT Contender India')).toMatchObject({ start: '2027-02-09', end: '2027-02-14' });
  });
  it('csak felnőtt csúcsverseny; diákolimpia, utánpótlás, veterán kimarad', () => {
    expect(moatszKind('Diákolimpia Országos Döntő')).toBeNull();
    expect(moatszKind('WTT Youth Contender Linz')).toBeNull();
    expect(moatszKind('European Veterans Championships')).toBeNull();
    expect(moatszKind('ITTF World Championships Finals Astana')?.series).toBe('tt-world');
    expect(moatszKind('Felnőtt Országos Bajnokság')?.series).toBe('tt-hun');
  });
  it('helyszín', () => {
    expect(moatszPlace('Lille (FRA)', false)).toEqual({ venue: 'Lille', country: 'FRA' });
    expect(moatszPlace('(USA)', false)).toEqual({ venue: null, country: 'USA' });
    expect(moatszPlace('pályázható', true)).toEqual({ venue: null, country: 'HUN' });
  });
  it('vb, országnév nem város, Smash egyben', async () => {
    const ev = await moatsz.run(fixtureCtx('2026-12-13T00:00:00Z', [[/docs\.google\.com/, 'moatsz_2027.html']]));
    expect(ev.find((e) => /világbajnokság/.test(e.name))).toMatchObject({ startDate: '2027-05-22', endDate: '2027-05-30', venue: 'Astana', country: 'KAZ', featured: true });
    expect(ev.find((e) => e.name === 'WTT Champions' && e.country === 'JPN')?.venue).toBeNull();
    expect(ev.find((e) => e.name === 'United States Smash')).toMatchObject({ startDate: '2027-06-25', endDate: '2027-07-04' });
    expect(ev.every((e) => e.sport === 'tabletennis' && !/Youth|Diák/i.test(e.name))).toBe(true);
  });
  it('2028-ra még nincs táblázat: üres, nem hiba', async () => {
    expect(await moatsz.run(fixtureCtx('2028-02-01T00:00:00Z', []))).toEqual([]);
  });
});
