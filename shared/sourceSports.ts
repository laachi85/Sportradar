import type { SourceId, SportId } from './types';
import { SERIES } from './catalog';
import { ESPN_LEAGUES } from './adapters/espn';
import { LS_LEAGUES } from './lsLeagues';

/**
 * 12-20 Laachi („Igen”): a Beállítások minden forrást sportáganként mutat. Egy futáskulcs (pl. espn-nba, ls-shl, apisports-vb)
 * mely sportág(ak) adatát adja. Ha egy ESPN-liga hibázik, csak az ő sportága pirosodik, nem minden ESPN-sportág.
 * A TV-műsor (porthu, tv2play) minden sportághoz ad, ezért külön sorban áll, itt üres.
 */
const BY_KEY: Record<string, SportId[]> = {
  ...Object.fromEntries(ESPN_LEAGUES.map((l) => [l.key, [l.sport]])),
  ...Object.fromEntries(LS_LEAGUES.map((l) => [l.key, [l.sport]])),
  'espn-f1': ['motorsport'],
  'espn-atp': ['tennis'],
  'espn-wta': ['tennis'],
  'livescore-tennis': ['tennis'],
  'livescore-teams': ['tennis'],
  'livescore-hockey-nt': ['hockey'],
  'apisports-hb': ['handball'],
  'apisports-vb': ['volleyball'],
  'espn-golf-pga': ['golf'],
  'espn-golf-eur': ['golf'],
  'espn-golf-lpga': ['golf'],
  eurocup: ['basketball'],
  'mlsz-cup': ['soccer'],
  'espn-indycar': ['motorsport'],
  'espn-nascar': ['motorsport'],
  'espn-cricket': ['cricket'],
};

const BY_SOURCE = new Map<SourceId, SportId[]>();
for (const s of SERIES) {
  if (s.tvOnly) continue;
  for (const src of s.sources) {
    const list = BY_SOURCE.get(src) ?? [];
    if (!list.includes(s.sport)) list.push(s.sport);
    BY_SOURCE.set(src, list);
  }
}

/** Nem egy sportághoz kötött futáskulcsok: saját sorban állnak a Beállításokban. */
export const GENERAL_KEYS: Record<string, string> = { porthu: 'TV-műsor', tv2play: 'TV-műsor', majors: 'Vb, Eb, olimpia' };

export function runSports(key: string, source: SourceId): SportId[] {
  if (key in GENERAL_KEYS || source === 'porthu') return [];
  return BY_KEY[key] ?? BY_SOURCE.get(source) ?? [];
}
