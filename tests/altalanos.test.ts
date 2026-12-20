import { describe, expect, it } from 'vitest';
import { ADAPTER_GROUPS, LS_GROUPS, NEW_GENERAL, EXTRA_SOCCER_GROUPS } from '../shared/pipeline';
import { ESPN_LEAGUES, makeEspnLeague } from '../shared/adapters/espn';
import { mlszCup, MLSZ_CUP } from '../shared/adapters/handball-basket-hun';
import { SERIES } from '../shared/catalog';
import { BY_ID, rowOf } from '../shared/follow';
import { keepTvLeagues, TV_TO_OWN } from '../src/lib/follow';
import type { SportEvent } from '../shared/types';

/** 12-20 Laachi („Mehet minden”): hiányzó általános versenyek (válogatott és kontinentális tornák, MOL Magyar Kupa, NCAA…). */
const NEW_SERIES: Record<string, string> = {
  'hun-cup': 'soccer', friendly: 'soccer', wwc: 'soccer', 'asian-cup': 'soccer', afcon: 'soccer', 'copa-america': 'soccer', 'gold-cup': 'soccer',
  'concacaf-nl': 'soccer', 'concacaf-cc': 'soccer', 'leagues-cup': 'soccer', libertadores: 'soccer', 'aut-bl': 'soccer', brasileirao: 'soccer', 'liga-mx': 'soccer',
  eurocup: 'basketball', wnba: 'basketball', ncaab: 'basketball', ncaaf: 'americanfootball', lpga: 'golf',
  'rugby-champ': 'rugby', 'rugby-tests': 'rugby', 'super-rugby': 'rugby', chl: 'hockey', bcl: 'basketball', 'iihf-u20': 'hockey', 'tennis-teams': 'tennis',
};
const ITEM: Record<string, string> = { soccer: 'soccer', basketball: 'basketball', americanfootball: 'americanfootball', golf: 'golf', rugby: 'rugby', hockey: 'hockey', tennis: 'tennis' };

describe('általános versenyek (12-20)', () => {
  it('minden új sorozat a katalógusban és a sportága Követés-tételében, saját sorral', () => {
    for (const [id, sport] of Object.entries(NEW_SERIES)) {
      expect(SERIES.find((s) => s.id === id)?.sport, id).toBe(sport);
      const it = BY_ID.get(ITEM[sport]!)!;
      expect(it.lg.some((l) => l.series.length === 1 && l.series[0] === id), id).toBe(true);
      expect(SERIES.filter((s) => s.id === id), id).toHaveLength(1);
    }
  });

  it('a MOL Magyar Kupa a hazai sorok között az NB II után, a válogatott tornák a vb után', () => {
    const labels = BY_ID.get('soccer')!.lg.map((l) => l.label);
    expect(labels.indexOf('MOL Magyar Kupa')).toBe(labels.indexOf('NB II') + 1);
    expect(labels.slice(labels.indexOf('Világbajnokság') + 1, labels.indexOf('Világbajnokság') + 3)).toEqual(['Női világbajnokság', 'Barátságos válogatott meccsek']);
    expect(BY_ID.get('soccer')!.lg.find((l) => l.label === 'MOL Magyar Kupa')!.sec).toBe('hun');
  });

  it('az új források egyik 5 órás csoportban és az F cronban sincsenek, az L0/L2 részben igen, egyszer', () => {
    const all = NEW_GENERAL.flat();
    for (const k of all) {
      expect(ADAPTER_GROUPS.flat(), k).not.toContain(k);
      expect(EXTRA_SOCCER_GROUPS.flat(), k).not.toContain(k);
      expect(LS_GROUPS.flat().filter((x) => x === k), k).toHaveLength(1);
    }
    expect(LS_GROUPS[0]).toEqual(expect.arrayContaining(NEW_GENERAL[0]!));
    expect(LS_GROUPS[2]).toEqual(expect.arrayContaining(NEW_GENERAL[1]!));
    // minden új ESPN-liga be van osztva
    for (const l of ESPN_LEAGUES.filter((x) => Object.keys(NEW_SERIES).includes(x.series))) expect(all, l.key).toContain(l.key);
  });

  it('egyetemi amerikai foci: csak a rájátszás (CFP, week 999), az idény évével; NCAA-kosár: csak a torna (groups=100)', async () => {
    const urls: string[] = [];
    const ctx = (now: string) => ({ now: new Date(now), async fetchText(u: string) { urls.push(u); return JSON.stringify({ events: [] }); } });
    await makeEspnLeague(ESPN_LEAGUES.find((l) => l.key === 'espn-ncaaf')!).run(ctx('2027-01-05T10:00:00Z') as never);
    const u = new URL(urls[0]!);
    expect(urls).toHaveLength(1);
    expect(u.searchParams.get('dates')).toBe('2026');
    expect(u.searchParams.get('seasontype')).toBe('3');
    expect(u.searchParams.get('week')).toBe('999');
    urls.length = 0;
    await makeEspnLeague(ESPN_LEAGUES.find((l) => l.key === 'espn-ncaab')!).run(ctx('2027-03-10T10:00:00Z') as never);
    expect(urls.map((x) => new URL(x).searchParams.get('groups'))).toEqual(['100', '100']);
  });

  it('a válogatott tornák (Ázsia-kupa, Copa América…) éves lekéréssel: üres forrásból nincs hiba és nincs sor', async () => {
    const urls: string[] = [];
    const l = ESPN_LEAGUES.find((x) => x.key === 'espn-copa-america')!;
    const out = await makeEspnLeague(l).run({ now: new Date('2026-12-20T10:00:00Z'), async fetchText(u: string) { urls.push(u); return JSON.stringify({ events: [] }); } } as never);
    expect(out).toEqual([]);
    expect(urls.map((x) => new URL(x).searchParams.get('dates'))).toEqual(['2026', '2027']);
  });

  it('MOL Magyar Kupa: hátulról lapoz, a ki nem sorsolt fordulóból napi egy „párosítás még nem ismert” sor, a lejátszottnál megáll', async () => {
    const block = (d: string, t: string, h: string, a: string) =>
      `<div class="schedule"><div class="home_team"><a title="${h}"></a></div><div class="away_team"><a title="${a}"></a></div><div class="team_sorsolas_date">${d} <span>${t}</span></div><div class="team_sorsolas_arena">Stadion</div></div>`;
    const nincs = 'SPORTSZERVEZET - NINCS';
    const pages: Record<number, string> = {
      8: block('2027. 05. 08.', '', nincs, nincs),
      7: block('2027. 04. 21.', '', nincs, nincs) + block('2027. 04. 21.', '', nincs, nincs),
      6: [1, 2, 3, 4].map(() => block('2027. 03. 03.', '', nincs, nincs)).join(''),
      5: block('2027. 02. 10.', '18:00', 'FERENCVÁROSI TC', 'PMFC') + block('2027. 02. 10.', '', 'ÚJPEST FC', 'KECSKEMÉTI TE'),
      4: block('2026. 10. 28.', '12:30', 'BICSKEI TC', 'FERENCVÁROSI TC'),
    };
    const urls: string[] = [];
    const out = await mlszCup.run({ now: new Date('2026-12-20T10:00:00Z'), async fetchText(u: string) { urls.push(u); return pages[Number(/\/(\d+)\.html$/.exec(u)![1])] ?? ''; } } as never);
    expect(urls.map((u) => Number(/\/(\d+)\.html$/.exec(u)![1]))).toEqual([8, 7, 6, 5, 4]);
    const names = out.map((e) => e.name);
    expect(names).toEqual([
      'MOL Magyar Kupa · Döntő: a párosítás még nem ismert',
      'MOL Magyar Kupa · Elődöntő: a párosítás még nem ismert',
      'MOL Magyar Kupa · Negyeddöntő: a párosítás még nem ismert',
      'MOL Magyar Kupa · Nyolcaddöntő: Ferencvárosi TC – PMFC',
      'MOL Magyar Kupa · Nyolcaddöntő: Újpest FC – Kecskeméti TE',
    ]);
    expect(out.every((e) => e.series === MLSZ_CUP.series)).toBe(true);
    // az időpontos meccs időponttal, a többi egész napos
    expect(out.find((e) => e.name.includes('PMFC'))!.allDay).toBe(false);
    expect(out.find((e) => e.name.includes('Újpest'))!.allDay).toBe(true);
  });

  it('Ryder Cup: saját sor a golfban (a PGA Tour sora nem kapja), a TV-adás is oda kerül', () => {
    const golf = BY_ID.get('golf')!;
    const ev = (series: string, name: string) => ({ series, name }) as Pick<SportEvent, 'series' | 'name'>;
    expect(golf.lg[rowOf(golf, ev('pga', 'Ryder Cup'))]!.label).toBe('Ryder Cup');
    expect(golf.lg[rowOf(golf, ev('pga', 'The Sentry'))]!.label).toBe('PGA Tour');
    expect(golf.lg[rowOf(golf, ev('lpga', 'Honda LPGA Thailand'))]!.label).toBe('LPGA (női)');
  });

  it('aki szűkítette a focit, de a TV-sort bekapcsolva hagyta, az új sorokat is látja (egyszer)', () => {
    const soccerMig = TV_TO_OWN.find((m) => m.item === 'soccer' && m.labels.includes('Ázsia-kupa'))!;
    const f = keepTvLeagues({ items: ['soccer'], leagues: { soccer: ['NB I'] } }, soccerMig.v - 1);
    expect(f.leagues.soccer).toEqual(expect.arrayContaining(['NB I', 'MOL Magyar Kupa', 'Ázsia-kupa', 'Barátságos válogatott meccsek']));
    for (const m of TV_TO_OWN) for (const l of m.labels) expect(BY_ID.get(m.item)!.lg.some((x) => x.label === l), l).toBe(true);
  });
});

import { livescoreTeamTennis, teamStage } from '../shared/adapters/livescore';
describe('tenisz csapatversenyek (livescore, 12-20)', () => {
  it('szakasznevek magyarul', () => {
    expect(teamStage('United Cup: Group B', null)).toBe('B csoport');
    expect(teamStage('Finals: Group A', null)).toBe('Döntő, A csoport');
    expect(teamStage('United Cup: Final Stage', 'negyeddöntő')).toBe('Negyeddöntő');
    expect(teamStage('Play-offs', null)).toBe('Rájátszás');
    expect(teamStage('World Group I', null)).toBe('I. világcsoport');
    expect(teamStage('Qualification', null)).toBe('Selejtező');
  });
  it('csapatmérkőzés, ha van (a szakasz egyes meccsei nem); csoportkörben az egyes meccsek; zónacsoport csak magyarral', async () => {
    const ev = (Eid: string, Et: number, a: string, b: string, Esd = 20270205100000) => ({ Eid, Et, Esd, Eps: 'NS', T1: [{ Nm: a }], T2: [{ Nm: b }] });
    const cats: Record<string, unknown> = {
      'united-cup': { Stages: [{ Sid: '1', Snm: 'United Cup: Group B', Scd: 'united-cup-group-b', Ccd: 'united-cup', Events: [ev('u1', 10, 'Jiri Lehecka', 'Fabian Marozsan', 20270104030000), ev('u2', 15, 'Linda Noskova', 'Anna Bondar', 20270104030000)] }] },
      'davis-cup': { Stages: [
        { Sid: '2', Snm: 'Qualification', Scd: 'qualification-2027', Ccd: 'davis-cup', Events: [ev('d1', 1, 'Hungary', 'Spain'), ev('d2', 10, 'Fucsovics', 'Alcaraz')] },
        { Sid: '3', Snm: 'Group 1: Europe/Africa: Pool A', Scd: 'group-1-europe-africa-pool-a', Ccd: 'davis-cup', Events: [ev('d3', 1, 'Malta', 'Cyprus')] },
      ] },
      'fed-cup': { Stages: [] },
    };
    const out = await livescoreTeamTennis.run({ now: new Date('2026-12-20T10:00:00Z'), async fetchText(u: string) { return JSON.stringify(cats[/category\/tennis\/([^/]+)/.exec(u)![1]!]); } } as never);
    expect(out.map((e) => e.name)).toEqual(['United Cup · B csoport: Jiri Lehecka – Fabian Marozsan', 'United Cup · B csoport: Linda Noskova – Anna Bondar', 'Davis Kupa · Selejtező: Hungary – Spain']);
    expect(out.find((e) => e.name.includes('Hungary'))!.featured).toBe(true);
    const tennis = BY_ID.get('tennis')!;
    expect(out.map((e) => tennis.lg[rowOf(tennis, e)]!.label)).toEqual(['United Cup', 'United Cup', 'Davis Kupa']);
  });
});

import { wjc, mstToUtc, WJC_2027 } from '../shared/adapters/wjc';
describe('U20-as hoki-vb és szezonális ESPN-ligák (12-20)', () => {
  it('albertai idő (MST, UTC−7) → UTC; Svédország–Finnország 14:30 MT = 21:30 UTC', () => {
    expect(mstToUtc('2026-12-26T14:30')).toBe('2026-12-26T21:30:00.000Z');
    expect(WJC_2027).toHaveLength(29);
  });
  it('a csoportmeccsek angol országnévvel és kóddal, a kieséses szakasz „párosítás még nem ismert”, a régiek kimaradnak', async () => {
    const out = await wjc.run({ now: new Date('2027-01-01T12:00:00Z') } as never);
    expect(out[0]!.name).toBe('U20-as vb · B csoport: Switzerland – Czechia');
    expect(out[0]!.participants).toEqual([{ name: 'Switzerland', country: 'SUI' }, { name: 'Czechia', country: 'CZE' }]);
    expect(out.at(-1)!.name).toBe('U20-as vb · Döntő: a párosítás még nem ismert');
    const hockey = BY_ID.get('hockey')!;
    expect(hockey.lg[rowOf(hockey, out[0]!)]!.label).toBe('U20-as világbajnokság');
  });
  it('szezonon kívül nincs lekérés (WNBA decemberben, Super Rugby novemberben)', async () => {
    const urls: string[] = [];
    const ctx = (now: string) => ({ now: new Date(now), async fetchText(u: string) { urls.push(u); return JSON.stringify({ events: [] }); } });
    expect(await makeEspnLeague(ESPN_LEAGUES.find((l) => l.key === 'espn-wnba')!).run(ctx('2026-12-20T10:00:00Z') as never)).toEqual([]);
    expect(await makeEspnLeague(ESPN_LEAGUES.find((l) => l.key === 'espn-super-rugby')!).run(ctx('2026-11-20T10:00:00Z') as never)).toEqual([]);
    expect(urls).toEqual([]);
    await makeEspnLeague(ESPN_LEAGUES.find((l) => l.key === 'espn-wnba')!).run(ctx('2027-06-20T10:00:00Z') as never);
    expect(urls).toHaveLength(2);
  });
});
