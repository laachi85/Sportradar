import type { SportEvent } from '../types';
import { type Adapter, type FetchContext, SourceFormatError, dayEvent } from './common';

/**
 * SailGP hivatalos futamoldala: sailgp.com/races/. A szerveroldali (Next.js) oldal beágyazott adataiban
 * az aktuális idény naptára: name, locationName, startDateTime, endDateTime (helyi idő + eltolás), ctaLink.
 * Két versenynap; az időpontok kétnaposak, ezért napos eseményként vesszük fel.
 */
const URL = 'https://sailgp.com/races/';

const COUNTRY: Record<string, string> = {
  'hong kong': 'HKG', perth: 'AUS', sydney: 'AUS', auckland: 'NZL', christchurch: 'NZL', 'san francisco': 'USA', 'new york': 'USA',
  'los angeles': 'USA', bermuda: 'BER', halifax: 'CAN', portsmouth: 'GBR', sassnitz: 'GER', valencia: 'ESP', cadiz: 'ESP',
  rome: 'ITA', taranto: 'ITA', rio: 'BRA', dubai: 'UAE', 'abu dhabi': 'UAE', 'saint-tropez': 'FRA', 'st. tropez': 'FRA', copenhagen: 'DEN',
};

export function parseSailGp(html: string): { name: string; venue: string | null; start: string; end: string; url: string }[] {
  const s = html.replace(/\\"/g, '"');
  const out: { name: string; venue: string | null; start: string; end: string; url: string }[] = [];
  const seen = new Set<string>();
  for (const c of s.split('{"name":"').slice(1)) {
    const m = c.match(/^([^"]+)","locationName":"([^"]*)"/);
    if (!m) continue;
    const st = c.slice(0, 4000).match(/"startDateTime":"(\d{4}-\d{2}-\d{2})T[^"]*","endDateTime":"(\d{4}-\d{2}-\d{2})T/);
    const url = c.slice(0, 6000).match(/"ctaLink":"(https:\/\/sailgp\.com\/races\/\d{4}\/[^"]+)"/)?.[1];
    if (!st || !url || seen.has(url)) continue;
    seen.add(url);
    const loc = m[2]!.trim();
    out.push({ name: m[1]!, venue: !loc || /grand final/i.test(loc) ? null : loc, start: st[1]!, end: st[2]! >= st[1]! ? st[2]! : st[1]!, url });
  }
  return out;
}

export const sailgp: Adapter = {
  source: 'sailgp',
  label: 'Vitorlázás (SailGP)',
  async run(ctx: FetchContext): Promise<SportEvent[]> {
    const races = parseSailGp(await ctx.fetchText(URL));
    if (!races.length) throw new SourceFormatError('sailgp', 'nincs futamlista az oldalon');
    const fetchedAt = ctx.now.toISOString();
    const from = new Date(ctx.now.getTime() - 14 * 86400_000).toISOString().slice(0, 10);
    return races
      .filter((r) => r.end >= from)
      .map((r) => {
        const final = /grand final/i.test(r.name);
        const base = final ? 'SailGP, nagydöntő' : 'SailGP';
        return dayEvent(
          {
            id: `sailgp:${r.url.match(/races\/(\d{4}\/[^/]+)/)?.[1] ?? r.start}`,
            sport: 'sailing',
            series: 'sailgp',
            name: r.venue ? `${base} · ${r.venue}` : base,
            startDate: r.start,
            endDate: r.end,
            venue: r.venue,
            country: r.venue ? (COUNTRY[r.venue.toLowerCase()] ?? null) : null,
            featured: final,
            source: 'sailgp',
            sourceUrl: r.url,
            fetchedAt,
          },
          ctx.now,
        );
      });
  },
};
