import type { SportEvent } from '../types';
import { type Adapter, type FetchContext, SourceFormatError, dayEvent, fetchJson, timedEvent } from './common';
import { huCountryFromIoc } from '../ioc';

/** Meccs a hivatalos menetrendből (/fina/competitions/{id}/schedule). */
export interface WaScheduleItem {
  Name?: string;
  Date?: string;
  UtcDateTime?: string;
  PhaseName?: string;
  MatchNo?: number;
  SportCode?: string;
  DisciplineName?: string;
  ResultStatus?: string;
  TeamHomeCode?: string | null;
  TeamHomeName?: string | null;
  TeamAwayCode?: string | null;
  TeamAwayName?: string | null;
}

/** 23:28 Laachi: a vízilabdatornák meccsenkénti menetrendje (18 napra előre, futásonként legfeljebb ennyi torna). */
export const WA_SCHEDULE_DAYS = 18;
export const WA_SCHEDULE_MAX = 3;

const PHASE_HU: [RegExp, string][] = [
  [/^Group ([A-Z0-9]+)$/i, '$1 csoport'],
  [/quarter/i, 'negyeddöntő'],
  [/semi/i, 'elődöntő'],
  [/bronze|3rd/i, 'bronzmérkőzés'],
  [/^finals?$/i, 'döntő'],
  [/classification|placing|place/i, 'helyosztó'],
  [/cross/i, 'keresztjáték'],
];
export function phaseHu(p: string | undefined): string {
  const t = (p ?? '').trim();
  for (const [re, hu] of PHASE_HU) if (re.test(t)) return re.source.startsWith('^Group') ? t.replace(re, hu) : hu;
  return t;
}

/** Vízilabda-meccsek a torna alá („<torna>:m:<meccs>”), mint a teniszben. Csak kiírt csapatpár és időpont. */
export function waMatches(compId: number | string, compHu: string, items: WaScheduleItem[], venue: string | null, country: string | null, now: Date, fetchedAt: string): SportEvent[] {
  const out: SportEvent[] = [];
  for (const it of items) {
    if (it.SportCode && it.SportCode !== 'WP') continue;
    const sides = [[it.TeamHomeCode, it.TeamHomeName], [it.TeamAwayCode, it.TeamAwayName]] as const;
    if (!it.UtcDateTime || sides.some(([c, n]) => !n || n === '?' || !c)) continue;
    const names = sides.map(([c, n]) => huCountryFromIoc(c!) ?? n!);
    const hun = sides.some(([c]) => c === 'HUN');
    const ph = phaseHu(it.PhaseName);
    const late = /negyeddöntő|elődöntő|döntő|bronz/.test(ph);
    const res = (it.ResultStatus ?? '').toUpperCase();
    out.push(
      timedEvent(
        {
          id: `worldaquatics:${compId}:wp:m:${it.MatchNo ?? it.UtcDateTime}`,
          sport: 'waterpolo',
          series: 'wa-waterpolo',
          name: `${[compHu, ph].filter(Boolean).join(' · ')}: ${names[0]} – ${names[1]}`,
          start: `${it.UtcDateTime.replace(/Z$/, '')}Z`,
          end: null,
          venue,
          country,
          participants: sides.map(([c], i) => ({ name: names[i]!, country: c! })),
          status: res === 'OFFICIAL' ? 'finished' : res === 'LIVE' ? 'live' : null,
          // Mint a tenisznél: az idősínen a magyar meccs és a negyeddöntőtől minden; a többi a torna lapján.
          featured: hun || late,
          source: 'worldaquatics',
          sourceUrl: `https://www.worldaquatics.com/competitions/${compId}`,
          fetchedAt,
          assumeMinutes: 90,
        },
        now,
      ),
    );
  }
  return out;
}

/** „Women's Water Polo World Cup 2027, Division 1” → „Női vízilabda-vk, 1. divízió” (a torna rövid neve a meccsek alcímében). */
export function waCompHu(name: string): string {
  const g = /\bwomen/i.test(name) ? 'Női ' : /\bmen/i.test(name) ? 'Férfi ' : '';
  const kind = /world cup/i.test(name) ? 'vízilabda-vk' : /championships/i.test(name) ? 'vízilabda-vb' : /olympic/i.test(name) ? 'olimpiai vízilabdatorna' : 'vízilabdatorna';
  const div = /Division (\d+)/i.exec(name);
  const head = `${g}${kind}`;
  return cap(div ? `${head}, ${div[1]}. divízió` : head);
}
const cap = (x: string) => x.charAt(0).toUpperCase() + x.slice(1);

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
    let scheduled = 0;
    for (const c of data.content) {
      let wpEndOverride: string | null = null;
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
        const wpStart = startDate;
        const wpEnd = endDate < startDate ? startDate : endDate;
        const within = wpEnd >= isoDay(ctx.now) && wpStart <= isoDay(new Date(ctx.now.getTime() + WA_SCHEDULE_DAYS * 86400_000));
        if (within && scheduled < WA_SCHEDULE_MAX) {
          scheduled++;
          try {
            const items = await fetchJson<WaScheduleItem[]>(ctx, `https://api.worldaquatics.com/fina/competitions/${c.id}/schedule`);
            if (Array.isArray(items)) {
              const ms = waMatches(c.id, waCompHu(c.name), items, base.venue, base.country, ctx.now, fetchedAt);
              out.push(...ms);
              // A venueDateTo néha a záró nap éjfele (nem az utáni): a menetrend utolsó napja a mérvadó.
              const last = items.map((x) => x.Date ?? '').filter(Boolean).sort().at(-1);
              if (last && last > base.endDate) wpEndOverride = last;
            }
          } catch {
            // A menetrend hiánya nem hiba: a torna napra pontosan marad.
          }
        }
        out.push(
          dayEvent(
            {
              ...base,
              id: `worldaquatics:${c.id}:wp`,
              ...(wpEndOverride ? { endDate: wpEndOverride } : {}),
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
