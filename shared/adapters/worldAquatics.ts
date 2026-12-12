import type { SportEvent } from '../types';
import { type Adapter, type FetchContext, SourceFormatError, dayEvent, fetchJson } from './common';

interface WaCompetition {
  id: number;
  name: string;
  venueDateFrom: string;
  venueDateTo: string;
  dateTbc?: boolean;
  location?: { countryName?: string; city?: string };
  disciplines?: string[];
  metadata?: { watchNowURL?: string | null } | null;
}
interface WaResponse {
  content?: WaCompetition[];
}

function isoDay(d: Date): string {
  return d.toISOString().slice(0, 10);
}

/** World Aquatics versenynaptár: úszás (medence, nyílt víz) és vízilabda. */
export const worldAquatics: Adapter = {
  source: 'worldaquatics',
  label: 'Vizes sportok (World Aquatics)',
  async run(ctx: FetchContext): Promise<SportEvent[]> {
    const fetchedAt = ctx.now.toISOString();
    const from = isoDay(new Date(ctx.now.getTime() - 14 * 86400_000));
    const to = isoDay(new Date(ctx.now.getTime() + 400 * 86400_000));
    const url =
      `https://api.worldaquatics.com/fina/competitions?pageSize=100` +
      `&venueDateFrom=${from}T00:00:00%2B00:00&venueDateTo=${to}T00:00:00%2B00:00` +
      `&disciplines=&group=FINA&sort=dateFrom,asc`;
    const data = await fetchJson<WaResponse>(ctx, url);
    if (!Array.isArray(data.content)) throw new SourceFormatError('worldaquatics', 'nincs content');
    const out: SportEvent[] = [];
    for (const c of data.content) {
      if (/masters/i.test(c.name)) continue;
      const d = new Set(c.disciplines ?? []);
      const startDate = c.venueDateFrom.slice(0, 10);
      // A venueDateTo a záró nap utáni éjfél, ezért egy napot visszalépünk, ha az idő 00:00.
      const toTs = Date.parse(c.venueDateTo);
      const endDate = c.venueDateTo.includes('T00:00:00')
        ? isoDay(new Date(toTs - 86400_000))
        : c.venueDateTo.slice(0, 10);
      const base = {
        startDate,
        endDate: endDate < startDate ? startDate : endDate,
        venue: c.location?.city ?? null,
        country: c.location?.countryName ?? null,
        source: 'worldaquatics' as const,
        sourceUrl: `https://www.worldaquatics.com/competitions/${c.id}`,
        fetchedAt,
      };
      const isChampionships = /World Aquatics Championships/i.test(c.name) && !/junior|u\d\d|youth/i.test(c.name);
      // A vb egy esemény (minden szakág); a többi versenyt szakáganként soroljuk.
      const swimSeries = isChampionships
        ? 'wa-championships'
        : d.has('SW')
          ? 'wa-swimming'
          : d.has('OW')
            ? 'wa-openwater'
            : d.has('DV') || d.has('HD')
              ? 'wa-diving'
              : d.has('SY')
                ? 'wa-artistic'
                : null;
      if (swimSeries) {
        out.push(
          dayEvent(
            {
              ...base,
              id: `worldaquatics:${c.id}:sw`,
              sport: 'swimming',
              series: swimSeries,
              name: c.name,
              featured: isChampionships || /World Aquatics Swimming Championships/i.test(c.name),
            },
            ctx.now,
          ),
        );
      }
      if (d.has('WP')) {
        out.push(
          dayEvent(
            {
              ...base,
              id: `worldaquatics:${c.id}:wp`,
              sport: 'waterpolo',
              series: 'wa-waterpolo',
              name: isChampionships ? `${c.name} – vízilabdatorna` : c.name,
              featured: isChampionships || /World Cup .*Final/i.test(c.name),
            },
            ctx.now,
          ),
        );
      }
    }
    return out;
  },
};
