import type { SportEvent } from '../../shared/types';

const STOP = new Set(['the', 'and', 'of', 'de', 'des', 'du', 'la', 'le', 'del', 'di']);

function tokens(s: string): string[] {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 3 && !/^\d+(st|nd|rd|th)?$/.test(w) && !STOP.has(w));
}

/** A port.hu adatlap címe az eredeti (angol) címet is tartalmazza: ebből párosítunk. */
function tvTokens(e: SportEvent): Set<string> {
  const m = /\/film\/tv\/([^/]+)/.exec(e.sourceUrl ?? '');
  return new Set([...tokens(e.name), ...(m ? tokens(m[1]!) : [])]);
}

/** Ugyanaz a verseny-e: a TV-műsor az egész napos verseny egy közvetítése az adott napon. */
export function isSameCompetition(allDay: SportEvent, tv: SportEvent): boolean {
  if (!allDay.allDay || tv.allDay || tv.source !== 'porthu' || allDay.sport !== tv.sport) return false;
  if (tv.startDate < allDay.startDate || tv.startDate > allDay.endDate) return false;
  const need = tokens(allDay.name);
  if (need.length < 2) return false;
  const have = tvTokens(tv);
  return need.every((w) => have.has(w));
}

/**
 * Egész napos versenyek és a hozzájuk tartozó TV-közvetítések összevonása:
 * a közvetítés megkapja a verseny helyszínét és országát, a verseny pedig azon a napon,
 * amikor időponttal is szerepel, nem jelenik meg külön.
 */
export function mergeCompetitions(events: SportEvent[]): { events: SportEvent[]; coveredDays: Map<string, Set<string>> } {
  const allDay = events.filter((e) => e.allDay);
  const coveredDays = new Map<string, Set<string>>();
  const out = events.map((e) => {
    if (e.allDay || e.source !== 'porthu') return e;
    const c = allDay.find((a) => isSameCompetition(a, e));
    if (!c) return e;
    const days = coveredDays.get(c.id) ?? new Set<string>();
    days.add(e.startDate);
    coveredDays.set(c.id, days);
    return { ...e, venue: e.venue ?? c.venue, country: e.country ?? c.country };
  });
  return { events: out, coveredDays };
}
