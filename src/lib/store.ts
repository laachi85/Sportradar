import { useCallback, useEffect, useState } from 'react';
import type { SportId } from '../../shared/types';
import { IS_TV } from '../tv/mode';

/** Helyben tárolt személyes beállítások. Regisztráció nincs; minden a böngészőben marad. */
export interface Favorites {
  sports: SportId[];
  series: string[];
  events: string[];
}

export type ThemePref = 'system' | 'light' | 'dark';

export interface Settings {
  theme: ThemePref;
}

const FAV_KEY = 'sr.favorites.v1';
const SET_KEY = 'sr.settings.v1';

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? { ...fallback, ...(JSON.parse(raw) as T) } : fallback;
  } catch {
    return fallback;
  }
}

type Listener = () => void;
const listeners = new Set<Listener>();
function emit() {
  for (const l of listeners) l();
}

function usePersisted<T>(key: string, fallback: T): [T, (next: T) => void] {
  const [value, setValue] = useState<T>(() => read(key, fallback));
  useEffect(() => {
    const l = () => setValue(read(key, fallback));
    listeners.add(l);
    const onStorage = (e: StorageEvent) => {
      if (e.key === key) l();
    };
    window.addEventListener('storage', onStorage);
    return () => {
      listeners.delete(l);
      window.removeEventListener('storage', onStorage);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  const set = useCallback(
    (next: T) => {
      localStorage.setItem(key, JSON.stringify(next));
      emit();
    },
    [key],
  );
  return [value, set];
}

const EMPTY_FAV: Favorites = { sports: [], series: [], events: [] };

export function useFavorites() {
  const [fav, setFav] = usePersisted<Favorites>(FAV_KEY, EMPTY_FAV);
  const toggle = useCallback(
    (kind: keyof Favorites, id: string) => {
      const list = fav[kind] as string[];
      const next = list.includes(id) ? list.filter((x) => x !== id) : [...list, id];
      setFav({ ...fav, [kind]: next });
    },
    [fav, setFav],
  );
  const setEvents = useCallback((events: string[]) => setFav({ ...fav, events }), [fav, setFav]);
  return { fav, toggle, setEvents };
}

export function useSettings() {
  return usePersisted<Settings>(SET_KEY, { theme: 'system' });
}

/** A téma a <html data-theme> attribútumon és a theme-color metán keresztül érvényesül. */
export function isDark(pref: ThemePref): boolean {
  return pref === 'dark' || (pref === 'system' && (IS_TV || window.matchMedia('(prefers-color-scheme: dark)').matches));
}

export function applyTheme(pref: ThemePref) {
  const dark = isDark(pref);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  const meta = document.querySelector('meta[name="theme-color"]');
  meta?.setAttribute('content', dark ? '#0A0B0D' : '#F4F4F1');
}
