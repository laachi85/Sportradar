import { describe, expect, it } from 'vitest';
import { BY_ID, makeVisible, rowOf, upgradeLabels } from '../shared/follow';
import type { SportEvent } from '../shared/types';

// 12-14 Laachi: a hazai bajnokság és a Magyar Kupa (és a német bajnokság/kupa) külön sorban a Követésben.
const ev = (sport: string, series: string, name: string) => ({ id: name, sport, series, name, start: '2026-12-19T15:00:00.000Z', status: 'upcoming' }) as unknown as SportEvent;
const label = (item: string, e: SportEvent) => BY_ID.get(item)!.lg[rowOf(BY_ID.get(item)!, e)]?.label;

describe('Követés: bajnokság és kupa külön sorban', () => {
  it('a név dönt: Kupa → kupasor, a többi → bajnokság', () => {
    expect(label('handball', ev('handball', 'hun-hb-men', 'NB I · 13. forduló: Csurgói KK – One Veszprém HC'))).toBe('K&H Férfi Liga (NB I)');
    expect(label('handball', ev('handball', 'hun-hb-men', 'Magyar Kupa · Negyeddöntő: Gyöngyös – Veszprém'))).toBe('Férfi Magyar Kupa');
    expect(label('handball', ev('handball', 'hun-hb-women', 'Női NB I · 10. forduló: Kisvárda – Budaörs'))).toBe('K&H Női Liga (NB I)');
    expect(label('handball', ev('handball', 'hun-hb-women', 'Női Magyar Kupa · 3. forduló: Eszterházy – Kisvárda'))).toBe('Női Magyar Kupa');
    expect(label('volleyball', ev('volleyball', 'hun-vb-men', 'Magyar Kupa · Negyeddöntő: Kaposvár – MEAFC'))).toBe('Férfi Magyar Kupa');
    expect(label('volleyball', ev('volleyball', 'hun-vb-women', 'Női Extraliga · 9. forduló: Vasas – Békéscsaba'))).toBe('Női Extraliga');
    expect(label('handball', ev('handball', 'hbl', 'Kézilabda: Német bajnokság – THW Kiel - Melsungen, 17. forduló'))).toBe('Német bajnokság');
    expect(label('handball', ev('handball', 'hbl', 'DHB-Kupa · Negyeddöntő: Kiel – Flensburg'))).toBe('Német Kupa, Szuperkupa');
    expect(label('handball', ev('handball', 'hbl', 'Német Szuperkupa: Füchse Berlin – Magdeburg'))).toBe('Német Kupa, Szuperkupa');
  });

  it('csak a bajnokság bekapcsolva: a kupameccs nem látszik', () => {
    const vis = makeVisible({ items: ['handball'], leagues: { handball: ['K&H Női Liga (NB I)'] } });
    expect(vis(ev('handball', 'hun-hb-women', 'Női NB I · 10. forduló: Kisvárda – Budaörs'))).toBe(true);
    expect(vis(ev('handball', 'hun-hb-women', 'Női Magyar Kupa · 3. forduló: Eszterházy – Kisvárda'))).toBe(false);
  });

  it('a régi közös sor mindkét új sort bekapcsolja', () => {
    const f = upgradeLabels({ items: ['handball', 'volleyball'], leagues: { handball: ['Női NB I, Magyar Kupa', 'Német bajnokság, DHB-Kupa'], volleyball: ['Férfi Extraliga, Magyar Kupa'] } });
    expect(f.leagues.handball).toEqual(['K&H Női Liga (NB I)', 'Női Magyar Kupa', 'Német bajnokság', 'Német Kupa, Szuperkupa']);
    expect(f.leagues.volleyball).toEqual(['Férfi Extraliga', 'Férfi Magyar Kupa']);
  });
});
