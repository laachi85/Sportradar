import type { SportEvent } from '../types';
import { type Adapter, type FetchContext, SourceFormatError, dayEvent, fetchJson, timedEvent } from './common';
import { budapestDate } from '../time';

/** F1 szakaszok, amelyeket a naptárba teszünk (edzéseket nem, hogy ne legyen zsúfolt). */
type SessionKind = 'sprint-quali' | 'sprint' | 'quali' | 'race';

const SESSION_LABEL: Record<SessionKind, string> = {
  'sprint-quali': 'Sprint-időmérő',
  sprint: 'Sprintfutam',
  quali: 'Időmérő',
  race: 'Futam',
};

/** Csak az „élő” állapot becsléséhez; végidőként nem jelenik meg. */
const SESSION_MINUTES: Record<SessionKind, number> = {
  'sprint-quali': 45,
  sprint: 60,
  quali: 60,
  race: 120,
};

export function f1DedupeKey(kind: SessionKind | 'weekend', startIso: string): string {
  return `f1|${kind}|${budapestDate(startIso)}`;
}

const GP_HU: Record<string, string> = {
  'Abu Dhabi': 'Abu-dzabi',
  Australian: 'Ausztrál',
  Austrian: 'Osztrák',
  Azerbaijan: 'Azeri',
  Bahrain: 'Bahreini',
  Belgian: 'Belga',
  British: 'Brit',
  Canadian: 'Kanadai',
  Chinese: 'Kínai',
  Dutch: 'Holland',
  'Emilia Romagna': 'Emilia-romagnai',
  Hungarian: 'Magyar',
  Italian: 'Olasz',
  Japanese: 'Japán',
  'Las Vegas': 'Las Vegas-i',
  'Mexico City': 'Mexikóvárosi',
  Miami: 'Miami',
  Monaco: 'Monacói',
  Portuguese: 'Portugál',
  Qatar: 'Katari',
  'São Paulo': 'São Pauló-i',
  'Saudi Arabian': 'Szaúd-arábiai',
  Singapore: 'Szingapúri',
  Spanish: 'Spanyol',
  Barcelona: 'Barcelonai',
  Madrid: 'Madridi',
  Turkish: 'Török',
  'United States': 'Amerikai',
};

/**
 * „Gulf Air Bahrain Grand Prix” → „Bahreini Nagydíj”. A szponzornév így kiesik.
 * Ismeretlen nagydíjnál az eredeti név marad, hogy ne találjunk ki semmit.
 */
export function gpNameHu(label: string): string {
  const t = label.trim();
  let best: string | null = null;
  for (const key of Object.keys(GP_HU)) {
    if (t.endsWith(`${key} Grand Prix`) && (!best || key.length > best.length)) best = key;
  }
  return best ? `${GP_HU[best]} Nagydíj` : t;
}

interface EspnCalendarEntry {
  label: string;
  startDate: string;
  endDate: string;
  event?: { $ref?: string };
}
interface EspnScoreboard {
  leagues?: { calendar?: EspnCalendarEntry[] }[];
}
interface EspnCoreEvent {
  id: string;
  name: string;
  date: string;
  endDate: string;
  competitions?: { id: string; date: string; type?: { abbreviation?: string } }[];
  circuit?: { $ref?: string };
}
interface EspnCircuit {
  fullName?: string;
  address?: { city?: string; country?: string };
}

const ESPN_SESSION: Record<string, SessionKind> = { SS: 'sprint-quali', SR: 'sprint', Qual: 'quali', Race: 'race' };

function eventIdFromRef(ref: string | undefined): string | null {
  const m = ref ? /events\/(\d+)/.exec(ref) : null;
  return m ? m[1]! : null;
}

/** Az ESPN a naptárat egyben adja; a szakaszok pontos idejét csak a közeli nagydíjaknál kérjük le. */
export const espnF1: Adapter = {
  source: 'espn-f1',
  label: 'Forma–1 naptár és szakaszidők (ESPN)',
  async run(ctx: FetchContext): Promise<SportEvent[]> {
    const fetchedAt = ctx.now.toISOString();
    const year = ctx.now.getUTCFullYear();
    const years = [year, year + 1];
    const entries: EspnCalendarEntry[] = [];
    for (const y of years) {
      try {
        const sb = await fetchJson<EspnScoreboard>(
          ctx,
          `https://site.api.espn.com/apis/site/v2/sports/racing/f1/scoreboard?dates=${y}`,
        );
        const cal = sb.leagues?.[0]?.calendar;
        if (!Array.isArray(cal)) throw new SourceFormatError('espn-f1', 'nincs calendar');
        for (const c of cal) if (!entries.some((e) => e.event?.$ref === c.event?.$ref)) entries.push(c);
      } catch (e) {
        // A következő évi naptár hiánya nem hiba; az aktuális évé igen.
        if (y === year) throw e;
      }
    }

    const out: SportEvent[] = [];
    const horizon = ctx.now.getTime() + 45 * 86400_000;
    let detailBudget = 4;
    for (const c of entries) {
      const id = eventIdFromRef(c.event?.$ref);
      if (!id) continue;
      const startTs = Date.parse(c.startDate);
      const endTs = Date.parse(c.endDate);
      const gpName = gpNameHu(c.label);
      const wantDetail = endTs >= ctx.now.getTime() - 86400_000 && startTs <= horizon && detailBudget > 0;
      if (wantDetail) {
        detailBudget--;
        try {
          const ev = await fetchJson<EspnCoreEvent>(
            ctx,
            `https://sports.core.api.espn.com/v2/sports/racing/leagues/f1/events/${id}?lang=en&region=us`,
          );
          let venue: string | null = null;
          let country: string | null = null;
          if (ev.circuit?.$ref) {
            try {
              const circ = await fetchJson<EspnCircuit>(ctx, ev.circuit.$ref.replace(/^http:/, 'https:'));
              venue = circ.fullName ?? null;
              country = circ.address?.country ?? null;
            } catch {
              /* a helyszín nem kötelező */
            }
          }
          const sessions = (ev.competitions ?? [])
            .map((comp) => ({ comp, kind: ESPN_SESSION[comp.type?.abbreviation ?? ''] }))
            .filter((x): x is { comp: (typeof x)['comp']; kind: SessionKind } => !!x.kind);
          if (sessions.length > 0) {
            for (const { comp, kind } of sessions) {
              out.push(
                timedEvent(
                  {
                    id: `espn-f1:${comp.id}`,
                    sport: 'motorsport',
                    series: 'f1',
                    name: `${gpName} – ${SESSION_LABEL[kind]}`,
                    start: comp.date,
                    end: null,
                    assumeMinutes: SESSION_MINUTES[kind],
                    venue,
                    country,
                    featured: kind === 'race',
                    source: 'espn-f1',
                    sourceUrl: `https://www.espn.com/f1/race/_/id/${id}`,
                    fetchedAt,
                    dedupeKey: f1DedupeKey(kind, comp.date),
                  },
                  ctx.now,
                ),
              );
            }
            continue;
          }
        } catch {
          // A részletek hiánya nem hiba: a hétvégét napra pontosan így is megmutatjuk.
        }
      }
      out.push(
        dayEvent(
          {
            id: `espn-f1:${id}`,
            sport: 'motorsport',
            series: 'f1',
            name: gpName,
            startDate: budapestDate(c.startDate),
            endDate: budapestDate(c.endDate),
            featured: true,
            source: 'espn-f1',
            sourceUrl: `https://www.espn.com/f1/race/_/id/${id}`,
            fetchedAt,
            dedupeKey: `f1|weekend|${budapestDate(c.endDate)}`,
          },
          ctx.now,
        ),
      );
    }
    return out;
  },
};

interface JolpicaSession {
  date: string;
  time?: string;
}
interface JolpicaRace {
  season: string;
  round: string;
  raceName: string;
  date: string;
  time?: string;
  url?: string;
  Circuit: { circuitName: string; Location: { locality: string; country: string } };
  Qualifying?: JolpicaSession;
  Sprint?: JolpicaSession;
  SprintQualifying?: JolpicaSession;
  SprintShootout?: JolpicaSession;
}
interface JolpicaResponse {
  MRData?: { RaceTable?: { season: string; Races: JolpicaRace[] } };
}

/** Jolpica (Ergast-utód): ha az adott évre már van naptár, pontos szakaszidőket ad. */
export const jolpicaF1: Adapter = {
  source: 'jolpica',
  label: 'Forma–1 hivatalos menetrend (Jolpica)',
  async run(ctx: FetchContext): Promise<SportEvent[]> {
    const fetchedAt = ctx.now.toISOString();
    const year = ctx.now.getUTCFullYear();
    const out: SportEvent[] = [];
    for (const y of [year, year + 1]) {
      let races: JolpicaRace[];
      try {
        const data = await fetchJson<JolpicaResponse>(ctx, `https://api.jolpi.ca/ergast/f1/${y}.json`);
        const r = data.MRData?.RaceTable?.Races;
        if (!Array.isArray(r)) throw new SourceFormatError('jolpica', 'nincs RaceTable');
        races = r;
      } catch (e) {
        if (y === year) throw e;
        continue;
      }
      for (const r of races) {
        const base = {
          sport: 'motorsport' as const,
          series: 'f1',
          venue: r.Circuit.circuitName,
          country: r.Circuit.Location.country,
          source: 'jolpica' as const,
          sourceUrl: r.url ?? null,
          fetchedAt,
        };
        const sessions: [SessionKind, JolpicaSession | undefined][] = [
          ['sprint-quali', r.SprintQualifying ?? r.SprintShootout],
          ['sprint', r.Sprint],
          ['quali', r.Qualifying],
          ['race', { date: r.date, time: r.time }],
        ];
        for (const [kind, s] of sessions) {
          if (!s?.time) continue;
          const start = `${s.date}T${s.time}`;
          out.push(
            timedEvent(
              {
                ...base,
                id: `jolpica:${r.season}:${r.round}:${kind}`,
                name: `${gpNameHu(r.raceName)} – ${SESSION_LABEL[kind]}`,
                start,
                end: null,
                assumeMinutes: SESSION_MINUTES[kind],
                featured: kind === 'race',
                dedupeKey: f1DedupeKey(kind, start),
              },
              ctx.now,
            ),
          );
        }
      }
    }
    return out;
  },
};
