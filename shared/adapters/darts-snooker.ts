import type { SportEvent } from '../types';
import { type Adapter, type FetchContext, SourceFormatError, dayEvent, fetchJson } from './common';

/**
 * Darts (PDC) és snooker (WST): a pdc.tv és a wst.tv saját versenyadat-szolgáltatása
 * (tournaments.darts.web.gc.pdcservices.co.uk/v2, tournaments.snooker.web.gc.wstservices.co.uk/v2). Élő próba 2026-12-12.
 * Napos események; a meccsidőket ezek a listák nem adják.
 */
interface Tournament<A> {
  id: string;
  attributes: A;
}

export interface PdcAttrs {
  name: string;
  venue?: string | null;
  city?: string | null;
  startDate: string;
  endDate: string;
  isTelevised?: boolean;
  seasonID?: number;
}

export interface WstAttrs {
  name: string;
  fullName?: string | null;
  venue?: string | null;
  city?: string | null;
  country?: string | null;
  startDate: string;
  endDate: string;
  informationPage?: string | null;
}

const SPONSORS = /^(BetVictor|Leasing Options|Johnstone's Paint|MachineSeeker|TAOM|Winmau|Cazoo|Mr Vegas|Paddy Power|Ladbrokes|Betfred|BoyleSports|Grand Slam of Darts)\s+(?=\S)/i;
const isDay = (s: string | undefined) => /^\d{4}-\d{2}-\d{2}$/.test(s ?? '');

/** „2027 Premier League Night 3” → „Darts Premier League, 3. este”; „2026/27 World Championship” → „Darts-világbajnokság”. */
export function pdcNameHu(raw: string): string {
  const n = raw.replace(/^\d{4}(?:\/\d{2})?\s+/, '').trim();
  const pl = n.match(/^Premier League Night (\d+)$/);
  if (pl) return `Darts Premier League, ${pl[1]}. este`;
  if (/^Premier League Finals?$/.test(n)) return 'Darts Premier League, döntő';
  if (/^World Championship$/.test(n)) return 'Darts-világbajnokság';
  if (/^European Championship$/.test(n)) return 'Darts Európa-bajnokság';
  if (/^World Cup of Darts$/.test(n)) return 'Darts csapat-világkupa';
  return `Darts: ${n.replace(/^Darts /, '')}`;
}

export function wstNameHu(raw: string): string {
  const n = raw.replace(SPONSORS, '').replace(/\s+\d{4}$/, '').trim();
  if (/^World Championship$/.test(n)) return 'Snooker-világbajnokság';
  return `Snooker: ${n}`;
}

const pdcCountry: Record<string, string> = {
  London: 'England', Blackpool: 'England', Minehead: 'England', 'Milton Keynes': 'England', Leicester: 'England', Wolverhampton: 'England', Newcastle: 'England',
  Nottingham: 'England', Brighton: 'England', Manchester: 'England', Liverpool: 'England', Birmingham: 'England', Leeds: 'England', Sheffield: 'England',
  Glasgow: 'Scotland', Aberdeen: 'Scotland', Cardiff: 'Wales', Belfast: 'Northern Ireland', Dublin: 'IRL', Berlin: 'GER', Frankfurt: 'GER', Dortmund: 'GER',
  Antwerp: 'BEL', Rotterdam: 'NED', Amsterdam: 'NED', Salzburg: 'AUT', Copenhagen: 'DEN', Gothenburg: 'SWE', Manama: 'BRN', Dubai: 'UAE',
  Auckland: 'NZL', Wollongong: 'AUS', 'New York, New York': 'USA', Budapest: 'HUN',
};

export const pdc: Adapter = {
  source: 'pdc',
  label: 'Darts (PDC)',
  async run(ctx: FetchContext): Promise<SportEvent[]> {
    const fetchedAt = ctx.now.toISOString();
    const y = ctx.now.getUTCFullYear();
    // A vb decemberben kezdődik az előző idényben; októbertől a következő idény is kell.
    const seasons = ctx.now.getUTCMonth() >= 9 ? [y, y + 1] : [y];
    const from = new Date(ctx.now.getTime() - 14 * 86400_000).toISOString().slice(0, 10);
    const out: SportEvent[] = [];
    let answered = 0;
    for (const s of seasons) {
      const res = await fetchJson<{ data?: Tournament<PdcAttrs>[] }>(ctx, `https://tournaments.darts.web.gc.pdcservices.co.uk/v2?seasonID=${s}&page.size=250`);
      if (!Array.isArray(res.data)) continue;
      answered++;
      for (const t of res.data) {
        const a = t.attributes;
        // Csak a tévében közvetített főversenyek: a Players Championship- és utánpótlásversenyek kimaradnak.
        if (!a?.isTelevised || !isDay(a.startDate) || !isDay(a.endDate) || a.endDate < from) continue;
        if (/qualif|q-?school|challenge|development|women's series|youth/i.test(a.name)) continue;
        const name = pdcNameHu(a.name);
        out.push(
          dayEvent(
            {
              id: `pdc:${t.id}`,
              sport: 'darts',
              series: 'pdc',
              name,
              startDate: a.startDate,
              endDate: a.endDate < a.startDate ? a.startDate : a.endDate,
              venue: a.venue?.trim() || a.city?.trim() || null,
              country: (a.city && pdcCountry[a.city.trim()]) ?? null,
              featured: /világbajnokság|Premier League, döntő|Matchplay|Grand Slam/i.test(name) || /Budapest|Hungar/i.test(`${a.city} ${a.name}`),
              source: 'pdc',
              sourceUrl: 'https://www.pdc.tv/calendar',
              fetchedAt,
            },
            ctx.now,
          ),
        );
      }
    }
    if (!answered) throw new SourceFormatError('pdc', 'nincs versenylista');
    return out;
  },
};

export const wst: Adapter = {
  source: 'wst',
  label: 'Snooker (WST)',
  async run(ctx: FetchContext): Promise<SportEvent[]> {
    const fetchedAt = ctx.now.toISOString();
    const res = await fetchJson<{ data?: Tournament<WstAttrs>[] }>(ctx, 'https://tournaments.snooker.web.gc.wstservices.co.uk/v2?page.size=250');
    if (!Array.isArray(res.data)) throw new SourceFormatError('wst', 'nincs versenylista');
    const from = new Date(ctx.now.getTime() - 14 * 86400_000).toISOString().slice(0, 10);
    const out: SportEvent[] = [];
    for (const t of res.data) {
      const a = t.attributes;
      if (!a || !isDay(a.startDate) || !isDay(a.endDate) || a.endDate < from) continue;
      // Selejtező és a Championship League csoportjai kimaradnak (napi több tucat, tévén ritkán).
      if (/qualifiers?|championship league|q tour|q school|seniors|women/i.test(a.name)) continue;
      const name = wstNameHu(a.name);
      out.push(
        dayEvent(
          {
            id: `wst:${t.id}`,
            sport: 'snooker',
            series: 'wst',
            name,
            startDate: a.startDate,
            endDate: a.endDate < a.startDate ? a.startDate : a.endDate,
            venue: a.venue?.trim() || a.city?.trim() || null,
            country: a.country?.trim() || null,
            featured: /világbajnokság|Masters$|UK Championship/.test(name),
            source: 'wst',
            sourceUrl: a.informationPage || 'https://www.wst.tv/tournaments',
            fetchedAt,
          },
          ctx.now,
        ),
      );
    }
    return out;
  },
};
