import { describe, expect, it } from 'vitest';
import { addTvStages, kicker, titleParts } from '../src/lib/title';
import type { Broadcast, SportEvent } from '../shared/types';

// 12-16 Laachi: minden kártya leírása egy rendszerben: „Verseny · Szakasz”.
const two = [{ name: 'A' }, { name: 'B' }];
const ev = (series: string, sport: string, name: string, extra: Record<string, unknown> = {}) =>
  ({ id: 'x', series, sport, name, venue: null, participants: [], start: '2026-12-16T19:00:00Z', startDate: '2026-12-16', endDate: '2026-12-16', allDay: false, ...extra }) as never;
const parts = (e: never) => {
  const t = titleParts(e);
  return [kicker(t), t.title, t.sub];
};

describe('kártyaleírás: Verseny · Szakasz', () => {
  it('snooker: a torna és a kör a leírásban, nem csak a két név', () => {
    expect(parts(ev('wst', 'snooker', 'Snooker: Scottish Open · 2. kör: Chris Wakelin – Tom Ford', { participants: two }))).toEqual(['WST · Snooker', 'Chris Wakelin – Tom Ford', 'Scottish Open · 2. kör']);
  });
  it('ESPN-liga: a liga neve a leírás elején, a fejlécben nem ismétlődik', () => {
    expect(parts(ev('seriea', 'soccer', '16. forduló: Lecce – Internazionale', { participants: two }))).toEqual(['Labdarúgás', 'Lecce – Internazionale', 'Serie A · 16. forduló']);
  });
  it('bajnokság ismeretlen fordulóval: Alapszakasz', () => {
    expect(titleParts(ev('super-lig', 'soccer', 'Kasimpasa – Fenerbahce', { participants: two })).sub).toBe('Török bajnokság · Alapszakasz');
    expect(titleParts(ev('hun-hockey', 'hockey', 'Erste Liga: UTE – DEAC', { participants: two })).sub).toBe('Erste Liga · Alapszakasz');
  });
  it('kupa: nincs alapszakasz', () => {
    expect(titleParts(ev('supercoppa', 'soccer', 'Internazionale – Lazio', { participants: two })).sub).toBe('Olasz Szuperkupa');
    expect(titleParts(ev('efl-cup', 'soccer', 'Negyeddöntő: Liverpool – AFC Bournemouth', { participants: two })).sub).toBe('Angol Ligakupa · Negyeddöntő');
  });
  it('szervezői fejléc: a verseny a forrás nevéből jön, nagybetűs szakasszal', () => {
    expect(titleParts(ev('pdc', 'darts', 'Darts-világbajnokság · legjobb 128: Sebastian Bialecki – Christian Perez', { participants: two })).sub).toBe('Darts-világbajnokság · Legjobb 128');
    expect(titleParts(ev('fih-pro-league', 'fieldhockey', 'Nők: Belgium – Németország', { participants: two })).sub).toBe('Pro League · Nők');
  });
  it('FIS TV-cím: „Világkupa férfiak – Downhill” → Férfi lesiklás · Világkupa', () => {
    const t = titleParts(ev('fis-al', 'winter', 'Alpesi sí: Világkupa Val Gardena férfiak – Downhill', { source: 'porthu' }));
    expect([t.title, t.sub]).toEqual(['Férfi lesiklás', 'Világkupa']);
  });
  it('futam: verseny a leírásban (IBSF, Európa-kupa, számmal kezdődő helynév)', () => {
    expect(parts(ev('ibsf', 'winter', "Cortina d'Ampezzo: női monobob", { venue: "Cortina d'Ampezzo", country: 'ITA' })).slice(1)).toEqual(['Női monobob', 'Világkupa']);
    expect(parts(ev('ibsf-ec', 'winter', 'Winterberg: férfi négyesbob, Európa-kupa', { venue: 'Winterberg', country: 'GER' })).slice(1)).toEqual(['Férfi négyesbob', 'Európa-kupa']);
    expect(parts(ev('fis-fs', 'winter', '3 Zinnen Dolomites: férfi síkrossz', { venue: '3 Zinnen Dolomites', country: 'ITA', allDay: true })).slice(1)).toEqual(['Férfi síkrossz', 'Világkupa']);
  });
  it('a TV-adás szakasza az Alapszakasz helyett is bekerül', () => {
    const e = ev('hun-hb-men', 'handball', 'K&H Férfi Liga: Csurgói KK – One Veszprém HC', { participants: two }) as SportEvent;
    const b = { eventId: 'x', programTitle: 'Kézilabda: K&H Liga, férfiak – Csurgó - Veszprém, 13. forduló' } as Broadcast;
    const [out] = addTvStages([e], [b]);
    expect(titleParts(out as never).sub).toBe('K&H Férfi Liga · 13. forduló');
  });
});

describe('TV-blokk a sémában', () => {
  it('snooker TV-blokk: „Skót Open – 2. forduló” → Scottish Open · 2. kör (napon átnyúló adás is)', () => {
    const t = titleParts(ev('wst', 'snooker', 'Snooker: Skót Open – 2. forduló', { source: 'porthu', venue: 'Edinburgh', startDate: '2026-12-16', endDate: '2026-12-17' }));
    expect([t.title, t.sub]).toEqual(['Scottish Open', '2. kör']);
  });
});
describe('darts TV-blokk', () => {
  it('„PDC Világbajnokság – 5. nap” → Darts-világbajnokság · 5. nap', () => {
    const t = titleParts(ev('pdc', 'darts', 'Darts: PDC Világbajnokság – 5. nap', { source: 'porthu', startDate: '2026-12-15', endDate: '2026-12-16' }));
    expect([t.title, t.sub]).toEqual(['Darts-világbajnokság', '5. nap']);
  });
});
