import type { SportEvent } from '../types';
import { type Adapter, type FetchContext, SourceFormatError, dayEvent } from './common';

/**
 * Szánkó (FIL): a fil-luge.org „Aktuell” listája típus szerint szűrve (a teljes idény csak PDF-ben van,
 * ezért ez a futó és a közeli versenyeket adja). Szörf (WSL): a Championship Tour éves táblázata. Élő próba 2026-12-12.
 */
const text = (h: string) =>
  h.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, '').replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ');

const FIL_TYPES = [
  { id: 11, name: 'Szánkó világkupa', featured: false },
  { id: 7, name: 'Szánkó-világbajnokság', featured: true },
  { id: 9, name: 'Téli olimpia, szánkó', featured: true },
];

export function parseFil(html: string): { start: string; end: string; title: string; place: string; country: string }[] {
  const out = [];
  for (const m of text(html).matchAll(/(\d{2})\.(\d{2})\.(\d{4}) - (\d{2})\.(\d{2})\.(\d{4}) ([^|]{3,120}?)\| ([^(|]{2,60}?) \(([A-Z]{3})\)/g)) {
    out.push({ start: `${m[3]}-${m[2]}-${m[1]}`, end: `${m[6]}-${m[5]}-${m[4]}`, title: m[7]!.trim(), place: m[8]!.trim(), country: m[9]! });
  }
  return out;
}

export const filLuge: Adapter = {
  source: 'fil',
  label: 'Szánkó (FIL)',
  async run(ctx: FetchContext): Promise<SportEvent[]> {
    const fetchedAt = ctx.now.toISOString();
    const out: SportEvent[] = [];
    let pages = 0;
    for (const t of FIL_TYPES) {
      const html = await ctx.fetchText(`https://www.fil-luge.org/de/aktuell/aktuell?event_category_id=1&event_type_id=${t.id}`);
      if (!/eventsForm/.test(html)) continue;
      pages++;
      for (const r of parseFil(html)) {
        if (/team|staffel|mixed|sprint|junior|jugend/i.test(r.title)) continue;
        out.push(
          dayEvent(
            {
              id: `fil:${t.id}:${r.start}:${r.place.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
              sport: 'winter',
              series: 'fil',
              name: `${t.name} · ${r.place}`,
              startDate: r.start,
              endDate: r.end < r.start ? r.start : r.end,
              venue: r.place,
              country: r.country,
              featured: t.featured,
              source: 'fil',
              sourceUrl: 'https://www.fil-luge.org/de/aktuell',
              fetchedAt,
            },
            ctx.now,
          ),
        );
      }
    }
    if (!pages) throw new SourceFormatError('fil', 'nincs eseménylista');
    return out;
  },
};

const MON: Record<string, string> = { Jan: '01', Feb: '02', Mar: '03', Apr: '04', May: '05', Jun: '06', Jul: '07', Aug: '08', Sep: '09', Oct: '10', Nov: '11', Dec: '12' };

export function parseWsl(html: string, year: number): { id: string; start: string; end: string; name: string; place: string | null; event: string | null }[] {
  const out = [];
  for (const row of html.split('<tr class="event-').slice(1)) {
    const id = row.match(/^(\d+)/)?.[1];
    const d = row.match(/event-date-range first">([A-Z][a-z]{2}) (\d{1,2})(?: - (?:([A-Z][a-z]{2}) )?(\d{1,2}))?</);
    const name = row.match(/event-schedule-details__event-name">([^<]+)/)?.[1]?.trim();
    if (!id || !d || !name || !MON[d[1]!]) continue;
    const m2 = d[3] ?? d[1]!;
    const y2 = MON[m2]! < MON[d[1]!]! ? year + 1 : year;
    out.push({
      id,
      start: `${year}-${MON[d[1]!]}-${d[2]!.padStart(2, '0')}`,
      end: `${y2}-${MON[m2]}-${(d[4] ?? d[2]!).padStart(2, '0')}`,
      name,
      place: row.match(/event-schedule-details__location">([^<]+)/)?.[1]?.trim() ?? null,
      event: row.match(/event-tour-details__secondary">Event (\d+)/)?.[1] ?? null,
    });
  }
  return out;
}

export const wslSurf: Adapter = {
  source: 'wsl',
  label: 'Szörf (WSL Championship Tour)',
  async run(ctx: FetchContext): Promise<SportEvent[]> {
    const fetchedAt = ctx.now.toISOString();
    const y = ctx.now.getUTCFullYear();
    const years = ctx.now.getUTCMonth() >= 8 ? [y, y + 1] : [y];
    const from = new Date(ctx.now.getTime() - 14 * 86400_000).toISOString().slice(0, 10);
    const out: SportEvent[] = [];
    let pages = 0;
    for (const year of years) {
      const html = await ctx.fetchText(`https://www.worldsurfleague.com/events/${year}/ct`);
      if (!/events-schedule-table/.test(html)) continue;
      pages++;
      for (const r of parseWsl(html, year)) {
        if (r.end < from) continue;
        const country = r.place?.split(',').pop()?.trim() ?? null;
        out.push(
          dayEvent(
            {
              id: `wsl:${r.id}`,
              sport: 'surfing',
              series: 'wsl-ct',
              name: `Szörf CT${r.event ? ` ${Number(r.event)}. verseny` : ''}: ${r.name}`,
              startDate: r.start,
              endDate: r.end < r.start ? r.start : r.end,
              venue: r.place,
              country,
              featured: false,
              source: 'wsl',
              sourceUrl: `https://www.worldsurfleague.com/events/${year}/ct`,
              fetchedAt,
            },
            ctx.now,
          ),
        );
      }
    }
    if (!pages) throw new SourceFormatError('wsl', 'nincs versenytáblázat');
    return out;
  },
};
