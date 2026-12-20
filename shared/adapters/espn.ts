import type { EventStatus, SportEvent, SportId } from '../types';
import { type StageRow, findStage, huStage, withStage } from '../stage';
import { type UefaMatch, uefaSeasonYear, uefaStage } from './uefa';
import { type Adapter, type FetchContext, SourceFormatError, dayEvent, fetchJson, timedEvent } from './common';
import { budapestDate } from '../time';
import { RACING_TABLE } from './racingTable';

/** ESPN ligák. A csapatsportoknál csak hónap (dates=YYYYMM) vagy egy nap kérhető, tartomány nem (élő próba 2026-12-12). */
export interface EspnLeague {
  key: string;
  path: string;
  sport: SportId;
  series: string;
  /** Mérkőzés hossza a „most élő” becsléshez, ha nincs végidő. */
  minutes: number;
  /** 12-13 Laachi: a forduló, ha az ESPN nem adja — a UEFA nyilvános meccs-API-jából vagy a football-data.org-ról. */
  stageFrom?: { uefa: number } | { fd: string } | { r365: string };
  /**
   * 12-13: kevés meccses kupáknál és szuperkupáknál egy lekérés az egész évre (dates=YYYY, élő próba: ger.2 2026 = 297 meccs),
   * így a ritka fordulók hónapokkal előre is látszanak. Novembertől a következő év is jön. A hónap előtti meccseket eldobjuk.
   */
  span?: 'year' | 'cfp';
  /** További lekérdezési paraméterek (pl. „&groups=100”: az egyetemi kosárnál csak az NCAA-torna, a March Madness). */
  extra?: string;
  /** 12-20: csak ezekben a (budapesti) hónapokban kérjük le; máskor nincs meccs, a lekérés-keretet kíméljük. */
  active?: number[];
}

export const ESPN_LEAGUES: EspnLeague[] = [
  { key: 'espn-ucl', path: 'soccer/uefa.champions', sport: 'soccer', series: 'ucl', minutes: 115, stageFrom: { uefa: 1 } },
  { key: 'espn-uel', path: 'soccer/uefa.europa', sport: 'soccer', series: 'uel', minutes: 115, stageFrom: { uefa: 14 } },
  { key: 'espn-uecl', path: 'soccer/uefa.europa.conf', sport: 'soccer', series: 'uecl', minutes: 115, stageFrom: { uefa: 2019 } },
  { key: 'espn-unl', path: 'soccer/uefa.nations', sport: 'soccer', series: 'unl', minutes: 115 },
  { key: 'espn-wc', path: 'soccer/fifa.world', sport: 'soccer', series: 'wc', minutes: 115 },
  { key: 'espn-epl', path: 'soccer/eng.1', sport: 'soccer', series: 'epl', minutes: 115, stageFrom: { fd: 'PL' } },
  { key: 'espn-laliga', path: 'soccer/esp.1', sport: 'soccer', series: 'laliga', minutes: 115, stageFrom: { fd: 'PD' } },
  { key: 'espn-bundesliga', path: 'soccer/ger.1', sport: 'soccer', series: 'bundesliga', minutes: 115, stageFrom: { fd: 'BL1' } },
  { key: 'espn-seriea', path: 'soccer/ita.1', sport: 'soccer', series: 'seriea', minutes: 115, stageFrom: { fd: 'SA' } },
  { key: 'espn-ligue1', path: 'soccer/fra.1', sport: 'soccer', series: 'ligue1', minutes: 115, stageFrom: { fd: 'FL1' } },
  // 12-13 Laachi: a TV-ben látható további foci saját menetrenddel (eddig csak „Egyéb TV-közvetítés” volt). Élő próba 12-13:
  // mind a 13 kód ad meccset; a török kupa és a portugál ligakupa nincs az ESPN-ben (tur.cup, por.liga_cup üres).
  // 12-14 Laachi: a Spíler X élőben adja a spanyol másodosztályt.
  { key: 'espn-laliga2', path: 'soccer/esp.2', sport: 'soccer', series: 'laliga2', minutes: 115 },
  { key: 'espn-bundesliga2', path: 'soccer/ger.2', sport: 'soccer', series: 'bundesliga2', minutes: 115 },
  { key: 'espn-dfb-pokal', path: 'soccer/ger.dfb_pokal', sport: 'soccer', series: 'dfb-pokal', minutes: 130, span: 'year' },
  { key: 'espn-liga-portugal', path: 'soccer/por.1', sport: 'soccer', series: 'liga-portugal', minutes: 115, stageFrom: { fd: 'PPL' } },
  { key: 'espn-taca-portugal', path: 'soccer/por.taca.portugal', sport: 'soccer', series: 'taca-portugal', minutes: 130, span: 'year' },
  { key: 'espn-super-lig', path: 'soccer/tur.1', sport: 'soccer', series: 'super-lig', minutes: 115 },
  { key: 'espn-saudi-pro', path: 'soccer/ksa.1', sport: 'soccer', series: 'saudi-pro', minutes: 115 },
  { key: 'espn-championship', path: 'soccer/eng.2', sport: 'soccer', series: 'championship', minutes: 115, stageFrom: { fd: 'ELC' } },
  { key: 'espn-scottish-prem', path: 'soccer/sco.1', sport: 'soccer', series: 'scottish-prem', minutes: 115 },
  { key: 'espn-copa-del-rey', path: 'soccer/esp.copa_del_rey', sport: 'soccer', series: 'copa-del-rey', minutes: 130, span: 'year' },
  { key: 'espn-supercopa', path: 'soccer/esp.super_cup', sport: 'soccer', series: 'supercopa', minutes: 130, span: 'year' },
  { key: 'espn-coppa-italia', path: 'soccer/ita.coppa_italia', sport: 'soccer', series: 'coppa-italia', minutes: 130, span: 'year' },
  { key: 'espn-supercoppa', path: 'soccer/ita.super_cup', sport: 'soccer', series: 'supercoppa', minutes: 130, span: 'year' },
  { key: 'espn-efl-cup', path: 'soccer/eng.league_cup', sport: 'soccer', series: 'efl-cup', minutes: 130, span: 'year' },
  { key: 'espn-fa-cup', path: 'soccer/eng.fa', sport: 'soccer', series: 'fa-cup', minutes: 130, span: 'year' },
  // 12-13 21:37 Laachi: „most már ne maradjon ki” – a lefedett országok többi kupája és szuperkupája (ESPN 220 ligája alapján).
  { key: 'espn-community-shield', path: 'soccer/eng.charity', sport: 'soccer', series: 'community-shield', minutes: 130, span: 'year' },
  { key: 'espn-dfl-supercup', path: 'soccer/ger.super_cup', sport: 'soccer', series: 'dfl-supercup', minutes: 130, span: 'year' },
  { key: 'espn-coupe-de-france', path: 'soccer/fra.coupe_de_france', sport: 'soccer', series: 'coupe-de-france', minutes: 130, span: 'year' },
  { key: 'espn-trophee-champions', path: 'soccer/fra.super_cup', sport: 'soccer', series: 'trophee-champions', minutes: 130, span: 'year' },
  { key: 'espn-scottish-cup', path: 'soccer/sco.tennents', sport: 'soccer', series: 'scottish-cup', minutes: 130, span: 'year' },
  { key: 'espn-scottish-league-cup', path: 'soccer/sco.cis', sport: 'soccer', series: 'scottish-league-cup', minutes: 130, span: 'year' },
  { key: 'espn-kings-cup', path: 'soccer/ksa.kings.cup', sport: 'soccer', series: 'kings-cup', minutes: 130, span: 'year' },
  // 12-20 Laachi („Mehet minden”): válogatott tornák és barátságos meccsek, kontinentális tornák. Kevés meccses, ezért
  // egy lekérés az egész évre (novembertől a következő év is); amíg a forrás nem ír ki meccset, üres.
  { key: 'espn-friendly', path: 'soccer/fifa.friendly', sport: 'soccer', series: 'friendly', minutes: 115, span: 'year' },
  { key: 'espn-wwc', path: 'soccer/fifa.wwc', sport: 'soccer', series: 'wwc', minutes: 115, span: 'year' },
  { key: 'espn-asian-cup', path: 'soccer/afc.asian.cup', sport: 'soccer', series: 'asian-cup', minutes: 130, span: 'year' },
  { key: 'espn-afcon', path: 'soccer/caf.nations', sport: 'soccer', series: 'afcon', minutes: 130, span: 'year' },
  { key: 'espn-copa-america', path: 'soccer/conmebol.america', sport: 'soccer', series: 'copa-america', minutes: 130, span: 'year' },
  { key: 'espn-gold-cup', path: 'soccer/concacaf.gold', sport: 'soccer', series: 'gold-cup', minutes: 130, span: 'year' },
  { key: 'espn-concacaf-nl', path: 'soccer/concacaf.nations.league', sport: 'soccer', series: 'concacaf-nl', minutes: 115, span: 'year' },
  { key: 'espn-concacaf-cc', path: 'soccer/concacaf.champions', sport: 'soccer', series: 'concacaf-cc', minutes: 115, span: 'year' },
  { key: 'espn-leagues-cup', path: 'soccer/concacaf.leagues.cup', sport: 'soccer', series: 'leagues-cup', minutes: 115, span: 'year' },
  { key: 'espn-libertadores', path: 'soccer/conmebol.libertadores', sport: 'soccer', series: 'libertadores', minutes: 115 },
  { key: 'espn-aut-bl', path: 'soccer/aut.1', sport: 'soccer', series: 'aut-bl', minutes: 115 },
  { key: 'espn-brasileirao', path: 'soccer/bra.1', sport: 'soccer', series: 'brasileirao', minutes: 115 },
  { key: 'espn-liga-mx', path: 'soccer/mex.1', sport: 'soccer', series: 'liga-mx', minutes: 115 },
  { key: 'espn-wnba', path: 'basketball/wnba', sport: 'basketball', series: 'wnba', minutes: 130, active: [5, 6, 7, 8, 9, 10] },
  // Csak az NCAA-torna (groups=100); a teljes egyetemi menetrend havi több ezer meccs.
  { key: 'espn-ncaab', path: 'basketball/mens-college-basketball', sport: 'basketball', series: 'ncaab', minutes: 130, extra: '&groups=100', active: [3, 4] },
  // Csak a rájátszás (CFP, „week 999”); a havi dates= itt nem működik (élő próba 12-20), az idény éve igen.
  { key: 'espn-ncaaf', path: 'football/college-football', sport: 'americanfootball', series: 'ncaaf', minutes: 210, span: 'cfp', extra: '&seasontype=3&week=999&groups=80', active: [12, 1] },
  { key: 'espn-nba', path: 'basketball/nba', sport: 'basketball', series: 'nba', minutes: 150 },
  { key: 'espn-nhl', path: 'hockey/nhl', sport: 'hockey', series: 'nhl', minutes: 160 },
  { key: 'espn-nfl', path: 'football/nfl', sport: 'americanfootball', series: 'nfl', minutes: 200 },
  { key: 'espn-mlb', path: 'baseball/mlb', sport: 'baseball', series: 'mlb', minutes: 190 },
  { key: 'espn-ufc', path: 'mma/ufc', sport: 'combat', series: 'ufc', minutes: 300 },
  // Rögbi: az ESPN a ligát számmal azonosítja (élő próba 2026-12-12; a Hat Nemzet 2027 még üres).
  // 12-20 Laachi („Mehet minden”): a déli félteke tornái és a válogatott tesztmeccsek (nyári és őszi ablak)
  { key: 'espn-rugby-champ', path: 'rugby/244293', sport: 'rugby', series: 'rugby-champ', minutes: 100, span: 'year' },
  { key: 'espn-rugby-tests', path: 'rugby/289234', sport: 'rugby', series: 'rugby-tests', minutes: 100, span: 'year' },
  { key: 'espn-super-rugby', path: 'rugby/242041', sport: 'rugby', series: 'super-rugby', minutes: 100, active: [2, 3, 4, 5, 6] },
  { key: 'espn-rugby-6n', path: 'rugby/180659', sport: 'rugby', series: 'six-nations', minutes: 100 },
  { key: 'espn-rugby-rwc', path: 'rugby/164205', sport: 'rugby', series: 'rugby-wc', minutes: 100 },
  { key: 'espn-rugby-prem', path: 'rugby/267979', sport: 'rugby', series: 'rugby-prem', minutes: 100, stageFrom: { r365: 'premiership' } },
  { key: 'espn-rugby-top14', path: 'rugby/270559', sport: 'rugby', series: 'top14', minutes: 100, stageFrom: { r365: 'top-14' } },
  { key: 'espn-rugby-urc', path: 'rugby/270557', sport: 'rugby', series: 'urc', minutes: 100, stageFrom: { r365: 'united-rugby-championship' } },
  { key: 'espn-rugby-cc', path: 'rugby/271937', sport: 'rugby', series: 'rugby-cc', minutes: 100, stageFrom: { r365: 'european-cup' } },
  { key: 'espn-rugby-chc', path: 'rugby/272073', sport: 'rugby', series: 'rugby-chc', minutes: 100, stageFrom: { r365: 'challenge-cup' } },
];

interface Competitor {
  homeAway?: string;
  team?: { displayName?: string; shortDisplayName?: string; logo?: string };
  athlete?: { displayName?: string };
}
interface EspnEvent {
  id: string;
  name: string;
  date: string;
  endDate?: string;
  status?: { type?: { name?: string; state?: string } };
  competitions?: {
    venue?: { fullName?: string; address?: { city?: string; state?: string; country?: string } };
    competitors?: Competitor[];
    notes?: { headline?: string }[];
  }[];
  season?: { slug?: string };
  week?: { number?: number };
}
interface Scoreboard {
  events?: EspnEvent[];
}

function monthKey(d: Date): string {
  return budapestDate(d).slice(0, 7).replace('-', '');
}

function statusOf(e: EspnEvent): EventStatus | null {
  const n = e.status?.type?.name ?? '';
  if (/POSTPONED/.test(n)) return 'postponed';
  if (/CANCEL/.test(n)) return 'cancelled';
  const st = e.status?.type?.state;
  if (st === 'post') return 'finished';
  if (st === 'in') return 'live';
  return null;
}

/**
 * Hol tart a sorozat: az idény szakasza („league-phase”, „post-season”), az NFL hete, a rájátszás megjegyzése
 * („East 1st Round - Game 3”). A bajnoki idény neve („2026-27-english-premier-league”) és az alapszakasz nem kerül ki.
 */
export function espnStage(e: EspnEvent): string {
  const slug = (e.season?.slug ?? '').replace(/-/g, ' ');
  const regular = !slug || /regular season/i.test(slug);
  const note = e.competitions?.[0]?.notes?.[0]?.headline?.replace(/^(?:east|west|afc|nfc)\s+/i, '');
  return huStage(regular ? null : slug, regular && e.week?.number ? `Week ${e.week.number}` : null, note);
}

/** Hazai – vendég, a magyar szokás szerint. Ha nincs csapat, az ESPN neve marad. */
export function matchName(e: EspnEvent): string {
  const cs = e.competitions?.[0]?.competitors ?? [];
  const home = cs.find((c) => c.homeAway === 'home');
  const away = cs.find((c) => c.homeAway === 'away');
  const n = (c?: Competitor) => c?.team?.displayName ?? c?.athlete?.displayName;
  if (home && away && n(home) && n(away)) return `${n(home)} – ${n(away)}`;
  return e.name;
}

interface FdMatch {
  utcDate?: string;
  matchday?: number | null;
  stage?: string;
  group?: string | null;
  homeTeam?: { name?: string | null; shortName?: string | null };
  awayTeam?: { name?: string | null; shortName?: string | null };
}
/** football-data.org: „REGULAR_SEASON” + matchday → „17. forduló”; „LEAGUE_STAGE” → „Ligaszakasz, 6. forduló”; „LAST_16” → „Nyolcaddöntő”. */
export function fdStage(m: FdMatch): string {
  const st = (m.stage ?? '').replace(/_/g, ' ').toLowerCase();
  const md = m.matchday ?? null;
  if (!st || st === 'regular season') return huStage(md);
  const grp = m.group ? m.group.replace(/_/g, ' ').toLowerCase() : null;
  return huStage(st.replace(/^last (\d+)$/, 'round of $1'), grp, /league stage|group stage/.test(st) ? md : null);
}

/**
 * 12-13 Laachi választása: a rögbiligák fordulója a rugby365.com menetrendoldalába ágyazott meccslistából
 * („"epoch":…,"homeTeam":{…"name":"Lyon"…},"awayTeam":{…},"round":"Round 12"”). Hírportál belső adata: ha a szerkezet
 * változik, üres lista jön, és a meccs forduló nélkül jelenik meg.
 */
export function parseRugby365(html: string): StageRow[] {
  const out: StageRow[] = [];
  const re = /\{"id":\d+,"dateId":"\d+"[^{}]*?"epoch":(\d+),"homeTeam":\{[^{}]*?"name":"((?:[^"\\]|\\.)*)"[^{}]*\},"awayTeam":\{[^{}]*?"name":"((?:[^"\\]|\\.)*)"[^{}]*\}[^{}]*?"round":"([^"]*)"/g;
  for (const m of html.matchAll(re)) {
    const un = (x: string) => JSON.parse(`"${x}"`) as string;
    const stage = huStage(m[4]!.trim().replace(/^Round\s*(\d+)$/i, 'Round $1'));
    if (stage) out.push({ start: new Date(Number(m[1]) * 1000).toISOString(), home: un(m[2]!), away: un(m[3]!), stage });
  }
  return out;
}

/** A szakaszlista a kiegészítő forrásból; hiba vagy hiányzó kulcs esetén üres (az ESPN-meccs szakasz nélkül megy). */
async function stageRows(ctx: FetchContext, l: EspnLeague): Promise<StageRow[]> {
  const sf = l.stageFrom;
  if (!sf) return [];
  // Az ESPN a hónap elejétől kér (dates=YYYYMM), így a lista is onnan indul.
  const from = `${ctx.now.toISOString().slice(0, 7)}-01`;
  const to = new Date(ctx.now.getTime() + 62 * 86400_000).toISOString().slice(0, 10);
  try {
    if ('uefa' in sf) {
      const list = await fetchJson<UefaMatch[]>(
        ctx,
        `https://match.uefa.com/v5/matches?competitionId=${sf.uefa}&seasonYear=${uefaSeasonYear(ctx.now)}&fromDate=${from}&toDate=${to}&limit=100&offset=0&order=ASC`,
      );
      return (Array.isArray(list) ? list : [])
        .filter((m) => m.kickOffTime?.dateTime && m.homeTeam?.internationalName && m.awayTeam?.internationalName)
        .map((m) => ({ start: m.kickOffTime!.dateTime!, home: m.homeTeam!.internationalName!, away: m.awayTeam!.internationalName!, stage: uefaStage(m) }));
    }
    if ('r365' in sf) return parseRugby365(await ctx.fetchText(`https://rugby365.com/tournaments/${sf.r365}/fixtures-results/`));
    const key = ctx.secrets?.footballDataKey;
    if (!key) return [];
    const r = JSON.parse(
      await ctx.fetchText(`https://api.football-data.org/v4/competitions/${sf.fd}/matches?dateFrom=${from}&dateTo=${to}`, { headers: { 'X-Auth-Token': key } }),
    ) as { matches?: FdMatch[] };
    return (r.matches ?? [])
      .filter((m) => m.utcDate && m.homeTeam?.name && m.awayTeam?.name)
      .map((m) => ({ start: m.utcDate!, home: `${m.homeTeam!.name} ${m.homeTeam!.shortName ?? ''}`, away: `${m.awayTeam!.name} ${m.awayTeam!.shortName ?? ''}`, stage: fdStage(m) }));
  } catch {
    return [];
  }
}

export function makeEspnLeague(l: EspnLeague): Adapter {
  return {
    source: 'espn',
    label: `${l.path} (ESPN)`,
    async run(ctx: FetchContext): Promise<SportEvent[]> {
      const fetchedAt = ctx.now.toISOString();
      const y = Number(budapestDate(ctx.now).slice(0, 4));
      const mo = Number(budapestDate(ctx.now).slice(5, 7));
      if (l.active && !l.active.includes(mo)) return [];
      const months =
        l.span === 'cfp'
          ? [String(mo >= 8 ? y : y - 1)]
          : l.span === 'year'
          ? [String(y), ...(mo >= 11 ? [String(y + 1)] : [])]
          : [...new Set([monthKey(ctx.now), monthKey(new Date(ctx.now.getTime() + 31 * 86400_000))])];
      // Éves lekérésnél csak a folyó hónaptól (mint a havi lekérésnél), hogy a régi meccsek ne kerüljenek a D1-be.
      const fromIso = `${budapestDate(ctx.now).slice(0, 7)}-01`;
      const out: SportEvent[] = [];
      const unknownDays = new Set<string>();
      const rows = await stageRows(ctx, l);
      for (const m of months) {
        const sb = await fetchJson<Scoreboard>(ctx, `https://site.api.espn.com/apis/site/v2/sports/${l.path}/scoreboard?dates=${m}&limit=1000${l.extra ?? ''}`);
        if (!Array.isArray(sb.events)) throw new SourceFormatError('espn', `${l.path}: nincs events`);
        for (const e of sb.events) {
          if (l.span && e.date.slice(0, 10) < fromIso) continue;
          const comp = e.competitions?.[0];
          // Hazai elöl, mint a névben; a logó csak az ESPN saját képtárából jöhet.
          const cs = [...(comp?.competitors ?? [])].sort((a, b) => (a.homeAway === 'home' ? -1 : 0) - (b.homeAway === 'home' ? -1 : 0));
          const parts = cs
            .map((c) => {
              const logo = c.team?.logo;
              return { name: c.team?.displayName ?? c.athlete?.displayName ?? '', ...(logo && /^https:\/\/a\.espncdn\.com\//.test(logo) ? { logo } : {}) };
            })
            .filter((p) => p.name);
          // 12-13 Laachi („2 mehet”): ismeretlen párosítás („TBD at TBD”, NFL-rájátszás) – napi egy egész napos sor
          // „Rájátszás: A párosítás még nem ismert” címmel; az ESPN ilyenkor 05:00 UTC helykitöltő időt ad.
          if (l.sport !== 'combat' && parts.length === 2 && parts.every((p) => /^TBD$/i.test(p.name.trim()))) {
            const day = etDate.format(new Date(e.date));
            const stage = espnStage(e);
            if (unknownDays.has(`${day}|${stage}`)) continue;
            unknownDays.add(`${day}|${stage}`);
            out.push(
              dayEvent(
                {
                  id: `espn:${l.path}:tbd:${day}:${stage}`,
                  sport: l.sport,
                  series: l.series,
                  name: `${stage || 'Rájátszás'} – a párosítás még nem ismert`,
                  startDate: day,
                  endDate: day,
                  venue: null,
                  country: null,
                  participants: [],
                  source: 'espn',
                  sourceUrl: null,
                  fetchedAt,
                },
                ctx.now,
              ),
            );
            continue;
          }
          out.push(
            timedEvent(
              {
                id: `espn:${l.path}:${e.id}`,
                sport: l.sport,
                series: l.series,
                name:
                  l.sport === 'combat'
                    ? e.name
                    : withStage(null, (parts.length === 2 && findStage(rows, e.date, parts[0]!.name, parts[1]!.name)) || espnStage(e), matchName(e)),
                start: e.date,
                end: null,
                venue: [comp?.venue?.fullName, comp?.venue?.address?.city].filter(Boolean).join(', ') || null,
                // A rögbinél az ESPN az országot (Wales, Skócia…) a state mezőben adja.
                country: comp?.venue?.address?.country ?? (l.sport === 'rugby' ? (comp?.venue?.address?.state ?? null) : null),
                participants: l.sport === 'combat' ? [] : parts,
                status: statusOf(e),
                source: 'espn',
                sourceUrl: null,
                fetchedAt,
                assumeMinutes: l.minutes,
              },
              ctx.now,
            ),
          );
        }
      }
      return out;
    },
  };
}

/** Golf: többnapos tornák, a tenisszel azonos módon napra pontosan (a tartomány itt működik). */
const etDate = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' });
const ymd = (d: Date) => d.toISOString().slice(0, 10).replaceAll('-', '');

export function makeEspnGolf(tour: 'pga' | 'eur' | 'lpga'): Adapter {
  const series = tour === 'eur' ? 'dpwt' : tour;
  return {
    source: 'espn',
    label: `${series} golf (ESPN)`,
    async run(ctx: FetchContext): Promise<SportEvent[]> {
      const fetchedAt = ctx.now.toISOString();
      const from = new Date(ctx.now.getTime() - 7 * 86400_000);
      const to = new Date(ctx.now.getTime() + 120 * 86400_000);
      const sb = await fetchJson<Scoreboard>(ctx, `https://site.api.espn.com/apis/site/v2/sports/golf/${tour}/scoreboard?dates=${ymd(from)}-${ymd(to)}`);
      if (!Array.isArray(sb.events)) throw new SourceFormatError('espn', `golf ${tour}: nincs events`);
      return sb.events.map((e) => {
        const startDate = etDate.format(new Date(e.date));
        const endDate = e.endDate ? etDate.format(new Date(e.endDate)) : startDate;
        const v = e.competitions?.[0]?.venue;
        return dayEvent(
          {
            id: `espn:golf/${tour}:${e.id}`,
            sport: 'golf',
            series,
            name: e.name,
            startDate,
            endDate,
            venue: v?.fullName ?? v?.address?.city ?? null,
            country: v?.address?.country ?? null,
            status: statusOf(e) === 'finished' ? 'finished' : null,
            source: 'espn',
            sourceUrl: null,
            fetchedAt,
          },
          ctx.now,
        );
      });
    },
  };
}

/** Amerikai autóverseny-sorozatok (IndyCar, NASCAR): az ESPN éves naptára, a közeli futamoknál helyszínnel. */
interface RacingScoreboard {
  leagues?: { calendar?: { label: string; startDate: string; endDate?: string; event?: { $ref?: string } }[] }[];
}
interface CoreRacingEvent {
  venues?: { $ref?: string }[];
  circuit?: { $ref?: string };
}
interface CoreVenue {
  fullName?: string;
  address?: { city?: string; state?: string; country?: string };
}

export function makeEspnRacing(league: 'irl' | 'nascar-premier', series: string): Adapter {
  return {
    source: 'espn',
    label: `${series} (ESPN)`,
    async run(ctx: FetchContext): Promise<SportEvent[]> {
      const fetchedAt = ctx.now.toISOString();
      const year = ctx.now.getUTCFullYear();
      const seen = new Map<string, { label: string; startDate: string }>();
      for (const y of [year, year + 1]) {
        try {
          const sb = await fetchJson<RacingScoreboard>(ctx, `https://site.api.espn.com/apis/site/v2/sports/racing/${league}/scoreboard?dates=${y}`);
          const cal = sb.leagues?.[0]?.calendar;
          if (!Array.isArray(cal)) throw new SourceFormatError('espn', `${league}: nincs calendar`);
          // A még nem közölt évre az ESPN az előző év naptárát adja: az esemény-azonosítóval szűrünk ki ismétlést.
          for (const c of cal) {
            const id = c.event?.$ref?.match(/events\/(\d+)/)?.[1];
            if (id && !seen.has(id)) seen.set(id, c);
          }
        } catch (e) {
          if (y === year) throw e;
        }
      }
      const from = ctx.now.getTime() - 14 * 86400_000;
      const near = ctx.now.getTime() + 21 * 86400_000;
      let budget = 3;
      const out: SportEvent[] = [];
      for (const [id, c] of seen) {
        const ts = Date.parse(c.startDate);
        if (!(ts >= from)) continue;
        let venue: string | null = null;
        let country: string | null = null;
        if (ts <= near && budget > 0) {
          budget--;
          try {
            const ev = await fetchJson<CoreRacingEvent>(ctx, `https://sports.core.api.espn.com/v2/sports/racing/leagues/${league}/events/${id}?lang=en&region=us`);
            const ref = ev.venues?.[0]?.$ref ?? ev.circuit?.$ref;
            if (ref) {
              const v = await fetchJson<CoreVenue>(ctx, ref.replace(/^http:/, 'https:'));
              venue = [v.fullName, v.address?.city].filter(Boolean).join(', ') || null;
              country = v.address?.country ?? (v.address?.state ? 'USA' : null);
            }
          } catch {
            /* a helyszín nem kötelező */
          }
        }
        out.push(
          timedEvent(
            {
              id: `espn:racing/${league}:${id}`,
              sport: 'motorsport',
              series,
              name: c.label,
              start: c.startDate,
              end: null,
              venue,
              country,
              source: 'espn',
              sourceUrl: null,
              fetchedAt,
              assumeMinutes: 180,
            },
            ctx.now,
          ),
        );
      }
      // 12-13 audit: ha az ESPN egy évre még nem ad saját naptárt (az előző évét ismétli), a hivatalos naptár kézi táblája jön.
      const table = RACING_TABLE[series as 'indycar' | 'nascar'];
      for (const y of [year, year + 1]) {
        const rows = table?.[y];
        if (!rows || [...seen.values()].some((c) => c.startDate.startsWith(String(y)))) continue;
        for (const [day, name, venue, country] of rows) {
          if (Date.parse(`${day}T23:59:59Z`) < from) continue;
          out.push(dayEvent({ id: `espn:racing/${league}:tbl:${day}:${name}`, sport: 'motorsport', series, name, startDate: day, endDate: day, venue, country, source: 'espn', sourceUrl: null, fetchedAt }, ctx.now));
        }
      }
      return out;
    },
  };
}
