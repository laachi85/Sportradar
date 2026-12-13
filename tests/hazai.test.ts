import { describe, expect, it } from 'vitest';
import { hunbasket, parseHunbasket } from '../shared/adapters/hunbasket';
import { ersteLiga, parseCalovo } from '../shared/adapters/ersteliga';
import { MLSZ_LEAGUES, makeMlszLeague } from '../shared/adapters/handball-basket-hun';
import { ADAPTER_GROUPS, tvEventRedundant } from '../shared/pipeline';
import { fixture, fixtureCtx } from './helpers';

// Valódi hunbasket.hu „összevont menetrend – teljes” oldal (2026-12-13), kivágva a 12-08 és 01-09 közötti 58 meccsre.
const NOW = '2026-12-13T08:30:00Z';
const bbCtx = () => fixtureCtx(NOW, [[/hunbasket\.hu\/osszevont-menetrend-teljes\/x2627$/, 'hunbasket_menetrend.html']]);

describe('Kosárlabda NB I A (hunbasket.hu)', () => {
  it('egyetlen lekérés a teljes idényre', async () => {
    const ctx = bbCtx();
    await hunbasket.run(ctx);
    expect(ctx.calls).toEqual(['https://hunbasket.hu/osszevont-menetrend-teljes/x2627']);
  });
  it('minden asztali blokk egy meccs: a csarnok és az összefoglaló ugyanarra a meccsre mutat', () => {
    const all = parseHunbasket(fixture('hunbasket_menetrend.html'));
    expect(all).toHaveLength(58);
    expect(new Set(all.map((m) => m.id)).size).toBe(58);
    const falco = all.find((m) => m.id === 'hun_134911')!;
    expect(falco).toMatchObject({
      women: false,
      home: 'Falco-Vulcano Energia KC Szombathely',
      away: 'NHSZ-Szolnoki Olajbányász',
      date: '2026-12-19',
      time: '16:30',
      arena: 'Arena Savaria',
      round: '13',
      homeLogo: 'https://hunbasketimg.webpont.com/art/logo/x2627-9002.gif',
      awayLogo: 'https://hunbasketimg.webpont.com/art/logo/x2627-6015.gif',
    });
    expect(all.find((m) => m.id === 'whun_135615')).toMatchObject({ women: true, home: 'Vasas Akadémia', away: 'NKA Universitas Pécs', arena: 'Pasaréti Sportcentrum', time: '19:30' });
  });
  it('esemény: férfi/női sorozat, budapesti idő → UTC, csak -3…+45 nap', async () => {
    const ev = await hunbasket.run(bbCtx());
    expect(ev.every((e) => e.startDate! >= '2026-12-10')).toBe(true);
    expect(ev.find((e) => e.id === 'mkosz:hun_134911')).toMatchObject({
      sport: 'basketball',
      series: 'hun-bb-men',
      name: 'Férfi NB I A: Falco-Vulcano Energia KC Szombathely – NHSZ-Szolnoki Olajbányász',
      start: '2026-12-19T15:30:00.000Z',
      venue: 'Arena Savaria',
      country: 'HUN',
      sourceUrl: 'https://hunbasket.hu/merkozes/x2627/hun/hun_134911',
    });
    expect(ev.filter((e) => e.series === 'hun-bb-women').length).toBeGreaterThan(5);
  });
  it('a TV-ben adott meccs kiesik (12-13 élő műsor), a más meccs adása marad', async () => {
    const falco = (await hunbasket.run(bbCtx())).find((e) => e.id === 'mkosz:hun_134911')!;
    const tv = (name: string, start: string) => ({ id: 'porthu:x', sport: 'basketball', series: 'basketball-tv', name, start, participants: [], source: 'porthu' }) as never;
    expect(tvEventRedundant(falco, tv('Férfi kosárlabda NB I – Falco KC Szombathely - NHSZ-Szolnoki Olajbányász mérkőzés', '2026-12-19T15:20:00.000Z'))).toBe(true);
    expect(tvEventRedundant(falco, tv('Kosárlabda: NBA – Lakers - Celtics', '2026-12-19T15:30:00.000Z'))).toBe(false);
    expect(tvEventRedundant(falco, tv('Kosárlabda: Euroliga', '2026-12-19T15:30:00.000Z'))).toBe(false);
  });
});

const NOW2 = '2026-12-13T08:30:00Z';
const futsal = MLSZ_LEAGUES.find((l) => l.key === 'mlsz-futsal')!;
const futsalCtx = () =>
  fixtureCtx(NOW2, [
    [/33930\/1\.html$/, 'mlsz_futsal_r1.html'],
    [/33930\/14\.html$/, 'mlsz_futsal_r14.html'],
  ]);

describe('MLSZ adatbank: további hazai bajnokságok', () => {
  it('NB II, női NB I, férfi és női futsal NB I külön sorozatban, mind az A csoportban', () => {
    expect(MLSZ_LEAGUES.map((l) => l.series)).toEqual(['hun-nb1', 'hun-nb2', 'hun-soccer-women', 'hun-futsal-men', 'hun-futsal-women']);
    for (const l of MLSZ_LEAGUES.filter((x) => x.key !== 'mlsz-futsal-women')) expect(ADAPTER_GROUPS[0]).toContain(l.key);
    expect(ADAPTER_GROUPS[3]).toContain('mlsz-futsal-women');
    // Lekérési keret: tavasszal mind az öt liga fut, ligánként 1 + maxRounds lekérés.
    expect(MLSZ_LEAGUES.filter((x) => x.key !== 'mlsz-futsal-women').reduce((n, x) => n + 1 + x.maxRounds, 0)).toBeLessThanOrEqual(16);
    expect(ADAPTER_GROUPS[0]).toContain('hunbasket');
  });
  it('futsal: az 1. forduló lapjáról a 45 napon belüli fordulók, legfeljebb maxRounds (+1) lekérés', async () => {
    const ctx = futsalCtx();
    const ev = await makeMlszLeague(futsal).run(ctx).catch(() => null);
    // A 15–18. forduló lapja nincs a mintában: a teszt csak a hívott URL-eket és a 14. forduló eseményeit nézi.
    expect(ctx.calls[0]).toBe('https://adatbank.mlsz.hu/league/67/0/33930/1.html');
    expect(ctx.calls.slice(1)).toEqual(['https://adatbank.mlsz.hu/league/67/0/33930/14.html', 'https://adatbank.mlsz.hu/league/67/0/33930/15.html']);
    expect(futsal.maxRounds).toBe(3);
    expect(ev).toBeNull();
  });
  it('futsal-esemény: alcím, csarnok, UTC kezdés; a futsal TV-adás kiesik, a foci-adás marad', async () => {
    const ctx = fixtureCtx(NOW2, [[/33930\/1\.html$/, 'mlsz_futsal_r1.html'], [/33930\/\d+\.html$/, 'mlsz_futsal_r14.html']]);
    const ev = await makeMlszLeague(futsal).run(ctx);
    const m = ev.find((e) => e.name.includes('Berettyóújfalu'))!;
    expect(m).toMatchObject({ sport: 'soccer', series: 'hun-futsal-men', start: '2026-12-17T17:30:00.000Z', venue: 'Pálfi István Rendezvénycsarnok' });
    expect(m.name.startsWith('Férfi NB I: ')).toBe(true);
    const tv = (name: string, start: string) => ({ id: 'porthu:x', sport: 'soccer', series: 'soccer-tv', name, start, participants: [], source: 'porthu' }) as never;
    expect(tvEventRedundant(m, tv('Futsal NBI – MVFC Berettyóújfalu - Nyírbátor mérkőzés', '2026-12-17T17:15:00.000Z'))).toBe(true);
    expect(tvEventRedundant(m, tv('Labdarúgás: Roshn Saudi League – Al Hilal - Abha', '2026-12-17T17:25:00.000Z'))).toBe(false);
    expect(tvEventRedundant(m, tv('Labdarúgás: Bundesliga', '2026-12-17T17:30:00.000Z'))).toBe(false);
  });
});

describe('Jégkorong Erste Liga (Calovo-csapatnaptárak)', () => {
  const hkCtx = () =>
    fixtureCtx('2026-12-13T08:30:00Z', [
      [/calovo\.de\/f\/erste-liga\/ute$/, 'calovo_ute.html'],
      [/calovo\.de\/f\/erste-liga\/feha19$/, 'calovo_feha19.html'],
    ]);
  it('csapatnaptár: kezdés (CET → UTC), csarnok, kupa-forduló, meccskód', () => {
    const g = parseCalovo(fixture('calovo_ute.html'));
    expect(g).toHaveLength(17);
    expect(g[0]).toMatchObject({ code: 'el-114', start: '2026-12-18T17:00:00.000Z', home: 'UTE', away: 'DVTK Jegesmedvék', competition: 'Erste Liga', venue: 'Újpesti Jégcsarnok' });
    expect(g.find((x) => x.code === 'mk-13')).toMatchObject({ home: 'FEHA19', away: 'UTE', competition: 'Magyar Kupa', stage: '4. forduló', venue: 'MET Aréna' });
  });
  it('10 csapatlap, a hibás lap nem állítja meg; a két lapon szereplő meccs egyszer', async () => {
    const ctx = hkCtx();
    const ev = await ersteLiga.run(ctx);
    expect(ctx.calls).toHaveLength(10);
    const ids = ev.map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ev.filter((e) => e.id === 'mjsz:mk-13')).toHaveLength(1);
    expect(ev.find((e) => e.id === 'mjsz:mk-13')).toMatchObject({ sport: 'hockey', series: 'hun-hockey-cup', name: 'Magyar Kupa, 4. forduló: FEHA19 – UTE', country: 'HUN' });
    expect(ev.find((e) => e.id === 'mjsz:el-114')).toMatchObject({ series: 'hun-hockey', name: 'Erste Liga: UTE – DVTK Jegesmedvék', start: '2026-12-18T17:00:00.000Z' });
    expect(ev.some((e) => e.country === 'ROU')).toBe(true);
  });
  it('ha egyik csapatlap sem jön, hiba', async () => {
    await expect(ersteLiga.run(fixtureCtx('2026-12-13T08:30:00Z', []))).rejects.toThrow();
  });
  it('saját, 5. csoport a röpi-menetrenddel', () => {
    expect([...ADAPTER_GROUPS[4]!].sort()).toEqual(['dataproject', 'ersteliga']);
  });
});
