import type { SportEvent } from '../types';
import { type Adapter, type FetchContext, SourceFormatError, dayEvent } from './common';

/**
 * Curling (World Curling): a worldcurling.org/events kártyái (név, napok, helyszín). Élő próba 2026-12-12.
 * Csak a felnőtt vb-k (férfi, női, vegyes páros), az Eb és az olimpia.
 */
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const mon = (m: string) => {
  const i = MONTHS.indexOf(m);
  return i < 0 ? null : String(i + 1).padStart(2, '0');
};
const unesc = (s: string) => s.replace(/&#8217;|&#039;|&#39;/g, '’').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();

/** „13-21 March 2027”, „26 March - 4 April 2027”, „20–27 February” (év a névből). */
export function parseCurlingDates(raw: string, fallbackYear: string | null): [string, string] | null {
  const s = raw.replace(/[–—]/g, '-').replace(/\s*-\s*/g, '-').trim();
  let m = s.match(/^(\d{1,2})-(\d{1,2}) ([A-Z][a-z]+)(?: (\d{4}))?$/);
  if (m && mon(m[3]!)) {
    const y = m[4] ?? fallbackYear;
    if (!y) return null;
    return [`${y}-${mon(m[3]!)}-${m[1]!.padStart(2, '0')}`, `${y}-${mon(m[3]!)}-${m[2]!.padStart(2, '0')}`];
  }
  m = s.match(/^(\d{1,2}) ([A-Z][a-z]+)(?: (\d{4}))?-(\d{1,2}) ([A-Z][a-z]+)(?: (\d{4}))?$/);
  if (m && mon(m[2]!) && mon(m[5]!)) {
    const y2 = m[6] ?? fallbackYear;
    if (!y2) return null;
    const y1 = m[3] ?? (mon(m[2]!)! > mon(m[5]!)! ? String(Number(y2) - 1) : y2);
    return [`${y1}-${mon(m[2]!)}-${m[1]!.padStart(2, '0')}`, `${y2}-${mon(m[5]!)}-${m[4]!.padStart(2, '0')}`];
  }
  return null;
}

export interface CurlingCard {
  url: string;
  title: string;
  place: string | null;
  start: string;
  end: string;
}

export function parseCurlingEvents(html: string): CurlingCard[] {
  const out: CurlingCard[] = [];
  for (const a of html.split('<article ').slice(1)) {
    const title = a.match(/class="post-title">([^<]+)</)?.[1];
    const date = a.match(/post-date[^"]*">([^<]+)</)?.[1];
    const url = a.match(/href="(https:\/\/worldcurling\.org\/events\/[^"]+)"/)?.[1];
    if (!title || !date || !url) continue;
    const t = unesc(title);
    const d = parseCurlingDates(unesc(date), t.match(/(\d{4})$/)?.[1] ?? null);
    if (!d) continue;
    const place = a.match(/post-cat[^"]*">([^<]+)</)?.[1];
    out.push({ url, title: t, place: place ? unesc(place) : null, start: d[0], end: d[1] < d[0] ? d[0] : d[1] });
  }
  return out;
}

export function curlingKind(title: string): string | null {
  if (/junior|wheelchair|senior|pre-?qualifier|qualif|congress|youth|para|-B /i.test(title)) return null;
  if (/Olympic Winter Games/i.test(title)) return 'Téli olimpia, curling';
  if (/World Men’s Curling Championship/i.test(title)) return 'Curling-világbajnokság, férfi';
  if (/World Women’s Curling Championship/i.test(title)) return 'Curling-világbajnokság, női';
  if (/World Mixed Doubles Curling Championship/i.test(title)) return 'Curling vegyes páros világbajnokság';
  if (/European Curling Championships/i.test(title)) return 'Curling Európa-bajnokság';
  return null;
}

export const worldCurling: Adapter = {
  source: 'worldcurling',
  label: 'Curling (World Curling)',
  async run(ctx: FetchContext): Promise<SportEvent[]> {
    const fetchedAt = ctx.now.toISOString();
    const cards = parseCurlingEvents(await ctx.fetchText('https://worldcurling.org/events/'));
    if (!cards.length) throw new SourceFormatError('worldcurling', 'nincs eseménykártya');
    const from = new Date(ctx.now.getTime() - 14 * 86400_000).toISOString().slice(0, 10);
    const out: SportEvent[] = [];
    for (const c of cards) {
      const k = curlingKind(c.title);
      if (!k || c.end < from) continue;
      const city = c.place?.split(',')[0]?.trim() ?? null;
      const country = c.place?.split(',').pop()?.trim() ?? null;
      out.push(
        dayEvent(
          {
            id: `worldcurling:${c.url.replace(/\/$/, '').split('/').pop()}:${c.start.slice(0, 4)}`,
            sport: 'winter',
            series: 'curling',
            name: `${k}${city ? ` · ${city}` : ''}`,
            startDate: c.start,
            endDate: c.end,
            venue: c.place,
            country,
            featured: /világbajnokság|olimpia/.test(k),
            source: 'worldcurling',
            sourceUrl: c.url,
            fetchedAt,
          },
          ctx.now,
        ),
      );
    }
    return out;
  },
};
