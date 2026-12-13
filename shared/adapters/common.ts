import type { EventStatus, Participant, SourceId, SportEvent, SportId } from '../types';
import { budapestDate, budapestLocalToUtc } from '../time';

/** Az adapter a lekérést kívülről kapja, így tesztben mentett mintaválaszokkal fut. */
export interface FetchContext {
  now: Date;
  /** GET alapból; a POST-ot kérő forrás (ISU) a második paraméterrel adja meg. */
  fetchText(url: string, init?: { method?: string; body?: string; headers?: Record<string, string> }): Promise<string>;
  /** Bináris válasz (pl. a FIS naptár-ZIP); ugyanazokkal a hibaszabályokkal, mint a fetchText. */
  fetchBytes?(url: string): Promise<ArrayBuffer>;
  /** Kulcsot igénylő források titkai (Cloudflare secret); hiányzó kulcsnál az adapter üres listát ad. */
  secrets?: { triathlonApiKey?: string; apiSportsKey?: string; footballDataKey?: string };
  /** Várakozás újrapróbálás előtt (tesztben azonnali). */
  sleep?: (ms: number) => Promise<void>;
}

export interface Adapter {
  source: SourceId;
  /** Emberi olvasásra: mit hoz ez az adapter. */
  label: string;
  run(ctx: FetchContext): Promise<SportEvent[]>;
}

export class SourceFormatError extends Error {
  constructor(source: SourceId, detail: string) {
    super(`${source}: váratlan válaszformátum (${detail})`);
    this.name = 'SourceFormatError';
  }
}

export async function fetchJson<T>(ctx: FetchContext, url: string): Promise<T> {
  const text = await ctx.fetchText(url);
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new Error(`Nem JSON válasz: ${url}`);
  }
}

interface TimedInput {
  id: string;
  sport: SportId;
  series: string;
  name: string;
  start: string;
  end: string | null;
  venue?: string | null;
  country?: string | null;
  participants?: Participant[];
  status?: EventStatus | null;
  featured?: boolean;
  source: SourceId;
  sourceUrl?: string | null;
  fetchedAt: string;
  dedupeKey?: string;
  /** Ha a forrás nem ad végidőt: ennyi percig tekintjük „élő”-nek. A végidőt nem találjuk ki, nem tároljuk. */
  assumeMinutes?: number;
}

export function timedEvent(i: TimedInput, now: Date): SportEvent {
  const start = new Date(i.start).toISOString();
  const end = i.end ? new Date(i.end).toISOString() : null;
  return {
    id: i.id,
    sport: i.sport,
    series: i.series,
    name: i.name.trim(),
    start,
    end,
    allDay: false,
    startDate: budapestDate(start),
    endDate: budapestDate(end ?? start),
    venue: i.venue ?? null,
    country: i.country ?? null,
    participants: i.participants ?? [],
    status: i.status ?? computeStatus(start, end, now, i.assumeMinutes),
    featured: i.featured ?? false,
    source: i.source,
    sourceUrl: i.sourceUrl ?? null,
    fetchedAt: i.fetchedAt,
    dedupeKey: i.dedupeKey ?? i.id,
  };
}

interface DayInput extends Omit<TimedInput, 'start' | 'end' | 'assumeMinutes'> {
  startDate: string;
  endDate: string;
}

export function dayEvent(i: DayInput, now: Date): SportEvent {
  const start = budapestLocalToUtc(i.startDate);
  return {
    id: i.id,
    sport: i.sport,
    series: i.series,
    name: i.name.trim(),
    start,
    end: null,
    allDay: true,
    startDate: i.startDate,
    endDate: i.endDate,
    venue: i.venue ?? null,
    country: i.country ?? null,
    participants: i.participants ?? [],
    status: i.status ?? computeDayStatus(i.startDate, i.endDate, now),
    featured: i.featured ?? false,
    source: i.source,
    sourceUrl: i.sourceUrl ?? null,
    fetchedAt: i.fetchedAt,
    dedupeKey: i.dedupeKey ?? i.id,
  };
}

/** Ha a forrás nem ad státuszt, az időből számoljuk. Ismeretlen végnél alapból 3 órás eseményt feltételezünk. */
export function computeStatus(start: string, end: string | null, now: Date, assumeMinutes = 180): EventStatus {
  const s = Date.parse(start);
  const e = end ? Date.parse(end) : s + assumeMinutes * 60_000;
  const n = now.getTime();
  if (n < s) return 'upcoming';
  if (n <= e) return 'live';
  return 'finished';
}

/** Egész napos (többnapos) eseménynél „élő” = ma a tartományon belül van. */
export function computeDayStatus(startDate: string, endDate: string, now: Date): EventStatus {
  const today = budapestDate(now);
  if (today < startDate) return 'upcoming';
  if (today <= endDate) return 'live';
  return 'finished';
}

/** Szponzornevek és felesleges szóközök nélküli összehasonlító kulcs. */
export function normalizeName(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/** Nagybetűs forrásnevek („GRAND PRIX OF SPAIN”) olvasható alakra. */
export function titleCase(s: string): string {
  const small = new Set(['of', 'the', 'and', 'de', 'di', 'la']);
  return s
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .map((w, i) => (i > 0 && small.has(w) ? w : w.charAt(0).toUpperCase() + w.slice(1)))
    .join(' ');
}
