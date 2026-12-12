import { describe, expect, it } from 'vitest';
import type { SportEvent } from '../shared/types';
import { pickToday } from '../src/lib/today';
import { makeVisible, toggleItem, toggleLeague, followedSeries } from '../src/lib/follow';
import { flagCode } from '../src/lib/flags';

const ev = (p: Partial<SportEvent>): SportEvent => ({
  id: p.id ?? 'x', sport: 'figureskating', series: 'isu-fs', name: 'Gála', start: '2026-12-13T18:50:00Z', end: null, allDay: false,
  startDate: '2026-12-13', endDate: '2026-12-13', venue: null, country: null, participants: [], status: 'upcoming', featured: false,
  source: 'isu', sourceUrl: null, fetchedAt: '2026-12-12T00:00:00Z', dedupeKey: 'k', ...p,
});

describe('Ma oldal', () => {
  const now = Date.parse('2026-12-12T18:12:00Z');
  it('a holnapi esemény nem kerül a nagy kártyákra, csak a következő napok közé', () => {
    const gala = ev({ id: 'gala' });
    const r = pickToday([gala], now, '2026-12-12');
    expect(r.heroes).toEqual([]);
    expect(r.days).toEqual([{ d: '2026-12-13', list: [gala] }]);
  });
  it('élő és ma kezdődő esemény a nagy kártyákon', () => {
    const live = ev({ id: 'l', start: '2026-12-12T17:30:00Z', startDate: '2026-12-12', endDate: '2026-12-12' });
    const later = ev({ id: 'm', start: '2026-12-12T20:00:00Z', startDate: '2026-12-12', endDate: '2026-12-12' });
    expect(pickToday([live, later, ev({ id: 'h' })], now, '2026-12-12').heroes.map((e) => e.id)).toEqual(['l', 'm']);
  });
});

describe('követés', () => {
  it('csak a követett sportág látszik; F1 és MotoGP külön', () => {
    let f = toggleItem({ items: null, leagues: {} }, 'f1');
    const vis = makeVisible(f);
    expect(vis(ev({ sport: 'motorsport', series: 'f1' }))).toBe(true);
    expect(vis(ev({ sport: 'motorsport', series: 'motogp' }))).toBe(false);
    expect(vis(ev({}))).toBe(false);
    f = toggleItem(f, 'f1');
    expect(f.items).toEqual([]);
  });
  it('versenyszűrés: a TV-műsorból jövő sorozat megmarad, az utolsó verseny nem vehető ki', () => {
    let f = toggleItem({ items: null, leagues: {} }, 'soccer');
    for (const l of ['Bajnokok Ligája', 'Európa-liga', 'Konferencialiga', 'Nemzetek Ligája', 'Világbajnokság', 'Premier League', 'La Liga', 'Bundesliga', 'Serie A', 'Ligue 1']) f = toggleLeague(f, 'soccer', l);
    expect(f.leagues.soccer).toEqual(['NB I']);
    expect(toggleLeague(f, 'soccer', 'NB I')).toBe(f);
    const vis = makeVisible(f);
    expect(vis(ev({ sport: 'soccer', series: 'hun-nb1' }))).toBe(true);
    expect(vis(ev({ sport: 'soccer', series: 'epl' }))).toBe(false);
    expect(vis(ev({ sport: 'soccer', series: 'soccer-tv' }))).toBe(true);
    expect(followedSeries(f).sort()).toEqual(['hun-nb1', 'soccer-tv']);
  });
});

describe('zászló', () => {
  it('NOB-kód, angol név és különleges eset', () => {
    expect(flagCode('GER')).toBe('de');
    expect(flagCode('SUI')).toBe('ch');
    expect(flagCode('Spain')).toBe('es');
    expect(flagCode('England')).toBe('gb-eng');
    expect(flagCode('Türkiye')).toBe('tr');
    expect(flagCode("People's Republic of China")).toBe('cn');
    expect(flagCode('FIS')).toBeNull();
  });
});

import { streamsFor } from '../src/lib/ui';
describe('stream', () => {
  it('BL, EL, KL: RTL+ Prémium jogdíj alapján; M4: m4sport.hu; ismétlés nélkül', () => {
    expect(streamsFor('ucl', []).map((s) => s.name)).toEqual(['RTL+ Prémium']);
    expect(streamsFor('uecl', []).map((s) => s.name)).toEqual(['RTL+ Prémium']);
    expect(streamsFor('hun-nb1', ['M4 Sport', 'M4 Sport+']).map((s) => s.name)).toEqual(['m4sport.hu']);
    expect(streamsFor('epl', [])).toEqual([]);
  });
});

import { mergeCompetitions } from '../src/lib/merge';
describe('verseny + TV-közvetítés összevonása', () => {
  const xc = ev({ id: 'wa', sport: 'athletics', series: 'athletics-other', name: '32nd SPAR European Cross Country Championships', allDay: true,
    start: '2026-12-12T23:00:00Z', venue: 'Park of Friendship, Beograd', country: 'SRB', source: 'worldathletics' });
  const tv = ev({ id: 'tv', sport: 'athletics', series: 'athletics-tv', name: 'Atlétikai Mezei futó Európa-bajnokság', start: '2026-12-13T09:50:00Z',
    source: 'porthu', sourceUrl: 'https://port.hu/adatlap/film/tv/atletikai-mezei-futo-europa-bajnoksag-spar-european-cross-country-championships/event-tv-1-290/movie-265993' });
  it('a mezei futó Eb kapszulája eltűnik azon a napon, a TV-kártya megkapja a helyszínt', () => {
    const r = mergeCompetitions([xc, tv]);
    expect(r.coveredDays.get('wa')).toEqual(new Set(['2026-12-13']));
    expect(r.events.find((e) => e.id === 'tv')).toMatchObject({ venue: 'Park of Friendship, Beograd', country: 'SRB' });
    const now = Date.parse('2026-12-13T08:00:00Z');
    expect(pickToday(r.events, now, '2026-12-13', r.coveredDays).multi).toEqual([]);
  });
  it('másik verseny ugyanazon a napon nem vonódik össze', () => {
    const other = { ...xc, id: 'o', name: 'Cross Internacional de Itálica' };
    expect(mergeCompetitions([other, tv]).coveredDays.size).toBe(0);
  });
});
