import { createContext, useContext } from 'react';
import type { Broadcast, SourceRun, SportEvent } from '../../shared/types';

export interface AppData {
  /** A követés szerint látható események, időrendben. */
  events: SportEvent[];
  bmap: Map<string, Broadcast[]>;
  sources: SourceRun[];
  generatedAt: string;
  now: Date;
  today: string;
  dark: boolean;
  favs: Set<string>;
  toggleFav: (id: string) => void;
  openEvent: (ev: SportEvent) => void;
}

export const AppCtx = createContext<AppData | null>(null);

export function useApp(): AppData {
  const v = useContext(AppCtx);
  if (!v) throw new Error('AppCtx hiányzik');
  return v;
}
