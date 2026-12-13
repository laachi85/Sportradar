import type { SportEvent } from '../types';
import { type Adapter, type FetchContext, SourceFormatError, dayEvent, fetchJson, timedEvent } from './common';
import { londonLocalToUtc } from '../time';

/** 23:30 Laachi: valós menetrend mindenhol. A torna részletes adata (1 lekérés/torna) meccsidőket is ad. */
export const DS_SCHEDULE_DAYS = 18;
export const DS_SCHEDULE_MAX = 2;
const LATE_RE = /quarter|semi|^finals?$/i;
const roundHu = (r: string): string => {
  const t = r.trim();
  if (/quarter/i.test(t)) return 'negyeddöntő';
  if (/semi/i.test(t)) return 'elődöntő';
  if (/^finals?$/i.test(t)) return 'döntő';
  const last = /^Last (\d+)$/i.exec(t);
  if (last) return `legjobb ${last[1]}`;
  const rd = /^Round (\d+)$/i.exec(t);
  if (rd) return `${rd[1]}. kör`;
  return t;
};
const playerName = (p: { firstName?: string | null; lastName?: string | null; surname?: string | null; customFirstName?: string | null; customSurname?: string | null } | null | undefined): string =>
  p ? [p.customFirstName ?? p.firstName, p.customSurname ?? p.lastName ?? p.surname].filter(Boolean).join(' ').trim() : '';
const ccOf = (c: string | null | undefined): string | null => {
  if (!c) return null;
  const l = c.toLowerCase();
  if (l.startsWith('gb-')) return l;
  return l.length === 2 ? l : c.toUpperCase();
};

export interface PdcFixture {
  fixtureID: string;
  name?: string;
  status?: string;
  startDate?: string | null;
  startTime?: string | null;
  participant1?: { firstName?: string; lastName?: string; countryCode?: string } | null;
  participant2?: { firstName?: string; lastName?: string; countryCode?: string } | null;
}
export interface PdcDetail {
  stages?: { stage?: { name?: string }; fixtures?: PdcFixture[] }[];
}

/** PDC-meccsek a torna alá („pdc:<torna>:m:<meccs>”); a kezdés londoni helyi idő. */
export function pdcMatches(tid: string, tName: string, d: PdcDetail, venue: string | null, country: string | null, now: Date, fetchedAt: string): SportEvent[] {
  const out: SportEvent[] = [];
  for (const st of d.stages ?? []) {
    const rnd = st.stage?.name ?? '';
    for (const f of st.fixtures ?? []) {
      const a = playerName(f.participant1);
      const b = playerName(f.participant2);
      if (!a || !b || !isDay(f.startDate ?? '') || !f.startTime) continue;
      const hun = [f.participant1?.countryCode, f.participant2?.countryCode].some((c) => (c ?? '').toUpperCase() === 'HU');
      out.push(
        timedEvent(
          {
            id: `pdc:${tid}:m:${f.fixtureID}`,
            sport: 'darts',
            series: 'pdc',
            name: `${tName} · ${roundHu(rnd)}: ${a} – ${b}`,
            start: londonLocalToUtc(f.startDate!, f.startTime.slice(0, 5)),
            end: null,
            venue,
            country,
            participants: [
              { name: a, country: ccOf(f.participant1?.countryCode) ?? undefined },
              { name: b, country: ccOf(f.participant2?.countryCode) ?? undefined },
            ],
            status: f.status === 'Result' ? 'finished' : null,
            featured: hun || LATE_RE.test(rnd),
            source: 'pdc',
            sourceUrl: 'https://www.pdc.tv/calendar',
            fetchedAt,
            assumeMinutes: 60,
          },
          now,
        ),
      );
    }
  }
  return out;
}

export interface WstMatch {
  matchID: string;
  startDateTime?: string | null;
  round?: string | null;
  status?: string | null;
  playersAllocated?: boolean;
  homePlayer?: { firstName?: string; surname?: string; customFirstName?: string | null; customSurname?: string | null; countryCode?: string } | null;
  awayPlayer?: { firstName?: string; surname?: string; customFirstName?: string | null; customSurname?: string | null; countryCode?: string } | null;
}

/** WST-meccsek a torna alá; a startDateTime a helyszín (brit) helyi ideje. */
export function wstMatches(tid: string, tName: string, ms: WstMatch[], venue: string | null, country: string | null, now: Date, fetchedAt: string): SportEvent[] {
  const out: SportEvent[] = [];
  for (const m of ms) {
    const a = playerName(m.homePlayer);
    const b = playerName(m.awayPlayer);
    const dt = /^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2})/.exec(m.startDateTime ?? '');
    if (!a || !b || !dt || m.playersAllocated === false) continue;
    const rnd = m.round ?? '';
    const hun = [m.homePlayer?.countryCode, m.awayPlayer?.countryCode].some((c) => (c ?? '').toLowerCase() === 'hu');
    out.push(
      timedEvent(
        {
          id: `wst:${tid}:m:${m.matchID}`,
          sport: 'snooker',
          series: 'wst',
          name: `${tName} · ${roundHu(rnd)}: ${a} – ${b}`,
          start: londonLocalToUtc(dt[1]!, dt[2]!),
          end: null,
          venue,
          country,
          participants: [
            { name: a, country: ccOf(m.homePlayer?.countryCode) ?? undefined },
            { name: b, country: ccOf(m.awayPlayer?.countryCode) ?? undefined },
          ],
          status: /complete|result|finished/i.test(m.status ?? '') ? 'finished' : /live|progress/i.test(m.status ?? '') ? 'live' : null,
          featured: hun || LATE_RE.test(rnd),
          source: 'wst',
          sourceUrl: 'https://www.wst.tv/tournaments',
          fetchedAt,
          assumeMinutes: 150,
        },
        now,
      ),
    );
  }
  return out;
}

/**
 * Darts (PDC) és snooker (WST): a pdc.tv és a wst.tv saját versenyadat-szolgáltatása
 * (tournaments.darts.web.gc.pdcservices.co.uk/v2, tournaments.snooker.web.gc.wstservices.co.uk/v2). Élő próba 2026-12-12.
 * A listából napos tornák; a 18 napon belüli tornák részletes adatából (/v2/{id}) meccsidők is (23:30 Laachi).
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
/** A torna ma fut, vagy 18 napon belül kezdődik. */
const soon = (now: Date, start: string, end: string): boolean => {
  const today = now.toISOString().slice(0, 10);
  const lim = new Date(now.getTime() + DS_SCHEDULE_DAYS * 86400_000).toISOString().slice(0, 10);
  return end >= today && start <= lim;
};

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
    let pdcDetails = 0;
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
        const pVenue = a.venue?.trim() || a.city?.trim() || null;
        const pCountry = (a.city && pdcCountry[a.city.trim()]) ?? null;
        if (soon(ctx.now, a.startDate, a.endDate) && pdcDetails < DS_SCHEDULE_MAX) {
          pdcDetails++;
          try {
            const det = await fetchJson<{ data?: { attributes?: PdcDetail } }>(ctx, `https://tournaments.darts.web.gc.pdcservices.co.uk/v2/${t.id}`);
            if (det.data?.attributes) out.push(...pdcMatches(t.id, name, det.data.attributes, pVenue, pCountry, ctx.now, fetchedAt));
          } catch {
            // A meccslista hiánya nem hiba: a torna napra pontosan marad.
          }
        }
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
    let wstDetails = 0;
    for (const t of res.data) {
      const a = t.attributes;
      if (!a || !isDay(a.startDate) || !isDay(a.endDate) || a.endDate < from) continue;
      // Selejtező és a Championship League csoportjai kimaradnak (napi több tucat, tévén ritkán).
      if (/qualifiers?|championship league|q tour|q school|seniors|women/i.test(a.name)) continue;
      const name = wstNameHu(a.name);
      if (soon(ctx.now, a.startDate, a.endDate) && wstDetails < DS_SCHEDULE_MAX) {
        wstDetails++;
        try {
          const det = await fetchJson<{ data?: { attributes?: { matches?: WstMatch[] } } }>(ctx, `https://tournaments.snooker.web.gc.wstservices.co.uk/v2/${t.id}`);
          const ms = det.data?.attributes?.matches;
          if (Array.isArray(ms)) out.push(...wstMatches(t.id, name, ms, a.venue?.trim() || a.city?.trim() || null, a.country?.trim() || null, ctx.now, fetchedAt));
        } catch {
          // lásd PDC
        }
      }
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
