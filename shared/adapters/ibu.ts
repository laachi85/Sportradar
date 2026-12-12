import type { SportEvent } from '../types';
import { budapestDate } from '../time';
import { type Adapter, type FetchContext, SourceFormatError, dayEvent, timedEvent } from './common';

/**
 * Az IBU hivatalos oldala (biathlonworld.com) a naptárlapon szerveroldalon kiírja a szezon
 * állomásait és az aktuális állomás futamait pontos rajtidővel (__NEXT_DATA__).
 */
const IBU_CALENDAR_URL = 'https://www.biathlonworld.com/calendar';

interface IbuEvent {
  EventId: string;
  StartDate: string;
  EndDate: string;
  FirstCompetitionDate?: string | null;
  Description: string;
  ShortDescription: string;
  Nat?: string | null;
  Level?: number;
}
interface IbuRace {
  RaceId: string;
  catId?: string;
  DisciplineId?: string;
  StartTime: string;
  Description: string;
  ScheduleStatus?: string;
}

const DISCIPLINE_HU: Record<string, string> = {
  SP: 'sprint',
  PU: 'üldözőverseny',
  MS: 'tömegrajtos verseny',
  IN: 'egyéni verseny',
  SI: 'rövidített egyéni verseny',
  RL: 'váltó',
  MX: 'vegyes váltó',
  SR: 'egyes vegyes váltó',
};

export function ibuRaceNameHu(r: IbuRace, place: string): string {
  const d = r.DisciplineId ?? '';
  const desc = r.Description;
  let kind = DISCIPLINE_HU[d];
  if (!kind) {
    if (/single mixed relay/i.test(desc)) kind = 'egyes vegyes váltó';
    else if (/mixed relay/i.test(desc)) kind = 'vegyes váltó';
    else if (/relay/i.test(desc)) kind = 'váltó';
    else if (/mass start/i.test(desc)) kind = 'tömegrajtos verseny';
    else if (/pursuit/i.test(desc)) kind = 'üldözőverseny';
    else if (/sprint/i.test(desc)) kind = 'sprint';
    else if (/individual/i.test(desc)) kind = 'egyéni verseny';
    else kind = desc;
  }
  const cat = r.catId ?? '';
  const gender = cat === 'SW' || /^women/i.test(desc) ? 'női ' : cat === 'SM' || /^men/i.test(desc) ? 'férfi ' : '';
  return `${place}: ${gender}${kind}`;
}

function parseNextData(html: string): { events: IbuEvent[]; races: IbuRace[]; selected: string | null } {
  const m = html.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/);
  if (!m) throw new SourceFormatError('ibu', 'nincs __NEXT_DATA__');
  const data = JSON.parse(m[1]!) as {
    props?: {
      pageProps?: {
        eventInitialState?: { events?: IbuEvent[]; selectedEvent?: IbuEvent | null };
        competitionsInitialState?: IbuRace[];
      };
    };
  };
  const pp = data.props?.pageProps;
  const events = pp?.eventInitialState?.events;
  if (!Array.isArray(events)) throw new SourceFormatError('ibu', 'nincs események listája');
  return {
    events,
    races: Array.isArray(pp?.competitionsInitialState) ? pp!.competitionsInitialState! : [],
    selected: pp?.eventInitialState?.selectedEvent?.EventId ?? null,
  };
}

/** Biatlon Világkupa és világbajnokság: állomások napra pontosan, az aktuális állomás futamai percre pontosan. */
export const ibu: Adapter = {
  source: 'ibu',
  label: 'Biatlon (IBU)',
  async run(ctx: FetchContext): Promise<SportEvent[]> {
    const fetchedAt = ctx.now.toISOString();
    const { events, races, selected } = parseNextData(await ctx.fetchText(IBU_CALENDAR_URL));
    const out: SportEvent[] = [];
    for (const e of events) {
      const place = e.ShortDescription.trim();
      const isChamp = /World Championships/i.test(e.Description);
      const series = isChamp ? 'ibu-ch' : 'ibu-wc';
      const own = e.EventId === selected ? races.filter((r) => r.RaceId.startsWith(e.EventId)) : [];
      if (own.length) {
        for (const r of own) {
          out.push(
            timedEvent(
              {
                id: `ibu:${r.RaceId}`,
                sport: 'biathlon',
                series,
                name: ibuRaceNameHu(r, place),
                start: r.StartTime,
                end: null,
                assumeMinutes: 75,
                venue: place,
                country: e.Nat ?? null,
                featured: isChamp,
                status: r.ScheduleStatus === 'CANCELLED' ? 'cancelled' : null,
                source: 'ibu',
                sourceUrl: IBU_CALENDAR_URL,
                fetchedAt,
              },
              ctx.now,
            ),
          );
        }
        continue;
      }
      const startDate = budapestDate(e.FirstCompetitionDate ?? e.StartDate);
      const endDate = budapestDate(e.EndDate);
      out.push(
        dayEvent(
          {
            id: `ibu:${e.EventId}`,
            sport: 'biathlon',
            series,
            name: isChamp ? `Biatlon-világbajnokság: ${place}` : `Biatlon Világkupa: ${place}`,
            startDate,
            endDate: endDate < startDate ? startDate : endDate,
            venue: place,
            country: e.Nat ?? null,
            featured: isChamp,
            source: 'ibu',
            sourceUrl: IBU_CALENDAR_URL,
            fetchedAt,
          },
          ctx.now,
        ),
      );
    }
    return out;
  },
};
