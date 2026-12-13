import type { SportEvent } from '../types';
import { type Adapter, type FetchContext, SourceFormatError, dayEvent } from './common';

/**
 * World Triathlon hivatalos API: GET api.triathlon.org/v1/events?start_date&end_date&per_page&page, fejléc „apikey”.
 * (developers.triathlon.org: Event Listings; mezők: event_id, event_title, event_date, event_finish_date, event_venue,
 * event_country_noc, event_categories, event_status.) A kulcs Laachi ingyenes regisztrációja, Cloudflare-ben TRIATHLON_API_KEY secret.
 * Kulcs nélkül (helyi futás, tesztek) üres lista, nem hiba.
 */
interface TriEvent {
  event_id: number;
  event_title: string;
  event_slug?: string | null;
  event_status?: string | null;
  event_date: string;
  event_finish_date?: string | null;
  event_venue?: string | null;
  event_country?: string | null;
  event_country_isoa2?: string | null;
  event_country_noc?: string | null;
  event_categories?: { cat_name?: string }[] | null;
}

type Kind = { name: string; series: string; featured: boolean };

/**
 * Élő API (2026-12-13): 2027-től a WTCS helyett T50 World Championship sorozat (döntő: Hamburg), mellette T100.
 * A besorolás az event_categories alapján megy; a gyűjtő „szülő” eseménynek nincs kategóriája (kimarad,
 * a gyerekei külön sorok). Korosztályos, junior, ifi, para, fejlesztési kupa kimarad; kontinentális kupa csak
 * magyar rendezésnél.
 */
export function triKind(title: string, cats: string[], noc?: string | null): Kind | null {
  const c = new Set(cats);
  if (!cats.length) return null;
  if (c.has('Age-Group Event') || /age[- ]group|junior|youth|para\b|development|aquabike|duathlon|aquathlon|cross/i.test(title)) return null;
  if (/olympic games/i.test(title)) return { name: 'Triatlon, olimpia', series: 'tri-champs', featured: true };
  if (/european games/i.test(title)) return { name: 'Triatlon, Európa Játékok', series: 'tri-champs', featured: false };
  if (c.has('T50 World Championship Finals')) return { name: 'Triatlon-világbajnokság, T50 döntő', series: 'tri-champs', featured: true };
  if (c.has('T50 World Championship')) return { name: 'Triatlon-vb sorozat (T50)', series: 'tri-wtcs', featured: false };
  if (c.has('T100 World Championship') || c.has('T100 Triathlon World Tour') || c.has('T100 Triathlon World Tour Final'))
    return { name: c.has('T100 Triathlon World Tour Final') ? 'T100 triatlon-vb, döntő' : 'T100 triatlon-vb', series: 'tri-t100', featured: false };
  if (c.has('World Championships')) return { name: /multisport/i.test(title) ? 'Triatlon multisport-vb' : 'Triatlon-világbajnokság', series: 'tri-champs', featured: true };
  if (c.has('Continental Championships') && /^\d{4} europe triathlon/i.test(title))
    return { name: /sprint/i.test(title) ? 'Triatlon sprint- és vegyesváltó-Eb' : 'Triatlon Európa-bajnokság', series: 'tri-champs', featured: true };
  if (c.has('World Cup')) return { name: /women/i.test(title) ? 'Női triatlon-világkupa' : 'Triatlon-világkupa', series: 'tri-wc', featured: false };
  if (c.has('Continental Cup') && noc === 'HUN' && /^\d{4} europe triathlon/i.test(title)) return { name: 'Triatlon Európa-kupa', series: 'tri-wc', featured: true };
  return null;
}

/** Város a címből: az évszám és a versenytípus szavai nélkül marad a helyszín (pl. „2027 T50 Yokohama World Championship”). */
export function triCity(title: string): string | null {
  const t = title
    .replace(/^\d{4}\s+/, '')
    .replace(/\b(T50|T100|World Triathlon|Europe Triathlon|World|Triathlon|Elite|Championships?|Finals?|Women's|Cup|Premium|Sprint and Mixed Relay|Multisport|European Games|Olympic Games|and|Series|Tour)\b/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return t || null;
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
      if (e.event_status === 'cancelled') continue;
      const k = triKind(e.event_title ?? '', (e.event_categories ?? []).map((x) => x.cat_name ?? ''), e.event_country_noc);
      const start = e.event_date?.slice(0, 10);
      if (!k || !start || !/^\d{4}-\d{2}-\d{2}$/.test(start)) continue;
      const fin = e.event_finish_date?.slice(0, 10);
      const end = fin && fin >= start ? fin : start;
      if (end < from) continue;
      const venue = triCity(e.event_title ?? '') ?? (e.event_venue?.trim() || null);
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
            sourceUrl: e.event_slug ? `https://www.triathlon.org/events/${e.event_slug}` : 'https://www.triathlon.org/events',
            fetchedAt,
          },
          ctx.now,
        ),
      );
    }
    return out;
  },
};
