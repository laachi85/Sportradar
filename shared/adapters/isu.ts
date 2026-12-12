import type { SportEvent, SportId } from '../types';
import { type Adapter, type FetchContext, SourceFormatError, dayEvent, timedEvent } from './common';
import { addDays, budapestDate } from '../time';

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

/** 23:04 Laachi: az isu-skating.com versenyoldala ebből tölti a menetrendet (a start_time UTC). */
const ISU_SCHEDULE_URL = (slug: string) => `https://front-api.isu.org/events/getschedule/${encodeURIComponent(slug)}`;
/** Ennyi napon belül kérjük le a futamonkénti menetrendet (lekérési korlát). */
const SCHEDULE_DAYS = 18;

interface IsuScheduleItem {
  start_time: string;
  event_schedule_title: string;
  event_result_id?: number | string | null;
}

const GENDER: [RegExp, string][] = [
  [/\bWomen\b|\bLadies\b/i, 'női'],
  [/\bMen\b/i, 'férfi'],
  [/\bMixed\b/i, 'vegyes'],
];

/**
 * Menetrend-tétel magyarul. Gyorskorcsolya/rövidpálya: „500m Women” → „Női 500 m”, sorszámmal; műkorcsolyánál
 * a szám első napja a rövid program (jégtáncnál ritmustánc), a második a szabad program (jégtáncnál kűr).
 * A B divízió és a junior számok kimaradnak (null).
 */
export function isuItemHu(title: string, sport: SportId, seen: Map<string, number>): string | null {
  const t = title.replace(/\s+/g, ' ').trim();
  if (/division b|junior/i.test(t)) return null;
  if (sport === 'figureskating') {
    if (/gala|exhibition/i.test(t)) return 'Gála';
    const cat = /ice dance/i.test(t) ? 'jégtánc' : /pairs/i.test(t) ? 'páros' : /women|ladies/i.test(t) ? 'női' : /men/i.test(t) ? 'férfi' : null;
    if (!cat) return null;
    const k = cat;
    const n = (seen.get(k) ?? 0) + 1;
    seen.set(k, n);
    const seg = /short/i.test(t) ? 1 : /free/i.test(t) && !/dance/i.test(t) ? 2 : /rhythm/i.test(t) ? 1 : /free dance/i.test(t) ? 2 : n;
    const segName = cat === 'jégtánc' ? (seg === 1 ? 'ritmustánc' : 'kűr') : seg === 1 ? 'rövid program' : 'szabad program';
    return `${cat[0]!.toUpperCase()}${cat.slice(1)} ${segName}`;
  }
  const g = GENDER.find(([re]) => re.test(t))?.[1] ?? '';
  const ord = t.match(/\b(1st|2nd|3rd)\b/i)?.[1];
  const dist = t.match(/(\d{3,5})\s?m\b/i)?.[1];
  const what = /team pursuit/i.test(t)
    ? 'csapatüldözés'
    : /team sprint/i.test(t)
      ? 'csapatsprint'
      : /mass start/i.test(t)
        ? 'tömegrajtos verseny'
        : /relay/i.test(t)
          ? `${dist ? `${dist} m ` : ''}váltó`
          : dist
            ? `${dist} m`
            : t;
  const round = /final a\b/i.test(t) ? 'A-döntő' : /quarter/i.test(t) ? 'negyeddöntő' : /semi/i.test(t) ? 'elődöntő' : /heats?\b/i.test(t) ? 'előfutam' : /final/i.test(t) ? 'döntő' : '';
  const head = [g, what].filter(Boolean).join(' ');
  const name = `${head[0]!.toUpperCase()}${head.slice(1)}${ord ? ` (${ord[0]}. futam)` : ''}${round ? `, ${round}` : ''}`;
  return name;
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
    const today = budapestDate(ctx.now);
    const until = addDays(today, SCHEDULE_DAYS);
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
      // 23:04 Laachi: a közeli versenyeknél futamonként, pontos idővel is (a menetrend-tétel külön esemény).
      if (e.slug && endDate >= today && startDate <= until) {
        try {
          const raw = JSON.parse(await ctx.fetchText(ISU_SCHEDULE_URL(e.slug))) as { data?: { value?: IsuScheduleItem[] } };
          const seen = new Map<string, number>();
          for (const it of raw.data?.value ?? []) {
            const nm = isuItemHu(it.event_schedule_title, d.sport, seen);
            if (!nm || !it.start_time) continue;
            out.push(
              timedEvent(
                {
                  id: `isu:${e.event_id}:${it.event_result_id ?? it.start_time}`,
                  sport: d.sport,
                  series: d.series,
                  name: `${city ?? hu.name}: ${nm}`,
                  start: it.start_time,
                  end: null,
                  assumeMinutes: d.sport === 'figureskating' ? 90 : 40,
                  venue: city,
                  country: e.country_code ?? null,
                  featured: hu.featured,
                  source: 'isu',
                  sourceUrl: 'https://isu-skating.com/',
                  fetchedAt,
                },
                ctx.now,
              ),
            );
          }
        } catch {
          // A menetrend hiánya nem hiba: a verseny napos eseményként megmarad.
        }
      }
    }
    return out;
  },
};
