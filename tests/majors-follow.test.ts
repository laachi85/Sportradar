// 12-14 Laachi: a Követésben a vb/Eb/olimpia mindenhol ugyanazzal a névvel, külön sorban, szakaszokba tagolva.
import { describe, expect, it } from 'vitest';
import { BY_ID, ITEMS, KIND_LABEL, champKind, makeVisible, rowOf, upgradeLabels, type FollowState, type Section } from '../shared/follow';
import { followedSeries, toggleLeague } from '../src/lib/follow';
import type { SportEvent } from '../shared/types';

const ev = (sport: string, series: string, name: string) => ({ id: 'x', sport, series, name }) as unknown as SportEvent;
const lbl = (id: string) => BY_ID.get(id)!.lg.map((l) => l.label);
const ORDER: Section[] = ['hun', 'world', 'europe', 'pro'];

describe('Követés: egységes nagy torna sorok', () => {
  it('nincs összevont vagy eltérő nevű torna-sor (pl. „Vb, Eb, olimpia”, „Ökölvívás: olimpia”)', () => {
    const bad = ITEMS.filter((i) => i.id !== 'multisport').flatMap((i) => i.lg.map((l) => `${i.id}: ${l.label}`)).filter((x) => {
      const l = x.split(': ')[1]!;
      // a „Rali-vb (WRC)” típusú sorozatnév tulajdonnév, nem torna-sor
      return /(^|[\s,(])(vb|eb|olimpia)($|[\s,)])/i.test(l) && !/^(Olimpia|Világbajnokság|Európa-bajnokság)$/.test(l);
    });
    expect(bad).toEqual([]);
    for (const i of ITEMS) for (const l of i.lg) if (l.kind) expect(l.label).toBe(KIND_LABEL[l.kind]);
  });
  it('a szakaszok sorrendje Hazai → Világverseny → Európai → Ligák; elöl Olimpia, Világbajnokság, illetve Európa-bajnokság', () => {
    for (const i of ITEMS) {
      const secs = i.lg.map((l) => ORDER.indexOf(l.sec));
      expect(secs, i.id).toEqual([...secs].sort((a, b) => a - b));
      const world = i.lg.filter((l) => l.sec === 'world').map((l) => l.label);
      if (world.includes('Világbajnokság')) expect(world.indexOf('Világbajnokság'), i.id).toBe(world.includes('Olimpia') ? 1 : 0);
      if (world.includes('Olimpia')) expect(world[0], i.id).toBe('Olimpia');
      const eu = i.lg.filter((l) => l.sec === 'europe').map((l) => l.label);
      if (eu.includes('Európa-bajnokság') && i.id !== 'multisport') expect(eu[0], i.id).toBe('Európa-bajnokság');
      expect(new Set(lbl(i.id)).size, i.id).toBe(i.lg.length);
    }
  });
  it('champKind: név alapján, selejtező és klubnév nem számít', () => {
    expect(champKind('Olimpia, kézilabda · Los Angeles')).toBe('og');
    expect(champKind('Férfi kézilabda-világbajnokság · Németország')).toBe('wc');
    expect(champKind('Falun, vb: férfi csapatsprint')).toBe('wc');
    expect(champKind('Női kézilabda Eb · Döntő')).toBe('ec');
    expect(champKind('Tollaslabda, Európa Játékok · Isztambul')).toBe('eg');
    expect(champKind('Súlyemelő olimpiai kvalifikáció')).toBeNull();
    expect(champKind('Női vízilabda-vk, 1. divízió')).toBeNull();
    // az Euroliga sorozatnak nincs torna-sora, így az „Olimpia Milan” nem kerül az olimpiához
    const bb = BY_ID.get('basketball')!;
    expect(bb.lg[rowOf(bb, ev('basketball', 'euroleague', 'Besiktas – Armani Olimpia Milan'))]!.label).toBe('Euroliga');
  });
  it('csak az Eb-t követve: a vegyes sorozatból az Eb látszik, a vb és az olimpia nem; a TV-adás is a torna sorát követi', () => {
    let f: FollowState = { items: ['handball'], leagues: { handball: ['Európa-bajnokság'] } };
    const vis = makeVisible(f);
    expect(vis(ev('handball', 'hb-champs', 'Férfi kézilabda Európa-bajnokság · Spanyolország'))).toBe(true);
    expect(vis(ev('handball', 'ehf', 'Női kézilabda Eb · Döntő: W.M61 – W.M62'))).toBe(true);
    expect(vis(ev('handball', 'hb-champs', 'Férfi kézilabda-világbajnokság · Németország'))).toBe(false);
    expect(vis(ev('handball', 'hb-champs', 'Olimpia, kézilabda · Los Angeles'))).toBe(false);
    expect(vis(ev('handball', 'ehf', 'Női EHF Európa-liga: Viborg – Lokomotiva'))).toBe(false);
    expect(vis(ev('handball', 'handball-tv', 'Kézilabda Eb: Magyarország – Norvégia'))).toBe(true);
    expect(vis(ev('handball', 'handball-tv', 'Kézilabda: felkészülési torna'))).toBe(true); // Egyéb TV be
    f = toggleLeague(f, 'handball', 'Világbajnokság');
    expect(makeVisible(f)(ev('handball', 'handball-tv', 'Kézilabda-vb: Magyarország – Svédország'))).toBe(true);
    // vívás: eddig nem lehetett szűkíteni
    const fen = makeVisible({ items: ['fencing'], leagues: { fencing: ['Olimpia'] } });
    expect(fen(ev('fencing', 'fie', 'Olimpia, vívás · Los Angeles'))).toBe(true);
    expect(fen(ev('fencing', 'fie', 'Vívó-világbajnokság · Tashkent'))).toBe(false);
    expect(fen(ev('fencing', 'fie', 'Párbajtőr Grand Prix · Doha'))).toBe(false);
  });
});

describe('Követés: régi címkék átírása (semmi nem vész el)', () => {
  it('összevont sor → mindhárom új sor; meglévő címke marad; ismeretlen címke elhagyva', () => {
    const f = upgradeLabels({ items: ['handball', 'soccer', 'volleyball'], leagues: { handball: ['Férfi NB I, Magyar Kupa', 'Vb, Eb, olimpia'], soccer: ['Világbajnokság', 'U21-es Eb', 'nincs ilyen'], volleyball: ['Eb, Európa-liga'] } });
    expect(f.leagues.handball).toEqual(['K&H Férfi Liga (NB I)', 'Férfi Magyar Kupa', 'Olimpia', 'Világbajnokság', 'Európa-bajnokság']);
    expect(f.leagues.soccer).toEqual(['Világbajnokság', 'U21-es Európa-bajnokság']);
    expect(f.leagues.volleyball).toEqual(['Európa-bajnokság', 'Európa-liga']);
    expect(upgradeLabels(f)).toBe(f); // második futás nem változtat
    const fresh = { items: ['soccer'], leagues: {} };
    expect(upgradeLabels(fresh)).toBe(fresh);
  });
  it('minden régi címkével mentett követés: ugyanazok az események látszanak (vagy több), egy sem tűnik el', () => {
    const samples: [string, string, string, string][] = [
      ['handball', 'EHF (Eb, vb, BL)', 'ehf', 'Női kézilabda Eb · Döntő'],
      ['waterpolo', 'Eb', 'ea-wp-champs', 'Férfi vízilabda-Eb, 1. divízió'],
      ['swimming', 'Műugrás', 'wa-diving', 'Olimpia, műugrás · Los Angeles'],
      ['swimming', 'Úszó-Eb', 'ea-swimming', 'Rövidpályás úszó-Eb'],
      ['ski', 'Síugrás', 'fis-jp', 'Falun, vb: férfi csapatverseny'],
      ['combat', 'Ökölvívás: olimpia', 'boxing-champs', 'Olimpia, ökölvívás · Los Angeles'],
      ['bob', 'Világkupa, vb, Eb', 'ibsf', 'Winterberg: férfi kettesbob, Eb'],
      ['speedskating', 'Rövidpálya', 'isu-st', 'Rövidpálya: Világbajnokság'],
    ];
    for (const [id, old, series, name] of samples) {
      const sport = BY_ID.get(id)!.sport;
      // a worker (push) a régi címkével mentett követést kapja: a makeVisible maga írja át
      expect(makeVisible({ items: [id], leagues: { [id]: [old] }, tvOff: [id] })(ev(sport, series, name)), `${id}: ${old}`).toBe(true);
    }
  });
  it('iCal: a kiválasztott sorok sorozatai és a TV-sorozat', () => {
    expect(followedSeries({ items: ['handball'], leagues: { handball: ['Európa-bajnokság'] } }).sort()).toEqual(['ehf', 'handball-tv', 'hb-champs']);
    expect(followedSeries({ items: ['fencing'], leagues: {} }).sort()).toEqual(['fencing-tv', 'fie']);
  });
});
