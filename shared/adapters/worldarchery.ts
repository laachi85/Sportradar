import type { SportEvent } from '../types';
import { type Adapter, type FetchContext, SourceFormatError, dayEvent } from './common';

/**
 * World Archery nyilvános API: api.worldarchery.org/v3/COMPETITIONS/?StartDate&EndDate&RBP (a worldarchery.sport
 * naptároldala is ebből tölt). Szintszűrő nincs, ezért egy nagy lapot kérünk (~530 tétel, ~350 KB) és mi szűrünk.
 * ComLevel 1 olimpia, 2 vb (al-szint 4 = felnőtt), 3 vk (12 forduló, 13 döntő; 52 fedett sorozat kimarad), 6 kontinensbajnokság.
 */
interface WaItem {
  ID: number;
  Name: string;
  Place: string;
  Country: string;
  DFrom: string;
  DTo: string;
  ComLevel: number;
  ComSubLevel: number;
  ComDis: number;
  IsCancelled: boolean;
}

export function archeryKind(i: Pick<WaItem, 'Name' | 'ComLevel' | 'ComSubLevel'>): { name: string; series: string; featured: boolean } | null {
  if (/youth|junior|para|master|cadet|u21|u18/i.test(i.Name)) return null;
  if (i.ComLevel === 1) return { name: 'Íjászat, olimpia', series: 'archery-champs', featured: true };
  if (i.ComLevel === 2 && i.ComSubLevel === 4) return { name: /indoor/i.test(i.Name) ? 'Fedett pályás íjász-világbajnokság' : 'Íjász-világbajnokság', series: 'archery-champs', featured: true };
  if (i.ComLevel === 3 && i.ComSubLevel === 13) return { name: 'Íjász-világkupa, döntő', series: 'archery-wc', featured: true };
  if (i.ComLevel === 3 && i.ComSubLevel === 12) {
    const n = i.Name.match(/stage (\d+)/i)?.[1];
    return { name: n ? `Íjász-világkupa, ${n}. forduló` : 'Íjász-világkupa', series: 'archery-wc', featured: false };
  }
  if (i.ComLevel === 6 && /europe/i.test(i.Name)) return { name: /indoor/i.test(i.Name) ? 'Fedett pályás íjász-Európa-bajnokság' : 'Íjász-Európa-bajnokság', series: 'archery-champs', featured: !/indoor/i.test(i.Name) };
  return null;
}

const cityCase = (s: string) => (s === s.toUpperCase() ? s.toLowerCase().replace(/(^|[\s-])\p{L}/gu, (m) => m.toUpperCase()) : s).trim();

export const worldArchery: Adapter = {
  source: 'worldarchery',
  label: 'Íjászat (World Archery)',
  async run(ctx: FetchContext): Promise<SportEvent[]> {
    const fetchedAt = ctx.now.toISOString();
    const from = new Date(ctx.now.getTime() - 14 * 86400_000).toISOString().slice(0, 10);
    const to = new Date(ctx.now.getTime() + 400 * 86400_000).toISOString().slice(0, 10);
    const data = JSON.parse(await ctx.fetchText(`https://api.worldarchery.org/v3/COMPETITIONS/?StartDate=${from}&EndDate=${to}&RBP=1000`)) as { items?: WaItem[] };
    if (!Array.isArray(data.items)) throw new SourceFormatError('worldarchery', 'nincs items tömb');
    const out: SportEvent[] = [];
    for (const i of data.items) {
      const k = archeryKind(i);
      if (!k || i.IsCancelled || !/^\d{4}-\d{2}-\d{2}$/.test(i.DFrom) || i.DTo < from) continue;
      const tbd = !i.Place || /^tbd$/i.test(i.Place);
      const venue = tbd ? null : cityCase(i.Place);
      out.push(
        dayEvent(
          {
            id: `worldarchery:${i.ID}`,
            sport: 'archery',
            series: k.series,
            name: venue ? `${k.name} · ${venue}` : k.name,
            startDate: i.DFrom,
            endDate: i.DTo >= i.DFrom ? i.DTo : i.DFrom,
            venue,
            country: /^[A-Z]{3}$/.test(i.Country) ? i.Country : null,
            featured: k.featured || i.Country === 'HUN',
            source: 'worldarchery',
            sourceUrl: `https://www.worldarchery.sport/competition/${i.ID}`,
            fetchedAt,
          },
          ctx.now,
        ),
      );
    }
    return out;
  },
};
