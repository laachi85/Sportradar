import type { EventStatus, SportEvent } from '../types';
import { type Adapter, type FetchContext, SourceFormatError, dayEvent, fetchJson, titleCase } from './common';

interface MotoGpEvent {
  id: string;
  name: string;
  kind: string;
  status: string;
  date_start: string;
  date_end: string;
  show_in_calendar?: boolean;
  circuit?: { name?: string; country?: string; city?: string } | null;
  url?: string | null;
}

const STATUS: Record<string, EventStatus> = {
  'NOT-STARTED': 'upcoming',
  CURRENT: 'live',
  FINISHED: 'finished',
  CANCELLED: 'cancelled',
  POSTPONED: 'postponed',
};

/** „GRAND PRIX OF SPAIN” → „Grand Prix of Spain”; teszteknél „Teszt: Sepang”. */
export function motoGpName(e: Pick<MotoGpEvent, 'name' | 'kind'>): string {
  const n = e.name.trim();
  if (e.kind === 'TEST') return `Teszt: ${titleCase(n.replace(/\s*TEST$/i, ''))}`;
  return titleCase(n.replace(/^MOTUL\s+/i, ''));
}

export const motoGp: Adapter = {
  source: 'motogp',
  label: 'MotoGP naptár (motogp.com)',
  async run(ctx: FetchContext): Promise<SportEvent[]> {
    const fetchedAt = ctx.now.toISOString();
    const year = ctx.now.getUTCFullYear();
    const out: SportEvent[] = [];
    for (const y of [year, year + 1]) {
      let list: MotoGpEvent[];
      try {
        list = await fetchJson<MotoGpEvent[]>(ctx, `https://api.motogp.pulselive.com/motogp/v1/events?seasonYear=${y}`);
        if (!Array.isArray(list)) throw new SourceFormatError('motogp', 'nem lista');
      } catch (e) {
        if (y === year) throw e; // a következő évi naptár hiánya nem hiba
        continue;
      }
      for (const e of list) {
        if (e.show_in_calendar === false) continue;
        // A dátum a pálya helyi napja („2027-03-05T08:00:00+07:00” → 2027-03-05).
        const startDate = e.date_start.slice(0, 10);
        const endDate = e.date_end.slice(0, 10);
        const status = STATUS[e.status];
        out.push(
          dayEvent(
            {
              id: `motogp:${e.id}`,
              sport: 'motorsport',
              series: 'motogp',
              name: motoGpName(e),
              startDate,
              endDate,
              venue: e.circuit?.name ?? null,
              country: e.circuit?.country ?? null,
              status: status === 'upcoming' || status === 'finished' ? null : (status ?? null),
              featured: false,
              source: 'motogp',
              sourceUrl: e.url ?? 'https://www.motogp.com/en/calendar',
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
