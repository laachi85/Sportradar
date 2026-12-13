import { huStage } from '../stage';
import type { SportEvent } from '../types';
import { type Adapter, type FetchContext, SourceFormatError, timedEvent } from './common';
import { addDays, budapestDate } from '../time';

/**
 * Jégkorong Erste Liga és Magyar Kupa a liga hivatalos Calovo-naptáraiból (az ersteliga.hu „Calovo” menüpontja).
 * 12-13: az api.icehockey.hu kulcsa domainhez kötött (tőlünk 403), ezt nem kerüljük meg. A Calovo liganaptára napokra
 * összevont („4 Spiele”), meccsenkénti kezdés és csarnok csak a csapatnaptárakban van. Mind a 10 csapatét lekérjük
 * (bármelyik 9 lefedné az összes meccset; a 10. tartalék, ha egy lap épp hibás). Saját, 5. frissítési csoport.
 */
export const ERSTELIGA_TEAMS = [
  'budapest-jegkorong-akademia-hc',
  'corona-brasov',
  'deac',
  'dunaujvarosi-acelbikak',
  'dvtk-jegesmedvek',
  'feha19',
  'gyergyoi-hoki-klub',
  'haromszeki-agyusok',
  'sport-club-csikszereda',
  'ute',
] as const;
// 2026/27: 10 csapat. Ha új csapat jön, ide kell felvenni (a lista: calovo.de/s/erste-liga).
/** Az erdélyi csapatok hazai meccse Romániában van. */
const ROU_HOME = /brasov|gyergyó|háromszék|csíkszereda/i;
const BASE = 'https://calovo.de/f/erste-liga/';
const DAYS_AHEAD = 45;

export interface CalovoGame {
  code: string;
  start: string;
  home: string;
  away: string;
  competition: string;
  stage: string | null;
  venue: string | null;
  url: string;
}

const clean = (s: string) => s.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/\s+/g, ' ').trim();

/** Egy csapatnaptár eseményei: „Hazai - Vendég | Erste Liga” vagy „… | Magyar Kupa | 4. forduló”, alatta „18:00 · Csarnok”. */
export function parseCalovo(html: string): CalovoGame[] {
  const out: CalovoGame[] = [];
  for (const row of html.split('<div class="pub-event-row').slice(1)) {
    const dt = /datetime="(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}[+-]\d{2}:\d{2})"/.exec(row)?.[1];
    const link = /class="pub-event-name[^"]*" href="(\/e\/erste-liga\/[^"]+)"/.exec(row)?.[1];
    const title = /class="pub-event-name[\s\S]*?<span[^>]*>([^<]+)<\/span>/.exec(row)?.[1];
    if (!dt || !link || !title) continue;
    const [pair, competition, stage] = clean(title).split(' | ');
    const teams = /^(.+?) - (.+)$/.exec(pair ?? '');
    if (!teams || !competition) continue;
    const code = /-((?:el|mk)-\d+)-\d{2}-\d{4}$/.exec(link)?.[1] ?? link.split('/').pop()!;
    const small = /<small>([^<]*)<\/small>/.exec(row)?.[1];
    const venue = small && small.includes('·') ? clean(small.split('·').slice(1).join('·')) : null;
    out.push({
      code,
      start: new Date(dt).toISOString(),
      home: teams[1]!.trim(),
      away: teams[2]!.trim(),
      competition,
      stage: stage ?? null,
      venue: venue || null,
      url: `https://calovo.de${link}`,
    });
  }
  return out;
}

export const ersteLiga: Adapter = {
  source: 'mjsz',
  label: 'Jégkorong Erste Liga, Magyar Kupa (a liga Calovo-naptárai)',
  async run(ctx: FetchContext): Promise<SportEvent[]> {
    const fetchedAt = ctx.now.toISOString();
    const today = budapestDate(ctx.now);
    const from = addDays(today, -3);
    const until = addDays(today, DAYS_AHEAD);
    const byCode = new Map<string, CalovoGame>();
    let ok = 0;
    let lastErr: unknown = null;
    for (const t of ERSTELIGA_TEAMS) {
      try {
        for (const g of parseCalovo(await ctx.fetchText(BASE + t))) if (!byCode.has(g.code)) byCode.set(g.code, g);
        ok++;
      } catch (e) {
        lastErr = e;
      }
    }
    // Egy-egy csapatlap hibája nem baj (a meccs a másik csapat lapján is ott van), de ha egyik sem jött, az hiba.
    if (!ok) throw lastErr instanceof Error ? lastErr : new SourceFormatError('mjsz', 'egy csapatnaptár sem jött');
    if (!byCode.size) throw new SourceFormatError('mjsz', 'nincs meccs a csapatnaptárakban');
    return [...byCode.values()]
      .filter((g) => budapestDate(g.start) >= from && budapestDate(g.start) <= until)
      .map((g) => {
        const cup = /kupa/i.test(g.competition);
        const label = [cup ? 'Magyar Kupa' : 'Erste Liga', cup ? huStage(g.stage) : ''].filter(Boolean).join(' · ');
        return timedEvent(
          {
            id: `mjsz:${g.code}`,
            sport: 'hockey',
            series: cup ? 'hun-hockey-cup' : 'hun-hockey',
            name: `${label}: ${g.home} – ${g.away}`,
            start: g.start,
            end: null,
            // Egy jégkorongmeccs a szünetekkel kb. 2,5 óra.
            assumeMinutes: 150,
            venue: g.venue,
            country: ROU_HOME.test(g.home) ? 'ROU' : 'HUN',
            participants: [{ name: g.home }, { name: g.away }],
            featured: false,
            source: 'mjsz',
            sourceUrl: g.url,
            fetchedAt,
          },
          ctx.now,
        );
      });
  },
};
