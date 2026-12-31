import type { SportEvent } from '../../shared/types';
import { addDays } from '../../shared/time';
import { liveState, onDay, sessionOn } from './ui';

/**
 * A Ma oldal tartalma. A nagy kártyákon csak élő vagy MA kezdődő esemény lehet;
 * a holnapi esemény csak lent, a „Következő napok” alatt, dátummal (Laachi, 2026-12-12).
 */
export function pickToday(events: SportEvent[], now: number, today: string, covered?: Map<string, Set<string>>, shownStart: (e: SportEvent) => string = (e) => e.start) {
  const st = (e: SportEvent) => liveState(e, now, today);
  const timed = events.filter((e) => !e.allDay);
  const live = timed.filter((e) => st(e) === 'live');
  const next = timed.filter((e) => onDay(e, today, now, today) && st(e) === 'upcoming').slice(0, 4);
  const heroes = [...live, ...next].slice(0, 5);
  // 12-15 Laachi: a „Ma még” a nap TELJES hátralévő listája, mint a Naptár: az élők (az éjfél előtt kezdődöttek is) és a
  // következők, a nagy kártyákon lévők is. Korábban a kártyák eseményei kimaradtak, az 5 fölötti élők pedig sehol sem látszottak.
  // 12-19: a többnapos krikett-tesztmeccs a mai játéknapja szerint: előtte a következők, utána a lezajlottak között, a mai kezdés idejével rendezve.
  const ses = (e: SportEvent) => sessionOn(e, today);
  // 12-21 Laachi: „A listában nem rendeződik a kronológia.” A közvetítés sora az épp zajló meccs idejét írja ki (shownAs, pl. 21:15),
  // a sorrend viszont az adás kezdetéből (20:00) számolt. A sorrend is a kiírt időből megy, mint a nagy kártyáké (App.tsx).
  const at = (e: SportEvent) => ses(e)?.[0] ?? Date.parse(shownStart(e));
  const rest = timed
    .filter((e) => {
      const s = ses(e);
      if (s) return st(e) === 'live' || (s[0] > now && st(e) === 'upcoming');
      return st(e) === 'live' || (onDay(e, today, now, today) && ['upcoming', 'postponed', 'cancelled'].includes(st(e)));
    })
    .sort((a, b) => at(a) - at(b));
  // A ma lezajlottak is látszanak (kiszürkítve). 12-19 22:08 Laachi: időrendben, a legkorábbi elöl, mint a lista többi része.
  const finished = timed
    .filter((e) => {
      const s = ses(e);
      return s ? st(e) !== 'live' && s[1] < now : e.startDate === today && st(e) === 'finished';
    })
    .sort((a, b) => at(a) - at(b));
  const done = finished.length;
  // Ma zajló egész napos esemény; az időpont nélküli meccs is ide tartozik, csak nem „Élő” (ui.ts liveState).
  // 12-15 Laachi: az elmaradt verseny is látsszon („Elmarad” jellel), ne csak a részletlapon; a Naptár is így mutatja.
  const multi = events.filter((e) => e.allDay && onDay(e, today, now, today) && !covered?.get(e.id)?.has(today));
  const days = [1, 2, 3].map((i) => addDays(today, i)).map((d) => ({ d, list: timed.filter((e) => e.startDate === d) })).filter((x) => x.list.length);
  return { heroes, rest, done, finished, multi, days };
}

export type RowInfo = { sport: string; comp: string; stage: string };
export type CompGroup<T> = { key: string; sport: string; comp: string; stage: string; items: T[] };

/**
 * 12-19 Laachi (FotMob-minta): a „Ma még” versenyenként csoportosítva. A kulcs a sorban is látszó „Sportág · Verseny”,
 * a csoportok sorrendje az első eseményük szerinti (a lista időrendben jön, így az élő/legkorábbi csoport van elöl),
 * a csoporton belül marad az időrend. Ha a csoport minden eseményének ugyanaz a szakasza (pl. „16. forduló”),
 * az a fejlécbe kerül, a sorokból kimarad.
 */
export function groupByComp<T>(list: T[], info: (e: T) => RowInfo): CompGroup<T>[] {
  const out = new Map<string, CompGroup<T> & { stages: Set<string> }>();
  for (const e of list) {
    const ri = info(e);
    const key = `${ri.sport}|${ri.comp}`;
    let g = out.get(key);
    if (!g) out.set(key, (g = { key, sport: ri.sport, comp: ri.comp, stage: '', items: [], stages: new Set() }));
    g.items.push(e);
    g.stages.add(ri.stage);
  }
  return [...out.values()].map(({ stages, ...g }) => ({ ...g, stage: stages.size === 1 ? [...stages][0]! : '' }));
}
