import { useCallback, useState } from 'react';
import type { Broadcast, SportEvent, SportId } from '../../shared/types';
import type { Favorites } from './store';

export interface Filter {
  /** 'all' = minden követett sportág; 'fav' = csak kedvencek; különben egy sportág vagy sorozat. */
  scope: 'all' | 'fav' | `sport:${SportId}` | `series:${string}`;
  broadcastOnly: boolean;
  featuredOnly: boolean;
}

export const DEFAULT_FILTER: Filter = { scope: 'all', broadcastOnly: false, featuredOnly: false };

const KEY = 'sr.filter.v1';

export function useFilter(): [Filter, (f: Filter) => void] {
  const [f, setF] = useState<Filter>(() => {
    try {
      const raw = sessionStorage.getItem(KEY);
      return raw ? { ...DEFAULT_FILTER, ...(JSON.parse(raw) as Filter) } : DEFAULT_FILTER;
    } catch {
      return DEFAULT_FILTER;
    }
  });
  const set = useCallback((next: Filter) => {
    sessionStorage.setItem(KEY, JSON.stringify(next));
    setF(next);
  }, []);
  return [f, set];
}

export function isFavorite(ev: SportEvent, fav: Favorites): boolean {
  return fav.events.includes(ev.id) || fav.sports.includes(ev.sport) || fav.series.includes(ev.series);
}

export function applyFilter(
  events: SportEvent[],
  f: Filter,
  fav: Favorites,
  bmap: Map<string, Broadcast[]>,
): SportEvent[] {
  return events.filter((ev) => {
    if (f.scope === 'fav' && !isFavorite(ev, fav)) return false;
    if (f.scope.startsWith('sport:') && ev.sport !== f.scope.slice(6)) return false;
    if (f.scope.startsWith('series:') && ev.series !== f.scope.slice(7)) return false;
    if (f.broadcastOnly && !(bmap.get(ev.id)?.length)) return false;
    if (f.featuredOnly && !ev.featured) return false;
    return true;
  });
}

/** Napra bontás: a többnapos esemény minden érintett napon megjelenik (a kezdőnapon kiemelten). */
export function eventsOnDay(events: SportEvent[], date: string): SportEvent[] {
  return events
    .filter((e) => e.startDate <= date && e.endDate >= date)
    .sort((a, b) => {
      if (a.allDay !== b.allDay) return a.allDay ? 1 : -1;
      return a.start.localeCompare(b.start) || a.name.localeCompare(b.name, 'hu');
    });
}
