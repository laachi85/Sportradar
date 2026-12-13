import type { SportEvent } from '../types';
import { type Adapter, type FetchContext, SourceFormatError, dayEvent } from './common';

/**
 * PSA Squash Tour hivatalos oldala (WordPress) nyilvános REST API-val: psasquashtour.com/wp-json/wp/v2/.
 * 1) tournament-season?slug=2026-2027,2027-2028 → idény-azonosítók (augusztus–július idények);
 * 2) tournament?tournament-season=…&tournament-level=… → versenyek (meta.start_date/end_date ÉÉÉÉHHNN, meta.location „Város, ORSZ”).
 * Szintek (tournament-level): 1714 vb, 1715 World Tour Finals, 1716 Diamond, 1717 Platinum, 1718 Gold. Ezüst és lejjebb kimarad.
 */
const API = 'https://psasquashtour.com/wp-json/wp/v2';
const LEVELS: Record<string, { name: string | null; series: string; featured: boolean }> = {
  '15_world-championships': { name: 'Squash-világbajnokság', series: 'psa-champs', featured: true },
  '16_tour-finals': { name: 'PSA World Tour Finals', series: 'psa-champs', featured: true },
  '17_diamond': { name: null, series: 'psa-tour', featured: true },
  '18_platinum': { name: null, series: 'psa-tour', featured: false },
  '19_gold': { name: null, series: 'psa-tour', featured: false },
};
const LEVEL_LABEL: Record<string, string> = { '17_diamond': 'Diamond', '18_platinum': 'Platinum', '19_gold': 'Gold' };
const NOC_FIX: Record<string, string> = { ENG: 'GBR', SCO: 'GBR', WAL: 'GBR', SIN: 'SGP' };

interface PsaItem {
  id: number;
  link: string;
  title: { rendered: string };
  meta: { start_date?: string; end_date?: string; location?: string };
  class_list: string[];
}

const decode = (s: string) => s.replace(/&#8217;/g, '’').replace(/&#8211;/g, '–').replace(/&amp;/g, '&').replace(/&#0?39;/g, "'");
/** „Sprott Tournament of Champions 2027 presented by Crowd Street” → „Sprott Tournament of Champions”. */
export const psaName = (t: string) => decode(t).replace(/\s+(presented|powered) by .*$/i, '').replace(/\s+\d{4}(-\d{4})?\b.*$/, '').trim();

export function seasonSlugs(now: Date): string[] {
  const y = now.getUTCFullYear();
  const start = now.getUTCMonth() >= 7 ? y : y - 1; // augusztustól új idény
  return [`${start}-${start + 1}`, `${start + 1}-${start + 2}`];
}

const iso = (d?: string) => (d && /^\d{8}$/.test(d) ? `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}` : null);

export const psa: Adapter = {
  source: 'psa',
  label: 'Squash (PSA World Tour)',
  async run(ctx: FetchContext): Promise<SportEvent[]> {
    const seasons = JSON.parse(await ctx.fetchText(`${API}/tournament-season?slug=${seasonSlugs(ctx.now).join(',')}&_fields=id,slug`)) as { id: number }[];
    if (!Array.isArray(seasons)) throw new SourceFormatError('psa', 'nincs idénylista');
    if (!seasons.length) return [];
    const items = JSON.parse(
      await ctx.fetchText(
        `${API}/tournament?tournament-season=${seasons.map((s) => s.id).join(',')}&tournament-level=1714,1715,1716,1717,1718&per_page=100&_fields=id,link,title,meta.start_date,meta.end_date,meta.location,class_list`,
      ),
    ) as PsaItem[];
    if (!Array.isArray(items)) throw new SourceFormatError('psa', 'nincs versenylista');
    const fetchedAt = ctx.now.toISOString();
    const from = new Date(ctx.now.getTime() - 14 * 86400_000).toISOString().slice(0, 10);
    const out: SportEvent[] = [];
    for (const i of items) {
      const lv = i.class_list.map((c) => c.replace(/^tournament-level-/, '')).find((c) => LEVELS[c]);
      const k = lv ? LEVELS[lv] : undefined;
      const start = iso(i.meta.start_date);
      const end0 = iso(i.meta.end_date);
      if (!k || !lv || !start) continue;
      const end = end0 && end0 >= start ? end0 : start;
      if (end < from) continue;
      const parts = (i.meta.location ?? '').split(',').map((s) => s.trim()).filter(Boolean);
      const noc = parts.length > 1 ? parts.at(-1)! : '';
      const venue = parts[0] || null;
      const name = k.name ?? `${psaName(i.title.rendered)} (${LEVEL_LABEL[lv]})`;
      out.push(
        dayEvent(
          {
            id: `psa:${i.id}`,
            sport: 'squash',
            series: k.series,
            name: venue ? `${name} · ${venue}` : name,
            startDate: start,
            endDate: end,
            venue,
            country: /^[A-Z]{3}$/.test(noc) ? (NOC_FIX[noc] ?? noc) : null,
            featured: k.featured,
            source: 'psa',
            sourceUrl: i.link,
            fetchedAt,
          },
          ctx.now,
        ),
      );
    }
    return out.sort((a, b) => a.startDate.localeCompare(b.startDate));
  },
};
