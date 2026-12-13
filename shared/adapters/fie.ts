import type { SportEvent } from '../types';
import { type Adapter, type FetchContext, SourceFormatError, dayEvent } from './common';

const MON: Record<string, string> = { Jan: '01', Feb: '02', Mar: '03', Apr: '04', May: '05', Jun: '06', Jul: '07', Aug: '08', Sep: '09', Oct: '10', Nov: '11', Dec: '12' };
const iso = (s: string) => {
  const m = s.match(/^([A-Z][a-z]{2}) (\d{1,2}), (\d{4})$/);
  return m && MON[m[1]!] ? `${m[3]}-${MON[m[1]!]}-${m[2]!.padStart(2, '0')}` : null;
};
const unesc = (s: string) => s.replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"').trim();

export interface FieCard {
  path: string;
  start: string;
  end: string;
  city: string | null;
  country: string | null;
  name: string;
  tags: string[];
}

/** A fie.org/events szerveroldali HTML-jének versenykártyái (kb. egy hónap előre és vissza). */
export function parseFieEvents(html: string): FieCard[] {
  const parts = html.split(/<a href="(\/tournaments\/\d{4}\/\d+)"/);
  const out: FieCard[] = [];
  for (let i = 1; i < parts.length; i += 2) {
    const body = parts[i + 1]!.split('</a>')[0]!;
    const t = [...body.matchAll(/>([^<]+)</g)].map((m) => unesc(m[1]!)).filter((x) => x && x !== 'Watch on');
    const start = iso(t[0] ?? '');
    const end = iso(t[1] ?? '');
    if (!start || !t[3]) continue;
    const place = t[2]?.match(/^(.*), ([A-Z]{3})$/);
    out.push({ path: parts[i]!, start, end: end ?? start, city: place?.[1] ?? null, country: place?.[2] ?? null, name: t[3], tags: t.slice(4) });
  }
  return out;
}

const WEAPON: Record<string, string> = { Foil: 'Tőr', Epee: 'Párbajtőr', Sabre: 'Kard' };
const TYPE: Record<string, string> = { 'World Cup': 'világkupa', 'Grand Prix': 'Grand Prix', 'World Championships': 'világbajnokság', 'Zonal Championships': 'kontinensbajnokság', 'Olympic Games': 'olimpia' };

export function fieNameHu(c: FieCard): string {
  const weapons = c.tags.filter((x) => WEAPON[x]).map((x) => WEAPON[x]!);
  const type = c.tags.find((x) => TYPE[x]);
  const men = c.tags.includes('Men');
  const women = c.tags.includes('Women');
  const g = men && women ? '' : men ? ', férfi' : women ? ', női' : '';
  const w = weapons.length ? weapons.join(', ') : 'Vívás';
  const kind = type ? TYPE[type] : c.name.replace(/\s*\d{4}$/, '');
  return `${w} ${kind}${g}${c.city ? ` · ${c.city}` : ''}`.replace(/^(\S)/, (x) => x.toUpperCase());
}

/** Nemzetközi Vívószövetség (FIE): felnőtt világkupa, Grand Prix, vb, kontinensbajnokság. */
export const fie: Adapter = {
  source: 'fie',
  label: 'Vívás (FIE)',
  async run(ctx: FetchContext): Promise<SportEvent[]> {
    const fetchedAt = ctx.now.toISOString();
    const cards = parseFieEvents(await ctx.fetchText('https://fie.org/events'));
    if (!cards.length) throw new SourceFormatError('fie', 'nincs versenykártya');
    const from = new Date(ctx.now.getTime() - 14 * 86400_000).toISOString().slice(0, 10);
    return cards
      .filter((c) => c.tags.includes('Senior') && c.end >= from)
      .map((c) =>
        dayEvent(
          {
            id: `fie:${c.path.split('/').slice(-2).join('-')}`,
            sport: 'fencing',
            series: 'fie',
            name: fieNameHu(c),
            startDate: c.start,
            endDate: c.end < c.start ? c.start : c.end,
            venue: c.city,
            country: c.country,
            featured: c.country === 'HUN' || c.tags.includes('World Championships') || c.tags.includes('Olympic Games'),
            source: 'fie',
            sourceUrl: `https://fie.org${c.path}`,
            fetchedAt,
          },
          ctx.now,
        ),
      );
  },
};
