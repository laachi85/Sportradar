import { describe, expect, it } from 'vitest';
import { timedEvent } from '../shared/adapters/common';
import { BY_ID, makeVisible, rowOf, upgradeLabels, type FollowState } from '../shared/follow';
import type { SportEvent } from '../shared/types';

/** 12-19 Laachi: „szerintem szeretik az emberek külön látni” – a nagy körversenyek, a monumentumok és a Tour de Hongrie külön sorban. */
const now = new Date('2026-12-19T12:00:00Z');
let n = 0;
const ev = (series: string, name: string): SportEvent =>
  timedEvent({ source: 'uci', fetchedAt: now.toISOString(), id: `c:${n++}`, sport: 'cycling', series, name, start: '2027-05-08T10:00:00Z', end: null }, now);
const it0 = BY_ID.get('cycling')!;
const label = (name: string, series = 'uci-road') => it0.lg[rowOf(it0, ev(series, name))]?.label;

describe('Kerékpár: országúti sorok', () => {
  it('a versenyek a saját sorukba kerülnek', () => {
    for (const n of ["Giro d'Italia", 'Tour de France', 'La Vuelta Ciclista a España', "Giro d'Italia Women", 'Tour de France Femmes avec Zwift', 'Vuelta España Femenina by Carrefour.es'])
      expect(label(n), n).toBe('Nagy körversenyek (Tour, Giro, Vuelta)');
    for (const n of ['Milano-Sanremo', 'Milano Sanremo Women', 'Ronde van Vlaanderen', 'Paris-Roubaix Hauts-de-France', 'Liège-Bastogne-Liège Femmes', 'Il Lombardia'])
      expect(label(n), n).toBe('Monumentumok');
    for (const n of ['Vuelta a Burgos Feminas', 'Tour de Suisse', 'Dwars door Vlaanderen - A travers la Flandre', 'Strade Bianche', 'Paris-Nice'])
      expect(label(n), n).toBe('Többi World Tour verseny');
    expect(label('Tour de Hongrie')).toBe('Tour de Hongrie');
    expect(label('Kerékpáros vb – Országúti')).toBe('Világbajnokság');
  });

  it('a régi „Országúti” választás minden új országúti sort bekapcsol, a többit nem', () => {
    const f: FollowState = { items: ['cycling'], leagues: { cycling: ['Országúti', 'Pálya'] } };
    expect(upgradeLabels(f).leagues.cycling).toEqual(['Tour de Hongrie', 'Nagy körversenyek (Tour, Giro, Vuelta)', 'Monumentumok', 'Többi World Tour verseny', 'Pálya']);
  });

  it('csak a nagy körversenyek: a TV-adásuk is látszik, a többi verseny nem', () => {
    const v = makeVisible({ items: ['cycling'], leagues: { cycling: ['Nagy körversenyek (Tour, Giro, Vuelta)'] }, tvOff: ['cycling'] });
    expect(v(ev('uci-road', "Giro d'Italia"))).toBe(true);
    expect(v(ev('cycling-tv', "Kerékpár: Giro d'Italia, 3. szakasz"))).toBe(true);
    expect(v(ev('uci-road', 'Tour de Suisse'))).toBe(false);
    expect(v(ev('cycling-tv', 'Kerékpár: Tour Down Under, 1. szakasz'))).toBe(false);
  });
});

import { uci } from '../shared/adapters/uci';
import { fixtureCtx } from './helpers';
describe('UCI: Tour de Hongrie a ProSeries-ből', () => {
  it('a 2.Pro osztályból csak a Tour de Hongrie jön, kiemelve; a Vuelta is kiemelt', async () => {
    const ev = await uci.run(fixtureCtx('2026-12-19T10:00:00Z', [[/ROA&raceClass=2\.Pro/, 'uci_ROA_2Pro.json'], [/./, 'uci_empty.json']]));
    expect(ev.map((e) => e.name)).toEqual(['Tour de Hongrie']);
    expect(ev[0]).toMatchObject({ series: 'uci-road', country: 'HUN', featured: true, startDate: '2027-05-12', endDate: '2027-05-16' });
    const wt = await uci.run(fixtureCtx('2026-12-19T10:00:00Z', [[/ROA&raceClass=2\.UWT/, 'uci_ROA_2Pro.json'], [/./, 'uci_empty.json']]));
    expect(wt.find((e) => /Vuelta/.test(e.name))?.featured).toBe(true);
  });
});
