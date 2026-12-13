import type { SportEvent } from '../../shared/types';
import { addDays } from '../../shared/time';
import { liveState } from './ui';

/**
 * A Ma oldal tartalma. A nagy kártyákon csak élő vagy MA kezdődő esemény lehet;
 * a holnapi esemény csak lent, a „Következő napok” alatt, dátummal (Laachi, 2026-12-12).
 */
export function pickToday(events: SportEvent[], now: number, today: string, covered?: Map<string, Set<string>>) {
  const st = (e: SportEvent) => liveState(e, now, today);
  const timed = events.filter((e) => !e.allDay);
  const live = timed.filter((e) => st(e) === 'live');
  const next = timed.filter((e) => e.startDate === today && st(e) === 'upcoming').slice(0, 4);
  const heroes = [...live, ...next].slice(0, 5);
  const rest = timed.filter((e) => e.startDate === today && ['upcoming', 'postponed', 'cancelled'].includes(st(e)) && !heroes.includes(e));
  // A ma lezajlottak is látszanak (kiszürkítve), a legutóbbi elöl.
  const finished = timed.filter((e) => e.startDate === today && st(e) === 'finished').reverse();
  const done = finished.length;
  // Ma zajló egész napos esemény; az időpont nélküli meccs is ide tartozik, csak nem „Élő” (ui.ts liveState).
  const multi = events.filter((e) => e.allDay && e.startDate <= today && today <= e.endDate && !['postponed', 'cancelled'].includes(st(e)) && !covered?.get(e.id)?.has(today));
  const days = [1, 2, 3].map((i) => addDays(today, i)).map((d) => ({ d, list: timed.filter((e) => e.startDate === d) })).filter((x) => x.list.length);
  return { heroes, rest, done, finished, multi, days };
}
