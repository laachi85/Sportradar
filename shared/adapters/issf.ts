import type { SportEvent } from '../types';
import { type Adapter, type FetchContext, SourceFormatError, dayEvent } from './common';

/**
 * ISSF (sportlövészet) hivatalos naptár-közleménye: issf-sports.org/news/4846 („Dates confirmed for 2027 and 2028
 * ISSF calendar”), szerveroldali HTML-táblák „2027 Season” / „2028 Season” címmel: esemény | helyszín | kezdet | vég.
 * A naptároldal (/competitions) a 2027-es évet csak belső szerverhívással tölti, azt nem használjuk.
 * Ha a szövetség új közleményt ad ki (pl. 2029), az ISSF_NEWS listát kell bővíteni.
 */
export const ISSF_NEWS = ['https://www.issf-sports.org/news/4846'];

const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
const clean = (s: string) => s.replace(/<[^>]+>/g, '').replace(/&nbsp;| /g, ' ').replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/\s+/g, ' ').trim();
const pad = (n: number) => String(n).padStart(2, '0');

function day(s: string, year: number): string | null {
  const m = clean(s).match(/^(\d{1,2})\s+([A-Za-z]+)$/);
  const mi = m ? MONTHS.indexOf(m[2]!.toLowerCase()) : -1;
  return m && mi >= 0 ? `${year}-${pad(mi + 1)}-${pad(Number(m[1]))}` : null;
}

export interface IssfRow {
  name: string;
  city: string | null;
  country: string | null;
  start: string;
  end: string;
}

export function parseIssfNews(html: string): IssfRow[] {
  const out: IssfRow[] = [];
  const parts = html.split(/(\d{4})\s+Season/);
  for (let i = 1; i < parts.length; i += 2) {
    const year = Number(parts[i]);
    const table = parts[i + 1]?.match(/<table[\s\S]*?<\/table>/)?.[0];
    if (!table) continue;
    for (const tr of table.match(/<tr[\s\S]*?<\/tr>/g) ?? []) {
      const c = [...tr.matchAll(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/g)].map((m) => clean(m[1]!));
      if (c.length < 4 || /^event$/i.test(c[0]!)) continue;
      const start = day(c[2]!, year);
      let end = day(c[3]!, year);
      if (!start || !end) continue;
      if (end < start) end = day(c[3]!, year + 1)!; // év végén átnyúló
      const [city, country] = c[1]!.split(/,\s*(?=[^,]+$)/) as [string, string?];
      out.push({ name: c[0]!, city: city?.trim() || null, country: country?.trim() || null, start, end });
    }
  }
  return out;
}

const DISC: [RegExp, string][] = [
  [/rifle\/pistol\/shotgun/i, 'puska, pisztoly, sörétes'],
  [/rifle\/pistol 10m/i, 'légfegyver'],
  [/rifle\/pistol/i, 'puska, pisztoly'],
  [/shotgun/i, 'sörétes'],
  [/300m/i, '300 m puska'],
  [/moving target/i, 'futócél'],
];

export function issfKind(name: string): { name: string; series: string; featured: boolean } | null {
  if (/junior|youth|para|target sprint/i.test(name)) return null;
  const d = DISC.find(([re]) => re.test(name))?.[1];
  const sfx = d ? ` (${d})` : '';
  if (/olympic games/i.test(name)) return { name: 'Sportlövészet, olimpia', series: 'issf-champs', featured: true };
  if (/world championship/i.test(name)) return { name: `Sportlövő-világbajnokság${sfx}`, series: 'issf-champs', featured: true };
  if (/world cup final/i.test(name)) return { name: `Sportlövő-világkupa, döntő${sfx}`, series: 'issf-wc', featured: true };
  if (/world cup/i.test(name)) return { name: `Sportlövő-világkupa${sfx}`, series: 'issf-wc', featured: false };
  if (/grand prix/i.test(name)) return { name: `ISSF Grand Prix${sfx}`, series: 'issf-wc', featured: false };
  return null;
}

export const issf: Adapter = {
  source: 'issf',
  label: 'Sportlövészet (ISSF naptár-közlemény)',
  async run(ctx: FetchContext): Promise<SportEvent[]> {
    const fetchedAt = ctx.now.toISOString();
    const from = new Date(ctx.now.getTime() - 14 * 86400_000).toISOString().slice(0, 10);
    const out: SportEvent[] = [];
    for (const url of ISSF_NEWS) {
      const rows = parseIssfNews(await ctx.fetchText(url));
      if (!rows.length) throw new SourceFormatError('issf', 'nincs naptártábla a közleményben');
      for (const r of rows) {
        const k = issfKind(r.name);
        if (!k || r.end < from) continue;
        out.push(
          dayEvent(
            {
              id: `issf:${r.start}-${r.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
              sport: 'shooting',
              series: k.series,
              name: r.city ? `${k.name} · ${r.city}` : k.name,
              startDate: r.start,
              endDate: r.end,
              venue: r.city,
              country: r.country,
              featured: k.featured || /hungary/i.test(r.country ?? ''),
              source: 'issf',
              sourceUrl: url,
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
