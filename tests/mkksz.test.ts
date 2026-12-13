import { describe, expect, it } from 'vitest';
import { mkksz, mkkszKind, mkkszPlace, parseMkksz } from '../shared/adapters/mkksz';
import { fixtureCtx } from './helpers';

describe('Kajak-kenu (MKKSZ naptár)', () => {
  it('helyszín: város + ország, zárójeles és pontos alak is', () => {
    expect(mkkszPlace('Szeged, Magyarország')).toEqual({ venue: 'Szeged', country: 'hu' });
    expect(mkkszPlace('Tokió. Japán')).toEqual({ venue: 'Tokió', country: 'jp' });
    expect(mkkszPlace('Tacen (Ljubljana, Szlovénia)')).toEqual({ venue: 'Tacen (Ljubljana)', country: 'si' });
    expect(mkkszPlace('Szolnok')).toEqual({ venue: 'Szolnok', country: 'hu' });
  });
  it('csak felnőtt csúcsverseny és felnőtt OB', () => {
    expect(mkkszKind('Paddle Worldwide Felnőtt Gyorsasági és Para Kajak-Kenu Világbajnokság')?.name).toBe('Gyorsasági és para kajak-kenu világbajnokság');
    expect(mkkszKind('PEU Szlalom Európa-bajnokság')?.name).toBe('Szlalom kajak-kenu Európa-bajnokság');
    expect(mkkszKind('Duna Life Medical Felnőtt Magyar Bajnokság és II. U23 Válogató Verseny')?.series).toBe('canoe-ob');
    expect(mkkszKind('Maraton EB Válogató, Vígh Sándor Emlékverseny / Ifjúsági, U23 és Felnőtt Magyar Bajnokság')).toBeNull();
    expect(mkkszKind('Paddle Worldwide Ifjúsági és U23-as Világbajnokság')).toBeNull();
    expect(mkkszKind('Paddle Worldwide Sárkányhajó Klub Világbajnokság')).toBeNull();
    expect(mkkszKind('Regionális Akadémiai Kupák')).toBeNull();
  });
  it('a 2027-es naptárból a vb Szegeden kiemelt, időrendben jön', async () => {
    const ctx = fixtureCtx('2026-12-12T12:00:00Z', [
      [/naptar\/2026$/, 'mkksz_2026.html'],
      [/naptar\/2027$/, 'mkksz_2027.html'],
    ]);
    expect(parseMkksz((await ctx.fetchText('https://kajakkenusport.hu/naptar/2027')) as string).length).toBe(31);
    const ev = await mkksz.run(ctx);
    const vb = ev.find((e) => e.id === 'mkksz:pw-felnott-gyorsasagi-es-para-kajak-kenu-vilagbajnoksag');
    expect(vb).toMatchObject({ startDate: '2027-08-11', endDate: '2027-08-15', venue: 'Szeged', country: 'hu', featured: true, series: 'canoe-world' });
    expect(ev.filter((e) => /világkupa/.test(e.name)).map((e) => e.venue)).toEqual(['Duisburg', 'Komatsu', 'Tokió']);
    expect(ev.every((e) => e.sport === 'canoe' && !/U23|Ifjúsági/i.test(e.name))).toBe(true);
    expect(ev.find((e) => e.series === 'canoe-ob')).toMatchObject({ startDate: '2027-07-01', venue: 'Szolnok', country: 'hu' });
  });
});
