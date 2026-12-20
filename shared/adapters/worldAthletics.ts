import type { SportEvent } from '../types';
import { type Adapter, type FetchContext, SourceFormatError, dayEvent } from './common';
import { addDays, budapestDate } from '../time';

interface WaCalendarEvent {
  Id: string | number;
  Name: string;
  ISOStartDate: string | null;
  ISOEndDate: string | null;
  Venue?: { DisplayName?: string | null } | null;
  CompetitionGroups?: { Name?: string }[] | null;
}

/**
 * 12-19 óta a World Athletics új naptároldala nem ágyazza be a találatokat (__NEXT_DATA__ megszűnt);
 * a lap a saját JSON-végpontjáról tölti őket (/en/api/competitions), ugyanazokkal a versenyazonosítókkal.
 */
export function parseWorldAthleticsJson(text: string): { count: number; events: WaCalendarEvent[] } {
  let data: { count?: number; documents?: WaCalendarEvent[] };
  try {
    data = JSON.parse(text) as typeof data;
  } catch {
    throw new SourceFormatError('worldathletics', 'nem JSON a válasz');
  }
  if (!Array.isArray(data.documents)) throw new SourceFormatError('worldathletics', 'nincs documents');
  return { count: data.count ?? data.documents.length, events: data.documents };
}

const PAGE = 100;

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
      // Kategóriánként egy lap (100) elég: 2026-12 mérés szerint a legnagyobb (GW) 30 versenyt ad 400 napra. Ha több lenne, lapoz (legfeljebb 3).
      const found: WaCalendarEvent[] = [];
      for (let skip = 0; skip < 3 * PAGE; skip += PAGE) {
        const { count, events } = parseWorldAthleticsJson(
          await ctx.fetchText(
            `https://www.worldathletics.org/en/api/competitions?toggle=all&today=${today}&top=${PAGE}&skip=${skip}&from=${from}&to=${to}&rankingCategoryId=${cat.id}`,
          ),
        );
        found.push(...events);
        if (skip + PAGE >= count || !events.length) break;
      }
      for (const raw of found) {
        if (!raw.ISOStartDate) continue;
        const groups = (raw.CompetitionGroups ?? []).map((g) => g.Name ?? '').join(' ');
        const e = { id: raw.Id, name: raw.Name, startDate: raw.ISOStartDate, endDate: raw.ISOEndDate, venue: raw.Venue?.DisplayName ?? null, competitionGroup: groups };
        // „Window” típusú tételek (pl. nemzeti bajnokságok időablaka) nem konkrét versenyek.
        if (/window/i.test(e.name)) continue;
        const { venue, country } = splitVenue(e.venue);
        const featured = cat.code === 'OW' || cat.code === 'DF' || /World Athletics Championships|European Athletics Championships/i.test(e.name);
        // 12-13: a Gyémánt Liga döntője (DF) kiemelt, de nem bajnokság: a Gyémánt Ligához tartozik, nem a „vb, Eb, olimpia” alá.
        const isChamp = cat.code === 'OW' || /World Athletics (Indoor )?Championships|European Athletics (Indoor )?Championships|Olympic Games/i.test(e.name);
        const isDl = cat.code === 'DF' || /Diamond League/i.test(e.competitionGroup);
        const isRoad = /Road Races|Marathon/i.test(`${e.competitionGroup} ${e.name}`);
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
              sourceUrl: 'https://worldathletics.org/en/competitions/calendar-results',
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
