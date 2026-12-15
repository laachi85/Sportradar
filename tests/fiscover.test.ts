import { describe, expect, it } from 'vitest';
import type { SportEvent } from '../shared/types';
import { dayEvent, timedEvent } from '../shared/adapters/common';
import { disciplineFamily, hideTvCoveredFisRaces } from '../shared/fiscover';

const NOW = new Date('2026-12-13T07:00:00Z');

function race(id: string, series: string, name: string, venue: string, date: string, status?: SportEvent['status']): SportEvent {
  return dayEvent({ id, sport: 'winter', series, name, startDate: date, endDate: date, venue, status, source: 'fis', fetchedAt: NOW.toISOString() }, NOW);
}

// A TV-címek a 2026-12-13-i élő adatbázisból valók.
function tv(id: string, series: string, name: string, start: string): SportEvent {
  return timedEvent({ id, sport: 'winter', series, name, start, end: null, source: 'porthu', fetchedAt: NOW.toISOString(), dedupeKey: id }, NOW);
}

describe('FIS-futam és TV-közvetítés összevonása', () => {
  it('versenyszám-család magyar és angol névből', () => {
    expect(disciplineFamily('Óriás-műlesiklás 1. futam')).toBe('gs');
    expect(disciplineFamily('férfi óriás-műlesiklás')).toBe('gs');
    expect(disciplineFamily('férfi síkrossz')).toBe('skx');
    expect(disciplineFamily('Síkrossz-világkupa, férfiak')).toBe('skx');
    expect(disciplineFamily('Szuperóriás-műlesiklás')).toBe('sg');
    expect(disciplineFamily('szuper-G')).toBe('sg');
    expect(disciplineFamily('Műlesiklás 2. futam')).toBe('sl');
    expect(disciplineFamily('Lesiklás')).toBe('dh');
    expect(disciplineFamily('Downhill')).toBe('dh');
    expect(disciplineFamily('Parallel óriásműlesiklás')).toBe('pgs');
    expect(disciplineFamily('párhuzamos óriás-műlesiklás')).toBe('pgs');
    expect(disciplineFamily('HS 140')).toBeNull();
  });

  it('a TV-ben élőben adott futam napos sora rejtve, a többi marad', () => {
    const events = [
      race('fis:race:1', 'fis-al', "Val d'Isere: férfi műlesiklás", "Val d'Isere", '2026-12-13'),
      race('fis:race:2', 'fis-al', 'St. Moritz: női szuper-G', 'St. Moritz', '2026-12-18'),
      race('fis:race:3', 'fis-al', 'Val Gardena-Groeden Südtirol: férfi lesiklás', 'Val Gardena-Groeden Südtirol', '2026-12-17'),
      // Ugyanazon a napon, ugyanott, de a TV csak a férfiakat adja.
      race('fis:race:4', 'fis-cc', 'Davos: női tömegrajtos verseny', 'Davos', '2026-12-13'),
      race('fis:race:5', 'fis-cc', 'Davos: férfi tömegrajtos verseny', 'Davos', '2026-12-13'),
      // Más versenyszám ugyanott, ugyanazon a napon: marad.
      race('fis:race:6', 'fis-fs', 'Copper Mountain: férfi slopestyle', 'Copper Mountain', '2026-12-20'),
      race('fis:race:7', 'fis-fs', 'Copper Mountain: férfi félcső', 'Copper Mountain', '2026-12-20'),
      // Nincs közvetítés: marad.
      race('fis:race:8', 'fis-sb', 'Cortina: férfi snowboard cross', "Cortina d'Ampezzo", '2026-12-20'),
      tv('t1', 'fis-al', "Alpesi sí: Világkupa Val d'Isere férfiak – Műlesiklás 1. futam", '2026-12-13T08:55:00.000Z'),
      tv('t2', 'fis-al', 'Alpesi sí: Világkupa Saint Moritz nők – Szuperóriás-műlesiklás', '2026-12-18T09:15:00.000Z'),
      tv('t3', 'fis-al', 'Alpesi sí: Világkupa Val Gardena férfiak – Downhill', '2026-12-17T10:45:00.000Z'),
      tv('t4', 'fis-cc', 'Sífutás: Világkupa Davos férfiak – Tömegrajtos', '2026-12-13T10:00:00.000Z'),
      tv('t5', 'fis-fs', 'Szabadstílusú sí: Világkupa Copper Mountain férfi és női verseny – Félcső', '2026-12-20T18:45:00.000Z'),
    ];
    const ids = hideTvCoveredFisRaces(events).map((e) => e.id);
    expect(ids).toEqual(['fis:race:4', 'fis:race:6', 'fis:race:8', 't1', 't2', 't3', 't4', 't5']);
  });

  it('más nap, más sorozat vagy lemondott futam: nem rejtjük', () => {
    const events = [
      race('a', 'fis-al', "Val d'Isere: férfi műlesiklás", "Val d'Isere", '2026-12-14'),
      race('b', 'fis-sb', "Val d'Isere: férfi műlesiklás", "Val d'Isere", '2026-12-13'),
      race('c', 'fis-al', "Val d'Isere: férfi műlesiklás", "Val d'Isere", '2026-12-13', 'cancelled'),
      tv('t1', 'fis-al', "Alpesi sí: Világkupa Val d'Isere férfiak – Műlesiklás 1. futam", '2026-12-13T08:55:00.000Z'),
    ];
    expect(hideTvCoveredFisRaces(events).map((e) => e.id)).toEqual(['a', 'b', 'c', 't1']);
  });
});

describe('App: FIS-futam és TV-adás összevonása (mergeCompetitions)', () => {
  it('a férfi sáncverseny adása nem rejti el a női versenyt; a lefedett futam helyszínt és országot ad', async () => {
    const { mergeCompetitions } = await import('../src/lib/merge');
    const women = { ...race('fis:race:w', 'fis-jp', 'Titisee-Neustadt: női egyéni verseny', 'Titisee-Neustadt', '2026-12-13'), country: 'GER' };
    const men = { ...race('fis:race:m', 'fis-jp', 'Titisee-Neustadt: férfi egyéni verseny', 'Titisee-Neustadt', '2026-12-13'), country: 'GER' };
    const show = tv('t', 'fis-jp', 'Síugrás: Világkupa Titisee Neustadt férfiak – HS 142', '2026-12-13T14:30:00.000Z');
    const r = mergeCompetitions([women, men, show]);
    expect([...r.coveredDays.keys()]).toEqual(['fis:race:m']);
    expect(r.events.find((e) => e.id === 't')).toMatchObject({ venue: 'Titisee-Neustadt', country: 'GER' });
  });
});
