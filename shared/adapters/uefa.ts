import { huStage, withStage } from '../stage';
import type { EventStatus, SportEvent } from '../types';
import { type Adapter, type FetchContext, SourceFormatError, fetchJson, timedEvent } from './common';

/**
 * UEFA hivatalos meccs-API (match.uefa.com/v5/matches): azokra a sorozatokra, amelyeket az ESPN nem ad.
 * 27 = Futsal Bajnokok Ligája, 28 = Női Bajnokok Ligája. Élő próba 2026-12-12.
 */
export interface UefaMatch {
  id: string;
  status?: string;
  kickOffTime?: { dateTime?: string };
  round?: { metaData?: { name?: string } };
  matchday?: { sequenceNumber?: string; type?: string };
  group?: { metaData?: { groupName?: string } };
  leg?: { number?: number };
  homeTeam?: { internationalName?: string; countryCode?: string; logoUrl?: string; mediumLogoUrl?: string; isPlaceHolder?: boolean };
  awayTeam?: { internationalName?: string; countryCode?: string; logoUrl?: string; mediumLogoUrl?: string; isPlaceHolder?: boolean };
  stadium?: { countryCode?: string; translations?: { name?: { EN?: string } }; city?: { translations?: { name?: { EN?: string } } } };
}

export const UEFA_COMPETITIONS = [
  { id: 28, series: 'uwcl', name: 'Női BL', minutes: 115 },
  { id: 27, series: 'futsal-cl', name: 'Futsal BL', minutes: 90 },
];

const ROUND_HU: Record<string, string> = {
  'League Phase': 'ligaszakasz', 'Group Stage': 'csoportkör', 'Main round': 'főkör', 'Elite round': 'elitkör', 'Round of 16': 'nyolcaddöntő',
  'Quarter-finals': 'negyeddöntő', 'Semi-finals': 'elődöntő', Final: 'döntő', 'Knockout round play-offs': 'kieséses rájátszás', 'Third place': 'bronzmeccs',
};

const STATUS: Record<string, EventStatus> = { FINISHED: 'finished', LIVE: 'live', UPCOMING: 'upcoming', POSTPONED: 'postponed', CANCELLED: 'cancelled' };

/** UEFA-idény: a 2026/27-es idény seasonYear értéke 2027 (július után vált). */
export const uefaSeasonYear = (now: Date) => (now.getUTCMonth() >= 6 ? now.getUTCFullYear() + 1 : now.getUTCFullYear());

export function uefaStage(m: UefaMatch): string {
  const round = m.round?.metaData?.name;
  const group = m.group?.metaData?.groupName;
  const md = m.matchday?.type === 'MATCHDAY' && /^(league phase|group stage|main round)$/i.test(round ?? '') ? Number(m.matchday.sequenceNumber) || null : null;
  return huStage(round, group && !/^league$/i.test(group) ? group : null, md, m.leg?.number ? `${m.leg.number}st leg` : null);
}

export function uefaEvent(m: UefaMatch, c: (typeof UEFA_COMPETITIONS)[number], now: Date, fetchedAt: string): SportEvent | null {
  const start = m.kickOffTime?.dateTime;
  const home = m.homeTeam?.internationalName;
  const away = m.awayTeam?.internationalName;
  if (!start || !home || !away) return null;
  const round = m.round?.metaData?.name;
  const roundHu = round ? (ROUND_HU[round] ?? round.toLowerCase()) : '';
  const stadium = m.stadium?.translations?.name?.EN ?? null;
  const city = m.stadium?.city?.translations?.name?.EN ?? null;
  return timedEvent(
    {
      id: `uefa:${m.id}`,
      sport: 'soccer',
      series: c.series,
      // „Ligaszakasz, 6. forduló”, „Csoportkör, B csoport”, „Nyolcaddöntő, visszavágó”
      name: withStage(null, uefaStage(m), `${home} – ${away}`),
      start,
      end: null,
      venue: [stadium, city].filter(Boolean).join(', ') || null,
      country: m.stadium?.countryCode ?? null,
      participants: [m.homeTeam!, m.awayTeam!].map((t) => ({ name: t.internationalName!, country: t.countryCode, logo: t.isPlaceHolder ? undefined : (t.mediumLogoUrl ?? t.logoUrl) })),
      status: STATUS[m.status ?? ''] ?? null,
      featured: roundHu === 'döntő' || m.homeTeam?.countryCode === 'HUN' || m.awayTeam?.countryCode === 'HUN',
      source: 'uefa',
      sourceUrl: `https://www.uefa.com/match/${m.id}/`,
      fetchedAt,
      assumeMinutes: c.minutes,
      dedupeKey: `uefa|${m.id}`,
    },
    now,
  );
}

export const uefa: Adapter = {
  source: 'uefa',
  label: 'UEFA (Női BL, Futsal BL)',
  async run(ctx: FetchContext): Promise<SportEvent[]> {
    const fetchedAt = ctx.now.toISOString();
    const from = new Date(ctx.now.getTime() - 3 * 86400_000).toISOString().slice(0, 10);
    const to = new Date(ctx.now.getTime() + 60 * 86400_000).toISOString().slice(0, 10);
    const season = uefaSeasonYear(ctx.now);
    const out: SportEvent[] = [];
    let answered = 0;
    for (const c of UEFA_COMPETITIONS) {
      const list = await fetchJson<UefaMatch[]>(
        ctx,
        `https://match.uefa.com/v5/matches?competitionId=${c.id}&seasonYear=${season}&fromDate=${from}&toDate=${to}&limit=100&offset=0&order=ASC`,
      );
      if (!Array.isArray(list)) continue;
      answered++;
      for (const m of list) {
        const e = uefaEvent(m, c, ctx.now, fetchedAt);
        if (e) out.push(e);
      }
    }
    if (!answered) throw new SourceFormatError('uefa', 'nincs meccslista');
    return out;
  },
};
