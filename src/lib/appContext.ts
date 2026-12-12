import { createContext, useContext } from 'react';
import type { Broadcast, SourceRun, SportEvent } from '../../shared/types';
import type { Favorites } from './store';

export interface AppData {
  events: SportEvent[];
  bmap: Map<string, Broadcast[]>;
  sources: SourceRun[];
  now: Date;
  today: string;
  fav: Favorites;
  toggleFav: (kind: keyof Favorites, id: string) => void;
  openEvent: (ev: SportEvent) => void;
  goCalendar: () => void;
}

export const AppCtx = createContext<AppData | null>(null);

export function useApp(): AppData {
  const v = useContext(AppCtx);
  if (!v) throw new Error('AppCtx hiányzik');
  return v;
}
