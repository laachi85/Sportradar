import type { FetchContext } from './common';
import { fetchJson, SourceFormatError } from './common';
import { addDays, budapestDate, budapestLocalToUtc } from '../time';
import type { TvProgram } from './porthu';

/**
 * 12-14 Laachi: a Spíler X (TV2 Play Prémium, csak streamen) élő focimeccseket ad: Premier League, LaLiga, LaLiga 2,
 * szaúdi liga és kupa. A port.hu-n nincs, ezért a TV2 Play saját műsorújságjából jön (a tv2play.hu webes kliense is ezt hívja):
 * GET tv2play.hu/api/epg/data?date=YYYY-MM-DD → napi lista minden csatornára; a Spíler X csatornái „spilerx1”…„spilerx8”.
 * Az idő (broadcastTime) budapesti helyi idő, zóna nélkül. Élőben mérve (12-14): kb. 6 napra előre van műsor.
 * Nem készül belőle önálló esemény, csak a hivatalos meccsekhez párosul közvetítésként.
 */
export interface Tv2PlayEpg {
  epgId: string;
  broadcastTime: string;
  title: string;
  titlePart?: string | null;
  length?: number | null;
  live?: boolean;
  epgChannel: string;
}

const CHANNEL = /^spilerx(\d+)$/;
/** A 24 órás „Premier League TV” és hasonló sáv nem meccs. */
const NOT_MATCH = /Premier League TV|La ?Liga TV|Liverpool TV/i;

export const tv2PlayChannelName = (n: string): string => `Spíler X${n}`;
export const isTv2PlayChannel = (channel: string): boolean => /^Spíler X\d+$/.test(channel);

export function parseTv2Play(rows: unknown): TvProgram[] {
  if (!Array.isArray(rows)) throw new SourceFormatError('porthu', 'tv2play: nem lista');
  const out: TvProgram[] = [];
  for (const r of rows as Tv2PlayEpg[]) {
    const m = CHANNEL.exec(r.epgChannel ?? '');
    if (!m || !r.broadcastTime || !r.title) continue;
    if (NOT_MATCH.test(r.title) || NOT_MATCH.test(r.titlePart ?? '')) continue;
    const [date, time] = r.broadcastTime.split('T') as [string, string];
    const start = budapestLocalToUtc(date, time.slice(0, 5));
    const len = typeof r.length === 'number' && r.length > 0 && r.length < 600 ? r.length : 120;
    // „LEE-FUL Leeds United - Fulham”: az elején álló rövidítés nem kell.
    const episode = (r.titlePart ?? '').replace(/^[A-Z0-9]{2,4}-[A-Z0-9]{2,4}\s+/, '').trim() || null;
    out.push({
      id: `tv2play:${r.epgId}`,
      channelId: r.epgChannel,
      channel: tv2PlayChannelName(m[1]!),
      // A port.hu-s osztályozó a „Labdarúgás” előtagból ismeri fel a focit.
      title: `Labdarúgás: ${r.title.trim()}`,
      episode,
      start,
      end: new Date(Date.parse(start) + len * 60000).toISOString(),
      live: r.live !== false,
      repeat: r.live === false,
      url: 'https://tv2play.hu/spiler_extra',
    });
  }
  return out;
}

/** Napi lekérés; 7 nap = 7 alkérés, ezért csak a foci-csoport (F) futásaiban kérjük. */
export async function fetchTv2PlayPrograms(ctx: FetchContext, days = 7): Promise<TvProgram[]> {
  const from = budapestDate(ctx.now);
  const all: TvProgram[] = [];
  for (let i = 0; i < days; i++) {
    const rows = await fetchJson<unknown>(ctx, `https://tv2play.hu/api/epg/data?date=${addDays(from, i)}`);
    // Ahol még nincs műsor, üres listát ad: ott nem kérünk tovább.
    if (Array.isArray(rows) && rows.length === 0) break;
    all.push(...parseTv2Play(rows));
  }
  return all;
}
