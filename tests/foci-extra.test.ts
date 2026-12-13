import { describe, expect, it } from 'vitest';
import { ADAPTER_GROUPS, EXTRA_SOCCER_GROUP, GROUP_F } from '../shared/pipeline';
import { ESPN_LEAGUES } from '../shared/adapters/espn';
import { SERIES } from '../shared/catalog';
import { BY_ID, keepTvLeagues, makeVisible, TV_TO_OWN, toggleLeague, type FollowState } from '../src/lib/follow';

// 12-13 Laachi: német, portugál, török… foci saját menetrenddel (ESPN), külön cronon futó F csoportban.
const KEYS = ['bundesliga2', 'dfb-pokal', 'liga-portugal', 'taca-portugal', 'super-lig', 'saudi-pro', 'championship', 'scottish-prem', 'copa-del-rey', 'supercopa', 'coppa-italia', 'supercoppa', 'efl-cup', 'fa-cup'];

describe('TV-ben látható további foci', () => {
  it('mind a 14 liga az F csoportban van, és egyik óránkénti csoportban sem', () => {
    expect(GROUP_F).toHaveLength(14);
    expect(EXTRA_SOCCER_GROUP).toEqual(GROUP_F);
    for (const k of GROUP_F) expect(ADAPTER_GROUPS.flat()).not.toContain(k);
    // 14 × 2 hónap + 2 forduló-lista (football-data: PPL, ELC) + TV-műsor; élőben 29 lekérés a kulcs nélkül
    const fd = ESPN_LEAGUES.filter((l) => GROUP_F.includes(l.key) && l.stageFrom).length;
    expect(GROUP_F.length * 2 + fd + 1).toBeLessThanOrEqual(45);
  });
  it('minden új sorozat a katalógusban és a Követés foci-tételében', () => {
    const soccer = BY_ID.get('soccer')!;
    for (const s of KEYS) {
      expect(SERIES.find((x) => x.id === s)?.sport).toBe('soccer');
      expect(soccer.lg.some((l) => l.series.includes(s))).toBe(true);
      expect(ESPN_LEAGUES.find((l) => l.series === s)).toBeTruthy();
    }
    expect(TV_TO_OWN[0]!.labels.every((l) => soccer.lg.some((x) => x.label === l))).toBe(true);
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
    expect(keepTvLeagues(off, 1)).toBe(off);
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
      'Premier League', 'Angol másodosztály', 'FA-kupa', 'Angol Ligakupa',
      'La Liga', 'Spanyol Kupa', 'Spanyol Szuperkupa',
      'Bundesliga', 'Bundesliga 2', 'Német Kupa',
      'Serie A', 'Olasz Kupa', 'Olasz Szuperkupa',
      'Ligue 1',
      'Portugál bajnokság', 'Portugál Kupa', 'Skót bajnokság', 'Török bajnokság',
      'Szaúdi bajnokság',
    ]);
  });
});
