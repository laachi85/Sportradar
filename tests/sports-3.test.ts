import { describe, expect, it } from 'vitest';
import { figAdapter, figNameHu } from '../shared/adapters/fig';
import { climbingKind, parseClimbingCalendar, parseClimbingDates, worldClimbing } from '../shared/adapters/climbing';
import { fixture, fixtureCtx } from './helpers';

const figRoutes: [RegExp, string][] = [
  [/level=1$/, 'fig_og.json'],
  [/level=6$/, 'fig_wch.json'],
  [/level=24$/, 'fig_wcup.json'],
  [/level=25$/, 'fig_wcc.json'],
  [/level=11$/, 'fig_cch.json'],
];

describe('Torna (FIG)', () => {
  it('vb, világkupa, Challenge-vk és Eb magyar névvel; más kontinensbajnokság nem', async () => {
    const ctx = fixtureCtx('2026-12-12T12:00:00Z', figRoutes);
    const ev = await figAdapter.run(ctx);
    expect(ctx.calls).toHaveLength(5);
    expect(ctx.calls[0]).toContain('from=2026-11-28&to=');
    const wch = ev.find((e) => e.name.startsWith('Szertorna világbajnokság'));
    expect(wch).toMatchObject({ sport: 'gymnastics', series: 'fig-artistic', startDate: '2027-09-29', featured: true, allDay: true });
    expect(ev.some((e) => e.name.startsWith('Ritmikus gimnasztika Európa-bajnokság'))).toBe(true);
    expect(ev.some((e) => /Pan Am|African/.test(e.name))).toBe(false);
    expect(ev.filter((e) => e.series === 'fig-other').every((e) => /Akrobatikus|Aerobik|Parkour/.test(e.name))).toBe(true);
    expect(new Set(ev.map((e) => e.id)).size).toBe(ev.length);
  });
  it('a város olvasható alakban', () => {
    expect(figNameHu({ id: 1, startevent: '2027-02-19', endevent: '2027-02-21', title: 'x', city: { name: 'PUURS-SINT-AMANDS' }, disciplines: [{ code: 'ACRO' }] }, 'világkupa')).toBe('Akrobatikus torna világkupa · Puurs-Sint-Amands');
  });
  it('hibás válasz = hiba, nem üres naptár', async () => {
    await expect(figAdapter.run(fixtureCtx('2026-12-12T12:00:00Z', [[/./, 'uci_empty.json']]))).rejects.toThrow(/fig/);
  });
});

describe('Sportmászás (World Climbing)', () => {
  it('dátumformák', () => {
    expect(parseClimbingDates('17-21 June 2026')).toEqual(['2026-06-17', '2026-06-21']);
    expect(parseClimbingDates('28 February - 01 March 2026')).toEqual(['2026-02-28', '2026-03-01']);
    expect(parseClimbingDates('04 August 2026')).toEqual(['2026-08-04', '2026-08-04']);
  });
  it('kártyák: név, hely, szakág', () => {
    const c = parseClimbingCalendar(fixture('worldclimbing_calendar.html'));
    expect(c.length).toBeGreaterThan(40);
    expect(c.find((x) => x.slug === 'world-climbing-series-innsbruck-2026')).toMatchObject({ start: '2026-06-17', end: '2026-06-21', city: 'Innsbruck', country: 'Austria', disciplines: ['Boulder', 'Lead'] });
  });
  it('csak felnőtt vk, vb, Eb', () => {
    expect(climbingKind('World Climbing Series Bern 2026')?.series).toBe('climbing-wc');
    expect(climbingKind('World Climbing Europe Championship Laval 2026')?.series).toBe('climbing-champs');
    expect(climbingKind('World Climbing Europe Youth Championship Sukoro 2026')).toBeNull();
    expect(climbingKind('World Climbing Para Series Innsbruck 2026')).toBeNull();
    expect(climbingKind('World Climbing Asia Series Gunsan 2026')).toBeNull();
  });
  it('2026 közepén a hátralévő világkupák jönnek, magyar névvel', async () => {
    const ev = await worldClimbing.run(fixtureCtx('2026-06-01T10:00:00Z', [[/worldclimbing\.com\/calendar/, 'worldclimbing_calendar.html']]));
    const inn = ev.find((e) => e.id === 'worldclimbing:world-climbing-series-innsbruck-2026');
    expect(inn?.name).toBe('Sportmászó világkupa (boulder, nehézségi) · Innsbruck');
    expect(ev.some((e) => e.id.includes('keqiao'))).toBe(false);
  });
  it('decemberben (2027-es naptár még nincs) üres lista, nem hiba', async () => {
    const ev = await worldClimbing.run(fixtureCtx('2026-12-12T10:00:00Z', [[/worldclimbing/, 'worldclimbing_calendar.html']]));
    expect(ev).toEqual([]);
  });
});
