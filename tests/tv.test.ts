import { describe, expect, it } from 'vitest';
import { calBody, mergeRemote } from '../src/lib/calfeed';
import { eventFromHash } from '../src/tv/mode';
import { pick, type Box } from '../src/tv/spatial';
import { tvCards } from '../src/lib/cards';
import { buildView } from '../src/lib/view';
import { BY_ID, cleanFavs } from '../shared/follow';
import { setLeagues } from '../src/lib/follow';
import { leagueCount } from '../src/tv/TvFollow';
import { bySport } from '../src/tv/TvToday';
import { partOf } from '../src/tv/TvDay';
import type { Broadcast, SportEvent } from '../shared/types';

const at = (x: number, y: number, w = 100, h = 50): Box => ({ left: x, top: y, right: x + w, bottom: y + h });

describe('Tévé: léptetés a nyilakkal', () => {
  // két oszlop, három sor
  const grid = [at(0, 0), at(110, 0), at(0, 60), at(110, 60), at(0, 120)];
  it('lefelé a saját oszlopában lép, a hiányos utolsó sorban a legközelebbire', () => {
    expect(pick(grid[1]!, grid, 'down')).toBe(3);
    expect(pick(grid[3]!, [grid[4]!], 'down')).toBe(0);
  });
  it('oldalra nem ugrik másik sorba', () => {
    expect(pick(grid[0]!, grid, 'right')).toBe(1);
    expect(pick(grid[1]!, grid, 'right')).toBe(-1);
    expect(pick(grid[4]!, grid, 'right')).toBe(-1);
  });
  it('a szélen nincs hová lépni', () => {
    expect(pick(grid[0]!, grid, 'up')).toBe(-1);
    expect(pick(grid[4]!, grid, 'down')).toBe(-1);
  });
  it('a közelebbi sor nyer akkor is, ha oldalra van', () => {
    expect(pick(at(300, 0), [at(0, 400, 700), at(150, 60)], 'down')).toBe(1);
  });
});

describe('Tévé: a kártya hivatkozása', () => {
  it('kódolt azonosító visszafejtve, hibás érték nem dob', () => {
    expect(eventFromHash(`#/event/${encodeURIComponent('espn:basketball/nba:1')}`)).toBe('espn:basketball/nba:1');
    expect(eventFromHash('#/event/%E0%A4%A')).toBeNull();
    expect(eventFromHash('#/ma')).toBeNull();
  });
});

describe('Telefon és tévé közös követése', () => {
  const st = (items: string[], favs: string[] = []) => ({ follow: { items, leagues: {} }, favs });
  const sent = (s: ReturnType<typeof st>) => calBody('t'.repeat(24), s.follow, s.favs);
  it('sorozat: telefon változtat, a tévé átveszi; tévé változtat, felküldi', () => {
    const base = st(['handball']);
    const phone = st(['handball', 'tennis']);
    expect(mergeRemote(base, sent(base), base)).toBe('same');
    expect(mergeRemote(base, sent(base), phone)).toBe('adopt');
    // átvétel után a tévén csillag kerül fel, a szerveren még a telefon állapota van
    const tv = st(['handball', 'tennis'], ['e1']);
    expect(mergeRemote(tv, sent(phone), phone)).toBe('push');
    expect(mergeRemote(phone, sent(phone), tv)).toBe('adopt');
  });
  it('kedvencek nélküli régi küldés után a helyi állapot megy fel, nem vész el', () => {
    const old = JSON.stringify({ token: 't', follow: { items: ['handball'], leagues: {} } });
    expect(mergeRemote(st(['handball'], ['e1']), old, st(['handball']))).toBe('push');
    expect(mergeRemote(st(['handball']), null, st(['tennis']))).toBe('push');
  });
  it('a szerver csak szöveges, egyedi kedvencet tárol, legfeljebb 500-at', () => {
    expect(cleanFavs(['a', 'a', 1, null, ''])).toEqual(['a']);
    expect(cleanFavs(Array.from({ length: 900 }, (_, i) => `e${i}`))).toHaveLength(500);
    expect(cleanFavs('x')).toEqual([]);
  });
});

describe('Mai kártyák a launchernek', () => {
  const now = new Date('2026-12-25T16:00:00Z');
  const ev = (id: string, start: string, o: Partial<SportEvent> = {}): SportEvent =>
    ({
      id,
      source: 'espn',
      sport: 'basketball',
      series: 'nba',
      name: 'Knicks – Spurs',
      start,
      end: null,
      startDate: '2026-12-25',
      endDate: '2026-12-25',
      allDay: false,
      venue: null,
      country: null,
      status: 'scheduled',
      participants: [{ name: 'Knicks', logo: 'https://a.example/k.png' }, { name: 'Spurs' }],
      ...o,
    }) as SportEvent;
  const cards = (events: SportEvent[], broadcasts: Broadcast[] = [], favs: string[] = []) =>
    tvCards(buildView({ events, broadcasts, teams: [] }, () => true, new Set(favs), now), new Set(favs), now, 'https://x.test');
  it('csak a még tartó és a hátralévő mai esemény, időrendben, teljes képcímmel', () => {
    const c = cards([ev('kesobb', '2026-12-25T19:00:00Z'), ev('elo', '2026-12-25T15:30:00Z', { name: 'A – B' }), ev('vege', '2026-12-25T08:00:00Z', { name: 'C – D' }), ev('holnap', '2026-12-26T19:00:00Z', { startDate: '2026-12-26', endDate: '2026-12-26' })], [], ['kesobb']);
    expect(c.map((x) => x.id)).toEqual(['elo', 'kesobb']);
    expect(c[1]!.favorite).toBe(true);
    expect(c[0]!.sides[0]!.logo).toMatch(/^https:\/\/x\.test\/api\/logo\?u=/);
    expect(c[0]!.sides[1]!.logo).toBeNull();
    expect(Date.parse(c[0]!.end)).toBeGreaterThan(now.getTime());
  });
  it('elmaradt esemény jelölve', () => {
    const c = cards([ev('x', '2026-12-25T19:00:00Z', { status: 'cancelled' })]);
    expect(c.every((x) => x.off === 'cancelled')).toBe(true);
  });
});

describe('Tévé: sportválasztó', () => {
  const base = { items: ['baseball'], leagues: {} };
  const hockey = BY_ID.get('hockey')!;
  const first = hockey.lg[0]!.label;
  it('nem követett sportágnál egy verseny bekapcsolása csak azt az egyet követi', () => {
    const f = setLeagues(base, 'hockey', [first], true);
    expect(f.items).toContain('hockey');
    expect(f.leagues.hockey).toEqual([first]);
    expect(leagueCount(f, hockey).n).toBe(1);
  });
  it('több lépés után minden verseny bekapcsolva: nincs szűkítés, és a többi sportág változatlan', () => {
    let f = setLeagues(base, 'hockey', [first], true);
    f = setLeagues(f, 'hockey', hockey.lg.slice(1).map((l) => l.label), true);
    expect(f.leagues.hockey).toBeUndefined();
    f = setLeagues(f, 'hockey', [first], false);
    expect(f.leagues.hockey).toHaveLength(hockey.lg.length - 1);
    expect(f.items).toContain('baseball');
  });
  it('nem követett sportág versenyét kikapcsolni nem változtat', () => {
    expect(setLeagues(base, 'hockey', [first], false)).toBe(base);
  });
});

describe('Tévé: Ma és Naptár', () => {
  it('sportáganként egy sor, a legkorábbi eseményük sorrendjében, a soron belül időrend', () => {
    const e = (id: string, sport: string) => ({ id, sport }) as unknown as SportEvent;
    const r = bySport([e('1', 'a'), e('2', 'b'), e('3', 'a')], (x) => x.sport);
    expect(r.map(([k, l]) => [k, l.map((x) => x.id)])).toEqual([['a', ['1', '3']], ['b', ['2']]]);
  });
  it('a nap szakaszai', () => {
    expect([0, 6, 12, 18, 23].map(partOf)).toEqual(['Éjszaka', 'Délelőtt', 'Délután', 'Este', 'Este']);
  });
});
