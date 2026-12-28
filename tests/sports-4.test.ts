import { describe, expect, it } from 'vitest';
import { cev, cevEvent, parseCevRange } from '../shared/adapters/cev';
import { parseSbkCalendar, worldSbk } from '../shared/adapters/worldsbk';
import { fiaWec, parseWecRace, parseWecSeason } from '../shared/adapters/wec';
import { uefa, uefaSeasonYear } from '../shared/adapters/uefa';
import { parseUwwEvents, uww, uwwKind } from '../shared/adapters/uww';
import { pdc, pdcNameHu, wst, wstNameHu } from '../shared/adapters/darts-snooker';
import { formulaE, parseFormulaE } from '../shared/adapters/formulae';
import { IBSF_MAX_PAGES, ibsf, ibsfDisciplineHu, parseIbsfList } from '../shared/adapters/ibsf';
import { parseCurlingDates, worldCurling } from '../shared/adapters/curling';
import { filLuge, wslSurf } from '../shared/adapters/luge-surf';
import { ADAPTER_GROUPS } from '../shared/pipeline';
import { fixture, fixtureCtx } from './helpers';

describe('Röplabda (CEV)', () => {
  it('dátumtartomány', () => {
    expect(parseCevRange('06/10/2026 - 08/10/2026')).toEqual(['2026-10-06', '2026-10-08']);
  });
  it('a hónapokig tartó csoportkör és a selejtező kimarad, a Final Four marad', () => {
    expect(cevEvent({ DateRange: '24/11/2026 - 03/02/2027', CompetitionName: 'CEV Champions League Volley 2027 | Women - 4th Round' })).toBeNull();
    expect(cevEvent({ DateRange: '06/10/2026 - 08/10/2026', CompetitionName: 'CEV Volleyball Challenge Cup 2027 | Women - Zonal Prequalification Round' })).toBeNull();
    expect(cevEvent({ DateRange: '01/07/2027 - 31/07/2027', CompetitionName: 'CEV U22 Volleyball European Championship 2028 | Women - Final Phase' })).toBeNull();
    expect(cevEvent({ DateRange: '15/05/2027 - 16/05/2027', CompetitionName: 'CEV XTB Champions League Volley 2027 | Men - Final Four', Venue: 'Various' })).toMatchObject({
      name: 'Röplabda Bajnokok Ligája (férfi, Final Four)', series: 'cev-cl', start: '2027-05-15', end: '2027-05-16', city: null,
    });
  });
  it('strandröpi: város és ország a névből', () => {
    expect(cevEvent({ DateRange: '05/11/2026 - 09/11/2026', CompetitionName: 'CEV Beach Volley European Cup Final|Women - Alanya (TUR) - Main Draw', Venue: 'Alanya' })).toMatchObject({
      name: 'Strandröplabda Európa-kupa döntő (női, főtábla) · Alanya', country: 'TUR', series: 'cev-beach',
    });
  });
  it('klub-, válogatott- és strandnaptár, idényhez igazított évvel', async () => {
    const ctx = fixtureCtx('2026-12-12T12:00:00Z', [
      [/seasonTypeId=2&selectedYear=2026/, 'cev_2_2026.json'],
      [/seasonTypeId=3&selectedYear=2026/, 'cev_3_2026.json'],
      [/seasonTypeId=3&selectedYear=2027/, 'cev_3_2027.json'],
      [/seasonTypeId=5&selectedYear=2026/, 'cev_5_2026.json'],
      [/selectedYear=\d+/, 'uci_empty.json'],
    ]);
    const ev = await cev.run(ctx);
    expect(ctx.calls).toHaveLength(6);
    expect(ev.find((e) => e.name === 'Röplabda Bajnokok Ligája (női, Final Four)')?.startDate).toBe('2027-05-01');
    expect(ev.some((e) => e.name.startsWith('Röplabda Európa-liga (férfi, ligaszakasz)'))).toBe(true);
    expect(ev.every((e) => e.sport === 'volleyball' && e.allDay)).toBe(true);
    expect(new Set(ev.map((e) => e.id)).size).toBe(ev.length);
  });
});

describe('Superbike (WorldSBK)', () => {
  it('12 forduló a 2027-es naptárból, magyar névvel', async () => {
    expect(parseSbkCalendar(fixture('worldsbk_calendar.html'))).toHaveLength(12);
    const ev = await worldSbk.run(fixtureCtx('2026-12-12T12:00:00Z', [[/worldsbk/, 'worldsbk_calendar.html']]));
    const ned = ev.find((e) => e.id === 'worldsbk:2027-NED');
    expect(ned).toMatchObject({ name: 'Superbike: Holland forduló', startDate: '2027-04-16', endDate: '2027-04-18', venue: 'TT Circuit Assen', country: 'NED', series: 'worldsbk' });
  });
});

describe('Hosszútávú-vb (WEC)', () => {
  it('idényoldal: 9 futam, futamnap', () => {
    const r = parseWecSeason(fixture('wec_season_2027.html'), 2027);
    expect(r).toHaveLength(9);
    expect(r[4]).toEqual({ path: '/en/race/24-hours-of-le-mans-2027', country: 'FRA', raceDay: '2027-06-12' });
  });
  it('futamoldal: hétvége és rajtidő', () => {
    expect(parseWecRace(fixture('wec_race_qatar.html'))).toEqual({ name: 'Qatar 1812km', start: '2027-03-25', end: '2027-03-27', raceStart: '2027-03-27T10:00:00.000Z' });
  });
  it('a közeli futamnál pontos rajt, a többinél futamnap; hiányzó következő idény nem hiba', async () => {
    const ctx = fixtureCtx('2027-03-01T12:00:00Z', [
      [/season\/2027$/, 'wec_season_2027.html'],
      [/race\/qatar-1812km-2027$/, 'wec_race_qatar.html'],
    ]);
    const ev = await fiaWec.run(ctx);
    expect(ev.find((e) => e.id.endsWith(':race'))).toMatchObject({ name: 'WEC: Qatar 1812km, futam', start: '2027-03-27T10:00:00.000Z', allDay: false });
    expect(ev.find((e) => e.id === 'fiawec:qatar-1812km-2027')).toMatchObject({ startDate: '2027-03-25', endDate: '2027-03-27' });
    expect(ev.find((e) => e.id === 'fiawec:24-hours-of-le-mans-2027')).toMatchObject({ name: 'WEC: 24 Hours of Le Mans', startDate: '2027-06-12', featured: true });
  });
});

describe('UEFA (Női BL, Futsal BL)', () => {
  it('idényév', () => {
    expect(uefaSeasonYear(new Date('2026-12-12T00:00:00Z'))).toBe(2027);
    expect(uefaSeasonYear(new Date('2027-03-01T00:00:00Z'))).toBe(2027);
  });
  it('meccsek csapatlogóval, stadionnal, a forrás státuszával', async () => {
    const ctx = fixtureCtx('2026-12-12T12:00:00Z', [
      [/competitionId=28/, 'uefa_uwcl.json'],
      [/competitionId=27/, 'uefa_futsal.json'],
    ]);
    const ev = await uefa.run(ctx);
    expect(ctx.calls[0]).toContain('seasonYear=2027');
    const m = ev.find((e) => e.name.endsWith(': Bayern – Barcelona'));
    expect(m).toMatchObject({ series: 'uwcl', start: '2026-12-16T20:00:00.000Z', status: 'upcoming', venue: 'Stadion Am Sportpark, Unterhaching' });
    expect(m?.participants[0]?.logo).toMatch(/^https:\/\/img\.uefa\.com\//);
    expect(ev.filter((e) => e.series === 'futsal-cl').every((e) => e.status === 'finished')).toBe(true);
  });
});

describe('Birkózás (UWW)', () => {
  it('19 verseny a beágyazott listából', () => {
    const l = parseUwwEvents(fixture('uww_events.html'));
    expect(l).toHaveLength(19);
    expect(l.find((e) => e.name === 'Senior European Championships')).toMatchObject({ start: '2027-04-05', city: 'Budapest', country: 'Hungary' });
  });
  it('csak felnőtt: Ranking Series, vb, Eb', async () => {
    expect(uwwKind('U23 European Championships')).toBeNull();
    expect(uwwKind('Veteran World Championships')).toBeNull();
    const ev = await uww.run(fixtureCtx('2026-12-12T12:00:00Z', [[/uww\.org\/events/, 'uww_events.html']]));
    expect(ev.map((e) => e.name)).toEqual([
      'Birkózó Ranking Series, 1. forduló · Zagreb',
      'Birkózó Európa-bajnokság · Budapest',
      'Birkózó Ranking Series, 2. forduló · Coralville',
      'Birkózó Ranking Series, 3. forduló · Ulaanbaatar',
      'Birkózó-világbajnokság · Las Vegas',
    ]);
    expect(ev[1]?.featured).toBe(true);
  });
});

describe('Futtatási csoportok', () => {
  it('a 3. kör forrásai a 4. csoportban, mindegyik pontosan egyszer', () => {
    expect(ADAPTER_GROUPS).toHaveLength(5);
    expect([...ADAPTER_GROUPS[3]!].sort()).toEqual(['fig', 'worldclimbing', 'cev', 'worldsbk', 'fiawec', 'uefa', 'uww', 'pdc', 'wst', 'formulae', 'worldcurling', 'fil', 'wsl', 'ijf', 'worldaquatics', 'mkksz', 'moatsz', 'mesz', 'worldarchery', 'issf', 'iwf', 'triathlon', 'bwf', 'wt', 'wrc', 'padel', 'f2f3', 'motogp', 'fih', 'mlsz-futsal-women', 'majors', 'spengler', 'wjc', 'touring', 'rallyraid', 'mx'].sort());
  });
});

describe('Darts (PDC) és snooker (WST)', () => {
  it('nevek szponzor és évszám nélkül', () => {
    expect(pdcNameHu('2026/27 World Championship')).toBe('Darts-világbajnokság');
    expect(pdcNameHu('2027 Premier League Night 3')).toBe('Darts Premier League, 3. este');
    expect(wstNameHu('Leasing Options UK Championship 2026')).toBe('Snooker: UK Championship');
    expect(wstNameHu("Johnstone's Paint Masters 2027")).toBe('Snooker: Masters');
    expect(wstNameHu('World Championship 2027')).toBe('Snooker-világbajnokság');
  });
  it('PDC: decemberben a futó vb és a következő idény tévés versenyei', async () => {
    const ctx = fixtureCtx('2026-12-12T12:00:00Z', [
      [/seasonID=2026/, 'pdc_2026.json'],
      [/seasonID=2027/, 'pdc_2027.json'],
    ]);
    const ev = await pdc.run(ctx);
    expect(ctx.calls).toHaveLength(3); // + a futó vb részletes adata (meccsidők)
    expect(ev.find((e) => e.name === 'Darts-világbajnokság' && e.startDate === '2026-12-11')).toMatchObject({ endDate: '2027-01-03', status: 'live', featured: true, country: 'England' });
    expect(ev.filter((e) => e.name.startsWith('Darts Premier League,'))).toHaveLength(17);
    expect(ev.some((e) => /Qualifying School/.test(e.name))).toBe(false);
  });
  it('WST: selejtező és Championship League nélkül', async () => {
    const ev = await wst.run(fixtureCtx('2026-12-12T12:00:00Z', [[/wstservices/, 'wst_tournaments.json']]));
    expect(ev.map((e) => e.name).slice(0, 4)).toEqual(['Snooker: UK Championship', 'Snooker: Shoot Out', 'Snooker: Scottish Open', 'Snooker: Masters']);
    expect(ev.find((e) => e.name === 'Snooker-világbajnokság')).toMatchObject({ startDate: '2027-04-17', endDate: '2027-05-03', venue: 'Sheffield', featured: true });
  });
});

describe('Formula E', () => {
  it('21 forduló, duplázott hétvégék külön', async () => {
    expect(parseFormulaE(fixture('formulae_calendar.html'))).toHaveLength(21);
    const ev = await formulaE.run(fixtureCtx('2026-12-12T12:00:00Z', [[/fiaformulae/, 'formulae_calendar.html']]));
    expect(ev[0]).toMatchObject({ id: 'formulae:2027-r1', name: 'Formula E: Mexico City E-Prix (1. forduló)', startDate: '2027-01-15', endDate: '2027-01-16', country: 'MX' });
    expect(ev.filter((e) => e.name.includes('Monaco'))).toHaveLength(2);
  });
});

describe('Bob és szkeleton (IBSF)', () => {
  const routes: [RegExp, string][] = [4, 5, 6, 7, 8].map((p) => [new RegExp(`page%5D=${p}$`), `ibsf_list_p${p}.html`] as [RegExp, string]);
  routes.push([/races-and-results\?tx_fmresults_list%5Bsession_type_ids%5D=2,4,5,20$/, 'ibsf_list.html']);

  it('futamlista: percre pontos UTC-idő, aktuális és utolsó lap', () => {
    const r = parseIbsfList(fixture('ibsf_list.html'));
    expect(r.page).toBe(3);
    expect(r.last).toBe(8);
    expect(r.races).toHaveLength(15);
    // 2026-12-13 09:00 helyi idő (Innsbruck, CET) = 08:00 UTC
    expect(r.races.find((x) => x.id === '505588')).toMatchObject({ start: '2026-12-13T08:00:00Z', type: 'IBSF World Cup', discipline: '2-woman Bobsleigh', place: 'Innsbruck', country: 'AUT', cancelled: false, training: false });
    expect(parseIbsfList(fixture('ibsf_list_p8.html'))).toMatchObject({ page: 8, last: 8 });
  });

  it('versenyszámok magyarul', () => {
    expect(['Men´s Skeleton', 'Women’s Monobob', '2-man Bobsleigh', '4-man Bob sleigh', 'Skeleton Mixed Team'].map(ibsfDisciplineHu)).toEqual(
      ['férfi szkeleton', 'női monobob', 'férfi kettesbob', 'férfi négyesbob', 'szkeleton, vegyes csapat'],
    );
  });

  it('a mai laptól előre lapoz, keretben marad, Eb a vk-futammal egy esemény', async () => {
    const ctx = fixtureCtx('2026-12-13T07:00:00Z', routes);
    const ev = await ibsf.run(ctx);
    expect(ctx.calls.length).toBeLessThanOrEqual(IBSF_MAX_PAGES);
    expect(ctx.calls).toHaveLength(6);
    expect(new Set(ev.map((e) => e.id)).size).toBe(ev.length);
    expect(ev.every((e) => !e.allDay && e.start.endsWith('Z'))).toBe(true);
    expect(ev.find((e) => e.id === 'ibsf:race:505588')).toMatchObject({
      series: 'ibsf', name: 'Innsbruck: női kettesbob', start: '2026-12-13T08:00:00.000Z', venue: 'Innsbruck', country: 'AUT', status: 'upcoming', featured: false,
    });
    // Winterberg: az Eb a világkupa-futam külön értékelése (azonos idő) → egy esemény, kiemelve
    const wb = ev.filter((e) => e.venue === 'Winterberg' && e.start.startsWith('2027-01-29T09:00'));
    expect(wb).toHaveLength(1);
    expect(wb[0]).toMatchObject({ id: 'ibsf:race:505646', name: 'Winterberg: férfi szkeleton, Eb', featured: true });
    expect(ev.find((e) => e.id === 'ibsf:race:505980')).toMatchObject({ name: 'Lillehammer: férfi négyesbob, vb', featured: true, country: 'NOR' });
    expect(ev.find((e) => e.venue === 'St. Moritz-Celerina')).toBeTruthy();
    // Európa-kupa külön sorozat
    const ec = ev.filter((e) => e.series === 'ibsf-ec');
    expect(ec.length).toBeGreaterThan(5);
    expect(ec.every((e) => e.name.endsWith(', Európa-kupa'))).toBe(true);
  });

  it('hibás további lap → az egész futás hibás (a meglévő adat marad)', async () => {
    const ctx = fixtureCtx('2026-12-13T07:00:00Z', routes.filter(([re]) => !/=6/.test(re.source)));
    await expect(ibsf.run(ctx)).rejects.toThrow();
  });
});

describe('Curling, szánkó, szörf', () => {
  it('curling dátumformák', () => {
    expect(parseCurlingDates('26 March - 4 April 2027', null)).toEqual(['2027-03-26', '2027-04-04']);
    expect(parseCurlingDates('20–27 February', '2027')).toEqual(['2027-02-20', '2027-02-27']);
    expect(parseCurlingDates('27 October – 1 November 2026', null)).toEqual(['2026-10-27', '2026-11-01']);
  });
  it('curling: csak felnőtt vb és Eb', async () => {
    const ev = await worldCurling.run(fixtureCtx('2026-12-12T12:00:00Z', [[/worldcurling/, 'worldcurling_events.html']]));
    expect(ev.map((e) => e.name)).toEqual(['Curling vegyes páros világbajnokság · Lohja', 'Curling-világbajnokság, női', 'Curling-világbajnokság, férfi · Saint John']);
  });
  it('szánkó: világkupa a FIL aktuális listájából', async () => {
    const ctx = fixtureCtx('2026-12-12T12:00:00Z', [[/event_type_id=11/, 'fil_weltcup.html'], [/event_type_id=(7|9)/, 'fil_wm.html']]);
    const ev = await filLuge.run(ctx);
    expect(ev.map((e) => e.name)).toEqual(['Szánkó világkupa · Winterberg', 'Szánkó világkupa · PyeongChang']);
    expect(ev[1]).toMatchObject({ startDate: '2026-12-12', endDate: '2026-12-13', country: 'KOR', status: 'live' });
  });
  it('szörf: CT táblázat, hónapon átnyúló verseny', async () => {
    const ev = await wslSurf.run(fixtureCtx('2026-12-12T12:00:00Z', [[/events\/2027\/ct/, 'wsl_ct_2027.html'], [/events\/2026\/ct/, 'uci_empty.json']]));
    expect(ev).toHaveLength(1);
    expect(ev[0]).toMatchObject({ name: 'Szörf CT 1. verseny: Rip Curl Pro Bells Beach', startDate: '2027-03-25', endDate: '2027-04-04', country: 'Australia', sport: 'surfing' });
  });
});

import { cxSlugs, parseCxProgramme } from '../shared/adapters/uci';
describe('Terepfutás-vk futamidők (ucicyclocrossworldcup.com)', () => {
  it('naptár: város → állomásoldal', () => {
    const s = cxSlugs(fixture('cx_calendar.html'));
    expect(s.get('glasgow')).toBe('https://www.ucicyclocrossworldcup.com/en/calendar/2026-2027/glasgow');
    expect(s.get('antwerpen')).toBe('https://www.ucicyclocrossworldcup.com/en/calendar/2026-2027/antwerpen-2');
  });
  it('állomás: dátum és csak az elit futamok helyi ideje', () => {
    expect(parseCxProgramme(fixture('cx_glasgow.html'))).toEqual({ date: '2026-12-13', races: [{ women: true, time: '12:40' }, { women: false, time: '14:10' }] });
    expect(parseCxProgramme(fixture('cx_antwerpen.html'))).toEqual({ date: '2026-12-19', races: [{ women: true, time: '13:40' }, { women: false, time: '15:10' }] });
  });
});

describe('IBSF: ha az aktuális lap a jövőben kezdődik', () => {
  it('az előző lapot is kéri, és a keretben marad', async () => {
    const routes: [RegExp, string][] = [[/page%5D=2$/, 'ibsf_list_p4.html'], ...[4, 5, 6, 7, 8].map((p) => [new RegExp(`page%5D=${p}$`), `ibsf_list_p${p}.html`] as [RegExp, string]), [/20$/, 'ibsf_list.html']];
    const ctx = fixtureCtx('2026-12-10T07:00:00Z', routes);
    await ibsf.run(ctx);
    expect(ctx.calls.some((u) => u.endsWith('page%5D=2'))).toBe(true);
    expect(ctx.calls.length).toBeLessThanOrEqual(IBSF_MAX_PAGES);
  });
});
