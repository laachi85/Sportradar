import type { SportEvent } from '../types';
import { type Adapter, type FetchContext, SourceFormatError, dayEvent } from './common';

/**
 * World Climbing (IFSC) versenynaptár: a worldclimbing.com/calendar szerveroldali HTML-jének kártyái.
 * 2026-12-12: az oldal csak a 2026-os idényt mutatja; a 2027-es naptár megjelenésekor ugyanitt jön.
 */
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const mon = (m: string) => {
  const i = MONTHS.indexOf(m);
  return i < 0 ? null : String(i + 1).padStart(2, '0');
};
const d2 = (d: string) => d.padStart(2, '0');
const unesc = (s: string) => s.replace(/&amp;/g, '&').replace(/&#x27;|&#39;/g, "'").replace(/&quot;/g, '"').trim();

/** „17-21 June 2026”, „28 February - 01 March 2026”, „04 August 2026” → [kezdő, záró] nap. */
export function parseClimbingDates(s: string): [string, string] | null {
  const t = s.replace(/\s+/g, ' ').trim();
  let m = t.match(/^(\d{1,2})-(\d{1,2}) ([A-Z][a-z]+) (\d{4})$/);
  if (m && mon(m[3]!)) return [`${m[4]}-${mon(m[3]!)}-${d2(m[1]!)}`, `${m[4]}-${mon(m[3]!)}-${d2(m[2]!)}`];
  m = t.match(/^(\d{1,2}) ([A-Z][a-z]+)(?: (\d{4}))? ?- ?(\d{1,2}) ([A-Z][a-z]+) (\d{4})$/);
  if (m && mon(m[2]!) && mon(m[5]!)) return [`${m[3] ?? m[6]}-${mon(m[2]!)}-${d2(m[1]!)}`, `${m[6]}-${mon(m[5]!)}-${d2(m[4]!)}`];
  m = t.match(/^(\d{1,2}) ([A-Z][a-z]+) (\d{4})$/);
  if (m && mon(m[2]!)) return [`${m[3]}-${mon(m[2]!)}-${d2(m[1]!)}`, `${m[3]}-${mon(m[2]!)}-${d2(m[1]!)}`];
  return null;
}

export interface ClimbingCard {
  slug: string;
  name: string;
  start: string;
  end: string;
  disciplines: string[];
  city: string | null;
  country: string | null;
}

export function parseClimbingCalendar(html: string): ClimbingCard[] {
  const out: ClimbingCard[] = [];
  for (const c of html.split('class="card__event-horizontal"').slice(1)) {
    const head = c.split('<hr')[0] ?? '';
    const dates = parseClimbingDates(head.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/^[^0-9]+/, ''));
    const link = c.match(/aria-label="([^"]+)" href="https:\/\/www\.ifsc-climbing\.org\/events\/([a-z0-9-]+)\/?"/);
    if (!dates || !link) continue;
    const after = c.split('<hr')[1] ?? '';
    const disc = [...(after.split('</div></div>')[0] ?? '').matchAll(/text-discipline-[a-z]+[^>]*>([^<]+)</g)].map((m) => m[1]!.trim());
    const place = c.match(/<\/svg>([^<]+)<\/span>/)?.[1];
    const [city, country] = place ? (unesc(place).split(/,\s*(?=[^,]+$)/) as [string, string?]) : [null, null];
    out.push({ slug: link[2]!, name: unesc(link[1]!), start: dates[0], end: dates[1] < dates[0] ? dates[0] : dates[1], disciplines: disc, city: city || null, country: country ?? null });
  }
  return out;
}

const DISC_HU: Record<string, string> = { Boulder: 'boulder', Lead: 'nehézségi', Speed: 'gyorsasági', 'Boulder & Lead': 'boulder és nehézségi' };

/** Csak a felnőtt csúcsversenyek: Világkupa (World Climbing Series), vb, Eb, olimpia. */
export function climbingKind(name: string): { kind: string; featured: boolean; series: string } | null {
  if (/youth|para|junior|asia|oceania|pan america|africa|challenger|beach|games(?! .*olympic)/i.test(name) && !/olympic/i.test(name)) return null;
  if (/olympic/i.test(name)) return { kind: 'Sportmászás, olimpia', featured: true, series: 'climbing-champs' };
  if (/world climbing (world )?championships?\b/i.test(name) && !/europe/i.test(name)) return { kind: 'Sportmászó-világbajnokság', featured: true, series: 'climbing-champs' };
  if (/europe championship/i.test(name)) return { kind: 'Sportmászó Európa-bajnokság', featured: true, series: 'climbing-champs' };
  if (/europe series/i.test(name)) return null;
  if (/world climbing series|world cup/i.test(name)) return { kind: 'Sportmászó világkupa', featured: false, series: 'climbing-wc' };
  return null;
}

export const worldClimbing: Adapter = {
  source: 'worldclimbing',
  label: 'Sportmászás (World Climbing)',
  async run(ctx: FetchContext): Promise<SportEvent[]> {
    const fetchedAt = ctx.now.toISOString();
    const cards = parseClimbingCalendar(await ctx.fetchText('https://www.worldclimbing.com/calendar'));
    if (!cards.length) throw new SourceFormatError('worldclimbing', 'nincs versenykártya');
    const from = new Date(ctx.now.getTime() - 14 * 86400_000).toISOString().slice(0, 10);
    const out: SportEvent[] = [];
    for (const c of cards) {
      const k = climbingKind(c.name);
      if (!k || c.end < from) continue;
      const disc = c.disciplines.map((d) => DISC_HU[d] ?? d.toLowerCase()).join(', ');
      out.push(
        dayEvent(
          {
            id: `worldclimbing:${c.slug}`,
            sport: 'climbing',
            series: k.series,
            name: `${k.kind}${disc ? ` (${disc})` : ''}${c.city ? ` · ${c.city}` : ''}`,
            startDate: c.start,
            endDate: c.end,
            venue: c.city,
            country: c.country,
            featured: k.featured || c.country === 'Hungary',
            source: 'worldclimbing',
            sourceUrl: `https://www.ifsc-climbing.org/events/${c.slug}/`,
            fetchedAt,
          },
          ctx.now,
        ),
      );
    }
    return out;
  },
};
