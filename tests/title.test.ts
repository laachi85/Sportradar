import { describe, expect, it } from 'vitest';
import { titleParts, kicker } from '../src/lib/title';
import type { SportEvent } from '../shared/types';

const ev = (series: string, sport: string, name: string, extra: Record<string, unknown> = {}) =>
  ({ series, sport, name, venue: null, participants: [], ...extra }) as never;

describe('titleParts', () => {
  it('TV darts: nincs „Darts · Darts:” ismétlés, a nap alcím', () => {
    const t = titleParts(ev('darts-tv', 'darts', 'Darts: PDC Világbajnokság – 2. nap'));
    expect(kicker(t)).toBe('Darts');
    expect([t.title, t.sub]).toEqual(['PDC Világbajnokság', '2. nap']);
  });
  it('TV kézi Eb csak kötőjelekkel: párosítás a cím, a torna és a szakasz alcím', () => {
    const t = titleParts(ev('handball-tv', 'handball', 'Női kézilabda Európa-bajnokság - Dánia - Norvégia középdöntő mérkőzés'));
    expect([t.title, t.sub]).toEqual(['Dánia – Norvégia', 'Női kézilabda Európa-bajnokság · Középdöntő']);
    expect(kicker(t)).toBe('Kézilabda');
  });
  it('TV K&H Liga forduló', () => {
    const t = titleParts(ev('handball-tv', 'handball', 'Kézilabda: K&H Liga, férfiak – BEPELOG Dabas - Liqui Moly NEKA, 12. forduló'));
    expect([t.title, t.sub]).toEqual(['BEPELOG Dabas – Liqui Moly NEKA', 'K&H Liga, férfiak · 12. forduló']);
  });
  it('TV Ligakupa szakasz előtaggal', () => {
    const t = titleParts(ev('soccer-tv', 'soccer', 'Labdarúgás: Angol Ligakupa – Negyeddöntő: Liverpool - Bournemouth'));
    expect([kicker(t), t.title, t.sub]).toEqual(['Labdarúgás', 'Liverpool – Bournemouth', 'Angol Ligakupa · Negyeddöntő']);
  });
  it('TV szakág az előtagból', () => {
    const t = titleParts(ev('cycling-tv', 'cycling', 'Ciklokrossz: HG Cross – Nők'));
    expect([kicker(t), t.title, t.sub]).toEqual(['Ciklokrossz', 'HG Cross', 'Nők']);
  });
  it('NBA: szervező és sportág, a csapatnevek maradnak', () => {
    const t = titleParts(ev('nba', 'basketball', 'Atlanta Hawks – Boston Celtics', { participants: [{}, {}] }));
    expect([kicker(t), t.title, t.sub]).toEqual(['Kosárlabda', 'Atlanta Hawks – Boston Celtics', 'NBA · Alapszakasz']);
  });
  it('FIS: a helyszín nem ismétlődik a címben, a sportág nem duplázódik', () => {
    const t = titleParts(ev('fis-al', 'winter', 'Alta Badia: férfi műlesiklás', { venue: 'Alta Badia, ITA' }));
    expect([kicker(t), t.title]).toEqual(['FIS · Alpesi sí', 'Férfi műlesiklás']);
  });
  it('Biatlon: a sportág és a hely nem ismétlődik a címben', () => {
    expect(titleParts(ev('ibu-wc', 'biathlon', 'Biatlon Világkupa: Hochfilzen', { venue: 'Hochfilzen', country: 'AUT' })).title).toBe('Világkupa');
  });
  it('F1: futam alcímben', () => {
    const t = titleParts(ev('f1', 'motorsport', 'Abu-dzabi Nagydíj – Időmérő'));
    expect([kicker(t), t.title, t.sub]).toEqual(['Formula–1', 'Abu-dzabi Nagydíj', 'Időmérő']);
  });
  it('IJF: cselgáncs a sportág szava', () => {
    expect(kicker(titleParts(ev('ijf', 'combat', 'Baku Grand Slam')))).toBe('IJF · Cselgáncs');
  });
});

describe('titleParts – határesetek', () => {
  it('Műkorcsolya és Jégtánc előtag levágva', () => {
    const t = titleParts(ev('figureskating-tv', 'figureskating', 'Műkorcsolya és Jégtánc Grand Prix – Döntő: Női szabadprogram'));
    expect([kicker(t), t.title, t.sub]).toEqual(['Műkorcsolya', 'Grand Prix', 'Döntő: Női szabadprogram']);
  });
  it('„Női verseny - Glasgow” nem párosítás', () => {
    const t = titleParts(ev('cycling-tv', 'cycling', 'Terepkerékpár világkupa-sorozat – Női verseny - Glasgow'));
    expect([t.title, t.sub]).toEqual(['Terepkerékpár világkupa-sorozat', 'Női verseny - Glasgow']);
  });
  it('sportág szava a liga elől', () => {
    expect(titleParts(ev('volleyball-tv', 'volleyball', 'Röplabda, TippmixPro Női Extraliga – KNRC - TFSE mérkőzés')).sub).toBe('TippmixPro Női Extraliga');
  });
  it('alcím nem ismétli a fejlécet', () => {
    expect(titleParts(ev('uci-gravel', 'cycling', 'Kerékpáros vb – Gravel')).sub).toBe('');
  });
});

describe('versenynevek egységesítése (21:52)', () => {
  const c = (series: string, sport: string, name: string, venue: string | null, country: string | null) =>
    titleParts({ series, sport, name, venue, country, participants: [], allDay: true, startDate: '2026-12-01', endDate: '2026-12-07' } as never);
  it('World Aquatics: magyar típus, nem elöl, divízió alcím', () => {
    const t = c('wa-waterpolo', 'waterpolo', "Women's Water Polo World Cup 2027, Division 2", 'Coimbra', 'Portugal');
    expect([kicker(t), t.title, t.sub]).toEqual(['World Aquatics · Vízilabda', 'Női vízilabda-világkupa', '2. divízió']);
  });
  it('FIS: a helyszín helyett „Világkupa”, a hely a helyszínsorban', () => {
    const t = c('fis-al', 'winter', 'Adelboden', 'Adelboden', 'SUI');
    expect([kicker(t), t.title]).toEqual(['FIS · Alpesi sí', 'Világkupa']);
  });
  it('IJF: „Paris Grand Slam” → Grand Slam', () => {
    expect(c('ijf', 'combat', 'Paris Grand Slam', 'Paris', 'France').title).toBe('Grand Slam');
    expect(c('ijf', 'combat', 'Hungary Grand Slam', 'Budapest', 'Hungary').title).toBe('Grand Slam');
  });
  it('ciklokrossz forduló, a hely kimarad', () => {
    const t = c('uci-cx', 'cycling', 'Cyclo-cross World Cup #3, Glasgow Scotland', 'Glasgow Scotland', 'GBR');
    expect([t.title, t.sub]).toEqual(['Ciklokrossz-világkupa', '3. forduló']);
  });
  it('tulajdonnév marad, a „(női)” alcímbe kerül', () => {
    const t = c('uci-road', 'cycling', 'Ronde van Vlaanderen (női)', 'Markt', 'BEL');
    expect([t.title, t.sub]).toEqual(['Ronde van Vlaanderen', 'Női']);
  });
  it('atlétikai vb: év és város kimarad', () => {
    expect(c('athletics-champs', 'athletics', 'World Athletics Championships Beijing 2027', 'National Stadium, Beijing', 'CHN').title).toBe('Atlétikai világbajnokság');
  });
});

describe('22:30 két fél a címben', () => {
  const base = { sport: 'handball', venue: null, participants: [] } as const;
  it('TV-meccs: két fél és a sorozat alcímben', () => {
    const t = titleParts({ ...base, series: 'handball-tv', name: 'Női kézilabda Európa-bajnokság – Horvátország - Lengyelország középdöntő mérkőzés' } as never);
    expect(t.sides).toEqual(['Horvátország', 'Lengyelország']);
  });
  it('UFC: „vs” elválasztó, az esemény neve alcím', () => {
    const t = titleParts({ sport: 'combat', series: 'ufc', venue: null, participants: [], name: 'UFC Fight Night: Adesanya vs Kopylov' } as never);
    expect(t.sides).toEqual(['Adesanya', 'Kopylov']);
    const g = titleParts({ sport: 'combat', series: 'ufc', venue: null, participants: [], name: 'UFC 335: Oliveira vs. Lopes' } as never);
    expect(g.sides).toEqual(['Oliveira', 'Lopes']);
    expect(g.sub).toBe('UFC 335');
  });
  it('nem párosítás: nincs két fél', () => {
    const t = titleParts({ sport: 'cycling', series: 'cycling-tv', venue: null, participants: [], name: 'Terepkerékpár világkupa-sorozat – Női verseny - Glasgow' } as never);
    expect(t.sides).toBeUndefined();
  });
});

import { SERIES } from '../shared/catalog';
describe('rövid fejléc minden sorozatnál (00:13)', () => {
  const ev = (series: string, sport: string, name: string) => ({ id: 'x', series, sport, name, venue: null, country: null, participants: [], allDay: true, source: 'x', startDate: '2026-12-20', endDate: '2026-12-20', start: '2026-12-20T00:00:00Z' }) as unknown as SportEvent;
  it('PDC és WST: rövid szervező, a szakág-előtag nem ismétlődik a címben', () => {
    expect(titleParts(ev('pdc', 'darts', 'Darts-világbajnokság'))).toMatchObject({ league: 'PDC', sport: 'Darts', title: 'Darts-világbajnokság' });
    expect(titleParts(ev('wst', 'snooker', 'Snooker: Scottish Open'))).toMatchObject({ league: 'WST', sport: 'Snooker', title: 'Scottish Open' });
  });
  it('egyik sorozat fejléce sem zárójeles és nem hosszú', () => {
    for (const s of SERIES.filter((x) => !x.tvOnly)) {
      const t = titleParts(ev(s.id, s.sport, 'Verseny'));
      expect(t.league, s.id).not.toMatch(/\(/);
      expect(t.league.length, s.id).toBeLessThanOrEqual(26);
    }
  });
});
