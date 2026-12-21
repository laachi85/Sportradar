import { describe, expect, it } from 'vitest';
import { groupByComp } from '../src/lib/today';

// 12-19 Laachi: a „Ma még” versenyenként (FotMob-minta): egy csoport = Sportág · Verseny, időrend marad.
type E = { id: string; sport: string; comp: string; stage: string };
const e = (id: string, sport: string, comp: string, stage = ''): E => ({ id, sport, comp, stage });
const g = (l: E[]) => groupByComp(l, (x) => x);

describe('versenyenkénti csoportok', () => {
  const list = [e('1', 'Labdarúgás', 'NB I', '18. forduló'), e('2', 'Kézilabda', 'BL', 'Csoportkör'), e('3', 'Labdarúgás', 'Championship', '22. forduló'), e('4', 'Labdarúgás', 'NB I', '18. forduló'), e('5', 'Kézilabda', 'BL', 'Csoportkör')];
  it('a csoportok az első eseményük sorrendjében, bennük időrend', () => {
    expect(g(list).map((x) => [x.comp, x.items.map((i) => i.id)])).toEqual([
      ['NB I', ['1', '4']],
      ['BL', ['2', '5']],
      ['Championship', ['3']],
    ]);
  });
  it('közös szakasz a fejlécbe kerül', () => expect(g(list)[0]!.stage).toBe('18. forduló'));
  it('eltérő szakasznál a fejlécben nincs szakasz (a sorokban marad)', () => expect(g([e('1', 'Labdarúgás', 'Kupa', 'Negyeddöntő'), e('2', 'Labdarúgás', 'Kupa', 'Elődöntő')])[0]!.stage).toBe(''));
  it('ugyanaz a versenynév más sportágban külön csoport', () => expect(g([e('1', 'Kézilabda', 'BL'), e('2', 'Labdarúgás', 'BL')])).toHaveLength(2));
  it('verseny nélküli esemény a sportág csoportjába kerül', () => expect(g([e('1', 'Biatlon', ''), e('2', 'Biatlon', '')])).toMatchObject([{ sport: 'Biatlon', comp: '', items: [{}, {}] }]));
  it('üres lista: nincs csoport', () => expect(g([])).toEqual([]));
});

import { pickToday } from '../src/lib/today';
import { shownAs } from '../src/components/ui';
// 12-19 22:08 Laachi: a „ma lezajlott események” időrendben (a legkorábbi elöl), nem fordítva.
describe('ma lezajlottak sorrendje', () => {
  const ev = (id: string, hh: string) => ({ id, series: 'seriea', sport: 'soccer', name: `${id}: A – B`, venue: null, participants: [{ name: 'A' }, { name: 'B' }], start: `2026-12-19T${hh}:00:00Z`, startDate: '2026-12-19', endDate: '2026-12-19', allDay: false }) as never;
  it('a legkorábban lezajlott áll elöl', () => {
    const { finished } = pickToday([ev('b', '12'), ev('a', '08'), ev('c', '15')], Date.parse('2026-12-19T22:00:00Z'), '2026-12-19');
    expect(finished.map((e: { id: string }) => e.id)).toEqual(['a', 'b', 'c']);
  });
});

// 12-21 Laachi: az élő darts (adás 20:00-tól, a kiírt meccs 21:15) a 20:30-as műlesiklás fölött állt.
describe('Ma: a sorrend a kiírt időből', () => {
  const day = '2026-12-21';
  const ev = (id: string, start: string) => ({ id, end: `${day}T22:00:00Z`, series: 'pdc', sport: 'darts', name: id, venue: null, participants: [], start, startDate: start.slice(0, 10), endDate: start.slice(0, 10), allDay: false }) as never;
  const app = (matches: Map<string, never[]>, now: string) => ({ matches, now: new Date(now), today: day });
  const run = (events: never[], matches: Map<string, never[]>, now: string) => {
    const a = app(matches, now);
    return pickToday(events, a.now.getTime(), day, undefined, (e) => shownAs(e, a).start);
  };
  const ids = (l: { id: string }[]) => l.map((e) => e.id);
  const tv = ev('tv', `${day}T19:00:00Z`);
  const ski = ev('ski', `${day}T19:30:00Z`);

  it('a közvetítés a zajló meccse ideje szerint áll, nem az adás kezdete szerint', () => {
    const m = new Map([['tv', [ev('m1', `${day}T19:00:00Z`), ev('m2', `${day}T20:15:00Z`)]]]);
    const { rest } = run([tv, ski], m, `${day}T20:40:00Z`);
    expect(ids(rest)).toEqual(['ski', 'tv']);
  });
  it('amíg az adás első meccse megy, a közvetítés marad elöl', () => {
    const m = new Map([['tv', [ev('m1', `${day}T19:00:00Z`), ev('m2', `${day}T20:15:00Z`)]]]);
    expect(ids(run([tv, ski], m, `${day}T19:40:00Z`).rest)).toEqual(['tv', 'ski']);
  });
});
