import { describe, expect, it } from 'vitest';
import { hockeyNtComp, livescoreHockeyNt } from '../shared/adapters/livescore';
import { MAJORS } from '../shared/adapters/majors';

const ev = (Eid: string, Esd: number, a: string, b: string) => ({ Eid, Esd, T1: [{ Nm: a }], T2: [{ Nm: b }], Eps: 'NS', Et: 1 });
const body = {
  Stages: [
    { Sid: '1', Snm: 'Beijer Hockey Games', Scd: 'beijer-hockey-games', Ccd: 'international', Events: [ev('a', 20270211110000, 'Switzerland', 'Finland')] },
    { Sid: '2', Snm: 'EIHC: Group B', Scd: 'eihc-group-b', Ccd: 'international', Events: [ev('b', 20270205150000, 'Hungary', 'Slovenia'), ev('c', 20270205190000, 'France', 'Norway')] },
    { Sid: '3', Snm: 'Friendlies', Scd: 'friendlies', Ccd: 'international', Events: [ev('d', 20270210130000, 'Estonia', 'Spain')] },
    { Sid: '4', Snm: 'Club Friendlies', Scd: 'club-friendlies', Ccd: 'international', Events: [ev('e', 20270210130000, 'A', 'B')] },
    { Sid: '5', Snm: 'Alps Hockey League', Scd: 'alps-hockey-league', Ccd: 'international', Events: [ev('f', 20270210130000, 'A', 'B')] },
  ],
};
const ctx = {
  now: new Date('2026-12-20T12:00:00Z'),
  async fetchText() { return JSON.stringify(body); },
  async fetchBytes(): Promise<ArrayBuffer> { throw new Error('nem kell'); },
};

describe('téli sportok: válogatott hokitornák', () => {
  it('Euro Hockey Tour minden meccse, EIHC és felkészülési csak magyar meccs, klub és liga nem', async () => {
    const out = await livescoreHockeyNt.run(ctx as never);
    expect(out.map((e) => e.name)).toEqual(['Euro Hockey Tour · Beijer Hockey Games: Switzerland – Finland', 'Euro Ice Hockey Challenge: Hungary – Slovenia']);
    const hun = out[1]!;
    expect(hun.featured).toBe(true);
    expect(hun.series).toBe('hockey-nt');
    expect(hun.participants).toEqual([{ name: 'Hungary', country: 'HUN' }, { name: 'Slovenia', country: 'SLO' }]);
    expect(hun.start).toBe('2027-02-05T15:00:00.000Z');
  });
  it('tornanév magyarul', () => {
    expect(hockeyNtComp('Friendlies')).toBe('Felkészülési mérkőzés');
    expect(hockeyNtComp('Club Friendlies')).toBeNull();
    expect(hockeyNtComp('NOCCO Hockey Games')).toBe('Euro Hockey Tour · Svéd játékok');
  });
  it('női vb a táblában', () => {
    expect(MAJORS.find((m) => m.series === 'iihf-women')?.start).toBe('2027-11-08');
  });
});
