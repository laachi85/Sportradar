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
