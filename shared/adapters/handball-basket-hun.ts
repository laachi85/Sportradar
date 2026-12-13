import type { SportEvent } from '../types';
import { type Adapter, type FetchContext, SourceFormatError, dayEvent, fetchJson, timedEvent, titleCase } from './common';
import { addDays, budapestDate, budapestLocalToUtc } from '../time';

/* ---------- NB I (MLSZ adatbank) ---------- */

/** OTP Bank Liga 2026/27. Új idényben az MLSZ új azonosítót ad: ezt itt kell átírni. */
export const MLSZ_NB1 = { season: '67/0/33586', rounds: 33 };
const MLSZ = 'https://adatbank.mlsz.hu/league/';

interface MlszMatch {
  home: string;
  away: string;
  date: string | null;
  time: string | null;
  arena: string | null;
  homeLogo: string | null;
  awayLogo: string | null;
}

function blocks(html: string): string[] {
  return html.split('<div class="schedule').slice(1);
}
const pick = (b: string, re: RegExp) => re.exec(b)?.[1]?.trim() || null;
function parseBlock(b: string): MlszMatch | null {
  const home = pick(b, /home_team[\s\S]*?title="([^"]+)"/);
  const away = pick(b, /away_team[\s\S]*?title="([^"]+)"/);
  if (!home || !away) return null;
  const d = /team_sorsolas_date">\s*(\d{4})\. (\d{2})\. (\d{2})\.\s*<span>\s*([\d:]*)/.exec(b);
  return {
    home,
    away,
    date: d ? `${d[1]}-${d[2]}-${d[3]}` : null,
    time: d && /^\d{1,2}:\d{2}$/.test(d[4] ?? '') ? d[4]! : null,
    arena: pick(b, /team_sorsolas_arena">([^<]*)/),
    homeLogo: pick(b, /home_logo[\s\S]*?<img src="(https:\/\/adatbank\.mlsz\.hu\/img\/[^"]+)"/),
    awayLogo: pick(b, /away_logo[\s\S]*?<img src="(https:\/\/adatbank\.mlsz\.hu\/img\/[^"]+)"/),
  };
}

/** A forduló saját meccsei: az oldal első blokkcsoportja, az első üres blokkig. */
export function parseMlszRound(html: string): MlszMatch[] {
  const out: MlszMatch[] = [];
  for (const b of blocks(html)) {
    const m = parseBlock(b);
    if (!m) {
      if (out.length) break;
      continue;
    }
    out.push(m);
  }
  return out;
}

/** Egy csapat teljes sorsolása a lap alján: a sorszám a forduló. A még le nem játszottnál ott a dátum. */
export function mlszRoundDates(html: string, rounds: number): (string | null)[] {
  const all = blocks(html).map(parseBlock);
  const firstGap = all.findIndex((m, i) => i > 0 && !m && all[i - 1]);
  const team = all.slice(firstGap + 1).filter((m): m is MlszMatch => !!m).slice(0, rounds);
  return team.map((m) => m.date);
}

const cap = (s: string) => s.toLowerCase().replace(/(^|[\s–-])(\p{L})/gu, (_, a, b) => a + b.toUpperCase()).replace(/\bFc\b/g, 'FC').replace(/\bTc\b/g, 'TC').replace(/\bMtk\b/g, 'MTK').replace(/\bZte\b/g, 'ZTE').replace(/\bDvsc\b/g, 'DVSC').replace(/\bEto\b/g, 'ETO');

export const mlszNb1: Adapter = {
  source: 'mlsz',
  label: 'NB I (MLSZ adatbank)',
  async run(ctx: FetchContext): Promise<SportEvent[]> {
    const fetchedAt = ctx.now.toISOString();
    const today = budapestDate(ctx.now);
    const until = addDays(today, 45);
    const first = await ctx.fetchText(`${MLSZ}${MLSZ_NB1.season}/1.html`);
    const dates = mlszRoundDates(first, MLSZ_NB1.rounds);
    if (!dates.length) throw new SourceFormatError('mlsz', 'nincs sorsolás');
    // A forduló, amelynek ismert dátuma a következő 45 napba esik, plusz az épp zajló (dátum nélküli = már lejátszott).
    const want = dates.map((d, i) => (d && d >= addDays(today, -3) && d <= until ? i + 1 : 0)).filter(Boolean).slice(0, 5);
    const out: SportEvent[] = [];
    for (const r of want) {
      const html = r === 1 ? first : await ctx.fetchText(`${MLSZ}${MLSZ_NB1.season}/${r}.html`);
      for (const m of parseMlszRound(html)) {
        if (!m.date) continue;
        const name = `${cap(m.home)} – ${cap(m.away)}`;
        const base = {
          id: `mlsz:${MLSZ_NB1.season}:${r}:${m.home}:${m.away}`,
          sport: 'soccer' as const,
          series: 'hun-nb1',
          name,
          venue: m.arena,
          country: 'HUN',
          participants: [
            { name: cap(m.home), ...(m.homeLogo ? { logo: m.homeLogo } : {}) },
            { name: cap(m.away), ...(m.awayLogo ? { logo: m.awayLogo } : {}) },
          ],
          featured: false,
          source: 'mlsz' as const,
          sourceUrl: `${MLSZ}${MLSZ_NB1.season}/${r}.html`,
          fetchedAt,
        };
        // Ha a kezdés még nincs kiírva, csak a napot mutatjuk, időpontot nem találunk ki.
        out.push(m.time ? timedEvent({ ...base, start: budapestLocalToUtc(m.date, m.time), end: null, assumeMinutes: 115 }, ctx.now) : dayEvent({ ...base, startDate: m.date, endDate: m.date }, ctx.now));
      }
    }
    return out;
  },
};

/* ---------- EHF (eurohandball.com élő eredmény lista) ---------- */

interface EhfTeam {
  fullName?: string;
  nationAbbreviation?: string | null;
  isClub?: boolean;
  logoSmall?: string | null;
}
/** Válogatottnál a zászló (nemzetkód), klubnál a hivatalos logó, ha az EHF megadja. */
function ehfSide(t: EhfTeam | undefined, name: string) {
  const logo = t?.isClub && t.logoSmall && /^https:\/\/(www\.)?eurohandball\.com\//.test(t.logoSmall) ? { logo: t.logoSmall } : {};
  const country = !t?.isClub && t?.nationAbbreviation && /^[A-Z]{3}$/.test(t.nationAbbreviation) ? { country: t.nationAbbreviation } : {};
  return { name, ...country, ...logo };
}
interface EhfMatch {
  match: {
    id: string;
    competitionShortName?: string;
    competitionType?: string;
    homeTeam?: EhfTeam;
    guestTeam?: EhfTeam;
    url?: string;
  };
  matchStats?: { startTime?: string; phase?: string; isLive?: boolean };
}
interface EhfResponse {
  days?: { dayDatumFormatted: string; liveScoreMatches?: EhfMatch[] }[];
}

/** „EHF EURO 2026 - W” → „Női kézilabda Eb” stb. */
export function ehfCompetitionHu(short = ''): string {
  const w = /- W\b|Women/i.test(short);
  const g = w ? 'Női' : 'Férfi';
  if (/EURO/i.test(short)) return `${g} kézilabda Eb`;
  if (/World|WCh/i.test(short)) return `${g} kézilabda-vb`;
  if (/Champions League|EHF CL|^CL/i.test(short)) return `${g} EHF Bajnokok Ligája`;
  if (/European League|EL\b/i.test(short)) return `${g} EHF Európa-liga`;
  return short;
}

export const ehf: Adapter = {
  source: 'ehf',
  label: 'EHF meccsek (eurohandball.com)',
  async run(ctx: FetchContext): Promise<SportEvent[]> {
    const fetchedAt = ctx.now.toISOString();
    const r = await fetchJson<EhfResponse>(ctx, 'https://www.eurohandball.com/umbraco/api/livescoreapi/GetLiveScoreMatches/1069');
    if (!Array.isArray(r.days)) throw new SourceFormatError('ehf', 'nincs days');
    const out: SportEvent[] = [];
    for (const d of r.days) {
      for (const lm of d.liveScoreMatches ?? []) {
        const m = lm.match;
        const t = lm.matchStats?.startTime;
        const home = m.homeTeam?.fullName;
        const away = m.guestTeam?.fullName;
        if (!home || !away || !t || !/^\d{1,2}:\d{2}$/.test(t)) continue;
        // A startTime közép-európai idő (a lista CET-ben ad), ez egyezik a budapestivel.
        const start = budapestLocalToUtc(d.dayDatumFormatted.slice(0, 10), t);
        const comp = ehfCompetitionHu(m.competitionShortName);
        const ended = /ended/i.test(lm.matchStats?.phase ?? '');
        out.push(
          timedEvent(
            {
              id: `ehf:${m.id}`,
              sport: 'handball',
              series: 'ehf',
              name: `${comp}: ${home} – ${away}`,
              start,
              end: null,
              participants: [ehfSide(m.homeTeam, home), ehfSide(m.guestTeam, away)],
              status: lm.matchStats?.isLive ? 'live' : ended ? 'finished' : null,
              featured: /Hungary/.test(`${home} ${away}`),
              source: 'ehf',
              sourceUrl: m.url?.replace(/^http:/, 'https:') ?? null,
              fetchedAt,
              assumeMinutes: 100,
            },
            ctx.now,
          ),
        );
      }
    }
    return out;
  },
};

/* ---------- Euroliga (hivatalos feed) ---------- */

interface ElTeam {
  name?: string;
  imageUrls?: { crest?: string };
}
const crest = (t: ElTeam) => {
  const u = t.imageUrls?.crest;
  return u && /^https:\/\/media-cdn\.(incrowdsports\.com|cortextech\.io)\//.test(u) ? { logo: u } : {};
};
interface ElGame {
  id: string;
  date: string;
  status?: string;
  home?: ElTeam;
  away?: ElTeam;
  venue?: { name?: string; address?: string };
  round?: { name?: string };
}

export const euroleague: Adapter = {
  source: 'euroleague',
  label: 'Euroliga (hivatalos feed)',
  async run(ctx: FetchContext): Promise<SportEvent[]> {
    const fetchedAt = ctx.now.toISOString();
    const y = Number(budapestDate(ctx.now).slice(0, 4)) - (Number(budapestDate(ctx.now).slice(5, 7)) < 8 ? 1 : 0);
    const r = await fetchJson<{ data?: ElGame[] }>(ctx, `https://feeds.incrowdsports.com/provider/euroleague-feeds/v2/competitions/E/seasons/E${y}/games?limit=400`);
    if (!Array.isArray(r.data)) throw new SourceFormatError('euroleague', 'nincs data');
    const from = ctx.now.getTime() - 3 * 86400_000;
    const to = ctx.now.getTime() + 60 * 86400_000;
    return r.data
      .filter((g) => g.home?.name && g.away?.name && Date.parse(g.date) >= from && Date.parse(g.date) <= to)
      .map((g) =>
        timedEvent(
          {
            id: `euroleague:${g.id}`,
            sport: 'basketball',
            series: 'euroleague',
            name: `${g.home!.name} – ${g.away!.name}`,
            start: g.date,
            end: null,
            venue: g.venue?.name ? (g.venue.name === g.venue.name.toUpperCase() ? titleCase(g.venue.name) : g.venue.name) : null,
            participants: [{ name: g.home!.name!, ...crest(g.home!) }, { name: g.away!.name!, ...crest(g.away!) }],
            status: /postponed/i.test(g.status ?? '') ? 'postponed' : /cancel/i.test(g.status ?? '') ? 'cancelled' : null,
            source: 'euroleague',
            sourceUrl: 'https://www.euroleaguebasketball.net/euroleague/game-center/',
            fetchedAt,
            assumeMinutes: 120,
          },
          ctx.now,
        ),
      );
  },
};
