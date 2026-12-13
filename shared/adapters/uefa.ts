import { huStage, withStage } from '../stage';
import type { EventStatus, SportEvent } from '../types';
import { type Adapter, type FetchContext, SourceFormatError, dayEvent, fetchJson, timedEvent } from './common';

/**
 * UEFA hivatalos meccs-API (match.uefa.com/v5/matches): azokra a sorozatokra, amelyeket az ESPN nem ad.
 * 27 = Futsal Bajnokok Ligája, 28 = Női Bajnokok Ligája. Élő próba 2026-12-12.
 */
interface UefaTeam {
  internationalName?: string;
  countryCode?: string;
  logoUrl?: string;
  mediumLogoUrl?: string;
  isPlaceHolder?: boolean;
  /** NATIONAL = válogatott: a logó helyett a saját zászlónk (a UEFA „logója” itt négyzetes zászlókép). */
  typeTeam?: string;
}

export interface UefaMatch {
  id: string;
  status?: string;
  /** Időpont nélküli (még nem kiírt) meccsnél csak a nap van meg (date). */
  kickOffTime?: { dateTime?: string; date?: string };
  round?: { metaData?: { name?: string } };
  matchday?: { sequenceNumber?: string; type?: string };
  group?: { metaData?: { groupName?: string } };
  leg?: { number?: number };
  homeTeam?: UefaTeam;
  awayTeam?: UefaTeam;
  stadium?: { countryCode?: string; translations?: { name?: { EN?: string } }; city?: { translations?: { name?: { EN?: string } } } };
}

export interface UefaCompetition {
  id: number;
  series: string;
  name: string;
  minutes: number;
}

export const UEFA_COMPETITIONS: UefaCompetition[] = [
  { id: 28, series: 'uwcl', name: 'Női BL', minutes: 115 },
  { id: 27, series: 'futsal-cl', name: 'Futsal BL', minutes: 90 },
];

/**
 * 12-13 Laachi: válogatott Eb-k, selejtezőkkel (élő próba 2026-12-13). Az idényév itt a torna éve (Eb 2028 = 2028,
 * női Eb 2029 = 2029), ezért idényév helyett dátumtartománnyal kérjük. A női Eb selejtezője a női Nemzetek Ligája
 * ligaszakasza (UWNL League Phase), ugyanezen az azonosítón; ezeknél sokszor még csak a nap ismert.
 */
export const UEFA_NT_COMPETITIONS: UefaCompetition[] = [
  { id: 3, series: 'euro', name: 'Eb', minutes: 115 },
  { id: 13, series: 'euro-u21', name: 'U21 Eb', minutes: 115 },
  { id: 18, series: 'euro-women', name: 'Női Eb', minutes: 115 },
];
/** A válogatott meccsek ritkák: egy évre előre kérjük (egy lekérés legfeljebb 500 meccs; a 2027-es Eb-selejtező 192). */
const NT_DAYS = 366;
const NT_LIMIT = 500;

const ROUND_HU: Record<string, string> = {
  'League Phase': 'ligaszakasz', 'Group Stage': 'csoportkör', 'Main round': 'főkör', 'Elite round': 'elitkör', 'Round of 16': 'nyolcaddöntő',
  'Qualifying Round': 'selejtező', 'Play-offs': 'pótselejtező', 'UWNL League Phase': 'selejtező', 'Final tournament': 'döntő torna',
  'Quarter-finals': 'negyeddöntő', 'Semi-finals': 'elődöntő', Final: 'döntő', 'Knockout round play-offs': 'kieséses rájátszás', 'Third place': 'bronzmeccs',
};

const STATUS: Record<string, EventStatus> = { FINISHED: 'finished', LIVE: 'live', UPCOMING: 'upcoming', POSTPONED: 'postponed', CANCELLED: 'cancelled' };

/** UEFA-idény: a 2026/27-es idény seasonYear értéke 2027 (július után vált). */
export const uefaSeasonYear = (now: Date) => (now.getUTCMonth() >= 6 ? now.getUTCFullYear() + 1 : now.getUTCFullYear());

/** Selejtezőben a Nemzetek Ligája-negyeddöntő vesztese még helykitöltő: „Defeated team BEL vs GER” → „BEL–GER vesztese”. */
export function teamName(t?: UefaTeam): string | undefined {
  // A UEFA a „Türki̇ye” nevet pontos i-vel (i + U+0307) írja; ez a felületen hibásnak látszik.
  const n = t?.internationalName?.replace(/i\u0307/g, 'i');
  const d = n?.match(/^Defeated team (\w+) vs (\w+)$/);
  return d ? `${d[1]}–${d[2]} vesztese` : n;
}

export function uefaStage(m: UefaMatch): string {
  const round = m.round?.metaData?.name;
  const group = m.group?.metaData?.groupName;
  const md = m.matchday?.type === 'MATCHDAY' && /^(league phase|group stage|main round)$/i.test(round ?? '') ? Number(m.matchday.sequenceNumber) || null : null;
  return huStage(round, group && !/^league$/i.test(group) ? group : null, md, m.leg?.number ? `${m.leg.number}st leg` : null);
}

export function uefaEvent(m: UefaMatch, c: UefaCompetition, now: Date, fetchedAt: string): SportEvent | null {
  const start = m.kickOffTime?.dateTime;
  const day = m.kickOffTime?.date;
  const home = teamName(m.homeTeam);
  const away = teamName(m.awayTeam);
  if ((!start && !day) || !home || !away) return null;
  const round = m.round?.metaData?.name;
  const roundHu = round ? (ROUND_HU[round] ?? round.toLowerCase()) : '';
  const stadium = m.stadium?.translations?.name?.EN ?? null;
  const city = m.stadium?.city?.translations?.name?.EN ?? null;
  const common = {
    id: `uefa:${m.id}`,
    sport: 'soccer' as const,
    series: c.series,
    // „Ligaszakasz, 6. forduló”, „Csoportkör, B csoport”, „Nyolcaddöntő, visszavágó”
    name: withStage(null, uefaStage(m), `${home} – ${away}`),
    venue: [stadium, city].filter(Boolean).join(', ') || null,
    country: m.stadium?.countryCode ?? null,
    participants: [m.homeTeam!, m.awayTeam!].map((t) => ({
      name: teamName(t)!,
      // Helykitöltőnél („Group A winner”) nincs ország; válogatottnál a zászló a saját képtárunkból jön.
      ...(t.isPlaceHolder ? {} : { country: t.countryCode }),
      ...(t.isPlaceHolder || t.typeTeam === 'NATIONAL' ? {} : { logo: t.mediumLogoUrl ?? t.logoUrl }),
    })),
    status: STATUS[m.status ?? ''] ?? null,
    featured: roundHu === 'döntő' || m.homeTeam?.countryCode === 'HUN' || m.awayTeam?.countryCode === 'HUN',
    source: 'uefa' as const,
    sourceUrl: `https://www.uefa.com/match/${m.id}/`,
    fetchedAt,
    dedupeKey: `uefa|${m.id}`,
  };
  if (start) return timedEvent({ ...common, start, end: null, assumeMinutes: c.minutes }, now);
  return dayEvent({ ...common, startDate: day!, endDate: day! }, now);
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

/** Válogatott Eb-k (felnőtt férfi, U21, női) selejtezőkkel: versenyenként egy lekérés, egy évre előre. */
export const uefaNt: Adapter = {
  source: 'uefa',
  label: 'UEFA (Eb, U21 Eb, női Eb, selejtezőkkel)',
  async run(ctx: FetchContext): Promise<SportEvent[]> {
    const fetchedAt = ctx.now.toISOString();
    const from = new Date(ctx.now.getTime() - 3 * 86400_000).toISOString().slice(0, 10);
    const to = new Date(ctx.now.getTime() + NT_DAYS * 86400_000).toISOString().slice(0, 10);
    const out: SportEvent[] = [];
    let answered = 0;
    for (const c of UEFA_NT_COMPETITIONS) {
      // Egy verseny hibája ne vigye el a másik kettőt (a magyar selejtezők a legfontosabbak).
      const list = await fetchJson<UefaMatch[]>(
        ctx,
        `https://match.uefa.com/v5/matches?competitionId=${c.id}&fromDate=${from}&toDate=${to}&limit=${NT_LIMIT}&offset=0&order=ASC`,
      ).catch(() => null);
      // Üres lista nem hiba: két torna között (pl. a selejtezők sorsolása előtt) nincs meccs, a tétel ettől még követhető.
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
