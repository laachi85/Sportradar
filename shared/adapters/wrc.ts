import type { SportEvent } from '../types';
import { type Adapter, type FetchContext, dayEvent } from './common';

/**
 * Rali-világbajnokság (WRC) 2027-es naptára: www.wrc.com/en/calendar.
 * Laachi 2026-12-13-án elmentette az oldalt (.mht), ebből vettük át kézzel a 15 futamot. Az oldal csak a futam nevét és dátumát adja, várost nem: ezért csak ország van.
 * Változáskor ezt a táblát kell frissíteni; 2028-hoz új mentés kell. Magyar futam 2027-ben nincs.
 */
export const WRC_URL = 'https://www.wrc.com/en/calendar';

interface Row {
  id: string;
  name: string;
  start: string;
  end: string;
  country: string;
}

export const WRC_2027: Row[] = [
  { id: 'monte-carlo', name: 'Rallye Monte-Carlo', start: '2027-01-21', end: '2027-01-24', country: 'MON' },
  { id: 'sweden', name: 'Rally Sweden', start: '2027-02-18', end: '2027-02-21', country: 'SWE' },
  { id: 'kenya', name: 'Safari Rally Kenya', start: '2027-03-18', end: '2027-03-21', country: 'KEN' },
  { id: 'croatia', name: 'Croatia Rally', start: '2027-04-08', end: '2027-04-11', country: 'CRO' },
  { id: 'canarias', name: 'Rally Islas Canarias', start: '2027-05-06', end: '2027-05-09', country: 'ESP' },
  { id: 'japan', name: 'Rally Japan', start: '2027-06-03', end: '2027-06-06', country: 'JPN' },
  { id: 'acropolis', name: 'Acropolis Rally', start: '2027-06-24', end: '2027-06-27', country: 'GRE' },
  { id: 'italia', name: "Rally d'Italia", start: '2027-07-08', end: '2027-07-11', country: 'ITA' },
  { id: 'estonia', name: 'Rally Estonia', start: '2027-07-22', end: '2027-07-25', country: 'EST' },
  { id: 'finland', name: 'Rally Finland', start: '2027-07-29', end: '2027-08-01', country: 'FIN' },
  { id: 'us', name: 'Rally US', start: '2027-08-26', end: '2027-08-29', country: 'USA' },
  { id: 'scotland', name: 'Rally Scotland', start: '2027-09-30', end: '2027-10-03', country: 'GBR' },
  { id: 'paraguay', name: 'Rally del Paraguay', start: '2027-10-21', end: '2027-10-24', country: 'PAR' },
  { id: 'chile', name: 'Rally Chile Biobío', start: '2027-11-04', end: '2027-11-07', country: 'CHI' },
  { id: 'saudi', name: 'Rally Saudi Arabia', start: '2027-11-24', end: '2027-11-27', country: 'KSA' },
];

const TABLES: Record<number, Row[]> = { 2027: WRC_2027 };

export const wrc: Adapter = {
  source: 'wrc',
  label: 'Rali-vb (WRC naptár, kézzel átvéve)',
  async run(ctx: FetchContext): Promise<SportEvent[]> {
    const fetchedAt = ctx.now.toISOString();
    const y = ctx.now.getUTCFullYear();
    const from = new Date(ctx.now.getTime() - 14 * 86400_000).toISOString().slice(0, 10);
    const out: SportEvent[] = [];
    for (const year of [y, y + 1]) {
      for (const r of TABLES[year] ?? []) {
        if (r.end < from) continue;
        out.push(
          dayEvent(
            {
              id: `wrc:${year}-${r.id}`,
              sport: 'motorsport',
              series: 'wrc',
              name: r.name,
              startDate: r.start,
              endDate: r.end,
              venue: null,
              country: r.country,
              featured: true,
              source: 'wrc',
              sourceUrl: WRC_URL,
              fetchedAt,
            },
            ctx.now,
          ),
        );
      }
    }
    return out;
  },
};
