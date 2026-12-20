import { describe, expect, it } from 'vitest';
import { ADAPTER_GROUPS, EXTRA_SOCCER_GROUP, EXTRA_SOCCER_GROUPS, GROUP_F } from '../shared/pipeline';
import { ESPN_LEAGUES, makeEspnLeague } from '../shared/adapters/espn';
import { SERIES } from '../shared/catalog';
import { MAX_STAGES } from '../shared/adapters/livescore';
import { BY_ID, keepTvLeagues, makeVisible, TV_TO_OWN, toggleLeague, type FollowState } from '../src/lib/follow';

// 12-13 Laachi: német, portugál, török… foci saját menetrenddel (ESPN), külön cronon futó F csoportban.
const KEYS = ['laliga2', 'bundesliga2', 'dfb-pokal', 'liga-portugal', 'taca-portugal', 'super-lig', 'saudi-pro', 'championship', 'scottish-prem', 'copa-del-rey', 'supercopa', 'coppa-italia', 'supercoppa', 'efl-cup', 'fa-cup', 'community-shield', 'dfl-supercup', 'coupe-de-france', 'trophee-champions', 'scottish-cup', 'scottish-league-cup', 'kings-cup'];

describe('TV-ben látható további foci', () => {
  it('mind a 22 sorozat az F csoportban van, két félre bontva, és egyik óránkénti csoportban sem', () => {
    expect(GROUP_F).toHaveLength(22);
    expect(EXTRA_SOCCER_GROUP).toEqual(GROUP_F);
    // 12-19: a Challenger-tenisz (livescore-tennis) mindkét félben fut
    expect([...EXTRA_SOCCER_GROUPS[0]!, ...EXTRA_SOCCER_GROUPS[1]!].filter((k) => k !== 'livescore-tennis').sort()).toEqual([...GROUP_F].sort());
    for (const half of EXTRA_SOCCER_GROUPS) expect(half).toContain('livescore-tennis');
    expect(ADAPTER_GROUPS.flat()).not.toContain('livescore-tennis');
    for (const k of GROUP_F) expect(ADAPTER_GROUPS.flat()).not.toContain(k);
    // Legrosszabb eset (nov–dec): liga 2 hónap, kupa 2 év, + forduló-lista + TV-műsor; félcsoportonként 45 alatt
    for (const half of EXTRA_SOCCER_GROUPS) {
      const ls = ESPN_LEAGUES.filter((l) => half.includes(l.key));
      // + a Spíler X (TV2 Play) műsora legfeljebb 7 nap = 7 lekérés
      // + Challenger-tenisz: 2 nap + legfeljebb MAX_STAGES torna
      expect(ls.reduce((n, l) => n + 2 + (l.stageFrom ? 1 : 0), 1 + 7 + 2 + MAX_STAGES)).toBeLessThanOrEqual(45);
    }
  });
  it('éves lekérés (kupák): novembertől a következő év is, a folyó hónap előtti meccs nem', async () => {
    const urls: string[] = [];
    const cup = ESPN_LEAGUES.find((l) => l.key === 'espn-kings-cup')!;
    const ev = (id: string, date: string) => ({ id, name: 'A at B', date, competitions: [{ competitors: [{ homeAway: 'home', team: { displayName: 'B' } }, { homeAway: 'away', team: { displayName: 'A' } }] }] });
    const ctx = {
      now: new Date('2026-12-13T21:00:00Z'),
      async fetchText(u: string) {
        urls.push(u);
        return JSON.stringify({ events: u.includes('dates=2026') ? [ev('1', '2026-03-18T15:00Z'), ev('2', '2026-12-20T15:00Z')] : [ev('3', '2027-01-11T13:50Z')] });
      },
    };
    const out = await makeEspnLeague(cup).run(ctx as never);
    expect(urls.map((u) => new URL(u).searchParams.get('dates'))).toEqual(['2026', '2027']);
    expect(out.map((e) => e.id.split(':').pop())).toEqual(['2', '3']);
    urls.length = 0;
    await makeEspnLeague(cup).run({ ...ctx, now: new Date('2027-03-01T10:00:00Z') } as never);
    expect(urls.map((u) => new URL(u).searchParams.get('dates'))).toEqual(['2027']);
  });
  it('minden új sorozat a katalógusban és a Követés foci-tételében', () => {
    const soccer = BY_ID.get('soccer')!;
    for (const s of KEYS) {
      expect(SERIES.find((x) => x.id === s)?.sport).toBe('soccer');
      expect(soccer.lg.some((l) => l.series.includes(s))).toBe(true);
      expect(ESPN_LEAGUES.find((l) => l.series === s)).toBeTruthy();
    }
    expect(TV_TO_OWN.filter((m) => m.item === 'soccer').flatMap((m) => m.labels).every((l) => soccer.lg.some((x) => x.label === l))).toBe(true);
  });
  it('aki szűkítette a versenyeit, de a TV-sort bekapcsolva hagyta, továbbra is látja ezeket a meccseket', () => {
    const before: FollowState = { items: ['soccer'], leagues: { soccer: ['NB I', 'Premier League'] } };
    const ev = { sport: 'soccer', series: 'super-lig' } as never;
    expect(makeVisible(before)(ev)).toBe(false);
    const after = keepTvLeagues(before, 0);
    expect(makeVisible(after)(ev)).toBe(true);
    expect(after.leagues.soccer).toContain('NB I');
    expect(after.leagues.soccer).not.toContain('Bundesliga');
    // egyszer fut: utána ki lehet kapcsolni, és kikapcsolva marad
    const off = toggleLeague(after, 'soccer', 'Török bajnokság');
    expect(keepTvLeagues(off, Math.max(...TV_TO_OWN.map((m) => m.v)))).toBe(off);
    // 12-14: a 4. körben a spanyol másodosztály jön be
    expect(keepTvLeagues(off, 3).leagues.soccer).toContain('Spanyol másodosztály');
    // aki az első átállást már megkapta (tvlg 1), annál csak a második kör új versenyei jönnek, a kikapcsolt marad ki
    const v2 = keepTvLeagues(off, 1);
    expect(v2.leagues.soccer).toContain('Skót Kupa');
    expect(v2.leagues.soccer).not.toContain('Török bajnokság');
  });
  it('aki a TV-sort kikapcsolta, vagy nem szűkített, annak nem változik', () => {
    const tvOff: FollowState = { items: ['soccer'], leagues: { soccer: ['NB I'] }, tvOff: ['soccer'] };
    expect(keepTvLeagues(tvOff, 0)).toBe(tvOff);
    const all: FollowState = { items: ['soccer'], leagues: {} };
    expect(keepTvLeagues(all, 0)).toBe(all);
    expect(makeVisible(all)({ sport: 'soccer', series: 'fa-cup' } as never)).toBe(true);
  });
});

describe('Követés: klubfoci rendje', () => {
  it('országonként együtt, bajnokság → másodosztály → kupa → szuperkupa', () => {
    const labels = BY_ID.get('soccer')!.lg.map((l) => l.label);
    const club = labels.slice(labels.indexOf('Premier League'));
    expect(club).toEqual([
      'Premier League', 'Angol másodosztály', 'Angol harmadosztály', 'Angol negyedosztály', 'FA-kupa', 'Angol Ligakupa', 'Angol Szuperkupa',
      'La Liga', 'Spanyol másodosztály', 'Spanyol Kupa', 'Spanyol Szuperkupa',
      'Bundesliga', 'Bundesliga 2', 'Német harmadosztály', 'Német Kupa', 'Német Szuperkupa',
      'Serie A', 'Olasz másodosztály', 'Olasz Kupa', 'Olasz Szuperkupa',
      'Ligue 1', 'Francia Kupa', 'Francia Szuperkupa',
      // 12-20: osztrák (európai, ábécérendben), majd az Európán kívüliek
      'Osztrák bajnokság',
      'Portugál bajnokság', 'Portugál Kupa', 'Skót bajnokság', 'Skót Kupa', 'Skót Ligakupa', 'Török bajnokság',
      'Szaúdi bajnokság', 'Szaúdi Király-kupa',
      'Brazil bajnokság', 'Mexikói bajnokság', 'Copa Libertadores', 'CONCACAF Bajnokok Kupája', 'Leagues Cup (MLS–Liga MX)',
      // 12-19: livescore-ligák
      'Holland bajnokság', 'Belga bajnokság', 'Svájci bajnokság', 'Görög bajnokság', 'Horvát bajnokság', 'Román bajnokság', 'MLS',
      'Német női bajnokság', 'Angol női bajnokság',
    ]);
  });
});
