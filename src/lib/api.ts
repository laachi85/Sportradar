import { useCallback, useEffect, useRef, useState } from 'react';
import type { ApiEventsResponse, TeamLogo } from '../../shared/types';
import { addDays, budapestDate } from '../../shared/time';
import { IS_TV } from '../tv/mode';

const CACHE_KEY = IS_TV ? 'sr.events.tv.v1' : 'sr.events.cache.v1';
/** A tévé csak a Naptárban látható három hetet tölti le: harmadannyi adat, a gyenge processzor ennyivel gyorsabban végez. */
const url = () => {
  if (import.meta.env.VITE_EVENTS_URL) return import.meta.env.VITE_EVENTS_URL as string;
  const today = budapestDate(new Date());
  return IS_TV ? `/api/events?from=${addDays(today, -2)}&to=${addDays(today, 21)}` : '/api/events';
};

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

  const lastText = useRef('');
  const load = useCallback(async () => {
    setState((s) => (s.kind === 'ready' ? { ...s, refreshing: true } : s));
    try {
      const r = await fetch(url(), { headers: { accept: 'application/json' } });
      if (!r.ok) throw new Error(`A szerver hibát adott (${r.status}).`);
      const text = await r.text();
      // Változatlan válasznál (negyedórás frissítés, visszatérés az appba) nem számolunk és nem rajzolunk újra semmit.
      if (text === lastText.current) return setState((s) => (s.kind === 'ready' ? { ...s, offline: false, refreshing: false } : s));
      const data = JSON.parse(text) as ApiEventsResponse;
      lastText.current = text;
      try {
        localStorage.setItem(CACHE_KEY, text);
      } catch {
        /* tele a tároló: a friss adat így is látszik */
      }
      setState({ kind: 'ready', data, offline: false, refreshing: false });
    } catch (e) {
      const cached = readCache();
      if (cached) setState((s) => ({ kind: 'ready', data: s.kind === 'ready' ? s.data : cached, offline: true, refreshing: false }));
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
