import type { SportEvent } from '../types';
import { type Adapter, type FetchContext, SourceFormatError, dayEvent, fetchJson } from './common';

interface UciItem {
  name: string;
  venue?: string;
  country?: string;
  dates: string; // „11 Dec - 20 Dec 2026”, „31 Jan 2027”, „28 Dec 2026 - 03 Jan 2027”
  detailsLink?: { url?: string };
}
interface UciResponse {
  items?: { items?: { items?: UciItem[] }[] }[];
}

/** Lekérdezett szakág + osztály → sorozat. Csak a világkupa, World Tour és világbajnokság szintje. */
const QUERIES: { disc: string; cls: string; series: string; women?: boolean }[] = [
  { disc: 'ROA', cls: '2.UWT', series: 'uci-road' },
  { disc: 'ROA', cls: '1.UWT', series: 'uci-road' },
  { disc: 'ROA', cls: '2.WWT', series: 'uci-road', women: true },
  { disc: 'ROA', cls: '1.WWT', series: 'uci-road', women: true },
  { disc: 'ROA', cls: 'CM', series: 'uci-road' },
  { disc: 'CRO', cls: 'CDM', series: 'uci-cx' },
  { disc: 'CRO', cls: 'CM', series: 'uci-cx' },
  { disc: 'PIS', cls: 'CDM', series: 'uci-track' },
  { disc: 'PIS', cls: 'CM', series: 'uci-track' },
  { disc: 'MTB', cls: 'CDM', series: 'uci-mtb' },
  { disc: 'MTB', cls: 'CM', series: 'uci-mtb' },
  { disc: 'BMX', cls: 'CDM', series: 'uci-bmx' },
  { disc: 'BMX', cls: 'CM', series: 'uci-bmx' },
  { disc: 'GRA', cls: 'CM', series: 'uci-gravel' },
];

const MON: Record<string, string> = { Jan: '01', Feb: '02', Mar: '03', Apr: '04', May: '05', Jun: '06', Jul: '07', Aug: '08', Sep: '09', Oct: '10', Nov: '11', Dec: '12' };

/** „11 Dec - 20 Dec 2026” → [2026-12-11, 2026-12-20]; évváltásnál az első év külön szerepel. */
export function parseUciDates(s: string): [string, string] | null {
  const m = s.trim().match(/^(\d{1,2}) ([A-Z][a-z]{2})(?: (\d{4}))?(?:\s*-\s*(\d{1,2}) ([A-Z][a-z]{2}) (\d{4}))?(?: (\d{4}))?$/);
  if (!m) return null;
  const [, d1, m1, y1a, d2, m2, y2, y1b] = m;
  const endY = y2 ?? y1a ?? y1b;
  if (!endY || !MON[m1!]) return null;
  const startY = y1a ?? (d2 && MON[m1!]! > MON[m2!]! ? String(Number(endY) - 1) : endY);
  const start = `${startY}-${MON[m1!]}-${d1!.padStart(2, '0')}`;
  const end = d2 ? `${endY}-${MON[m2!]}-${d2.padStart(2, '0')}` : start;
  return [start, end];
}

const FEATURED = /Tour de France|Giro d'Italia|Vuelta a España|Milano[- ]Sanremo|Ronde van Vlaanderen|Tour des Flandres|Paris[- ]Roubaix|Liège|Il Lombardia|World Championships/i;

/** Rövidebb, tisztább név: évszám, „UCI” előtag és dupla szóköz nélkül; a női verseny jelölve. */
export function uciName(name: string, women: boolean): string {
  let n = name.replace(/\s+/g, ' ').trim().replace(/^\d{4}(-\d{4})? /, '').replace(/ \d{4}$/, '');
  n = n.replace(/^UCI Cycling World Championships - /, 'Kerékpáros vb – ').replace(/^UCI /, '');
  if (women && !/women|donne|femmes|feminas|féminin|ladies|female|dames/i.test(n)) n += ' (női)';
  return n.trim();
}

/** UCI versenynaptár: országúti World Tour, ciklokrossz, pálya, MTB, BMX, gravel világkupa és vb. */
export const uci: Adapter = {
  source: 'uci',
  label: 'Kerékpár (UCI)',
  async run(ctx: FetchContext): Promise<SportEvent[]> {
    const fetchedAt = ctx.now.toISOString();
    const from = new Date(ctx.now.getTime() - 14 * 86400_000).toISOString().slice(0, 10);
    const seen = new Map<string, SportEvent>();
    let ok = 0;
    let lastErr: unknown = null;
    for (const q of QUERIES) {
      let data: UciResponse;
      try {
        data = await fetchJson<UciResponse>(ctx, `https://www.uci.org/api/calendar/upcoming?discipline=${q.disc}&raceClass=${encodeURIComponent(q.cls)}`);
        if (!Array.isArray(data.items)) throw new SourceFormatError('uci', 'nincs items');
        ok++;
      } catch (e) {
        lastErr = e;
        continue;
      }
      for (const month of data.items ?? []) {
        for (const d of month.items ?? []) {
          for (const it of d.items ?? []) {
            const key = it.detailsLink?.url ?? `${q.disc}:${it.name}:${it.dates}`;
            if (seen.has(key) || /junior|U23|snow bike|eliminator|marathon/i.test(it.name)) continue;
            const dates = parseUciDates(it.dates);
            if (!dates || dates[1] < from) continue;
            const id = key.match(/(\d+)$/)?.[1] ?? key;
            const venue = it.venue && !/^TBC$/i.test(it.venue) ? it.venue.trim() : null;
            const country = it.country && /^[A-Z]{3}$/.test(it.country) ? it.country : null;
            seen.set(
              key,
              dayEvent(
                {
                  id: `uci:${q.disc}:${id}`,
                  sport: 'cycling',
                  series: q.series,
                  name: uciName(it.name, !!q.women),
                  startDate: dates[0],
                  endDate: dates[1],
                  venue,
                  country,
                  featured: FEATURED.test(it.name) && !q.women ? true : /World Championships/i.test(it.name),
                  source: 'uci',
                  sourceUrl: it.detailsLink?.url ? `https://www.uci.org${it.detailsLink.url}` : null,
                  fetchedAt,
                },
                ctx.now,
              ),
            );
          }
        }
      }
    }
    if (ok === 0) throw lastErr ?? new SourceFormatError('uci', 'egy lekérés sem sikerült');
    return [...seen.values()];
  },
};
