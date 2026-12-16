import { describe, expect, it } from 'vitest';
import { tvTitlePlace } from '../shared/places';
import { titleParts } from '../src/lib/title';
import { mergeCompetitions } from '../src/lib/merge';
import type { SportEvent } from '../shared/types';

/** 12-13 Laachi: a TV-cím városa a helyszínsávba kerül, a címből kimarad. */
describe('TV-cím városa', () => {
  it('a versenytípus után álló várost kiveszi', () => {
    expect(tvTitlePlace("Alpesi sí: Világkupa Val d'Isere férfiak – Műlesiklás 1. futam")).toEqual({ place: "Val d'Isere", name: 'Alpesi sí: Világkupa férfiak – Műlesiklás 1. futam' });
    expect(tvTitlePlace('Síugrás: Világkupa Titisee Neustadt férfiak – HS 142')?.place).toBe('Titisee Neustadt');
    expect(tvTitlePlace('Alpesi sí: Világkupa Madonna Di Campiglio férfiak – Műlesiklás 1. futam')?.place).toBe('Madonna Di Campiglio');
    expect(tvTitlePlace('Északi összetett: Világkupa Val di Fiemme vegyes – HS106 Csapat')?.place).toBe('Val di Fiemme');
    expect(tvTitlePlace('Síugrás: Világkupa Engelberg nők')?.place).toBe('Engelberg');
    expect(tvTitlePlace('Ciklokrossz: Superprestige Heusden-Zolder férfiak')?.place).toBe('Heusden-Zolder');
    expect(tvTitlePlace('Cselgáncs: World Masters Dusanbe – 2. nap')?.place).toBe('Dusanbe');
    expect(tvTitlePlace('Terepkerékpár világkupa-sorozat – Férfi verseny - Glasgow')).toEqual({ place: 'Glasgow', name: 'Terepkerékpár világkupa-sorozat – Férfi verseny' });
  });
  it('helynév nélküli címhez nem nyúl', () => {
    for (const n of ['Műkorcsolya és Jégtánc Grand Prix – Gála', 'Darts: PDC Világbajnokság – 10. nap', 'Ciklokrossz: HG Cross – Nők', 'Terepkerékpár világkupa-sorozat – Női verseny'])
      expect(tvTitlePlace(n)).toBeNull();
  });
  it('a kártya címe tiszta', () => {
    const t = titleParts({ series: 'fis-cc', sport: 'winter', name: 'Sífutás: Világkupa Davos nők – Tömegrajtos', venue: null, participants: [], source: 'porthu', allDay: false });
    expect(t.title).toBe('Női tömegrajtos');
    expect(t.sub).toBe('Világkupa');
  });
  it('a helyszín a címből jön, vagy a hivatalos FIS-futamból', () => {
    const tv = { id: 'porthu:1', sport: 'winter', series: 'fis-al', name: "Alpesi sí: Világkupa Val d'Isere férfiak – Műlesiklás 1. futam", start: '2026-12-13T08:55:00Z', end: null, allDay: false, startDate: '2026-12-13', endDate: '2026-12-13', venue: null, country: null, participants: [], status: null, source: 'porthu' } as unknown as SportEvent;
    expect(mergeCompetitions([tv]).events[0]!.venue).toBe("Val d'Isere");
    const fis = { ...tv, id: 'fis:race:1', name: "Val d'Isère: Férfi műlesiklás", start: '2026-12-13T00:00:00Z', allDay: true, venue: "Val d'Isère", country: 'FRA', source: 'fis' } as unknown as SportEvent;
    const out = mergeCompetitions([fis, tv]).events.find((e) => e.id === 'porthu:1')!;
    expect(out.venue).toBe("Val d'Isère");
    expect(out.country).toBe('FRA');
  });
});

describe('napra pontos FIS-futam címe', () => {
  const ev = (name: string, venue: string) => ({ series: 'fis-jp', sport: 'winter', name, venue, participants: [], source: 'fis', allDay: true, startDate: '2026-12-13', endDate: '2026-12-13' }) as never;
  it('a város nincs a címben', () => {
    const t = titleParts(ev('Titisee-Neustadt: női egyéni verseny', 'Titisee-Neustadt'));
    expect([t.title, t.sub]).toEqual(['Női egyéni verseny', 'Világkupa']);
  });
  it('vb: alcímben', () => {
    const t = titleParts(ev('Crans Montana, vb: női szuper-G', 'Crans Montana'));
    expect([t.title, t.sub]).toEqual(['Női szuper-G', 'Világbajnokság']);
  });
});

describe('egy adat csak egyszer (minden forrásra)', () => {
  const ev = (series: string, sport: string, name: string, venue: string | null, extra: Record<string, unknown> = {}) =>
    ({ series, sport, name, venue, participants: [], ...extra }) as never;
  it('a fejléc sportága nem ismétlődik a címben', () => {
    expect(titleParts(ev('psa-champs', 'squash', 'Squash, Európa Játékok', 'Isztambul', { allDay: true, startDate: '2027-06-20', endDate: '2027-06-30' })).title).toBe('Európa Játékok');
  });
  it('a helyszínsor országa nem ismétlődik', () => {
    const t = titleParts(ev('majors', 'handball', 'Női kézilabda-világbajnokság · Magyarország', 'Budapest, Debrecen', { country: 'HUN', allDay: true, startDate: '2027-12-01', endDate: '2027-12-19' }));
    expect(t.title).toBe('Női kézilabda-világbajnokság');
  });
  it('felsorolás nem fogy el félig, a csapatnevek maradnak', () => {
    const t = titleParts(ev('majors', 'basketball', 'Női kosárlabda Európa-bajnokság · Belgium, Svédország, Finnország, Litvánia', 'Antwerpen, Vilnius', { allDay: true, startDate: '2027-06-01', endDate: '2027-06-20' }));
    expect(t.title).toContain('Litvánia');
    const m = titleParts(ev('cricket-intl', 'cricket', 'India – Srí Lanka', 'Colombo', { country: 'LKA', participants: [{ name: 'India' }, { name: 'Srí Lanka' }] }));
    expect(m.title).toBe('India – Srí Lanka');
  });
  it('a cím szóközepi helyneve marad', () => {
    const t = titleParts(ev('wta', 'tennis', 'Open BLS de Limoges', 'Limoges', { allDay: true, startDate: '2026-12-14', endDate: '2026-12-20' }));
    expect(t.title).toContain('Limoges');
  });
});
