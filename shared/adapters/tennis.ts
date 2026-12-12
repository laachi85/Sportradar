import type { SourceId, SportEvent } from '../types';
import { type Adapter, type FetchContext, SourceFormatError, dayEvent, fetchJson, timedEvent, normalizeName } from './common';

interface EspnTennisEvent {
  id: string;
  name: string;
  date: string;
  endDate?: string;
  major?: boolean | null;
  venue?: { displayName?: string; address?: { city?: string; country?: string } };
  status?: { type?: { state?: string; name?: string } };
  groupings?: { grouping?: { displayName?: string }; competitions?: EspnTennisMatch[] }[];
}
interface EspnTennisMatch {
  id: string;
  date: string;
  timeValid?: boolean;
  status?: { type?: { state?: string; name?: string } };
  venue?: { fullName?: string; court?: string };
  round?: { displayName?: string };
  competitors?: {
    athlete?: { displayName?: string; flag?: { alt?: string } };
    roster?: { displayName?: string; athletes?: { displayName?: string; flag?: { alt?: string } }[] };
  }[];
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

export function roundHu(r: string | undefined): string | null {
  if (!r) return null;
  if (/qualif/i.test(r)) return 'selejtező';
  if (/^final$/i.test(r)) return 'döntő';
  if (/^semifinal/i.test(r)) return 'elődöntő';
  if (/^quarterfinal/i.test(r)) return 'negyeddöntő';
  const n = /^Round (\d+)$/i.exec(r);
  if (n) return `${n[1]}. forduló`;
  const of = /^Round of (\d+)$/i.exec(r);
  if (of) return `legjobb ${of[1]}`;
  return null;
}

/** Meccs-azonosító: a torna azonosítója + „:m:” + meccs. A felület ebből tudja, melyik tornához tartozik. */
export const MATCH_SEP = ':m:';
/** „Centre Court, Reggio Calabria, Italy” → város és ország; a pálya neve nem helyszín. */
const vParts = (v: string | undefined) => (v ?? '').split(',').map((x) => x.trim()).filter(Boolean);
const matchCity = (v: string | undefined): string | null => { const p = vParts(v); return (p.length >= 3 ? p[p.length - 2] : p[0]) ?? null; };
const matchCountry = (v: string | undefined): string | null => { const p = vParts(v); return p.length >= 3 ? p[p.length - 1]! : null; };
/** Az idősínre kerülő egyes körök. */
const LATE = new Set(['negyeddöntő', 'elődöntő', 'döntő']);

function sideName(c: NonNullable<EspnTennisMatch['competitors']>[number]): { name: string; countries: string[] } {
  if (c.athlete?.displayName) return { name: c.athlete.displayName, countries: c.athlete.flag?.alt ? [c.athlete.flag.alt] : [] };
  const as = c.roster?.athletes ?? [];
  if (as.length) return { name: as.map((a) => a.displayName ?? '?').join(' / '), countries: as.flatMap((a) => (a.flag?.alt ? [a.flag.alt] : [])) };
  return { name: c.roster?.displayName ?? '', countries: [] };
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
      const out: SportEvent[] = [];
      for (const e of sb.events) {
        const major = e.major === true;
        for (const g of e.groupings ?? []) {
          const doubles = /Doubles/i.test(g.grouping?.displayName ?? '');
          for (const c of g.competitions ?? []) {
            // Csak a kiírt kezdési idő számít; a „TBD” időpontot nem találjuk ki.
            if (!c.timeValid || !c.date) continue;
            const sides = (c.competitors ?? []).map(sideName);
            if (sides.length !== 2 || sides.some((x) => !x.name)) continue;
            const round = roundHu(c.round?.displayName);
            const hun = sides.some((x) => x.countries.includes('Hungary'));
            const st = c.status?.type?.state;
            out.push(
              timedEvent(
                {
                  id: `${source}:${e.id}${MATCH_SEP}${c.id}`,
                  sport: 'tennis',
                  series: major ? 'grand-slam' : tour,
                  // 23:10 Laachi: a torna és a kör nem helyszín → a név előtagja („Torna · kör: A – B”), a cím alatt jelenik meg.
                  name: `${[e.name, round ? (doubles ? `páros ${round}` : round) : doubles ? 'páros' : null].filter(Boolean).join(' · ')}: ${sides[0]!.name} – ${sides[1]!.name}`,
                  start: c.date,
                  end: null,
                  // Meccsnél a város a beszédes hely (a „Centre Court” nem az).
                  venue: e.venue?.address?.city ?? matchCity(e.venue?.displayName),
                  country: e.venue?.address?.country ?? matchCountry(e.venue?.displayName),
                  participants: sides.map((x) => ({ name: x.name, country: x.countries[0] })),
                  status: st === 'in' ? 'live' : st === 'post' ? 'finished' : null,
                  // 22:36 Laachi: az idősínen az egyes negyeddöntőtől minden meccs, előtte csak a magyar játékosé.
                  featured: hun || (!doubles && LATE.has(round ?? '')),
                  source,
                  sourceUrl: `https://www.espn.com/tennis/schedule/_/type/${tour}`,
                  fetchedAt,
                  assumeMinutes: 120,
                },
                ctx.now,
              ),
            );
          }
        }
      }
      return out.concat(sb.events.map((e) => {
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
            venue: e.venue?.address?.city ?? matchCity(e.venue?.displayName),
            country: e.venue?.address?.country ?? matchCountry(e.venue?.displayName),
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
      }));
    },
  };
}

export const espnAtp = makeTennisAdapter('atp');
export const espnWta = makeTennisAdapter('wta');
