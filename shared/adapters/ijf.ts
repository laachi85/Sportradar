import type { SportEvent } from '../types';
import { type Adapter, type FetchContext, SourceFormatError, dayEvent, fetchJson, timedEvent } from './common';
import { budapestDate } from '../time';

/** Egy mérkőzés a sorsolás után (contest.find); date_start_ts ezredmásodperc, UTC. */
export interface IjfContest {
  weight?: string;
  round_name?: string;
  date_start_ts?: string | number;
  country_short_white?: string;
  country_short_blue?: string;
}

/** 23:30 Laachi: valós menetrend. A sorsolás után napi két blokk: a selejtezők kezdete és a döntőblokk (bronz + döntő). */
export const IJF_SCHEDULE_DAYS = 10;
const WOMEN = new Set(['-48', '-52', '-57', '-63', '-70', '-78', '+78']);
const catHu = (w: string) => `${WOMEN.has(w) ? 'női' : 'férfi'} ${w} kg`;
const listHu = (ws: string[]) => {
  const order = (w: string) => (WOMEN.has(w) ? 0 : 1) * 1000 + Math.abs(Number(w)) + (w.startsWith('+') ? 500 : 0);
  return [...new Set(ws)].sort((a, b) => order(a) - order(b)).map(catHu).join(', ');
};

export function ijfBlocks(compId: string, _compName: string, contests: IjfContest[], venue: string | null, country: string | null, now: Date, fetchedAt: string): SportEvent[] {
  const days = new Map<string, { pre: number[]; fin: number[]; w: string[]; hun: boolean }>();
  for (const c of contests) {
    const ts = Number(c.date_start_ts ?? 0);
    if (!ts || !c.weight) continue;
    const d = budapestDate(new Date(ts));
    const slot = days.get(d) ?? { pre: [], fin: [], w: [], hun: false };
    if (/^(final|bronze)$/i.test(c.round_name ?? '')) slot.fin.push(ts);
    else slot.pre.push(ts);
    slot.w.push(c.weight);
    if (c.country_short_white === 'HUN' || c.country_short_blue === 'HUN') slot.hun = true;
    days.set(d, slot);
  }
  const out: SportEvent[] = [];
  for (const [d, s] of [...days].sort()) {
    const cats = listHu(s.w);
    const mk = (kind: 'pre' | 'fin', ts: number) =>
      timedEvent(
        {
          id: `ijf:${compId}:m:${d}-${kind}`,
          sport: 'combat',
          series: 'ijf',
          // A verseny neve a fejlécben és a helyszínsávban már ott van: a cím a blokk és a súlycsoportok.
          name: `${kind === 'pre' ? 'Selejtezők' : 'Döntők'}: ${cats}`,
          start: new Date(ts).toISOString(),
          end: null,
          venue,
          country,
          // A döntőblokk az idősínre kerül (ezt közvetítik); a selejtezők a verseny lapján.
          featured: kind === 'fin' || s.hun,
          source: 'ijf',
          sourceUrl: `https://www.ijf.org/competition/${compId}`,
          fetchedAt,
          assumeMinutes: kind === 'fin' ? 120 : 300,
        },
        now,
      );
    if (s.pre.length) out.push(mk('pre', Math.min(...s.pre)));
    if (s.fin.length) out.push(mk('fin', Math.min(...s.fin)));
  }
  return out;
}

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
    let details = 0;
    for (const c of [...list, ...next]) {
      const kind = ijfKind(c);
      if (!kind) continue;
      const startDate = day(c.date_from);
      const endDate = day(c.date_to) < startDate ? startDate : day(c.date_to);
      if (endDate < from) continue;
      const hun = c.country_short === 'HUN';
      const lim = new Date(ctx.now.getTime() + IJF_SCHEDULE_DAYS * 86400_000).toISOString().slice(0, 10);
      if (endDate >= ctx.now.toISOString().slice(0, 10) && startDate <= lim && details < 2) {
        details++;
        try {
          const r = await fetchJson<{ contests?: IjfContest[] }>(ctx, `https://data.ijf.org/api/get_json?params[action]=contest.find&params[id_competition]=${c.id_competition}&params[limit]=1500`);
          if (Array.isArray(r.contests)) out.push(...ijfBlocks(c.id_competition, ijfNameHu(c), r.contests, c.city?.trim() || null, c.country ?? c.country_short ?? null, ctx.now, fetchedAt));
        } catch {
          // A sorsolás előtt üres; a hiány nem hiba.
        }
      }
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
