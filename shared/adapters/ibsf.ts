import type { SportEvent } from '../types';
import { type Adapter, type FetchContext, SourceFormatError, dayEvent } from './common';

/**
 * Bob és szkeleton (IBSF): az ibsf.org/en/races-and-results oldal eseményválasztója
 * („23. Nov 2026 - 29. Nov 2026, WC Bobsleigh & Skeleton Altenberg”). Csak a világkupa-hetek és a vb/Eb/olimpia. Élő próba 2026-12-12.
 */
const MON: Record<string, string> = { Jan: '01', Feb: '02', Mar: '03', Apr: '04', May: '05', Jun: '06', Jul: '07', Aug: '08', Sep: '09', Oct: '10', Nov: '11', Dec: '12' };
const iso = (s: string) => {
  const m = s.match(/^(\d{2})\. ([A-Z][a-z]{2}) (\d{4})$/);
  return m && MON[m[2]!] ? `${m[3]}-${MON[m[2]!]}-${m[1]}` : null;
};
const unesc = (s: string) => s.replace(/&amp;/g, '&').replace(/&#0?39;/g, "'").replace(/\s+/g, ' ').trim();

export interface IbsfRow {
  id: string;
  start: string;
  end: string;
  type: string;
  discipline: string;
  place: string;
}

export function parseIbsf(html: string): IbsfRow[] {
  const out: IbsfRow[] = [];
  const sel = html.split('name="tx_fmresults_list[event_id]"')[1]?.split('</select>')[0] ?? '';
  for (const m of sel.matchAll(/<option value="(\d+)">\s*([\s\S]*?)<\/option>/g)) {
    const lines = m[2]!.split('\n').map((x) => x.trim()).filter(Boolean);
    const d = lines[0]?.match(/^(.+?) - (.+?),$/);
    const t = lines[1]?.match(/^([A-Z]+) (.+)$/);
    const start = d && iso(d[1]!);
    const end = d && iso(d[2]!);
    if (!start || !end || !t) continue;
    out.push({ id: m[1]!, start, end, type: t[1]!, discipline: unesc(t[2]!), place: unesc(lines.slice(2).join(' ')) });
  }
  return out;
}

const KIND: Record<string, { name: string; featured: boolean }> = {
  WC: { name: 'világkupa', featured: false },
  WCH: { name: 'világbajnokság', featured: true },
  ECH: { name: 'Európa-bajnokság', featured: true },
  OWG: { name: 'olimpia', featured: true },
};

const discHu = (d: string) => (/bob/i.test(d) && /skeleton/i.test(d) ? 'Bob és szkeleton' : /bob/i.test(d) ? 'Bob' : /skeleton/i.test(d) ? 'Szkeleton' : 'Bob, szkeleton');

export const ibsf: Adapter = {
  source: 'ibsf',
  label: 'Bob és szkeleton (IBSF)',
  async run(ctx: FetchContext): Promise<SportEvent[]> {
    const fetchedAt = ctx.now.toISOString();
    const rows = parseIbsf(await ctx.fetchText('https://www.ibsf.org/en/races-and-results'));
    if (!rows.length) throw new SourceFormatError('ibsf', 'nincs eseménylista');
    const from = new Date(ctx.now.getTime() - 14 * 86400_000).toISOString().slice(0, 10);
    const out: SportEvent[] = [];
    for (const r of rows) {
      const k = KIND[r.type];
      if (!k || r.end < from) continue;
      out.push(
        dayEvent(
          {
            id: `ibsf:${r.id}`,
            sport: 'winter',
            series: 'ibsf',
            name: `${discHu(r.discipline)} ${k.name}${r.place ? ` · ${r.place}` : ''}`,
            startDate: r.start,
            endDate: r.end < r.start ? r.start : r.end,
            venue: r.place || null,
            country: null,
            featured: k.featured,
            source: 'ibsf',
            sourceUrl: 'https://www.ibsf.org/en/races-and-results',
            fetchedAt,
          },
          ctx.now,
        ),
      );
    }
    return out;
  },
};
