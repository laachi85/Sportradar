import { huStage, withStage } from '../stage';
import type { SportEvent } from '../types';
import { type Adapter, type FetchContext, SourceFormatError, fetchJson, timedEvent } from './common';
import { addDays, budapestDate } from '../time';

/**
 * Vízilabda OB I és Magyar Kupa (férfi, női) az MVLSZ saját adatbankjából: a www.waterpolo.hu „Műsor” és „Bajnokságok”
 * oldala ugyanezt a nyilvános, bejelentkezés nélküli API-t hívja (ivr.waterpolo.hu/api/public). 12-13 Laachi
 * kártyán engedte mindkét hostot. Az ivr.waterpolo.hu többi része (versenyiroda) bejelentkezéses, azt nem használjuk.
 * Futásonként 2 lekérés: az aktuális idény versenyei (az id-k idényenként változnak), majd a 4 verseny meccsei egyben.
 * A klublogók nem átlátszó jpg-k, ezért nem használjuk őket.
 */
const API = 'https://ivr.waterpolo.hu/api/public/';
const DAYS_AHEAD = 45;

interface Competition {
  id: number;
  name: string;
}
interface Team {
  name: string;
  short_name: string | null;
}
export interface WpGame {
  id: number;
  competition_id: number;
  start_date_time: string | null;
  is_without_start_time: boolean;
  is_postponed: boolean;
  status: string;
  homeCompetitionTeam: Team | null;
  awayCompetitionTeam: Team | null;
  facility: { name: string | null } | null;
  competitionRound?: { name: string | null } | null;
}
interface Page<T> {
  data: T[];
  last_page?: number;
}

export interface WpComp {
  id: number;
  series: string;
  /** A meccs nevének eleje: „Férfi OB I”, „Női Magyar Kupa”. */
  label: string;
  cup: boolean;
}

/** „E.ON Férfi OB I. Bajnokság”, „BENU Női Magyar Kupa” → sorozat. Az OB I/B és OB II kimarad. */
export function pickCompetitions(list: Competition[]): WpComp[] {
  const out: WpComp[] = [];
  for (const c of list) {
    const g = /\b(Férfi|Női)\b/.exec(c.name)?.[1];
    if (!g) continue;
    const men = g === 'Férfi';
    if (/\bOB I\.? Bajnokság/.test(c.name)) out.push({ id: c.id, series: men ? 'hun-wp-men' : 'hun-wp-women', label: `${g} OB I`, cup: false });
    else if (/\bMagyar Kupa\b/.test(c.name)) out.push({ id: c.id, series: men ? 'hun-wp-cup-men' : 'hun-wp-cup-women', label: `${g} Magyar Kupa`, cup: true });
  }
  return out;
}

const team = (t: Team | null) => (t?.short_name?.trim() || t?.name?.trim() || '').replace(/\s+/g, ' ');
/** „11. Forduló” → „11. forduló”. */
const stage = (s: string | null | undefined) => (s ? s.trim().replace(/\bForduló\b/, 'forduló') : null);

export const mvlsz: Adapter = {
  source: 'mvlsz',
  label: 'Vízilabda OB I, Magyar Kupa (férfi, női) — waterpolo.hu',
  async run(ctx: FetchContext): Promise<SportEvent[]> {
    const fetchedAt = ctx.now.toISOString();
    const today = budapestDate(ctx.now);
    const from = addDays(today, -3);
    const until = addDays(today, DAYS_AHEAD);
    const comps = await fetchJson<Page<Competition>>(ctx, `${API}competitions?filter%5Bin_actual_season%5D=1&per_page=500`);
    if (!Array.isArray(comps?.data)) throw new SourceFormatError('mvlsz', 'a versenylista nem lista');
    const picked = pickCompetitions(comps.data);
    if (!picked.some((c) => !c.cup)) throw new SourceFormatError('mvlsz', 'nincs OB I az idény versenyei között');
    const byId = new Map(picked.map((c) => [c.id, c]));
    const q = new URLSearchParams({
      'filter[competition_id]': picked.map((c) => c.id).join(','),
      'filter[include_hidden_games]': '0',
      'filter[start_date_time_is_later_than_equal]': `${from} 00:00:00`,
      include: 'facility,competitionRound',
      per_page: '1000',
    });
    const games = await fetchJson<Page<WpGame>>(ctx, `${API}games?${q.toString()}`);
    if (!Array.isArray(games?.data)) throw new SourceFormatError('mvlsz', 'a meccslista nem lista');
    const out: SportEvent[] = [];
    for (const g of games.data) {
      const c = byId.get(g.competition_id);
      // Időpont nélküli vagy halasztott meccs nem kerül a naptárba (nincs mihez igazodni).
      if (!c || !g.start_date_time || g.is_without_start_time || g.is_postponed) continue;
      const day = budapestDate(g.start_date_time);
      if (day < from || day > until) continue;
      const home = team(g.homeCompetitionTeam);
      const away = team(g.awayCompetitionTeam);
      if (!home || !away) continue;
      const st = huStage(stage(g.competitionRound?.name));
      out.push(
        timedEvent(
          {
            id: `mvlsz:${g.id}`,
            sport: 'waterpolo',
            series: c.series,
            name: withStage(c.label, st, `${home} – ${away}`),
            start: g.start_date_time,
            end: null,
            // 4 × 8 perc tiszta játékidő, megállításokkal és szünetekkel kb. másfél óra.
            assumeMinutes: 90,
            venue: g.facility?.name?.trim() || null,
            country: 'HUN',
            participants: [{ name: home }, { name: away }],
            featured: false,
            source: 'mvlsz',
            sourceUrl: `https://www.waterpolo.hu/adatbank/meccs/${g.id}`,
            fetchedAt,
          },
          ctx.now,
        ),
      );
    }
    return out;
  },
};
