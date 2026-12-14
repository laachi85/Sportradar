import { huStage, withStage } from '../stage';
import type { SportEvent } from '../types';
import { type Adapter, type FetchContext, SourceFormatError, timedEvent } from './common';
import { budapestLocalToUtc } from '../time';

/**
 * Magyar Röplabda Szövetség versenyoldala (hvf-web.dataproject.com), 2026-12-13 élő próba.
 * Egy CompetitionMatches.aspx?ID=… lap a verseny aktuális szakaszának minden meccsét adja (lejátszott és jövőbeli):
 * helyi idő („2026. 12. 19. - 18:30”), csarnok, hazai és vendég csapat, nyert szettek.
 * Futásonként 4 lekérés (a lapok együtt kb. 3,5 MB HTML). Új idényben új ID-t ad a szövetség: ezt itt kell átírni
 * (a lista: hvf-web.dataproject.com/MainHome.aspx).
 */
export const DATAPROJECT_COMPETITIONS: { id: number; comp: string; series: 'hun-vb-men' | 'hun-vb-women' }[] = [
  { id: 64, comp: 'Extraliga', series: 'hun-vb-men' },
  { id: 66, comp: 'Magyar Kupa', series: 'hun-vb-men' },
  { id: 68, comp: 'Női Extraliga', series: 'hun-vb-women' },
  { id: 70, comp: 'Női Magyar Kupa', series: 'hun-vb-women' },
];
const BASE = 'https://hvf-web.dataproject.com/';

export interface DpMatch {
  matchId: string | null;
  date: string;
  time: string;
  home: string;
  away: string;
  venue: string | null;
  /** A szakasz („Alapszakasz”, „Nyolcaddöntő”) a lap csoportcíméből. */
  leg: string | null;
  setsHome: number;
  setsAway: number;
}

const FIELDS = 'HF_MatchDatetime|HF_WonSetHome|HF_WonSetGuest|LBL_HomeTeamName|LBL_GuestTeamName|Label2|Label4|LB_Palasport|LB_DataOra';
const decode = (s: string) =>
  s
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/\s+/g, ' ')
    .trim();

/**
 * A lap ASP.NET-listája: minden mező azonosítója „…RADLIST_Legs_ctrlL_RADLIST_Matches_ctrlM_<mező>”.
 * Jövőbeli meccsnél a csapatnév az LBL_HomeTeamName / LBL_GuestTeamName mezőben van, lejátszottnál a Label2 / Label4-ben.
 */
export function parseDataprojectMatches(html: string): DpMatch[] {
  const rows = new Map<string, Record<string, string>>();
  const re = new RegExp(`RADLIST_Legs_ctrl(\\d+)_RADLIST_Matches_ctrl(\\d+)_(${FIELDS})"(?:\\s+value="([^"]*)"|[^>]*>(?:<b>)?([^<]*))`, 'g');
  for (const m of html.matchAll(re)) {
    const key = `${m[1]}:${m[2]}`;
    const v = decode(m[4] ?? m[5] ?? '');
    let r = rows.get(key);
    if (!r) rows.set(key, (r = {}));
    if (v && !r[m[3]!]) r[m[3]!] = v;
  }
  // A meccsazonosító (mID) az első mező után következő kattintási címben van.
  const ids = new Map<string, string>();
  for (const m of html.matchAll(/RADLIST_Legs_ctrl(\d+)_RADLIST_Matches_ctrl(\d+)_RPL_Match[\s\S]{0,1500}?MatchStatistics\.aspx\?mID=(\d+)/g)) ids.set(`${m[1]}:${m[2]}`, m[3]!);
  // A szakaszok („Legs”) címe: „…RADLIST_Legs_ctrl0_LYR_LegName … <h3>Nyolcaddöntő</h3>”.
  const legs = new Map<string, string>();
  for (const m of html.matchAll(/RADLIST_Legs_ctrl(\d+)_LYR_LegName[\s\S]{0,400}?<h3[^>]*>\s*([^<]*?)\s*<\/h3>/g)) legs.set(m[1]!, decode(m[2]!));
  const out: DpMatch[] = [];
  for (const [key, r] of rows) {
    const dt = /^(\d{4})\. (\d{2})\. (\d{2})\. - (\d{1,2}:\d{2})$/.exec(r.HF_MatchDatetime ?? r.LB_DataOra ?? '');
    const home = r.LBL_HomeTeamName || r.Label2;
    const away = r.LBL_GuestTeamName || r.Label4;
    if (!dt || !home || !away) continue;
    out.push({
      matchId: ids.get(key) ?? null,
      date: `${dt[1]}-${dt[2]}-${dt[3]}`,
      time: dt[4]!.padStart(5, '0'),
      home,
      away,
      venue: r.LB_Palasport ? titleVenue(r.LB_Palasport) : null,
      leg: legs.get(key.split(':')[0]!) ?? null,
      setsHome: Number(r.HF_WonSetHome ?? 0) || 0,
      setsAway: Number(r.HF_WonSetGuest ?? 0) || 0,
    });
  }
  return out;
}

/** „KAPOSVÁR ARÉNA” → „Kaposvár Aréna”: a szövetség csupa nagybetűvel írja a csarnokot. */
export function titleVenue(s: string): string {
  if (s !== s.toUpperCase()) return s;
  return s.toLowerCase().replace(/(^|[\s.(/-])(\p{L})/gu, (_, a: string, b: string) => a + b.toUpperCase());
}

export const dataproject: Adapter = {
  source: 'dataproject',
  label: 'Röpi Extraliga és Magyar Kupa, férfi és női (MRSZ DataProject)',
  async run(ctx: FetchContext): Promise<SportEvent[]> {
    const fetchedAt = ctx.now.toISOString();
    const out: SportEvent[] = [];
    let pages = 0;
    for (const c of DATAPROJECT_COMPETITIONS) {
      const url = `${BASE}CompetitionMatches.aspx?ID=${c.id}`;
      const html = await ctx.fetchText(url);
      const matches = parseDataprojectMatches(html);
      if (matches.length) pages++;
      for (const m of matches) {
        const done = m.setsHome + m.setsAway >= 3;
        out.push(
          timedEvent(
            {
              id: `dataproject:${c.id}:${m.matchId ?? `${m.date}:${m.home}:${m.away}`}`,
              sport: 'volleyball',
              series: c.series,
              name: withStage(c.comp, huStage(m.leg), `${m.home} – ${m.away}`),
              start: budapestLocalToUtc(m.date, m.time),
              end: null,
              venue: m.venue,
              country: 'HUN',
              participants: [{ name: m.home }, { name: m.away }],
              ...(done ? { status: 'finished' as const } : {}),
              featured: false,
              source: 'dataproject',
              sourceUrl: m.matchId ? `${BASE}MatchStatistics.aspx?mID=${m.matchId}&ID=${c.id}` : url,
              fetchedAt,
              assumeMinutes: 130,
            },
            ctx.now,
          ),
        );
      }
    }
    // Ha egyik lapon sincs meccs, a lap szerkezete változott: hiba, hogy a tárolt meccsek ne vesszenek el.
    if (!pages) throw new SourceFormatError('dataproject', 'egyik versenylapon sincs meccs');
    return out;
  },
};

/**
 * Az API-Sports (csak tegnap–ma–holnap) magyar röpimeccse felesleges, ha a szövetségi lap ugyanabban a sorozatban
 * ad meccset (12-13-tól ±20 percre párosítottunk, de a csapatnevek eltérnek, és az API-Sports nem létező meccset is adott).
 */
export function isApiSportsHunVolleyDuplicate(e: SportEvent, official: SportEvent[]): boolean {
  if (e.source !== 'apisports' || !e.series.startsWith('hun-vb-')) return false;
  // 12-14: a szövetségi menetrend a sorozat teljes idényét adja; ha van belőle meccs, az API-Sports csak tartalék
  // (más időpontban is: „Győr – TFSE” a szövetségnél nem létezett). Ha a DataProject egy sorozatból semmit nem ad
  // (pl. új idény, új ID), az API-Sports-meccsek maradnak.
  return official.some((o) => o.source === 'dataproject' && o.series === e.series);
}
