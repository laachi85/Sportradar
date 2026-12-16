import { describe, expect, it } from 'vitest';
import { huStage, withStage } from '../shared/stage';
import { espnStage } from '../shared/adapters/espn';
import { uefaStage } from '../shared/adapters/uefa';
import { mkszStage } from '../shared/adapters/mksz';
import { titleParts } from '../src/lib/title';

describe('Forduló és szakasz egységes magyar formában', () => {
  it('angol és magyar források', () => {
    expect(huStage('League Phase')).toBe('Ligaszakasz');
    expect(huStage('Group Stage', 'Group B')).toBe('Csoportkör, B csoport');
    expect(huStage('Round of 16 - 1st Leg')).toBe('Nyolcaddöntő, 1. mérkőzés');
    expect(huStage('Round of 16', '2nd leg')).toBe('Nyolcaddöntő, visszavágó');
    expect(huStage('Quarterfinals')).toBe('Negyeddöntő');
    expect(huStage('Semi-finals')).toBe('Elődöntő');
    expect(huStage('Final')).toBe('Döntő');
    expect(huStage('Round 19')).toBe('19. forduló');
    expect(huStage('Week 15')).toBe('15. hét');
    expect(huStage('1st Round - Game 3')).toBe('1. kör, 3. meccs');
    expect(huStage(12)).toBe('12. forduló');
    expect(huStage('NBA Cup - Quarterfinals')).toBe('NBA-kupa, negyeddöntő');
    expect(huStage('NBA Cup - Group Play')).toBe('NBA-kupa, csoportkör');
    expect(huStage('NBA Cup Championship')).toBe('NBA-kupa, döntő');
    expect(huStage('NBA Mexico City Game')).toBe('');
    expect(huStage('11. Forduló')).toBe('11. forduló');
    expect(huStage('III. forduló')).toBe('3. forduló');
    expect(huStage('negyeddöntő')).toBe('Negyeddöntő');
    expect(huStage('Középdöntő')).toBe('Középdöntő');
    expect(huStage('Nyolcaddöntő')).toBe('Nyolcaddöntő');
  });
  it('az alapszakasz és az ismeretlen angol szöveg nem kerül ki', () => {
    expect(huStage('Regular Season')).toBe('');
    expect(huStage('Alapszakasz')).toBe('');
    expect(huStage('2026 27 english premier league')).toBe('');
    expect(huStage(null, undefined, '', 0)).toBe('');
  });
  it('a név elejére kerül, a verseny mögé', () => {
    expect(withStage('NB I', '12. forduló', 'A – B')).toBe('NB I · 12. forduló: A – B');
    expect(withStage(null, 'Ligaszakasz, 6. forduló', 'A – B')).toBe('Ligaszakasz, 6. forduló: A – B');
    expect(withStage('NB I', '', 'A – B')).toBe('NB I: A – B');
    expect(withStage(null, '', 'A – B')).toBe('A – B');
  });
  it('ESPN: szakasz, NFL-hét, rájátszás; a bajnoki idény neve és az alapszakasz nem', () => {
    const ev = (o: object) => ({ id: '1', name: 'x', date: '', ...o }) as never;
    expect(espnStage(ev({ season: { slug: 'league-phase' } }))).toBe('Ligaszakasz');
    expect(espnStage(ev({ season: { slug: '2026-27-english-premier-league' } }))).toBe('');
    expect(espnStage(ev({ season: { slug: 'regular-season' }, week: { number: 15 } }))).toBe('15. hét');
    expect(espnStage(ev({ season: { slug: 'regular-season' } }))).toBe('');
    expect(espnStage(ev({ season: { slug: 'post-season' }, competitions: [{ notes: [{ headline: 'East 1st Round - Game 3' }] }] }))).toBe('Rájátszás, 1. kör, 3. meccs');
    expect(espnStage(ev({ season: { slug: 'round-of-16' }, competitions: [{ notes: [{ headline: '2nd Leg' }] }] }))).toBe('Nyolcaddöntő, visszavágó');
  });
  it('UEFA: ligaszakasz fordulóval, csoport, kieséses szakasz', () => {
    const md = { type: 'MATCHDAY', sequenceNumber: '6' };
    expect(uefaStage({ round: { metaData: { name: 'League Phase' } }, matchday: md, group: { metaData: { groupName: 'League' } } } as never)).toBe('Ligaszakasz, 6. forduló');
    expect(uefaStage({ round: { metaData: { name: 'Group Stage' } }, matchday: md, group: { metaData: { groupName: 'Group B' } } } as never)).toBe('Csoportkör, B csoport, 6. forduló');
    expect(uefaStage({ round: { metaData: { name: 'Quarter-finals' } }, matchday: { type: 'MATCHDAY', sequenceNumber: '9' } } as never)).toBe('Negyeddöntő');
  });
  it('MKSZ: bajnokságban forduló, kupában a szakasz', () => {
    expect(mkszStage({ globalisVersenyKod: 'NBI', fordulo: 12 } as never)).toBe('12. forduló');
    expect(mkszStage({ globalisVersenyKod: 'MAGYAR_KUPA', alversenyNev: 'Magyar Kupa Női III. forduló', fordulo: 3 } as never)).toBe('3. forduló');
    expect(mkszStage({ globalisVersenyKod: 'MAGYAR_KUPA', alversenyNev: 'Magyar Kupa Férfi negyeddöntő' } as never)).toBe('Negyeddöntő');
  });
  it('kártya: a cím a párosítás, az alcím a verseny és a szakasz', () => {
    const e = (series: string, name: string) => ({ name, series, sport: 'handball', venue: null, participants: [{ name: 'A' }, { name: 'B' }] }) as never;
    expect(titleParts(e('hun-hb-men', 'NB I · 12. forduló: Dabas – NEKA'))).toMatchObject({ title: 'Dabas – NEKA', sub: 'NB I · 12. forduló' });
    expect(titleParts(e('ucl', 'Ligaszakasz: Arsenal – Sabah FK'))).toMatchObject({ title: 'Arsenal – Sabah FK', sub: 'Bajnokok Ligája · Ligaszakasz' });
  });
});

import { addTvStages, tvStage } from '../src/lib/title';
describe('szakasz a közvetítés címéből', () => {
  it('a TV-cím szakasza', () => {
    expect(tvStage('Kézilabda: K&H Liga, férfiak – BEPELOG Dabas - Liqui Moly NEKA, 12. forduló')).toBe('12. forduló');
    expect(tvStage('Női kézilabda Európa-bajnokság – Németország - Franciaország középdöntő mérkőzés')).toBe('Középdöntő');
    expect(tvStage('Röplabda: Bajnokok Ligája férfiak – 3. forduló: Vasas Óbuda - Levallois Paris')).toBe('3. forduló');
    expect(tvStage('Labdarúgás: Bundesliga 2 – Fürth - Wolfsburg')).toBe('');
  });
  it('csak ott pótol, ahol a hivatalos forrás nem adta', () => {
    const ev = (id: string, name: string) => ({ id, name, series: 'ehf', sport: 'handball', source: 'ehf', venue: null, participants: [{ name: 'A' }, { name: 'B' }] }) as never;
    const b = (eventId: string, programTitle: string) => ({ eventId, programTitle }) as never;
    const out = addTvStages(
      [ev('1', 'Női kézilabda Eb: Németország – Franciaország'), ev('2', 'NB I · 12. forduló: A – B'), ev('3', 'Bayern – Barcelona')],
      [b('1', 'Női kézilabda Európa-bajnokság – Németország - Franciaország középdöntő mérkőzés'), b('2', 'Kézilabda: K&H Liga – A - B, 13. forduló'), b('3', 'Labdarúgás: Női BL – Bayern - Barcelona, 6. forduló')],
    );
    expect(out.map((e) => (e as { name: string }).name)).toEqual(['Női kézilabda Eb · Középdöntő: Németország – Franciaország', 'NB I · 12. forduló: A – B', '6. forduló: Bayern – Barcelona']);
    expect(titleParts(out[0] as never).sub).toBe('Női kézilabda Eb · Középdöntő');
  });
});

import { ehfStage } from '../shared/adapters/handball-basket-hun';
describe('EHF szakasz a tornaoldalról', () => {
  it('Eb: szakasz és római csoport; klub: csoport és forduló', () => {
    expect(ehfStage({ phase: { name: 'Main Round' }, group: { name: 'I' }, legName: 6 }, false)).toBe('Középdöntő, I. csoport');
    expect(ehfStage({ phase: { name: 'Preliminary Round' }, group: { name: 'C' }, legName: 2 }, false)).toBe('Csoportkör, C csoport');
    expect(ehfStage({ phase: { name: 'Semi-finals' }, group: null }, false)).toBe('Elődöntő');
    expect(ehfStage({ phase: { name: 'Placement Match 3/4' } }, false)).toBe('Bronzmeccs');
    expect(ehfStage({ phase: { name: 'Placement Match 5/6' } }, false)).toBe('5. helyért');
    expect(ehfStage({ phase: { name: 'Group Phase' }, group: { name: 'B' }, legName: 9 }, true)).toBe('Csoportkör, B csoport, 9. forduló');
    expect(ehfStage({ phase: { name: 'Final' } }, false)).toBe('Döntő');
  });
});

import { findStage } from '../shared/stage';
import { fdStage } from '../shared/adapters/espn';
describe('forduló külső listából (UEFA, football-data.org)', () => {
  const rows = [
    { start: '2027-01-27T20:00:00Z', home: 'Man City', away: 'Sporting CP', stage: 'Ligaszakasz, 8. forduló' },
    { start: '2027-01-27T20:00:00Z', home: 'Bodø/Glimt', away: 'Atleti', stage: 'Ligaszakasz, 8. forduló' },
    { start: '2027-01-27T20:00:00Z', home: 'Roma', away: 'Lille', stage: 'Ligaszakasz, 8. forduló' },
  ];
  it('rövid és hosszú klubnév, ékezet, azonos kezdés', () => {
    expect(findStage(rows, '2027-01-27T20:00:00.000Z', 'Manchester City', 'Sporting CP')).toBe('Ligaszakasz, 8. forduló');
    expect(findStage(rows, '2027-01-27T20:00:00.000Z', 'Bodo/Glimt', 'Atlético Madrid')).toBe('Ligaszakasz, 8. forduló');
    expect(findStage(rows, '2027-01-27T20:00:00.000Z', 'Arsenal', 'Juventus')).toBe('');
    expect(findStage(rows, '2027-02-05T20:00:00.000Z', 'AS Roma', 'Lille')).toBe('');
  });
  it('football-data.org szakasz', () => {
    expect(fdStage({ stage: 'REGULAR_SEASON', matchday: 17 })).toBe('17. forduló');
    expect(fdStage({ stage: 'LEAGUE_STAGE', matchday: 6 })).toBe('Ligaszakasz, 6. forduló');
    expect(fdStage({ stage: 'LAST_16', matchday: null })).toBe('Nyolcaddöntő');
    expect(fdStage({ stage: 'QUARTER_FINALS' })).toBe('Negyeddöntő');
    expect(fdStage({ stage: 'FINAL' })).toBe('Döntő');
  });
});

import { readFileSync } from 'node:fs';
import { parseRugby365 } from '../shared/adapters/espn';
describe('rögbi forduló a rugby365 menetrendjéből', () => {
  const rows = parseRugby365(readFileSync(new URL('../fixtures/rugby365_top14.html', import.meta.url), 'utf8'));
  it('a teljes idény fordulóval, UTC-ben', () => {
    expect(rows.length).toBeGreaterThan(150);
    expect(rows.find((r) => r.home === 'Lyon' && r.away === 'Toulon')).toMatchObject({ start: '2026-12-19T13:30:00.000Z', stage: '12. forduló' });
  });
  it('ESPN-név és áttett kezdés mellett is megtalálja', () => {
    expect(findStage(rows, '2026-12-27T13:00:00.000Z', 'Pau', 'Clermont Auvergne')).toBe('13. forduló');
    expect(findStage(rows, '2026-12-27T15:00:00.000Z', 'Vannes', 'La Rochelle')).toMatch(/^\d+\. forduló$/);
  });
});
