import { describe, expect, it } from 'vitest';
import { mergeMkszApiSports, mksz, mkszLogo, mkszTeam } from '../shared/adapters/mksz';
import { apiSportsHandball } from '../shared/adapters/apisports';
import { dedupe, tvEventRedundant } from '../shared/pipeline';
import { enrichSides } from '../src/lib/merge';
import { fixtureCtx } from './helpers';

// Valódi MKSZ-válasz (public.mksz.hu …/versenyek/program, 2026-12-13), kivágva: 6 férfi és 5 női NB I-meccs, 3 kupameccs,
// plusz egy kézzel ifjúságira írt sor, aminek ki kell esnie.
const NOW = '2026-12-13T08:30:00Z';
const mkCtx = () => fixtureCtx(NOW, [[/public\.mksz\.hu\/public\/api\/v1\/versenyek\/program\?/, 'mksz_program.json']]);

describe('MKSZ menetrend (kézi NB I, Magyar Kupa)', () => {
  it('egy lekérés, kulcs nélkül, dátumszűrővel és csak NB I + Magyar Kupa', async () => {
    const ctx = mkCtx();
    await mksz.run(ctx);
    expect(ctx.calls).toHaveLength(1);
    expect(ctx.calls[0]).toContain('globalisVersenyKod.in=NBI&globalisVersenyKod.in=MAGYAR_KUPA');
    expect(ctx.calls[0]).toContain('merkozesDatum.greaterThanOrEqual=2026-12-10T23%3A00%3A00.000Z');
  });
  it('percre pontos kezdés (budapesti idő → UTC), csarnok, sorozat, név', async () => {
    const ev = await mksz.run(mkCtx());
    expect(ev).toHaveLength(12);
    const dabas = ev.find((e) => e.id === 'mksz:32021423088')!;
    expect(dabas).toMatchObject({
      sport: 'handball',
      series: 'hun-hb-men',
      name: 'K&H Férfi Liga · 12. forduló: BEPELOG Dabas – LIQUI MOLY NEKA',
      start: '2026-12-13T17:00:00.000Z',
      venue: 'OBO Aréna, Dabas',
      country: 'HUN',
      featured: true,
      sourceUrl: 'https://mksz.hu/jegyzokonyv/32021423088',
      participants: [{ name: 'BEPELOG Dabas' }, { name: 'LIQUI MOLY NEKA' }],
    });
    expect(ev.find((e) => e.id === 'mksz:32021471296')).toMatchObject({ series: 'hun-hb-men', name: 'Magyar Kupa · Negyeddöntő: HE-DO B. Braun Gyöngyös – One Veszprém HC', start: '2026-12-15T17:30:00.000Z' });
    expect(ev.find((e) => e.id === 'mksz:32021470678')).toMatchObject({ series: 'hun-hb-women', name: 'Női Magyar Kupa · 3. forduló: Eszterházy SC – Kisvárda Master Good SE' });
    expect(ev.filter((e) => e.series === 'hun-hb-women' && /^K&H Női Liga( · [^:]+)?: /.test(e.name))).toHaveLength(5);
    expect(ev.some((e) => e.id === 'mksz:1')).toBe(false);
  });
  it('csapatnév: cégforma le, írásmód egységes', () => {
    expect(mkszTeam('MTK Budapest ', 'MTK Kézilabda KFT. ')).toBe('MTK Budapest');
    expect(mkszTeam('Békéscsabai Előre Női Kézilabda Kft.', null)).toBe('Békéscsabai Előre');
    expect(mkszTeam('One VESZPRÈM HC', null)).toBe('One Veszprém HC');
    expect(mkszTeam(null, 'Hajdúnánás KN KFT')).toBe('Hajdúnánás');
  });
  it('ugyanaz a meccs az API-Sportsból nem jelenik meg kétszer, az élő állapota átjön', async () => {
    const mk = await mksz.run(mkCtx());
    const apiCtx = fixtureCtx(NOW, [[/date=2026-12-13/, 'apisports_handball.json'], [/date=2026-12-14/, 'apisports_handball14.json']]);
    const api = await apiSportsHandball.run({ ...apiCtx, secrets: { apiSportsKey: 'teszt' } });
    const apiDabas = api.find((e) => /Dabas/.test(e.name))!;
    expect(apiDabas.start).toBe('2026-12-13T17:00:00.000Z');
    const live = api.map((e) => (e.id === apiDabas.id ? { ...e, status: 'live' as const } : e));
    const out = dedupe([...mk, ...live]);
    expect(out.filter((e) => /Dabas/.test(e.name)).map((e) => [e.source, e.status])).toEqual([['mksz', 'live']]);
    // A holnapi női kupameccs is egy példányban marad (API-Sports: „Eszterházy – Kisvárdai KC”, MKSZ: „Eszterházy SC – Kisvárda Master Good SE”).
    expect(out.filter((e) => /Eszterházy/.test(e.name)).map((e) => e.source)).toEqual(['mksz']);
    expect(out.filter((e) => e.source === 'apisports')).toHaveLength(0);
  });
  it('más csapatok azonos időben nem olvadnak össze', () => {
    const mk = { id: 'mksz:1', sport: 'handball', series: 'hun-hb-men', start: '2026-12-19T17:00:00.000Z', status: 'scheduled', participants: [{ name: 'Balatonfüredi KSE' }, { name: 'PLER-Budapest' }], source: 'mksz' } as never;
    const api = { id: 'apisports:handball:9', sport: 'handball', series: 'hun-hb-men', start: '2026-12-19T17:00:00.000Z', status: 'scheduled', participants: [{ name: 'Szigetszentmiklósi KSK' }, { name: 'Eger' }], source: 'apisports' } as never;
    expect(mergeMkszApiSports([mk, api])).toHaveLength(2);
  });
  it('logó a katalógusból, ha mindkét csapat egyértelmű; egyébként marad logó nélkül', async () => {
    const ev = await mksz.run(mkCtx());
    const teams = [
      { sport: 'handball' as const, name: 'Dabas', logo: 'https://x/dabas.png', seenAt: '' },
      { sport: 'handball' as const, name: 'NEKA', logo: 'https://x/neka.png', seenAt: '' },
    ];
    const out = enrichSides(ev, teams);
    expect(out.find((e) => e.id === 'mksz:32021423088')!.participants.map((p) => p.logo)).toEqual(['https://x/dabas.png', 'https://x/neka.png']);
    // 12-16: Balatonfüred saját átlátszó PNG-t kap az MKSZ-től; a PLER JPG-je nem kell, és a katalógusban sincs → logó nélkül.
    expect(out.find((e) => e.id === 'mksz:32021423094')!.participants.map((p) => p.logo)).toEqual(['https://cdn.mksz.hu/mksz-public/2025/03/18/1151275-Balatonf%C3%BCred_300x300.png', undefined]);
  });
  it('MKSZ-logó csak a szövetség PNG-je lehet (a JPG fehér hátterű)', () => {
    expect(mkszLogo('https://cdn.mksz.hu/mksz-public/2025/03/18/1151275-Balatonf%C3%BCred_300x300.png')).toMatch(/\.png$/);
    expect(mkszLogo('https://cdn.mksz.hu/mksz-public/2025/03/18/1788667-pler-logo.jpg')).toBeNull();
    expect(mkszLogo('https://evil.example/x.png')).toBeNull();
    expect(mkszLogo('https://cdn.mksz.hu/mksz-public/2026/12/16/1623048-fsc.png')).toBeNull(); // fehér hátterű PNG
  });
  it('a TV-ből jött NB I-meccs kiesik, az egyidejű női Eb-meccs adása marad (12-13 élő adat)', async () => {
    const dabas = (await mksz.run(mkCtx())).find((e) => e.id === 'mksz:32021423088')!;
    const tv = (name: string, start: string) => ({ id: 'porthu:x', sport: 'handball', series: 'handball-tv', name, start, participants: [], source: 'porthu' }) as never;
    expect(tvEventRedundant(dabas, tv('Kézilabda: K&H Liga, férfiak – BEPELOG Dabas - Liqui Moly NEKA, 12. forduló', '2026-12-13T16:30:00.000Z'))).toBe(true);
    expect(tvEventRedundant(dabas, tv('Női kézilabda Európa-bajnokság – Németország - Franciaország középdöntő mérkőzés', '2026-12-13T17:00:00.000Z'))).toBe(false);
    expect(tvEventRedundant(dabas, tv('Kézilabda: Német bajnokság – Kiel - Lemgo', '2026-12-13T17:00:00.000Z'))).toBe(false);
    expect(tvEventRedundant(dabas, tv('Női kézilabda Európa-bajnokság – Középdöntő mérkőzés', '2026-12-13T17:15:00.000Z'))).toBe(false);
    // Párosítás nélküli műsorcímnél (egész napos közvetítés) a hivatalos meccs mellett a TV-esemény továbbra is felesleges.
    const darts = { ...dabas, sport: 'darts', series: 'pdc-wc', name: 'Darts-világbajnokság · legjobb 128: Ian White – Kam Weng Cheng', participants: [{ name: 'Ian White' }, { name: 'Kam Weng Cheng' }] };
    expect(tvEventRedundant(darts as never, { ...(tv('Darts: PDC Világbajnokság – 3. nap', '2026-12-13T17:30:00.000Z') as object), sport: 'darts' } as never)).toBe(true);
  });
});

describe('MKSZ: a liga névadós neve', () => {
  it('az alverseny névadós nevét használja, névadó nélkül NB I', async () => {
    const { mkszComp } = await import('../shared/adapters/mksz');
    expect(mkszComp({ globalisVersenyKod: 'NBI', foversenyNev: 'NB I Női', nem: 'N', alversenyNev: 'K&H Női Liga' } as never)?.comp).toBe('K&H Női Liga');
    expect(mkszComp({ globalisVersenyKod: 'NBI', foversenyNev: 'NB I Férfi', nem: 'F', alversenyNev: 'Alapszakasz' } as never)?.comp).toBe('NB I');
  });
});
