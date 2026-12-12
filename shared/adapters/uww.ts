import type { SportEvent } from '../types';
import { type Adapter, type FetchContext, SourceFormatError, dayEvent } from './common';

/**
 * Birkózás (United World Wrestling): az uww.org/events oldal beágyazott schema.org SportsEvent listája
 * (név, kezdő és záró nap, város, ország). Élő próba 2026-12-12: 19 verseny 2027 végéig.
 */
export interface UwwEvent {
  url: string;
  name: string;
  start: string;
  end: string;
  city: string | null;
  country: string | null;
}

export function parseUwwEvents(html: string): UwwEvent[] {
  const seen = new Map<string, UwwEvent>();
  for (const c of html.replace(/\\"/g, '"').split('{"@type":"SportsEvent"').slice(1)) {
    const url = c.match(/^,"@id":"[^"]+","url":"(https:\/\/uww\.org\/events\/[^"]+)","name":"([^"]+)"/);
    const start = c.match(/"startDate":"(\d{4}-\d{2}-\d{2})"/)?.[1];
    const end = c.match(/"endDate":"(\d{4}-\d{2}-\d{2})"/)?.[1];
    if (!url || !start || seen.has(url[1]!)) continue;
    const city = c.match(/"addressLocality":"([^"]*)"/)?.[1] || null;
    const country = c.match(/"addressCountry":"([^"]*)"/)?.[1] || null;
    seen.set(url[1]!, { url: url[1]!, name: url[2]!.replace(/\\+u0026/g, '&'), start, end: end ?? start, city, country });
  }
  return [...seen.values()];
}

/** Csak a felnőtt csúcsversenyek: Ranking Series, vb, Eb, olimpia. */
export function uwwKind(name: string): { name: string; featured: boolean } | null {
  if (/U\d{2}|junior|cadet|veteran|youth|beach|grappling|pankration|alysh|belt/i.test(name)) return null;
  if (/Olympic Games/i.test(name)) return { name: 'Birkózás, olimpia', featured: true };
  if (/Senior World Championships/i.test(name)) return { name: 'Birkózó-világbajnokság', featured: true };
  if (/Senior European Championships/i.test(name)) return { name: 'Birkózó Európa-bajnokság', featured: true };
  const rs = name.match(/^(\d)(?:st|nd|rd|th) Ranking Series/i);
  if (rs) return { name: `Birkózó Ranking Series, ${rs[1]}. forduló`, featured: false };
  return null;
}

export const uww: Adapter = {
  source: 'uww',
  label: 'Birkózás (UWW)',
  async run(ctx: FetchContext): Promise<SportEvent[]> {
    const fetchedAt = ctx.now.toISOString();
    const list = parseUwwEvents(await ctx.fetchText('https://uww.org/events'));
    if (!list.length) throw new SourceFormatError('uww', 'nincs SportsEvent lista');
    const from = new Date(ctx.now.getTime() - 14 * 86400_000).toISOString().slice(0, 10);
    const out: SportEvent[] = [];
    for (const e of list) {
      const k = uwwKind(e.name);
      if (!k || e.end < from) continue;
      out.push(
        dayEvent(
          {
            id: `uww:${e.url.split('/').pop()}`,
            sport: 'combat',
            series: 'uww',
            name: `${k.name}${e.city ? ` · ${e.city}` : ''}`,
            startDate: e.start,
            endDate: e.end < e.start ? e.start : e.end,
            venue: e.city,
            country: e.country,
            featured: k.featured || e.country === 'Hungary',
            source: 'uww',
            sourceUrl: e.url,
            fetchedAt,
          },
          ctx.now,
        ),
      );
    }
    return out;
  },
};
