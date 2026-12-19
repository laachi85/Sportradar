import { winterDiscipline, sledKind } from '../../shared/winter';
import type { SportEvent } from '../../shared/types';

/**
 * 12-19 Laachi: a téli (és néhány más) szakág saját kártyaképet kap, ne ugyanaz a síelő legyen a bobnál is.
 * Kulcs = public/gear/<kulcs>.png. Ami még nincs a HAVE-ben, annál a sportág képe marad.
 */
const BY_SERIES: Record<string, string> = {
  'fis-al': 'alpine', 'fis-cc': 'crosscountry', 'fis-jp': 'skijump', 'fis-nk': 'skijump', 'fis-fs': 'freestyle', 'fis-sb': 'snowboard',
  fil: 'luge', curling: 'curling',
  'wa-diving': 'diving', 'ea-diving': 'diving', 'wa-artistic': 'artistic', 'ea-artistic': 'artistic',
  'fig-rhythmic': 'rhythmic', 'fig-trampoline': 'trampoline', 'uci-mtb': 'mtb', 'uci-bmx': 'bmx', 'cev-beach': 'beachvolley',
};
const BY_DISCIPLINE: Record<string, string> = {
  alpine: 'alpine', crosscountry: 'crosscountry', skijump: 'skijump', nordic: 'skijump', luge: 'luge', snowboard: 'snowboard', freestyle: 'freestyle',
};
/** A már feltöltött szakági képek. Új kép: ide felvenni ÉS a GEAR_V-t növelni. */
export const GEAR_HAVE = new Set<string>([
  'alpine', 'crosscountry', 'skijump', 'freestyle', 'snowboard', 'luge', 'bobsleigh', 'skeleton',
  'curling', 'diving', 'artistic', 'rhythmic', 'trampoline', 'mtb', 'bmx', 'beachvolley',
]);

export function gearKey(e: Pick<SportEvent, 'sport' | 'series' | 'name'>): string {
  let k: string | undefined = e.series ? BY_SERIES[e.series] : undefined;
  const bobSeries = e.series === 'ibsf' || e.series === 'ibsf-ec';
  if (!k && e.sport === 'winter') {
    const d = bobSeries ? 'bob' : winterDiscipline(e.name);
    if (d === 'bob') k = sledKind(e.name) === 'skeleton' ? 'skeleton' : 'bobsleigh';
    else if (d) k = BY_DISCIPLINE[d];
    else if (/curling/i.test(e.name)) k = 'curling';
  }
  return k && GEAR_HAVE.has(k) ? k : e.sport;
}
