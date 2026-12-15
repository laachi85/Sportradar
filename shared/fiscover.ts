import type { SportEvent } from './types';
import { normalizeName } from './adapters/common';
import { genderOf } from './adapters/porthu';
import { budapestDate } from './time';

/**
 * A FIS API napra pontos futamot ad, a TV-műsor ugyanahhoz percre pontos időt (és 1./2. futamot).
 * Ha egy futamot a magyar TV élőben ad, a TV-esemény marad (ugyanazzal a FIS-sorozattal), a napos futam rejtve.
 * Olvasáskor vonjuk össze, nem mentéskor: a FIS és a TV más-más órában fut, és ha a közvetítés lekerül
 * a műsorról, a napos futam magától visszajön. Az appban a kliens (src/lib/merge.ts, isCoveredByTv),
 * a feliratkozható naptárban (/api/feed.ics) a hideTvCoveredFisRaces.
 */

/** Versenyszám-család a magyar vagy angol névből; a sorrend számít (az óriás-műlesiklás a műlesiklás előtt). */
const FAMILY: [RegExp, string][] = [
  [/\b(parallel|parhuzamos) (orias|giant)/, 'pgs'],
  [/\b(parallel|parhuzamos) (szlalom|mulesiklas|slalom)/, 'psl'],
  [/\bszuper ?(orias|g)\b|\bsuper g\b/, 'sg'],
  [/\borias ?mulesiklas|\bgiant slalom/, 'gs'],
  [/\bmulesiklas|\bslalom|\bszlalom/, 'sl'],
  [/\blesiklas|\bdownhill/, 'dh'],
  [/\bfelcso|\bhalfpipe/, 'hp'],
  [/\bslopestyle/, 'ss'],
  [/\bbig air/, 'ba'],
  [/\bski ?cross|\bskicross|\bsi ?krossz?/, 'skx'],
  [/\bsnowboard ?cross|\bsbx\b/, 'sbx'],
  [/\bmogul/, 'mo'],
  [/\bakrobatika|\baerials/, 'ae'],
];

export function disciplineFamily(name: string): string | null {
  const n = normalizeName(name);
  for (const [re, f] of FAMILY) if (re.test(n)) return f;
  return null;
}

/** A helyszín jellegzetes szavai („Val Gardena-Groeden Südtirol” → gardena, groeden, sudtirol). */
function placeTokens(venue: string): string[] {
  const stop = new Set(['val', 'west', 'east', 'north', 'south', 'mount', 'mountain', 'saint', 'sankt']);
  return normalizeName(venue)
    .split(' ')
    .filter((w) => w.length >= 4 && !stop.has(w));
}

export function isCoveredByTv(race: SportEvent, tv: SportEvent): boolean {
  if (tv.source !== 'porthu' || tv.allDay || tv.series !== race.series) return false;
  if (budapestDate(tv.start) !== race.startDate) return false;
  const g1 = genderOf(race.name);
  const g2 = genderOf(tv.name);
  if (g1 && g2 && g1 !== g2) return false;
  const f1 = disciplineFamily(race.name.split(':').slice(1).join(':'));
  const f2 = disciplineFamily(tv.name);
  if (f1 && f2 && f1 !== f2) return false;
  const words = ` ${normalizeName(tv.name)} `;
  return placeTokens(race.venue ?? '').some((t) => words.includes(` ${t} `));
}

export function hideTvCoveredFisRaces<T extends SportEvent>(events: T[]): T[] {
  const tv = events.filter((e) => e.source === 'porthu' && e.series.startsWith('fis-') && !e.allDay);
  if (tv.length === 0) return events;
  return events.filter((e) => !(e.source === 'fis' && e.allDay && e.status !== 'cancelled' && tv.some((t) => isCoveredByTv(e, t))));
}
