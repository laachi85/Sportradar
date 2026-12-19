import { describe, expect, it } from 'vitest';
import { catchAllSport, classifyProgram } from '../shared/adapters/porthu';
import { SERIES, SPORTS } from '../shared/catalog';

describe('Kajak-kenu, asztalitenisz, evezés a TV-műsorból', () => {
  it('felismeri a közvetítést', () => {
    expect(classifyProgram('Kajak-kenu: Világkupa, Szeged')?.sport).toBe('canoe');
    expect(classifyProgram('Kajak-kenu világbajnokság')?.sport).toBe('canoe');
    expect(classifyProgram('Gyorsasági kajak-kenu Európa-bajnokság')?.sport).toBe('canoe');
    expect(classifyProgram('Asztalitenisz: WTT Champions')?.sport).toBe('tabletennis');
    expect(classifyProgram('Evezés: Európa-bajnokság')?.sport).toBe('rowing');
  });
  it('összefoglalót és mást nem vesz fel', () => {
    expect(classifyProgram('Kajak-kenu összefoglaló')).toBeNull();
    expect(classifyProgram('Kenuzás a Tiszán – természetfilm')).toBeNull();
  });
  it('van sportág és TV-sorozat a követéshez', () => {
    for (const id of ['canoe', 'tabletennis', 'rowing'] as const) {
      expect(SPORTS.some((s) => s.id === id)).toBe(true);
      expect(SERIES.some((s) => s.id === `${id}-tv` && s.tvOnly)).toBe(true);
    }
  });
});

describe('Minden appbeli sportág felismerése a TV-műsorban (12-13)', () => {
  it('új sportágak', () => {
    const cases: [string, string][] = [
      ['Sportlövészet: Bajnokok Ligája Málta', 'shooting'],
      ['Íjászat: világkupa-döntő', 'archery'],
      ['Súlyemelés: Európa-bajnokság', 'weightlifting'],
      ['Triatlon: T50 világbajnoki sorozat', 'triathlon'],
      ['Díjugratás: Világkupa-döntő', 'equestrian'],
      ['Lovassport: Fogathajtó-vb', 'equestrian'],
      ['SailGP: Hong Kong', 'sailing'],
      ['Vitorlázás: America\'s Cup', 'sailing'],
      ['Tollaslabda: All England Open', 'badminton'],
      ['Squash: British Open', 'squash'],
      ['Taekwondo: Grand Prix', 'taekwondo'],
      ['Torna: világbajnokság', 'gymnastics'],
      ['Sportmászás: világkupa', 'climbing'],
      ['Szörf: WSL', 'surfing'],
      ['Baseball: MLB', 'baseball'],
      ['Birkózás: Európa-bajnokság', 'combat'],
    ];
    for (const [t, s] of cases) expect(classifyProgram(t)?.sport, t).toBe(s);
  });
  it('motorsport sorozatonként; rali önálló TV-sorozat, Dakar saját sorozat', () => {
    expect(classifyProgram('Superbike-vb: Phillip Island')).toMatchObject({ sport: 'motorsport', series: 'worldsbk' });
    expect(classifyProgram('Autósport: WEC, Le Mans-i 24 órás')).toMatchObject({ sport: 'motorsport', series: 'wec' });
    expect(classifyProgram('Formula E: Monaco')).toMatchObject({ sport: 'motorsport', series: 'formulae' });
    expect(classifyProgram('Rali: WRC, Monte-Carlo')).toMatchObject({ sport: 'motorsport', tvSeries: 'motorsport-tv' });
    expect(classifyProgram('WRC: Rallye Monte-Carlo')).toMatchObject({ sport: 'motorsport', series: 'wrc' });
    expect(classifyProgram('Rali-világbajnokság: Svéd rali')).toMatchObject({ sport: 'motorsport', series: 'wrc' });
    expect(classifyProgram('Dakar-rali')).toMatchObject({ sport: 'motorsport', series: 'dakar' });  // 12-19: saját sorozat (rallyraid.ts)
    expect(classifyProgram('Szabadstílusú sí: Világkupa Copper Mountain')?.sport).toBe('winter');
    expect(classifyProgram('Curling: Európa-bajnokság')).toMatchObject({ sport: 'winter', series: 'curling' });
  });
  it('nem vesz fel tévesen', () => {
    expect(classifyProgram('Agytorna')).toBeNull();
    expect(classifyProgram('Lóverseny: Kincsem+ Tuti')?.sport).toBe('horseracing');
    expect(classifyProgram('Hosszútávú úszás: Eb')?.sport).not.toBe('motorsport');
    expect(classifyProgram('Tornádó – természetfilm')).toBeNull();
  });
  it('minden TV-ből jövő sportágnak van követhető TV-sorozata a katalógusban', () => {
    for (const id of ['gymnastics', 'climbing', 'surfing', 'archery', 'shooting', 'weightlifting', 'triathlon', 'equestrian', 'sailing', 'badminton', 'squash', 'taekwondo', 'baseball', 'motorsport'] as const)
      expect(SERIES.some((s) => s.id === `${id}-tv` && s.tvOnly && s.sport === id), id).toBe(true);
  });
});

describe('Minden sportág a műsorból: új sportágak és gyűjtőszabály', () => {
  it('padel, krikett, gyephoki, lóverseny, egyéb', () => {
    expect(classifyProgram('Padel: Premier Padel, Párizs')?.sport).toBe('padel');
    expect(classifyProgram('Krikett: T20 világbajnokság')?.sport).toBe('cricket');
    expect(classifyProgram('Gyeplabda: FIH Pro League')?.sport).toBe('fieldhockey');
    expect(classifyProgram('Floorball: világbajnokság')?.sport).toBe('othersport');
    expect(classifyProgram('Strandröplabda: Elite 16')?.sport).toBe('volleyball');
    expect(classifyProgram('Kickbox: WAKO Eb')?.sport).toBe('combat');
  });
  it('sportcsatornán az ismeretlen „Sportág: …” közvetítés is bejön', () => {
    expect(catchAllSport({ channel: 'Eurosport 2', title: 'Sziklaugrás: Red Bull Cliff Diving' })?.sport).toBe('othersport');
    expect(catchAllSport({ channel: 'Sport2', title: 'Harmadik félidő' })).toBeNull();
    expect(catchAllSport({ channel: 'Sport1', title: 'Póker: EPT Prága' })).toBeNull();
    expect(catchAllSport({ channel: 'Duna', title: 'Kékfény: riport' })).toBeNull();
    expect(catchAllSport({ channel: 'M4 Sport', title: 'Kosárlabda-magazin: heti' })).toBeNull();
  });
  it('a TV-sorozatok megvannak', () => {
    for (const id of ['padel', 'cricket', 'fieldhockey', 'horseracing', 'othersport'] as const)
      expect(SERIES.some((s) => s.id === `${id}-tv` && s.tvOnly && s.sport === id), id).toBe(true);
  });
});
