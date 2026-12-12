import type { SportEvent } from '../types';
import { type Adapter, type FetchContext, SourceFormatError, dayEvent, fetchJson } from './common';

interface IjfCompetition {
  id_competition: string;
  name: string;
  date_from: string; // YYYY/MM/DD
  date_to: string;
  city?: string;
  country?: string;
  country_short?: string;
  competition_code?: string;
  prime_event?: string;
  is_teams?: string;
}

/**
 * Mely versenyeket mutatjuk: a World Judo Tour (Grand Slam, Grand Prix, Masters),
 * a felnőtt vb és Eb. Edzőtábor (OTC, ITC), kata, ne-waza, kontinentális kupa/open nem.
 */
export function ijfKind(c: Pick<IjfCompetition, 'competition_code' | 'name'>): 'gs' | 'gp' | 'masters' | 'wc' | 'ec' | null {
  const code = (c.competition_code ?? '').toLowerCase();
  if (/kata|nw_|ne-waza|otc|itc|training/i.test(code + ' ' + c.name)) return null;
  if (code.startsWith('gs_')) return 'gs';
  if (code.startsWith('gp_')) return 'gp';
  if (code.startsWith('masters_')) return 'masters';
  if (/^wc_sen\d|^wc_sen_?teams/.test(code)) return 'wc';
  if (/^eju_sen\d|^eju_sen_?teams/.test(code)) return 'ec';
  return null;
}

/** Rövid, magyar név: a vb/Eb/Masters magyarul, a Grand Slam/Grand Prix a hivatalos néven, évszám nélkül. */
export function ijfNameHu(c: Pick<IjfCompetition, 'competition_code' | 'name' | 'city' | 'is_teams'>): string {
  const kind = ijfKind(c);
  const city = c.city?.trim();
  const teams = c.is_teams === '1' || /teams/i.test(c.name) ? ', csapat' : '';
  if (kind === 'wc') return `Cselgáncs-világbajnokság${teams}${city ? ` · ${city}` : ''}`;
  if (kind === 'ec') return `Cselgáncs Európa-bajnokság${teams}${city ? ` · ${city}` : ''}`;
  if (kind === 'masters') return `World Judo Masters${city ? ` · ${city}` : ''}`;
  return c.name.replace(/\s+/g, ' ').replace(/\s*\b(19|20)\d\d\b/, '').trim();
}

const day = (s: string) => s.replaceAll('/', '-');

async function year(ctx: FetchContext, y: number): Promise<IjfCompetition[]> {
  const url = `https://data.ijf.org/api/get_json?params[action]=competition.get_list&params[year]=${y}`;
  const data = await fetchJson<IjfCompetition[]>(ctx, url);
  if (!Array.isArray(data)) throw new SourceFormatError('ijf', 'nem lista');
  return data;
}

/** Nemzetközi Cselgáncs-szövetség (IJF) versenynaptára, napos eseményekként. */
export const ijf: Adapter = {
  source: 'ijf',
  label: 'Cselgáncs (IJF)',
  async run(ctx: FetchContext): Promise<SportEvent[]> {
    const fetchedAt = ctx.now.toISOString();
    const y = Number(ctx.now.toISOString().slice(0, 4));
    const list = await year(ctx, y);
    // A következő év naptára hiányozhat még: az nem hiba.
    const next = await year(ctx, y + 1).catch(() => [] as IjfCompetition[]);
    const from = new Date(ctx.now.getTime() - 14 * 86400_000).toISOString().slice(0, 10);
    const out: SportEvent[] = [];
    for (const c of [...list, ...next]) {
      const kind = ijfKind(c);
      if (!kind) continue;
      const startDate = day(c.date_from);
      const endDate = day(c.date_to) < startDate ? startDate : day(c.date_to);
      if (endDate < from) continue;
      const hun = c.country_short === 'HUN';
      out.push(
        dayEvent(
          {
            id: `ijf:${c.id_competition}`,
            sport: 'combat',
            series: 'ijf',
            name: ijfNameHu(c),
            startDate,
            endDate,
            venue: c.city?.trim() || null,
            country: c.country ?? c.country_short ?? null,
            featured: kind === 'wc' || kind === 'ec' || kind === 'masters' || hun,
            source: 'ijf',
            sourceUrl: `https://www.ijf.org/competition/${c.id_competition}`,
            fetchedAt,
          },
          ctx.now,
        ),
      );
    }
    return out;
  },
};
