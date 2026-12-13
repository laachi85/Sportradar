import { createContext, useContext } from 'react';
import type { Broadcast, SourceRun, SportEvent } from '../../shared/types';

export interface AppData {
  /** A követés szerint látható események, időrendben. */
  events: SportEvent[];
  bmap: Map<string, Broadcast[]>;
  /** Egész napos verseny id → azok a napok, amikor TV-közvetítésként időponttal is szerepel. */
  covered: Map<string, Set<string>>;
  /** Torna id → a meccsei időrendben (a nem kiemeltek csak itt látszanak). */
  matches: Map<string, SportEvent[]>;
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
