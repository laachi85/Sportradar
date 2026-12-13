import type { SportEvent } from '../types';
import { type Adapter, type FetchContext, SourceFormatError, dayEvent } from './common';
import { addDays, budapestDate } from '../time';

interface WaCalendarEvent {
  id: number;
  name: string;
  venue: string | null;
  rankingCategory: string | null;
  competitionGroup: string | null;
  startDate: string;
  endDate: string | null;
  undeterminedCompetitionPeriod?: unknown;
}

/**
 * A World Athletics naptároldala a szűrt találatokat a lapba ágyazott JSON-ban adja (__NEXT_DATA__).
 * Ez strukturált adat, nem a megjelenített HTML feldolgozása.
 */
export function parseWorldAthleticsPage(html: string): WaCalendarEvent[] {
  const m = /<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/.exec(html);
  if (!m) throw new SourceFormatError('worldathletics', 'nincs __NEXT_DATA__');
  const data = JSON.parse(m[1]!) as { props?: { pageProps?: { initialEvents?: { results?: WaCalendarEvent[] } } } };
  const results = data.props?.pageProps?.initialEvents?.results;
  if (!Array.isArray(results)) throw new SourceFormatError('worldathletics', 'nincs results');
  return results;
}

/** A legmagasabb rangú kategóriák: OW (olimpia, vb), DF (Gyémánt Liga-döntő), GW (Gyémánt Liga, nagy maratonok), GL (kontinentális bajnokságok). */
const CATEGORIES: { id: number; code: string }[] = [
  { id: 4, code: 'OW' },
  { id: 11, code: 'DF' },
  { id: 5, code: 'GW' },
  { id: 6, code: 'GL' },
];

/** „Valencia (ESP)” → { venue: 'Valencia', country: 'ESP' } */
export function splitVenue(v: string | null): { venue: string | null; country: string | null } {
  if (!v) return { venue: null, country: null };
  const m = /^(.*?)\s*\(([A-Z]{3})\)\s*$/.exec(v.trim());
  if (!m) return { venue: v.trim(), country: null };
  const venue = m[1]!.trim();
  return { venue: /^(TBC|Various)$/i.test(venue) ? null : venue, country: m[2]! };
}

export const worldAthletics: Adapter = {
  source: 'worldathletics',
  label: 'Atlétika (World Athletics)',
  async run(ctx: FetchContext): Promise<SportEvent[]> {
    const fetchedAt = ctx.now.toISOString();
    const today = budapestDate(ctx.now);
    const from = addDays(today, -14);
    const to = addDays(today, 400);
    const out = new Map<string, SportEvent>();
    for (const cat of CATEGORIES) {
      const html = await ctx.fetchText(
        `https://www.worldathletics.org/competition/calendar-results?startDate=${from}&endDate=${to}&rankingCategoryId=${cat.id}`,
      );
      for (const e of parseWorldAthleticsPage(html)) {
        if (!e.startDate || e.undeterminedCompetitionPeriod) continue;
        // „Window” típusú tételek (pl. nemzeti bajnokságok időablaka) nem konkrét versenyek.
        if (/window/i.test(e.name)) continue;
        const { venue, country } = splitVenue(e.venue);
        const featured = cat.code === 'OW' || cat.code === 'DF' || /World Athletics Championships|European Athletics Championships/i.test(e.name);
        // 12-13: a Gyémánt Liga döntője (DF) kiemelt, de nem bajnokság: a Gyémánt Ligához tartozik, nem a „vb, Eb, olimpia” alá.
        const isChamp = cat.code === 'OW' || /World Athletics (Indoor )?Championships|European Athletics (Indoor )?Championships|Olympic Games/i.test(e.name);
        const isDl = cat.code === 'DF' || /Diamond League/i.test(e.competitionGroup ?? '');
        const isRoad = /Road Races|Marathon/i.test(`${e.competitionGroup ?? ''} ${e.name}`);
        out.set(
          String(e.id),
          dayEvent(
            {
              id: `worldathletics:${e.id}`,
              sport: 'athletics',
              series: isChamp ? 'athletics-champs' : isDl ? 'diamond-league' : isRoad ? 'athletics-road' : 'athletics-other',
              name: e.name,
              startDate: e.startDate,
              endDate: e.endDate && e.endDate >= e.startDate ? e.endDate : e.startDate,
              venue,
              country,
              featured,
              source: 'worldathletics',
              sourceUrl: 'https://worldathletics.org/competition/calendar-results',
              fetchedAt,
            },
            ctx.now,
          ),
        );
      }
    }
    return [...out.values()];
  },
};
