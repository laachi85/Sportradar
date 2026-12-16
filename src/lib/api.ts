import { useCallback, useEffect, useState } from 'react';
import type { ApiEventsResponse, Broadcast, TeamLogo } from '../../shared/types';
import { dropSimulcasts } from '../../shared/catalog';

const CACHE_KEY = 'sr.events.cache.v1';

export type LoadState =
  | { kind: 'loading' }
  | { kind: 'ready'; data: ApiEventsResponse; offline: boolean; refreshing: boolean }
  | { kind: 'error'; message: string };

function readCache(): ApiEventsResponse | null {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    return raw ? (JSON.parse(raw) as ApiEventsResponse) : null;
  } catch {
    return null;
  }
}

/**
 * Az eseménylista betöltése. Először a helyi másolat látszik (azonnal, offline is),
 * utána a friss adat cseréli. Hálózati hibánál a régi adat marad, „offline” jelzéssel.
 */
export function useEvents() {
  const [state, setState] = useState<LoadState>(() => {
    const cached = readCache();
    return cached ? { kind: 'ready', data: cached, offline: false, refreshing: true } : { kind: 'loading' };
  });

  const load = useCallback(async () => {
    setState((s) => (s.kind === 'ready' ? { ...s, refreshing: true } : s));
    try {
      const r = await fetch(import.meta.env.VITE_EVENTS_URL ?? '/api/events', { headers: { accept: 'application/json' } });
      if (!r.ok) throw new Error(`A szerver hibát adott (${r.status}).`);
      const data = (await r.json()) as ApiEventsResponse;
      try {
        localStorage.setItem(CACHE_KEY, JSON.stringify(data));
      } catch {
        /* tele a tároló: a friss adat így is látszik */
      }
      setState({ kind: 'ready', data, offline: false, refreshing: false });
    } catch (e) {
      const cached = readCache();
      if (cached) setState({ kind: 'ready', data: cached, offline: true, refreshing: false });
      else setState({ kind: 'error', message: e instanceof Error ? e.message : 'Ismeretlen hiba.' });
    }
  }, []);

  useEffect(() => {
    void load();
    const onOnline = () => void load();
    const onVisible = () => {
      if (document.visibilityState === 'visible') void load();
    };
    window.addEventListener('online', onOnline);
    document.addEventListener('visibilitychange', onVisible);
    const t = window.setInterval(() => void load(), 15 * 60_000);
    return () => {
      window.removeEventListener('online', onOnline);
      document.removeEventListener('visibilitychange', onVisible);
      window.clearInterval(t);
    };
  }, [load]);

  return { state, reload: load };
}

export function broadcastsByEvent(list: Broadcast[]): Map<string, Broadcast[]> {
  const m = new Map<string, Broadcast[]>();
  for (const b of dropSimulcasts(list)) {
    const arr = m.get(b.eventId);
    if (arr) arr.push(b);
    else m.set(b.eventId, [b]);
  }
  return m;
}

/**
 * 08:44 Laachi: kiegészítő csapatlogók (sportsdataverse, football-logos), csak a hiányzó kluboknak.
 * Statikus fájl (scripts/build-extra-teams.py), egyszer töltjük; ha nem jön le, az app enélkül is teljes.
 * Sorrendben a saját forrásaink után áll, így hivatalos logót soha nem ír felül.
 */
let extraCache: TeamLogo[] | null = null;
export function useExtraTeams(): TeamLogo[] {
  const [teams, setTeams] = useState<TeamLogo[]>(extraCache ?? []);
  useEffect(() => {
    if (extraCache) return;
    const base = import.meta.env.VITE_EVENTS_URL ? './data/' : '/data/';
    // 09:20 Laachi: a kézi- és röpiklubok logói az API-Sports csapatlistáiból (scripts/build-apisports-teams.py).
    const load = (f: string) =>
      fetch(base + f)
        .then((r) => (r.ok ? (r.json() as Promise<{ sport: TeamLogo['sport']; name: string; logo: string }[]>) : []))
        .catch(() => []);
    // 12-16 Laachi „Mind”: kézzel ellenőrzött pótlások (footylogos.com SVG-k a public/logos/teams/fl alatt, API-Sports név-aliasok).
    Promise.all([load('teams-curated.json'), load('teams-extra.json'), load('teams-apisports.json')])
      .then((lists) => {
        extraCache = lists.flat().map((t) => ({ ...t, seenAt: '' }));
        setTeams(extraCache);
      })
      .catch(() => {
        /* offline: az app a saját logóival megy tovább */
      });
  }, []);
  return teams;
}
