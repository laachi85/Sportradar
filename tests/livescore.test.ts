import { describe, expect, it } from 'vitest';
import { livescoreTennis, lsLive, lsPlace, lsRound } from '../shared/adapters/livescore';
import { liveRequest, lsStageLive } from '../shared/liveproxy';
import { xKey } from '../src/lib/live';
import { fixture, fixtureCtx } from './helpers';
import { SERIES } from '../shared/catalog';
import { BY_ID, keepTvLeagues } from '../src/lib/follow';
import { EXTRA_SOCCER_GROUPS, refreshGroup } from '../shared/pipeline';

// 12-19 Laachi: az ATP Challenger tornák nem látszottak (az ESPN nem adja őket) → livescore.com.
describe('ATP Challenger (livescore.com)', () => {
  const ctx = () =>
    fixtureCtx('2026-12-19T13:00:00Z', [
      [/date\/tennis\/20261219\//, 'livescore_date_20261219.json'],
      [/date\/tennis\/20261220\//, 'livescore_date_20261220.json'],
      [/stage\/tennis\/atp-challenger\/nonthaburi-4-thailand-men\//, 'livescore_stage_nonthaburi4.json'],
      [/stage\/tennis\/wta-challenger\/limoges\//, 'livescore_stage_limoges.json'],
    ]);

  it('tornák és meccsek: magyar körnevek, országok, egy torna hibája nem viszi el a többit, a WTA 125 nem (az ESPN adja)', async () => {
    const c = ctx();
    const out = await livescoreTennis.run(c);
    // 2 nap + 4 Challenger (3 a mintában nincs → hibás, kimarad); a limoges-i WTA 125 nem kell
    expect(c.calls.filter((u) => u.includes('/stage/'))).toHaveLength(4);
    const tours = out.filter((e) => e.allDay);
    expect(tours.map((t) => [t.name, t.series, t.venue, t.country])).toEqual([['Nonthaburi 4', 'atp-challenger', 'Nonthaburi', 'Thailand']]);
    const non = tours.find((t) => t.series === 'atp-challenger')!;
    expect(non.startDate).toBe('2026-12-14');
    expect(non.endDate).toBe('2026-12-20');
    const matches = out.filter((e) => !e.allDay);
    expect(matches.length).toBeGreaterThan(40);
    // kiemelt: egyes negyeddöntőtől
    expect(matches.filter((m) => m.featured).every((m) => !m.name.includes('páros'))).toBe(true);
    expect(matches.some((m) => m.featured && m.name.includes('elődöntő'))).toBe(true);
    for (const m of matches) {
      expect(m.participants).toHaveLength(2);
      expect(m.id).toMatch(/^livescore:\d+:atp-challenger:[a-z0-9-]+:m:\d+$/);
      expect(m.start).toMatch(/Z$/);
    }
    expect(matches.some((m) => / · elődöntő: /.test(m.name))).toBe(true);
    expect(matches.some((m) => / · páros döntő: .+ \/ .+ – /.test(m.name))).toBe(true);
    expect(matches.every((m) => m.participants.every((p) => p.country))).toBe(true);
    // a sorozatok a katalógusban és a Követésben is szerepelnek
    for (const s of ['atp-challenger']) {
      expect(SERIES.some((x) => x.id === s)).toBe(true);
      expect(BY_ID.get('tennis')!.lg.some((l) => l.series.includes(s))).toBe(true);
    }
  });

  it('körök, hely, állapot', () => {
    expect(['4016', '5003', '6001', '7002', 'final', 'x'].map(lsRound)).toEqual(['legjobb 32', 'legjobb 16', 'negyeddöntő', 'elődöntő', 'döntő', null]);
    expect(lsPlace('La Paz 2, Bolivia')).toEqual({ short: 'La Paz 2', city: 'La Paz', country: 'Bolivia' });
    expect(lsLive({ Eid: '1', Eps: 'NS' })).toBeNull();
    expect(lsLive({ Eid: '1', Eps: 'S2', Tr1: '1', Tr2: '0', Tr1S2: '5', Tr2S2: '3' })).toEqual({ state: 'in', score: ['1', '0'], label: '2. szett 5–3' });
    expect(lsLive({ Eid: '1', Eps: 'FT', Tr1: '1', Tr2: '2' })).toEqual({ state: 'post', score: ['1', '2'], label: 'Vége' });
    expect(lsLive({ Eid: '1', Eps: 'Canc.' })?.off).toBe('cancelled');
  });

  it('élő állás a Worker-en át: torna-kérés, meccs-kulcs', () => {
    const id = 'livescore:26982:atp-challenger:nonthaburi-4-thailand-men:m:1930700';
    const k = xKey(id)!;
    expect(k).toEqual({ q: 'src=ls&c=atp-challenger&s=nonthaburi-4-thailand-men', key: '1930700' });
    const lr = liveRequest(new URL(`https://x/api/live?${k.q}`))!;
    expect(lr.urls[0]).toBe('https://prod-public-api.livescore.com/v1/api/app/stage/tennis/atp-challenger/nonthaburi-4-thailand-men/0?MD=1');
    expect(liveRequest(new URL('https://x/api/live?src=ls&c=atp&s=x'))).toBeNull();
    const items = lsStageLive(JSON.parse(fixture('livescore_stage_nonthaburi4.json')));
    expect(Object.values(items).some((i) => i.state === 'post' && i.label === 'Vége')).toBe(true);
  });

  it('F csoportban kétóránként; a szűkítve ATP-t követőnek bekapcsol a Challenger', () => {
    expect(refreshGroup('livescore-tennis', null)).toBe('F');
    for (const h of EXTRA_SOCCER_GROUPS) expect(h).toContain('livescore-tennis');
    const f = keepTvLeagues({ items: ['tennis'], leagues: { tennis: ['ATP'] } }, 4);
    // 12-20: a v15 (tenisz csapatversenyek) is bekapcsol, mert a TV-sor be van kapcsolva
    expect(f.leagues.tennis).toEqual(['United Cup', 'Davis Kupa', 'Billie Jean King Kupa', 'ATP', 'ATP Challenger']);
    const g = keepTvLeagues({ items: ['tennis'], leagues: { tennis: ['Grand Slam'] } }, 4);
    expect(g.leagues.tennis).not.toContain('ATP Challenger');
  });
});

// 12-19 Laachi „Mind jöhet”: további foci-, hoki- és kosárligák a livescore-ról.
import { LS_LEAGUES, lsTeamLive, makeLsLeague, pickStages } from '../shared/adapters/livescoreLeagues';
import { lsmStageLive } from '../shared/liveproxy';
import { LS_GROUPS, NEW_GENERAL } from '../shared/pipeline';

describe('livescore-ligák', () => {
  const ctx = (now = '2026-12-19T15:00:00Z') =>
    fixtureCtx(now, [
      [/category\/hockey\/sweden\//, 'livescore_category_hockey_sweden.json'],
      [/stage\/hockey\/sweden\/shl\//, 'livescore_stage_hockey_sweden_shl.json'],
      [/category\/basketball\/adriatic\//, 'livescore_category_basketball_adriatic.json'],
      [/stage\/basketball\/adriatic\/aba-league-group-a\//, 'livescore_stage_basketball_adriatic_aba-league-group-a.json'],
      [/stage\/basketball\/adriatic\/aba-league-group-b\//, 'livescore_stage_basketball_adriatic_aba-league-group-b.json'],
    ]);
  const lg = (s: string) => LS_LEAGUES.find((l) => l.series === s)!;

  it('szakaszválasztás: a mostani fő szakasz, a régi rájátszás nem; az új rájátszás igen', () => {
    const st = [
      { Sid: '25340', Snm: 'SHL', Scd: 'shl' },
      { Sid: '24818', Snm: 'SHL: Play-off', Scd: 'shl-play-off' },
      { Sid: '22000', Snm: 'SHL', Scd: 'shl-2024' },
    ];
    expect(pickStages(lg('shl'), st).map((s) => s.Scd)).toEqual(['shl']);
    expect(pickStages(lg('shl'), [...st, { Sid: '27500', Snm: 'SHL: Play-off', Scd: 'shl-play-off-2027' }]).map((s) => s.Scd)).toEqual(['shl', 'shl-play-off-2027']);
    // csoportos liga: mindkét csoport
    const aba = [{ Sid: '18847', Snm: 'ABA League', Scd: 'aba-league' }, { Sid: '26291', Snm: 'ABA League: Group A', Scd: 'a' }, { Sid: '26290', Snm: 'ABA League: Group B', Scd: 'b' }, { Sid: '25156', Snm: 'ABA League: Play-off', Scd: 'po' }];
    expect(pickStages(lg('aba'), aba).map((s) => s.Scd)).toEqual(['a', 'b']);
  });

  it('SHL: meccsek csapatlogóval, élő harmaddal, forduló nélkül (a forrás nem számozza)', async () => {
    const out = await makeLsLeague(lg('shl')).run(ctx());
    expect(out.length).toBeGreaterThan(10);
    for (const e of out) {
      expect(e.id).toMatch(/^lsm:hockey:sweden:shl:\d+$/);
      expect(e.series).toBe('shl');
      expect(e.participants).toHaveLength(2);
      expect(e.name).not.toMatch(/forduló/);
    }
    expect(out.every((e) => e.participants.every((p) => !p.logo || p.logo.startsWith('https://lsm-static-prod.livescore.com/medium/')))).toBe(true);
    expect(out.some((e) => e.status === 'live')).toBe(true);
    const items = lsmStageLive(JSON.parse(fixture('livescore_stage_hockey_sweden_shl.json')), 'hockey');
    expect(Object.values(items).some((i) => i.state === 'in' && i.label === '1. harmad')).toBe(true);
  });

  it('ABA: két csoport, „A csoport, 12. forduló” a névben; 45 napon túli meccs nincs', async () => {
    const out = await makeLsLeague(lg('aba')).run(ctx('2026-12-01T12:00:00Z'));
    expect(out.some((e) => /^A csoport, \d+\. forduló: /.test(e.name))).toBe(true);
    expect(out.some((e) => /^B csoport, \d+\. forduló: /.test(e.name))).toBe(true);
    expect(out.every((e) => Date.parse(e.start) <= Date.parse('2026-12-01T12:00:00Z') + 45 * 86400_000)).toBe(true);
  });

  it('állapotfeliratok', () => {
    expect(lsTeamLive('soccer', { Eid: '1', Eps: "67'", Epr: 1, Tr1: '1', Tr2: '0' })).toEqual({ state: 'in', score: ['1', '0'], label: "67'" });
    expect(lsTeamLive('soccer', { Eid: '1', Eps: 'HT', Epr: 1, Tr1: '0', Tr2: '0' })?.label).toBe('Félidő');
    expect(lsTeamLive('basketball', { Eid: '1', Eps: 'Q3', Epr: 1, Tr1: '60', Tr2: '58' })?.label).toBe('3. negyed');
    expect(lsTeamLive('hockey', { Eid: '1', Eps: 'OT', Epr: 2, Tr1: '3', Tr2: '2' })?.label).toBe('Vége (hosszabbítás)');
    expect(lsTeamLive('hockey', { Eid: '1', Eps: 'OT', Epr: 1, Tr1: '2', Tr2: '2' })?.label).toBe('Hosszabbítás');
    expect(lsTeamLive('soccer', { Eid: '1', Eps: 'NS', Epr: 0 })).toBeNull();
    expect(lsTeamLive('soccer', { Eid: '1', Eps: 'Postp.', Epr: 4 })?.off).toBe('postponed');
  });

  it('élő kérés, csoportok, Követés', () => {
    const k = xKey('lsm:hockey:sweden:shl:1778700')!;
    expect(k).toEqual({ q: 'src=lsm&sp=hockey&c=sweden&s=shl', key: '1778700' });
    expect(liveRequest(new URL(`https://x/api/live?${k.q}`))!.urls[0]).toBe('https://prod-public-api.livescore.com/v1/api/app/stage/hockey/sweden/shl/0?MD=1');
    expect(liveRequest(new URL('https://x/api/live?src=lsm&sp=hockey&c=narnia&s=shl'))).toBeNull();
    expect(LS_GROUPS.flat().filter((k) => k !== 'cevclubs' && k !== 'livescore-teams' && k !== 'livescore-hockey-nt' && !NEW_GENERAL.flat().includes(k)).sort()).toEqual(LS_LEAGUES.map((l) => l.key).sort());
    expect(refreshGroup('ls-shl', null)).toMatch(/^L[012]$/);
    for (const l of LS_LEAGUES) {
      expect(SERIES.some((s) => s.id === l.series && s.sport === l.sport)).toBe(true);
      expect(BY_ID.get(l.sport)!.lg.some((x) => x.series.includes(l.series))).toBe(true);
    }
  });
});

describe('livescore-ligák: forduló pótlása', () => {
  it('„Regular Season” helyett a szomszédos meccsek fordulója', async () => {
    const { stageToEvents, LS_LEAGUES: LL } = await import('../shared/adapters/livescoreLeagues');
    const l = LL.find((x) => x.series === 'de-3liga')!;
    const T = (n: string) => [{ Nm: n }];
    const st = { Sid: '1', Snm: '3. Liga', Scd: '3-liga', Events: [
      { Eid: '1', T1: T('A'), T2: T('B'), ErnInf: '17', Esd: 20261212140000 },
      { Eid: '2', T1: T('C'), T2: T('D'), ErnInf: '18', Esd: 20261219140000 },
      { Eid: '3', T1: T('E'), T2: T('F'), ErnInf: 'Regular Season', Esd: 20261219140000 },
    ] };
    const out = stageToEvents(l, st, 'germany', { now: new Date('2026-12-19T10:00:00Z'), fetchText: async () => '' });
    expect(out.find((e) => e.id.endsWith(':3'))!.name).toBe('18. forduló: E – F');
  });
});
