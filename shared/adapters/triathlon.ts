import type { SportEvent } from '../types';
import { type Adapter, type FetchContext, SourceFormatError, dayEvent } from './common';

/**
 * World Triathlon hivatalos API: GET api.triathlon.org/v1/events?start_date&end_date&per_page&page, fejléc „apikey”.
 * (developers.triathlon.org: Event Listings; mezők: event_id, event_title, event_date, event_finish_date, event_venue,
 * event_country_isoa2.) A kulcs Laachi ingyenes regisztrációja, Cloudflare-ben TRIATHLON_API_KEY secret.
 * Kulcs nélkül (helyi futás, tesztek) üres lista, nem hiba.
 */
interface TriEvent {
  event_id: number;
  event_title: string;
  event_date: string;
  event_finish_date?: string | null;
  event_venue?: string | null;
  event_country?: string | null;
  event_country_isoa2?: string | null;
  event_country_noc?: string | null;
}

/** Felnőtt elit: WTCS, vb, világkupa, Eb, olimpia. Korosztályos, junior, para, kontinenskupa kimarad. */
export function triKind(title: string): { name: string; series: string; featured: boolean } | null {
  if (/age[- ]group|junior|youth|u23|para|masters|development|conference|congress|camp|cup.*(africa|asia|americas|oceania)|(africa|asia|americas|oceania).*cup/i.test(title)) return null;
  if (/olympic games/i.test(title)) return { name: 'Triatlon, olimpia', series: 'tri-champs', featured: true };
  if (/championship finals|grand final/i.test(title)) return { name: 'Triatlon-világbajnokság, döntő', series: 'tri-champs', featured: true };
  if (/world triathlon championship series|\bwtcs\b/i.test(title)) return { name: 'Triatlon világbajnoki sorozat (WTCS)', series: 'tri-wtcs', featured: false };
  if (/world (triathlon )?(sprint|mixed relay|long distance|multisport)?\s*championships?/i.test(title)) return { name: 'Triatlon-világbajnokság', series: 'tri-champs', featured: true };
  if (/europe(an)? (triathlon )?championships?/i.test(title)) return { name: 'Triatlon Európa-bajnokság', series: 'tri-champs', featured: true };
  if (/world (triathlon )?cup/i.test(title)) return { name: 'Triatlon-világkupa', series: 'tri-wc', featured: false };
  return null;
}

export const triathlon: Adapter = {
  source: 'triathlon',
  label: 'Triatlon (World Triathlon API)',
  async run(ctx: FetchContext): Promise<SportEvent[]> {
    const key = ctx.secrets?.triathlonApiKey;
    if (!key) return [];
    const fetchedAt = ctx.now.toISOString();
    const from = new Date(ctx.now.getTime() - 14 * 86400_000).toISOString().slice(0, 10);
    const to = new Date(ctx.now.getTime() + 400 * 86400_000).toISOString().slice(0, 10);
    const all: TriEvent[] = [];
    for (let page = 1; page <= 5; page++) {
      const body = JSON.parse(await ctx.fetchText(`https://api.triathlon.org/v1/events?start_date=${from}&end_date=${to}&per_page=100&page=${page}`, { headers: { apikey: key } })) as { data?: TriEvent[] };
      if (!Array.isArray(body.data)) throw new SourceFormatError('triathlon', 'nincs data tömb');
      all.push(...body.data);
      if (body.data.length < 100) break;
    }
    const out: SportEvent[] = [];
    for (const e of all) {
      const k = triKind(e.event_title ?? '');
      const start = e.event_date?.slice(0, 10);
      if (!k || !start || !/^\d{4}-\d{2}-\d{2}$/.test(start)) continue;
      const fin = e.event_finish_date?.slice(0, 10);
      const end = fin && fin >= start ? fin : start;
      if (end < from) continue;
      const venue = e.event_venue?.trim() || null;
      out.push(
        dayEvent(
          {
            id: `triathlon:${e.event_id}`,
            sport: 'triathlon',
            series: k.series,
            name: venue ? `${k.name} · ${venue}` : k.name,
            startDate: start,
            endDate: end,
            venue,
            country: e.event_country_noc || e.event_country_isoa2?.toLowerCase() || e.event_country || null,
            featured: k.featured || e.event_country_noc === 'HUN',
            source: 'triathlon',
            sourceUrl: `https://triathlon.org/events/event/${e.event_id}`,
            fetchedAt,
          },
          ctx.now,
        ),
      );
    }
    return out;
  },
};
