import { describe, expect, it } from 'vitest';
import { touring, DTM_2027, ETRC_2027, GTWC_2027 } from '../shared/adapters/touring';
import { rallyraid, DAKAR_2027 } from '../shared/adapters/rallyraid';
import { mx, MXGP_2027, SX_2027 } from '../shared/adapters/mx';
import { classifyProgram } from '../shared/adapters/porthu';
import { BY_ID, rowOf } from '../shared/follow';
import { SERIES } from '../shared/catalog';
import { titleParts } from '../src/lib/title';

// 12-19 Laachi: túraautó, kamion, GT, Dakar, terepralli, motokrossz, supercross (kézi 2027-es táblák, 0 lekérés).
const ctx = (iso: string, calls: { n: number }) => ({ now: new Date(iso), fetchText: async () => { calls.n++; return ''; } });

describe('Túraautó, GT, kamion', () => {
  it('2027-es fordulók lekérés nélkül, időrendben', async () => {
    const calls = { n: 0 };
    const ev = await touring.run(ctx('2026-12-19T00:00:00Z', calls));
    expect(calls.n).toBe(0);
    for (const t of [DTM_2027, ETRC_2027, GTWC_2027]) expect(t.map((r) => r.start)).toEqual([...t.map((r) => r.start)].sort());
    expect(ev.find((e) => e.id === 'dtm:2027-redbullring')).toMatchObject({ series: 'dtm', name: 'Red Bull Ring – 1. forduló', startDate: '2027-04-24', endDate: '2027-04-25', country: 'AUT' });
    expect(ev.find((e) => e.id === 'gtwc:2027-hungaroring')).toMatchObject({ country: 'HUN', startDate: '2027-10-02' });
    expect(ev.find((e) => e.id === 'etrc:2027-nurburgring')).toMatchObject({ name: 'Nürburgring – 3. forduló', startDate: '2027-07-10' });
    expect(ev.find((e) => e.id === 'n24:2027-n24')).toMatchObject({ name: 'Nürburgringi 24 órás' });
    for (const e of ev) expect(SERIES.some((s) => s.id === e.series)).toBe(true);
  });
});

describe('Dakar és terepralli', () => {
  it('Dakar szakaszonként (prológ + 12), pihenő- és átszállító nap nélkül', async () => {
    const calls = { n: 0 };
    const ev = await rallyraid.run(ctx('2026-12-19T00:00:00Z', calls));
    const dakar = ev.filter((e) => e.series === 'dakar');
    expect(dakar).toHaveLength(13);
    expect(DAKAR_2027.map((s) => s.date)).not.toContain('2027-01-17');
    expect(dakar[0]).toMatchObject({ name: 'Dakar-rali – prológ', venue: 'Portimão', startDate: '2027-01-09', country: 'POR' });
    expect(dakar.at(-1)).toMatchObject({ startDate: '2027-01-23', country: 'MAR' });
    expect(ev.filter((e) => e.series === 'w2rc')).toHaveLength(4);
    // kártya: cím a verseny, leírás a szakasz, a hely a helyszínsávban
    expect(titleParts(dakar[0]!)).toMatchObject({ title: 'Dakar-rali', sub: 'Prológ' });
    expect(titleParts(dakar[3]!)).toMatchObject({ title: 'Dakar-rali', sub: '3. szakasz' });
  });
});

describe('Motokrossz és supercross', () => {
  it('MXGP 20 forduló + MXoN, Supercross 17 forduló', async () => {
    const calls = { n: 0 };
    const ev = await mx.run(ctx('2026-12-19T00:00:00Z', calls));
    expect(MXGP_2027).toHaveLength(20);
    expect(SX_2027).toHaveLength(17);
    expect(ev.filter((e) => e.series === 'mxgp')).toHaveLength(21);
    expect(ev.find((e) => e.id === 'supercross:2027-anaheim-1')).toMatchObject({ name: 'Anaheim 1 – 1. forduló', startDate: '2027-01-09' });
  });
});

describe('TV-cím → sorozat', () => {
  it.each([
    ['Dakar-rali 2027: 3. szakasz', 'dakar'],
    ['Kamion Európa-bajnokság, Le Mans', 'etrc'],
    ['DTM: Norisring, 1. futam', 'dtm'],
    ['Túraautó-világkupa: Brands Hatch', 'tcr-world'],
    ['TCR Europe: Spa', 'tcr-europe'],
    ['BTCC: Donington', 'btcc'],
    ['GT World Challenge Europe: Hungaroring', 'gtwc'],
    ['Spai 24 órás autóverseny', 'gtwc'],
    ['Daytonai 24 órás autóverseny', 'imsa'],
    ['Nürburgringi 24 órás autóverseny', 'n24'],
    ['Motokrossz-vb: Lommel', 'mxgp'],
    ['Supercross: Anaheim', 'supercross'],
    ['Le Mans-i 24 órás autóverseny', 'wec'],
  ])('%s', (t, s) => expect(classifyProgram(t)).toMatchObject({ sport: 'motorsport', series: s }));
});

describe('Követés', () => {
  it('az új sorozatok saját sorba kerülnek', () => {
    const auto = BY_ID.get('autosport')!;
    const moto = BY_ID.get('motorbike')!;
    for (const s of ['dtm', 'tcr-world', 'tcr-europe', 'btcc', 'gtwc', 'imsa', 'n24', 'etrc', 'dakar', 'w2rc']) expect(auto.lg[rowOf(auto, { series: s, name: 'x' })]!.series).toContain(s);
    for (const s of ['mxgp', 'supercross']) expect(moto.lg[rowOf(moto, { series: s, name: 'x' })]!.series).toContain(s);
  });
});

describe('Meglévő követés', () => {
  it('aki szűkítette az autóversenyt, de a TV-sort bekapcsolva hagyta, az új sorokat is látja', async () => {
    const { keepTvLeagues, TV_TO_OWN } = await import('../src/lib/follow');
    for (const m of TV_TO_OWN) for (const l of m.labels) expect(BY_ID.get(m.item)!.lg.some((x) => x.label === l), l).toBe(true);
    const f = { items: ['autosport', 'motorbike'], leagues: { autosport: ['Forma–1'], motorbike: ['MotoGP'] } };
    const after = keepTvLeagues(f, 8);
    expect(after.leagues.autosport).toContain('DTM');
    expect(after.leagues.autosport).toContain('Dakar-rali (autó, motor, kamion)');
    expect(after.leagues.motorbike).toContain('Supercross (AMA)');
    expect(keepTvLeagues({ ...f, tvOff: ['autosport'] }, 8).leagues.autosport).toEqual(['Forma–1']);
  });
});

describe('Ikon', () => {
  it('motokrossz, supercross és TV-s motoros adás motoros ikont kap, a többi motorsport autót', async () => {
    const { sportIconKey } = await import('../src/lib/sportIcons');
    expect(sportIconKey('motorsport', 'mxgp')).toBe('motogp');
    expect(sportIconKey('motorsport', 'supercross')).toBe('motogp');
    expect(sportIconKey('motorsport', 'motorsport-tv', 'Salakmotor: Grand Prix')).toBe('motogp');
    expect(sportIconKey('motorsport', 'motorsport-tv', 'Motokrossz: magyar bajnokság')).toBe('motogp');
    expect(sportIconKey('motorsport', 'dtm')).toBe('motorsport');
    expect(sportIconKey('motorsport', 'motorsport-tv', 'Autósport: hegyi verseny')).toBe('motorsport');
  });
});
