import type { SportEvent } from '../types';
import { type Adapter, type FetchContext, SourceFormatError, dayEvent, timedEvent } from './common';
import { addDays, budapestDate, parseFisDateRange } from '../time';

export type FisSector = 'AL' | 'CC' | 'JP' | 'NK' | 'FS' | 'SB';

const SECTOR: Record<FisSector, { series: string; hu: string }> = {
  AL: { series: 'fis-al', hu: 'Alpesi sí' },
  CC: { series: 'fis-cc', hu: 'Sífutás' },
  JP: { series: 'fis-jp', hu: 'Síugrás' },
  NK: { series: 'fis-nk', hu: 'Északi összetett' },
  FS: { series: 'fis-fs', hu: 'Freestyle sí' },
  SB: { series: 'fis-sb', hu: 'Snowboard' },
};

/** Versenyszám-nevek magyarul; ami nincs a listában, angolul marad (nem találunk ki fordítást). */
const DISCIPLINE_HU: [RegExp, string][] = [
  [/^Downhill$/i, 'lesiklás'],
  [/^Super G$/i, 'szuper-G'],
  [/^Giant Slalom$/i, 'óriás-műlesiklás'],
  [/^Slalom$/i, 'műlesiklás'],
  [/^(Alpine|Team) Combined$/i, 'kombináció'],
  [/^Parallel Giant Slalom/i, 'párhuzamos óriás-műlesiklás'],
  [/^Parallel Slalom/i, 'párhuzamos műlesiklás'],
  [/^Parallel/i, 'párhuzamos verseny'],
  [/^Big Air/i, 'big air'],
  [/^Slopestyle/i, 'slopestyle'],
  [/^Halfpipe/i, 'félcső'],
  [/^Dual Moguls/i, 'páros mogul'],
  [/^Moguls/i, 'mogul'],
  [/^Aerials/i, 'akrobatika'],
  [/^Ski Cross/i, 'skicross'],
  [/^Snowboard Cross/i, 'snowboard cross'],
  [/Sprint Qualification/i, 'sprint selejtező'],
  [/Team Sprint/i, 'csapatsprint'],
  [/Sprint/i, 'sprint'],
  [/Mass Start/i, 'tömegrajtos verseny'],
  [/Interval Start/i, 'egyéni indítású verseny'],
  [/Pursuit/i, 'üldözéses verseny'],
  [/Skiathlon/i, 'skiatlon'],
  [/Relay/i, 'váltó'],
  [/Large Hill/i, 'nagysánc'],
  [/Normal Hill/i, 'normálsánc'],
  [/Flying Hill/i, 'sírepülés'],
  [/Gundersen/i, 'Gundersen'],
];

export function disciplineHu(ev: string): string {
  const clean = ev.replace(/\s+/g, ' ').trim();
  for (const [re, hu] of DISCIPLINE_HU) if (re.test(clean)) return hu;
  return clean;
}

const GENDER_HU: Record<string, string> = { Men: 'férfi', Women: 'női', Mixed: 'vegyes' };

export interface FisCalendarRow {
  eventId: string;
  startDate: string;
  endDate: string;
  place: string;
  country: string | null;
  category: string;
  cancelled: boolean;
}

/** A FIS naptároldal soraiból kiolvassa az állomásokat. Csak a szöveges cellákat használjuk. */
export function parseFisCalendarHtml(html: string): FisCalendarRow[] {
  const parts = html.split('<div class="table-row reset-padding"').slice(1);
  const rows: FisCalendarRow[] = [];
  for (const p of parts) {
    const id = /^[^>]*\bid="(\d+)"/.exec(p)?.[1];
    const dateText = /target="_self">\s*(\d{1,2}[^<]*\d{4})\s*<\/a>/.exec(p)?.[1];
    const place = /<span class="bold clip-xs">([^<]+)<\/span>/.exec(p)?.[1];
    const country = /country__name-short">([A-Z]{3})</.exec(p)?.[1] ?? null;
    const category = /<span class="gray clip">([^<]+)<\/span>/.exec(p)?.[1] ?? '';
    if (!id || !dateText || !place) continue;
    const range = parseFisDateRange(dateText);
    if (!range) continue;
    const cancelled = /status__item_selected"\s+title="Cancelled"/.test(p);
    rows.push({
      eventId: id,
      startDate: range.start,
      endDate: range.end,
      place: decodeEntities(place.trim()),
      country,
      category: decodeEntities(category.trim()),
      cancelled,
    });
  }
  return rows;
}

function decodeEntities(s: string): string {
  return s
    .replace(/&amp;/g, '&')
    .replace(/&#0?39;|&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');
}

export interface IcsRace {
  uid: string;
  start: string;
  end: string | null;
  gender: string | null;
  event: string;
  location: string | null;
  url: string | null;
}

/** Egyszerű, a FIS-feedre szabott iCalendar-olvasó (sorösszevonással). */
export function parseIcs(text: string): IcsRace[] {
  const unfolded = text.replace(/\r?\n[ \t]/g, '');
  const blocks = unfolded.split('BEGIN:VEVENT').slice(1);
  const out: IcsRace[] = [];
  for (const b of blocks) {
    const body = b.split('END:VEVENT')[0] ?? '';
    const field = (name: string) => new RegExp(`^${name}(?:;[^:\\r\\n]*)?:(.*)$`, 'm').exec(body)?.[1]?.trim() ?? null;
    const uid = field('UID');
    const dtStart = field('DTSTART');
    if (!uid || !dtStart || !/Z$/.test(dtStart)) continue;
    const desc = (field('DESCRIPTION') ?? '').replace(/\\n/g, '\n');
    const gender = /Gender:\s*([A-Za-z]+)/.exec(desc)?.[1] ?? null;
    const ev = /Event:\s*([^\n\\]+)/.exec(desc)?.[1]?.trim() ?? '';
    const url = /(https:\/\/www\.fis-ski\.com\/DB\/general\/results\.html\S*)/.exec(desc)?.[1] ?? null;
    const dtEnd = field('DTEND');
    out.push({
      uid,
      start: icsToIso(dtStart),
      end: dtEnd && /Z$/.test(dtEnd) ? icsToIso(dtEnd) : null,
      gender,
      event: ev,
      location: field('LOCATION'),
      url,
    });
  }
  return out;
}

function icsToIso(v: string): string {
  const m = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z$/.exec(v);
  if (!m) throw new Error(`Hibás ICS időpont: ${v}`);
  return `${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6]}.000Z`;
}

function seasonCode(now: Date): number {
  // A FIS-szezon júliustól júniusig tart, a kódja a záró év.
  return now.getUTCMonth() >= 6 ? now.getUTCFullYear() + 1 : now.getUTCFullYear();
}

/** Ennyi napon belüli állomásoknál kérjük le a futamonkénti pontos időket. */
// 22:55 Laachi: a Bormio (2 hét múlva) futamideje hiányzott. A FIS már közli; 10 helyett 18 napra előre kérjük le (+~4 lekérés az A csoportban).
const DETAIL_DAYS = 18;

export function makeFisAdapter(sector: FisSector): Adapter {
  const def = SECTOR[sector];
  return {
    source: 'fis',
    label: `${def.hu} Világkupa (FIS)`,
    async run(ctx: FetchContext): Promise<SportEvent[]> {
      const fetchedAt = ctx.now.toISOString();
      const season = seasonCode(ctx.now);
      const html = await ctx.fetchText(
        `https://www.fis-ski.com/DB/general/calendar-results.html?sectorcode=${sector}&seasoncode=${season}&categorycode=WC`,
      );
      const rows = parseFisCalendarHtml(html);
      if (rows.length === 0) throw new SourceFormatError('fis', `${sector}: nem találtam állomást`);
      const today = budapestDate(ctx.now);
      const detailUntil = addDays(today, DETAIL_DAYS);
      const out: SportEvent[] = [];
      for (const r of rows) {
        const eventUrl = `https://www.fis-ski.com/DB/general/event-details.html?sectorcode=${sector}&eventid=${r.eventId}&seasoncode=${season}`;
        if (!r.cancelled && r.endDate >= today && r.startDate <= detailUntil) {
          try {
            const ics = await ctx.fetchText(
              `https://www.fis-ski.com/DB/services/public/icalendar-feed-fis-events.html?seasoncode=${season}&sectorcode=${sector}&eventid=${r.eventId}`,
            );
            const races = parseIcs(ics).filter((x) => !/training/i.test(x.event));
            if (races.length > 0) {
              for (const race of races) {
                const g = race.gender ? GENDER_HU[race.gender] ?? race.gender : null;
                const what = [g, disciplineHu(race.event)].filter(Boolean).join(' ');
                out.push(
                  timedEvent(
                    {
                      id: `fis:${race.uid}`,
                      sport: 'winter',
                      series: def.series,
                      name: `${r.place}: ${what}`,
                      start: race.start,
                      // A FIS-feed végidőpontja csak becslés (+4 óra), ezért nem tároljuk.
                      end: null,
                      assumeMinutes: 120,
                      venue: r.place,
                      country: r.country,
                      source: 'fis',
                      sourceUrl: race.url ?? eventUrl,
                      fetchedAt,
                    },
                    ctx.now,
                  ),
                );
              }
              continue;
            }
          } catch {
            // Ha a futamidők nem jönnek le, az állomás napra pontosan így is látszik.
          }
        }
        out.push(
          dayEvent(
            {
              id: `fis:${sector}:${r.eventId}`,
              sport: 'winter',
              series: def.series,
              name: r.place,
              startDate: r.startDate,
              endDate: r.endDate,
              venue: r.place,
              country: r.country,
              status: r.cancelled ? 'cancelled' : null,
              source: 'fis',
              sourceUrl: eventUrl,
              fetchedAt,
            },
            ctx.now,
          ),
        );
      }
      return out;
    },
  };
}
