import type { SourceId, SportEvent } from '../types';
import { type Adapter, type FetchContext, SourceFormatError, dayEvent, fetchJson, normalizeName } from './common';

interface EspnTennisEvent {
  id: string;
  name: string;
  date: string;
  endDate?: string;
  major?: boolean | null;
  venue?: { displayName?: string; address?: { city?: string; country?: string } };
  status?: { type?: { state?: string; name?: string } };
}
interface EspnTennisScoreboard {
  events?: EspnTennisEvent[];
}

/** Az ESPN tenisznapjai amerikai keleti parti éjfélhez igazodnak (05:00Z), ezért abban a zónában vesszük a napot. */
const etDate = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/New_York',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

function ymd(d: Date): string {
  return d.toISOString().slice(0, 10).replaceAll('-', '');
}

function makeTennisAdapter(tour: 'atp' | 'wta'): Adapter {
  const source: SourceId = tour === 'atp' ? 'espn-atp' : 'espn-wta';
  return {
    source,
    label: `${tour.toUpperCase()} tornanaptár (ESPN)`,
    async run(ctx: FetchContext): Promise<SportEvent[]> {
      const fetchedAt = ctx.now.toISOString();
      const from = new Date(ctx.now.getTime() - 14 * 86400_000);
      const to = new Date(ctx.now.getTime() + 150 * 86400_000);
      const sb = await fetchJson<EspnTennisScoreboard>(
        ctx,
        `https://site.api.espn.com/apis/site/v2/sports/tennis/${tour}/scoreboard?dates=${ymd(from)}-${ymd(to)}`,
      );
      if (!Array.isArray(sb.events)) throw new SourceFormatError(source, 'nincs events');
      return sb.events.map((e) => {
        const startDate = etDate.format(new Date(e.date));
        const endDate = e.endDate ? etDate.format(new Date(e.endDate)) : startDate;
        const major = e.major === true;
        const state = e.status?.type?.state;
        return dayEvent(
          {
            id: `${source}:${e.id}`,
            sport: 'tennis',
            series: major ? 'grand-slam' : tour,
            name: e.name,
            startDate,
            endDate,
            venue: e.venue?.displayName ?? e.venue?.address?.city ?? null,
            country: e.venue?.address?.country ?? null,
            featured: major,
            status: state === 'post' ? 'finished' : null,
            source,
            sourceUrl: `https://www.espn.com/tennis/schedule/_/type/${tour}`,
            fetchedAt,
            // A Grand Slam az ATP- és WTA-listában is szerepel: egyszer mutatjuk.
            dedupeKey: major ? `tennis|slam|${normalizeName(e.name)}|${startDate.slice(0, 4)}` : `${source}:${e.id}`,
          },
          ctx.now,
        );
      });
    },
  };
}

export const espnAtp = makeTennisAdapter('atp');
export const espnWta = makeTennisAdapter('wta');
