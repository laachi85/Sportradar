import { describe, expect, it } from 'vitest';
import { teamName, uefaNt } from '../shared/adapters/uefa';
import { matchBroadcasts, type TvProgram } from '../shared/adapters/porthu';
import { ADAPTER_GROUPS } from '../shared/pipeline';
import { SERIES } from '../shared/catalog';
import { CATALOG as FOLLOW_CATALOG, makeVisible, toggleItem, toggleLeague } from '../src/lib/follow';
import { fixtureCtx } from './helpers';

// 12-13 Laachi: „A fociban miért nincs Európa-bajnokság kiválasztható?”
describe('Válogatott Eb-k selejtezőkkel (UEFA)', () => {
  const run = () => {
    const ctx = fixtureCtx('2026-12-13T12:00:00Z', [
      [/competitionId=3&/, 'uefa_euro.json'],
      [/competitionId=13&/, 'uefa_u21.json'],
      [/competitionId=18&/, 'uefa_euro_women.json'],
    ]);
    return { ctx, p: uefaNt.run(ctx) };
  };

  it('versenyenként egy lekérés, idényév nélkül, egy évre előre', async () => {
    const { ctx, p } = run();
    await p;
    expect(ctx.calls).toHaveLength(3);
    expect(ctx.calls.every((u) => !u.includes('seasonYear') && u.includes('fromDate=2026-12-10') && u.includes('toDate=2027-12-14') && u.includes('limit=500'))).toBe(true);
  });

  it('a magyar válogatott selejtezője kiemelt, zászlóval (nem a UEFA négyzetes képével)', async () => {
    const ev = await run().p;
    const kaz = ev.find((e) => e.name === 'Kazakhstan – Hungary')!;
    expect(kaz).toMatchObject({ series: 'euro', start: '2027-06-11T14:00:00.000Z', allDay: false, featured: true, status: 'upcoming' });
    expect(kaz.participants).toEqual([{ name: 'Kazakhstan', country: 'KAZ' }, { name: 'Hungary', country: 'HUN' }]);
  });

  it('helykitöltő ellenfél magyarul, ország nélkül; időpont nélküli meccs egész napos', async () => {
    const ev = await run().p;
    const ph = ev.find((e) => e.name.startsWith('NED–POR'))!;
    expect(ph.name).toBe('NED–POR vesztese – Montenegro');
    expect(ph.participants[0]).toEqual({ name: 'NED–POR vesztese' });
    expect(ph.featured).toBe(false);
    const day = ev.find((e) => e.name.includes('Estonia'))!;
    expect(day).toMatchObject({ allDay: true, startDate: '2027-09-25', endDate: '2027-09-25' });
  });

  it('U21 Eb és női Eb (női Nemzetek Ligája = selejtező) a saját sorozatában', async () => {
    const ev = await run().p;
    expect(ev.filter((e) => e.series === 'euro-u21').map((e) => e.venue)).toEqual(['Elbasan Arena, Elbasan', 'Arena Kombetare, Tirana']);
    const w = ev.filter((e) => e.series === 'euro-women');
    expect(w.map((e) => e.name)).toEqual(['Hungary – Kosovo', 'Hungary – Slovenia']);
    expect(w.every((e) => e.allDay && e.featured)).toBe(true);
  });

  it('üres időszak nem hiba (pl. két torna között); ha egyik verseny sem válaszol, hiba', async () => {
    const empty = fixtureCtx('2026-12-13T12:00:00Z', [[/competitionId=/, 'uefa_empty.json']]);
    await expect(uefaNt.run(empty)).resolves.toEqual([]);
    await expect(uefaNt.run(fixtureCtx('2026-12-13T12:00:00Z', []))).rejects.toThrow();
  });

  it('teamName: csak a „Defeated team” helykitöltőt írja át', () => {
    expect(teamName({ internationalName: 'Defeated team BEL vs GER' })).toBe('BEL–GER vesztese');
    expect(teamName({ internationalName: 'Hungary' })).toBe('Hungary');
  });

  it('az 5. csoportban fut (3 lekérés)', () => {
    expect(ADAPTER_GROUPS[4]).toContain('uefa-nt');
    expect(ADAPTER_GROUPS.flat().filter((k) => k === 'uefa-nt')).toHaveLength(1);
  });

  it('Követés: a foci Versenyek között vb → Eb → … sorrendben, üres időszakban is választható', () => {
    const soccer = FOLLOW_CATALOG.flatMap((g) => g.items).find((i) => i.id === 'soccer')!;
    const names = soccer.lg.map((l) => l.label);
    expect(names.indexOf('Világbajnokság')).toBeLessThan(names.indexOf('Európa-bajnokság'));
    expect(names.indexOf('Európa-bajnokság')).toBeLessThan(names.indexOf('Bajnokok Ligája'));
    expect(names).toContain('U21-es Európa-bajnokság');
    expect(names).toContain('Női Európa-bajnokság');
    for (const id of ['euro', 'euro-u21', 'euro-women']) expect(SERIES.find((s) => s.id === id)?.sport).toBe('soccer');
    // Csak az Eb-t követve a magyar selejtező látszik, a BL nem.
    let f = toggleItem({ items: null, leagues: {} }, 'soccer');
    for (const l of names.filter((n) => n !== 'Európa-bajnokság')) f = toggleLeague(f, 'soccer', l);
    const vis = makeVisible(f);
    expect(vis({ sport: 'soccer', series: 'euro', name: 'Kazakhstan – Hungary' } as never)).toBe(true);
    expect(vis({ sport: 'soccer', series: 'ucl', name: 'Bayern – Barcelona' } as never)).toBe(false);
  });

  it('TV-adás párosul: „Kazahsztán – Magyarország” ↔ Kazakhstan – Hungary', async () => {
    const now = new Date('2027-06-11T10:00:00Z');
    const ev = (await run().p).filter((e) => e.name === 'Kazakhstan – Hungary');
    const prog: TvProgram = { id: 'm4', channelId: 'x', channel: 'M4 Sport', title: 'Labdarúgás: Európa-bajnoki selejtező', episode: 'Kazahsztán - Magyarország', start: '2027-06-11T13:45:00Z', end: null, live: true, repeat: false, url: null };
    expect(matchBroadcasts(ev, [prog], now).map((b) => b.channel)).toEqual(['M4 Sport']);
  });
});

describe('UEFA csapatnév', () => {
  it('a „Türki̇ye” felesleges pont nélkül', () => {
    expect(teamName({ internationalName: 'Türki̇ye' })).toBe('Türkiye');
  });
});

describe('Időpont nélküli meccs (csak a nap ismert)', () => {
  it('a napján nem „Élő”, de a Ma oldal zajló sávjában ott van; a többnapos verseny élő marad', async () => {
    const { liveState } = await import('../src/lib/ui');
    const { pickToday } = await import('../src/lib/today');
    const ctx = fixtureCtx('2027-03-01T12:00:00Z', [[/competitionId=18&/, 'uefa_euro_women.json'], [/competitionId=/, 'uefa_empty.json']]);
    const w = (await uefaNt.run(ctx)).find((e) => e.name === 'Hungary – Kosovo')!;
    const now = Date.parse('2027-03-02T15:00:00Z');
    expect(liveState(w, now, '2027-03-02')).toBe('upcoming');
    expect(liveState(w, now, '2027-03-03')).toBe('finished');
    const tour = { ...w, id: 'x', participants: [], startDate: '2027-03-01', endDate: '2027-03-04' };
    expect(liveState(tour, now, '2027-03-02')).toBe('live');
    expect(pickToday([w, tour], now, '2027-03-02').multi.map((e) => e.id)).toEqual([w.id, 'x']);
  });
});
