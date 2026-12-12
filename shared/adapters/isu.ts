import type { SportEvent, SportId } from '../types';
import { type Adapter, type FetchContext, SourceFormatError, dayEvent } from './common';

/** Az isu.org saját felülete ezt a nyilvános végpontot hívja (POST, szűrő nélkül a teljes szezon). */
const ISU_EVENTS_URL = 'https://front-api.isu.org/events/list';

interface IsuEvent {
  event_id: string;
  discipline_id: number;
  name: string;
  from_date: string;
  to_date: string;
  city?: string | null;
  country_code?: string | null;
  slug?: string | null;
  status?: string | number | null;
}
interface IsuResponse {
  data?: IsuEvent[];
}

const DISCIPLINE: Record<number, { sport: SportId; series: string; label: string } | undefined> = {
  1: { sport: 'figureskating', series: 'isu-fs', label: 'Műkorcsolya' },
  3: { sport: 'speedskating', series: 'isu-st', label: 'Rövidpálya' },
  4: { sport: 'speedskating', series: 'isu-ss', label: 'Gyorskorcsolya' },
  // 2 = szinkronkorcsolya: nem követjük.
};

function cleanCity(c: string | null | undefined): string | null {
  if (!c) return null;
  const t = c.split(',')[0]!.trim();
  return t ? t.toLowerCase().replace(/(^|[\s'-])\p{L}/gu, (m) => m.toUpperCase()) : null;
}

/** Magyar név a hivatalos angolból. Ami nem illik egyik mintára sem, eredeti néven marad. */
export function isuNameHu(name: string, label: string, city: string | null): { name: string; featured: boolean } {
  const n = name.replace(/\s+/g, ' ').trim();
  const num = n.match(/#\s?(\d+)/)?.[1];
  if (/Grand Prix Final/i.test(n)) return { name: 'Grand Prix-döntő', featured: true };
  if (/Grand Prix/i.test(n)) return { name: `Grand Prix: ${city ?? n}`, featured: false };
  if (/Four Continents/i.test(n)) return { name: `${label}: Négy kontinens bajnokság`, featured: false };
  if (/World Team Trophy/i.test(n)) return { name: 'Csapat-világbajnokság (World Team Trophy)', featured: false };
  if (/European Championships/i.test(n)) return { name: `${label}: Európa-bajnokság`, featured: true };
  if (/World Championships/i.test(n)) return { name: `${label}: Világbajnokság`, featured: true };
  if (/World Tour/i.test(n)) return { name: `Rövidpálya World Tour${num ? ` ${num}.` : ''}${city ? `: ${city}` : ''}`, featured: false };
  if (/World Cup/i.test(n)) return { name: `${label} Világkupa${num ? ` ${num}.` : ''}${city ? `: ${city}` : ''}`, featured: false };
  return { name: n, featured: false };
}

/** ISU versenynaptár: műkorcsolya, rövidpálya, gyorskorcsolya (felnőtt). Napra pontos események. */
export const isu: Adapter = {
  source: 'isu',
  label: 'Műkorcsolya, rövidpálya, gyorskorcsolya (ISU)',
  async run(ctx: FetchContext): Promise<SportEvent[]> {
    const fetchedAt = ctx.now.toISOString();
    const text = await ctx.fetchText(ISU_EVENTS_URL, {
      method: 'POST',
      body: '{}',
      headers: { 'content-type': 'application/json', site_type: 'fan', language_code: 'en' },
    });
    let data: IsuResponse;
    try {
      data = JSON.parse(text) as IsuResponse;
    } catch {
      throw new SourceFormatError('isu', 'nem JSON');
    }
    if (!Array.isArray(data.data)) throw new SourceFormatError('isu', 'nincs data');
    const out: SportEvent[] = [];
    for (const e of data.data) {
      const d = DISCIPLINE[e.discipline_id];
      if (!d) continue;
      if (/junior/i.test(e.name)) continue;
      // A from_date/to_date a helyszín helyi napját adja (ISO alakban): a dátumrész a mérvadó.
      const startDate = e.from_date.slice(0, 10);
      const endDate = e.to_date.slice(0, 10);
      const city = cleanCity(e.city);
      const hu = isuNameHu(e.name, d.label, city);
      out.push(
        dayEvent(
          {
            id: `isu:${e.event_id}`,
            sport: d.sport,
            series: d.series,
            name: hu.name,
            startDate,
            endDate: endDate < startDate ? startDate : endDate,
            venue: city,
            country: e.country_code ?? null,
            featured: hu.featured,
            source: 'isu',
            sourceUrl: 'https://www.isu.org/',
            fetchedAt,
          },
          ctx.now,
        ),
      );
    }
    return out;
  },
};
